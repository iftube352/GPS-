import {
  AttendanceAuditEntry,
  AttendanceHolidayEntry,
  AttendanceRecord,
  AttendanceRegisterSortOption,
  AttendanceSessionType,
  SchoolClass,
  SessionAttendanceCode,
  Student,
  StudentDailySessionStatus,
} from '../types';
import { StorageService } from './storage';
import { OFFICIAL_SIX_CLASSES, getClassHexColor } from '../utils/classColors';

export const ATTENDANCE_HOLIDAYS_STORAGE_KEY = 'gps_chambai_attendance_holidays_v1';
export const ATTENDANCE_AUDIT_STORAGE_KEY = 'gps_chambai_attendance_audit_v1';

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SINGLE = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export interface CalendarDayMeta {
  day: number;
  dateStr: string; // YYYY-MM-DD
  weekdayShort: string;
  weekdaySingle: string;
  weekdayFull: string;
  isSunday: boolean;
}

export interface RegisterStudentRow {
  student: Student;
  computedRollNo: number; // KG: numeric rollNo preserved; Nursery & Classes 1-5: sequential 1..N from Admission No. ascending order
  displayRollNo?: string; // Exact display Roll No (e.g. KG's saved rollNo string or String(computedRollNo))
  admissionNo: string;
}

export interface DayCellDisplayInfo {
  morning?: SessionAttendanceCode;
  afterBreak?: SessionAttendanceCode;
  codeText: string; // '', 'P', 'A', 'L', 'P/A', 'L/P', 'P/·', etc.
  variant: 'unmarked' | 'full_p' | 'full_a' | 'full_l' | 'mixed';
  presentSessions: number;
  absentSessions: number;
  leaveSessions: number;
  markedSessions: number;
}

export interface StudentMonthlySessionTotals {
  presentSessions: number;
  absentSessions: number;
  leaveSessions: number;
  possibleSessions: number;
  attendancePercentage: number;
  previousMonthPresentSessions: number;
}

export interface DayColumnSummary {
  dateStr: string;
  isSunday: boolean;
  holiday: AttendanceHolidayEntry | null;
  isWorkingDay: boolean;
  presentSessions: number;
  absentSessions: number;
  leaveSessions: number;
}

export interface ClassMonthlyRegisterSummary {
  classId: string;
  monthKey: string;
  year: number;
  month: number;
  totalCalendarDays: number;
  totalSundays: number;
  totalHolidays: number; // Declared holidays on non-Sunday dates
  uniqueOffDaysCount: number; // Sundays U DeclaredHolidays (no double subtraction)
  totalWorkingDays: number;
  totalEnrolledStudents: number;
  totalPossibleSessions: number;
  totalPresentSessions: number;
  totalAbsentSessions: number;
  totalLeaveSessions: number;
  totalMarkedSessions: number;
  totalUnmarkedSessions: number;
  averagePresentSessionsPerStudent: number;
  attendancePercentage: number;
  absencePercentage: number;
  leavePercentage: number;
  // Part 2: Six Official Bottom Summary Boxes (Student-Day & School-Timing Metrics)
  studentsAtBeginningOfMonth: number;
  studentsAtEndOfMonth: number;
  totalAttendanceDuringMonth: number; // Box 1 x Working Days (Student-Days)
  totalPresentStudentDays: number; // Sum(P/P=1.0, split P=0.5, A/L=0)
  dailyAverageAttendance: number; // totalPresentStudentDays / totalWorkingDays
  schoolTimingDuringMonth: number; // Working days in selected month
  totalSchoolTimingFromSessionStart: number; // Cumulative working days from session start through month end
  sessionStartDate: string; // YYYY-MM-DD
  studentTotals: Record<string, StudentMonthlySessionTotals>;
  dayTotals: Record<string, DayColumnSummary>;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota issues
  }
}

function dispatchAttendanceUpdatedEvent(): void {
  try {
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('gps-attendance-updated'));
    }
  } catch {
    // ignore non-DOM environments
  }
}

export function getMonthName(month: number): string {
  return MONTH_FULL_NAMES[(month - 1 + 12) % 12] || `Month ${month}`;
}

export function parseYearMonth(monthKey: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (m) {
    const year = Number(m[1]);
    const month = Math.min(12, Math.max(1, Number(m[2])));
    if (year >= 1900 && year <= 2200) {
      return { year, month };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getPreviousMonthKey(year: number, month: number): string {
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return formatMonthKey(prevYear, prevMonth);
}

export function formatDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function isSundayDate(dateStr: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  return dt.getDay() === 0;
}

export function getCalendarDaysForMonth(year: number, month: number): CalendarDayMeta[] {
  const daysCount = getDaysInMonth(year, month);
  const out: CalendarDayMeta[] = [];
  for (let d = 1; d <= daysCount; d++) {
    const dt = new Date(year, month - 1, d);
    const dow = dt.getDay();
    out.push({
      day: d,
      dateStr: formatDateStr(year, month, d),
      weekdayShort: WEEKDAY_SHORT[dow],
      weekdaySingle: WEEKDAY_SINGLE[dow],
      weekdayFull: WEEKDAY_FULL[dow],
      isSunday: dow === 0,
    });
  }
  return out;
}

/**
 * Matches a student/record classId against a target register classId without
 * conflating unknown dynamic class IDs into c-kachi.
 */
export function isKgClassId(classId?: string | null): boolean {
  return resolveCanonicalOfficialClassId(classId || undefined) === 'c-kachi';
}

export function resolveCanonicalOfficialClassId(rawClassId?: string): string | null {
  const norm = (rawClassId || '').toLowerCase().trim();
  if (!norm) return null;
  if (norm === 'c-kachi' || norm === 'kachi' || norm === 'kg' || norm === 'ece' || norm === 'kg / kachi (ece)') {
    return 'c-kachi';
  }
  if (norm === 'c-1' || norm === 'class 1' || norm === '1' || norm === '1st' || norm === 'awal aala (اول اعلی)') {
    return 'c-1';
  }
  if (norm === 'c-2' || norm === 'class 2' || norm === '2' || norm === '2nd') {
    return 'c-2';
  }
  if (norm === 'c-3' || norm === 'class 3' || norm === '3' || norm === '3rd') {
    return 'c-3';
  }
  if (norm === 'c-4' || norm === 'class 4' || norm === '4' || norm === '4th') {
    return 'c-4';
  }
  if (norm === 'c-5' || norm === 'class 5' || norm === '5' || norm === '5th') {
    return 'c-5';
  }
  return null;
}

export function matchesClassId(candidateClassId: string | undefined, targetClassId: string): boolean {
  const a = (candidateClassId || '').trim();
  const b = (targetClassId || '').trim();
  if (!a || !b) return false;
  if (a === b) return true;
  const offA = resolveCanonicalOfficialClassId(a);
  const offB = resolveCanonicalOfficialClassId(b);
  if (offA && offB && offA === offB) return true;
  return false;
}

/**
 * Loads all official + Dynamic Class Registry classes (plus any student-referenced custom class).
 */
export function getAvailableRegisterClasses(students?: Student[]): SchoolClass[] {
  const storedClasses = StorageService.getClasses();
  const map = new Map<string, SchoolClass>();

  storedClasses.forEach((cls) => {
    map.set(cls.id, cls);
  });

  OFFICIAL_SIX_CLASSES.forEach((meta) => {
    if (!map.has(meta.id)) {
      map.set(meta.id, {
        id: meta.id,
        name: meta.displayName,
        urduName: meta.urduName,
        hexColor: meta.hex,
        gradeLevel: meta.gradeLevel,
      });
    }
  });

  const activeStudents = students || StorageService.getActiveStudents();
  activeStudents.forEach((st) => {
    const cid = (st.classId || '').trim();
    if (!cid) return;
    if (map.has(cid)) return;
    const officialMatch = resolveCanonicalOfficialClassId(cid);
    if (officialMatch && map.has(officialMatch)) return;
    map.set(cid, {
      id: cid,
      name: st.className || cid,
      urduName: st.className || cid,
      hexColor: getClassHexColor(st.className || cid),
      gradeLevel: 99,
    });
  });

  return Array.from(map.values());
}

export function normalizeSessionCode(raw: unknown): SessionAttendanceCode | undefined {
  const val = String(raw || '').toUpperCase().trim();
  if (val === 'P' || val === 'PRESENT' || val === 'LATE') return 'P';
  if (val === 'A' || val === 'ABSENT') return 'A';
  if (val === 'L' || val === 'LEAVE') return 'L';
  return undefined;
}

export function deriveDailySummaryCode(
  morning?: SessionAttendanceCode,
  afterBreak?: SessionAttendanceCode
): SessionAttendanceCode | undefined {
  if (!morning && !afterBreak) return undefined;
  if (morning && afterBreak) {
    if (morning === afterBreak) return morning;
    if (morning === 'P' || afterBreak === 'P') return 'P';
    if (morning === 'L' || afterBreak === 'L') return 'L';
    return 'A';
  }
  return morning || afterBreak;
}

export function getDayCellDisplay(sessions: StudentDailySessionStatus): DayCellDisplayInfo {
  const morning = sessions.morning;
  const afterBreak = sessions.afterBreak;

  let presentSessions = 0;
  let absentSessions = 0;
  let leaveSessions = 0;
  let markedSessions = 0;

  [morning, afterBreak].forEach((code) => {
    if (!code) return;
    markedSessions += 1;
    if (code === 'P') presentSessions += 1;
    else if (code === 'A') absentSessions += 1;
    else if (code === 'L') leaveSessions += 1;
  });

  if (!morning && !afterBreak) {
    return {
      morning,
      afterBreak,
      codeText: '',
      variant: 'unmarked',
      presentSessions: 0,
      absentSessions: 0,
      leaveSessions: 0,
      markedSessions: 0,
    };
  }

  if (morning && afterBreak && morning === afterBreak) {
    return {
      morning,
      afterBreak,
      codeText: morning,
      variant: morning === 'P' ? 'full_p' : morning === 'A' ? 'full_a' : 'full_l',
      presentSessions,
      absentSessions,
      leaveSessions,
      markedSessions,
    };
  }

  return {
    morning,
    afterBreak,
    codeText: `${morning || '·'}/${afterBreak || '·'}`,
    variant: 'mixed',
    presentSessions,
    absentSessions,
    leaveSessions,
    markedSessions,
  };
}

/**
 * Resolves a student's Morning + After-Break session state for a specific class & date.
 * Never invents 'P' for unmarked dates.
 */
export function getStudentDateSessions(
  attendanceRecords: AttendanceRecord[],
  classId: string,
  dateStr: string,
  studentId: string
): StudentDailySessionStatus {
  const matchingRecords = attendanceRecords.filter(
    (rec) => rec.date === dateStr && matchesClassId(rec.classId, classId)
  );

  // Check newest/canonical record first
  for (let i = matchingRecords.length - 1; i >= 0; i--) {
    const rec = matchingRecords[i];
    if (rec.sessions && Object.prototype.hasOwnProperty.call(rec.sessions, studentId)) {
      const s = rec.sessions[studentId];
      const morning = normalizeSessionCode(s?.morning);
      const afterBreak = normalizeSessionCode(s?.afterBreak);
      if (morning || afterBreak) {
        return { morning, afterBreak, updatedAt: s?.updatedAt || rec.updatedAt };
      }
      // Explicitly cleared entry
      return {};
    }
  }

  // Fallback to legacy daily record (single code counts for both Morning & After-Break sessions)
  for (let i = matchingRecords.length - 1; i >= 0; i--) {
    const rec = matchingRecords[i];
    if (rec.records && Object.prototype.hasOwnProperty.call(rec.records, studentId)) {
      const legacyCode = normalizeSessionCode(rec.records[studentId]);
      if (legacyCode) {
        return { morning: legacyCode, afterBreak: legacyCode, updatedAt: rec.updatedAt };
      }
    }
    if (rec.studentId === studentId && rec.status) {
      const legacyCode = normalizeSessionCode(rec.status);
      if (legacyCode) {
        return { morning: legacyCode, afterBreak: legacyCode, updatedAt: rec.updatedAt };
      }
    }
  }

  return {};
}

// =====================================================================
// HOLIDAY & AUDIT LOG MANAGEMENT
// =====================================================================

export function getAllHolidays(): AttendanceHolidayEntry[] {
  return safeReadJson<AttendanceHolidayEntry[]>(ATTENDANCE_HOLIDAYS_STORAGE_KEY, []);
}

export function getHolidaysForClassMonth(
  classId: string,
  monthKey: string
): AttendanceHolidayEntry[] {
  return getAllHolidays().filter(
    (h) => matchesClassId(h.classId, classId) && h.date.startsWith(monthKey)
  );
}

export function getHolidayForClassDate(
  classId: string,
  dateStr: string
): AttendanceHolidayEntry | null {
  return (
    getAllHolidays().find((h) => matchesClassId(h.classId, classId) && h.date === dateStr) ||
    null
  );
}

export function getAuditLog(classId?: string, monthKey?: string): AttendanceAuditEntry[] {
  const list = safeReadJson<AttendanceAuditEntry[]>(ATTENDANCE_AUDIT_STORAGE_KEY, []);
  return list.filter((entry) => {
    if (classId && !matchesClassId(entry.classId, classId)) return false;
    if (monthKey && !entry.date.startsWith(monthKey)) return false;
    return true;
  });
}

function appendAuditLog(entry: Omit<AttendanceAuditEntry, 'id' | 'timestamp'>): void {
  const list = safeReadJson<AttendanceAuditEntry[]>(ATTENDANCE_AUDIT_STORAGE_KEY, []);
  const nextEntry: AttendanceAuditEntry = {
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  const updated = [nextEntry, ...list].slice(0, 600);
  safeWriteJson(ATTENDANCE_AUDIT_STORAGE_KEY, updated);
}

export function countExistingAttendanceEntriesOnDate(
  classId: string,
  dateStr: string,
  attendanceRecords?: AttendanceRecord[]
): number {
  const all = attendanceRecords || StorageService.getAttendance();
  const seenStudentIds = new Set<string>();

  all
    .filter((rec) => rec.date === dateStr && matchesClassId(rec.classId, classId))
    .forEach((rec) => {
      if (rec.sessions) {
        Object.entries(rec.sessions).forEach(([sid, st]) => {
          if (st?.morning || st?.afterBreak) seenStudentIds.add(sid);
        });
      }
      if (rec.records) {
        Object.entries(rec.records).forEach(([sid, val]) => {
          if (normalizeSessionCode(val)) seenStudentIds.add(sid);
        });
      }
      if (rec.studentId && normalizeSessionCode(rec.status)) {
        seenStudentIds.add(rec.studentId);
      }
    });

  return seenStudentIds.size;
}

export function markDateAsHoliday(
  classId: string,
  dateStr: string,
  holidayName: string
): { holiday: AttendanceHolidayEntry; preservedEntriesCount: number } {
  const cleanName = (holidayName || '').trim() || 'Holiday';
  const all = getAllHolidays();
  const nowIso = new Date().toISOString();
  const existingIdx = all.findIndex(
    (h) => matchesClassId(h.classId, classId) && h.date === dateStr
  );

  const preservedEntriesCount = countExistingAttendanceEntriesOnDate(classId, dateStr);
  let holiday: AttendanceHolidayEntry;

  if (existingIdx >= 0) {
    holiday = {
      ...all[existingIdx],
      classId,
      name: cleanName,
      updatedAt: nowIso,
    };
    all[existingIdx] = holiday;
  } else {
    holiday = {
      id: `hol-${classId}-${dateStr}`,
      classId,
      date: dateStr,
      name: cleanName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    all.push(holiday);
  }

  safeWriteJson(ATTENDANCE_HOLIDAYS_STORAGE_KEY, all);
  appendAuditLog({
    classId,
    date: dateStr,
    action: 'mark_holiday',
    newValue: cleanName,
    note:
      preservedEntriesCount > 0
        ? `Holiday marked while safely preserving ${preservedEntriesCount} existing student entries.`
        : 'Marked date as Holiday.',
  });
  dispatchAttendanceUpdatedEvent();
  return { holiday, preservedEntriesCount };
}

export function editHolidayName(
  classId: string,
  dateStr: string,
  holidayName: string
): AttendanceHolidayEntry | null {
  const cleanName = (holidayName || '').trim() || 'Holiday';
  const all = getAllHolidays();
  const idx = all.findIndex((h) => matchesClassId(h.classId, classId) && h.date === dateStr);
  if (idx < 0) return null;
  const prevName = all[idx].name;
  const updated: AttendanceHolidayEntry = {
    ...all[idx],
    name: cleanName,
    updatedAt: new Date().toISOString(),
  };
  all[idx] = updated;
  safeWriteJson(ATTENDANCE_HOLIDAYS_STORAGE_KEY, all);
  appendAuditLog({
    classId,
    date: dateStr,
    action: 'edit_holiday',
    previousValue: prevName,
    newValue: cleanName,
  });
  dispatchAttendanceUpdatedEvent();
  return updated;
}

export function removeHolidayAndRestoreWorkingDay(
  classId: string,
  dateStr: string
): boolean {
  const all = getAllHolidays();
  const existing = all.find((h) => matchesClassId(h.classId, classId) && h.date === dateStr);
  if (!existing) return false;
  const filtered = all.filter(
    (h) => !(matchesClassId(h.classId, classId) && h.date === dateStr)
  );
  safeWriteJson(ATTENDANCE_HOLIDAYS_STORAGE_KEY, filtered);
  const restoredEntriesCount = countExistingAttendanceEntriesOnDate(classId, dateStr);
  appendAuditLog({
    classId,
    date: dateStr,
    action: 'remove_holiday',
    previousValue: existing.name,
    newValue: 'Working Day',
    note:
      restoredEntriesCount > 0
        ? `Restored working day with ${restoredEntriesCount} preserved student entries.`
        : 'Restored working day.',
  });
  dispatchAttendanceUpdatedEvent();
  return true;
}

// =====================================================================
// TWO-SESSION ATTENDANCE WRITES (WITH DUPLICATE PREVENTION & AUDIT)
// =====================================================================

function upsertCanonicalClassDateSessions(
  classId: string,
  dateStr: string,
  updater: (
    recordsMap: Record<string, SessionAttendanceCode>,
    sessionsMap: Record<string, StudentDailySessionStatus>
  ) => void,
  notes?: string
): AttendanceRecord {
  const all = StorageService.getAttendance();
  const matchingClassRecords = all.filter(
    (rec) => rec.date === dateStr && matchesClassId(rec.classId, classId)
  );

  // Merge any legacy/duplicate rows for this (classId, date) into one canonical record
  const mergedRecords: Record<string, SessionAttendanceCode> = {};
  const mergedSessions: Record<string, StudentDailySessionStatus> = {};

  matchingClassRecords.forEach((rec) => {
    if (rec.records) {
      Object.entries(rec.records).forEach(([sid, val]) => {
        const code = normalizeSessionCode(val);
        if (code) {
          mergedRecords[sid] = code;
          if (!mergedSessions[sid]) {
            mergedSessions[sid] = { morning: code, afterBreak: code, updatedAt: rec.updatedAt };
          }
        }
      });
    }
    if (rec.studentId && rec.status) {
      const code = normalizeSessionCode(rec.status);
      if (code) {
        mergedRecords[rec.studentId] = code;
        if (!mergedSessions[rec.studentId]) {
          mergedSessions[rec.studentId] = {
            morning: code,
            afterBreak: code,
            updatedAt: rec.updatedAt,
          };
        }
      }
    }
    if (rec.sessions) {
      Object.entries(rec.sessions).forEach(([sid, s]) => {
        const morning = normalizeSessionCode(s?.morning);
        const afterBreak = normalizeSessionCode(s?.afterBreak);
        if (morning || afterBreak) {
          mergedSessions[sid] = {
            morning,
            afterBreak,
            updatedAt: s?.updatedAt || rec.updatedAt,
          };
          const daily = deriveDailySummaryCode(morning, afterBreak);
          if (daily) mergedRecords[sid] = daily;
        } else {
          delete mergedSessions[sid];
          delete mergedRecords[sid];
        }
      });
    }
  });

  updater(mergedRecords, mergedSessions);

  const nowIso = new Date().toISOString();
  const canonicalRecord: AttendanceRecord = {
    id: `att-${classId}-${dateStr}`,
    classId,
    date: dateStr,
    records: mergedRecords,
    sessions: mergedSessions,
    notes: notes || matchingClassRecords[0]?.notes,
    updatedAt: nowIso,
  };

  // Deduplicate storage rows for (classId, date)
  const remaining = all.filter(
    (rec) => !(rec.date === dateStr && matchesClassId(rec.classId, classId))
  );
  remaining.push(canonicalRecord);

  // Persist via StorageService internal key or saveAttendanceRecord
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('gps_chambai_attendance', JSON.stringify(remaining));
    }
  } catch {
    // fallback if StorageService uses mock/memory
  }
  // Ensure StorageService listeners & fallback paths stay synced
  if (remaining.length === 1 && StorageService.getAttendance().length === 0) {
    StorageService.saveAttendanceRecord(canonicalRecord);
  } else {
    dispatchAttendanceUpdatedEvent();
  }

  return canonicalRecord;
}

export function cycleNextAttendanceCode(cell: DayCellDisplayInfo): SessionAttendanceCode {
  if (cell.variant === 'full_p') return 'A';
  if (cell.variant === 'full_a') return 'L';
  if (cell.variant === 'full_l') return 'P';
  // Unmarked or mixed -> start cleanly at P (2 Present sessions)
  return 'P';
}

export function cycleStudentDayAttendance(
  classId: string,
  dateStr: string,
  student: Pick<Student, 'id' | 'name'>,
  attendanceRecords?: AttendanceRecord[]
): { ok: boolean; error?: string; appliedCode?: SessionAttendanceCode; record?: AttendanceRecord } {
  const blockCheck = isDateBlockedForMarking(classId, dateStr);
  if (blockCheck.blocked) {
    return { ok: false, error: blockCheck.reason };
  }
  const sourceRecords = attendanceRecords || StorageService.getAttendance();
  const prev = getStudentDateSessions(sourceRecords, classId, dateStr, student.id);
  const nextCode = cycleNextAttendanceCode(getDayCellDisplay(prev));
  const res = markStudentFullDay(classId, dateStr, student, nextCode);
  return {
    ...res,
    appliedCode: res.ok ? nextCode : undefined,
  };
}

export function isDateBlockedForMarking(classId: string, dateStr: string): {
  blocked: boolean;
  reason?: string;
} {
  if (isSundayDate(dateStr)) {
    return { blocked: true, reason: 'Sunday — Attendance marking is disabled.' };
  }
  const holiday = getHolidayForClassDate(classId, dateStr);
  if (holiday) {
    return {
      blocked: true,
      reason: `Holiday (${holiday.name}) — Restore as Working Day first to edit.`,
    };
  }
  return { blocked: false };
}

export function markStudentFullDay(
  classId: string,
  dateStr: string,
  student: Pick<Student, 'id' | 'name'>,
  code: SessionAttendanceCode | null
): { ok: boolean; error?: string; record?: AttendanceRecord } {
  const blockCheck = isDateBlockedForMarking(classId, dateStr);
  if (blockCheck.blocked) {
    return { ok: false, error: blockCheck.reason };
  }

  const prev = getStudentDateSessions(StorageService.getAttendance(), classId, dateStr, student.id);
  const prevStr = prev.morning || prev.afterBreak ? `${prev.morning || '·'}/${prev.afterBreak || '·'}` : 'Unmarked';
  const nowIso = new Date().toISOString();

  const record = upsertCanonicalClassDateSessions(classId, dateStr, (recordsMap, sessionsMap) => {
    if (code === null) {
      delete recordsMap[student.id];
      delete sessionsMap[student.id];
    } else {
      recordsMap[student.id] = code;
      sessionsMap[student.id] = {
        morning: code,
        afterBreak: code,
        updatedAt: nowIso,
      };
    }
  });

  appendAuditLog({
    classId,
    date: dateStr,
    studentId: student.id,
    studentName: student.name,
    action: code === null ? 'clear_day' : 'mark_full_day',
    previousValue: prevStr,
    newValue: code === null ? 'Unmarked' : `${code}/${code}`,
  });

  return { ok: true, record };
}

export function updateStudentSession(
  classId: string,
  dateStr: string,
  student: Pick<Student, 'id' | 'name'>,
  session: AttendanceSessionType,
  code: SessionAttendanceCode | null
): { ok: boolean; error?: string; record?: AttendanceRecord } {
  const blockCheck = isDateBlockedForMarking(classId, dateStr);
  if (blockCheck.blocked) {
    return { ok: false, error: blockCheck.reason };
  }

  const prev = getStudentDateSessions(StorageService.getAttendance(), classId, dateStr, student.id);
  const prevStr = prev.morning || prev.afterBreak ? `${prev.morning || '·'}/${prev.afterBreak || '·'}` : 'Unmarked';
  const nowIso = new Date().toISOString();

  let newMorning = prev.morning;
  let newAfterBreak = prev.afterBreak;
  if (session === 'morning') {
    newMorning = code === null ? undefined : code;
  } else {
    newAfterBreak = code === null ? undefined : code;
  }

  const record = upsertCanonicalClassDateSessions(classId, dateStr, (recordsMap, sessionsMap) => {
    if (!newMorning && !newAfterBreak) {
      delete recordsMap[student.id];
      delete sessionsMap[student.id];
    } else {
      sessionsMap[student.id] = {
        morning: newMorning,
        afterBreak: newAfterBreak,
        updatedAt: nowIso,
      };
      const summary = deriveDailySummaryCode(newMorning, newAfterBreak);
      if (summary) recordsMap[student.id] = summary;
      else delete recordsMap[student.id];
    }
  });

  const newStr =
    newMorning || newAfterBreak ? `${newMorning || '·'}/${newAfterBreak || '·'}` : 'Unmarked';

  appendAuditLog({
    classId,
    date: dateStr,
    studentId: student.id,
    studentName: student.name,
    action: 'edit_session',
    previousValue: prevStr,
    newValue: newStr,
    note: `Updated ${session === 'morning' ? 'Morning Session' : 'After-Break Session'}`,
  });

  return { ok: true, record };
}

export function markClassDateAllPresent(
  classId: string,
  dateStr: string,
  students: Student[]
): { ok: boolean; error?: string; record?: AttendanceRecord } {
  const blockCheck = isDateBlockedForMarking(classId, dateStr);
  if (blockCheck.blocked) {
    return { ok: false, error: blockCheck.reason };
  }

  const nowIso = new Date().toISOString();
  const record = upsertCanonicalClassDateSessions(classId, dateStr, (recordsMap, sessionsMap) => {
    students.forEach((st) => {
      recordsMap[st.id] = 'P';
      sessionsMap[st.id] = {
        morning: 'P',
        afterBreak: 'P',
        updatedAt: nowIso,
      };
    });
  });

  appendAuditLog({
    classId,
    date: dateStr,
    action: 'mark_all_present',
    newValue: `P/P (${students.length} students)`,
    note: `Marked all ${students.length} enrolled students Present (Morning & After-Break).`,
  });

  return { ok: true, record };
}

export function markStudentQrPresent(
  student: Student,
  dateStr: string,
  note?: string
): { ok: boolean; error?: string; alreadyMarked: boolean; record?: AttendanceRecord } {
  const blockCheck = isDateBlockedForMarking(student.classId, dateStr);
  if (blockCheck.blocked) {
    return { ok: false, error: blockCheck.reason, alreadyMarked: false };
  }

  const prev = getStudentDateSessions(
    StorageService.getAttendance(),
    student.classId,
    dateStr,
    student.id
  );
  const alreadyMarked = prev.morning === 'P' && prev.afterBreak === 'P';

  const nowIso = new Date().toISOString();
  const record = upsertCanonicalClassDateSessions(
    student.classId,
    dateStr,
    (recordsMap, sessionsMap) => {
      recordsMap[student.id] = 'P';
      sessionsMap[student.id] = {
        morning: 'P',
        afterBreak: 'P',
        updatedAt: nowIso,
      };
    },
    note
  );

  if (!alreadyMarked) {
    appendAuditLog({
      classId: student.classId,
      date: dateStr,
      studentId: student.id,
      studentName: student.name,
      action: 'qr_scan',
      previousValue:
        prev.morning || prev.afterBreak ? `${prev.morning || '·'}/${prev.afterBreak || '·'}` : 'Unmarked',
      newValue: 'P/P',
      note: note || 'QR Attendance scan',
    });
  }

  return { ok: true, alreadyMarked, record };
}

// =====================================================================
// SORTING & PERMANENT ROLL NO. DERIVATION (ADMISSION NO. ASCENDING)
// =====================================================================

function parseNumericPart(val: string): number | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  const m = /(\d+)/.exec(trimmed);
  if (m && trimmed.replace(/\d+/g, '').trim() === '') {
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function compareAdmissionNoAsc(a: Student, b: Student): number {
  const admA = String(a.admissionNo || '').trim();
  const admB = String(b.admissionNo || '').trim();

  if (!admA && !admB) {
    const rollA = parseNumericPart(String(a.rollNo || ''));
    const rollB = parseNumericPart(String(b.rollNo || ''));
    if (rollA !== null && rollB !== null && rollA !== rollB) return rollA - rollB;
    const nameCmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    return nameCmp !== 0 ? nameCmp : String(a.id).localeCompare(String(b.id));
  }
  if (!admA) return 1;
  if (!admB) return -1;

  const numA = parseNumericPart(admA);
  const numB = parseNumericPart(admB);
  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }

  const cmp = admA.localeCompare(admB, undefined, { numeric: true, sensitivity: 'base' });
  if (cmp !== 0) return cmp;
  const nameCmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  return nameCmp !== 0 ? nameCmp : String(a.id).localeCompare(String(b.id));
}

export function compareKgRollNoAsc(a: Student, b: Student): number {
  const rawA = String(a.rollNo || '').trim();
  const rawB = String(b.rollNo || '').trim();
  const numA = parseNumericPart(rawA);
  const numB = parseNumericPart(rawB);

  if (numA !== null && numB !== null && numA !== numB) {
    return numA - numB;
  }
  if (numA !== null && numB === null) return -1;
  if (numA === null && numB !== null) return 1;

  if (rawA && rawB) {
    const cmp = rawA.localeCompare(rawB, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
  } else if (rawA && !rawB) {
    return -1;
  } else if (!rawA && rawB) {
    return 1;
  }

  return compareAdmissionNoAsc(a, b);
}

/**
 * Class-aware Roll No. derivation & ordering:
 * - KG (c-kachi, EXCLUDING Nursery): preserves existing actual student.rollNo and sorts numerically ascending by Roll No.
 * - Nursery (c-nursery) & Classes 1–5 + Dynamic classes: sorts numerically ascending by Admission No. and assigns sequential Roll Nos 1..N.
 */
export function buildRegisterStudentRows(
  students: Student[],
  classId?: string
): RegisterStudentRow[] {
  const kgMode =
    isKgClassId(classId) ||
    (!classId && students.length > 0 && students.every((s) => isKgClassId(s.classId)));

  if (kgMode) {
    const sortedKg = [...students].sort(compareKgRollNoAsc);
    let maxNumericRoll = 0;
    sortedKg.forEach((st) => {
      const parsed = parseNumericPart(String(st.rollNo || ''));
      if (parsed !== null && parsed > 0 && parsed > maxNumericRoll) {
        maxNumericRoll = parsed;
      }
    });

    let fallbackCounter = maxNumericRoll + 1;
    return sortedKg.map((student) => {
      const rawRoll = String(student.rollNo || '').trim();
      const parsed = parseNumericPart(rawRoll);
      const computedRollNo =
        parsed !== null && parsed > 0 ? parsed : fallbackCounter++;
      return {
        student,
        computedRollNo,
        displayRollNo: rawRoll || String(computedRollNo),
        admissionNo: String(student.admissionNo || '').trim(),
      };
    });
  }

  const sortedByAdmission = [...students].sort(compareAdmissionNoAsc);
  return sortedByAdmission.map((student, idx) => ({
    student,
    computedRollNo: idx + 1,
    displayRollNo: String(idx + 1),
    admissionNo: String(student.admissionNo || '').trim(),
  }));
}

function getAdmissionTimestamp(st: Student): number {
  const dateStr = String(st.admissionDate || st.createdAt || '').trim();
  if (!dateStr) return 0;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (isoMatch) {
    return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }
  const ts = Date.parse(dateStr);
  return Number.isNaN(ts) ? 0 : ts;
}

export function sortRegisterRows(
  rows: RegisterStudentRow[],
  sortBy: AttendanceRegisterSortOption
): RegisterStudentRow[] {
  const copy = [...rows];
  switch (sortBy) {
    case 'roll_no':
      return copy.sort((a, b) => {
        if (a.computedRollNo !== b.computedRollNo) {
          return a.computedRollNo - b.computedRollNo;
        }
        return compareKgRollNoAsc(a.student, b.student);
      });
    case 'admission_no':
      return copy.sort((a, b) => compareAdmissionNoAsc(a.student, b.student));
    case 'name':
      return copy.sort((a, b) => {
        const cmp = a.student.name.localeCompare(b.student.name, undefined, {
          sensitivity: 'base',
        });
        return cmp !== 0 ? cmp : compareAdmissionNoAsc(a.student, b.student);
      });
    case 'date_of_admission':
      return copy.sort((a, b) => {
        const ta = getAdmissionTimestamp(a.student);
        const tb = getAdmissionTimestamp(b.student);
        if (ta !== tb) {
          if (ta === 0) return 1;
          if (tb === 0) return -1;
          return ta - tb;
        }
        return compareAdmissionNoAsc(a.student, b.student);
      });
    case 'new_admit':
      return copy.sort((a, b) => {
        const ta = getAdmissionTimestamp(a.student);
        const tb = getAdmissionTimestamp(b.student);
        if (ta !== tb) return tb - ta;
        return compareAdmissionNoAsc(b.student, a.student);
      });
    default:
      return copy.sort((a, b) => compareAdmissionNoAsc(a.student, b.student));
  }
}

// =====================================================================
// HISTORICAL ENROLLMENT & SESSION TIMING HELPERS (PART 2 & 3)
// =====================================================================

export function normalizeIsoDateOnly(raw?: string | null): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

function isExitedStatusString(status?: string, isArchived?: boolean): boolean {
  if (isArchived) return true;
  const st = String(status || 'Active').toLowerCase().trim();
  if (!st || st === 'active' || st === 'enrolled' || st === 'present') return false;
  return (
    st.includes('archiv') ||
    st.includes('struck') ||
    st.includes('certificate') ||
    st.includes('transfer') ||
    st.includes('withdraw') ||
    st.includes('left') ||
    st.includes('inactive')
  );
}

/**
 * Determines whether a student was actively enrolled in `classId` on `dateStr` (YYYY-MM-DD).
 * Accurately handles mid-month admissions, transfers, struck-off students, and classHistory.
 */
export function wasStudentEnrolledInClassOnDate(
  st: Student,
  classId: string,
  dateStr: string
): boolean {
  const targetDate = normalizeIsoDateOnly(dateStr);
  if (!targetDate) return matchesClassId(st.classId, classId);

  const admDate = normalizeIsoDateOnly(st.admissionDate || st.createdAt);
  if (admDate && admDate > targetDate) {
    return false;
  }

  // Exit / Struck-Off / Transfer date evaluation
  const explicitExitDate = normalizeIsoDateOnly(st.struckOffDate || st.archivedAt);
  const reAdmitDate = normalizeIsoDateOnly(st.reAdmissionDate);

  if (explicitExitDate && explicitExitDate <= targetDate) {
    // Only still enrolled if re-admitted on/after struckOffDate and on/before targetDate
    if (!(reAdmitDate && reAdmitDate >= explicitExitDate && reAdmitDate <= targetDate)) {
      return false;
    }
  } else if (!explicitExitDate && isExitedStatusString(st.status, st.isArchived)) {
    // Archived/struck-off without an explicit date: exclude unless re-admitted before targetDate
    const fallbackExit = normalizeIsoDateOnly(st.updatedAt);
    if (!fallbackExit || fallbackExit <= targetDate) {
      return false;
    }
  }

  // Check explicit classHistory timeline if recorded
  if (Array.isArray(st.classHistory) && st.classHistory.length > 0) {
    const matchedHistory = st.classHistory.filter((h) => {
      const from = normalizeIsoDateOnly(h.fromDate);
      const to = normalizeIsoDateOnly(h.toDate);
      if (from && from > targetDate) return false;
      if (to && to < targetDate) return false;
      return true;
    });
    if (matchedHistory.length > 0) {
      return matchedHistory.some((h) => matchesClassId(h.classId, classId));
    }
  }

  return matchesClassId(st.classId, classId);
}

/**
 * Loads every student who belonged to `classId` at any point during (year, month)
 * — including active class students plus students transferred/struck off mid-month.
 */
export function getStudentsForRegisterMonth(
  allStudents: Student[],
  classId: string,
  year: number,
  month: number
): Student[] {
  const daysInMonth = getDaysInMonth(year, month);
  const monthStart = formatDateStr(year, month, 1);
  const monthEnd = formatDateStr(year, month, daysInMonth);

  return allStudents.filter((st) => {
    const inClassNow = matchesClassId(st.classId, classId);
    const inClassHistory =
      Array.isArray(st.classHistory) &&
      st.classHistory.some((h) => matchesClassId(h.classId, classId));

    if (!inClassNow && !inClassHistory) return false;

    // If student has exit/admission boundaries, check if enrolled on at least 1 day in this month
    const admDate = normalizeIsoDateOnly(st.admissionDate || st.createdAt);
    if (admDate && admDate > monthEnd) return false;

    if (wasStudentEnrolledInClassOnDate(st, classId, monthStart)) return true;
    if (wasStudentEnrolledInClassOnDate(st, classId, monthEnd)) return true;

    for (let d = 1; d <= daysInMonth; d++) {
      if (wasStudentEnrolledInClassOnDate(st, classId, formatDateStr(year, month, d))) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Resolves the active Academic Session start date (KP Government Primary Session starts April 1).
 */
export function resolveAcademicSessionStartDate(
  year: number,
  month: number,
  overrideStartDate?: string
): string {
  const cleanOverride = normalizeIsoDateOnly(overrideStartDate);
  const monthEnd = formatDateStr(year, month, getDaysInMonth(year, month));
  if (cleanOverride && cleanOverride <= monthEnd) {
    return cleanOverride;
  }
  const sessionStartYear = month >= 4 ? year : year - 1;
  return `${sessionStartYear}-04-01`;
}

/**
 * Counts cumulative working days from `sessionStartDate` through `monthEndDate`,
 * strictly excluding Sundays and non-Sunday holidays, never counting future months,
 * and never double-counting holidays on Sundays.
 */
export function computeCumulativeSessionWorkingDays(params: {
  classId: string;
  sessionStartDate: string;
  throughYear: number;
  throughMonth: number;
  allHolidays: AttendanceHolidayEntry[];
}): number {
  const { classId, sessionStartDate, throughYear, throughMonth, allHolidays } = params;
  const startClean = normalizeIsoDateOnly(sessionStartDate);
  if (!startClean) return 0;

  const endDate = formatDateStr(throughYear, throughMonth, getDaysInMonth(throughYear, throughMonth));
  if (startClean > endDate) return 0;

  const holidayDateSet = new Set<string>();
  allHolidays.forEach((h) => {
    if (matchesClassId(h.classId, classId) && h.date >= startClean && h.date <= endDate) {
      holidayDateSet.add(h.date);
    }
  });

  const [sy, sm, sd] = startClean.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const endObj = new Date(throughYear, throughMonth - 1, getDaysInMonth(throughYear, throughMonth));

  let workingDays = 0;
  while (cursor <= endObj) {
    const dow = cursor.getDay();
    if (dow !== 0) {
      const ds = formatDateStr(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate());
      if (!holidayDateSet.has(ds)) {
        workingDays += 1;
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return workingDays;
}

// =====================================================================
// EXACT CLASS MONTHLY REGISTER CALCULATOR
// =====================================================================

export function computeClassMonthlySummary(params: {
  classId: string;
  year: number;
  month: number;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  holidays?: AttendanceHolidayEntry[];
  allHolidays?: AttendanceHolidayEntry[];
  sessionStartDate?: string;
}): ClassMonthlyRegisterSummary {
  const { classId, year, month, students, attendanceRecords } = params;
  const monthKey = formatMonthKey(year, month);
  const calendarDays = getCalendarDaysForMonth(year, month);
  const totalCalendarDays = calendarDays.length;
  const monthStartDate = formatDateStr(year, month, 1);
  const monthEndDate = formatDateStr(year, month, totalCalendarDays);

  const allHolidaysResolved = params.allHolidays || getAllHolidays();
  const classMonthHolidays =
    params.holidays ||
    allHolidaysResolved.filter(
      (h) => matchesClassId(h.classId, classId) && h.date.startsWith(monthKey)
    );

  const holidayMap = new Map<string, AttendanceHolidayEntry>();
  classMonthHolidays.forEach((h) => {
    holidayMap.set(h.date, h);
  });

  let totalSundays = 0;
  let totalHolidays = 0; // Other Declared Holidays (non-Sunday)
  let totalWorkingDays = 0;

  const dayTotals: Record<string, DayColumnSummary> = {};

  calendarDays.forEach((dayMeta) => {
    const hol = holidayMap.get(dayMeta.dateStr) || null;
    if (dayMeta.isSunday) {
      totalSundays += 1;
    } else if (hol) {
      totalHolidays += 1;
    }

    const isWorkingDay = !dayMeta.isSunday && !hol;
    if (isWorkingDay) {
      totalWorkingDays += 1;
    }

    dayTotals[dayMeta.dateStr] = {
      dateStr: dayMeta.dateStr,
      isSunday: dayMeta.isSunday,
      holiday: hol,
      isWorkingDay,
      presentSessions: 0,
      absentSessions: 0,
      leaveSessions: 0,
    };
  });

  const uniqueOffDaysCount = totalCalendarDays - totalWorkingDays;

  // Deduplicate student list by ID cleanly
  const uniqueStudentsMap = new Map<string, Student>();
  students.forEach((st) => {
    if (st && st.id) uniqueStudentsMap.set(st.id, st);
  });
  const registerStudents = Array.from(uniqueStudentsMap.values());

  // Box 1 & Box 2: Beginning & End of Month Headcounts
  let studentsAtBeginningOfMonth = 0;
  let studentsAtEndOfMonth = 0;
  registerStudents.forEach((st) => {
    if (wasStudentEnrolledInClassOnDate(st, classId, monthStartDate)) {
      studentsAtBeginningOfMonth += 1;
    }
    if (wasStudentEnrolledInClassOnDate(st, classId, monthEndDate)) {
      studentsAtEndOfMonth += 1;
    }
  });

  // Compute previous month present sessions automatically for reference column
  const prevMonthKey = getPreviousMonthKey(year, month);
  const { year: prevY, month: prevM } = parseYearMonth(prevMonthKey);
  const prevDays = getCalendarDaysForMonth(prevY, prevM);
  const prevHolidays = allHolidaysResolved.filter(
    (h) => matchesClassId(h.classId, classId) && h.date.startsWith(prevMonthKey)
  );
  const prevHolidaySet = new Set(prevHolidays.map((h) => h.date));

  let totalPossibleSessions = 0;
  let totalPresentSessions = 0;
  let totalAbsentSessions = 0;
  let totalLeaveSessions = 0;
  let totalPresentStudentDays = 0;

  // Dynamic working-day possible sessions: Sum(Active Students on each Working Day x 2)
  calendarDays.forEach((dayMeta) => {
    if (!dayTotals[dayMeta.dateStr]?.isWorkingDay) return;
    let activeCountOnDay = 0;
    registerStudents.forEach((st) => {
      if (wasStudentEnrolledInClassOnDate(st, classId, dayMeta.dateStr)) {
        activeCountOnDay += 1;
      }
    });
    totalPossibleSessions += activeCountOnDay * 2;
  });

  const studentTotals: Record<string, StudentMonthlySessionTotals> = {};

  registerStudents.forEach((st) => {
    let stPresent = 0;
    let stAbsent = 0;
    let stLeave = 0;
    let stPossible = 0;

    calendarDays.forEach((dayMeta) => {
      const colSummary = dayTotals[dayMeta.dateStr];
      if (!colSummary.isWorkingDay) return;
      if (!wasStudentEnrolledInClassOnDate(st, classId, dayMeta.dateStr)) return;

      stPossible += 2;

      const sess = getStudentDateSessions(attendanceRecords, classId, dayMeta.dateStr, st.id);
      const cell = getDayCellDisplay(sess);

      stPresent += cell.presentSessions;
      stAbsent += cell.absentSessions;
      stLeave += cell.leaveSessions;

      // Student-Day present contribution: P/P = 1.0, single-session P = 0.5, A/L = 0
      if (cell.presentSessions === 2) {
        totalPresentStudentDays += 1;
      } else if (cell.presentSessions === 1) {
        totalPresentStudentDays += 0.5;
      }

      colSummary.presentSessions += cell.presentSessions;
      colSummary.absentSessions += cell.absentSessions;
      colSummary.leaveSessions += cell.leaveSessions;
    });

    let prevPresent = 0;
    prevDays.forEach((pm) => {
      if (pm.isSunday || prevHolidaySet.has(pm.dateStr)) return;
      const sess = getStudentDateSessions(attendanceRecords, classId, pm.dateStr, st.id);
      const cell = getDayCellDisplay(sess);
      prevPresent += cell.presentSessions;
    });

    totalPresentSessions += stPresent;
    totalAbsentSessions += stAbsent;
    totalLeaveSessions += stLeave;

    studentTotals[st.id] = {
      presentSessions: stPresent,
      absentSessions: stAbsent,
      leaveSessions: stLeave,
      possibleSessions: stPossible,
      attendancePercentage:
        stPossible > 0 ? Number(((stPresent / stPossible) * 100).toFixed(2)) : 0,
      previousMonthPresentSessions: prevPresent,
    };
  });

  const totalEnrolledStudents = studentsAtEndOfMonth;
  const totalMarkedSessions = totalPresentSessions + totalAbsentSessions + totalLeaveSessions;
  const totalUnmarkedSessions = Math.max(0, totalPossibleSessions - totalMarkedSessions);

  // Average Present Sessions per Enrolled Student (baseline for KG check: 1816 / 39 = 46.56)
  const avgDenom = studentsAtEndOfMonth > 0 ? studentsAtEndOfMonth : registerStudents.length;
  const averagePresentSessionsPerStudent =
    avgDenom > 0 ? Number((totalPresentSessions / avgDenom).toFixed(2)) : 0;

  const attendancePercentage =
    totalPossibleSessions > 0
      ? Number(((totalPresentSessions / totalPossibleSessions) * 100).toFixed(2))
      : 0;

  const absencePercentage =
    totalPossibleSessions > 0
      ? Number(((totalAbsentSessions / totalPossibleSessions) * 100).toFixed(2))
      : 0;

  const leavePercentage =
    totalPossibleSessions > 0
      ? Number(((totalLeaveSessions / totalPossibleSessions) * 100).toFixed(2))
      : 0;

  // Part 2 Six Official Bottom Summary Boxes
  const settingsSessionStart =
    params.sessionStartDate ||
    (typeof localStorage !== 'undefined' ? StorageService.getSettings()?.sessionStartDate : undefined);
  const resolvedSessionStart = resolveAcademicSessionStartDate(year, month, settingsSessionStart);

  const totalAttendanceDuringMonth = studentsAtBeginningOfMonth * totalWorkingDays;
  const dailyAverageAttendance =
    totalWorkingDays > 0
      ? Number((totalPresentStudentDays / totalWorkingDays).toFixed(2))
      : 0;
  const schoolTimingDuringMonth = totalWorkingDays;
  const totalSchoolTimingFromSessionStart = computeCumulativeSessionWorkingDays({
    classId,
    sessionStartDate: resolvedSessionStart,
    throughYear: year,
    throughMonth: month,
    allHolidays: allHolidaysResolved,
  });

  return {
    classId,
    monthKey,
    year,
    month,
    totalCalendarDays,
    totalSundays,
    totalHolidays,
    uniqueOffDaysCount,
    totalWorkingDays,
    totalEnrolledStudents,
    totalPossibleSessions,
    totalPresentSessions,
    totalAbsentSessions,
    totalLeaveSessions,
    totalMarkedSessions,
    totalUnmarkedSessions,
    averagePresentSessionsPerStudent,
    attendancePercentage,
    absencePercentage,
    leavePercentage,
    studentsAtBeginningOfMonth,
    studentsAtEndOfMonth,
    totalAttendanceDuringMonth,
    totalPresentStudentDays,
    dailyAverageAttendance,
    schoolTimingDuringMonth,
    totalSchoolTimingFromSessionStart,
    sessionStartDate: resolvedSessionStart,
    studentTotals,
    dayTotals,
  };
}

/**
 * Live student attendance count helper for Dashboard ("Today Students Attendance" card).
 * Reads two-session attendance records if available, falling back cleanly to legacy records.
 */
export function computeTodayStudentsCounts(
  activeStudents: Student[],
  attendanceRecords: AttendanceRecord[],
  todayIso: string
): { present: number; absent: number; leave: number } {
  let present = 0;
  let absent = 0;
  let leave = 0;

  activeStudents.forEach((st) => {
    const sess = getStudentDateSessions(attendanceRecords, st.classId, todayIso, st.id);
    const code = deriveDailySummaryCode(sess.morning, sess.afterBreak);
    if (code === 'P') present += 1;
    else if (code === 'A') absent += 1;
    else if (code === 'L') leave += 1;
  });

  return { present, absent, leave };
}
