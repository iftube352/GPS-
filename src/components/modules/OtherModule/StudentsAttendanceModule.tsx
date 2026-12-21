import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ArrowLeft,
  Calendar,
  CalendarOff,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  LogIn,
  LogOut,
  MessageCircle,
  Printer,
  RotateCcw,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  AttendanceHolidayEntry,
  AttendanceRecord,
  AttendanceRegisterSortOption,
  AttendanceSessionType,
  SchoolClass,
  SessionAttendanceCode,
  Student,
} from '../../../types';
import { StorageService, isActiveEnrolledStudent } from '../../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../../utils/classColors';
import {
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  printHtmlDocument,
} from '../../../services/printAndFileService';
import { UniversalDownloadService } from '../../../services/universalDownloadService';
import { WhatsAppNotificationService } from '../../../services/whatsappNotificationService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { ATTENDANCE_LAUNCH_INTENT_KEY, getLocalTodayIso } from './AttendanceSubmodule';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { FormattedDateInput } from '../../common/FormattedDateInput';
import { DateFormatter } from '../../../utils/dateFormatter';
import {
  buildRegisterStudentRows,
  computeClassMonthlySummary,
  countExistingAttendanceEntriesOnDate,
  cycleStudentDayAttendance,
  editHolidayName,
  formatMonthKey,
  getAllHolidays,
  getAuditLog,
  getAvailableRegisterClasses,
  getCalendarDaysForMonth,
  getDayCellDisplay,
  getHolidayForClassDate,
  getMonthName,
  getStudentDateSessions,
  getStudentsForRegisterMonth,
  isKgClassId,
  isSundayDate,
  markClassDateAllPresent,
  markDateAsHoliday,
  markStudentFullDay,
  matchesClassId,
  parseYearMonth,
  removeHolidayAndRestoreWorkingDay,
  sortRegisterRows,
  updateStudentSession,
} from '../../../services/attendanceRegisterService';

import {
  MonthlyAttendance2View,
  buildMonthlyAttendance2PrintHtml,
  getMonthlyAttendance2Meta,
} from './MonthlyAttendance2View';

interface StudentsAttendanceModuleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
  embeddedInDailyTab?: boolean;
}

type StudentViewSubmode = 'monthly_register' | 'monthly_attendance_2' | 'daily';
type TapActionMode = 'cycle' | 'popover' | 'clear';

const SORT_OPTIONS: Array<{ id: AttendanceRegisterSortOption; label: string; shortLabel: string }> = [
  { id: 'roll_no', label: '1. Roll No.', shortLabel: 'Roll No.' },
  { id: 'admission_no', label: '2. Admission No.', shortLabel: 'Admission No.' },
  { id: 'name', label: '3. Name', shortLabel: 'Name' },
  { id: 'date_of_admission', label: '4. Date of Admission', shortLabel: 'Date of Adm.' },
  { id: 'new_admit', label: '5. New Admit', shortLabel: 'New Admit' },
];

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: getMonthName(idx + 1),
}));

function consumeStudentIntent(): {
  studentSubmode?: StudentViewSubmode;
  studentFilter?: 'ALL' | 'P' | 'A' | 'L';
  classId?: string;
  studentDate?: string;
} | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.tab && parsed.tab !== 'students') return null;
    sessionStorage.removeItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    return parsed;
  } catch {
    return null;
  }
}

export const StudentsAttendanceModule: React.FC<StudentsAttendanceModuleProps> = ({
  onBack,
  lang,
  embeddedInDailyTab = false,
}) => {
  const [initialIntent] = useState(() => consumeStudentIntent());
  const [viewMode] = useViewMode('daily_attendance');

  const todayIso = getLocalTodayIso();
  const initialDate = initialIntent?.studentDate || todayIso;
  const initialYm = parseYearMonth(initialDate.slice(0, 7));

  const [studentSubmode, setStudentSubmode] = useState<StudentViewSubmode>(
    initialIntent?.studentSubmode || 'monthly_register'
  );
  const [studentStatusFilter, setStudentStatusFilter] = useState<'ALL' | 'P' | 'A' | 'L'>(
    initialIntent?.studentFilter || 'ALL'
  );

  const [students, setStudents] = useState<Student[]>(() => StorageService.getStudents());
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>(() =>
    StorageService.getAttendance()
  );
  const [holidaysList, setHolidaysList] = useState<AttendanceHolidayEntry[]>(() => getAllHolidays());

  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialIntent?.classId || 'c-kachi'
  );
  const [selectedYear, setSelectedYear] = useState<number>(initialYm.year);
  const [selectedMonthNum, setSelectedMonthNum] = useState<number>(initialYm.month);
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);

  // KG defaults to actual numeric Roll No.; Nursery and Classes 1–5 default to Admission No. ascending
  const [sortOption, setSortOption] = useState<AttendanceRegisterSortOption>(() =>
    isKgClassId(initialIntent?.classId || 'c-kachi') ? 'roll_no' : 'admission_no'
  );
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSortOption(isKgClassId(selectedClassId) ? 'roll_no' : 'admission_no');
  }, [selectedClassId]);

  const [tapActionMode, setTapActionMode] = useState<TapActionMode>('cycle');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  // Cell Split-Session Editor Modal state
  const [editingCell, setEditingCell] = useState<{
    student: Student;
    computedRollNo: number;
    dateStr: string;
    dayNum: number;
  } | null>(null);

  // Compact Right-Click / Long-Press Cell Action Menu
  const [cellMenu, setCellMenu] = useState<{
    student: Student;
    computedRollNo: number;
    dateStr: string;
    dayNum: number;
    x: number;
    y: number;
  } | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  // Date Column Holiday Manager Modal state
  const [holidayModalDate, setHolidayModalDate] = useState<string | null>(null);
  const [holidayNameInput, setHolidayNameInput] = useState('');
  const [holidayConfirmOverwrite, setHolidayConfirmOverwrite] = useState(false);

  useOverlayBackHandler(Boolean(cellMenu), () => setCellMenu(null), 'att_cell_menu');
  useOverlayBackHandler(Boolean(editingCell), () => setEditingCell(null), 'att_cell_editor');
  useOverlayBackHandler(Boolean(holidayModalDate), () => setHolidayModalDate(null), 'att_holiday_modal');
  useOverlayBackHandler(isAuditModalOpen, () => setIsAuditModalOpen(false), 'att_audit_modal');
  useOverlayBackHandler(isSortMenuOpen, () => setIsSortMenuOpen(false), 'att_sort_menu');

  const selectedMonthKey = formatMonthKey(selectedYear, selectedMonthNum);

  const refreshAllData = () => {
    setStudents(StorageService.getStudents());
    setAttendanceList(StorageService.getAttendance());
    setHolidaysList(getAllHolidays());
  };

  useEffect(() => {
    const applyLaunchIntent = () => {
      const nextIntent = consumeStudentIntent();
      if (!nextIntent) return;
      if (nextIntent.studentSubmode) setStudentSubmode(nextIntent.studentSubmode);
      if (nextIntent.studentFilter) setStudentStatusFilter(nextIntent.studentFilter);
      if (nextIntent.classId) setSelectedClassId(nextIntent.classId);
      if (nextIntent.studentDate) {
        setSelectedDate(nextIntent.studentDate);
        const ym = parseYearMonth(nextIntent.studentDate.slice(0, 7));
        setSelectedYear(ym.year);
        setSelectedMonthNum(ym.month);
      }
    };

    window.addEventListener('gps-students-updated', refreshAllData);
    window.addEventListener('gps-attendance-updated', refreshAllData);
    window.addEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    return () => {
      window.removeEventListener('gps-students-updated', refreshAllData);
      window.removeEventListener('gps-attendance-updated', refreshAllData);
      window.removeEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(ev.target as Node)) {
        setIsSortMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const activeStudentsAll = useMemo(
    () => students.filter((st) => isActiveEnrolledStudent(st)),
    [students]
  );

  const availableClasses: SchoolClass[] = useMemo(
    () => getAvailableRegisterClasses(activeStudentsAll),
    [activeStudentsAll]
  );

  // Ensure selectedClassId always points to an existing class
  const activeClass: SchoolClass = useMemo(() => {
    return (
      availableClasses.find((c) => c.id === selectedClassId) ||
      availableClasses[0] || {
        id: 'c-kachi',
        name: 'KG / Kachi (ECE)',
        urduName: 'کچی — ای سی ای',
        hexColor: '#00B050',
        gradeLevel: 0,
        teacherId: '',
      }
    );
  }, [availableClasses, selectedClassId]);

  const classHex = activeClass.hexColor || getClassHexColor(activeClass.name || activeClass.id);
  const isAmberBg = classHex.toUpperCase() === '#FFC000';
  const officialMeta = getClassMetaByIdOrName(activeClass.id || activeClass.name);
  const displayClassName = activeClass.name || officialMeta.displayName;

  // Students belonging ONLY to the selected class for the selected register month (historical accurate)
  const classStudents = useMemo(
    () => getStudentsForRegisterMonth(students, activeClass.id, selectedYear, selectedMonthNum),
    [students, activeClass.id, selectedYear, selectedMonthNum]
  );

  const classActiveDailyStudents = useMemo(
    () => activeStudentsAll.filter((st) => matchesClassId(st.classId, activeClass.id)),
    [activeStudentsAll, activeClass.id]
  );

  // Extract Section if any student or class has it
  const classSection = useMemo(() => {
    const firstWithSection = classStudents.find((s) => (s.section || '').trim().length > 0);
    return firstWithSection?.section?.trim() || '';
  }, [classStudents]);

  // Class-aware Roll No. derivation (KG preserves numeric Roll No; Nursery & Classes 1–5 use Admission No ascending -> 1..N)
  const defaultStudentRows = useMemo(
    () => buildRegisterStudentRows(classStudents, activeClass.id),
    [classStudents, activeClass.id]
  );

  const sortedStudentRows = useMemo(
    () => sortRegisterRows(defaultStudentRows, sortOption),
    [defaultStudentRows, sortOption]
  );

  const calendarDays = useMemo(
    () => getCalendarDaysForMonth(selectedYear, selectedMonthNum),
    [selectedYear, selectedMonthNum]
  );

  const monthlySummary = useMemo(
    () =>
      computeClassMonthlySummary({
        classId: activeClass.id,
        year: selectedYear,
        month: selectedMonthNum,
        students: classStudents,
        attendanceRecords: attendanceList,
        allHolidays: holidaysList,
      }),
    [activeClass.id, selectedYear, selectedMonthNum, classStudents, attendanceList, holidaysList]
  );

  const activeSortMeta = SORT_OPTIONS.find((s) => s.id === sortOption) || SORT_OPTIONS[1];

  const yearChoices = useMemo(() => {
    const currentYr = new Date().getFullYear();
    const list: number[] = [];
    for (let y = currentYr - 3; y <= currentYr + 2; y++) {
      list.push(y);
    }
    if (!list.includes(selectedYear)) {
      list.push(selectedYear);
      list.sort((a, b) => a - b);
    }
    return list;
  }, [selectedYear]);

  // Keep selectedDate synchronized within selected month when switching Month/Year if out of month
  const handleMonthChange = (newMonth: number) => {
    setSelectedMonthNum(newMonth);
    const nextKey = formatMonthKey(selectedYear, newMonth);
    if (!selectedDate.startsWith(nextKey)) {
      setSelectedDate(`${nextKey}-01`);
    }
  };

  const handleYearChange = (newYear: number) => {
    setSelectedYear(newYear);
    const nextKey = formatMonthKey(newYear, selectedMonthNum);
    if (!selectedDate.startsWith(nextKey)) {
      setSelectedDate(`${nextKey}-01`);
    }
  };

  // ===================================================================
  // CELL INTERACTION HANDLERS (TWO-SESSION & ONE-TAP MODES)
  // ===================================================================

  const handleCellClick = (
    student: Student,
    computedRollNo: number,
    dateStr: string,
    dayNum: number
  ) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    const colInfo = monthlySummary.dayTotals[dateStr];
    if (colInfo?.isSunday) {
      showToast(`Sunday (${dateStr}) — Attendance marking is disabled.`);
      return;
    }
    if (colInfo?.holiday) {
      showToast(
        `Holiday: ${colInfo.holiday.name} (${dateStr}) — Tap date header to edit/restore.`
      );
      return;
    }

    if (tapActionMode === 'popover') {
      setEditingCell({ student, computedRollNo, dateStr, dayNum });
      return;
    }

    if (tapActionMode === 'clear') {
      const res = markStudentFullDay(activeClass.id, dateStr, student, null);
      if (!res.ok && res.error) {
        showToast(res.error);
        return;
      }
      refreshAllData();
      return;
    }

    // Default 3-Click Cycle Mode: Unmarked -> P -> A -> L -> P
    const res = cycleStudentDayAttendance(activeClass.id, dateStr, student, attendanceList);
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    refreshAllData();
  };

  const openCellContextMenu = (
    e: React.MouseEvent | { clientX: number; clientY: number },
    student: Student,
    computedRollNo: number,
    dateStr: string,
    dayNum: number
  ) => {
    const colInfo = monthlySummary.dayTotals[dateStr];
    if (colInfo?.isSunday || colInfo?.holiday) return;
    const x = Math.min(Math.max(12, e.clientX), (typeof window !== 'undefined' ? window.innerWidth : 400) - 220);
    const y = Math.min(Math.max(12, e.clientY), (typeof window !== 'undefined' ? window.innerHeight : 700) - 240);
    setCellMenu({ student, computedRollNo, dateStr, dayNum, x, y });
  };

  const handleQuickFullDayInModal = (code: SessionAttendanceCode | null) => {
    if (!editingCell) return;
    const res = markStudentFullDay(activeClass.id, editingCell.dateStr, editingCell.student, code);
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    refreshAllData();
  };

  const handleSingleSessionInModal = (
    session: AttendanceSessionType,
    code: SessionAttendanceCode | null
  ) => {
    if (!editingCell) return;
    const res = updateStudentSession(
      activeClass.id,
      editingCell.dateStr,
      editingCell.student,
      session,
      code
    );
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    refreshAllData();
  };

  // ===================================================================
  // HOLIDAY COLUMN MODAL HANDLERS
  // ===================================================================

  const openHolidayModal = (dateStr: string) => {
    const existingHol = getHolidayForClassDate(activeClass.id, dateStr);
    setHolidayModalDate(dateStr);
    setHolidayNameInput(existingHol?.name || '');
    setHolidayConfirmOverwrite(false);
  };

  const handleSaveHoliday = () => {
    if (!holidayModalDate) return;
    const existingHol = getHolidayForClassDate(activeClass.id, holidayModalDate);
    if (existingHol) {
      editHolidayName(activeClass.id, holidayModalDate, holidayNameInput);
      showToast(`Holiday updated: "${holidayNameInput.trim() || 'Holiday'}" (${holidayModalDate})`);
      refreshAllData();
      setHolidayModalDate(null);
      return;
    }

    const existingEntries = countExistingAttendanceEntriesOnDate(
      activeClass.id,
      holidayModalDate,
      attendanceList
    );
    if (existingEntries > 0 && !holidayConfirmOverwrite) {
      setHolidayConfirmOverwrite(true);
      return;
    }

    const { holiday } = markDateAsHoliday(activeClass.id, holidayModalDate, holidayNameInput);
    showToast(
      `Marked ${holidayModalDate} as Holiday (${holiday.name}). Existing entries are safely preserved if you restore later.`
    );
    refreshAllData();
    setHolidayModalDate(null);
  };

  const handleRemoveHoliday = () => {
    if (!holidayModalDate) return;
    removeHolidayAndRestoreWorkingDay(activeClass.id, holidayModalDate);
    showToast(`Restored ${holidayModalDate} as Working Day.`);
    refreshAllData();
    setHolidayModalDate(null);
  };

  const handleMarkDateAllPresent = (targetDate: string) => {
    const res = markClassDateAllPresent(activeClass.id, targetDate, classActiveDailyStudents);
    if (!res.ok && res.error) {
      showToast(res.error);
      return;
    }
    refreshAllData();
    showToast(
      `Marked all ${classActiveDailyStudents.length} students Present (Morning & After-Break) for ${targetDate}.`
    );
  };

  const handleTriggerStudentWhatsApp = async (
    st: Student,
    eventType: 'IN' | 'OUT',
    openManualWa = false
  ) => {
    const res = await WhatsAppNotificationService.sendStudentInOutNotification({
      student: st,
      eventType,
      openManualWhatsAppWindow: openManualWa,
    });
    showToast(res.reason || 'WhatsApp notification processed.');
  };

  // ===================================================================
  // PRINTABLE HTML, PDF, WORD DOC & CSV EXPORTS (NON-RED BUTTONS)
  // ===================================================================

  const buildRegisterPrintHtml = () => {
    const monthLabel = `${getMonthName(selectedMonthNum)} ${selectedYear}`;
    const safeClassName = displayClassName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const safeSection = classSection.replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const dayHeadersHtml = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (col?.isSunday) {
          return `<th style="background:#fff7ed;color:#9a3412;min-width:24px;">${d.day}<br/><span style="font-size:8px;">Sun</span></th>`;
        }
        if (col?.holiday) {
          return `<th style="background:#eff6ff;color:#1d4ed8;min-width:24px;">${d.day}<br/><span style="font-size:8px;">Hol</span></th>`;
        }
        return `<th style="min-width:24px;">${d.day}<br/><span style="font-size:8px;color:#475569;">${d.weekdaySingle}</span></th>`;
      })
      .join('');

    const rowsHtml = sortedStudentRows
      .map((row) => {
        const st = row.student;
        const stTot = monthlySummary.studentTotals[st.id] || {
          presentSessions: 0,
          absentSessions: 0,
          leaveSessions: 0,
          possibleSessions: monthlySummary.totalWorkingDays * 2,
          attendancePercentage: 0,
          previousMonthPresentSessions: 0,
        };

        const dayCellsHtml = calendarDays
          .map((d) => {
            const col = monthlySummary.dayTotals[d.dateStr];
            if (col?.isSunday) {
              return `<td style="background:#fff7ed;color:#9a3412;text-align:center;font-weight:700;">S</td>`;
            }
            if (col?.holiday) {
              return `<td style="background:#eff6ff;color:#1d4ed8;text-align:center;font-weight:700;">H</td>`;
            }
            const sess = getStudentDateSessions(attendanceList, activeClass.id, d.dateStr, st.id);
            const cell = getDayCellDisplay(sess);
            const bg =
              cell.variant === 'full_p'
                ? '#ecfdf5'
                : cell.variant === 'full_a'
                  ? '#fff1f2'
                  : cell.variant === 'full_l'
                    ? '#fefce8'
                    : cell.variant === 'mixed'
                      ? '#f5f3ff'
                      : '#ffffff';
            const fg =
              cell.variant === 'full_p'
                ? '#047857'
                : cell.variant === 'full_a'
                  ? '#be123c'
                  : cell.variant === 'full_l'
                    ? '#b45309'
                    : cell.variant === 'mixed'
                      ? '#6d28d9'
                      : '#94a3b8';
            return `<td style="background:${bg};color:${fg};text-align:center;font-weight:700;font-size:9px;">${cell.codeText || '—'}</td>`;
          })
          .join('');

        return `
          <tr>
            <td style="text-align:center;font-weight:800;">${row.displayRollNo || row.computedRollNo}</td>
            <td style="text-align:center;font-weight:700;">${st.admissionNo || '—'}</td>
            <td style="font-weight:800;white-space:nowrap;">${st.name}</td>
            <td style="white-space:nowrap;color:#475569;">${st.fatherName || '—'}</td>
            ${dayCellsHtml}
            <td style="text-align:center;font-weight:800;color:#047857;background:#ecfdf5;">${stTot.presentSessions}</td>
            <td style="text-align:center;font-weight:800;color:#be123c;background:#fff1f2;">${stTot.absentSessions}</td>
            <td style="text-align:center;font-weight:800;color:#b45309;background:#fefce8;">${stTot.leaveSessions}</td>
            <td style="text-align:center;font-weight:800;">${stTot.attendancePercentage.toFixed(2)}%</td>
          </tr>
        `;
      })
      .join('');

    const presentFooterCells = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (!col?.isWorkingDay) return `<td style="background:#f8fafc;text-align:center;">—</td>`;
        return `<td style="text-align:center;font-weight:700;color:#047857;">${col.presentSessions}</td>`;
      })
      .join('');

    const absentFooterCells = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (!col?.isWorkingDay) return `<td style="background:#f8fafc;text-align:center;">—</td>`;
        return `<td style="text-align:center;font-weight:700;color:#be123c;">${col.absentSessions}</td>`;
      })
      .join('');

    const leaveFooterCells = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (!col?.isWorkingDay) return `<td style="background:#f8fafc;text-align:center;">—</td>`;
        return `<td style="text-align:center;font-weight:700;color:#b45309;">${col.leaveSessions}</td>`;
      })
      .join('');

    const holidayNotes = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        return col?.holiday ? `${d.day} ${getMonthName(selectedMonthNum).slice(0, 3)}: ${col.holiday.name}` : null;
      })
      .filter(Boolean)
      .join(' | ');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Attendance Register - ${safeClassName} - ${monthLabel}</title>
        <style>
          @page { size: A4 landscape; margin: 8mm; }
          body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; font-size: 10px; }
          .header-box { border: 2px solid #065f46; border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; }
          .school-title { font-size: 16px; font-weight: 900; text-align: center; color: #064e3b; letter-spacing: 0.4px; }
          .reg-subtitle { font-size: 12px; font-weight: 800; text-align: center; color: #0f172a; margin-top: 2px; text-transform: uppercase; }
          .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 8px; border-top: 1px solid #cbd5e1; padding-top: 6px; font-size: 10px; }
          .meta-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 4px 6px; }
          .meta-label { color: #64748b; font-weight: 700; font-size: 9px; text-transform: uppercase; }
          .meta-val { color: #0f172a; font-weight: 800; font-size: 11px; }
          table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 9.5px; }
          th, td { border: 1px solid #94a3b8; padding: 3px 3px; }
          th { background: #f1f5f9; color: #0f172a; font-weight: 800; }
          .summary-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 8px; }
          .sum-card { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 4px; padding: 5px 8px; }
          .sig-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; margin-top: 22px; text-align: center; font-weight: 800; font-size: 11px; }
          .sig-line { border-top: 1.5px solid #0f172a; padding-top: 4px; }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div class="school-title">Government Primary School Chambai Kohat</div>
          <div class="reg-subtitle">Attendance Register</div>
          <div class="meta-grid">
            <div class="meta-item"><div class="meta-label">Class ${safeSection ? '& Section' : ''}</div><div class="meta-val">${safeClassName}${safeSection ? ` (${safeSection})` : ''}</div></div>
            <div class="meta-item"><div class="meta-label">Month / Year</div><div class="meta-val">${monthLabel}</div></div>
            <div class="meta-item"><div class="meta-label">Total Enrolled Students</div><div class="meta-val">${monthlySummary.totalEnrolledStudents}</div></div>
            <div class="meta-item"><div class="meta-label">Working / Holidays / Sundays</div><div class="meta-val">${monthlySummary.totalWorkingDays} Working • ${monthlySummary.totalHolidays} Holidays • ${monthlySummary.totalSundays} Sundays</div></div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Adm No.</th>
              <th style="text-align:left;min-width:110px;">Student Name</th>
              <th style="text-align:left;min-width:95px;">Father Name</th>
              ${dayHeadersHtml}
              <th>Present<br/>(Sess)</th>
              <th>Absent<br/>(Sess)</th>
              <th>Leave<br/>(Sess)</th>
              <th>Att. %</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="${calendarDays.length + 8}" style="text-align:center;padding:12px;">No enrolled students in this class.</td></tr>`}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" style="font-weight:800;text-align:right;background:#ecfdf5;color:#065f46;">Daily Present Sessions (2/Day)</td>
              ${presentFooterCells}
              <td colspan="4" style="font-weight:800;text-align:center;background:#ecfdf5;color:#065f46;">${monthlySummary.totalPresentSessions}</td>
            </tr>
            <tr>
              <td colspan="4" style="font-weight:800;text-align:right;background:#fff1f2;color:#9f1239;">Daily Absent Sessions</td>
              ${absentFooterCells}
              <td colspan="4" style="font-weight:800;text-align:center;background:#fff1f2;color:#9f1239;">${monthlySummary.totalAbsentSessions}</td>
            </tr>
            <tr>
              <td colspan="4" style="font-weight:800;text-align:right;background:#fefce8;color:#92400e;">Daily Leave Sessions</td>
              ${leaveFooterCells}
              <td colspan="4" style="font-weight:800;text-align:center;background:#fefce8;color:#92400e;">${monthlySummary.totalLeaveSessions}</td>
            </tr>
          </tfoot>
        </table>

        <div class="summary-bar">
          <div class="sum-card"><div class="meta-label">Total Possible Sessions</div><div class="meta-val">${monthlySummary.totalPossibleSessions}</div></div>
          <div class="sum-card"><div class="meta-label">Avg Present Sessions / Student</div><div class="meta-val">${monthlySummary.averagePresentSessionsPerStudent.toFixed(2)}</div></div>
          <div class="sum-card"><div class="meta-label">Attendance %</div><div class="meta-val">${monthlySummary.attendancePercentage.toFixed(2)}%</div></div>
          <div class="sum-card"><div class="meta-label">Absence % / Leave %</div><div class="meta-val">${monthlySummary.absencePercentage.toFixed(2)}% Absent • ${monthlySummary.leavePercentage.toFixed(2)}% Leave</div></div>
        </div>

        <table style="margin-top:8px;">
          <thead>
            <tr>
              <th>1. Students at Beginning of Month</th>
              <th>2. Students at End of Month</th>
              <th>3. Total Attendance During This Month</th>
              <th>4. Daily Average Attendance</th>
              <th>5. School Timing During This Month</th>
              <th>6. Total School Timing (From Start of Session)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.studentsAtBeginningOfMonth}</td>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.studentsAtEndOfMonth}</td>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.totalAttendanceDuringMonth} <span style="font-size:8px;color:#475569;">(${monthlySummary.studentsAtBeginningOfMonth}×${monthlySummary.totalWorkingDays})</span></td>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.dailyAverageAttendance.toFixed(2)}</td>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.schoolTimingDuringMonth} Days</td>
              <td style="text-align:center;font-weight:900;font-size:12px;">${monthlySummary.totalSchoolTimingFromSessionStart} Days <span style="font-size:8px;color:#475569;">(Since ${monthlySummary.sessionStartDate})</span></td>
            </tr>
          </tbody>
        </table>

        ${holidayNotes ? `<div style="margin-top:6px;font-size:9px;color:#1d4ed8;font-weight:700;">Declared Holidays: ${holidayNotes}</div>` : ''}

        <div class="sig-row">
          <div><div class="sig-line">Signature Checker</div></div>
          <div><div class="sig-line">Signature Class Incharge</div></div>
          <div><div class="sig-line">Signature Head of Institute</div></div>
        </div>
      </body>
      </html>
    `;
  };

  const getActiveRegisterPrintHtml = () => {
    if (studentSubmode === 'monthly_attendance_2') {
      return buildMonthlyAttendance2PrintHtml({
        activeClass,
        displayClassName,
        defaultSection: classSection,
        selectedYear,
        selectedMonthNum,
        selectedMonthKey,
        calendarDays,
        sortedStudentRows,
        attendanceList,
        monthlySummary,
      });
    }
    return buildRegisterPrintHtml();
  };

  const activeRegisterDocPrefix =
    studentSubmode === 'monthly_attendance_2' ? 'Monthly_Attendance_2' : 'Attendance_Register';
  const activeRegisterTitle =
    studentSubmode === 'monthly_attendance_2' ? 'Monthly Attendance 2' : 'Attendance Register';

  const handlePrintRegister = () => {
    const monthLabel = `${getMonthName(selectedMonthNum)} ${selectedYear}`;
    printHtmlDocument(
      `${activeRegisterTitle} - ${displayClassName} (${monthLabel})`,
      getActiveRegisterPrintHtml(),
      'landscape',
      false,
      'Attendance/Monthly Registers'
    );
  };

  const handleDownloadPdf = async () => {
    const monthLabel = `${getMonthName(selectedMonthNum)} ${selectedYear}`;
    const safeFileTitle = `${activeRegisterDocPrefix}_${displayClassName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${selectedMonthKey}`;
    await exportAndSaveRealPdf(
      `${activeRegisterTitle} - ${displayClassName} (${monthLabel})`,
      getActiveRegisterPrintHtml(),
      'landscape',
      'Attendance/Monthly Registers',
      safeFileTitle
    );
    showToast(`${activeRegisterTitle} PDF saved to GPS Chambai Kohat/Attendance/Monthly Registers!`);
  };

  const handleDownloadWord = async () => {
    const monthLabel = `${getMonthName(selectedMonthNum)} ${selectedYear}`;
    const safeFileName = `${activeRegisterDocPrefix}_${displayClassName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${selectedMonthKey}.doc`;
    await exportAndSaveWordDoc(
      `${activeRegisterTitle} - ${displayClassName} (${monthLabel})`,
      getActiveRegisterPrintHtml(),
      safeFileName,
      'Attendance/Monthly Registers',
      'Attendance'
    );
    showToast(`${activeRegisterTitle} Word (.doc) saved to GPS Chambai Kohat/Attendance/Monthly Registers!`);
  };

  const handleDownloadCsv = async () => {
    const isSheet2 = studentSubmode === 'monthly_attendance_2';
    const sheet2Meta = isSheet2 ? getMonthlyAttendance2Meta(activeClass.id, selectedMonthKey) : null;
    const remarksMap = sheet2Meta?.remarksByStudentId || {};

    const header = isSheet2
      ? [
          'S NO.',
          'G.R. No.',
          'STUDENT NAME',
          ...calendarDays.map((d) => String(d.day)),
          'P',
          'A',
          'L',
          'H',
          'REMARKS',
        ]
      : [
          'Roll No.',
          'Admission No.',
          'Student Name',
          'Father Name',
          ...calendarDays.map((d) => {
            const col = monthlySummary.dayTotals[d.dateStr];
            const fmt = DateFormatter.format(d.dateStr);
            if (col?.isSunday) return `${fmt} (Sun)`;
            if (col?.holiday) return `${fmt} (Holiday: ${col.holiday.name})`;
            return fmt;
          }),
          'Present Sessions',
          'Absent Sessions',
          'Leave Sessions',
          'Possible Sessions',
          'Attendance %',
        ];

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    const rows = sortedStudentRows.map((row) => {
      const st = row.student;
      const stTot = monthlySummary.studentTotals[st.id];
      const dayCols = calendarDays.map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (col?.isSunday) return isSheet2 ? 'S' : 'SUN';
        if (col?.holiday) return isSheet2 ? 'H' : 'HOL';
        const sess = getStudentDateSessions(attendanceList, activeClass.id, d.dateStr, st.id);
        return getDayCellDisplay(sess).codeText || '';
      });
      if (isSheet2) {
        return [
          row.displayRollNo || row.computedRollNo,
          st.admissionNo,
          st.name,
          ...dayCols,
          stTot?.presentSessions ?? 0,
          stTot?.absentSessions ?? 0,
          stTot?.leaveSessions ?? 0,
          monthlySummary.totalHolidays,
          remarksMap[st.id] || `${(stTot?.attendancePercentage ?? 0).toFixed(0)}%`,
        ]
          .map(escapeCsv)
          .join(',');
      }
      return [
        row.displayRollNo || row.computedRollNo,
        st.admissionNo,
        st.name,
        st.fatherName,
        ...dayCols,
        stTot?.presentSessions ?? 0,
        stTot?.absentSessions ?? 0,
        stTot?.leaveSessions ?? 0,
        stTot?.possibleSessions ?? monthlySummary.totalWorkingDays * 2,
        `${(stTot?.attendancePercentage ?? 0).toFixed(2)}%`,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const summaryFooter = [
      '',
      '',
      `Summary (${displayClassName} - ${getMonthName(selectedMonthNum)} ${selectedYear})`,
      `Beginning Students: ${monthlySummary.studentsAtBeginningOfMonth}, End Students: ${monthlySummary.studentsAtEndOfMonth}, Total Attendance (Student-Days): ${monthlySummary.totalAttendanceDuringMonth}, Daily Avg Attendance: ${monthlySummary.dailyAverageAttendance.toFixed(2)}, School Timing This Month: ${monthlySummary.schoolTimingDuringMonth}, Total Session Timing (Since ${monthlySummary.sessionStartDate}): ${monthlySummary.totalSchoolTimingFromSessionStart} | Session Totals — Possible: ${monthlySummary.totalPossibleSessions}, Present: ${monthlySummary.totalPresentSessions}, Absent: ${monthlySummary.totalAbsentSessions}, Leave: ${monthlySummary.totalLeaveSessions}, Avg Present/Student: ${monthlySummary.averagePresentSessionsPerStudent.toFixed(2)}, Attendance %: ${monthlySummary.attendancePercentage.toFixed(2)}%`,
    ]
      .map(escapeCsv)
      .join(',');

    const csvContent = `\uFEFF${header.map(escapeCsv).join(',')}\n${rows.join('\n')}\n${summaryFooter}\n`;
    const fileName = `${activeRegisterDocPrefix}_${displayClassName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${selectedMonthKey}.csv`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    await UniversalDownloadService.triggerBlobOrDataDownload(blob, fileName, 'text/csv');
    showToast(`Exported Excel CSV (${fileName})!`);
  };

  useModuleBottomActions(
    'student_attendance',
    [
      {
        id: 'att-back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={16} />,
        onClick: onBack,
        variant: 'neutral',
      },
      {
        id: 'att-print',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={16} />,
        onClick: handlePrintRegister,
        variant: 'primary',
      },
      {
        id: 'att-pdf',
        label: 'PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={16} />,
        onClick: handleDownloadPdf,
        variant: 'info',
      },
      {
        id: 'att-csv',
        label: 'Excel CSV',
        labelUr: 'ایکسل',
        icon: <FileSpreadsheet size={16} />,
        onClick: handleDownloadCsv,
        variant: 'success',
      },
      {
        id: 'att-doc',
        label: 'Word',
        labelUr: 'ورڈ',
        icon: <FileText size={16} />,
        onClick: handleDownloadWord,
        variant: 'secondary',
      },
    ],
    [
      selectedClassId,
      selectedYear,
      selectedMonthNum,
      sortOption,
      students,
      attendanceList,
      holidaysList,
      embeddedInDailyTab,
      studentSubmode,
    ]
  );

  // Daily Roll Call computed counts (two-session aware)
  const dailySessionCounts = useMemo(() => {
    let p = 0;
    let a = 0;
    let l = 0;
    let u = 0;
    sortedStudentRows.forEach(({ student }) => {
      const sess = getStudentDateSessions(attendanceList, activeClass.id, selectedDate, student.id);
      const cell = getDayCellDisplay(sess);
      if (cell.variant === 'unmarked') u++;
      else if (cell.morning === 'P' || cell.afterBreak === 'P') p++;
      else if (cell.morning === 'A' || cell.afterBreak === 'A') a++;
      else if (cell.morning === 'L' || cell.afterBreak === 'L') l++;
    });
    return { p, a, l, u };
  }, [sortedStudentRows, attendanceList, activeClass.id, selectedDate]);

  const filteredDailyRows = useMemo(() => {
    if (studentStatusFilter === 'ALL') return sortedStudentRows;
    return sortedStudentRows.filter(({ student }) => {
      const sess = getStudentDateSessions(attendanceList, activeClass.id, selectedDate, student.id);
      return sess.morning === studentStatusFilter || sess.afterBreak === studentStatusFilter;
    });
  }, [sortedStudentRows, studentStatusFilter, attendanceList, activeClass.id, selectedDate]);

  const recentAuditEntries = useMemo(
    () => getAuditLog(activeClass.id, selectedMonthKey).slice(0, 40),
    [activeClass.id, selectedMonthKey, attendanceList, holidaysList]
  );

  const editingCellSessions = editingCell
    ? getStudentDateSessions(
        attendanceList,
        activeClass.id,
        editingCell.dateStr,
        editingCell.student.id
      )
    : {};

  const holidayModalExisting = holidayModalDate
    ? getHolidayForClassDate(activeClass.id, holidayModalDate)
    : null;
  const holidayModalIsSunday = holidayModalDate ? isSundayDate(holidayModalDate) : false;
  const holidayModalEntryCount = holidayModalDate
    ? countExistingAttendanceEntriesOnDate(activeClass.id, holidayModalDate, attendanceList)
    : 0;

  return (
    <div className="space-y-4">
      {!embeddedInDailyTab && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-black text-slate-700 hover:text-emerald-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'ur' ? 'واپس' : 'Back'}</span>
          </button>
          <div className="text-center">
            <h2 className="text-base font-black text-slate-900">
              {lang === 'ur' ? 'طلباء کی حاضری کا رجسٹر' : 'Students Attendance Register'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500">
              Government Primary School Chambai Kohat
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsAuditModalOpen(true)}
              className="gps-btn gps-btn-sm bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300"
              title="View Attendance Audit History"
            >
              <History size={15} />
              <span>History</span>
            </button>
          </div>
        </div>
      )}

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 px-4 py-2.5 rounded-2xl text-xs font-black flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{savedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Official Register Header Card (Image 018 Inspired + SaaS Clarity) */}
      <div className="bg-white rounded-3xl border-2 border-emerald-800/25 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 px-4 py-3.5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
              Government Primary School Chambai Kohat
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h1 className="text-lg sm:text-xl font-black tracking-tight">
                Attendance Register
              </h1>
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-black border border-white/25"
                style={{
                  backgroundColor: classHex,
                  color: isAmberBg ? '#0F172A' : '#FFFFFF',
                }}
              >
                {displayClassName}
                {classSection ? ` • Sec ${classSection}` : ''}
              </span>
            </div>
          </div>

          {/* Submode Toggle & Non-Red Export Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStudentSubmode('monthly_register')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                studentSubmode === 'monthly_register'
                  ? 'bg-white text-emerald-950 shadow-xs'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              Monthly Register
            </button>
            <button
              type="button"
              data-testid="submode-monthly-attendance-2-btn"
              onClick={() => setStudentSubmode('monthly_attendance_2')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                studentSubmode === 'monthly_attendance_2'
                  ? 'bg-white text-emerald-950 shadow-xs'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              Monthly Attendance 2
            </button>
            <button
              type="button"
              onClick={() => setStudentSubmode('daily')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                studentSubmode === 'daily'
                  ? 'bg-white text-emerald-950 shadow-xs'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              Daily Roll Call
            </button>
            <button
              type="button"
              onClick={handlePrintRegister}
              className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-slate-800 hover:bg-slate-700 text-white border border-white/20 flex items-center gap-1 cursor-pointer"
              title="Print Register (A4 Landscape)"
            >
              <Printer size={14} />
              <span className="hidden sm:inline">Print</span>
            </button>
            {/* STRICTLY NON-RED DOWNLOAD BUTTONS */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-sky-600 hover:bg-sky-500 text-white border border-sky-400/40 flex items-center gap-1 cursor-pointer"
              title="Download Attendance Register PDF"
            >
              <Download size={14} />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 flex items-center gap-1 cursor-pointer"
              title="Download Excel / CSV"
            >
              <FileSpreadsheet size={14} />
              <span className="hidden sm:inline">Excel</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadWord}
              className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/40 flex items-center gap-1 cursor-pointer"
              title="Download Word Document"
            >
              <FileText size={14} />
              <span className="hidden sm:inline">Word</span>
            </button>
          </div>
        </div>

        {/* Class Switcher Bar (Supports Official + Dynamic Class Registry) */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="gps-class-row flex-1 min-w-0">
            {availableClasses.map((cls) => {
              const hex = cls.hexColor || getClassHexColor(cls.name || cls.id);
              const isSelected = cls.id === activeClass.id;
              const amber = hex.toUpperCase() === '#FFC000';
              const clsCount = activeStudentsAll.filter((s) => matchesClassId(s.classId, cls.id)).length;
              return (
                <button
                  key={cls.id}
                  type="button"
                  data-preserve-dark-text={isSelected && amber ? 'true' : undefined}
                  onClick={() => setSelectedClassId(cls.id)}
                  style={
                    isSelected
                      ? { backgroundColor: hex, borderColor: hex, color: amber ? '#0F172A' : '#FFFFFF' }
                      : undefined
                  }
                  className={`px-2 py-1 min-h-[30px] rounded-md text-[10px] font-black border transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 whitespace-nowrap ${
                    isSelected
                      ? 'shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: isSelected ? (amber ? '#0F172A' : '#FFFFFF') : hex }}
                  />
                  <span>{cls.name}</span>
                  <span className="text-[9px] opacity-85 tabular-nums">({clsCount})</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {embeddedInDailyTab && (
              <button
                type="button"
                onClick={() => setIsAuditModalOpen(true)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
              >
                <History size={14} />
                <span>Audit Log</span>
              </button>
            )}

            {/* Compact Sort Button with Exact 5-Option Dropdown */}
            <div className="relative" ref={sortMenuRef}>
              <button
                type="button"
                onClick={() => setIsSortMenuOpen((v) => !v)}
                className="px-3 py-1.5 rounded-xl text-xs font-black bg-white border border-slate-300 text-slate-800 hover:border-emerald-600 flex items-center gap-1.5 shadow-2xs cursor-pointer"
                title="Sort Students in Register"
              >
                <ArrowDownUp size={14} className="text-emerald-700" />
                <span>Sort: {activeSortMeta.shortLabel}</span>
                <ChevronDown size={13} className="text-slate-500" />
              </button>

              {isSortMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-2xl border border-slate-200 shadow-xl z-40 py-1.5">
                  <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Sort Class Register By
                  </div>
                  {SORT_OPTIONS.map((opt) => {
                    const active = opt.id === sortOption;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSortOption(opt.id);
                          setIsSortMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs font-bold flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-emerald-50 text-emerald-900 font-black'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <CheckCircle2 size={14} className="text-emerald-700" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Register Metadata Strip: Month/Year Selectors + Enrolled / Working Days / Holidays / Sundays */}
        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 bg-white">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-0.5">
              Month
            </label>
            <select
              value={selectedMonthNum}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              className="w-full bg-transparent text-xs font-black text-slate-900 outline-none cursor-pointer"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2">
            <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-0.5">
              Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="w-full bg-transparent text-xs font-black text-slate-900 outline-none cursor-pointer tabular-nums"
            >
              {yearChoices.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl px-3 py-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
              Enrolled Students
            </div>
            <div className="text-base font-black text-emerald-950 tabular-nums mt-0.5">
              {monthlySummary.totalEnrolledStudents}
            </div>
          </div>

          <div className="bg-teal-50/70 border border-teal-200 rounded-2xl px-3 py-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-teal-700">
              Working Days
            </div>
            <div className="text-base font-black text-teal-950 tabular-nums mt-0.5">
              {monthlySummary.totalWorkingDays}{' '}
              <span className="text-[10px] font-bold text-teal-700">
                / {monthlySummary.totalCalendarDays}
              </span>
            </div>
          </div>

          <div className="bg-sky-50/80 border border-sky-200 rounded-2xl px-3 py-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-sky-700">
              Holidays
            </div>
            <div className="text-base font-black text-sky-950 tabular-nums mt-0.5">
              {monthlySummary.totalHolidays}
            </div>
          </div>

          <div className="bg-amber-50/80 border border-amber-200 rounded-2xl px-3 py-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-800">
              Sundays
            </div>
            <div className="text-base font-black text-amber-950 tabular-nums mt-0.5">
              {monthlySummary.totalSundays}
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================
          MONTHLY ATTENDANCE REGISTER VIEW
      ================================================================= */}
      {studentSubmode === 'monthly_register' ? (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-3 sm:p-4 space-y-3">
          {/* Quick Mode / Legend / Daily Mark Helper Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black text-slate-600 mr-1">Cell Tap:</span>
              {(
                [
                  { id: 'cycle' as const, label: '3-Click: P → A → L', cls: 'bg-emerald-700 text-white border-emerald-700' },
                  { id: 'popover' as const, label: 'Edit Sessions (M / AB)', cls: 'bg-slate-900 text-white border-slate-900' },
                  { id: 'clear' as const, label: 'Clear / Reset Cell', cls: 'bg-amber-500 text-slate-950 border-amber-500' },
                ]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTapActionMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${
                    tapActionMode === m.id
                      ? m.cls
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-slate-600">
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                P = 2P
              </span>
              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                A = 2A
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                L = 2L
              </span>
              <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-800 border border-violet-200">
                P/A = Split Sessions
              </span>
              <span className="px-1.5 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200">
                Sun = Sunday
              </span>
              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                Hol = Tap Header to Edit
              </span>
            </div>
          </div>

          <div className="text-[11px] font-semibold text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>
              Tap cell to cycle <strong>P → A → L → P</strong> (2 sessions/day). Right-click or long-press any cell to <strong>Clear / Edit Sessions (M / AB)</strong>. Click date header (1–{calendarDays.length}) for Holidays.
            </span>
            {selectedDate.startsWith(selectedMonthKey) &&
              monthlySummary.dayTotals[selectedDate]?.isWorkingDay && (
                <button
                  type="button"
                  onClick={() => handleMarkDateAllPresent(selectedDate)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-black cursor-pointer"
                >
                  Mark All Present ({selectedDate})
                </button>
              )}
          </div>

          {/* Scrollable Sticky Attendance Register Grid */}
          <div className="overflow-auto max-h-[62vh] border border-slate-300 rounded-2xl relative">
            <table className="w-full text-[11px] border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-emerald-950 text-white font-black">
                  <th className="bg-emerald-950 p-1.5 border border-emerald-800 text-center min-w-[46px]">
                    Roll
                  </th>
                  <th className="bg-emerald-950 p-1.5 border border-emerald-800 text-center min-w-[66px]">
                    Adm No
                  </th>
                  <th className="sticky left-0 z-30 bg-emerald-950 p-1.5 border border-emerald-800 text-left min-w-[148px] shadow-[2px_0_4px_rgba(0,0,0,0.12)]">
                    Student Name
                  </th>

                  {calendarDays.map((d) => {
                    const col = monthlySummary.dayTotals[d.dateStr];
                    const isSun = col?.isSunday;
                    const isHol = Boolean(col?.holiday);
                    return (
                      <th
                        key={d.dateStr}
                        onClick={() => openHolidayModal(d.dateStr)}
                        title={
                          isSun
                            ? `${d.dateStr} (Sunday - Click for details)`
                            : isHol
                              ? `${d.dateStr} - Holiday: ${col?.holiday?.name} (Click to Edit/Remove)`
                              : `${d.dateStr} (${d.weekdayFull}) - Click to Mark Holiday or Mark All Present`
                        }
                        className={`p-1 border border-emerald-800 text-center min-w-[36px] cursor-pointer transition-colors select-none ${
                          isSun
                            ? 'bg-orange-900/90 text-orange-100 hover:bg-orange-800'
                            : isHol
                              ? 'bg-sky-800 text-sky-100 hover:bg-sky-700'
                              : 'bg-emerald-900 hover:bg-emerald-800 text-white'
                        }`}
                      >
                        <div className="leading-none font-black tabular-nums">{d.day}</div>
                        <div className="text-[9px] font-bold opacity-85 mt-0.5 leading-none">
                          {isSun ? 'Sun' : isHol ? 'Hol' : d.weekdaySingle}
                        </div>
                      </th>
                    );
                  })}

                  <th className="p-1.5 border border-emerald-800 text-center bg-emerald-800 min-w-[54px]">
                    Pres.
                    <div className="text-[8px] font-semibold opacity-80">Sess</div>
                  </th>
                  <th className="p-1.5 border border-emerald-800 text-center bg-rose-900 min-w-[50px]">
                    Abs.
                    <div className="text-[8px] font-semibold opacity-80">Sess</div>
                  </th>
                  <th className="p-1.5 border border-emerald-800 text-center bg-amber-700 min-w-[50px]">
                    Leave
                    <div className="text-[8px] font-semibold opacity-80">Sess</div>
                  </th>
                  <th className="p-1.5 border border-emerald-800 text-center bg-slate-900 min-w-[56px]">
                    Att %
                  </th>
                  <th className="p-1.5 border border-emerald-800 text-center bg-sky-900 min-w-[54px]">
                    Prev
                    <div className="text-[8px] font-semibold opacity-80">Mo</div>
                  </th>
                  <th className="p-1.5 border border-emerald-800 text-center bg-slate-800 min-w-[54px]">
                    Total
                    <div className="text-[8px] font-semibold opacity-80">Sess</div>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 bg-white">
                {sortedStudentRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={calendarDays.length + 9}
                      className="p-8 text-center text-slate-500 font-bold"
                    >
                      No students currently enrolled in {displayClassName}. Admit or transfer students in Students Records to populate this register automatically.
                    </td>
                  </tr>
                ) : (
                  sortedStudentRows.map((row) => {
                    const st = row.student;
                    const stTot = monthlySummary.studentTotals[st.id] || {
                      presentSessions: 0,
                      absentSessions: 0,
                      leaveSessions: 0,
                      possibleSessions: monthlySummary.totalWorkingDays * 2,
                      attendancePercentage: 0,
                      previousMonthPresentSessions: 0,
                    };
                    const totalCombined =
                      stTot.presentSessions + stTot.previousMonthPresentSessions;

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/90 group">
                        <td className="bg-white group-hover:bg-slate-50 p-1.5 border border-slate-200 text-center font-black text-slate-900 tabular-nums">
                          {row.displayRollNo || row.computedRollNo}
                        </td>
                        <td className="bg-white group-hover:bg-slate-50 p-1.5 border border-slate-200 text-center font-bold text-slate-700 tabular-nums">
                          {row.admissionNo || '—'}
                        </td>
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 p-1.5 border border-slate-200 shadow-[2px_0_4px_rgba(15,23,42,0.06)]">
                          <div className="font-black text-slate-900 leading-tight truncate max-w-[144px]">
                            {st.name}
                          </div>
                          {st.fatherName && (
                            <div className="text-[9px] font-semibold text-slate-500 truncate max-w-[144px]">
                              S/O {st.fatherName}
                            </div>
                          )}
                        </td>

                        {calendarDays.map((d) => {
                          const col = monthlySummary.dayTotals[d.dateStr];
                          if (col?.isSunday) {
                            return (
                              <td
                                key={d.dateStr}
                                className="p-1 border border-slate-200 bg-orange-50/90 text-orange-700 text-center font-bold text-[10px] select-none"
                                title={`${d.dateStr} — Sunday (Disabled)`}
                              >
                                S
                              </td>
                            );
                          }
                          if (col?.holiday) {
                            return (
                              <td
                                key={d.dateStr}
                                onClick={() => openHolidayModal(d.dateStr)}
                                className="p-1 border border-slate-200 bg-sky-50/90 text-sky-700 text-center font-bold text-[10px] cursor-pointer select-none"
                                title={`${d.dateStr} — Holiday: ${col.holiday.name}`}
                              >
                                H
                              </td>
                            );
                          }

                          const sess = getStudentDateSessions(
                            attendanceList,
                            activeClass.id,
                            d.dateStr,
                            st.id
                          );
                          const cell = getDayCellDisplay(sess);

                          const cellCls =
                            cell.variant === 'full_p'
                              ? 'bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100'
                              : cell.variant === 'full_a'
                                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : cell.variant === 'full_l'
                                  ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                  : cell.variant === 'mixed'
                                    ? 'bg-violet-50 text-violet-800 hover:bg-violet-100'
                                    : 'bg-white text-slate-300 hover:bg-slate-100';

                          return (
                            <td
                              key={d.dateStr}
                              onClick={() => handleCellClick(st, row.computedRollNo, d.dateStr, d.day)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                openCellContextMenu(e, st, row.computedRollNo, d.dateStr, d.day);
                              }}
                              onTouchStart={(e) => {
                                const touch = e.touches[0];
                                if (!touch) return;
                                const coords = { clientX: touch.clientX, clientY: touch.clientY };
                                if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = setTimeout(() => {
                                  longPressTriggeredRef.current = true;
                                  openCellContextMenu(coords, st, row.computedRollNo, d.dateStr, d.day);
                                }, 480);
                              }}
                              onTouchEnd={() => {
                                if (longPressTimerRef.current) {
                                  clearTimeout(longPressTimerRef.current);
                                  longPressTimerRef.current = null;
                                }
                              }}
                              onTouchMove={() => {
                                if (longPressTimerRef.current) {
                                  clearTimeout(longPressTimerRef.current);
                                  longPressTimerRef.current = null;
                                }
                              }}
                              className={`p-1 border border-slate-200 text-center font-black cursor-pointer select-none transition-colors tabular-nums ${cellCls}`}
                              title={`${st.name} • ${d.dateStr}\nMorning: ${cell.morning || 'Unmarked'} | After-Break: ${cell.afterBreak || 'Unmarked'}\nTap to cycle P → A → L • Right-click/hold for Clear or Sessions`}
                            >
                              {cell.codeText || '·'}
                            </td>
                          );
                        })}

                        <td className="p-1.5 border border-slate-300 text-center font-black bg-emerald-50 text-emerald-900 tabular-nums">
                          {stTot.presentSessions}
                        </td>
                        <td className="p-1.5 border border-slate-300 text-center font-black bg-rose-50 text-rose-800 tabular-nums">
                          {stTot.absentSessions}
                        </td>
                        <td className="p-1.5 border border-slate-300 text-center font-black bg-amber-50 text-amber-900 tabular-nums">
                          {stTot.leaveSessions}
                        </td>
                        <td className="p-1.5 border border-slate-300 text-center font-black bg-slate-50 text-slate-900 tabular-nums">
                          {stTot.attendancePercentage.toFixed(1)}%
                        </td>
                        <td className="p-1.5 border border-slate-300 text-center font-bold bg-sky-50 text-sky-900 tabular-nums">
                          {stTot.previousMonthPresentSessions}
                        </td>
                        <td className="p-1.5 border border-slate-300 text-center font-black bg-slate-100 text-slate-950 tabular-nums">
                          {totalCombined}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Daily Class Summary Footer Rows */}
              <tfoot className="bg-slate-50 font-black text-[10px]">
                <tr className="bg-emerald-50/70 text-emerald-900">
                  <td colSpan={2} className="bg-emerald-50 p-1.5 border border-slate-300" />
                  <td className="sticky left-0 z-10 bg-emerald-50 p-1.5 border border-slate-300 text-right shadow-[2px_0_4px_rgba(15,23,42,0.06)]">
                    Present Sessions / Day
                  </td>
                  {calendarDays.map((d) => {
                    const col = monthlySummary.dayTotals[d.dateStr];
                    return (
                      <td
                        key={d.dateStr}
                        className="p-1 border border-slate-300 text-center tabular-nums"
                      >
                        {col?.isWorkingDay ? col.presentSessions : '—'}
                      </td>
                    );
                  })}
                  <td
                    colSpan={6}
                    className="p-1.5 border border-slate-300 text-center bg-emerald-100 text-emerald-950 tabular-nums"
                  >
                    {monthlySummary.totalPresentSessions} Present
                  </td>
                </tr>

                <tr className="bg-rose-50/70 text-rose-900">
                  <td colSpan={2} className="bg-rose-50 p-1.5 border border-slate-300" />
                  <td className="sticky left-0 z-10 bg-rose-50 p-1.5 border border-slate-300 text-right shadow-[2px_0_4px_rgba(15,23,42,0.06)]">
                    Absent Sessions / Day
                  </td>
                  {calendarDays.map((d) => {
                    const col = monthlySummary.dayTotals[d.dateStr];
                    return (
                      <td
                        key={d.dateStr}
                        className="p-1 border border-slate-300 text-center tabular-nums"
                      >
                        {col?.isWorkingDay ? col.absentSessions : '—'}
                      </td>
                    );
                  })}
                  <td
                    colSpan={6}
                    className="p-1.5 border border-slate-300 text-center bg-rose-100 text-rose-950 tabular-nums"
                  >
                    {monthlySummary.totalAbsentSessions} Absent
                  </td>
                </tr>

                <tr className="bg-amber-50/70 text-amber-900">
                  <td colSpan={2} className="bg-amber-50 p-1.5 border border-slate-300" />
                  <td className="sticky left-0 z-10 bg-amber-50 p-1.5 border border-slate-300 text-right shadow-[2px_0_4px_rgba(15,23,42,0.06)]">
                    Leave Sessions / Day
                  </td>
                  {calendarDays.map((d) => {
                    const col = monthlySummary.dayTotals[d.dateStr];
                    return (
                      <td
                        key={d.dateStr}
                        className="p-1 border border-slate-300 text-center tabular-nums"
                      >
                        {col?.isWorkingDay ? col.leaveSessions : '—'}
                      </td>
                    );
                  })}
                  <td
                    colSpan={6}
                    className="p-1.5 border border-slate-300 text-center bg-amber-100 text-amber-950 tabular-nums"
                  >
                    {monthlySummary.totalLeaveSessions} Leave
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Part 2: Official Six Bottom Summary Boxes + Signatures (Student-Day & School Timing Metrics) */}
          <div className="bg-white rounded-2xl border-2 border-emerald-900/20 overflow-hidden shadow-2xs">
            <div className="bg-emerald-950 text-white px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider">
                Monthly Attendance Register Return — Official Summary Boxes ({displayClassName})
              </span>
              <span className="text-[10px] font-bold text-emerald-200 tabular-nums">
                Session Start: {monthlySummary.sessionStartDate} • Selected Month: {getMonthName(selectedMonthNum)} {selectedYear}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
              <div className="p-3 bg-slate-50/70">
                <div className="text-[10px] font-black uppercase tracking-tight text-slate-600 leading-snug">
                  1. No. of Students at Beginning of Month
                </div>
                <div className="text-lg font-black text-slate-900 tabular-nums mt-1">
                  {monthlySummary.studentsAtBeginningOfMonth}
                </div>
                <div className="text-[10px] font-semibold text-slate-500">Enrolled on day 1</div>
              </div>

              <div className="p-3 bg-slate-50/70">
                <div className="text-[10px] font-black uppercase tracking-tight text-slate-600 leading-snug">
                  2. No. of Students at End of Month
                </div>
                <div className="text-lg font-black text-slate-900 tabular-nums mt-1">
                  {monthlySummary.studentsAtEndOfMonth}
                </div>
                <div className="text-[10px] font-semibold text-slate-500">Active at month end</div>
              </div>

              <div className="p-3 bg-emerald-50/60">
                <div className="text-[10px] font-black uppercase tracking-tight text-emerald-900 leading-snug">
                  3. Total Attendance During This Month
                </div>
                <div className="text-lg font-black text-emerald-950 tabular-nums mt-1">
                  {monthlySummary.totalAttendanceDuringMonth}
                </div>
                <div className="text-[10px] font-semibold text-emerald-700 tabular-nums">
                  {monthlySummary.studentsAtBeginningOfMonth} × {monthlySummary.totalWorkingDays} Student-Days
                </div>
              </div>

              <div className="p-3 bg-sky-50/60">
                <div className="text-[10px] font-black uppercase tracking-tight text-sky-900 leading-snug">
                  4. Daily Average Attendance
                </div>
                <div className="text-lg font-black text-sky-950 tabular-nums mt-1">
                  {monthlySummary.dailyAverageAttendance.toFixed(2)}
                </div>
                <div className="text-[10px] font-semibold text-sky-700 tabular-nums">
                  {monthlySummary.totalPresentStudentDays} ÷ {monthlySummary.totalWorkingDays} Working Days
                </div>
              </div>

              <div className="p-3 bg-teal-50/60">
                <div className="text-[10px] font-black uppercase tracking-tight text-teal-900 leading-snug">
                  5. School Timing During This Month
                </div>
                <div className="text-lg font-black text-teal-950 tabular-nums mt-1">
                  {monthlySummary.schoolTimingDuringMonth}{' '}
                  <span className="text-xs font-bold">Days</span>
                </div>
                <div className="text-[10px] font-semibold text-teal-700 tabular-nums">
                  Working days in month
                </div>
              </div>

              <div className="p-3 bg-indigo-50/60">
                <div className="text-[10px] font-black uppercase tracking-tight text-indigo-900 leading-snug">
                  6. Total School Timing (Start of Session)
                </div>
                <div className="text-lg font-black text-indigo-950 tabular-nums mt-1">
                  {monthlySummary.totalSchoolTimingFromSessionStart}{' '}
                  <span className="text-xs font-bold">Days</span>
                </div>
                <div className="text-[10px] font-semibold text-indigo-700 tabular-nums">
                  Cumulative since {monthlySummary.sessionStartDate}
                </div>
              </div>
            </div>

            {/* Official Signature Block matching Image 018 */}
            <div className="grid grid-cols-3 gap-3 px-4 py-4 bg-white text-center">
              <div className="pt-5 border-t border-slate-400 text-[11px] font-black text-slate-700">
                Signature Checker
              </div>
              <div className="pt-5 border-t border-slate-400 text-[11px] font-black text-slate-700">
                Signature Class Incharge
              </div>
              <div className="pt-5 border-t border-slate-400 text-[11px] font-black text-slate-700">
                Signature Head of Institute
              </div>
            </div>
          </div>

          {/* Distinct Session-Based Monthly Analytics (2 Sessions/Day) */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Session-Based Totals (Morning + After-Break • {displayClassName} • {getMonthName(selectedMonthNum)} {selectedYear})
              </h3>
              <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                2 Sessions / Working Day ({monthlySummary.totalWorkingDays} Working Days)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Possible Sessions</div>
                <div className="text-sm font-black text-slate-900 tabular-nums">
                  {monthlySummary.totalPossibleSessions}
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-emerald-700">Present Sessions</div>
                <div className="text-sm font-black text-emerald-950 tabular-nums">
                  {monthlySummary.totalPresentSessions}
                </div>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-rose-700">Absent Sessions</div>
                <div className="text-sm font-black text-rose-950 tabular-nums">
                  {monthlySummary.totalAbsentSessions}
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-amber-700">Leave Sessions</div>
                <div className="text-sm font-black text-amber-950 tabular-nums">
                  {monthlySummary.totalLeaveSessions}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Avg Pres / Student</div>
                <div className="text-sm font-black text-slate-900 tabular-nums">
                  {monthlySummary.averagePresentSessionsPerStudent.toFixed(2)}
                </div>
              </div>
              <div className="bg-emerald-700 text-white rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-emerald-100">Attendance %</div>
                <div className="text-sm font-black tabular-nums">
                  {monthlySummary.attendancePercentage.toFixed(2)}%
                </div>
              </div>
              <div className="bg-white border border-rose-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-rose-600">Absence %</div>
                <div className="text-sm font-black text-rose-900 tabular-nums">
                  {monthlySummary.absencePercentage.toFixed(2)}%
                </div>
              </div>
              <div className="bg-white border border-amber-200 rounded-xl p-2.5">
                <div className="text-[10px] font-bold text-amber-700">Leave %</div>
                <div className="text-sm font-black text-amber-900 tabular-nums">
                  {monthlySummary.leavePercentage.toFixed(2)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : studentSubmode === 'monthly_attendance_2' ? (
        <MonthlyAttendance2View
          activeClass={activeClass}
          displayClassName={displayClassName}
          classSection={classSection}
          selectedYear={selectedYear}
          selectedMonthNum={selectedMonthNum}
          selectedMonthKey={selectedMonthKey}
          calendarDays={calendarDays}
          sortedStudentRows={sortedStudentRows}
          attendanceList={attendanceList}
          monthlySummary={monthlySummary}
          tapActionMode={tapActionMode}
          onTapActionModeChange={setTapActionMode}
          onCellClick={handleCellClick}
          onOpenCellContextMenu={openCellContextMenu}
          onOpenHolidayModal={openHolidayModal}
          selectedDate={selectedDate}
          onMarkDateAllPresent={handleMarkDateAllPresent}
        />
      ) : (
        /* =================================================================
           DAILY ROLL CALL VIEW (TWO-SESSION AWARE + WHATSAPP ALERTS)
        ================================================================= */
        <div className="space-y-3">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Calendar size={15} className="text-emerald-700" />
                <span>Date:</span>
              </label>
              <FormattedDateInput
                value={selectedDate}
                onChange={(val) => {
                  setSelectedDate(val);
                  if (val.length >= 7) {
                    const ym = parseYearMonth(val.slice(0, 7));
                    setSelectedYear(ym.year);
                    setSelectedMonthNum(ym.month);
                  }
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-black text-slate-900 outline-none focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => openHolidayModal(selectedDate)}
                className="px-3 py-1.5 rounded-xl text-xs font-black bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 cursor-pointer flex items-center gap-1"
              >
                <CalendarOff size={14} />
                <span>Holiday Settings</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL' as const, label: `All (${sortedStudentRows.length})`, activeCls: 'bg-slate-900 text-white border-slate-900' },
                  { id: 'P' as const, label: `Present (${dailySessionCounts.p})`, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                  { id: 'A' as const, label: `Absent (${dailySessionCounts.a})`, activeCls: 'bg-rose-600 text-white border-rose-600' },
                  { id: 'L' as const, label: `Leave (${dailySessionCounts.l})`, activeCls: 'bg-amber-500 text-slate-950 border-amber-500' },
                ]
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStudentStatusFilter(chip.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                    studentStatusFilter === chip.id
                      ? chip.activeCls
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleMarkDateAllPresent(selectedDate)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer"
              >
                Mark All Present
              </button>
            </div>
          </div>

          {monthlySummary.dayTotals[selectedDate] && !monthlySummary.dayTotals[selectedDate].isWorkingDay ? (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 text-center space-y-2">
              <div className="text-sm font-black text-amber-950">
                {monthlySummary.dayTotals[selectedDate].isSunday
                  ? `Sunday (${selectedDate}) — School Closed`
                  : `Holiday: ${monthlySummary.dayTotals[selectedDate].holiday?.name} (${selectedDate})`}
              </div>
              <p className="text-xs font-semibold text-amber-800">
                Attendance marking is disabled on Sundays and Holidays. You can manage or restore Working Day from Holiday Settings.
              </p>
            </div>
          ) : filteredDailyRows.length === 0 ? (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-2">
              <p className="text-xs font-black text-slate-600">
                No students matching filter ({studentStatusFilter}) in {displayClassName} for {selectedDate}.
              </p>
              <button
                type="button"
                onClick={() => setStudentStatusFilter('ALL')}
                className="px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                Show All Students
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-3'
                  : 'space-y-2.5'
              }
            >
              {filteredDailyRows.map(({ student: st, computedRollNo, displayRollNo }) => {
                const sess = getStudentDateSessions(
                  attendanceList,
                  activeClass.id,
                  selectedDate,
                  st.id
                );
                const cell = getDayCellDisplay(sess);

                return (
                  <div
                    key={st.id}
                    className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 hover:border-emerald-300 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl text-xs font-black flex items-center justify-center shrink-0 tabular-nums"
                        style={{
                          backgroundColor: classHex,
                          color: isAmberBg ? '#0F172A' : '#FFFFFF',
                        }}
                      >
                        {displayRollNo || computedRollNo}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 truncate">
                          {st.name}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 truncate">
                          Adm: {st.admissionNo || '—'} • S/O {st.fatherName} • Morning: {sess.morning || '—'} / After-Break: {sess.afterBreak || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTriggerStudentWhatsApp(st, 'IN', false)}
                        className="gps-btn gps-btn-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                        title="Send Student IN WhatsApp Alert"
                      >
                        <LogIn size={14} />
                        <span>IN</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTriggerStudentWhatsApp(st, 'OUT', false)}
                        className="gps-btn gps-btn-sm bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200"
                        title="Send Student OUT WhatsApp Alert"
                      >
                        <LogOut size={14} />
                        <span>OUT</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTriggerStudentWhatsApp(st, 'IN', true)}
                        className="gps-btn-icon bg-green-600 hover:bg-green-500 text-white border-green-600"
                        title="Open WhatsApp Directly"
                      >
                        <MessageCircle size={14} />
                      </button>

                      {(['P', 'A', 'L'] as const).map((code) => {
                        const isFullMatch = sess.morning === code && sess.afterBreak === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => {
                              const nextCode = isFullMatch ? null : code;
                              markStudentFullDay(activeClass.id, selectedDate, st, nextCode);
                              refreshAllData();
                              if (nextCode === 'P') {
                                WhatsAppNotificationService.sendStudentInOutNotification({
                                  student: st,
                                  eventType: 'IN',
                                  openManualWhatsAppWindow: false,
                                });
                              }
                            }}
                            className={`px-2.5 py-2 rounded-xl text-xs font-black border cursor-pointer ${
                              isFullMatch
                                ? code === 'P'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : code === 'A'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-amber-500 text-slate-950 border-amber-500'
                                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                            }`}
                            title={`Full Day ${code} (Morning + After-Break)`}
                          >
                            {code}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          setEditingCell({
                            student: st,
                            computedRollNo,
                            dateStr: selectedDate,
                            dayNum: Number(selectedDate.slice(8, 10)),
                          })
                        }
                        className="px-2.5 py-2 rounded-xl text-[11px] font-black bg-violet-50 hover:bg-violet-100 text-violet-900 border border-violet-200 cursor-pointer"
                        title="Edit Morning & After-Break Sessions Separately"
                      >
                        {cell.codeText || 'M / AB'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================
          MODAL 1: TWO-SESSION CELL EDITOR (MORNING + AFTER-BREAK)
      ================================================================= */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                  {displayClassName} • {DateFormatter.format(editingCell.dateStr)}
                </div>
                <h3 className="text-base font-black text-slate-900">
                  {editingCell.student.name}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  Roll #{editingCell.computedRollNo} • Adm No: {editingCell.student.admissionNo || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* One-Tap Full Day Section */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2">
              <div className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                Quick Full Day (Both Morning &amp; After-Break)
              </div>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickFullDayInModal('P')}
                  className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    editingCellSessions.morning === 'P' && editingCellSessions.afterBreak === 'P'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                  }`}
                >
                  Present (2P)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFullDayInModal('A')}
                  className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    editingCellSessions.morning === 'A' && editingCellSessions.afterBreak === 'A'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-rose-800 border-rose-300 hover:bg-rose-50'
                  }`}
                >
                  Absent (2A)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFullDayInModal('L')}
                  className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
                    editingCellSessions.morning === 'L' && editingCellSessions.afterBreak === 'L'
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  Leave (2L)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFullDayInModal(null)}
                  className="py-2 rounded-xl text-xs font-black bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Individual Morning & After-Break Session Editors */}
            <div className="space-y-2.5">
              {(
                [
                  {
                    key: 'morning' as const,
                    title: '1. Morning Session (Before Break)',
                    val: editingCellSessions.morning,
                  },
                  {
                    key: 'afterBreak' as const,
                    title: '2. After-Break Session',
                    val: editingCellSessions.afterBreak,
                  },
                ]
              ).map((sessBlock) => (
                <div
                  key={sessBlock.key}
                  className="border border-slate-200 rounded-2xl p-3 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <Clock size={13} className="text-emerald-700" />
                      {sessBlock.title}
                    </span>
                    <span className="text-[11px] font-black text-slate-500">
                      {sessBlock.val || 'Unmarked'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['P', 'A', 'L'] as const).map((code) => {
                      const active = sessBlock.val === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => handleSingleSessionInModal(sessBlock.key, code)}
                          className={`py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                            active
                              ? code === 'P'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : code === 'A'
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-amber-500 text-slate-950 border-amber-500'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {code === 'P' ? 'Present' : code === 'A' ? 'Absent' : 'Leave'}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleSingleSessionInModal(sessBlock.key, null)}
                      className="py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 cursor-pointer"
                    >
                      Unmark
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: DATE COLUMN HOLIDAY / WORKING DAY MANAGER
      ================================================================= */}
      {holidayModalDate && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-700">
                  {displayClassName} • Date Column Settings
                </div>
                <h3 className="text-base font-black text-slate-900">{DateFormatter.format(holidayModalDate)}</h3>
              </div>
              <button
                type="button"
                onClick={() => setHolidayModalDate(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {holidayModalIsSunday ? (
              <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-black text-orange-900">
                  <Sun size={18} className="text-orange-600" />
                  <span>Automatic Weekly Sunday</span>
                </div>
                <p className="text-xs font-semibold text-orange-800">
                  Sundays are automatically excluded from Working Days and Total Possible Sessions. Attendance marking is disabled for Sundays.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    {holidayModalExisting ? 'Edit Holiday Name' : 'Holiday Name (e.g. Kashmir Day, Eid Holiday)'}
                  </label>
                  <input
                    type="text"
                    value={holidayNameInput}
                    onChange={(e) => setHolidayNameInput(e.target.value)}
                    placeholder="Enter Holiday Name..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:border-sky-600 outline-none"
                  />
                </div>

                {!holidayModalExisting && holidayModalEntryCount > 0 && (
                  <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs font-bold text-amber-950 space-y-1">
                    <div>
                      Warning: {holidayModalEntryCount} student(s) already have attendance marked on {DateFormatter.format(holidayModalDate)}.
                    </div>
                    <div className="text-[11px] font-semibold text-amber-800">
                      {holidayConfirmOverwrite
                        ? 'Click "Confirm Holiday" below to convert this date to a Holiday (your existing marks will be preserved safely in case you restore this day later).'
                        : 'Converting to Holiday excludes this day from Working Days while safely keeping those entries.'}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveHoliday}
                    className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-xs font-black cursor-pointer"
                  >
                    {holidayModalExisting
                      ? 'Save Holiday Name'
                      : holidayConfirmOverwrite
                        ? 'Confirm Holiday'
                        : 'Mark as Holiday'}
                  </button>

                  {holidayModalExisting ? (
                    <button
                      type="button"
                      onClick={handleRemoveHoliday}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw size={14} />
                      <span>Restore Working Day</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleMarkDateAllPresent(holidayModalDate);
                        setHolidayModalDate(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Users size={14} />
                      <span>Mark All Present</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 3: ATTENDANCE AUDIT TRAIL
      ================================================================= */}
      {isAuditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Attendance Register Edit History
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  {displayClassName} • {getMonthName(selectedMonthNum)} {selectedYear}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAuditModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2 pr-1">
              {recentAuditEntries.length === 0 ? (
                <div className="text-center py-8 text-xs font-bold text-slate-500">
                  No edits logged for this class &amp; month yet.
                </div>
              ) : (
                recentAuditEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-black text-slate-900">
                        {entry.studentName || entry.date} •{' '}
                        <span className="text-emerald-700 uppercase text-[10px]">
                          {entry.action.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600">
                        Date: {DateFormatter.format(entry.date)}
                        {entry.previousValue ? ` • From ${entry.previousValue}` : ''}
                        {entry.newValue ? ` → ${entry.newValue}` : ''}
                        {entry.note ? ` (${entry.note})` : ''}
                      </div>
                    </div>
                    <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                      {DateFormatter.formatDateTime(entry.timestamp)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* =================================================================
          COMPACT CELL ACTION MENU (RIGHT-CLICK / LONG-PRESS)
      ================================================================= */}
      {cellMenu && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setCellMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setCellMenu(null);
          }}
        >
          <div
            style={{ top: cellMenu.y, left: cellMenu.x }}
            onClick={(e) => e.stopPropagation()}
            className="fixed w-56 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 space-y-1 text-xs"
          >
            <div className="px-2.5 py-1.5 border-b border-slate-100">
              <div className="font-black text-slate-900 truncate">{cellMenu.student.name}</div>
              <div className="text-[10px] font-bold text-slate-500">{DateFormatter.format(cellMenu.dateStr)}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                markStudentFullDay(activeClass.id, cellMenu.dateStr, cellMenu.student, 'P');
                refreshAllData();
                setCellMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-xl font-black text-emerald-800 hover:bg-emerald-50 cursor-pointer"
            >
              Present (2P — Both Sessions)
            </button>
            <button
              type="button"
              onClick={() => {
                markStudentFullDay(activeClass.id, cellMenu.dateStr, cellMenu.student, 'A');
                refreshAllData();
                setCellMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-xl font-black text-rose-800 hover:bg-rose-50 cursor-pointer"
            >
              Absent (2A — Both Sessions)
            </button>
            <button
              type="button"
              onClick={() => {
                markStudentFullDay(activeClass.id, cellMenu.dateStr, cellMenu.student, 'L');
                refreshAllData();
                setCellMenu(null);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-xl font-black text-amber-800 hover:bg-amber-50 cursor-pointer"
            >
              Leave (2L — Both Sessions)
            </button>
            <button
              type="button"
              onClick={() => {
                const target = cellMenu;
                setCellMenu(null);
                setEditingCell({
                  student: target.student,
                  computedRollNo: target.computedRollNo,
                  dateStr: target.dateStr,
                  dayNum: target.dayNum,
                });
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-xl font-black text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              Edit Morning / After-Break
            </button>
            <button
              type="button"
              onClick={() => {
                markStudentFullDay(activeClass.id, cellMenu.dateStr, cellMenu.student, null);
                refreshAllData();
                setCellMenu(null);
                showToast(`Cleared attendance for ${cellMenu.student.name} (${cellMenu.dateStr}).`);
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-xl font-black text-rose-700 hover:bg-rose-50 border-t border-slate-100 cursor-pointer"
            >
              Clear / Reset Cell
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
