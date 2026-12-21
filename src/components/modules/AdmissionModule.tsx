import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  UserPlus,
  Search,
  Printer,
  Edit3,
  Trash2,
  Eye,
  Upload,
  Camera,
  X,
  QrCode,
  Download,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  EyeOff,
  ClipboardList,
  UserCheck,
  Hash,
  Table2,
  CalendarDays,
  ArrowLeft,
} from 'lucide-react';
import { ActiveScreen, Student, AdmissionCategoryCode } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  printHtmlDocument,
  readFileAsDataUrl,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  exportAndSaveExcelXls,
  exportVisualHtmlToJpg,
} from '../../services/printAndFileService';
import { mapClassIdToFolderName } from '../../services/storageFolderService';
import { StudentIdCard } from '../common/StudentIdCard';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { DateFormatter } from '../../utils/dateFormatter';
import {
  ADMISSION_CLASS_FILTERS,
  ADMISSION_CLASS_OPTIONS,
  ENROLMENT_TYPE_FILTERS,
  ENROLMENT_TYPE_OPTIONS,
  buildStudentQrPayload,
  formatAgeDetailed,
  formatAgeYearsOnly,
  formatPakistanCnic,
  formatPakistanMobile,
  getAdmissionClassDisplayName,
  getEnrolmentTypeDisplayLabel,
  getEnrolmentTypeHex,
  getLocalTodayIso,
  groupStudentsByOfficialAndAdditionalClasses,
  isValidPakistanCnic,
  isValidPakistanMobile,
  isValidPastOrTodayDob,
  maskPakistanCnic,
  normalizeEnrolmentType,
  resolveOfficialClassIdStrict,
} from '../../utils/studentAgeAndFormat';
import {
  generateStudentQrDataUrl,
  renderAdmissionFormPreviewHtml,
  renderAdmissionRegisterHtml,
} from '../../services/admissionTemplateService';
import { StudentProfileFormView } from './StudentProfileFormView';
import { StudentPhotoGrid, StudentDetailView } from './StudentPhotoGridAndDetail';
import { useModuleBottomActions } from '../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { MonthlyNewAdmissionModule } from './MonthlyNewAdmissionModule';
import { DailyEnrollmentModule } from './DailyEnrollmentModule';
import {
  OPEN_STUDENT_DETAIL_EVENT,
  OPEN_STUDENT_DETAIL_ID_KEY,
  OPEN_STUDENT_DETAIL_TAB_KEY,
} from '../common/HomeStudentFloatingSearch';
import {
  useOverlayBackHandler,
  useSubViewBackHandler,
  useUnsavedChangesGuard,
} from '../../services/navigationGuardService';

export const ADMISSION_LAUNCH_INTENT_KEY = 'gps_admission_launch_intent_v1';

interface AdmissionModuleProps {
  lang: 'en' | 'ur';
  onNavigate?: (screen: ActiveScreen) => void;
  initialSection?: 'students' | 'monthly_new' | 'daily_enrollment';
  standaloneMode?: boolean;
  onBack?: () => void;
}

export const AdmissionModule: React.FC<AdmissionModuleProps> = ({
  lang,
  onNavigate,
  initialSection = 'students',
  standaloneMode = false,
  onBack,
}) => {
  const [mainSection, setMainSection] = useState<'students' | 'monthly_new' | 'daily_enrollment'>(
    initialSection
  );
  const [activeSection, setActiveSection] = useState<'students' | 'student_profile'>(
    'students'
  );

  useEffect(() => {
    setMainSection(initialSection);
  }, [initialSection]);
  const [students, setStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [enrolmentFilter, setEnrolmentFilter] = useState<string>('ALL');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);
  const [detailInitialTab, setDetailInitialTab] = useState<'id_card' | 'profile'>('id_card');
  const savedGridScrollYRef = useRef<number>(0);
  const savedMainScrollTopRef = useRef<number>(0);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Download Export Picker Modal
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Add / Edit Student Form Modal — Exact 18 Fields in Strict Order
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [suggestedAdmNo, setSuggestedAdmNo] = useState<string | null>(null);
  const [showSequenceSetter, setShowSequenceSetter] = useState(false);
  const [sequenceInput, setSequenceInput] = useState('');
  const [lastAdmittedStudentId, setLastAdmittedStudentId] = useState<string | null>(null);
  const admissionSessionIdRef = useRef<string | null>(null);

  // 18 Form Fields State
  const [admNo, setAdmNo] = useState('');
  const [admDate, setAdmDate] = useState(() => getLocalTodayIso());
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [fatherCnic, setFatherCnic] = useState('');
  const [fatherMobile, setFatherMobile] = useState('');
  const [classId, setClassId] = useState<string>('c-kachi');
  const [enrolmentType, setEnrolmentType] = useState<AdmissionCategoryCode>('F');
  const [rollNo, setRollNo] = useState('');
  // Field 12 (Age) is computed dynamically from dob (never stored permanently)
  const [religion, setReligion] = useState('');
  const [nation, setNation] = useState('');
  const [fatherJob, setFatherJob] = useState('');
  const [fatherSalary, setFatherSalary] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');

  // Photo Upload / Camera State
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFileName, setPhotoFileName] = useState('');
  const [photoStatusMsg, setPhotoStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Profile, ID Card & Safe Delete Confirmation Modals
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [revealCnicInProfile, setRevealCnicInProfile] = useState(false);
  const [idCardStudent, setIdCardStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const todayIso = getLocalTodayIso();

  const showNotice = (type: 'success' | 'info' | 'error', text: string) => {
    setActionNotice({ type, text });
    window.setTimeout(() => {
      setActionNotice((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  };

  const refreshStudents = () => {
    const fresh = StorageService.getStudents();
    setStudents(fresh);
    setSelectedStudentId((prev) =>
      prev && fresh.some((s) => s.id === prev) ? prev : null
    );
  };

  useEffect(() => {
    refreshStudents();

    const openRequestedStudent = (studentId: string | null, tabRaw: string | null) => {
      if (!studentId) return;
      const fresh = StorageService.getStudents();
      if (!fresh.some((s) => s.id === studentId)) return;
      const targetTab: 'id_card' | 'profile' = tabRaw === 'profile' ? 'profile' : 'id_card';
      setActiveSection('students');
      setClassFilter('ALL');
      setEnrolmentFilter('ALL');
      setSearchQuery('');
      setSelectedStudentId(studentId);
      setDetailInitialTab(targetTab);
      setDetailStudentId(studentId);
    };

    const consumePendingStudentDetail = () => {
      try {
        const pendingId = sessionStorage.getItem(OPEN_STUDENT_DETAIL_ID_KEY);
        const pendingTab = sessionStorage.getItem(OPEN_STUDENT_DETAIL_TAB_KEY);
        if (pendingId) {
          sessionStorage.removeItem(OPEN_STUDENT_DETAIL_ID_KEY);
          sessionStorage.removeItem(OPEN_STUDENT_DETAIL_TAB_KEY);
          openRequestedStudent(pendingId, pendingTab);
        }
      } catch {
        // Ignore storage restrictions
      }
    };

    const handleDirectOpenEvent = (event: Event) => {
      const custom = event as CustomEvent<{ studentId?: string; tab?: string }>;
      if (custom.detail?.studentId) {
        try {
          sessionStorage.removeItem(OPEN_STUDENT_DETAIL_ID_KEY);
          sessionStorage.removeItem(OPEN_STUDENT_DETAIL_TAB_KEY);
        } catch {
          // Ignore
        }
        openRequestedStudent(custom.detail.studentId, custom.detail.tab || 'id_card');
      } else {
        consumePendingStudentDetail();
      }
    };

    const consumeAdmissionLaunchIntent = () => {
      try {
        const raw = sessionStorage.getItem(ADMISSION_LAUNCH_INTENT_KEY);
        if (!raw) return;
        sessionStorage.removeItem(ADMISSION_LAUNCH_INTENT_KEY);
        const parsed = JSON.parse(raw) as { classFilter?: string; section?: 'students' | 'monthly_new' | 'daily_enrollment' };
        if (parsed.section) {
          setMainSection(parsed.section);
        }
        if (parsed.classFilter) {
          setActiveSection('students');
          setClassFilter(parsed.classFilter);
          setEnrolmentFilter('ALL');
          setSearchQuery('');
        }
      } catch {
        // ignore storage errors
      }
    };

    consumePendingStudentDetail();
    consumeAdmissionLaunchIntent();
    window.addEventListener('gps-students-updated', refreshStudents);
    window.addEventListener(OPEN_STUDENT_DETAIL_EVENT, handleDirectOpenEvent);
    window.addEventListener('gps-admission-launch-intent', consumeAdmissionLaunchIntent);
    return () => {
      window.removeEventListener('gps-students-updated', refreshStudents);
      window.removeEventListener(OPEN_STUDENT_DETAIL_EVENT, handleDirectOpenEvent);
      window.removeEventListener('gps-admission-launch-intent', consumeAdmissionLaunchIntent);
      if (admissionSessionIdRef.current) {
        StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
        admissionSessionIdRef.current = null;
      }
    };
  }, []);

  const dynamicClasses = useMemo(() => StorageService.getClasses(), [students]);

  const hasAdditionalClassStudents = useMemo(
    () =>
      students.some(
        (st) => !resolveOfficialClassIdStrict(st.classId) && !resolveOfficialClassIdStrict(st.className)
      ),
    [students]
  );

  // Combined Class + Enrolment Type + Search Filtering with Strict Class Order & Numeric Adm No. Asc
  const groupedFilteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = students.filter((st) => {
      const officialId =
        resolveOfficialClassIdStrict(st.classId) || resolveOfficialClassIdStrict(st.className);
      const matchesClass =
        classFilter === 'ALL' ||
        (classFilter === 'ADDITIONAL'
          ? officialId === null
          : officialId === classFilter || st.classId === classFilter);
      const studentEnr = normalizeEnrolmentType(st.enrolmentType || st.admissionCategory);
      const matchesEnrolment = enrolmentFilter === 'ALL' || studentEnr === enrolmentFilter;
      if (!matchesClass || !matchesEnrolment) return false;
      if (!q) return true;
      return (
        st.name.toLowerCase().includes(q) ||
        st.fatherName.toLowerCase().includes(q) ||
        st.admissionNo.toLowerCase().includes(q) ||
        (st.rollNo || '').toLowerCase().includes(q) ||
        getAdmissionClassDisplayName(st.classId || st.className).toLowerCase().includes(q)
      );
    });
    return groupStudentsByOfficialAndAdditionalClasses(matched, dynamicClasses);
  }, [students, dynamicClasses, classFilter, enrolmentFilter, searchQuery]);

  const filteredStudents = groupedFilteredStudents.allSorted;

  const selectedStudent = useMemo(
    () => filteredStudents.find((s) => s.id === selectedStudentId) || null,
    [filteredStudents, selectedStudentId]
  );

  // Active student for ADM FORM & STUDENT PROFILE tabs (always tied to centralized Student ID)
  const activeFormStudent = useMemo(() => {
    if (selectedStudentId) {
      const exact = students.find((s) => s.id === selectedStudentId);
      if (exact) return exact;
    }
    return filteredStudents[0] || students[0] || null;
  }, [students, filteredStudents, selectedStudentId]);

  // Live auto-calculated Age (Years only) for Admission Form Field #12
  const formAgeYearsDisplay = useMemo(() => {
    if (!dob) return '';
    if (!isValidPastOrTodayDob(dob)) return 'Invalid DOB';
    return formatAgeYearsOnly(dob);
  }, [dob]);

  const closeAdmissionModal = () => {
    if (admissionSessionIdRef.current) {
      StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
      admissionSessionIdRef.current = null;
    }
    setShowSequenceSetter(false);
    setSuggestedAdmNo(null);
    setShowFormModal(false);
  };

  // Open New Admission Form (reserves next 4-digit Admission Number safely for this session)
  const openNewAdmissionModal = () => {
    const defaultClassId =
      classFilter !== 'ALL' && ADMISSION_CLASS_OPTIONS.some((c) => c.id === classFilter)
        ? classFilter
        : 'c-kachi';
    const defaultEnr: AdmissionCategoryCode =
      enrolmentFilter !== 'ALL'
        ? normalizeEnrolmentType(enrolmentFilter)
        : 'F';

    if (admissionSessionIdRef.current) {
      StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
    }
    const newSessionId = `adm-sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    admissionSessionIdRef.current = newSessionId;
    const reservedFourDigit = StorageService.reserveAdmissionNoForSession(newSessionId);

    setEditingStudent(null);
    setFormError(null);
    setSuggestedAdmNo(null);
    setShowSequenceSetter(false);
    setSequenceInput(reservedFourDigit);
    setAdmNo(reservedFourDigit);
    setAdmDate(getLocalTodayIso());
    setName('');
    setFatherName('');
    setDob('');
    setGender('M');
    setFatherCnic('');
    setFatherMobile('');
    setClassId(defaultClassId);
    setEnrolmentType(defaultEnr);
    setRollNo(
      defaultEnr === 'F' ? StorageService.generateNextRollNo(defaultClassId) : ''
    );
    setReligion('');
    setNation('');
    setFatherJob('');
    setFatherSalary('');
    setPermanentAddress('');
    setCurrentAddress('');
    setPhotoUrl('');
    setPhotoFileName('');
    setPhotoStatusMsg(null);
    setShowFormModal(true);
  };

  // Open Edit Student Form
  const openEditModal = (st: Student) => {
    if (admissionSessionIdRef.current) {
      StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
      admissionSessionIdRef.current = null;
    }
    setEditingStudent(st);
    setFormError(null);
    setSuggestedAdmNo(null);
    setShowSequenceSetter(false);
    setAdmNo(st.admissionNo || '');
    setAdmDate(st.admissionDate || getLocalTodayIso());
    setName(st.name || '');
    setFatherName(st.fatherName || '');
    setDob(st.dob || '');
    setGender(st.gender === 'F' || st.gender === 'Female' ? 'F' : 'M');
    setFatherCnic(st.fatherCnic ? formatPakistanCnic(st.fatherCnic) : '');
    setFatherMobile(
      formatPakistanMobile(st.fatherMobile || st.contactNo || st.mobileNo || '')
    );
    setClassId(st.classId || 'c-kachi');
    setEnrolmentType(normalizeEnrolmentType(st.enrolmentType || st.admissionCategory));
    setRollNo(st.rollNo || '');
    setReligion(st.religion || '');
    setNation(st.nation || '');
    setFatherJob(st.fatherJob || '');
    setFatherSalary(st.fatherSalary || '');
    setPermanentAddress(st.permanentAddress ?? st.address ?? '');
    setCurrentAddress(st.currentAddress || '');
    setPhotoUrl(st.photoUrl || st.avatarUrl || '');
    setPhotoFileName('');
    setPhotoStatusMsg(null);
    setShowFormModal(true);
  };

  const handleApplySequenceStart = () => {
    const clean = sequenceInput.trim();
    if (!StorageService.isValidFourDigitAdmissionNo(clean)) {
      setFormError('Sequence number must be exactly 4 digits (e.g., 3244).');
      return;
    }
    const res = StorageService.setAdmissionSequenceNextValue(parseInt(clean, 10));
    if (!res.ok || !res.nextValue) {
      setFormError(res.error || 'Could not update admission sequence.');
      return;
    }
    if (admissionSessionIdRef.current) {
      const reserved = StorageService.reserveAdmissionNoForSession(admissionSessionIdRef.current);
      setAdmNo(reserved);
    } else {
      setAdmNo(res.nextValue);
    }
    setFormError(null);
    setSuggestedAdmNo(null);
    setShowSequenceSetter(false);
    showNotice('info', `Admission Number sequence set. Next number ready: ${res.nextValue}.`);
  };

  // Smart Roll Number Behavior: auto-generate for F - Frish when class or enrolment changes
  const handleClassChangeInForm = (newClassId: string) => {
    setClassId(newClassId);
    if (enrolmentType === 'F' && (!editingStudent || editingStudent.classId !== newClassId)) {
      setRollNo(StorageService.generateNextRollNo(newClassId, editingStudent?.id));
    }
  };

  const handleEnrolmentChangeInForm = (newType: AdmissionCategoryCode) => {
    setEnrolmentType(newType);
    if (newType === 'F') {
      if (!editingStudent || !rollNo.trim() || StorageService.isActiveRollNoTaken(classId, rollNo, editingStudent?.id)) {
        setRollNo(StorageService.generateNextRollNo(classId, editingStudent?.id));
      }
    }
  };

  const compressImageToPersistentDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read selected image file.'));
      reader.onload = () => {
        const rawDataUrl = reader.result as string;
        if (!rawDataUrl || !rawDataUrl.startsWith('data:image/')) {
          reject(new Error('Selected file is not a valid image.'));
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(rawDataUrl);
        img.onload = () => {
          try {
            const maxDim = 480;
            let w = img.width || 300;
            let h = img.height || 300;
            if (w > maxDim || h > maxDim) {
              if (w > h) {
                h = Math.round((h * maxDim) / w);
                w = maxDim;
              } else {
                w = Math.round((w * maxDim) / h);
                h = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(rawDataUrl);
              return;
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.86));
          } catch {
            resolve(rawDataUrl);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validMime = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!validMime && !validExt) {
      setPhotoStatusMsg({
        type: 'error',
        text: 'Please choose a JPG, PNG, or WEBP image.',
      });
      e.target.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPhotoStatusMsg({
        type: 'error',
        text: 'Photo exceeds 15 MB limit. Please select a smaller image.',
      });
      e.target.value = '';
      return;
    }

    try {
      const clsFolder = mapClassIdToFolderName(classId);
      const compressed = await compressImageToPersistentDataUrl(file);
      try {
        await readFileAsDataUrl(file, `Admission/Students Photos/${clsFolder}`, 'Admission');
      } catch {
        // ignore virtual folder archive failure
      }
      setPhotoUrl(compressed);
      setPhotoFileName(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
      setPhotoStatusMsg({
        type: 'success',
        text: 'Student photo ready to save.',
      });
    } catch {
      setPhotoStatusMsg({
        type: 'error',
        text: 'Could not process selected photo. Please try again.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleRemovePhoto = () => {
    setPhotoUrl('');
    setPhotoFileName('');
    setPhotoStatusMsg({ type: 'info', text: 'Photo cleared.' });
    if (galleryInputRef.current) galleryInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  // Save Centralized Student Record
  const saveStudentRecord = (): boolean => {
    setFormError(null);

    const cleanAdmNo = admNo.trim();
    const cleanName = name.trim();
    const cleanFatherName = fatherName.trim();
    const cleanCnic = formatPakistanCnic(fatherCnic);
    const cleanMobile = formatPakistanMobile(fatherMobile);
    const cleanRollNo =
      rollNo.trim() ||
      (enrolmentType === 'F'
        ? StorageService.generateNextRollNo(classId, editingStudent?.id)
        : '');

    setSuggestedAdmNo(null);
    const admValidation = StorageService.validateAdmissionNoForSave(cleanAdmNo, {
      editingStudent,
      sessionId: admissionSessionIdRef.current || undefined,
    });
    if (!admValidation.valid) {
      setFormError(admValidation.error || 'Please enter a valid, unique 4-digit Admission Number.');
      if (admValidation.suggestedNext) {
        setSuggestedAdmNo(admValidation.suggestedNext);
      }
      return false;
    }
    if (!admDate) {
      setFormError('Adm Date is required.');
      return false;
    }
    if (!cleanName) {
      setFormError('Student Name is required.');
      return false;
    }
    if (!cleanFatherName) {
      setFormError('Father Name is required.');
      return false;
    }
    if (!dob || !isValidPastOrTodayDob(dob)) {
      setFormError('Please enter a valid Date of Birth (cannot be a future date).');
      return false;
    }
    if (cleanCnic && !isValidPakistanCnic(cleanCnic)) {
      setFormError('Father CNIC No. must be 13 digits in format 00000-0000000-0.');
      return false;
    }
    if (cleanMobile && !isValidPakistanMobile(cleanMobile)) {
      setFormError('F/Mobile No. must be a valid Pakistani mobile number (03XX-XXXXXXX).');
      return false;
    }
    if (!cleanRollNo) {
      setFormError('Roll No is required.');
      return false;
    }
    if (StorageService.isActiveRollNoTaken(classId, cleanRollNo, editingStudent?.id)) {
      setFormError(
        `Roll No "${cleanRollNo}" is already assigned to another active student in ${getAdmissionClassDisplayName(classId)}.`
      );
      return false;
    }

    const permanentStudentId = editingStudent ? editingStudent.id : `st-${Date.now()}`;
    const clsMeta = getClassMetaByIdOrName(classId);

    const record: Student = {
      ...(editingStudent || {}),
      id: permanentStudentId,
      admissionNo: cleanAdmNo,
      admissionDate: admDate,
      name: cleanName,
      fatherName: cleanFatherName,
      dob,
      gender: gender === 'F' ? 'Female' : 'Male',
      fatherCnic: cleanCnic,
      fatherMobile: cleanMobile,
      contactNo: cleanMobile || editingStudent?.contactNo || '',
      mobileNo: cleanMobile || editingStudent?.mobileNo || '',
      bFormNo: editingStudent?.bFormNo || '',
      classId,
      className: clsMeta.displayName,
      section: editingStudent?.section || 'A',
      admissionCategory: enrolmentType,
      enrolmentType,
      rollNo: cleanRollNo,
      // Fields 13–18: Strictly optional (no mandatory requirement)
      religion: religion.trim(),
      nation: nation.trim(),
      fatherJob: fatherJob.trim(),
      fatherSalary: fatherSalary.trim(),
      permanentAddress: permanentAddress.trim(),
      currentAddress: currentAddress.trim(),
      address: permanentAddress.trim() || currentAddress.trim(),
      photoUrl: photoUrl.trim(),
      avatarUrl: photoUrl.trim(),
      status: enrolmentType === 'D' ? 'Active' : editingStudent?.status || 'Active',
      isArchived: false,
      qrToken: buildStudentQrPayload({ id: permanentStudentId }),
    };

    try {
      StorageService.saveStudent(record);
      StorageService.recordConfirmedFourDigitAdmissionNo(
        cleanAdmNo,
        admissionSessionIdRef.current || undefined
      );
      admissionSessionIdRef.current = null;
      refreshStudents();
      setSelectedStudentId(permanentStudentId);
      setLastAdmittedStudentId(permanentStudentId);
      setShowFormModal(false);
      showNotice(
        'success',
        editingStudent
          ? `Updated centralized record for ${record.name} (${record.admissionNo}). Student Profile synced.`
          : `Admitted ${record.name} (${record.admissionNo}) into ${getAdmissionClassDisplayName(classId)}. Student Profile is ready!`
      );
      return true;
    } catch {
      setFormError('Could not save student record to device storage. Please try again.');
      return false;
    }
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    saveStudentRecord();
  };

  const isModalFormDirty = showFormModal
    ? editingStudent
      ? admNo !== (editingStudent.admissionNo || '') ||
        name !== (editingStudent.name || '') ||
        fatherName !== (editingStudent.fatherName || '') ||
        dob !== (editingStudent.dob || '') ||
        classId !== (editingStudent.classId || 'c-kachi') ||
        rollNo !== (editingStudent.rollNo || '') ||
        photoUrl !== (editingStudent.photoUrl || editingStudent.avatarUrl || '') ||
        fatherCnic !== (editingStudent.fatherCnic ? formatPakistanCnic(editingStudent.fatherCnic) : '') ||
        fatherMobile !==
          formatPakistanMobile(
            editingStudent.fatherMobile || editingStudent.contactNo || editingStudent.mobileNo || ''
          )
      : Boolean(
          name.trim() ||
            fatherName.trim() ||
            dob ||
            photoUrl ||
            fatherCnic.trim() ||
            fatherMobile.trim() ||
            religion.trim() ||
            nation.trim() ||
            fatherJob.trim() ||
            fatherSalary.trim() ||
            permanentAddress.trim() ||
            currentAddress.trim()
        )
    : false;

  useSubViewBackHandler(
    !standaloneMode && mainSection !== 'students',
    () => setMainSection('students'),
    'adm_main_section'
  );
  useSubViewBackHandler(
    mainSection === 'students' && activeSection === 'student_profile',
    () => setActiveSection('students'),
    'adm_profile_section'
  );
  useSubViewBackHandler(
    mainSection === 'students' && activeSection === 'students' && Boolean(detailStudentId),
    () => setDetailStudentId(null),
    'adm_detail_view'
  );
  useOverlayBackHandler(
    Boolean(viewingStudent),
    () => setViewingStudent(null),
    'adm_viewing_student'
  );
  useOverlayBackHandler(
    showDownloadModal,
    () => setShowDownloadModal(false),
    'adm_download_modal'
  );
  useOverlayBackHandler(
    showFormModal && !isModalFormDirty,
    closeAdmissionModal,
    'adm_form_clean'
  );
  useSubViewBackHandler(
    showFormModal && isModalFormDirty,
    closeAdmissionModal,
    'adm_form_dirty'
  );
  useUnsavedChangesGuard(
    isModalFormDirty,
    saveStudentRecord,
    editingStudent ? 'Edit Student Record' : 'New Admission Form',
    closeAdmissionModal
  );

  // Print Preview Action (Part G + Part H — A4 Fit-to-Width)
  const handlePrintPreviewAction = async (targetStudent?: Student | null) => {
    const target = targetStudent !== undefined ? targetStudent : selectedStudent;
    if (target) {
      const qrDataUrl = await generateStudentQrDataUrl(target);
      const html = renderAdmissionFormPreviewHtml(target, qrDataUrl);
      printHtmlDocument(
        `Admission Form — ${target.name} (${target.admissionNo})`,
        html,
        false,
        true
      );
      return;
    }

    const clsLabel =
      ADMISSION_CLASS_FILTERS.find((c) => c.id === classFilter)?.label || 'All Class';
    const enrLabel =
      ENROLMENT_TYPE_FILTERS.find((e) => e.id === enrolmentFilter)?.dropdownLabel ||
      'All Enrolment Types';
    const html = renderAdmissionRegisterHtml(filteredStudents, clsLabel, enrLabel);
    printHtmlDocument(
      'Official Admission Register — GPS Chambai Kohat',
      html,
      true,
      true
    );
  };

  // Download Export Action (Part G — PDF / DOC / XLS / JPG)
  const handleExportFormat = async (format: 'pdf' | 'doc' | 'xls' | 'jpg') => {
    setIsExporting(true);
    try {
      const target = selectedStudent;
      const clsLabel =
        ADMISSION_CLASS_FILTERS.find((c) => c.id === classFilter)?.label || 'All Class';
      const enrLabel =
        ENROLMENT_TYPE_FILTERS.find((e) => e.id === enrolmentFilter)?.dropdownLabel ||
        'All Enrolment Types';

      if (target) {
        const qrDataUrl = await generateStudentQrDataUrl(target);
        const formHtml = renderAdmissionFormPreviewHtml(target, qrDataUrl);
        const baseTitle = `Admission_Form_${target.admissionNo}_${target.name.replace(/\s+/g, '_')}`;

        if (format === 'pdf') {
          await exportAndSaveRealPdf(
            `Admission Form — ${target.name}`,
            formHtml,
            'portrait',
            'Admission/Admission Documents/PDF Records',
            'Admission'
          );
        } else if (format === 'doc') {
          await exportAndSaveWordDoc(
            `Admission Form — ${target.name}`,
            formHtml,
            `${baseTitle}.doc`,
            'Admission/Admission Documents/Word Records'
          );
        } else if (format === 'xls') {
          exportAndSaveExcelXls(
            `Admission Record — ${target.name}`,
            formHtml,
            'Admission/Admission Documents/Excel Records',
            'Admission'
          );
        } else if (format === 'jpg') {
          await exportVisualHtmlToJpg(
            `Admission Form — ${target.name}`,
            formHtml,
            {
              orientation: 'portrait',
              includeHeader: true,
              subFolder: 'Admission/Admission Documents/Images',
              moduleName: 'Admission',
            }
          );
        }
        showNotice('success', `Downloaded ${format.toUpperCase()} for ${target.name}.`);
      } else {
        const registerHtml = renderAdmissionRegisterHtml(
          filteredStudents,
          clsLabel,
          enrLabel
        );
        if (format === 'pdf') {
          await exportAndSaveRealPdf(
            'Official Admission Register — GPS Chambai Kohat',
            registerHtml,
            'landscape',
            'Admission/Admission Documents/PDF Records',
            'Admission'
          );
        } else if (format === 'doc') {
          await exportAndSaveWordDoc(
            'Official Admission Register — GPS Chambai Kohat',
            registerHtml,
            'GPS_Chambai_Admission_Register.doc',
            'Admission/Admission Documents/Word Records'
          );
        } else if (format === 'xls') {
          exportAndSaveExcelXls(
            'Official Admission Register — GPS Chambai Kohat',
            registerHtml,
            'Admission/Admission Documents/Excel Records',
            'Admission'
          );
        } else if (format === 'jpg') {
          await exportVisualHtmlToJpg(
            'Official Admission Register — GPS Chambai Kohat',
            registerHtml,
            {
              orientation: 'landscape',
              includeHeader: true,
              subFolder: 'Admission/Admission Documents/Images',
              moduleName: 'Admission',
            }
          );
        }
        showNotice(
          'success',
          `Downloaded Admission Register (${format.toUpperCase()}).`
        );
      }
      setShowDownloadModal(false);
    } catch {
      showNotice('error', 'Export failed. Please try another format.');
    } finally {
      setIsExporting(false);
    }
  };

  // Safe Delete / Archive Action (Part G)
  const handleTopDeleteAction = () => {
    if (selectedStudent) {
      setDeletingStudent(selectedStudent);
      return;
    }
    showNotice(
      'info',
      'Tap a student photo to open their Student ID Card, then select Delete.'
    );
  };

  const handleConfirmArchiveDelete = () => {
    if (!deletingStudent) return;
    const archivedName = deletingStudent.name;
    const archivedAdm = deletingStudent.admissionNo;
    StorageService.archiveStudent(
      deletingStudent.id,
      'Archived safely via Admission Module Delete'
    );
    if (viewingStudent?.id === deletingStudent.id) setViewingStudent(null);
    if (detailStudentId === deletingStudent.id) setDetailStudentId(null);
    if (selectedStudentId === deletingStudent.id) setSelectedStudentId(null);
    setDeletingStudent(null);
    refreshStudents();
    showNotice(
      'success',
      `${archivedName} (${archivedAdm}) safely archived. Academic history and admission number remain protected.`
    );
  };

  useModuleBottomActions(
    'admission',
    mainSection === 'students'
      ? [
          {
            id: 'new_admission',
            label: 'New Adm',
            labelUr: 'نیا داخلہ',
            icon: <UserPlus size={15} />,
            variant: 'info',
            onClick: () =>
              standaloneMode && onNavigate
                ? onNavigate('admission_new_admission')
                : openNewAdmissionModal(),
            title: 'New Admission',
          },
          {
            id: 'print_preview',
            label: 'Print',
            labelUr: 'پرنٹ',
            icon: <Printer size={15} />,
            variant: 'warning',
            onClick: () => handlePrintPreviewAction(),
            title: 'Print Preview',
          },
          {
            id: 'download_export',
            label: 'Download',
            labelUr: 'ایکسپورٹ',
            icon: <Download size={15} />,
            variant: 'success',
            onClick: () => setShowDownloadModal(true),
            title: 'Download / Export Register',
          },
          {
            id: 'delete_student',
            label: 'Delete',
            labelUr: 'حذف کریں',
            icon: <Trash2 size={15} />,
            variant: 'danger',
            onClick: handleTopDeleteAction,
            title: 'Archive / Delete Selected Student',
          },
        ]
      : [],
    [selectedStudentId, activeSection, mainSection, students.length]
  );

  return (
    <div className="p-3 sm:p-4 space-y-3 pb-10 animate-fade-in max-w-full overflow-x-hidden">
      {/* Header Title Bar */}
      <div className="bg-gradient-to-r from-indigo-700 via-purple-700 to-indigo-800 rounded-2xl p-3.5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0 cursor-pointer"
                aria-label="Back to Students Records"
              >
                <ArrowLeft size={19} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight truncate">
                {mainSection === 'monthly_new'
                  ? lang === 'ur'
                    ? 'ماہانہ نیا داخلہ'
                    : 'Monthly New Admission'
                  : mainSection === 'daily_enrollment'
                  ? lang === 'ur'
                    ? 'روزانہ داخلہ رجسٹر'
                    : 'Daily Enrollment'
                  : lang === 'ur'
                  ? 'طلبہ ریکارڈ'
                  : 'Students Record'}
              </h2>
              <p className="text-[11px] font-semibold text-white/85 truncate mt-0.5">
                {selectedStudent && mainSection === 'students'
                  ? `Selected: ${selectedStudent.name} (${selectedStudent.admissionNo} · ${getAdmissionClassDisplayName(selectedStudent.classId)})`
                  : 'Students Records Module • GPS Chambai Kohat'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <UniversalFilePicker
              category="all"
              targetFolder="Admission"
              moduleName="Admission"
              compact
              lang={lang}
              onImported={(res) => {
                const ok = res.filter((r) => r.ok);
                if (ok.length > 0) {
                  showNotice(
                    'success',
                    `Imported ${ok.length} file(s) from Phone Storage into GPS CHAMBAI/Admission.`
                  );
                }
              }}
            />
            {selectedStudent && mainSection === 'students' && (
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="gps-btn gps-btn-sm bg-white/15 hover:bg-white/25 text-white border-white/25 shrink-0"
              >
                <X size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3 Standalone Sub-Modules Switcher (hidden in standaloneMode) */}
      {!standaloneMode && (
        <div
          role="tablist"
          aria-label="Admission Submodules"
          className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300/70 dark:border-slate-700"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mainSection === 'students'}
            onClick={() => setMainSection('students')}
            className={`min-h-[42px] px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mainSection === 'students'
                ? 'bg-indigo-700 text-white shadow-sm'
                : 'bg-white/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-white'
            }`}
          >
            <QrCode size={15} className="shrink-0" />
            <span className="truncate">
              {lang === 'ur' ? 'طلبہ ریکارڈ' : 'Students Record'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mainSection === 'monthly_new'}
            onClick={() => setMainSection('monthly_new')}
            className={`min-h-[42px] px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mainSection === 'monthly_new'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-white'
            }`}
          >
            <Table2 size={15} className="shrink-0" />
            <span className="truncate">
              {lang === 'ur' ? 'ماہانہ نیا داخلہ' : 'Monthly New Admission'}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mainSection === 'daily_enrollment'}
            onClick={() => setMainSection('daily_enrollment')}
            className={`min-h-[42px] px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mainSection === 'daily_enrollment'
                ? 'bg-[#5C7C99] text-white shadow-sm'
                : 'bg-white/60 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 hover:bg-white'
            }`}
          >
            <CalendarDays size={15} className="shrink-0" />
            <span className="truncate">
              {lang === 'ur' ? 'روزانہ داخلہ' : 'Daily Enrollment'}
            </span>
          </button>
        </div>
      )}

      {mainSection === 'monthly_new' ? (
        <MonthlyNewAdmissionModule lang={lang} />
      ) : mainSection === 'daily_enrollment' ? (
        <DailyEnrollmentModule lang={lang} />
      ) : (
        <>

      {/* Official Sections Inside Admission Module */}
      <div
        role="tablist"
        aria-label="Admission Module Sections"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300/70 dark:border-slate-700"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'students'}
          onClick={() => setActiveSection('students')}
          className={`h-9 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSection === 'students'
              ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <QrCode size={14} className="shrink-0" />
          <span className="truncate">Students &amp; QR</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'student_profile'}
          onClick={() => setActiveSection('student_profile')}
          className={`h-9 px-2 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeSection === 'student_profile'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <UserCheck size={14} className="shrink-0" />
          <span className="truncate">STUDENT PROFILE</span>
        </button>
      </div>

      {/* Inline Status Notice + Instant Student Profile Shortcut After Saving */}
      {actionNotice && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-bold flex flex-wrap items-center justify-between gap-2 border ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
              : actionNotice.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                : 'bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertCircle size={15} className="shrink-0" />
            )}
            <span className="break-words">{actionNotice.text}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {lastAdmittedStudentId && actionNotice.type === 'success' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStudentId(lastAdmittedStudentId);
                  setActiveSection('student_profile');
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black cursor-pointer"
              >
                Student Profile
              </button>
            )}
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              aria-label="Dismiss notice"
              className="p-0.5 opacity-70 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search student by name, father name, Adm No., or Roll No..."
          className="w-full pl-9 pr-9 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* PART A: Exactly 7 Class Filter Buttons in ONE Horizontal Row — NO Numerical Counts */}
      <div
        role="group"
        aria-label="Filter students by class"
        className="grid grid-cols-7 gap-1 sm:gap-1.5 w-full"
      >
        {ADMISSION_CLASS_FILTERS.map((cls) => {
          const isActive = classFilter === cls.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => setClassFilter(cls.id)}
              aria-pressed={isActive}
              data-preserve-dark-text={isActive && cls.textOnSolid === '#0F172A' ? 'true' : undefined}
              style={
                isActive
                  ? {
                      backgroundColor: cls.hex,
                      color: cls.textOnSolid,
                      borderColor: cls.hex,
                      boxShadow: `0 4px 12px -2px ${cls.hex}88`,
                    }
                  : {
                      backgroundColor: `${cls.hex}18`,
                      color: cls.hex,
                      borderColor: cls.hex,
                    }
              }
              className={`h-9 min-w-0 px-1 rounded-xl border-2 text-[10px] sm:text-xs font-black leading-none flex items-center justify-center text-center transition-all cursor-pointer select-none ${
                isActive ? 'scale-[1.02] ring-2 ring-offset-1 ring-slate-900/20' : 'hover:opacity-90'
              }`}
            >
              <span className="truncate">{cls.label}</span>
            </button>
          );
        })}
      </div>

      {hasAdditionalClassStudents && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setClassFilter((prev) => (prev === 'ADDITIONAL' ? 'ALL' : 'ADDITIONAL'))}
            className={`px-3 py-1 rounded-xl border text-[10.5px] font-black transition-all cursor-pointer ${
              classFilter === 'ADDITIONAL'
                ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            }`}
          >
            {classFilter === 'ADDITIONAL' ? 'Showing: Additional Classes (Tap for All)' : 'Additional Classes'}
          </button>
        </div>
      )}

      {/* PART B: Exactly 5 Enrolment Type Filter Buttons in ONE Horizontal Row — NO Numerical Counts */}
      <div
        role="group"
        aria-label="Filter students by enrolment type"
        className="grid grid-cols-5 gap-1 sm:gap-1.5 w-full"
      >
        {ENROLMENT_TYPE_FILTERS.map((enr) => {
          const isActive = enrolmentFilter === enr.id;
          return (
            <button
              key={enr.id}
              type="button"
              onClick={() => setEnrolmentFilter(enr.id)}
              aria-pressed={isActive}
              title={enr.dropdownLabel}
              data-preserve-dark-text={isActive && enr.textOnSolid === '#0F172A' ? 'true' : undefined}
              style={
                isActive
                  ? {
                      backgroundColor: enr.hex,
                      color: enr.textOnSolid,
                      borderColor: enr.hex,
                      boxShadow: `0 4px 12px -2px ${enr.hex}88`,
                    }
                  : {
                      backgroundColor: `${enr.hex}18`,
                      color: enr.hex,
                      borderColor: enr.hex,
                    }
              }
              className={`h-9 min-w-0 px-1 sm:px-2 rounded-xl border-2 text-[10px] sm:text-xs font-black leading-tight flex items-center justify-center text-center transition-all cursor-pointer select-none ${
                isActive ? 'scale-[1.02] ring-2 ring-offset-1 ring-slate-900/20' : 'hover:opacity-90'
              }`}
            >
              <span className="truncate">{enr.buttonLabel}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION VIEW: STUDENTS & QR CARDS (PHOTO GRID + DETAIL VIEW) vs STUDENT PROFILE */}
      {activeSection === 'students' ? (
        (() => {
          const detailStudent = detailStudentId
            ? students.find((s) => s.id === detailStudentId) || null
            : null;

          if (detailStudent) {
            return (
              <StudentDetailView
                student={detailStudent}
                allFilteredStudents={filteredStudents.length > 0 ? filteredStudents : students}
                initialTab={detailInitialTab}
                lang={lang}
                onBackToGrid={() => {
                  const targetMainScroll = savedMainScrollTopRef.current;
                  const targetWindowScroll = savedGridScrollYRef.current;
                  setDetailStudentId(null);
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      const mainViewport = document.querySelector<HTMLElement>(
                        '[data-testid="app-main-viewport"]'
                      );
                      if (mainViewport) {
                        mainViewport.scrollTop = targetMainScroll;
                      }
                      window.scrollTo({ top: targetWindowScroll, behavior: 'auto' });
                    });
                  });
                }}
                onSelectAnotherStudent={(nextSt) => {
                  setDetailStudentId(nextSt.id);
                  setSelectedStudentId(nextSt.id);
                }}
                onEditAdmissionRecord={(st) => openEditModal(st)}
                onDeleteStudent={(st) => setDeletingStudent(st)}
                onStudentUpdated={(updated) => {
                  refreshStudents();
                  setDetailStudentId(updated.id);
                  setSelectedStudentId(updated.id);
                }}
                onNavigate={onNavigate}
              />
            );
          }

          if (filteredStudents.length === 0) {
            return (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-2">
                <QrCode className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                  No students match the selected filters
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Try switching the Class or Enrolment Type filter, or click New Admission to add a student.
                </p>
              </div>
            );
          }

          return (
            <div className="pt-1 w-full max-w-full">
              <StudentPhotoGrid
                students={filteredStudents}
                sectionGroups={
                  classFilter === 'ALL' || classFilter === 'ADDITIONAL'
                    ? [
                        ...groupedFilteredStudents.officialGroups,
                        ...groupedFilteredStudents.additionalGroups,
                      ]
                    : undefined
                }
                lang={lang}
                selectedStudentId={selectedStudentId}
                onSelectStudent={(st) =>
                  setSelectedStudentId((prev) => (prev === st.id ? null : st.id))
                }
                onOpenStudentDetail={(st, tab = 'id_card') => {
                  const mainViewport = document.querySelector<HTMLElement>(
                    '[data-testid="app-main-viewport"]'
                  );
                  savedMainScrollTopRef.current = mainViewport ? mainViewport.scrollTop : 0;
                  savedGridScrollYRef.current = window.scrollY || 0;
                  setSelectedStudentId(st.id);
                  setDetailInitialTab(tab);
                  setDetailStudentId(st.id);
                  requestAnimationFrame(() => {
                    if (mainViewport) {
                      mainViewport.scrollTop = 0;
                    }
                    window.scrollTo({ top: 0, behavior: 'auto' });
                  });
                }}
                onEditStudent={(st) => openEditModal(st)}
                onDeleteStudent={(st) => setDeletingStudent(st)}
                onPhotoUpdated={() => refreshStudents()}
              />
            </div>
          );
        })()
      ) : (
        <div className="space-y-3 pt-1">
          {/* Student Selector Bar for STUDENT PROFILE */}
          <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              htmlFor="admission-form-student-picker"
              className="text-xs font-black text-slate-700 dark:text-slate-200 shrink-0"
            >
              Select Student Record:
            </label>
            <select
              id="admission-form-student-picker"
              value={activeFormStudent?.id || ''}
              onChange={(e) => setSelectedStudentId(e.target.value || null)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {(filteredStudents.length > 0 ? filteredStudents : students).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.admissionNo} — {st.name} (S/O {st.fatherName}) • {getAdmissionClassDisplayName(st.classId)}
                </option>
              ))}
            </select>
          </div>

          {!activeFormStudent ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-2">
              <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-black text-slate-700 dark:text-slate-200">
                No student record available yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click New Admission to create a student record; their Student Profile will populate automatically.
              </p>
            </div>
          ) : (
            <StudentProfileFormView
              student={activeFormStudent}
              defaultLang={lang}
              onStudentSaved={(updated) => {
                refreshStudents();
                setSelectedStudentId(updated.id);
              }}
              onNavigate={onNavigate}
            />
          )}
        </div>
      )}
        </>
      )}

      {/* ========================================================================
       * PART C & D: REDESIGNED COMPACT 18-FIELD NEW ADMISSION / EDIT MODAL
       * ======================================================================== */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <form
            onSubmit={handleSaveStudent}
            className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[94vh] overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                  {editingStudent ? 'Edit Student Admission Record' : 'New Student Admission Form'}
                </h3>
                <p className="text-[10.5px] font-semibold text-slate-500">
                  Centralized Student Record • GPS Chambai Kohat
                </p>
              </div>
              <button
                type="button"
                onClick={closeAdmissionModal}
                aria-label="Close admission form"
                className="gps-btn-icon bg-white hover:bg-slate-200 text-slate-600 border-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Compact Form Body (Vertical + Horizontal Navigation) */}
            <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto overflow-x-auto">
              {formError && (
                <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <AlertCircle size={15} className="shrink-0" />
                    <span className="break-words">{formError}</span>
                  </div>
                  {suggestedAdmNo && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdmNo(suggestedAdmNo);
                        setFormError(null);
                        setSuggestedAdmNo(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black shrink-0 cursor-pointer"
                    >
                      Use Next Available ({suggestedAdmNo})
                    </button>
                  )}
                </div>
              )}

              {/* Student Photo Section: Gallery Upload + Camera Capture */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center gap-3">
                <div
                  style={{ borderColor: getClassHexColor(classId) }}
                  className="w-16 h-16 rounded-2xl border-[3px] bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-xs"
                >
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Student Photo Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[9px] font-black text-slate-400 text-center px-1">
                      NO PHOTO
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 w-full space-y-1.5">
                  <div className="text-xs font-black text-slate-800 text-center sm:text-left">
                    Student Photograph
                  </div>

                  {/* Hidden Native Inputs (Android WebView + Browser Compatible) */}
                  <input
                    id="admission-gallery-photo-input"
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelected}
                    className="sr-only"
                  />
                  <input
                    id="admission-camera-photo-input"
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoSelected}
                    className="sr-only"
                  />

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                    <label
                      htmlFor="admission-gallery-photo-input"
                      onClick={() => setPhotoStatusMsg(null)}
                      className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer"
                    >
                      <Upload size={13} />
                      <span>Upload from Gallery</span>
                    </label>

                    <label
                      htmlFor="admission-camera-photo-input"
                      onClick={() => setPhotoStatusMsg(null)}
                      className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                    >
                      <Camera size={13} />
                      <span>Capture from Camera</span>
                    </label>

                    {photoUrl && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="gps-btn gps-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 col-span-2 sm:col-span-1"
                      >
                        <Trash2 size={13} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  {photoFileName && (
                    <p className="text-[10.5px] font-bold text-emerald-700 truncate">
                      {photoFileName}
                    </p>
                  )}
                  {photoStatusMsg && (
                    <p
                      className={`text-[10.5px] font-bold ${
                        photoStatusMsg.type === 'error'
                          ? 'text-rose-700'
                          : photoStatusMsg.type === 'success'
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {photoStatusMsg.text}
                    </p>
                  )}
                </div>
              </div>

              {/* EXACT 18 ADMISSION FIELDS IN STRICT ORDER */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* 1. Adm No. (4-Digit Automatic Sequential Numbering — Prompt 09 Part K) */}
                <div>
                  <label
                    htmlFor="adm-field-1"
                    className="flex items-center justify-between text-[11px] font-black text-slate-700 mb-1"
                  >
                    <span>1. Adm No. (4-Digit Auto)</span>
                    {!editingStudent && (
                      <button
                        type="button"
                        onClick={() => {
                          setSequenceInput(admNo || StorageService.generateNextAdmissionNo());
                          setShowSequenceSetter((v) => !v);
                        }}
                        className="text-[10px] font-black text-blue-600 hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Hash size={10} />
                        <span>Set Sequence</span>
                      </button>
                    )}
                  </label>
                  <input
                    id="adm-field-1"
                    type="text"
                    inputMode="numeric"
                    maxLength={editingStudent ? 24 : 4}
                    required
                    value={admNo}
                    onChange={(e) => {
                      const val = editingStudent
                        ? e.target.value
                        : e.target.value.replace(/\D/g, '').slice(0, 4);
                      setAdmNo(val);
                    }}
                    placeholder="3244"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {showSequenceSetter && !editingStudent && (
                    <div className="mt-1.5 p-2 rounded-xl bg-blue-50 border border-blue-200 space-y-1.5">
                      <div className="text-[10px] font-bold text-blue-900">
                        Set starting 4-digit Admission No. (e.g., 3244 → next auto: 3245):
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={sequenceInput}
                          onChange={(e) =>
                            setSequenceInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder="3244"
                          className="w-24 px-2 py-1 rounded-lg border border-blue-300 bg-white text-xs font-mono font-black text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={handleApplySequenceStart}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-black cursor-pointer"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowSequenceSetter(false)}
                          className="px-2 py-1 rounded-lg bg-white text-slate-600 border border-slate-300 text-[10.5px] font-bold cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Adm Date */}
                <div>
                  <label
                    htmlFor="adm-field-2"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    2. Adm Date
                  </label>
                  <FormattedDateInput
                    id="adm-field-2"
                    required
                    value={admDate}
                    onChange={setAdmDate}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 3. Name */}
                <div>
                  <label
                    htmlFor="adm-field-3"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    3. Name
                  </label>
                  <input
                    id="adm-field-3"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Student full name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 4. Father Name */}
                <div>
                  <label
                    htmlFor="adm-field-4"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    4. Father Name
                  </label>
                  <input
                    id="adm-field-4"
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="Father full name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 5. Date of Birth */}
                <div>
                  <label
                    htmlFor="adm-field-5"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    5. Date of Birth
                  </label>
                  <FormattedDateInput
                    id="adm-field-5"
                    required
                    max={todayIso}
                    value={dob}
                    onChange={setDob}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 6. Gender (Mutually Exclusive M — Male / F — Female) */}
                <div>
                  <span className="block text-[11px] font-black text-slate-700 mb-1">
                    6. Gender
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Gender"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={gender === 'M'}
                      onClick={() => setGender('M')}
                      className={`h-[34px] rounded-xl border text-xs font-black transition-all cursor-pointer ${
                        gender === 'M'
                          ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      M — Male
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={gender === 'F'}
                      onClick={() => setGender('F')}
                      className={`h-[34px] rounded-xl border text-xs font-black transition-all cursor-pointer ${
                        gender === 'F'
                          ? 'bg-pink-600 text-white border-pink-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      F — Female
                    </button>
                  </div>
                </div>

                {/* 7. Father CNIC No. (Auto-formatted 00000-0000000-0, private) */}
                <div>
                  <label
                    htmlFor="adm-field-7"
                    className="flex items-center justify-between text-[11px] font-black text-slate-700 mb-1"
                  >
                    <span>7. Father CNIC No.</span>
                    <span className="text-[9.5px] font-bold text-slate-400 flex items-center gap-0.5">
                      <ShieldCheck size={10} /> Private
                    </span>
                  </label>
                  <input
                    id="adm-field-7"
                    type="text"
                    inputMode="numeric"
                    maxLength={15}
                    value={fatherCnic}
                    onChange={(e) => setFatherCnic(formatPakistanCnic(e.target.value))}
                    placeholder="00000-0000000-0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 8. F/Mobile No. (Auto-formatted 03XX-XXXXXXX) */}
                <div>
                  <label
                    htmlFor="adm-field-8"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    8. F/Mobile No.
                  </label>
                  <input
                    id="adm-field-8"
                    type="tel"
                    inputMode="numeric"
                    maxLength={12}
                    value={fatherMobile}
                    onChange={(e) => setFatherMobile(formatPakistanMobile(e.target.value))}
                    placeholder="03XX-XXXXXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 9. Class (Actual Class Names: KG, 1st, 2nd, 3rd, 4th, 5th) */}
                <div>
                  <label
                    htmlFor="adm-field-9"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    9. Class
                  </label>
                  <select
                    id="adm-field-9"
                    value={classId}
                    onChange={(e) => handleClassChangeInForm(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {ADMISSION_CLASS_OPTIONS.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 10. Enrollment Type (F - Frish, D - Dropout, P - Private, G - Government) */}
                <div>
                  <label
                    htmlFor="adm-field-10"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    10. Enrollment Type
                  </label>
                  <select
                    id="adm-field-10"
                    value={enrolmentType}
                    onChange={(e) =>
                      handleEnrolmentChangeInForm(e.target.value as AdmissionCategoryCode)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {ENROLMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.dropdownLabel}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 11. Roll No (Auto-generated for F - Frish; editable for others) */}
                <div>
                  <label
                    htmlFor="adm-field-11"
                    className="flex items-center justify-between text-[11px] font-black text-slate-700 mb-1"
                  >
                    <span>11. Roll No</span>
                    <span className="text-[9.5px] font-bold text-slate-400">
                      {enrolmentType === 'F' ? 'Auto for Frish' : 'Editable'}
                    </span>
                  </label>
                  <input
                    id="adm-field-11"
                    type="text"
                    required
                    value={rollNo}
                    onChange={(e) => setRollNo(e.target.value)}
                    placeholder="e.g. 01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 12. Age (Separate auto-calculated field — Years only in Admission Form) */}
                <div>
                  <label
                    htmlFor="adm-field-12"
                    className="block text-[11px] font-black text-slate-700 mb-1"
                  >
                    12. Age
                  </label>
                  <input
                    id="adm-field-12"
                    type="text"
                    readOnly
                    value={formAgeYearsDisplay}
                    placeholder="Auto-calculated from DOB"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-black text-slate-800 cursor-default"
                  />
                </div>

                {/* 13. Religion (Optional — NO asterisk) */}
                <div>
                  <label
                    htmlFor="adm-field-13"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    13. Religion
                  </label>
                  <input
                    id="adm-field-13"
                    type="text"
                    list="admission-religion-list"
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
                    placeholder="Islam"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <datalist id="admission-religion-list">
                    <option value="Islam" />
                    <option value="Christianity" />
                    <option value="Hinduism" />
                    <option value="Sikhism" />
                  </datalist>
                </div>

                {/* 14. Nation (Optional — NO asterisk) */}
                <div>
                  <label
                    htmlFor="adm-field-14"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    14. Nation
                  </label>
                  <input
                    id="adm-field-14"
                    type="text"
                    list="admission-nation-list"
                    value={nation}
                    onChange={(e) => setNation(e.target.value)}
                    placeholder="Pakistani"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <datalist id="admission-nation-list">
                    <option value="Pakistani" />
                    <option value="Afghan" />
                  </datalist>
                </div>

                {/* 15. Father Job (Optional — NO asterisk) */}
                <div>
                  <label
                    htmlFor="adm-field-15"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    15. Father Job
                  </label>
                  <input
                    id="adm-field-15"
                    type="text"
                    value={fatherJob}
                    onChange={(e) => setFatherJob(e.target.value)}
                    placeholder="Occupation / Profession"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 16. Father Salary (Optional numeric — NO asterisk) */}
                <div>
                  <label
                    htmlFor="adm-field-16"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    16. Father Salary
                  </label>
                  <input
                    id="adm-field-16"
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={fatherSalary}
                    onChange={(e) => setFatherSalary(e.target.value)}
                    placeholder="Monthly income (PKR)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* 17. Permanent Address (Optional multiline — NO asterisk) */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="adm-field-17"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    17. Permanent Address
                  </label>
                  <textarea
                    id="adm-field-17"
                    rows={2}
                    value={permanentAddress}
                    onChange={(e) => setPermanentAddress(e.target.value)}
                    placeholder="Village / Mohallah, Tehsil, District"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                  />
                </div>

                {/* 18. Current Address (Optional multiline — NO asterisk) */}
                <div className="sm:col-span-2">
                  <label
                    htmlFor="adm-field-18"
                    className="block text-[11px] font-bold text-slate-700 mb-1"
                  >
                    18. Current Address
                  </label>
                  <textarea
                    id="adm-field-18"
                    rows={2}
                    value={currentAddress}
                    onChange={(e) => setCurrentAddress(e.target.value)}
                    placeholder="Current residential address"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                  />
                </div>
              </div>
            </div>

            {/* Sticky Form Footer */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 gps-btn-row shrink-0">
              <button
                type="button"
                onClick={closeAdmissionModal}
                className="gps-btn bg-white hover:bg-slate-100 text-slate-700 border-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const clsMeta = getClassMetaByIdOrName(classId);
                  const previewStudent: Student = {
                    ...(editingStudent || {}),
                    id: editingStudent?.id || `draft-${admNo || Date.now()}`,
                    admissionNo: admNo.trim() || '—',
                    admissionDate: admDate,
                    name: name.trim() || 'Student Admission Form',
                    fatherName: fatherName.trim() || '—',
                    dob,
                    gender: gender === 'F' ? 'Female' : 'Male',
                    fatherCnic: formatPakistanCnic(fatherCnic),
                    fatherMobile: formatPakistanMobile(fatherMobile),
                    contactNo: formatPakistanMobile(fatherMobile),
                    mobileNo: formatPakistanMobile(fatherMobile),
                    bFormNo: editingStudent?.bFormNo || '',
                    classId,
                    className: clsMeta.displayName,
                    section: editingStudent?.section || 'A',
                    admissionCategory: enrolmentType,
                    enrolmentType,
                    rollNo: rollNo.trim() || '01',
                    religion: religion.trim(),
                    nation: nation.trim(),
                    fatherJob: fatherJob.trim(),
                    fatherSalary: fatherSalary.trim(),
                    permanentAddress: permanentAddress.trim(),
                    currentAddress: currentAddress.trim(),
                    address: permanentAddress.trim() || currentAddress.trim(),
                    photoUrl: photoUrl.trim(),
                    avatarUrl: photoUrl.trim(),
                    status: editingStudent?.status || 'Active',
                    isArchived: false,
                    qrToken: buildStudentQrPayload({
                      id: editingStudent?.id || `draft-${admNo || '0000'}`,
                    }),
                  };
                  handlePrintPreviewAction(previewStudent);
                }}
                className="gps-btn bg-slate-800 hover:bg-slate-900 text-white"
              >
                <Printer size={14} />
                <span>Print Preview (A4)</span>
              </button>
              <button
                type="submit"
                className="gps-btn bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-md"
              >
                {editingStudent ? 'Save Changes' : 'Save Admission'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================
       * FULL CENTRALIZED STUDENT PROFILE MODAL (Shows Detailed Age "15 d 4 m 5 y")
       * ======================================================================== */}
      {viewingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col">
            {/* Class-Colored Profile Header */}
            <div
              style={{
                backgroundColor: getClassHexColor(viewingStudent.classId),
                color: getClassHexColor(viewingStudent.classId) === '#FFC000' ? '#0F172A' : '#FFFFFF',
              }}
              className="p-4 flex items-center justify-between gap-3 shrink-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-full border-2 border-white bg-white overflow-hidden shrink-0 flex items-center justify-center shadow-sm">
                  {viewingStudent.photoUrl ? (
                    <img
                      src={viewingStudent.photoUrl}
                      alt={viewingStudent.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-lg font-black text-slate-700">
                      {viewingStudent.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase bg-black/20 px-2 py-0.5 rounded-full inline-block">
                    {getAdmissionClassDisplayName(viewingStudent.classId)} • Roll #
                    {viewingStudent.rollNo || '01'} • {viewingStudent.admissionNo}
                  </div>
                  <h3 className="text-base font-black truncate mt-0.5">
                    {viewingStudent.name}
                  </h3>
                  <p className="text-xs font-bold opacity-90 truncate">
                    Father: {viewingStudent.fatherName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                aria-label="Close Student Profile"
                className="gps-btn-icon bg-black/20 hover:bg-black/30 text-current"
              >
                <X size={16} />
              </button>
            </div>

            {/* Profile Body */}
            <div className="p-4 space-y-3 overflow-y-auto text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Adm No.</div>
                  <div className="font-mono font-black text-slate-900">
                    {viewingStudent.admissionNo}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Adm Date</div>
                  <div className="font-bold text-slate-900">
                    {DateFormatter.format(viewingStudent.admissionDate)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Date of Birth</div>
                  <div className="font-bold text-slate-900">
                    {DateFormatter.format(viewingStudent.dob)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">
                    Current Age (Detailed)
                  </div>
                  <div className="font-black text-slate-900">
                    {formatAgeDetailed(viewingStudent.dob)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Gender</div>
                  <div className="font-bold text-slate-900">
                    {viewingStudent.gender === 'F' || viewingStudent.gender === 'Female'
                      ? 'F — Female'
                      : 'M — Male'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Enrolment Type</div>
                  <div
                    style={{
                      color: getEnrolmentTypeHex(
                        viewingStudent.enrolmentType || viewingStudent.admissionCategory
                      ),
                    }}
                    className="font-black"
                  >
                    {getEnrolmentTypeDisplayLabel(
                      viewingStudent.enrolmentType || viewingStudent.admissionCategory
                    )}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">F/Mobile No.</div>
                  <div className="font-mono font-bold text-slate-900">
                    {viewingStudent.fatherMobile ||
                      viewingStudent.contactNo ||
                      viewingStudent.mobileNo ||
                      '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-slate-500">
                      Father CNIC (Private)
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevealCnicInProfile((v) => !v)}
                      className="text-[10px] font-black text-blue-600 hover:underline flex items-center gap-0.5"
                    >
                      {revealCnicInProfile ? <EyeOff size={10} /> : <Eye size={10} />}
                      <span>{revealCnicInProfile ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {revealCnicInProfile
                      ? viewingStudent.fatherCnic || '—'
                      : maskPakistanCnic(viewingStudent.fatherCnic)}
                  </div>
                </div>
                {viewingStudent.religion && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500">Religion</div>
                    <div className="font-bold text-slate-900">{viewingStudent.religion}</div>
                  </div>
                )}
                {viewingStudent.nation && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500">Nation</div>
                    <div className="font-bold text-slate-900">{viewingStudent.nation}</div>
                  </div>
                )}
                {viewingStudent.fatherJob && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500">Father Job</div>
                    <div className="font-bold text-slate-900">{viewingStudent.fatherJob}</div>
                  </div>
                )}
                {viewingStudent.fatherSalary && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500">Father Salary</div>
                    <div className="font-bold text-slate-900">
                      PKR {viewingStudent.fatherSalary}
                    </div>
                  </div>
                )}
              </div>

              {(viewingStudent.permanentAddress || viewingStudent.address) && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Permanent Address</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {viewingStudent.permanentAddress || viewingStudent.address}
                  </div>
                </div>
              )}

              {viewingStudent.currentAddress && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-500">Current Address</div>
                  <div className="font-semibold text-slate-800 mt-0.5">
                    {viewingStudent.currentAddress}
                  </div>
                </div>
              )}

              <div className="gps-btn-row pt-1">
                <button
                  type="button"
                  onClick={() => handlePrintPreviewAction(viewingStudent)}
                  className="gps-btn gps-btn-sm bg-[#FACC15] hover:bg-[#EAB308] text-slate-950"
                  data-preserve-dark-text="true"
                >
                  <Printer size={14} />
                  <span>Print Form</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingStudent;
                    setViewingStudent(null);
                    setIdCardStudent(target);
                  }}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <QrCode size={14} />
                  <span>QR ID Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingStudent;
                    setViewingStudent(null);
                    openEditModal(target);
                  }}
                  className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Edit3 size={14} />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QR Student ID Card Dedicated Modal */}
      {idCardStudent && (
        <StudentIdCard
          student={idCardStudent}
          currentLang={lang}
          showModalControls
          onPhotoUpdated={() => refreshStudents()}
          onClose={() => setIdCardStudent(null)}
        />
      )}

      {/* Download Format Picker Modal (PDF / DOC / XLS / JPG) */}
      {showDownloadModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900">Download Admission Record</h3>
                <p className="text-[11px] font-semibold text-slate-500 truncate">
                  {selectedStudent
                    ? `${selectedStudent.name} (${selectedStudent.admissionNo})`
                    : `Filtered Admission Register (${filteredStudents.length} students)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDownloadModal(false)}
                aria-label="Close download modal"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportFormat('pdf')}
                className="gps-btn bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
              >
                <FileText size={15} />
                <span>PDF (.pdf)</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportFormat('doc')}
                className="gps-btn bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
              >
                <FileText size={15} />
                <span>Word (.doc)</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportFormat('xls')}
                className="gps-btn bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              >
                <FileSpreadsheet size={15} />
                <span>Excel (.xls)</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportFormat('jpg')}
                className="gps-btn bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs"
                data-preserve-dark-text="true"
              >
                <ImageIcon size={15} />
                <span>Image (.jpg)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowDownloadModal(false)}
              className="gps-btn gps-btn-full bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Safe Archive / Soft-Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingStudent)}
        title="Archive Student Record?"
        message={
          deletingStudent
            ? `Archive "${deletingStudent.name}" (${deletingStudent.admissionNo})? Their historical exam results, attendance, certificates, and admission number will be safely preserved and the admission number will never be reused.`
            : ''
        }
        confirmLabel="Archive Record"
        cancelLabel="Cancel"
        danger
        currentLang={lang}
        onConfirm={handleConfirmArchiveDelete}
        onClose={() => setDeletingStudent(null)}
      />
    </div>
  );
};
