import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { StorageService } from '../../../services/storage';
import {
  buildOfficialPrintHtml,
  executeIframePrint,
  exportAndSaveExcelXls,
  exportVisualHtmlToPdf,
  printHtmlDocument,
} from '../../../services/printAndFileService';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { FormattedDateInput } from '../../common/FormattedDateInput';
import { DateFormatter } from '../../../utils/dateFormatter';

interface TeacherAttendanceReportsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'ur';
}

type ReportTab = 'daily' | 'monthly' | 'teacher_wise' | 'audit';

export const TeacherAttendanceReportsModal: React.FC<TeacherAttendanceReportsModalProps> = ({
  isOpen,
  onClose,
  lang,
}) => {
  const [reportType, setReportType] = useState<ReportTab>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(() => DateFormatter.todayIso());
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    DateFormatter.todayIso().slice(0, 7)
  );
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('ALL');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useOverlayBackHandler(isOpen, onClose, 'teacher_reports_modal');

  const staffList = StorageService.getOfficialTeachers();
  const allRecords = StorageService.getTeacherAttendance();
  const auditLogs = StorageService.getTeacherAttendanceAudit();

  const monthAuditLogs = useMemo(
    () => auditLogs.filter((entry) => !selectedMonth || entry.date.startsWith(selectedMonth)),
    [auditLogs, selectedMonth]
  );

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  // 1. Daily Roll Call HTML
  const buildDailyReportHtml = (dateStr: string) => {
    const rec = StorageService.getTeacherAttendanceByDate(dateStr);
    const iso = DateFormatter.toIsoDate(dateStr);
    const [ry, rm, rd] = iso ? iso.split('-').map(Number) : [0, 0, 0];
    const dateObj = ry && rm && rd ? new Date(ry, rm - 1, rd) : new Date(dateStr);
    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const formattedDate = isNaN(dateObj.getTime())
      ? DateFormatter.format(dateStr)
      : `${weekdays[dateObj.getDay()]}, ${DateFormatter.format(dateStr)}`;

    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;
    let dutyCount = 0;
    let lateCount = 0;

    const rows = staffList
      .map((s, idx) => {
        const st = rec.statusMap?.[s.id] || 'Present';
        if (st === 'Present') presentCount++;
        else if (st === 'Absent') absentCount++;
        else if (st === 'Leave') leaveCount++;
        else if (st === 'On-Duty') dutyCount++;
        else if (st === 'Late') lateCount++;

        const qrTime = rec.qrTimestamps?.[s.id] || rec.timeIn?.[s.id] || '—';
        const note = rec.notes?.[s.id] || '';
        const color =
          st === 'Present'
            ? '#166534'
            : st === 'Absent'
            ? '#991B1B'
            : st === 'Leave'
            ? '#9A3412'
            : st === 'On-Duty'
            ? '#1E40AF'
            : '#6B21A8';

        return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><strong>${s.name}</strong><br/><span style="font-size:10px;color:#64748b;">${s.urduName || ''}</span></td>
          <td><strong>${s.designation}</strong> (BPS-${s.bps || 14})</td>
          <td><code>${s.cnic}</code></td>
          <td>${s.personalNo || '—'}</td>
          <td><strong style="color:${color};background:#f8fafc;padding:3px 8px;border-radius:6px;border:1px solid #cbd5e1;">${st}</strong></td>
          <td style="text-align:center;font-weight:700;">${qrTime}</td>
          <td>${note || '—'}</td>
          <td style="width:95px;border-bottom:1px dotted #94a3b8;"></td>
        </tr>
      `;
      })
      .join('');

    const bodyHtml = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <span style="font-size:11px;font-weight:700;color:#065f46;text-transform:uppercase;">OFFICIAL DAILY TEACHER REGISTER</span>
          <h2 style="font-size:16px;margin:2px 0 0 0;font-weight:800;color:#0f172a;">${formattedDate}</h2>
        </div>
        <div style="text-align:right;font-size:12px;">
          <span style="color:#166534;font-weight:700;">Present: ${presentCount}</span> |
          <span style="color:#991B1B;font-weight:700;">Absent: ${absentCount}</span> |
          <span style="color:#9A3412;font-weight:700;">Leave: ${leaveCount}</span> |
          <span style="color:#1E40AF;font-weight:700;">On-Duty: ${dutyCount}</span> |
          <span style="color:#6B21A8;font-weight:700;">Late: ${lateCount}</span>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th style="width:32px;text-align:center;">#</th>
            <th>Teacher Name</th>
            <th>Designation &amp; BPS</th>
            <th>CNIC</th>
            <th>Personal No</th>
            <th>Status</th>
            <th>QR / Time In</th>
            <th>Remarks / Duty</th>
            <th>Sign</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div style="margin-top:32px;display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
        <div style="border-top:1.5px solid #334155;padding-top:6px;width:180px;text-align:center;">
          Attendance Incharge / SPST
        </div>
        <div style="border-top:1.5px solid #334155;padding-top:6px;width:220px;text-align:center;">
          Head Teacher Stamp &amp; Signature<br/>
          <span style="font-size:10px;font-weight:400;color:#64748b;">GPS Chambai Kohat • EMIS 16454</span>
        </div>
      </div>
    `;

    return {
      title: `Daily Teacher Attendance - ${formattedDate}`,
      bodyHtml,
      orientation: 'portrait' as const,
      fileName: `Teacher_Daily_${dateStr}`,
    };
  };

  // 2. Monthly Attendance Matrix HTML
  const buildMonthlyReportHtml = (yearMonth: string) => {
    const [yearStr, monthStr] = yearMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const daysInMonth = new Date(year, month, 0).getDate();

    let workingDaysCount = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (new Date(year, month - 1, d).getDay() !== 0) {
        workingDaysCount++;
      }
    }

    const monthName = DateFormatter.formatMonthYear(yearMonth);

    const headerDays = Array.from({ length: daysInMonth }, (_, i) => i + 1)
      .map((d) => `<th style="padding:4px 2px;font-size:10px;text-align:center;min-width:20px;">${d}</th>`)
      .join('');

    const rows = staffList
      .map((s, idx) => {
        let pCount = 0;
        let aCount = 0;
        let lCount = 0;
        let odCount = 0;
        let ltCount = 0;

        const dayCells = Array.from({ length: daysInMonth }, (_, i) => {
          const dayNum = i + 1;
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
          const rec = allRecords.find((r) => r.date === dateStr);
          const isSunday = new Date(year, month - 1, dayNum).getDay() === 0;

          if (isSunday) {
            return `<td style="background:#fee2e2;color:#991b1b;font-size:9px;text-align:center;font-weight:bold;padding:4px 1px;">S</td>`;
          }

          if (!rec) {
            return `<td style="background:#f1f5f9;color:#94a3b8;font-size:9px;text-align:center;padding:4px 1px;">—</td>`;
          }

          const st = rec.statusMap?.[s.id] || 'Present';
          if (st === 'Present') pCount++;
          else if (st === 'Absent') aCount++;
          else if (st === 'Leave') lCount++;
          else if (st === 'On-Duty') odCount++;
          else if (st === 'Late') ltCount++;

          const letter =
            st === 'Present'
              ? 'P'
              : st === 'Absent'
              ? 'A'
              : st === 'Leave'
              ? 'L'
              : st === 'On-Duty'
              ? 'OD'
              : 'Lt';
          const bg =
            st === 'Present'
              ? '#dcfce7'
              : st === 'Absent'
              ? '#fee2e2'
              : st === 'Leave'
              ? '#ffedd5'
              : st === 'On-Duty'
              ? '#dbeafe'
              : '#f3e8ff';
          const color =
            st === 'Present'
              ? '#166534'
              : st === 'Absent'
              ? '#991b1b'
              : st === 'Leave'
              ? '#9a3412'
              : st === 'On-Duty'
              ? '#1e40af'
              : '#6b21a8';

          return `<td style="background:${bg};color:${color};font-size:9px;font-weight:bold;text-align:center;padding:4px 1px;">${letter}</td>`;
        }).join('');

        const recordedCount = pCount + aCount + lCount + odCount + ltCount;
        const pctDenom = Math.max(1, recordedCount || workingDaysCount);
        const percent = Math.round(((pCount + odCount + ltCount) / pctDenom) * 100);

        return `
        <tr>
          <td style="text-align:center;font-size:10px;">${idx + 1}</td>
          <td style="white-space:nowrap;font-size:11px;"><strong>${s.name}</strong><br/><span style="font-size:9px;color:#64748b;">${s.designation}</span></td>
          ${dayCells}
          <td style="text-align:center;font-weight:bold;background:#ecfdf5;color:#065f46;font-size:10px;">${pCount}</td>
          <td style="text-align:center;font-weight:bold;background:#fef2f2;color:#991b1b;font-size:10px;">${aCount}</td>
          <td style="text-align:center;font-weight:bold;background:#fff7ed;color:#9a3412;font-size:10px;">${lCount}</td>
          <td style="text-align:center;font-weight:bold;background:#eff6ff;color:#1e40af;font-size:10px;">${odCount}</td>
          <td style="text-align:center;font-weight:bold;font-size:10px;">${percent}%</td>
        </tr>
      `;
      })
      .join('');

    const bodyHtml = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:8px 12px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <span style="font-size:11px;font-weight:700;color:#065f46;text-transform:uppercase;">MONTHLY TEACHER ATTENDANCE REGISTER</span>
          <h2 style="font-size:16px;margin:2px 0 0 0;font-weight:800;color:#0f172a;">Month: ${monthName} (Working Days: ${workingDaysCount})</h2>
        </div>
        <div style="font-size:11px;color:#475569;">
          <strong>Legend:</strong>
          <span style="color:#166534;font-weight:bold;">P = Present</span> |
          <span style="color:#991b1b;font-weight:bold;">A = Absent</span> |
          <span style="color:#9a3412;font-weight:bold;">L = Leave</span> |
          <span style="color:#1e40af;font-weight:bold;">OD = On-Duty</span> |
          <span style="color:#991b1b;font-weight:bold;">S = Sunday</span>
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:10px;">
        <thead>
          <tr>
            <th style="width:24px;text-align:center;">#</th>
            <th style="text-align:left;min-width:130px;">Teacher Name</th>
            ${headerDays}
            <th style="text-align:center;background:#ecfdf5;color:#065f46;min-width:24px;">P</th>
            <th style="text-align:center;background:#fef2f2;color:#991b1b;min-width:24px;">A</th>
            <th style="text-align:center;background:#fff7ed;color:#9a3412;min-width:24px;">L</th>
            <th style="text-align:center;background:#eff6ff;color:#1e40af;min-width:24px;">OD</th>
            <th style="text-align:center;min-width:32px;">%</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    return {
      title: `Monthly Teacher Attendance Register - ${monthName}`,
      bodyHtml,
      orientation: 'landscape' as const,
      fileName: `Teacher_Monthly_${yearMonth}`,
    };
  };

  // 3. Teacher-Wise Summary Report
  const buildTeacherWiseReportHtml = (yearMonth: string, teacherId: string) => {
    const monthRecords = allRecords
      .filter((r) => !yearMonth || r.date.startsWith(yearMonth))
      .sort((a, b) => a.date.localeCompare(b.date));

    const targetStaff =
      teacherId === 'ALL'
        ? staffList
        : staffList.filter((s) => s.id === teacherId);

    const summaryRows = targetStaff
      .map((s, idx) => {
        let p = 0;
        let a = 0;
        let l = 0;
        let od = 0;
        let lt = 0;
        let qrCount = 0;

        monthRecords.forEach((rec) => {
          const st = rec.statusMap?.[s.id];
          if (!st) return;
          if (st === 'Present') p++;
          else if (st === 'Absent') a++;
          else if (st === 'Leave') l++;
          else if (st === 'On-Duty') od++;
          else if (st === 'Late') lt++;
          if (rec.qrTimestamps?.[s.id]) qrCount++;
        });

        const total = p + a + l + od + lt;
        const pct = total > 0 ? Math.round(((p + od + lt) / total) * 100) : 0;

        return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><strong>${s.name}</strong></td>
          <td>${s.designation} (BPS-${s.bps || 14})</td>
          <td>${s.personalNo || '—'}</td>
          <td style="text-align:center;font-weight:bold;">${total}</td>
          <td style="text-align:center;color:#166534;font-weight:bold;">${p}</td>
          <td style="text-align:center;color:#991b1b;font-weight:bold;">${a}</td>
          <td style="text-align:center;color:#9a3412;font-weight:bold;">${l}</td>
          <td style="text-align:center;color:#1e40af;font-weight:bold;">${od}</td>
          <td style="text-align:center;color:#6b21a8;font-weight:bold;">${lt}</td>
          <td style="text-align:center;color:#05583a;font-weight:bold;">${qrCount}</td>
          <td style="text-align:center;font-weight:bold;">${pct}%</td>
        </tr>`;
      })
      .join('');

    let detailSection = '';
    if (teacherId !== 'ALL' && targetStaff[0]) {
      const teacher = targetStaff[0];
      const detailRows = monthRecords
        .map((rec) => {
          const st = rec.statusMap?.[teacher.id] || 'Present';
          const qrT = rec.qrTimestamps?.[teacher.id] || rec.timeIn?.[teacher.id] || '—';
          const note = rec.notes?.[teacher.id] || '—';
          return `
          <tr>
            <td>${DateFormatter.format(rec.date)}</td>
            <td>${rec.dayName || ''}</td>
            <td><strong>${st}</strong></td>
            <td style="text-align:center;">${qrT}</td>
            <td>${note}</td>
          </tr>`;
        })
        .join('');

      detailSection = `
        <h3 style="font-size:13px;font-weight:800;margin:16px 0 8px 0;">Date-by-Date Attendance Log — ${teacher.name}</h3>
        <table>
          <thead>
            <tr><th>Date</th><th>Day</th><th>Status</th><th>QR / Time In</th><th>Remarks</th></tr>
          </thead>
          <tbody>${detailRows || '<tr><td colspan="5" style="text-align:center;">No records for selected month.</td></tr>'}</tbody>
        </table>`;
    }

    const formattedMonthLabel = yearMonth ? DateFormatter.formatMonthYear(yearMonth) : 'All Months';
    const bodyHtml = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:12px;">
        <span style="font-size:11px;font-weight:700;color:#065f46;text-transform:uppercase;">TEACHER-WISE ATTENDANCE SUMMARY</span>
        <h2 style="font-size:15px;margin:2px 0 0 0;font-weight:800;color:#0f172a;">Month: ${formattedMonthLabel} • Scope: ${teacherId === 'ALL' ? 'All Staff' : targetStaff[0]?.name || 'Teacher'}</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Teacher Name</th>
            <th>Designation</th>
            <th>P.No</th>
            <th>Days</th>
            <th>P</th>
            <th>A</th>
            <th>L</th>
            <th>OD</th>
            <th>Late</th>
            <th>QR Check-ins</th>
            <th>%</th>
          </tr>
        </thead>
        <tbody>${summaryRows}</tbody>
      </table>
      ${detailSection}
    `;

    return {
      title: `Teacher-Wise Attendance Report - ${yearMonth}`,
      bodyHtml,
      orientation: 'landscape' as const,
      fileName: `Teacher_Wise_Summary_${yearMonth}`,
    };
  };

  // 4. QR Scan & Override Audit Report
  const buildAuditReportHtml = (yearMonth: string) => {
    const filtered = auditLogs.filter((entry) => !yearMonth || entry.date.startsWith(yearMonth));
    const rows = filtered
      .map((entry, idx) => {
        const readableTs = DateFormatter.formatDateTime(entry.timestamp);
        const methodLabel =
          entry.method === 'qr_scan'
            ? 'QR Scan'
            : entry.method === 'bulk_present'
            ? 'Bulk Present'
            : 'Manual Override';
        return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${readableTs}</td>
          <td>${DateFormatter.format(entry.date)}</td>
          <td><strong>${entry.staffName}</strong></td>
          <td><strong>${methodLabel}</strong></td>
          <td>${entry.previousStatus || '—'} → <strong>${entry.newStatus}</strong></td>
          <td style="font-size:10px;">${entry.qrTokenUsed || entry.note || '—'}</td>
        </tr>`;
      })
      .join('');

    const bodyHtml = `
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin-bottom:12px;">
        <span style="font-size:11px;font-weight:700;color:#065f46;text-transform:uppercase;">TEACHER QR ATTENDANCE &amp; MANUAL OVERRIDE AUDIT LOG</span>
        <h2 style="font-size:15px;margin:2px 0 0 0;font-weight:800;color:#0f172a;">Month: ${yearMonth ? DateFormatter.formatMonthYear(yearMonth) : 'All'} • Total Audit Entries: ${filtered.length}</h2>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Timestamp</th>
            <th>Att. Date</th>
            <th>Teacher Name</th>
            <th>Method</th>
            <th>Status Change</th>
            <th>QR Token / Note</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;">No QR scans or manual overrides logged for this month yet.</td></tr>'}</tbody>
      </table>
    `;

    return {
      title: `Teacher QR & Override Audit Log - ${yearMonth}`,
      bodyHtml,
      orientation: 'landscape' as const,
      fileName: `Teacher_Audit_Log_${yearMonth}`,
    };
  };

  const getCurrentReportSpec = () => {
    if (reportType === 'daily') return buildDailyReportHtml(selectedDate);
    if (reportType === 'monthly') return buildMonthlyReportHtml(selectedMonth);
    if (reportType === 'teacher_wise') return buildTeacherWiseReportHtml(selectedMonth, selectedTeacherId);
    return buildAuditReportHtml(selectedMonth);
  };

  const handleDirectPrint = () => {
    const { title, bodyHtml, orientation } = getCurrentReportSpec();
    const fullHtml = buildOfficialPrintHtml(title, bodyHtml, orientation, true);
    executeIframePrint(fullHtml, title);
    printHtmlDocument(title, bodyHtml, orientation, true, 'Staff Attendance/Monthly Reports');
    notify('Print dialog triggered!');
  };

  const handleDirectSavePdf = async () => {
    setIsExporting(true);
    try {
      const { title, bodyHtml, orientation, fileName } = getCurrentReportSpec();
      const res = await exportVisualHtmlToPdf(title, bodyHtml, {
        orientation,
        includeHeader: true,
        customFileName: `${fileName}.pdf`,
        subFolder: 'Staff Attendance/Monthly Reports',
        moduleName: 'Staff Attendance',
      });
      notify(`Saved real PDF: ${res.fileName}`);
    } catch {
      notify('Could not export PDF. Use Print Preview.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveExcel = () => {
    const { title, bodyHtml } = getCurrentReportSpec();
    const res = exportAndSaveExcelXls(
      title,
      bodyHtml,
      'Staff Attendance/Monthly Reports',
      'Staff Attendance'
    );
    notify(`Saved Excel spreadsheet: ${res.fileName}`);
  };

  const handleOpenPrintPreview = () => {
    const { title, bodyHtml, orientation } = getCurrentReportSpec();
    printHtmlDocument(title, bodyHtml, orientation, true, 'Staff Attendance/Monthly Reports');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 animate-fade-in">
      <div className="bg-white w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">
                {lang === 'ur' ? 'حاضری رپورٹس اور رجسٹر' : 'Teacher Attendance Reports & Audit Log'}
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                Daily, Monthly, Teacher-Wise &amp; QR Audit Log (Print, Preview, PDF &amp; XLS)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="gps-btn-icon bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {statusNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* 4 Report Type Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 p-1.5 rounded-2xl">
          {[
            { id: 'daily' as ReportTab, label: 'Daily Roll Call' },
            { id: 'monthly' as ReportTab, label: 'Monthly Matrix' },
            { id: 'teacher_wise' as ReportTab, label: 'Teacher-Wise' },
            { id: 'audit' as ReportTab, label: `Audit Log (${monthAuditLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setReportType(tab.id)}
              className={`gps-btn gps-btn-sm gps-btn-full border-transparent text-xs ${
                reportType === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        {reportType === 'daily' ? (
          <div>
            <label className="block text-[11px] font-black text-slate-700 mb-1">
              Select Attendance Date
            </label>
            <FormattedDateInput
              value={selectedDate}
              onChange={setSelectedDate}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs font-bold text-slate-900 outline-none focus:border-emerald-600"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Select Month &amp; Year
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs font-bold text-slate-900 outline-none focus:border-emerald-600"
              />
            </div>
            {reportType === 'teacher_wise' && (
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Select Teacher
                </label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs font-bold text-slate-900 bg-white outline-none focus:border-emerald-600"
                >
                  <option value="ALL">All Staff Summary ({staffList.length})</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.designation})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Inline Live Audit Preview when Audit Log tab is open */}
        {reportType === 'audit' && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2 max-h-56 overflow-y-auto">
            <div className="flex items-center justify-between text-xs font-black text-slate-800">
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-700" />
                QR Scan &amp; Manual Override Audit Trail ({monthAuditLogs.length})
              </span>
            </div>
            {monthAuditLogs.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                No QR scans or manual status overrides logged for {selectedMonth}.
              </div>
            ) : (
              monthAuditLogs.slice(0, 25).map((entry) => (
                <div
                  key={entry.id}
                  className="bg-white border border-slate-200 rounded-xl p-2.5 text-[11px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-black text-slate-900 truncate">
                      {entry.staffName} ·{' '}
                      <span className="text-emerald-700">
                        {entry.method === 'qr_scan'
                          ? 'QR Scan'
                          : entry.method === 'bulk_present'
                          ? 'Bulk Present'
                          : 'Manual Override'}
                      </span>
                    </div>
                    <div className="text-slate-500 truncate">
                      {DateFormatter.format(entry.date)} · {entry.previousStatus || '—'} → <strong>{entry.newStatus}</strong> ·{' '}
                      {entry.note || ''}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Inline Teacher-Wise Quick Summary Preview */}
        {reportType === 'teacher_wise' && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5 max-h-52 overflow-y-auto">
            <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <UserCheck size={14} className="text-emerald-700" />
              <span>Summary Preview ({selectedMonth})</span>
            </div>
            {staffList
              .filter((s) => selectedTeacherId === 'ALL' || s.id === selectedTeacherId)
              .map((s) => {
                const mRecs = allRecords.filter((r) => r.date.startsWith(selectedMonth));
                let p = 0;
                let a = 0;
                let l = 0;
                let qr = 0;
                mRecs.forEach((r) => {
                  const st = r.statusMap?.[s.id];
                  if (st === 'Present') p++;
                  else if (st === 'Absent') a++;
                  else if (st === 'Leave') l++;
                  if (r.qrTimestamps?.[s.id]) qr++;
                });
                return (
                  <div
                    key={s.id}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] flex items-center justify-between"
                  >
                    <span className="font-bold text-slate-900">
                      {s.name} ({s.designation})
                    </span>
                    <span className="font-mono font-bold text-slate-700">
                      P:{p} A:{a} L:{l} QR:{qr}
                    </span>
                  </div>
                );
              })}
          </div>
        )}

        {/* Action Buttons: Preview, PDF, Excel, Print */}
        <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            onClick={handleOpenPrintPreview}
            className="gps-btn gps-btn-sm gps-btn-full bg-slate-900 hover:bg-slate-800 text-white border-slate-900 shadow-xs"
          >
            <Eye size={15} />
            <span>Print Preview</span>
          </button>

          <button
            disabled={isExporting}
            onClick={handleDirectSavePdf}
            className="gps-btn gps-btn-sm gps-btn-full bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-md disabled:opacity-60"
          >
            <Download size={15} />
            <span>{isExporting ? 'Saving...' : 'Save PDF'}</span>
          </button>

          <button
            onClick={handleSaveExcel}
            className="gps-btn gps-btn-sm gps-btn-full bg-teal-700 hover:bg-teal-600 text-white border-teal-700 shadow-xs"
          >
            <FileSpreadsheet size={15} />
            <span>Save XLS</span>
          </button>

          <button
            onClick={handleDirectPrint}
            className="gps-btn gps-btn-sm gps-btn-full bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-md"
          >
            <Printer size={15} />
            <span>Print Now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
