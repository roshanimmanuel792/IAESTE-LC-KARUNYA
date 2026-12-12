// Pure IAESTE offer-form parsing + division tagging. Used by Admin autofill (browser) and release submit.
import { encodeDivisions, karunyaDivisions, parseDivisions } from './members.ts';

export type ParsedOfferForm = {
  offer_number: string;
  country: string;
  company: string;
  field: string;
  workkind: string;
  min_weeks: string;
  max_weeks: string;
  description: string;
  deadline: string;
  divisions: string[];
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

export const countryFromOfferNumber = (no: string) => {
  const code = no.trim().toUpperCase().match(/^([A-Z]{2})-/)?.[1];
  return code ? countryByCode[code] ?? '' : '';
};

/** Keywords (and work environments) → Karunya division tags. */
const divisionHints: { division: (typeof karunyaDivisions)[number]; words: string[] }[] = [
  { division: 'Civil Engineering', words: ['civil', 'structural', 'construction', 'building', 'surveying', 'geotechn'] },
  { division: 'Electrical and Electronics Engineering', words: ['electrical', 'electronics', 'power system', 'eee', 'circuit'] },
  { division: 'Electronics and Communication Engineering', words: ['communication', 'telecommunication', 'embedded', 'vlsi', 'ece', 'rf '] },
  { division: 'Robotics Engineering', words: ['robot', 'automation', 'mechatronic', 'control system'] },
  { division: 'Mechanical Engineering', words: ['mechanical', 'automotive', 'manufactur', 'machin', 'thermo', 'groundsman', 'chainsaw'] },
  { division: 'Aerospace Engineering', words: ['aerospace', 'aeronaut', 'aviation', 'aircraft', 'space '] },
  { division: 'Biomedical Engineering', words: ['biomedical', 'medical device', 'prosthetic', 'clinical engineer'] },
  { division: 'Bio-Technology', words: ['biotech', 'bio-technology', 'molecular', 'genomics', 'laboratory biology'] },
  { division: 'Food Processing Technology', words: ['food process', 'food tech', 'dairy', 'beverage'] },
  { division: 'Computer Science and Engineering', words: ['computer science', 'software', 'programming', 'informatics', 'developer', 'web '] },
  { division: 'Data Science and Cyber Security', words: ['data science', 'cyber', 'security', 'machine learning data', 'analytics'] },
  { division: 'Artificial Intelligence and Machine Learning', words: ['artificial intelligence', 'machine learning', 'deep learning', 'neural', 'ai '] },
  { division: 'Management Studies', words: ['management', 'business admin', 'mba', 'marketing', 'finance office', 'hr '] },
  { division: 'Physical Sciences', words: ['physics', 'chemistry', 'physical science', 'materials science'] },
  { division: 'Digital Sciences', words: ['digital science', 'digital media tech', 'ui/ux', 'ux design'] },
  { division: 'Commerce & International Trade', words: ['commerce', 'trade', 'accounting', 'economics'] },
  { division: 'Criminology and Forensic Science', words: ['criminology', 'forensic'] },
  { division: 'Media Production and Digital Marketing', words: ['media production', 'digital marketing', 'journalism', 'film ', 'photography'] },
  { division: 'Agriculture', words: ['agriculture', 'forestry', 'arbor', 'horticult', 'farm', 'agronom', 'crop', 'soil'] },
  { division: 'Water Institute', words: ['water', 'hydrolog', 'irrigation', 'wastewater', 'environmental engineer'] },
];

const workkindHints: { words: string[]; boost: (typeof karunyaDivisions)[number][] }[] = [
  { words: ['field work', 'outdoor', 'forestry', 'arbor'], boost: ['Agriculture', 'Mechanical Engineering'] },
  { words: ['office', 'administration'], boost: ['Management Studies', 'Commerce & International Trade'] },
  { words: ['laboratory', 'lab work', 'research'], boost: ['Physical Sciences', 'Bio-Technology', 'Biomedical Engineering'] },
  { words: ['factory', 'plant', 'workshop', 'production'], boost: ['Mechanical Engineering', 'Electrical and Electronics Engineering'] },
  { words: ['software', 'it ', 'coding'], boost: ['Computer Science and Engineering', 'Data Science and Cyber Security', 'Artificial Intelligence and Machine Learning'] },
];

export function divisionsForOffer(input: {
  field?: string;
  workkind?: string;
  description?: string;
  company?: string;
}): string[] {
  const hay = [input.field, input.workkind, input.description, input.company]
    .map((s) => String(s ?? '').toLowerCase())
    .join(' · ');
  if (!hay.trim()) return [];
  const hit = new Set<string>();
  for (const { division, words } of divisionHints) {
    if (words.some((w) => hay.includes(w))) hit.add(division);
  }
  for (const { words, boost } of workkindHints) {
    if (words.some((w) => hay.includes(w))) for (const d of boost) hit.add(d);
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
  return mon ? `${m[3]}-${mon}-${day}` : '';
}

/** Pull Admin form fields out of offer-form text (digital PDF or OCR). */
export function parseOfferFormText(raw: string): ParsedOfferForm {
  const text = raw.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\r/g, '');
  const flat = text.replace(/\n+/g, ' ');

  const offer_number = (flat.match(/\b([A-Z]{2}-\d{4}-[A-Z0-9]+)\b/) ?? [])[1] ?? '';
  let country =
    after(flat, /IAESTE\s+[A-Za-z .]+?,\s*/i, /\s+INTERNSHIP|\s+Name of Company|\s+INTERNSHIP HOST/i) ||
    after(flat, /Address of Company\s+/i, /\s+Number of Employees|\s+Business/i);
  // Prefer "Vienna, Austria" style country token at end of IAESTE line.
  const iaesteLine = flat.match(/IAESTE\s+[^,]*,\s*([A-Za-z][A-Za-z .]+?)(?:\s+INTERNSHIP|\s+Name of Company|$)/i);
  if (iaesteLine?.[1]) country = iaesteLine[1].trim();
  if (!country) country = countryFromOfferNumber(offer_number);

  const company = after(flat, /Name of Company\s+/i, /Website|Address of Company|Number of Employees|General Discipline|STUDENT REQUIRED/i);
  const discipline = after(flat, /General Discipline\s+/i, /Field of Study|Completed Years/i);
  const study = after(flat, /Field of Study\s+/i, /Completed Years|Language Required/i);
  const field = [discipline, study].filter(Boolean).join(' · ') || discipline || study;

  const weeks = flat.match(/(\d+)\s*[–\-]\s*(\d+)\s*weeks?/i) ?? flat.match(/(\d+)\s*weeks?/i);
  const min_weeks = weeks ? weeks[1] : '';
  const max_weeks = weeks && weeks[2] ? weeks[2] : min_weeks;

  const workkind = after(flat, /Working Environment\s*:\s*/i, /\s+Working Hours|\s+We are looking|\s+ADDITIONAL/i);

  let description = '';
  const para = flat.match(/We are looking for[\s\S]{20,900}?(?=\s+ADDITIONAL INFORMATION|\s+Informational talk|\s+Deadline for Nomination|$)/i);
  if (para) description = para[0].replace(/\s+/g, ' ').trim().slice(0, 2000);

  const deadlineRaw =
    after(flat, /Deadline for Nomination\s*[-–:]?\s*/i, /\s+On Behalf|\s+Receiving Country|$/i) ||
    (flat.match(/Deadline for Nomination\s*[-–:]?\s*([^\s]+(?:\s+[A-Za-z]{3}\s+\d{4})?)/i)?.[1] ?? '');
  const deadline = parseOfferDeadline(deadlineRaw || flat);

  const divisions = divisionsForOffer({ field, workkind, description, company });

  return {
    offer_number,
    country: country.replace(/\s+/g, ' ').trim().slice(0, 100),
    company: company.slice(0, 100),
    field: field.slice(0, 100),
    workkind: workkind.slice(0, 120),
    min_weeks,
    max_weeks,
    description,
    deadline,
    divisions,
  };
}

/** Merge auto division tags into an existing newline-encoded list. */
export const mergeDivisions = (existing: string, auto: string[]) =>
  encodeDivisions([...parseDivisions(existing), ...auto]);
