import type { APIRoute } from 'astro';
import { db, type IncomingCandidate } from '../../../lib/db';
import { fillAttendancePdf, parseYearMonth } from '../../../lib/attendanceSheet';

export const prerender = false;

type Assets = { fetch: (r: Request) => Promise<Response> };

export const GET: APIRoute = async ({ url, locals }) => {
  const internId = (url.searchParams.get('intern') ?? '').slice(0, 36);
  const intern = internId
    ? await db().prepare('SELECT * FROM inbound_candidates WHERE id = ?').bind(internId).first<IncomingCandidate>()
    : null;

  const ym = parseYearMonth(url.searchParams.get('month') ?? '');
  if (!ym) return new Response('Pick a month on the Incoming desk.', { status: 400 });

  const templateUrl = new URL('/downloads/IAESTE-inbound-attendance-sheet.pdf', url);
  const assets = (locals as { runtime?: { env?: { ASSETS?: Assets } } }).runtime?.env?.ASSETS;
  const src = await (assets ? assets.fetch(new Request(templateUrl)) : fetch(templateUrl));
  if (!src.ok) return new Response('Attendance template missing.', { status: 500 });

  const pdf = await fillAttendancePdf(new Uint8Array(await src.arrayBuffer()), {
    name: (url.searchParams.get('name') ?? intern?.full_name ?? '').trim().slice(0, 100),
    reg: (url.searchParams.get('reg') ?? '').trim().slice(0, 40),
    supervisor: (url.searchParams.get('supervisor') ?? intern?.supervisor ?? '').trim().slice(0, 120),
    department: (url.searchParams.get('department') ?? intern?.host_division ?? intern?.discipline ?? '').trim().slice(0, 120),
    year: ym.year,
    month: ym.month,
  });

  const month = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
  return new Response(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="attendance-${month}.pdf"`,
    },
  });
};
