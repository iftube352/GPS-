import { ExamResult, Student } from '../types';
import { StorageService } from './storage';
import { deriveDailySummaryCode, normalizeSessionCode } from './attendanceRegisterService';
import { DateFormatter } from '../utils/dateFormatter';

export interface MonthlyAttendanceBreakdown {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g., Oct 2026
  totalDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  lateDays: number;
  percentage: number;
}

export interface AcademicYearAttendanceBreakdown {
  academicYear: string; // e.g. 2026-2027
  totalDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  percentage: number;
}

export interface StudentAttendanceSummary {
  studentId: string;
  hasRecords: boolean;
  totalSchoolDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  lateDays: number;
  attendancePercentage: number | null;
  monthlySummary: MonthlyAttendanceBreakdown[];
  academicYearSummary: AcademicYearAttendanceBreakdown[];
  lastMarkedDate: string | null;
}

export interface NormalizedSubjectMark {
  subjectName: string;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
}

export interface NormalizedSemesterExamRecord {
  id: string;
  semesterKey: 'semester1' | 'semester2' | 'other';
  examLabel: string;
  examDate: string;
  academicYear: string;
  classId: string;
  rollNo: string;
  subjects: NormalizedSubjectMark[];
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  resultStatus: 'Pass' | 'Fail';
  positionInClass: string;
  teacherRemarks: string;
}

export interface StudentExaminationSummary {
  studentId: string;
  hasAnyRecords: boolean;
  semester1: NormalizedSemesterExamRecord | null;
  semester2: NormalizedSemesterExamRecord | null;
  semester1History: NormalizedSemesterExamRecord[];
  semester2History: NormalizedSemesterExamRecord[];
  otherHistory: NormalizedSemesterExamRecord[];
  overallPerformance: {
    hasData: boolean;
    semestersCount: number;
    totalObtained: number;
    totalMax: number;
    percentage: number;
    grade: string;
    resultStatus: 'Pass' | 'Fail';
    positionLabel: string;
  } | null;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function getAcademicYearForDate(dateStr: string): string {
  const [y, m] = dateStr.split('-').map(Number);
  if (!y || !m) return StorageService.getSettings().academicYear || '2026-2027';
  // KP School academic year runs April to March
  if (m >= 4) {
    return `${y}-${y + 1}`;
  }
  return `${y - 1}-${y}`;
}

/**
 * Exact existing application grading rule (reused from ResultsSubmodule.tsx).
 * Never invents a different grading formula.
 */
export function computeExistingAppGrade(percentage: number): string {
  if (percentage >= 85) return 'A+';
  if (percentage >= 75) return 'A';
  if (percentage >= 65) return 'B';
  if (percentage >= 50) return 'C';
  return 'F';
}

/**
 * Exact passing check using StorageService.getSettings().passingPercentage (default 40%).
 */
export function computeExistingPassStatus(
  percentage: number,
  explicitIsPassed?: boolean
): 'Pass' | 'Fail' {
  if (typeof explicitIsPassed === 'boolean') {
    return explicitIsPassed ? 'Pass' : 'Fail';
  }
  const passThreshold = StorageService.getSettings().passingPercentage || 40;
  return percentage >= passThreshold ? 'Pass' : 'Fail';
}

/**
 * Retrieves real attendance figures for a specific Student ID directly from the Attendance Module.
 * Never fabricates or duplicates attendance entries.
 */
export function getStudentAttendanceSummary(studentId: string): StudentAttendanceSummary {
  const allAttendance = StorageService.getAttendance();
  // Deduplicate by date so a student isn't double-counted on the same date across formats
  const byDate = new Map<string, 'P' | 'A' | 'L' | 'LATE'>();

  allAttendance.forEach((rec) => {
    const dateKey = String(rec.date || '').trim();
    if (!dateKey) return;

    let statusCode: 'P' | 'A' | 'L' | 'LATE' | null = null;
    if (rec.sessions && Object.prototype.hasOwnProperty.call(rec.sessions, studentId)) {
      const s = rec.sessions[studentId];
      const derived = deriveDailySummaryCode(
        normalizeSessionCode(s?.morning),
        normalizeSessionCode(s?.afterBreak)
      );
      if (derived) statusCode = derived;
    } else if (rec.records && Object.prototype.hasOwnProperty.call(rec.records, studentId)) {
      const raw = String(rec.records[studentId] || '').toUpperCase().trim();
      if (raw === 'P' || raw === 'PRESENT') statusCode = 'P';
      else if (raw === 'A' || raw === 'ABSENT') statusCode = 'A';
      else if (raw === 'L' || raw === 'LEAVE') statusCode = 'L';
      else if (raw === 'LATE') statusCode = 'LATE';
    } else if (rec.studentId === studentId && rec.status) {
      const raw = String(rec.status).toUpperCase().trim();
      if (raw === 'PRESENT' || raw === 'P') statusCode = 'P';
      else if (raw === 'ABSENT' || raw === 'A') statusCode = 'A';
      else if (raw === 'LEAVE' || raw === 'L') statusCode = 'L';
      else if (raw === 'LATE') statusCode = 'LATE';
    }

    if (statusCode) {
      byDate.set(dateKey, statusCode);
    }
  });

  if (byDate.size === 0) {
    return {
      studentId,
      hasRecords: false,
      totalSchoolDays: 0,
      presentDays: 0,
      absentDays: 0,
      leaveDays: 0,
      lateDays: 0,
      attendancePercentage: null,
      monthlySummary: [],
      academicYearSummary: [],
      lastMarkedDate: null,
    };
  }

  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let lateDays = 0;

  const monthlyMap = new Map<
    string,
    { total: number; present: number; absent: number; leave: number; late: number }
  >();
  const yearMap = new Map<
    string,
    { total: number; present: number; absent: number; leave: number }
  >();

  const sortedDates = Array.from(byDate.keys()).sort();

  sortedDates.forEach((dateStr) => {
    const code = byDate.get(dateStr)!;
    const isPresent = code === 'P' || code === 'LATE';
    const isAbsent = code === 'A';
    const isLeave = code === 'L';
    const isLate = code === 'LATE';

    if (isPresent) presentDays += 1;
    if (isAbsent) absentDays += 1;
    if (isLeave) leaveDays += 1;
    if (isLate) lateDays += 1;

    const monthKey = dateStr.slice(0, 7);
    const mEntry = monthlyMap.get(monthKey) || {
      total: 0,
      present: 0,
      absent: 0,
      leave: 0,
      late: 0,
    };
    mEntry.total += 1;
    if (isPresent) mEntry.present += 1;
    if (isAbsent) mEntry.absent += 1;
    if (isLeave) mEntry.leave += 1;
    if (isLate) mEntry.late += 1;
    monthlyMap.set(monthKey, mEntry);

    const ayKey = getAcademicYearForDate(dateStr);
    const yEntry = yearMap.get(ayKey) || { total: 0, present: 0, absent: 0, leave: 0 };
    yEntry.total += 1;
    if (isPresent) yEntry.present += 1;
    if (isAbsent) yEntry.absent += 1;
    if (isLeave) yEntry.leave += 1;
    yearMap.set(ayKey, yEntry);
  });

  const totalSchoolDays = byDate.size;
  const attendancePercentage = Number(((presentDays / totalSchoolDays) * 100).toFixed(1));

  const monthlySummary: MonthlyAttendanceBreakdown[] = Array.from(monthlyMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([monthKey, m]) => ({
      monthKey,
      monthLabel: formatMonthLabel(monthKey),
      totalDays: m.total,
      presentDays: m.present,
      absentDays: m.absent,
      leaveDays: m.leave,
      lateDays: m.late,
      percentage: m.total > 0 ? Number(((m.present / m.total) * 100).toFixed(1)) : 0,
    }));

  const academicYearSummary: AcademicYearAttendanceBreakdown[] = Array.from(yearMap.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([academicYear, y]) => ({
      academicYear,
      totalDays: y.total,
      presentDays: y.present,
      absentDays: y.absent,
      leaveDays: y.leave,
      percentage: y.total > 0 ? Number(((y.present / y.total) * 100).toFixed(1)) : 0,
    }));

  return {
    studentId,
    hasRecords: true,
    totalSchoolDays,
    presentDays,
    absentDays,
    leaveDays,
    lateDays,
    attendancePercentage,
    monthlySummary,
    academicYearSummary,
    lastMarkedDate: sortedDates[sortedDates.length - 1] || null,
  };
}

function classifySemester(result: ExamResult): 'semester1' | 'semester2' | 'other' {
  const label = `${result.examTerm || ''} ${result.examName || ''}`.toLowerCase();
  if (
    label.includes('2nd') ||
    label.includes('second') ||
    label.includes('semester 2') ||
    label.includes('term 2') ||
    label.includes('annual') ||
    label.includes('final')
  ) {
    return 'semester2';
  }
  if (
    label.includes('1st') ||
    label.includes('first') ||
    label.includes('semester 1') ||
    label.includes('term 1') ||
    label.includes('mid')
  ) {
    return 'semester1';
  }
  return 'other';
}

function normalizeExamRecord(r: ExamResult): NormalizedSemesterExamRecord {
  const rawSubs =
    Array.isArray(r.subjects) && r.subjects.length > 0
      ? r.subjects
      : Array.isArray(r.subjectMarks)
        ? r.subjectMarks
        : [];

  const subjects: NormalizedSubjectMark[] = rawSubs.map((s: any) => {
    const subjectName = String(s.subjectName || s.subject || 'Subject');
    const totalMarks = Number(s.totalMarks ?? s.maxMarks ?? s.total ?? 100) || 100;
    const obtainedMarks = Number(s.obtainedMarks ?? s.obtained ?? 0) || 0;
    const pct = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(1)) : 0;
    return {
      subjectName,
      obtainedMarks,
      totalMarks,
      percentage: pct,
    };
  });

  const computedTotal =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + s.totalMarks, 0)
      : Number(r.totalMarks ?? r.totalMaxMarks ?? 0);
  const computedObtained =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + s.obtainedMarks, 0)
      : Number(r.obtainedMarks ?? r.totalObtainedMarks ?? 0);

  const percentage =
    computedTotal > 0
      ? Number(((computedObtained / computedTotal) * 100).toFixed(1))
      : Number(r.percentage || 0);

  const grade = r.grade || computeExistingAppGrade(percentage);
  const resultStatus = computeExistingPassStatus(percentage, r.isPassed);

  return {
    id: r.id,
    semesterKey: classifySemester(r),
    examLabel: r.examName || r.examTerm || 'Examination Record',
    examDate: r.examDate || '',
    academicYear: r.academicYear || StorageService.getSettings().academicYear || '2026-2027',
    classId: r.classId,
    rollNo: String(r.rollNo || ''),
    subjects,
    obtainedMarks: computedObtained,
    totalMarks: computedTotal,
    percentage,
    grade,
    resultStatus,
    positionInClass: r.positionInClass ? String(r.positionInClass) : '—',
    teacherRemarks: r.remarks || '',
  };
}

/**
 * Retrieves real Semester 1 & Semester 2 examination records for a specific Student ID.
 * Never invents fictional marks or duplicates examination data.
 */
export function getStudentExaminationSummary(studentId: string): StudentExaminationSummary {
  const studentResults = StorageService.getResults()
    .filter((r) => r.studentId === studentId)
    .map(normalizeExamRecord);

  const semester1History = studentResults.filter((r) => r.semesterKey === 'semester1');
  const semester2History = studentResults.filter((r) => r.semesterKey === 'semester2');
  const otherHistory = studentResults.filter((r) => r.semesterKey === 'other');

  const semester1 = semester1History[0] || null;
  const semester2 = semester2History[0] || null;

  const activeSemesters = [semester1, semester2].filter(
    (s): s is NormalizedSemesterExamRecord => Boolean(s)
  );

  let overallPerformance: StudentExaminationSummary['overallPerformance'] = null;
  if (activeSemesters.length > 0) {
    const totalObtained = activeSemesters.reduce((sum, s) => sum + s.obtainedMarks, 0);
    const totalMax = activeSemesters.reduce((sum, s) => sum + s.totalMarks, 0);
    const percentage =
      totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : 0;
    const grade = computeExistingAppGrade(percentage);
    const resultStatus = computeExistingPassStatus(percentage);
    const positionLabel =
      semester2?.positionInClass && semester2.positionInClass !== '—'
        ? semester2.positionInClass
        : semester1?.positionInClass || '—';

    overallPerformance = {
      hasData: true,
      semestersCount: activeSemesters.length,
      totalObtained,
      totalMax,
      percentage,
      grade,
      resultStatus,
      positionLabel,
    };
  }

  return {
    studentId,
    hasAnyRecords: studentResults.length > 0,
    semester1,
    semester2,
    semester1History,
    semester2History,
    otherHistory,
    overallPerformance,
  };
}

/**
 * Helper to convert a YYYY-MM-DD date of birth into English words (for ADM FORM).
 * Example: 2016-04-12 -> "Twelfth April Two Thousand Sixteen"
 */
export function formatDateOfBirthInWordsEn(dob?: string): string {
  if (!dob) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!m) return '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const ordinals = [
    '', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth',
    'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth',
    'Eighteenth', 'Nineteenth', 'Twentieth', 'Twenty-First', 'Twenty-Second', 'Twenty-Third',
    'Twenty-Fourth', 'Twenty-Fifth', 'Twenty-Sixth', 'Twenty-Seventh', 'Twenty-Eighth',
    'Twenty-Ninth', 'Thirtieth', 'Thirty-First',
  ];
  const months = [
    '', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigitWords = (n: number): string => {
    if (n <= 0) return '';
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
  };

  let yearWords = String(year);
  if (year >= 2000 && year <= 2099) {
    const rem = year - 2000;
    yearWords = rem === 0 ? 'Two Thousand' : `Two Thousand ${twoDigitWords(rem)}`;
  } else if (year >= 1900 && year <= 1999) {
    const rem = year - 1900;
    yearWords = rem === 0 ? 'Nineteen Hundred' : `Nineteen ${twoDigitWords(rem)}`;
  }

  if (!ordinals[day] || !months[month]) return '';
  return `${ordinals[day]} ${months[month]} ${yearWords}`;
}

/**
 * Helper to format a YYYY-MM-DD date of birth into Urdu month words (for ADM FORM Urdu mode).
 */
export function formatDateOfBirthInWordsUr(dob?: string): string {
  if (!dob) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
  if (!m) return '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const urMonths = [
    '', 'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
    'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
  ];
  if (!urMonths[month] || day < 1 || day > 31) return '';
  return `${day} ${urMonths[month]} ${year}ء`;
}

/**
 * Formats a stored date using the centralized dd-MMM-yyyy DateFormatter.
 */
export function formatDateDDMMYYYY(dateStr?: string): string {
  if (!dateStr) return '';
  return DateFormatter.format(dateStr, '');
}

/**
 * Extracts 13 digits from a CNIC or B-Form string into an array of 13 single-char strings
 * for authentic segmented box grids (5 + 7 + 1).
 */
export function extract13DigitBoxes(raw?: string): string[] {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 13);
  return Array.from({ length: 13 }, (_, idx) => digits[idx] || '');
}

/**
 * Safely compares two student snapshots and lists changed fields for the revision history log.
 */
export function diffStudentChangedFields(prev: Student, next: Student): string[] {
  const checks: Array<[string, unknown, unknown]> = [
    ['Admission No.', prev.admissionNo, next.admissionNo],
    ['Admission Date', prev.admissionDate, next.admissionDate],
    ['Student Name', prev.name, next.name],
    ['Father Name', prev.fatherName, next.fatherName],
    ['Date of Birth', prev.dob, next.dob],
    ['Gender', prev.gender, next.gender],
    ['B-Form No.', prev.bFormNo, next.bFormNo],
    ['Father CNIC', prev.fatherCnic, next.fatherCnic],
    ['Father Mobile', prev.fatherMobile || prev.mobileNo, next.fatherMobile || next.mobileNo],
    ['Class', prev.classId, next.classId],
    ['Enrollment Type', prev.enrolmentType || prev.admissionCategory, next.enrolmentType || next.admissionCategory],
    ['Roll No.', prev.rollNo, next.rollNo],
    ['Religion', prev.religion, next.religion],
    ['Nation', prev.nation, next.nation],
    ['Father Job', prev.fatherJob, next.fatherJob],
    ['Father Salary', prev.fatherSalary, next.fatherSalary],
    ['Permanent Address', prev.permanentAddress, next.permanentAddress],
    ['Current Address', prev.currentAddress, next.currentAddress],
    ['Photo', prev.photoUrl, next.photoUrl],
    ['Urdu Fields', JSON.stringify(prev.urduData || {}), JSON.stringify(next.urduData || {})],
    ['ADM Form Content', JSON.stringify(prev.admFormData || {}), JSON.stringify(next.admFormData || {})],
    ['Profile Details', JSON.stringify(prev.profileData || {}), JSON.stringify(next.profileData || {})],
  ];

  return checks
    .filter(([, a, b]) => String(a ?? '').trim() !== String(b ?? '').trim())
    .map(([label]) => label);
}
