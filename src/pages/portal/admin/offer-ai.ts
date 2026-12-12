export const prerender = false;
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { canAccess } from '../../../lib/auth';
import { divisionsForOffer, verifyOfferParse, type ParsedOfferForm } from '../../../lib/offerForm';

type ClairicAnswer = { value?: string | number | null; confidence?: number; p_null?: number };
type ClairicResult = { answers?: Record<string, ClairicAnswer>; usage?: Record<string, number> };

const answerText = (answers: Record<string, ClairicAnswer> | undefined, key: string) => {
  const v = answers?.[key]?.value;
  if (v == null) return '';
  return String(v).replace(/\s+/g, ' ').trim();
};

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
};

/** Admin/super only: free Workers AI (Clairic Flash) reads the IAESTE offer PDF. */
export const POST: APIRoute = async ({ request, locals }) => {
  const me = locals.member;
  if (!me || !canAccess(me.role, 'admin')) return new Response('Forbidden', { status: 403 });

  const ai = (env as typeof env & { AI?: Ai }).AI;
  if (!ai) {
    return new Response(JSON.stringify({ ok: false, error: 'ai_unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const form = await request.formData();
  const file = form.get('pdf');
  const filename = file instanceof File ? file.name : String(form.get('filename') ?? '');
  if (!(file instanceof File) || file.size === 0) {
    return new Response(JSON.stringify({ ok: false, error: 'missing_pdf' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (file.size > 4 * 1024 * 1024) {
    return new Response(JSON.stringify({ ok: false, error: 'pdf_too_large' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 4)) !== '%PDF') {
    return new Response(JSON.stringify({ ok: false, error: 'not_pdf' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let result: ClairicResult;
  try {
    // Free Neurons/day — Flash uses fewer. Falls back to full Clairic if Flash errors.
    const run = (model: '@cf/cloudflare/clairic-flash' | '@cf/cloudflare/clairic') =>
      ai.run(model, {
        model: model.endsWith('flash') ? 'clairic-flash' : 'clairic',
        state:
          'IAESTE internship offer form (INTERNSHIP OFFER). Extract listing fields for a student portal. Prefer printed labels: Offer number, Name of Company, General Discipline / Field of Study, Working Environment, weeks range, Deadline for Nomination, ON-SITE / Hybrid / Remote, Global / Exchange / FCFS.',
        documents: [{ content_type: 'application/pdf', base64: bytesToBase64(bytes) }],
        fields: {
          offer_number: {
            type: 'text',
            instructions: 'IAESTE offer number like AT-2025-1002BO (country code, year, digits, letters).',
          },
          country: { type: 'text', instructions: 'Host country name only (e.g. Austria), not the city.' },
          company: { type: 'text', instructions: 'Value of Name of Company only.' },
          field: {
            type: 'text',
            instructions: 'General Discipline and/or Field of Study (e.g. Forestry). Not the job paragraph.',
          },
          workkind: {
            type: 'text',
            instructions: 'Working Environment value (e.g. Field work, Office, Laboratory).',
          },
          min_weeks: { type: 'number', instructions: 'Minimum internship duration in whole weeks.' },
          max_weeks: { type: 'number', instructions: 'Maximum internship duration in whole weeks.' },
          deadline: {
            type: 'date',
            instructions: 'Deadline for Nomination as YYYY-MM-DD.',
          },
          source: {
            type: 'text',
            instructions: 'One of: exchange, global, global_fcfs (from Global / Exchange / FCFS on the form).',
          },
          mode: {
            type: 'text',
            instructions: 'One of: onsite, hybrid, remote (from ON-SITE / Hybrid / Remote).',
          },
          description: {
            type: 'text',
            instructions:
              'Write a clear 2–3 sentence short description for students from the job text on the form. Neutral tone, no OCR junk.',
          },
        },
      } as never) as Promise<ClairicResult>;

    try {
      result = await run('@cf/cloudflare/clairic-flash');
    } catch {
      result = await run('@cf/cloudflare/clairic');
    }
  } catch (e) {
    console.error('offer-ai clairic', e);
    return new Response(JSON.stringify({ ok: false, error: 'ai_failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const answers = result.answers ?? {};
  const min = answerText(answers, 'min_weeks');
  const max = answerText(answers, 'max_weeks');
  const raw: ParsedOfferForm = {
    offer_number: answerText(answers, 'offer_number') || (filename.match(/([A-Za-z]{2}-\d{4}-[A-Za-z0-9]+)/)?.[1] ?? ''),
    country: answerText(answers, 'country'),
    company: answerText(answers, 'company'),
    field: answerText(answers, 'field'),
    workkind: answerText(answers, 'workkind'),
    source: answerText(answers, 'source').toLowerCase().replace(/[\s-]+/g, '_'),
    mode: answerText(answers, 'mode').toLowerCase().replace(/[\s-]+/g, ''),
    min_weeks: min,
    max_weeks: max || min,
    description: answerText(answers, 'description').slice(0, 2000),
    deadline: answerText(answers, 'deadline'),
    divisions: [],
  };
  if (raw.mode === 'onsite' || raw.mode === 'on_site') raw.mode = 'onsite';
  if (raw.source === 'globalfcfs') raw.source = 'global_fcfs';

  const verified = verifyOfferParse(raw);
  // AI description often won't start with "We are looking for" — keep it if clean enough.
  const desc = raw.description;
  if (
    desc &&
    desc.length >= 40 &&
    desc.length <= 2000 &&
    !/\b(field of study|completed years|language required|name of company)\b/i.test(desc) &&
    !verified.values.description
  ) {
    verified.values.description = desc;
    verified.filled.push('description');
    verified.skipped = verified.skipped.filter((k) => k !== 'description');
  }
  verified.divisions = divisionsForOffer({
    field: verified.values.field ?? '',
    workkind: verified.values.workkind ?? '',
    company: verified.values.company ?? '',
  });

  return new Response(
    JSON.stringify({
      ok: true,
      values: verified.values,
      divisions: verified.divisions,
      filled: verified.filled,
      skipped: verified.skipped,
      warnings: verified.warnings,
      usage: result.usage ?? null,
    }),
    { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } },
  );
};
