import type { APIRoute } from 'astro';
import { elevateCookie, finishGoogle, home, makeSession, oauthCookie, oauthNext, safeNext, sessionAge, sessionCookie, type Member } from '../../../lib/auth';
import { db } from '../../../lib/db';

export const prerender = false;
export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const saved = cookies.get(oauthCookie)?.value;
  cookies.delete(oauthCookie, { path: '/portal/auth' });
  if (url.searchParams.get('error')) return redirect('/portal/login?error=failed'); // e.g. the user pressed Cancel at Google

  const result = await finishGoogle(url.origin, url, saved);
  if ('error' in result) return redirect(`/portal/login?error=${result.error}`);

  // Session for any verified @karunya.edu.in account; non-members go to /portal/join.
  cookies.set(sessionCookie, makeSession(result.email), {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionAge,
  });
  cookies.delete(elevateCookie, { path: '/' });

  const member = await db().prepare('SELECT * FROM members WHERE email = ?').bind(result.email).first<Member>();
  if (!member) return redirect('/portal/join');

  return redirect(safeNext(oauthNext(saved)) ?? home(member.role));
};
