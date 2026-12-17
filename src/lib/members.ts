// Pure rules for who may sign in and where they go. No Cloudflare imports, so `npm run check:verify` can test it.

export const domain = 'karunya.edu.in';
/** LC portfolio desks (Faculty is a separate faculty login, not an LC portfolio). Display order. */
export const portfolios = [
  'president',
  'hr',
  'admin',
  'incoming',
  'outgoing',
  'pr',
  'cma',
  'finance',
  'itda',
] as const;
export type Portfolio = (typeof portfolios)[number];
/** Faculty keeps a gated /portal/faculty desk but is not listed with LC portfolios. */
export type Desk = Portfolio | 'faculty';
export const desks: readonly Desk[] = [...portfolios, 'faculty'];
export type Role = Desk | 'super' | 'super_ro' | 'member' | 'coordinator' | 'probationer';
export const roles: Role[] = [
  'member',
  'probationer',
  'coordinator',
  'admin',
  'outgoing',
  'hr',
  'cma',
  'incoming',
  'faculty',
  'president',
  'pr',
  'finance',
  'itda',
  'super_ro',
  'super',
];
export type Member = {
  email: string;
  name: string;
  register_number: string;
  role: Role;
  division: string;
  phone: string;
  graduation_year: string;
  /** Bumped on every role change so an old ITDA Super elevate cookie stops working. */
  elevate_epoch: number;
  /** Portfolio desk a coordinator may open read-only (empty until HR assigns). */
  desk_access: string;
  created_at: string;
};

/** Full Super or lookalike view Super (same UI label). */
export const isSuperRole = (role: Role | null | undefined) => role === 'super' || role === 'super_ro';

/** Cannot mutate desks (except coordinator preference fill / tickets — handled in middleware). */
export const isReadOnlyPortal = (role: Role | null | undefined) => role === 'super_ro' || role === 'coordinator';

/** Each desk only its own; Super / Super(view) open everything; coordinator uses desk_access. */
export const canAccess = (role: Role | null | undefined, p: Desk, deskAccess = '') =>
  role === 'super' || role === 'super_ro' || role === p || (role === 'coordinator' && deskAccess === p);

const portfolioHomes: Role[] = ['admin', 'outgoing', 'hr', 'cma', 'incoming', 'faculty', 'president', 'pr', 'finance', 'itda'];

/** Where a member lands after signing in. Super → workspace launcher. */
export const home = (role: Role) => {
  if (isSuperRole(role)) return '/portal/workspace';
  if (role === 'coordinator') return '/portal/preferences';
  if (portfolioHomes.includes(role)) return `/portal/${role}`;
  return '/portal';
};

/** Only student members apply to outbound offers. Portfolio / faculty / super use their desks. */
export const canApplyOffers = (role: Role | null | undefined) => role === 'member';

/** Label shown to the signed-in user (super_ro looks like Super). */
export const roleLabelForUser = (role: Role | string) => {
  if (role === 'super' || role === 'super_ro') return 'Super';
  if (role === 'coordinator') return 'Coordinator';
  if (role === 'probationer') return 'Probationer';
  if (role === 'member') return 'Member';
  if (role === 'faculty') return 'Faculty';
  if ((portfolios as readonly string[]).includes(role)) return portfolioLabel(role as Portfolio);
  return role;
};

/** Label in role pickers (assigners can tell Super vs Super view apart). */
export const roleLabelForAssigner = (role: Role | string) =>
  role === 'super_ro' ? 'Super (view)' : roleLabelForUser(role);

/** Roles this actor may set on someone else. ITDA cannot grant President or Super. */
export function assignableRolesFor(actor: Role): Role[] {
  if (actor === 'super') return [...roles];
  if (actor === 'president') return roles.filter((r) => r !== 'super' && r !== 'super_ro');
  if (actor === 'itda')
    return roles.filter((r) => r !== 'super' && r !== 'super_ro' && r !== 'president');
  if (actor === 'hr') return ['coordinator', 'probationer', 'member'];
  return [];
}

/** Whether this actor may change or remove that member. Super is only editable by Super. */
export function canEditMemberRole(actor: Role, target: Role, next?: Role | 'remove'): boolean {
  if (actor === 'super') return true;
  if (target === 'super' || target === 'super_ro' || next === 'super' || next === 'super_ro') return false;
  if (actor === 'itda' && (target === 'president' || next === 'president')) return false;
  if (actor === 'hr') {
    const hrSet = ['coordinator', 'probationer', 'member'] as const;
    if (next && next !== 'remove' && !(hrSet as readonly string[]).includes(next)) return false;
    return (hrSet as readonly string[]).includes(target) || target === 'member' || !target;
  }
  return actor === 'president' || actor === 'itda';
}

/** LC portfolio heads on the HR directory (desk roles, not the coordinator role). */
export const isPortfolioHead = (role: Role | null | undefined) =>
  !!role && (portfolios as readonly string[]).includes(role);

/** @deprecated Use isPortfolioHead — kept so older imports keep working. */
export const isCoordinatorRole = isPortfolioHead;

/** Major audit actions (searchable logs). */
export const majorAuditActions = [
  'member_added',
  'member_role',
  'member_removed',
  'preference_assigned',
  'preference_published',
  'preference_unpublished',
  'coordinator_terminated',
  'offer_released',
  'application_submitted',
] as const;

export const ticketKinds = ['desk', 'student'] as const;
export type TicketKind = (typeof ticketKinds)[number];
export const ticketStatuses = ['open', 'done'] as const;
export type TicketStatus = (typeof ticketStatuses)[number];
export const parseTicketKind = (raw: string | null | undefined): TicketKind | null =>
  ticketKinds.includes(raw as TicketKind) ? (raw as TicketKind) : null;
export const parseTicketStatus = (raw: string | null | undefined): TicketStatus | null =>
  ticketStatuses.includes(raw as TicketStatus) ? (raw as TicketStatus) : null;
export const ticketStatusLabel = (s: TicketStatus) => (s === 'done' ? 'Done' : 'Open');

/** Desk feature/bug tickets → IT-DA (+ President). Student offer doubts → Admin (+ President). */
export const canViewTickets = (role: Role | null | undefined, kind: TicketKind) =>
  isSuperRole(role) ||
  role === 'president' ||
  (kind === 'desk' && role === 'itda') ||
  (kind === 'student' && role === 'admin');

/** Who may open the floating submit widget. IT-DA receives desk tickets; they don't file them. */
export const ticketSubmitKind = (role: Role | null | undefined): TicketKind | null => {
  if (!role || role === 'super' || role === 'itda') return null;
  // super_ro may file desk tickets (read-only Super’s escape hatch).
  if (role === 'super_ro') return 'desk';
  if (role === 'coordinator' || role === 'probationer') return 'desk';
  return role === 'member' ? 'student' : 'desk';
};

export type NextStep = { title: string; href?: string; note?: string };

/** Role-based Next Steps (titles only - navigation aid). */
export const nextStepsFor = (role: Role): NextStep[] => {
  if (role === 'member') {
    return [
      { title: 'Live offers', href: '/portal' },
      {
        title: 'Visa guidance',
        href: '/portal/visa',
        note: "We'll assist you with visa guidance after you're selected for an offer.",
      },
    ];
  }
  const common: NextStep[] = [{ title: 'Workspace', href: '/portal/workspace' }];
  const superSteps: NextStep[] = [
    { title: 'Admin', href: '/portal/admin' },
    { title: 'Offer generation', href: '/portal/admin/offer-generation' },
    { title: 'Email outbox', href: '/portal/admin/outbox' },
    { title: 'Activity log', href: '/portal/admin/audit' },
  ];
  const byRole: Partial<Record<Role, NextStep[]>> = {
    admin: [
      { title: 'Admin', href: '/portal/admin' },
      { title: 'Offer generation', href: '/portal/admin/offer-generation' },
      { title: 'Email outbox', href: '/portal/admin/outbox' },
    ],
    outgoing: [{ title: 'Outgoing', href: '/portal/outgoing' }],
    incoming: [{ title: 'Incoming', href: '/portal/incoming' }],
    faculty: [{ title: 'Faculty', href: '/portal/faculty' }],
    cma: [{ title: 'Corporate & CMA', href: '/portal/cma' }],
    hr: [{ title: 'IR-HR', href: '/portal/hr' }],
    president: [{ title: 'President', href: '/portal/president' }],
    pr: [{ title: 'Public Relations', href: '/portal/pr' }],
    finance: [{ title: 'Finance', href: '/portal/finance' }],
    itda: [{ title: 'IT-DA', href: '/portal/itda' }],
    coordinator: [{ title: 'Preference form', href: '/portal/preferences' }],
    probationer: [{ title: 'Portal', href: '/portal' }],
    super: superSteps,
    super_ro: superSteps,
  };
  return [...(byRole[role] ?? []), ...common];
};

/** Only same-site portal paths, so a crafted ?next= can't send people elsewhere. */
export const safeNext = (next: string | null | undefined) => (next && /^\/portal(\/|$|\?)/.test(next) && !next.startsWith('//') ? next : null);

export const validEmail = (e: string) => new RegExp(`^[a-z0-9._%+-]+@${domain.replace(/\./g, '\\.')}$`).test(e);
export const validAnyEmail = (e: string) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(e);
export const isKarunyaEmail = (e: string) => e.trim().toLowerCase().endsWith(`@${domain}`);

export type GoogleResult = { email: string; name: string } | { error: 'state' | 'failed' | 'domain' };

/**
 * Claims of an ID token received straight from Google's token endpoint over TLS. OpenID Connect (Core §3.1.3.7)
 * allows trusting such a token without verifying its signature; issuer, audience, expiry and domain are still checked.
 */
export function checkIdToken(idToken: string | undefined, clientId: string, now = Date.now()): GoogleResult {
  let c: Record<string, unknown>;
  try {
    c = JSON.parse(Buffer.from(idToken!.split('.')[1], 'base64url').toString());
  } catch {
    return { error: 'failed' };
  }
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(String(c.iss)) || c.aud !== clientId || Number(c.exp) * 1000 < now)
    return { error: 'failed' };
  const email = String(c.email ?? '').toLowerCase();
  if (c.email_verified !== true || c.hd !== domain || !email.endsWith(`@${domain}`)) return { error: 'domain' };
  return { email, name: String(c.name ?? email) };
}

// ---------- offer deadlines ----------

/** Late applications are still accepted for this long after the published deadline, then the offer closes itself. */
export const graceHours = 2;
/** `date` YYYY-MM-DD and `time` HH:MM are India time. Returns the published deadline as epoch ms. */
export const deadlineAt = (date: string, time: string) => Date.parse(`${date}T${time}:00+05:30`);
export const closesAt = (date: string, time: string) => deadlineAt(date, time) + graceHours * 3600 * 1000;
export const fmtTime = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

// ---------- application status (admin review pipeline) ----------

export const applicationStatuses = [
  'submitted',
  'under_review',
  'shortlisted',
  'selected',
  'waitlisted',
  'not_selected',
  'nominated',
  'withdrawn',
] as const;
export type ApplicationStatus = (typeof applicationStatuses)[number];

const statusLabels: Record<ApplicationStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  shortlisted: 'Shortlisted',
  selected: 'Selected',
  waitlisted: 'Waitlisted',
  not_selected: 'Not selected',
  nominated: 'Nominated',
  withdrawn: 'Withdrawn',
};

export const parseApplicationStatus = (raw: string | null | undefined): ApplicationStatus | null =>
  applicationStatuses.includes(raw as ApplicationStatus) ? (raw as ApplicationStatus) : null;

export const statusLabel = (status: ApplicationStatus) => statusLabels[status];

/** Keep the legacy `selected` column in sync for exports/ZIP that still sort on it. */
export const statusMeansSelected = (status: ApplicationStatus) => status === 'selected' || status === 'nominated';

// ---------- selection desk (manual rank + one nominee per offer) ----------

/** Rank 1 is best. Blank clears the rank; invalid values are rejected as null. */
export const parseRank = (raw: string | null | undefined): number | null => {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 999 ? n : null;
};

/** Lower rank first; unranked last; then older applications first. */
export function sortByRank<T extends { rank: number | null; created_at: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const ar = a.rank == null ? Infinity : a.rank;
    const br = b.rank == null ? Infinity : b.rank;
    if (ar !== br) return ar - br;
    return a.created_at.localeCompare(b.created_at);
  });
}

export type NominateUpdate = {
  id: string;
  status: ApplicationStatus;
  host_stage: string;
  travel_stage: string;
  internship_stage: string;
};

/**
 * Nominate `nomineeId` and demote any other nominated applicant on the same offer to selected.
 * New nominee starts host coordination at documents_pending; demoted nominees clear host/travel/internship.
 * Returns only rows that need a write.
 */
export function exclusiveNominate(
  apps: { id: string; status: ApplicationStatus; host_stage?: string; travel_stage?: string; internship_stage?: string }[],
  nomineeId: string,
): NominateUpdate[] {
  if (!apps.some((a) => a.id === nomineeId)) return [];
  const out: NominateUpdate[] = [];
  for (const a of apps) {
    if (a.id === nomineeId) {
      if (a.status !== 'nominated' || a.host_stage !== 'documents_pending' || a.travel_stage || a.internship_stage)
        out.push({ id: a.id, status: 'nominated', host_stage: 'documents_pending', travel_stage: '', internship_stage: '' });
    } else if (a.status === 'nominated') {
      out.push({ id: a.id, status: 'selected', host_stage: '', travel_stage: '', internship_stage: '' });
    }
  }
  return out;
}

// ---------- host coordination (after nomination) ----------

export const hostStages = [
  'documents_pending',
  'ready_to_submit',
  'submitted_to_host',
  'additional_info',
  'accepted_by_host',
  'rejected_by_host',
] as const;
export type HostStage = (typeof hostStages)[number];

/** Labels follow Outgoing SOP: Nomination → EP → employer decision. */
const hostStageLabels: Record<HostStage, string> = {
  documents_pending: 'Nomination documents',
  ready_to_submit: 'Ready for EP',
  submitted_to_host: 'Submitted in EP',
  additional_info: 'Additional information',
  accepted_by_host: 'Accepted (employer)',
  rejected_by_host: 'Rejected (employer)',
};

export const parseHostStage = (raw: string | null | undefined): HostStage | null =>
  hostStages.includes(raw as HostStage) ? (raw as HostStage) : null;

export const hostStageLabel = (stage: HostStage) => hostStageLabels[stage];

/**
 * Host accepted → open/keep pre-departure pipeline. Any other host stage clears travel.
 * Returns the travel_stage value to store alongside the new host_stage.
 */
export const travelStageForHost = (host: HostStage, currentTravel: string | null | undefined): string => {
  if (host !== 'accepted_by_host') return '';
  return parseTravelStage(currentTravel) ?? 'preparing_documents';
};

// ---------- pre-departure / travel clearance (after host acceptance) ----------

export const travelStages = [
  'preparing_documents',
  'evidence_reviewed',
  'resubmission_requested',
  'cleared',
] as const;
export type TravelStage = (typeof travelStages)[number];

/** Labels follow Outgoing SOP pre-departure (tickets, office order, Arrival Note). */
const travelStageLabels: Record<TravelStage, string> = {
  preparing_documents: 'Tickets & insurance',
  evidence_reviewed: 'Office order / docs checked',
  resubmission_requested: 'Corrections needed',
  cleared: 'Arrival Note submitted',
};

export const parseTravelStage = (raw: string | null | undefined): TravelStage | null =>
  travelStages.includes(raw as TravelStage) ? (raw as TravelStage) : null;

export const travelStageLabel = (stage: TravelStage) => travelStageLabels[stage];

/**
 * Cleared for pre-departure → open/keep internship pipeline. Any other travel stage clears it.
 */
export const internshipStageForTravel = (travel: TravelStage | '', currentInternship: string | null | undefined): string => {
  if (travel !== 'cleared') return '';
  return parseInternshipStage(currentInternship) ?? 'arrival_pending';
};

// ---------- outbound internship (after pre-departure clearance) ----------

export const internshipStages = ['arrival_pending', 'in_progress', 'under_review', 'completed'] as const;
export type InternshipStage = (typeof internshipStages)[number];

const internshipStageLabels: Record<InternshipStage, string> = {
  arrival_pending: 'Arrival pending',
  in_progress: 'In progress',
  under_review: 'Under review',
  completed: 'Completed',
};

export const parseInternshipStage = (raw: string | null | undefined): InternshipStage | null =>
  internshipStages.includes(raw as InternshipStage) ? (raw as InternshipStage) : null;

export const internshipStageLabel = (stage: InternshipStage) => internshipStageLabels[stage];

/** Normalise a country label for the visa library (trim + collapse spaces). */
export const normalizeCountry = (raw: string) => raw.trim().replace(/\s+/g, ' ').slice(0, 80);

// ---------- faculty exchange offers (internal; feed Incoming when Ready for AGC) ----------

export const facultyOfferStatuses = [
  'draft',
  'under_review',
  'revision_required',
  'ready_for_agc',
  'rejected',
] as const;
export type FacultyOfferStatus = (typeof facultyOfferStatuses)[number];

const facultyOfferStatusLabels: Record<FacultyOfferStatus, string> = {
  draft: 'Draft',
  under_review: 'Published',
  revision_required: 'Revision required',
  ready_for_agc: 'Ready for AGC',
  rejected: 'Rejected',
};

export const parseFacultyOfferStatus = (raw: string | null | undefined): FacultyOfferStatus | null =>
  facultyOfferStatuses.includes(raw as FacultyOfferStatus) ? (raw as FacultyOfferStatus) : null;

export const facultyOfferStatusLabel = (status: FacultyOfferStatus) => facultyOfferStatusLabels[status];

/** Faculty may edit their offer only while draft or revision requested (not after Ready for AGC). */
export const facultyMayEditOffer = (status: FacultyOfferStatus | string) =>
  status === 'draft' || status === 'revision_required';

/** Statuses a faculty member is allowed to set on their own offer. */
export const facultySettableStatuses = ['draft', 'under_review'] as const;
export type FacultySettableStatus = (typeof facultySettableStatuses)[number];
export const parseFacultySettableStatus = (raw: string | null | undefined): FacultySettableStatus | null =>
  facultySettableStatuses.includes(raw as FacultySettableStatus) ? (raw as FacultySettableStatus) : null;

/** @deprecated Use checkFacultyOfferForm in facultyOfferForm.ts */
export type FacultyOfferInput = {
  title: string;
  supervisor: string;
  division: string;
  research: string;
  slots: string;
};

/** @deprecated Use FacultyOfferFormValue */
export type FacultyOfferValue = {
  title: string;
  supervisor: string;
  division: string;
  research: string;
  slots: number;
};

// ---------- incoming candidates (international students coming to Karunya) ----------

export const incomingStages = [
  'registered',
  'under_review',
  'accepted',
  'arrived',
  'active',
  'completed',
  'withdrawn',
  'not_accepted',
] as const;
export type IncomingStage = (typeof incomingStages)[number];

/** Labels follow Incoming SOP: Pre-Arrival → Arrival → Settling In. */
const incomingStageLabels: Record<IncomingStage, string> = {
  registered: 'Nomination received',
  under_review: 'Faculty confirmation',
  accepted: 'Acceptance packet',
  arrived: 'Arrived (C/S-Form)',
  active: 'Settling in / active',
  completed: 'Completed',
  withdrawn: 'Withdrawn',
  not_accepted: 'Not accepted',
};

export const parseIncomingStage = (raw: string | null | undefined): IncomingStage | null =>
  incomingStages.includes(raw as IncomingStage) ? (raw as IncomingStage) : null;

export const incomingStageLabel = (stage: IncomingStage) => incomingStageLabels[stage];

export type IncomingInput = {
  fullName: string;
  email: string;
  nationality: string;
  homeUniversity: string;
  discipline: string;
  internshipTitle: string;
  proposedStart: string;
  proposedEnd: string;
  supervisor: string;
  notes: string;
};

export type IncomingCandidateValue = {
  fullName: string;
  email: string;
  nationality: string;
  homeUniversity: string;
  discipline: string;
  internshipTitle: string;
  proposedStart: string;
  proposedEnd: string;
  supervisor: string;
  notes: string;
};

/** International incoming student fields. Email may be any domain (not only Karunya). */
export function checkIncomingCandidate(input: IncomingInput): { value?: IncomingCandidateValue; errors: string[] } {
  const errors: string[] = [];
  const fullName = input.fullName.trim().replace(/\s+/g, ' ').slice(0, 100);
  const email = input.email.trim().toLowerCase().slice(0, 200);
  const nationality = input.nationality.trim().replace(/\s+/g, ' ').slice(0, 60);
  const homeUniversity = input.homeUniversity.trim().replace(/\s+/g, ' ').slice(0, 120);
  const discipline = input.discipline.trim().replace(/\s+/g, ' ').slice(0, 120);
  const internshipTitle = input.internshipTitle.trim().replace(/\s+/g, ' ').slice(0, 160);
  const proposedStart = input.proposedStart.trim();
  const proposedEnd = input.proposedEnd.trim();
  const supervisor = input.supervisor.trim().replace(/\s+/g, ' ').slice(0, 120);
  const notes = input.notes.trim().slice(0, 2000);

  if (fullName.length < 2) errors.push('Enter the student’s full name as on their passport.');
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) errors.push('Enter a valid student email.');
  if (!/^[\p{L} .'-]{2,60}$/u.test(nationality)) errors.push('Enter nationality, for example German.');
  if (homeUniversity.length < 2) errors.push('Enter the home university.');
  if (proposedStart && !/^\d{4}-\d{2}-\d{2}$/.test(proposedStart)) errors.push('Proposed start must be a date.');
  if (proposedEnd && !/^\d{4}-\d{2}-\d{2}$/.test(proposedEnd)) errors.push('Proposed end must be a date.');
  if (proposedStart && proposedEnd && proposedEnd < proposedStart) errors.push('Proposed end must be on or after the start date.');

  return errors.length
    ? { errors }
    : {
        value: {
          fullName,
          email,
          nationality,
          homeUniversity,
          discipline,
          internshipTitle,
          proposedStart,
          proposedEnd,
          supervisor,
          notes,
        },
        errors,
      };
}

// ---------- incoming academics (courses / projects + enrolment) ----------

export const incomingActivityKinds = ['lab', 'project'] as const;
export type IncomingActivityKind = (typeof incomingActivityKinds)[number];
export const incomingActivityStatuses = ['open', 'closed'] as const;
export type IncomingActivityStatus = (typeof incomingActivityStatuses)[number];
export const incomingEnrolmentStatuses = ['enrolled', 'completed', 'withdrawn'] as const;
export type IncomingEnrolmentStatus = (typeof incomingEnrolmentStatuses)[number];

const activityKindLabels: Record<IncomingActivityKind, string> = {
  lab: 'Laboratory course',
  project: 'Internship / project',
};
const activityStatusLabels: Record<IncomingActivityStatus, string> = {
  open: 'Open',
  closed: 'Closed',
};
const enrolmentStatusLabels: Record<IncomingEnrolmentStatus, string> = {
  enrolled: 'Enrolled',
  completed: 'Completed',
  withdrawn: 'Withdrawn',
};

export const parseIncomingActivityKind = (raw: string | null | undefined): IncomingActivityKind | null =>
  incomingActivityKinds.includes(raw as IncomingActivityKind) ? (raw as IncomingActivityKind) : null;
export const parseIncomingActivityStatus = (raw: string | null | undefined): IncomingActivityStatus | null =>
  incomingActivityStatuses.includes(raw as IncomingActivityStatus) ? (raw as IncomingActivityStatus) : null;
export const parseIncomingEnrolmentStatus = (raw: string | null | undefined): IncomingEnrolmentStatus | null =>
  incomingEnrolmentStatuses.includes(raw as IncomingEnrolmentStatus) ? (raw as IncomingEnrolmentStatus) : null;

export const incomingActivityKindLabel = (k: IncomingActivityKind) => activityKindLabels[k];
export const incomingActivityStatusLabel = (s: IncomingActivityStatus) => activityStatusLabels[s];
export const incomingEnrolmentStatusLabel = (s: IncomingEnrolmentStatus) => enrolmentStatusLabels[s];

export type IncomingActivityInput = {
  code: string;
  title: string;
  kind: string;
  instructor: string;
  startDate: string;
  endDate: string;
  venue: string;
  scheduleNote: string;
};

export type IncomingActivityValue = {
  code: string;
  title: string;
  kind: IncomingActivityKind;
  instructor: string;
  startDate: string;
  endDate: string;
  venue: string;
  scheduleNote: string;
};

/** Marks / assessment note on an enrolment (committee or instructor enters). */
export function checkEnrolmentAssessment(input: { marks: string; assessmentNote: string }): {
  value?: { marks: string; assessmentNote: string };
  errors: string[];
} {
  const errors: string[] = [];
  const marks = input.marks.trim().replace(/\s+/g, ' ').slice(0, 40);
  const assessmentNote = input.assessmentNote.trim().slice(0, 800);
  if (marks && !/^[\p{L}\p{N} .+\/%-]{1,40}$/u.test(marks)) errors.push('Marks should be a short grade or score, for example 85 or A.');
  return errors.length ? { errors } : { value: { marks, assessmentNote }, errors };
}

/** One attendance session for an enrolment. */
export function checkAttendanceSession(input: { sessionDate: string; present: string; note: string }): {
  value?: { sessionDate: string; present: number; note: string };
  errors: string[];
} {
  const errors: string[] = [];
  const sessionDate = input.sessionDate.trim();
  const note = input.note.trim().slice(0, 200);
  const present = input.present === '1' || input.present === 'on' ? 1 : 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) errors.push('Enter the session date.');
  return errors.length ? { errors } : { value: { sessionDate, present, note }, errors };
}

export function checkIncomingActivity(input: IncomingActivityInput): { value?: IncomingActivityValue; errors: string[] } {
  const errors: string[] = [];
  const code = input.code.trim().replace(/\s+/g, ' ').slice(0, 40);
  const title = input.title.trim().replace(/\s+/g, ' ').slice(0, 160);
  const kind = parseIncomingActivityKind(input.kind);
  const instructor = input.instructor.trim().replace(/\s+/g, ' ').slice(0, 120);
  const startDate = input.startDate.trim();
  const endDate = input.endDate.trim();
  const venue = input.venue.trim().replace(/\s+/g, ' ').slice(0, 120);
  const scheduleNote = input.scheduleNote.trim().slice(0, 800);

  if (code.length < 2) errors.push('Enter a course / activity code.');
  if (title.length < 2) errors.push('Enter a course / project title.');
  if (!kind) errors.push('Choose Laboratory course or Internship / project.');
  if (instructor.length < 2) errors.push('Enter the instructor’s name.');
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) errors.push('Start date must be a date.');
  if (endDate && !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) errors.push('End date must be a date.');
  if (startDate && endDate && endDate < startDate) errors.push('End date must be on or after the start date.');

  return errors.length
    ? { errors }
    : { value: { code, title, kind: kind!, instructor, startDate, endDate, venue, scheduleNote }, errors };
}

// ---------- richer offers (source, mode, divisions, lifecycle) ----------

export const karunyaDivisions = [
  'Civil Engineering',
  'Electrical and Electronics Engineering',
  'Electronics and Communication Engineering',
  'Robotics Engineering',
  'Mechanical Engineering',
  'Aerospace Engineering',
  'Biomedical Engineering',
  'Bio-Technology',
  'Food Processing Technology',
  'Computer Science and Engineering',
  'Data Science and Cyber Security',
  'Artificial Intelligence and Machine Learning',
  'Management Studies',
  'Physical Sciences',
  'Digital Sciences',
  'Commerce & International Trade',
  'Criminology and Forensic Science',
  'Media Production and Digital Marketing',
  'Agriculture',
  'Water Institute',
] as const;

/** Extra course names from the membership pool sheet (Admin roster only). */
export const extraMemberDivisions = [
  'Computer Science with Artificial Intelligence',
  'Robotics and Automation',
  'Artificial Intelligence and Data Science',
  'Information Security and Digital Forensics',
  'Forensic Science',
  'Psychology',
  'Computer Engineering',
  'Master of Business Administration',
  'Computer Science and Media Productions',
  'Media Production',
] as const;
export const memberDivisions = [...karunyaDivisions, ...extraMemberDivisions];

const divisionAlias: Record<string, string> = {
  biotechnology: 'Bio-Technology',
  'food processing and engineering': 'Food Processing Technology',
  'robotics and automation engineering': 'Robotics Engineering',
  'data science and cybersecurity': 'Data Science and Cyber Security',
  'computer science and technology': 'Computer Science and Engineering',
  media: 'Media Production and Digital Marketing',
};

export function canonicalDivision(raw: string): string {
  const t = raw.trim().replace(/\s+/g, ' ');
  if (!t) return '';
  const aliased = divisionAlias[t.toLowerCase()];
  if (aliased) return aliased;
  return memberDivisions.find((d) => d.toLowerCase() === t.toLowerCase()) ?? t;
}

export function cohortOf(reg: string, email: string): string {
  if (email && !isKarunyaEmail(email)) return 'outstation';
  const r = reg.trim().toUpperCase();
  if (r.startsWith('PRK')) return 'PRK';
  if (r.startsWith('RRK')) return 'RRK';
  const m = r.match(/^URK(\d{2})/);
  return m ? `URK${m[1]}` : '';
}

export const offerSources = ['exchange', 'global', 'global_fcfs'] as const;
export type OfferSource = (typeof offerSources)[number];
export const internshipModes = ['onsite', 'hybrid', 'remote'] as const;
export type InternshipMode = (typeof internshipModes)[number];

const sourceLabels: Record<OfferSource, string> = {
  exchange: 'Exchange Offer',
  global: 'Global Offer',
  global_fcfs: 'Global FCFS',
};
const modeLabels: Record<InternshipMode, string> = {
  onsite: 'On-Site',
  hybrid: 'Hybrid',
  remote: 'Remote',
};

/** Accept current keys plus a few legacy DB values from older releases. */
export const parseOfferSource = (raw: string | null | undefined): OfferSource | null => {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (offerSources.includes(s as OfferSource)) return s as OfferSource;
  if (s === 'reserved') return 'global';
  if (s === 'globalfcfs' || s === 'fcfs_global') return 'global_fcfs';
  return null;
};
export const parseInternshipMode = (raw: string | null | undefined): InternshipMode | null => {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (s === 'hybrid') return 'hybrid';
  if (s === 'remote') return 'remote';
  // Legacy regular/fcfs/cobe modes all meant an in-person placement.
  if (s === 'onsite' || s === 'regular' || s === 'fcfs' || s === 'cobe') return 'onsite';
  return null;
};
export const sourceLabel = (s: OfferSource) => sourceLabels[s];
export const modeLabel = (m: InternshipMode) => modeLabels[m];

export const parseDivisions = (raw: string | string[] | null | undefined): string[] => {
  const parts = Array.isArray(raw) ? raw : String(raw ?? '').split(/\n/);
  const allowed = new Set<string>(karunyaDivisions);
  return [...new Set(parts.map((p) => p.trim()).filter((p) => allowed.has(p)))].sort((a, b) => a.localeCompare(b));
};
export const encodeDivisions = (list: string[]) => parseDivisions(list).join('\n');

/** `datetime-local` value in India time → epoch ms, or null if blank/invalid. */
export const parseIstLocal = (raw: string | null | undefined): number | null => {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (!m) return null;
  const t = Date.parse(`${m[1]}T${m[2]}:00+05:30`);
  return Number.isNaN(t) ? null : t;
};

export const offerLifecycles = ['draft', 'scheduled', 'released', 'closed'] as const;
export type OfferLifecycle = (typeof offerLifecycles)[number];
const offerLifecycleLabels: Record<OfferLifecycle, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  released: 'Released',
  closed: 'Closed',
};
export const parseOfferLifecycle = (raw: string | null | undefined): OfferLifecycle | null =>
  offerLifecycles.includes(raw as OfferLifecycle) ? (raw as OfferLifecycle) : null;
export const offerLifecycleLabel = (l: OfferLifecycle) => offerLifecycleLabels[l];
/** Keep legacy is_open column aligned: only Released is “open” for old code paths. */
export const isOpenForLifecycle = (l: OfferLifecycle) => (l === 'released' ? 1 : 0);

export type OfferVisibility = {
  divisions: string;
  is_open: number;
  lifecycle?: string;
  deadline: string;
  deadline_time: string;
};

/**
 * Live for any member when lifecycle is Released (or legacy is_open) and before deadline+grace.
 * Division tags on the offer are for student-side filtering only - not an access gate.
 * `memberDivision` kept for call-site compatibility; unused.
 */
export const offerVisibleTo = (o: OfferVisibility, _memberDivision = '', now = Date.now()) => {
  const life = parseOfferLifecycle(o.lifecycle) ?? (o.is_open === 1 ? 'released' : 'closed');
  if (life !== 'released') return false;
  return now <= closesAt(o.deadline, o.deadline_time);
};

/** Portal filter: blank filter = all. Tagged offers match when the tag is selected; untagged offers only under All. */
export const offerMatchesDivisionFilter = (o: { divisions: string }, filter: string) => {
  const f = filter.trim();
  if (!f) return true;
  const tags = parseDivisions(o.divisions);
  if (!tags.length) return false;
  return tags.includes(f);
};

// ---------- membership drive + EoI ----------

export const eoiStatuses = [
  'submitted',
  'payment_verification',
  'clarification',
  'approved',
  'rejected',
] as const;
export type EoiStatus = (typeof eoiStatuses)[number];
const eoiStatusLabels: Record<EoiStatus, string> = {
  submitted: 'Submitted',
  payment_verification: 'Payment verification',
  clarification: 'Clarification',
  approved: 'Approved',
  rejected: 'Rejected',
};
export const parseEoiStatus = (raw: string | null | undefined): EoiStatus | null =>
  eoiStatuses.includes(raw as EoiStatus) ? (raw as EoiStatus) : null;
export const eoiStatusLabel = (s: EoiStatus) => eoiStatusLabels[s];

export type DriveWindow = { published: number; opens_at: string; closes_at: string };
/** Published drive whose optional IST window includes now. */
export const isDriveOpenNow = (d: DriveWindow, now = Date.now()) => {
  if (d.published !== 1) return false;
  const opens = parseIstLocal(d.opens_at);
  const closes = parseIstLocal(d.closes_at);
  if (opens != null && now < opens) return false;
  if (closes != null && now > closes) return false;
  return true;
};

export type CampaignWindow = DriveWindow;
/** Published faculty campaign whose optional IST window includes now. */
export const isCampaignOpenNow = (c: CampaignWindow, now = Date.now()) => isDriveOpenNow(c, now);

export const mediaPlatforms = ['youtube', 'facebook', 'instagram', 'other'] as const;
export type MediaPlatform = (typeof mediaPlatforms)[number];
export const parseMediaPlatform = (raw: string | null | undefined): MediaPlatform | null =>
  mediaPlatforms.includes(raw as MediaPlatform) ? (raw as MediaPlatform) : null;

/** Public /gallery film categories (must match `src/data/gallery.ts`). */
export const galleryCategories = ['Outgoing', 'Incoming', 'Events', 'Culture'] as const;
export type GalleryCategory = (typeof galleryCategories)[number];
export const parseGalleryCategory = (raw: string | null | undefined): GalleryCategory | null =>
  galleryCategories.includes(raw as GalleryCategory) ? (raw as GalleryCategory) : null;

export const stipendStatuses = ['draft', 'approved', 'paid', 'void'] as const;
export type StipendStatus = (typeof stipendStatuses)[number];
export const parseStipendStatus = (raw: string | null | undefined): StipendStatus | null =>
  stipendStatuses.includes(raw as StipendStatus) ? (raw as StipendStatus) : null;

/** Corporate outreach pipeline (CMA desk). */
export const companyContactStatuses = [
  'mail_sent',
  'awaiting_callback',
  'followed_up',
  'meeting_set',
  'interested',
  'declined',
  'no_response',
] as const;
export type CompanyContactStatus = (typeof companyContactStatuses)[number];
export const parseCompanyContactStatus = (raw: string | null | undefined): CompanyContactStatus | null =>
  companyContactStatuses.includes(raw as CompanyContactStatus) ? (raw as CompanyContactStatus) : null;
const companyContactLabels: Record<CompanyContactStatus, string> = {
  mail_sent: 'Mail sent',
  awaiting_callback: 'Awaiting callback',
  followed_up: 'Followed up',
  meeting_set: 'Meeting set',
  interested: 'Interested',
  declined: 'Declined',
  no_response: 'No response',
};
export const companyContactStatusLabel = (s: CompanyContactStatus) => companyContactLabels[s];

/** ITDA checklist for interactive offer templates (ADMIN SOP). */
export const itdaTemplateStatuses = ['pending', 'completed'] as const;
export type ItdaTemplateStatus = (typeof itdaTemplateStatuses)[number];
export const parseItdaTemplateStatus = (raw: string | null | undefined): ItdaTemplateStatus | null =>
  itdaTemplateStatuses.includes(raw as ItdaTemplateStatus) ? (raw as ItdaTemplateStatus) : null;
export const itdaTemplateStatusLabel = (s: ItdaTemplateStatus) =>
  s === 'completed' ? 'Completed Template Design for Offers' : 'Templates Design Pending';

/** Finance SOP: PFA (Exchange) or Covenant (Global). */
export const placementDocTypes = ['pfa', 'covenant'] as const;
export type PlacementDocType = (typeof placementDocTypes)[number];
export const parsePlacementDocType = (raw: string | null | undefined): PlacementDocType | null =>
  placementDocTypes.includes(raw as PlacementDocType) ? (raw as PlacementDocType) : null;
export const placementDocTypeLabel = (t: PlacementDocType) => (t === 'pfa' ? 'PFA (Exchange)' : 'Covenant (Global)');

export const placementFeeStatuses = ['requested', 'sent', 'signed', 'paid', 'refunded'] as const;
export type PlacementFeeStatus = (typeof placementFeeStatuses)[number];
export const parsePlacementFeeStatus = (raw: string | null | undefined): PlacementFeeStatus | null =>
  placementFeeStatuses.includes(raw as PlacementFeeStatus) ? (raw as PlacementFeeStatus) : null;
export const placementFeeStatusLabel = (s: PlacementFeeStatus) =>
  ({ requested: 'Requested from Outgoing', sent: 'Sent to student', signed: 'Signed', paid: 'Paid + receipt', refunded: 'Refunded' })[s];

/** IR HR SOP: preference form → portfolio assignment. */
export const preferenceStatuses = ['submitted', 'assigned'] as const;
export type PreferenceStatus = (typeof preferenceStatuses)[number];
export const parsePreferenceStatus = (raw: string | null | undefined): PreferenceStatus | null =>
  preferenceStatuses.includes(raw as PreferenceStatus) ? (raw as PreferenceStatus) : null;
export const preferenceStatusLabel = (s: PreferenceStatus) => (s === 'assigned' ? 'Assigned' : 'Submitted');

/** Desks HR can assign coordinators to (President is the LC head, not a coordinator desk). */
export const assignablePortfolios = [
  'hr',
  'admin',
  'incoming',
  'outgoing',
  'pr',
  'cma',
  'finance',
  'itda',
] as const;
export type AssignablePortfolio = (typeof assignablePortfolios)[number];
export const parseAssignablePortfolio = (raw: string | null | undefined): AssignablePortfolio | null =>
  assignablePortfolios.includes(raw as AssignablePortfolio) ? (raw as AssignablePortfolio) : null;
export const assignablePortfolioLabel = (p: AssignablePortfolio) =>
  ({
    admin: 'Admin',
    outgoing: 'Outgoing',
    hr: 'IR-HR',
    cma: 'Corporate & CMA',
    incoming: 'Incoming',
    pr: 'PR',
    finance: 'Finance',
    itda: 'IT-DA',
  })[p];

/** Display name for an LC portfolio desk. */
export const portfolioLabel = (p: Portfolio) =>
  ({
    president: 'President',
    hr: 'IR-HR',
    admin: 'Admin',
    incoming: 'Incoming',
    outgoing: 'Outgoing',
    pr: 'PR',
    cma: 'Corporate & CMA',
    finance: 'Finance',
    itda: 'IT-DA',
  })[p];

export const stipendStatusLabel = (s: StipendStatus) =>
  ({ draft: 'Draft', approved: 'Approved', paid: 'Paid', void: 'Void' })[s];

export const outboxStatuses = ['queued', 'sent', 'failed'] as const;
export type OutboxStatus = (typeof outboxStatuses)[number];
export const parseOutboxStatus = (raw: string | null | undefined): OutboxStatus | null =>
  outboxStatuses.includes(raw as OutboxStatus) ? (raw as OutboxStatus) : null;

/** Workspace launcher tiles (role-gated by canAccess / member path). Titles only - heads know the role. */
export const workspaceTiles = [
  { id: 'portal', title: 'Member portal', href: '/portal', roles: null },
  { id: 'next-steps', title: 'My Next Steps', href: '/portal/next-steps', roles: null },
  { id: 'visa', title: 'Visa guidance', href: '/portal/visa', roles: null },
  { id: 'president', title: 'President', href: '/portal/president', portfolio: 'president' as const },
  { id: 'hr', title: 'IR-HR', href: '/portal/hr', portfolio: 'hr' as const },
  { id: 'admin', title: 'Admin', href: '/portal/admin', portfolio: 'admin' as const },
  { id: 'incoming', title: 'Incoming', href: '/portal/incoming', portfolio: 'incoming' as const },
  { id: 'outgoing', title: 'Outgoing', href: '/portal/outgoing', portfolio: 'outgoing' as const },
  { id: 'pr', title: 'Public Relations', href: '/portal/pr', portfolio: 'pr' as const },
  { id: 'cma', title: 'Corporate & CMA', href: '/portal/cma', portfolio: 'cma' as const },
  { id: 'finance', title: 'Finance', href: '/portal/finance', portfolio: 'finance' as const },
  { id: 'itda', title: 'IT-DA', href: '/portal/itda', portfolio: 'itda' as const },
  { id: 'outbox', title: 'Email outbox', href: '/portal/admin/outbox', portfolio: 'admin' as const },
  { id: 'faculty', title: 'Faculty', href: '/portal/faculty', portfolio: 'faculty' as const, kind: 'faculty' as const },
] as const;

export type EoiInput = { name: string; registerNumber: string; division: string; note: string };
export function checkEoi(input: EoiInput): {
  value?: { name: string; registerNumber: string; division: string; note: string };
  errors: string[];
} {
  const errors: string[] = [];
  const name = input.name.trim().replace(/\s+/g, ' ').slice(0, 100);
  const registerNumber = input.registerNumber.trim().toUpperCase().slice(0, 15);
  const division = input.division.trim();
  const note = input.note.trim().slice(0, 1000);
  if (name.length < 2) errors.push('Enter your full name.');
  if (!registerNumber) errors.push('Enter your register number.');
  if (division && !karunyaDivisions.includes(division as (typeof karunyaDivisions)[number]))
    errors.push('Choose a Karunya division, or leave it blank.');
  return errors.length ? { errors } : { value: { name, registerNumber, division, note }, errors };
}

// ---------- applicant details (apply form) ----------

export type ApplicantInput = { phone: string; attendance: string; passportExpiry: string; nationality: string };
export type Applicant = { phone: string; attendance: number; passportExpiry: string; nationality: string };

/** Contact number, class attendance, passport expiry and nationality. `today` is YYYY-MM-DD. */
export function checkApplicant(input: ApplicantInput, today: string): { value?: Applicant; errors: string[] } {
  const errors: string[] = [];
  const phone = input.phone.trim().replace(/[\s()-]/g, '');
  if (!/^\+?\d{10,15}$/.test(phone)) errors.push('Enter a valid contact number with 10 to 15 digits, for example +91 98765 43210.');

  const attendance = Number(input.attendance.trim().replace(/%$/, ''));
  if (!input.attendance.trim() || !Number.isFinite(attendance) || attendance < 0 || attendance > 100)
    errors.push('Enter your class attendance as a percentage between 0 and 100.');

  const expiry = input.passportExpiry.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || Number.isNaN(Date.parse(expiry))) errors.push('Enter your passport expiry date.');
  else if (expiry <= today) errors.push('Your passport has expired. Renew it before applying.');

  const nationality = input.nationality.trim().replace(/\s+/g, ' ');
  if (!/^[\p{L} .'-]{2,60}$/u.test(nationality)) errors.push('Enter the nationality shown on your passport, for example Indian.');

  return errors.length ? { errors } : { value: { phone, attendance: Math.round(attendance * 10) / 10, passportExpiry: expiry, nationality }, errors };
}

// ---------- spreadsheet import ----------

export type MemberRow = {
  email: string;
  name: string;
  reg: string;
  role: Role | null;
  division: string | null;
  phone: string;
  graduation_year: string;
};

/** RFC 4180-style CSV (quoted fields, "" escapes, CRLF), as saved by Excel or Google Sheets. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') field += '"', i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === ';') row.push(field), (field = '');
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field), rows.push(row), (row = []), (field = '');
    } else field += c;
  }
  if (field || row.length) row.push(field), rows.push(row);
  return rows.filter((r) => r.some((v) => v.trim()));
}

/** Members from a spreadsheet: Name + Email, or the membership-pool First/Second name columns. */
export function readMembers(text: string): { rows: MemberRow[]; errors: string[] } {
  const parsed = parseCsv(text);
  const headerAt = parsed.findIndex((r) => r.some((c) => /e-?mail/i.test(c.trim())));
  if (headerAt < 0) return { rows: [], errors: ['The first row must have column titles, including "Name" and "Email".'] };
  const header = parsed[headerAt];
  const data = parsed.slice(headerAt + 1);
  const col = (re: RegExp) => header.findIndex((h) => re.test(h.trim()));
  const at = {
    name: col(/^(full\s*)?name$/i),
    first: col(/^first\s*name$/i),
    second: col(/^second\s*name$/i),
    email: col(/e-?mail/i),
    reg: col(/reg/i),
    role: col(/^(role|portfolio)$/i),
    division: col(/^(division|course(\s*name)?)$/i),
    phone: col(/^(mobile|phone|contact)/i),
    year: col(/year of completion|graduation/i),
  };
  if (at.email < 0 || (at.name < 0 && at.first < 0))
    return { rows: [], errors: ['The first row must have column titles, including "Name" and "Email".'] };

  const rows: MemberRow[] = [], errors: string[] = [];
  data.forEach((r, i) => {
    const line = headerAt + i + 2;
    const email = (r[at.email] ?? '').trim().toLowerCase();
    const joined = [r[at.first] ?? '', r[at.second] ?? ''].map((s) => s.trim()).filter(Boolean).join(' ');
    const name = (at.name >= 0 ? (r[at.name] ?? '').trim() : joined).replace(/\s+/g, ' ').slice(0, 100);
    const reg = at.reg >= 0 ? (r[at.reg] ?? '').trim().toUpperCase().slice(0, 20) : '';
    const rawRole = at.role >= 0 ? (r[at.role] ?? '').trim().toLowerCase() : '';
    const rawDiv = at.division >= 0 ? (r[at.division] ?? '').trim() : '';
    const phone = at.phone >= 0 ? (r[at.phone] ?? '').trim().replace(/[\s()-]/g, '').slice(0, 20) : '';
    const year = at.year >= 0 ? (r[at.year] ?? '').trim().slice(0, 4) : '';
    if (!email && !name) return;
    if (!validAnyEmail(email)) return void errors.push(`Row ${line}: "${email || '(empty)'}" isn't a valid email.`);
    if (!name) return void errors.push(`Row ${line}: name is missing.`);
    if (rawRole && !roles.includes(rawRole as Role)) return void errors.push(`Row ${line}: role "${rawRole}" should be one of ${roles.join(', ')}.`);
    rows.push({
      email,
      name,
      reg,
      role: (rawRole as Role) || null,
      division: at.division >= 0 ? canonicalDivision(rawDiv) : null,
      phone,
      graduation_year: /^\d{4}$/.test(year) ? year : '',
    });
  });
  return { rows, errors };
}
