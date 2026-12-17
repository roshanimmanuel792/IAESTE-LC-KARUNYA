import type { APIRoute } from 'astro';
import { lckuPhase1CsvHeaders } from '../../../lib/facultyOfferForm';

// Final LCKU Phase-1 CSV column layout (headers only) for Admin.
export const prerender = false;

const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;

export const GET: APIRoute = async () => {
  const csv = '\uFEFF' + lckuPhase1CsvHeaders.map(cell).join(',') + '\r\n';
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="LCKU_Phase1_final_format.csv"',
    },
  });
};
