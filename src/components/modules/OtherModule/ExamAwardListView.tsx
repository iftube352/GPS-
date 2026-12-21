import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { StorageService } from '../../../services/storage';
import { CustomFontService } from '../../../services/customFontService';
import {
  exportVisualHtmlPagesToPdf,
  OFFICIAL_LOGO_1_PATH,
  printHtmlDocument,
  renderHtmlOrElementToVisualCanvas,
  saveFileToGpsChambaiFolder,
} from '../../../services/printAndFileService';
import {
  exportA4TableBundle,
  exportImagesZipBundle,
  OfficeA4TablePayload,
  OfficeExportRow,
} from '../../../services/officeExportService';
import { StorageFolderService } from '../../../services/storageFolderService';
import { DateFormatter } from '../../../utils/dateFormatter';
import {
  getClassMetaByIdOrName,
  OFFICIAL_SIX_CLASSES,
} from '../../../utils/classColors';
import {
  ALL_AWARD_SUBJECT_COLUMNS,
  AWARD_RANK_ROW_COLORS,
  AwardListComputedRow,
  AwardListRowData,
  AwardSubjectKey,
  computeAwardListPositionHolders,
  computeAwardListRowMetrics,
  getAwardSubjectsForClass,
  getReadableContrastTextColor,
} from '../../../utils/examModulesUtils';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';
import { StickerVaultService } from '../../../services/stickerVaultService';
import { SavedAwardListSnapshot } from '../../../types';

const AWARD_LIST_STORAGE_KEY = 'gps_chambai_exam_award_list_v150';
const A4_LANDSCAPE_SHEET_WIDTH = 1123;

interface PersistedAwardListState {
  selectedClassId: string;
  semester: '1st Semester' | '2nd Semester';
  session: string;
  passMarks: number;
  showPercentageCol: boolean;
  showPassFailCol: boolean;
  activeSubjects: AwardSubjectKey[];
  maxMarksBySubject: Partial<Record<AwardSubjectKey, number>>;
  rows: AwardListRowData[];
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInitialRowsForClass(classId: string): AwardListRowData[] {
  const activeStudents = StorageService.getActiveStudents()
    .filter((s) => s.classId === classId)
    .sort((a, b) => Number(a.admissionNo || a.rollNo || 9999) - Number(b.admissionNo || b.rollNo || 9999));

  const savedResults = StorageService.getResults();

  if (activeStudents.length === 0) {
    return Array.from({ length: 5 }, (_, idx) => ({
      id: `al-row-${Date.now()}-${idx}`,
      admissionNo: '',
      name: '',
      fatherName: '',
      marks: {},
    }));
  }

  return activeStudents.map((st, idx) => {
    const res = savedResults.find((r) => r.studentId === st.id);
    const marksMap: Partial<Record<AwardSubjectKey, string>> = {};
    if (res && Array.isArray(res.subjects)) {
      for (const sub of res.subjects) {
        const nm = String(sub.subject || sub.subjectName || '').toLowerCase();
        const score = sub.obtained ?? sub.obtainedMarks;
        if (score === undefined || score === null) continue;
        if (nm.includes('english')) marksMap.english = String(score);
        else if (nm.includes('urdu')) marksMap.urdu = String(score);
        else if (nm.includes('math')) marksMap.maths = String(score);
        else if (nm.includes('science') || nm.includes('knowledge')) marksMap.science_gk = String(score);
        else if (nm.includes('islamiat')) marksMap.islamiat = String(score);
        else if (nm.includes('social')) marksMap.sst = String(score);
        else if (nm.includes('pashto')) marksMap.pashto = String(score);
        else if (nm.includes('drawing')) marksMap.drawing = String(score);
        else if (nm.includes('nazra') || nm.includes('qirat')) marksMap.nazra = String(score);
      }
    }
    return {
      id: `al-st-${st.id}-${idx}`,
      studentId: st.id,
      admissionNo: st.admissionNo || st.rollNo || String(idx + 1),
      name: st.name,
      fatherName: st.fatherName,
      marks: marksMap,
    };
  });
}

function loadSavedAwardListState(): PersistedAwardListState {
  try {
    const raw = localStorage.getItem(AWARD_LIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedAwardListState;
      if (parsed && Array.isArray(parsed.rows) && Array.isArray(parsed.activeSubjects)) {
        return {
          ...parsed,
          session: parsed.session || '2026-27',
          passMarks: typeof parsed.passMarks === 'number' ? parsed.passMarks : 130,
          showPercentageCol: parsed.showPercentageCol ?? true,
          showPassFailCol: parsed.showPassFailCol ?? true,
        };
      }
    }
  } catch {
    // fallback below
  }

  const defaultClass = 'c-kachi';
  return {
    selectedClassId: defaultClass,
    semester: '1st Semester',
    session: '2026-27',
    passMarks: 130,
    showPercentageCol: true,
    showPassFailCol: true,
    activeSubjects: getAwardSubjectsForClass(defaultClass),
    maxMarksBySubject: {
      english: 100,
      urdu: 100,
      maths: 100,
      science_gk: 100,
      islamiat: 100,
      sst: 100,
      pashto: 100,
      drawing: 100,
      nazra: 100,
    },
    rows: buildInitialRowsForClass(defaultClass),
  };
}

interface ExamAwardListViewProps {
  onBack?: () => void;
  lang?: 'en' | 'ur';
}

export const ExamAwardListView: React.FC<ExamAwardListViewProps> = ({
  onBack,
  lang = 'en',
}) => {
  const [state, setState] = useState<PersistedAwardListState>(() => loadSavedAwardListState());
  const [fitToWidth, setFitToWidth] = useState<boolean>(true);
  const [containerWidth, setContainerWidth] = useState<number>(820);
  const [showSubjectPicker, setShowSubjectPicker] = useState<boolean>(false);
  const [showPickExtraStudentModal, setShowPickExtraStudentModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'jpg' | 'xlsx' | 'docx'>('pdf');
  const [exportOrientation, setExportOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const [overwriteConfirm, setOverwriteConfirm] = useState<{
    fileName: string;
    folderPath: string;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const allStudents = useMemo(() => StorageService.getActiveStudents(), []);

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  }, []);

  useEffect(() => {
    CustomFontService.applyFontPreferencesToDocument().catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(AWARD_LIST_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota edge case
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

  const activeClassMeta = useMemo(
    () => getClassMetaByIdOrName(state.selectedClassId),
    [state.selectedClassId]
  );

  const activeSubjectDefs = useMemo(
    () => ALL_AWARD_SUBJECT_COLUMNS.filter((c) => state.activeSubjects.includes(c.key)),
    [state.activeSubjects]
  );

  const computedRows = useMemo(
    () =>
      state.rows.map((row) =>
        computeAwardListRowMetrics(
          row,
          state.activeSubjects,
          state.maxMarksBySubject,
          state.passMarks
        )
      ),
    [state.rows, state.activeSubjects, state.maxMarksBySubject, state.passMarks]
  );

  const positionHolders = useMemo(
    () => computeAwardListPositionHolders(computedRows),
    [computedRows]
  );

  const rankByRowId = useMemo(() => {
    const map = new Map<string, 1 | 2 | 3>();
    for (const ph of positionHolders) {
      if (ph.rowId) map.set(ph.rowId, ph.rank);
    }
    return map;
  }, [positionHolders]);

  const buildSnapshotPayload = useCallback((): SavedAwardListSnapshot => {
    const rankLabelByRowId = new Map<string, string>();
    positionHolders.forEach((ph) => {
      if (ph.rowId) rankLabelByRowId.set(ph.rowId, `${ph.rank}`);
    });
    const validRows = computedRows.filter(
      (item) =>
        item.row.name.trim().length > 0 ||
        item.row.studentId ||
        item.obtainedMarks > 0
    );
    return {
      id: `awd-${activeClassMeta.id}-${state.semester}-${state.session}`.replace(/\s+/g, '_'),
      classId: activeClassMeta.id,
      className: activeClassMeta.displayName,
      semester: state.semester,
      session: state.session,
      examTitle: `${state.semester} Examination (${state.session})`,
      date: DateFormatter.todayIso(),
      passingPercent: 33,
      subjects: activeSubjectDefs.map((sub) => ({
        key: sub.key,
        label: sub.english,
        maxMarks: Number(state.maxMarksBySubject[sub.key] ?? sub.defaultMax),
      })),
      rows: validRows.map((item, idx) => {
        const marksObj: Record<string, number> = {};
        activeSubjectDefs.forEach((sub) => {
          const val = Number(item.row.marks[sub.key] ?? 0);
          marksObj[sub.english] = Number.isFinite(val) ? val : 0;
        });
        const pct = item.percentage;
        const grade =
          pct >= 85 ? 'A+' : pct >= 75 ? 'A' : pct >= 65 ? 'B' : pct >= 50 ? 'C' : pct >= 33 ? 'D' : 'F';
        return {
          studentId: item.row.studentId || item.row.id,
          admissionNo: item.row.admissionNo || String(idx + 1),
          rollNo: item.row.admissionNo || String(idx + 1),
          studentName: item.row.name || `Student ${idx + 1}`,
          fatherName: item.row.fatherName || '—',
          marks: marksObj,
          totalObtained: item.obtainedMarks,
          totalMax: item.totalMarks,
          percentage: item.percentage,
          grade,
          position: rankLabelByRowId.get(item.row.id) || '',
          passStatus: item.passed ? 'Pass' : 'Fail',
        };
      }),
      updatedAt: new Date().toISOString(),
    };
  }, [activeClassMeta, activeSubjectDefs, computedRows, positionHolders, state.maxMarksBySubject, state.semester, state.session]);

  useEffect(() => {
    const snap = buildSnapshotPayload();
    if (snap.rows.length > 0) {
      StorageService.saveAwardListSnapshot(snap);
    }
  }, [buildSnapshotPayload]);

  const handleSaveSnapshotManual = () => {
    const snap = buildSnapshotPayload();
    StorageService.saveAwardListSnapshot(snap);
    showToast(`Saved Award List (${snap.rows.length} students) — Ready for Report Card Import!`);
  };

  const toggleRowSelection = (rowId: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  const allSelected =
    computedRows.length > 0 && computedRows.every((r) => selectedRowIds.has(r.row.id));

  const toggleSelectAllRows = () => {
    if (allSelected) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(computedRows.map((r) => r.row.id)));
    }
  };

  const scaleFactor = useMemo(() => {
    if (!fitToWidth) return 1;
    return Math.max(0.28, Math.min(1.15, containerWidth / A4_LANDSCAPE_SHEET_WIDTH));
  }, [fitToWidth, containerWidth]);

  // Class button click: auto-populates all students of that class AND updates class subjects if desired
  const handleSelectClassAutoLoad = (classId: string) => {
    const clsMeta = getClassMetaByIdOrName(classId);
    const loadedRows = buildInitialRowsForClass(classId);
    const clsSubjects = getAwardSubjectsForClass(classId);
    setState((prev) => ({
      ...prev,
      selectedClassId: classId,
      activeSubjects: clsSubjects,
      rows: loadedRows,
    }));
    const count = StorageService.getActiveStudents().filter((s) => s.classId === classId).length;
    showToast(
      count > 0
        ? `Loaded ${count} students and ${clsSubjects.length} subjects for ${clsMeta.displayName}`
        : `Switched to ${clsMeta.displayName} (${clsSubjects.length} subjects). Add students manually below.`
    );
  };

  // Subject button: adds exact subjects belonging to the selected class (e.g. KG => 5 books)
  const handleApplyClassSubjects = () => {
    const clsSubjects = getAwardSubjectsForClass(state.selectedClassId);
    setState((prev) => ({
      ...prev,
      activeSubjects: clsSubjects,
    }));
    showToast(
      `Applied ${clsSubjects.length} official subjects for ${activeClassMeta.displayName}!`
    );
  };

  const handleToggleSingleSubject = (key: AwardSubjectKey) => {
    setState((prev) => {
      const exists = prev.activeSubjects.includes(key);
      if (exists && prev.activeSubjects.length <= 1) {
        return prev;
      }
      const nextSet = exists
        ? prev.activeSubjects.filter((k) => k !== key)
        : ALL_AWARD_SUBJECT_COLUMNS.map((c) => c.key).filter(
            (k) => k === key || prev.activeSubjects.includes(k)
          );
      return {
        ...prev,
        activeSubjects: nextSet,
      };
    });
  };

  const handleAddBlankStudentRow = () => {
    setState((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `al-extra-${Date.now()}`,
          admissionNo: '',
          name: '',
          fatherName: '',
          marks: {},
        },
      ],
    }));
  };

  const handleAddExistingStudentRow = (studentId: string) => {
    const st = allStudents.find((s) => s.id === studentId);
    if (!st) return;
    setState((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `al-pick-${st.id}-${Date.now()}`,
          studentId: st.id,
          admissionNo: st.admissionNo || st.rollNo || '',
          name: st.name,
          fatherName: st.fatherName,
          marks: {},
        },
      ],
    }));
    setShowPickExtraStudentModal(false);
    showToast(`Added ${st.name} to Award List`);
  };

  const handleDeleteRow = (rowId: string) => {
    setState((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== rowId),
    }));
  };

  const updateRowField = (
    rowId: string,
    field: 'admissionNo' | 'name' | 'fatherName',
    val: string
  ) => {
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: val } : r)),
    }));
  };

  const updateRowSubjectMark = (rowId: string, subKey: AwardSubjectKey, val: string) => {
    setState((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.id === rowId ? { ...r, marks: { ...r.marks, [subKey]: val } } : r
      ),
    }));
  };

  const buildAwardListPrintHtml = (
    rowsSubset: AwardListComputedRow[] = computedRows,
    orientation: 'landscape' | 'portrait' = 'landscape',
    pageIdx = 0,
    totalPages = 1
  ): string => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const logoUrl = OFFICIAL_LOGO_1_PATH.startsWith('http')
      ? OFFICIAL_LOGO_1_PATH
      : `${origin}${OFFICIAL_LOGO_1_PATH.startsWith('/') ? '' : '/'}${OFFICIAL_LOGO_1_PATH}`;
    const accentHex = activeClassMeta.hex;
    const isClass2 = accentHex.toUpperCase() === '#FFC000';
    const bannerTextHex = getReadableContrastTextColor(accentHex);
    const darkAccentHex = isClass2 ? '#92400E' : accentHex;
    const formattedToday = DateFormatter.todayFormatted();

    const subjectThs = activeSubjectDefs
      .map(
        (sub) => `
      <th style="border:1px solid #0f172a;padding:5px 3px;background:${accentHex};color:${bannerTextHex};text-align:center;font-size:10px;line-height:1.25;">
        <div style="font-family:'Jameel Noori Nastaleeq','Noto Nastaliq Urdu',serif;font-size:12px;font-weight:700;color:${bannerTextHex};">${escapeHtml(sub.urdu)}</div>
        <div style="font-size:9px;font-weight:800;color:${bannerTextHex};">${escapeHtml(sub.shortLabel)} (${Number(state.maxMarksBySubject[sub.key] ?? sub.defaultMax)})</div>
      </th>`
      )
      .join('');

    const rowsHtml = rowsSubset
      .map((item, idx) => {
        const globalIdx = computedRows.findIndex((r) => r.row.id === item.row.id);
        const sNo = globalIdx >= 0 ? globalIdx + 1 : idx + 1;
        const rank = rankByRowId.get(item.row.id);
        const hasContent =
          item.row.name.trim().length > 0 ||
          item.row.admissionNo.trim().length > 0 ||
          item.obtainedMarks > 0 ||
          Object.values(item.row.marks).some((v) => String(v ?? '').trim() !== '');
        const rowBg = rank
          ? AWARD_RANK_ROW_COLORS[rank]
          : !item.passed && hasContent
            ? AWARD_RANK_ROW_COLORS.fail
            : '';
        const rowTextColor = rowBg ? getReadableContrastTextColor(rowBg) : '';
        const rowStyleAttr = rowBg
          ? `style="background:${rowBg};color:${rowTextColor};"`
          : '';
        const spacerBg = rowBg ? rowBg : '#e2e8f0';
        const passFailCellStyle = rowBg
          ? `border:1px solid #334155;padding:4px;text-align:center;font-weight:900;font-size:10.5px;color:${rowTextColor};background:${rowBg};`
          : `border:1px solid #334155;padding:4px;text-align:center;font-weight:900;font-size:10.5px;color:${item.passed ? '#15803d' : '#b91c1c'};background:${item.passed ? '#dcfce7' : '#fee2e2'};`;
        const obtainedBg = rowBg ? rowBg : '#f8fafc';

        const subCells = activeSubjectDefs
          .map(
            (sub) => `
          <td style="border:1px solid #334155;padding:4px 3px;text-align:center;font-weight:700;font-size:11px;font-variant-numeric:tabular-nums;">
            ${escapeHtml(item.row.marks[sub.key] || '')}
          </td>`
          )
          .join('');

        return `
        <tr ${rowStyleAttr}>
          <td style="border:1px solid #334155;padding:4px;text-align:center;font-weight:700;font-size:11px;">${sNo}</td>
          <td style="border:1px solid #334155;padding:4px;text-align:center;font-weight:700;font-size:11px;">${escapeHtml(item.row.admissionNo)}</td>
          <td style="border:1px solid #334155;padding:4px 6px;text-align:left;font-weight:800;font-size:11px;">${escapeHtml(item.row.name)}</td>
          <td style="border:1px solid #334155;padding:4px 6px;text-align:left;font-weight:600;font-size:11px;">${escapeHtml(item.row.fatherName)}</td>
          <td style="border:1px solid #cbd5e1;background:${spacerBg};width:10px;padding:0;"></td>
          ${subCells}
          ${
            state.showPercentageCol
              ? `<td style="border:1px solid #334155;padding:4px;text-align:center;font-weight:800;font-size:11px;font-variant-numeric:tabular-nums;">${item.totalMarks > 0 ? `${item.percentage}%` : '—'}</td>`
              : ''
          }
          ${
            state.showPassFailCol
              ? `<td style="${passFailCellStyle}">${item.statusLabel}</td>`
              : ''
          }
          <td style="border:1px solid #334155;padding:4px;text-align:center;font-weight:800;font-size:11px;font-variant-numeric:tabular-nums;">${item.totalMarks}</td>
          <td style="border:1px solid #334155;padding:4px;text-align:center;font-weight:900;font-size:11px;background:${obtainedBg};font-variant-numeric:tabular-nums;">${item.obtainedMarks}</td>
        </tr>`;
      })
      .join('');

    const positionsHtml = positionHolders
      .map((ph) => {
        const phBg = AWARD_RANK_ROW_COLORS[ph.rank];
        const phText = getReadableContrastTextColor(phBg);
        return `
        <tr style="background:${phBg};color:${phText};">
          <td style="border:1px solid #0f172a;padding:4px 8px;font-weight:900;font-size:11px;background:${phBg};color:${phText};">${escapeHtml(ph.rankLabel)}</td>
          <td style="border:1px solid #0f172a;padding:4px 10px;font-weight:800;font-size:11px;background:${phBg};color:${phText};">${escapeHtml(ph.name)}</td>
          <td style="border:1px solid #0f172a;padding:4px 8px;text-align:center;font-weight:900;font-size:11px;background:${phBg};color:${phText};">${ph.obtainedMarks > 0 ? `${ph.obtainedMarks} / ${ph.totalMarks}` : '—'}</td>
        </tr>`;
      })
      .join('');

    const isLastPage = pageIdx === totalPages - 1;

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Award List - ${escapeHtml(activeClassMeta.displayName)} (${escapeHtml(state.semester)})</title>
<style>
  @page { size: A4 ${orientation}; margin: 6mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { margin: 0; padding: 0; background: #fff; font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; color: #0f172a; }
  .sheet { width: 100%; max-width: 100%; border: 3px solid ${accentHex}; padding: 12px 14px; background: #fff; }
  table { width: 100%; border-collapse: collapse; table-layout: auto; }
</style>
</head>
<body>
  <div class="sheet" data-standalone-doc="true">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:2.5px solid ${accentHex};padding-bottom:8px;margin-bottom:8px;">
      <img src="${logoUrl}" alt="GPS Logo" style="width:62px;height:62px;object-fit:contain;" />
      <div style="flex:1;text-align:center;">
        <div style="font-size:19px;font-weight:900;text-transform:uppercase;letter-spacing:0.4px;color:${darkAccentHex};">Government Primary School Chambai Kohat</div>
        <div style="display:inline-block;margin-top:4px;background:${accentHex};color:${bannerTextHex};padding:3px 14px;border-radius:6px;font-size:12px;font-weight:900;letter-spacing:0.6px;">
          AWARD LIST — ${escapeHtml(activeClassMeta.displayName)}
        </div>
      </div>
      <div style="text-align:right;font-size:11px;font-weight:800;color:#334155;">
        <div>EMIS: 16454</div>
        <div>Date: ${formattedToday}</div>
        <div>Pass Marks: ${state.passMarks}</div>
        ${totalPages > 1 ? `<div>Page ${pageIdx + 1} / ${totalPages}</div>` : ''}
      </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;background:${accentHex}14;border:1.5px solid ${accentHex};padding:6px 12px;border-radius:6px;margin-bottom:10px;font-size:12px;font-weight:800;">
      <div>Semester: <span style="color:#0f172a;font-weight:900;">${escapeHtml(state.semester)}</span></div>
      <div>Class: <span style="color:${darkAccentHex};font-weight:900;">${escapeHtml(activeClassMeta.displayName)}</span></div>
      <div>Session: <span style="color:#0f172a;font-weight:900;">${escapeHtml(state.session)}</span></div>
    </div>

    <table>
      <thead>
        <tr style="background:${accentHex};color:${bannerTextHex};">
          <th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:36px;background:${accentHex};color:${bannerTextHex};">S.No<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">نمبر شمار</span></th>
          <th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:58px;background:${accentHex};color:${bannerTextHex};">Adm No.<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">ایڈمیشن نمبر</span></th>
          <th style="border:1px solid #0f172a;padding:5px 6px;font-size:10px;text-align:left;min-width:110px;background:${accentHex};color:${bannerTextHex};">Name<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">نام</span></th>
          <th style="border:1px solid #0f172a;padding:5px 6px;font-size:10px;text-align:left;min-width:105px;background:${accentHex};color:${bannerTextHex};">Father Name<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">ولدیت</span></th>
          <th style="border:1px solid #0f172a;background:${accentHex};width:10px;padding:0;"></th>
          ${subjectThs}
          ${state.showPercentageCol ? `<th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:54px;background:${accentHex};color:${bannerTextHex};">%<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">پرسنٹیج</span></th>` : ''}
          ${state.showPassFailCol ? `<th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:60px;background:${accentHex};color:${bannerTextHex};">Pass/Fail<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">پاس/فیل</span></th>` : ''}
          <th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:58px;background:${accentHex};color:${bannerTextHex};">Total<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">ٹوٹل نمبر</span></th>
          <th style="border:1px solid #0f172a;padding:5px 4px;font-size:10px;width:66px;background:${accentHex};color:${bannerTextHex};">Obtained<br/><span style="font-family:'Jameel Noori Nastaleeq',serif;">حاصل کردہ</span></th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    ${
      isLastPage
        ? `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-top:16px;">
      <div style="min-width:300px;">
        <div style="font-size:11px;font-weight:900;text-transform:uppercase;margin-bottom:4px;color:${darkAccentHex};">Position Holders (پوزیشن ہولڈرز)</div>
        <table>
          <thead>
            <tr style="background:${accentHex};color:${bannerTextHex};font-size:10px;">
              <th style="border:1px solid #0f172a;padding:4px 8px;text-align:left;background:${accentHex};color:${bannerTextHex};">Position</th>
              <th style="border:1px solid #0f172a;padding:4px 10px;text-align:left;background:${accentHex};color:${bannerTextHex};">Student Name</th>
              <th style="border:1px solid #0f172a;padding:4px 8px;text-align:center;background:${accentHex};color:${bannerTextHex};">Marks</th>
            </tr>
          </thead>
          <tbody>${positionsHtml}</tbody>
        </table>
      </div>

      <div style="position:relative;overflow:visible;text-align:center;min-width:220px;padding-top:16px;padding-bottom:4px;">
        ${StickerVaultService.renderPlacedOverlaysHtml('award_list_psht')}
        <div style="border-bottom:2px solid #0f172a;height:42px;margin-bottom:6px;"></div>
        <div style="font-size:12px;font-weight:900;color:#0f172a;">Seal &amp; Sign of PSHT</div>
        <div style="font-size:11px;font-weight:800;color:#334155;">GPS Chambai Kohat · ${formattedToday}</div>
      </div>
    </div>`
        : ''
    }
  </div>
</body>
</html>`;
  };

  const getTargetRowsForExport = (scope: 'all' | 'selected' = exportScope): AwardListComputedRow[] => {
    if (scope === 'selected' && selectedRowIds.size > 0) {
      return computedRows.filter((r) => selectedRowIds.has(r.row.id));
    }
    return computedRows;
  };

  const buildPaginatedAwardListPagesHtml = (
    rowsToExport: AwardListComputedRow[],
    orientation: 'landscape' | 'portrait'
  ): string[] => {
    const perPage = orientation === 'portrait' ? 16 : 18;
    if (rowsToExport.length <= perPage) {
      return [buildAwardListPrintHtml(rowsToExport, orientation, 0, 1)];
    }
    const chunks: AwardListComputedRow[][] = [];
    for (let i = 0; i < rowsToExport.length; i += perPage) {
      chunks.push(rowsToExport.slice(i, i + perPage));
    }
    return chunks.map((chunk, idx) =>
      buildAwardListPrintHtml(chunk, orientation, idx, chunks.length)
    );
  };

  const buildAwardListOfficePayload = (
    rowsToExport: AwardListComputedRow[],
    orientation: 'landscape' | 'portrait',
    fileNameBase: string,
    subFolder: string,
    overwrite = true
  ): OfficeA4TablePayload => {
    const columns = [
      { key: 'sno', header: 'S.No', align: 'center' as const, widthChars: 7 },
      { key: 'adm', header: 'Adm #', align: 'center' as const, widthChars: 10 },
      { key: 'name', header: 'Student Name', align: 'left' as const, widthChars: 22 },
      { key: 'father', header: 'Father Name', align: 'left' as const, widthChars: 20 },
      ...activeSubjectDefs.map((sub) => ({
        key: sub.key,
        header: `${sub.shortLabel} (${Number(state.maxMarksBySubject[sub.key] ?? sub.defaultMax)})`,
        align: 'center' as const,
        widthChars: 11,
      })),
      ...(state.showPercentageCol
        ? [{ key: 'pct', header: '%', align: 'center' as const, widthChars: 9 }]
        : []),
      ...(state.showPassFailCol
        ? [{ key: 'status', header: 'Status', align: 'center' as const, widthChars: 10 }]
        : []),
      { key: 'total', header: 'Total', align: 'center' as const, widthChars: 10 },
      { key: 'obt', header: 'Obtained', align: 'center' as const, widthChars: 11 },
      { key: 'pos', header: 'Pos', align: 'center' as const, widthChars: 9 },
    ];

    const officeRows: OfficeExportRow[] = rowsToExport.map((item, idx) => {
      const rank = rankByRowId.get(item.row.id);
      const hasContent =
        item.row.name.trim().length > 0 ||
        item.row.admissionNo.trim().length > 0 ||
        item.obtainedMarks > 0 ||
        Object.values(item.row.marks).some((v) => String(v ?? '').trim() !== '');
      const bgHex = rank
        ? AWARD_RANK_ROW_COLORS[rank]
        : !item.passed && hasContent
        ? AWARD_RANK_ROW_COLORS.fail
        : undefined;
      const textHex = bgHex
        ? getReadableContrastTextColor(bgHex) === '#FFFFFF'
          ? '#FFFFFF'
          : '#0F172A'
        : undefined;

      const cells: (string | number)[] = [
        idx + 1,
        item.row.admissionNo || '—',
        item.row.name || '—',
        item.row.fatherName || '—',
        ...activeSubjectDefs.map((sub) => {
          const raw = (item.row.marks[sub.key] || '').trim();
          const num = Number(raw);
          return raw !== '' && Number.isFinite(num) ? num : raw || 0;
        }),
        ...(state.showPercentageCol ? [`${item.percentage}%`] : []),
        ...(state.showPassFailCol ? [item.statusLabel] : []),
        item.totalMarks,
        item.obtainedMarks,
        rank ? (rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd') : '—',
      ];

      const cellStyles: OfficeExportRow['cellStyles'] = {};
      if (bgHex) {
        cells.forEach((_, cIdx) => {
          cellStyles[cIdx] = { bgHex, textHex, bold: true };
        });
      }
      return { cells, cellStyles };
    });

    positionHolders.forEach((ph) => {
      if (!ph.rowId) return;
      const phBg = AWARD_RANK_ROW_COLORS[ph.rank];
      const phTxt = getReadableContrastTextColor(phBg) === '#FFFFFF' ? '#FFFFFF' : '#0F172A';
      const summaryCells: (string | number)[] = columns.map((_, cIdx) => {
        if (cIdx === 0) return ph.rankLabel;
        if (cIdx === 2) return ph.name;
        if (cIdx === columns.length - 2) return `${ph.obtainedMarks} / ${ph.totalMarks}`;
        return '';
      });
      const cellStyles: OfficeExportRow['cellStyles'] = {};
      columns.forEach((_, cIdx) => {
        cellStyles[cIdx] = { bgHex: phBg, textHex: phTxt, bold: true };
      });
      officeRows.push({ cells: summaryCells, cellStyles, isTotalRow: true });
    });

    return {
      title: `AWARD LIST — ${activeClassMeta.displayName}`,
      subtitle: `${state.semester} · Session ${state.session}`,
      metaLines: [
        `Pass Marks: ${state.passMarks}`,
        `Date: ${DateFormatter.todayFormatted()}`,
        `Students: ${rowsToExport.length}`,
      ],
      columns,
      rows: officeRows,
      footerNote: `Prepared & Verified for GPS Chambai Kohat (EMIS: 16454) · Date: ${DateFormatter.todayFormatted()} · Seal & Sign of PSHT`,
      orientation,
      fileNameBase,
      subFolder,
      moduleName: 'Exam Award List',
      overwrite,
    };
  };

  const getAwardExportTarget = (
    fmt: 'pdf' | 'jpg' | 'xlsx' | 'docx',
    withTimestampSuffix = false
  ) => {
    const clsSlug = activeClassMeta.shortCode.replace(/[^a-z0-9]+/gi, '_');
    const semSlug = state.semester.replace(/\s+/g, '_');
    const sessSlug = state.session.replace(/[^a-z0-9]+/gi, '-');
    const suffix = withTimestampSuffix ? `_${Date.now().toString().slice(-5)}` : '';
    const fileNameBase = `GPS_Chambai_Award_List_${clsSlug}_${semSlug}_${sessSlug}${suffix}`;
    const folderMap = {
      pdf: 'GPS Chambai Kohat/Award Lists/PDF',
      jpg: 'GPS Chambai Kohat/Award Lists/Images',
      xlsx: 'GPS Chambai Kohat/Award Lists/Excel',
      docx: 'GPS Chambai Kohat/Award Lists/Word',
    };
    const ext = fmt === 'jpg' ? '.jpg' : `.${fmt}`;
    return {
      fileNameBase,
      fileName: `${fileNameBase}${ext}`,
      subFolder: folderMap[fmt],
    };
  };

  const executeUnifiedAwardExport = async (
    fmt: 'pdf' | 'jpg' | 'xlsx' | 'docx',
    orientation: 'landscape' | 'portrait',
    scope: 'all' | 'selected',
    overwriteConfirmed = false,
    useTimestampSuffix = false
  ) => {
    const rowsToExport = getTargetRowsForExport(scope);
    if (rowsToExport.length === 0) {
      showToast('No student rows selected to export.');
      return;
    }

    const target = getAwardExportTarget(fmt, useTimestampSuffix);
    if (!overwriteConfirmed && !useTimestampSuffix) {
      const exists = await StorageFolderService.checkFileExistsInFolder(
        target.subFolder,
        target.fileName
      );
      if (exists) {
        setOverwriteConfirm({ fileName: target.fileName, folderPath: target.subFolder });
        return;
      }
    }

    setOverwriteConfirm(null);
    setIsExporting(true);
    try {
      // Ensure latest Award List snapshot is saved too
      const snap = buildSnapshotPayload();
      if (snap.rows.length > 0) StorageService.saveAwardListSnapshot(snap);

      if (fmt === 'pdf') {
        const htmlPages = buildPaginatedAwardListPagesHtml(rowsToExport, orientation);
        await exportVisualHtmlPagesToPdf(
          `Award List — ${activeClassMeta.displayName}`,
          htmlPages,
          {
            orientation,
            includeHeader: false,
            customFileName: target.fileName,
            subFolder: target.subFolder,
            moduleName: 'Exam Award List',
            overwrite: true,
          }
        );
        showToast(`Exported ${htmlPages.length}-page PDF (${target.fileName}) to ${target.subFolder}`);
      } else if (fmt === 'jpg') {
        const htmlPages = buildPaginatedAwardListPagesHtml(rowsToExport, orientation);
        const pageDataUrls: { fileName: string; dataUrlOrBlob: string }[] = [];
        for (let i = 0; i < htmlPages.length; i++) {
          const canvas = await renderHtmlOrElementToVisualCanvas(htmlPages[i], orientation);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
          const jpgName =
            htmlPages.length > 1
              ? `${target.fileNameBase}_Page_${i + 1}.jpg`
              : target.fileName;
          saveFileToGpsChambaiFolder(
            jpgName,
            dataUrl,
            'image/jpeg',
            target.subFolder,
            'Exam Award List',
            true
          );
          pageDataUrls.push({ fileName: jpgName, dataUrlOrBlob: dataUrl });
        }
        if (pageDataUrls.length > 1) {
          await exportImagesZipBundle({
            entries: pageDataUrls,
            zipFileName: `${target.fileNameBase}_Pages.zip`,
            subFolder: target.subFolder,
            moduleName: 'Exam Award List',
            overwrite: true,
          });
        }
        showToast(
          pageDataUrls.length > 1
            ? `Exported ${pageDataUrls.length} Award List JPG pages + ZIP to ${target.subFolder}`
            : `Exported Award List JPG (${target.fileName}) to ${target.subFolder}`
        );
      } else {
        const officePayload = buildAwardListOfficePayload(
          rowsToExport,
          orientation,
          target.fileNameBase,
          target.subFolder,
          true
        );
        await exportA4TableBundle(fmt, officePayload);
        showToast(`Exported ${fmt.toUpperCase()} (${target.fileName}) to ${target.subFolder}`);
      }
      setShowExportModal(false);
    } catch {
      showToast(`Failed to export ${fmt.toUpperCase()}. Please try again.`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPreview = (
    rowsToPrint: AwardListComputedRow[] = computedRows,
    orientation: 'landscape' | 'portrait' = exportOrientation
  ) => {
    const pagesHtml = buildPaginatedAwardListPagesHtml(rowsToPrint, orientation);
    const combinedBody = pagesHtml
      .map((html, idx) => {
        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        const inner = bodyMatch ? bodyMatch[1] : html;
        return idx > 0 ? `<div style="page-break-before:always;">${inner}</div>` : inner;
      })
      .join('\n');
    printHtmlDocument(
      `Award_List_${activeClassMeta.shortCode}_${state.semester}`,
      combinedBody,
      orientation,
      false,
      'GPS Chambai Kohat/Award Lists/PDF'
    );
  };

  const handleExportPdf = async () => {
    await executeUnifiedAwardExport('pdf', exportOrientation, 'all', true);
  };

  const handleExportJpg = async () => {
    await executeUnifiedAwardExport('jpg', exportOrientation, 'all', true);
  };

  const isSelectedClass2 = activeClassMeta.hex.toUpperCase() === '#FFC000';

  useModuleBottomActions(
    'other_award_list',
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
        id: 'award_print',
        label: 'Preview / Print',
        labelUr: 'پرنٹ پروویو',
        icon: <Eye size={15} />,
        variant: 'secondary' as const,
        onClick: () => handlePrintPreview(),
      },
      {
        id: 'award_pdf',
        label: 'Export',
        labelUr: 'ایکسپورٹ',
        icon: <Download size={15} />,
        variant: 'primary' as const,
        onClick: () => setShowExportModal(true),
      },
      {
        id: 'award_save_snap',
        label: 'Save List',
        labelUr: 'محفوظ کریں',
        icon: <Save size={15} />,
        variant: 'success' as const,
        onClick: handleSaveSnapshotManual,
      },
    ],
    [onBack, state, lang, exportOrientation]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in" data-testid="exam-award-list-view">
      {/* Standalone Exam Module Header */}
      <div className="bg-gradient-to-r from-teal-700 to-emerald-800 text-white rounded-3xl p-4 shadow-lg gps-module-header">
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
              {lang === 'ur' ? 'ایوارڈ لسٹ (Award List)' : 'Award List'}
            </h2>
            <p className="text-[11px] text-white/90 font-semibold">
              {activeClassMeta.displayName} · {state.semester} · Session {state.session} · Pass ≥ {state.passMarks}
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

      {/* TOP TOOLBAR ABOVE AWARD LIST TABLE */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        {/* 1. Class Buttons in Exact Selected Colors (Auto-Populates Enrolled Students) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] font-black uppercase tracking-wide text-slate-600 dark:text-slate-300">
              1. Select Class (Auto-Load Students &amp; Subjects):
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 font-urdu">
              کلاس منتخب کریں (تمام بچے خودبخود ایڈ ہو جائیں گے)
            </span>
          </div>
          <div className="gps-class-row">
            {OFFICIAL_SIX_CLASSES.map((cls) => {
              const isSelected = state.selectedClassId === cls.id;
              const isYellow = cls.hex.toUpperCase() === '#FFC000';
              return (
                <button
                  key={cls.id}
                  type="button"
                  data-testid={`award-class-btn-${cls.id}`}
                  data-preserve-dark-text={isYellow ? 'true' : undefined}
                  onClick={() => handleSelectClassAutoLoad(cls.id)}
                  style={{
                    backgroundColor: cls.hex,
                    color: isYellow ? '#0F172A' : '#FFFFFF',
                    borderColor: isSelected ? '#0F172A' : cls.hex,
                  }}
                  className={`px-2 py-1 min-h-[32px] rounded-lg text-[10px] font-black transition-all border flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white' : 'opacity-90 hover:opacity-100'
                  }`}
                >
                  <span>{cls.shortCode}</span>
                  <span className="text-[9px] opacity-90 font-bold bg-black/15 px-1 rounded">
                    {allStudents.filter((s) => s.classId === cls.id).length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Configuration & Export Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          {/* Add Extra Student Row */}
          <button
            type="button"
            data-testid="award-add-student-btn"
            onClick={handleAddBlankStudentRow}
            className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
          >
            <Plus size={15} />
            <span>Add Student Row</span>
          </button>

          <button
            type="button"
            data-testid="award-pick-student-btn"
            onClick={() => setShowPickExtraStudentModal(true)}
            className="gps-btn gps-btn-sm bg-teal-600 hover:bg-teal-500 text-white border-teal-600"
          >
            <UserPlus size={15} />
            <span>Pick Extra Student</span>
          </button>

          {/* Subjects Button (Auto-Add Exact Class Books e.g. KG 5 books) */}
          <button
            type="button"
            data-testid="award-subjects-btn"
            onClick={() => {
              handleApplyClassSubjects();
              setShowSubjectPicker((v) => !v);
            }}
            className="gps-btn gps-btn-sm bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600"
          >
            <Award size={15} />
            <span>Subjects ({activeClassMeta.shortCode}: {getAwardSubjectsForClass(state.selectedClassId).length})</span>
          </button>

          {/* Pass / Fail Button + Threshold Input */}
          <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-xl px-2 py-1">
            <button
              type="button"
              data-testid="award-pass-fail-btn"
              onClick={() =>
                setState((prev) => ({ ...prev, showPassFailCol: !prev.showPassFailCol }))
              }
              className={`px-2 py-1 rounded-lg text-xs font-black transition-colors whitespace-nowrap ${
                state.showPassFailCol
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
              data-preserve-dark-text={state.showPassFailCol ? 'true' : undefined}
            >
              Pass / Fail ≥
            </button>
            <input
              type="number"
              min={0}
              max={900}
              aria-label="Pass marks threshold"
              data-testid="award-pass-marks-input"
              value={state.passMarks}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  passMarks: Math.max(0, Number(e.target.value) || 0),
                  showPassFailCol: true,
                }))
              }
              className="w-14 px-1.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-black text-center tabular-nums"
            />
          </div>

          {/* Percentage Button */}
          <button
            type="button"
            data-testid="award-percentage-btn"
            onClick={() =>
              setState((prev) => ({ ...prev, showPercentageCol: !prev.showPercentageCol }))
            }
            className={`gps-btn gps-btn-sm ${
              state.showPercentageCol
                ? 'bg-sky-600 hover:bg-sky-500 text-white border-sky-600'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Percent size={15} />
            <span>Percentage (%)</span>
          </button>

          {/* Fit to Width Toggle */}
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

          {/* Unified EXPORT Modal Trigger + Quick Actions */}
          <button
            type="button"
            data-testid="award-unified-export-btn"
            onClick={() => {
              setOverwriteConfirm(null);
              setShowExportModal(true);
            }}
            className="gps-btn gps-btn-sm bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white border-emerald-700 shadow-xs"
          >
            <Download size={15} />
            <span>EXPORT ({selectedRowIds.size > 0 ? `${selectedRowIds.size} Selected` : 'PDF / JPG / Excel / Word'})</span>
          </button>

          <button
            type="button"
            data-testid="award-print-preview-btn"
            onClick={() => handlePrintPreview()}
            className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
          >
            <Eye size={15} />
            <span>Print Preview</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            data-testid="award-export-pdf-btn"
            onClick={handleExportPdf}
            className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600 disabled:opacity-60"
          >
            <FileText size={15} />
            <span>PDF</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            data-testid="award-export-jpg-btn"
            onClick={handleExportJpg}
            className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white border-purple-600 disabled:opacity-60"
          >
            <ImageIcon size={15} />
            <span>JPG</span>
          </button>

          <button
            type="button"
            onClick={handleSaveSnapshotManual}
            data-testid="award-save-snapshot-btn"
            className="gps-btn gps-btn-sm bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700"
            title="Save snapshot for Report Card Upload Award List"
          >
            <Save size={14} />
            <span>Save Award List</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectClassAutoLoad(state.selectedClassId)}
            className="gps-btn gps-btn-sm bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
            title="Reload active students from database"
          >
            <RotateCcw size={14} />
            <span>Reload Class</span>
          </button>
        </div>

        {/* Collapsible Individual Subject Toggle Strip */}
        {showSubjectPicker && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-[11px] font-black text-slate-700 dark:text-slate-300">
                Customize Subject Columns ({activeSubjectDefs.length} selected):
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyClassSubjects}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700"
                >
                  Exact {activeClassMeta.shortCode} Books ({getAwardSubjectsForClass(state.selectedClassId).length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      activeSubjects: ALL_AWARD_SUBJECT_COLUMNS.map((c) => c.key),
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700"
                >
                  Show All 9 Books
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_AWARD_SUBJECT_COLUMNS.map((sub) => {
                const isOn = state.activeSubjects.includes(sub.key);
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => handleToggleSingleSubject(sub.key)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      isOn
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {sub.english} ({sub.urdu})
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* FIT-TO-WIDTH SHEET VIEWPORT */}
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
          {/* PRINTABLE WHITE PAPER SHEET — CLASS COLORED HEADINGS */}
          <div
            ref={sheetRef}
            data-preserve-light="true"
            style={{
              width: `${A4_LANDSCAPE_SHEET_WIDTH}px`,
              transform: `scale(${scaleFactor})`,
              transformOrigin: 'top left',
              borderColor: activeClassMeta.hex,
            }}
            className="bg-white text-slate-900 border-[3px] p-5 shadow-xl space-y-3"
          >
            {/* TOP OFFICIAL SCHOOL HEADER + LOGO */}
            <div
              style={{ borderColor: activeClassMeta.hex }}
              className="flex items-center justify-between gap-4 border-b-2 pb-3"
            >
              <div
                style={{ borderColor: activeClassMeta.hex }}
                className="w-20 h-20 rounded-2xl bg-slate-50 border p-1.5 flex items-center justify-center shrink-0"
              >
                <img
                  src={OFFICIAL_LOGO_1_PATH}
                  alt="GPS Chambai School Logo"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex-1 text-center space-y-1">
                <h2
                  style={{ color: isSelectedClass2 ? '#92400E' : activeClassMeta.hex }}
                  className="text-2xl font-black uppercase tracking-tight"
                >
                  Government Primary School Chambai Kohat
                </h2>
                <div className="text-sm font-bold text-slate-600 font-urdu">
                  گورنمنٹ پرائمری سکول چمبئی کوہاٹ — ایوارڈ لسٹ رزلٹ شیٹ
                </div>
                <div className="pt-0.5">
                  <span
                    className="inline-block px-5 py-1 rounded-lg text-sm font-black uppercase tracking-wider"
                    style={{
                      backgroundColor: activeClassMeta.hex,
                      color: getReadableContrastTextColor(activeClassMeta.hex),
                    }}
                    data-preserve-dark-text={
                      getReadableContrastTextColor(activeClassMeta.hex) === '#000000'
                        ? 'true'
                        : undefined
                    }
                  >
                    AWARD LIST — {activeClassMeta.displayName}
                  </span>
                </div>
              </div>

              <div className="text-right text-xs font-black text-slate-700 shrink-0 space-y-0.5">
                <div>EMIS Code: 16454</div>
                <div>Date: {DateFormatter.todayFormatted()}</div>
                <div>Pass Marks: {state.passMarks}</div>
                <div>Students: {computedRows.length}</div>
              </div>
            </div>

            {/* BELOW SCHOOL NAME: LEFT SEMESTER | RIGHT SESSION */}
            <div
              style={{
                backgroundColor: `${activeClassMeta.hex}14`,
                borderColor: activeClassMeta.hex,
              }}
              className="flex items-center justify-between gap-4 border rounded-xl px-4 py-2 text-sm font-black text-slate-900"
            >
              <div className="flex items-center gap-2">
                <span>Semester (سمیسٹر):</span>
                <select
                  data-testid="award-semester-select"
                  value={state.semester}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      semester: e.target.value as '1st Semester' | '2nd Semester',
                    }))
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-400 bg-white text-slate-950 font-black text-xs"
                >
                  <option value="1st Semester">1st Semester (پہلا سمیسٹر)</option>
                  <option value="2nd Semester">2nd Semester (دوسرا سمیسٹر)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span>Session (سیشن):</span>
                <input
                  type="text"
                  data-testid="award-session-input"
                  value={state.session}
                  onChange={(e) => setState((prev) => ({ ...prev, session: e.target.value }))}
                  className="w-28 px-2.5 py-1 rounded-lg border border-slate-400 bg-white text-slate-950 font-black text-xs text-center tabular-nums"
                />
              </div>
            </div>

            {/* AWARD LIST TABLE */}
            <table className="w-full border-collapse border-2 border-slate-900 text-xs">
              <thead>
                {(() => {
                  const headBg = activeClassMeta.hex;
                  const headText = getReadableContrastTextColor(headBg);
                  const headPreserve = headText === '#000000' ? 'true' : undefined;
                  return (
                    <tr
                      style={{ backgroundColor: headBg, color: headText }}
                      data-preserve-dark-text={headPreserve}
                    >
                      <th
                        data-html2canvas-ignore="true"
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1 text-center w-8 print:hidden"
                        title="Select All Rows"
                      >
                        <input
                          type="checkbox"
                          aria-label="Select all award list rows"
                          checked={allSelected}
                          onChange={toggleSelectAllRows}
                          className="w-3.5 h-3.5 accent-slate-900 cursor-pointer"
                        />
                      </th>
                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1.5 text-center w-11"
                      >
                        <div>S.No</div>
                        <div className="font-urdu text-[11px]">نمبر شمار</div>
                      </th>
                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1.5 text-center w-16"
                      >
                        <div>Adm #</div>
                        <div className="font-urdu text-[11px]">ایڈمیشن نمبر</div>
                      </th>
                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-2 text-left min-w-[125px]"
                      >
                        <div>Name</div>
                        <div className="font-urdu text-[11px]">نام</div>
                      </th>
                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-2 text-left min-w-[115px]"
                      >
                        <div>Father Name</div>
                        <div className="font-urdu text-[11px]">ولدیت</div>
                      </th>

                      {/* VISUAL GAP / SPACER COLUMN BETWEEN STUDENT DETAILS AND SUBJECTS */}
                      <th
                        style={{ backgroundColor: headBg }}
                        className="border-y border-slate-900 w-3 p-0"
                        title="Spacer"
                        aria-label="Column Spacer"
                      />

                      {activeSubjectDefs.map((sub) => (
                        <th
                          key={sub.key}
                          style={{ backgroundColor: headBg, color: headText }}
                          data-preserve-dark-text={headPreserve}
                          className="border border-slate-900 py-1.5 px-1 text-center min-w-[60px]"
                        >
                          <div className="font-urdu text-xs font-black leading-tight">{sub.urdu}</div>
                          <div className="text-[10px] font-black">{sub.shortLabel}</div>
                          <div className="mt-0.5 flex items-center justify-center gap-0.5 text-[9px] font-bold">
                            <span>Max:</span>
                            <input
                              type="number"
                              min={10}
                              max={200}
                              aria-label={`${sub.english} max marks`}
                              value={state.maxMarksBySubject[sub.key] ?? sub.defaultMax}
                              onChange={(e) => {
                                const v = Math.max(1, Number(e.target.value) || 100);
                                setState((prev) => ({
                                  ...prev,
                                  maxMarksBySubject: { ...prev.maxMarksBySubject, [sub.key]: v },
                                }));
                              }}
                              data-preserve-dark-text="true"
                              className="w-10 text-center bg-white border border-slate-400 rounded px-0.5 py-0 font-black text-slate-900 tabular-nums"
                            />
                          </div>
                        </th>
                      ))}

                      {state.showPercentageCol && (
                        <th
                          style={{ backgroundColor: headBg, color: headText }}
                          data-preserve-dark-text={headPreserve}
                          className="border border-slate-900 py-2 px-1 text-center w-14"
                        >
                          <div>%</div>
                          <div className="font-urdu text-[11px]">پرسنٹیج</div>
                        </th>
                      )}

                      {state.showPassFailCol && (
                        <th
                          style={{ backgroundColor: headBg, color: headText }}
                          data-preserve-dark-text={headPreserve}
                          className="border border-slate-900 py-2 px-1 text-center w-16"
                        >
                          <div>Pass/Fail</div>
                          <div className="font-urdu text-[11px]">پاس/فیل</div>
                        </th>
                      )}

                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1 text-center w-14"
                      >
                        <div>Total</div>
                        <div className="font-urdu text-[11px]">ٹوٹل نمبر</div>
                      </th>

                      <th
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1 text-center w-16"
                      >
                        <div>Obtained</div>
                        <div className="font-urdu text-[11px]">حاصل کردہ</div>
                      </th>

                      <th
                        data-html2canvas-ignore="true"
                        style={{ backgroundColor: headBg, color: headText }}
                        data-preserve-dark-text={headPreserve}
                        className="border border-slate-900 py-2 px-1 text-center w-9 print:hidden"
                      >
                        Del
                      </th>
                    </tr>
                  );
                })()}
              </thead>

              <tbody>
                {computedRows.map((item, idx) => {
                  const rank = rankByRowId.get(item.row.id);
                  const hasContent =
                    item.row.name.trim().length > 0 ||
                    item.row.admissionNo.trim().length > 0 ||
                    item.obtainedMarks > 0 ||
                    Object.values(item.row.marks).some((v) => String(v ?? '').trim() !== '');
                  const rowBg = rank
                    ? AWARD_RANK_ROW_COLORS[rank]
                    : !item.passed && hasContent
                      ? AWARD_RANK_ROW_COLORS.fail
                      : undefined;
                  const rowTextColor = rowBg ? getReadableContrastTextColor(rowBg) : undefined;
                  const preserveDark = rowBg && rowTextColor === '#000000' ? 'true' : undefined;

                  return (
                    <tr
                      key={item.row.id}
                      data-testid={`award-row-${idx}`}
                      data-rank={rank ? String(rank) : !item.passed && hasContent ? 'fail' : 'normal'}
                      data-preserve-dark-text={preserveDark}
                      style={
                        rowBg
                          ? { backgroundColor: rowBg, color: rowTextColor }
                          : undefined
                      }
                      className={rowBg ? 'transition-colors' : 'hover:bg-slate-50/70'}
                    >
                      <td
                        data-html2canvas-ignore="true"
                        className="border border-slate-800 p-1 text-center print:hidden"
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select row ${idx + 1}`}
                          checked={selectedRowIds.has(item.row.id)}
                          onChange={() => toggleRowSelection(item.row.id)}
                          className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td
                        className="border border-slate-800 py-1 px-1 text-center font-black tabular-nums"
                        style={rowTextColor ? { color: rowTextColor } : undefined}
                        data-preserve-dark-text={preserveDark}
                      >
                        {idx + 1}
                      </td>
                      <td className="border border-slate-800 p-0.5 text-center">
                        <input
                          type="text"
                          value={item.row.admissionNo}
                          onChange={(e) =>
                            updateRowField(item.row.id, 'admissionNo', e.target.value)
                          }
                          style={rowTextColor ? { color: rowTextColor } : undefined}
                          data-preserve-dark-text={preserveDark}
                          className={`w-full text-center font-bold bg-transparent px-1 py-1 focus:outline-none tabular-nums ${
                            rowTextColor ? '' : 'text-slate-900 focus:bg-amber-50'
                          }`}
                        />
                      </td>
                      <td className="border border-slate-800 p-0.5">
                        <input
                          type="text"
                          value={item.row.name}
                          placeholder="Student Name"
                          onChange={(e) => updateRowField(item.row.id, 'name', e.target.value)}
                          style={rowTextColor ? { color: rowTextColor } : undefined}
                          data-preserve-dark-text={preserveDark}
                          className={`w-full font-black bg-transparent px-1.5 py-1 focus:outline-none ${
                            rowTextColor ? '' : 'text-slate-950 focus:bg-amber-50'
                          }`}
                        />
                      </td>
                      <td className="border border-slate-800 p-0.5">
                        <input
                          type="text"
                          value={item.row.fatherName}
                          placeholder="Father Name"
                          onChange={(e) =>
                            updateRowField(item.row.id, 'fatherName', e.target.value)
                          }
                          style={rowTextColor ? { color: rowTextColor } : undefined}
                          data-preserve-dark-text={preserveDark}
                          className={`w-full font-semibold bg-transparent px-1.5 py-1 focus:outline-none ${
                            rowTextColor ? '' : 'text-slate-800 focus:bg-amber-50'
                          }`}
                        />
                      </td>

                      {/* VISUAL GAP / SPACER CELL */}
                      <td
                        className={`border-y border-slate-400 w-3 p-0 ${
                          rowBg ? '' : 'bg-slate-200/80'
                        }`}
                        style={rowBg ? { backgroundColor: rowBg } : undefined}
                      />

                      {activeSubjectDefs.map((sub) => (
                        <td key={sub.key} className="border border-slate-800 p-0.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={state.maxMarksBySubject[sub.key] ?? sub.defaultMax}
                            value={item.row.marks[sub.key] ?? ''}
                            onChange={(e) =>
                              updateRowSubjectMark(item.row.id, sub.key, e.target.value)
                            }
                            aria-label={`${item.row.name || `Row ${idx + 1}`} ${sub.english}`}
                            style={rowTextColor ? { color: rowTextColor } : undefined}
                            data-preserve-dark-text={preserveDark}
                            className={`w-full text-center font-black bg-transparent px-0.5 py-1 focus:outline-none tabular-nums ${
                              rowTextColor ? '' : 'text-slate-950 focus:bg-sky-50'
                            }`}
                          />
                        </td>
                      ))}

                      {state.showPercentageCol && (
                        <td
                          style={rowTextColor ? { color: rowTextColor } : undefined}
                          data-preserve-dark-text={preserveDark}
                          className={`border border-slate-800 py-1 px-1 text-center font-black tabular-nums ${
                            rowBg ? '' : 'text-sky-900 bg-sky-50/60'
                          }`}
                        >
                          {item.totalMarks > 0 ? `${item.percentage}%` : '—'}
                        </td>
                      )}

                      {state.showPassFailCol && (
                        <td
                          data-testid={`award-row-status-${idx}`}
                          style={
                            rowBg
                              ? { backgroundColor: rowBg, color: rowTextColor }
                              : undefined
                          }
                          data-preserve-dark-text={preserveDark}
                          className={`border border-slate-800 py-1 px-1 text-center font-black ${
                            rowBg
                              ? ''
                              : item.passed
                                ? 'text-emerald-800 bg-emerald-50'
                                : 'text-rose-800 bg-rose-50'
                          }`}
                        >
                          {item.statusLabel}
                        </td>
                      )}

                      <td
                        style={rowTextColor ? { color: rowTextColor } : undefined}
                        data-preserve-dark-text={preserveDark}
                        className={`border border-slate-800 py-1 px-1 text-center font-bold tabular-nums ${
                          rowTextColor ? '' : 'text-slate-700'
                        }`}
                      >
                        {item.totalMarks}
                      </td>

                      <td
                        data-testid={`award-row-obtained-${idx}`}
                        style={
                          rowBg
                            ? { backgroundColor: rowBg, color: rowTextColor }
                            : undefined
                        }
                        data-preserve-dark-text={preserveDark}
                        className={`border border-slate-800 py-1 px-1 text-center font-black tabular-nums ${
                          rowBg ? '' : 'text-slate-950 bg-slate-100'
                        }`}
                      >
                        {item.obtainedMarks}
                      </td>

                      <td
                        data-html2canvas-ignore="true"
                        className="border border-slate-800 p-0.5 text-center print:hidden"
                      >
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(item.row.id)}
                          style={rowTextColor ? { color: rowTextColor } : undefined}
                          className={`p-1 hover:bg-white/30 rounded ${rowTextColor ? '' : 'text-rose-700'}`}
                          title="Remove row"
                          aria-label="Remove student row"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* FOOTER: POSITION HOLDERS (LEFT) & SEAL & SIGN OF PSHT (RIGHT) */}
            <div className="flex items-end justify-between gap-6 pt-3">
              {/* Left: 1st, 2nd, 3rd Position Holders */}
              <div className="min-w-[340px]">
                <div
                  style={{ color: isSelectedClass2 ? '#92400E' : activeClassMeta.hex }}
                  className="text-xs font-black uppercase tracking-wide mb-1"
                >
                  Position Holders (پوزیشن ہولڈرز)
                </div>
                <table className="w-full border-collapse border border-slate-900 text-xs">
                  <thead>
                    <tr
                      style={{
                        backgroundColor: activeClassMeta.hex,
                        color: getReadableContrastTextColor(activeClassMeta.hex),
                      }}
                      data-preserve-dark-text={
                        getReadableContrastTextColor(activeClassMeta.hex) === '#000000'
                          ? 'true'
                          : undefined
                      }
                    >
                      <th className="border border-slate-900 py-1 px-2 text-left">Position</th>
                      <th className="border border-slate-900 py-1 px-3 text-left">Student Name</th>
                      <th className="border border-slate-900 py-1 px-2 text-center">Obtained Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positionHolders.map((ph) => {
                      const phBg = AWARD_RANK_ROW_COLORS[ph.rank];
                      const phText = getReadableContrastTextColor(phBg);
                      const phPreserve = phText === '#000000' ? 'true' : undefined;
                      return (
                        <tr
                          key={ph.rank}
                          data-testid={`award-position-${ph.rank}`}
                          style={{ backgroundColor: phBg, color: phText }}
                          data-preserve-dark-text={phPreserve}
                        >
                          <td
                            className="border border-slate-800 py-1 px-2 font-black"
                            style={{ color: phText }}
                            data-preserve-dark-text={phPreserve}
                          >
                            {ph.rankLabel}
                          </td>
                          <td
                            className="border border-slate-800 py-1 px-3 font-black"
                            style={{ color: phText }}
                            data-preserve-dark-text={phPreserve}
                          >
                            {ph.name}
                          </td>
                          <td
                            className="border border-slate-800 py-1 px-2 text-center font-black tabular-nums"
                            style={{ color: phText }}
                            data-preserve-dark-text={phPreserve}
                          >
                            {ph.obtainedMarks > 0 ? `${ph.obtainedMarks} / ${ph.totalMarks}` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Right: Seal & Sign of PSHT / GPS Chambai Kohat (5s Long-Press Zone) */}
              <SignatureStampLongPressZone
                docKey="award_list_psht"
                label="PSHT / Head Teacher Stamp & Sign"
                className="text-center min-w-[230px] pb-1 pt-2 px-3 rounded-xl hover:bg-emerald-50/40 transition-colors"
              >
                <div className="border-b-2 border-slate-900 h-11 mb-1.5" />
                <div className="text-sm font-black text-slate-950">Seal &amp; Sign of PSHT</div>
                <div className="text-xs font-extrabold text-slate-700">GPS Chambai Kohat</div>
              </SignatureStampLongPressZone>
            </div>
          </div>
        </div>
      </div>

      {/* Pick Extra Enrolled Student Modal */}
      {showPickExtraStudentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-4 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-3 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Add Enrolled Student to Award List
              </h3>
              <button
                type="button"
                onClick={() => setShowPickExtraStudentModal(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="overflow-y-auto space-y-1.5 pr-1">
              {allStudents.map((st) => {
                const cls = getClassMetaByIdOrName(st.classId);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleAddExistingStudentRow(st.id)}
                    className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-black text-slate-900 dark:text-white">
                        {st.name} S/O {st.fatherName}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Adm #{st.admissionNo} · {cls.displayName}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-black">
                      + Add
                    </span>
                  </button>
                );
              })}
              {allStudents.length === 0 && (
                <div className="text-xs text-slate-500 py-6 text-center">
                  No enrolled students found. Use &quot;Add Student Row&quot; to enter manually.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified EXPORT Modal (PDF, JPG+ZIP, Excel .xlsx, Word .docx) */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Export Award List
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Saves directly into Downloads/GPS Chambai Kohat/Award Lists/
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOverwriteConfirm(null);
                  setShowExportModal(false);
                }}
                className="gps-btn-icon bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Close Export Modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Class / Semester / Session Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Class
                </label>
                <select
                  value={state.selectedClassId}
                  onChange={(e) => handleSelectClassAutoLoad(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  {OFFICIAL_SIX_CLASSES.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Examination
                </label>
                <select
                  value={state.semester}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      semester: e.target.value as '1st Semester' | '2nd Semester',
                    }))
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="1st Semester">1st Semester</option>
                  <option value="2nd Semester">2nd Semester</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Session
                </label>
                <input
                  type="text"
                  value={state.session}
                  onChange={(e) => setState((prev) => ({ ...prev, session: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Format Grid */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase text-slate-600 dark:text-slate-300">
                1. Export Format
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'pdf' as const, label: 'PDF', sub: 'Multi-Page A4', color: 'bg-rose-600 text-white' },
                  { id: 'jpg' as const, label: 'JPG', sub: 'Image + ZIP', color: 'bg-purple-600 text-white' },
                  { id: 'xlsx' as const, label: 'EXCEL', sub: 'Real .xlsx', color: 'bg-emerald-600 text-white' },
                  { id: 'docx' as const, label: 'WORD', sub: 'Real .docx', color: 'bg-blue-600 text-white' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`award-export-format-${opt.id}`}
                    onClick={() => {
                      setOverwriteConfirm(null);
                      setExportFormat(opt.id);
                    }}
                    className={`p-2.5 rounded-2xl border-2 text-left transition-all ${
                      exportFormat === opt.id
                        ? `${opt.color} border-slate-900 dark:border-white shadow-sm`
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-black">{opt.label}</div>
                    <div className="text-[10px] opacity-90 font-semibold">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Orientation & Scope */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-black uppercase text-slate-600 dark:text-slate-300">
                  2. Page Orientation
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['landscape', 'portrait'] as const).map((ori) => (
                    <button
                      key={ori}
                      type="button"
                      onClick={() => setExportOrientation(ori)}
                      className={`py-2 px-3 rounded-xl text-xs font-black border capitalize ${
                        exportOrientation === ori
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {ori}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-black uppercase text-slate-600 dark:text-slate-300">
                  3. Rows Scope
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExportScope('all')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border ${
                      exportScope === 'all'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Export All ({computedRows.length})
                  </button>
                  <button
                    type="button"
                    disabled={selectedRowIds.size === 0}
                    onClick={() => setExportScope('selected')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border disabled:opacity-50 ${
                      exportScope === 'selected'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Selected ({selectedRowIds.size})
                  </button>
                </div>
              </div>
            </div>

            {overwriteConfirm && (
              <div className="bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-400 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                  File already exists: {overwriteConfirm.fileName}
                </div>
                <div className="text-[11px] text-amber-800 dark:text-amber-300">
                  Folder: {overwriteConfirm.folderPath} — Choose whether to replace it or save a timestamped copy.
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() =>
                      void executeUnifiedAwardExport(exportFormat, exportOrientation, exportScope, true, false)
                    }
                    className="gps-btn gps-btn-sm bg-amber-600 text-white border-amber-600"
                  >
                    Overwrite Existing
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() =>
                      void executeUnifiedAwardExport(exportFormat, exportOrientation, exportScope, true, true)
                    }
                    className="gps-btn gps-btn-sm bg-emerald-600 text-white border-emerald-600"
                  >
                    Save Timestamped Copy
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const rows = getTargetRowsForExport(exportScope);
                    handlePrintPreview(rows, exportOrientation);
                  }}
                  className="gps-btn gps-btn-sm bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white border-slate-300 dark:border-slate-700"
                >
                  <Eye size={15} />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const rows = getTargetRowsForExport(exportScope);
                    handlePrintPreview(rows, exportOrientation);
                  }}
                  className="gps-btn gps-btn-sm bg-slate-900 text-white border-slate-900"
                >
                  <Printer size={15} />
                  <span>Print</span>
                </button>
              </div>
              <button
                type="button"
                disabled={isExporting}
                data-testid="award-confirm-export-btn"
                onClick={() =>
                  void executeUnifiedAwardExport(exportFormat, exportOrientation, exportScope, false, false)
                }
                className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 disabled:opacity-60"
              >
                <Download size={15} />
                <span>
                  {isExporting
                    ? 'Exporting...'
                    : `Export ${exportFormat.toUpperCase()} (${exportScope === 'selected' && selectedRowIds.size > 0 ? selectedRowIds.size : computedRows.length} Rows)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
