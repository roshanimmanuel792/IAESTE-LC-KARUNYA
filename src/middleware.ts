import { defineMiddleware } from 'astro:middleware';
import {
  canAccess,
  desks,
  elevateCookie,
  elevateFromCookie,
  emailFromSession,
  isReadOnlyPortal,
  sessionCookie,
  type Desk,
  type Member,
} from './lib/auth';
import { db, writeNotification } from './lib/db';

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname.replace(/\/$/, '') || '/';

  // Looked up when a session cookie exists so public SSR pages can hide member-only CTAs.
  const email = emailFromSession(ctx.cookies.get(sessionCookie)?.value);
  let member = email ? await db().prepare('SELECT * FROM members WHERE email = ?').bind(email).first<Member>() : null;
  const elev = elevateFromCookie(ctx.cookies.get(elevateCookie)?.value);
  if (
    member?.role === 'itda' &&
    elev &&
    elev.email === member.email &&
    elev.epoch === (member.elevate_epoch ?? 0)
  ) {
    member = { ...member, role: 'super' };
  }
  ctx.locals.member = member;

  if (!path.startsWith('/portal')) return next();

  const open =
    path === '/portal/login' ||
    path === '/portal/logout' ||
    path === '/portal/join' ||
    path === '/portal/me' ||
    path.startsWith('/portal/auth/');
  const desk = path.split('/')[2] as Desk | undefined;

  // Read-only Super / coordinator: block mutating desk POSTs (preference fill + tickets allowed).
  if (
    member &&
    isReadOnlyPortal(member.role) &&
    ctx.request.method !== 'GET' &&
    ctx.request.method !== 'HEAD' &&
    !open
  ) {
    const allowPref = member.role === 'coordinator' && path.startsWith('/portal/preferences');
    const allowTicket =
      path.startsWith('/portal/tickets') &&
      (member.role === 'super_ro' || member.role === 'coordinator');
    if (!allowPref && !allowTicket) {
      await writeNotification({
        email: member.email,
        title: 'This account is view-only',
        body: 'You can’t change portal data from this account. Send a ticket to IT-DA if you need something updated.',
        href: '/portal/tickets',
      });
      const back = path.startsWith('/portal/') ? path : '/portal/workspace';
      return ctx.redirect(`${back}?msg=readonly`);
    }
  }

  let res: Response;
  if (open) res = await next();
  else if (!email) res = ctx.redirect(`/portal/login?next=${encodeURIComponent(path + ctx.url.search)}`);
  else if (!member) res = ctx.redirect('/portal/join');
  // Wrong desk: plain 404, as for a page that doesn't exist, so nothing is revealed.
  else if (
    desk &&
    desks.includes(desk) &&
    !canAccess(member.role, desk, member.desk_access ?? '')
  )
    res = new Response('Not found', { status: 404 });
  else res = await next();

  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Cache-Control', 'private, no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  res.headers.set('X-Content-Type-Options', 'nosniff');
  return res;
});
