// The shop's side of the second factor and the second person, as a site writes it: its rules put the refund behind
// the visitor's factor and the deletion behind the store manager, and its callbacks reach the demo server's routes
// (server/approval/approvalRoutes.ts). A passkey goes through WebAuthn: a visitor without one registers it first, then
// confirms the action with it. A code is the authenticator app's code, which the server checks. The server answers a
// factor that holds with the call's one time approval token. The manager's decision comes back as a server sent
// event, which the chat waits for while the visitor's page is open.

import type {
  ApprovalPolicy, ApprovalRule, CosignOutcome, CosignRequest, CosignTicket, VerifyRequest,
} from '@tensorpass/aiconnect';
import { DELETE_ORDER, REFUND_ORDER } from '../shopActionNames.ts';

export type DemoFactor = 'passkey' | 'code';

export const SECOND_FACTOR_RULES: ApprovalRule[] = [
  { tool: REFUND_ORDER, effect: 'verify' },
  { tool: DELETE_ORDER, effect: 'cosign' },
];

const fromBase64url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')),
  (letter) => letter.charCodeAt(0));
const toBase64url = (buffer: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api/approval${path}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(((await response.json()) as { error: string }).error);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const callOf = ({ call }: { call: VerifyRequest['call'] }) => ({ name: call.name, arguments: call.arguments });

interface Challenge {
  challenge: string;
  passkeys: string[];
  rpId: string;
  user: string;
}

async function registerPasskey(signal?: AbortSignal): Promise<void> {
  const { challenge, rpId, user } = await post<Challenge>('/passkey/challenge', {});
  const credential = await navigator.credentials.create({ signal, publicKey: {
    challenge: fromBase64url(challenge), rp: { id: rpId, name: 'Bookshop demo' },
    user: { id: fromBase64url(user), name: 'visitor', displayName: 'Bookshop visitor' },
    pubKeyCredParams: [-7, -8, -257].map((alg) => ({ type: 'public-key' as const, alg })),
    authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' }, attestation: 'none',
  } }) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAttestationResponse;
  await post('/passkey/register', {
    id: credential.id, clientDataJSON: toBase64url(response.clientDataJSON),
    publicKey: toBase64url(response.getPublicKey()!), algorithm: response.getPublicKeyAlgorithm(),
  });
}

async function confirmWithPasskey(request: VerifyRequest): Promise<string> {
  let options = await post<Challenge>('/passkey/challenge', {});
  if (options.passkeys.length === 0) {
    await registerPasskey(request.signal);
    options = await post<Challenge>('/passkey/challenge', {});
  }
  const credential = await navigator.credentials.get({ signal: request.signal, publicKey: {
    challenge: fromBase64url(options.challenge), rpId: options.rpId, userVerification: 'preferred',
    allowCredentials: options.passkeys.map((id) => ({ type: 'public-key' as const, id: fromBase64url(id) })),
  } }) as PublicKeyCredential;
  const response = credential.response as AuthenticatorAssertionResponse;
  const passkey = {
    id: credential.id, clientDataJSON: toBase64url(response.clientDataJSON),
    authenticatorData: toBase64url(response.authenticatorData), signature: toBase64url(response.signature),
  };
  return (await post<{ token: string }>('/verify', { call: callOf(request), passkey })).token;
}

async function confirmWithCode(request: VerifyRequest): Promise<string> {
  return (await post<{ token: string }>('/verify', { call: callOf(request), code: request.code })).token;
}

function outcomeOf(ticket: CosignTicket, signal: AbortSignal): Promise<CosignOutcome> {
  return new Promise((resolve, reject) => {
    const source = new EventSource(`/api/approval/cosign/outcome?id=${encodeURIComponent(ticket.id)}`);
    source.onmessage = (event) => {
      source.close();
      resolve(JSON.parse(event.data as string) as CosignOutcome);
    };
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) {
        reject(new Error('The outcome of the request could not be read.'));
      }
    };
    signal.addEventListener('abort', () => {
      source.close();
      reject(signal.reason);
    }, { once: true });
  });
}

// The policy's side of the two checks, with the factor the playground shows and the manager's delay, 24 hours unless
// the playground's address sets one.
export function secondFactorPolicy(factor: DemoFactor, cosignTimeoutMs?: number): Partial<ApprovalPolicy> {
  return {
    factor,
    verifyAction: factor === 'passkey' ? confirmWithPasskey : confirmWithCode,
    requestCosign: (request: CosignRequest) => post('/cosign', { call: callOf(request), expiresAt: request.expiresAt }),
    withdrawCosign: (ticket) => post('/cosign/withdraw', { id: ticket.id }),
    cosignOutcome: outcomeOf,
    ...(cosignTimeoutMs ? { cosignTimeoutMs } : {}),
  };
}
