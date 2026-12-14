// The demo's authenticator app code: a time based one time password of RFC 6238, the six digits an authenticator app
// shows from a shared secret, renewed every 30 seconds. The demo's visitors share one secret, which the playground
// prints so a person can add it to an authenticator app, and which the end to end test reads to type the code. As RFC
// 6238 asks of a verifier, a visitor's code serves once: a code seen over the visitor's shoulder or sent twice cannot
// confirm a second action within its step.

import { createHmac, timingSafeEqual } from 'node:crypto';

// The secret in base32, as an authenticator app takes it.
export const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

const STEP_SECONDS = 30;
const DIGITS = 6;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Bytes(text: string): Buffer {
  let bits = '';
  for (const letter of text.replace(/=+$/, '').toUpperCase()) {
    const value = BASE32.indexOf(letter);
    if (value < 0) {
      throw new Error(`${letter} is not a base32 letter`);
    }
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
}

// The code of the 30 second step that holds `time`, in milliseconds since the epoch.
export function totpCode(secret: string, time: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / STEP_SECONDS)));
  const hash = createHmac('sha1', base32Bytes(secret)).update(counter).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const value = (hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(value).padStart(DIGITS, '0');
}

const sameCode = (expected: string, code: string): boolean =>
  expected.length === code.length && timingSafeEqual(Buffer.from(expected), Buffer.from(code));

// The step `code` belongs to, among the step that holds `time` and the step on either side, as authenticator apps and
// clocks drift by a few seconds, or null when it matches none.
function matchingStep(secret: string, code: string, time: number): number | null {
  for (const offset of [-1, 0, 1]) {
    const at = time + offset * STEP_SECONDS * 1000;
    if (sameCode(totpCode(secret, at), code)) {
      return Math.floor(at / 1000 / STEP_SECONDS);
    }
  }
  return null;
}

// Whether `code` is a code of the step that holds `time` or of the step on either side.
export function totpMatches(secret: string, code: string, time: number): boolean {
  return matchingStep(secret, code, time) !== null;
}

// The last step each visitor spent a code of, in the server's memory as the demo keeps its passkeys.
const spentSteps = new Map<string, number>();

// Spends the visitor's code: it holds when it matches and belongs to a step later than the last one the visitor spent.
export function spendTotp(visitor: string, secret: string, code: string, time: number): boolean {
  const step = matchingStep(secret, code, time);
  if (step === null || step <= (spentSteps.get(visitor) ?? -1)) {
    return false;
  }
  spentSteps.set(visitor, step);
  return true;
}
