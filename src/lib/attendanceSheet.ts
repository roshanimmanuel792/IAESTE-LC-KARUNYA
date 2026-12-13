/** Fill the official inbound attendance PDF (September paper form) for any month. */

import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';

export type SheetDay = {
  iso: string;
  label: string; // DD-MM-YYYY
  weekend: '' | 'Saturday' | 'Sunday';
};

export type AttendanceSheet = {
  monthLabel: string;
  daysInMonth: number;
  left: SheetDay[];
  right: SheetDay[];
};

const monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** `month` is 1–12. Left column is days 1–16; the rest go on the right, as on the paper sheet. */
export function attendanceSheetMonth(year: number, month: number): AttendanceSheet | null {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const days: SheetDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const utc = new Date(Date.UTC(year, month - 1, d));
    const wd = utc.getUTCDay();
    days.push({
      iso: `${year}-${pad(month)}-${pad(d)}`,
      label: `${pad(d)}-${pad(month)}-${year}`,
      weekend: wd === 6 ? 'Saturday' : wd === 0 ? 'Sunday' : '',
    });
  }
  return {
    monthLabel: `${monthNames[month - 1]}, ${year}`,
    daysInMonth,
    left: days.slice(0, 16),
    right: days.slice(16),
  };
}

export function parseYearMonth(raw: string): { year: number; month: number } | null {
  const m = raw.trim().match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  return attendanceSheetMonth(Number(m[1]), Number(m[2])) ? { year: Number(m[1]), month: Number(m[2]) } : null;
}

/** Times-Roman on the paper sheet. */
const latin = (s: string) =>
  s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\x20-\x7E]/g, ' ').slice(0, 80);

const white = rgb(1, 1, 1);
const ink = rgb(0, 0, 0);

// Baselines from the September template (PDF origin = bottom-left).
const ROW_Y = [537.12, 511.2, 485.04, 459.12, 432, 406.08, 381.12, 354.48, 328.32, 301.92, 275.8, 249.1, 223.7, 197.5, 170.6, 144];
const DATE_L = 80.92;
const DATE_R = 343.3;
const WEEK_L = 212.2;
const WEEK_R = 475.95;

function wipe(page: PDFPage, x: number, y: number, w: number, h = 13) {
  page.drawRectangle({ x, y: y - 1.5, width: w, height: h, color: white });
}

export type AttendanceFields = {
  name: string;
  reg: string;
  supervisor: string;
  department: string;
  year: number;
  month: number;
};

/** Overlay intern + month fields on the official sheet. Does not redraw the table. */
export async function fillAttendancePdf(template: Uint8Array, fields: AttendanceFields): Promise<Uint8Array> {
  const sheet = attendanceSheetMonth(fields.year, fields.month);
  if (!sheet) throw new Error('bad month');
  const pdf = await PDFDocument.load(template);
  const page = pdf.getPages()[0];
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);

  wipe(page, 103.2, 602.88, 72, 12);
  wipe(page, 536.5, 602.4, 16, 12);
  page.drawText(latin(sheet.monthLabel), { x: 103.69, y: 602.88, size: 11, font, color: ink });
  page.drawText(String(sheet.daysInMonth), { x: 537.87, y: 602.4, size: 11, font, color: ink });

  if (fields.name) page.drawText(latin(fields.name), { x: 211, y: 674.16, size: 11, font, color: ink });
  if (fields.reg) page.drawText(latin(fields.reg), { x: 466, y: 673.68, size: 11, font, color: ink });
  if (fields.supervisor) page.drawText(latin(fields.supervisor), { x: 172, y: 650.64, size: 11, font, color: ink });
  if (fields.department) page.drawText(latin(fields.department), { x: 136, y: 626.4, size: 11, font, color: ink });

  for (let i = 0; i < ROW_Y.length; i++) {
    const y = ROW_Y[i];
    wipe(page, 78.5, y, 58);
    wipe(page, 205, y, 54, 14);
    wipe(page, 338, y, 62);
    wipe(page, 468, y, 54, 14);
    const l = sheet.left[i];
    const r = sheet.right[i];
    if (l) {
      page.drawText(l.label, { x: DATE_L, y, size: 12, font, color: ink });
      if (l.weekend) page.drawText(l.weekend, { x: WEEK_L, y: y + 1.2, size: 12, font: italic, color: ink });
    }
    if (r) {
      page.drawText(r.label, { x: DATE_R, y, size: 12, font, color: ink });
      if (r.weekend) page.drawText(r.weekend, { x: WEEK_R, y: y + 1.2, size: 12, font: italic, color: ink });
    }
  }

  return pdf.save();
}
