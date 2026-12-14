// The demo's passkeys, checked the way WebAuthn has a site's server check them, with Node's crypto alone. A visitor
// registers a passkey once: the page sends the credential's id and its public key as the browser gives it
// (`getPublicKey()`, in SubjectPublicKeyInfo), with the signed client data. To confirm an action, the page asks for a
// challenge, the browser signs it with the passkey, and the server checks the client data (its type, its challenge
// and the page's origin), the authenticator data (the site's id and the visitor's presence) and the signature over
// both. Each challenge serves once, and a passkey's id belongs to the first visitor who registers it. The passkeys
// live in the server's memory, standing in for a site's database.

import { createHash, randomBytes, verify } from 'node:crypto';

export interface PasskeyRegistration {
  id: string;
  clientDataJSON: string;
  publicKey: string;
  algorithm: number;
}

export interface PasskeyAssertion {
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
}

interface StoredPasskey {
  visitor: string;
  publicKey: Buffer;
  algorithm: number;
}

// COSE's numbers for the signatures the demo accepts: ECDSA with SHA-256, Ed25519 and RSA PKCS#1 with SHA-256.
const ES256 = -7;
const ED25519 = -8;
const RS256 = -257;
export const PASSKEY_ALGORITHMS = [ES256, ED25519, RS256];
const USER_PRESENT = 0x01;

const passkeys = new Map<string, StoredPasskey>();
const challenges = new Map<string, string>();

const bytes = (base64url: string) => Buffer.from(base64url, 'base64url');

// A fresh challenge for the visitor, which the next registration or confirmation spends.
export function challengeFor(visitor: string): string {
  const challenge = randomBytes(32).toString('base64url');
  challenges.set(visitor, challenge);
  return challenge;
}

// The ids of the visitor's passkeys.
export function passkeysOf(visitor: string): string[] {
  return [...passkeys].filter(([, stored]) => stored.visitor === visitor).map(([id]) => id);
}

// Checks the client data the browser signed: its type, the visitor's last challenge, spent here, and the page's origin.
function checkClientData(visitor: string, clientDataJSON: string, type: string, origin: string): void {
  const data = JSON.parse(bytes(clientDataJSON).toString('utf8')) as { type?: string; challenge?: string;
    origin?: string };
  const challenge = challenges.get(visitor);
  challenges.delete(visitor);
  if (data.type !== type || !challenge || data.challenge !== challenge || data.origin !== origin) {
    throw new Error('The passkey answered another request.');
  }
}

export function registerPasskey(visitor: string, registration: PasskeyRegistration, origin: string): void {
  checkClientData(visitor, registration.clientDataJSON, 'webauthn.create', origin);
  if (!PASSKEY_ALGORITHMS.includes(registration.algorithm)) {
    throw new Error('The passkey signs with an algorithm the demo does not take.');
  }
  const { id, publicKey, algorithm } = registration;
  if (passkeys.has(id)) {
    throw new Error('This passkey is already registered.');
  }
  passkeys.set(id, { visitor, publicKey: bytes(publicKey), algorithm });
}

// Checks a confirmation: the passkey is the visitor's, the client data answers the visitor's challenge on this
// origin, the authenticator data names this site and says the visitor was present, and the signature holds.
export function checkAssertion(visitor: string, assertion: PasskeyAssertion, origin: string, rpId: string): void {
  const stored = passkeys.get(assertion.id);
  if (!stored || stored.visitor !== visitor) {
    throw new Error('This passkey is not yours.');
  }
  checkClientData(visitor, assertion.clientDataJSON, 'webauthn.get', origin);
  const authenticatorData = bytes(assertion.authenticatorData);
  const rpIdHash = createHash('sha256').update(rpId).digest();
  if (!authenticatorData.subarray(0, 32).equals(rpIdHash) || (authenticatorData[32] & USER_PRESENT) === 0) {
    throw new Error('The passkey signed for another site.');
  }
  const clientDataHash = createHash('sha256').update(bytes(assertion.clientDataJSON)).digest();
  const signed = Buffer.concat([authenticatorData, clientDataHash]);
  const key = { key: stored.publicKey, format: 'der' as const, type: 'spki' as const };
  const digest = stored.algorithm === ED25519 ? null : 'sha256';
  if (!verify(digest, signed, key, bytes(assertion.signature))) {
    throw new Error('The passkey\'s signature does not hold.');
  }
}
