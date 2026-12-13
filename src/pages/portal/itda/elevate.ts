import type { APIRoute } from 'astro';
import { elevateCookie, itdaUnlockMatches, makeElevate, sessionAge } from '../../../lib/auth';
import { writeAudit } from '../../../lib/db';

export const prerender = false;

/** ITDA types the unlock secret; Super lasts until sign-out. Secret is `ITDA_SUPER_UNLOCK`. */
export const POST: APIRoute = async ({ request, locals, cookies, url }) => {
  const me = locals.member;
  if (!me || me.role !== 'itda') return new Response('Forbidden', { status: 403 });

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
    return new Response(JSON.stringify({ ok: false, error: 'bad_keyword' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });
  }

  cookies.set(elevateCookie, makeElevate(me.email), {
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

  return new Response(JSON.stringify({ ok: true, href: '/portal/workspace' }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
};
