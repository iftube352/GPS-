import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Columns,
  Download,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { StorageService } from '../../../services/storage';
import { CustomFontService } from '../../../services/customFontService';
import {
  executeIframePrint,
  exportAndSaveExcelXls,
  exportVisualHtmlToPdf,
  generateWordDocBlobFromHtml,
  saveFileToGpsChambaiFolder,
  triggerDirectDownload,
} from '../../../services/printAndFileService';
import {
  addAwardListColumn,
  addAwardListRow,
  AwardListColumnDef,
  AwardListDocumentState,
  AwardListRowRecord,
  CellTextAlign,
  CellTextDirection,
  computeAwardListSummary,
  createDefaultAwardListState,
  deleteAwardListColumn,
  deleteAwardListRow,
  escapeHtml,
  loadAwardListState,
  moveAwardListColumn,
  saveAwardListState,
} from '../../../services/awardListService';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';
import { StickerVaultService } from '../../../services/stickerVaultService';
import { getClassMetaByIdOrName } from '../../../utils/classColors';
import { getReadableContrastTextColor } from '../../../utils/examModulesUtils';

interface AwardListImage032ViewProps {
  lang?: 'en' | 'ur';
  selectedClassId?: string;
  students?: Array<{ id: string }>;
  onSaved?: (msg: string) => void;
}

type ViewportFitMode = 'fit-width' | 'fit-page' | 'actual' | 'custom';
type PageOrientation = 'portrait' | 'landscape';

const A4_PORTRAIT_W = 794;
const A4_PORTRAIT_H = 1123;
const A4_LANDSCAPE_W = 1123;
const A4_LANDSCAPE_H = 794;

const URDU_NASTALIQ_STACK =
  "'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Urdu Pakistan 2028', 'Alvi Nastaleeq', serif";
const ENGLISH_HEADING_STACK =
  "'Samsung OneUI', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";
const NUMERIC_TABULAR_STACK =
  "'Samsung OneUI', 'Arial', 'Helvetica Neue', sans-serif";

const HEADER_PALETTE_OPTIONS = [
  '#e6005c',
  '#0070c0',
  '#00b050',
  '#15803d',
  '#b45309',
  '#4338ca',
  '#0f172a',
];

export const AwardListImage032View: React.FC<AwardListImage032ViewProps> = ({
  lang = 'en',
  selectedClassId,
}) => {
  const [state, setState] = useState<AwardListDocumentState>(() => loadAwardListState());
  const [orientation, setOrientation] = useState<PageOrientation>('portrait');
  const [fitMode, setFitMode] = useState<ViewportFitMode>('fit-width');
  const [customZoom, setCustomZoom] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(820);
  const [containerHeight, setContainerHeight] = useState<number>(900);
  const [showInspector, setShowInspector] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'columns' | 'settings' | 'media'>('columns');
  const [newColLabel, setNewColLabel] = useState('');
  const [newColBg, setNewColBg] = useState('#0070c0');
  const [newColMax, setNewColMax] = useState('100');
  const [newColIsSubject, setNewColIsSubject] = useState(true);
  const [activeClassImport, setActiveClassImport] = useState<string>(
    selectedClassId || 'KG'
  );
  const [toast, setToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const sigInputRef = useRef<HTMLInputElement | null>(null);
  const stampInputRef = useRef<HTMLInputElement | null>(null);
  const leftLogoInputRef = useRef<HTMLInputElement | null>(null);
  const rightLogoInputRef = useRef<HTMLInputElement | null>(null);

  const classes = useMemo(() => StorageService.getClasses(), []);
  const summary = useMemo(() => computeAwardListSummary(state), [state]);
  const activeClsMeta = useMemo(
    () => getClassMetaByIdOrName(state.className || activeClassImport || selectedClassId),
    [state.className, activeClassImport, selectedClassId]
  );
  const classAccentHex = activeClsMeta.hex;
  const classHeaderText = getReadableContrastTextColor(classAccentHex);
  const classDarkAccent =
    classAccentHex.toUpperCase() === '#FFC000' ? '#92400E' : activeClsMeta.secondaryHex || classAccentHex;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  // Load offline Urdu Nastaliq & English fonts
  useEffect(() => {
    CustomFontService.applyFontPreferencesToDocument().catch(() => {});
  }, []);

  // Persist every edit immediately to localStorage
  useEffect(() => {
    saveAwardListState(state);
  }, [state]);

  // Measure viewport container cleanly for Fit-to-Width & Fit-to-Page scaling
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const updateDims = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 80) setContainerWidth(rect.width - 16);
      if (rect.height > 120) setContainerHeight(rect.height - 16);
    };
    updateDims();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateDims) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateDims);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateDims);
    };
  }, []);

  const sheetWidth = orientation === 'portrait' ? A4_PORTRAIT_W : A4_LANDSCAPE_W;
  const sheetHeight = orientation === 'portrait' ? A4_PORTRAIT_H : A4_LANDSCAPE_H;

  const activeScale = useMemo(() => {
    if (fitMode === 'actual') return 1;
    if (fitMode === 'fit-width') {
      return Math.max(0.32, Math.min(1.35, containerWidth / sheetWidth));
    }
    if (fitMode === 'fit-page') {
      const sw = containerWidth / sheetWidth;
      const sh = Math.max(480, containerHeight) / sheetHeight;
      return Math.max(0.32, Math.min(1.35, Math.min(sw, sh)));
    }
    return Math.max(0.32, Math.min(1.75, customZoom));
  }, [fitMode, containerWidth, containerHeight, sheetWidth, sheetHeight, customZoom]);

  const updateState = useCallback(
    (updater: (prev: AwardListDocumentState) => AwardListDocumentState) => {
      setState((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const updateRowField = useCallback(
    (
      rowId: string,
      field: 'rollNo' | 'name' | 'obtainedOverride' | 'maxMarksOverride' | 'percentageOverride' | 'statusOverride',
      val: string
    ) => {
      updateState((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)),
      }));
    },
    [updateState]
  );

  const updateRowMark = useCallback(
    (rowId: string, colKey: string, val: string) => {
      updateState((prev) => ({
        ...prev,
        rows: prev.rows.map((r) =>
          r.id === rowId ? { ...r, marks: { ...r.marks, [colKey]: val } } : r
        ),
      }));
    },
    [updateState]
  );

  const updateColumn = useCallback(
    (colId: string, patch: Partial<AwardListColumnDef>) => {
      updateState((prev) => ({
        ...prev,
        columns: prev.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
      }));
    },
    [updateState]
  );

  const updatePositionOverride = useCallback(
    (key: '1st' | '2nd' | '3rd', field: 'positionLabel' | 'studentName' | 'marks', val: string) => {
      updateState((prev) => ({
        ...prev,
        positionOverrides: {
          ...prev.positionOverrides,
          [key]: {
            ...(prev.positionOverrides[key] || {}),
            [field]: val,
          },
        },
      }));
    },
    [updateState]
  );

  const handleImportClassStudents = useCallback(() => {
    const allStudents = StorageService.getStudents().filter((s) => s.status !== 'struck_off');
    const classObj = classes.find(
      (c) => c.id === activeClassImport || c.name === activeClassImport
    );
    const classStudents = allStudents.filter(
      (s) =>
        s.classId === activeClassImport ||
        s.className === activeClassImport ||
        (classObj && (s.classId === classObj.id || s.className === classObj.name))
    );
    if (classStudents.length === 0) {
      showToast(`No enrolled students found in "${activeClassImport}".`);
      return;
    }

    const examResults = StorageService.getResults();
    const subjectCols = state.columns.filter((c) => c.isSubject);

    const importedRows: AwardListRowRecord[] = classStudents
      .sort((a, b) => Number(a.rollNo || 9999) - Number(b.rollNo || 9999))
      .map((st, idx) => {
        const res = examResults.find((r) => r.studentId === st.id);
        const subjList: Array<{ subject?: string; subjectName?: string; obtainedMarks?: number; obtained?: number }> =
          res?.subjects || res?.subjectMarks || [];
        const marksObj: Record<string, string> = {};
        for (const col of subjectCols) {
          const matchedSubj = subjList.find((sub) => {
            const sn = (sub.subject || sub.subjectName || '').toLowerCase();
            return (
              sn.includes(col.key.toLowerCase()) ||
              (col.key === 'english' && sn.includes('eng')) ||
              (col.key === 'maths' && sn.includes('math')) ||
              (col.key === 'urdu' && sn.includes('urdu'))
            );
          });
          marksObj[col.key] = matchedSubj
            ? String(matchedSubj.obtainedMarks ?? matchedSubj.obtained ?? '')
            : '0';
        }
        return {
          id: `aw_st_${st.id}`,
          rollNo: String(st.rollNo || idx + 1),
          name: st.urduData?.nameUr?.trim() || st.name,
          marks: marksObj,
        };
      });

    updateState((prev) => ({
      ...prev,
      selectedClassId: activeClassImport,
      className: classObj?.name || activeClassImport,
      totalStudentsOverride: '',
      passedOverride: '',
      failedOverride: '',
      avgPctOverride: '',
      positionOverrides: { '1st': {}, '2nd': {}, '3rd': {} },
      rows: importedRows,
    }));
    showToast(`Loaded ${importedRows.length} student(s) from ${classObj?.name || activeClassImport}.`);
  }, [activeClassImport, classes, showToast, state.columns, updateState]);

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'signatureDataUrl' | 'stampDataUrl' | 'leftLogoUrl' | 'rightLogoUrl'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateState((prev) => ({
          ...prev,
          [target]: reader.result as string,
          ...(target === 'signatureDataUrl' ? { showSignature: true } : {}),
          ...(target === 'stampDataUrl' ? { showStamp: true } : {}),
        }));
        showToast('Image updated on Award List.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Build synchronized A4 HTML for Print / PDF / DOC / XLS exports matching live preview 1:1
  const buildAwardListExportHtml = useCallback(() => {
    const absUrl = (u: string) => {
      if (!u) return '';
      if (u.startsWith('data:') || /^https?:\/\//i.test(u)) return u;
      return typeof window !== 'undefined'
        ? `${window.location.origin}${u.startsWith('/') ? '' : '/'}${u}`
        : u;
    };

    const renderTableHtml = (rowsSlice: typeof summary.rightRows) => {
      const thHtml = state.columns
        .map(
          (col) =>
            `<th style="background:${classAccentHex};color:${classHeaderText};border:1px solid #000;padding:2px 2px;font-size:9px;font-weight:700;text-align:center;font-family:${
              /[\u0600-\u06FF]/.test(col.label) ? URDU_NASTALIQ_STACK : ENGLISH_HEADING_STACK
            };white-space:nowrap;">${escapeHtml(col.label)}</th>`
        )
        .join('');

      const trHtml = rowsSlice
        .map((item) => {
          const tds = state.columns
            .map((col) => {
              let val = '';
              if (col.isRollNo) val = item.rollDisplay;
              else if (col.isName) val = item.row.name;
              else if (col.isPercent) val = item.percentageDisplay;
              else if (col.isStatus) val = item.statusDisplay;
              else if (col.isMaxMarks) val = String(item.maxMarks);
              else if (col.isObtained) val = String(item.obtainedTotal);
              else val = item.row.marks?.[col.key] ?? '';

              const isMaxCol = Boolean(col.isMaxMarks);
              const bg = item.highlightBg || (isMaxCol ? classAccentHex : '#ffffff');
              const fg = item.highlightBg
                ? item.highlightText
                : isMaxCol
                ? classHeaderText
                : '#0f172a';
              const align = item.row.cellAlignments?.[col.id] || col.align;
              const dir = item.row.cellDirections?.[col.id] || col.direction;
              const ff =
                col.isName || col.isStatus || /[\u0600-\u06FF]/.test(val)
                  ? URDU_NASTALIQ_STACK
                  : NUMERIC_TABULAR_STACK;

              return `<td dir="${dir}" style="background:${bg};color:${fg};border:1px solid #000;padding:1px 3px;font-size:${
                col.isName ? '10.5px' : '9px'
              };font-weight:${col.isName || isMaxCol || item.rank ? '700' : '600'};text-align:${align};font-family:${ff};font-variant-numeric:tabular-nums;line-height:1.25;">${escapeHtml(
                val
              )}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');

      return `<table dir="rtl" style="width:100%;border-collapse:collapse;table-layout:fixed;"><thead><tr>${thHtml}</tr></thead><tbody>${trHtml}</tbody></table>`;
    };

    const posRowsHtml = summary.positionHolders
      .map(
        (ph) => `
        <tr style="background:${ph.bgColor};color:${ph.textColor};font-weight:700;">
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;font-size:10px;">${escapeHtml(ph.positionLabel)}</td>
          <td style="border:1px solid #000;padding:2px 6px;text-align:center;font-size:11px;font-family:${URDU_NASTALIQ_STACK};">${escapeHtml(ph.studentName)}</td>
          <td style="border:1px solid #000;padding:2px 4px;text-align:center;font-size:10px;font-variant-numeric:tabular-nums;">${escapeHtml(ph.marksDisplay)}</td>
        </tr>`
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Award List - ${escapeHtml(state.className)}</title>
<style>
  @page { size: A4 ${orientation}; margin: 6mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { margin: 0; padding: 0; background: #fff; font-family: ${ENGLISH_HEADING_STACK}; }
  .frame { width: ${sheetWidth}px; margin: 0 auto; border: 3px solid #000; background: #fff; padding: 10px 12px; }
</style>
</head>
<body>
  <div class="frame">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px;">
      <img src="${absUrl(state.leftLogoUrl)}" style="width:52px;height:52px;object-fit:contain;" />
      <div style="flex:1;text-align:center;">
        <div style="background:${classAccentHex};color:${classHeaderText};font-weight:900;font-size:18px;letter-spacing:0.4px;padding:3px 10px;">${escapeHtml(state.schoolBannerTitle)}</div>
        <div style="color:${classDarkAccent};font-weight:800;font-size:14px;margin-top:2px;">${escapeHtml(state.subtitle)}</div>
      </div>
      <div style="text-align:center;">
        <img src="${absUrl(state.rightLogoUrl)}" style="width:48px;height:48px;object-fit:contain;" />
        ${state.rightLogoCaption ? `<div style="font-size:6px;font-weight:800;color:#0f172a;">${escapeHtml(state.rightLogoCaption)}</div>` : ''}
      </div>
    </div>

    <div style="display:flex;align-items:baseline;justify-content:center;position:relative;margin-bottom:4px;">
      <span style="position:absolute;left:0;font-weight:700;font-size:12px;color:#000;">${escapeHtml(state.teacherLabel)}</span>
      <span style="font-weight:900;font-size:15px;color:${classDarkAccent};letter-spacing:0.5px;">${escapeHtml(state.teacherName)}</span>
    </div>

    <div style="display:flex;align-items:center;gap:10px;font-size:11px;margin-bottom:4px;">
      <span><strong>${escapeHtml(state.classLabel)}</strong></span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 8px;color:${classDarkAccent};font-weight:800;">${escapeHtml(state.className)}</span>
      <span><strong>${escapeHtml(state.studentsLabel)}</strong></span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 10px;color:#1e3a8a;font-weight:800;">${escapeHtml(summary.totalStudentsDisplay)}</span>
      <span><strong>${escapeHtml(state.examLabel)}</strong></span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 8px;color:#1e3a8a;font-weight:800;">${escapeHtml(state.examinationSession)}</span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 8px;color:#1e3a8a;font-weight:800;">${escapeHtml(state.termValue)}</span>
      <span><strong>${escapeHtml(state.termSuffix)}</strong></span>
    </div>

    <div style="display:flex;align-items:center;gap:8px;font-size:11px;margin-bottom:8px;">
      <span><strong>${escapeHtml(state.totalMarksLabel)}</strong></span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 10px;color:${classDarkAccent};font-weight:900;">${escapeHtml(String(state.totalMaxMarks))}</span>
      <div style="flex:1;height:14px;background:${classAccentHex};"></div>
      <span><strong>${escapeHtml(state.passMarksLabel)}</strong></span>
      <span style="border-bottom:2px solid ${classAccentHex};padding:0 10px;color:${classDarkAccent};font-weight:900;">${escapeHtml(String(state.passMarks))}</span>
    </div>

    <div dir="rtl" style="display:flex;gap:10px;align-items:stretch;">
      <div style="flex:1.12;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          ${renderTableHtml(summary.rightRows)}
          <div style="margin-top:8px;width:54%;">
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #15803d;padding:2px 4px;font-family:${URDU_NASTALIQ_STACK};">
              <span style="color:#15803d;font-weight:700;font-size:13px;">${escapeHtml(state.passStudentsLabelUrdu)}</span>
              <span style="color:#15803d;font-weight:800;font-size:12px;">${escapeHtml(summary.passedDisplay)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #15803d;padding:2px 4px;font-family:${URDU_NASTALIQ_STACK};">
              <span style="color:#dc2626;font-weight:700;font-size:13px;">${escapeHtml(state.failStudentsLabelUrdu)}</span>
              <span style="color:#dc2626;font-weight:800;font-size:12px;">${escapeHtml(summary.failedDisplay)}</span>
            </div>
          </div>
        </div>

        <div style="margin-top:14px;text-align:center;position:relative;overflow:visible;padding-top:16px;" dir="ltr">
          ${StickerVaultService.renderPlacedOverlaysHtml('award_list_image032_psht')}
          ${
            state.showStamp && state.stampDataUrl
              ? `<img src="${absUrl(state.stampDataUrl)}" style="position:absolute;left:22px;top:0;width:58px;height:58px;object-fit:contain;opacity:0.82;" />`
              : ''
          }
          ${
            state.showSignature && state.signatureDataUrl
              ? `<img src="${absUrl(state.signatureDataUrl)}" style="height:46px;object-fit:contain;margin:0 auto -12px;display:block;" />`
              : ''
          }
          <div style="font-weight:800;font-size:13px;color:#0f172a;">${escapeHtml(state.headTeacherTitle)}</div>
          <div style="font-weight:900;font-size:13px;color:#1d4ed8;">${escapeHtml(state.headTeacherName)}</div>
          <div style="font-weight:800;font-size:11px;color:${classDarkAccent};">${escapeHtml(state.signSealLabel)}</div>
          <div style="font-weight:800;font-size:11px;color:${classDarkAccent};">${escapeHtml(state.designationLabel)}</div>
        </div>
      </div>

      <div style="flex:0.88;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          ${summary.leftRows.length > 0 ? renderTableHtml(summary.leftRows) : ''}

          <div style="margin-top:10px;border:1px solid ${classAccentHex};" dir="ltr">
            <div style="background:${classAccentHex};color:${classHeaderText};padding:6px 10px;display:flex;align-items:center;justify-content:center;gap:10px;">
              <div style="width:44px;height:44px;border-radius:999px;background:#fff;padding:3px;display:flex;align-items:center;justify-content:center;">
                <img src="${absUrl(state.leftLogoUrl)}" style="width:36px;height:36px;object-fit:contain;" />
              </div>
              <span style="font-size:20px;font-weight:900;letter-spacing:1px;">${escapeHtml(state.emblemAcronym)}</span>
            </div>
            <div style="text-align:center;color:${classDarkAccent};font-size:18px;font-weight:700;padding:4px 6px;font-family:${URDU_NASTALIQ_STACK};" dir="rtl">${escapeHtml(state.emblemSloganUrdu)}</div>
            <div style="text-align:center;font-size:9px;font-weight:700;color:#475569;padding-bottom:4px;">${escapeHtml(state.emblemSchoolLine)}</div>
          </div>

          <div style="margin-top:10px;">
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #000;padding:2px 4px;font-family:${URDU_NASTALIQ_STACK};">
              <span style="font-weight:700;font-size:13px;">${escapeHtml(state.inchargeLabelUrdu)}</span>
              <span style="font-weight:700;font-size:13px;">${escapeHtml(state.inchargeNameUrdu)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid ${classAccentHex};padding:2px 4px;font-family:${URDU_NASTALIQ_STACK};">
              <span style="font-weight:700;font-size:13px;">${escapeHtml(state.avgLabelUrdu)}</span>
              <span style="font-weight:800;font-size:12px;color:${classDarkAccent};">${escapeHtml(summary.classAverageDisplay)}</span>
            </div>
          </div>

          <div style="margin-top:12px;" dir="ltr">
            <div style="background:${classAccentHex};color:${classHeaderText};text-align:center;font-weight:900;font-size:13px;padding:3px 6px;">${escapeHtml(state.positionTitle)}</div>
            <table style="width:100%;border-collapse:collapse;">
              <thead>
                <tr style="font-size:9.5px;font-weight:800;color:#0f172a;">
                  <th style="padding:2px 4px;text-align:center;">${escapeHtml(state.positionColLabel)}</th>
                  <th style="padding:2px 4px;text-align:center;">${escapeHtml(state.studentColLabel)}</th>
                  <th style="padding:2px 4px;text-align:center;">${escapeHtml(state.marksColLabel)}</th>
                </tr>
              </thead>
              <tbody>${posRowsHtml}</tbody>
            </table>
          </div>
        </div>

        <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;border:1px solid #000;font-size:10px;font-weight:800;" dir="ltr">
          <span style="background:#111827;color:#fff;padding:3px 8px;flex:1;">${escapeHtml(state.footerAuthor)}</span>
          <span style="background:#fff;color:#000;padding:3px 8px;border-left:1px solid #000;">${escapeHtml(state.footerPhone)}</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
  }, [orientation, sheetWidth, state, summary]);

  const handlePrint = () => {
    executeIframePrint(buildAwardListExportHtml(), `Award List — ${state.className}`);
  };

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      const safeName = `GPS_Chambai_Award_List_${state.className.replace(/[^a-z0-9]+/gi, '_')}.pdf`;
      await exportVisualHtmlToPdf(`Award List — ${state.className}`, buildAwardListExportHtml(), {
        orientation,
        includeHeader: false,
        customFileName: safeName,
        subFolder: 'GPS Chambai Kohat/Results',
        moduleName: 'Award List',
      });
      showToast('A4 Award List PDF saved to Phone Storage!');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadDoc = () => {
    const safeName = `GPS_Chambai_Award_List_${state.className.replace(/[^a-z0-9]+/gi, '_')}.doc`;
    const docBlob = generateWordDocBlobFromHtml(
      `Award List — ${state.className}`,
      buildAwardListExportHtml()
    );
    saveFileToGpsChambaiFolder(
      safeName,
      docBlob,
      'application/msword',
      'GPS Chambai Kohat/Results',
      'Award List'
    );
    triggerDirectDownload(safeName, docBlob, 'application/msword');
    showToast('Award List DOC downloaded!');
  };

  const handleDownloadXls = () => {
    const res = exportAndSaveExcelXls(
      `GPS_Chambai_Award_List_${state.className.replace(/[^a-z0-9]+/gi, '_')}`,
      buildAwardListExportHtml(),
      'GPS Chambai Kohat/Results',
      'Award List'
    );
    if (res.blob) {
      triggerDirectDownload(res.fileName, res.blob, 'application/vnd.ms-excel');
    }
    showToast('Award List Excel sheet downloaded!');
  };

  const handleDownloadJpg = async () => {
    if (!sheetRef.current) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(sheetRef.current, {
        scale: 2.2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      const fileName = `GPS_Chambai_Award_List_${state.className.replace(/[^a-z0-9]+/gi, '_')}.jpg`;
      saveFileToGpsChambaiFolder(
        fileName,
        dataUrl,
        'image/jpeg',
        'GPS Chambai Kohat/Results',
        'Award List'
      );
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      triggerDirectDownload(fileName, blob, 'image/jpeg');
      showToast('Award List JPG saved to Results & Phone Storage!');
    } catch {
      const safeName = `GPS_Chambai_Award_List_${state.className.replace(/[^a-z0-9]+/gi, '_')}.pdf`;
      await exportVisualHtmlToPdf(`Award List — ${state.className}`, buildAwardListExportHtml(), {
        orientation,
        includeHeader: false,
        customFileName: safeName,
        subFolder: 'GPS Chambai Kohat/Results',
        moduleName: 'Award List',
      });
      showToast('Saved A4 PDF copy of Award List!');
    } finally {
      setIsExporting(false);
    }
  };

  const renderInteractiveTable = (rowsSlice: typeof summary.rightRows, tableTag: string) => (
    <table
      dir="rtl"
      data-testid={`award-list-table-${tableTag}`}
      className="w-full border-collapse table-fixed"
    >
      <thead>
        <tr>
          {state.columns.map((col) => (
            <th
              key={col.id}
              style={{
                width: `${col.widthPx}px`,
                backgroundColor: classAccentHex,
                color: classHeaderText,
                border: '1px solid #000000',
                fontFamily: /[\u0600-\u06FF]/.test(col.label)
                  ? URDU_NASTALIQ_STACK
                  : ENGLISH_HEADING_STACK,
              }}
              className="p-0 align-middle"
            >
              <input
                type="text"
                value={col.label}
                aria-label={`Column header ${col.label}`}
                onChange={(e) => updateColumn(col.id, { label: e.target.value })}
                dir={/[\u0600-\u06FF]/.test(col.label) ? 'rtl' : 'ltr'}
                style={{
                  color: classHeaderText,
                  fontFamily: /[\u0600-\u06FF]/.test(col.label)
                    ? URDU_NASTALIQ_STACK
                    : ENGLISH_HEADING_STACK,
                }}
                className="w-full bg-transparent text-center text-[9px] font-bold px-0.5 py-0.5 outline-none focus:bg-black/20"
              />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rowsSlice.map((item) => (
          <tr key={item.row.id} className="group h-[19px]">
            {state.columns.map((col) => {
              const isMaxCol = Boolean(col.isMaxMarks);
              const cellBg = item.highlightBg || (isMaxCol ? classAccentHex : '#ffffff');
              const cellText = item.highlightBg
                ? item.highlightText
                : isMaxCol
                ? classHeaderText
                : '#0f172a';

              let displayVal = '';
              let onChangeHandler: (v: string) => void = () => {};

              if (col.isRollNo) {
                displayVal = item.rollDisplay;
                onChangeHandler = (v) => updateRowField(item.row.id, 'rollNo', v);
              } else if (col.isName) {
                displayVal = item.row.name;
                onChangeHandler = (v) => updateRowField(item.row.id, 'name', v);
              } else if (col.isPercent) {
                displayVal =
                  item.row.percentageOverride !== undefined
                    ? item.row.percentageOverride
                    : item.percentageDisplay;
                onChangeHandler = (v) => updateRowField(item.row.id, 'percentageOverride', v);
              } else if (col.isStatus) {
                displayVal =
                  item.row.statusOverride !== undefined
                    ? item.row.statusOverride
                    : item.statusDisplay;
                onChangeHandler = (v) => updateRowField(item.row.id, 'statusOverride', v);
              } else if (col.isMaxMarks) {
                displayVal =
                  item.row.maxMarksOverride !== undefined && item.row.maxMarksOverride !== ''
                    ? item.row.maxMarksOverride
                    : String(item.maxMarks);
                onChangeHandler = (v) => updateRowField(item.row.id, 'maxMarksOverride', v);
              } else if (col.isObtained) {
                displayVal =
                  item.row.obtainedOverride !== undefined && item.row.obtainedOverride !== ''
                    ? item.row.obtainedOverride
                    : String(item.obtainedTotal);
                onChangeHandler = (v) => updateRowField(item.row.id, 'obtainedOverride', v);
              } else {
                displayVal = item.row.marks?.[col.key] ?? '';
                onChangeHandler = (v) => updateRowMark(item.row.id, col.key, v);
              }

              const cellAlign: CellTextAlign =
                item.row.cellAlignments?.[col.id] || col.align;
              const cellDir: CellTextDirection =
                item.row.cellDirections?.[col.id] ||
                (/[\u0600-\u06FF]/.test(displayVal) ? 'rtl' : col.direction);
              const isUrduCell =
                col.isName || col.isStatus || /[\u0600-\u06FF]/.test(displayVal);

              return (
                <td
                  key={col.id}
                  style={{
                    backgroundColor: cellBg,
                    color: cellText,
                    border: '1px solid #000000',
                  }}
                  className="p-0 relative overflow-hidden"
                >
                  <input
                    type="text"
                    value={displayVal}
                    dir={cellDir}
                    aria-label={`${item.row.name || 'Row'} ${col.label}`}
                    onChange={(e) => onChangeHandler(e.target.value)}
                    style={{
                      color: cellText,
                      textAlign: cellAlign,
                      fontFamily: isUrduCell ? URDU_NASTALIQ_STACK : NUMERIC_TABULAR_STACK,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                    className={`w-full h-[18px] bg-transparent px-1 outline-none focus:ring-1 focus:ring-inset focus:ring-sky-500 ${
                      col.isName
                        ? 'text-[10.5px] font-bold leading-none'
                        : 'text-[9px] font-bold leading-none'
                    } ${isMaxCol || item.rank ? 'font-extrabold' : ''}`}
                  />
                  {col.isRollNo && state.rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => updateState((prev) => deleteAwardListRow(prev, item.row.id))}
                      title="Delete student row"
                      className="no-print opacity-0 group-hover:opacity-100 absolute left-0 top-0 bottom-0 w-3.5 bg-rose-600 text-white text-[9px] font-black flex items-center justify-center transition-opacity"
                    >
                      ×
                    </button>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="space-y-3" data-testid="award-list-editable-module">
      {/* Hidden image uploaders */}
      <input
        ref={sigInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'signatureDataUrl')}
      />
      <input
        ref={stampInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'stampDataUrl')}
      />
      <input
        ref={leftLogoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'leftLogoUrl')}
      />
      <input
        ref={rightLogoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'rightLogoUrl')}
      />

      {/* Responsive Award List Editor & Preview Control Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span>{lang === 'ur' ? 'ایوارڈ لسٹ (مکمل قابلِ ترمیم)' : 'Award List — 100% Editable'}</span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                · {state.rows.length} {lang === 'ur' ? 'طلباء' : 'Students'} · {state.columns.length} {lang === 'ur' ? 'کالمز' : 'Cols'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'ur'
                ? 'ہر خانے، نام، نمبر، عنوان اور دستخط پر کلک کر کے براہِ راست ترمیم کریں۔'
                : 'Tap any cell, banner, student name, subject, or signature on the sheet below to edit character-by-character.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={activeClassImport}
              onChange={(e) => setActiveClassImport(e.target.value)}
              className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100"
              aria-label="Select class to import"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleImportClassStudents}
              className="h-9 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold whitespace-nowrap"
            >
              Import Class
            </button>
            <button
              type="button"
              data-testid="award-list-add-row-btn"
              onClick={() => updateState((prev) => addAwardListRow(prev))}
              className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Plus size={14} />
              <span>Add Student</span>
            </button>
            <button
              type="button"
              data-testid="award-list-columns-btn"
              onClick={() => setShowInspector((v) => !v)}
              className={`h-9 px-3 rounded-xl text-xs font-bold flex items-center gap-1 whitespace-nowrap border ${
                showInspector
                  ? 'bg-pink-600 text-white border-pink-600'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>Columns & Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                saveAwardListState(state);
                showToast('Award List edits saved!');
              }}
              className="h-9 px-3 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <Save size={14} />
              <span>Save</span>
            </button>
          </div>
        </div>

        {/* Viewport Fit + Zoom + Page Orientation + A4 Export Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setFitMode('fit-width')}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                fitMode === 'fit-width'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <ArrowLeftRight size={13} />
              <span>Fit Width</span>
            </button>
            <button
              type="button"
              onClick={() => setFitMode('fit-page')}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                fitMode === 'fit-page'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Minimize2 size={13} />
              <span>Fit Page</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFitMode('actual');
                setCustomZoom(1);
              }}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                fitMode === 'actual'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Maximize2 size={13} />
              <span>100%</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFitMode('custom');
                setCustomZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))));
              }}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
              aria-label="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="text-[11px] font-bold tabular-nums text-slate-600 dark:text-slate-300 px-1">
              {Math.round(activeScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setFitMode('custom');
                setCustomZoom((z) => Math.min(1.75, Number((z + 0.1).toFixed(2))));
              }}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
              aria-label="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={() =>
                setOrientation((o) => (o === 'portrait' ? 'landscape' : 'portrait'))
              }
              className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
            >
              A4 {orientation === 'portrait' ? 'Portrait' : 'Landscape'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrint}
              className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Printer size={13} />
              <span>Print</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownloadPdf()}
              className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
            >
              <FileText size={13} />
              <span>PDF</span>
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownloadJpg()}
              className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
            >
              <ImageIcon size={13} />
              <span>JPG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadDoc}
              className="h-8 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Download size={13} />
              <span>DOC</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadXls}
              className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
            >
              <FileSpreadsheet size={13} />
              <span>XLS</span>
            </button>
          </div>
        </div>

        {/* Columns, Formulas & Media Inspector Drawer */}
        {showInspector && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-lg">
                {(
                  [
                    { id: 'columns', label: 'Columns Manager' },
                    { id: 'settings', label: 'Marks & Split Settings' },
                    { id: 'media', label: 'Logos, Sign & Stamp' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInspectorTab(t.id)}
                    className={`px-3 py-1 rounded-md text-xs font-bold ${
                      inspectorTab === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const def = createDefaultAwardListState();
                  setState(def);
                  saveAwardListState(def);
                  showToast('Reset to original Award List layout.');
                }}
                className="h-8 px-2.5 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw size={13} />
                <span>Reset Original</span>
              </button>
            </div>

            {inspectorTab === 'columns' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-end gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      New Column Label (Urdu / English)
                    </label>
                    <input
                      type="text"
                      value={newColLabel}
                      onChange={(e) => setNewColLabel(e.target.value)}
                      placeholder="e.g. اسلامیات or Grade"
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      Header Color
                    </label>
                    <div className="flex items-center gap-1 h-8">
                      {HEADER_PALETTE_OPTIONS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewColBg(c)}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-md border-2 ${
                            newColBg === c ? 'border-slate-900 scale-110' : 'border-transparent'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="w-20">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                      Max Marks
                    </label>
                    <input
                      type="number"
                      value={newColMax}
                      onChange={(e) => setNewColMax(e.target.value)}
                      className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 h-8 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={newColIsSubject}
                      onChange={(e) => setNewColIsSubject(e.target.checked)}
                    />
                    <span>Count in Total</span>
                  </label>
                  <button
                    type="button"
                    data-testid="award-list-add-column-confirm"
                    onClick={() => {
                      if (!newColLabel.trim()) return;
                      updateState((prev) =>
                        addAwardListColumn(prev, {
                          label: newColLabel.trim(),
                          headerBg: newColBg,
                          isSubject: newColIsSubject,
                          subjectMaxMarks: Number(newColMax) || 100,
                        })
                      );
                      setNewColLabel('');
                      showToast('Column added to Award List.');
                    }}
                    className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Columns size={13} />
                    <span>Add Column</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {state.columns.map((col, idx) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2"
                    >
                      <span
                        style={{ backgroundColor: col.headerBg }}
                        className="w-3 h-7 rounded shrink-0"
                      />
                      <input
                        type="text"
                        value={col.label}
                        onChange={(e) => updateColumn(col.id, { label: e.target.value })}
                        className="flex-1 min-w-0 text-xs font-bold bg-transparent border-b border-transparent focus:border-sky-500 outline-none"
                      />
                      <input
                        type="number"
                        min={20}
                        max={160}
                        value={col.widthPx}
                        onChange={(e) =>
                          updateColumn(col.id, {
                            widthPx: Math.max(20, Math.min(180, Number(e.target.value) || 34)),
                          })
                        }
                        title="Column width (px)"
                        className="w-11 text-[10px] font-bold text-center border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5"
                      />
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => updateState((p) => moveAwardListColumn(p, col.id, 'right'))}
                          className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold disabled:opacity-30"
                          title="Move Right (earlier in RTL)"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          disabled={idx === state.columns.length - 1}
                          onClick={() => updateState((p) => moveAwardListColumn(p, col.id, 'left'))}
                          className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold disabled:opacity-30"
                          title="Move Left (later in RTL)"
                        >
                          ←
                        </button>
                        {state.columns.length > 3 && (
                          <button
                            type="button"
                            onClick={() => updateState((p) => deleteAwardListColumn(p, col.id))}
                            className="w-6 h-6 rounded bg-rose-100 text-rose-700 flex items-center justify-center"
                            title="Delete column"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inspectorTab === 'settings' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Rows in Right Table
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={45}
                    value={state.rightTableMaxRows}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        rightTableMaxRows: Math.max(5, Math.min(45, Number(e.target.value) || 30)),
                      }))
                    }
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Subject Pass %
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={state.subjectPassThresholdPct}
                    onChange={(e) =>
                      updateState((p) => ({
                        ...p,
                        subjectPassThresholdPct: Math.max(10, Math.min(100, Number(e.target.value) || 33)),
                      }))
                    }
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                  />
                </div>
                <div className="col-span-2 flex items-end">
                  <label className="flex items-center gap-2 h-8 font-bold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={state.enforceSubjectPass}
                      onChange={(e) =>
                        updateState((p) => ({ ...p, enforceSubjectPass: e.target.checked }))
                      }
                    />
                    <span>Require every subject ≥ {state.subjectPassThresholdPct}% to Pass</span>
                  </label>
                </div>
              </div>
            )}

            {inspectorTab === 'media' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => leftLogoInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1"
                >
                  <Upload size={13} />
                  <span>Change Left Logo</span>
                </button>
                <button
                  type="button"
                  onClick={() => rightLogoInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1"
                >
                  <Upload size={13} />
                  <span>Change KPESE Logo</span>
                </button>
                <button
                  type="button"
                  onClick={() => sigInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1"
                >
                  <Upload size={13} />
                  <span>Upload Signature</span>
                </button>
                <button
                  type="button"
                  onClick={() => stampInputRef.current?.click()}
                  className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1"
                >
                  <Upload size={13} />
                  <span>Upload Stamp</span>
                </button>
                <label className="flex items-center gap-1.5 font-bold ml-2">
                  <input
                    type="checkbox"
                    checked={state.showSignature}
                    onChange={(e) => updateState((p) => ({ ...p, showSignature: e.target.checked }))}
                  />
                  <span>Show Signature</span>
                </label>
                <label className="flex items-center gap-1.5 font-bold ml-2">
                  <input
                    type="checkbox"
                    checked={state.showStamp}
                    onChange={(e) => updateState((p) => ({ ...p, showStamp: e.target.checked }))}
                  />
                  <span>Show Stamp</span>
                </label>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Measured Responsive Preview Viewport (Keeps ENTIRE Black Border Inside Frame with Zero Overflow) */}
      <div
        ref={viewportRef}
        data-testid="award-list-preview-viewport"
        className="w-full overflow-auto rounded-2xl bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 p-2 sm:p-4 flex justify-center"
        style={{ maxHeight: '84vh' }}
      >
        <div
          style={{
            width: `${Math.round(sheetWidth * activeScale)}px`,
            height: `${Math.round(sheetHeight * activeScale)}px`,
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {/* Exact Reference Black Border Document Sheet (/public/assets/aistudio/image_032.jpg) */}
          <div
            ref={sheetRef}
            data-testid="award-list-black-border-sheet"
            style={{
              width: `${sheetWidth}px`,
              minHeight: `${sheetHeight}px`,
              transform: `scale(${activeScale})`,
              transformOrigin: 'top left',
              border: '3px solid #000000',
              backgroundColor: '#ffffff',
              color: '#0f172a',
              fontFamily: ENGLISH_HEADING_STACK,
            }}
            className="p-3 shadow-2xl flex flex-col justify-between box-border overflow-hidden"
          >
            <div>
              {/* TOP BANNER: Left Logo | Magenta Banner + Award List Subtitle | Right KPESE Logo */}
              <div className="flex items-center justify-between gap-2.5 mb-1">
                <button
                  type="button"
                  onClick={() => leftLogoInputRef.current?.click()}
                  title="Click to replace left school crest"
                  className="w-[54px] h-[54px] shrink-0 flex items-center justify-center rounded-full hover:ring-2 hover:ring-pink-500 transition-all"
                >
                  <img
                    src={state.leftLogoUrl}
                    alt="School Crest"
                    className="w-full h-full object-contain"
                  />
                </button>

                <div className="flex-1 text-center min-w-0">
                  <div style={{ backgroundColor: classAccentHex }} className="w-full px-2 py-0.5">
                    <input
                      type="text"
                      value={state.schoolBannerTitle}
                      onChange={(e) =>
                        updateState((p) => ({ ...p, schoolBannerTitle: e.target.value }))
                      }
                      aria-label="School banner title"
                      style={{ color: classHeaderText, fontFamily: ENGLISH_HEADING_STACK }}
                      className="w-full bg-transparent text-center font-black text-[18px] tracking-wide outline-none focus:bg-black/15"
                    />
                  </div>
                  <input
                    type="text"
                    value={state.subtitle}
                    onChange={(e) => updateState((p) => ({ ...p, subtitle: e.target.value }))}
                    aria-label="Award list subtitle"
                    style={{ color: classDarkAccent, fontFamily: ENGLISH_HEADING_STACK }}
                    className="w-full bg-transparent text-center font-black text-[14px] mt-0.5 outline-none focus:bg-slate-50"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => rightLogoInputRef.current?.click()}
                  title="Click to replace KPESE crest"
                  className="w-[54px] shrink-0 flex flex-col items-center justify-center hover:ring-2 hover:ring-pink-500 rounded-lg"
                >
                  <img
                    src={state.rightLogoUrl}
                    alt="KPESE Logo"
                    className="w-[44px] h-[44px] object-contain"
                  />
                  <input
                    type="text"
                    value={state.rightLogoCaption}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updateState((p) => ({ ...p, rightLogoCaption: e.target.value }))
                    }
                    className="w-full bg-transparent text-center text-[5.5px] font-extrabold text-slate-900 outline-none"
                  />
                </button>
              </div>

              {/* TEACHER NAME ROW */}
              <div className="relative flex items-baseline justify-center mb-1">
                <input
                  type="text"
                  value={state.teacherLabel}
                  onChange={(e) => updateState((p) => ({ ...p, teacherLabel: e.target.value }))}
                  aria-label="Teacher label"
                  className="absolute left-0 w-16 bg-transparent text-left text-[12px] font-bold text-black outline-none focus:bg-slate-100"
                />
                <input
                  type="text"
                  value={state.teacherName}
                  onChange={(e) => updateState((p) => ({ ...p, teacherName: e.target.value }))}
                  aria-label="Teacher name"
                  style={{ color: classDarkAccent }}
                  className="w-64 bg-transparent text-center text-[15px] font-black tracking-wide outline-none focus:bg-slate-50"
                />
              </div>

              {/* META ROW 1 */}
              <div className="flex items-center gap-2 text-[11px] mb-1">
                <input
                  type="text"
                  value={state.classLabel}
                  onChange={(e) => updateState((p) => ({ ...p, classLabel: e.target.value }))}
                  className="w-10 bg-transparent font-bold text-black outline-none"
                />
                <input
                  type="text"
                  value={state.className}
                  onChange={(e) => updateState((p) => ({ ...p, className: e.target.value }))}
                  style={{ borderBottom: '2px solid #15803d', color: '#1e3a8a' }}
                  className="w-24 bg-transparent text-center font-extrabold pb-0.5 outline-none"
                />
                <input
                  type="text"
                  value={state.studentsLabel}
                  onChange={(e) => updateState((p) => ({ ...p, studentsLabel: e.target.value }))}
                  className="w-16 bg-transparent font-bold text-black outline-none"
                />
                <input
                  type="text"
                  value={summary.totalStudentsDisplay}
                  onChange={(e) =>
                    updateState((p) => ({ ...p, totalStudentsOverride: e.target.value }))
                  }
                  style={{ borderBottom: '2px solid #15803d', color: '#1e3a8a' }}
                  className="w-14 bg-transparent text-center font-extrabold pb-0.5 tabular-nums outline-none"
                />
                <input
                  type="text"
                  value={state.examLabel}
                  onChange={(e) => updateState((p) => ({ ...p, examLabel: e.target.value }))}
                  className="w-20 bg-transparent font-bold text-black outline-none"
                />
                <input
                  type="text"
                  value={state.examinationSession}
                  onChange={(e) =>
                    updateState((p) => ({ ...p, examinationSession: e.target.value }))
                  }
                  style={{ borderBottom: '2px solid #15803d', color: '#1e3a8a' }}
                  className="w-20 bg-transparent text-center font-extrabold pb-0.5 tabular-nums outline-none"
                />
                <input
                  type="text"
                  value={state.termValue}
                  onChange={(e) => updateState((p) => ({ ...p, termValue: e.target.value }))}
                  style={{ borderBottom: '2px solid #15803d', color: '#1e3a8a' }}
                  className="w-16 bg-transparent text-center font-extrabold pb-0.5 outline-none"
                />
                <input
                  type="text"
                  value={state.termSuffix}
                  onChange={(e) => updateState((p) => ({ ...p, termSuffix: e.target.value }))}
                  className="w-12 bg-transparent font-bold text-black outline-none"
                />
              </div>

              {/* META ROW 2: Total Marks | Green Bar | Pass Marks */}
              <div className="flex items-center gap-2 text-[11px] mb-2">
                <input
                  type="text"
                  value={state.totalMarksLabel}
                  onChange={(e) => updateState((p) => ({ ...p, totalMarksLabel: e.target.value }))}
                  className="w-20 bg-transparent font-bold text-black outline-none"
                />
                <input
                  type="number"
                  value={state.totalMaxMarks}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      totalMaxMarks: Math.max(1, Number(e.target.value) || 0),
                    }))
                  }
                  style={{ borderBottom: '2px solid #15803d', color: '#e6005c' }}
                  className="w-16 bg-transparent text-center font-black pb-0.5 tabular-nums outline-none"
                />
                <div style={{ backgroundColor: '#15803d' }} className="flex-1 h-3.5" />
                <input
                  type="text"
                  value={state.passMarksLabel}
                  onChange={(e) => updateState((p) => ({ ...p, passMarksLabel: e.target.value }))}
                  className="w-20 bg-transparent font-bold text-black outline-none"
                />
                <input
                  type="number"
                  value={state.passMarks}
                  onChange={(e) =>
                    updateState((p) => ({
                      ...p,
                      passMarks: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  style={{ borderBottom: '2px solid #15803d', color: '#e6005c' }}
                  className="w-16 bg-transparent text-center font-black pb-0.5 tabular-nums outline-none"
                />
              </div>

              {/* MAIN TWO-COLUMN SPLIT (Right Column: Roll 1-30 + Pass/Fail + Signature | Left Column: Roll 31+ + GPSCK + Class Incharge/Avg + Position Holders + Credit) */}
              <div dir="rtl" className="flex items-stretch gap-2.5">
                {/* RIGHT COLUMN (~51.5%) */}
                <div className="flex-[1.12] min-w-0 flex flex-col justify-between">
                  <div>
                    {renderInteractiveTable(summary.rightRows, 'right')}

                    {/* Pass / Fail Urdu Rows Under Right Table */}
                    <div className="mt-2.5 w-[55%]">
                      <div
                        style={{
                          borderBottom: '2px solid #15803d',
                          fontFamily: URDU_NASTALIQ_STACK,
                        }}
                        className="flex items-center justify-between px-1 py-0.5"
                      >
                        <input
                          type="text"
                          value={state.passStudentsLabelUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, passStudentsLabelUrdu: e.target.value }))
                          }
                          style={{ color: '#15803d', fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-24 bg-transparent text-right text-[13px] font-bold outline-none"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={summary.passedDisplay}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, passedOverride: e.target.value }))
                          }
                          style={{ color: '#15803d', fontFamily: NUMERIC_TABULAR_STACK }}
                          className="w-12 bg-transparent text-center text-[12px] font-black tabular-nums outline-none"
                        />
                      </div>
                      <div
                        style={{
                          borderBottom: '2px solid #15803d',
                          fontFamily: URDU_NASTALIQ_STACK,
                        }}
                        className="flex items-center justify-between px-1 py-0.5 mt-0.5"
                      >
                        <input
                          type="text"
                          value={state.failStudentsLabelUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, failStudentsLabelUrdu: e.target.value }))
                          }
                          style={{ color: '#dc2626', fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-24 bg-transparent text-right text-[13px] font-bold outline-none"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={summary.failedDisplay}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, failedOverride: e.target.value }))
                          }
                          style={{ color: '#dc2626', fontFamily: NUMERIC_TABULAR_STACK }}
                          className="w-12 bg-transparent text-center text-[12px] font-black tabular-nums outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* BOTTOM RIGHT: Head Teacher Signature & Designation (5s Long-Press Zone) */}
                  <SignatureStampLongPressZone
                    docKey="award_list_image032_psht"
                    label="PSHT / Head Teacher Stamp & Sign"
                    className="mt-4 pt-3 text-center rounded-xl hover:bg-emerald-50/40 transition-colors"
                  >
                    <div dir="ltr" className="relative text-center">
                      {state.showStamp && state.stampDataUrl && (
                        <img
                          src={state.stampDataUrl}
                          alt="Official Stamp"
                          onClick={() => stampInputRef.current?.click()}
                          className="absolute left-4 top-0 w-14 h-14 object-contain opacity-80 cursor-pointer"
                        />
                      )}
                      {state.showSignature && state.signatureDataUrl && (
                        <img
                          src={state.signatureDataUrl}
                          alt="Head Teacher Signature"
                          onClick={() => sigInputRef.current?.click()}
                          className="h-11 mx-auto -mb-3 object-contain cursor-pointer"
                        />
                      )}
                      <input
                        type="text"
                        value={state.headTeacherTitle}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, headTeacherTitle: e.target.value }))
                        }
                        className="w-full bg-transparent text-center text-[13px] font-extrabold text-slate-900 outline-none"
                      />
                      <input
                        type="text"
                        value={state.headTeacherName}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, headTeacherName: e.target.value }))
                        }
                        style={{ color: '#1d4ed8' }}
                        className="w-full bg-transparent text-center text-[13px] font-black outline-none"
                      />
                      <input
                        type="text"
                        value={state.signSealLabel}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, signSealLabel: e.target.value }))
                        }
                        style={{ color: classDarkAccent }}
                        className="w-full bg-transparent text-center text-[11px] font-extrabold outline-none"
                      />
                      <input
                        type="text"
                        value={state.designationLabel}
                        onChange={(e) =>
                          updateState((p) => ({ ...p, designationLabel: e.target.value }))
                        }
                        style={{ color: classDarkAccent }}
                        className="w-full bg-transparent text-center text-[11px] font-extrabold outline-none"
                      />
                    </div>
                  </SignatureStampLongPressZone>
                </div>

                {/* LEFT COLUMN (~48.5%) */}
                <div className="flex-[0.88] min-w-0 flex flex-col justify-between">
                  <div>
                    {summary.leftRows.length > 0 && renderInteractiveTable(summary.leftRows, 'left')}

                    {/* GPSCK Emblem Card */}
                    <div dir="ltr" style={{ borderColor: classAccentHex }} className="mt-2.5 border">
                      <div
                        style={{ backgroundColor: classAccentHex }}
                        className="px-2.5 py-1.5 flex items-center justify-center gap-2.5"
                      >
                        <div className="w-10 h-10 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0">
                          <img
                            src={state.leftLogoUrl}
                            alt="GPSCK Emblem"
                            className="w-8 h-8 object-contain"
                          />
                        </div>
                        <input
                          type="text"
                          value={state.emblemAcronym}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, emblemAcronym: e.target.value }))
                          }
                          style={{ color: classHeaderText }}
                          className="w-28 bg-transparent text-center text-[20px] font-black tracking-wider outline-none"
                        />
                      </div>
                      <div className="px-1.5 py-1 text-center bg-white">
                        <input
                          type="text"
                          dir="rtl"
                          value={state.emblemSloganUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, emblemSloganUrdu: e.target.value }))
                          }
                          style={{ color: classDarkAccent, fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-full bg-transparent text-center text-[18px] font-bold outline-none"
                        />
                        <input
                          type="text"
                          value={state.emblemSchoolLine}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, emblemSchoolLine: e.target.value }))
                          }
                          className="w-full bg-transparent text-center text-[8.5px] font-bold text-slate-600 outline-none"
                        />
                      </div>
                    </div>

                    {/* Class Incharge & Average Urdu Rows */}
                    <div className="mt-2.5 space-y-1">
                      <div
                        style={{ borderBottom: '2px solid #000000', fontFamily: URDU_NASTALIQ_STACK }}
                        className="flex items-center justify-between px-1 py-0.5"
                      >
                        <input
                          type="text"
                          value={state.inchargeLabelUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, inchargeLabelUrdu: e.target.value }))
                          }
                          style={{ fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-24 bg-transparent text-right text-[13px] font-bold text-black outline-none"
                        />
                        <input
                          type="text"
                          value={state.inchargeNameUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, inchargeNameUrdu: e.target.value }))
                          }
                          style={{ fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-28 bg-transparent text-left text-[13px] font-bold text-black outline-none"
                        />
                      </div>
                      <div
                        style={{ borderBottom: '2px solid #15803d', fontFamily: URDU_NASTALIQ_STACK }}
                        className="flex items-center justify-between px-1 py-0.5"
                      >
                        <input
                          type="text"
                          value={state.avgLabelUrdu}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, avgLabelUrdu: e.target.value }))
                          }
                          style={{ fontFamily: URDU_NASTALIQ_STACK }}
                          className="w-20 bg-transparent text-right text-[13px] font-bold text-black outline-none"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={summary.classAverageDisplay}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, avgPctOverride: e.target.value }))
                          }
                          style={{ color: '#15803d', fontFamily: NUMERIC_TABULAR_STACK }}
                          className="w-20 bg-transparent text-left text-[12px] font-black tabular-nums outline-none"
                        />
                      </div>
                    </div>

                    {/* Position Holder Students Table */}
                    <div dir="ltr" className="mt-3">
                      <div style={{ backgroundColor: classAccentHex }} className="w-full py-0.5 px-1">
                        <input
                          type="text"
                          value={state.positionTitle}
                          onChange={(e) =>
                            updateState((p) => ({ ...p, positionTitle: e.target.value }))
                          }
                          style={{ color: classHeaderText }}
                          className="w-full bg-transparent text-center text-[13px] font-black outline-none"
                        />
                      </div>
                      <table className="w-full border-collapse table-fixed">
                        <thead>
                          <tr className="text-[9.5px] font-extrabold text-slate-900">
                            <th className="w-[22%] p-0">
                              <input
                                type="text"
                                value={state.positionColLabel}
                                onChange={(e) =>
                                  updateState((p) => ({ ...p, positionColLabel: e.target.value }))
                                }
                                className="w-full bg-transparent text-center py-0.5 outline-none"
                              />
                            </th>
                            <th className="w-[54%] p-0">
                              <input
                                type="text"
                                value={state.studentColLabel}
                                onChange={(e) =>
                                  updateState((p) => ({ ...p, studentColLabel: e.target.value }))
                                }
                                className="w-full bg-transparent text-center py-0.5 outline-none"
                              />
                            </th>
                            <th className="w-[24%] p-0">
                              <input
                                type="text"
                                value={state.marksColLabel}
                                onChange={(e) =>
                                  updateState((p) => ({ ...p, marksColLabel: e.target.value }))
                                }
                                className="w-full bg-transparent text-center py-0.5 outline-none"
                              />
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {summary.positionHolders.map((ph) => (
                            <tr
                              key={ph.key}
                              style={{ backgroundColor: ph.bgColor, color: ph.textColor }}
                            >
                              <td style={{ border: '1px solid #000000' }} className="p-0">
                                <input
                                  type="text"
                                  value={ph.positionLabel}
                                  onChange={(e) =>
                                    updatePositionOverride(ph.key, 'positionLabel', e.target.value)
                                  }
                                  style={{ color: ph.textColor }}
                                  className="w-full bg-transparent text-center text-[10px] font-black py-0.5 outline-none"
                                />
                              </td>
                              <td style={{ border: '1px solid #000000' }} className="p-0">
                                <input
                                  type="text"
                                  dir="rtl"
                                  value={ph.studentName}
                                  onChange={(e) =>
                                    updatePositionOverride(ph.key, 'studentName', e.target.value)
                                  }
                                  style={{
                                    color: ph.textColor,
                                    fontFamily: URDU_NASTALIQ_STACK,
                                  }}
                                  className="w-full bg-transparent text-center text-[11.5px] font-bold py-0.5 outline-none"
                                />
                              </td>
                              <td style={{ border: '1px solid #000000' }} className="p-0">
                                <input
                                  type="text"
                                  value={ph.marksDisplay}
                                  onChange={(e) =>
                                    updatePositionOverride(ph.key, 'marks', e.target.value)
                                  }
                                  style={{ color: ph.textColor }}
                                  className="w-full bg-transparent text-center text-[10px] font-black tabular-nums py-0.5 outline-none"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* BOTTOM LEFT: Developer / Credit Footer */}
                  <div
                    dir="ltr"
                    style={{ border: '1px solid #000000' }}
                    className="mt-4 flex items-center justify-between text-[10px] font-extrabold overflow-hidden"
                  >
                    <input
                      type="text"
                      value={state.footerAuthor}
                      onChange={(e) =>
                        updateState((p) => ({ ...p, footerAuthor: e.target.value }))
                      }
                      className="flex-1 bg-slate-900 text-white px-2 py-0.5 outline-none"
                    />
                    <input
                      type="text"
                      value={state.footerPhone}
                      onChange={(e) =>
                        updateState((p) => ({ ...p, footerPhone: e.target.value }))
                      }
                      style={{ borderLeft: '1px solid #000000' }}
                      className="w-28 bg-white text-black text-center px-2 py-0.5 tabular-nums outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[180] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};

export default AwardListImage032View;
