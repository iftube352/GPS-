import { AdmissionCategoryCode, Student } from '../types';

export interface DetailedAge {
  years: number;
  months: number;
  days: number;
}

/**
 * Parses a YYYY-MM-DD date string safely in local calendar coordinates
 * without timezone drift, validating that the calendar date actually exists
 * (e.g., rejects 2023-02-29 or 2024-04-31).
 */
export function parseLocalDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Returns today's local date formatted as YYYY-MM-DD.
 */
export function getLocalTodayIso(refDate: Date = new Date()): string {
  const y = refDate.getFullYear();
  const m = String(refDate.getMonth() + 1).padStart(2, '0');
  const d = String(refDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Validates that DOB is a real calendar date and not in the future.
 */
export function isValidPastOrTodayDob(
  dob?: string | null,
  refDate: Date = new Date()
): boolean {
  const birth = parseLocalDate(dob);
  if (!birth) return false;
  const today = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate()
  );
  return birth.getTime() <= today.getTime();
}

/**
 * Accurate calendar-based age calculation handling leap years and varying month lengths.
 * Returns { years, months, days } relative to refDate (defaults to current date).
 */
export function calculateDetailedAge(
  dob?: string | null,
  refDate: Date = new Date()
): DetailedAge | null {
  const birth = parseLocalDate(dob);
  if (!birth) return null;

  const today = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate()
  );
  if (birth.getTime() > today.getTime()) return null;

  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  let days = today.getDate() - birth.getDate();

  if (days < 0) {
    // Days in the month immediately preceding refDate's month
    const daysInPrevMonth = new Date(
      today.getFullYear(),
      today.getMonth(),
      0
    ).getDate();
    days += daysInPrevMonth;
    months -= 1;
  }

  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
  };
}

/**
 * Formats age for the Admission Form as Years only (e.g., "5 Years", "1 Year").
 */
export function formatAgeYearsOnly(
  dob?: string | null,
  refDate: Date = new Date()
): string {
  const age = calculateDetailedAge(dob, refDate);
  if (!age) return '';
  return age.years === 1 ? '1 Year' : `${age.years} Years`;
}

/**
 * Formats age for Student Profile and QR Student ID Card as "15 d 4 m 5 y".
 */
export function formatAgeDetailed(
  dob?: string | null,
  refDate: Date = new Date()
): string {
  const age = calculateDetailedAge(dob, refDate);
  if (!age) return '—';
  return `${age.days} d ${age.months} m ${age.years} y`;
}

/**
 * Dynamic age check for future modules (such as the Polio Module)
 * to query students strictly younger than `maxYears` (e.g. under 5 years).
 */
export function isStudentUnderAge(
  dob?: string | null,
  maxYears: number = 5,
  refDate: Date = new Date()
): boolean {
  const age = calculateDetailedAge(dob, refDate);
  if (!age) return false;
  return age.years < maxYears;
}

/**
 * Auto-formats digits into Pakistani CNIC format: 00000-0000000-0 (max 13 digits).
 */
export function formatPakistanCnic(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12, 13)}`;
}

/**
 * Validates strict 13-digit Pakistani CNIC format: 00000-0000000-0.
 */
export function isValidPakistanCnic(cnic?: string | null): boolean {
  if (!cnic) return false;
  return /^\d{5}-\d{7}-\d$/.test(cnic.trim());
}

/**
 * Masks CNIC for staff-safe display when full CNIC is not required.
 */
export function maskPakistanCnic(cnic?: string | null): string {
  const formatted = formatPakistanCnic(cnic || '');
  if (!isValidPakistanCnic(formatted)) return 'Not Provided';
  return `${formatted.slice(0, 5)}-*******-${formatted.slice(-1)}`;
}

/**
 * Auto-formats Pakistani mobile numbers into 03XX-XXXXXXX (max 11 digits).
 * Also normalizes +923... or 923... prefixes to 03...
 */
export function formatPakistanMobile(raw: string): string {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('923') && digits.length >= 12) {
    digits = '0' + digits.slice(2);
  } else if (digits.startsWith('00923') && digits.length >= 14) {
    digits = '0' + digits.slice(4);
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4, 11)}`;
}

/**
 * Validates Pakistani mobile number format: 03XX-XXXXXXX.
 */
export function isValidPakistanMobile(mobile?: string | null): boolean {
  if (!mobile) return false;
  return /^03\d{2}-\d{7}$/.test(mobile.trim());
}

/**
 * Normalizes any legacy or current enrolment category string into 'F' | 'D' | 'P' | 'G'.
 */
export function normalizeEnrolmentType(
  raw?: string | null
): AdmissionCategoryCode {
  const norm = String(raw || '').trim().toUpperCase();
  if (norm === 'D' || norm.startsWith('D ') || norm.startsWith('D-') || norm.includes('DROPOUT')) {
    return 'D';
  }
  if (norm === 'P' || norm.startsWith('P ') || norm.startsWith('P-') || norm.includes('PRIVATE')) {
    return 'P';
  }
  if (norm === 'G' || norm.startsWith('G ') || norm.startsWith('G-') || norm.includes('GOV')) {
    return 'G';
  }
  return 'F';
}

/**
 * Canonical 7 Class Filter Button definitions (Part A):
 * Single horizontal row, NO numerical counts, preserving official Image 004 class colors.
 */
export interface AdmissionClassFilterItem {
  id: 'ALL' | 'c-kachi' | 'c-1' | 'c-2' | 'c-3' | 'c-4' | 'c-5';
  label: string;
  hex: string;
  textOnSolid: string;
}

export const ADMISSION_CLASS_FILTERS: AdmissionClassFilterItem[] = [
  { id: 'ALL', label: 'All Class', hex: '#334155', textOnSolid: '#FFFFFF' },
  { id: 'c-kachi', label: 'KG', hex: '#00B050', textOnSolid: '#FFFFFF' },
  { id: 'c-1', label: '1st', hex: '#00B0F0', textOnSolid: '#FFFFFF' },
  { id: 'c-2', label: '2nd', hex: '#FFC000', textOnSolid: '#0F172A' },
  { id: 'c-3', label: '3rd', hex: '#FF3399', textOnSolid: '#FFFFFF' },
  { id: 'c-4', label: '4th', hex: '#CC00CC', textOnSolid: '#FFFFFF' },
  { id: 'c-5', label: '5th', hex: '#FF0000', textOnSolid: '#FFFFFF' },
];

/**
 * Actual Class Dropdown Options (Part C):
 * Uses real class names (KG, 1st, 2nd, 3rd, 4th, 5th), never internal codes.
 */
export const ADMISSION_CLASS_OPTIONS: Array<{
  id: 'c-kachi' | 'c-1' | 'c-2' | 'c-3' | 'c-4' | 'c-5';
  label: string;
  hex: string;
}> = [
  { id: 'c-kachi', label: 'KG', hex: '#00B050' },
  { id: 'c-1', label: '1st', hex: '#00B0F0' },
  { id: 'c-2', label: '2nd', hex: '#FFC000' },
  { id: 'c-3', label: '3rd', hex: '#FF3399' },
  { id: 'c-4', label: '4th', hex: '#CC00CC' },
  { id: 'c-5', label: '5th', hex: '#FF0000' },
];

export const OFFICIAL_CLASS_ORDER = [
  'c-kachi',
  'c-1',
  'c-2',
  'c-3',
  'c-4',
  'c-5',
] as const;

export type OfficialClassId = (typeof OFFICIAL_CLASS_ORDER)[number];

export function resolveOfficialClassIdStrict(
  classIdOrName?: string | null
): OfficialClassId | null {
  if (!classIdOrName) return null;
  const norm = String(classIdOrName).toLowerCase().trim();
  if (!norm) return null;

  if (
    norm === 'c-kachi' ||
    norm === 'c-nursery' ||
    norm === 'kg' ||
    norm === 'kachi' ||
    norm.includes('kachi') ||
    norm.includes('ece') ||
    norm.includes('nursery') ||
    /\bkg\b/.test(norm)
  ) {
    return 'c-kachi';
  }
  if (
    norm === 'c-1' ||
    norm === '1' ||
    norm === '1st' ||
    norm === 'class 1' ||
    norm.includes('awal') ||
    /\b(class\s*1|1st|first)\b/.test(norm)
  ) {
    return 'c-1';
  }
  if (
    norm === 'c-2' ||
    norm === '2' ||
    norm === '2nd' ||
    norm === 'class 2' ||
    /\b(class\s*2|2nd|second)\b/.test(norm)
  ) {
    return 'c-2';
  }
  if (
    norm === 'c-3' ||
    norm === '3' ||
    norm === '3rd' ||
    norm === 'class 3' ||
    /\b(class\s*3|3rd|third)\b/.test(norm)
  ) {
    return 'c-3';
  }
  if (
    norm === 'c-4' ||
    norm === '4' ||
    norm === '4th' ||
    norm === 'class 4' ||
    /\b(class\s*4|4th|fourth)\b/.test(norm)
  ) {
    return 'c-4';
  }
  if (
    norm === 'c-5' ||
    norm === '5' ||
    norm === '5th' ||
    norm === 'class 5' ||
    /\b(class\s*5|5th|fifth)\b/.test(norm)
  ) {
    return 'c-5';
  }
  return null;
}

export function getOfficialClassOrderRank(classIdOrName?: string | null): number {
  const officialId = resolveOfficialClassIdStrict(classIdOrName);
  if (!officialId) return 999;
  const idx = OFFICIAL_CLASS_ORDER.indexOf(officialId);
  return idx >= 0 ? idx : 999;
}

function parseLeadingOrExactNumber(raw?: string | null): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  const m = /(\d+)/.exec(s);
  if (m) {
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Strictly numeric ascending Admission No. comparator:
 * e.g., "2" comes before "10", falling back to numeric Roll No. and Student ID.
 */
export function compareStudentsByNumericAdmissionAsc(a: Student, b: Student): number {
  const admA = String(a.admissionNo || '').trim();
  const admB = String(b.admissionNo || '').trim();

  const numAdmA = parseLeadingOrExactNumber(admA);
  const numAdmB = parseLeadingOrExactNumber(admB);

  if (numAdmA !== null && numAdmB !== null && numAdmA !== numAdmB) {
    return numAdmA - numAdmB;
  }
  if (admA && admB) {
    const cmp = admA.localeCompare(admB, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
  } else if (admA && !admB) {
    return -1;
  } else if (!admA && admB) {
    return 1;
  }

  const numRollA = parseLeadingOrExactNumber(a.rollNo);
  const numRollB = parseLeadingOrExactNumber(b.rollNo);
  if (numRollA !== null && numRollB !== null && numRollA !== numRollB) {
    return numRollA - numRollB;
  }

  const nameCmp = String(a.name || '').localeCompare(String(b.name || ''), undefined, {
    sensitivity: 'base',
  });
  if (nameCmp !== 0) return nameCmp;

  return String(a.id || '').localeCompare(String(b.id || ''));
}

export interface StudentClassSectionGroup {
  classId: string;
  label: string;
  hex: string;
  textOnSolid: string;
  isAdditional: boolean;
  students: Student[];
}

export function groupStudentsByOfficialAndAdditionalClasses(
  students: Student[],
  dynamicClasses?: Array<{ id: string; name: string; hexColor?: string }>
): {
  officialGroups: StudentClassSectionGroup[];
  additionalGroups: StudentClassSectionGroup[];
  allSorted: Student[];
} {
  const officialBuckets: Record<OfficialClassId, Student[]> = {
    'c-kachi': [],
    'c-1': [],
    'c-2': [],
    'c-3': [],
    'c-4': [],
    'c-5': [],
  };
  const additionalMap = new Map<string, { label: string; hex: string; students: Student[] }>();
  const dynamicLookup = new Map((dynamicClasses || []).map((c) => [c.id, c]));

  students.forEach((st) => {
    const officialId =
      resolveOfficialClassIdStrict(st.classId) || resolveOfficialClassIdStrict(st.className);
    if (officialId) {
      officialBuckets[officialId].push(st);
      return;
    }
    const rawKey = String(st.classId || st.className || 'custom-class').trim() || 'custom-class';
    const dynMeta = dynamicLookup.get(rawKey);
    const label = String(st.className || dynMeta?.name || rawKey).trim() || rawKey;
    const hex = dynMeta?.hexColor || '#475569';
    if (!additionalMap.has(rawKey)) {
      additionalMap.set(rawKey, { label, hex, students: [] });
    }
    additionalMap.get(rawKey)!.students.push(st);
  });

  const officialGroups: StudentClassSectionGroup[] = ADMISSION_CLASS_OPTIONS.map((opt) => ({
    classId: opt.id,
    label: opt.label,
    hex: opt.hex,
    textOnSolid: opt.hex === '#FFC000' ? '#0F172A' : '#FFFFFF',
    isAdditional: false,
    students: officialBuckets[opt.id].sort(compareStudentsByNumericAdmissionAsc),
  })).filter((g) => g.students.length > 0);

  const additionalGroups: StudentClassSectionGroup[] = Array.from(additionalMap.entries())
    .sort(([, a], [, b]) => a.label.localeCompare(b.label, undefined, { numeric: true }))
    .map(([classId, entry]) => ({
      classId,
      label: entry.label,
      hex: entry.hex,
      textOnSolid: '#FFFFFF',
      isAdditional: true,
      students: entry.students.sort(compareStudentsByNumericAdmissionAsc),
    }));

  const allSorted = [
    ...officialGroups.flatMap((g) => g.students),
    ...additionalGroups.flatMap((g) => g.students),
  ];

  return { officialGroups, additionalGroups, allSorted };
}

export function getAdmissionClassDisplayName(classIdOrName?: string): string {
  if (!classIdOrName) return 'KG';
  const officialId = resolveOfficialClassIdStrict(classIdOrName);
  if (officialId === 'c-kachi') return 'KG';
  if (officialId === 'c-1') return '1st';
  if (officialId === 'c-2') return '2nd';
  if (officialId === 'c-3') return '3rd';
  if (officialId === 'c-4') return '4th';
  if (officialId === 'c-5') return '5th';
  return String(classIdOrName).trim() || 'KG';
}

/**
 * Canonical 5 Enrolment Type Filter Button definitions (Part B):
 * Single horizontal row, NO numerical counts, exact color assignments:
 * 1. Enrolment Type -> Purple
 * 2. F (F - Frish) -> Green (same green color family as KG)
 * 3. D (D - Dropout) -> Red
 * 4. P (P - Private) -> Golden Yellow
 * 5. G (G - Government) -> Blue
 */
export interface EnrolmentTypeFilterItem {
  id: 'ALL' | AdmissionCategoryCode;
  buttonLabel: string;
  dropdownLabel: string;
  meaning: string;
  hex: string;
  textOnSolid: string;
}

export const ENROLMENT_TYPE_FILTERS: EnrolmentTypeFilterItem[] = [
  {
    id: 'ALL',
    buttonLabel: 'Enrolment Type',
    dropdownLabel: 'All Enrolment Types',
    meaning: 'All Enrolment Categories',
    hex: '#7C3AED',
    textOnSolid: '#FFFFFF',
  },
  {
    id: 'F',
    buttonLabel: 'F',
    dropdownLabel: 'F - Frish',
    meaning: 'Frish',
    hex: '#00B050',
    textOnSolid: '#FFFFFF',
  },
  {
    id: 'D',
    buttonLabel: 'D',
    dropdownLabel: 'D - Dropout',
    meaning: 'Dropout',
    hex: '#DC2626',
    textOnSolid: '#FFFFFF',
  },
  {
    id: 'P',
    buttonLabel: 'P',
    dropdownLabel: 'P - Private',
    meaning: 'Private',
    hex: '#EAB308',
    textOnSolid: '#0F172A',
  },
  {
    id: 'G',
    buttonLabel: 'G',
    dropdownLabel: 'G - Government',
    meaning: 'Government',
    hex: '#2563EB',
    textOnSolid: '#FFFFFF',
  },
];

export const ENROLMENT_TYPE_OPTIONS = ENROLMENT_TYPE_FILTERS.filter(
  (item): item is EnrolmentTypeFilterItem & { id: AdmissionCategoryCode } =>
    item.id !== 'ALL'
);

export function getEnrolmentTypeDisplayLabel(code?: string | null): string {
  const normalized = normalizeEnrolmentType(code);
  const found = ENROLMENT_TYPE_OPTIONS.find((item) => item.id === normalized);
  return found ? found.dropdownLabel : 'F - Frish';
}

export function getEnrolmentTypeHex(code?: string | null): string {
  const normalized = normalizeEnrolmentType(code);
  const found = ENROLMENT_TYPE_OPTIONS.find((item) => item.id === normalized);
  return found ? found.hex : '#00B050';
}

/**
 * Builds the secure permanent QR code payload for a student.
 * Encodes ONLY the permanent Student ID — NEVER exposes Father CNIC, B-Form, or sensitive data.
 */
export function buildStudentQrPayload(
  student: Pick<Student, 'id'>
): string {
  return `GPS-CHAMBAI-SID:${String(student.id || '').trim()}`;
}

/**
 * Extracts lookup identifiers from any scanned QR string (both new secure SID format
 * and legacy GPS-CHAMBAI|id|admNo|name / gpsc-qr-admNo / plain admissionNo formats).
 */
export function extractQrLookupCandidates(rawQr: string): string[] {
  const trimmed = String(rawQr || '').trim();
  if (!trimmed) return [];

  const candidates = new Set<string>([trimmed]);
  if (trimmed.toUpperCase().startsWith('GPS-CHAMBAI-SID:')) {
    const sid = trimmed.slice('GPS-CHAMBAI-SID:'.length).trim();
    if (sid) candidates.add(sid);
  }
  if (trimmed.startsWith('GPS-CHAMBAI|')) {
    const parts = trimmed.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts[1]) candidates.add(parts[1]); // id
    if (parts[2]) candidates.add(parts[2]); // admissionNo
  }
  if (trimmed.toLowerCase().startsWith('gpsc-qr-')) {
    const adm = trimmed.slice('gpsc-qr-'.length).trim();
    if (adm) candidates.add(adm);
  }
  return Array.from(candidates);
}

/**
 * Splits a student name into two clean visual parts for the two-tone ID Card heading
 * (matching the reference QR Student ID Card: first part black, final part class color).
 */
export function splitNameForTwoToneCard(fullName: string): {
  firstPart: string;
  accentPart: string;
} {
  const cleaned = String(fullName || 'STUDENT NAME').trim().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ');
  if (parts.length <= 1) {
    return { firstPart: cleaned.toUpperCase(), accentPart: '' };
  }
  const accentPart = parts.pop() || '';
  return {
    firstPart: parts.join(' ').toUpperCase(),
    accentPart: accentPart.toUpperCase(),
  };
}
