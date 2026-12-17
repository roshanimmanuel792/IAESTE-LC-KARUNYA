import type { APIRoute } from 'astro';
import { elevateCookie, itdaUnlockAttemptable, itdaUnlockMatches, makeElevate, sessionAge } from '../../../lib/auth';
import { writeAudit } from '../../../lib/db';
import { unlockLimit } from '../../../lib/limit';

export const prerender = false;

/** ITDA types the unlock secret (invisible keystroke buffer); Super lasts until sign-out. Secret is `ITDA_SUPER_UNLOCK`. */
export const POST: APIRoute = async ({ request, locals, cookies, url, redirect }) => {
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

  const json = ctype.includes('application/json');
  const fail = (status: number, error: string) =>
    json
      ? new Response(JSON.stringify({ ok: false, error }), {
          status,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
        })
      : new Response(status === 429 ? 'Too many attempts' : 'Not found', { status: status === 429 ? 429 : 404 });

  if (itdaUnlockMatches(keyword)) {
    const ip = request.headers.get('cf-connecting-ip') ?? me.email;
    await unlockLimit.clear(`${me.email}:${ip}`);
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
    if (!json) return redirect('/portal/workspace');
    return new Response(JSON.stringify({ ok: true, href: '/portal/workspace' }), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });
  }

  // Incomplete keystroke buffers do not burn the attempt budget.
  if (itdaUnlockAttemptable(keyword)) {
    const ip = request.headers.get('cf-connecting-ip') ?? me.email;
    if (!(await unlockLimit.hit(`${me.email}:${ip}`))) return fail(429, 'rate_limited');
  }
  return fail(400, 'bad_keyword');
};
