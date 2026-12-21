import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'lucide-react';
import { AttendanceRecord, SchoolClass, Student } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  CalendarDayMeta,
  ClassMonthlyRegisterSummary,
  RegisterStudentRow,
  getDayCellDisplay,
  getMonthName,
  getStudentDateSessions,
} from '../../../services/attendanceRegisterService';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';
import { StickerVaultService } from '../../../services/stickerVaultService';

interface MonthlyAttendance2Meta {
  section?: string;
  classTeacher?: string;
  notes?: string;
  remarksByStudentId?: Record<string, string>;
}

const META_STORAGE_KEY = 'gps_chambai_monthly_att_2_meta_v1';

function readAllMeta(): Record<string, MonthlyAttendance2Meta> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, MonthlyAttendance2Meta>) : {};
  } catch {
    return {};
  }
}

function saveMetaForKey(key: string, next: MonthlyAttendance2Meta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const all = readAllMeta();
    all[key] = next;
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore quota issues
  }
}

export function getMonthlyAttendance2Meta(
  classId: string,
  monthKey: string
): MonthlyAttendance2Meta {
  const all = readAllMeta();
  return all[`${classId}::${monthKey}`] || {};
}

export function resolveDefaultClassTeacher(activeClass: SchoolClass): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    const teachers = StorageService.getOfficialTeachers();
    const staff = StorageService.getStaff();
    const allStaff = [...teachers, ...staff];
    const normalizedClass = (activeClass.name || '').toLowerCase().trim();
    const classIdLower = (activeClass.id || '').toLowerCase().trim();

    const matched =
      allStaff.find(
        (t) =>
          (t.classTeacherOf || '').toLowerCase().trim() === classIdLower ||
          (t.classTeacherOf || '').toLowerCase().trim() === normalizedClass
      ) ||
      allStaff.find((t) =>
        (t.assignedClasses || []).some(
          (c) =>
            c.toLowerCase().trim() === classIdLower ||
            c.toLowerCase().trim() === normalizedClass
        )
      );
    if (matched?.name) return matched.name;
  } catch {
    // ignore
  }
  return '';
}

function escapeHtml(text: string): string {
  return (text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMonthlyAttendance2PrintHtml(params: {
  activeClass: SchoolClass;
  displayClassName: string;
  defaultSection: string;
  selectedYear: number;
  selectedMonthNum: number;
  selectedMonthKey: string;
  calendarDays: CalendarDayMeta[];
  sortedStudentRows: RegisterStudentRow[];
  attendanceList: AttendanceRecord[];
  monthlySummary: ClassMonthlyRegisterSummary;
}): string {
  const {
    activeClass,
    displayClassName,
    defaultSection,
    selectedYear,
    selectedMonthNum,
    selectedMonthKey,
    calendarDays,
    sortedStudentRows,
    attendanceList,
    monthlySummary,
  } = params;

  const savedMeta = getMonthlyAttendance2Meta(activeClass.id, selectedMonthKey);
  const monthName = getMonthName(selectedMonthNum);
  const sectionText = savedMeta.section ?? defaultSection ?? '';
  const teacherText = savedMeta.classTeacher ?? resolveDefaultClassTeacher(activeClass);
  const notesText = savedMeta.notes || '';
  const remarksMap = savedMeta.remarksByStudentId || {};

  const dayHeaders = calendarDays
    .map((d) => {
      const col = monthlySummary.dayTotals[d.dateStr];
      const bg = col?.isSunday
        ? '#FFF4E6'
        : col?.holiday
          ? '#DBEAFE'
          : '#E8EEF5';
      return `<th style="background:${bg};min-width:17px;font-size:8.5px;text-align:center;">${d.day}</th>`;
    })
    .join('');

  const minDisplayRows = Math.max(sortedStudentRows.length, 15);
  const tableRowsHtml = Array.from({ length: minDisplayRows }, (_, rowIdx) => {
    const row = sortedStudentRows[rowIdx];
    if (!row) {
      const emptyDayCells = calendarDays
        .map((d) => {
          const col = monthlySummary.dayTotals[d.dateStr];
          const bg = col?.isSunday ? '#FFFBF5' : col?.holiday ? '#F0F7FF' : '#FFFFFF';
          return `<td style="background:${bg};">&nbsp;</td>`;
        })
        .join('');
      return `
        <tr style="height:19px;">
          <td style="text-align:center;">&nbsp;</td>
          <td style="text-align:center;">&nbsp;</td>
          <td>&nbsp;</td>
          ${emptyDayCells}
          <td style="background:#DDF2DC;">&nbsp;</td>
          <td style="background:#FBE1DC;">&nbsp;</td>
          <td style="background:#FCF3CE;">&nbsp;</td>
          <td style="background:#DAE9F8;">&nbsp;</td>
          <td>&nbsp;</td>
        </tr>
      `;
    }

    const st = row.student;
    const stTot = monthlySummary.studentTotals[st.id] || {
      presentSessions: 0,
      absentSessions: 0,
      leaveSessions: 0,
      possibleSessions: monthlySummary.totalWorkingDays * 2,
      attendancePercentage: 0,
      previousMonthPresentSessions: 0,
    };

    const dayCells = calendarDays
      .map((d) => {
        const col = monthlySummary.dayTotals[d.dateStr];
        if (col?.isSunday) {
          return `<td style="background:#FFF4E6;color:#9A3412;text-align:center;font-weight:700;">S</td>`;
        }
        if (col?.holiday) {
          return `<td style="background:#DBEAFE;color:#1D4ED8;text-align:center;font-weight:700;">H</td>`;
        }
        const sess = getStudentDateSessions(attendanceList, activeClass.id, d.dateStr, st.id);
        const cell = getDayCellDisplay(sess);
        const fg =
          cell.variant === 'full_p'
            ? '#047857'
            : cell.variant === 'full_a'
              ? '#BE123C'
              : cell.variant === 'full_l'
                ? '#B45309'
                : cell.variant === 'mixed'
                  ? '#6D28D9'
                  : '#94A3B8';
        return `<td style="text-align:center;font-weight:800;color:${fg};">${escapeHtml(cell.codeText)}</td>`;
      })
      .join('');

    const remarkVal = remarksMap[st.id] || `${stTot.attendancePercentage.toFixed(0)}%`;

    return `
      <tr>
        <td style="text-align:center;font-weight:700;">${escapeHtml(String(row.displayRollNo || row.computedRollNo))}</td>
        <td style="text-align:center;font-weight:700;">${escapeHtml(row.admissionNo || '—')}</td>
        <td style="font-weight:800;white-space:nowrap;">${escapeHtml(st.name)}</td>
        ${dayCells}
        <td style="background:#DDF2DC;color:#065F46;text-align:center;font-weight:800;">${stTot.presentSessions}</td>
        <td style="background:#FBE1DC;color:#9F1239;text-align:center;font-weight:800;">${stTot.absentSessions}</td>
        <td style="background:#FCF3CE;color:#92400E;text-align:center;font-weight:800;">${stTot.leaveSessions}</td>
        <td style="background:#DAE9F8;color:#1E40AF;text-align:center;font-weight:800;">${monthlySummary.totalHolidays}</td>
        <td style="font-size:8.5px;color:#334155;">${escapeHtml(remarkVal)}</td>
      </tr>
    `;
  }).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>ATTENDANCE SHEET - ${escapeHtml(displayClassName)} - ${escapeHtml(monthName)} ${selectedYear}</title>
      <style>
        @page { size: A4 landscape; margin: 7mm; }
        body { font-family: Arial, Helvetica, sans-serif; color: #11223A; margin: 0; font-size: 9.5px; background: #ffffff; }
        .sheet-title { text-align: center; font-size: 21px; font-weight: 900; letter-spacing: 0.6px; color: #11223A; margin: 0; }
        .month-year { text-align: center; font-size: 12px; font-weight: 800; margin: 5px 0 8px 0; }
        .line-val { display: inline-block; min-width: 110px; border-bottom: 1px solid #334155; padding: 0 6px; text-align: center; font-weight: 700; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 28px; margin-bottom: 8px; font-size: 10px; }
        .meta-row { display: flex; align-items: flex-end; gap: 6px; }
        .meta-lbl { font-weight: 700; min-width: 90px; color: #1E293B; }
        .meta-fill { flex: 1; border-bottom: 1px solid #475569; padding-bottom: 1px; font-weight: 700; }
        table { width: 100%; border-collapse: collapse; border: 1.5px solid #334155; font-size: 9px; }
        th, td { border: 1px solid #64748B; padding: 2px 2.5px; }
        th { background: #E8EEF5; color: #0F172A; font-weight: 800; }
        .bottom-cards { display: grid; grid-template-columns: 0.9fr 1.45fr 1.65fr; gap: 12px; margin-top: 12px; align-items: stretch; }
        .card-box { position: relative; border: 1.2px solid #475569; border-radius: 9px; padding: 11px 10px 8px 10px; background: #ffffff; }
        .card-pill { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); background: #10233D; color: #ffffff; font-size: 8.5px; font-weight: 800; padding: 2px 14px; border-radius: 999px; white-space: nowrap; }
        .legend-row { display: flex; align-items: center; gap: 8px; margin-bottom: 5px; font-weight: 700; font-size: 9.5px; }
        .badge-sq { display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; border: 1px solid #334155; border-radius: 3px; font-weight: 900; font-size: 9px; }
        .sum-line { display: flex; align-items: flex-end; gap: 6px; margin-bottom: 3.5px; font-size: 9px; }
        .sum-lbl { min-width: 112px; font-weight: 700; }
        .sum-val { flex: 1; border-bottom: 1px solid #64748B; font-weight: 800; padding-left: 4px; }
        .notes-lines { font-size: 9px; line-height: 17px; min-height: 85px; background: repeating-linear-gradient(to bottom, transparent 0, transparent 16px, #94A3B8 16px, #94A3B8 17px); }
        .sig-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; margin-top: 16px; overflow: visible; }
        .sig-head { display: flex; align-items: center; gap: 6px; font-weight: 800; font-size: 9.5px; margin-bottom: 18px; }
        .sig-dot { width: 16px; height: 16px; border-radius: 999px; display: inline-block; }
        .sig-line { border-top: 1px solid #334155; margin-bottom: 8px; }
        .date-line { font-size: 8.5px; font-weight: 700; display: flex; gap: 4px; }
        .date-line span { flex: 1; border-bottom: 1px solid #475569; }
      </style>
    </head>
    <body>
      <h1 class="sheet-title">ATTENDANCE SHEET</h1>
      <div class="month-year">
        Month <span class="line-val">${escapeHtml(monthName)}</span>
        &nbsp;&nbsp;&nbsp;&nbsp;
        Year <span class="line-val">${selectedYear}</span>
      </div>

      <div class="meta-grid">
        <div class="meta-row"><span class="meta-lbl">School Name</span><span>:</span><span class="meta-fill">Government Primary School Chambai Kohat</span></div>
        <div class="meta-row"><span class="meta-lbl">Section</span><span>:</span><span class="meta-fill">${escapeHtml(sectionText || '—')}</span></div>
        <div class="meta-row"><span class="meta-lbl">Class / Grade</span><span>:</span><span class="meta-fill">${escapeHtml(displayClassName)}</span></div>
        <div class="meta-row"><span class="meta-lbl">Class Teacher</span><span>:</span><span class="meta-fill">${escapeHtml(teacherText || '—')}</span></div>
      </div>

      <table>
        <thead>
          <tr>
            <th rowspan="2" style="width:32px;text-align:center;">S<br/>NO.</th>
            <th rowspan="2" style="width:46px;text-align:center;">G.R.<br/>No.</th>
            <th rowspan="2" style="min-width:118px;text-align:left;padding-left:6px;">STUDENT NAME</th>
            <th colspan="${calendarDays.length}" style="text-align:center;">DATE</th>
            <th rowspan="2" style="width:28px;background:#DDF2DC;text-align:center;">P</th>
            <th rowspan="2" style="width:28px;background:#FBE1DC;text-align:center;">A</th>
            <th rowspan="2" style="width:28px;background:#FCF3CE;text-align:center;">L</th>
            <th rowspan="2" style="width:28px;background:#DAE9F8;text-align:center;">H</th>
            <th rowspan="2" style="min-width:68px;text-align:center;">REMARKS</th>
          </tr>
          <tr>
            ${dayHeaders}
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      <div class="bottom-cards">
        <div class="card-box" style="padding-top:9px;">
          <div class="legend-row"><span class="badge-sq" style="background:#DDF2DC;">P</span><span>- Present</span></div>
          <div class="legend-row"><span class="badge-sq" style="background:#FBE1DC;">A</span><span>- Absent</span></div>
          <div class="legend-row"><span class="badge-sq" style="background:#FCF3CE;">L</span><span>- Leave</span></div>
          <div class="legend-row" style="margin-bottom:0;"><span class="badge-sq" style="background:#DAE9F8;">H</span><span>- Holiday</span></div>
        </div>

        <div class="card-box">
          <div class="card-pill">MONTHLY SUMMARY</div>
          <div class="sum-line"><span class="sum-lbl">Total Working Days</span><span>:</span><span class="sum-val">${monthlySummary.totalWorkingDays}</span></div>
          <div class="sum-line"><span class="sum-lbl">Total Present Days</span><span>:</span><span class="sum-val">${monthlySummary.totalPresentSessions}</span></div>
          <div class="sum-line"><span class="sum-lbl">Total Absent Days</span><span>:</span><span class="sum-val">${monthlySummary.totalAbsentSessions}</span></div>
          <div class="sum-line"><span class="sum-lbl">Total Leave Days</span><span>:</span><span class="sum-val">${monthlySummary.totalLeaveSessions}</span></div>
          <div class="sum-line"><span class="sum-lbl">Total Holiday Days</span><span>:</span><span class="sum-val">${monthlySummary.totalHolidays}</span></div>
          <div class="sum-line" style="margin-bottom:0;"><span class="sum-lbl">Attendance %</span><span>:</span><span class="sum-val">${monthlySummary.attendancePercentage.toFixed(2)}%</span></div>
        </div>

        <div class="card-box">
          <div class="card-pill">NOTES / REMARKS</div>
          <div class="notes-lines">${escapeHtml(notesText).replace(/\n/g, '<br/>')}</div>
        </div>
      </div>

      <div class="sig-grid">
        <div>
          <div class="sig-head"><span class="sig-dot" style="background:#16A34A;"></span>Class Teacher</div>
          <div class="sig-line"></div>
          <div class="date-line">DATE <span></span></div>
        </div>
        <div>
          <div class="sig-head"><span class="sig-dot" style="background:#2563EB;"></span>Checked By</div>
          <div class="sig-line"></div>
          <div class="date-line">DATE <span></span></div>
        </div>
        <div style="position:relative;overflow:visible;">
          <div class="sig-head"><span class="sig-dot" style="background:#9333EA;"></span>Vice Principal / HM</div>
          ${StickerVaultService.renderPlacedOverlaysHtml('monthly_att2_hm')}
          <div class="sig-line"></div>
          <div class="date-line">DATE <span></span></div>
        </div>
        <div style="position:relative;overflow:visible;">
          <div class="sig-head"><span class="sig-dot" style="background:#EA580C;"></span>Principal</div>
          ${StickerVaultService.renderPlacedOverlaysHtml('monthly_att2_principal')}
          <div class="sig-line"></div>
          <div class="date-line">DATE <span></span></div>
        </div>
      </div>
    </body>
    </html>
  `;
}

interface MonthlyAttendance2ViewProps {
  activeClass: SchoolClass;
  displayClassName: string;
  classSection: string;
  selectedYear: number;
  selectedMonthNum: number;
  selectedMonthKey: string;
  calendarDays: CalendarDayMeta[];
  sortedStudentRows: RegisterStudentRow[];
  attendanceList: AttendanceRecord[];
  monthlySummary: ClassMonthlyRegisterSummary;
  tapActionMode: 'cycle' | 'popover' | 'clear';
  onTapActionModeChange: (mode: 'cycle' | 'popover' | 'clear') => void;
  onCellClick: (student: Student, computedRollNo: number, dateStr: string, dayNum: number) => void;
  onOpenCellContextMenu: (
    coords: { clientX: number; clientY: number },
    student: Student,
    computedRollNo: number,
    dateStr: string,
    dayNum: number
  ) => void;
  onOpenHolidayModal: (dateStr: string) => void;
  selectedDate: string;
  onMarkDateAllPresent: (dateStr: string) => void;
}

export const MonthlyAttendance2View: React.FC<MonthlyAttendance2ViewProps> = ({
  activeClass,
  displayClassName,
  classSection,
  selectedYear,
  selectedMonthNum,
  selectedMonthKey,
  calendarDays,
  sortedStudentRows,
  attendanceList,
  monthlySummary,
  tapActionMode,
  onTapActionModeChange,
  onCellClick,
  onOpenCellContextMenu,
  onOpenHolidayModal,
  selectedDate,
  onMarkDateAllPresent,
}) => {
  const storageKey = `${activeClass.id}::${selectedMonthKey}`;
  const [meta, setMeta] = useState<MonthlyAttendance2Meta>(() =>
    getMonthlyAttendance2Meta(activeClass.id, selectedMonthKey)
  );

  useEffect(() => {
    setMeta(getMonthlyAttendance2Meta(activeClass.id, selectedMonthKey));
  }, [activeClass.id, selectedMonthKey]);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const defaultTeacher = useMemo(() => resolveDefaultClassTeacher(activeClass), [activeClass]);
  const sectionValue = meta.section ?? classSection ?? '';
  const teacherValue = meta.classTeacher ?? defaultTeacher;
  const notesValue = meta.notes ?? '';
  const remarksMap = meta.remarksByStudentId || {};

  const updateMeta = (patch: Partial<MonthlyAttendance2Meta>) => {
    const next: MonthlyAttendance2Meta = {
      ...meta,
      ...patch,
    };
    setMeta(next);
    saveMetaForKey(storageKey, next);
  };

  const updateStudentRemark = (studentId: string, val: string) => {
    const nextRemarks = { ...(meta.remarksByStudentId || {}), [studentId]: val };
    updateMeta({ remarksByStudentId: nextRemarks });
  };

  const monthName = getMonthName(selectedMonthNum);
  const blankPadCount = Math.max(0, 12 - sortedStudentRows.length);

  return (
    <div data-testid="monthly-attendance-2-view" className="space-y-3">
      {/* Quick Cell Tap Mode Bar + Mark All Present */}
      <div className="bg-white rounded-2xl border border-slate-200 px-3 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-black text-slate-600 mr-1">Cell Tap:</span>
          {(
            [
              {
                id: 'cycle' as const,
                label: '1st P · 2nd A · 3rd L (2x)',
                cls: 'bg-[#10233D] text-white border-[#10233D]',
              },
              {
                id: 'popover' as const,
                label: 'Edit Sessions (M / AB)',
                cls: 'bg-slate-800 text-white border-slate-800',
              },
              {
                id: 'clear' as const,
                label: 'Clear Cell',
                cls: 'bg-amber-500 text-slate-950 border-amber-500',
              },
            ]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onTapActionModeChange(m.id)}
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

        <div className="flex items-center gap-2">
          {selectedDate.startsWith(selectedMonthKey) &&
            monthlySummary.dayTotals[selectedDate]?.isWorkingDay && (
              <button
                type="button"
                onClick={() => onMarkDateAllPresent(selectedDate)}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-black cursor-pointer"
              >
                Mark All Present ({selectedDate})
              </button>
            )}
        </div>
      </div>

      {/* =================================================================
          EXACT 100% REFERENCE SHEET: ATTENDANCE SHEET (Monthly Attendance 2)
      ================================================================= */}
      <div className="bg-white rounded-3xl border border-slate-300 shadow-sm p-3 sm:p-5 text-[#11223A] space-y-3">
        {/* Title + Month / Year Underlines */}
        <div className="text-center space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-black tracking-wide text-[#11223A] uppercase leading-none">
            ATTENDANCE SHEET
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-xs sm:text-sm font-black text-[#11223A]">
            <div className="flex items-end gap-1.5">
              <span>Month</span>
              <span className="inline-block min-w-[96px] sm:min-w-[130px] border-b border-slate-600 px-2 pb-0.5 text-center font-bold">
                {monthName}
              </span>
            </div>
            <div className="flex items-end gap-1.5">
              <span>Year</span>
              <span className="inline-block min-w-[72px] sm:min-w-[100px] border-b border-slate-600 px-2 pb-0.5 text-center font-bold tabular-nums">
                {selectedYear}
              </span>
            </div>
          </div>
        </div>

        {/* School Name, Section, Class/Grade, Class Teacher Underlined Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5 text-xs pt-1">
          <div className="flex items-end gap-2">
            <span className="font-bold text-slate-800 w-24 shrink-0">School Name</span>
            <span className="font-bold text-slate-700">:</span>
            <div className="flex-1 border-b border-slate-500 pb-0.5 font-bold text-[#11223A] truncate">
              Government Primary School Chambai Kohat
            </div>
          </div>

          <div className="flex items-end gap-2">
            <span className="font-bold text-slate-800 w-24 shrink-0">Section</span>
            <span className="font-bold text-slate-700">:</span>
            <input
              type="text"
              value={sectionValue}
              onChange={(e) => updateMeta({ section: e.target.value })}
              placeholder="Section (e.g. A)"
              aria-label="Section"
              className="flex-1 min-w-0 bg-transparent border-b border-slate-500 pb-0.5 font-bold text-[#11223A] outline-none focus:border-[#10233D]"
            />
          </div>

          <div className="flex items-end gap-2">
            <span className="font-bold text-slate-800 w-24 shrink-0">Class / Grade</span>
            <span className="font-bold text-slate-700">:</span>
            <div className="flex-1 border-b border-slate-500 pb-0.5 font-bold text-[#11223A] truncate">
              {displayClassName}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <span className="font-bold text-slate-800 w-24 shrink-0">Class Teacher</span>
            <span className="font-bold text-slate-700">:</span>
            <input
              type="text"
              value={teacherValue}
              onChange={(e) => updateMeta({ classTeacher: e.target.value })}
              placeholder="Class Teacher Name"
              aria-label="Class Teacher"
              className="flex-1 min-w-0 bg-transparent border-b border-slate-500 pb-0.5 font-bold text-[#11223A] outline-none focus:border-[#10233D]"
            />
          </div>
        </div>

        {/* Main Register Table (S NO. & G.R. No. scroll cleanly; STUDENT NAME stays pinned on left) */}
        <div className="overflow-auto max-h-[62vh] rounded-xl border-[1.5px] border-[#334155] relative bg-white">
          <table className="w-full text-[11px] border-collapse">
            <thead className="sticky top-0 z-20">
              <tr className="bg-[#E8EEF5] text-[#0F172A] font-black">
                <th
                  rowSpan={2}
                  className="bg-[#E8EEF5] p-1 border-b border-r border-[#64748B] text-center min-w-[38px] leading-tight"
                >
                  S<br />
                  NO.
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#E8EEF5] p-1 border-b border-r border-[#64748B] text-center min-w-[52px] leading-tight"
                >
                  G.R.
                  <br />
                  No.
                </th>
                <th
                  rowSpan={2}
                  className="sticky left-0 z-30 bg-[#E8EEF5] px-2 py-1 border-b border-r border-[#64748B] text-left min-w-[136px] shadow-[2px_0_4px_rgba(15,23,42,0.1)]"
                >
                  STUDENT NAME
                </th>
                <th
                  colSpan={calendarDays.length}
                  className="bg-[#E8EEF5] py-1 px-1 border-b border-r border-[#64748B] text-center tracking-wider"
                >
                  DATE
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#DDF2DC] text-[#0F172A] p-1 border-b border-r border-[#64748B] text-center min-w-[34px] font-black"
                  title="Present Count (2P per full day)"
                >
                  P
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#FBE1DC] text-[#0F172A] p-1 border-b border-r border-[#64748B] text-center min-w-[34px] font-black"
                  title="Absent Count (2A per full day)"
                >
                  A
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#FCF3CE] text-[#0F172A] p-1 border-b border-r border-[#64748B] text-center min-w-[34px] font-black"
                  title="Leave Count (2L per full day)"
                >
                  L
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#DAE9F8] text-[#0F172A] p-1 border-b border-r border-[#64748B] text-center min-w-[34px] font-black"
                  title="Declared Holiday Days"
                >
                  H
                </th>
                <th
                  rowSpan={2}
                  className="bg-[#E8EEF5] text-[#0F172A] px-2 py-1 border-b border-[#64748B] text-center min-w-[84px] font-black"
                >
                  REMARKS
                </th>
              </tr>
              <tr className="bg-[#E8EEF5] text-[#0F172A] font-black">
                {calendarDays.map((d) => {
                  const col = monthlySummary.dayTotals[d.dateStr];
                  const isSun = col?.isSunday;
                  const isHol = Boolean(col?.holiday);
                  return (
                    <th
                      key={d.dateStr}
                      onClick={() => onOpenHolidayModal(d.dateStr)}
                      title={
                        isSun
                          ? `${d.dateStr} (Sunday)`
                          : isHol
                            ? `${d.dateStr} - Holiday: ${col?.holiday?.name} (Tap to Edit)`
                            : `${d.dateStr} (${d.weekdayFull}) - Tap to manage Holiday`
                      }
                      className={`py-0.5 px-0.5 border-b border-r border-[#64748B] text-center min-w-[27px] text-[10px] font-black cursor-pointer select-none tabular-nums ${
                        isSun
                          ? 'bg-[#FFEEDB] text-[#9A3412]'
                          : isHol
                            ? 'bg-[#CFE3FA] text-[#1D4ED8]'
                            : 'bg-[#E8EEF5] hover:bg-[#dce6f2] text-[#0F172A]'
                      }`}
                    >
                      {d.day}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="bg-white">
              {sortedStudentRows.length === 0 && (
                <tr>
                  <td
                    colSpan={calendarDays.length + 8}
                    className="py-2.5 px-3 text-center text-xs font-bold text-slate-500 bg-slate-50 border-b border-[#94A3B8]"
                  >
                    No students enrolled in {displayClassName} for {monthName} {selectedYear} yet. Admit students to populate automatically.
                  </td>
                </tr>
              )}

              {sortedStudentRows.map((row) => {
                const st = row.student;
                const stTot = monthlySummary.studentTotals[st.id] || {
                  presentSessions: 0,
                  absentSessions: 0,
                  leaveSessions: 0,
                  possibleSessions: monthlySummary.totalWorkingDays * 2,
                  attendancePercentage: 0,
                  previousMonthPresentSessions: 0,
                };

                return (
                  <tr key={st.id} className="hover:bg-slate-50/70 group">
                    <td className="p-1 border-b border-r border-[#94A3B8] text-center font-bold text-slate-900 tabular-nums">
                      {row.displayRollNo || row.computedRollNo}
                    </td>
                    <td className="p-1 border-b border-r border-[#94A3B8] text-center font-semibold text-slate-700 tabular-nums">
                      {row.admissionNo || '—'}
                    </td>
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-2 py-1 border-b border-r border-[#94A3B8] shadow-[2px_0_4px_rgba(15,23,42,0.06)]">
                      <div className="font-bold text-[#0F172A] truncate max-w-[134px] leading-tight">
                        {st.name}
                      </div>
                    </td>

                    {calendarDays.map((d) => {
                      const col = monthlySummary.dayTotals[d.dateStr];
                      if (col?.isSunday) {
                        return (
                          <td
                            key={d.dateStr}
                            className="p-0.5 border-b border-r border-[#94A3B8] bg-[#FFF7ED] text-[#9A3412] text-center font-bold text-[9.5px] select-none"
                            title={`${d.dateStr} — Sunday`}
                          >
                            S
                          </td>
                        );
                      }
                      if (col?.holiday) {
                        return (
                          <td
                            key={d.dateStr}
                            onClick={() => onOpenHolidayModal(d.dateStr)}
                            className="p-0.5 border-b border-r border-[#94A3B8] bg-[#EFF6FF] text-[#1D4ED8] text-center font-bold text-[9.5px] cursor-pointer select-none"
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

                      const cellStyle =
                        cell.variant === 'full_p'
                          ? 'bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                          : cell.variant === 'full_a'
                            ? 'bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6]'
                            : cell.variant === 'full_l'
                              ? 'bg-[#FEFCE8] text-[#B45309] hover:bg-[#FEF3C7]'
                              : cell.variant === 'mixed'
                                ? 'bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]'
                                : 'bg-white text-slate-300 hover:bg-slate-100';

                      return (
                        <td
                          key={d.dateStr}
                          onClick={() => onCellClick(st, row.computedRollNo, d.dateStr, d.day)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            onOpenCellContextMenu(
                              { clientX: e.clientX, clientY: e.clientY },
                              st,
                              row.computedRollNo,
                              d.dateStr,
                              d.day
                            );
                          }}
                          onTouchStart={(e) => {
                            const touch = e.touches[0];
                            if (!touch) return;
                            const coords = { clientX: touch.clientX, clientY: touch.clientY };
                            if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = setTimeout(() => {
                              onOpenCellContextMenu(
                                coords,
                                st,
                                row.computedRollNo,
                                d.dateStr,
                                d.day
                              );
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
                          className={`p-0.5 border-b border-r border-[#94A3B8] text-center font-black text-[10px] cursor-pointer select-none tabular-nums transition-colors ${cellStyle}`}
                          title={`${st.name} • ${d.dateStr}\n1st click: P (2P) · 2nd click: A (2A) · 3rd click: L (2L)`}
                        >
                          {cell.codeText || ''}
                        </td>
                      );
                    })}

                    <td className="p-1 border-b border-r border-[#94A3B8] bg-[#DDF2DC] text-[#065F46] text-center font-black tabular-nums">
                      {stTot.presentSessions}
                    </td>
                    <td className="p-1 border-b border-r border-[#94A3B8] bg-[#FBE1DC] text-[#9F1239] text-center font-black tabular-nums">
                      {stTot.absentSessions}
                    </td>
                    <td className="p-1 border-b border-r border-[#94A3B8] bg-[#FCF3CE] text-[#92400E] text-center font-black tabular-nums">
                      {stTot.leaveSessions}
                    </td>
                    <td className="p-1 border-b border-r border-[#94A3B8] bg-[#DAE9F8] text-[#1E40AF] text-center font-black tabular-nums">
                      {monthlySummary.totalHolidays}
                    </td>
                    <td className="px-1.5 py-0.5 border-b border-[#94A3B8] bg-white">
                      <input
                        type="text"
                        value={remarksMap[st.id] ?? ''}
                        onChange={(e) => updateStudentRemark(st.id, e.target.value)}
                        placeholder={`${stTot.attendancePercentage.toFixed(0)}%`}
                        aria-label={`Remarks for ${st.name}`}
                        className="w-full min-w-[70px] bg-transparent text-[10px] font-semibold text-slate-700 placeholder:text-slate-400 outline-none"
                      />
                    </td>
                  </tr>
                );
              })}

              {/* Clean Ruled Filler Rows Matching Printed Sheet Visual */}
              {Array.from({ length: blankPadCount }, (_, i) => (
                <tr key={`pad-${i}`} className="h-[22px]">
                  <td className="border-b border-r border-[#94A3B8]" />
                  <td className="border-b border-r border-[#94A3B8]" />
                  <td className="sticky left-0 z-10 bg-white border-b border-r border-[#94A3B8] shadow-[2px_0_4px_rgba(15,23,42,0.06)]" />
                  {calendarDays.map((d) => {
                    const col = monthlySummary.dayTotals[d.dateStr];
                    return (
                      <td
                        key={d.dateStr}
                        className={`border-b border-r border-[#94A3B8] ${
                          col?.isSunday
                            ? 'bg-[#FFFBF5]'
                            : col?.holiday
                              ? 'bg-[#F0F7FF]'
                              : 'bg-white'
                        }`}
                      />
                    );
                  })}
                  <td className="border-b border-r border-[#94A3B8] bg-[#DDF2DC]" />
                  <td className="border-b border-r border-[#94A3B8] bg-[#FBE1DC]" />
                  <td className="border-b border-r border-[#94A3B8] bg-[#FCF3CE]" />
                  <td className="border-b border-r border-[#94A3B8] bg-[#DAE9F8]" />
                  <td className="border-b border-[#94A3B8]" />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bottom 3-Card Strip: Legend Box + MONTHLY SUMMARY + NOTES / REMARKS */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-2 items-stretch">
          {/* Card 1: P/A/L/H Legend Box */}
          <div className="md:col-span-3 border border-slate-500 rounded-xl p-3 bg-white flex flex-col justify-center space-y-2">
            {[
              { code: 'P', label: 'Present', bg: 'bg-[#DDF2DC]' },
              { code: 'A', label: 'Absent', bg: 'bg-[#FBE1DC]' },
              { code: 'L', label: 'Leave', bg: 'bg-[#FCF3CE]' },
              { code: 'H', label: 'Holiday', bg: 'bg-[#DAE9F8]' },
            ].map((item) => (
              <div key={item.code} className="flex items-center gap-2.5 text-xs font-bold text-[#11223A]">
                <span
                  className={`w-6 h-6 rounded border border-slate-600 ${item.bg} flex items-center justify-center font-black text-xs text-[#0F172A] shrink-0`}
                >
                  {item.code}
                </span>
                <span>- {item.label}</span>
              </div>
            ))}
          </div>

          {/* Card 2: MONTHLY SUMMARY */}
          <div className="md:col-span-4 relative border border-slate-500 rounded-xl px-3.5 pt-4 pb-3 bg-white mt-2 md:mt-0">
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[#10233D] text-white text-[10px] font-black tracking-wider px-4 py-0.5 rounded-full whitespace-nowrap">
              MONTHLY SUMMARY
            </div>
            <div className="space-y-1.5 text-[11px] pt-0.5">
              {[
                {
                  label: 'Total Working Days',
                  value: String(monthlySummary.totalWorkingDays),
                },
                {
                  label: 'Total Present Days',
                  value: String(monthlySummary.totalPresentSessions),
                },
                {
                  label: 'Total Absent Days',
                  value: String(monthlySummary.totalAbsentSessions),
                },
                {
                  label: 'Total Leave Days',
                  value: String(monthlySummary.totalLeaveSessions),
                },
                {
                  label: 'Total Holiday Days',
                  value: String(monthlySummary.totalHolidays),
                },
                {
                  label: 'Attendance %',
                  value: `${monthlySummary.attendancePercentage.toFixed(2)}%`,
                },
              ].map((row) => (
                <div key={row.label} className="flex items-end gap-1.5">
                  <span className="font-bold text-[#11223A] w-32 shrink-0">{row.label}</span>
                  <span className="font-bold text-slate-700">:</span>
                  <span className="flex-1 border-b border-slate-500 px-1 font-black text-[#11223A] tabular-nums">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 3: NOTES / REMARKS */}
          <div className="md:col-span-5 relative border border-slate-500 rounded-xl px-3.5 pt-4 pb-2.5 bg-white mt-2 md:mt-0 flex flex-col">
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-[#10233D] text-white text-[10px] font-black tracking-wider px-5 py-0.5 rounded-full whitespace-nowrap">
              NOTES / REMARKS
            </div>
            <textarea
              value={notesValue}
              onChange={(e) => updateMeta({ notes: e.target.value })}
              rows={5}
              placeholder="Write class notes or remarks..."
              aria-label="Notes and Remarks"
              className="w-full flex-1 bg-transparent resize-none outline-none text-xs font-semibold text-[#11223A] leading-[24px] placeholder:text-slate-400"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, #94A3B8 23px, #94A3B8 24px)',
              }}
            />
          </div>
        </div>

        {/* Bottom 4 Signature Blocks with Green/Blue/Purple/Orange User Circles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 pt-3 pb-1 overflow-visible">
          {[
            { label: 'Class Teacher', bg: 'bg-[#16A34A]', docKey: null },
            { label: 'Checked By', bg: 'bg-[#2563EB]', docKey: null },
            { label: 'Vice Principal / HM', bg: 'bg-[#9333EA]', docKey: 'monthly_att2_hm' },
            { label: 'Principal', bg: 'bg-[#EA580C]', docKey: 'monthly_att2_principal' },
          ].map((sig) => {
            const inner = (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-full ${sig.bg} text-white flex items-center justify-center shrink-0 shadow-xs`}
                  >
                    <User size={13} strokeWidth={2.5} />
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold text-[#11223A] leading-tight">
                    {sig.label}
                  </span>
                </div>
                <div className="pt-5 border-b border-slate-500" />
                <div className="flex items-end gap-1.5 text-[10px] font-extrabold text-[#11223A]">
                  <span>DATE</span>
                  <span className="flex-1 border-b border-slate-500" />
                </div>
              </div>
            );
            return sig.docKey ? (
              <SignatureStampLongPressZone
                key={sig.label}
                docKey={sig.docKey}
                label={`${sig.label} Stamp & Sign`}
                className="rounded-lg p-1 -m-1 hover:bg-emerald-50/40 transition-colors"
              >
                {inner}
              </SignatureStampLongPressZone>
            ) : (
              <div key={sig.label}>{inner}</div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
