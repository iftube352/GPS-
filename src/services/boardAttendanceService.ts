import { AttendanceRecord, Student } from '../types';
import { StorageService } from './storage';
import {
  deriveDailySummaryCode,
  getStudentDateSessions,
  matchesClassId,
} from './attendanceRegisterService';

export const BOARD_ATTENDANCE_STORAGE_KEY = 'gps_chambai_board_attendance_v1';
export const BOARD_ATTENDANCE_EVENT = 'gps-board-attendance-updated';

export type BoardAttendanceMode = 'auto' | 'manual';

export interface BoardClassRowDef {
  id: string;
  en: string;
  ur: string;
  color: string;
}

// Exact row order & colors matching White_Board_1f722fe0.png & Today_Students_Attendance_9cacf42f.png
export const BOARD_CLASS_ROWS: BoardClassRowDef[] = [
  { id: 'c-5', en: 'Class 5', ur: 'پنجم', color: '#FF0000' },
  { id: 'c-4', en: 'Class 4', ur: 'چہارم', color: '#CC00CC' },
  { id: 'c-3', en: 'Class 3', ur: 'سوئم', color: '#FF2E8B' },
  { id: 'c-2', en: 'Class 2', ur: 'دوئم', color: '#FFC000' },
  { id: 'c-1', en: 'Class 1', ur: 'اول اعلیٰ', color: '#00B0F0' },
  { id: 'c-kachi', en: 'Class KG', ur: 'اول ادنیٰ', color: '#00B050' },
];

export interface ManualRowOverride {
  totalText: string; // e.g. "44+3" or "38" or ""
  absent: string;
  leave: string;
  present: string;
}

export interface BoardAttendanceDateState {
  mode: BoardAttendanceMode;
  notAdm: ManualRowOverride;
  manualRows: Record<string, ManualRowOverride>;
}

export interface ComputedBoardRow {
  key: string;
  en: string;
  ur: string;
  color: string;
  totalMale: number;
  totalFemale: number;
  total: number;
  totalDisplay: string;
  absent: number;
  leave: number;
  present: number;
  isNotAdm?: boolean;
  isTotal?: boolean;
}

export function isFemaleStudent(st: Student): boolean {
  const g = String(st.gender || '').trim().toLowerCase();
  return g === 'f' || g === 'female' || g === 'girl' || g === 'خاتون' || g === 'طالبہ' || g === 'لڑکی';
}

/**
 * Formats total student count as "44+3" when female students exist (> 0),
 * or simply "38" when there are no female students.
 */
export function formatTotalWithGender(male: number, female: number, allowEmpty = false): string {
  const m = Math.max(0, Math.floor(Number(male) || 0));
  const f = Math.max(0, Math.floor(Number(female) || 0));
  if (allowEmpty && m === 0 && f === 0) return '';
  if (f > 0) return `${m}+${f}`;
  return String(m);
}

/**
 * Parses either "44+3" or "38" into male, female, and combined total counts.
 */
export function parseTotalWithGender(raw: string | number | undefined | null): {
  male: number;
  female: number;
  total: number;
} {
  const s = String(raw ?? '').trim();
  if (!s) return { male: 0, female: 0, total: 0 };
  if (s.includes('+')) {
    const parts = s.split('+').map((p) => Math.max(0, Math.floor(Number(p.trim()) || 0)));
    const male = parts[0] || 0;
    const female = parts.slice(1).reduce((a, b) => a + b, 0);
    return { male, female, total: male + female };
  }
  const n = Math.max(0, Math.floor(Number(s) || 0));
  return { male: n, female: 0, total: n };
}

function emptyOverride(): ManualRowOverride {
  return { totalText: '', absent: '', leave: '', present: '' };
}

function loadAllBoardStates(): Record<string, BoardAttendanceDateState> {
  try {
    const raw = localStorage.getItem(BOARD_ATTENDANCE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getBoardAttendanceState(dateIso: string): BoardAttendanceDateState {
  const all = loadAllBoardStates();
  const existing = all[dateIso];
  if (existing && typeof existing === 'object') {
    return {
      mode: existing.mode === 'manual' ? 'manual' : 'auto',
      notAdm: { ...emptyOverride(), ...(existing.notAdm || {}) },
      manualRows: { ...(existing.manualRows || {}) },
    };
  }
  return {
    mode: 'auto',
    notAdm: emptyOverride(),
    manualRows: {},
  };
}

export function saveBoardAttendanceState(
  dateIso: string,
  state: BoardAttendanceDateState
): void {
  try {
    const all = loadAllBoardStates();
    all[dateIso] = state;
    localStorage.setItem(BOARD_ATTENDANCE_STORAGE_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(BOARD_ATTENDANCE_EVENT));
  } catch {
    // ignore storage quota errors
  }
}

export function buildAutoManualSeed(
  students: Student[],
  attendance: AttendanceRecord[],
  dateIso: string
): Record<string, ManualRowOverride> {
  const out: Record<string, ManualRowOverride> = {};
  BOARD_CLASS_ROWS.forEach((cls) => {
    const clsStudents = students.filter((st) => matchesClassId(st.classId, cls.id));
    let male = 0;
    let female = 0;
    let present = 0;
    let absent = 0;
    let leave = 0;
    clsStudents.forEach((st) => {
      if (isFemaleStudent(st)) female += 1;
      else male += 1;
      const sess = getStudentDateSessions(attendance, st.classId, dateIso, st.id);
      const code = deriveDailySummaryCode(sess.morning, sess.afterBreak);
      if (code === 'P') present += 1;
      else if (code === 'A') absent += 1;
      else if (code === 'L') leave += 1;
    });
    out[cls.id] = {
      totalText: formatTotalWithGender(male, female),
      absent: String(absent),
      leave: String(leave),
      present: String(present),
    };
  });
  return out;
}

export function computeBoardAttendanceRows(
  dateIso: string,
  studentsInput?: Student[],
  attendanceInput?: AttendanceRecord[],
  stateOverride?: BoardAttendanceDateState
): { rows: ComputedBoardRow[]; mode: BoardAttendanceMode; state: BoardAttendanceDateState } {
  const students = studentsInput ?? StorageService.getActiveStudents();
  const attendance = attendanceInput ?? StorageService.getAttendance();
  const state = stateOverride ?? getBoardAttendanceState(dateIso);

  const classRows: ComputedBoardRow[] = BOARD_CLASS_ROWS.map((cls) => {
    if (state.mode === 'manual' && state.manualRows[cls.id]) {
      const m = state.manualRows[cls.id];
      const parsed = parseTotalWithGender(m.totalText);
      const totalDisplay =
        m.totalText.trim() !== ''
          ? parsed.female > 0
            ? `${parsed.male}+${parsed.female}`
            : String(parsed.male)
          : '0';
      return {
        key: cls.id,
        en: cls.en,
        ur: cls.ur,
        color: cls.color,
        totalMale: parsed.male,
        totalFemale: parsed.female,
        total: parsed.total,
        totalDisplay,
        absent: Math.max(0, Math.floor(Number(m.absent) || 0)),
        leave: Math.max(0, Math.floor(Number(m.leave) || 0)),
        present: Math.max(0, Math.floor(Number(m.present) || 0)),
      };
    }

    const clsStudents = students.filter((st) => matchesClassId(st.classId, cls.id));
    let male = 0;
    let female = 0;
    let present = 0;
    let absent = 0;
    let leave = 0;
    clsStudents.forEach((st) => {
      if (isFemaleStudent(st)) female += 1;
      else male += 1;
      const sess = getStudentDateSessions(attendance, st.classId, dateIso, st.id);
      const code = deriveDailySummaryCode(sess.morning, sess.afterBreak);
      if (code === 'P') present += 1;
      else if (code === 'A') absent += 1;
      else if (code === 'L') leave += 1;
    });
    return {
      key: cls.id,
      en: cls.en,
      ur: cls.ur,
      color: cls.color,
      totalMale: male,
      totalFemale: female,
      total: male + female,
      totalDisplay: formatTotalWithGender(male, female),
      absent,
      leave,
      present,
    };
  });

  // Not Adm row (always editable in both Auto & Manual modes)
  const naParsed = parseTotalWithGender(state.notAdm.totalText);
  const notAdmRow: ComputedBoardRow = {
    key: 'not_adm',
    en: 'Not Adm',
    ur: 'غیر داخل',
    color: '#000000',
    totalMale: naParsed.male,
    totalFemale: naParsed.female,
    total: naParsed.total,
    totalDisplay: formatTotalWithGender(naParsed.male, naParsed.female, true),
    absent: Math.max(0, Math.floor(Number(state.notAdm.absent) || 0)),
    leave: Math.max(0, Math.floor(Number(state.notAdm.leave) || 0)),
    present: Math.max(0, Math.floor(Number(state.notAdm.present) || 0)),
    isNotAdm: true,
  };

  const beforeTotal = [...classRows, notAdmRow];
  const totalMale = beforeTotal.reduce((a, r) => a + r.totalMale, 0);
  const totalFemale = beforeTotal.reduce((a, r) => a + r.totalFemale, 0);
  const totalRow: ComputedBoardRow = {
    key: 'total',
    en: 'Total',
    ur: 'ٹوٹل',
    color: '#000000',
    totalMale,
    totalFemale,
    total: totalMale + totalFemale,
    totalDisplay: formatTotalWithGender(totalMale, totalFemale),
    absent: beforeTotal.reduce((a, r) => a + r.absent, 0),
    leave: beforeTotal.reduce((a, r) => a + r.leave, 0),
    present: beforeTotal.reduce((a, r) => a + r.present, 0),
    isTotal: true,
  };

  return { rows: [...beforeTotal, totalRow], mode: state.mode, state };
}
