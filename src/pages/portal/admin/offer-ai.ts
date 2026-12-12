export const prerender = false;
import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { canAccess } from '../../../lib/auth';
import { divisionsForOffer, verifyOfferParse, type ParsedOfferForm } from '../../../lib/offerForm';

type ClairicAnswer = { value?: string | number | null; confidence?: number; p_null?: number };
type ClairicResult = { answers?: Record<string, ClairicAnswer>; usage?: Record<string, number> };
type LlamaResult = { response?: string };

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

// llama-3.1-8b-instruct is deprecated (5028); 3.2-3b still runs on free Neurons.
const SUMMARY_MODELS = ['@cf/meta/llama-3.2-3b-instruct', '@cf/meta/llama-4-scout-17b-16e-instruct'] as const;

/** Free Llama pass: rewrite job notes into a short student-facing summary (not a copy). */
async function summarizeForStudents(
  ai: Ai,
  input: { country: string; company: string; field: string; workkind: string; jobText: string },
): Promise<string> {
  const notes = input.jobText.trim().slice(0, 1600);
  if (!notes && !input.company && !input.field) return '';

  const payload = {
    messages: [
      {
        role: 'system' as const,
        content:
          'You write short internship blurbs for university students on an IAESTE portal. Output ONLY 2–3 plain sentences. Paraphrase — never paste the source. No title, bullets, quotes, or marketing hype. Mention what the trainee will do and the setting when known.',
      },
      {
        role: 'user' as const,
        content: [
          `Country: ${input.country || 'unknown'}`,
          `Company: ${input.company || 'unknown'}`,
          `Field: ${input.field || 'unknown'}`,
          `Work environment: ${input.workkind || 'unknown'}`,
          'Source notes from the offer form (paraphrase, do not copy):',
          notes ||
            '(no job paragraph — invent only from company/field/country; if too little info, say the internship is with that employer in that field.)',
        ].join('\n'),
      },
    ],
    max_tokens: 140,
  };

  let lastErr: unknown;
  for (const model of SUMMARY_MODELS) {
    try {
      const out = (await ai.run(model, payload)) as LlamaResult;
      const text = String(out.response ?? '')
        .replace(/^["'\s]+|["'\s]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 2000);
      if (text.length >= 40) return text;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) console.error('offer-ai summarize', lastErr);
  return '';
}

/** Admin/super only: Clairic extracts fields; Llama writes the short description. Free Neurons/day. */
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
          job_text: {
            type: 'text',
            instructions:
              'Copy the main job / duties paragraph only (often starts with “We are looking for…”). Not form labels or stipend tables.',
          },
          stipend: {
            type: 'text',
            instructions: 'Payment / Gross Pay / Stipend as printed (include currency and period, e.g. 850 EUR / month).',
          },
          cost_of_living: {
            type: 'text',
            instructions: 'Estimated Cost of Living as printed (include currency/period when shown).',
          },
          accommodation: {
            type: 'text',
            instructions: 'Accommodation / Lodging value only (e.g. provided, not provided, or a short note).',
          },
          working_hours: {
            type: 'text',
            instructions: 'Working Hours / Week value only (e.g. 39.0 or 40 hours / week).',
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
  const jobText = answerText(answers, 'job_text');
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
    description: '',
    stipend: answerText(answers, 'stipend'),
    cost_of_living: answerText(answers, 'cost_of_living'),
    accommodation: answerText(answers, 'accommodation'),
    working_hours: answerText(answers, 'working_hours'),
    deadline: answerText(answers, 'deadline'),
    divisions: [],
  };
  if (raw.mode === 'onsite' || raw.mode === 'on_site') raw.mode = 'onsite';
  if (raw.source === 'globalfcfs') raw.source = 'global_fcfs';

  let summary = '';
  try {
    summary = await summarizeForStudents(ai, {
      country: raw.country,
      company: raw.company,
      field: raw.field,
      workkind: raw.workkind,
      jobText,
    });
  } catch (e) {
    console.error('offer-ai summarize', e);
  }
  // Prefer paraphrase; fall back to Clairic job paragraph so the field is never blank after a good extract.
  raw.description = summary || jobText;

  const verified = verifyOfferParse(raw);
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
