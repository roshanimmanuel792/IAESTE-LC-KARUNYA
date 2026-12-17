import type { APIRoute } from 'astro';
import { db, writeAudit, writeNotification } from '../../../lib/db';
import { ticketLimit } from '../../../lib/limit';
import { parseTicketKind, ticketSubmitKind } from '../../../lib/members';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const me = locals.member;
  if (!me) return new Response('Forbidden', { status: 403 });

  const form = await request.formData();
  if (String(form.get('intent') ?? '') !== 'create') return new Response('Bad request', { status: 400 });

  const allowed = ticketSubmitKind(me.role);
  const kind = parseTicketKind(String(form.get('kind') ?? ''));
  if (!allowed || !kind || kind !== allowed) return new Response('Forbidden', { status: 403 });

  const subject = String(form.get('subject') ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
  const body = String(form.get('body') ?? '').trim().slice(0, 4000);
  if (subject.length < 3 || body.length < 8) {
    return new Response(JSON.stringify({ ok: false, error: 'short' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ip = request.headers.get('cf-connecting-ip') ?? me.email;
  if (!(await ticketLimit.hit(`${me.email}:${ip}`))) {
    return new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const id = crypto.randomUUID();
  await db()
    .prepare(
      `INSERT INTO tickets (id, kind, subject, body, from_email, from_name, from_role)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, kind, subject, body, me.email, me.name, me.role)
    .run();
  await writeAudit({
    actorEmail: me.email,
    actorName: me.name,
    action: 'ticket_created',
    entity: id,
    detail: `${kind}: ${subject}`.slice(0, 160),
    ip: request.headers.get('cf-connecting-ip') ?? '',
  });

  // Student tickets → Admin + President; desk tickets → IT-DA + President.
  const roles = kind === 'student' ? `('admin','president','super')` : `('itda','president','super')`;
  const { results: recipients } = await db()
    .prepare(`SELECT email FROM members WHERE role IN ${roles}`)
    .all<{ email: string }>();
  const href = `/portal/tickets?kind=${kind}`;
  const title = kind === 'student' ? 'New student ticket' : 'New desk ticket';
  await Promise.all(
    (recipients ?? [])
      .filter((r) => r.email !== me.email)
      .map((r) =>
        writeNotification({
          email: r.email,
          title,
          body: `${me.name}: ${subject}`,
          href,
        }),
      ),
  );

  return new Response(JSON.stringify({ ok: true, id }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
};
