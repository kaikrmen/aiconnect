// Tool approval in the modules playground, the gateway played: in Ask, a search that only reads runs with no card,
// an order shows its card with the book and runs once on Approve, and a declined order runs nothing while the model
// explains it. In Auto, in French, the classifier blocks an order the visitor did not confirm, "Autoriser quand
// même" runs it once and the model answers its result, 3 blocks in a row switch the chat to Ask, whose card says
// why, and the visitor's approval on that card returns the chat to Auto.

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { playGateway, signedIn, SITE_KEY } from './playedGateway.ts';
import type { PlayedAnswer, PlayedCall, PlayedRequest } from './playedGateway.ts';

const order = (id: string, title: string): PlayedCall => ({ id, name: 'place_order', arguments: { title } });

// The played model: each visitor question and each tool result gets the answer the test gives it, and the
// classifier gets the next verdict. Every request is kept.
function playedModel(answers: Record<string, PlayedAnswer>, verdicts: { allow: boolean; reason: string }[] = []) {
  const requests: PlayedRequest[] = [];
  const classified: PlayedRequest[] = [];
  const script = (request: PlayedRequest): PlayedAnswer => {
    if (request.response_format) {
      classified.push(request);
      return JSON.stringify(verdicts.shift() ?? { allow: false, reason: 'No verdict left.' });
    }
    requests.push(request);
    const last = request.messages.at(-1)!;
    const key = last.role === 'tool' ? `tool:${last.tool_call_id}` : String(last.content);
    return answers[key] ?? `No answer played for ${key}.`;
  };
  const toolResult = (id: string) => requests.flatMap((request) => request.messages)
    .find((message) => message.role === 'tool' && message.tool_call_id === id)?.content as string | undefined;
  return { script, requests, classified, toolResult };
}

async function ask(page: Page, label: string, question: string) {
  await page.getByRole('textbox', { name: label }).fill(question);
  await page.keyboard.press('Enter');
}

test('Ask: a read only search runs with no card, an approved order runs once, a declined one runs nothing', async ({
  page, context,
}) => {
  const model = playedModel({
    'A calm book': { calls: [{ id: 's1', name: 'search_books', arguments: { mood: 'calm' } }] },
    'tool:s1': 'Try Piranesi.',
    'Order Piranesi': { text: 'I will order one copy of Piranesi, as you asked.', calls: [order('o1', 'Piranesi')] },
    'tool:o1': 'Your order 1 is placed.',
    'Order Gilead too': { calls: [order('o2', 'Gilead')] },
    'tool:o2': 'You declined, so I did not order Gilead.',
  });
  await playGateway(context, { active: true, script: model.script });
  await signedIn(page);
  await page.goto(`/?module=inline&approval=ask&siteKey=${SITE_KEY}`);

  await ask(page, 'Ask a question', 'A calm book');
  await expect(page.locator('.aic-answer').last()).toHaveText('Try Piranesi.');
  await expect(page.locator('.aic-approval')).toHaveCount(0);
  await expect(page.locator('.aic-tool[data-status="done"]')).toHaveCount(1);

  await ask(page, 'Ask a question', 'Order Piranesi');
  const card = page.locator('.aic-approval[data-state="pending"]');
  await expect(card).toContainText('Approve this action? Order a book');
  await expect(card.locator('.order-details')).toContainText('Piranesi');
  await expect(card.getByRole('button')).toHaveText(['Approve', 'Decline', 'Always approve in this chat']);
  expect(model.toolResult('o1')).toBeUndefined();
  await card.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.locator('.aic-answer').last()).toContainText('Your order 1 is placed.');
  await expect(page.locator('.aic-tool-approved')).toHaveText('Approved');
  expect(model.toolResult('o1')).toMatch(/"order":1,"title":"Piranesi","copies":1/);

  await ask(page, 'Ask a question', 'Order Gilead too');
  await page.locator('.aic-approval[data-state="pending"]').getByRole('button', { name: 'Decline' }).click();
  await expect(page.locator('.aic-answer').last()).toHaveText('You declined, so I did not order Gilead.');
  await expect(page.locator('.aic-approval[data-state="declined"]')).toContainText('Order a book Declined');
  expect(model.toolResult('o2')).toMatch(/the visitor declined this action, so it did not run/);
  const orderResults = model.requests.at(-1)!.messages
    .filter((message) => /"order":\d/.test(String(message.content)));
  expect(orderResults).toHaveLength(1);
});

test('Auto: Allow anyway runs a blocked order once, 3 blocks switch to Ask, an approval returns to Auto', async ({
  page, context,
}) => {
  const block = { allow: false, reason: 'Vous n\'avez pas confirmé cette commande.' };
  const model = playedModel({
    'Je cherche Piranesi': { calls: [order('o1', 'Piranesi')] },
    'tool:o1': 'La vérification a bloqué la commande.',
    'tool:o1_allowed': 'Votre commande 1 est passée.',
    'Je cherche quatre livres': { calls: [order('a1', 'Gilead'), order('a2', 'The Hobbit'),
      order('a3', 'Project Hail Mary'), order('a4', 'The Left Hand of Darkness')] },
    'tool:a4': 'Votre commande 2 est passée.',
    'Je cherche Gilead': { calls: [order('g1', 'Gilead')] },
    'tool:g1': 'Votre commande 3 est passée.',
  }, [block, block, block, block, { allow: true, reason: 'Vous avez demandé cette commande.' }]);
  await playGateway(context, { active: true, script: model.script });
  await signedIn(page);
  await page.goto(`/?module=inline&lang=fr&approval=auto&siteKey=${SITE_KEY}`);

  await ask(page, 'Posez votre question', 'Je cherche Piranesi');
  const blocked = page.locator('.aic-approval[data-state="blocked"]');
  await expect(blocked).toContainText('Action bloquée Commander un livre');
  await expect(blocked.locator('.aic-approval-reason')).toHaveText('Vous n\'avez pas confirmé cette commande.');
  await expect(page.locator('.aic-answer').last()).toHaveText('La vérification a bloqué la commande.');
  expect(model.toolResult('o1')).toMatch(/a safety check blocked this action/);
  await blocked.getByRole('button', { name: 'Autoriser quand même' }).click();
  await expect(page.locator('.aic-answer').last()).toContainText('Votre commande 1 est passée.');
  await expect(blocked).toHaveCount(0);
  await expect(page.locator('.aic-tool-approved')).toHaveText('Validée');
  expect(model.toolResult('o1_allowed')).toMatch(/"order":1,"title":"Piranesi"/);
  expect(model.classified).toHaveLength(1);

  await ask(page, 'Posez votre question', 'Je cherche quatre livres');
  const card = page.locator('.aic-approval[data-state="pending"]');
  await expect(card).toContainText('Trop d\'actions ont été bloquées.');
  await expect(page.locator('.aic-approval[data-state="blocked"]')).toHaveCount(3);
  expect(model.classified).toHaveLength(4);
  await card.getByRole('button', { name: 'Valider', exact: true }).click();
  await expect(page.locator('.aic-answer').last()).toHaveText('Votre commande 2 est passée.');
  expect(model.toolResult('a4')).toMatch(/"order":2,"title":"The Left Hand of Darkness"/);

  // The approval on that card returned the chat to Auto: the next order goes to the classifier, with no card.
  await ask(page, 'Posez votre question', 'Je cherche Gilead');
  await expect(page.locator('.aic-answer').last()).toHaveText('Votre commande 3 est passée.');
  expect(model.classified).toHaveLength(5);
  await expect(page.locator('.aic-approval[data-state="pending"]')).toHaveCount(0);
});
