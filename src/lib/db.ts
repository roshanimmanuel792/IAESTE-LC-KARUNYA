import { env } from 'cloudflare:workers';
import { closesAt, fmtTime } from './members';

export type Offer = {
  id: string;
  offer_number: string;
  country: string;
  field: string;
  company: string;
  min_weeks: number;
  max_weeks: number;
  deadline: string; // YYYY-MM-DD, India time
  deadline_time: string; // HH:MM, India time
  description: string;
  stipend: string;
  cost_of_living: string;
  accommodation: string;
  working_hours: string;
  pdf_key: string | null;
  is_open: number; // SQLite boolean: 1 or 0 (kept in sync with lifecycle released)
  lifecycle: string; // draft | scheduled | released | closed
  source: string; // exchange | global | reserved
  mode: string; // regular | fcfs | cobe | remote
  divisions: string; // newline-separated; blank = all members
  release_opens_at: string; // unused (legacy columns; always saved blank)
  release_closes_at: string;
  itda_template_status: string; // pending | completed (ITDA interactive templates)
  created_at: string;
};

export type MembershipDrive = {
  id: string;
  title: string;
  fee_note: string;
  instructions: string;
  opens_at: string;
  closes_at: string;
  published: number;
  created_at: string;
  updated_at: string;
};

export type MembershipEoi = {
  id: string;
  drive_id: string;
  email: string;
  name: string;
  register_number: string;
  division: string;
  note: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type Application = {
  id: string;
  offer_id: string;
  name: string;
  register_number: string;
  email: string;
  phone: string;
  attendance: number | null; // percent
  passport_expiry: string; // YYYY-MM-DD
  nationality: string;
  factsheet_key: string;
  pul_key: string;
  marksheet_key: string | null;
  links: string; // proof-of-work URLs, one per line
  selected: number; // 1 when status is selected or nominated (kept for sort/export compat)
  status: string; // submitted | under_review | shortlisted | selected | waitlisted | not_selected | nominated | withdrawn
  rank: number | null; // 1 = top; null = unranked
  host_stage: string; // blank until nominated; then documents_pending → … → accepted/rejected
  travel_stage: string; // blank until host accepted; then preparing_documents → … → cleared
  internship_stage: string; // blank until travel cleared; then arrival_pending → … → completed
  created_at: string;
};

export type VisaGuide = {
  id: string;
  country: string;
  title: string;
  body: string;
  pdf_key: string | null;
  bytes: number;
  published: number;
  updated_at: string;
};

export type FacultyOffer = {
  id: string;
  title: string;
  supervisor: string;
  division: string;
  research: string;
  slots: number;
  status: string;
  submitted_by: string;
  campaign_id: string | null;
  personal_email?: string;
  mobile?: string;
  submitted_before?: string;
  field_of_research?: string;
  lab_centre?: string;
  duration_weeks?: string;
  preferred_months?: string;
  prerequisites?: string;
  work_description?: string;
  skill_primary?: string;
  skill_secondary?: string;
  skill_tertiary?: string;
  contact_time?: string;
  other_lab?: string;
  created_at: string;
  updated_at: string;
};

export type FacultyCampaign = {
  id: string;
  title: string;
  academic_year: string;
  opens_at: string;
  closes_at: string;
  introduction: string;
  published: number;
  created_at: string;
  updated_at: string;
};

export type AuditRow = {
  id: string;
  at: string;
  actor_email: string;
  actor_name: string;
  action: string;
  entity: string;
  detail: string;
  ip: string;
};

export type NotificationRow = {
  id: string;
  email: string;
  title: string;
  body: string;
  href: string;
  read: number;
  created_at: string;
};

export type EmailOutboxRow = {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  attempts: number;
  queued_at: string;
  sent_at: string;
  error: string;
};

export type MediaPost = {
  id: string;
  title: string;
  platform: string;
  url: string;
  caption: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type StipendRecord = {
  id: string;
  candidate_id: string;
  period: string;
  amount: number;
  note: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type PreferenceForm = {
  id: string;
  email: string;
  name: string;
  register_number: string;
  preferences: string;
  notes: string;
  assigned_portfolio: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type PreferenceDrive = {
  id: string;
  title: string;
  introduction: string;
  published: number;
  created_at: string;
  updated_at: string;
};

export type PlacementFee = {
  id: string;
  student_name: string;
  email: string;
  offer_number: string;
  doc_type: string;
  internship_mode: string;
  status: string;
  note: string;
  created_at: string;
  updated_at: string;
};

export type GalleryPhoto = {
  id: string;
  category: string;
  title: string;
  alt: string;
  place: string;
  year: string;
  file_key: string;
  mime: string;
  bytes: number;
  published: number;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type IncomingCandidate = {
  id: string;
  full_name: string;
  email: string;
  nationality: string;
  home_university: string;
  discipline: string;
  host_division: string;
  internship_title: string;
  proposed_start: string;
  proposed_end: string;
  supervisor: string;
  notes: string;
  stage: string;
  faculty_offer_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CompanyContact = {
  id: string;
  company: string;
  contact_name: string;
  email: string;
  phone: string;
  status: string;
  note: string;
  updated_at: string;
};

export type IncomingActivity = {
  id: string;
  code: string;
  title: string;
  kind: string;
  instructor: string;
  start_date: string;
  end_date: string;
  venue: string;
  schedule_note: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type IncomingEnrolment = {
  id: string;
  activity_id: string;
  candidate_id: string;
  status: string;
  marks: string;
  assessment_note: string;
  created_at: string;
  updated_at: string;
};

export type IncomingAttendance = {
  id: string;
  enrolment_id: string;
  session_date: string;
  present: number;
  note: string;
  created_at: string;
};

export type Ticket = {
  id: string;
  kind: string;
  subject: string;
  body: string;
  status: string;
  from_email: string;
  from_name: string;
  from_role: string;
  created_at: string;
  updated_at: string;
  closed_at: string;
  closed_by: string;
};

export const db = () => env.DB;
export const files = () => env.FILES;

// Free-plan guard for KV (1 GB stored, 1,000 writes a day; nothing is ever billed, writes just fail past it).
// Uploads stop at 900 MB, and at 250 applications a day (3 writes each: Factsheet, PUL, marksheet),
// leaving room for offer PDFs. Admin frees space by exporting an offer to Excel and deleting it.
export const storageCap = 900 * 1024 ** 2;
export const dailyApplicationCap = 250;

export async function storageUsed() {
  try {
    const row = await env.DB.prepare(
      `SELECT (SELECT COALESCE(SUM(bytes), 0) FROM offers)
            + (SELECT COALESCE(SUM(bytes), 0) FROM applications)
            + (SELECT COALESCE(SUM(bytes), 0) FROM visa_guides)
            + (SELECT COALESCE(SUM(bytes), 0) FROM gallery_photos) AS used`,
    ).first<{ used: number }>();
    return row?.used ?? 0;
  } catch {
    // Pre-migration 0020 (no gallery_photos table yet).
    const row = await env.DB.prepare(
      `SELECT (SELECT COALESCE(SUM(bytes), 0) FROM offers)
            + (SELECT COALESCE(SUM(bytes), 0) FROM applications)
            + (SELECT COALESCE(SUM(bytes), 0) FROM visa_guides) AS used`,
    ).first<{ used: number }>();
    return row?.used ?? 0;
  }
}

export async function applicationsToday() {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM applications WHERE created_at >= strftime('%Y-%m-%dT00:00:00Z', 'now')").first<{ n: number }>();
  return row?.n ?? 0;
}

/** Append-only audit row (best-effort; never throws to callers). */
export async function writeAudit(input: {
  actorEmail: string;
  actorName: string;
  action: string;
  entity?: string;
  detail?: string;
  ip?: string;
}) {
  try {
    await db()
      .prepare(
        `INSERT INTO audit_log (id, actor_email, actor_name, action, entity, detail, ip)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        input.actorEmail.slice(0, 200),
        input.actorName.slice(0, 120),
        input.action.slice(0, 80),
        (input.entity ?? '').slice(0, 120),
        (input.detail ?? '').slice(0, 500),
        (input.ip ?? '').slice(0, 80),
      )
      .run();
  } catch (e) {
    console.error('audit write failed', e);
  }
}

export async function writeNotification(input: { email: string; title: string; body?: string; href?: string }) {
  try {
    await db()
      .prepare(`INSERT INTO notifications (id, email, title, body, href) VALUES (?, ?, ?, ?, ?)`)
      .bind(
        crypto.randomUUID(),
        input.email.toLowerCase().slice(0, 200),
        input.title.slice(0, 160),
        (input.body ?? '').slice(0, 1000),
        (input.href ?? '').slice(0, 200),
      )
      .run();
  } catch (e) {
    console.error('notification write failed', e);
  }
}

/** Queue only — Workers free plan has no SMTP. */
export async function queueEmail(input: { recipient: string; subject: string; body?: string }) {
  const id = crypto.randomUUID();
  await db()
    .prepare(`INSERT INTO email_outbox (id, recipient, subject, body, status) VALUES (?, ?, ?, ?, 'queued')`)
    .bind(id, input.recipient.toLowerCase().slice(0, 200), input.subject.slice(0, 200), (input.body ?? '').slice(0, 4000))
    .run();
  return id;
}

export const fmtBytes = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(2)} GB` : `${(n / 1024 ** 2).toFixed(1)} MB`);

export const isUnique = (e: unknown) => String(e).includes('UNIQUE constraint failed');

export const todayIST = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
// Accepting when lifecycle is Released and deadline grace has not passed.
export const isAccepting = (o: Offer) => {
  const life = o.lifecycle || (o.is_open === 1 ? 'released' : 'closed');
  return life === 'released' && Date.now() <= closesAt(o.deadline, o.deadline_time);
};
export const fmtDeadline = (o: Offer) => `${fmtDate(o.deadline)}, ${fmtTime(o.deadline_time)}`;
export const weeks = (o: Offer) => (o.min_weeks === o.max_weeks ? `${o.min_weeks} weeks` : `${o.min_weeks}–${o.max_weeks} weeks`);

// For values passed to components that render with set:html (PageIntro titles).
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
