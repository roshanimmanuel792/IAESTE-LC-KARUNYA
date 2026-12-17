import type { APIRoute } from 'astro';
import {
  elevateCookie,
  finishGoogle,
  home,
  makeSession,
  oauthCookie,
  oauthNext,
  oauthStateMatches,
  safeNext,
  sessionAge,
  sessionCookie,
  type Member,
} from '../../../lib/auth';
import { db, writeAudit } from '../../../lib/db';

export const prerender = false;
export const GET: APIRoute = async ({ url, cookies, redirect, clientAddress, request }) => {
  const saved = cookies.get(oauthCookie)?.value;
  // Burn the one-time cookie only after state matches (or after finishGoogle validates it).
  // A cross-site top-level GET with SameSite=Lax must not abort an in-progress login.
  if (url.searchParams.get('error')) {
    if (oauthStateMatches(saved, url.searchParams.get('state'))) {
      cookies.delete(oauthCookie, { path: '/portal/auth' });
    }
    return redirect('/portal/login?error=failed'); // e.g. the user pressed Cancel at Google
  }

  const result = await finishGoogle(url.origin, url, saved);
  cookies.delete(oauthCookie, { path: '/portal/auth' });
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

  await writeAudit({
    actorEmail: member.email,
    actorName: member.name,
    action: 'login',
    entity: member.email,
    detail: member.role,
    ip: request.headers.get('cf-connecting-ip') ?? clientAddress ?? '',
  });

  return redirect(safeNext(oauthNext(saved)) ?? home(member.role));
};
