/**
 * Centralized Global Date Formatting Utility — GPS Chambai Kohat (v1.5.3)
 *
 * Mandatory User-Facing Date Format: dd-MMM-yyyy (e.g., 25-Mar-2026)
 * - Two-digit day (01–31)
 * - Three-letter English month abbreviation with first letter capitalized
 *   (Jan, Feb, Mar, Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, Dec)
 *   always in English regardless of English, Urdu, or Pashto UI language.
 * - Four-digit year
 * - Hyphen separator (-)
 *
 * Storage rule:
 * - Underlying database and ISO-8601 values (YYYY-MM-DD) remain unchanged.
 * - Pure YYYY-MM-DD strings are parsed directly into calendar components
 *   so local timezone offsets never cause +/- 1 day shifts.
 */

export const ENGLISH_MONTH_ABBRS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export type EnglishMonthAbbr = (typeof ENGLISH_MONTH_ABBRS)[number];

export interface ParsedCalendarDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

function isLeapYearInternal(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isValidCalendarParts(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1000 || year > 9999) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function monthIndexFromAbbr(token: string): number {
  const norm = token.trim().toLowerCase().slice(0, 3);
  return ENGLISH_MONTH_ABBRS.findIndex((m) => m.toLowerCase() === norm);
}

/**
 * Extracts { year, month, day } without timezone shifting for pure date strings,
 * and uses local calendar components for real timestamp strings / Date objects.
 */
function parseCalendarDate(
  input: Date | string | number | null | undefined
): ParsedCalendarDate | null {
  if (input === null || input === undefined) return null;

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return {
      year: input.getFullYear(),
      month: input.getMonth() + 1,
      day: input.getDate(),
    };
  }

  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) return null;
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    };
  }

  const raw = String(input).trim();
  if (!raw) return null;

  // 1. ISO date only: YYYY-MM-DD or YYYY/MM/DD
  const isoOnly = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoOnly) {
    const y = Number(isoOnly[1]);
    const m = Number(isoOnly[2]);
    const d = Number(isoOnly[3]);
    return isValidCalendarParts(y, m, d) ? { year: y, month: m, day: d } : null;
  }

  // 2. ISO midnight UTC placeholder (e.g. 2026-03-25T00:00:00.000Z or T00:00:00Z):
  // Treat calendar prefix directly so midnight UTC dates never shift backward in negative timezones
  const isoMidnightUtc = raw.match(/^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.0+)?Z$/);
  if (isoMidnightUtc) {
    const y = Number(isoMidnightUtc[1]);
    const m = Number(isoMidnightUtc[2]);
    const d = Number(isoMidnightUtc[3]);
    return isValidCalendarParts(y, m, d) ? { year: y, month: m, day: d } : null;
  }

  // 3. Named month format: dd-MMM-yyyy, d-MMM-yyyy, dd MMM yyyy
  const namedDmy = raw.match(/^(\d{1,2})[-\s/]([A-Za-z]{3,9})[-\s/,]+(\d{4})$/);
  if (namedDmy) {
    const d = Number(namedDmy[1]);
    const mIdx = monthIndexFromAbbr(namedDmy[2]);
    const y = Number(namedDmy[3]);
    if (mIdx >= 0 && isValidCalendarParts(y, mIdx + 1, d)) {
      return { year: y, month: mIdx + 1, day: d };
    }
  }

  // 4. Named month format: MMM dd, yyyy or MMM-dd-yyyy
  const namedMdy = raw.match(/^([A-Za-z]{3,9})[-\s]+(\d{1,2}),?[-\s]+(\d{4})$/);
  if (namedMdy) {
    const mIdx = monthIndexFromAbbr(namedMdy[1]);
    const d = Number(namedMdy[2]);
    const y = Number(namedMdy[3]);
    if (mIdx >= 0 && isValidCalendarParts(y, mIdx + 1, d)) {
      return { year: y, month: mIdx + 1, day: d };
    }
  }

  // 5. Numeric DMY: DD/MM/YYYY or DD-MM-YYYY (4-digit year at end)
  const dmyNumeric = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyNumeric) {
    const first = Number(dmyNumeric[1]);
    const second = Number(dmyNumeric[2]);
    const y = Number(dmyNumeric[3]);
    // Standard school numeric order is DD/MM/YYYY; fall back to MM/DD/YYYY only if second > 12
    const day = second > 12 && first <= 12 ? second : first;
    const month = second > 12 && first <= 12 ? first : second;
    return isValidCalendarParts(y, month, day) ? { year: y, month, day } : null;
  }

  // 6. Full ISO timestamp with time or other parseable date string
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return {
      year: parsed.getFullYear(),
      month: parsed.getMonth() + 1,
      day: parsed.getDate(),
    };
  }

  return null;
}

function formatParts(parts: ParsedCalendarDate): string {
  const dd = String(parts.day).padStart(2, '0');
  const mmm = ENGLISH_MONTH_ABBRS[parts.month - 1];
  const yyyy = String(parts.year).padStart(4, '0');
  return `${dd}-${mmm}-${yyyy}`;
}

export const DateFormatter = {
  MONTH_ABBREVIATIONS: ENGLISH_MONTH_ABBRS,

  isLeapYear(year: number): boolean {
    return isLeapYearInternal(year);
  },

  /**
   * Formats any Date, ISO-8601 string, DD/MM/YYYY, or timestamp into `dd-MMM-yyyy`
   * (e.g., `25-Mar-2026`). Always uses capitalized English month abbreviations.
   */
  format(
    input: Date | string | number | null | undefined,
    fallback = '—'
  ): string {
    if (input === null || input === undefined) return fallback;
    if (typeof input === 'string' && input.trim() === '') return fallback;
    const parts = parseCalendarDate(input);
    if (!parts) {
      return typeof input === 'string' ? input.trim() || fallback : fallback;
    }
    return formatParts(parts);
  },

  /**
   * Alias of format() for readability.
   */
  formatDate(
    input: Date | string | number | null | undefined,
    fallback = '—'
  ): string {
    return this.format(input, fallback);
  },

  /**
   * Formats date + local 12-hour time as `dd-MMM-yyyy, hh:mm AM/PM`.
   */
  formatDateTime(
    input: Date | string | number | null | undefined,
    fallback = '—'
  ): string {
    if (input === null || input === undefined) return fallback;
    if (typeof input === 'string' && input.trim() === '') return fallback;

    const datePart = this.format(input, '');
    if (!datePart) return fallback;

    const dt =
      input instanceof Date
        ? input
        : typeof input === 'number'
          ? new Date(input)
          : new Date(String(input).trim());

    if (Number.isNaN(dt.getTime())) {
      return datePart;
    }

    // If pure YYYY-MM-DD was passed, do not invent midnight time
    if (typeof input === 'string' && /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(input.trim())) {
      return datePart;
    }

    let hours = dt.getHours();
    const mins = String(dt.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const hh = String(hours).padStart(2, '0');
    return `${datePart}, ${hh}:${mins} ${ampm}`;
  },

  /**
   * Formats a date range as `dd-MMM-yyyy – dd-MMM-yyyy`.
   */
  formatRange(
    start: Date | string | number | null | undefined,
    end: Date | string | number | null | undefined,
    separator = ' – '
  ): string {
    const a = this.format(start, '');
    const b = this.format(end, '');
    if (a && b) return `${a}${separator}${b}`;
    return a || b || '—';
  },

  /**
   * Converts any valid date representation into canonical ISO-8601 `YYYY-MM-DD`
   * without timezone shift (for internal storage & `<input type="date">` values).
   */
  toIsoDate(input: Date | string | number | null | undefined): string {
    const parts = parseCalendarDate(input);
    if (!parts) return '';
    return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(
      2,
      '0'
    )}-${String(parts.day).padStart(2, '0')}`;
  },

  /**
   * Returns current local calendar date as `YYYY-MM-DD` (safe for DB storage).
   */
  todayIso(refDate: Date = new Date()): string {
    const y = refDate.getFullYear();
    const m = String(refDate.getMonth() + 1).padStart(2, '0');
    const d = String(refDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  /**
   * Returns current local calendar date formatted as `dd-MMM-yyyy`.
   */
  todayFormatted(refDate: Date = new Date()): string {
    return this.format(refDate);
  },

  /**
   * Formats `YYYY-MM` month keys as `MMM-yyyy` (e.g., `Mar-2026`).
   */
  formatMonthYear(monthKeyOrYear: string | number, month1Based?: number): string {
    if (typeof monthKeyOrYear === 'string' && /^\d{4}-\d{2}$/.test(monthKeyOrYear.trim())) {
      const [yStr, mStr] = monthKeyOrYear.trim().split('-');
      const m = Number(mStr);
      if (m >= 1 && m <= 12) {
        return `${ENGLISH_MONTH_ABBRS[m - 1]}-${yStr}`;
      }
    }
    if (
      typeof monthKeyOrYear === 'number' &&
      typeof month1Based === 'number' &&
      month1Based >= 1 &&
      month1Based <= 12
    ) {
      return `${ENGLISH_MONTH_ABBRS[month1Based - 1]}-${monthKeyOrYear}`;
    }
    return this.format(monthKeyOrYear);
  },

  /**
   * Replaces inline YYYY-MM-DD dates inside descriptive strings with dd-MMM-yyyy.
   */
  replaceIsoDatesInText(text: string): string {
    if (!text) return text;
    return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (full, y, m, d) => {
      const parts = isValidCalendarParts(Number(y), Number(m), Number(d))
        ? { year: Number(y), month: Number(m), day: Number(d) }
        : null;
      return parts ? formatParts(parts) : full;
    });
  },
};

export default DateFormatter;
