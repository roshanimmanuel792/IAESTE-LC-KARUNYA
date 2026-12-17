import type { APIRoute } from 'astro';
import { db, files } from '../../../lib/db';

export const prerender = false;

/** Published visa PDF for desks (same gate as /portal/visa HTML). */
export const GET: APIRoute = async ({ url, locals }) => {
  // Students see the withhold notice on the page; do not serve the PDF by direct link.
  if (!locals.member || locals.member.role === 'member') return new Response('Not found', { status: 404 });
  const id = url.searchParams.get('id') ?? '';
  const row = await db()
    .prepare('SELECT country, pdf_key FROM visa_guides WHERE id = ? AND published = 1')
    .bind(id)
    .first<{ country: string; pdf_key: string | null }>();
  const file = row?.pdf_key ? await files().getWithMetadata<{ type: string }>(row.pdf_key, 'stream') : null;
  if (!row?.pdf_key || !file?.value) return new Response('Not found', { status: 404 });
  const safe = row.country.replace(/[^\w.-]+/g, '-').slice(0, 40) || 'visa';
  return new Response(file.value, {
    headers: {
      'Content-Type': file.metadata?.type ?? 'application/pdf',
      'Content-Disposition': `attachment; filename="IAESTE-visa-${safe}.pdf"`,
    },
  });
};
