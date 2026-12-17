import type { APIRoute } from 'astro';
import { elevateCookie, itdaUnlockMatches, makeElevate, sessionAge } from '../../../lib/auth';
import { writeAudit } from '../../../lib/db';
import { unlockLimit } from '../../../lib/limit';

export const prerender = false;

/** ITDA types the unlock secret; Super lasts until sign-out. Secret is `ITDA_SUPER_UNLOCK`. */
export const POST: APIRoute = async ({ request, locals, cookies, url, redirect }) => {
  const me = locals.member;
  if (!me || me.role !== 'itda') return new Response('Forbidden', { status: 403 });

  const ip = request.headers.get('cf-connecting-ip') ?? me.email;
  const limitKey = `${me.email}:${ip}`;
  if (!(await unlockLimit.hit(limitKey))) {
    const ctypeEarly = request.headers.get('content-type') ?? '';
    if (ctypeEarly.includes('application/json')) {
      return new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
      });
    }
    return new Response('Too many attempts', { status: 429 });
  }

  let keyword = '';
  const ctype = request.headers.get('content-type') ?? '';
  if (ctype.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { keyword?: string } | null;
    keyword = String(body?.keyword ?? '');
  } else {
    const form = await request.formData();
    keyword = String(form.get('keyword') ?? '');
  }

  if (!itdaUnlockMatches(keyword)) {
    if (ctype.includes('application/json')) {
      return new Response(JSON.stringify({ ok: false, error: 'bad_keyword' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
      });
    }
    return new Response('Not found', { status: 404 });
  }
  await unlockLimit.clear(limitKey);

  cookies.set(elevateCookie, makeElevate(me.email, me.elevate_epoch ?? 0), {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: sessionAge,
  });
  await writeAudit({
    actorEmail: me.email,
    actorName: me.name,
    action: 'itda_super_unlock',
    entity: me.email,
    detail: 'session',
    ip: request.headers.get('cf-connecting-ip') ?? '',
  });

  if (!ctype.includes('application/json')) return redirect('/portal/workspace');
  return new Response(JSON.stringify({ ok: true, href: '/portal/workspace' }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
};
