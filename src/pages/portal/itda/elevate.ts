import type { APIRoute } from 'astro';
import { itdaUnlockMatches } from '../../../lib/auth';
import { db, writeAudit } from '../../../lib/db';

export const prerender = false;

/** ITDA types the unlock secret on the desk; it lives in `ITDA_SUPER_UNLOCK`, not the repo. */
export const POST: APIRoute = async ({ request, locals }) => {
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

  await db().prepare(`UPDATE members SET role = 'super' WHERE email = ?`).bind(me.email).run();
  await writeAudit({
    actorEmail: me.email,
    actorName: me.name,
    action: 'itda_super_unlock',
    entity: me.email,
    detail: 'self',
    ip: request.headers.get('cf-connecting-ip') ?? '',
  });

  return new Response(JSON.stringify({ ok: true, href: '/portal/workspace' }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
};
