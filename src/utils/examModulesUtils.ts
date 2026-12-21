import {
  getClassMetaByIdOrName,
  getSubjectsForClass,
  OFFICIAL_SIX_CLASSES,
} from './classColors';

export type AwardSubjectKey =
  | 'english'
  | 'urdu'
  | 'maths'
  | 'science_gk'
  | 'islamiat'
  | 'sst'
  | 'pashto'
  | 'drawing'
  | 'nazra';

export interface AwardSubjectColumnDef {
  key: AwardSubjectKey;
  english: string;
  urdu: string;
  shortLabel: string;
  defaultMax: number;
}

export const ALL_AWARD_SUBJECT_COLUMNS: AwardSubjectColumnDef[] = [
  { key: 'english', english: 'English', urdu: 'انگلش', shortLabel: 'Eng', defaultMax: 100 },
  { key: 'urdu', english: 'Urdu', urdu: 'اردو', shortLabel: 'Urdu', defaultMax: 100 },
  { key: 'maths', english: 'Mathematics', urdu: 'ریاضی', shortLabel: 'Math', defaultMax: 100 },
  {
    key: 'science_gk',
    english: 'Gen. Science / GK',
    urdu: 'جنرل سائنس',
    shortLabel: 'Sci/GK',
    defaultMax: 100,
  },
  { key: 'islamiat', english: 'Islamiat', urdu: 'اسلامیات', shortLabel: 'Isl', defaultMax: 100 },
  {
    key: 'sst',
    english: 'Social Studies',
    urdu: 'معاشرتی علوم',
    shortLabel: 'S.St',
    defaultMax: 100,
  },
  { key: 'pashto', english: 'Pashto', urdu: 'پشتو', shortLabel: 'Pash', defaultMax: 100 },
  { key: 'drawing', english: 'Drawing', urdu: 'ڈرائنگ', shortLabel: 'Draw', defaultMax: 100 },
  { key: 'nazra', english: 'Nazra Quran', urdu: 'ناظرہ', shortLabel: 'Nazra', defaultMax: 100 },
];

export interface AwardListRowData {
  id: string;
  studentId?: string;
  admissionNo: string;
  name: string;
  fatherName: string;
  marks: Partial<Record<AwardSubjectKey, string>>;
}

export interface AwardListComputedRow {
  row: AwardListRowData;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  statusLabel: 'Pass' | 'Fail';
  statusLabelUr: 'پاس' | 'فیل';
}

export interface AwardListPositionHolder {
  rank: 1 | 2 | 3;
  rowId?: string;
  rankLabel: string;
  rankLabelUr: string;
  name: string;
  obtainedMarks: number;
  totalMarks: number;
}

export const AWARD_RANK_ROW_COLORS = {
  1: '#00E65C', // 1st Position — Highlighted Bright KG Class Green
  2: '#1EC8FF', // 2nd Position — Highlighted Bright Class 1st Blue
  3: '#FF4DA6', // 3rd Position — Highlighted Bright Class 3rd Pink
  fail: '#FFFF00', // Fail row — Bright Yellow Highlight
} as const;

export function getReadableContrastTextColor(bgHex: string): '#000000' | '#FFFFFF' {
  const clean = (bgHex || '').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#000000';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const L = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  const contrastBlack = (L + 0.05) / 0.05;
  const contrastWhite = 1.05 / (L + 0.05);
  return contrastBlack >= contrastWhite ? '#000000' : '#FFFFFF';
}

export function mapBookIdOrNameToAwardSubjectKey(idOrName: string): AwardSubjectKey | null {
  const norm = (idOrName || '').toLowerCase().trim();
  if (norm === 'bk-english' || norm.includes('english')) return 'english';
  if (norm === 'bk-urdu' || norm.includes('urdu')) return 'urdu';
  if (norm === 'bk-maths' || norm.includes('math')) return 'maths';
  if (
    norm === 'bk-science' ||
    norm === 'bk-gk' ||
    norm.includes('science') ||
    norm.includes('general knowledge')
  ) {
    return 'science_gk';
  }
  if (norm === 'bk-islamiat' || norm.includes('islamiat')) return 'islamiat';
  if (norm === 'bk-sst' || norm.includes('social')) return 'sst';
  if (norm === 'bk-pashto' || norm.includes('pashto')) return 'pashto';
  if (norm === 'bk-drawing' || norm.includes('drawing')) return 'drawing';
  if (norm === 'bk-nazra' || norm.includes('nazra') || norm.includes('qirat')) return 'nazra';
  return null;
}

/**
 * Returns the exact ordered AwardSubjectKey list for any class (e.g. KG => 5 books:
 * English, Urdu, Mathematics, Pashto, Drawing).
 */
export function getAwardSubjectsForClass(classIdOrName: string): AwardSubjectKey[] {
  const meta = getClassMetaByIdOrName(classIdOrName);
  const classBooks = getSubjectsForClass(meta.id);
  const keys: AwardSubjectKey[] = [];
  for (const book of classBooks) {
    const mapped = mapBookIdOrNameToAwardSubjectKey(book.id);
    if (mapped && !keys.includes(mapped)) {
      keys.push(mapped);
    }
  }
  // Order according to canonical ALL_AWARD_SUBJECT_COLUMNS order
  return ALL_AWARD_SUBJECT_COLUMNS.map((c) => c.key).filter((k) => keys.includes(k));
}

export function computeAwardListRowMetrics(
  row: AwardListRowData,
  activeSubjectKeys: AwardSubjectKey[],
  maxMarksBySubject: Partial<Record<AwardSubjectKey, number>>,
  passMarks: number
): AwardListComputedRow {
  let totalMarks = 0;
  let obtainedMarks = 0;

  for (const key of activeSubjectKeys) {
    const subDef = ALL_AWARD_SUBJECT_COLUMNS.find((c) => c.key === key);
    const maxVal = Number(maxMarksBySubject[key] ?? subDef?.defaultMax ?? 100);
    if (Number.isFinite(maxVal) && maxVal > 0) {
      totalMarks += maxVal;
    }
    const rawMark = (row.marks[key] ?? '').trim();
    if (rawMark !== '') {
      const parsed = Number(rawMark);
      if (Number.isFinite(parsed) && parsed >= 0) {
        obtainedMarks += parsed;
      }
    }
  }

  const percentage =
    totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(1)) : 0;
  const threshold = Number.isFinite(passMarks) ? passMarks : 130;
  const passed = obtainedMarks >= threshold;

  return {
    row,
    totalMarks,
    obtainedMarks,
    percentage,
    passed,
    statusLabel: passed ? 'Pass' : 'Fail',
    statusLabelUr: passed ? 'پاس' : 'فیل',
  };
}

export function computeAwardListPositionHolders(
  computedRows: AwardListComputedRow[]
): AwardListPositionHolder[] {
  const eligible = computedRows
    .filter((r) => r.row.name.trim().length > 0 && r.passed && r.obtainedMarks > 0)
    .sort((a, b) => b.obtainedMarks - a.obtainedMarks);

  const rankMeta: Array<{ rank: 1 | 2 | 3; en: string; ur: string }> = [
    { rank: 1, en: '1st Position', ur: 'پہلی پوزیشن' },
    { rank: 2, en: '2nd Position', ur: 'دوسری پوزیشن' },
    { rank: 3, en: '3rd Position', ur: 'تیسری پوزیشن' },
  ];

  return rankMeta.map((meta, idx) => {
    const entry = eligible[idx];
    return {
      rank: meta.rank,
      rowId: entry ? entry.row.id : undefined,
      rankLabel: meta.en,
      rankLabelUr: meta.ur,
      name: entry ? entry.row.name : '—',
      obtainedMarks: entry ? entry.obtainedMarks : 0,
      totalMarks: entry ? entry.totalMarks : 0,
    };
  });
}

// ============================================================
// EXAM TIMETABLE (DATE SHEET) UTILITIES
// ============================================================

export type ExamTimetableClassKey = 'kg' | 'first' | 'second' | 'third' | 'fourth' | 'fifth';

export interface ExamTimetableClassColumnMeta {
  key: ExamTimetableClassKey;
  classId: string;
  label: string;
  hex: string;
  textColor: string;
}

export const EXAM_TIMETABLE_CLASS_COLUMNS: ExamTimetableClassColumnMeta[] = [
  { key: 'kg', classId: 'c-kachi', label: 'KG', hex: '#00B050', textColor: '#FFFFFF' },
  { key: 'first', classId: 'c-1', label: '1st', hex: '#00B0F0', textColor: '#FFFFFF' },
  { key: 'second', classId: 'c-2', label: '2nd', hex: '#FFC000', textColor: '#0F172A' },
  { key: 'third', classId: 'c-3', label: '3rd', hex: '#FF3399', textColor: '#FFFFFF' },
  { key: 'fourth', classId: 'c-4', label: '4th', hex: '#CC00CC', textColor: '#FFFFFF' },
  { key: 'fifth', classId: 'c-5', label: '5th', hex: '#FF0000', textColor: '#FFFFFF' },
];

export interface ExamTimetableRow {
  id: string;
  date: string;
  day: string;
  subjects: Record<ExamTimetableClassKey, string>;
}

const WEEKDAYS_EN_UR: Array<{ en: string; ur: string }> = [
  { en: 'Sunday', ur: 'اتوار' },
  { en: 'Monday', ur: 'پیر' },
  { en: 'Tuesday', ur: 'منگل' },
  { en: 'Wednesday', ur: 'بدھ' },
  { en: 'Thursday', ur: 'جمعرات' },
  { en: 'Friday', ur: 'جمعہ' },
  { en: 'Saturday', ur: 'ہفتہ' },
];

export function getDayLabelFromIsoDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return '';
  const wk = WEEKDAYS_EN_UR[dt.getUTCDay()];
  return wk ? `${wk.en} (${wk.ur})` : '';
}

export function getClassSubjectsForTimetableColumn(classKey: ExamTimetableClassKey): string[] {
  const col = EXAM_TIMETABLE_CLASS_COLUMNS.find((c) => c.key === classKey);
  if (!col) return [];
  return getSubjectsForClass(col.classId).map((b) => b.fullLabel);
}

/**
 * Returns ONLY subjects belonging to `classKey` that are NOT already assigned
 * in any OTHER row of that same class column (preserving the current cell's own selection if any).
 */
export function getAvailableTimetableSubjectsForCell(
  rows: ExamTimetableRow[],
  rowIndex: number,
  classKey: ExamTimetableClassKey
): string[] {
  const allSubjects = getClassSubjectsForTimetableColumn(classKey);
  const usedInOtherRows = new Set<string>();
  rows.forEach((row, idx) => {
    if (idx !== rowIndex) {
      const val = (row.subjects[classKey] || '').trim();
      if (val) usedInOtherRows.add(val);
    }
  });
  return allSubjects.filter((sub) => !usedInOtherRows.has(sub));
}

export function assignTimetableCellSubject(
  rows: ExamTimetableRow[],
  rowIndex: number,
  classKey: ExamTimetableClassKey,
  subjectValue: string
): { rows: ExamTimetableRow[]; rejectedReason?: string } {
  const trimmed = subjectValue.trim();
  if (trimmed === '') {
    return {
      rows: rows.map((r, idx) =>
        idx === rowIndex ? { ...r, subjects: { ...r.subjects, [classKey]: '' } } : r
      ),
    };
  }

  const allowed = getClassSubjectsForTimetableColumn(classKey);
  if (!allowed.includes(trimmed)) {
    return { rows, rejectedReason: 'Subject does not belong to this class.' };
  }

  const duplicateExists = rows.some(
    (r, idx) => idx !== rowIndex && (r.subjects[classKey] || '').trim() === trimmed
  );
  if (duplicateExists) {
    return { rows, rejectedReason: 'Subject is already scheduled in another row for this class.' };
  }

  return {
    rows: rows.map((r, idx) =>
      idx === rowIndex ? { ...r, subjects: { ...r.subjects, [classKey]: trimmed } } : r
    ),
  };
}

export function createDefaultExamTimetableRows(): ExamTimetableRow[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    id: `tt-row-${idx + 1}`,
    date: '',
    day: '',
    subjects: {
      kg: '',
      first: '',
      second: '',
      third: '',
      fourth: '',
      fifth: '',
    },
  }));
}

export { OFFICIAL_SIX_CLASSES };
