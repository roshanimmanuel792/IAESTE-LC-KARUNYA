import type { APIRoute } from 'astro';
import { db, type Ticket } from '../../../lib/db';
import { canViewTickets, parseTicketKind } from '../../../lib/members';

export const prerender = false;

const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Excel-ready CSV of one ticket queue (student → Admin sheet, desk → IT-DA sheet). */
export const GET: APIRoute = async ({ url, locals }) => {
  const me = locals.member;
  if (!me) return new Response('Forbidden', { status: 403 });
  const kind = parseTicketKind(url.searchParams.get('kind'));
  if (!kind || !canViewTickets(me.role, kind)) return new Response('Not found', { status: 404 });

  const { results } = await db()
    .prepare(`SELECT * FROM tickets WHERE kind = ? ORDER BY created_at DESC`)
    .bind(kind)
    .all<Ticket>();

  const rows = [
    ['When (UTC)', 'Status', 'From name', 'From email', 'From role', 'Subject', 'Details', 'Closed at', 'Closed by'],
    ...(results ?? []).map((t) => [
      t.created_at, t.status, t.from_name, t.from_email, t.from_role, t.subject, t.body, t.closed_at, t.closed_by,
    ]),
  ];
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const name = kind === 'student' ? 'IAESTE-student-tickets.csv' : 'IAESTE-desk-tickets.csv';
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
};
