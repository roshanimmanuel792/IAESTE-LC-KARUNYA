import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env as cf } from 'cloudflare:workers';
import { checkIdToken, domain, type GoogleResult } from './members';

export * from './members';

export const sessionCookie = 'portal';
export const elevateCookie = 'portal_elevated';
export const sessionAge = 60 * 60 * 8;
export const oauthCookie = 'portal_oauth';

// Secrets: `wrangler secret put` in production, .env locally.
const env = (k: string) => (cf as unknown as Record<string, string | undefined>)[k];

const itdaUnlockWant = () => (env('ITDA_SUPER_UNLOCK') ?? process.env.ITDA_SUPER_UNLOCK ?? '').trim().toLowerCase();

/** True when the typed buffer is long enough to count as a real unlock attempt (keystroke buffers stay short until then). */
export function itdaUnlockAttemptable(typed: string) {
  const want = itdaUnlockWant();
  return !!want && typed.trim().length >= want.length;
}

/** Compare a typed unlock phrase to `ITDA_SUPER_UNLOCK` without leaking length. Extra keys before the phrase still match. */
export function itdaUnlockMatches(typed: string) {
  const want = itdaUnlockWant();
  if (!want) return false;
  const got = typed.trim().toLowerCase();
  // Always hash fixed-width inputs so short guesses do not take a faster path.
  const suffix = got.length >= want.length ? got.slice(-want.length) : got.padEnd(want.length, '\0');
  const a = createHash('sha256').update(suffix).digest();
  const b = createHash('sha256').update(want).digest();
  const equal = timingSafeEqual(a, b);
  return got.length >= want.length && equal;
}
const secret = () => env('PORTAL_SECRET') ?? '';
const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url');
const unb64 = (s: string) => Buffer.from(s, 'base64url').toString();
const sign = (v: string) => createHmac('sha256', secret()).update(v).digest('base64url');
const valid = (body: string, sig: string) => {
  const x = createHmac('sha256', 'cmp').update(sign(body)).digest(), y = createHmac('sha256', 'cmp').update(sig).digest(); // equal lengths
  return timingSafeEqual(x, y);
};

/** Signed "a.b.c" value whose parts are base64url, so emails with dots survive. */
function seal(parts: string[]) {
  const body = parts.map(b64).join('.');
  return `${body}.${sign(body)}`;
}
function unseal(token: string | undefined, count: number): string[] | null {
  if (!token || !secret()) return null; // fail closed when unconfigured
  const all = token.split('.');
  if (all.length !== count + 1) return null;
  const body = all.slice(0, count).join('.');
  return valid(body, all[count]) ? all.slice(0, count).map(unb64) : null;
}

// ---------- session ----------

export const makeSession = (email: string) => seal([email, String(Date.now() + sessionAge * 1000)]);

export function emailFromSession(token?: string) {
  const parts = unseal(token, 2);
  return parts && Number(parts[1]) > Date.now() ? parts[0] : null;
}

/** ITDA keyword unlock for this browser session only (cleared on sign-out). Purpose bit + elevate_epoch stop reuse after role change. */
export const makeElevate = (email: string, epoch: number) =>
  seal(['elev', email, String(epoch), String(Date.now() + sessionAge * 1000)]);
export function elevateFromCookie(token?: string): { email: string; epoch: number } | null {
  const parts = unseal(token, 4);
  if (!parts || parts[0] !== 'elev') return null;
  const epoch = Number(parts[2]);
  const exp = Number(parts[3]);
  if (!Number.isFinite(epoch) || !Number.isFinite(exp) || exp <= Date.now()) return null;
  return { email: parts[1], epoch };
}

// ---------- Google sign-in (OAuth 2.0 authorization code + PKCE) ----------

export const googleConfigured = () => !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET') && secret());
const redirectUri = (origin: string) => `${origin}/portal/auth/callback`;

/** Google sign-in URL plus the short-lived cookie that proves the callback belongs to this browser. */
export function startGoogle(origin: string, next: string) {
  const state = randomBytes(16).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const params = new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID')!,
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    hd: domain, // shows only Karunya accounts in Google's picker; still re-checked below
    prompt: 'select_account',
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie: seal([state, verifier, next, String(Date.now() + 600_000)]) };
}

export async function finishGoogle(origin: string, url: URL, cookie: string | undefined): Promise<GoogleResult> {
  const saved = unseal(cookie, 4);
  const [state, verifier, , exp] = saved ?? [];
  if (!saved || Number(exp) < Date.now() || url.searchParams.get('state') !== state) return { error: 'state' };
  const code = url.searchParams.get('code');
  if (!code) return { error: 'failed' };

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      code_verifier: verifier,
      client_id: env('GOOGLE_CLIENT_ID')!,
      client_secret: env('GOOGLE_CLIENT_SECRET')!,
      redirect_uri: redirectUri(origin),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) return console.error('Google token exchange failed', res.status, await res.text()), { error: 'failed' };
  const { id_token } = (await res.json()) as { id_token?: string };
  return checkIdToken(id_token, env('GOOGLE_CLIENT_ID')!);
}

export const oauthNext = (cookie: string | undefined) => unseal(cookie, 4)?.[2] ?? null;
/** True when the callback `state` matches the sealed OAuth cookie (Google cancel redirects include state). */
export const oauthStateMatches = (cookie: string | undefined, state: string | null | undefined) => {
  const parts = unseal(cookie, 4);
  return !!parts && !!state && parts[0] === state;
};
