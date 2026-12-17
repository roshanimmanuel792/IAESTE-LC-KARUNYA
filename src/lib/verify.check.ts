// Self-check for the document rules. Run: node src/lib/verify.check.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkFactsheet, checkPul, field, parseWeeks, readDoc, readMark, regionalLanguages } from './verify.ts';
import { marksheetKind, parseLinks } from './files.ts';
import {
  applicationStatuses,
  checkApplicant,
  checkIdToken,
  closesAt,
  encodeDivisions,
  canAccess,
  canApplyOffers,
  desks,
  exclusiveNominate,
  fmtTime,
  checkAttendanceSession,
  checkEnrolmentAssessment,
  checkIncomingActivity,
  checkIncomingCandidate,
  companyContactStatusLabel,
  facultyMayEditOffer,
  facultyOfferStatusLabel,
  facultyOfferStatuses,
  facultySettableStatuses,
  home,
  hostStageLabel,
  hostStages,
  itdaTemplateStatusLabel,
  parseItdaTemplateStatus,
  incomingActivityKindLabel,
  incomingActivityKinds,
  incomingStageLabel,
  incomingStages,
  internshipModes,
  parseFacultyOfferStatus,
  internshipStageForTravel,
  internshipStageLabel,
  internshipStages,
  normalizeCountry,
  parseCompanyContactStatus,
  parseIncomingStage,
  parseInternshipStage,
  parseTravelStage,
  travelStageForHost,
  travelStageLabel,
  travelStages,
  karunyaDivisions,
  modeLabel,
  offerSources,
  eoiStatusLabel,
  eoiStatuses,
  isCampaignOpenNow,
  isDriveOpenNow,
  isOpenForLifecycle,
  nextStepsFor,
  offerLifecycleLabel,
  offerLifecycles,
  offerMatchesDivisionFilter,
  offerVisibleTo,
  parseOfferLifecycle,
  parseGalleryCategory,
  parseMediaPlatform,
  parseStipendStatus,
  galleryCategories,
  checkEoi,
  workspaceTiles,
  assignablePortfolios,
  assignableRolesFor,
  canEditMemberRole,
  canViewTickets,
  canonicalDivision,
  cohortOf,
  isCoordinatorRole,
  isReadOnlyPortal,
  isSuperRole,
  parseAssignablePortfolio,
  portfolioLabel,
  portfolios,
  roleLabelForUser,
  ticketSubmitKind,
  parseApplicationStatus,
  parseDivisions,
  parseHostStage,
  parseInternshipMode,
  parseIstLocal,
  parseOfferSource,
  parseRank,
  readMembers,
  safeNext,
  sortByRank,
  sourceLabel,
  statusLabel,
  statusMeansSelected,
} from './members.ts';

// Offer deadline 8:30 PM IST (15:00 UTC) keeps accepting until 10:30 PM IST (17:00 UTC).
assert.equal(closesAt('2026-10-25', '20:30'), Date.parse('2026-10-25T17:00:00Z'));
assert.equal(fmtTime('20:30'), '8:30 PM');
assert.equal(fmtTime('00:05'), '12:05 AM');
assert.equal(fmtTime('12:00'), '12:00 PM');

// Applicant details: phone digits, attendance %, passport not expired, nationality letters.
const ok = checkApplicant({ phone: '+91 98765-43210', attendance: '87.5%', passportExpiry: '2030-01-31', nationality: ' Indian ' }, '2026-10-23');
assert.deepEqual(ok.value, { phone: '+919876543210', attendance: 87.5, passportExpiry: '2030-01-31', nationality: 'Indian' });
assert.equal(checkApplicant({ phone: '12345', attendance: '87', passportExpiry: '2030-01-31', nationality: 'Indian' }, '2026-10-23').errors.length, 1);
assert.equal(checkApplicant({ phone: '9876543210', attendance: '120', passportExpiry: '2030-01-31', nationality: 'Indian' }, '2026-10-23').errors.length, 1);
assert.ok(checkApplicant({ phone: '9876543210', attendance: '80', passportExpiry: '2026-10-01', nationality: 'Indian' }, '2026-10-23').errors[0].includes('expired'));
assert.equal(checkApplicant({ phone: '9876543210', attendance: '80', passportExpiry: '2030-01-31', nationality: 'Indian123' }, '2026-10-23').errors.length, 1);

// Google ID token claims: only verified @karunya.edu.in Workspace accounts, for this app, not expired.
const idToken = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;
const good = { iss: 'https://accounts.google.com', aud: 'client-1', exp: Date.now() / 1000 + 600, email: 'Asha@Karunya.edu.in', email_verified: true, hd: 'karunya.edu.in', name: 'Asha' };
assert.deepEqual(checkIdToken(idToken(good), 'client-1'), { email: 'asha@karunya.edu.in', name: 'Asha' });
assert.deepEqual(checkIdToken(idToken({ ...good, aud: 'other-app' }), 'client-1'), { error: 'failed' });
assert.deepEqual(checkIdToken(idToken({ ...good, exp: 1 }), 'client-1'), { error: 'failed' });
assert.deepEqual(checkIdToken(idToken({ ...good, iss: 'evil.com' }), 'client-1'), { error: 'failed' });
assert.deepEqual(checkIdToken(idToken({ ...good, email: 'x@gmail.com', hd: undefined }), 'client-1'), { error: 'domain' });
assert.deepEqual(checkIdToken(idToken({ ...good, email_verified: false }), 'client-1'), { error: 'domain' });
assert.deepEqual(checkIdToken('garbage', 'client-1'), { error: 'failed' });

// Redirect after sign-in stays inside the portal.
assert.equal(safeNext('/portal/apply/abc'), '/portal/apply/abc');
assert.equal(safeNext('//evil.com/portal'), null);
assert.equal(safeNext('https://evil.com'), null);
assert.equal(safeNext('/portalx'), null);
assert.equal(home('admin'), '/portal/admin');
assert.equal(home('member'), '/portal');
assert.equal(home('super'), '/portal/workspace');
assert.equal(home('cma'), '/portal/cma');
assert.equal(home('incoming'), '/portal/incoming');
assert.equal(home('faculty'), '/portal/faculty');
assert.equal(home('president'), '/portal/president');
assert.equal(home('pr'), '/portal/pr');
assert.equal(home('finance'), '/portal/finance');
assert.equal(home('hr'), '/portal/hr');
assert.equal(home('itda'), '/portal/itda');
assert.equal(canAccess('itda', 'itda'), true);
assert.equal(canAccess('member', 'itda'), false);
assert.equal(canAccess('admin', 'itda'), false);
assert.equal(canAccess('itda', 'president'), false);
assert.deepEqual([...portfolios], ['president', 'hr', 'admin', 'incoming', 'outgoing', 'pr', 'cma', 'finance', 'itda']);
assert.equal(portfolioLabel('cma'), 'Corporate & CMA');
assert.equal(portfolioLabel('hr'), 'IR-HR');
assert.equal(portfolioLabel('itda'), 'IT-DA');
assert.ok(!assignablePortfolios.includes('president' as never));
assert.equal(parseAssignablePortfolio('president'), null);
assert.equal(parseAssignablePortfolio('itda'), 'itda');
assert.equal(isCoordinatorRole('super'), false);
assert.equal(isCoordinatorRole('member'), false);
assert.equal(isCoordinatorRole('faculty'), false);
assert.equal(isCoordinatorRole('president'), true);
assert.equal(isCoordinatorRole('itda'), true);
assert.equal(isCoordinatorRole('coordinator'), false);
assert.equal(isSuperRole('super_ro'), true);
assert.equal(isReadOnlyPortal('super_ro'), true);
assert.equal(isReadOnlyPortal('coordinator'), true);
assert.equal(roleLabelForUser('super_ro'), 'Super');
assert.equal(home('coordinator'), '/portal/preferences');
assert.equal(home('super_ro'), '/portal/workspace');
assert.equal(cohortOf('URK24CS1001', 'a@karunya.edu.in'), 'URK24');
assert.equal(cohortOf('PRK25ME1', 'a@karunya.edu.in'), 'PRK');
assert.equal(cohortOf('RRK24CE1', 'a@karunya.edu.in'), 'RRK');
assert.equal(cohortOf('URK24CS1', 'out@gmail.com'), 'outstation');
assert.equal(canonicalDivision('Biotechnology'), 'Bio-Technology');
assert.equal(parseItdaTemplateStatus('pending'), 'pending');
assert.equal(parseItdaTemplateStatus('completed'), 'completed');
assert.equal(parseItdaTemplateStatus('done'), null);
assert.equal(itdaTemplateStatusLabel('pending'), 'Templates Design Pending');
assert.equal(itdaTemplateStatusLabel('completed'), 'Completed Template Design for Offers');
assert.ok(nextStepsFor('itda').some((s) => s.href === '/portal/itda'));
assert.ok(workspaceTiles.some((t) => t.id === 'itda' && t.href === '/portal/itda'));
assert.ok(!nextStepsFor('member').some((s) => s.href === '/portal/workspace'));
assert.ok(!nextStepsFor('member').some((s) => s.href === '/portal/notifications'));
assert.ok(!nextStepsFor('admin').some((s) => s.href === '/portal/notifications'));
assert.ok(!workspaceTiles.some((t) => t.id === 'notifications'));
assert.ok(nextStepsFor('member').some((s) => s.href === '/portal'));
assert.ok(nextStepsFor('member').some((s) => s.title === 'Visa guidance' && !!s.note));
assert.equal(canAccess('cma', 'cma'), true);
assert.equal(canAccess('member', 'cma'), false);
assert.equal(canAccess('incoming', 'incoming'), true);
assert.equal(canAccess('admin', 'incoming'), false);
assert.equal(canAccess('admin', 'admin'), true);
assert.equal(canAccess('member', 'incoming'), false);
assert.equal(canAccess('faculty', 'faculty'), true);
assert.equal(canAccess('faculty', 'incoming'), false);
assert.equal(canAccess('admin', 'faculty'), false);
assert.equal(canAccess('super_ro', 'admin'), true);
assert.equal(canAccess('coordinator', 'outgoing', 'outgoing'), true);
assert.equal(canAccess('coordinator', 'outgoing', 'admin'), false);
assert.equal(canAccess('probationer', 'admin'), false);
assert.ok(desks.includes('faculty'));
assert.ok(!desks.includes('member' as never));
assert.equal(canApplyOffers('member'), true);
assert.equal(canApplyOffers('admin'), false);
assert.equal(canApplyOffers('faculty'), false);
assert.equal(canApplyOffers('super'), false);
assert.equal(canAccess('president', 'president'), true);
assert.equal(canAccess('admin', 'president'), false);
assert.equal(canAccess('pr', 'pr'), true);
assert.equal(canAccess('finance', 'finance'), true);
assert.equal(canAccess('hr', 'hr'), true);
assert.ok(nextStepsFor('admin').some((s) => s.href.includes('/portal/admin')));
assert.ok(nextStepsFor('president').some((s) => s.href.includes('/portal/president')));
assert.ok(workspaceTiles.some((t) => t.href === '/portal/workspace' || t.id === 'admin'));
assert.equal(parseMediaPlatform('youtube'), 'youtube');
assert.equal(parseMediaPlatform('x'), null);
assert.equal(parseGalleryCategory('Outgoing'), 'Outgoing');
assert.equal(parseGalleryCategory('Film'), null);
assert.equal(galleryCategories.length, 4);
assert.equal(parseStipendStatus('paid'), 'paid');
assert.equal(
  isCampaignOpenNow({ published: 1, opens_at: '2026-01-01T00:00', closes_at: '2026-12-31T23:59' }, Date.parse('2026-06-01T00:00:00+05:30')),
  true,
);
assert.equal(
  isCampaignOpenNow({ published: 0, opens_at: '2026-01-01T00:00', closes_at: '2026-12-31T23:59' }, Date.parse('2026-06-01T00:00:00+05:30')),
  false,
);
assert.equal(facultyMayEditOffer('draft'), true);
assert.equal(facultyMayEditOffer('revision_required'), true);
assert.equal(facultyMayEditOffer('ready_for_agc'), false);
assert.equal(facultySettableStatuses.length, 2);
assert.equal(checkEnrolmentAssessment({ marks: 'A+', assessmentNote: 'Good' }).errors.length, 0);
assert.ok(checkEnrolmentAssessment({ marks: '!!!', assessmentNote: '' }).errors.length >= 1);
assert.equal(checkAttendanceSession({ sessionDate: '2026-06-01', present: '1', note: '' }).errors.length, 0);
assert.ok(checkAttendanceSession({ sessionDate: 'bad', present: '0', note: '' }).errors.length >= 1);
assert.equal(parseIncomingStage('active'), 'active');
assert.equal(parseIncomingStage('nope'), null);
assert.equal(incomingStageLabel('registered'), 'Nomination received');
assert.equal(incomingStages.length, 8);
assert.equal(parseCompanyContactStatus('awaiting_callback'), 'awaiting_callback');
assert.equal(parseCompanyContactStatus('nope'), null);
assert.equal(companyContactStatusLabel('mail_sent'), 'Mail sent');
{
  const { attendanceSheetMonth, fillAttendancePdf, parseYearMonth } = await import('./attendanceSheet.ts');
  const sep = attendanceSheetMonth(2026, 9);
  assert.ok(sep);
  assert.equal(sep.monthLabel, 'September, 2026');
  assert.equal(sep.daysInMonth, 30);
  assert.equal(sep.left.length, 16);
  assert.equal(sep.right.length, 14);
  assert.equal(sep.left[0].label, '01-09-2026');
  assert.equal(sep.left[4].weekend, 'Saturday');
  assert.equal(sep.left[5].weekend, 'Sunday');
  assert.equal(sep.right[2].weekend, 'Saturday');
  assert.equal(parseYearMonth('2026-09')?.month, 9);
  assert.equal(parseYearMonth('bad'), null);
  const template = new Uint8Array(readFileSync(new URL('../../public/downloads/IAESTE-inbound-attendance-sheet.pdf', import.meta.url)));
  const filled = await fillAttendancePdf(template, {
    name: 'Test Intern', reg: 'K123', supervisor: 'Dr Rao', department: 'ME', year: 2026, month: 10,
  });
  assert.ok(filled.length > 1000);
  assert.equal(String.fromCharCode(...filled.slice(0, 4)), '%PDF');
}
assert.equal(
  checkIncomingCandidate({
    fullName: 'Anna Schmidt',
    email: 'anna@example.de',
    nationality: 'German',
    homeUniversity: 'TU Munich',
    discipline: 'ME',
    internshipTitle: 'Robotics lab',
    proposedStart: '2026-06-01',
    proposedEnd: '2026-08-31',
    supervisor: 'Dr Rao',
    notes: '',
  }).errors.length,
  0,
);
assert.ok(checkIncomingCandidate({
  fullName: 'A',
  email: 'bad',
  nationality: '',
  homeUniversity: '',
  discipline: '',
  internshipTitle: '',
  proposedStart: '2026-08-01',
  proposedEnd: '2026-06-01',
  supervisor: '',
  notes: '',
}).errors.length >= 3);
assert.equal(incomingActivityKinds.length, 2);
assert.equal(incomingActivityKindLabel('lab'), 'Laboratory course');
assert.equal(
  checkIncomingActivity({
    code: 'IN-101',
    title: 'Lab rotation',
    kind: 'lab',
    instructor: 'Dr Rao',
    startDate: '2026-06-01',
    endDate: '2026-07-01',
    venue: 'Block A',
    scheduleNote: '',
  }).errors.length,
  0,
);
assert.ok(checkIncomingActivity({
  code: '',
  title: '',
  kind: 'nope',
  instructor: '',
  startDate: '2026-08-01',
  endDate: '2026-06-01',
  venue: '',
  scheduleNote: '',
}).errors.length >= 3);
assert.equal(parseFacultyOfferStatus('ready_for_agc'), 'ready_for_agc');
assert.equal(parseFacultyOfferStatus('nope'), null);
assert.equal(facultyOfferStatusLabel('draft'), 'Draft');
assert.equal(facultyOfferStatuses.length, 5);
{
  const { checkFacultyOfferForm } = await import('./facultyOfferForm.ts');
  assert.equal(
    checkFacultyOfferForm({
      supervisor: 'Dr Rao',
      division: 'Mechanical Engineering',
      personalEmail: '',
      mobile: '9876543210',
      submittedBefore: 'No',
      fieldOfResearch: 'Robotics',
      labCentre: 'Robotics lab',
      slots: '2',
      durationWeeks: '12',
      preferredMonths: ['Sep 2026 - Dec 2026'],
      prerequisites: 'Basic robotics and control systems knowledge required.',
      workDescription:
        'The intern will design and test a UAV control stack, document experimental results each week, and present progress to the lab team while collaborating with postgraduate researchers on flight experiments. Work includes sensor calibration, control tuning, data logging, literature review, and a short final report summarizing outcomes for the exchange office.',
      skillPrimary: 'Robotics',
      skillSecondary: 'Python',
      skillTertiary: 'MATLAB',
      contactTime: 'After 5 PM',
      otherLab: '',
    }).errors.length,
    0,
  );
  assert.ok(
    checkFacultyOfferForm({
      supervisor: '',
      division: '',
      personalEmail: 'bad',
      mobile: '1',
      submittedBefore: '',
      fieldOfResearch: '',
      labCentre: '',
      slots: '0',
      durationWeeks: '2',
      preferredMonths: [],
      prerequisites: '',
      workDescription: 'short',
      skillPrimary: '',
      skillSecondary: '',
      skillTertiary: '',
      contactTime: '',
      otherLab: '',
    }).errors.length >= 5,
  );
}

// Application status pipeline (admin sets; students only see the label).
assert.deepEqual(applicationStatuses, [
  'submitted',
  'under_review',
  'shortlisted',
  'selected',
  'waitlisted',
  'not_selected',
  'nominated',
  'withdrawn',
]);
assert.equal(parseApplicationStatus('selected'), 'selected');
assert.equal(parseApplicationStatus('under_review'), 'under_review');
assert.equal(parseApplicationStatus('nope'), null);
assert.equal(parseApplicationStatus(''), null);
assert.equal(statusLabel('under_review'), 'Under review');
assert.equal(statusLabel('not_selected'), 'Not selected');
assert.equal(statusMeansSelected('selected'), true);
assert.equal(statusMeansSelected('nominated'), true);
assert.equal(statusMeansSelected('shortlisted'), false);
assert.equal(statusMeansSelected('submitted'), false);

// Selection desk: manual rank (1 = top) and exactly one nominee per offer.
assert.equal(parseRank('1'), 1);
assert.equal(parseRank(' 12 '), 12);
assert.equal(parseRank(''), null);
assert.equal(parseRank('0'), null);
assert.equal(parseRank('1.5'), null);
assert.equal(parseRank('nope'), null);
assert.deepEqual(
  sortByRank([
    { id: 'c', rank: null, created_at: '2026-01-03' },
    { id: 'a', rank: 2, created_at: '2026-01-01' },
    { id: 'b', rank: 1, created_at: '2026-01-02' },
  ]).map((x) => x.id),
  ['b', 'a', 'c'],
);
assert.deepEqual(
  exclusiveNominate(
    [
      { id: 'a', status: 'selected', host_stage: '' },
      { id: 'b', status: 'nominated', host_stage: 'submitted_to_host' },
      { id: 'c', status: 'shortlisted', host_stage: '' },
    ],
    'a',
  ),
  [
    { id: 'a', status: 'nominated', host_stage: 'documents_pending', travel_stage: '', internship_stage: '' },
    { id: 'b', status: 'selected', host_stage: '', travel_stage: '', internship_stage: '' },
  ],
);
assert.deepEqual(exclusiveNominate([{ id: 'a', status: 'submitted' }], 'missing'), []);
assert.equal(parseHostStage('accepted_by_host'), 'accepted_by_host');
assert.equal(parseHostStage('nope'), null);
assert.equal(hostStageLabel('documents_pending'), 'Nomination documents');
assert.equal(hostStages.length, 6);
assert.equal(parseTravelStage('cleared'), 'cleared');
assert.equal(parseTravelStage('nope'), null);
assert.equal(travelStageLabel('preparing_documents'), 'Tickets & insurance');
assert.equal(travelStages.length, 4);
assert.equal(travelStageForHost('accepted_by_host', ''), 'preparing_documents');
assert.equal(travelStageForHost('accepted_by_host', 'evidence_reviewed'), 'evidence_reviewed');
assert.equal(travelStageForHost('rejected_by_host', 'cleared'), '');
assert.equal(internshipStageForTravel('cleared', ''), 'arrival_pending');
assert.equal(internshipStageForTravel('cleared', 'in_progress'), 'in_progress');
assert.equal(internshipStageForTravel('preparing_documents', 'completed'), '');
assert.equal(parseInternshipStage('completed'), 'completed');
assert.equal(internshipStageLabel('arrival_pending'), 'Arrival pending');
assert.equal(internshipStages.length, 4);
assert.equal(normalizeCountry('  Germany  '), 'Germany');
assert.equal(canAccess('admin', 'outgoing'), false);
assert.equal(canAccess('outgoing', 'outgoing'), true);
assert.equal(canAccess('hr', 'outgoing'), false);

// Richer offers: source, mode, divisions, lifecycle + deadline (no release window).
assert.ok(karunyaDivisions.includes('Computer Science and Engineering'));
assert.equal(parseOfferSource('global'), 'global');
assert.equal(parseOfferSource('global fcfs'), 'global_fcfs');
assert.equal(parseOfferSource('nope'), null);
assert.equal(parseInternshipMode('onsite'), 'onsite');
assert.equal(parseInternshipMode('On-Site'), 'onsite');
assert.equal(parseInternshipMode('hybrid'), 'hybrid');
assert.equal(parseInternshipMode('fcfs'), 'onsite'); // legacy mode → onsite
assert.equal(parseInternshipMode('COBE'), 'onsite');
assert.equal(sourceLabel('exchange'), 'Exchange Offer');
assert.equal(sourceLabel('global_fcfs'), 'Global FCFS');
assert.equal(modeLabel('onsite'), 'On-Site');
assert.equal(modeLabel('remote'), 'Remote');
assert.deepEqual(parseDivisions(['Computer Science and Engineering', 'nope', 'Computer Science and Engineering']), [
  'Computer Science and Engineering',
]);
assert.equal(encodeDivisions(['Water Institute', 'Agriculture']), 'Agriculture\nWater Institute');
assert.equal(parseIstLocal('2026-11-17T20:30'), Date.parse('2026-11-17T20:30:00+05:30'));
assert.equal(parseIstLocal(''), null);
assert.equal(
  offerVisibleTo({ divisions: '', is_open: 1, lifecycle: 'released', deadline: '2099-01-01', deadline_time: '23:59' }, 'Computer Science and Engineering'),
  true,
);
// Division tags do not gate access — any member sees a Released offer.
assert.equal(
  offerVisibleTo(
    { divisions: 'Computer Science and Engineering\nMechanical Engineering', is_open: 1, lifecycle: 'released', deadline: '2099-01-01', deadline_time: '23:59' },
    'Agriculture',
  ),
  true,
);
assert.equal(
  offerVisibleTo(
    { divisions: 'Agriculture', is_open: 1, lifecycle: 'released', deadline: '2099-01-01', deadline_time: '23:59' },
    'Agriculture',
  ),
  true,
);
assert.equal(offerMatchesDivisionFilter({ divisions: 'Agriculture' }, ''), true);
assert.equal(offerMatchesDivisionFilter({ divisions: 'Agriculture' }, 'Agriculture'), true);
assert.equal(offerMatchesDivisionFilter({ divisions: 'Agriculture' }, 'Mechanical Engineering'), false);
assert.equal(offerMatchesDivisionFilter({ divisions: '' }, 'Agriculture'), false);
assert.equal(parseOfferLifecycle('scheduled'), 'scheduled');
assert.equal(offerLifecycleLabel('draft'), 'Draft');
assert.equal(offerLifecycles.length, 4);
assert.equal(isOpenForLifecycle('released'), 1);
assert.equal(isOpenForLifecycle('draft'), 0);
assert.equal(
  offerVisibleTo(
    { divisions: '', is_open: 0, lifecycle: 'draft', deadline: '2099-01-01', deadline_time: '23:59' },
    'Agriculture',
  ),
  false,
);
assert.equal(
  offerVisibleTo(
    { divisions: '', is_open: 0, lifecycle: 'scheduled', deadline: '2099-12-01', deadline_time: '23:59' },
    'Agriculture',
  ),
  false,
);
assert.equal(
  offerVisibleTo(
    { divisions: '', is_open: 1, lifecycle: 'released', deadline: '2020-01-01', deadline_time: '00:00' },
    'Agriculture',
  ),
  false,
);
assert.equal(eoiStatuses.length, 5);
assert.equal(eoiStatusLabel('payment_verification'), 'Payment verification');
assert.equal(isDriveOpenNow({ published: 1, opens_at: '', closes_at: '' }), true);
assert.equal(isDriveOpenNow({ published: 0, opens_at: '', closes_at: '' }), false);
assert.equal(checkEoi({ name: 'Asha', registerNumber: 'urk1', division: 'Agriculture', note: '' }).errors.length, 0);
assert.ok(checkEoi({ name: '', registerNumber: '', division: 'Nope', note: '' }).errors.length >= 2);
assert.equal(offerSources.length, 3);
assert.equal(internshipModes.length, 3);
assert.deepEqual([...offerSources], ['exchange', 'global', 'global_fcfs']);
assert.deepEqual([...internshipModes], ['onsite', 'hybrid', 'remote']);

// Spreadsheet import (Excel CSV with BOM, quotes, semicolons tolerated).
const sheet = readMembers('\uFEFFName,Email,Register Number,Role\r\n"Mary, Asha",ASHA@karunya.edu.in,urk21cs1,admin\r\nRahul,rahul@gmail.com,,\r\nNo Role,nr@karunya.edu.in,,\r\nBad,b@karunya.edu.in,,king\r\n');
assert.deepEqual(sheet.rows, [
  { email: 'asha@karunya.edu.in', name: 'Mary, Asha', reg: 'URK21CS1', role: 'admin', division: null, phone: '', graduation_year: '' },
  { email: 'rahul@gmail.com', name: 'Rahul', reg: '', role: null, division: null, phone: '', graduation_year: '' },
  { email: 'nr@karunya.edu.in', name: 'No Role', reg: '', role: null, division: null, phone: '', graduation_year: '' },
]);
assert.equal(sheet.errors.length, 1);
const pool = readMembers('FIRST NAME,SECOND NAME,EMAIL ID,REGISTER NO.,COURSE NAME,MOBILE NO,YEAR OF COMPLETION\nFedora,Grace,fedora@karunya.edu.in,URK23AE1001,Aerospace Engineering,8825485495,2027\n');
assert.equal(pool.rows[0]?.name, 'Fedora Grace');
assert.equal(pool.rows[0]?.phone, '8825485495');
assert.equal(pool.rows[0]?.graduation_year, '2027');
assert.equal(pool.rows[0]?.division, 'Aerospace Engineering');
assert.ok(readMembers('Email\nx@karunya.edu.in').errors[0].includes('Name'));

assert.deepEqual(parseLinks('github.com/asha\nhttps://drive.google.com/drive/folders/x').links, ['https://github.com/asha', 'https://drive.google.com/drive/folders/x']);
assert.ok(parseLinks('').error);
assert.ok(parseLinks('javascript:alert(1)').error);
assert.ok(parseLinks('not a link').error);
assert.equal(parseLinks('a.com b.com c.com d.com e.com f.com g.com').links.length, 7); // no count limit
assert.equal(marksheetKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
assert.equal(marksheetKind(new TextEncoder().encode('PK\x03\x04')), null);

assert.equal(field('Name of the Ward: Asha\tIAESTE Offer Number: DE-2026-14', 'IAESTE Offer Number'), 'DE-2026-14');
assert.equal(field('Register Number: URK21\tDuration: 8 weeks', 'Duration'), '8 weeks');
assert.equal(field('Country to be visited:\t', 'Country to be visited'), '');

assert.deepEqual(parseWeeks('8 weeks'), [8]);
assert.deepEqual(parseWeeks('3 months'), [13]);
assert.deepEqual(parseWeeks('8-10 weeks'), [8, 10]);
assert.equal(parseWeeks('two months'), null);

assert.equal(readMark('\tSt. Mary School\t2019\t95%'), 'percent');
assert.equal(readMark('\tKarunya\t2027\t8.4'), 'cgpa');
assert.equal(readMark('\tKarunya\t2027\t87.5'), 'percent');
assert.equal(readMark('\tKarunya\t2027\t180'), 'invalid');
assert.equal(readMark('\tKarunya\t2027\t(Kindly stick to one format)'), null);

assert.deepEqual(regionalLanguages('English, Tamil, malayalam'), ['Tamil', 'Malayalam']);
assert.deepEqual(regionalLanguages('English, German (Refrain from regional languages like Tamil)'), []);

const offer = { offer_number: 'DE-2026-14', country: 'Germany', min_weeks: 8, max_weeks: 12 };
const load = (f: string) => readDoc(new Uint8Array(readFileSync(new URL(`../../public/downloads/${f}`, import.meta.url))));

const blankFactsheet = await load('IAESTE-Factsheet.docx');
assert.ok(blankFactsheet);
const fsErrors = checkFactsheet(blankFactsheet, offer);
assert.ok(fsErrors.some((e) => e.includes('offer number')));
assert.ok(fsErrors.some((e) => e.includes('Class X marks')));

const blankPul = await load('Parent-Undertaking-Letter.docx');
assert.ok(blankPul);
const pulErrors = checkPul(blankPul, offer);
assert.ok(pulErrors.some((e) => e.includes('Offer Number')));
// Signature image count check is off for now — do not require 'signatures' in errors.
assert.ok(!pulErrors.some((e) => e.includes('signatures')));

assert.equal(await readDoc(new TextEncoder().encode('not a document')), null);

{
  const {
    trustedOfferFromText,
    parseOfferDeadline,
    divisionsForOffer,
    normalizeOfferNumber,
    canManageMemberRoles,
  } = await import('./offerForm.ts');
  const sample =
    'INTERNSHIP OFFER AT-2025-1002BO IAESTE Vienna, Austria Name of Company Tree Bee General Discipline Forestry Field of Study Completed Years of Study Working Environment: Field work Working Hours / Week: 39.0 Payment: 850 EUR / month Estimated Cost of Living: 700 EUR / month Accommodation: Not provided We are looking for a highly motivated groundsman joining our team in aboricultural work. Our job is outdoors in nature. ADDITIONAL INFORMATION Deadline for Nomination - IO-Apr-2025 On Behalf of Receiving Country - IAESTE Austria 6-12 weeks';
  const verified = trustedOfferFromText(sample, { filename: 'AT-2025-1002BO.pdf' });
  assert.equal(verified.values.offer_number, 'AT-2025-1002BO');
  assert.equal(verified.values.country, 'Austria');
  assert.equal(verified.values.company, 'Tree Bee');
  assert.equal(verified.values.field, 'Forestry');
  assert.equal(verified.values.workkind, 'Field work');
  assert.equal(verified.values.min_weeks, '6');
  assert.equal(verified.values.max_weeks, '12');
  assert.equal(verified.values.deadline, undefined);
  assert.equal(verified.values.stipend, '850 EUR / month');
  assert.equal(verified.values.cost_of_living, '700 EUR / month');
  assert.equal(verified.values.accommodation, 'Not provided');
  assert.equal(parseOfferDeadline('IO-Apr-2025'), '2025-04-10');
  assert.ok(verified.divisions.includes('Agriculture'));
  assert.ok(!verified.divisions.includes('Mechanical Engineering'));
  assert.ok(
    verified.values.description &&
      /^we are looking for/i.test(verified.values.description),
  );
  const { verifyOfferParse, offerNumberFromFilename } = await import('./offerForm.ts');
  assert.equal(offerNumberFromFilename('BE-2025-023-VUB.pdf'), 'BE-2025-023-VUB');
  assert.equal(normalizeOfferNumber('BE-2025-023-VUB'), 'BE-2025-023-VUB');
  assert.equal(normalizeOfferNumber('AT-2025-1002B0'), 'AT-2025-1002BO');
  const fromScanName = trustedOfferFromText('', { filename: 'BE-2025-023-VUB.pdf' });
  assert.equal(fromScanName.values.offer_number, 'BE-2025-023-VUB');
  assert.equal(fromScanName.values.country, 'Belgium');
  const paraphrased = verifyOfferParse({
    offer_number: 'AT-2025-1002BO',
    country: 'Austria',
    company: 'Tree Bee',
    field: 'Forestry',
    workkind: 'Field work',
    source: 'exchange',
    mode: 'onsite',
    min_weeks: '6',
    max_weeks: '12',
    description:
      'Tree Bee in Austria offers an outdoor forestry internship focused on arboricultural grounds work with a field team.',
    stipend: '850 EUR / month',
    cost_of_living: '700 EUR / month',
    accommodation: 'Not provided',
    deadline: '2025-04-10',
    divisions: [],
  });
  assert.ok(paraphrased.values.description && paraphrased.values.description.length >= 40);
  assert.equal(paraphrased.values.stipend, '850 EUR / month');
  assert.equal(paraphrased.values.deadline, undefined);
  const noisy = trustedOfferFromText(
    'Business or Product 450 EUR Estimated Cost of Living we gre looking for a highly otisdied grondsmarn',
    { filename: 'scan.pdf' },
  );
  assert.equal(noisy.values.company, undefined);
  assert.equal(noisy.values.field, undefined);
  assert.ok(divisionsForOffer({ field: 'Computer Science', workkind: 'software' }).includes('Computer Science and Engineering'));
  assert.equal(canManageMemberRoles('admin'), false);
  assert.equal(canManageMemberRoles('itda'), true);
  assert.equal(canManageMemberRoles('president'), true);
  assert.equal(canManageMemberRoles('super'), true);
}
assert.ok(!assignableRolesFor('itda').includes('super'));
assert.ok(!assignableRolesFor('itda').includes('super_ro'));
assert.ok(!assignableRolesFor('itda').includes('president'));
assert.ok(assignableRolesFor('itda').includes('itda'));
assert.ok(assignableRolesFor('itda').includes('coordinator'));
assert.ok(assignableRolesFor('president').includes('president'));
assert.ok(!assignableRolesFor('president').includes('super'));
assert.ok(assignableRolesFor('super').includes('super'));
assert.ok(assignableRolesFor('super').includes('super_ro'));
assert.ok(assignableRolesFor('hr').includes('coordinator'));
assert.equal(canEditMemberRole('itda', 'member', 'super'), false);
assert.equal(canEditMemberRole('itda', 'member', 'president'), false);
assert.equal(canEditMemberRole('itda', 'president', 'itda'), false);
assert.equal(canEditMemberRole('itda', 'super', 'member'), false);
assert.equal(canEditMemberRole('itda', 'member', 'hr'), true);
assert.equal(canEditMemberRole('president', 'member', 'itda'), true);
assert.equal(canEditMemberRole('hr', 'member', 'coordinator'), true);
assert.equal(canEditMemberRole('hr', 'member', 'admin'), false);
assert.equal(canEditMemberRole('president', 'super', 'member'), false);
assert.equal(canEditMemberRole('super', 'itda', 'super'), true);
assert.equal(canViewTickets('itda', 'desk'), true);
assert.equal(canViewTickets('itda', 'student'), false);
assert.equal(canViewTickets('admin', 'student'), true);
assert.equal(canViewTickets('admin', 'desk'), false);
assert.equal(canViewTickets('president', 'desk'), true);
assert.equal(canViewTickets('president', 'student'), true);
assert.equal(ticketSubmitKind('member'), 'student');
assert.equal(ticketSubmitKind('admin'), 'desk');
assert.equal(ticketSubmitKind('itda'), null);
assert.equal(ticketSubmitKind('super'), null);

console.log('verify: all checks passed');
