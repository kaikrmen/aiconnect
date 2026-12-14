// TensorPass's gateway as the demo's end to end tests play it, with a visitor who signed in with TensorPass on an
// earlier visit. The gateway answers each route's preflight, reports the plan the test turns on, and streams the
// played model's answer, which a test can hold until it lets the answer go, or fails the chat or the plans' read. A
// test that plays a whole conversation gives `script`, which answers each request with text or tool calls.

import type { BrowserContext, Page, Route } from '@playwright/test';

export const SITE_KEY = 'tpk_e2eSiteKeyOfTheDemo0000';
export const GATEWAY = 'https://plan.tensorpass.app';
export const CORS = {
  'access-control-allow-origin': 'http://localhost:4615',
  'access-control-allow-headers': 'authorization, content-type, http-referer, x-title, x-tensorpass-dev-id',
  'access-control-allow-methods': 'GET, POST',
};

const PLANS = [
  { id: 'light', name: 'Light', levels: ['quick'], price: { amount: 500, currency: 'usd' } },
  { id: 'pro', name: 'Pro', levels: ['quick', 'smart'], price: { amount: 2000, currency: 'usd' } },
  { id: 'max', name: 'Max', levels: ['quick', 'smart', 'expert'], price: { amount: 5000, currency: 'usd' } },
];
export const BILLING_PAGE = `${GATEWAY}/billing?ticket=t1&view=subscribe&plan=pro&from=site`;

// A request to the played model, as the page sends it in the OpenAI chat format.
export interface PlayedRequest {
  messages: { role: string; content: unknown; tool_call_id?: string }[];
  response_format?: unknown;
}

export interface PlayedCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

// What the played model answers: text, or the tool calls it asks for after the text it writes first.
export type PlayedAnswer = string | { text?: string; calls: PlayedCall[] };

export interface PlayedPlan {
  active: boolean;
  // What the played model answers, 'Try Piranesi.' unless the test sets it.
  answer?: string;
  // Holds each answer until the test calls `release`, so a test can act while the answer streams.
  hold?: boolean;
  // The chat, or the read of the account's plans, fails with a 500 while it is set.
  chatFails?: boolean;
  plansFail?: boolean;
  // Answers each request in place of `answer`.
  script?: (request: PlayedRequest) => PlayedAnswer;
}

export interface PlayedGateway {
  // Sends the oldest answer held.
  release: () => Promise<void>;
}

const streamed = (content: string) => (
  `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`
);

const event = (delta: unknown, finishReason: string | null) => (
  `data: ${JSON.stringify({ choices: [{ delta, finish_reason: finishReason }] })}\n\n`
);

// The tool calls of an answer as the stream gives them, after the text the model writes first.
function streamedCalls({ text, calls }: { text?: string; calls: PlayedCall[] }): string {
  const toolCalls = calls.map((call, index) => ({
    index, id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.arguments) },
  }));
  const opening = text ? event({ content: text }, null) : '';
  return `${opening}${event({ tool_calls: toolCalls }, 'tool_calls')}data: [DONE]\n\n`;
}

function scripted(route: Route, plan: PlayedPlan): string {
  const answer = plan.script!(route.request().postDataJSON() as PlayedRequest);
  return typeof answer === 'string' ? streamed(answer) : streamedCalls(answer);
}

const SERVER_ERROR = { error: { type: 'server_error', message: 'The gateway failed.' } };

function answerChat(route: Route, plan: PlayedPlan) {
  if (plan.chatFails) {
    return route.fulfill({ status: 500, headers: CORS, json: SERVER_ERROR });
  }
  if (!plan.active) {
    const error = { type: 'plan_error', code: 'plan_inactive', message: 'This plan has no active subscription.' };
    return route.fulfill({ status: 402, headers: CORS, json: { error } });
  }
  return route.fulfill({
    headers: { ...CORS, 'content-type': 'text/event-stream' },
    body: plan.script ? scripted(route, plan) : streamed(plan.answer ?? 'Try Piranesi.'),
  });
}

function answerPlanRoute(route: Route, plan: PlayedPlan) {
  const { pathname } = new URL(route.request().url());
  if (pathname === '/_plan/web/subscription' && plan.plansFail) {
    return route.fulfill({ status: 500, headers: CORS, json: SERVER_ERROR });
  }
  if (pathname === '/_plan/web/subscription') {
    return route.fulfill({ headers: CORS, json: { status: plan.active ? 'active' : 'none', plans: PLANS } });
  }
  if (pathname === '/_plan/web/billing-page') {
    return route.fulfill({ headers: CORS, json: { url: BILLING_PAGE } });
  }
  if (pathname === '/billing') {
    return route.fulfill({ contentType: 'text/html', body: '<title>TensorPass billing</title>' });
  }
  return route.fulfill({ headers: CORS, json: {} });
}

// TensorPass's gateway for an account whose plan the test turns on, with every route answering its preflight.
export async function playGateway(context: BrowserContext, plan: PlayedPlan): Promise<PlayedGateway> {
  const held: Route[] = [];
  await context.route(`${GATEWAY}/**`, (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (new URL(route.request().url()).pathname !== '/v1/chat/completions') {
      return answerPlanRoute(route, plan);
    }
    if (plan.hold) {
      held.push(route);
      return undefined;
    }
    return answerChat(route, plan);
  });
  return {
    release: async () => {
      const route = held.shift();
      if (route) {
        await answerChat(route, plan);
      }
    },
  };
}

// A visitor who signed in with TensorPass on an earlier visit: the token waits in the site's storage. It is put
// there once per tab, so a sign out holds across the test's reloads.
export async function signedIn(page: Page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-seeded')) {
      sessionStorage.setItem('e2e-seeded', '1');
      localStorage.setItem('aiconnect:web-account', JSON.stringify({
        account: 'tensorpass', accessToken: 'tpp-1', refreshToken: 'tpr-1', expiresAt: Date.now() + 600_000,
      }));
    }
  });
}
