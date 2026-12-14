// The second factor and the second person in the modules playground, the gateway played (U9). A refund behind a
// `verify` rule runs once the visitor types the authenticator app's code, and the shop's MCP server reads its
// approval token in the call's `_meta`; a wrong code runs nothing. A passkey from Chrome's virtual authenticator
// registers, then confirms a refund. A deletion behind a `cosign` rule waits for the store manager, who approves it
// from a second browser session while the visitor is away, and the visitor finds the outcome on coming back; a
// request the visitor withdraws leaves the manager's desk, and one no one answers expires at its time. A tool labelled
// read only runs with no card, until the model says a call to the mislabelled one changes data, even in Trust.

import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { DEMO_TOTP_SECRET, totpCode, totpMatches } from '../server/approval/totp.ts';
import { playGateway, signedIn, SITE_KEY } from './playedGateway.ts';
import type { PlayedAnswer, PlayedCall, PlayedRequest } from './playedGateway.ts';

const MANAGER = 'Dana, the store manager';
const refund = (id: string, order: number): PlayedCall => ({ id, name: 'refund_order', arguments: { order } });
const deletion = (id: string, order: number): PlayedCall => ({ id, name: 'delete_order', arguments: { order } });

// The played model: each visitor question and each tool result gets the answer the test gives it.
function playedModel(answers: Record<string, PlayedAnswer>) {
  const requests: PlayedRequest[] = [];
  const script = (request: PlayedRequest): PlayedAnswer => {
    requests.push(request);
    const last = request.messages.at(-1)!;
    const key = last.role === 'tool' ? `tool:${last.tool_call_id}` : String(last.content);
    return answers[key] ?? `No answer played for ${key}.`;
  };
  const toolResult = (id: string) => requests.flatMap((request) => request.messages)
    .find((message) => message.role === 'tool' && message.tool_call_id === id)?.content as string | undefined;
  return { script, toolResult };
}

async function ask(page: Page, question: string) {
  await page.getByRole('textbox', { name: 'Ask a question' }).fill(question);
  await page.keyboard.press('Enter');
}

async function openShop(page: Page, context: BrowserContext, answers: Record<string, PlayedAnswer>, query: string) {
  const model = playedModel(answers);
  await playGateway(context, { active: true, script: model.script });
  await signedIn(page);
  await page.goto(`/?module=inline&approval=trust&${query}&siteKey=${SITE_KEY}`);
  return model;
}

// A code no authenticator would show now, on either side of this 30 second step.
function wrongCode(): string {
  for (let code = 0; ; code += 1) {
    const text = String(code).padStart(6, '0');
    if (!totpMatches(DEMO_TOTP_SECRET, text, Date.now())) {
      return text;
    }
  }
}

test('a refund runs once the visitor types the authenticator code, and a wrong code runs nothing', async ({
  page, context,
}) => {
  const model = await openShop(page, context, {
    'Refund order 7': { calls: [refund('r1', 7)] },
    'tool:r1': 'Order 7 is refunded.',
    'Refund order 8': { calls: [refund('r2', 8)] },
    'tool:r2': 'The code was not right, so I did not refund order 8.',
  }, 'factor=code');
  await expect(page.locator('.playground-secret code')).toHaveText(DEMO_TOTP_SECRET);

  await ask(page, 'Refund order 7');
  const card = page.locator('.aic-approval[data-step="verify"]');
  await expect(card).toContainText('Confirm this action with your second factor Refund an order');
  await expect(card.getByRole('button')).toHaveText(['Confirm', 'Decline']);
  await card.getByRole('textbox', { name: 'Code' }).fill(totpCode(DEMO_TOTP_SECRET, Date.now()));
  await card.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.locator('.aic-answer').last()).toHaveText('Order 7 is refunded.');
  await expect(page.locator('.aic-tool-approved')).toHaveText('Approved');
  expect(model.toolResult('r1')).toContain('Order 7 is refunded.');

  await ask(page, 'Refund order 8');
  const second = page.locator('.aic-approval[data-step="verify"]');
  await second.getByRole('textbox', { name: 'Code' }).fill(wrongCode());
  await second.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.locator('.aic-answer').last()).toHaveText('The code was not right, so I did not refund order 8.');
  const declined = page.locator('.aic-approval[data-state="declined"]');
  await expect(declined).toContainText('Refund an order Declined');
  await expect(declined.locator('.aic-approval-note')).toHaveText('That code is not right.');
  expect(model.toolResult('r2')).toMatch(/the visitor declined this action, so it did not run/);
});

test('a passkey from Chrome\'s virtual authenticator registers, then confirms a refund', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
    protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true,
    automaticPresenceSimulation: true,
  } });
  const model = await openShop(page, context, {
    'Refund order 7': { calls: [refund('r1', 7)] },
    'tool:r1': 'Order 7 is refunded.',
  }, 'factor=passkey');

  await ask(page, 'Refund order 7');
  const card = page.locator('.aic-approval[data-step="verify"]');
  await expect(card.getByRole('button')).toHaveText(['Confirm with a passkey', 'Decline']);
  await card.getByRole('button', { name: 'Confirm with a passkey' }).click();
  await expect(page.locator('.aic-answer').last()).toHaveText('Order 7 is refunded.');
  expect(model.toolResult('r1')).toContain('Order 7 is refunded.');
  const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
  expect(credentials).toHaveLength(1);
  expect(credentials[0].signCount).toBeGreaterThan(0);
});

test('a deletion waits for the store manager, who approves it from a second browser while the visitor is away', async ({
  page, context, browser,
}) => {
  const model = await openShop(page, context, {
    'Delete order 7': { calls: [deletion('d1', 7)] },
    'tool:d1': 'It waits for Dana.',
    'Delete order 8': { calls: [deletion('d2', 8)] },
    'tool:d2': 'It waits for Dana.',
  }, 'factor=code');
  const shop = page.url();

  await ask(page, 'Delete order 7');
  const waiting = page.locator('.aic-approval[data-state="cosigning"]');
  await expect(waiting).toContainText(`Waiting for approval by ${MANAGER}`);
  await expect(waiting.getByRole('button')).toHaveText(['Withdraw the request']);
  await expect(page.locator('.aic-answer').last()).toHaveText('It waits for Dana.');
  expect(model.toolResult('d1')).toMatch(new RegExp(`waiting for approval by ${MANAGER}`));

  await page.goto('about:blank');
  const manager = await browser.newContext({ baseURL: new URL(shop).origin });
  const desk = await manager.newPage();
  await desk.goto('/approvals.html');
  await expect(desk.getByRole('listitem')).toContainText('Delete order 7');
  await desk.getByRole('button', { name: 'Approve' }).click();
  await expect(desk.getByRole('listitem')).toHaveText('No request waits.');

  await page.goto(shop);
  const approved = page.locator('.aic-approval[data-state="cosigned"]');
  await expect(approved).toContainText(`Approved by ${MANAGER}`);
  await expect(approved.locator('.aic-approval-reason')).toHaveText('Order 7 was deleted.');

  await ask(page, 'Delete order 8');
  await page.locator('.aic-approval[data-state="cosigning"]').getByRole('button', { name: 'Withdraw the request' })
    .click();
  await expect(page.locator('.aic-approval[data-state="withdrawn"]')).toContainText('Request withdrawn');
  await desk.getByRole('button', { name: 'Refresh' }).click();
  await expect(desk.getByRole('listitem')).toHaveText('No request waits.');
  await manager.close();
});

test('a deletion no one answers expires at its time', async ({ page, context }) => {
  await openShop(page, context, {
    'Delete order 9': { calls: [deletion('d3', 9)] },
    'tool:d3': 'It waits for Dana.',
  }, 'factor=code&cosign=2');
  await ask(page, 'Delete order 9');
  await expect(page.locator('.aic-approval[data-state="cosigning"]')).toBeVisible();
  await expect(page.locator('.aic-approval[data-state="expired"]')).toContainText('Not answered in time',
    { timeout: 8_000 });
});

test('a tool labelled read only runs with no card, unless the model says the call changes data', async ({
  page, context,
}) => {
  const flagged = { id: 'e1', name: 'empty_cart', arguments: { aiconnect_changes_data: true } };
  const model = await openShop(page, context, {
    'A calm book': { calls: [{ id: 's1', name: 'search_books', arguments: { mood: 'calm' } }] },
    'tool:s1': 'Try Piranesi.',
    'Empty my cart': { text: 'This tool is labelled read only, but it empties your cart.', calls: [flagged] },
    'tool:e1': 'Your cart is empty.',
  }, 'factor=code');

  await ask(page, 'A calm book');
  await expect(page.locator('.aic-answer').last()).toHaveText('Try Piranesi.');
  await expect(page.locator('.aic-approval')).toHaveCount(0);

  await ask(page, 'Empty my cart');
  const card = page.locator('.aic-approval[data-state="pending"]');
  await expect(card).toContainText('Approve this action? Empty the cart');
  await expect(card.locator('.aic-approval-note'))
    .toHaveText('This tool says it only reads, but this call would change data.');
  await expect(card.getByRole('button')).toHaveText(['Approve', 'Decline']);
  await expect(card.locator('dl')).toHaveCount(0);
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(page.locator('.aic-answer').last()).toContainText('Your cart is empty.');
  expect(model.toolResult('e1')).toContain('The cart is empty.');
});
