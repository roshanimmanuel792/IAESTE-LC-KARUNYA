import type { APIRoute } from 'astro';
import { elevateCookie, emailFromSession, sessionCookie, type Member } from '../../lib/auth';
import { db, writeAudit } from '../../lib/db';

// POST only: the site prefetches links on hover, so a GET link would sign people out just by hovering.
export const prerender = false;
export const POST: APIRoute = async ({ cookies, redirect, request, clientAddress }) => {
  const email = emailFromSession(cookies.get(sessionCookie)?.value);
  if (email) {
    const member = await db().prepare('SELECT * FROM members WHERE email = ?').bind(email).first<Member>();
    if (member) {
      await writeAudit({
        actorEmail: member.email,
        actorName: member.name,
        action: 'logout',
        entity: member.email,
        detail: member.role,
        ip: request.headers.get('cf-connecting-ip') ?? clientAddress ?? '',
      });
    }
  }
  cookies.delete(sessionCookie, { path: '/' });
  cookies.delete(elevateCookie, { path: '/' });
  return redirect('/portal/login');
};
