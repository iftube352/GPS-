import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Plus,
  Printer,
  Trash2,
  Users,
  Wallet,
  TrendingDown,
  TrendingUp,
  X,
  Phone,
  Receipt,
  Split,
  Package,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  FolderOpen,
  AlertTriangle,
  History,
  ShieldCheck,
  RotateCcw,
  SlidersHorizontal,
  Share2,
  FileDown,
  Image as ImageIcon,
  FileText,
  Mail,
  Copy,
  Archive,
  Lock,
  Eye,
} from 'lucide-react';
import {
  FinancialTransaction,
  PtcFundType,
  PtcMember,
  PtcGrantRatesConfig,
  PtcGrantAllocationRecord,
  Student,
  SchoolClass,
} from '../../types';
import { StorageService } from '../../services/storage';
import {
  printHtmlDocument,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  exportVisualHtmlToPdf,
  exportVisualHtmlToJpg,
  buildOfficialPrintHtml,
  renderHtmlOrElementToVisualCanvas,
  canvasToPdfBlob,
  generateRealPdfBlobFromHtml,
  shareDocumentOrFile,
  readFileAsDataUrl,
} from '../../services/printAndFileService';
import { useViewMode } from '../common/ViewModeToggle';
import { PtcRecycleBinService } from '../../services/ptcRecycleBinService';
import { PtcRecycleBinModal } from './PtcRecycleBinModal';
import { DateFormatter } from '../../utils/dateFormatter';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';

interface PtcFundModuleProps {
  lang: 'en' | 'ur';
}

interface AllFundsReservedRecord {
  id: string;
  fundName: string;
  financialYear: string;
  dateReceived: string;
  totalAmountReceived: number;
  referenceNumber: string;
  remarks: string;
  receiptDataUrl?: string;
  receiptFileName?: string;
  allocatedCapitation: number;
  allocatedConsumable: number;
  allocatedPrettyRepair: number;
}

interface PtcAuditLogEntry {
  id: string;
  timestamp: string;
  action:
    | 'FUND_RECEIVED'
    | 'FUNDS_DIVIDED'
    | 'SAFE_RESET'
    | 'RECORD_ARCHIVED'
    | 'RECORD_RESTORED'
    | 'RECORD_DELETED'
    | 'GRANT_RATES_UPDATED'
    | 'STUDENT_FUND_DISTRIBUTED'
    | 'CLASS_FUND_DISTRIBUTED'
    | 'DONATE_FUND_RECORDED'
    | 'OTHER_FUND_RECORDED';
  authorizedBy: string;
  financialYear: string;
  recordId?: string;
  amount?: number;
  details: string;
}

interface ArchivedPtcItem {
  archiveId: string;
  archivedAt: string;
  archivedBy: string;
  reason: string;
  kind: 'reserved_fund' | 'ledger_tx';
  reservedRecord?: AllFundsReservedRecord;
  txRecord?: FinancialTransaction;
}

interface PtcGrantRateHistoryEntry {
  id: string;
  changedAt: string;
  financialYear: string;
  changedBy: string;
  previousRates: PtcGrantRatesConfig;
  newRates: PtcGrantRatesConfig;
}

export interface StudentFundDistributionRecord {
  id: string;
  ledgerTxId: string;
  date: string;
  financialYear: string;
  purpose: string;
  fundPerStudent: number;
  selectedStudentsCount: number;
  totalDistributedAmount: number;
  remainingBalanceAfter: number;
  referenceNo: string;
  approvedBy: string;
  status: 'Approved';
  recipients: {
    studentId: string;
    admissionNo: string;
    name: string;
    fatherName: string;
    className: string;
    amount: number;
  }[];
}

export interface ClassFundDistributionRecord {
  id: string;
  ledgerTxId: string;
  date: string;
  financialYear: string;
  purpose: string;
  distributionMethod: 'per_class' | 'total_equal';
  fundPerClass: number;
  selectedClassesCount: number;
  totalDistributedAmount: number;
  remainingBalanceAfter: number;
  referenceNo: string;
  approvedBy: string;
  status: 'Approved';
  classAllocations: {
    classId: string;
    className: string;
    amount: number;
  }[];
}

export interface PtcDonationFundRecord {
  id: string;
  ledgerTxId: string;
  date: string;
  financialYear: string;
  recipientOrganization: string;
  donationPurpose: string;
  amount: number;
  referenceNo: string;
  notes: string;
  approvedBy: string;
  status: 'Approved';
  receiptDataUrl?: string;
  receiptFileName?: string;
}

export interface PtcOtherFundRecord {
  id: string;
  ledgerTxId: string;
  date: string;
  financialYear: string;
  fundCategory: string;
  description: string;
  recipient: string;
  amount: number;
  referenceNo: string;
  notes: string;
  approvedBy: string;
  status: 'Approved';
  documentDataUrl?: string;
  documentFileName?: string;
}

const RESERVED_STORAGE_KEY = 'gps_chambai_ptc_reserved_v1';
const PTC_AUDIT_LOG_KEY = 'gps_chambai_ptc_audit_log_v1';
const PTC_ARCHIVED_KEY = 'gps_chambai_ptc_archived_v1';
const PTC_RATE_HISTORY_KEY = 'gps_chambai_ptc_rate_history_v1';
const PTC_STUDENT_DIST_KEY = 'gps_chambai_ptc_student_distributions_v1';
const PTC_CLASS_DIST_KEY = 'gps_chambai_ptc_class_distributions_v1';
const PTC_DONATION_KEY = 'gps_chambai_ptc_donations_v1';
const PTC_OTHER_FUND_KEY = 'gps_chambai_ptc_other_funds_v1';

const CAPITATION_PRODUCTS = [
  'Educational Tour',
  'Uniform Purchased',
  'Notebook Purchased',
  'Sport Activity',
  'Extracurricular Activity',
  'Prize distribution',
  'Science Fair',
  'Play Area / Play Ground',
  'Others',
];

const CONSUMABLE_PRODUCTS = [
  'Markers',
  'Chalks',
  'Black Boards',
  'White Boards',
  'Dusters',
  'Stationery',
  'Others',
];

const PRETTY_REPAIR_PRODUCTS = [
  'Whitewash',
  'Doors',
  'Windows',
  'Furniture',
  'Electricity',
  'Water',
  'Boundary',
  'Wall',
  'Toilets',
  'Floors',
  'Others',
];

const THREE_PTC_FUNDS: {
  num: string;
  fundType: PtcFundType;
  displayLabel: string;
  urduLabel: string;
  headerGradient: string;
  folderSubPath: string;
  products: string[];
}[] = [
  {
    num: '1.',
    fundType: 'Capitation Grant',
    displayLabel: '1. Capitation Grant',
    urduLabel: 'کیپی ٹیشن گرانٹ',
    headerGradient: 'linear-gradient(135deg, #1E40AF 0%, #1D4ED8 100%)',
    folderSubPath: 'PTC Fund/Capitation Grant',
    products: CAPITATION_PRODUCTS,
  },
  {
    num: '2.',
    fundType: 'Classroom Consumable Grant',
    displayLabel: '2. Consumable Grant',
    urduLabel: 'کلاس روم کنزیومیبل گرانٹ',
    headerGradient: 'linear-gradient(135deg, #047857 0%, #059669 100%)',
    folderSubPath: 'PTC Fund/Consumable Grant',
    products: CONSUMABLE_PRODUCTS,
  },
  {
    num: '3.',
    fundType: 'Petty Repair Grant',
    displayLabel: '3. Pretty Repair Grant',
    urduLabel: 'پیٹی ریپیئر گرانٹ (مرمت)',
    headerGradient: 'linear-gradient(135deg, #B45309 0%, #D97706 100%)',
    folderSubPath: 'PTC Fund/Pretty Repair',
    products: PRETTY_REPAIR_PRODUCTS,
  },
];

export const PtcFundModule: React.FC<PtcFundModuleProps> = ({ lang }) => {
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [members, setMembers] = useState<PtcMember[]>([]);
  const [reservedFunds, setReservedFunds] = useState<AllFundsReservedRecord[]>(() => {
    try {
      const raw = localStorage.getItem(RESERVED_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [
      {
        id: 'res-default-2026',
        fundName: 'Annual E&SED KP PTC School Grant',
        financialYear: '2025-2026',
        dateReceived: '2026-08-15',
        totalAmountReceived: 120000,
        referenceNumber: 'KPESED-PTC-16454-2026',
        remarks: 'Official Annual PTC Grant credited to NBP Account #4098231502',
        allocatedCapitation: 50000,
        allocatedConsumable: 35000,
        allocatedPrettyRepair: 35000,
      },
    ];
  });

  const [activeTab, setActiveTab] = useState<'ledger' | 'council'>('ledger');
  const [selectedFundFilter, setSelectedFundFilter] = useState<'ALL' | PtcFundType>('ALL');
  const [viewMode] = useViewMode('ptc_fund_module', 'grid');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Step 1: "All Funds Reseved" Modal
  const [showAllFundsModal, setShowAllFundsModal] = useState(false);
  const [resFundName, setResFundName] = useState('Annual E&SED KP PTC School Grant');
  const [resFinYear, setResFinYear] = useState('2026-2027');
  const [resDate, setResDate] = useState(() => DateFormatter.todayIso());
  const [resTotalAmount, setResTotalAmount] = useState('150000');
  const [resRefNo, setResRefNo] = useState('PTC-REF-2026-01');
  const [resRemarks, setResRemarks] = useState('Official PTC Grant Received in School Account');
  const [resReceiptUrl, setResReceiptUrl] = useState<string | undefined>(undefined);
  const [resReceiptName, setResReceiptName] = useState<string | undefined>(undefined);
  const [resFormError, setResFormError] = useState<string | null>(null);
  const resReceiptInputRef = useRef<HTMLInputElement>(null);

  // Step 2: "DIVIDE FUNDS" Modal
  const [showDivideModal, setShowDivideModal] = useState(false);
  const [divCapitation, setDivCapitation] = useState('50000');
  const [divConsumable, setDivConsumable] = useState('35000');
  const [divPrettyRepair, setDivPrettyRepair] = useState('35000');
  const [divideError, setDivideError] = useState<string | null>(null);

  // Step 3: "Add Expense / Receipt" & "Add Products" Modal
  const [showTxModal, setShowTxModal] = useState(false);
  const [txModalMode, setTxModalMode] = useState<'expense_receipt' | 'products'>('expense_receipt');
  const [txFundType, setTxFundType] = useState<PtcFundType>('Capitation Grant');
  const [txType, setTxType] = useState<'Grant_Received' | 'Expense'>('Expense');
  const [txProductSelected, setTxProductSelected] = useState<string>('Uniform Purchased');
  const [txQuantity, setTxQuantity] = useState<string>('1');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(() => DateFormatter.todayIso());
  const [txVoucherNo, setTxVoucherNo] = useState('');
  const [txReceiptImageUrl, setTxReceiptImageUrl] = useState<string | undefined>(undefined);
  const [txReceiptFileName, setTxReceiptFileName] = useState<string | undefined>(undefined);
  const txReceiptInputRef = useRef<HTMLInputElement>(null);

  // Add Council Member Modal
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<PtcMember['role']>('General Member');
  const [memberCnic, setMemberCnic] = useState('14301-0000000-1');
  const [memberContact, setMemberContact] = useState('0333-0000000');

  // Underlying Formula-Driven Grant State (Preserved — Dashboard UI removed per Prompt 06)
  const [autoFinPeriod, setAutoFinPeriod] = useState<string>(
    () => StorageService.getSettings().academicYear || '2026-2027'
  );
  const [grantRates, setGrantRates] = useState<PtcGrantRatesConfig>(() =>
    StorageService.getPtcGrantRates()
  );
  const [allocationHistory, setAllocationHistory] = useState<PtcGrantAllocationRecord[]>(() =>
    StorageService.getPtcGrantAllocations()
  );
  const [liveClassesCount, setLiveClassesCount] = useState<number>(
    () => StorageService.getClasses().length
  );
  const [liveActiveStudentsCount, setLiveActiveStudentsCount] = useState<number>(() => {
    const active = StorageService.getActiveStudents();
    const uniqueIds = new Set(active.map((s) => s.id || s.admissionNo));
    return uniqueIds.size;
  });

  // Persistent Audit Log, Soft-Archive & Rate History
  const [auditLogs, setAuditLogs] = useState<PtcAuditLogEntry[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_AUDIT_LOG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [archivedItems, setArchivedItems] = useState<ArchivedPtcItem[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_ARCHIVED_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [rateHistory, setRateHistory] = useState<PtcGrantRateHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_RATE_HISTORY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  // Button 3 (MODULE 05): PTC Fund Recycle Bin Modal (replaces old Reset Funds)
  const [showRecycleBinModal, setShowRecycleBinModal] = useState(false);
  const [recycleBinCount, setRecycleBinCount] = useState<number>(
    () => PtcRecycleBinService.getRecycleBinItems().length
  );

  // Button 4 (MODULE 04): Delete Funds & Global Move All Funds To Recycle Bin
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showGlobalDeleteConfirm, setShowGlobalDeleteConfirm] = useState(false);
  const [globalDeleteFyScope, setGlobalDeleteFyScope] = useState<string>('ALL');
  const [deleteModalTab, setDeleteModalTab] = useState<'select' | 'archived' | 'audit'>('select');
  const [deleteRecordKind, setDeleteRecordKind] = useState<
    'reserved_fund' | 'ledger_tx' | 'student_distribution' | 'class_distribution' | 'donation' | 'other_fund'
  >('reserved_fund');
  const [selectedDeleteId, setSelectedDeleteId] = useState<string>('');
  const [deleteAdminAuthorized, setDeleteAdminAuthorized] = useState(false);
  const [deleteAdminName, setDeleteAdminName] = useState('Muhammad Ismail (Head Teacher / Admin)');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Button 5: Dedicated Grants Rates Modal
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [ratesFinYear, setRatesFinYear] = useState<string>(
    () => StorageService.getSettings().academicYear || '2026-2027'
  );
  const [rateConsumableInput, setRateConsumableInput] = useState(
    String(StorageService.getPtcGrantRates().consumablePerClass)
  );
  const [ratePrettyRepairInput, setRatePrettyRepairInput] = useState(
    String(StorageService.getPtcGrantRates().prettyRepairPerClass)
  );
  const [rateCapitationInput, setRateCapitationInput] = useState(
    String(StorageService.getPtcGrantRates().capitationPerStudent)
  );
  const [ratesValidationError, setRatesValidationError] = useState<string | null>(null);
  const [ratesConfirmStep, setRatesConfirmStep] = useState(false);

  // Button 7: Share Report Modal
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareStatusMsg, setShareStatusMsg] = useState<string | null>(null);

  // Button 8: Export (PDF, JPG, A4 Page) Modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportOrientation, setExportOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [exportIncludeLedger, setExportIncludeLedger] = useState(true);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'jpg' | 'share' | null>(null);
  const [exportStatusMsg, setExportStatusMsg] = useState<string | null>(null);
  const exportPreviewWrapperRef = useRef<HTMLDivElement>(null);
  const [exportContainerWidth, setExportContainerWidth] = useState<number>(360);

  // Live Active Students & Classes from Centralized Database (Prompt 07 Part 6)
  const [liveActiveStudents, setLiveActiveStudents] = useState<Student[]>(() =>
    StorageService.getActiveStudents()
  );
  const [liveClasses, setLiveClasses] = useState<SchoolClass[]>(() =>
    StorageService.getClasses()
  );

  // Button 9: Student Fund Distribution State
  const [showStudentFundModal, setShowStudentFundModal] = useState(false);
  const [studentDistHistory, setStudentDistHistory] = useState<StudentFundDistributionRecord[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_STUDENT_DIST_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [sfDate, setSfDate] = useState(() => DateFormatter.todayIso());
  const [sfPurpose, setSfPurpose] = useState('Student Uniform / Notebooks / Scholarship Support');
  const [sfRequiredCountInput, setSfRequiredCountInput] = useState('5');
  const [sfPerStudentAmount, setSfPerStudentAmount] = useState('500');
  const [sfClassFilter, setSfClassFilter] = useState<string>('ALL');
  const [sfSelectedStudentIds, setSfSelectedStudentIds] = useState<string[]>([]);
  const [sfRefNo, setSfRefNo] = useState(() => `PTC-STD-${Date.now().toString().slice(-5)}`);
  const [sfApprovedBy, setSfApprovedBy] = useState('Muhammad Ismail (Head Teacher / PTC Secretary)');
  const [sfError, setSfError] = useState<string | null>(null);

  // Button 10: Class-wise Fund Distribution State (Do NOT auto-select all classes per Prompt 07)
  const [showClassFundModal, setShowClassFundModal] = useState(false);
  const [classDistHistory, setClassDistHistory] = useState<ClassFundDistributionRecord[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_CLASS_DIST_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [cfDate, setCfDate] = useState(() => DateFormatter.todayIso());
  const [cfPurpose, setCfPurpose] = useState('Classroom Learning Materials & Consumables');
  const [cfMethod, setCfMethod] = useState<'per_class' | 'total_equal'>('per_class');
  const [cfAmountInput, setCfAmountInput] = useState('2500');
  const [cfSelectedClassIds, setCfSelectedClassIds] = useState<string[]>([]);
  const [cfRefNo, setCfRefNo] = useState(() => `PTC-CLS-${Date.now().toString().slice(-5)}`);
  const [cfApprovedBy, setCfApprovedBy] = useState('Muhammad Ismail (Head Teacher / PTC Secretary)');
  const [cfError, setCfError] = useState<string | null>(null);

  // Button 11: Donate Fund State
  const [showDonateFundModal, setShowDonateFundModal] = useState(false);
  const [donationHistory, setDonationHistory] = useState<PtcDonationFundRecord[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_DONATION_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [dfDate, setDfDate] = useState(() => DateFormatter.todayIso());
  const [dfRecipientOrg, setDfRecipientOrg] = useState('');
  const [dfPurpose, setDfPurpose] = useState('School Welfare / Special Student Support');
  const [dfAmount, setDfAmount] = useState('');
  const [dfRefNo, setDfRefNo] = useState(() => `PTC-DON-${Date.now().toString().slice(-5)}`);
  const [dfNotes, setDfNotes] = useState('');
  const [dfApprovedBy, setDfApprovedBy] = useState('Muhammad Ismail (Head Teacher / PTC Chairman)');
  const [dfConfirmed, setDfConfirmed] = useState(false);
  const [dfReceiptUrl, setDfReceiptUrl] = useState<string | undefined>(undefined);
  const [dfReceiptName, setDfReceiptName] = useState<string | undefined>(undefined);
  const [dfError, setDfError] = useState<string | null>(null);
  const dfReceiptInputRef = useRef<HTMLInputElement>(null);

  // Button 12: Other Fund State
  const [showOtherFundModal, setShowOtherFundModal] = useState(false);
  const [otherFundHistory, setOtherFundHistory] = useState<PtcOtherFundRecord[]>(() => {
    try {
      const raw = localStorage.getItem(PTC_OTHER_FUND_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });
  const [ofDate, setOfDate] = useState(() => DateFormatter.todayIso());
  const [ofCategory, setOfCategory] = useState('Miscellaneous School Maintenance');
  const [ofDescription, setOfDescription] = useState('');
  const [ofRecipient, setOfRecipient] = useState('');
  const [ofAmount, setOfAmount] = useState('');
  const [ofRefNo, setOfRefNo] = useState(() => `PTC-OTH-${Date.now().toString().slice(-5)}`);
  const [ofNotes, setOfNotes] = useState('');
  const [ofApprovedBy, setOfApprovedBy] = useState('Muhammad Ismail (Head Teacher / PTC Secretary)');
  const [ofConfirmed, setOfConfirmed] = useState(false);
  const [ofDocUrl, setOfDocUrl] = useState<string | undefined>(undefined);
  const [ofDocName, setOfDocName] = useState<string | undefined>(undefined);
  const [ofError, setOfError] = useState<string | null>(null);
  const ofDocInputRef = useRef<HTMLInputElement>(null);

  const appendAuditLog = (entry: Omit<PtcAuditLogEntry, 'id' | 'timestamp'>) => {
    const full: PtcAuditLogEntry = {
      ...entry,
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs((prev) => {
      const next = [full, ...prev].slice(0, 150);
      try {
        localStorage.setItem(PTC_AUDIT_LOG_KEY, JSON.stringify(next));
      } catch {
        // ignore quota issues
      }
      return next;
    });
  };

  const persistArchivedItems = (next: ArchivedPtcItem[]) => {
    setArchivedItems(next);
    try {
      localStorage.setItem(PTC_ARCHIVED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistRateHistory = (next: PtcGrantRateHistoryEntry[]) => {
    setRateHistory(next);
    try {
      localStorage.setItem(PTC_RATE_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 4500);
  };

  const refresh = () => {
    setTransactions(StorageService.getFinances());
    setMembers(StorageService.getPtcMembers());
    setGrantRates(StorageService.getPtcGrantRates());
    setAllocationHistory(StorageService.getPtcGrantAllocations());
    try {
      const rawRes = localStorage.getItem(RESERVED_STORAGE_KEY);
      if (rawRes !== null) setReservedFunds(JSON.parse(rawRes));
      const rawSd = localStorage.getItem(PTC_STUDENT_DIST_KEY);
      if (rawSd !== null) setStudentDistHistory(JSON.parse(rawSd));
      const rawCd = localStorage.getItem(PTC_CLASS_DIST_KEY);
      if (rawCd !== null) setClassDistHistory(JSON.parse(rawCd));
      const rawDon = localStorage.getItem(PTC_DONATION_KEY);
      if (rawDon !== null) setDonationHistory(JSON.parse(rawDon));
      const rawOth = localStorage.getItem(PTC_OTHER_FUND_KEY);
      if (rawOth !== null) setOtherFundHistory(JSON.parse(rawOth));
      const rawAudit = localStorage.getItem(PTC_AUDIT_LOG_KEY);
      if (rawAudit !== null) setAuditLogs(JSON.parse(rawAudit));
    } catch {
      // ignore parse errors
    }
    setRecycleBinCount(PtcRecycleBinService.getRecycleBinItems().length);
    const classesList = StorageService.getClasses();
    setLiveClasses(classesList);
    setLiveClassesCount(classesList.length);
    const active = StorageService.getActiveStudents();
    setLiveActiveStudents(active);
    const uniqueIds = new Set(active.map((s) => s.id || s.admissionNo));
    setLiveActiveStudentsCount(uniqueIds.size);
  };

  useEffect(() => {
    refresh();
    window.addEventListener('gps-students-updated', refresh);
    window.addEventListener('gps-ptc-updated', refresh);
    return () => {
      window.removeEventListener('gps-students-updated', refresh);
      window.removeEventListener('gps-ptc-updated', refresh);
    };
  }, []);

  useEffect(() => {
    if (!showExportModal) return;
    const el = exportPreviewWrapperRef.current;
    if (!el) return;
    const updateW = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setExportContainerWidth(rect.width);
    };
    updateW();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateW);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateW);
    return () => window.removeEventListener('resize', updateW);
  }, [showExportModal, exportOrientation]);

  const saveReservedFundsList = (next: AllFundsReservedRecord[]) => {
    setReservedFunds(next);
    localStorage.setItem(RESERVED_STORAGE_KEY, JSON.stringify(next));
  };

  const isReceivedTx = (t: FinancialTransaction) =>
    t.type === 'Grant_Received' || t.type === 'Received';

  // Total Master Reserved Funds
  const masterTotalReserved = reservedFunds.reduce(
    (sum, r) => sum + Number(r.totalAmountReceived || 0),
    0
  );
  const masterAllocatedCapitation = reservedFunds.reduce(
    (sum, r) => sum + Number(r.allocatedCapitation || 0),
    0
  );
  const masterAllocatedConsumable = reservedFunds.reduce(
    (sum, r) => sum + Number(r.allocatedConsumable || 0),
    0
  );
  const masterAllocatedPrettyRepair = reservedFunds.reduce(
    (sum, r) => sum + Number(r.allocatedPrettyRepair || 0),
    0
  );
  const totalAllocatedSum =
    masterAllocatedCapitation + masterAllocatedConsumable + masterAllocatedPrettyRepair;
  const unallocatedBalance = Math.max(0, masterTotalReserved - totalAllocatedSum);

  // Overall totals across all 3 funds
  const totalReceived = transactions
    .filter((t) => isReceivedTx(t))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalWithdrawnExpense = transactions
    .filter((t) => !isReceivedTx(t))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const availableBalance = totalReceived - totalWithdrawnExpense;

  // Underlying Formula-Driven Automatic Grant Calculation (preserved for Grants Rates, Reports & Exports)
  const effectiveAvailableMasterFund = Math.max(masterTotalReserved, totalReceived);
  const autoGrantSummary = StorageService.calculateAutomaticPtcGrants({
    financialPeriod: autoFinPeriod,
    availableFundOverride: effectiveAvailableMasterFund,
    eligibleClassesOverride: liveClassesCount,
    activeStudentsOverride: liveActiveStudentsCount,
  });

  // Button 5 Handler: Open Dedicated Grants Rates Screen
  const handleOpenRatesModal = () => {
    setRatesFinYear(autoFinPeriod);
    setRateConsumableInput(String(grantRates.consumablePerClass));
    setRatePrettyRepairInput(String(grantRates.prettyRepairPerClass));
    setRateCapitationInput(String(grantRates.capitationPerStudent));
    setRatesValidationError(null);
    setRatesConfirmStep(false);
    setShowRatesModal(true);
  };

  const validateAndStageGrantRates = (e: React.FormEvent) => {
    e.preventDefault();
    const c = Number(rateConsumableInput);
    const p = Number(ratePrettyRepairInput);
    const cap = Number(rateCapitationInput);

    if (
      !Number.isFinite(c) ||
      !Number.isFinite(p) ||
      !Number.isFinite(cap) ||
      rateConsumableInput.trim() === '' ||
      ratePrettyRepairInput.trim() === '' ||
      rateCapitationInput.trim() === ''
    ) {
      setRatesValidationError('All grant rate values must be valid numbers.');
      return;
    }
    if (c < 0 || p < 0 || cap < 0) {
      setRatesValidationError('Grant rates cannot be negative.');
      return;
    }
    setRatesValidationError(null);
    setRatesConfirmStep(true);
  };

  const handleConfirmSaveGrantRates = () => {
    const prevRates = { ...grantRates };
    const nextRates: PtcGrantRatesConfig = {
      consumablePerClass: Math.round(Number(rateConsumableInput)),
      prettyRepairPerClass: Math.round(Number(ratePrettyRepairInput)),
      capitationPerStudent: Math.round(Number(rateCapitationInput)),
    };
    const saved = StorageService.savePtcGrantRates(nextRates);
    setAutoFinPeriod(ratesFinYear);

    const histEntry: PtcGrantRateHistoryEntry = {
      id: `rate-hist-${Date.now()}`,
      changedAt: new Date().toISOString(),
      financialYear: ratesFinYear,
      changedBy: 'Head Teacher / Admin',
      previousRates: prevRates,
      newRates: saved,
    };
    persistRateHistory([histEntry, ...rateHistory].slice(0, 50));

    appendAuditLog({
      action: 'GRANT_RATES_UPDATED',
      authorizedBy: 'Head Teacher / Admin',
      financialYear: ratesFinYear,
      details: `Updated grant rates for FY ${ratesFinYear}: Consumable Rs.${saved.consumablePerClass.toLocaleString()}/class, Pretty Repair Rs.${saved.prettyRepairPerClass.toLocaleString()}/class, Capitation Rs.${saved.capitationPerStudent.toLocaleString()}/student. Historical calculations preserved.`,
    });

    refresh();
    setRatesConfirmStep(false);
    setShowRatesModal(false);
    showToast(`PTC Grant Rates saved for FY ${ratesFinYear} (rate history preserved)!`);
  };

  const getFundStats = (fundType: PtcFundType) => {
    const fundTxs = transactions.filter((t) => (t.fundType || 'Capitation Grant') === fundType);
    const received = fundTxs
      .filter((t) => isReceivedTx(t))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const withdraw = fundTxs
      .filter((t) => !isReceivedTx(t))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const balance = received - withdraw;
    return { received, withdraw, balance, count: fundTxs.length };
  };

  const getProductsForFund = (fundType: PtcFundType): string[] => {
    const match = THREE_PTC_FUNDS.find((f) => f.fundType === fundType);
    return match ? match.products : CAPITATION_PRODUCTS;
  };

  // Button 1 Handler: Save "All Funds Received" (preserves exact existing financial operation + duplicate guard)
  const handleSaveAllFundsReserved = (e: React.FormEvent) => {
    e.preventDefault();
    setResFormError(null);
    const totalAmt = Math.max(0, Number(resTotalAmount) || 0);
    if (!resFundName.trim()) {
      setResFormError('Please enter a valid Fund Name.');
      return;
    }
    if (totalAmt <= 0) {
      setResFormError('Total Amount Received must be greater than Rs. 0.');
      return;
    }

    const normalizedRef = resRefNo.trim().toLowerCase();
    const normalizedFy = resFinYear.trim().toLowerCase();
    const duplicate = reservedFunds.find((r) => {
      const sameRef =
        normalizedRef.length > 0 &&
        (r.referenceNumber || '').trim().toLowerCase() === normalizedRef &&
        (r.financialYear || '').trim().toLowerCase() === normalizedFy;
      const sameExact =
        (r.fundName || '').trim().toLowerCase() === resFundName.trim().toLowerCase() &&
        r.dateReceived === resDate &&
        Number(r.totalAmountReceived) === totalAmt;
      return sameRef || sameExact;
    });

    if (duplicate) {
      setResFormError(
        `Duplicate receipt blocked: Reference "${duplicate.referenceNumber || duplicate.fundName}" (Rs. ${Number(
          duplicate.totalAmountReceived
        ).toLocaleString()} on ${DateFormatter.format(duplicate.dateReceived)}) is already recorded for FY ${duplicate.financialYear}.`
      );
      return;
    }

    const newRec: AllFundsReservedRecord = {
      id: `res-${Date.now()}`,
      fundName: resFundName.trim(),
      financialYear: resFinYear.trim(),
      dateReceived: resDate,
      totalAmountReceived: totalAmt,
      referenceNumber: resRefNo.trim(),
      remarks: resRemarks.trim(),
      receiptDataUrl: resReceiptUrl,
      receiptFileName: resReceiptName,
      allocatedCapitation: Math.round(totalAmt * 0.4),
      allocatedConsumable: Math.round(totalAmt * 0.3),
      allocatedPrettyRepair: totalAmt - Math.round(totalAmt * 0.4) - Math.round(totalAmt * 0.3),
    };

    saveReservedFundsList([newRec, ...reservedFunds]);
    appendAuditLog({
      action: 'FUND_RECEIVED',
      authorizedBy: 'Head Teacher / Admin',
      financialYear: newRec.financialYear,
      recordId: newRec.id,
      amount: totalAmt,
      details: `Recorded "${newRec.fundName}" (Ref: ${newRec.referenceNumber || 'N/A'}) — Rs. ${totalAmt.toLocaleString()}`,
    });
    setShowAllFundsModal(false);
    setResFormError(null);
    showToast(`Recorded Rs. ${totalAmt.toLocaleString()} in All Funds Received (${resFinYear})!`);
  };

  // Button 2 Handler: Open & Save "Divide Funds" (preserves exact distribution workflow + balance & duplicate guards)
  const openDivideFundsModal = () => {
    setDivCapitation(String(masterAllocatedCapitation));
    setDivConsumable(String(masterAllocatedConsumable));
    setDivPrettyRepair(String(masterAllocatedPrettyRepair));
    setDivideError(null);
    setShowDivideModal(true);
  };

  const handleSaveDivideFunds = (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Math.max(0, Number(divCapitation) || 0);
    const con = Math.max(0, Number(divConsumable) || 0);
    const rep = Math.max(0, Number(divPrettyRepair) || 0);
    const sum = cap + con + rep;

    if (sum > masterTotalReserved) {
      setDivideError(
        `Insufficient PTC Fund Balance: Total allocation (Rs. ${sum.toLocaleString()}) cannot exceed Total Received Funds (Rs. ${masterTotalReserved.toLocaleString()}). Shortfall: Rs. ${(
          sum - masterTotalReserved
        ).toLocaleString()}.`
      );
      return;
    }

    if (reservedFunds.length > 0) {
      const updated = reservedFunds.map((item, idx) =>
        idx === 0
          ? {
              ...item,
              allocatedCapitation: cap,
              allocatedConsumable: con,
              allocatedPrettyRepair: rep,
            }
          : {
              ...item,
              allocatedCapitation: 0,
              allocatedConsumable: 0,
              allocatedPrettyRepair: 0,
            }
      );
      saveReservedFundsList(updated);
    }

    // Also record or update the Grant_Received entries so the 3 grant cards reflect the divided allocation without duplicate deductions
    const today = DateFormatter.todayIso();
    const grantAllocations: { fundType: PtcFundType; amount: number; code: string }[] = [
      { fundType: 'Capitation Grant', amount: cap, code: 'DIV-CAP' },
      { fundType: 'Classroom Consumable Grant', amount: con, code: 'DIV-CON' },
      { fundType: 'Petty Repair Grant', amount: rep, code: 'DIV-REP' },
    ];

    grantAllocations.forEach((alloc) => {
      const currentStats = getFundStats(alloc.fundType);
      const diff = alloc.amount - currentStats.received;
      if (diff > 0) {
        StorageService.addFinance({
          id: `ft-div-${alloc.code}-${Date.now()}`,
          fundType: alloc.fundType,
          date: today,
          title: `Allocated via Divide Funds (${alloc.fundType})`,
          productName: 'Divided Fund Allocation',
          type: 'Grant_Received',
          amount: diff,
          voucherNo: `${alloc.code}-${Date.now().toString().slice(-4)}`,
          receiptNo: `${alloc.code}-${Date.now().toString().slice(-4)}`,
          category: 'Grant',
          approvedBy: 'PTC Council Fund Division',
          remarks: `Allocated Rs. ${alloc.amount.toLocaleString()} out of Rs. ${masterTotalReserved.toLocaleString()}`,
        });
      }
    });

    appendAuditLog({
      action: 'FUNDS_DIVIDED',
      authorizedBy: 'Head Teacher / Admin',
      financialYear: autoFinPeriod,
      amount: sum,
      details: `Divided Rs. ${sum.toLocaleString()} (Capitation: Rs.${cap.toLocaleString()}, Consumable: Rs.${con.toLocaleString()}, Pretty Repair: Rs.${rep.toLocaleString()})`,
    });

    refresh();
    setShowDivideModal(false);
    showToast(
      `Funds divided! Capitation: Rs.${cap.toLocaleString()}, Consumable: Rs.${con.toLocaleString()}, Pretty Repair: Rs.${rep.toLocaleString()}`
    );
  };

  // Button 3 Handler (MODULE 05): Open PTC Fund Recycle Bin (never deletes or resets data on open)
  const openRecycleBinModal = () => {
    setRecycleBinCount(PtcRecycleBinService.getRecycleBinItems().length);
    setShowRecycleBinModal(true);
  };

  // Button 4 Handler (MODULE 04): Delete Funds / Move All Funds To Recycle Bin
  const openDeleteFundsModal = (
    preselectKind:
      | 'reserved_fund'
      | 'ledger_tx'
      | 'student_distribution'
      | 'class_distribution'
      | 'donation'
      | 'other_fund' = 'reserved_fund',
    preselectId: string = ''
  ) => {
    setDeleteModalTab('select');
    setDeleteRecordKind(preselectKind);
    if (preselectId) {
      setSelectedDeleteId(preselectId);
    } else if (preselectKind === 'reserved_fund') {
      setSelectedDeleteId(reservedFunds[0]?.id || '');
    } else if (preselectKind === 'ledger_tx') {
      setSelectedDeleteId(transactions[0]?.id || '');
    } else if (preselectKind === 'student_distribution') {
      setSelectedDeleteId(studentDistHistory[0]?.id || '');
    } else if (preselectKind === 'class_distribution') {
      setSelectedDeleteId(classDistHistory[0]?.id || '');
    } else if (preselectKind === 'donation') {
      setSelectedDeleteId(donationHistory[0]?.id || '');
    } else {
      setSelectedDeleteId(otherFundHistory[0]?.id || '');
    }
    setDeleteAdminAuthorized(false);
    setDeleteReason('');
    setDeleteError(null);
    setShowDeleteModal(true);
  };

  const handleExecuteGlobalMoveToRecycleBin = () => {
    const res = PtcRecycleBinService.moveAllFundsToRecycleBin({
      deletedBy: deleteAdminName.trim() || 'Head Teacher / Admin',
      reason: deleteReason.trim() || 'Global Move All Funds To Recycle Bin',
      financialYearFilter: globalDeleteFyScope,
    });
    setShowGlobalDeleteConfirm(false);
    setShowDeleteModal(false);
    refresh();
    if (res.ok) {
      if (res.movedCount === 0) {
        showToast('No active PTC Fund records found to move to Recycle Bin.');
      } else {
        showToast(
          `Moved ${res.movedCount} PTC Fund record(s) across all categories into Recycle Bin. You can restore them anytime.`
        );
      }
    } else {
      showToast(res.errorMessage || 'Could not move funds to Recycle Bin.');
    }
  };

  const selectedReservedForDelete = useMemo(
    () => reservedFunds.find((r) => r.id === selectedDeleteId),
    [reservedFunds, selectedDeleteId]
  );
  const selectedTxForDelete = useMemo(
    () => transactions.find((t) => t.id === selectedDeleteId),
    [transactions, selectedDeleteId]
  );

  const handleConfirmArchiveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!deleteAdminAuthorized) {
      setDeleteError('Administrator / Head Teacher authorization is required before moving a financial record to Recycle Bin.');
      return;
    }
    if (!deleteAdminName.trim()) {
      setDeleteError('Please enter the authorized Administrator / Head Teacher name.');
      return;
    }
    if (!deleteReason.trim()) {
      setDeleteError('Please provide an audit reason before moving this record to Recycle Bin.');
      return;
    }
    if (!selectedDeleteId) {
      setDeleteError('Please select a specific fund record to move to Recycle Bin.');
      return;
    }

    const res = PtcRecycleBinService.moveSingleRecordToRecycleBin({
      recordKind: deleteRecordKind,
      recordId: selectedDeleteId,
      deletedBy: deleteAdminName.trim(),
      reason: deleteReason.trim(),
    });

    if (!res.ok) {
      setDeleteError(res.errorMessage || 'Failed to move record to Recycle Bin.');
      return;
    }

    refresh();
    setSelectedDeleteId('');
    setDeleteReason('');
    setDeleteAdminAuthorized(false);
    showToast(
      `Moved ${res.movedCount} record(s) to PTC Fund Recycle Bin. You can restore them anytime from Recycle Bin.`
    );
  };

  const handleRestoreArchivedItem = (item: ArchivedPtcItem) => {
    if (item.kind === 'reserved_fund' && item.reservedRecord) {
      saveReservedFundsList([item.reservedRecord, ...reservedFunds]);
      appendAuditLog({
        action: 'RECORD_RESTORED',
        authorizedBy: deleteAdminName.trim() || 'Head Teacher / Admin',
        financialYear: item.reservedRecord.financialYear,
        recordId: item.reservedRecord.id,
        amount: item.reservedRecord.totalAmountReceived,
        details: `Restored Master Fund Receipt "${item.reservedRecord.fundName}" (Rs. ${item.reservedRecord.totalAmountReceived.toLocaleString()}) from Archive.`,
      });
    } else if (item.kind === 'ledger_tx' && item.txRecord) {
      StorageService.addFinance(item.txRecord);
      refresh();
      appendAuditLog({
        action: 'RECORD_RESTORED',
        authorizedBy: deleteAdminName.trim() || 'Head Teacher / Admin',
        financialYear: autoFinPeriod,
        recordId: item.txRecord.id,
        amount: Number(item.txRecord.amount || 0),
        details: `Restored Ledger Transaction "${item.txRecord.title || item.txRecord.productName}" (Rs. ${Number(item.txRecord.amount || 0).toLocaleString()}) from Archive.`,
      });
    }
    persistArchivedItems(archivedItems.filter((a) => a.archiveId !== item.archiveId));
    showToast('Archived financial record restored to active PTC ledger!');
  };

  const handlePermanentPurgeArchivedItem = (item: ArchivedPtcItem) => {
    persistArchivedItems(archivedItems.filter((a) => a.archiveId !== item.archiveId));
    appendAuditLog({
      action: 'RECORD_DELETED',
      authorizedBy: deleteAdminName.trim() || 'Head Teacher / Admin',
      financialYear: item.reservedRecord?.financialYear || autoFinPeriod,
      recordId: item.reservedRecord?.id || item.txRecord?.id,
      amount: item.reservedRecord?.totalAmountReceived || Number(item.txRecord?.amount || 0),
      details: `Permanently purged previously archived record (${item.reservedRecord?.fundName || item.txRecord?.title || item.archiveId}).`,
    });
    showToast('Archived record permanently purged and recorded in Audit Log.');
  };

  // Step 3 Handler: Open Add Expense / Receipt or Add Products Modal
  const openAddTxForFund = (
    fundType: PtcFundType,
    defaultType: 'Grant_Received' | 'Expense' = 'Expense',
    mode: 'expense_receipt' | 'products' = 'expense_receipt'
  ) => {
    const prods = getProductsForFund(fundType);
    setTxFundType(fundType);
    setTxType(defaultType);
    setTxModalMode(mode);
    setTxProductSelected(prods[0]);
    setTxQuantity('1');
    setTxTitle(mode === 'products' ? `${prods[0]} (Qty: 1)` : '');
    setTxAmount('');
    setTxVoucherNo(`REC-${Date.now().toString().slice(-4)}`);
    setTxReceiptImageUrl(undefined);
    setTxReceiptFileName(undefined);
    setShowTxModal(true);
  };

  const handleUploadReceiptFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'reserved' | 'tx'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const folderSub =
        target === 'reserved'
          ? 'PTC Fund/Receipts'
          : txType === 'Grant_Received'
          ? 'PTC Fund/Receipts'
          : 'PTC Fund/Expenses';
      const res = await readFileAsDataUrl(file, folderSub, 'PTC Fund Module');
      if (target === 'reserved') {
        setResReceiptUrl(res.dataUrl);
        setResReceiptName(res.filename);
      } else {
        setTxReceiptImageUrl(res.dataUrl);
        setTxReceiptFileName(res.filename);
      }
      showToast(`Uploaded ${res.filename} to GPS Chambai/${folderSub}`);
    } catch {
      // ignore
    }
  };

  const handleSaveTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle =
      txTitle.trim() ||
      `${txProductSelected}${Number(txQuantity) > 1 ? ` (Qty: ${txQuantity})` : ''}`;
    if (!finalTitle || !txAmount) return;

    const record: FinancialTransaction = {
      id: `ft-${Date.now()}`,
      fundType: txFundType,
      date: txDate,
      title: finalTitle,
      productName: `${txProductSelected} (Qty: ${txQuantity || '1'})`,
      type: txType,
      amount: Math.max(0, Number(txAmount) || 0),
      voucherNo: txVoucherNo.trim() || `REC-${Date.now().toString().slice(-4)}`,
      receiptNo: txVoucherNo.trim() || `REC-${Date.now().toString().slice(-4)}`,
      category: txType === 'Grant_Received' ? 'Grant' : 'Stationery',
      approvedBy: 'Malik Noor Muhammad Khan (PTC Chairman) & Muhammad Ismail (PSHT)',
      remarks: txReceiptFileName
        ? `Product: ${txProductSelected} | Qty: ${txQuantity} | Receipt: ${txReceiptFileName}`
        : `Product: ${txProductSelected} | Qty: ${txQuantity}`,
    };
    StorageService.addFinance(record);
    refresh();
    setShowTxModal(false);
    setTxTitle('');
    setTxAmount('');
    showToast(`Saved ${txType === 'Expense' ? 'Expense' : 'Receipt'} for ${txFundType}!`);
  };

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    StorageService.addPtcMember({
      id: `ptc-${Date.now()}`,
      name: memberName.trim(),
      role: memberRole,
      designation: memberRole,
      cnic: memberCnic.trim(),
      contactNo: memberContact.trim(),
      mobileNo: memberContact.trim(),
    });
    refresh();
    setShowMemberModal(false);
    setMemberName('');
  };

  const filteredTransactions =
    selectedFundFilter === 'ALL'
      ? transactions
      : transactions.filter((t) => (t.fundType || 'Capitation Grant') === selectedFundFilter);

  const buildMasterFundAllocationReportHtml = (includeLedger: boolean = true) => {
    const receiptsRows =
      reservedFunds.length > 0
        ? reservedFunds
            .map(
              (r, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td><strong>${r.fundName}</strong><br/><span style="font-size:10px;color:#475569;">${r.remarks || ''}</span></td>
            <td style="text-align:center;">${r.financialYear}</td>
            <td style="text-align:center;">${DateFormatter.format(r.dateReceived)}</td>
            <td>${r.referenceNumber || '-'}</td>
            <td style="text-align:right;font-weight:800;color:#15803d;">Rs. ${Number(r.totalAmountReceived || 0).toLocaleString()}</td>
          </tr>
        `
            )
            .join('')
        : `<tr><td colspan="6" style="text-align:center;color:#64748b;">No fund receipts recorded yet.</td></tr>`;

    const grantRateRows = autoGrantSummary.lineItems
      .map(
        (item) => `
          <tr>
            <td><strong>${item.grantCategory}</strong></td>
            <td style="text-align:center;">${item.quantity} ${item.quantityUnit}</td>
            <td style="text-align:right;">Rs. ${item.rate.toLocaleString()} / ${item.quantityUnit === 'Classes' ? 'Class' : 'Student'}</td>
            <td>${item.calculationLabel}</td>
            <td style="text-align:right;font-weight:800;">Rs. ${item.totalAmount.toLocaleString()}</td>
          </tr>
        `
      )
      .join('');

    const distributionRows = THREE_PTC_FUNDS.map((f) => {
      const st = getFundStats(f.fundType);
      const masterDiv =
        f.fundType === 'Capitation Grant'
          ? masterAllocatedCapitation
          : f.fundType === 'Classroom Consumable Grant'
          ? masterAllocatedConsumable
          : masterAllocatedPrettyRepair;
      return `
        <tr>
          <td><strong>${f.displayLabel}</strong> <span class="urdu-text" style="font-size:11px;color:#334155;">(${f.urduLabel})</span></td>
          <td style="text-align:right;font-weight:700;">Rs. ${masterDiv.toLocaleString()}</td>
          <td style="text-align:right;color:#15803d;font-weight:700;">Rs. ${st.received.toLocaleString()}</td>
          <td style="text-align:right;color:#b91c1c;font-weight:700;">Rs. ${st.withdraw.toLocaleString()}</td>
          <td style="text-align:right;color:#1d4ed8;font-weight:900;">Rs. ${st.balance.toLocaleString()}</td>
        </tr>
      `;
    }).join('');

    const txRows = filteredTransactions
      .map((t, idx) => {
        const isRec = isReceivedTx(t);
        return `
        <tr style="page-break-inside:avoid;">
          <td style="text-align:center;">${idx + 1}</td>
          <td>${DateFormatter.format(t.date)}</td>
          <td><strong>${t.fundType || 'Capitation Grant'}</strong></td>
          <td>${t.voucherNo || t.receiptNo || '-'}</td>
          <td><strong>${t.title || t.productName || '-'}</strong><br/><span style="font-size:10px;color:#475569;">${t.remarks || ''}</span></td>
          <td style="text-align:right;color:${isRec ? '#15803d' : '#b91c1c'};font-weight:800;">
            ${isRec ? '+' : '-'} Rs. ${Number(t.amount || 0).toLocaleString()}
          </td>
        </tr>
      `;
      })
      .join('');

    return `
      <style>
        .ptc-summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
        .ptc-summary-box { border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; page-break-inside: avoid; }
        .ptc-summary-label { font-size: 9.5px; font-weight: 800; text-transform: uppercase; color: #475569; }
        .ptc-summary-val { font-size: 13.5px; font-weight: 900; margin-top: 3px; }
        .ptc-sec-heading { font-size: 12.5px; font-weight: 800; color: #0f172a; margin: 12px 0 6px 0; border-left: 4px solid #047857; padding-left: 8px; }
        table { width: 100%; table-layout: auto; word-wrap: break-word; }
      </style>

      <div style="margin-bottom:10px;padding:8px 10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;font-size:11.5px;">
        <strong>School:</strong> Govt. Primary School Chambai Kohat &nbsp;|&nbsp;
        <strong>EMIS Code:</strong> 16454 &nbsp;|&nbsp;
        <strong>Financial Year:</strong> ${autoFinPeriod} &nbsp;|&nbsp;
        <strong>Eligible Classes:</strong> ${liveClassesCount} &nbsp;|&nbsp;
        <strong>Active Students:</strong> ${liveActiveStudentsCount}
      </div>

      <div class="ptc-summary-grid">
        <div class="ptc-summary-box">
          <div class="ptc-summary-label">Total Received (Master)</div>
          <div class="ptc-summary-val" style="color:#15803d;">Rs. ${masterTotalReserved.toLocaleString()}</div>
        </div>
        <div class="ptc-summary-box">
          <div class="ptc-summary-label">Total Allocated (3 Grants)</div>
          <div class="ptc-summary-val" style="color:#1d4ed8;">Rs. ${totalAllocatedSum.toLocaleString()}</div>
        </div>
        <div class="ptc-summary-box">
          <div class="ptc-summary-label">Unallocated Balance</div>
          <div class="ptc-summary-val" style="color:#0f172a;">Rs. ${unallocatedBalance.toLocaleString()}</div>
        </div>
        <div class="ptc-summary-box">
          <div class="ptc-summary-label">Net Ledger Balance</div>
          <div class="ptc-summary-val" style="color:${availableBalance < 0 ? '#b91c1c' : '#047857'};">Rs. ${availableBalance.toLocaleString()}</div>
        </div>
      </div>

      <div class="ptc-sec-heading">1. Master Fund Receipts (All Funds Received)</div>
      <table>
        <thead>
          <tr>
            <th style="width:32px;text-align:center;">#</th>
            <th>Fund Name &amp; Remarks</th>
            <th style="width:76px;text-align:center;">FY</th>
            <th style="width:82px;text-align:center;">Date</th>
            <th style="width:110px;">Ref No.</th>
            <th style="width:105px;text-align:right;">Amount (PKR)</th>
          </tr>
        </thead>
        <tbody>${receiptsRows}</tbody>
      </table>

      <div class="ptc-sec-heading">2. Fund Distribution &amp; 3-Grant Balances</div>
      <table>
        <thead>
          <tr>
            <th>Grant Category</th>
            <th style="text-align:right;">Master Divided</th>
            <th style="text-align:right;">Ledger Received</th>
            <th style="text-align:right;">Expenses</th>
            <th style="text-align:right;">Remaining Balance</th>
          </tr>
        </thead>
        <tbody>${distributionRows}</tbody>
      </table>

      <div class="ptc-sec-heading">3. Official Grant Rates &amp; Formula Reference (FY ${autoFinPeriod})</div>
      <table>
        <thead>
          <tr>
            <th>Grant Category</th>
            <th style="text-align:center;">Live Basis</th>
            <th style="text-align:right;">Official Rate</th>
            <th>Formula</th>
            <th style="text-align:right;">Calculated Amount</th>
          </tr>
        </thead>
        <tbody>
          ${grantRateRows}
          <tr style="background:#f1f5f9;font-weight:900;">
            <td colspan="4" style="text-align:right;">Formula Total Required (3 Grants)</td>
            <td style="text-align:right;">Rs. ${autoGrantSummary.totalAllocatedGrants.toLocaleString()}</td>
          </tr>
        </tbody>
      </table>

      ${
        includeLedger
          ? `
        <div class="ptc-sec-heading">4. PTC Fund Cashbook &amp; Transaction Ledger (${filteredTransactions.length} Records)</div>
        <table>
          <thead>
            <tr>
              <th style="width:30px;text-align:center;">#</th>
              <th style="width:76px;">Date</th>
              <th style="width:120px;">Fund Category</th>
              <th style="width:86px;">Receipt No</th>
              <th>Product / Description</th>
              <th style="width:105px;text-align:right;">Amount (PKR)</th>
            </tr>
          </thead>
          <tbody>${txRows}</tbody>
        </table>
      `
          : ''
      }
    `;
  };

  const buildPlainTextShareSummary = () => {
    return [
      `GOVT. PRIMARY SCHOOL CHAMBAI KOHAT (EMIS: 16454)`,
      `PTC MASTER FUND ALLOCATION REPORT — FY ${autoFinPeriod}`,
      `----------------------------------------`,
      `Total Funds Received (Master): Rs. ${masterTotalReserved.toLocaleString()}`,
      `Total Allocated (3 Grants): Rs. ${totalAllocatedSum.toLocaleString()}`,
      `Unallocated Balance: Rs. ${unallocatedBalance.toLocaleString()}`,
      `Ledger Received: Rs. ${totalReceived.toLocaleString()} | Expenses: Rs. ${totalWithdrawnExpense.toLocaleString()} | Net Balance: Rs. ${availableBalance.toLocaleString()}`,
      `----------------------------------------`,
      `3-GRANT ALLOCATION BREAKDOWN:`,
      `1. Capitation Grant: Rs. ${masterAllocatedCapitation.toLocaleString()} (Rate: Rs. ${grantRates.capitationPerStudent.toLocaleString()}/student × ${liveActiveStudentsCount} active students)`,
      `2. Classroom Consumable Grant: Rs. ${masterAllocatedConsumable.toLocaleString()} (Rate: Rs. ${grantRates.consumablePerClass.toLocaleString()}/class × ${liveClassesCount} classes)`,
      `3. Pretty Repair Grant: Rs. ${masterAllocatedPrettyRepair.toLocaleString()} (Rate: Rs. ${grantRates.prettyRepairPerClass.toLocaleString()}/class × ${liveClassesCount} classes)`,
      `----------------------------------------`,
      `Generated on ${DateFormatter.todayFormatted()}`,
    ].join('\n');
  };

  // Button 6 Handler: Print Preview (A4 Fit-in-Width)
  const handlePrintMasterFundAllocation = () => {
    printHtmlDocument(
      `Master PTC Fund Allocation Report — FY ${autoFinPeriod}`,
      buildMasterFundAllocationReportHtml(true),
      'portrait',
      true,
      'PTC Fund/Allocations'
    );
  };

  // Button 7 Handler: Native Share & Multi-Target Share Modal
  const handleNativeSharePdfReport = async () => {
    setShareBusy(true);
    setShareStatusMsg(null);
    const title = `PTC Master Fund Allocation Report — FY ${autoFinPeriod}`;
    const summaryText = buildPlainTextShareSummary();
    const safeFileName = `GPS_Chambai_PTC_Master_Allocation_${autoFinPeriod.replace(/[^a-zA-Z0-9-]/g, '_')}.pdf`;

    try {
      const fullHtml = buildOfficialPrintHtml(
        title,
        buildMasterFundAllocationReportHtml(true),
        'portrait',
        true
      );
      let pdfBlob: Blob;
      try {
        const canvas = await renderHtmlOrElementToVisualCanvas(fullHtml, 'portrait');
        pdfBlob = canvasToPdfBlob(canvas, 'portrait');
      } catch {
        pdfBlob = generateRealPdfBlobFromHtml(title, fullHtml, 'portrait');
      }

      const fileObj = new File([pdfBlob], safeFileName, { type: 'application/pdf' });

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          if (navigator.canShare && navigator.canShare({ files: [fileObj] })) {
            await navigator.share({
              title,
              text: summaryText,
              files: [fileObj],
            });
            setShareStatusMsg('Shared A4 PDF report via system share sheet.');
            return;
          }
          await navigator.share({
            title,
            text: summaryText,
          });
          setShareStatusMsg('Shared report summary via system share sheet.');
          return;
        } catch (err: any) {
          if (err && err.name === 'AbortError') {
            setShareStatusMsg('Share cancelled by user.');
            return;
          }
        }
      }

      // Graceful fallback when native Web Share API is unavailable in desktop browser
      await shareDocumentOrFile({
        title,
        text: summaryText,
        fileBlob: pdfBlob,
        filename: safeFileName,
        mimeType: 'application/pdf',
      });
      setShareStatusMsg('Opened sharing target with formatted PTC fund allocation report.');
    } catch {
      setShareStatusMsg('Could not open native share sheet. Use WhatsApp, Email, Copy, or Save PDF below.');
    } finally {
      setShareBusy(false);
    }
  };

  // Button 8 Handlers: Export (PDF, JPG, A4 Page)
  const handleExportMasterPdf = async () => {
    setExportBusy('pdf');
    setExportStatusMsg(null);
    const title = `PTC Master Fund Allocation Report — FY ${autoFinPeriod}`;
    const safeFile = `GPS_Chambai_PTC_Allocation_${autoFinPeriod.replace(/[^a-zA-Z0-9-]/g, '_')}_${exportOrientation}.pdf`;
    try {
      const res = await exportVisualHtmlToPdf(
        title,
        buildMasterFundAllocationReportHtml(exportIncludeLedger),
        {
          orientation: exportOrientation,
          includeHeader: true,
          customFileName: safeFile,
          subFolder: 'GPS Chambai/PTC Fund/Allocations',
          moduleName: 'PTC Fund & Council',
        }
      );
      if (res.ok) {
        setExportStatusMsg(`Exported A4 PDF (${res.filename}) to ${res.folderPath}`);
        showToast(`Saved A4 PDF: ${res.filename}`);
      } else {
        setExportStatusMsg('PDF export failed. Please try again.');
      }
    } catch {
      const fallback = exportAndSaveRealPdf(
        title,
        buildMasterFundAllocationReportHtml(exportIncludeLedger),
        {
          landscape: exportOrientation === 'landscape',
          folderSubPath: 'PTC Fund/Allocations',
          moduleSource: 'PTC Fund & Council',
        }
      );
      setExportStatusMsg(`Exported A4 PDF (${fallback.filename}) to ${fallback.folderPath}`);
      showToast(`Saved A4 PDF: ${fallback.filename}`);
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportMasterJpg = async () => {
    setExportBusy('jpg');
    setExportStatusMsg(null);
    const title = `PTC Master Fund Allocation Report — FY ${autoFinPeriod}`;
    const safeFile = `GPS_Chambai_PTC_Allocation_${autoFinPeriod.replace(/[^a-zA-Z0-9-]/g, '_')}_${exportOrientation}.jpg`;
    try {
      const res = await exportVisualHtmlToJpg(
        title,
        buildMasterFundAllocationReportHtml(exportIncludeLedger),
        {
          orientation: exportOrientation,
          includeHeader: true,
          customFileName: safeFile,
          subFolder: 'GPS Chambai/PTC Fund/Allocations',
          moduleName: 'PTC Fund & Council',
        }
      );
      if (res.ok) {
        setExportStatusMsg(`Exported High-Quality A4 JPG (${res.filename}) to ${res.folderPath}`);
        showToast(`Saved High-Quality JPG: ${res.filename}`);
      } else {
        setExportStatusMsg('JPG export failed. Please try again.');
      }
    } catch {
      setExportStatusMsg('Could not render JPG image. Please try exporting as PDF.');
    } finally {
      setExportBusy(null);
    }
  };

  const handleShareFromExportModal = async () => {
    setExportBusy('share');
    setExportStatusMsg(null);
    const title = `PTC Master Fund Allocation Report — FY ${autoFinPeriod}`;
    const safeFile = `GPS_Chambai_PTC_Allocation_${autoFinPeriod.replace(/[^a-zA-Z0-9-]/g, '_')}.pdf`;
    try {
      const fullHtml = buildOfficialPrintHtml(
        title,
        buildMasterFundAllocationReportHtml(exportIncludeLedger),
        exportOrientation,
        true
      );
      const canvas = await renderHtmlOrElementToVisualCanvas(fullHtml, exportOrientation);
      const pdfBlob = canvasToPdfBlob(canvas, exportOrientation);
      await shareDocumentOrFile({
        title,
        text: buildPlainTextShareSummary(),
        fileBlob: pdfBlob,
        filename: safeFile,
        mimeType: 'application/pdf',
      });
      setExportStatusMsg('Opened share options with generated A4 PDF report.');
    } catch {
      setExportStatusMsg('Share cancelled or unavailable on this browser.');
    } finally {
      setExportBusy(null);
    }
  };

  const handlePrintFinancialReport = () => {
    handlePrintMasterFundAllocation();
  };

  const handleExportPdf = () => {
    const res = exportAndSaveRealPdf(
      'PTC_Fund_Financial_Report',
      buildMasterFundAllocationReportHtml(true),
      {
        folderSubPath: 'PTC Fund/Receipts',
        moduleSource: 'PTC Fund & Council',
      }
    );
    showToast(`Saved ${res.filename} to ${res.folderPath}`);
  };

  const handleExportWord = () => {
    const res = exportAndSaveWordDoc(
      'PTC_Fund_Financial_Report',
      buildMasterFundAllocationReportHtml(true),
      {
        folderSubPath: 'PTC Fund/Receipts',
        moduleSource: 'PTC Fund & Council',
      }
    );
    showToast(`Exported ${res.filename} to ${res.folderPath}`);
  };

  const exportPreviewFullHtml = useMemo(() => {
    if (!showExportModal) return '';
    return buildOfficialPrintHtml(
      `PTC Master Fund Allocation Report — FY ${autoFinPeriod}`,
      buildMasterFundAllocationReportHtml(exportIncludeLedger),
      exportOrientation,
      true
    );
  }, [
    showExportModal,
    autoFinPeriod,
    exportIncludeLedger,
    exportOrientation,
    reservedFunds,
    transactions,
    grantRates,
    liveClassesCount,
    liveActiveStudentsCount,
  ]);

  useModuleBottomActions(
    'ptc_fund',
    [
      {
        id: 'ptc_add_fund',
        label: 'All Funds',
        labelUr: 'وصول فنڈز',
        icon: <Wallet size={15} />,
        variant: 'primary',
        onClick: () => {
          setResFormError(null);
          setShowAllFundsModal(true);
        },
      },
      {
        id: 'ptc_recycle_bin',
        label: 'Recycle Bin',
        labelUr: 'ری سائیکل بن',
        icon: <RotateCcw size={15} />,
        variant: 'warning',
        badge: recycleBinCount,
        onClick: openRecycleBinModal,
      },
      {
        id: 'ptc_delete_funds',
        label: 'Delete Funds',
        labelUr: 'حذف فنڈز',
        icon: <Trash2 size={15} />,
        variant: 'danger',
        onClick: () => openDeleteFundsModal('reserved_fund'),
      },
      {
        id: 'ptc_print',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'neutral',
        onClick: handlePrintFinancialReport,
      },
      {
        id: 'ptc_export_pdf',
        label: 'PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'danger',
        onClick: handleExportPdf,
        overflowOnly: true,
      },
      {
        id: 'ptc_export_doc',
        label: 'Word Doc',
        labelUr: 'ورڈ فائل',
        icon: <FileSpreadsheet size={15} />,
        variant: 'info',
        onClick: handleExportWord,
        overflowOnly: true,
      },
      {
        id: 'ptc_share',
        label: 'Share',
        labelUr: 'شیئر',
        icon: <Share2 size={15} />,
        variant: 'secondary',
        onClick: () => {
          setShareStatusMsg(null);
          setShowShareModal(true);
        },
        overflowOnly: true,
      },
      {
        id: 'ptc_export_modal',
        label: 'Export A4',
        labelUr: 'ایکسپورٹ',
        icon: <FileDown size={15} />,
        variant: 'success',
        onClick: () => {
          setExportStatusMsg(null);
          setShowExportModal(true);
        },
        overflowOnly: true,
      },
    ],
    [recycleBinCount, autoFinPeriod, transactions.length, reservedFunds.length]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Top Header (Actions moved to Global Bottom Action Bar per Module 03) */}
      <div className="bg-slate-900 text-white rounded-3xl p-4 shadow-lg gps-module-header flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
            Parent-Teacher Council • GPS Chambai Kohat (EMIS: 16454)
          </span>
          <h2 className="text-lg font-black tracking-tight mt-0.5">
            {lang === 'ur' ? 'پی ٹی سی فنڈ اور کونسل (3 فنڈز)' : 'PTC Fund & Council'}
          </h2>
        </div>

        <UniversalFilePicker
          category="all"
          targetFolder="GPS CHAMBAI/PTC Fund"
          moduleName="PTC Fund & Council"
          compact
          lang={lang}
          onImported={(res) => {
            const ok = res.filter((r) => r.ok);
            if (ok.length > 0) {
              showToast(`Imported ${ok.length} PTC file(s) from Phone Storage into GPS CHAMBAI/PTC Fund/.`);
            }
          }}
        />
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span className="min-w-0 break-words">{savedNotice}</span>
          </div>
        </div>
      )}

      {/* MASTER FUND ALLOCATION — PROMPT 07 EXPANSION (12 BUTTONS IN 2 ROWS × 6 BUTTONS PER ROW) */}
      <section
        aria-label="Master Fund Allocation"
        className="bg-white rounded-3xl p-3 sm:p-4 border-2 border-blue-600 shadow-sm space-y-3 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-lg inline-block">
              Master Fund Allocation • 12 Operations (2 Rows × 6 Buttons)
            </span>
            <h3
              className={`text-sm font-black text-slate-900 mt-1 ${
                lang === 'ur' ? 'font-urdu text-base' : ''
              }`}
            >
              {lang === 'ur'
                ? 'مجموعی وصول شدہ فنڈز، گرانٹس اور تقسیم کا مرکزی کنٹرول'
                : 'Total School Funds Received, Grant Distribution & Centralized Ledger Control'}
            </h3>
          </div>

          <select
            value={autoFinPeriod}
            onChange={(e) => setAutoFinPeriod(e.target.value)}
            aria-label="Select Financial Year"
            className="h-8 px-2.5 rounded-xl border border-slate-300 bg-slate-50 text-[11px] font-black text-slate-900 shrink-0"
          >
            <option value="2026-2027">FY 2026-2027</option>
            <option value="2025-2026">FY 2025-2026</option>
            <option value="2027-2028">FY 2027-2028</option>
          </select>
        </div>

        {/* EXACT 2-ROW × 6-COLUMN EQUAL-SIZED UNIFIED BUTTON GRID (12 BUTTONS TOTAL, ZERO HORIZONTAL OVERFLOW) */}
        <div
          data-testid="master-fund-allocation-grid"
          className="grid grid-cols-6 gap-1.5 sm:gap-2 w-full"
        >
          {/* ROW 1 — Button 1: GREEN — All Funds Received */}
          <button
            type="button"
            data-testid="ptc-master-btn-1-all-funds-received"
            onClick={() => {
              setResFormError(null);
              setShowAllFundsModal(true);
            }}
            title="1. All Funds Received — Record incoming school PTC funds"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-emerald-700 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'وصول فنڈز' : 'All Funds Received'}
            </span>
          </button>

          {/* ROW 1 — Button 2: BLUE — Distribute Funds */}
          <button
            type="button"
            data-testid="ptc-master-btn-2-distribute-funds"
            onClick={openDivideFundsModal}
            title="2. Distribute Funds — Allocate received funds across the 3 PTC grants"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-blue-700 bg-blue-600 hover:bg-blue-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Split className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'فنڈز تقسیم' : 'Distribute Funds'}
            </span>
          </button>

          {/* ROW 1 — Button 3: ORANGE/AMBER — Recycle Bin (MODULE 05 — replaces Reset Funds) */}
          <button
            type="button"
            data-testid="ptc-master-btn-3-recycle-bin"
            onClick={openRecycleBinModal}
            title="3. Recycle Bin — View, restore, or permanently manage deleted PTC Fund records"
            className="relative w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-orange-700 bg-orange-600 hover:bg-orange-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'ری سائیکل بن' : 'Recycle Bin'}
            </span>
            {recycleBinCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">
                {recycleBinCount}
              </span>
            )}
          </button>

          {/* ROW 1 — Button 4: RED — Delete Funds */}
          <button
            type="button"
            data-testid="ptc-master-btn-4-delete-funds"
            onClick={() => openDeleteFundsModal('reserved_fund')}
            title="4. Delete Funds — Admin-protected soft archive & audit log"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-rose-700 bg-rose-600 hover:bg-rose-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'حذف فنڈز' : 'Delete Funds'}
            </span>
          </button>

          {/* ROW 1 — Button 5: PURPLE — Grants Rates */}
          <button
            type="button"
            data-testid="ptc-master-btn-5-grants-rates"
            onClick={handleOpenRatesModal}
            title="5. Grants Rates — View and manage official grant rates"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-purple-700 bg-purple-600 hover:bg-purple-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'گرانٹ ریٹس' : 'Grants Rates'}
            </span>
          </button>

          {/* ROW 1 — Button 6: NEUTRAL — Print Preview */}
          <button
            type="button"
            data-testid="ptc-master-btn-6-print-preview"
            onClick={handlePrintMasterFundAllocation}
            title="6. Print Preview — Open A4 Fit-in-Width print preview"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-slate-800 bg-slate-700 hover:bg-slate-600 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'پرنٹ پری ویو' : 'Print Preview'}
            </span>
          </button>

          {/* ROW 2 — Button 7: SKY BLUE — Share */}
          <button
            type="button"
            data-testid="ptc-master-btn-7-share"
            onClick={() => {
              setShareStatusMsg(null);
              setShowShareModal(true);
            }}
            title="7. Share — Share PTC Fund Allocation Report via WhatsApp, Email, Bluetooth or Quick Share"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-sky-700 bg-sky-600 hover:bg-sky-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'شیئر کریں' : 'Share'}
            </span>
          </button>

          {/* ROW 2 — Button 8: TEAL — Export (PDF, JPG, A4 Page) */}
          <button
            type="button"
            data-testid="ptc-master-btn-8-export"
            onClick={() => {
              setExportStatusMsg(null);
              setShowExportModal(true);
            }}
            title="8. Export (PDF, JPG, A4 Page) — Preview and export A4 PDF or high-quality JPG"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-teal-700 bg-teal-600 hover:bg-teal-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'ایکسپورٹ' : 'Export'}
            </span>
          </button>

          {/* ROW 2 — Button 9: INDIGO — Student Fund Distribution */}
          <button
            type="button"
            data-testid="ptc-master-btn-9-student-fund"
            onClick={() => {
              setSfError(null);
              setSfRefNo(`PTC-STD-${Date.now().toString().slice(-5)}`);
              setShowStudentFundModal(true);
            }}
            title="9. Student Fund Distribution — Distribute PTC funds to selected active students"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-indigo-700 bg-indigo-600 hover:bg-indigo-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'طلبہ فنڈ تقسیم' : 'Student Fund Distribution'}
            </span>
          </button>

          {/* ROW 2 — Button 10: CYAN — Class-wise Fund Distribution */}
          <button
            type="button"
            data-testid="ptc-master-btn-10-class-fund"
            onClick={() => {
              setCfError(null);
              setCfSelectedClassIds([]); // Never auto-select all classes per Prompt 07 Part 6
              setCfRefNo(`PTC-CLS-${Date.now().toString().slice(-5)}`);
              setShowClassFundModal(true);
            }}
            title="10. Class-wise Fund Distribution — Distribute PTC funds to user-selected classes"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-cyan-800 bg-cyan-700 hover:bg-cyan-600 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'کلاس وار فنڈ' : 'Class-wise Fund Distribution'}
            </span>
          </button>

          {/* ROW 2 — Button 11: AMBER/GOLD — Donate Fund */}
          <button
            type="button"
            data-testid="ptc-master-btn-11-donate-fund"
            onClick={() => {
              setDfError(null);
              setDfConfirmed(false);
              setDfRefNo(`PTC-DON-${Date.now().toString().slice(-5)}`);
              setShowDonateFundModal(true);
            }}
            title="11. Donate Fund — Record and track school donations or special support allocations"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-amber-700 bg-amber-600 hover:bg-amber-500 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'ڈونیٹ فنڈ' : 'Donate Fund'}
            </span>
          </button>

          {/* ROW 2 — Button 12: FUCHSIA/VIOLET — Other Fund */}
          <button
            type="button"
            data-testid="ptc-master-btn-12-other-fund"
            onClick={() => {
              setOfError(null);
              setOfConfirmed(false);
              setOfRefNo(`PTC-OTH-${Date.now().toString().slice(-5)}`);
              setShowOtherFundModal(true);
            }}
            title="12. Other Fund — Manage miscellaneous or special-purpose PTC funds"
            className="w-full min-w-0 h-[62px] sm:h-[68px] px-1 py-1.5 rounded-xl border border-fuchsia-800 bg-fuchsia-700 hover:bg-fuchsia-600 active:scale-[0.97] text-white shadow-xs transition-all flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span
              className={`text-[8.5px] sm:text-[10px] font-extrabold leading-[1.1] text-center line-clamp-2 break-words ${
                lang === 'ur' ? 'font-urdu text-[10px] leading-[1.25]' : ''
              }`}
            >
              {lang === 'ur' ? 'دیگر فنڈ' : 'Other Fund'}
            </span>
          </button>
        </div>

        {/* Master Received & Divided Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
          <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[9px] font-black uppercase text-emerald-800">All Funds Received</div>
            <div className="text-sm font-black text-emerald-700 mt-0.5">
              Rs. {masterTotalReserved.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="text-[9px] font-black uppercase text-blue-800">1. Capitation</div>
            <div className="text-sm font-black text-blue-700 mt-0.5">
              Rs. {masterAllocatedCapitation.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-2xl bg-teal-50 border border-teal-200">
            <div className="text-[9px] font-black uppercase text-teal-800">2. Consumable</div>
            <div className="text-sm font-black text-teal-700 mt-0.5">
              Rs. {masterAllocatedConsumable.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-[9px] font-black uppercase text-amber-800">3. Pretty Repair</div>
            <div className="text-sm font-black text-amber-700 mt-0.5">
              Rs. {masterAllocatedPrettyRepair.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-300 col-span-2 sm:col-span-1">
            <div className="text-[9px] font-black uppercase text-slate-600">Unallocated Balance</div>
            <div className="text-sm font-black text-slate-900 mt-0.5">
              Rs. {unallocatedBalance.toLocaleString()}
            </div>
          </div>
        </div>
      </section>

      {/* Overall Summary Strip (Available Balance, Withdraw, Received) */}
      <div className="grid grid-cols-3 gap-2.5">
        <div
          className="rounded-2xl p-3 text-white shadow-md"
          style={{ background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)' }}
        >
          <div className="text-[9px] font-black uppercase opacity-90">Remaining Balance</div>
          <div className="text-sm sm:text-lg font-black mt-0.5">
            Rs. {availableBalance.toLocaleString()}
          </div>
        </div>
        <div
          className="rounded-2xl p-3 text-white shadow-md"
          style={{ background: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)' }}
        >
          <div className="text-[9px] font-black uppercase opacity-90">Total Expenses</div>
          <div className="text-sm sm:text-lg font-black mt-0.5">
            Rs. {totalWithdrawnExpense.toLocaleString()}
          </div>
        </div>
        <div
          className="rounded-2xl p-3 text-white shadow-md"
          style={{ background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)' }}
        >
          <div className="text-[9px] font-black uppercase opacity-90">Total Received</div>
          <div className="text-sm sm:text-lg font-black mt-0.5">
            Rs. {totalReceived.toLocaleString()}
          </div>
        </div>
      </div>

      {/* STEP 3: 3 DISTINCT PTC FUNDS WITH "Add Expense / Receipt" & "Add Products" BUTTONS */}
      <div className={viewMode === 'grid' ? 'grid grid-cols-1 lg:grid-cols-3 gap-3' : 'space-y-3'}>
        {THREE_PTC_FUNDS.map((fund) => {
          const stats = getFundStats(fund.fundType);
          return (
            <div
              key={fund.fundType}
              className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
            >
              {/* Fund Card Header */}
              <div
                style={{ background: fund.headerGradient }}
                className="px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black bg-white/20 px-2 py-0.5 rounded-full">
                      {fund.num}
                    </span>
                    <h3 className="text-sm sm:text-base font-black tracking-tight">
                      {fund.displayLabel}
                    </h3>
                  </div>
                  <p className="text-[11px] font-urdu text-white/90 mt-0.5">{fund.urduLabel}</p>
                </div>

                {/* Step 3 Required Buttons: "Add Expense / Receipt" and "Add Products" */}
                <div className="gps-btn-toolbar">
                  <button
                    type="button"
                    onClick={() => openAddTxForFund(fund.fundType, 'Expense', 'expense_receipt')}
                    className="gps-btn gps-btn-sm bg-white text-slate-900 hover:bg-slate-100 shadow-md"
                  >
                    <Plus size={15} className="text-emerald-700" />
                    <span>Add Expense / Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddTxForFund(fund.fundType, 'Expense', 'products')}
                    className="gps-btn gps-btn-sm bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md"
                  >
                    <Package size={15} />
                    <span>Add Products</span>
                  </button>
                </div>
              </div>

              {/* 3 Metrics Inside Each Fund */}
              <div className="p-3.5 grid grid-cols-3 gap-2.5 bg-slate-50/70">
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] font-black text-emerald-800 uppercase">
                    <TrendingUp size={12} />
                    <span>Received</span>
                  </div>
                  <div className="text-sm sm:text-base font-black text-emerald-700 mt-1">
                    Rs. {stats.received.toLocaleString()}
                  </div>
                </div>

                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] font-black text-rose-800 uppercase">
                    <TrendingDown size={12} />
                    <span>Expenses</span>
                  </div>
                  <div className="text-sm sm:text-base font-black text-rose-600 mt-1">
                    Rs. {stats.withdraw.toLocaleString()}
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-2.5 text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] font-black text-blue-800 uppercase">
                    <Wallet size={12} />
                    <span>Remaining Balance</span>
                  </div>
                  <div className="text-sm sm:text-base font-black text-blue-700 mt-1">
                    Rs. {stats.balance.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Selectable Products Preview Chips for this Grant */}
              <div className="px-3.5 py-2 bg-white border-t border-slate-100 flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-black text-slate-500 mr-1">Products:</span>
                {fund.products.map((prod) => (
                  <button
                    key={prod}
                    type="button"
                    onClick={() => {
                      openAddTxForFund(fund.fundType, 'Expense', 'products');
                      setTxProductSelected(prod);
                      setTxTitle(`${prod} (Qty: 1)`);
                    }}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 transition-colors"
                  >
                    + {prod}
                  </button>
                ))}
              </div>

              {/* Quick Actions Footer for this Grant */}
              <div className="px-3.5 py-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
                <div className="gps-btn-toolbar">
                  <button
                    type="button"
                    onClick={() => openAddTxForFund(fund.fundType, 'Grant_Received', 'expense_receipt')}
                    className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Plus size={14} />
                    <span>+ Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddTxForFund(fund.fundType, 'Expense', 'expense_receipt')}
                    className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    <Receipt size={14} />
                    <span>- Expense</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFundFilter(
                      selectedFundFilter === fund.fundType ? 'ALL' : fund.fundType
                    );
                    setActiveTab('ledger');
                  }}
                  className={`gps-btn gps-btn-sm ${
                    selectedFundFilter === fund.fundType
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                  }`}
                >
                  {selectedFundFilter === fund.fundType
                    ? 'Showing Filter ✓'
                    : `View Records (${stats.count})`}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sub-tabs: Financial Ledger vs PTC Council Members */}
      <div className="grid grid-cols-2 gap-1.5 bg-slate-200 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`gps-btn gps-btn-sm ${
            activeTab === 'ledger' ? 'bg-slate-900 text-white' : 'bg-transparent text-slate-700 hover:bg-white/70'
          }`}
        >
          Expense / Receipt Ledger ({filteredTransactions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('council')}
          className={`gps-btn gps-btn-sm ${
            activeTab === 'council' ? 'bg-slate-900 text-white' : 'bg-transparent text-slate-700 hover:bg-white/70'
          }`}
        >
          PTC Council Members ({members.length})
        </button>
      </div>

      {/* TAB 1: FINANCIAL LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-2.5">
          <div className="gps-btn-grid-compact">
            <button
              type="button"
              onClick={() => setSelectedFundFilter('ALL')}
              className={`gps-btn gps-btn-sm ${
                selectedFundFilter === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All 3 Grants ({transactions.length})
            </button>
            {THREE_PTC_FUNDS.map((f) => (
              <button
                key={f.fundType}
                type="button"
                onClick={() => setSelectedFundFilter(f.fundType)}
                className={`gps-btn gps-btn-sm ${
                  selectedFundFilter === f.fundType
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.displayLabel}
              </button>
            ))}
          </div>

          <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2.5'}>
            {filteredTransactions.map((tx) => {
              const isGrant = isReceivedTx(tx);
              const fundLabel = tx.fundType || 'Capitation Grant';
              return (
                <div
                  key={tx.id}
                  className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl text-white flex items-center justify-center font-black text-xs shrink-0 ${
                        isGrant ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                    >
                      {isGrant ? 'IN' : 'OUT'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                          {fundLabel}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {tx.voucherNo || tx.receiptNo}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">{DateFormatter.format(tx.date)}</span>
                      </div>
                      <h4 className="text-sm font-black text-slate-900 truncate mt-1">
                        {tx.title || tx.productName}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-semibold truncate">
                        {tx.remarks || tx.approvedBy}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className={`text-sm font-black ${
                          isGrant ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isGrant ? '+' : '-'} Rs. {Number(tx.amount || 0).toLocaleString()}
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase">
                        {isGrant ? 'Received' : 'Expense'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDeleteFundsModal('ledger_tx', tx.id)}
                      className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                      title="Archive / Delete Transaction (Admin Protected)"
                      aria-label="Archive or Delete Transaction"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: PTC COUNCIL MEMBERS */}
      {activeTab === 'council' && (
        <div className="space-y-2.5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowMemberModal(true)}
              className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Plus size={16} />
              <span>Add Council Member</span>
            </button>
          </div>
          {members.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <Users size={18} />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                    {m.role || m.designation}
                  </span>
                  <h4 className="text-sm font-black text-slate-900 mt-0.5 truncate">{m.name}</h4>
                  <p className="text-[11px] text-slate-500 font-semibold flex flex-wrap items-center gap-2">
                    <span>CNIC: {m.cnic}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Phone size={10} /> {m.contactNo || m.mobileNo}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  StorageService.deletePtcMember(m.id);
                  refresh();
                }}
                className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                title="Delete Member"
                aria-label="Delete Member"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* STEP 1 MODAL: "All Funds Received" */}
      {showAllFundsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAllFundsReserved}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase text-emerald-700">
                  Step 1 • Record School Funds Received
                </span>
                <h3 className="text-base font-black text-slate-900">All Funds Received</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAllFundsModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {resFormError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <span>{resFormError}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                1. Fund Name
              </label>
              <input
                type="text"
                required
                value={resFundName}
                onChange={(e) => setResFundName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  2. Financial Year
                </label>
                <input
                  type="text"
                  required
                  value={resFinYear}
                  onChange={(e) => setResFinYear(e.target.value)}
                  placeholder="2026-2027"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  3. Date Received
                </label>
                <FormattedDateInput
                  required
                  value={resDate}
                  onChange={setResDate}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  4. Total Amount Received (PKR)
                </label>
                <input
                  type="number"
                  required
                  value={resTotalAmount}
                  onChange={(e) => setResTotalAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  5. Reference Number
                </label>
                <input
                  type="text"
                  value={resRefNo}
                  onChange={(e) => setResRefNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                6. Remarks
              </label>
              <textarea
                rows={2}
                value={resRemarks}
                onChange={(e) => setResRemarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                7. Supporting Receipt / Document Upload
              </label>
              <input
                ref={resReceiptInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                onChange={(e) => handleUploadReceiptFile(e, 'reserved')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => resReceiptInputRef.current?.click()}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-black text-slate-800 flex items-center justify-center gap-1.5"
              >
                <Upload size={14} />
                <span>{resReceiptName ? `Uploaded: ${resReceiptName}` : 'Upload Receipt / Document'}</span>
              </button>
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowAllFundsModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Save All Funds Received
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STEP 2 MODAL: "DIVIDE FUNDS" */}
      {showDivideModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDivideFunds}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-black uppercase text-blue-700">
                  Step 2 • Allocate into 3 PTC Grants
                </span>
                <h3 className="text-base font-black text-slate-900">DIVIDE FUNDS</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDivideModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="font-bold text-slate-600">Total Received Funds:</span>
                <span className="font-black text-emerald-700">
                  Rs. {masterTotalReserved.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-600">Currently Allocated:</span>
                <span className="font-black text-blue-700">
                  Rs.{' '}
                  {(
                    (Number(divCapitation) || 0) +
                    (Number(divConsumable) || 0) +
                    (Number(divPrettyRepair) || 0)
                  ).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1">
                <span className="font-bold text-slate-800">Remaining Unallocated Balance:</span>
                <span className="font-black text-slate-900">
                  Rs.{' '}
                  {(
                    masterTotalReserved -
                    ((Number(divCapitation) || 0) +
                      (Number(divConsumable) || 0) +
                      (Number(divPrettyRepair) || 0))
                  ).toLocaleString()}
                </span>
              </div>
            </div>

            {/* Live Formula Reference Helper (uses preserved calculation engine) */}
            <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-blue-900">
                  Formula Guide ({liveClassesCount} Classes • {liveActiveStudentsCount} Active Students)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDivCapitation(String(autoGrantSummary.capitationGrantTotal));
                    setDivConsumable(String(autoGrantSummary.consumableGrantTotal));
                    setDivPrettyRepair(String(autoGrantSummary.prettyRepairGrantTotal));
                    setDivideError(null);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black"
                >
                  Apply Formula
                </button>
              </div>
              <div className="text-blue-800 font-semibold">
                Capitation: Rs.{autoGrantSummary.capitationGrantTotal.toLocaleString()} • Consumable: Rs.
                {autoGrantSummary.consumableGrantTotal.toLocaleString()} • Pretty Repair: Rs.
                {autoGrantSummary.prettyRepairGrantTotal.toLocaleString()}
              </div>
            </div>

            {divideError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {divideError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-black text-blue-800 mb-1">
                1. Capitation Grant Allocation (PKR)
              </label>
              <input
                type="number"
                required
                value={divCapitation}
                onChange={(e) => {
                  setDivCapitation(e.target.value);
                  setDivideError(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-emerald-800 mb-1">
                2. Consumable Grant Allocation (PKR)
              </label>
              <input
                type="number"
                required
                value={divConsumable}
                onChange={(e) => {
                  setDivConsumable(e.target.value);
                  setDivideError(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-amber-800 mb-1">
                3. Pretty Repair Grant Allocation (PKR)
              </label>
              <input
                type="number"
                required
                value={divPrettyRepair}
                onChange={(e) => {
                  setDivPrettyRepair(e.target.value);
                  setDivideError(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowDivideModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-blue-700 hover:bg-blue-600 text-white"
              >
                Confirm DIVIDE FUNDS
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STEP 3 MODAL: Add Expense / Receipt & Add Products */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveTransaction}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-slate-900">
                {txModalMode === 'products' ? 'Add Products' : 'Add Expense / Receipt'} ({txFundType})
              </h3>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Select PTC Fund Grant (1, 2, or 3) */}
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                1. Fund Category
              </label>
              <select
                value={txFundType}
                onChange={(e) => {
                  const nextFund = e.target.value as PtcFundType;
                  setTxFundType(nextFund);
                  const prods = getProductsForFund(nextFund);
                  setTxProductSelected(prods[0]);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50"
              >
                <option value="Capitation Grant">1. Capitation Grant</option>
                <option value="Classroom Consumable Grant">2. Consumable Grant</option>
                <option value="Petty Repair Grant">3. Pretty Repair Grant</option>
              </select>
            </div>

            {/* Transaction Type */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTxType('Grant_Received')}
                className={`py-2 rounded-xl text-xs font-black border ${
                  txType === 'Grant_Received'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                + Receipt (آمدن)
              </button>
              <button
                type="button"
                onClick={() => setTxType('Expense')}
                className={`py-2 rounded-xl text-xs font-black border ${
                  txType === 'Expense'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                - Expense (خرچ)
              </button>
            </div>

            {/* Selectable Product List for Selected Grant */}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  2. Select Product ({txFundType})
                </label>
                <select
                  value={txProductSelected}
                  onChange={(e) => {
                    setTxProductSelected(e.target.value);
                    setTxTitle(`${e.target.value} (Qty: ${txQuantity || '1'})`);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {getProductsForFund(txFundType).map((prod) => (
                    <option key={prod} value={prod}>
                      {prod}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  3. Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={txQuantity}
                  onChange={(e) => {
                    setTxQuantity(e.target.value);
                    setTxTitle(`${txProductSelected} (Qty: ${e.target.value || '1'})`);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                4. Description / Title
              </label>
              <input
                type="text"
                required
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="e.g., Purchased White Boards / Classroom Whitewash"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  5. Amount (PKR)
                </label>
                <input
                  type="number"
                  required
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="5000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  6. Receipt Number
                </label>
                <input
                  type="text"
                  value={txVoucherNo}
                  onChange={(e) => setTxVoucherNo(e.target.value)}
                  placeholder="REC-2026-09"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">7. Date</label>
                <FormattedDateInput
                  value={txDate}
                  onChange={setTxDate}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  8. Upload Receipt Image/PDF
                </label>
                <input
                  ref={txReceiptInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                  onChange={(e) => handleUploadReceiptFile(e, 'tx')}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => txReceiptInputRef.current?.click()}
                  className="w-full py-2 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] font-black text-slate-800 truncate"
                >
                  {txReceiptFileName ? `✓ ${txReceiptFileName}` : 'Upload Receipt'}
                </button>
              </div>
            </div>

            {txReceiptImageUrl && txReceiptImageUrl.startsWith('data:image/') && (
              <div className="h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                <img
                  src={txReceiptImageUrl}
                  alt="Receipt Preview"
                  className="max-h-full object-contain"
                />
              </div>
            )}

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-blue-600 hover:bg-blue-500 text-white"
              >
                Save Transaction
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add PTC Member Modal */}
      {showMemberModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMember}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3"
          >
            <h3 className="text-base font-black text-slate-900">Add PTC Council Member</h3>
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Council Role
              </label>
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as PtcMember['role'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                <option value="Chairman">Chairman</option>
                <option value="Secretary (Head Teacher)">Secretary (Head Teacher)</option>
                <option value="Teacher Member">Teacher Member</option>
                <option value="Parent Member">Parent Member</option>
                <option value="General Member">General Member</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">CNIC</label>
                <input
                  type="text"
                  value={memberCnic}
                  onChange={(e) => setMemberCnic(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Contact
                </label>
                <input
                  type="text"
                  value={memberContact}
                  onChange={(e) => setMemberContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>
            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowMemberModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                Save Member
              </button>
            </div>
          </form>
        </div>
      )}
      {/* BUTTON 3 MODAL: SAFE RESET FUNDS WORKFLOW */}
      {/* BUTTON 3 MODAL (MODULE 05): PTC FUND RECYCLE BIN SCREEN */}
      <PtcRecycleBinModal
        isOpen={showRecycleBinModal}
        onClose={() => setShowRecycleBinModal(false)}
        lang={lang}
        onChanged={refresh}
        onToast={showToast}
      />

      {/* MODULE 04 CONFIRMATION DIALOG: MOVE ALL FUNDS TO RECYCLE BIN */}
      {showGlobalDeleteConfirm && (
        <div
          data-testid="ptc-global-delete-confirm-dialog"
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 shadow-2xl border-2 border-rose-500 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Move All Funds To Recycle Bin?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  All PTC Fund records and their associated transactions will be moved to the Recycle Bin. You can restore them later.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-rose-900 dark:text-rose-200 space-y-1">
              <div>Scope: {globalDeleteFyScope === 'ALL' ? 'All Financial Years & All Fund Categories' : `Financial Year ${globalDeleteFyScope}`}</div>
              <div>
                Active Records Covered: {reservedFunds.length} Master Receipt(s), {transactions.length} Ledger Transaction(s), {allocationHistory.length} Grant Allocation(s), {studentDistHistory.length} Student Distribution(s), {classDistHistory.length} Class Distribution(s), {donationHistory.length} Donation(s), {otherFundHistory.length} Other Fund(s).
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="ptc-global-delete-cancel-btn"
                onClick={() => setShowGlobalDeleteConfirm(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 text-slate-800 dark:text-slate-100 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="ptc-global-delete-confirm-btn"
                onClick={handleExecuteGlobalMoveToRecycleBin}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Confirm Move To Recycle Bin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 4 MODAL: DELETE FUNDS — GLOBAL MOVE ALL TO RECYCLE BIN + INDIVIDUAL RECORD MOVE */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Lock size={17} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-rose-700">
                    Reversible Recycle Bin • Atomic Protection
                  </span>
                  <h3 className="text-base font-black text-slate-900">Delete Funds → Recycle Bin</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* MODULE 04: ONE-OPERATION GLOBAL DELETE PANEL */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-rose-50 to-orange-50 border-2 border-rose-300 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-rose-700">
                    One-Operation Global Delete (All Fund Categories)
                  </span>
                  <h4 className="text-sm font-black text-slate-900">
                    Move All Funds To Recycle Bin
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Moves all active PTC Fund categories (Capitation, Classroom Consumable, Petty Repair, Master Receipts, Student/Class Distributions, Donations &amp; Other Funds) together into the Recycle Bin.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={globalDeleteFyScope}
                  onChange={(e) => setGlobalDeleteFyScope(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-rose-200 bg-white text-xs font-bold text-slate-800"
                >
                  <option value="ALL">All Financial Years</option>
                  <option value="2026-2027">FY 2026-2027 Only</option>
                  <option value="2025-2026">FY 2025-2026 Only</option>
                  <option value="2027-2028">FY 2027-2028 Only</option>
                </select>

                <button
                  type="button"
                  data-testid="ptc-move-all-to-recycle-btn"
                  onClick={() => setShowGlobalDeleteConfirm(true)}
                  className="flex-1 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>Move All Funds To Recycle Bin</span>
                </button>
              </div>
            </div>

            {/* Sub-tabs: Single Record | Open Recycle Bin | Audit Log */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setDeleteModalTab('select')}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-black transition-colors cursor-pointer ${
                  deleteModalTab === 'select'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Single Record
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteModal(false);
                  openRecycleBinModal();
                }}
                className="py-1.5 px-2 rounded-xl text-[11px] font-black bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors cursor-pointer"
              >
                Recycle Bin ({recycleBinCount})
              </button>
              <button
                type="button"
                onClick={() => setDeleteModalTab('audit')}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-black transition-colors cursor-pointer ${
                  deleteModalTab === 'audit'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                Audit Log ({auditLogs.length})
              </button>
            </div>

            {deleteModalTab === 'select' && (
              <form onSubmit={handleConfirmArchiveRecord} className="space-y-3">
                {/* Record Type Switch */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteRecordKind('reserved_fund');
                      setSelectedDeleteId(reservedFunds[0]?.id || '');
                      setDeleteError(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black border ${
                      deleteRecordKind === 'reserved_fund'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Master Receipts ({reservedFunds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteRecordKind('ledger_tx');
                      setSelectedDeleteId(transactions[0]?.id || '');
                      setDeleteError(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black border ${
                      deleteRecordKind === 'ledger_tx'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Ledger Entries ({transactions.length})
                  </button>
                </div>

                {/* Exact Record Selector */}
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    1. Select Exact Single Record
                  </label>
                  <select
                    value={selectedDeleteId}
                    onChange={(e) => {
                      setSelectedDeleteId(e.target.value);
                      setDeleteError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {deleteRecordKind === 'reserved_fund' ? (
                      reservedFunds.length === 0 ? (
                        <option value="">No master fund receipts available</option>
                      ) : (
                        reservedFunds.map((r) => (
                          <option key={r.id} value={r.id}>
                            [{r.financialYear}] {r.fundName} — Rs. {r.totalAmountReceived.toLocaleString()} ({DateFormatter.format(r.dateReceived)})
                          </option>
                        ))
                      )
                    ) : transactions.length === 0 ? (
                      <option value="">No ledger transactions available</option>
                    ) : (
                      transactions.map((t) => (
                        <option key={t.id} value={t.id}>
                          [{DateFormatter.format(t.date)}] {t.fundType || 'Capitation'} — {t.title || t.productName} (Rs.{' '}
                          {Number(t.amount || 0).toLocaleString()})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Exact Selected Record Details Card */}
                {deleteRecordKind === 'reserved_fund' && selectedReservedForDelete && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                    <div className="text-[10px] font-black uppercase text-rose-800">
                      Selected Master Receipt Details
                    </div>
                    <div className="font-black text-slate-900">{selectedReservedForDelete.fundName}</div>
                    <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-700 font-semibold">
                      <span>Amount: <strong>Rs. {selectedReservedForDelete.totalAmountReceived.toLocaleString()}</strong></span>
                      <span>FY: <strong>{selectedReservedForDelete.financialYear}</strong></span>
                      <span>Date: <strong>{DateFormatter.format(selectedReservedForDelete.dateReceived)}</strong></span>
                      <span>Ref: <strong>{selectedReservedForDelete.referenceNumber || 'N/A'}</strong></span>
                    </div>
                  </div>
                )}

                {deleteRecordKind === 'ledger_tx' && selectedTxForDelete && (
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                    <div className="text-[10px] font-black uppercase text-rose-800">
                      Selected Ledger Transaction Details
                    </div>
                    <div className="font-black text-slate-900">
                      {selectedTxForDelete.title || selectedTxForDelete.productName}
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-700 font-semibold">
                      <span>Amount: <strong>Rs. {Number(selectedTxForDelete.amount || 0).toLocaleString()}</strong></span>
                      <span>Type: <strong>{selectedTxForDelete.type}</strong></span>
                      <span>Category: <strong>{selectedTxForDelete.fundType || 'Capitation Grant'}</strong></span>
                      <span>Receipt/Date: <strong>{selectedTxForDelete.voucherNo || selectedTxForDelete.receiptNo || '-'} ({DateFormatter.format(selectedTxForDelete.date)})</strong></span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    2. Authorized Administrator / Head Teacher
                  </label>
                  <input
                    type="text"
                    required
                    value={deleteAdminName}
                    onChange={(e) => setDeleteAdminName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    3. Mandatory Audit Reason
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Duplicate entry correction / clerical error"
                    value={deleteReason}
                    onChange={(e) => {
                      setDeleteReason(e.target.value);
                      setDeleteError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>

                <label className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteAdminAuthorized}
                    onChange={(e) => {
                      setDeleteAdminAuthorized(e.target.checked);
                      setDeleteError(null);
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm administrator permission to soft-archive ONLY this selected record and record the action in the PTC Audit Log (recoverable from the Archived tab).
                  </span>
                </label>

                {deleteError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                    {deleteError}
                  </div>
                )}

                <div className="gps-btn-row pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedDeleteId || !deleteAdminAuthorized}
                    className="gps-btn bg-rose-600 hover:bg-rose-500 text-white"
                  >
                    <Archive size={15} />
                    <span>Soft-Archive Selected Record</span>
                  </button>
                </div>
              </form>
            )}

            {deleteModalTab === 'archived' && (
              <div className="space-y-2.5">
                {archivedItems.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-500">
                    No archived PTC fund records yet. Soft-archived records appear here and can be restored safely.
                  </div>
                ) : (
                  archivedItems.map((item) => (
                    <div
                      key={item.archiveId}
                      className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                            {item.kind === 'reserved_fund' ? 'Master Receipt' : 'Ledger Tx'}
                          </span>
                          <div className="font-black text-slate-900 mt-1">
                            {item.reservedRecord?.fundName ||
                              item.txRecord?.title ||
                              item.txRecord?.productName}
                          </div>
                          <div className="text-[11px] text-slate-600 font-semibold">
                            Rs.{' '}
                            {(
                              item.reservedRecord?.totalAmountReceived ??
                              Number(item.txRecord?.amount || 0)
                            ).toLocaleString()}{' '}
                            • Reason: {item.reason}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Archived by {item.archivedBy} on {DateFormatter.formatDateTime(item.archivedAt)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRestoreArchivedItem(item)}
                          className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
                        >
                          <RotateCcw size={13} />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePermanentPurgeArchivedItem(item)}
                          className="gps-btn gps-btn-sm bg-rose-100 hover:bg-rose-200 text-rose-700"
                        >
                          <Trash2 size={13} />
                          <span>Purge Permanently</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {deleteModalTab === 'audit' && (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-500">
                    Audit log is ready. All fund receipts, divisions, resets, archives, restores, and grant rate updates are recorded here.
                  </div>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-slate-900">{log.action.replace(/_/g, ' ')}</span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {DateFormatter.formatDateTime(log.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-700 font-semibold">{log.details}</p>
                      <div className="text-[10px] text-slate-500 font-bold">
                        By: {log.authorizedBy} • FY {log.financialYear}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BUTTON 5 MODAL: DEDICATED GRANTS RATES MANAGEMENT SCREEN */}
      {showRatesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                  <SlidersHorizontal size={18} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-purple-700">
                    Official KP E&amp;SED Grant Formulas • FY {ratesFinYear}
                  </span>
                  <h3 className="text-base font-black text-slate-900">PTC Grants Rates</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRatesConfirmStep(false);
                  setShowRatesModal(false);
                }}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Live Eligible Class & Active Student Basis */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-2.5 rounded-2xl bg-purple-50 border border-purple-200">
                <div className="text-[10px] font-black uppercase text-purple-800">Eligible Classes (Live)</div>
                <div className="text-base font-black text-purple-900 mt-0.5">{liveClassesCount} Classes</div>
              </div>
              <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200">
                <div className="text-[10px] font-black uppercase text-blue-800">Active Students (Live)</div>
                <div className="text-base font-black text-blue-900 mt-0.5">{liveActiveStudentsCount} Active</div>
              </div>
            </div>

            {!ratesConfirmStep ? (
              <form onSubmit={validateAndStageGrantRates} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Applicable Financial Year (Historical allocations remain unchanged)
                  </label>
                  <select
                    value={ratesFinYear}
                    onChange={(e) => setRatesFinYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black bg-slate-50"
                  >
                    <option value="2026-2027">FY 2026-2027</option>
                    <option value="2025-2026">FY 2025-2026</option>
                    <option value="2027-2028">FY 2027-2028</option>
                  </select>
                </div>

                {/* Rate 1: Classroom Consumable Grant */}
                <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-black text-teal-900">
                      1. Classroom Consumable Grant
                    </label>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-teal-100 text-teal-800">
                      Rs. per Eligible Class
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={rateConsumableInput}
                    onChange={(e) => {
                      setRateConsumableInput(e.target.value);
                      setRatesValidationError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-teal-300 bg-white text-xs font-black text-slate-900"
                  />
                  <div className="text-[11px] font-bold text-teal-800">
                    Formula: {liveClassesCount} Eligible Classes × Rs.{' '}
                    {(Number(rateConsumableInput) || 0).toLocaleString()} ={' '}
                    <strong>Rs. {(liveClassesCount * (Number(rateConsumableInput) || 0)).toLocaleString()}</strong>
                  </div>
                </div>

                {/* Rate 2: Pretty Repair Grant */}
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-black text-amber-900">
                      2. Pretty Repair Grant
                    </label>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                      Rs. per Eligible Class
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={ratePrettyRepairInput}
                    onChange={(e) => {
                      setRatePrettyRepairInput(e.target.value);
                      setRatesValidationError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-black text-slate-900"
                  />
                  <div className="text-[11px] font-bold text-amber-900">
                    Formula: {liveClassesCount} Eligible Classes × Rs.{' '}
                    {(Number(ratePrettyRepairInput) || 0).toLocaleString()} ={' '}
                    <strong>Rs. {(liveClassesCount * (Number(ratePrettyRepairInput) || 0)).toLocaleString()}</strong>
                  </div>
                </div>

                {/* Rate 3: Capitation Grant */}
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-black text-blue-900">
                      3. Capitation Grant
                    </label>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      Rs. per Active Student
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={rateCapitationInput}
                    onChange={(e) => {
                      setRateCapitationInput(e.target.value);
                      setRatesValidationError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white text-xs font-black text-slate-900"
                  />
                  <div className="text-[11px] font-bold text-blue-800">
                    Formula: {liveActiveStudentsCount} Active Students × Rs.{' '}
                    {(Number(rateCapitationInput) || 0).toLocaleString()} ={' '}
                    <strong>Rs. {(liveActiveStudentsCount * (Number(rateCapitationInput) || 0)).toLocaleString()}</strong>
                  </div>
                </div>

                {ratesValidationError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                    {ratesValidationError}
                  </div>
                )}

                <div className="gps-btn-row pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRateConsumableInput('13000');
                      setRatePrettyRepairInput('16000');
                      setRateCapitationInput('300');
                      setRatesValidationError(null);
                    }}
                    className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                  >
                    Official Defaults
                  </button>
                  <button
                    type="submit"
                    className="gps-btn bg-purple-600 hover:bg-purple-500 text-white"
                  >
                    Review &amp; Save Rates
                  </button>
                </div>
              </form>
            ) : (
              /* Confirmation Step Before Saving Rate Changes */
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-xs space-y-2">
                  <div className="font-black text-purple-900">
                    Confirm Grant Rate Update for FY {ratesFinYear}
                  </div>
                  <div className="space-y-1 text-[11px] font-bold text-slate-800">
                    <div className="flex justify-between">
                      <span>Classroom Consumable / Class:</span>
                      <span>
                        Rs. {grantRates.consumablePerClass.toLocaleString()} →{' '}
                        <strong className="text-purple-800">Rs. {Math.round(Number(rateConsumableInput)).toLocaleString()}</strong>
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pretty Repair / Class:</span>
                      <span>
                        Rs. {grantRates.prettyRepairPerClass.toLocaleString()} →{' '}
                        <strong className="text-purple-800">Rs. {Math.round(Number(ratePrettyRepairInput)).toLocaleString()}</strong>
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Capitation / Active Student:</span>
                      <span>
                        Rs. {grantRates.capitationPerStudent.toLocaleString()} →{' '}
                        <strong className="text-purple-800">Rs. {Math.round(Number(rateCapitationInput)).toLocaleString()}</strong>
                      </span>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-purple-900 font-semibold pt-1 border-t border-purple-200">
                    Previous rates will be preserved in Rate History. Completed historical grant allocations will NOT be modified.
                  </p>
                </div>

                <div className="gps-btn-row">
                  <button
                    type="button"
                    onClick={() => setRatesConfirmStep(false)}
                    className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSaveGrantRates}
                    className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <CheckCircle2 size={15} />
                    <span>Confirm &amp; Save</span>
                  </button>
                </div>
              </div>
            )}

            {/* Preserved Rate Change History */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5">
                <History size={13} className="text-purple-600" />
                <span>Previous Rate History ({rateHistory.length})</span>
              </div>
              {rateHistory.length === 0 ? (
                <div className="text-[11px] text-slate-500 font-semibold">
                  Active baseline: Consumable Rs. 13,000/class • Pretty Repair Rs. 16,000/class • Capitation Rs. 300/student.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {rateHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-[10.5px] font-semibold text-slate-700"
                    >
                      <div className="flex justify-between font-black text-slate-900">
                        <span>FY {h.financialYear}</span>
                        <span className="text-slate-500">{DateFormatter.format(h.changedAt)}</span>
                      </div>
                      <div>
                        Consumable: Rs.{h.newRates.consumablePerClass.toLocaleString()} • Repair: Rs.
                        {h.newRates.prettyRepairPerClass.toLocaleString()} • Capitation: Rs.
                        {h.newRates.capitationPerStudent.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="text-[10.5px] font-bold text-emerald-700 pt-1">
                Preserved Historical Approved Allocations: {allocationHistory.length} financial period(s) protected from retroactive rate changes.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 7 MODAL: SHARE MASTER FUND ALLOCATION REPORT */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Share2 size={18} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-sky-700">
                    GPS Chambai Kohat (EMIS: 16454) • FY {autoFinPeriod}
                  </span>
                  <h3 className="text-base font-black text-slate-900">Share Fund Allocation Report</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
              {buildPlainTextShareSummary()}
            </div>

            {shareStatusMsg && (
              <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold">
                {shareStatusMsg}
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                disabled={shareBusy}
                onClick={handleNativeSharePdfReport}
                className="gps-btn gps-btn-full bg-sky-600 hover:bg-sky-500 text-white shadow-sm"
              >
                <Share2 size={15} />
                <span>
                  {shareBusy
                    ? 'Preparing A4 PDF for Share...'
                    : 'Open System Share Sheet (PDF — WhatsApp, Bluetooth, Nearby/Quick Share, Email)'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = `https://wa.me/?text=${encodeURIComponent(buildPlainTextShareSummary())}`;
                    const a = document.createElement('a');
                    a.href = url;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    a.setAttribute('data-universal-bypass', 'true');
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setShareStatusMsg('Opened WhatsApp share with formatted PTC report summary.');
                  }}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Share2 size={14} />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const subject = encodeURIComponent(
                      `PTC Master Fund Allocation Report (FY ${autoFinPeriod}) — GPS Chambai Kohat`
                    );
                    const body = encodeURIComponent(buildPlainTextShareSummary());
                    const a = document.createElement('a');
                    a.href = `mailto:?subject=${subject}&body=${body}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setShareStatusMsg('Opened Email composer with PTC report summary.');
                  }}
                  className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-500 text-white"
                >
                  <Mail size={14} />
                  <span>Email</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(buildPlainTextShareSummary());
                      setShareStatusMsg('Copied formatted report summary to clipboard!');
                    } catch {
                      setShareStatusMsg('Clipboard access unavailable. Use Save PDF or WhatsApp.');
                    }
                  }}
                  className="gps-btn gps-btn-sm bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                >
                  <Copy size={14} />
                  <span>Copy Summary</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportMasterPdf}
                  className="gps-btn gps-btn-sm bg-teal-600 hover:bg-teal-500 text-white"
                >
                  <Download size={14} />
                  <span>Save A4 PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 8 MODAL: EXPORT (PDF, JPG, A4 PAGE) WITH LIVE A4 PREVIEW */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-3xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-teal-500/20 border border-teal-400/30 text-teal-300 flex items-center justify-center shrink-0">
                  <FileDown size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    Export Master Fund Allocation (PDF, JPG, A4 Page)
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold truncate">
                    GPS Chambai Kohat (EMIS: 16454) • FY {autoFinPeriod} • A4{' '}
                    {exportOrientation === 'portrait' ? 'Portrait (210×297mm)' : 'Landscape (297×210mm)'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
                aria-label="Close Export Modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Export Options Bar */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-200 p-0.5">
                  <button
                    type="button"
                    onClick={() => setExportOrientation('portrait')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      exportOrientation === 'portrait'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    A4 Portrait
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportOrientation('landscape')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      exportOrientation === 'landscape'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    A4 Landscape
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 text-[11px] font-black text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportIncludeLedger}
                    onChange={(e) => setExportIncludeLedger(e.target.checked)}
                  />
                  <span>Include Ledger ({filteredTransactions.length})</span>
                </label>
              </div>

              <span className="inline-flex items-center gap-1 text-[10px] font-black text-teal-700 bg-teal-50 border border-teal-200 px-2 py-1 rounded-lg">
                <Eye size={12} />
                <span>A4 Preview Ready</span>
              </span>
            </div>

            {exportStatusMsg && (
              <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
                <span>{exportStatusMsg}</span>
              </div>
            )}

            {/* Live Fit-in-Width A4 Document Preview */}
            <div
              ref={exportPreviewWrapperRef}
              className="flex-1 bg-slate-200 p-3 overflow-y-auto overflow-x-hidden"
            >
              {(() => {
                const pageW = exportOrientation === 'landscape' ? 1122 : 794;
                const pageH = exportOrientation === 'landscape' ? 794 : 1123;
                const scale = Math.min(1, Math.max(0.28, (exportContainerWidth - 24) / pageW));
                return (
                  <div className="w-full flex justify-center">
                    <div
                      data-preserve-light="true"
                      style={{
                        width: `${Math.floor(pageW * scale)}px`,
                        height: `${Math.ceil(pageH * scale)}px`,
                        position: 'relative',
                      }}
                      className="bg-white rounded-xl shadow-md border border-slate-300 overflow-hidden shrink-0"
                    >
                      <iframe
                        title="A4 Export Preview"
                        srcDoc={exportPreviewFullHtml}
                        style={{
                          width: `${pageW}px`,
                          height: `${pageH}px`,
                          transform: `scale(${scale})`,
                          transformOrigin: 'top left',
                          border: 0,
                          display: 'block',
                          backgroundColor: '#ffffff',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Export Action Footer */}
            <div className="p-3 bg-white border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={handleExportMasterPdf}
                className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white"
              >
                <FileText size={14} />
                <span>{exportBusy === 'pdf' ? 'Saving PDF...' : 'Export PDF (A4)'}</span>
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={handleExportMasterJpg}
                className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white"
              >
                <ImageIcon size={14} />
                <span>{exportBusy === 'jpg' ? 'Saving JPG...' : 'Export JPG (HQ)'}</span>
              </button>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={handleShareFromExportModal}
                className="gps-btn gps-btn-sm bg-sky-600 hover:bg-sky-500 text-white"
              >
                <Share2 size={14} />
                <span>{exportBusy === 'share' ? 'Sharing...' : 'Share File'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowExportModal(false);
                  handlePrintMasterFundAllocation();
                }}
                className="gps-btn gps-btn-sm bg-slate-800 hover:bg-slate-700 text-white"
              >
                <Printer size={14} />
                <span>Full A4 Print</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 9 MODAL: STUDENT FUND DISTRIBUTION (PROMPT 07 PART 6) */}
      {showStudentFundModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-3xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="bg-indigo-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Users size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    9. Student Fund Distribution (Centralized PTC Ledger)
                  </h3>
                  <p className="text-[10px] text-indigo-200 font-semibold truncate">
                    Live Active Students: {liveActiveStudents.length} Eligible • Available PTC Fund Balance: Rs.{' '}
                    {Math.max(availableBalance, unallocatedBalance).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStudentFundModal(false)}
                className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {sfError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{sfError}</span>
                </div>
              )}

              {(() => {
                const currentCentralBalance = Math.max(0, availableBalance);
                const perStudentAmt = Math.max(0, Number(sfPerStudentAmount) || 0);
                const uniqueSelectedIds = Array.from(new Set(sfSelectedStudentIds));
                const selectedStudentsCount = uniqueSelectedIds.length;
                const totalDistributionAmt = selectedStudentsCount * perStudentAmt;
                const remainingAfter = currentCentralBalance - totalDistributionAmt;

                const filteredEligibleStudents = liveActiveStudents.filter(
                  (s) => sfClassFilter === 'ALL' || s.classId === sfClassFilter || s.className === sfClassFilter
                );

                const handleAutoSelectRequiredCount = () => {
                  const reqCount = Math.max(0, Math.min(filteredEligibleStudents.length, Number(sfRequiredCountInput) || 0));
                  const pickedIds = filteredEligibleStudents
                    .slice(0, reqCount)
                    .map((s) => s.id || s.admissionNo);
                  setSfSelectedStudentIds(Array.from(new Set(pickedIds)));
                };

                const handleToggleStudent = (id: string) => {
                  setSfSelectedStudentIds((prev) =>
                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                  );
                };

                const handlePrintStudentDistReport = (rec: StudentFundDistributionRecord) => {
                  const rowsHtml = rec.recipients
                    .map(
                      (r, i) => `
                        <tr>
                          <td>${i + 1}</td>
                          <td>${r.admissionNo}</td>
                          <td><strong>${r.name}</strong></td>
                          <td>${r.fatherName}</td>
                          <td>${r.className}</td>
                          <td>Rs. ${r.amount.toLocaleString()}</td>
                          <td>__________________</td>
                        </tr>`
                    )
                    .join('');
                  const html = `
                    <div style="margin-bottom:12px;padding:10px;border:1px solid #4338ca;border-radius:8px;background:#eef2ff;">
                      <div><strong>Reference No:</strong> ${rec.referenceNo} &nbsp;|&nbsp; <strong>Date:</strong> ${DateFormatter.format(rec.date)} &nbsp;|&nbsp; <strong>Financial Year:</strong> ${rec.financialYear}</div>
                      <div><strong>Distribution Purpose:</strong> ${rec.purpose}</div>
                      <div><strong>Selected Students:</strong> ${rec.selectedStudentsCount} &nbsp;|&nbsp; <strong>Fund Per Student:</strong> Rs. ${rec.fundPerStudent.toLocaleString()} &nbsp;|&nbsp; <strong>Total Distributed:</strong> Rs. ${rec.totalDistributedAmount.toLocaleString()}</div>
                      <div><strong>Remaining PTC Balance After Distribution:</strong> Rs. ${rec.remainingBalanceAfter.toLocaleString()} &nbsp;|&nbsp; <strong>Approved By:</strong> ${rec.approvedBy}</div>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Adm No</th>
                          <th>Student Name</th>
                          <th>Father Name</th>
                          <th>Class</th>
                          <th>Amount Received</th>
                          <th>Recipient / Parent Signature</th>
                        </tr>
                      </thead>
                      <tbody>${rowsHtml}</tbody>
                    </table>
                  `;
                  printHtmlDocument(
                    `PTC Student Fund Distribution Report — ${rec.referenceNo}`,
                    html,
                    'portrait',
                    true,
                    'GPS CHAMBAI/PTC Fund'
                  );
                };

                const handleSaveStudentFundDistribution = (e: React.FormEvent) => {
                  e.preventDefault();
                  setSfError(null);

                  if (uniqueSelectedIds.length === 0) {
                    setSfError('Please select at least 1 active student from the database.');
                    return;
                  }
                  if (perStudentAmt <= 0) {
                    setSfError('Fund amount per student must be greater than Rs. 0.');
                    return;
                  }
                  if (!sfPurpose.trim()) {
                    setSfError('Please enter a distribution purpose.');
                    return;
                  }
                  if (totalDistributionAmt > currentCentralBalance) {
                    setSfError(
                      `Insufficient PTC Fund Balance: Total distribution (Rs. ${totalDistributionAmt.toLocaleString()}) exceeds current available PTC balance (Rs. ${currentCentralBalance.toLocaleString()}). Negative balance is blocked.`
                    );
                    return;
                  }

                  const dupRef = studentDistHistory.find(
                    (h) => h.referenceNo.trim().toLowerCase() === sfRefNo.trim().toLowerCase()
                  );
                  if (dupRef) {
                    setSfError(`Duplicate reference number "${sfRefNo}" blocked. Please use a unique reference number.`);
                    return;
                  }

                  const recipients = uniqueSelectedIds
                    .map((sid) =>
                      liveActiveStudents.find((s) => (s.id || s.admissionNo) === sid)
                    )
                    .filter((s): s is Student => Boolean(s))
                    .map((s) => ({
                      studentId: s.id || s.admissionNo,
                      admissionNo: s.admissionNo,
                      name: s.name,
                      fatherName: s.fatherName,
                      className: s.className || s.classId,
                      amount: perStudentAmt,
                    }));

                  const ledgerTxId = `ft-std-${Date.now()}`;
                  StorageService.addFinance({
                    id: ledgerTxId,
                    fundType: 'Capitation Grant',
                    type: 'Expense',
                    amount: totalDistributionAmt,
                    date: sfDate,
                    productName: 'Student Fund Distribution',
                    title: `Student Fund Distribution (${recipients.length} Students @ Rs. ${perStudentAmt}) — ${sfPurpose.trim()}`,
                    voucherNo: sfRefNo.trim(),
                    receiptNo: sfRefNo.trim(),
                    category: 'Student Fund Distribution',
                    approvedBy: sfApprovedBy.trim(),
                    remarks: `Distributed to ${recipients.length} active students. Remaining Balance: Rs. ${remainingAfter.toLocaleString()}`,
                  });

                  const newRecord: StudentFundDistributionRecord = {
                    id: `sfd-${Date.now()}`,
                    ledgerTxId,
                    date: sfDate,
                    financialYear: autoFinPeriod,
                    purpose: sfPurpose.trim(),
                    fundPerStudent: perStudentAmt,
                    selectedStudentsCount: recipients.length,
                    totalDistributedAmount: totalDistributionAmt,
                    remainingBalanceAfter: remainingAfter,
                    referenceNo: sfRefNo.trim(),
                    approvedBy: sfApprovedBy.trim(),
                    status: 'Approved',
                    recipients,
                  };

                  const nextHistory = [newRecord, ...studentDistHistory];
                  setStudentDistHistory(nextHistory);
                  localStorage.setItem(PTC_STUDENT_DIST_KEY, JSON.stringify(nextHistory));

                  appendAuditLog({
                    action: 'STUDENT_FUND_DISTRIBUTED',
                    authorizedBy: sfApprovedBy.trim(),
                    financialYear: autoFinPeriod,
                    recordId: newRecord.id,
                    amount: totalDistributionAmt,
                    details: `Distributed Rs. ${totalDistributionAmt.toLocaleString()} (${recipients.length} students × Rs. ${perStudentAmt.toLocaleString()}) — Ref: ${newRecord.referenceNo}`,
                  });

                  refresh();
                  setSfSelectedStudentIds([]);
                  showToast(
                    `Student Fund Distribution saved (Rs. ${totalDistributionAmt.toLocaleString()} for ${recipients.length} students)!`
                  );
                };

                return (
                  <>
                    {/* Live Formula Summary Banner */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-300">
                        <div className="text-[10px] font-bold text-slate-500">Available PTC Balance</div>
                        <div className="text-sm font-black text-slate-900">
                          Rs. {currentCentralBalance.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                        <div className="text-[10px] font-bold text-indigo-700">Selected Students</div>
                        <div className="text-sm font-black text-indigo-900">
                          {selectedStudentsCount} / {liveActiveStudents.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200">
                        <div className="text-[10px] font-bold text-blue-700">
                          Total = {selectedStudentsCount} × Rs. {perStudentAmt.toLocaleString()}
                        </div>
                        <div className="text-sm font-black text-blue-900">
                          Rs. {totalDistributionAmt.toLocaleString()}
                        </div>
                      </div>
                      <div
                        className={`p-2.5 rounded-2xl border ${
                          remainingAfter < 0
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                      >
                        <div className="text-[10px] font-bold">Remaining Balance</div>
                        <div className="text-sm font-black">
                          Rs. {remainingAfter.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleSaveStudentFundDistribution} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Distribution Date
                          </label>
                          <FormattedDateInput
                            value={sfDate}
                            onChange={setSfDate}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Fund Amount Per Student (Rs.)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={sfPerStudentAmount}
                            onChange={(e) => setSfPerStudentAmount(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Reference / Voucher No.
                          </label>
                          <input
                            type="text"
                            value={sfRefNo}
                            onChange={(e) => setSfRefNo(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Distribution Purpose
                          </label>
                          <input
                            type="text"
                            value={sfPurpose}
                            onChange={(e) => setSfPurpose(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Approved By
                          </label>
                          <input
                            type="text"
                            value={sfApprovedBy}
                            onChange={(e) => setSfApprovedBy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      {/* Quick Number of Students Selector + Class Filter */}
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-black text-slate-800">
                              Select Active Students ({filteredEligibleStudents.length} Eligible):
                            </span>
                            <select
                              value={sfClassFilter}
                              onChange={(e) => setSfClassFilter(e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                            >
                              <option value="ALL">All Classes</option>
                              {liveClasses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              max={filteredEligibleStudents.length}
                              value={sfRequiredCountInput}
                              onChange={(e) => setSfRequiredCountInput(e.target.value)}
                              className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs font-black bg-white"
                              title="Enter required number of students"
                            />
                            <button
                              type="button"
                              onClick={handleAutoSelectRequiredCount}
                              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black cursor-pointer"
                            >
                              Select {sfRequiredCountInput || 0} Students
                            </button>
                            <button
                              type="button"
                              onClick={() => setSfSelectedStudentIds([])}
                              className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                          {filteredEligibleStudents.map((stu) => {
                            const sid = stu.id || stu.admissionNo;
                            const checked = uniqueSelectedIds.includes(sid);
                            return (
                              <label
                                key={sid}
                                className={`p-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                                  checked
                                    ? 'bg-indigo-50 border-indigo-400 text-indigo-950 font-black'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-200'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleStudent(sid)}
                                  />
                                  <div className="min-w-0">
                                    <div className="truncate">
                                      {stu.name} <span className="text-[10px] text-slate-500">S/O {stu.fatherName}</span>
                                    </div>
                                    <div className="text-[10px] text-slate-500">
                                      Adm #{stu.admissionNo} • {stu.className || stu.classId}
                                    </div>
                                  </div>
                                </div>
                                {checked && (
                                  <span className="text-[10px] font-black text-indigo-700 shrink-0">
                                    Rs. {perStudentAmt.toLocaleString()}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowStudentFundModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-black cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="submit"
                          disabled={remainingAfter < 0 || selectedStudentsCount === 0}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          <span>
                            Confirm &amp; Deduct Rs. {totalDistributionAmt.toLocaleString()}
                          </span>
                        </button>
                      </div>
                    </form>

                    {/* Saved Student Fund Distribution History */}
                    <div className="border-t border-slate-200 pt-3">
                      <h4 className="text-xs font-black uppercase text-slate-700 mb-2">
                        Student Fund Distribution History ({studentDistHistory.length})
                      </h4>
                      {studentDistHistory.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          No student fund distributions recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {studentDistHistory.map((rec) => (
                            <div
                              key={rec.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-black text-slate-900">
                                  {rec.purpose} ({rec.selectedStudentsCount} Students × Rs.{' '}
                                  {rec.fundPerStudent.toLocaleString()} = Rs.{' '}
                                  {rec.totalDistributedAmount.toLocaleString()})
                                </div>
                                <div className="text-[10px] text-slate-500 font-semibold">
                                  Ref: {rec.referenceNo} • Date: {DateFormatter.format(rec.date)} • FY {rec.financialYear} • Approved By:{' '}
                                  {rec.approvedBy}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePrintStudentDistReport(rec)}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Printer size={12} />
                                <span>Print A4 Report</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 10 MODAL: CLASS-WISE FUND DISTRIBUTION (PROMPT 07 PART 6) */}
      {showClassFundModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-3xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="bg-cyan-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Package size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    10. Class-wise Fund Distribution (User-Selected Classes Only)
                  </h3>
                  <p className="text-[10px] text-cyan-200 font-semibold truncate">
                    Available Classes: {liveClasses.length} • Available PTC Fund Balance: Rs.{' '}
                    {Math.max(0, availableBalance).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClassFundModal(false)}
                className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cfError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{cfError}</span>
                </div>
              )}

              {(() => {
                const currentCentralBalance = Math.max(0, availableBalance);
                const uniqueClassIds = Array.from(new Set(cfSelectedClassIds));
                const selectedClassCount = uniqueClassIds.length;
                const rawAmt = Math.max(0, Number(cfAmountInput) || 0);
                const fundPerClass =
                  cfMethod === 'per_class'
                    ? rawAmt
                    : selectedClassCount > 0
                    ? Math.round(rawAmt / selectedClassCount)
                    : 0;
                const totalDistributed =
                  cfMethod === 'per_class'
                    ? selectedClassCount * rawAmt
                    : selectedClassCount > 0
                    ? rawAmt
                    : 0;
                const remainingAfter = currentCentralBalance - totalDistributed;

                const handleToggleClass = (cid: string) => {
                  setCfSelectedClassIds((prev) =>
                    prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
                  );
                };

                const handlePrintClassDistReport = (rec: ClassFundDistributionRecord) => {
                  const rowsHtml = rec.classAllocations
                    .map(
                      (c, i) => `
                        <tr>
                          <td>${i + 1}</td>
                          <td><strong>${c.className}</strong></td>
                          <td>Rs. ${c.amount.toLocaleString()}</td>
                          <td>__________________</td>
                        </tr>`
                    )
                    .join('');
                  const html = `
                    <div style="margin-bottom:12px;padding:10px;border:1px solid #0e7490;border-radius:8px;background:#ecfeff;">
                      <div><strong>Reference No:</strong> ${rec.referenceNo} &nbsp;|&nbsp; <strong>Date:</strong> ${DateFormatter.format(rec.date)} &nbsp;|&nbsp; <strong>Financial Year:</strong> ${rec.financialYear}</div>
                      <div><strong>Purpose:</strong> ${rec.purpose}</div>
                      <div><strong>Selected Classes:</strong> ${rec.selectedClassesCount} &nbsp;|&nbsp; <strong>Per-Class Amount:</strong> Rs. ${rec.fundPerClass.toLocaleString()} &nbsp;|&nbsp; <strong>Total Distributed:</strong> Rs. ${rec.totalDistributedAmount.toLocaleString()}</div>
                      <div><strong>Remaining PTC Balance After Distribution:</strong> Rs. ${rec.remainingBalanceAfter.toLocaleString()} &nbsp;|&nbsp; <strong>Approved By:</strong> ${rec.approvedBy}</div>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Selected Class</th>
                          <th>Allocated Fund Amount</th>
                          <th>Class Incharge Signature</th>
                        </tr>
                      </thead>
                      <tbody>${rowsHtml}</tbody>
                    </table>
                  `;
                  printHtmlDocument(
                    `PTC Class-wise Fund Distribution Report — ${rec.referenceNo}`,
                    html,
                    'portrait',
                    true,
                    'GPS CHAMBAI/PTC Fund'
                  );
                };

                const handleSaveClassFundDistribution = (e: React.FormEvent) => {
                  e.preventDefault();
                  setCfError(null);

                  if (selectedClassCount === 0) {
                    setCfError('Please select at least 1 class to distribute funds.');
                    return;
                  }
                  if (totalDistributed <= 0) {
                    setCfError('Total distribution amount must be greater than Rs. 0.');
                    return;
                  }
                  if (totalDistributed > currentCentralBalance) {
                    setCfError(
                      `Insufficient PTC Fund Balance: Total distribution (Rs. ${totalDistributed.toLocaleString()}) exceeds available PTC balance (Rs. ${currentCentralBalance.toLocaleString()}).`
                    );
                    return;
                  }

                  const dupRef = classDistHistory.find(
                    (h) => h.referenceNo.trim().toLowerCase() === cfRefNo.trim().toLowerCase()
                  );
                  if (dupRef) {
                    setCfError(`Duplicate reference number "${cfRefNo}" blocked. Please enter a unique reference.`);
                    return;
                  }

                  const classAllocations = uniqueClassIds.map((cid, idx) => {
                    const cls = liveClasses.find((c) => c.id === cid);
                    const amount =
                      cfMethod === 'per_class'
                        ? rawAmt
                        : idx === uniqueClassIds.length - 1
                        ? totalDistributed - fundPerClass * (uniqueClassIds.length - 1)
                        : fundPerClass;
                    return {
                      classId: cid,
                      className: cls?.name || cid,
                      amount,
                    };
                  });

                  const ledgerTxId = `ft-cls-${Date.now()}`;
                  StorageService.addFinance({
                    id: ledgerTxId,
                    fundType: 'Classroom Consumable Grant',
                    type: 'Expense',
                    amount: totalDistributed,
                    date: cfDate,
                    productName: 'Class-wise Fund Distribution',
                    title: `Class-wise Fund Distribution (${selectedClassCount} Classes: ${classAllocations
                      .map((c) => c.className)
                      .join(', ')}) — ${cfPurpose.trim()}`,
                    voucherNo: cfRefNo.trim(),
                    receiptNo: cfRefNo.trim(),
                    category: 'Class-wise Fund Distribution',
                    approvedBy: cfApprovedBy.trim(),
                    remarks: `Distributed across ${selectedClassCount} selected classes. Remaining balance: Rs. ${remainingAfter.toLocaleString()}`,
                  });

                  const newRecord: ClassFundDistributionRecord = {
                    id: `cfd-${Date.now()}`,
                    ledgerTxId,
                    date: cfDate,
                    financialYear: autoFinPeriod,
                    purpose: cfPurpose.trim(),
                    distributionMethod: cfMethod,
                    fundPerClass,
                    selectedClassesCount: selectedClassCount,
                    totalDistributedAmount: totalDistributed,
                    remainingBalanceAfter: remainingAfter,
                    referenceNo: cfRefNo.trim(),
                    approvedBy: cfApprovedBy.trim(),
                    status: 'Approved',
                    classAllocations,
                  };

                  const nextHistory = [newRecord, ...classDistHistory];
                  setClassDistHistory(nextHistory);
                  localStorage.setItem(PTC_CLASS_DIST_KEY, JSON.stringify(nextHistory));

                  appendAuditLog({
                    action: 'CLASS_FUND_DISTRIBUTED',
                    authorizedBy: cfApprovedBy.trim(),
                    financialYear: autoFinPeriod,
                    recordId: newRecord.id,
                    amount: totalDistributed,
                    details: `Distributed Rs. ${totalDistributed.toLocaleString()} across ${selectedClassCount} classes (${classAllocations
                      .map((c) => `${c.className}: Rs.${c.amount.toLocaleString()}`)
                      .join(', ')}) — Ref: ${newRecord.referenceNo}`,
                  });

                  refresh();
                  setCfSelectedClassIds([]);
                  showToast(
                    `Class-wise Fund Distribution saved (Rs. ${totalDistributed.toLocaleString()} across ${selectedClassCount} selected classes)!`
                  );
                };

                return (
                  <>
                    {/* Live Formula Summary Banner */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div className="p-2.5 rounded-2xl bg-slate-100 border border-slate-300">
                        <div className="text-[10px] font-bold text-slate-500">Available PTC Balance</div>
                        <div className="text-sm font-black text-slate-900">
                          Rs. {currentCentralBalance.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-cyan-50 border border-cyan-200">
                        <div className="text-[10px] font-bold text-cyan-700">Selected Classes</div>
                        <div className="text-sm font-black text-cyan-900">
                          {selectedClassCount} / {liveClasses.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200">
                        <div className="text-[10px] font-bold text-blue-700">
                          Total ({selectedClassCount} × Rs. {fundPerClass.toLocaleString()})
                        </div>
                        <div className="text-sm font-black text-blue-900">
                          Rs. {totalDistributed.toLocaleString()}
                        </div>
                      </div>
                      <div
                        className={`p-2.5 rounded-2xl border ${
                          remainingAfter < 0
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                      >
                        <div className="text-[10px] font-bold">Remaining Balance</div>
                        <div className="text-sm font-black">
                          Rs. {remainingAfter.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <form onSubmit={handleSaveClassFundDistribution} className="space-y-3">
                      {/* Select Any Required Classes (Never Auto-Select All) */}
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-800">
                            Select Required Classes ({selectedClassCount} Selected):
                          </span>
                          <button
                            type="button"
                            onClick={() => setCfSelectedClassIds([])}
                            className="text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Clear Selection
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {liveClasses.map((cls) => {
                            const checked = uniqueClassIds.includes(cls.id);
                            return (
                              <label
                                key={cls.id}
                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                                  checked
                                    ? 'bg-cyan-50 border-cyan-600 text-cyan-950 font-black shadow-2xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-cyan-300'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleClass(cls.id)}
                                  />
                                  <span>{cls.name}</span>
                                </div>
                                {checked && (
                                  <span className="text-[10px] font-black text-cyan-700">
                                    Rs.{fundPerClass.toLocaleString()}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Distribution Method
                          </label>
                          <select
                            value={cfMethod}
                            onChange={(e) => setCfMethod(e.target.value as 'per_class' | 'total_equal')}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                          >
                            <option value="per_class">Per-Class Amount (Selected × Amount)</option>
                            <option value="total_equal">Total Amount Split Equally</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            {cfMethod === 'per_class' ? 'Amount Per Selected Class (Rs.)' : 'Total Amount to Split (Rs.)'}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={cfAmountInput}
                            onChange={(e) => setCfAmountInput(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Reference / Voucher No.
                          </label>
                          <input
                            type="text"
                            value={cfRefNo}
                            onChange={(e) => setCfRefNo(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Distribution Date
                          </label>
                          <FormattedDateInput
                            value={cfDate}
                            onChange={setCfDate}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Distribution Purpose
                          </label>
                          <input
                            type="text"
                            value={cfPurpose}
                            onChange={(e) => setCfPurpose(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Approved By
                          </label>
                          <input
                            type="text"
                            value={cfApprovedBy}
                            onChange={(e) => setCfApprovedBy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowClassFundModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-black cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="submit"
                          disabled={remainingAfter < 0 || selectedClassCount === 0}
                          className="px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-600 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          <span>
                            Confirm &amp; Deduct Rs. {totalDistributed.toLocaleString()}
                          </span>
                        </button>
                      </div>
                    </form>

                    {/* Saved Class-wise Distribution History */}
                    <div className="border-t border-slate-200 pt-3">
                      <h4 className="text-xs font-black uppercase text-slate-700 mb-2">
                        Class-wise Fund Distribution History ({classDistHistory.length})
                      </h4>
                      {classDistHistory.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          No class-wise fund distributions recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {classDistHistory.map((rec) => (
                            <div
                              key={rec.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-black text-slate-900">
                                  {rec.purpose} — {rec.selectedClassesCount} Classes (
                                  {rec.classAllocations.map((c) => c.className).join(', ')}) = Rs.{' '}
                                  {rec.totalDistributedAmount.toLocaleString()}
                                </div>
                                <div className="text-[10px] text-slate-500 font-semibold">
                                  Ref: {rec.referenceNo} • Date: {DateFormatter.format(rec.date)} • FY {rec.financialYear} • Approved By:{' '}
                                  {rec.approvedBy}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePrintClassDistReport(rec)}
                                className="px-2.5 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Printer size={12} />
                                <span>Print A4 Report</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 11 MODAL: DONATE FUND (PROMPT 07 PART 6) */}
      {showDonateFundModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-2xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="bg-amber-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    11. Donate Fund (School Donation &amp; Special Support Ledger)
                  </h3>
                  <p className="text-[10px] text-amber-200 font-semibold truncate">
                    Available PTC Fund Balance: Rs. {Math.max(0, availableBalance).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDonateFundModal(false)}
                className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {dfError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{dfError}</span>
                </div>
              )}

              {(() => {
                const currentCentralBalance = Math.max(0, availableBalance);
                const donateAmt = Math.max(0, Number(dfAmount) || 0);
                const remainingAfter = currentCentralBalance - donateAmt;

                const handleUploadDonateReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const res = await readFileAsDataUrl(file, 'GPS CHAMBAI/PTC Fund', 'PTC Donate Fund');
                    setDfReceiptUrl(res.dataUrl);
                    setDfReceiptName(res.fileName);
                  } catch {
                    setDfError('Could not attach supporting receipt.');
                  }
                  e.target.value = '';
                };

                const handlePrintDonationReceipt = (rec: PtcDonationFundRecord) => {
                  const html = `
                    <div style="padding:14px;border:2px solid #b45309;border-radius:10px;background:#fffbeb;">
                      <h3 style="margin:0 0 10px 0;color:#78350f;">OFFICIAL PTC DONATION / SPECIAL SUPPORT VOUCHER</h3>
                      <table>
                        <tbody>
                          <tr><th>Voucher / Reference No</th><td>${rec.referenceNo}</td><th>Date</th><td>${DateFormatter.format(rec.date)}</td></tr>
                          <tr><th>Recipient / Organization</th><td colspan="3"><strong>${rec.recipientOrganization}</strong></td></tr>
                          <tr><th>Donation Purpose</th><td colspan="3">${rec.donationPurpose}</td></tr>
                          <tr><th>Approved Amount</th><td><strong>Rs. ${rec.amount.toLocaleString()}</strong></td><th>Financial Year</th><td>${rec.financialYear}</td></tr>
                          <tr><th>Approved By</th><td>${rec.approvedBy}</td><th>Status</th><td>${rec.status}</td></tr>
                          <tr><th>Notes / Remarks</th><td colspan="3">${rec.notes || 'N/A'}</td></tr>
                        </tbody>
                      </table>
                    </div>
                  `;
                  printHtmlDocument(
                    `PTC Donate Fund Receipt — ${rec.referenceNo}`,
                    html,
                    'portrait',
                    true,
                    'GPS CHAMBAI/PTC Fund'
                  );
                };

                const handleSaveDonateFund = (e: React.FormEvent) => {
                  e.preventDefault();
                  setDfError(null);

                  if (!dfRecipientOrg.trim()) {
                    setDfError('Please enter Recipient or Organization name.');
                    return;
                  }
                  if (!dfPurpose.trim()) {
                    setDfError('Please enter Donation Purpose.');
                    return;
                  }
                  if (donateAmt <= 0) {
                    setDfError('Donation amount must be greater than Rs. 0.');
                    return;
                  }
                  if (donateAmt > currentCentralBalance) {
                    setDfError(
                      `Insufficient PTC Fund Balance: Donation amount (Rs. ${donateAmt.toLocaleString()}) exceeds available PTC balance (Rs. ${currentCentralBalance.toLocaleString()}).`
                    );
                    return;
                  }
                  if (!dfConfirmed) {
                    setDfError('Please check the confirmation & approval box before saving.');
                    return;
                  }

                  const ledgerTxId = `ft-don-${Date.now()}`;
                  StorageService.addFinance({
                    id: ledgerTxId,
                    fundType: 'Capitation Grant',
                    type: 'Expense',
                    amount: donateAmt,
                    date: dfDate,
                    productName: 'Donate Fund',
                    title: `Donate Fund to ${dfRecipientOrg.trim()} — ${dfPurpose.trim()}`,
                    voucherNo: dfRefNo.trim(),
                    receiptNo: dfRefNo.trim(),
                    category: 'Donate Fund',
                    approvedBy: dfApprovedBy.trim(),
                    remarks: dfNotes.trim() || `Donation to ${dfRecipientOrg.trim()}`,
                  });

                  const newRec: PtcDonationFundRecord = {
                    id: `don-${Date.now()}`,
                    ledgerTxId,
                    date: dfDate,
                    financialYear: autoFinPeriod,
                    recipientOrganization: dfRecipientOrg.trim(),
                    donationPurpose: dfPurpose.trim(),
                    amount: donateAmt,
                    referenceNo: dfRefNo.trim(),
                    notes: dfNotes.trim(),
                    approvedBy: dfApprovedBy.trim(),
                    status: 'Approved',
                    receiptDataUrl: dfReceiptUrl,
                    receiptFileName: dfReceiptName,
                  };

                  const nextHistory = [newRec, ...donationHistory];
                  setDonationHistory(nextHistory);
                  localStorage.setItem(PTC_DONATION_KEY, JSON.stringify(nextHistory));

                  appendAuditLog({
                    action: 'DONATE_FUND_RECORDED',
                    authorizedBy: dfApprovedBy.trim(),
                    financialYear: autoFinPeriod,
                    recordId: newRec.id,
                    amount: donateAmt,
                    details: `Donate Fund: Rs. ${donateAmt.toLocaleString()} to "${newRec.recipientOrganization}" (${newRec.donationPurpose}) — Ref: ${newRec.referenceNo}`,
                  });

                  refresh();
                  setDfRecipientOrg('');
                  setDfAmount('');
                  setDfNotes('');
                  setDfReceiptUrl(undefined);
                  setDfReceiptName(undefined);
                  setDfConfirmed(false);
                  showToast(`Donate Fund entry (Rs. ${donateAmt.toLocaleString()}) recorded in PTC Ledger!`);
                };

                return (
                  <>
                    <form onSubmit={handleSaveDonateFund} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Donation Date
                          </label>
                          <FormattedDateInput
                            value={dfDate}
                            onChange={setDfDate}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Reference Number
                          </label>
                          <input
                            type="text"
                            value={dfRefNo}
                            onChange={(e) => setDfRefNo(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Recipient or Organization
                          </label>
                          <input
                            type="text"
                            value={dfRecipientOrg}
                            onChange={(e) => setDfRecipientOrg(e.target.value)}
                            placeholder="e.g. Orphan Student Welfare / Community Relief"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Amount (Rs.)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={dfAmount}
                            onChange={(e) => setDfAmount(e.target.value)}
                            placeholder="Enter donation amount"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Donation Purpose
                          </label>
                          <input
                            type="text"
                            value={dfPurpose}
                            onChange={(e) => setDfPurpose(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Approved By (PTC Chairman / Head Teacher)
                          </label>
                          <input
                            type="text"
                            value={dfApprovedBy}
                            onChange={(e) => setDfApprovedBy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-black text-slate-700 mb-1">
                          Notes / Remarks
                        </label>
                        <input
                          type="text"
                          value={dfNotes}
                          onChange={(e) => setDfNotes(e.target.value)}
                          placeholder="Additional details or resolution reference"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-xs font-bold text-slate-700">
                          Supporting Receipt / Document:{' '}
                          <span className="text-amber-700 font-black">
                            {dfReceiptName || 'None attached'}
                          </span>
                        </div>
                        <div>
                          <input
                            ref={dfReceiptInputRef}
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,image/*"
                            onChange={handleUploadDonateReceipt}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => dfReceiptInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Upload size={13} />
                            <span>Attach from Phone Storage</span>
                          </button>
                        </div>
                      </div>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dfConfirmed}
                          onChange={(e) => setDfConfirmed(e.target.checked)}
                        />
                        <span>
                          I confirm that this donation of Rs. {donateAmt.toLocaleString()} is approved by the PTC Council. Remaining balance: Rs. {remainingAfter.toLocaleString()}.
                        </span>
                      </label>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowDonateFundModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-black cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="submit"
                          disabled={remainingAfter < 0 || donateAmt <= 0}
                          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          <span>Save Donate Fund Entry</span>
                        </button>
                      </div>
                    </form>

                    {/* Saved Donate Fund History */}
                    <div className="border-t border-slate-200 pt-3">
                      <h4 className="text-xs font-black uppercase text-slate-700 mb-2">
                        Donate Fund History ({donationHistory.length})
                      </h4>
                      {donationHistory.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          No Donate Fund records saved yet.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-44 overflow-y-auto">
                          {donationHistory.map((rec) => (
                            <div
                              key={rec.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-black text-slate-900">
                                  {rec.recipientOrganization} — Rs. {rec.amount.toLocaleString()} ({rec.donationPurpose})
                                </div>
                                <div className="text-[10px] text-slate-500 font-semibold">
                                  Ref: {rec.referenceNo} • Date: {DateFormatter.format(rec.date)} • Approved By: {rec.approvedBy}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePrintDonationReceipt(rec)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Printer size={12} />
                                <span>Print Receipt</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* BUTTON 12 MODAL: OTHER FUND (PROMPT 07 PART 6) */}
      {showOtherFundModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-2xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="bg-fuchsia-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Receipt size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">
                    12. Other Fund (Miscellaneous &amp; Special-Purpose PTC Ledger)
                  </h3>
                  <p className="text-[10px] text-fuchsia-200 font-semibold truncate">
                    Available PTC Fund Balance: Rs. {Math.max(0, availableBalance).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOtherFundModal(false)}
                className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {ofError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{ofError}</span>
                </div>
              )}

              {(() => {
                const currentCentralBalance = Math.max(0, availableBalance);
                const otherAmt = Math.max(0, Number(ofAmount) || 0);
                const remainingAfter = currentCentralBalance - otherAmt;

                const handleUploadOtherDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const res = await readFileAsDataUrl(file, 'GPS CHAMBAI/PTC Fund', 'PTC Other Fund');
                    setOfDocUrl(res.dataUrl);
                    setOfDocName(res.fileName);
                  } catch {
                    setOfError('Could not attach supporting document.');
                  }
                  e.target.value = '';
                };

                const handlePrintOtherFundReport = (rec: PtcOtherFundRecord) => {
                  const html = `
                    <div style="padding:14px;border:2px solid #86198f;border-radius:10px;background:#fdf4ff;">
                      <h3 style="margin:0 0 10px 0;color:#701a75;">OFFICIAL PTC OTHER FUND VOUCHER &amp; REPORT</h3>
                      <table>
                        <tbody>
                          <tr><th>Reference No</th><td>${rec.referenceNo}</td><th>Date</th><td>${DateFormatter.format(rec.date)}</td></tr>
                          <tr><th>Fund Category / Purpose</th><td colspan="3"><strong>${rec.fundCategory}</strong></td></tr>
                          <tr><th>Description</th><td colspan="3">${rec.description}</td></tr>
                          <tr><th>Recipient</th><td>${rec.recipient}</td><th>Amount</th><td><strong>Rs. ${rec.amount.toLocaleString()}</strong></td></tr>
                          <tr><th>Approved By</th><td>${rec.approvedBy}</td><th>Financial Year</th><td>${rec.financialYear}</td></tr>
                          <tr><th>Notes</th><td colspan="3">${rec.notes || 'N/A'}</td></tr>
                        </tbody>
                      </table>
                    </div>
                  `;
                  printHtmlDocument(
                    `PTC Other Fund Report — ${rec.referenceNo}`,
                    html,
                    'portrait',
                    true,
                    'GPS CHAMBAI/PTC Fund'
                  );
                };

                const handleSaveOtherFund = (e: React.FormEvent) => {
                  e.preventDefault();
                  setOfError(null);

                  if (!ofCategory.trim() || !ofDescription.trim() || !ofRecipient.trim()) {
                    setOfError('Please complete Fund Category, Description, and Recipient fields.');
                    return;
                  }
                  if (otherAmt <= 0) {
                    setOfError('Amount must be greater than Rs. 0.');
                    return;
                  }
                  if (otherAmt > currentCentralBalance) {
                    setOfError(
                      `Insufficient PTC Fund Balance: Amount (Rs. ${otherAmt.toLocaleString()}) exceeds available PTC balance (Rs. ${currentCentralBalance.toLocaleString()}).`
                    );
                    return;
                  }
                  if (!ofConfirmed) {
                    setOfError('Please confirm the transaction details before saving.');
                    return;
                  }

                  const ledgerTxId = `ft-oth-${Date.now()}`;
                  StorageService.addFinance({
                    id: ledgerTxId,
                    fundType: 'Petty Repair Grant',
                    type: 'Expense',
                    amount: otherAmt,
                    date: ofDate,
                    productName: ofCategory.trim(),
                    title: `Other Fund (${ofCategory.trim()}): ${ofDescription.trim()} — Recipient: ${ofRecipient.trim()}`,
                    voucherNo: ofRefNo.trim(),
                    receiptNo: ofRefNo.trim(),
                    category: 'Other Fund',
                    approvedBy: ofApprovedBy.trim(),
                    remarks: ofNotes.trim() || ofDescription.trim(),
                  });

                  const newRec: PtcOtherFundRecord = {
                    id: `oth-${Date.now()}`,
                    ledgerTxId,
                    date: ofDate,
                    financialYear: autoFinPeriod,
                    fundCategory: ofCategory.trim(),
                    description: ofDescription.trim(),
                    recipient: ofRecipient.trim(),
                    amount: otherAmt,
                    referenceNo: ofRefNo.trim(),
                    notes: ofNotes.trim(),
                    approvedBy: ofApprovedBy.trim(),
                    status: 'Approved',
                    documentDataUrl: ofDocUrl,
                    documentFileName: ofDocName,
                  };

                  const nextHistory = [newRec, ...otherFundHistory];
                  setOtherFundHistory(nextHistory);
                  localStorage.setItem(PTC_OTHER_FUND_KEY, JSON.stringify(nextHistory));

                  appendAuditLog({
                    action: 'OTHER_FUND_RECORDED',
                    authorizedBy: ofApprovedBy.trim(),
                    financialYear: autoFinPeriod,
                    recordId: newRec.id,
                    amount: otherAmt,
                    details: `Other Fund (${newRec.fundCategory}): Rs. ${otherAmt.toLocaleString()} to "${newRec.recipient}" — Ref: ${newRec.referenceNo}`,
                  });

                  refresh();
                  setOfDescription('');
                  setOfRecipient('');
                  setOfAmount('');
                  setOfNotes('');
                  setOfDocUrl(undefined);
                  setOfDocName(undefined);
                  setOfConfirmed(false);
                  showToast(`Other Fund record (Rs. ${otherAmt.toLocaleString()}) saved in PTC Ledger!`);
                };

                return (
                  <>
                    <form onSubmit={handleSaveOtherFund} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Fund Category or Purpose
                          </label>
                          <input
                            type="text"
                            value={ofCategory}
                            onChange={(e) => setOfCategory(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Date
                          </label>
                          <FormattedDateInput
                            value={ofDate}
                            onChange={setOfDate}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Description
                          </label>
                          <input
                            type="text"
                            value={ofDescription}
                            onChange={(e) => setOfDescription(e.target.value)}
                            placeholder="Describe special-purpose expenditure"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Recipient
                          </label>
                          <input
                            type="text"
                            value={ofRecipient}
                            onChange={(e) => setOfRecipient(e.target.value)}
                            placeholder="Vendor / Contractor / Recipient Name"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Amount (Rs.)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={ofAmount}
                            onChange={(e) => setOfAmount(e.target.value)}
                            placeholder="0"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Reference Number
                          </label>
                          <input
                            type="text"
                            value={ofRefNo}
                            onChange={(e) => setOfRefNo(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black text-slate-700 mb-1">
                            Approved By
                          </label>
                          <input
                            type="text"
                            value={ofApprovedBy}
                            onChange={(e) => setOfApprovedBy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-black text-slate-700 mb-1">
                          Notes
                        </label>
                        <input
                          type="text"
                          value={ofNotes}
                          onChange={(e) => setOfNotes(e.target.value)}
                          placeholder="Optional voucher remarks"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="text-xs font-bold text-slate-700">
                          Supporting Document:{' '}
                          <span className="text-fuchsia-700 font-black">
                            {ofDocName || 'None attached'}
                          </span>
                        </div>
                        <div>
                          <input
                            ref={ofDocInputRef}
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,image/*"
                            onChange={handleUploadOtherDoc}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => ofDocInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-xl bg-fuchsia-700 hover:bg-fuchsia-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Upload size={13} />
                            <span>Attach from Phone Storage</span>
                          </button>
                        </div>
                      </div>

                      <label className="flex items-center gap-2 p-2.5 rounded-xl bg-fuchsia-50 border border-fuchsia-200 text-xs font-bold text-fuchsia-950 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ofConfirmed}
                          onChange={(e) => setOfConfirmed(e.target.checked)}
                        />
                        <span>
                          I confirm recording Rs. {otherAmt.toLocaleString()} under Other Fund (separate from Student &amp; Class-wise distributions). Remaining balance: Rs. {remainingAfter.toLocaleString()}.
                        </span>
                      </label>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowOtherFundModal(false)}
                          className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-black cursor-pointer"
                        >
                          Close
                        </button>
                        <button
                          type="submit"
                          disabled={remainingAfter < 0 || otherAmt <= 0}
                          className="px-4 py-2 rounded-xl bg-fuchsia-700 hover:bg-fuchsia-600 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          <span>Save Other Fund Entry</span>
                        </button>
                      </div>
                    </form>

                    {/* Saved Other Fund History */}
                    <div className="border-t border-slate-200 pt-3">
                      <h4 className="text-xs font-black uppercase text-slate-700 mb-2">
                        Other Fund History ({otherFundHistory.length})
                      </h4>
                      {otherFundHistory.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          No Other Fund entries recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-44 overflow-y-auto">
                          {otherFundHistory.map((rec) => (
                            <div
                              key={rec.id}
                              className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <div className="font-black text-slate-900">
                                  {rec.fundCategory}: {rec.description} — Rs. {rec.amount.toLocaleString()} ({rec.recipient})
                                </div>
                                <div className="text-[10px] text-slate-500 font-semibold">
                                  Ref: {rec.referenceNo} • Date: {DateFormatter.format(rec.date)} • Approved By: {rec.approvedBy}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePrintOtherFundReport(rec)}
                                className="px-2.5 py-1.5 rounded-lg bg-fuchsia-700 hover:bg-fuchsia-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                <Printer size={12} />
                                <span>Print Report</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


