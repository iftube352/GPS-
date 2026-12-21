import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdmissionCategoryCode,
  MonthlyNewAdmissionClassBlock,
  MonthlyNewAdmissionSheet,
  Student,
} from '../../types';
import { StorageService } from '../../services/storage';
import { OFFICIAL_SIX_CLASSES, getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  OfficeA4TablePayload,
  exportTableToRealDocx,
  exportTableToRealXlsx,
} from '../../services/officeExportService';
import {
  exportVisualHtmlToJpg,
  exportVisualHtmlToPdf,
  printHtmlDocument,
} from '../../services/printAndFileService';
import {
  ADMISSION_CLASS_OPTIONS,
  ENROLMENT_TYPE_OPTIONS,
  compareStudentsByNumericAdmissionAsc,
  getAdmissionClassDisplayName,
  getEnrolmentTypeDisplayLabel,
  normalizeEnrolmentType,
  resolveOfficialClassIdStrict,
} from '../../utils/studentAgeAndFormat';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { DateFormatter } from '../../utils/dateFormatter';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface MonthlyNewAdmissionModuleProps {
  lang: 'en' | 'ur';
}

export const MONTHLY_NEW_ADMISSION_FOCUS_CLASS_KEY =
  'gps_monthly_new_adm_focus_class_v1';

const DEFAULT_MONTH_LABELS = [
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
  'JAN',
  'FEB',
  'MAR',
];

function getDefaultMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const MonthlyNewAdmissionModule: React.FC<MonthlyNewAdmissionModuleProps> = ({
  lang,
}) => {
  const [monthKey, setMonthKey] = useState<string>(() => getDefaultMonthKey());
  const [sheet, setSheet] = useState<MonthlyNewAdmissionSheet>(() =>
    StorageService.getMonthlyNewAdmissionSheet(getDefaultMonthKey())
  );
  const [students, setStudents] = useState<Student[]>(() => StorageService.getActiveStudents());
  const [notice, setNotice] = useState<string | null>(null);
  const [focusedClassId, setFocusedClassId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Fit-to-Width default prevents mobile horizontal overflow trap
  const [fitToWidth, setFitToWidth] = useState<boolean>(true);

  // Dynamic Year / Month / Search filter for Monthly New Admission student list
  const [yearFilter, setYearFilter] = useState<string>(() => getDefaultMonthKey().slice(0, 4));
  const [recordMonthFilter, setRecordMonthFilter] = useState<string>('SELECTED_MONTH');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick Add / Edit Modal & Confirmed Delete for monthly student records
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isAddStudentModalOpen, setIsAddStudentModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editAdmNo, setEditAdmNo] = useState('');
  const [editAdmDate, setEditAdmDate] = useState('');
  const [editClassId, setEditClassId] = useState('c-kachi');
  const [editEnrolmentType, setEditEnrolmentType] = useState<AdmissionCategoryCode>('F');
  const [editError, setEditError] = useState<string | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  useOverlayBackHandler(
    Boolean(editingStudent) || isAddStudentModalOpen,
    () => {
      setEditingStudent(null);
      setIsAddStudentModalOpen(false);
    },
    'monthly_adm_edit'
  );

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  useEffect(() => {
    const consumeFocusIntent = () => {
      try {
        const raw = sessionStorage.getItem(MONTHLY_NEW_ADMISSION_FOCUS_CLASS_KEY);
        if (!raw) return;
        sessionStorage.removeItem(MONTHLY_NEW_ADMISSION_FOCUS_CLASS_KEY);
        const parsed = JSON.parse(raw);
        if (parsed?.classId) {
          setFocusedClassId(String(parsed.classId));
          const meta = getClassMetaByIdOrName(String(parsed.classId));
          showToast(`Showing Monthly New Admission — ${meta.displayName}`);
        }
      } catch {
        // ignore
      }
    };

    consumeFocusIntent();
    window.addEventListener('gps-monthly-admission-focus', consumeFocusIntent);
    return () => {
      window.removeEventListener('gps-monthly-admission-focus', consumeFocusIntent);
    };
  }, []);

  useEffect(() => {
    const reloadSheet = () => {
      setSheet(StorageService.getMonthlyNewAdmissionSheet(monthKey));
      setStudents(StorageService.getActiveStudents());
    };
    reloadSheet();
    window.addEventListener('gps-monthly-admission-updated', reloadSheet);
    window.addEventListener('gps-daily-enrollment-updated', reloadSheet);
    window.addEventListener('gps-students-updated', reloadSheet);
    return () => {
      window.removeEventListener('gps-monthly-admission-updated', reloadSheet);
      window.removeEventListener('gps-daily-enrollment-updated', reloadSheet);
      window.removeEventListener('gps-students-updated', reloadSheet);
    };
  }, [monthKey]);

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([
      String(new Date().getFullYear()),
      monthKey.slice(0, 4),
    ]);
    students.forEach((s) => {
      const m = /^(\d{4})-/.exec(String(s.admissionDate || '').trim());
      if (m) yrs.add(m[1]);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [students, monthKey]);

  const filteredMonthlyStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetMonth = monthKey.slice(5, 7);
    const list = students.filter((s) => {
      const admDate = String(s.admissionDate || '').trim();
      const ymMatch = /^(\d{4})-(\d{2})/.exec(admDate);
      if (yearFilter !== 'ALL') {
        if (!ymMatch || ymMatch[1] !== yearFilter) return false;
      }
      if (recordMonthFilter === 'SELECTED_MONTH') {
        if (!ymMatch || ymMatch[2] !== targetMonth || (yearFilter === 'ALL' ? false : ymMatch[1] !== yearFilter)) {
          if (yearFilter === 'ALL' && ymMatch && ymMatch[2] === targetMonth) {
            // matches month across all years
          } else if (!(ymMatch && ymMatch[1] === monthKey.slice(0, 4) && ymMatch[2] === targetMonth)) {
            return false;
          }
        }
      } else if (recordMonthFilter !== 'ALL') {
        if (!ymMatch || ymMatch[2] !== recordMonthFilter) return false;
      }

      if (focusedClassId) {
        const officialId = resolveOfficialClassIdStrict(s.classId || s.className) || s.classId;
        if (officialId !== focusedClassId) return false;
      }

      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        String(s.admissionNo || '').toLowerCase().includes(q) ||
        getAdmissionClassDisplayName(s.classId || s.className).toLowerCase().includes(q)
      );
    });
    return [...list].sort(compareStudentsByNumericAdmissionAsc);
  }, [students, yearFilter, recordMonthFilter, monthKey, focusedClassId, searchQuery]);

  const openAddModal = () => {
    setEditingStudent(null);
    setIsAddStudentModalOpen(true);
    setEditName('');
    setEditFatherName('');
    setEditAdmNo(StorageService.generateNextAdmissionNo());
    setEditAdmDate(`${monthKey}-01`);
    setEditClassId(focusedClassId || 'c-kachi');
    setEditEnrolmentType('F');
    setEditError(null);
  };

  const openEditModal = (st: Student) => {
    setIsAddStudentModalOpen(false);
    setEditingStudent(st);
    setEditName(st.name);
    setEditFatherName(st.fatherName);
    setEditAdmNo(st.admissionNo || '');
    setEditAdmDate(st.admissionDate || getDefaultMonthKey() + '-01');
    setEditClassId(resolveOfficialClassIdStrict(st.classId || st.className) || st.classId || 'c-kachi');
    setEditEnrolmentType(normalizeEnrolmentType(st.enrolmentType || st.admissionCategory));
    setEditError(null);
  };

  const handleSaveStudentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent && !isAddStudentModalOpen) return;
    const cleanName = editName.trim();
    const cleanAdm = editAdmNo.trim();
    if (!cleanName || !cleanAdm || !editAdmDate.trim()) {
      setEditError('Name, Admission No., and Admission Date are required.');
      return;
    }
    const duplicate = students.find(
      (s) =>
        (!editingStudent || s.id !== editingStudent.id) &&
        String(s.admissionNo || '').trim().toLowerCase() === cleanAdm.toLowerCase()
    );
    if (duplicate) {
      setEditError(`Admission No. "${cleanAdm}" already belongs to ${duplicate.name}.`);
      return;
    }

    const clsMeta = getClassMetaByIdOrName(editClassId);
    const permanentId = editingStudent ? editingStudent.id : `st-${Date.now()}`;
    const updated: Student = {
      ...(editingStudent || {}),
      id: permanentId,
      name: cleanName,
      fatherName: editFatherName.trim() || editingStudent?.fatherName || '—',
      admissionNo: cleanAdm,
      admissionDate: editAdmDate.trim(),
      dob: editingStudent?.dob || '',
      bFormNo: editingStudent?.bFormNo || '',
      classId: editClassId,
      className: clsMeta.displayName,
      section: editingStudent?.section || 'A',
      rollNo: editingStudent?.rollNo || StorageService.generateNextRollNo(editClassId),
      enrolmentType: editEnrolmentType,
      admissionCategory: editEnrolmentType,
      status: 'Active',
      isArchived: false,
      updatedAt: new Date().toISOString(),
    };
    StorageService.saveStudent(updated);
    if (!editingStudent) {
      StorageService.recordConfirmedFourDigitAdmissionNo(cleanAdm);
    }
    setStudents(StorageService.getActiveStudents());
    const newYm = updated.admissionDate.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(newYm) && newYm !== monthKey) {
      setMonthKey(newYm);
      setYearFilter(newYm.slice(0, 4));
      showToast(`Saved ${updated.name} & re-grouped into ${newYm}!`);
    } else {
      showToast(
        editingStudent
          ? `Updated monthly admission record for ${updated.name}.`
          : `Added admission record for ${updated.name} (#${updated.admissionNo}).`
      );
    }
    setEditingStudent(null);
    setIsAddStudentModalOpen(false);
  };

  const handleConfirmDeleteStudent = () => {
    if (!deletingStudent) return;
    StorageService.deleteStudent(deletingStudent.id);
    setStudents(StorageService.getActiveStudents());
    showToast(`Deleted admission record for ${deletingStudent.name}.`);
    setDeletingStudent(null);
  };

  const monthColumns = useMemo(
    () =>
      sheet.monthColumns && sheet.monthColumns.length === 12
        ? sheet.monthColumns
        : DEFAULT_MONTH_LABELS,
    [sheet.monthColumns]
  );

  const activeMonthIndex = Math.max(0, Math.min(11, sheet.activeMonthIndex ?? 8));
  const classBlocks: MonthlyNewAdmissionClassBlock[] = sheet.classBlocks || [];
  const registerEntryRow =
    sheet.registerEntryRow && sheet.registerEntryRow.length === 12
      ? sheet.registerEntryRow
      : Array(12).fill('');
  const dcmaVisitRow =
    sheet.dcmaVisitRow && sheet.dcmaVisitRow.length === 12
      ? sheet.dcmaVisitRow
      : Array(12).fill('');

  const persistSheet = (next: MonthlyNewAdmissionSheet) => {
    setSheet(next);
    StorageService.saveMonthlyNewAdmissionSheet(next);
  };

  const updateMetaField = <K extends keyof MonthlyNewAdmissionSheet>(
    field: K,
    val: MonthlyNewAdmissionSheet[K]
  ) => {
    persistSheet({ ...sheet, [field]: val });
  };

  const updateMonthHeader = (mIdx: number, val: string) => {
    const nextCols = [...monthColumns];
    nextCols[mIdx] = val;
    persistSheet({ ...sheet, monthColumns: nextCols });
  };

  const updateBlockClassLabel = (blockIdx: number, val: string) => {
    const nextBlocks = classBlocks.map((b, i) => {
      if (i !== blockIdx) return b;
      const upper = val.toUpperCase().trim();
      const matched =
        upper === 'N' || upper === 'PREP'
          ? OFFICIAL_SIX_CLASSES[0]
          : getClassMetaByIdOrName(val);
      return {
        ...b,
        classLabel: val,
        classId: matched.id,
        hexColor: matched.hex,
        textHex: matched.hex === '#FFC000' ? '#0F172A' : '#FFFFFF',
      };
    });
    persistSheet({ ...sheet, classBlocks: nextBlocks });
  };

  const updateCategoryLabel = (blockIdx: number, catIdx: number, val: string) => {
    const nextBlocks = classBlocks.map((b, bI) =>
      bI !== blockIdx
        ? b
        : {
            ...b,
            categories: b.categories.map((c, cI) =>
              cI !== catIdx ? c : { ...c, label: val }
            ),
          }
    );
    persistSheet({ ...sheet, classBlocks: nextBlocks });
  };

  const updateCellValue = (
    blockIdx: number,
    catIdx: number,
    mIdx: number,
    val: string
  ) => {
    const nextBlocks = classBlocks.map((b, bI) =>
      bI !== blockIdx
        ? b
        : {
            ...b,
            categories: b.categories.map((c, cI) => {
              if (cI !== catIdx) return c;
              const nextVals = [...c.monthValues];
              nextVals[mIdx] = val;
              return { ...c, monthValues: nextVals };
            }),
          }
    );
    persistSheet({ ...sheet, classBlocks: nextBlocks });
  };

  const updateFooterRow = (
    rowType: 'registerEntryRow' | 'dcmaVisitRow',
    mIdx: number,
    val: string
  ) => {
    const src = rowType === 'registerEntryRow' ? registerEntryRow : dcmaVisitRow;
    const next = [...src];
    next[mIdx] = val;
    persistSheet({ ...sheet, [rowType]: next });
  };

  const handleAddCategoryRow = (blockIdx: number) => {
    const nextBlocks = classBlocks.map((b, bI) =>
      bI !== blockIdx
        ? b
        : {
            ...b,
            categories: [
              ...b.categories,
              {
                id: `${b.id}-cat-${Date.now()}`,
                label: 'Custom Category',
                monthValues: Array(12).fill(''),
              },
            ],
          }
    );
    persistSheet({ ...sheet, classBlocks: nextBlocks });
  };

  const handleSyncFromStudents = () => {
    const students = StorageService.getActiveStudents();
    const mIdx = activeMonthIndex;
    const nextBlocks = classBlocks.map((blk) => {
      const lbl = blk.classLabel.toUpperCase().trim();
      const targetClassId =
        lbl === 'N' || lbl === 'PREP' ? 'c-kachi' : blk.classId;
      const monthStudents = students.filter((s) => {
        const stCls = getClassMetaByIdOrName(s.classId).id;
        return stCls === targetClassId && (s.admissionDate || '').startsWith(monthKey);
      });
      if (monthStudents.length === 0) return blk;
      const nextCats = blk.categories.map((cat) => {
        const lower = cat.label.toLowerCase();
        let count = 0;
        monthStudents.forEach((s) => {
          const code = normalizeEnrolmentType(s.enrolmentType || s.admissionCategory);
          if (lower.includes('fresh') && code === 'F') count++;
          else if ((lower.includes('private') || lower.includes('non-ese')) && code === 'P') count++;
          else if ((lower.includes('govt') || lower.includes('esed')) && code === 'G') count++;
          else if ((lower.includes('dropout') || lower.includes('re-admit')) && code === 'D') count++;
        });
        // Divide Kachi evenly between N and PREP if syncing both
        const finalCount =
          lbl === 'N' ? Math.ceil(count / 2) : lbl === 'PREP' ? Math.floor(count / 2) : count;
        const nextVals = [...cat.monthValues];
        nextVals[mIdx] = finalCount > 0 ? String(finalCount) : nextVals[mIdx];
        return { ...cat, monthValues: nextVals };
      });
      return { ...blk, categories: nextCats };
    });
    persistSheet({ ...sheet, classBlocks: nextBlocks });
    showToast(`Synced live admissions for ${monthColumns[mIdx]} (${monthKey}) to Dashboard!`);
  };

  // Live summary of active month for Dashboard Card 4
  const activeMonthTotals = useMemo(() => {
    const out = { kg: 0, '1st': 0, '2nd': 0, '3rd': 0, '4th': 0, '5th': 0, total: 0 };
    classBlocks.forEach((blk) => {
      const lbl = blk.classLabel.toUpperCase().trim();
      const metaId =
        lbl === 'N' || lbl === 'PREP' || lbl.includes('KG') || lbl.includes('KACHI')
          ? 'c-kachi'
          : getClassMetaByIdOrName(blk.classId || blk.classLabel).id;
      const sum = blk.categories.reduce((acc, cat) => {
        const n = parseFloat(String(cat.monthValues[activeMonthIndex] ?? '').trim());
        return acc + (Number.isFinite(n) ? Math.max(0, n) : 0);
      }, 0);
      if (metaId === 'c-kachi') out.kg += sum;
      else if (metaId === 'c-1') out['1st'] += sum;
      else if (metaId === 'c-2') out['2nd'] += sum;
      else if (metaId === 'c-3') out['3rd'] += sum;
      else if (metaId === 'c-4') out['4th'] += sum;
      else if (metaId === 'c-5') out['5th'] += sum;
      out.total += sum;
    });
    return out;
  }, [classBlocks, activeMonthIndex]);

  // Exact A4 Printable HTML matching Reference Image 1 with colored CLASS cells and rowSpan
  const buildReferenceA4Html = (): string => {
    const monthHeadersHtml = monthColumns
      .map(
        (m, idx) =>
          `<th style="border:1.5px solid #0f172a;padding:4px 3px;font-size:10px;font-weight:900;background:${
            idx === activeMonthIndex ? '#dcfce7' : '#f8fafc'
          };color:#0f172a;text-align:center;">${escapeHtml(m)}</th>`
      )
      .join('');

    const blockRowsHtml = classBlocks
      .map((blk) =>
        blk.categories
          .map((cat, cIdx) => {
            const classCell =
              cIdx === 0
                ? `<td rowspan="${blk.categories.length}" style="border:1.5px solid #0f172a;background:${blk.hexColor};color:${blk.textHex};font-size:15px;font-weight:900;text-align:center;vertical-align:middle;width:54px;padding:4px;">${escapeHtml(
                    blk.classLabel
                  )}</td>`
                : '';
            const monthCells = monthColumns
              .map((_, mIdx) => {
                const v = cat.monthValues[mIdx] || '';
                return `<td style="border:1px solid #334155;padding:3px 2px;font-size:10.5px;font-weight:800;text-align:center;color:#0f172a;min-width:26px;">${escapeHtml(
                  v
                )}</td>`;
              })
              .join('');
            return `<tr>
              ${classCell}
              <td style="border:1px solid #334155;padding:3px 6px;font-size:9.5px;font-weight:700;text-align:left;color:#0f172a;white-space:nowrap;">${escapeHtml(
                cat.label
              )}</td>
              ${monthCells}
            </tr>`;
          })
          .join('')
      )
      .join('');

    const footerRowHtml = (title: string, vals: string[]) => `
      <tr>
        <td colspan="2" style="border:1.5px solid #0f172a;padding:5px 6px;font-size:9.5px;font-weight:900;color:#0f172a;text-align:left;background:#f8fafc;">${escapeHtml(
          title
        )}</td>
        ${vals
          .map(
            (v) =>
              `<td style="border:1px solid #334155;padding:4px 2px;font-size:9.5px;font-weight:700;text-align:center;color:#0f172a;">${escapeHtml(
                v
              )}</td>`
          )
          .join('')}
      </tr>
    `;

    return `<div data-standalone-doc="true" style="width:100%;max-width:780px;margin:0 auto;padding:12px 14px;background:#ffffff;color:#0f172a;font-family:'Plus Jakarta Sans','Segoe UI',sans-serif;box-sizing:border-box;">
      <div style="border:2px solid #0f172a;padding:8px 12px;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <img src="/assets/aistudio/20260903_200547_79893d25.png" alt="GPS Crest" style="width:52px;height:52px;object-fit:contain;" />
        <div style="flex:1;text-align:center;">
          <div style="font-size:17px;font-weight:900;letter-spacing:0.02em;color:#0f172a;">${escapeHtml(
            sheet.headerTitle || 'NEW ADMISSION SESSION 2026-27'
          )}</div>
          <div style="display:flex;justify-content:space-around;font-size:11px;font-weight:700;margin-top:4px;">
            <span>EMIS Code: <strong>${escapeHtml(sheet.emisCode)}</strong></span>
            <span>School Name: <strong>${escapeHtml(sheet.schoolName)}</strong></span>
          </div>
        </div>
        <img src="/assets/aistudio/kpema_official_logo.svg" alt="KPEMA Official Logo" style="width:58px;height:58px;object-fit:contain;background:transparent;" />
      </div>

      <table style="width:100%;border-collapse:collapse;border:2px solid #0f172a;">
        <thead>
          <tr>
            <th rowspan="2" style="border:1.5px solid #0f172a;padding:5px;font-size:11px;font-weight:900;background:#f1f5f9;color:#0f172a;">CLASS</th>
            <th rowspan="2" style="border:1.5px solid #0f172a;padding:5px;font-size:11px;font-weight:900;background:#f1f5f9;color:#0f172a;">CATEGORY</th>
            <th colspan="12" style="border:1.5px solid #0f172a;padding:4px;font-size:11px;font-weight:900;background:#f1f5f9;color:#0f172a;text-align:center;">MONTH</th>
          </tr>
          <tr>
            ${monthHeadersHtml}
          </tr>
        </thead>
        <tbody>
          ${blockRowsHtml}
          ${footerRowHtml(
            'List entry in Admission/Withdrawal Register (Admission No and Date)',
            registerEntryRow
          )}
          ${footerRowHtml('DCMA Visit Date', dcmaVisitRow)}
        </tbody>
      </table>
    </div>`;
  };

  const buildOfficePayload = (): OfficeA4TablePayload => ({
    title: sheet.headerTitle || `NEW ADMISSION SESSION ${sheet.academicSession}`,
    subtitle: `EMIS Code: ${sheet.emisCode}  |  School Name: ${sheet.schoolName}`,
    metaLines: [`Active Dashboard Month: ${monthColumns[activeMonthIndex]} (${monthKey})`],
    orientation: 'portrait',
    fileNameBase: `Monthly_New_Admission_${monthKey}`,
    subFolder: 'GPS Chambai Kohat/Admission/Admission Reports',
    moduleName: 'Monthly New Admission',
    footerNote: `Incharge: ${sheet.inchargeName}  |  Headmaster: ${sheet.headmasterName}`,
    columns: [
      { key: 'class', header: 'CLASS', align: 'center', widthChars: 10 },
      { key: 'category', header: 'CATEGORY', align: 'left', widthChars: 34 },
      ...monthColumns.map((m, idx) => ({
        key: `m_${idx}`,
        header: m,
        align: 'center' as const,
        widthChars: 7,
      })),
    ],
    rows: [
      ...classBlocks.flatMap((blk) =>
        blk.categories.map((cat) => ({
          cells: [blk.classLabel, cat.label, ...cat.monthValues.slice(0, 12)],
          cellStyles: {
            0: { bgHex: blk.hexColor, textHex: blk.textHex, bold: true },
          },
        }))
      ),
      {
        cells: [
          'REGISTER',
          'List entry in Admission/Withdrawal Register (Adm No & Date)',
          ...registerEntryRow.slice(0, 12),
        ],
        isTotalRow: true,
      },
      {
        cells: ['DCMA', 'DCMA Visit Date', ...dcmaVisitRow.slice(0, 12)],
        isTotalRow: true,
      },
    ],
  });

  const handleExport = async (format: 'print' | 'pdf' | 'docx' | 'jpg' | 'xlsx') => {
    const html = buildReferenceA4Html();
    if (format === 'print') {
      printHtmlDocument(
        `Monthly New Admission (${sheet.academicSession})`,
        html,
        'portrait',
        false,
        'Admission/Admission Reports'
      );
      return;
    }

    setIsExporting(true);
    try {
      let res;
      if (format === 'pdf') {
        res = await exportVisualHtmlToPdf(
          sheet.headerTitle || 'NEW ADMISSION SESSION 2026-27',
          html,
          {
            orientation: 'portrait',
            includeHeader: false,
            customFileName: `Monthly_New_Admission_${monthKey}.pdf`,
            subFolder: 'GPS Chambai Kohat/Admission/Admission Reports',
            moduleName: 'Monthly New Admission',
          }
        );
      } else if (format === 'jpg') {
        res = await exportVisualHtmlToJpg(
          sheet.headerTitle || 'NEW ADMISSION SESSION 2026-27',
          html,
          {
            orientation: 'portrait',
            includeHeader: false,
            customFileName: `Monthly_New_Admission_${monthKey}.jpg`,
            subFolder: 'GPS Chambai Kohat/Admission/Admission Reports',
            moduleName: 'Monthly New Admission',
          }
        );
      } else if (format === 'docx') {
        res = await exportTableToRealDocx(buildOfficePayload());
      } else {
        res = await exportTableToRealXlsx(buildOfficePayload());
      }
      showToast(`Exported A4 ${format.toUpperCase()} to Admission/Admission Reports (${res.fileName})`);
    } catch {
      showToast(`Could not export A4 ${format.toUpperCase()}. Please try again.`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-3 w-full max-w-full overflow-x-hidden">
      {/* Top Controls & Dashboard Sync Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {lang === 'ur' ? 'ماہانہ نیا داخلہ شیٹ' : 'Monthly New Admission Sheet'}
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              All cells editable • Auto-synced with Daily Enrollment &amp; Dashboard
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <span>Active Month:</span>
              <select
                value={activeMonthIndex}
                onChange={(e) =>
                  updateMetaField('activeMonthIndex', Number(e.target.value))
                }
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-black text-emerald-700 dark:text-emerald-300 min-h-[38px]"
              >
                {monthColumns.map((m, idx) => (
                  <option key={idx} value={idx}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold min-h-[38px]"
            />

            <button
              type="button"
              onClick={handleSyncFromStudents}
              className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <RefreshCw size={14} />
              <span>Sync Students</span>
            </button>
          </div>
        </div>

        {/* Live Dashboard Link Strip — Compact Single Line */}
        <div className="gps-class-row pt-1">
          {[
            { id: 'total', label: `All (${monthColumns[activeMonthIndex]})`, val: activeMonthTotals.total, hex: '#000000', text: '#FFFFFF' },
            { id: 'c-kachi', label: 'KG', val: activeMonthTotals.kg, hex: '#00B050', text: '#FFFFFF' },
            { id: 'c-1', label: '1st', val: activeMonthTotals['1st'], hex: '#00B0F0', text: '#FFFFFF' },
            { id: 'c-2', label: '2nd', val: activeMonthTotals['2nd'], hex: '#FFC000', text: '#0F172A' },
            { id: 'c-3', label: '3rd', val: activeMonthTotals['3rd'], hex: '#FF3399', text: '#FFFFFF' },
            { id: 'c-4', label: '4th', val: activeMonthTotals['4th'], hex: '#CC00CC', text: '#FFFFFF' },
            { id: 'c-5', label: '5th', val: activeMonthTotals['5th'], hex: '#FF0000', text: '#FFFFFF' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setFocusedClassId(item.id === 'total' ? null : item.id)}
              style={{ backgroundColor: item.hex, color: item.text }}
              data-preserve-dark-text={item.text === '#0F172A' ? 'true' : undefined}
              className={`rounded-lg px-2 py-1 min-h-[34px] text-center shadow-2xs cursor-pointer transition-transform active:scale-95 shrink-0 flex items-center justify-center gap-1 whitespace-nowrap ${
                (item.id === 'total' && focusedClassId === null) || focusedClassId === item.id
                  ? 'ring-2 ring-slate-950/60 ring-offset-1'
                  : 'opacity-90 hover:opacity-100'
              }`}
            >
              <span className="text-[10px] font-black">{item.label}</span>
              <span className="text-[10px] font-black tabular-nums bg-black/15 px-1 rounded">
                {item.val}
              </span>
            </button>
          ))}
        </div>

        {/* A4 Export Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('print')}
            className="gps-btn gps-btn-sm bg-slate-800 hover:bg-slate-900 text-white"
          >
            <Printer size={14} />
            <span>A4 Print</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('pdf')}
            className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-700 text-white"
          >
            <FileText size={14} />
            <span>PDF (A4)</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('docx')}
            className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download size={14} />
            <span>DOCX (A4)</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('jpg')}
            className="gps-btn gps-btn-sm bg-amber-500 hover:bg-amber-600 text-slate-950"
            data-preserve-dark-text="true"
          >
            <ImageIcon size={14} />
            <span>JPG (A4)</span>
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={() => handleExport('xlsx')}
            className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <FileSpreadsheet size={14} />
            <span>XLSX (A4)</span>
          </button>
        </div>

        {notice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 rounded-xl flex items-center gap-2 text-xs font-black">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* Exact Reference Image 1 Official Header + Table */}
      <div className="bg-white rounded-2xl border-2 border-slate-900 p-2.5 sm:p-4 shadow-md space-y-2.5">
        {/* Top Title Banner (Editable) */}
        <div className="border-2 border-slate-900 p-2 sm:p-3 flex items-center justify-between gap-2 bg-white">
          <img
            src="/assets/aistudio/20260903_200547_79893d25.png"
            alt="GPS Chambai Crest"
            className="w-11 h-11 sm:w-14 sm:h-14 object-contain shrink-0"
          />
          <div className="flex-1 min-w-0 text-center space-y-1">
            <input
              type="text"
              value={sheet.headerTitle ?? 'NEW ADMISSION SESSION 2026-27'}
              onChange={(e) => updateMetaField('headerTitle', e.target.value)}
              aria-label="Session Header Title"
              className="w-full text-center text-sm sm:text-lg font-black text-slate-950 bg-transparent border-b border-dashed border-slate-300 focus:border-emerald-600 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-800">
              <label className="flex items-center gap-1">
                <span>EMIS Code:</span>
                <input
                  type="text"
                  value={sheet.emisCode}
                  onChange={(e) => updateMetaField('emisCode', e.target.value)}
                  className="w-16 font-black text-slate-950 bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-center"
                />
              </label>
              <label className="flex items-center gap-1">
                <span>School Name:</span>
                <input
                  type="text"
                  value={sheet.schoolName}
                  onChange={(e) => updateMetaField('schoolName', e.target.value)}
                  className="w-40 sm:w-48 font-black text-slate-950 bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-center"
                />
              </label>
            </div>
          </div>
          <img
            src="/assets/aistudio/kpema_official_logo.svg"
            alt="KPEMA Official Logo"
            className="w-12 h-12 sm:w-16 sm:h-16 object-contain shrink-0 bg-transparent"
          />
        </div>

        {/* Fit-to-Width Default Sheet Matching Reference Image 1 (Optional Full-Width Toggle) */}
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="text-[10.5px] font-bold text-slate-500">
            {fitToWidth ? 'Fit-to-Width Mobile Preview' : 'Full-Size Editable Table'}
          </span>
          <button
            type="button"
            onClick={() => setFitToWidth((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
          >
            {fitToWidth ? <Maximize2 size={12} /> : <Minimize2 size={12} />}
            <span>{fitToWidth ? 'Expand Scroll' : 'Fit to Width'}</span>
          </button>
        </div>

        <div className={`w-full border-2 border-slate-900 overflow-y-auto max-h-[72vh] ${fitToWidth ? 'overflow-x-hidden' : 'overflow-x-auto'}`}>
          <table
            className={`w-full border-collapse ${
              fitToWidth
                ? 'table-fixed text-[8px] sm:text-[10.5px]'
                : 'min-w-[760px] text-[11px]'
            }`}
          >
            <thead>
              <tr className="bg-slate-100 text-slate-950 font-black">
                <th
                  rowSpan={2}
                  className={`border border-slate-900 p-1 text-center ${
                    fitToWidth ? 'w-[10%]' : 'w-[64px]'
                  }`}
                >
                  CLASS
                </th>
                <th
                  rowSpan={2}
                  className={`border border-slate-900 p-1 text-left ${
                    fitToWidth ? 'w-[30%]' : 'min-w-[215px]'
                  }`}
                >
                  CATEGORY
                </th>
                <th
                  colSpan={12}
                  className="border border-slate-900 p-1 text-center bg-slate-200 truncate"
                >
                  MONTH {fitToWidth ? '' : '(Click column header to highlight active month)'}
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-950 font-black">
                {monthColumns.map((m, mIdx) => {
                  const isActiveCol = mIdx === activeMonthIndex;
                  return (
                    <th
                      key={mIdx}
                      onClick={() => updateMetaField('activeMonthIndex', mIdx)}
                      className={`border border-slate-900 p-0.5 text-center cursor-pointer ${
                        fitToWidth ? '' : 'min-w-[44px]'
                      } ${isActiveCol ? 'bg-emerald-200 text-emerald-950' : ''}`}
                    >
                      <input
                        type="text"
                        value={m}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateMetaField('activeMonthIndex', mIdx);
                        }}
                        onChange={(e) => updateMonthHeader(mIdx, e.target.value)}
                        className={`w-full text-center font-black bg-transparent focus:outline-none uppercase ${
                          fitToWidth ? 'text-[7.5px] sm:text-[10px]' : 'text-[10.5px]'
                        }`}
                      />
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {classBlocks.map((blk, bIdx) => {
                const blkClassMetaId =
                  blk.classLabel.toUpperCase().trim() === 'N' ||
                  blk.classLabel.toUpperCase().trim() === 'PREP'
                    ? 'c-kachi'
                    : getClassMetaByIdOrName(blk.classId || blk.classLabel).id;
                const isFocusedBlk = focusedClassId !== null && blkClassMetaId === focusedClassId;
                return (
                <React.Fragment key={blk.id}>
                  {blk.categories.map((cat, cIdx) => (
                    <tr
                      key={cat.id}
                      className={
                        isFocusedBlk
                          ? 'bg-amber-50/90 ring-2 ring-inset ring-amber-400'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      {cIdx === 0 && (
                        <td
                          rowSpan={blk.categories.length}
                          style={{
                            backgroundColor: blk.hexColor,
                            color: blk.textHex,
                          }}
                          className="border border-slate-900 p-1 text-center align-middle relative group"
                        >
                          <input
                            type="text"
                            value={blk.classLabel}
                            onChange={(e) =>
                              updateBlockClassLabel(bIdx, e.target.value)
                            }
                            aria-label={`Class Name ${blk.classLabel}`}
                            data-preserve-dark-text={
                              blk.textHex === '#0F172A' ? 'true' : undefined
                            }
                            style={{ color: blk.textHex }}
                            className="w-14 text-center font-black text-sm sm:text-base bg-transparent focus:outline-none uppercase"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddCategoryRow(bIdx)}
                            title="Add Category Row"
                            className="mt-1 mx-auto w-5 h-5 rounded bg-black/20 hover:bg-black/35 text-current flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
                          >
                            <Plus size={11} />
                          </button>
                        </td>
                      )}
                      <td className="border border-slate-800 p-0.5">
                        <input
                          type="text"
                          value={cat.label}
                          onChange={(e) =>
                            updateCategoryLabel(bIdx, cIdx, e.target.value)
                          }
                          className="w-full px-1.5 py-1 text-[10.5px] font-bold text-slate-900 bg-transparent focus:bg-sky-50 focus:outline-none"
                        />
                      </td>
                      {monthColumns.map((_, mIdx) => {
                        const isActiveCol = mIdx === activeMonthIndex;
                        return (
                          <td
                            key={mIdx}
                            className={`border border-slate-800 p-0 ${
                              isActiveCol ? 'bg-emerald-50/70' : ''
                            }`}
                          >
                            <input
                              type="text"
                              inputMode="numeric"
                              value={cat.monthValues[mIdx] ?? ''}
                              onChange={(e) =>
                                updateCellValue(bIdx, cIdx, mIdx, e.target.value)
                              }
                              className="w-full h-8 px-1 text-center font-black text-slate-900 bg-transparent focus:bg-amber-50 focus:outline-none tabular-nums"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
                );
              })}

              {/* Reference Image 1 Footer Row 1 */}
              <tr className="bg-slate-50">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-2 py-1.5 font-black text-slate-900 text-[10.5px]"
                >
                  <div>List entry in Admission/Withdrawal Register</div>
                  <div className="font-bold text-slate-700">(Admission No and Date)</div>
                </td>
                {monthColumns.map((_, mIdx) => (
                  <td key={mIdx} className="border border-slate-900 p-0">
                    <input
                      type="text"
                      value={registerEntryRow[mIdx] ?? ''}
                      onChange={(e) =>
                        updateFooterRow('registerEntryRow', mIdx, e.target.value)
                      }
                      placeholder="—"
                      className="w-full h-9 px-1 text-center text-[10px] font-bold text-slate-900 bg-transparent focus:bg-sky-50 focus:outline-none"
                    />
                  </td>
                ))}
              </tr>

              {/* Reference Image 1 Footer Row 2 */}
              <tr className="bg-slate-50">
                <td
                  colSpan={2}
                  className="border border-slate-900 px-2 py-2 font-black text-slate-900 text-[10.5px]"
                >
                  DCMA Visit Date
                </td>
                {monthColumns.map((_, mIdx) => (
                  <td key={mIdx} className="border border-slate-900 p-0">
                    <input
                      type="text"
                      value={dcmaVisitRow[mIdx] ?? ''}
                      onChange={(e) =>
                        updateFooterRow('dcmaVisitRow', mIdx, e.target.value)
                      }
                      placeholder="—"
                      className="w-full h-9 px-1 text-center text-[10px] font-bold text-slate-900 bg-transparent focus:bg-sky-50 focus:outline-none"
                    />
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Year / Month Parsed Student Admissions Registry (Edit / Re-group / Confirmed Delete) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-200 dark:border-slate-700 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
              {lang === 'ur' ? 'ماہانہ داخلہ طلباء کی فہرست' : 'Admitted Students by Admission Date'}
            </h4>
            <p className="text-[10.5px] font-semibold text-slate-500">
              Parsed dynamically from Admission Date • Editing date re-groups student automatically
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openAddModal}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Admission</span>
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-black tabular-nums">
              {filteredMonthlyStudents.length} Students
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, father, Adm #..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by Admission Year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900"
          >
            <option value="ALL">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Year: {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Admission Month"
            value={recordMonthFilter}
            onChange={(e) => setRecordMonthFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900"
          >
            <option value="SELECTED_MONTH">Active Month ({monthKey})</option>
            <option value="ALL">All Months</option>
            <option value="01">January</option>
            <option value="02">February</option>
            <option value="03">March</option>
            <option value="04">April</option>
            <option value="05">May</option>
            <option value="06">June</option>
            <option value="07">July</option>
            <option value="08">August</option>
            <option value="09">September</option>
            <option value="10">October</option>
            <option value="11">November</option>
            <option value="12">December</option>
          </select>
        </div>

        {filteredMonthlyStudents.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs font-bold text-slate-500">
            No student admissions match the selected Year / Month / Search filters.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
            {filteredMonthlyStudents.map((st) => {
              const clsHex = getClassHexColor(st.classId || st.className);
              const clsLabel = getAdmissionClassDisplayName(st.classId || st.className);
              const darkText = clsHex.toUpperCase() === '#FFC000';
              return (
                <div
                  key={st.id}
                  className="p-2 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: clsHex, color: darkText ? '#0F172A' : '#FFFFFF' }}
                      className="px-2 py-1 rounded-lg text-[10.5px] font-black shrink-0"
                    >
                      {clsLabel}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        #{st.admissionNo} — {st.name}
                      </div>
                      <div className="text-[10.5px] font-semibold text-slate-500 truncate">
                        S/O {st.fatherName} • Adm: {DateFormatter.format(st.admissionDate)} • {getEnrolmentTypeDisplayLabel(st.enrolmentType || st.admissionCategory)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(st)}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 size={12} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingStudent(st)}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                      aria-label={`Delete ${st.name}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Quick Add / Edit Student Admission Modal */}
      {(editingStudent || isAddStudentModalOpen) && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3">
          <form
            onSubmit={handleSaveStudentEdit}
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 shadow-2xl border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-black text-slate-900">
                {editingStudent ? 'Edit Monthly Admission Record' : 'Add Monthly Admission Record'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setIsAddStudentModalOpen(false);
                }}
                className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {editError && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Adm No.</label>
                <input
                  type="text"
                  value={editAdmNo}
                  onChange={(e) => setEditAdmNo(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Admission Date</label>
                <FormattedDateInput
                  value={editAdmDate}
                  onChange={setEditAdmDate}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Student Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Father Name</label>
                <input
                  type="text"
                  value={editFatherName}
                  onChange={(e) => setEditFatherName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Class</label>
                <select
                  value={editClassId}
                  onChange={(e) => setEditClassId(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900 bg-white"
                >
                  {ADMISSION_CLASS_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-black text-slate-600 mb-0.5">Enrolment Type</label>
                <select
                  value={editEnrolmentType}
                  onChange={(e) => setEditEnrolmentType(e.target.value as AdmissionCategoryCode)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-900 bg-white"
                >
                  {ENROLMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.dropdownLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setIsAddStudentModalOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                {editingStudent ? 'Save Changes' : 'Save Admission'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingStudent)}
        title="Delete Monthly Admission Record?"
        message={
          deletingStudent
            ? `Remove ${deletingStudent.name} (#${deletingStudent.admissionNo}) from student admissions?`
            : ''
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        danger
        currentLang={lang}
        onConfirm={handleConfirmDeleteStudent}
        onClose={() => setDeletingStudent(null)}
      />
    </div>
  );
};
