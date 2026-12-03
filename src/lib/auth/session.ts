const SESSION_COOKIE_NAME = 'ra_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return process.env.DASHBOARD_AUTH_SECRET || '';
}

export function isAuthEnabled(): boolean {
  return process.env.DASHBOARD_AUTH_ENABLED === 'true';
}

async function hmacSign(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function createSessionToken(email: string): Promise<string> {
  const secret = getSecret();
  if (!secret) {
    throw new Error('DASHBOARD_AUTH_SECRET is not configured');
  }
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = btoa(JSON.stringify({ email, exp }));
  const sig = await hmacSign(payload, secret);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string | undefined): Promise<{ email: string } | null> {
  if (!token) return null;
  const secret = getSecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const expectedSig = await hmacSign(payload, secret);
  if (!constantTimeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(atob(payload)) as { email?: string; exp?: number };
    if (!parsed.email || !parsed.exp) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return { email: parsed.email };
  } catch {
    return null;
  }
}

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };

/**
 * Route-level authorization check for server-side API endpoints.
 * Returns null if authorized (or if auth is disabled in demo mode),
 * or a 401 JSON response if unauthorized.
 */
export async function requireApiSession(
  cookies: { get: (name: string) => { value: string } | undefined }
): Promise<Response | null> {
  if (!isAuthEnabled()) {
    return null;
  }
  const token = cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}
