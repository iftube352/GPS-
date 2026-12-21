import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';
import { StickerVaultService } from '../../../services/stickerVaultService';
import { CustomFontService } from '../../../services/customFontService';
import {
  exportVisualHtmlToPdf,
  OFFICIAL_LOGO_1_PATH,
  printHtmlDocument,
  saveFileToGpsChambaiFolder,
  triggerDirectDownload,
} from '../../../services/printAndFileService';
import {
  assignTimetableCellSubject,
  createDefaultExamTimetableRows,
  EXAM_TIMETABLE_CLASS_COLUMNS,
  ExamTimetableClassKey,
  ExamTimetableRow,
  getAvailableTimetableSubjectsForCell,
  getDayLabelFromIsoDate,
} from '../../../utils/examModulesUtils';
import { DateFormatter } from '../../../utils/dateFormatter';
import { FormattedDateInput } from '../../common/FormattedDateInput';

const EXAM_TIMETABLE_STORAGE_KEY = 'gps_chambai_exam_timetable_v150';
const A4_LANDSCAPE_SHEET_WIDTH = 1080;

interface PersistedExamTimetableState {
  session: string;
  examTerm: '1st Semester' | '2nd Semester';
  rows: ExamTimetableRow[];
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadSavedTimetableState(): PersistedExamTimetableState {
  try {
    const raw = localStorage.getItem(EXAM_TIMETABLE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedExamTimetableState;
      if (parsed && Array.isArray(parsed.rows) && parsed.rows.length === 10) {
        return {
          session: parsed.session || '2026-27',
          examTerm: parsed.examTerm === '2nd Semester' ? '2nd Semester' : '1st Semester',
          rows: parsed.rows,
        };
      }
    }
  } catch {
    // fallback below
  }
  return {
    session: '2026-27',
    examTerm: '1st Semester',
    rows: createDefaultExamTimetableRows(),
  };
}

interface ExamTimetableViewProps {
  onBack?: () => void;
  lang?: 'en' | 'ur';
}

export const ExamTimetableView: React.FC<ExamTimetableViewProps> = ({
  onBack,
  lang = 'en',
}) => {
  const [state, setState] = useState<PersistedExamTimetableState>(() => loadSavedTimetableState());
  const [fitToWidth, setFitToWidth] = useState<boolean>(true);
  const [containerWidth, setContainerWidth] = useState<number>(820);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  }, []);

  useEffect(() => {
    CustomFontService.applyFontPreferencesToDocument().catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(EXAM_TIMETABLE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 80) {
        setContainerWidth(rect.width - 16);
      }
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const scaleFactor = useMemo(() => {
    if (!fitToWidth) return 1;
    return Math.max(0.28, Math.min(1.15, containerWidth / A4_LANDSCAPE_SHEET_WIDTH));
  }, [fitToWidth, containerWidth]);

  const handleDateChange = (rowIdx: number, dateValue: string) => {
    const autoDay = getDayLabelFromIsoDate(dateValue);
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((row, i) =>
        i === rowIdx
          ? {
              ...row,
              date: dateValue,
              day: autoDay || row.day,
            }
          : row
      ),
    }));
  };

  const handleDayManualChange = (rowIdx: number, dayValue: string) => {
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((row, i) => (i === rowIdx ? { ...row, day: dayValue } : row)),
    }));
  };

  const handleSubjectSelect = (
    rowIdx: number,
    classKey: ExamTimetableClassKey,
    subjectValue: string
  ) => {
    setState((prev) => {
      const result = assignTimetableCellSubject(prev.rows, rowIdx, classKey, subjectValue);
      if (result.rejectedReason) {
        showToast(result.rejectedReason);
        return prev;
      }
      return {
        ...prev,
        rows: result.rows,
      };
    });
  };

  const handleResetAll = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    setState((prev) => ({
      ...prev,
      rows: createDefaultExamTimetableRows(),
    }));
    setConfirmClear(false);
    showToast('Cleared all 10 Exam Timetable rows!');
  };

  const buildExamTimetablePrintHtml = (): string => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const logoUrl = OFFICIAL_LOGO_1_PATH.startsWith('http')
      ? OFFICIAL_LOGO_1_PATH
      : `${origin}${OFFICIAL_LOGO_1_PATH.startsWith('/') ? '' : '/'}${OFFICIAL_LOGO_1_PATH}`;

    const classThs = EXAM_TIMETABLE_CLASS_COLUMNS.map(
      (col) => `
      <th style="border:1.5px solid #0f172a;padding:7px 4px;background:${col.hex};color:${col.textColor};font-size:13px;font-weight:900;text-align:center;">
        ${escapeHtml(col.label)}
      </th>`
    ).join('');

    const bodyRows = state.rows
      .map((row) => {
        const classTds = EXAM_TIMETABLE_CLASS_COLUMNS.map((col) => {
          const val = row.subjects[col.key] || '';
          return `
          <td style="border:1px solid #334155;padding:7px 5px;background:${col.hex}14;text-align:center;font-size:11px;font-weight:800;color:#0f172a;">
            ${escapeHtml(val)}
          </td>`;
        }).join('');

        return `
        <tr>
          <td style="border:1px solid #334155;padding:7px 5px;text-align:center;font-weight:800;font-size:11px;font-variant-numeric:tabular-nums;">
            ${escapeHtml(DateFormatter.format(row.date, row.date))}
          </td>
          <td style="border:1px solid #334155;padding:7px 5px;text-align:center;font-weight:800;font-size:11px;">
            ${escapeHtml(row.day)}
          </td>
          ${classTds}
        </tr>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Exam Timetable - ${escapeHtml(state.examTerm)} (${escapeHtml(state.session)})</title>
<style>
  @page { size: A4 landscape; margin: 6mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { margin: 0; padding: 0; background: #fff; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; color: #0f172a; }
  .sheet { width: 100%; border: 2.5px solid #0f172a; padding: 14px 16px; background: #fff; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
</style>
</head>
<body>
  <div class="sheet" data-standalone-doc="true">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:2px solid #0f172a;padding-bottom:10px;margin-bottom:10px;">
      <img src="${logoUrl}" alt="GPS Logo" style="width:62px;height:62px;object-fit:contain;" />
      <div style="flex:1;text-align:center;">
        <div style="font-size:20px;font-weight:900;text-transform:uppercase;color:#0f172a;">Government Primary School Chambai Kohat</div>
        <div style="font-size:13px;font-weight:800;color:#1e293b;margin-top:3px;">EXAMINATION TIMETABLE / DATE SHEET (امتحانی ڈیٹ شیٹ)</div>
      </div>
      <div style="text-align:right;font-size:12px;font-weight:900;color:#0f172a;">
        <div>EMIS Code: 16454</div>
        <div>Session: ${escapeHtml(state.session)}</div>
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;padding:7px 14px;margin-bottom:12px;font-size:12px;font-weight:900;">
      <div>EMIS Code: 16454</div>
      <div>Exam: <span style="color:#0369a1;">${escapeHtml(state.examTerm)}</span></div>
      <div>Session: ${escapeHtml(state.session)}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="border:1.5px solid #0f172a;padding:7px 4px;background:#0f172a;color:#fff;font-size:12px;text-align:center;width:115px;">
            Date<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">تاریخ</span>
          </th>
          <th style="border:1.5px solid #0f172a;padding:7px 4px;background:#1e293b;color:#fff;font-size:12px;text-align:center;width:115px;">
            Day<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">دن</span>
          </th>
          ${classThs}
        </tr>
      </thead>
      <tbody>
        ${bodyRows}
      </tbody>
    </table>

    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:22px;padding-top:8px;">
      <div style="font-size:11px;font-weight:800;color:#334155;">
        Note: Each class displays only its own prescribed books (no duplicate paper per class).
      </div>
      <div style="text-align:center;min-width:220px;position:relative;overflow:visible;">
        ${StickerVaultService.renderPlacedOverlaysHtml('exam_timetable_psht')}
        <div style="border-bottom:2px solid #0f172a;height:38px;margin-bottom:6px;"></div>
        <div style="font-size:12px;font-weight:900;color:#0f172a;">Seal &amp; Sign of PSHT</div>
        <div style="font-size:11px;font-weight:800;color:#334155;">GPS Chambai Kohat</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  };

  const handlePrintPreview = () => {
    printHtmlDocument(
      `Exam_Timetable_${state.examTerm.replace(/\s+/g, '_')}`,
      buildExamTimetablePrintHtml(),
      'landscape',
      false,
      'GPS Chambai Kohat/Results'
    );
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const safeName = `GPS_Chambai_Exam_Timetable_${state.examTerm.replace(/\s+/g, '_')}.pdf`;
      await exportVisualHtmlToPdf(
        `Exam Timetable — ${state.examTerm}`,
        buildExamTimetablePrintHtml(),
        {
          orientation: 'landscape',
          includeHeader: false,
          customFileName: safeName,
          subFolder: 'GPS Chambai Kohat/Results',
          moduleName: 'Exam Timetable',
        }
      );
      showToast(`Exported Exam Timetable PDF (${safeName})!`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJpg = async () => {
    if (!sheetRef.current) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(sheetRef.current, {
        scale: 2.2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      const fileName = `GPS_Chambai_Exam_Timetable_${state.examTerm.replace(/\s+/g, '_')}.jpg`;
      saveFileToGpsChambaiFolder(
        fileName,
        dataUrl,
        'image/jpeg',
        'GPS Chambai Kohat/Results',
        'Exam Timetable'
      );
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      triggerDirectDownload(fileName, blob, 'image/jpeg');
      showToast(`Exported Exam Timetable JPG (${fileName})!`);
    } catch {
      showToast('Failed to export JPG. Try Print Preview or PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  useModuleBottomActions(
    'other_exam_timetable',
    [
      ...(onBack
        ? [
            {
              id: 'back',
              label: 'Back',
              labelUr: 'واپس',
              icon: <ArrowLeft size={15} />,
              variant: 'neutral' as const,
              onClick: onBack,
            },
          ]
        : []),
      {
        id: 'tt_print',
        label: 'Print Preview',
        labelUr: 'پرنٹ پروویو',
        icon: <Eye size={15} />,
        variant: 'secondary' as const,
        onClick: handlePrintPreview,
      },
      {
        id: 'tt_pdf',
        label: 'Export PDF',
        labelUr: 'PDF ایکسپورٹ',
        icon: <FileText size={15} />,
        variant: 'primary' as const,
        onClick: () => void handleExportPdf(),
      },
      {
        id: 'tt_jpg',
        label: 'Export JPG',
        labelUr: 'JPG ایکسپورٹ',
        icon: <ImageIcon size={15} />,
        variant: 'success' as const,
        onClick: () => void handleExportJpg(),
      },
    ],
    [onBack, state, lang]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in" data-testid="exam-timetable-view">
      {/* Standalone Exam Module Header */}
      <div className="bg-gradient-to-r from-violet-700 to-indigo-800 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="gps-btn-icon bg-white/15 hover:bg-white/25 text-white border-white/20 shrink-0"
              aria-label="Back to Exam Hub"
              title="Back"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight truncate">
              {lang === 'ur' ? 'امتحانی ٹائم ٹیبل (Exam Timetable)' : 'Exam Timetable'}
            </h2>
            <p className="text-[11px] text-white/90 font-semibold">
              {state.examTerm} · Session {state.session} · EMIS: 16454 · 8 Columns × 10 Rows
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 px-3.5 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-bold">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TOP EXPORT & TOOLBAR BUTTONS */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar size={18} className="text-indigo-600 dark:text-indigo-400" />
          <div>
            <div className="text-xs font-black text-slate-900 dark:text-white">
              {lang === 'ur' ? 'امتحانی ٹائم ٹیبل / ڈیٹ شیٹ (8 کالم × 10 قطاریں)' : 'Exam Timetable / Date Sheet (8 Columns × 10 Rows)'}
            </div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Select Date to auto-fill Day (or type Day manually) · Each class picks each book once
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFitToWidth((v) => !v)}
            className={`gps-btn gps-btn-sm ${
              fitToWidth
                ? 'bg-slate-900 dark:bg-slate-700 text-white border-slate-900'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300'
            }`}
          >
            <Maximize2 size={14} />
            <span>{fitToWidth ? 'Fit to Width: ON' : 'Full Zoom (100%)'}</span>
          </button>

          <button
            type="button"
            data-testid="timetable-print-preview-btn"
            onClick={handlePrintPreview}
            className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
          >
            <Eye size={15} />
            <span>Print Preview</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            data-testid="timetable-export-pdf-btn"
            onClick={handleExportPdf}
            className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600 disabled:opacity-60"
          >
            <FileText size={15} />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            data-testid="timetable-export-jpg-btn"
            onClick={handleExportJpg}
            className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white border-purple-600 disabled:opacity-60"
          >
            <ImageIcon size={15} />
            <span>Export JPG</span>
          </button>

          <button
            type="button"
            onClick={handleResetAll}
            className={`gps-btn gps-btn-sm ${
              confirmClear
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
            }`}
          >
            <RotateCcw size={14} />
            <span>{confirmClear ? 'Tap Again to Clear All' : 'Clear Grid'}</span>
          </button>
        </div>
      </div>

      {/* FIT-TO-WIDTH VIEWPORT */}
      <div
        ref={viewportRef}
        className="bg-slate-100 dark:bg-slate-950 rounded-3xl p-2 sm:p-3 border border-slate-200 dark:border-slate-800 overflow-x-auto"
      >
        <div
          style={{
            width: `${A4_LANDSCAPE_SHEET_WIDTH * scaleFactor}px`,
            margin: '0 auto',
          }}
        >
          <div
            ref={sheetRef}
            data-preserve-light="true"
            style={{
              width: `${A4_LANDSCAPE_SHEET_WIDTH}px`,
              transform: `scale(${scaleFactor})`,
              transformOrigin: 'top left',
            }}
            className="bg-white text-slate-900 border-[3px] border-slate-900 p-5 shadow-xl space-y-3"
          >
            {/* TOP OFFICIAL SCHOOL HEADER */}
            <div className="flex items-center justify-between gap-4 border-b-2 border-slate-900 pb-3">
              <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-300 p-1.5 flex items-center justify-center shrink-0">
                <img
                  src={OFFICIAL_LOGO_1_PATH}
                  alt="GPS Chambai Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 text-center space-y-1">
                <h2 className="text-2xl font-black uppercase tracking-tight text-slate-950">
                  Government Primary School Chambai Kohat
                </h2>
                <div className="text-sm font-bold text-slate-700">
                  EXAMINATION TIMETABLE / DATE SHEET — <span className="font-urdu">امتحانی ڈیٹ شیٹ</span>
                </div>
              </div>

              <div className="text-right text-xs font-black text-slate-800 space-y-1 shrink-0">
                <div>EMIS Code: 16454</div>
                <div>Session: {state.session}</div>
              </div>
            </div>

            {/* METADATA STRIP: EMIS CODE | EXAM (1ST / 2ND SEMESTER) | SESSION */}
            <div className="flex items-center justify-between gap-4 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-sm font-black text-slate-900">
              <div>
                EMIS Code: <span className="text-slate-950">16454</span>
              </div>

              <div className="flex items-center gap-2">
                <span>Exam:</span>
                <select
                  data-testid="timetable-exam-select"
                  value={state.examTerm}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      examTerm: e.target.value as '1st Semester' | '2nd Semester',
                    }))
                  }
                  className="px-3 py-1 rounded-lg border border-slate-400 bg-white text-slate-950 font-black text-xs"
                >
                  <option value="1st Semester">1st Semester (پہلا سمیسٹر)</option>
                  <option value="2nd Semester">2nd Semester (دوسرا سمیسٹر)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span>Session:</span>
                <input
                  type="text"
                  data-testid="timetable-session-input"
                  value={state.session}
                  onChange={(e) => setState((prev) => ({ ...prev, session: e.target.value }))}
                  className="w-28 px-2.5 py-1 rounded-lg border border-slate-400 bg-white text-slate-950 font-black text-xs text-center tabular-nums"
                />
              </div>
            </div>

            {/* 8 COLUMNS × 10 ROWS EXAM TIMETABLE GRID */}
            <table
              data-testid="exam-timetable-grid"
              className="w-full border-collapse border-2 border-slate-900 table-fixed text-xs"
            >
              <thead>
                <tr>
                  <th className="border-2 border-slate-900 bg-slate-900 text-white py-2 px-1.5 text-center w-[124px]">
                    <div className="font-urdu text-sm font-black">تاریخ</div>
                    <div className="text-[10px] font-bold">Date</div>
                  </th>
                  <th className="border-2 border-slate-900 bg-slate-800 text-white py-2 px-1.5 text-center w-[126px]">
                    <div className="font-urdu text-sm font-black">دن</div>
                    <div className="text-[10px] font-bold">Day</div>
                  </th>
                  {EXAM_TIMETABLE_CLASS_COLUMNS.map((col) => {
                    const isYellow = col.hex.toUpperCase() === '#FFC000';
                    return (
                      <th
                        key={col.key}
                        data-preserve-dark-text={isYellow ? 'true' : undefined}
                        style={{
                          backgroundColor: col.hex,
                          color: col.textColor,
                        }}
                        className="border-2 border-slate-900 py-2.5 px-1 text-center text-sm font-black"
                      >
                        {col.label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {state.rows.map((row, rowIdx) => (
                  <tr key={row.id} data-testid={`timetable-row-${rowIdx}`}>
                    {/* Column 1: تاریخ (Selectable Date) */}
                    <td className="border border-slate-800 p-1 bg-white">
                      <FormattedDateInput
                        data-testid={`timetable-date-${rowIdx}`}
                        aria-label={`Row ${rowIdx + 1} Date`}
                        value={row.date}
                        onChange={(val) => handleDateChange(rowIdx, val)}
                        className="w-full px-1.5 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-md tabular-nums"
                      />
                    </td>

                    {/* Column 2: دن (Auto Day + Manual Editable Text) */}
                    <td className="border border-slate-800 p-1 bg-white">
                      <input
                        type="text"
                        data-testid={`timetable-day-${rowIdx}`}
                        aria-label={`Row ${rowIdx + 1} Day`}
                        placeholder="Day / دن"
                        value={row.day}
                        onChange={(e) => handleDayManualChange(rowIdx, e.target.value)}
                        className="w-full px-1.5 py-1.5 text-xs font-bold text-slate-950 bg-slate-50 border border-slate-300 rounded-md text-center"
                      />
                    </td>

                    {/* Columns 3-8: KG, 1st, 2nd, 3rd, 4th, 5th */}
                    {EXAM_TIMETABLE_CLASS_COLUMNS.map((col) => {
                      const currentVal = row.subjects[col.key] || '';
                      const availableOptions = getAvailableTimetableSubjectsForCell(
                        state.rows,
                        rowIdx,
                        col.key
                      );
                      return (
                        <td
                          key={col.key}
                          style={{
                            backgroundColor: `${col.hex}16`,
                          }}
                          className="border border-slate-800 p-1"
                        >
                          <select
                            data-testid={`timetable-cell-${rowIdx}-${col.key}`}
                            aria-label={`Row ${rowIdx + 1} ${col.label} Subject`}
                            value={currentVal}
                            onChange={(e) =>
                              handleSubjectSelect(rowIdx, col.key, e.target.value)
                            }
                            style={{
                              borderColor: currentVal ? col.hex : '#cbd5e1',
                            }}
                            className={`w-full px-1 py-1.5 rounded-md border text-[11px] font-bold text-slate-950 bg-white/95 focus:outline-none ${
                              currentVal ? 'ring-1 ring-inset' : 'text-slate-500'
                            }`}
                          >
                            <option value="">— Select —</option>
                            {availableOptions.map((subLabel) => (
                              <option key={subLabel} value={subLabel}>
                                {subLabel}
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* FOOTER SIGNATURE */}
            <div className="flex items-end justify-between gap-4 pt-4">
              <div className="text-[11px] font-bold text-slate-600">
                Note: Each class column lists only its prescribed books; once selected, a book cannot be repeated in that class.
              </div>
              <SignatureStampLongPressZone
                docKey="exam_timetable_psht"
                label="Exam Timetable — Seal & Sign of PSHT"
                className="text-center min-w-[220px] pt-4"
              >
                <div className="border-b-2 border-slate-900 h-9 mb-1" />
                <div className="text-xs font-black text-slate-950">Seal &amp; Sign of PSHT</div>
                <div className="text-[11px] font-bold text-slate-700">GPS Chambai Kohat</div>
              </SignatureStampLongPressZone>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
