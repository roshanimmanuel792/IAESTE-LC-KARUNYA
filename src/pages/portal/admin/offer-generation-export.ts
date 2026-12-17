import type { APIRoute } from 'astro';
import { db, type FacultyOffer } from '../../../lib/db';
import {
  facultyOfferToResponseCells,
  facultyResponseCsvHeaders,
} from '../../../lib/facultyOfferForm';

// Consolidated faculty offer-generation submissions in Google Form response CSV shape. Admin desk only.
export const prerender = false;

const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export const GET: APIRoute = async () => {
  const { results } = await db()
    .prepare(
      `SELECT * FROM faculty_offers
       WHERE status != 'draft'
       ORDER BY created_at ASC`,
    )
    .all<FacultyOffer>();

  const rows = [
    [...facultyResponseCsvHeaders],
    ...results.map((o) => facultyOfferToResponseCells(o)),
  ];
  const csv = '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');

  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition':
        'attachment; filename="IAESTE-Faculty-Offer-Generation-Form-Responses.csv"',
    },
  });
};
