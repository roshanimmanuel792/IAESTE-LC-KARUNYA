// Pure IAESTE offer-form parsing + verified autofill. Admin fills only fields that pass checks.
import { encodeDivisions, karunyaDivisions, parseDivisions } from './members.ts';

export type ParsedOfferForm = {
  offer_number: string;
  country: string;
  company: string;
  field: string;
  workkind: string;
  source: string;
  mode: string;
  min_weeks: string;
  max_weeks: string;
  description: string;
  stipend: string;
  cost_of_living: string;
  accommodation: string;
  working_hours: string;
  deadline: string;
  divisions: string[];
};

export type VerifiedOfferForm = {
  values: Partial<ParsedOfferForm>;
  divisions: string[];
  filled: string[];
  skipped: string[];
  warnings: string[];
};

/** ISO-ish country from the two-letter prefix on an IAESTE offer number (AT-2025-…). */
const countryByCode: Record<string, string> = {
  AE: 'United Arab Emirates', AR: 'Argentina', AT: 'Austria', AU: 'Australia', BE: 'Belgium',
  BG: 'Bulgaria', BR: 'Brazil', CA: 'Canada', CH: 'Switzerland', CL: 'Chile', CN: 'China',
  CO: 'Colombia', CZ: 'Czechia', DE: 'Germany', DK: 'Denmark', EE: 'Estonia', EG: 'Egypt',
  ES: 'Spain', FI: 'Finland', FR: 'France', GB: 'United Kingdom', GR: 'Greece', HK: 'Hong Kong',
  HR: 'Croatia', HU: 'Hungary', ID: 'Indonesia', IE: 'Ireland', IL: 'Israel', IN: 'India',
  IT: 'Italy', JO: 'Jordan', JP: 'Japan', KR: 'South Korea', LT: 'Lithuania', LU: 'Luxembourg',
  LV: 'Latvia', MA: 'Morocco', MX: 'Mexico', MY: 'Malaysia', NL: 'Netherlands', NO: 'Norway',
  NZ: 'New Zealand', PE: 'Peru', PH: 'Philippines', PK: 'Pakistan', PL: 'Poland', PT: 'Portugal',
  QA: 'Qatar', RO: 'Romania', RS: 'Serbia', SA: 'Saudi Arabia', SE: 'Sweden', SG: 'Singapore',
  SI: 'Slovenia', SK: 'Slovakia', TH: 'Thailand', TN: 'Tunisia', TR: 'Turkey', TW: 'Taiwan',
  UA: 'Ukraine', UK: 'United Kingdom', US: 'United States', VN: 'Vietnam', ZA: 'South Africa',
};

const countryNames = new Set(Object.values(countryByCode).map((c) => c.toLowerCase()));

export const countryFromOfferNumber = (no: string) => {
  const code = no.trim().toUpperCase().match(/^([A-Z]{2})-/)?.[1];
  return code ? countryByCode[code] ?? '' : '';
};

/** Fix common OCR swaps in the letter tail of an offer number (B0 → BO). */
export function normalizeOfferNumber(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const m = cleaned.match(/^([A-Z]{2})-(\d{4})-(\d+)([A-Z0-9]*)$/);
  if (!m) return '';
  const letters = m[4].replace(/0/g, 'O').replace(/1/g, 'I');
  return `${m[1]}-${m[2]}-${m[3]}${letters}`;
}

export const isValidOfferNumber = (s: string) => /^[A-Z]{2}-\d{4}-\d+[A-Z]*$/.test(s);

const junkCompany =
  /\b(business or product|estimated cost|eur|per month|website|address of company|number of employees|internship|student required|general discipline|working environment|deadline)\b/i;
const junkField =
  /\b(we are looking|looking for|groundsman|completed years|language required|excellent|applications|nomination|working hours|additional information)\b/i;
const junkDesc = /\b(field of study|completed years|language required|general discipline|name of company|deadline for nomination)\b/i;
const junkMoney = /\b(name of company|general discipline|field of study|we are looking|deadline for nomination)\b/i;

const knownWorkkinds = [
  'field work',
  'office',
  'laboratory',
  'lab',
  'factory',
  'workshop',
  'research',
  'remote',
  'outdoor',
  'production',
  'construction site',
];

/** Keywords → Karunya division tags. Prefer discipline/field; avoid noisy description words. */
const divisionHints: { division: (typeof karunyaDivisions)[number]; words: string[] }[] = [
  { division: 'Civil Engineering', words: ['civil', 'structural', 'construction', 'building', 'surveying', 'geotechn'] },
  { division: 'Electrical and Electronics Engineering', words: ['electrical', 'electronics', 'power system', 'eee', 'circuit'] },
  { division: 'Electronics and Communication Engineering', words: ['communication engineering', 'telecommunication', 'embedded', 'vlsi', 'ece'] },
  { division: 'Robotics Engineering', words: ['robot', 'automation', 'mechatronic'] },
  { division: 'Mechanical Engineering', words: ['mechanical engineering', 'mechanical', 'automotive', 'manufactur', 'mechatronic'] },
  { division: 'Aerospace Engineering', words: ['aerospace', 'aeronaut', 'aviation', 'aircraft'] },
  { division: 'Biomedical Engineering', words: ['biomedical', 'medical device', 'prosthetic'] },
  { division: 'Bio-Technology', words: ['biotech', 'bio-technology', 'molecular biology', 'genomics'] },
  { division: 'Food Processing Technology', words: ['food process', 'food tech', 'dairy'] },
  { division: 'Computer Science and Engineering', words: ['computer science', 'software', 'programming', 'informatics', 'developer'] },
  { division: 'Data Science and Cyber Security', words: ['data science', 'cyber security', 'cybersecurity'] },
  { division: 'Artificial Intelligence and Machine Learning', words: ['artificial intelligence', 'machine learning', 'deep learning'] },
  { division: 'Management Studies', words: ['management studies', 'business admin', 'mba'] },
  { division: 'Physical Sciences', words: ['physics', 'chemistry', 'physical science'] },
  { division: 'Digital Sciences', words: ['digital science'] },
  { division: 'Commerce & International Trade', words: ['commerce', 'international trade', 'accounting'] },
  { division: 'Criminology and Forensic Science', words: ['criminology', 'forensic'] },
  { division: 'Media Production and Digital Marketing', words: ['media production', 'digital marketing', 'journalism'] },
  { division: 'Agriculture', words: ['agriculture', 'forestry', 'arbor', 'arborist', 'horticult', 'agronom', 'crop', 'farm'] },
  { division: 'Water Institute', words: ['hydrolog', 'irrigation', 'wastewater', 'water institute'] },
];

export function divisionsForOffer(input: {
  field?: string;
  workkind?: string;
  description?: string;
  company?: string;
}): string[] {
  // Match mainly on discipline/field + short work kind — not the free-text description (OCR noise).
  const primary = [input.field, input.workkind, input.company].map((s) => String(s ?? '').toLowerCase()).join(' · ');
  if (!primary.trim()) return [];
  const hit = new Set<string>();
  for (const { division, words } of divisionHints) {
    if (words.some((w) => primary.includes(w))) hit.add(division);
  }
  // Field work + forestry/arbor → Agriculture only (not Mechanical).
  const wk = String(input.workkind ?? '').toLowerCase();
  if (/\b(field work|outdoor|forestry|arbor)/.test(wk + ' ' + String(input.field ?? '').toLowerCase())) {
    if (/\b(forest|arbor|agricult|horticult|agronom|crop|farm)/.test(primary)) hit.add('Agriculture');
  }
  return parseDivisions([...hit]);
}

const after = (text: string, label: RegExp, stop: RegExp) => {
  const m = text.match(label);
  if (!m || m.index == null) return '';
  const rest = text.slice(m.index + m[0].length);
  const end = rest.search(stop);
  if (end === 0) return '';
  return (end < 0 ? rest : rest.slice(0, end)).replace(/\s+/g, ' ').trim();
};

const monthNum: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

/** Turn "10-Apr-2025" / "IO-Apr-2025" (OCR of 10) into YYYY-MM-DD. */
export function parseOfferDeadline(raw: string): string {
  const m = raw.match(/(\d{1,2}|[IlO0]{1,2})[-\/. ]([A-Za-z]{3})[-\/. ](\d{4})/);
  if (!m) return '';
  const dayTok = m[1].replace(/[IlO]/gi, (c) => (/[Il]/i.test(c) ? '1' : '0'));
  const day = String(Math.min(31, Math.max(1, parseInt(dayTok, 10) || 1))).padStart(2, '0');
  const mon = monthNum[m[2].slice(0, 3).toLowerCase()];
  if (!mon) return '';
  const iso = `${m[3]}-${mon}-${day}`;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? '' : iso;
}

const clean = (s: string | null | undefined) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Raw extract before verification. */
export function parseOfferFormText(raw: string, opts: { filename?: string } = {}): ParsedOfferForm {
  const text = raw.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\r/g, '');
  const flat = clean(text.replace(/\n+/g, ' '));

  const fromFile = opts.filename
    ? normalizeOfferNumber((opts.filename.match(/([A-Za-z]{2}-\d{4}-[A-Za-z0-9]+)/)?.[1] ?? ''))
    : '';
  const fromText = normalizeOfferNumber((flat.match(/\b([A-Z]{2}-\d{4}-[A-Z0-9]+)\b/i)?.[1] ?? ''));
  const offer_number = fromFile || fromText;

  const iaesteLine = flat.match(/IAESTE\s+[^,]{0,40},\s*([A-Za-z][A-Za-z .]{1,40}?)(?:\s+INTERNSHIP|\s+Name of Company|\s+STUDENT|$)/i);
  let country = iaesteLine?.[1] ? clean(iaesteLine[1]) : '';
  if (!country || !countryNames.has(country.toLowerCase())) country = countryFromOfferNumber(offer_number);

  const company = after(flat, /Name of Company\s+/i, /Website|Address of Company|Number of Employees|General Discipline|STUDENT REQUIRED|Business or Product/i);
  const discipline = after(flat, /General Discipline\s+/i, /Field of Study|Completed Years|Language Required/i);
  const study = after(flat, /Field of Study\s+/i, /Completed Years|Language Required|Required Qualifications/i);
  const field = [discipline, study].filter((s) => s && !junkField.test(s)).join(' · ') || discipline || study;

  const weeks = flat.match(/(\d+)\s*[–\-]\s*(\d+)\s*weeks?/i) ?? flat.match(/\b(\d+)\s*weeks?\b/i);
  const min_weeks = weeks ? weeks[1] : '';
  const max_weeks = weeks && weeks[2] ? weeks[2] : min_weeks;

  let workkind = after(flat, /Working Environment\s*:?\s*/i, /Working Hours|We are looking|ADDITIONAL INFORMATION|Deadline/i);
  const wkHit = knownWorkkinds.find((k) => workkind.toLowerCase().includes(k) || flat.toLowerCase().includes(`working environment: ${k}`));
  if (wkHit) workkind = wkHit.replace(/\b\w/g, (c) => c.toUpperCase()).replace('Lab', 'Laboratory');
  if (/field work/i.test(workkind)) workkind = 'Field work';

  let description = '';
  const para = flat.match(/We are looking for[\s\S]{20,900}?(?=\s+ADDITIONAL INFORMATION|\s+Informational talk|\s+Deadline for Nomination|$)/i);
  if (para) description = clean(para[0]).slice(0, 2000);

  const stipend = after(
    flat,
    /(?:Gross\s+)?(?:Payment(?:\s*\/\s*Month)?|Monthly Payment|Stipend|\bPay\b)\s*:?\s*/i,
    /Estimated Cost|Cost of Living|Accommodation|Lodging|Working Hours|Currency|ADDITIONAL|Deadline|We are looking/i,
  );
  const cost_of_living = after(
    flat,
    /Estimated Cost of Living\s*:?\s*/i,
    /Accommodation|Lodging|Working Hours|Payment|Gross|ADDITIONAL|Deadline|We are looking/i,
  );
  const accommodation = after(
    flat,
    /(?:Accommodation|Lodging)\s*:?\s*/i,
    /Working Hours|Estimated Cost|Payment|Gross|ADDITIONAL|Deadline|We are looking/i,
  );
  const working_hours = after(
    flat,
    /Working Hours(?:\s*\/\s*Week)?\s*:?\s*/i,
    /We are looking|ADDITIONAL|Deadline|Payment|Estimated Cost|Accommodation/i,
  );

  let source = '';
  if (/\bexchange\b/i.test(flat)) source = 'exchange';
  else if (/global\s*fcfs|\bfcfs\b/i.test(flat)) source = 'global_fcfs';
  else if (/\bglobal\b/i.test(flat)) source = 'global';

  let mode = '';
  if (/\bhybrid\b/i.test(flat)) mode = 'hybrid';
  else if (/\bremote\b/i.test(flat)) mode = 'remote';
  else if (/\bon[\s-]?site\b/i.test(flat)) mode = 'onsite';

  const deadlineRaw = after(flat, /Deadline for Nomination\s*[-–:]?\s*/i, /On Behalf|Receiving Country|IAESTE Austria|IAESTE [A-Z]|$/i);
  const deadline = parseOfferDeadline(deadlineRaw || flat);

  const divisions = divisionsForOffer({ field, workkind, company });

  return {
    offer_number,
    country: country.slice(0, 100),
    company: clean(company).slice(0, 100),
    field: clean(field).slice(0, 100),
    workkind: clean(workkind).slice(0, 120),
    source,
    mode,
    min_weeks,
    max_weeks,
    description,
    stipend: clean(stipend).slice(0, 120),
    cost_of_living: clean(cost_of_living).slice(0, 120),
    accommodation: clean(accommodation).slice(0, 200),
    working_hours: clean(working_hours).slice(0, 80),
    deadline,
    divisions,
  };
}

/** Keep only fields that look trustworthy — never dump OCR garbage into the form. */
export function verifyOfferParse(raw: ParsedOfferForm): VerifiedOfferForm {
  const values: Partial<ParsedOfferForm> = {};
  const filled: string[] = [];
  const skipped: string[] = [];
  const warnings: string[] = [];

  const keep = (key: keyof ParsedOfferForm, ok: boolean, value: string) => {
    if (ok && value) {
      values[key] = value;
      filled.push(key);
    } else {
      skipped.push(key);
    }
  };

  const no = normalizeOfferNumber(raw.offer_number);
  keep('offer_number', isValidOfferNumber(no), no);

  const country = values.offer_number ? countryFromOfferNumber(values.offer_number) || raw.country : raw.country;
  keep('country', !!country && countryNames.has(country.toLowerCase()) && country.length <= 40, country);

  const company = clean(raw.company);
  keep(
    'company',
    company.length >= 2 &&
      company.length <= 60 &&
      !junkCompany.test(company) &&
      /^[A-Za-z0-9]/.test(company) &&
      !/\d{3,}/.test(company),
    company,
  );

  const field = clean(raw.field);
  keep(
    'field',
    field.length >= 3 &&
      field.length <= 80 &&
      !junkField.test(field) &&
      /[A-Za-z]{3,}/.test(field) &&
      field.split(' ').length <= 8,
    field,
  );

  const workkind = clean(raw.workkind);
  keep(
    'workkind',
    workkind.length >= 3 &&
      workkind.length <= 40 &&
      knownWorkkinds.some((k) => workkind.toLowerCase().includes(k)),
    workkind,
  );

  const min = Number(raw.min_weeks), max = Number(raw.max_weeks);
  const weeksOk = Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max <= 104 && min <= max;
  keep('min_weeks', weeksOk, String(min));
  keep('max_weeks', weeksOk, String(max));

  keep('deadline', /^\d{4}-\d{2}-\d{2}$/.test(raw.deadline) && !Number.isNaN(Date.parse(raw.deadline)), raw.deadline);

  keep('source', raw.source === 'exchange' || raw.source === 'global' || raw.source === 'global_fcfs', raw.source);
  keep('mode', raw.mode === 'onsite' || raw.mode === 'hybrid' || raw.mode === 'remote', raw.mode);

  const description = clean(raw.description);
  const descWords = description.split(/\s+/).filter(Boolean).length;
  // OCR job paras often start “We are looking for…”; Llama paraphrases do not.
  const looksLikeOfferBlurb =
    /^we are looking for/i.test(description) ||
    (descWords >= 12 && /[a-z]{3,}/i.test(description) && !/^(offer number|deadline|field of study)\b/i.test(description));
  keep(
    'description',
    description.length >= 40 && description.length <= 2000 && looksLikeOfferBlurb && !junkDesc.test(description),
    description,
  );

  const moneyOk = (s: string, max: number) =>
    s.length >= 2 && s.length <= max && !junkMoney.test(s) && /[\dA-Za-z]/.test(s);
  keep('stipend', moneyOk(clean(raw.stipend), 120), clean(raw.stipend).slice(0, 120));
  keep('cost_of_living', moneyOk(clean(raw.cost_of_living), 120), clean(raw.cost_of_living).slice(0, 120));
  keep('accommodation', moneyOk(clean(raw.accommodation), 200), clean(raw.accommodation).slice(0, 200));
  keep('working_hours', moneyOk(clean(raw.working_hours), 80), clean(raw.working_hours).slice(0, 80));

  const divisions = divisionsForOffer({
    field: values.field ?? '',
    workkind: values.workkind ?? '',
    company: values.company ?? '',
  });

  if (!values.offer_number) warnings.push('Could not verify the offer number — check the PDF filename or type it in.');
  if (filled.length < 2) warnings.push('Too little trusted text from the PDF. Fill the form manually.');
  if (skipped.includes('company') || skipped.includes('field'))
    warnings.push('Some fields looked like OCR noise and were left blank for you to fix.');

  return { values, divisions, filled, skipped, warnings };
}

/** Parse + verify in one step for the Admin autofill UI. */
export function trustedOfferFromText(raw: string, opts: { filename?: string } = {}): VerifiedOfferForm {
  return verifyOfferParse(parseOfferFormText(raw, opts));
}

/** Merge auto division tags into an existing newline-encoded list. */
export const mergeDivisions = (existing: string, auto: string[]) =>
  encodeDivisions([...parseDivisions(existing), ...auto]);

/** Roles allowed to change member roles / remove members (not Admin). */
export const canManageMemberRoles = (role: string | null | undefined) =>
  role === 'super' || role === 'president' || role === 'itda';

export const SUPER_UNLOCK_KEYWORD = 'rolesuper';
