// The demo's authenticator app secret, which a person adds to an authenticator app to type the shop's codes. The demo
// server gives it (server/approval/totp.ts): a real site gives each account its own secret once, at enrolment.

import { useEffect, useState } from 'react';

export function DemoTotpSecret() {
  const [secret, setSecret] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/approval/totp', { signal: controller.signal })
      .then((response) => response.json() as Promise<{ secret: string }>)
      .then(({ secret: given }) => setSecret(given), () => undefined);
    return () => controller.abort();
  }, []);
  if (!secret) {
    return null;
  }
  return <span className="playground-secret">Authenticator secret <code dir="ltr">{secret}</code></span>;
}
