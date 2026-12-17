/** Offer generation form aligned with the IAESTE Faculty Offer Generation Google Form / PDF. */

import { karunyaDivisions } from './members';

/** Exact response-export column titles (including embedded newlines). */
export const facultyResponseCsvHeaders = [
  'Timestamp',
  'Email Address',
  'Name of the supervisor',
  'Division',
  'Kmail-ID',
  'Secondary Email- ID (Personal)',
  'Mobile number',
  'Have you submitted offer during the last offer generation campaign?',
  'Field of research \nNote: While we have provided a list of trending topics, you are free to select any field of study for the internship offers. Please ensure that the chosen topic aligns with the facilities and resources available at our institute to support the intern’s work.',
  'Name of the Specialized Lab / Centre (This takes a prominent role while exchanging the offer)',
  'Number of interns required for the project/research',
  'Duration of Internship \n(Kindly keep the duration between 6 - 20 weeks)',
  'Preferable month of internship \n(More than one option may be selected)',
  'Pre-requisite knowledge expected from the intern for the project/research/internship (Two to three lines of statement is required)',
  'Elaborate on the general work description of the Internship/Project/Research  (300-500 words)',
  'Technical skills expected from the intern \nChoose foremost skill that you expect from the intern to work on the project/research.',
  'Technical skills expected from the intern \nChoose one secondary skill that you expect from the intern to work on the project/research.',
  'Technical skills expected from the intern \nChoose one more secondary skill that you expect from the intern to work on the project/research.',
  'Preferable time for contacting the faculty',
  'Any other lab:',
] as const;

/** Empty AGC Phase-1 upload template (headers only). */
export const lckuPhase1CsvHeaders = [
  'NC ID',
  'Ref_No',
  'OfferType',
  'ExchangeType',
  'Deadline',
  'Comment',
  'Employer',
  'Department',
  'Street1',
  'Street2',
  'PostBox',
  'PostalCode',
  'City',
  'State',
  'Country',
  'Website',
  'Workplace',
  'Business',
  'Responsible',
  'Airport',
  'Transport',
  'Employees',
  'HoursWeekly',
  'HoursDaily',
  'Canteen',
  'Faculty',
  'Specialization',
  'TrainingRequired',
  'OtherRequirements',
  'Workkind',
  'WeeksMin',
  'WeeksMax',
  'From',
  'To',
  'StudyCompleted_Beginning',
  'StudyCompleted_Middle',
  'StudyCompleted_End',
  'WorkType_P',
  'WorkType_R',
  'WorkType_W',
  'WorkType_N',
  'Language1',
  'Language1Level',
  'Language1Or',
  'Language2',
  'Language2Level',
  'Language2Or',
  'Language3',
  'Language3Level',
  'Currency',
  'Payment',
  'PaymentFrequency',
  'Deduction',
  'Lodging',
  'LodgingCost',
  'LodgingCostFrequency',
  'LivingCost',
  'LivingCostFrequency',
  'NoHardCopies',
  'Status',
  'Period2_From',
  'Period2_To',
  'Holidays_From',
  'Holidays_To',
  'Additional_Info',
  'CompletedYearsOfStudies',
  'StudentStatusRequired',
  'LatestPossibleStartDate',
  'PaymentMethod',
  'PaymentMethodOther',
  'OfferMode(Conventional/Hybrid/Remote)',
  'SkillsRequired',
] as const;

export const facultyOfferSkills = [
  'Python',
  'MATLAB',
  'Machine Learning',
  'Artificial Intelligence',
  'Data Science',
  'Data Analysis',
  'Programming',
  'Software Development',
  'Robotics',
  'Biomedical Engineering',
  'Biotechnology',
  'Biology',
  'Microbiology',
  'Electronics',
  'Electrical Engineering',
  'Digital Signal Processing',
  'Microcontroller',
  'CAD',
  '3D Design',
  'Product Design',
  'Product Development',
  'Aerospace Engineering',
  'Nanotechnology',
  'Research',
  'Scientific Research',
  'Technical Writing',
  'Academic Writing',
  'Report Writing',
  'Writing & Editing',
  'Simulation',
  'Statistical Analysis',
] as const;

export const facultyResearchSuggestions = [
  'Biology/Biomedical/Biotechnology',
  'Computer Science',
  'Biomedical Engineering',
  'Criminology and Forensic Science',
  'Electrical/Electronic engineering',
  'Mechanical Engineering',
  'Robotics & Automation',
  'Machine Learning',
  'Artificial Intelligence',
  'Climate change',
  'Agriculture',
  'Food Processing Technology',
  'Electric Vehicle Technology',
  'Aerospace Engineering',
  'Management',
] as const;

/** Divisions shown on the offer-generation form (Karunya list + legacy form labels). */
export const facultyFormDivisions = [
  ...karunyaDivisions,
  'Agricultural Science (Agriculture, Horticulture)',
  'Biotechnology',
  'Criminology',
  'Applied Chemistry',
  'Mathematics',
] as const;

export type FacultyOfferFormInput = {
  supervisor: string;
  division: string;
  personalEmail: string;
  mobile: string;
  submittedBefore: string;
  fieldOfResearch: string;
  labCentre: string;
  slots: string;
  durationWeeks: string;
  preferredMonths: string[];
  prerequisites: string;
  workDescription: string;
  skillPrimary: string;
  skillSecondary: string;
  skillTertiary: string;
  contactTime: string;
  otherLab: string;
};

export type FacultyOfferFormValue = {
  title: string;
  supervisor: string;
  division: string;
  research: string;
  slots: number;
  personalEmail: string;
  mobile: string;
  submittedBefore: string;
  fieldOfResearch: string;
  labCentre: string;
  durationWeeks: string;
  preferredMonths: string;
  prerequisites: string;
  workDescription: string;
  skillPrimary: string;
  skillSecondary: string;
  skillTertiary: string;
  contactTime: string;
  otherLab: string;
};

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Preferred internship windows from an academic year like 2026-2027. */
export function preferredMonthOptions(academicYear: string): string[] {
  const m = academicYear.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
  if (!m) {
    return ['May–Sep (summer)', 'Sep–Dec', 'Jan–Apr'];
  }
  const y1 = Number(m[1]);
  const y2 = m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]);
  return [`May ${y1} - Sep ${y1}`, `Sep ${y1} - Dec ${y1}`, `Jan ${y2} - April ${y2}`];
}

export function checkFacultyOfferForm(input: FacultyOfferFormInput): { value?: FacultyOfferFormValue; errors: string[] } {
  const errors: string[] = [];
  const supervisor = input.supervisor.trim().replace(/\s+/g, ' ').slice(0, 120);
  const division = input.division.trim();
  const personalEmail = input.personalEmail.trim().toLowerCase().slice(0, 200);
  const mobile = input.mobile.trim().replace(/\s+/g, '').slice(0, 20);
  const submittedBefore = input.submittedBefore.trim() === 'Yes' ? 'Yes' : input.submittedBefore.trim() === 'No' ? 'No' : '';
  const fieldOfResearch = input.fieldOfResearch.trim().replace(/\s+/g, ' ').slice(0, 200);
  const labCentre = input.labCentre.trim().replace(/\s+/g, ' ').slice(0, 200);
  const slotsRaw = input.slots.trim();
  const slots = Number(slotsRaw);
  const durationNum = Number(String(input.durationWeeks).replace(/[^\d]/g, ''));
  const durationWeeks = Number.isInteger(durationNum) && durationNum >= 6 && durationNum <= 20 ? `${durationNum} weeks` : '';
  const preferredMonths = [...new Set(input.preferredMonths.map((m) => m.trim()).filter(Boolean))].join(', ').slice(0, 400);
  const prerequisites = input.prerequisites.trim().replace(/\s+/g, ' ').slice(0, 1000);
  const workDescription = input.workDescription.trim().slice(0, 8000);
  const skillPrimary = input.skillPrimary.trim().replace(/\s+/g, ' ').slice(0, 120);
  const skillSecondary = input.skillSecondary.trim().replace(/\s+/g, ' ').slice(0, 120);
  const skillTertiary = input.skillTertiary.trim().replace(/\s+/g, ' ').slice(0, 120);
  const contactTime = input.contactTime.trim().replace(/\s+/g, ' ').slice(0, 200);
  const otherLab = input.otherLab.trim().replace(/\s+/g, ' ').slice(0, 200);

  if (supervisor.length < 2) errors.push('Enter the faculty supervisor’s name.');
  if (!division) errors.push('Choose a division.');
  if (personalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalEmail)) errors.push('Enter a valid personal email, or leave it blank.');
  if (mobile && !/^\+?\d{10,15}$/.test(mobile)) errors.push('Enter a valid mobile number (10–15 digits).');
  if (!submittedBefore) errors.push('Say whether you submitted an offer in the last offer generation.');
  if (fieldOfResearch.length < 2) errors.push('Enter the field of research.');
  if (labCentre.length < 2) errors.push('Enter the specialized lab / centre name.');
  if (!slotsRaw || !Number.isInteger(slots) || slots < 1 || slots > 20) errors.push('Number of interns must be a whole number from 1 to 20.');
  if (!durationWeeks) errors.push('Duration must be between 6 and 20 weeks.');
  if (!preferredMonths) errors.push('Select at least one preferable month window.');
  if (prerequisites.length < 20) errors.push('Enter pre-requisite knowledge (two to three lines).');
  if (wordCount(workDescription) < 40) errors.push('Elaborate on the work description (aim for 300–500 words).');
  if (skillPrimary.length < 2) errors.push('Choose the foremost technical skill.');
  if (skillSecondary.length < 2) errors.push('Choose a secondary technical skill.');
  if (skillTertiary.length < 2) errors.push('Choose one more secondary technical skill.');

  const title = (labCentre || fieldOfResearch).slice(0, 160);
  const research = prerequisites.slice(0, 400);

  return errors.length
    ? { errors }
    : {
        value: {
          title,
          supervisor,
          division,
          research,
          slots,
          personalEmail,
          mobile,
          submittedBefore,
          fieldOfResearch,
          labCentre,
          durationWeeks,
          preferredMonths,
          prerequisites,
          workDescription,
          skillPrimary,
          skillSecondary,
          skillTertiary,
          contactTime,
          otherLab,
        },
        errors,
      };
}

export type FacultyResponseRow = {
  created_at: string;
  submitted_by: string;
  supervisor: string;
  division: string;
  personal_email?: string | null;
  mobile?: string | null;
  submitted_before?: string | null;
  field_of_research?: string | null;
  lab_centre?: string | null;
  slots: number;
  duration_weeks?: string | null;
  preferred_months?: string | null;
  prerequisites?: string | null;
  work_description?: string | null;
  skill_primary?: string | null;
  skill_secondary?: string | null;
  skill_tertiary?: string | null;
  contact_time?: string | null;
  other_lab?: string | null;
  /** Legacy columns for rows submitted before migration 0028. */
  title?: string | null;
  research?: string | null;
};

/** Timestamp like the Google Forms export (M/D/YYYY H:mm:ss) in IST. */
export function formTimestampIst(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso;
  const d = new Date(t + 5.5 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()} ${d.getUTCHours()}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

export function facultyOfferToResponseCells(o: FacultyResponseRow): string[] {
  const email = o.submitted_by;
  return [
    formTimestampIst(o.created_at),
    email,
    o.supervisor,
    o.division,
    email,
    o.personal_email ?? '',
    o.mobile ?? '',
    o.submitted_before ?? '',
    o.field_of_research || o.research || o.title || '',
    o.lab_centre || o.title || '',
    String(o.slots),
    o.duration_weeks ?? '',
    o.preferred_months ?? '',
    o.prerequisites || o.research || '',
    o.work_description || o.research || '',
    o.skill_primary ?? '',
    o.skill_secondary ?? '',
    o.skill_tertiary ?? '',
    o.contact_time ?? '',
    o.other_lab ?? '',
  ];
}
