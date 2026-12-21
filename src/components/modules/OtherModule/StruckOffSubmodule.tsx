import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Printer,
  Edit3,
  Trash2,
  UserMinus,
  UserCheck,
  UserX,
  X,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  UserPlus,
  CheckSquare,
  Square,
  BarChart3,
  AlertTriangle,
} from 'lucide-react';
import { Student, StruckOffRecord, StudentLifecycleStats } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  OFFICIAL_SIX_CLASSES,
  getClassMetaByIdOrName,
  getClassHexColor,
} from '../../../utils/classColors';
import {
  printHtmlDocument,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
} from '../../../services/printAndFileService';
import {
  OfficeA4TablePayload,
  exportA4TableBundle,
} from '../../../services/officeExportService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { DateFormatter } from '../../../utils/dateFormatter';
import { FormattedDateInput } from '../../common/FormattedDateInput';

interface SubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
}

function inferAcademicSession(isoDate?: string): string {
  const yr = parseInt((isoDate || DateFormatter.todayIso()).slice(0, 4), 10);
  if (!Number.isNaN(yr)) return `${yr}-${yr + 1}`;
  return '2026-2027';
}

export const StruckOffSubmodule: React.FC<SubmoduleProps> = ({ onBack, lang }) => {
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [activeStudents, setActiveStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<StruckOffRecord[]>([]);
  const [stats, setStats] = useState<StudentLifecycleStats>(() =>
    StorageService.getStudentLifecycleStats()
  );

  const [activeTab, setActiveTab] = useState<'register' | 'statistics'>('register');
  const [viewMode] = useViewMode('struck_off_module', 'list');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Batch Struck-Off Queue State
  const [queueSearch, setQueueSearch] = useState('');
  const [loadedClassId, setLoadedClassId] = useState<string>('');
  const [batchQueue, setBatchQueue] = useState<Student[]>([]);
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [batchStruckOffDate, setBatchStruckOffDate] = useState(() =>
    DateFormatter.todayIso()
  );
  const [batchSession, setBatchSession] = useState(() =>
    inferAcademicSession(DateFormatter.todayIso())
  );
  const [batchRemarks, setBatchRemarks] = useState(
    'Continuous absence for 6 consecutive weeks'
  );
  const [showAddExtraModal, setShowAddExtraModal] = useState(false);
  const [extraModalSearch, setExtraModalSearch] = useState('');

  // Struck-Off List Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClassId, setFilterClassId] = useState('ALL');
  const [filterSession, setFilterSession] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'STRUCK_OFF' | 'RE_ADMITTED'>(
    'ALL'
  );

  // Edit / Single Struck-Off Modal & Delete
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<StruckOffRecord | null>(null);
  const [editStruckOffDate, setEditStruckOffDate] = useState(() => DateFormatter.todayIso());
  const [editRemarks, setEditRemarks] = useState('');
  const [deletingRecord, setDeletingRecord] = useState<StruckOffRecord | null>(null);

  // Re-Admit Modal State
  const [reAdmittingRecord, setReAdmittingRecord] = useState<StruckOffRecord | null>(null);
  const [reAdmitNewClassId, setReAdmitNewClassId] = useState('c-1');
  const [reAdmitDate, setReAdmitDate] = useState(() => DateFormatter.todayIso());
  const [reAdmitRollNo, setReAdmitRollNo] = useState('');
  const [reAdmitContactNo, setReAdmitContactNo] = useState('');
  const [reAdmitPermanentAddress, setReAdmitPermanentAddress] = useState('');
  const [reAdmitCurrentAddress, setReAdmitCurrentAddress] = useState('');
  const [reAdmitRemarks, setReAdmitRemarks] = useState(
    'Re-admitted to school upon parent request; previous history preserved.'
  );
  const [previewNewAdmNo, setPreviewNewAdmNo] = useState('');

  const showToast = (msg: string) => {
    setErrorNotice(null);
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 5000);
  };

  const showError = (msg: string) => {
    setErrorNotice(msg);
    setTimeout(() => setErrorNotice(null), 5000);
  };

  const refresh = () => {
    const all = StorageService.getAllStudentsIncludingArchived();
    const active = StorageService.getActiveStudents();
    const list = StorageService.getStruckOffRecords();
    const lifecycle = StorageService.getStudentLifecycleStats();
    setAllStudents(all);
    setActiveStudents(active);
    setRecords(list);
    setStats(lifecycle);
    setBatchQueue((prev) => prev.filter((b) => active.some((a) => a.id === b.id)));
    setSelectedQueueIds((prev) => prev.filter((id) => active.some((a) => a.id === id)));
  };

  useEffect(() => {
    refresh();
    window.addEventListener('gps-students-updated', refresh);
    window.addEventListener('gps-struck-off-updated', refresh);
    window.addEventListener('gps-certificates-updated', refresh);
    return () => {
      window.removeEventListener('gps-students-updated', refresh);
      window.removeEventListener('gps-struck-off-updated', refresh);
      window.removeEventListener('gps-certificates-updated', refresh);
    };
  }, []);

  // Tap any colored class card -> auto-loads whole active class into Struck-Off queue
  const handleSelectClassColorCard = (classId: string) => {
    const clsMeta = getClassMetaByIdOrName(classId);
    const matching = activeStudents.filter(
      (s) => getClassMetaByIdOrName(s.classId).id === clsMeta.id
    );
    setLoadedClassId(clsMeta.id);
    setBatchQueue(matching);
    setSelectedQueueIds(matching.map((s) => s.id));
    if (matching.length > 0) {
      showToast(
        `Loaded ${matching.length} active student(s) of ${clsMeta.displayName} into Struck-Off Queue.`
      );
    } else {
      showError(`No active students found in ${clsMeta.displayName}.`);
    }
  };

  const queueSearchResults = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    if (!q) return [];
    return activeStudents
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          (s.admissionNo || '').toLowerCase().includes(q) ||
          getClassMetaByIdOrName(s.classId).displayName.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [activeStudents, queueSearch]);

  const handleAddStudentToQueue = (st: Student) => {
    setBatchQueue((prev) => (prev.some((x) => x.id === st.id) ? prev : [...prev, st]));
    setSelectedQueueIds((prev) => (prev.includes(st.id) ? prev : [...prev, st.id]));
  };

  const allQueueSelected =
    batchQueue.length > 0 && selectedQueueIds.length === batchQueue.length;

  const toggleSelectAllQueue = () => {
    if (allQueueSelected) setSelectedQueueIds([]);
    else setSelectedQueueIds(batchQueue.map((s) => s.id));
  };

  const toggleQueueId = (id: string) => {
    setSelectedQueueIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBatchStruckOff = () => {
    const targets = batchQueue.filter((s) => selectedQueueIds.includes(s.id));
    if (targets.length === 0) {
      showError('Select at least one active student (via Class Card or Search) to mark Struck-Off.');
      return;
    }
    const created = StorageService.markStudentsStruckOffBatch({
      students: targets,
      struckOffDate: batchStruckOffDate,
      remarks: batchRemarks.trim() || 'Continuous absence / Struck-Off',
      session: batchSession || inferAcademicSession(batchStruckOffDate),
    });
    setBatchQueue([]);
    setSelectedQueueIds([]);
    refresh();
    showToast(
      `Marked ${created.length} student(s) as Struck-Off. All attendance & exam history remains preserved.`
    );
  };

  // Open Re-Admit modal pre-filled with student's details and guaranteed NEW unique Admission No
  const openReAdmitModal = (rec: StruckOffRecord) => {
    const linkedStudent = allStudents.find(
      (s) => s.id === rec.studentId || s.admissionNo === rec.admissionNo
    );
    const defaultClassId = getClassMetaByIdOrName(
      linkedStudent?.classId || rec.previousClassId || rec.classId
    ).id;
    const nextAdm = StorageService.getNextAvailableFourDigitAdmissionNo();
    const nextRoll = StorageService.getNextRollNoForClass(defaultClassId);

    setReAdmittingRecord(rec);
    setPreviewNewAdmNo(nextAdm);
    setReAdmitNewClassId(defaultClassId);
    setReAdmitRollNo(nextRoll);
    setReAdmitDate(DateFormatter.todayIso());
    setReAdmitContactNo(
      linkedStudent?.fatherMobile ||
        linkedStudent?.contactNo ||
        linkedStudent?.mobileNo ||
        ''
    );
    setReAdmitPermanentAddress(
      linkedStudent?.permanentAddress || linkedStudent?.address || 'Chambai Kohat'
    );
    setReAdmitCurrentAddress(
      linkedStudent?.currentAddress || linkedStudent?.address || ''
    );
    setReAdmitRemarks(
      'Re-admitted upon parent application; original admission and historical marks preserved.'
    );
  };

  const handleConfirmReAdmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reAdmittingRecord) return;
    const res = StorageService.reAdmitStruckOffStudent({
      struckOffRecordId: reAdmittingRecord.id,
      newClassId: reAdmitNewClassId,
      reAdmissionDate: reAdmitDate,
      newRollNo: reAdmitRollNo,
      contactNo: reAdmitContactNo,
      permanentAddress: reAdmitPermanentAddress,
      currentAddress: reAdmitCurrentAddress,
      remarks: reAdmitRemarks,
    });
    if (!res.ok) {
      showError(res.error || 'Could not complete Re-Admission.');
      return;
    }
    const targetCls = getClassMetaByIdOrName(reAdmitNewClassId).displayName;
    setReAdmittingRecord(null);
    refresh();
    showToast(
      `Re-Admitted ${reAdmittingRecord.studentName} to ${targetCls}! Assigned NEW Admission No #${res.newAdmissionNo} & Roll #${res.newRollNo} (previous history preserved).`
    );
  };

  const handleSaveEditStruckOff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    StorageService.updateStruckOffRecord({
      ...editingRecord,
      struckOffDate: editStruckOffDate,
      remarks: editRemarks.trim() || editingRecord.remarks,
    });
    setShowEditModal(false);
    setEditingRecord(null);
    refresh();
    showToast(`Updated Struck-Off entry for ${editingRecord.studentName}.`);
  };

  const handleMarkDeactive = (rec: StruckOffRecord) => {
    const updatedRec: StruckOffRecord = {
      ...rec,
      isRestored: false,
      reAdmitted: false,
    };
    StorageService.updateStruckOffRecord(updatedRec);
    refresh();
    showToast(`${rec.studentName} marked Active Struck-Off (Deactive in class register).`);
  };

  const availableSessions = useMemo(() => {
    const set = new Set<string>(['2025-2026', '2026-2027']);
    records.forEach((r) => {
      if (r.session) set.add(r.session);
      else if (r.struckOffDate) set.add(inferAcademicSession(r.struckOffDate));
    });
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      const clsId = getClassMetaByIdOrName(r.previousClassId || r.classId).id;
      if (filterClassId !== 'ALL' && clsId !== filterClassId) return false;
      const sess = r.session || inferAcademicSession(r.struckOffDate);
      if (filterSession !== 'ALL' && sess !== filterSession) return false;
      const isReAdmitted = Boolean(r.reAdmitted || r.isRestored);
      if (filterStatus === 'STRUCK_OFF' && isReAdmitted) return false;
      if (filterStatus === 'RE_ADMITTED' && !isReAdmitted) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.fatherName.toLowerCase().includes(q) ||
        (r.admissionNo || '').toLowerCase().includes(q) ||
        (r.newAdmissionNo || '').toLowerCase().includes(q) ||
        (r.className || '').toLowerCase().includes(q) ||
        (r.remarks || '').toLowerCase().includes(q)
      );
    });
  }, [records, searchQuery, filterClassId, filterSession, filterStatus]);

  const buildStruckOffExportPayload = (): OfficeA4TablePayload => {
    const todayStamp = DateFormatter.todayFormatted();
    return {
      title: 'Struck-Off & Re-Admission Register',
      subtitle: `GPS Chambai Kohat (EMIS 16454) · Generated: ${todayStamp}`,
      metaLines: [
        `Total Filtered: ${filteredRecords.length}`,
        `Current Struck-Off: ${stats.currentStruckOff}`,
        `Total Re-Admitted: ${stats.totalReAdmitted}`,
      ],
      orientation: 'landscape',
      fileNameBase: `Struck_Off_Register_${todayStamp.replace(/[^A-Za-z0-9-]/g, '-')}`,
      subFolder: 'GPS Chambai Kohat/Students Records/Struck Off',
      moduleName: 'Struck-Off Register',
      columns: [
        { key: 'sr', header: '#', align: 'center', widthChars: 5 },
        { key: 'adm', header: 'Prev Adm #', align: 'center', widthChars: 11 },
        { key: 'name', header: 'Student Name', align: 'left', widthChars: 20 },
        { key: 'father', header: "Father's Name", align: 'left', widthChars: 20 },
        { key: 'cls', header: 'Prev Class', align: 'center', widthChars: 15 },
        { key: 'soDate', header: 'Struck-Off Date', align: 'center', widthChars: 14 },
        { key: 'status', header: 'Status', align: 'center', widthChars: 16 },
        { key: 'newAdm', header: 'New Adm # / Class', align: 'center', widthChars: 18 },
        { key: 'reDate', header: 'Re-Admit Date', align: 'center', widthChars: 14 },
        { key: 'remarks', header: 'Remarks / Reason', align: 'left', widthChars: 24 },
      ],
      rows: filteredRecords.map((r, idx) => {
        const isReAdmitted = Boolean(r.reAdmitted || r.isRestored);
        const clsHex = getClassHexColor(r.previousClassId || r.classId);
        return {
          cells: [
            idx + 1,
            r.admissionNo,
            r.studentName,
            r.fatherName,
            r.previousClassName || r.className,
            DateFormatter.format(r.struckOffDate),
            isReAdmitted ? 'RE-ADMITTED' : 'STRUCK-OFF',
            isReAdmitted
              ? `#${r.newAdmissionNo || '—'} · ${r.newClassName || r.className}`
              : '—',
            r.reAdmittedDate ? DateFormatter.format(r.reAdmittedDate) : '—',
            r.remarks,
          ],
          cellStyles: {
            4: {
              bgHex: clsHex,
              textHex: clsHex.toUpperCase() === '#FFC000' ? '#0F172A' : '#FFFFFF',
              bold: true,
            },
            6: {
              bgHex: isReAdmitted ? '#DCFCE7' : '#FEE2E2',
              textHex: isReAdmitted ? '#065F46' : '#991B1B',
              bold: true,
            },
          },
        };
      }),
      footerNote: `Printed on ${todayStamp} · Net Dropout: ${stats.netDropout}`,
    };
  };

  const buildStatsExportPayload = (): OfficeA4TablePayload => {
    const todayStamp = DateFormatter.todayFormatted();
    return {
      title: 'Student Dropout & Lifecycle Statistics Report',
      subtitle: `GPS Chambai Kohat (EMIS 16454) · Generated: ${todayStamp}`,
      metaLines: [
        `Active: ${stats.totalActive}`,
        `Total Struck-Off: ${stats.totalStruckOff}`,
        `Re-Admitted: ${stats.totalReAdmitted}`,
        `Net Dropout: ${stats.netDropout}`,
        `Certificates Issued: ${stats.totalCertificateIssued}`,
      ],
      orientation: 'portrait',
      fileNameBase: `Dropout_Statistics_${todayStamp.replace(/[^A-Za-z0-9-]/g, '-')}`,
      subFolder: 'GPS Chambai Kohat/Students Records/Struck Off',
      moduleName: 'Dropout Statistics',
      columns: [
        { key: 'cls', header: 'Class', align: 'left', widthChars: 20 },
        { key: 'active', header: 'Current Active', align: 'center', widthChars: 14 },
        { key: 'struck', header: 'Total Struck-Off', align: 'center', widthChars: 15 },
        { key: 'readmit', header: 'Re-Admitted', align: 'center', widthChars: 14 },
        { key: 'cert', header: 'Cert. Issued', align: 'center', widthChars: 14 },
        { key: 'net', header: 'Net Dropout', align: 'center', widthChars: 14 },
      ],
      rows: [
        ...stats.classWise.map((row) => {
          const hex = getClassHexColor(row.classId);
          return {
            cells: [
              row.className,
              row.active,
              row.struckOff,
              row.reAdmitted,
              row.certificateIssued,
              row.netDropout,
            ],
            cellStyles: {
              0: {
                bgHex: hex,
                textHex: hex.toUpperCase() === '#FFC000' ? '#0F172A' : '#FFFFFF',
                bold: true,
              },
            },
          };
        }),
        {
          isTotalRow: true,
          cells: [
            'SCHOOL TOTAL',
            stats.totalActive,
            stats.totalStruckOff,
            stats.totalReAdmitted,
            stats.totalCertificateIssued,
            stats.netDropout,
          ],
        },
      ],
      footerNote: `Synced Live Student Lifecycle Report · ${todayStamp}`,
    };
  };

  const handleExportRegister = async (format: 'pdf' | 'xlsx' | 'docx') => {
    setIsExporting(true);
    try {
      const payload =
        activeTab === 'statistics'
          ? buildStatsExportPayload()
          : buildStruckOffExportPayload();
      const res = await exportA4TableBundle(format, payload);
      showToast(`Exported ${format.toUpperCase()} (${res.filename}) to ${res.folderPath}`);
    } catch (err) {
      console.error('Struck-off export error:', err);
      showError(`Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintRegister = () => {
    const payload =
      activeTab === 'statistics'
        ? buildStatsExportPayload()
        : buildStruckOffExportPayload();
    const html = `
      <table>
        <thead><tr>${payload.columns.map((c) => `<th>${c.header}</th>`).join('')}</tr></thead>
        <tbody>
          ${payload.rows
            .map(
              (r) =>
                `<tr>${r.cells
                  .map((cell) => `<td>${String(cell ?? '')}</td>`)
                  .join('')}</tr>`
            )
            .join('')}
        </tbody>
      </table>
    `;
    printHtmlDocument(
      `${payload.title} — GPS Chambai Kohat`,
      html,
      payload.orientation || 'landscape',
      true,
      'GPS Chambai Kohat/Students Records/Struck Off'
    );
  };

  const extraAvailableStudents = useMemo(() => {
    const inQueue = new Set(batchQueue.map((b) => b.id));
    const q = extraModalSearch.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (inQueue.has(s.id)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q) ||
        getClassMetaByIdOrName(s.classId).displayName.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, batchQueue, extraModalSearch]);

  useModuleBottomActions(
    'other_struck_off',
    [
      {
        id: 'back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={15} />,
        variant: 'neutral',
        onClick: onBack,
      },
      {
        id: 'print_struck_off',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'primary',
        onClick: handlePrintRegister,
      },
      {
        id: 'pdf_struck_off',
        label: 'PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'warning',
        onClick: () => {
          void handleExportRegister('pdf');
        },
      },
      {
        id: 'xlsx_struck_off',
        label: 'Excel',
        labelUr: 'ایکسل',
        icon: <FileSpreadsheet size={15} />,
        variant: 'success',
        onClick: () => {
          void handleExportRegister('xlsx');
        },
      },
      {
        id: 'doc_struck_off',
        label: 'Word',
        labelUr: 'ورڈ',
        icon: <FileText size={15} />,
        variant: 'info',
        onClick: () => {
          void handleExportRegister('docx');
        },
        overflowOnly: true,
      },
    ],
    [lang, activeTab, filteredRecords.length]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Header */}
      <div className="bg-gradient-to-r from-rose-700 to-red-800 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-200 truncate">
              Struck-Off, Re-Admission &amp; Dropout Analytics · EMIS 16454
            </p>
            <h2 className="text-lg font-black tracking-tight truncate">
              {lang === 'ur' ? 'خارج شدہ و دوبارہ داخلہ رجسٹر' : 'Struck-Off & Re-Admit Register'}
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs font-black tabular-nums">
            <div>
              <span className="text-rose-200 text-[10px] block">Net Dropout</span>
              <span>{stats.netDropout}</span>
            </div>
            <div className="border-l border-white/25 pl-3">
              <span className="text-emerald-200 text-[10px] block">Re-Admitted</span>
              <span>{stats.totalReAdmitted}</span>
            </div>
            <div className="border-l border-white/25 pl-3">
              <span className="text-white/80 text-[10px] block">Active</span>
              <span>{stats.totalActive}</span>
            </div>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="bg-rose-50 border border-rose-200 text-rose-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <AlertTriangle size={16} className="text-rose-600 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="gps-btn-row bg-slate-200 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('register')}
          className={`gps-btn gps-btn-sm border-transparent whitespace-nowrap ${
            activeTab === 'register'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'bg-transparent text-slate-700 hover:bg-white/60'
          }`}
        >
          1. Mark Struck-Off &amp; Re-Admit List ({records.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('statistics')}
          className={`gps-btn gps-btn-sm border-transparent whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'statistics'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'bg-transparent text-slate-700 hover:bg-white/60'
          }`}
        >
          <BarChart3 size={14} />
          <span>2. Dropout Statistics Dashboard</span>
        </button>
      </div>

      {activeTab === 'register' && (
        <div className="space-y-4">
          {/* Batch Struck-Off Selector Card */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">
                  Step 1 · Tap Class Card (Auto-Load Class) or Search Active Students to Struck-Off
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  Select one or multiple students; all historical attendance &amp; exam marks remain safely preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExtraModalSearch('');
                  setShowAddExtraModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus size={14} />
                <span>Add Extra Student</span>
              </button>
            </div>

            {/* 6 Official Colored Class Buttons — Single Line Compact */}
            <div className="gps-class-row">
              {OFFICIAL_SIX_CLASSES.map((cls) => {
                const count = activeStudents.filter(
                  (s) => getClassMetaByIdOrName(s.classId).id === cls.id
                ).length;
                const isActive = loadedClassId === cls.id;
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-preserve-dark-text={isYellow ? 'true' : undefined}
                    onClick={() => handleSelectClassColorCard(cls.id)}
                    style={{
                      backgroundColor: cls.hex,
                      color: isYellow ? '#0F172A' : '#FFFFFF',
                    }}
                    className={`rounded-lg px-2 py-1 min-h-[32px] flex items-center justify-center gap-1 transition-transform active:scale-95 cursor-pointer shadow-xs shrink-0 whitespace-nowrap ${
                      isActive ? 'ring-2 ring-slate-900' : 'hover:brightness-105'
                    }`}
                  >
                    <span className="text-[10px] font-black">{cls.shortCode}</span>
                    <span className="text-[9px] font-bold opacity-95 tabular-nums bg-black/15 px-1 rounded">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Active Student */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search active student by Name, Father's Name, Admission No, or Class..."
                className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              {queueSearch && (
                <button
                  type="button"
                  onClick={() => setQueueSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {queueSearchResults.length > 0 && (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-52 overflow-y-auto bg-white">
                {queueSearchResults.map((st) => {
                  const clsMeta = getClassMetaByIdOrName(st.classId);
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          {st.name}{' '}
                          <span className="font-semibold text-slate-500">S/O {st.fatherName}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          Adm #{st.admissionNo} · {clsMeta.displayName} · Roll #{st.rollNo || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleAddStudentToQueue(st);
                          setQueueSearch('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-black cursor-pointer whitespace-nowrap"
                      >
                        + Add to Queue
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Selected Queue Table */}
            {batchQueue.length > 0 && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleSelectAllQueue}
                    className="flex items-center gap-1.5 text-xs font-black text-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {allQueueSelected ? (
                      <CheckSquare size={16} className="text-rose-700" />
                    ) : (
                      <Square size={16} className="text-slate-400" />
                    )}
                    <span>
                      Select All ({selectedQueueIds.length}/{batchQueue.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedQueueIds.length === 0}
                    onClick={() => {
                      const remSet = new Set(selectedQueueIds);
                      setBatchQueue((prev) => prev.filter((s) => !remSet.has(s.id)));
                      setSelectedQueueIds([]);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-[11px] font-black disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Remove Selected
                  </button>
                </div>

                <div className="overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-black sticky top-0">
                      <tr>
                        <th className="p-2 w-9 text-center">Sel</th>
                        <th className="p-2">Adm #</th>
                        <th className="p-2">Student Name</th>
                        <th className="p-2">Father's Name</th>
                        <th className="p-2">Class</th>
                        <th className="p-2">Adm Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {batchQueue.map((st) => {
                        const checked = selectedQueueIds.includes(st.id);
                        const clsMeta = getClassMetaByIdOrName(st.classId);
                        return (
                          <tr
                            key={st.id}
                            className={checked ? 'bg-rose-50/40' : 'bg-white'}
                          >
                            <td className="p-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleQueueId(st.id)}
                                aria-label={`Select ${st.name}`}
                                className="w-4 h-4 accent-rose-700 cursor-pointer"
                              />
                            </td>
                            <td className="p-2 font-black tabular-nums text-slate-900">
                              {st.admissionNo}
                            </td>
                            <td className="p-2 font-black text-slate-900">{st.name}</td>
                            <td className="p-2 font-semibold text-slate-600">{st.fatherName}</td>
                            <td className="p-2 font-bold" style={{ color: clsMeta.hex }}>
                              {clsMeta.shortCode}
                            </td>
                            <td className="p-2 font-semibold tabular-nums text-slate-600">
                              {DateFormatter.format(st.originalAdmissionDate || st.admissionDate)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Batch Action Row */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1 border-t border-slate-100 items-end">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Struck-Off Date
                </label>
                <FormattedDateInput
                  value={batchStruckOffDate}
                  onChange={(val) => setBatchStruckOffDate(val)}
                  aria-label="Struck-Off Date"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Session
                </label>
                <input
                  type="text"
                  value={batchSession}
                  onChange={(e) => setBatchSession(e.target.value)}
                  placeholder="2026-2027"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Reason / Remarks
                </label>
                <input
                  type="text"
                  value={batchRemarks}
                  onChange={(e) => setBatchRemarks(e.target.value)}
                  placeholder="Reason for struck-off..."
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                />
              </div>
              <button
                type="button"
                onClick={handleBatchStruckOff}
                className="px-4 py-2.5 rounded-2xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md whitespace-nowrap cursor-pointer"
              >
                <UserMinus size={16} />
                <span>
                  {selectedQueueIds.length > 0
                    ? `STRUCK-OFF (${selectedQueueIds.length})`
                    : 'STRUCK-OFF'}
                </span>
              </button>
            </div>
          </div>

          {/* Upgraded Struck-Off List Filters & Exports */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Struck-Off list by name, admission no, class, or remarks..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <select
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                aria-label="Filter Class"
                className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Classes</option>
                {OFFICIAL_SIX_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>

              <select
                value={filterSession}
                onChange={(e) => setFilterSession(e.target.value)}
                aria-label="Filter Session"
                className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Sessions</option>
                {availableSessions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) =>
                  setFilterStatus(e.target.value as 'ALL' | 'STRUCK_OFF' | 'RE_ADMITTED')
                }
                aria-label="Filter Status"
                className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="STRUCK_OFF">Active Struck-Off</option>
                <option value="RE_ADMITTED">Re-Admitted</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-600 tabular-nums">
                Showing {filteredRecords.length} of {records.length} record(s)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('pdf')}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Download size={13} />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('xlsx')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet size={13} />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('docx')}
                  className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <FileText size={13} />
                  <span>Word (.docx)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintRegister}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>

          {/* Records Table / Grid */}
          {filteredRecords.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
              <UserMinus size={28} className="mx-auto text-slate-300" />
              <div className="text-sm font-black text-slate-800">No Struck-Off Records Found</div>
              <p className="text-xs text-slate-500 font-semibold">
                Select students above and click STRUCK-OFF to manage dropouts and re-admissions.
              </p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-rose-900 text-white font-black">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Prev Adm #</th>
                    <th className="p-2.5">Student Name</th>
                    <th className="p-2.5">Father's Name</th>
                    <th className="p-2.5">Prev Class</th>
                    <th className="p-2.5">Struck-Off Date</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Re-Admission Detail</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec, idx) => {
                    const isReAdmitted = Boolean(rec.reAdmitted || rec.isRestored);
                    const clsHex = getClassHexColor(rec.previousClassId || rec.classId);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="p-2.5 font-black tabular-nums text-slate-900">
                          {rec.admissionNo}
                        </td>
                        <td className="p-2.5 font-black text-slate-900">{rec.studentName}</td>
                        <td className="p-2.5 font-semibold text-slate-700">{rec.fatherName}</td>
                        <td className="p-2.5 font-black" style={{ color: clsHex }}>
                          {rec.previousClassName || rec.className}
                        </td>
                        <td className="p-2.5 font-bold tabular-nums text-slate-800">
                          {DateFormatter.format(rec.struckOffDate)}
                        </td>
                        <td className="p-2.5 font-black">
                          <span
                            className={isReAdmitted ? 'text-emerald-700' : 'text-rose-700'}
                          >
                            {isReAdmitted ? 'RE-ADMITTED' : 'STRUCK-OFF'}
                          </span>
                        </td>
                        <td className="p-2.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                          {isReAdmitted
                            ? `New Adm #${rec.newAdmissionNo || '—'} · ${rec.newClassName || rec.className} · ${DateFormatter.format(rec.reAdmittedDate || '')}`
                            : rec.remarks}
                        </td>
                        <td className="p-2.5">
                          <div className="flex items-center justify-end gap-1">
                            {!isReAdmitted ? (
                              <button
                                type="button"
                                onClick={() => openReAdmitModal(rec)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                <UserCheck size={12} />
                                <span>RE-ADMIT</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleMarkDeactive(rec)}
                                className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                              >
                                Mark Struck-Off
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRecord(rec);
                                setEditStruckOffDate(rec.struckOffDate);
                                setEditRemarks(rec.remarks);
                                setShowEditModal(true);
                              }}
                              aria-label="Edit Entry"
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRecord(rec)}
                              aria-label="Delete Entry"
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredRecords.map((rec) => {
                const clsColor = getClassHexColor(rec.previousClassId || rec.classId);
                const isReAdmitted = Boolean(rec.reAdmitted || rec.isRestored);
                return (
                  <div
                    key={rec.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: clsColor }}
                        >
                          {isReAdmitted ? <UserCheck size={18} /> : <UserMinus size={18} />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-500 truncate">
                            {rec.previousClassName || rec.className} · Prev Adm #{rec.admissionNo} ·{' '}
                            <span className={isReAdmitted ? 'text-emerald-700 font-black' : 'text-rose-700 font-black'}>
                              {isReAdmitted ? 'RE-ADMITTED' : 'STRUCK-OFF'}
                            </span>
                          </div>
                          <h4 className="text-sm font-black text-slate-900 truncate">
                            {rec.studentName}{' '}
                            <span className="text-xs font-semibold text-slate-500">
                              S/O {rec.fatherName}
                            </span>
                          </h4>
                        </div>
                      </div>

                      <div className="gps-icon-bar shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(rec);
                            setEditStruckOffDate(rec.struckOffDate);
                            setEditRemarks(rec.remarks);
                            setShowEditModal(true);
                          }}
                          className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                          aria-label="Edit Record"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingRecord(rec)}
                          className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                          aria-label="Delete Entry"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200 text-xs space-y-1 tabular-nums">
                      <div>
                        <strong className="text-rose-900">Struck-Off Date:</strong>{' '}
                        <span className="font-bold text-slate-800">
                          {DateFormatter.format(rec.struckOffDate)}
                        </span>
                      </div>
                      {isReAdmitted && (
                        <div className="text-emerald-900">
                          <strong>Re-Admitted:</strong> New Adm #{rec.newAdmissionNo || '—'} ·{' '}
                          {rec.newClassName || rec.className} ·{' '}
                          {DateFormatter.format(rec.reAdmittedDate || '')}
                        </div>
                      )}
                      <div>
                        <strong className="text-slate-700">Remarks:</strong>{' '}
                        <span className="text-slate-700 font-medium">{rec.remarks}</span>
                      </div>
                    </div>

                    <div className="gps-btn-row pt-1">
                      {!isReAdmitted ? (
                        <button
                          type="button"
                          onClick={() => openReAdmitModal(rec)}
                          className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 shadow-xs"
                        >
                          <UserCheck size={15} />
                          <span>RE-ADMIT</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarkDeactive(rec)}
                          className="gps-btn gps-btn-sm bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-800 border-slate-300 shadow-xs"
                        >
                          <UserX size={15} />
                          <span>DEACTIVE / STRUCK-OFF</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'statistics' && (
        <div className="space-y-4">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              {
                label: 'Current Active',
                value: stats.totalActive,
                accent: 'text-emerald-700',
              },
              {
                label: 'Total Struck-Off',
                value: stats.totalStruckOff,
                accent: 'text-rose-700',
              },
              {
                label: 'Total Re-Admitted',
                value: stats.totalReAdmitted,
                accent: 'text-blue-700',
              },
              {
                label: 'Net Dropout',
                value: stats.netDropout,
                accent: 'text-amber-700',
              },
              {
                label: 'Certificates Issued',
                value: stats.totalCertificateIssued,
                accent: 'text-purple-700',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs"
              >
                <div className="text-[11px] font-bold text-slate-500">{kpi.label}</div>
                <div className={`text-2xl font-black tabular-nums mt-1 ${kpi.accent}`}>
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Export Strip */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black uppercase text-slate-700">
                Class-Wise &amp; Session-Wise Dropout Statistics
              </h3>
              <p className="text-[11px] text-slate-500 font-semibold">
                Live figures synced across Active Enrollment, Struck-Off, Re-Admission &amp; Certificate Issue.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportRegister('pdf')}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Download size={13} />
                <span>PDF</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportRegister('xlsx')}
                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet size={13} />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportRegister('docx')}
                className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <FileText size={13} />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={handlePrintRegister}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Printer size={13} />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Class-wise Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums">
              <thead className="bg-slate-900 text-white font-black">
                <tr>
                  <th className="p-2.5">Class</th>
                  <th className="p-2.5 text-center">Current Active</th>
                  <th className="p-2.5 text-center">Total Struck-Off</th>
                  <th className="p-2.5 text-center">Re-Admitted</th>
                  <th className="p-2.5 text-center">Certificates Issued</th>
                  <th className="p-2.5 text-center">Net Dropout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.classWise.map((row) => {
                  const hex = getClassHexColor(row.classId);
                  return (
                    <tr key={row.classId} className="hover:bg-slate-50">
                      <td className="p-2.5 font-black" style={{ color: hex }}>
                        {row.className}
                      </td>
                      <td className="p-2.5 text-center font-black text-emerald-700">
                        {row.active}
                      </td>
                      <td className="p-2.5 text-center font-bold text-rose-700">
                        {row.struckOff}
                      </td>
                      <td className="p-2.5 text-center font-bold text-blue-700">
                        {row.reAdmitted}
                      </td>
                      <td className="p-2.5 text-center font-bold text-purple-700">
                        {row.certificateIssued}
                      </td>
                      <td className="p-2.5 text-center font-black text-amber-700">
                        {row.netDropout}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-amber-50 font-black text-slate-900">
                  <td className="p-2.5">SCHOOL TOTAL</td>
                  <td className="p-2.5 text-center">{stats.totalActive}</td>
                  <td className="p-2.5 text-center">{stats.totalStruckOff}</td>
                  <td className="p-2.5 text-center">{stats.totalReAdmitted}</td>
                  <td className="p-2.5 text-center">{stats.totalCertificateIssued}</td>
                  <td className="p-2.5 text-center">{stats.netDropout}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Session-wise Table */}
          {stats.sessionWise.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead className="bg-emerald-900 text-white font-black">
                  <tr>
                    <th className="p-2.5">Session</th>
                    <th className="p-2.5 text-center">Struck-Off</th>
                    <th className="p-2.5 text-center">Re-Admitted</th>
                    <th className="p-2.5 text-center">Certificates Issued</th>
                    <th className="p-2.5 text-center">Net Dropout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.sessionWise.map((row) => (
                    <tr key={row.session} className="hover:bg-slate-50">
                      <td className="p-2.5 font-black text-slate-900">{row.session}</td>
                      <td className="p-2.5 text-center font-bold text-rose-700">
                        {row.struckOff}
                      </td>
                      <td className="p-2.5 text-center font-bold text-blue-700">
                        {row.reAdmitted}
                      </td>
                      <td className="p-2.5 text-center font-bold text-purple-700">
                        {row.certificateIssued}
                      </td>
                      <td className="p-2.5 text-center font-black text-amber-700">
                        {row.netDropout}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* RE-ADMIT Modal */}
      {reAdmittingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleConfirmReAdmission}
            className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 my-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-700">
                  Re-Admission with Guaranteed New Admission No
                </span>
                <h3 className="text-base font-black text-slate-900">
                  RE-ADMIT: {reAdmittingRecord.studentName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReAdmittingRecord(null)}
                aria-label="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="font-bold">
                {reAdmittingRecord.studentName} S/O {reAdmittingRecord.fatherName} · Prev Class:{' '}
                {reAdmittingRecord.previousClassName || reAdmittingRecord.className} · Prev Adm #
                {reAdmittingRecord.admissionNo}
              </div>
              <div className="font-black text-emerald-800 tabular-nums">
                Assigned NEW Unique Admission No: #{previewNewAdmNo} (Original Admission #
                {reAdmittingRecord.admissionNo} &amp; historical attendance/marks are preserved)
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  New Admission Class
                </label>
                <select
                  value={reAdmitNewClassId}
                  onChange={(e) => {
                    setReAdmitNewClassId(e.target.value);
                    setReAdmitRollNo(StorageService.getNextRollNoForClass(e.target.value));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  {OFFICIAL_SIX_CLASSES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Re-Admission Date
                </label>
                <FormattedDateInput
                  required
                  value={reAdmitDate}
                  onChange={(val) => setReAdmitDate(val)}
                  aria-label="Re-Admission Date"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  New Class Roll No
                </label>
                <input
                  type="text"
                  required
                  value={reAdmitRollNo}
                  onChange={(e) => setReAdmitRollNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold tabular-nums bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Contact No (Editable)
              </label>
              <input
                type="text"
                value={reAdmitContactNo}
                onChange={(e) => setReAdmitContactNo(e.target.value)}
                placeholder="03XX-XXXXXXX"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Permanent Address (Editable)
                </label>
                <input
                  type="text"
                  value={reAdmitPermanentAddress}
                  onChange={(e) => setReAdmitPermanentAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Current Address (Editable)
                </label>
                <input
                  type="text"
                  value={reAdmitCurrentAddress}
                  onChange={(e) => setReAdmitCurrentAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Re-Admission Remarks
              </label>
              <textarea
                rows={2}
                required
                value={reAdmitRemarks}
                onChange={(e) => setReAdmitRemarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div className="gps-btn-row pt-1">
              <button
                type="button"
                onClick={() => setReAdmittingRecord(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
              >
                Confirm RE-ADMIT (#{previewNewAdmNo})
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Extra Student Modal */}
      {showAddExtraModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Add Extra Student to Struck-Off Queue
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  Pick any active student across classes without changing their original class record.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExtraModal(false)}
                aria-label="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={extraModalSearch}
                onChange={(e) => setExtraModalSearch(e.target.value)}
                placeholder="Search by Student Name, Father's Name, Adm No, or Class..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
              {extraAvailableStudents.length === 0 ? (
                <div className="p-6 text-center text-xs font-bold text-slate-500">
                  All matching active students are already queued.
                </div>
              ) : (
                extraAvailableStudents.slice(0, 60).map((st) => {
                  const clsMeta = getClassMetaByIdOrName(st.classId);
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          {st.name}{' '}
                          <span className="font-semibold text-slate-500">S/O {st.fatherName}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          Adm #{st.admissionNo} · {clsMeta.displayName} · Roll #{st.rollNo || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleAddStudentToQueue(st);
                          showToast(`Added ${st.name} to Struck-Off Queue.`);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Add</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Struck-Off Record Modal */}
      {showEditModal && editingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditStruckOff}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                Edit Struck-Off Entry ({editingRecord.studentName})
              </h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
              >
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Struck-Off Date
              </label>
              <FormattedDateInput
                required
                value={editStruckOffDate}
                onChange={(val) => setEditStruckOffDate(val)}
                aria-label="Struck-Off Date"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Remarks / Reason
              </label>
              <textarea
                rows={3}
                required
                value={editRemarks}
                onChange={(e) => setEditRemarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <div className="gps-btn-row pt-1">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <h4 className="text-base font-black text-slate-900">Delete Struck-Off Record</h4>
            <p className="text-xs text-slate-600 font-semibold">
              Remove struck-off entry for <strong>{deletingRecord.studentName}</strong>? Student active record will be restored cleanly without deleting history.
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  StorageService.deleteStruckOffRecord(deletingRecord.id);
                  setDeletingRecord(null);
                  refresh();
                }}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
