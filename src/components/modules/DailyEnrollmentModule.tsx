import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react';
import { DailyEnrollmentFormMeta, DailyEnrollmentRecord } from '../../types';
import { StorageService } from '../../services/storage';
import { OFFICIAL_SIX_CLASSES, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  OfficeA4TablePayload,
  exportA4TableBundle,
  buildA4TablePrintableHtml,
} from '../../services/officeExportService';
import { printHtmlDocument } from '../../services/printAndFileService';
import { getLocalTodayIso } from './OtherModule/AttendanceSubmodule';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { DateFormatter } from '../../utils/dateFormatter';

interface DailyEnrollmentModuleProps {
  lang: 'en' | 'ur';
}

export const DAILY_ENROLLMENT_LAUNCH_FILTER_KEY =
  'gps_daily_enrollment_launch_filter_v1';

export const DailyEnrollmentModule: React.FC<DailyEnrollmentModuleProps> = ({
  lang,
}) => {
  const [formMeta, setFormMeta] = useState<DailyEnrollmentFormMeta>(() =>
    StorageService.getDailyEnrollmentFormMeta()
  );
  const [records, setRecords] = useState<DailyEnrollmentRecord[]>(() =>
    StorageService.getDailyEnrollmentRecords()
  );

  // Student Information + Enrollment Details state matching Reference Image 2
  const [editingId, setEditingId] = useState<string | null>(null);
  const [enrolDate, setEnrolDate] = useState<string>(() => getLocalTodayIso());
  const [studentGender, setStudentGender] = useState<'Female' | 'Male'>('Male');
  const [selectedClassId, setSelectedClassId] = useState<string>('c-kachi');
  const [classFilter, setClassFilter] = useState<string>('ALL');

  const [freshCount, setFreshCount] = useState<string>('');
  const [dropoutCount, setDropoutCount] = useState<string>('');
  const [privateCount, setPrivateCount] = useState<string>('');
  const [publicGovtCount, setPublicGovtCount] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'F' | 'G' | 'P' | 'D'>('ALL');
  const [dateFilterMode, setDateFilterMode] = useState<'all' | 'date' | 'month' | 'year'>('all');
  const [filterDateVal, setFilterDateVal] = useState<string>(() => getLocalTodayIso());
  const [filterMonthVal, setFilterMonthVal] = useState<string>(() => getLocalTodayIso().slice(0, 7));
  const [filterYearVal, setFilterYearVal] = useState<string>(() => getLocalTodayIso().slice(0, 4));
  const [showMetaEditor, setShowMetaEditor] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<DailyEnrollmentRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    const consumeLaunchFilter = () => {
      try {
        const raw = sessionStorage.getItem(DAILY_ENROLLMENT_LAUNCH_FILTER_KEY);
        if (!raw) return;
        sessionStorage.removeItem(DAILY_ENROLLMENT_LAUNCH_FILTER_KEY);
        const parsed = JSON.parse(raw);
        if (
          parsed?.category === 'F' ||
          parsed?.category === 'G' ||
          parsed?.category === 'P' ||
          parsed?.category === 'D'
        ) {
          setCategoryFilter(parsed.category);
        }
      } catch {
        // ignore
      }
    };

    const syncRecords = () => {
      setRecords(StorageService.getDailyEnrollmentRecords());
    };

    consumeLaunchFilter();
    window.addEventListener('gps-daily-enrollment-updated', syncRecords);
    return () => {
      window.removeEventListener('gps-daily-enrollment-updated', syncRecords);
    };
  }, []);

  const updateMeta = <K extends keyof DailyEnrollmentFormMeta>(
    key: K,
    val: string
  ) => {
    const next = { ...formMeta, [key]: val };
    setFormMeta(next);
    StorageService.saveDailyEnrollmentFormMeta(next);
  };

  const resetEntryForm = () => {
    setEditingId(null);
    setFreshCount('');
    setDropoutCount('');
    setPrivateCount('');
    setPublicGovtCount('');
    setRemarks('');
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const f = Math.max(0, parseInt(freshCount || '0', 10) || 0);
    const d = Math.max(0, parseInt(dropoutCount || '0', 10) || 0);
    const p = Math.max(0, parseInt(privateCount || '0', 10) || 0);
    const g = Math.max(0, parseInt(publicGovtCount || '0', 10) || 0);

    if (f + d + p + g === 0) {
      showToast('Enter at least 1 enrollment number in Fresh, Dropout, Private, or Public.');
      return;
    }

    const targetDate = enrolDate || getLocalTodayIso();
    const clsMeta = getClassMetaByIdOrName(selectedClassId);

    // Prevent duplicate daily records for identical (date, class, gender) when adding
    if (!editingId) {
      const duplicate = records.find(
        (r) =>
          r.enrollmentDate === targetDate &&
          r.classId === clsMeta.id &&
          r.gender === studentGender
      );
      if (duplicate) {
        showToast(
          `An entry for ${clsMeta.shortCode} (${studentGender}) on ${DateFormatter.format(targetDate)} already exists. Loaded it for editing to avoid duplicates.`
        );
        handleEditRecord(duplicate);
        return;
      }
    }

    const dominantCategory: 'F' | 'G' | 'P' | 'D' =
      f >= g && f >= p && f >= d
        ? 'F'
        : g >= p && g >= d
        ? 'G'
        : p >= d
        ? 'P'
        : 'D';

    const record: DailyEnrollmentRecord = {
      id: editingId || `der-${Date.now()}`,
      enrollmentDate: targetDate,
      admissionNo: `EN-${targetDate.slice(5).replace('-', '')}`,
      studentName: `${clsMeta.shortCode} (${studentGender})`,
      fatherName: `Session ${formMeta.sessionYear}`,
      gender: studentGender,
      classId: clsMeta.id,
      className: clsMeta.displayName,
      category: dominantCategory,
      freshCount: f,
      dropoutCount: d,
      privateCount: p,
      govtCount: g,
      remarks: remarks.trim() || `F:${f} | D:${d} | P:${p} | G:${g}`,
      createdAt:
        (editingId ? records.find((r) => r.id === editingId)?.createdAt : undefined) ||
        new Date().toISOString(),
    };

    StorageService.saveDailyEnrollmentRecord(record);
    setRecords(StorageService.getDailyEnrollmentRecords());
    resetEntryForm();
    showToast(
      editingId
        ? `Updated Daily Enrollment for ${clsMeta.shortCode} (${record.enrollmentDate})!`
        : `Saved Daily Enrollment (${clsMeta.shortCode}, ${studentGender}) & synced Dashboard!`
    );
  };

  const handleEditRecord = (rec: DailyEnrollmentRecord) => {
    setEditingId(rec.id);
    setEnrolDate(rec.enrollmentDate);
    setStudentGender(rec.gender);
    setSelectedClassId(rec.classId);
    setFreshCount(String(rec.freshCount ?? (rec.category === 'F' ? 1 : 0)));
    setDropoutCount(String(rec.dropoutCount ?? (rec.category === 'D' ? 1 : 0)));
    setPrivateCount(String(rec.privateCount ?? (rec.category === 'P' ? 1 : 0)));
    setPublicGovtCount(String(rec.govtCount ?? (rec.category === 'G' ? 1 : 0)));
    setRemarks(rec.remarks || '');
  };

  const confirmDeleteRecord = () => {
    if (!deletingRecord) return;
    const id = deletingRecord.id;
    StorageService.deleteDailyEnrollmentRecord(id);
    setRecords(StorageService.getDailyEnrollmentRecords());
    if (editingId === id) resetEntryForm();
    setDeletingRecord(null);
    showToast('Deleted Daily Enrollment record & refreshed Dashboard.');
  };

  const liveTotals = useMemo(
    () => StorageService.getDailyEnrollmentCategoryTotals(),
    [records]
  );

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([getLocalTodayIso().slice(0, 4)]);
    records.forEach((r) => {
      const m = /^(\d{4})-/.exec(String(r.enrollmentDate || ''));
      if (m) yrs.add(m[1]);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const matched = records.filter((r) => {
      const dt = String(r.enrollmentDate || '').trim();
      if (dateFilterMode === 'date' && dt !== filterDateVal) return false;
      if (dateFilterMode === 'month' && !dt.startsWith(filterMonthVal)) return false;
      if (dateFilterMode === 'year' && !dt.startsWith(filterYearVal)) return false;
      if (classFilter !== 'ALL' && getClassMetaByIdOrName(r.classId || r.className).id !== classFilter) {
        return false;
      }

      if (categoryFilter === 'ALL') return true;
      const f = Number(r.freshCount ?? (r.category === 'F' ? 1 : 0)) || 0;
      const g = Number(r.govtCount ?? (r.category === 'G' ? 1 : 0)) || 0;
      const p = Number(r.privateCount ?? (r.category === 'P' ? 1 : 0)) || 0;
      const d = Number(r.dropoutCount ?? (r.category === 'D' ? 1 : 0)) || 0;
      if (categoryFilter === 'F') return f > 0;
      if (categoryFilter === 'G') return g > 0;
      if (categoryFilter === 'P') return p > 0;
      return d > 0;
    });

    // Newest-first chronological sort (latest date & latest created entry at top #1)
    return [...matched].sort((a, b) => {
      const dateCmp = String(b.enrollmentDate || '').localeCompare(String(a.enrollmentDate || ''));
      if (dateCmp !== 0) return dateCmp;
      const tsCmp = String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      if (tsCmp !== 0) return tsCmp;
      const admCmp = String(b.admissionNo || '').localeCompare(String(a.admissionNo || ''), undefined, {
        numeric: true,
      });
      if (admCmp !== 0) return admCmp;
      return String(b.id).localeCompare(String(a.id));
    });
  }, [records, categoryFilter, classFilter, dateFilterMode, filterDateVal, filterMonthVal, filterYearVal]);

  const filteredTotals = useMemo(() => {
    let f = 0;
    let d = 0;
    let p = 0;
    let g = 0;
    filteredRecords.forEach((r) => {
      f += Number(r.freshCount ?? (r.category === 'F' ? 1 : 0)) || 0;
      d += Number(r.dropoutCount ?? (r.category === 'D' ? 1 : 0)) || 0;
      p += Number(r.privateCount ?? (r.category === 'P' ? 1 : 0)) || 0;
      g += Number(r.govtCount ?? (r.category === 'G' ? 1 : 0)) || 0;
    });
    return { f, d, p, g, total: f + d + p + g };
  }, [filteredRecords]);

  // Date x (F, D, P, G) x (Every Class) x Total Summary Matrix (newest date on top)
  const enrollmentMatrix = useMemo(() => {
    const byDate = new Map<
      string,
      {
        date: string;
        f: number;
        d: number;
        p: number;
        g: number;
        classCounts: Record<string, number>;
        total: number;
      }
    >();

    const columnTotals: {
      f: number;
      d: number;
      p: number;
      g: number;
      classCounts: Record<string, number>;
      total: number;
    } = {
      f: 0,
      d: 0,
      p: 0,
      g: 0,
      classCounts: {},
      total: 0,
    };

    OFFICIAL_SIX_CLASSES.forEach((cls) => {
      columnTotals.classCounts[cls.id] = 0;
    });

    filteredRecords.forEach((rec) => {
      const dt = String(rec.enrollmentDate || '').trim() || 'Unknown';
      let row = byDate.get(dt);
      if (!row) {
        const initClasses: Record<string, number> = {};
        OFFICIAL_SIX_CLASSES.forEach((cls) => {
          initClasses[cls.id] = 0;
        });
        row = { date: dt, f: 0, d: 0, p: 0, g: 0, classCounts: initClasses, total: 0 };
        byDate.set(dt, row);
      }

      const fVal = Number(rec.freshCount ?? (rec.category === 'F' ? 1 : 0)) || 0;
      const dVal = Number(rec.dropoutCount ?? (rec.category === 'D' ? 1 : 0)) || 0;
      const pVal = Number(rec.privateCount ?? (rec.category === 'P' ? 1 : 0)) || 0;
      const gVal = Number(rec.govtCount ?? (rec.category === 'G' ? 1 : 0)) || 0;
      const entryTotal = fVal + dVal + pVal + gVal;

      const clsMeta = getClassMetaByIdOrName(rec.classId || rec.className);
      row.f += fVal;
      row.d += dVal;
      row.p += pVal;
      row.g += gVal;
      row.classCounts[clsMeta.id] = (row.classCounts[clsMeta.id] || 0) + entryTotal;
      row.total += entryTotal;

      columnTotals.f += fVal;
      columnTotals.d += dVal;
      columnTotals.p += pVal;
      columnTotals.g += gVal;
      columnTotals.classCounts[clsMeta.id] =
        (columnTotals.classCounts[clsMeta.id] || 0) + entryTotal;
      columnTotals.total += entryTotal;
    });

    const rows = Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
    return { rows, totals: columnTotals };
  }, [filteredRecords]);

  const buildExportPayload = (): OfficeA4TablePayload => ({
    title: 'DAILY ENROLLMENT REGISTER (F / G / P / D)',
    subtitle: `${formMeta.schoolName} (${formMeta.district}) • Session ${formMeta.sessionYear}`,
    metaLines: [
      `Directorate: ${formMeta.directorate}`,
      `Filtered Totals -> Fresh (F): ${filteredTotals.f}  |  Govt (G): ${filteredTotals.g}  |  Private (P): ${filteredTotals.p}  |  Dropout (D): ${filteredTotals.d}`,
    ],
    orientation: 'portrait',
    fileNameBase: `Daily_Enrollment_${enrolDate}`,
    subFolder: 'GPS Chambai Kohat/Admission/Admission Reports',
    moduleName: 'Daily Enrollment',
    columns: [
      { key: 'sno', header: 'S.No', align: 'center', widthChars: 7 },
      { key: 'date', header: 'Enrol Date', align: 'center', widthChars: 13 },
      { key: 'class', header: 'Class', align: 'center', widthChars: 14 },
      { key: 'gender', header: 'Gender', align: 'center', widthChars: 9 },
      { key: 'f', header: 'Fresh (F)', align: 'center', widthChars: 10 },
      { key: 'd', header: 'Dropout (D)', align: 'center', widthChars: 11 },
      { key: 'p', header: 'Private (P)', align: 'center', widthChars: 11 },
      { key: 'g', header: 'Public (G)', align: 'center', widthChars: 11 },
      { key: 'remarks', header: 'Remarks', align: 'left', widthChars: 22 },
    ],
    rows: [
      ...filteredRecords.map((r, idx) => {
        const meta = getClassMetaByIdOrName(r.classId);
        return {
          cells: [
            idx + 1,
            DateFormatter.format(r.enrollmentDate),
            meta.shortCode,
            r.gender,
            r.freshCount ?? (r.category === 'F' ? 1 : 0),
            r.dropoutCount ?? (r.category === 'D' ? 1 : 0),
            r.privateCount ?? (r.category === 'P' ? 1 : 0),
            r.govtCount ?? (r.category === 'G' ? 1 : 0),
            r.remarks || '',
          ],
          cellStyles: {
            2: {
              bgHex: meta.hex,
              textHex: meta.hex === '#FFC000' ? '#0F172A' : '#FFFFFF',
              bold: true,
            },
          },
        };
      }),
      {
        cells: [
          '',
          'TOTAL',
          `${filteredRecords.length} Entries`,
          '-',
          filteredTotals.f,
          filteredTotals.d,
          filteredTotals.p,
          filteredTotals.g,
          `Total Daily New Enrollment: ${filteredTotals.total}`,
        ],
        isTotalRow: true,
      },
    ],
  });

  const handleExport = async (fmt: 'print' | 'pdf' | 'docx' | 'jpg' | 'xlsx') => {
    const payload = buildExportPayload();
    if (fmt === 'print') {
      printHtmlDocument(
        payload.title,
        buildA4TablePrintableHtml(payload),
        'portrait',
        false,
        'Admission'
      );
      return;
    }
    setIsExporting(true);
    try {
      const res = await exportA4TableBundle(fmt, payload);
      showToast(`Saved A4 ${fmt.toUpperCase()}: ${res.fileName}`);
    } catch {
      showToast(`Export failed for ${fmt.toUpperCase()}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveEntry}
      className="space-y-3 w-full max-w-full overflow-x-hidden"
    >
      {/* COMPACT COLLAPSIBLE SESSION & SCHOOL HEADER STRIP */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setShowMetaEditor((v) => !v)}
          className="w-full bg-[#5C7C99] text-white px-3.5 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Building2 size={15} className="shrink-0" />
            <span className="text-xs font-black truncate">
              {formMeta.schoolName} ({formMeta.district}) • Session {formMeta.sessionYear}
            </span>
          </div>
          <span className="text-[10.5px] font-bold flex items-center gap-1 shrink-0 opacity-90">
            <span>{showMetaEditor ? 'Hide Details' : 'Session / School'}</span>
            {showMetaEditor ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>

        {showMetaEditor && (
          <div className="p-3 space-y-2.5 text-xs border-t border-slate-200 dark:border-slate-700">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                  Session Year
                </label>
                <input
                  type="text"
                  value={formMeta.sessionYear}
                  onChange={(e) => updateMeta('sessionYear', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                  Start Date
                </label>
                <input
                  type="text"
                  value={formMeta.startDate}
                  onChange={(e) => updateMeta('startDate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                  End Date
                </label>
                <input
                  type="text"
                  value={formMeta.endDate}
                  onChange={(e) => updateMeta('endDate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="sm:col-span-2">
                <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                  Directorate
                </label>
                <input
                  type="text"
                  value={formMeta.directorate}
                  onChange={(e) => updateMeta('directorate', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                  District
                </label>
                <input
                  type="text"
                  value={formMeta.district}
                  onChange={(e) => updateMeta('district', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-slate-500 dark:text-slate-400 mb-0.5">
                  School Name
                </label>
                <input
                  type="text"
                  value={formMeta.schoolName}
                  onChange={(e) => updateMeta('schoolName', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CARD 3: Student Information (Enrol Date + Student Gender Female/Male + Class Option) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="bg-[#5C7C99] text-white px-3.5 py-2 flex items-center gap-2">
          <User size={16} className="shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-tight">
            {lang === 'ur' ? 'طالب علم کی معلومات' : 'Student Information'}
          </h3>
        </div>
        <div className="p-3 space-y-3 text-xs">
          {/* Enrol Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                <span className="text-rose-600">*</span> Enrol Date
              </label>
              <FormattedDateInput
                required
                value={enrolDate}
                onChange={setEnrolDate}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-slate-900 dark:text-white min-h-[44px]"
              />
            </div>

            {/* Student Gender Female / Male */}
            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
                <span className="text-rose-600">*</span> Student Gender
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Female', 'Male'] as const).map((g) => {
                  const active = studentGender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setStudentGender(g)}
                      aria-pressed={active}
                      className={`min-h-[44px] px-3 rounded-lg border-2 flex items-center justify-center gap-2 font-black text-xs transition-all cursor-pointer ${
                        active
                          ? 'bg-[#5C7C99] text-white border-[#5C7C99] shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                          active ? 'border-white' : 'border-slate-400'
                        }`}
                      >
                        {active && <span className="w-2 h-2 rounded-full bg-white" />}
                      </span>
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact Single-Line Class Selector + Black All Classes Button */}
          <div>
            <label className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
              <span className="text-rose-600">*</span> Class (جماعت منتخب کریں)
            </label>
            <div className="gps-class-row">
              <button
                type="button"
                data-testid="daily-enrol-class-all"
                onClick={() => setClassFilter('ALL')}
                aria-pressed={classFilter === 'ALL'}
                className={`min-h-[30px] px-2 py-1 rounded-md border border-black bg-black text-white font-black text-[10px] transition-all cursor-pointer shrink-0 ${
                  classFilter === 'ALL' ? 'ring-2 ring-slate-900/35 shadow-xs' : 'opacity-85 hover:opacity-100'
                }`}
              >
                All Classes
              </button>
              {OFFICIAL_SIX_CLASSES.map((cls) => {
                const isSelected = classFilter === cls.id || (classFilter === 'ALL' && selectedClassId === cls.id);
                const isFormTarget = selectedClassId === cls.id;
                const darkText = cls.hex === '#FFC000';
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-testid={`daily-enrol-class-${cls.id}`}
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setClassFilter(cls.id);
                    }}
                    aria-pressed={isFormTarget}
                    data-preserve-dark-text={isSelected && darkText ? 'true' : undefined}
                    style={
                      isFormTarget
                        ? {
                            backgroundColor: cls.hex,
                            color: darkText ? '#0F172A' : '#FFFFFF',
                            borderColor: cls.hex,
                          }
                        : {
                            backgroundColor: `${cls.hex}18`,
                            color: darkText ? '#92400E' : cls.hex,
                            borderColor: cls.hex,
                          }
                    }
                    className={`min-h-[30px] px-2 py-1 rounded-md border font-black text-[10px] transition-all cursor-pointer shrink-0 ${
                      isFormTarget ? 'ring-2 ring-slate-900/25 shadow-xs' : 'hover:opacity-90'
                    }`}
                  >
                    {cls.shortCode}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* CARD 4: Enrollment Details (F / D / P / G boxes fitting mobile width) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="bg-[#5C7C99] text-white px-3.5 py-2 flex items-center gap-2">
          <TrendingUp size={16} className="shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-tight">
            {lang === 'ur' ? 'داخلہ کی تفصیلات' : 'Enrollment Details'}
          </h3>
        </div>
        <div className="p-3 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {/* Fresh Enrollment */}
            <div className="space-y-1">
              <div className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800">
                <label className="block text-[11px] font-black text-slate-800 dark:text-white mb-1">
                  Fresh Enrollment (F)
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={freshCount}
                  onChange={(e) => setFreshCount(e.target.value)}
                  placeholder="Enter enrollment"
                  className="w-full text-right font-black text-sm text-slate-950 dark:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <p className="text-[10.5px] font-bold text-rose-700 dark:text-rose-400 leading-tight px-0.5">
                Students enrolling in school for the first time.
              </p>
            </div>

            {/* Dropout / OOSC Enrollment */}
            <div className="space-y-1">
              <div className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800">
                <label className="block text-[11px] font-black text-slate-800 dark:text-white mb-1">
                  Dropout/ Out of School (OOSC) Enrollment (D)
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={dropoutCount}
                  onChange={(e) => setDropoutCount(e.target.value)}
                  placeholder="Enter enrollment"
                  className="w-full text-right font-black text-sm text-slate-950 dark:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <p className="text-[10.5px] font-bold text-rose-700 dark:text-rose-400 leading-tight px-0.5">
                Dropout or out-of-school students rejoining school.
              </p>
            </div>

            {/* Private Enrollment */}
            <div className="space-y-1">
              <div className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800">
                <label className="block text-[11px] font-black text-slate-800 dark:text-white mb-1">
                  Private Enrollment (P)
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={privateCount}
                  onChange={(e) => setPrivateCount(e.target.value)}
                  placeholder="Enter enrollment"
                  className="w-full text-right font-black text-sm text-slate-950 dark:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <p className="text-[10.5px] font-bold text-rose-700 dark:text-rose-400 leading-tight px-0.5">
                Students from private schools.
              </p>
            </div>

            {/* Public Enrollment */}
            <div className="space-y-1">
              <div className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-800">
                <label className="block text-[11px] font-black text-slate-800 dark:text-white mb-1">
                  Public Enrollment (G)
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={publicGovtCount}
                  onChange={(e) => setPublicGovtCount(e.target.value)}
                  placeholder="Enter enrollment"
                  className="w-full text-right font-black text-sm text-slate-950 dark:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <p className="text-[10.5px] font-bold text-rose-700 dark:text-rose-400 leading-tight px-0.5">
                Students from other government schools.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Remarks / Previous School note (optional)"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold text-xs text-slate-900 dark:text-white min-h-[44px]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-4 rounded-lg bg-[#5C7C99] hover:bg-[#496681] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Plus size={15} />
                <span>{editingId ? 'Update Entry' : 'Save Enrollment'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetEntryForm}
                  className="min-h-[44px] px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer"
                  aria-label="Reset form"
                >
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Live Dashboard Daily New Enrollment Totals + Date/Month/Year Filter + Chronological List */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black text-slate-900 dark:text-white">
              Saved Daily New Enrollment ({liveTotals.targetDate})
            </h4>
            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              Newest first (#1 at top) • Synced to Dashboard Card (F | G | P | D)
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL' as const, label: `All (${filteredTotals.total})`, bg: '#0F172A' },
                { id: 'F' as const, label: `F: ${filteredTotals.f}`, bg: '#D46E3A' },
                { id: 'G' as const, label: `G: ${filteredTotals.g}`, bg: '#2C9D84' },
                { id: 'P' as const, label: `P: ${filteredTotals.p}`, bg: '#CA8A04' },
                { id: 'D' as const, label: `D: ${filteredTotals.d}`, bg: '#76B242' },
              ]
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategoryFilter(chip.id)}
                style={{
                  backgroundColor: categoryFilter === chip.id ? chip.bg : undefined,
                  color: categoryFilter === chip.id ? '#FFFFFF' : undefined,
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border cursor-pointer tabular-nums ${
                  categoryFilter === chip.id
                    ? 'border-transparent shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Specific Date / Monthly / Yearly / All Dates Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all' as const, label: 'All Dates' },
                { id: 'month' as const, label: 'Monthly' },
                { id: 'year' as const, label: 'Yearly' },
                { id: 'date' as const, label: 'Specific Date' },
              ]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`daily-enrol-filter-${m.id}`}
                onClick={() => {
                  const today = getLocalTodayIso();
                  if (m.id === 'month' && !filterMonthVal) {
                    setFilterMonthVal(today.slice(0, 7));
                  }
                  if (m.id === 'year' && !filterYearVal) {
                    setFilterYearVal(today.slice(0, 4));
                  }
                  if (m.id === 'date' && !filterDateVal) {
                    setFilterDateVal(today);
                  }
                  setDateFilterMode(m.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer flex items-center gap-1 ${
                  dateFilterMode === m.id
                    ? 'bg-[#5C7C99] text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 hover:bg-slate-100'
                }`}
              >
                <Calendar size={12} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {dateFilterMode === 'date' && (
              <FormattedDateInput
                value={filterDateVal}
                onChange={setFilterDateVal}
                aria-label="Filter by date"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
              />
            )}
            {dateFilterMode === 'month' && (
              <input
                type="month"
                value={filterMonthVal}
                onChange={(e) => setFilterMonthVal(e.target.value)}
                aria-label="Filter by month"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
              />
            )}
            {dateFilterMode === 'year' && (
              <select
                value={filterYearVal}
                onChange={(e) => setFilterYearVal(e.target.value)}
                aria-label="Filter by year"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Year {yr}
                  </option>
                ))}
              </select>
            )}
            <span className="text-[10.5px] font-black text-slate-600 dark:text-slate-300 tabular-nums">
              {filteredRecords.length} {filteredRecords.length === 1 ? 'Entry' : 'Entries'}
            </span>
          </div>
        </div>

        {/* Fit-Width Chronological Vertical Records List with Sequential S.No */}
        <div className="space-y-2">
          {filteredRecords.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs font-bold text-slate-500">
              No daily enrollment entries match the selected filter.
            </div>
          ) : (
            filteredRecords.map((rec, idx) => {
              const clsMeta = getClassMetaByIdOrName(rec.classId);
              const fVal = rec.freshCount ?? (rec.category === 'F' ? 1 : 0);
              const dVal = rec.dropoutCount ?? (rec.category === 'D' ? 1 : 0);
              const pVal = rec.privateCount ?? (rec.category === 'P' ? 1 : 0);
              const gVal = rec.govtCount ?? (rec.category === 'G' ? 1 : 0);
              return (
                <div
                  key={rec.id}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-slate-900 text-white text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      style={{
                        backgroundColor: clsMeta.hex,
                        color: clsMeta.hex === '#FFC000' ? '#0F172A' : '#FFFFFF',
                      }}
                      data-preserve-dark-text={
                        clsMeta.hex === '#FFC000' ? 'true' : undefined
                      }
                      className="px-2 py-1 rounded-lg font-black text-xs shrink-0"
                    >
                      {clsMeta.shortCode}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {DateFormatter.format(rec.enrollmentDate)} • {rec.gender}
                      </div>
                      <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                        Fresh (F): {fVal} · Dropout (D): {dVal} · Private (P): {pVal} · Public (G): {gVal}
                      </div>
                      {rec.remarks && (
                        <div className="text-[10.5px] font-semibold text-slate-500 truncate">
                          {rec.remarks}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditRecord(rec)}
                      className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-black text-xs flex items-center gap-1 cursor-pointer"
                      aria-label="Edit Entry"
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingRecord(rec)}
                      className="min-h-[38px] min-w-[38px] px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-black text-xs flex items-center justify-center cursor-pointer"
                      aria-label="Delete Entry"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Export Actions */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('print')}
            className="gps-btn gps-btn-sm bg-slate-800 hover:bg-slate-900 text-white"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('pdf')}
            className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-700 text-white"
          >
            <FileText size={13} />
            <span>PDF</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('docx')}
            className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download size={13} />
            <span>DOCX</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('jpg')}
            className="gps-btn gps-btn-sm bg-amber-500 hover:bg-amber-600 text-slate-950"
            data-preserve-dark-text="true"
          >
            <ImageIcon size={13} />
            <span>JPG</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('xlsx')}
            className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <FileSpreadsheet size={13} />
            <span>XLSX</span>
          </button>
        </div>
      </div>

      {/* BOTTOM SUMMARY MATRIX TABLE: Date | F | D | P | G | Each Class (color-coded) | Total
          Scrolls vertically & horizontally with sticky frozen header & sticky frozen bottom Total row */}
      <div
        data-testid="daily-enrollment-summary-matrix"
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black text-slate-900 dark:text-white">
              Enrollment Summary Matrix (Date × F / D / P / G × Classes)
            </h4>
            <p className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              {dateFilterMode === 'month'
                ? `Monthly View (${DateFormatter.formatMonthYear(filterMonthVal)})`
                : dateFilterMode === 'year'
                ? `Yearly View (${filterYearVal})`
                : dateFilterMode === 'date'
                ? `Date View (${DateFormatter.format(filterDateVal)})`
                : 'All Dates'}{' '}
              • Scrolls both ways with frozen header &amp; total row
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-black tabular-nums">
            Grand Total: {enrollmentMatrix.totals.total}
          </span>
        </div>

        <div className="overflow-auto max-h-[54vh] rounded-xl border border-slate-300 dark:border-slate-700 relative bg-white dark:bg-slate-900">
          <table className="w-max min-w-full text-[11px] border-separate border-spacing-0 tabular-nums">
            <thead className="sticky top-0 z-20 shadow-[0_2px_6px_rgba(15,23,42,0.12)]">
              <tr>
                <th className="bg-[#5C7C99] text-white px-3 py-2 text-left font-black border-b border-r border-slate-400/50 whitespace-nowrap min-w-[104px]">
                  Date
                </th>
                <th
                  className="bg-[#D46E3A] text-white px-2.5 py-2 text-center font-black border-b border-r border-white/25 min-w-[46px]"
                  title="Fresh (F)"
                >
                  F
                </th>
                <th
                  className="bg-[#76B242] text-white px-2.5 py-2 text-center font-black border-b border-r border-white/25 min-w-[46px]"
                  title="Dropout (D)"
                >
                  D
                </th>
                <th
                  className="bg-[#CA8A04] text-white px-2.5 py-2 text-center font-black border-b border-r border-white/25 min-w-[46px]"
                  title="Private (P)"
                >
                  P
                </th>
                <th
                  className="bg-[#2C9D84] text-white px-2.5 py-2 text-center font-black border-b border-r border-white/25 min-w-[46px]"
                  title="Public / Govt (G)"
                >
                  G
                </th>
                {OFFICIAL_SIX_CLASSES.map((cls) => {
                  const isAmber = cls.hex === '#FFC000';
                  return (
                    <th
                      key={cls.id}
                      data-preserve-dark-text={isAmber ? 'true' : undefined}
                      style={{
                        backgroundColor: cls.hex,
                        color: isAmber ? '#0F172A' : '#FFFFFF',
                      }}
                      className="px-2.5 py-2 text-center font-black border-b border-r border-white/25 whitespace-nowrap min-w-[74px]"
                    >
                      {cls.shortCode}
                    </th>
                  );
                })}
                <th className="bg-[#0F172A] text-white px-3 py-2 text-center font-black border-b border-slate-700 whitespace-nowrap min-w-[64px]">
                  Total
                </th>
              </tr>
            </thead>

            <tbody>
              {enrollmentMatrix.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6 + OFFICIAL_SIX_CLASSES.length}
                    className="py-5 px-4 text-center text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900"
                  >
                    No enrollment records found for the selected filter.
                  </td>
                </tr>
              ) : (
                enrollmentMatrix.rows.map((row, rIdx) => (
                  <tr
                    key={row.date}
                    className={
                      rIdx % 2 === 0
                        ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        : 'bg-slate-50/80 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/80'
                    }
                  >
                    <td className="px-3 py-2 font-black text-slate-900 dark:text-white border-b border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">
                      {DateFormatter.format(row.date)}
                    </td>
                    <td className="px-2.5 py-2 text-center font-extrabold text-[#B45309] dark:text-orange-300 border-b border-r border-slate-200 dark:border-slate-700">
                      {row.f}
                    </td>
                    <td className="px-2.5 py-2 text-center font-extrabold text-[#4D7C0F] dark:text-lime-300 border-b border-r border-slate-200 dark:border-slate-700">
                      {row.d}
                    </td>
                    <td className="px-2.5 py-2 text-center font-extrabold text-[#A16207] dark:text-amber-300 border-b border-r border-slate-200 dark:border-slate-700">
                      {row.p}
                    </td>
                    <td className="px-2.5 py-2 text-center font-extrabold text-[#0F766E] dark:text-teal-300 border-b border-r border-slate-200 dark:border-slate-700">
                      {row.g}
                    </td>
                    {OFFICIAL_SIX_CLASSES.map((cls) => {
                      const val = row.classCounts[cls.id] || 0;
                      return (
                        <td
                          key={cls.id}
                          style={{
                            backgroundColor: val > 0 ? `${cls.hex}18` : undefined,
                            color: val > 0 ? (cls.hex === '#FFC000' ? '#B45309' : cls.hex) : undefined,
                          }}
                          className={`px-2.5 py-2 text-center font-black border-b border-r border-slate-200 dark:border-slate-700 ${
                            val === 0 ? 'text-slate-400 dark:text-slate-500 font-semibold' : ''
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-center font-black text-slate-950 dark:text-white bg-slate-100/90 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                      {row.total}
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            <tfoot className="sticky bottom-0 z-20 shadow-[0_-2px_6px_rgba(15,23,42,0.14)]">
              <tr className="bg-[#0F172A] text-white font-black">
                <td className="bg-[#0F172A] text-white px-3 py-2.5 text-left border-t-2 border-r border-slate-700 whitespace-nowrap">
                  TOTAL ({enrollmentMatrix.rows.length}d)
                </td>
                <td className="bg-[#1E293B] text-orange-300 px-2.5 py-2.5 text-center border-t-2 border-r border-slate-700">
                  {enrollmentMatrix.totals.f}
                </td>
                <td className="bg-[#1E293B] text-lime-300 px-2.5 py-2.5 text-center border-t-2 border-r border-slate-700">
                  {enrollmentMatrix.totals.d}
                </td>
                <td className="bg-[#1E293B] text-amber-300 px-2.5 py-2.5 text-center border-t-2 border-r border-slate-700">
                  {enrollmentMatrix.totals.p}
                </td>
                <td className="bg-[#1E293B] text-teal-300 px-2.5 py-2.5 text-center border-t-2 border-r border-slate-700">
                  {enrollmentMatrix.totals.g}
                </td>
                {OFFICIAL_SIX_CLASSES.map((cls) => {
                  const isAmber = cls.hex === '#FFC000';
                  return (
                    <td
                      key={cls.id}
                      data-preserve-dark-text={isAmber ? 'true' : undefined}
                      style={{
                        backgroundColor: cls.hex,
                        color: isAmber ? '#0F172A' : '#FFFFFF',
                      }}
                      className="px-2.5 py-2.5 text-center font-black border-t-2 border-r border-white/25"
                    >
                      {enrollmentMatrix.totals.classCounts[cls.id] || 0}
                    </td>
                  );
                })}
                <td className="bg-[#047857] text-white px-3 py-2.5 text-center font-black border-t-2 border-slate-700">
                  {enrollmentMatrix.totals.total}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deletingRecord)}
        title="Delete Daily Enrollment Entry?"
        message={
          deletingRecord
            ? `Delete enrollment record for ${getClassMetaByIdOrName(deletingRecord.classId).shortCode} (${deletingRecord.gender}) dated ${deletingRecord.enrollmentDate}?`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        currentLang={lang}
        onConfirm={confirmDeleteRecord}
        onClose={() => setDeletingRecord(null)}
      />
    </form>
  );
};
