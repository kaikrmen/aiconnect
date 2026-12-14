// OpenRouter for a visitor without the wallet: the site sends the visitor to OpenRouter's sign in with a
// PKCE challenge, OpenRouter sends them back with a code, and the page trades it for a key bound to the
// visitor's own credits. Every answer is billed to them. OpenRouter returns the sign in's state with the
// code, and leaves it out of a refusal. A key can only be deleted from the visitor's OpenRouter account, so
// the sign in asks for a key that expires and is labelled with the site, and the sign out shows the visitor
// the key's page, where they delete it. What the model reads besides text comes from OpenRouter's public model
// catalog, which needs no key.
// https://openrouter.ai/docs/use-cases/oauth-pkce

import type { ReadableParts } from '../types.ts';
import type { WebAccount, WebAccountContext } from './webAccount.ts';
import { jsonOf, replyMessage, WEB_ACCOUNT_NAMES } from './webAccount.ts';
import { webSession } from './openAiCompatibleSession.ts';
import type { HttpFetch } from './openAiCompatibleSession.ts';

const AUTHORIZE_URL = 'https://openrouter.ai/auth';
const KEY_EXCHANGE_URL = 'https://openrouter.ai/api/v1/auth/keys';
const CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
// The catalog's entry of one model, `{author}/{slug}/endpoints`, whose `architecture.input_modalities` lists what
// the model reads: `image` for images and `file` for PDFs it reads whole (https://openrouter.ai/openapi.yaml).
const MODEL_URL = 'https://openrouter.ai/api/v1/models/';
// How long a question waits for the catalog before it goes as to a model that does not say what it reads.
const CATALOG_WAIT_MS = 5000;
// A key's page on OpenRouter, named by the SHA-256 of the key in lowercase hexadecimal; it opens for the
// key's owner only.
const KEY_PAGE_URL = 'https://openrouter.ai/keys/';
// The life OpenRouter's sign in page prefills for the key, one of the values its docs list. A key the
// visitor never deletes stops after 30 days, and the visitor then signs in again.
const KEY_EXPIRATION = '30-days';
// OpenRouter's Auto Router, which picks the model for each prompt.
export const OPENROUTER_DEFAULT_MODEL = 'openrouter/auto';
const NAME = WEB_ACCOUNT_NAMES.openrouter;

// OpenRouter credits the site that sent the call by these two headers.
function siteHeaders(): Record<string, string> {
  const origin = globalThis.location?.origin;
  return origin ? { 'HTTP-Referer': origin, 'X-Title': globalThis.location.host } : {};
}

// The catalog's address of a model id such as `openai/gpt-4o-mini` or `meta-llama/llama-3.3-70b-instruct:free`.
function modelUrl(model: string): string {
  return `${MODEL_URL}${model.split('/').map(encodeURIComponent).join('/')}/endpoints`;
}

// What the model reads besides text, as the catalog lists it. A model the catalog does not list, or a catalog that
// cannot be reached or answers too late, fails: what the model reads stays unknown.
async function catalogReads(send: HttpFetch, model: string): Promise<ReadableParts> {
  const response = await send(modelUrl(model), { method: 'GET', signal: AbortSignal.timeout(CATALOG_WAIT_MS) });
  const body = await jsonOf(response);
  const architecture = (body.data as { architecture?: { input_modalities?: unknown } } | undefined)?.architecture;
  const modalities = architecture?.input_modalities;
  if (!response.ok || !Array.isArray(modalities)) {
    throw new Error(replyMessage(body, `${NAME}'s catalog answered ${response.status} for ${model}`));
  }
  return { image: modalities.includes('image'), pdf: modalities.includes('file') };
}

async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function openRouterAccount(model: string, context: WebAccountContext = {}): WebAccount {
  const send: HttpFetch = context.fetch ?? fetch;
  return {
    id: 'openrouter',
    name: NAME,
    model,
    authorizeUrl({ redirectUri, state, challenge }) {
      const url = new URL(AUTHORIZE_URL);
      // The key's label names the site, the host of the return address, on the visitor's keys page.
      url.search = new URLSearchParams({
        callback_url: redirectUri, code_challenge: challenge, code_challenge_method: 'S256', state,
        key_label: new URL(redirectUri).host, expiration: KEY_EXPIRATION,
      }).toString();
      return url.toString();
    },
    async exchange({ code, verifier, signal }) {
      const response = await send(KEY_EXCHANGE_URL, {
        method: 'POST',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
      });
      const body = await jsonOf(response);
      if (!response.ok || typeof body.key !== 'string') {
        throw new Error(replyMessage(body, `${NAME} answered ${response.status}`));
      }
      return { account: 'openrouter', key: body.key };
    },
    session(store, onSignedOut) {
      return webSession({
        providerId: 'openrouter',
        providerName: NAME,
        model,
        endpoint: CHAT_URL,
        headers: siteHeaders(),
        fetch: context.fetch,
        credential: async () => {
          const held = store.read();
          return held?.account === 'openrouter' ? held : null;
        },
        renew: async () => null,
        onRefused: onSignedOut,
      });
    },
    reads: () => catalogReads(send, model),
    toolImages: true,
    // Deleting a key takes a management key of the visitor's account, which the page never holds: the key
    // stays active, and `keyPage` tells the visitor where to delete it.
    revoke: async () => undefined,
    keyPage: async (credential) => {
      if (credential.account !== 'openrouter') {
        throw new Error('Only an OpenRouter key has a page on OpenRouter');
      }
      return KEY_PAGE_URL + await sha256Hex(credential.key);
    },
  };
}
