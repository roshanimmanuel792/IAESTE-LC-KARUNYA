/** IAESTE inbound intern attendance sheet (matches the September paper form). */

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
