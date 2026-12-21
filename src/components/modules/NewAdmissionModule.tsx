import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Hash,
  Printer,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { ActiveScreen, AdmissionCategoryCode, Student } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import { printHtmlDocument, readFileAsDataUrl } from '../../services/printAndFileService';
import {
  generateStudentQrDataUrl,
  renderAdmissionFormPreviewHtml,
} from '../../services/admissionTemplateService';
import { mapClassIdToFolderName } from '../../services/storageFolderService';
import { FormattedDateInput } from '../common/FormattedDateInput';
import {
  ADMISSION_CLASS_OPTIONS,
  ENROLMENT_TYPE_OPTIONS,
  buildStudentQrPayload,
  formatAgeYearsOnly,
  formatPakistanCnic,
  formatPakistanMobile,
  getAdmissionClassDisplayName,
  getLocalTodayIso,
  isValidPakistanCnic,
  isValidPakistanMobile,
  isValidPastOrTodayDob,
} from '../../utils/studentAgeAndFormat';
import {
  OPEN_STUDENT_DETAIL_EVENT,
  OPEN_STUDENT_DETAIL_ID_KEY,
  OPEN_STUDENT_DETAIL_TAB_KEY,
} from '../common/HomeStudentFloatingSearch';
import { useUnsavedChangesGuard } from '../../services/navigationGuardService';

interface NewAdmissionModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

const NEW_ADMISSION_DRAFT_KEY = 'gps_new_admission_draft_v1';

export const NewAdmissionModule: React.FC<NewAdmissionModuleProps> = ({
  lang,
  onBack,
  onNavigate,
}) => {
  const admissionSessionIdRef = useRef<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const formBodyRef = useRef<HTMLFormElement>(null);

  const todayIso = getLocalTodayIso();

  // Form state — exact 18 official Admission fields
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
  const [religion, setReligion] = useState('');
  const [nation, setNation] = useState('');
  const [fatherJob, setFatherJob] = useState('');
  const [fatherSalary, setFatherSalary] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');

  // Photo Upload / Camera state
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFileName, setPhotoFileName] = useState('');
  const [photoStatusMsg, setPhotoStatusMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Sequence & UI feedback state
  const [formError, setFormError] = useState<string | null>(null);
  const [suggestedAdmNo, setSuggestedAdmNo] = useState<string | null>(null);
  const [showSequenceSetter, setShowSequenceSetter] = useState(false);
  const [sequenceInput, setSequenceInput] = useState('');
  const [savedStudent, setSavedStudent] = useState<Student | null>(null);
  const [isLandscapeViewport, setIsLandscapeViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );

  const clearSavedDraft = () => {
    try {
      sessionStorage.removeItem(NEW_ADMISSION_DRAFT_KEY);
    } catch {
      // ignore
    }
  };

  const initFreshSessionForm = (
    keepClass?: string,
    keepEnr?: AdmissionCategoryCode,
    clearDraft = true
  ) => {
    const defaultClass = keepClass || 'c-kachi';
    const defaultEnr: AdmissionCategoryCode = keepEnr || 'F';

    if (clearDraft) clearSavedDraft();
    if (admissionSessionIdRef.current) {
      StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
    }
    const newSessionId = `adm-sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    admissionSessionIdRef.current = newSessionId;
    const reservedFourDigit = StorageService.reserveAdmissionNoForSession(newSessionId);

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
    setClassId(defaultClass);
    setEnrolmentType(defaultEnr);
    setRollNo(defaultEnr === 'F' ? StorageService.generateNextRollNo(defaultClass) : '');
    setReligion('');
    setNation('');
    setFatherJob('');
    setFatherSalary('');
    setPermanentAddress('');
    setCurrentAddress('');
    setPhotoUrl('');
    setPhotoFileName('');
    setPhotoStatusMsg(null);
  };

  useEffect(() => {
    initFreshSessionForm(undefined, undefined, false);
    // Restore any in-progress draft preserved across orientation rotation or view switch
    try {
      const rawDraft = sessionStorage.getItem(NEW_ADMISSION_DRAFT_KEY);
      if (rawDraft) {
        const d = JSON.parse(rawDraft);
        if (d && typeof d === 'object') {
          if (typeof d.admNo === 'string' && d.admNo) setAdmNo(d.admNo);
          if (typeof d.admDate === 'string' && d.admDate) setAdmDate(d.admDate);
          if (typeof d.name === 'string') setName(d.name);
          if (typeof d.fatherName === 'string') setFatherName(d.fatherName);
          if (typeof d.dob === 'string') setDob(d.dob);
          if (d.gender === 'M' || d.gender === 'F') setGender(d.gender);
          if (typeof d.fatherCnic === 'string') setFatherCnic(d.fatherCnic);
          if (typeof d.fatherMobile === 'string') setFatherMobile(d.fatherMobile);
          if (typeof d.classId === 'string' && d.classId) setClassId(d.classId);
          if (d.enrolmentType) setEnrolmentType(d.enrolmentType);
          if (typeof d.rollNo === 'string') setRollNo(d.rollNo);
          if (typeof d.religion === 'string') setReligion(d.religion);
          if (typeof d.nation === 'string') setNation(d.nation);
          if (typeof d.fatherJob === 'string') setFatherJob(d.fatherJob);
          if (typeof d.fatherSalary === 'string') setFatherSalary(d.fatherSalary);
          if (typeof d.permanentAddress === 'string') setPermanentAddress(d.permanentAddress);
          if (typeof d.currentAddress === 'string') setCurrentAddress(d.currentAddress);
          if (typeof d.photoUrl === 'string') setPhotoUrl(d.photoUrl);
          if (typeof d.photoFileName === 'string') setPhotoFileName(d.photoFileName);
        }
      }
    } catch {
      // ignore malformed draft
    }

    const handleResizeOrOrientation = () => {
      setIsLandscapeViewport(window.innerWidth > window.innerHeight);
    };
    window.addEventListener('resize', handleResizeOrOrientation);
    window.addEventListener('orientationchange', handleResizeOrOrientation);

    return () => {
      window.removeEventListener('resize', handleResizeOrOrientation);
      window.removeEventListener('orientationchange', handleResizeOrOrientation);
      if (admissionSessionIdRef.current) {
        StorageService.releaseAdmissionNoSession(admissionSessionIdRef.current);
        admissionSessionIdRef.current = null;
      }
    };
  }, []);

  // Continuously save entered form fields across screen rotation / orientation changes
  useEffect(() => {
    try {
      const hasInput =
        name.trim() ||
        fatherName.trim() ||
        dob ||
        fatherCnic.trim() ||
        fatherMobile.trim() ||
        religion.trim() ||
        nation.trim() ||
        fatherJob.trim() ||
        fatherSalary.trim() ||
        permanentAddress.trim() ||
        currentAddress.trim() ||
        photoUrl;
      if (!hasInput) {
        clearSavedDraft();
        return;
      }
      sessionStorage.setItem(
        NEW_ADMISSION_DRAFT_KEY,
        JSON.stringify({
          admNo,
          admDate,
          name,
          fatherName,
          dob,
          gender,
          fatherCnic,
          fatherMobile,
          classId,
          enrolmentType,
          rollNo,
          religion,
          nation,
          fatherJob,
          fatherSalary,
          permanentAddress,
          currentAddress,
          photoUrl,
          photoFileName,
        })
      );
    } catch {
      // ignore quota
    }
  }, [
    admNo,
    admDate,
    name,
    fatherName,
    dob,
    gender,
    fatherCnic,
    fatherMobile,
    classId,
    enrolmentType,
    rollNo,
    religion,
    nation,
    fatherJob,
    fatherSalary,
    permanentAddress,
    currentAddress,
    photoUrl,
    photoFileName,
  ]);

  const formAgeYearsDisplay = useMemo(() => {
    if (!dob) return '';
    if (!isValidPastOrTodayDob(dob)) return 'Invalid DOB';
    return formatAgeYearsOnly(dob);
  }, [dob]);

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
  };

  const handleClassChangeInForm = (newClassId: string) => {
    setClassId(newClassId);
    if (enrolmentType === 'F') {
      setRollNo(StorageService.generateNextRollNo(newClassId));
    }
  };

  const handleEnrolmentChangeInForm = (newType: AdmissionCategoryCode) => {
    setEnrolmentType(newType);
    if (newType === 'F') {
      if (!rollNo.trim() || StorageService.isActiveRollNoTaken(classId, rollNo)) {
        setRollNo(StorageService.generateNextRollNo(classId));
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
        // ignore virtual archive failure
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

  const isFormDirty = Boolean(
    name.trim() ||
      fatherName.trim() ||
      dob ||
      fatherCnic.trim() ||
      fatherMobile.trim() ||
      religion.trim() ||
      nation.trim() ||
      fatherJob.trim() ||
      fatherSalary.trim() ||
      permanentAddress.trim() ||
      currentAddress.trim() ||
      photoUrl
  );

  const saveAdmissionRecord = (): boolean => {
    setFormError(null);

    const cleanAdmNo = admNo.trim();
    const cleanName = name.trim();
    const cleanFatherName = fatherName.trim();
    const cleanCnic = formatPakistanCnic(fatherCnic);
    const cleanMobile = formatPakistanMobile(fatherMobile);
    const cleanRollNo =
      rollNo.trim() || (enrolmentType === 'F' ? StorageService.generateNextRollNo(classId) : '');

    setSuggestedAdmNo(null);
    const admValidation = StorageService.validateAdmissionNoForSave(cleanAdmNo, {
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
    if (StorageService.isActiveRollNoTaken(classId, cleanRollNo)) {
      setFormError(
        `Roll No "${cleanRollNo}" is already assigned to another active student in ${getAdmissionClassDisplayName(classId)}.`
      );
      return false;
    }

    const permanentStudentId = `st-${Date.now()}`;
    const clsMeta = getClassMetaByIdOrName(classId);

    const record: Student = {
      id: permanentStudentId,
      admissionNo: cleanAdmNo,
      admissionDate: admDate,
      name: cleanName,
      fatherName: cleanFatherName,
      dob,
      gender: gender === 'F' ? 'Female' : 'Male',
      fatherCnic: cleanCnic,
      fatherMobile: cleanMobile,
      contactNo: cleanMobile,
      mobileNo: cleanMobile,
      bFormNo: '',
      classId,
      className: clsMeta.displayName,
      section: 'A',
      admissionCategory: enrolmentType,
      enrolmentType,
      rollNo: cleanRollNo,
      religion: religion.trim(),
      nation: nation.trim(),
      fatherJob: fatherJob.trim(),
      fatherSalary: fatherSalary.trim(),
      permanentAddress: permanentAddress.trim(),
      currentAddress: currentAddress.trim(),
      address: permanentAddress.trim() || currentAddress.trim(),
      photoUrl: photoUrl.trim(),
      avatarUrl: photoUrl.trim(),
      status: 'Active',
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
      setSavedStudent(record);
      initFreshSessionForm(classId, enrolmentType);
      return true;
    } catch {
      setFormError('Could not save student record to device storage. Please try again.');
      return false;
    }
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    saveAdmissionRecord();
  };

  useUnsavedChangesGuard(
    isFormDirty,
    saveAdmissionRecord,
    lang === 'ur' ? 'نیا داخلہ فارم' : 'New Admission Form',
    () => initFreshSessionForm(classId, enrolmentType)
  );

  const openSavedStudentInRecord = (st: Student, tab: 'id_card' | 'profile' = 'id_card') => {
    try {
      sessionStorage.setItem(OPEN_STUDENT_DETAIL_ID_KEY, st.id);
      sessionStorage.setItem(OPEN_STUDENT_DETAIL_TAB_KEY, tab);
    } catch {
      // ignore
    }
    onNavigate?.('admission_students_record');
    window.dispatchEvent(
      new CustomEvent(OPEN_STUDENT_DETAIL_EVENT, {
        detail: { studentId: st.id, tab },
      })
    );
  };

  const handlePrintPreviewDraft = async () => {
    const clsMeta = getClassMetaByIdOrName(classId);
    const draftStudent: Student = {
      id: savedStudent?.id || `draft-${admNo || Date.now()}`,
      admissionNo: admNo.trim() || '—',
      admissionDate: admDate,
      name: name.trim() || 'New Admission Student',
      fatherName: fatherName.trim() || '—',
      dob,
      gender: gender === 'F' ? 'Female' : 'Male',
      fatherCnic: formatPakistanCnic(fatherCnic),
      fatherMobile: formatPakistanMobile(fatherMobile),
      contactNo: formatPakistanMobile(fatherMobile),
      mobileNo: formatPakistanMobile(fatherMobile),
      bFormNo: '',
      classId,
      className: clsMeta.displayName,
      section: 'A',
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
      status: 'Active',
      isArchived: false,
      qrToken: buildStudentQrPayload({ id: savedStudent?.id || `draft-${admNo || '0000'}` }),
    };
    const qrDataUrl = await generateStudentQrDataUrl(draftStudent);
    const html = renderAdmissionFormPreviewHtml(draftStudent, qrDataUrl);
    printHtmlDocument(
      `Admission Form — ${draftStudent.name} (${draftStudent.admissionNo})`,
      html,
      isLandscapeViewport ? 'landscape' : 'portrait',
      true,
      'Admission/Admission Documents/PDF Records'
    );
  };

  return (
    <div
      data-testid="new-admission-module-screen"
      className={`p-3 sm:p-4 space-y-3 pb-16 mx-auto overflow-y-auto overflow-x-auto ${
        isLandscapeViewport ? 'max-w-5xl' : 'max-w-2xl'
      }`}
    >
      {/* Top Header */}
      <div className="bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] rounded-2xl p-3.5 text-white shadow-md">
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
              <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                {lang === 'ur' ? 'نیا داخلہ فارم (New Admission)' : 'New Admission'}
              </h1>
              <p className="text-[11px] font-medium text-sky-100 truncate">
                {lang === 'ur'
                  ? '18 نکاتی آفیشل داخلہ فارم • جی پی ایس چمبئی کوہاٹ'
                  : '18-Field Official Admission Form • GPS Chambai Kohat'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrintPreviewDraft}
              className="px-2.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              title="A4 Print Preview (Fit to Width)"
            >
              <Printer size={14} />
              <span>{lang === 'ur' ? 'پرنٹ / A4' : 'A4 Preview'}</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('admission_students_record')}
                className="px-2.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Users size={14} />
                <span>{lang === 'ur' ? 'ریکارڈ' : 'Record'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSavedStudent(null);
                initFreshSessionForm(classId, enrolmentType);
              }}
              className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              title="Reset Form"
              aria-label="Reset Form"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Recently Saved Student Confirmation Card */}
      {savedStudent && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 space-y-2.5 shadow-xs">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={19} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xs sm:text-sm font-black text-emerald-900 dark:text-emerald-200">
                {lang === 'ur'
                  ? `طالب علم "${savedStudent.name}" (${savedStudent.admissionNo}) کامیابی سے داخل ہو گیا!`
                  : `Admitted ${savedStudent.name} (Adm #${savedStudent.admissionNo}) into ${getAdmissionClassDisplayName(savedStudent.classId)}`}
              </h3>
              <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                {lang === 'ur'
                  ? 'فارم اگلے داخلے کے لیے خودکار طریقے سے تیار ہے۔'
                  : 'Next Admission Number is auto-reserved below for rapid entry.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openSavedStudentInRecord(savedStudent, 'id_card')}
              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode size={14} />
              <span>{lang === 'ur' ? 'QR کارڈ / پروفائل دیکھیں' : 'View QR Card & Profile'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSavedStudent(null)}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold cursor-pointer"
            >
              {lang === 'ur' ? 'ٹھیک ہے' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Main 18-Field Standalone Form — Supports Vertical & Horizontal Navigation */}
      <form
        ref={formBodyRef}
        onSubmit={handleSaveStudent}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-md border border-slate-200 dark:border-slate-700 overflow-x-auto overflow-y-auto"
      >
        <div className="p-3.5 sm:p-4 space-y-3 min-w-[290px]">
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
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-3">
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
              <div className="text-xs font-black text-slate-800 dark:text-slate-100 text-center sm:text-left">
                Student Photograph
              </div>

              <input
                id="standalone-admission-gallery-photo-input"
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelected}
                className="sr-only"
              />
              <input
                id="standalone-admission-camera-photo-input"
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoSelected}
                className="sr-only"
              />

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
                <label
                  htmlFor="standalone-admission-gallery-photo-input"
                  onClick={() => setPhotoStatusMsg(null)}
                  className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer"
                >
                  <Upload size={13} />
                  <span>Upload from Gallery</span>
                </label>

                <label
                  htmlFor="standalone-admission-camera-photo-input"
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
          <div
            className={`grid gap-2.5 ${
              isLandscapeViewport
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {/* 1. Adm No. */}
            <div>
              <label
                htmlFor="new-adm-field-1"
                className="flex items-center justify-between text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                <span>1. Adm No. (4-Digit Auto)</span>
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
              </label>
              <input
                id="new-adm-field-1"
                type="text"
                inputMode="numeric"
                maxLength={4}
                required
                value={admNo}
                onChange={(e) => setAdmNo(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="3244"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-black font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {showSequenceSetter && (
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
                htmlFor="new-adm-field-2"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                2. Adm Date
              </label>
              <FormattedDateInput
                id="new-adm-field-2"
                required
                value={admDate}
                onChange={setAdmDate}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 3. Name */}
            <div>
              <label
                htmlFor="new-adm-field-3"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                3. Name
              </label>
              <input
                id="new-adm-field-3"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Student full name"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 4. Father Name */}
            <div>
              <label
                htmlFor="new-adm-field-4"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                4. Father Name
              </label>
              <input
                id="new-adm-field-4"
                type="text"
                required
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="Father full name"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 5. Date of Birth */}
            <div>
              <label
                htmlFor="new-adm-field-5"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                5. Date of Birth
              </label>
              <FormattedDateInput
                id="new-adm-field-5"
                required
                max={todayIso}
                value={dob}
                onChange={setDob}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 6. Gender */}
            <div>
              <span className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1">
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
                  className={`h-[38px] rounded-xl border text-xs font-black transition-all cursor-pointer ${
                    gender === 'M'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
                  }`}
                >
                  M — Male
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={gender === 'F'}
                  onClick={() => setGender('F')}
                  className={`h-[38px] rounded-xl border text-xs font-black transition-all cursor-pointer ${
                    gender === 'F'
                      ? 'bg-pink-600 text-white border-pink-600 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
                  }`}
                >
                  F — Female
                </button>
              </div>
            </div>

            {/* 7. Father CNIC No. */}
            <div>
              <label
                htmlFor="new-adm-field-7"
                className="flex items-center justify-between text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                <span>7. Father CNIC No.</span>
                <span className="text-[9.5px] font-bold text-slate-400 flex items-center gap-0.5">
                  <ShieldCheck size={10} /> Private
                </span>
              </label>
              <input
                id="new-adm-field-7"
                type="text"
                inputMode="numeric"
                maxLength={15}
                value={fatherCnic}
                onChange={(e) => setFatherCnic(formatPakistanCnic(e.target.value))}
                placeholder="00000-0000000-0"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 8. F/Mobile No. */}
            <div>
              <label
                htmlFor="new-adm-field-8"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                8. F/Mobile No.
              </label>
              <input
                id="new-adm-field-8"
                type="tel"
                inputMode="numeric"
                maxLength={12}
                value={fatherMobile}
                onChange={(e) => setFatherMobile(formatPakistanMobile(e.target.value))}
                placeholder="03XX-XXXXXXX"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 9. Class */}
            <div>
              <label
                htmlFor="new-adm-field-9"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                9. Class
              </label>
              <select
                id="new-adm-field-9"
                value={classId}
                onChange={(e) => handleClassChangeInForm(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-black focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ADMISSION_CLASS_OPTIONS.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 10. Enrollment Type */}
            <div>
              <label
                htmlFor="new-adm-field-10"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                10. Enrollment Type
              </label>
              <select
                id="new-adm-field-10"
                value={enrolmentType}
                onChange={(e) =>
                  handleEnrolmentChangeInForm(e.target.value as AdmissionCategoryCode)
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-black focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {ENROLMENT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.dropdownLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* 11. Roll No */}
            <div>
              <label
                htmlFor="new-adm-field-11"
                className="flex items-center justify-between text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                <span>11. Roll No</span>
                <span className="text-[9.5px] font-bold text-slate-400">
                  {enrolmentType === 'F' ? 'Auto for Frish' : 'Editable'}
                </span>
              </label>
              <input
                id="new-adm-field-11"
                type="text"
                required
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="e.g. 01"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 12. Age */}
            <div>
              <label
                htmlFor="new-adm-field-12"
                className="block text-[11px] font-black text-slate-700 dark:text-slate-200 mb-1"
              >
                12. Age
              </label>
              <input
                id="new-adm-field-12"
                type="text"
                readOnly
                value={formAgeYearsDisplay}
                placeholder="Auto-calculated from DOB"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs font-black text-slate-800 dark:text-slate-200 cursor-default"
              />
            </div>

            {/* 13. Religion */}
            <div>
              <label
                htmlFor="new-adm-field-13"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                13. Religion
              </label>
              <input
                id="new-adm-field-13"
                type="text"
                list="new-admission-religion-list"
                value={religion}
                onChange={(e) => setReligion(e.target.value)}
                placeholder="Islam"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <datalist id="new-admission-religion-list">
                <option value="Islam" />
                <option value="Christianity" />
                <option value="Hinduism" />
                <option value="Sikhism" />
              </datalist>
            </div>

            {/* 14. Nation */}
            <div>
              <label
                htmlFor="new-adm-field-14"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                14. Nation
              </label>
              <input
                id="new-adm-field-14"
                type="text"
                list="new-admission-nation-list"
                value={nation}
                onChange={(e) => setNation(e.target.value)}
                placeholder="Pakistani"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <datalist id="new-admission-nation-list">
                <option value="Pakistani" />
                <option value="Afghan" />
              </datalist>
            </div>

            {/* 15. Father Job */}
            <div>
              <label
                htmlFor="new-adm-field-15"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                15. Father Job
              </label>
              <input
                id="new-adm-field-15"
                type="text"
                value={fatherJob}
                onChange={(e) => setFatherJob(e.target.value)}
                placeholder="Occupation / Profession"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 16. Father Salary */}
            <div>
              <label
                htmlFor="new-adm-field-16"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                16. Father Salary
              </label>
              <input
                id="new-adm-field-16"
                type="number"
                min={0}
                inputMode="numeric"
                value={fatherSalary}
                onChange={(e) => setFatherSalary(e.target.value)}
                placeholder="Monthly income (PKR)"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 17. Permanent Address */}
            <div className="sm:col-span-2">
              <label
                htmlFor="new-adm-field-17"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                17. Permanent Address
              </label>
              <textarea
                id="new-adm-field-17"
                rows={2}
                value={permanentAddress}
                onChange={(e) => setPermanentAddress(e.target.value)}
                placeholder="Village / Mohallah, Tehsil, District"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              />
            </div>

            {/* 18. Current Address */}
            <div className="sm:col-span-2">
              <label
                htmlFor="new-adm-field-18"
                className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
              >
                18. Current Address
              </label>
              <textarea
                id="new-adm-field-18"
                rows={2}
                value={currentAddress}
                onChange={(e) => setCurrentAddress(e.target.value)}
                placeholder="Current residential address"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              />
            </div>
          </div>
        </div>

        {/* Submit & Print Preview Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex flex-wrap items-center justify-end gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="gps-btn bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600"
            >
              <ArrowLeft size={14} />
              <span>{lang === 'ur' ? 'واپس' : 'Back'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrintPreviewDraft}
            className="gps-btn bg-slate-800 hover:bg-slate-900 text-white"
          >
            <Printer size={14} />
            <span>{lang === 'ur' ? 'پرنٹ پیش نظارہ' : 'Print Preview (A4)'}</span>
          </button>
          <button
            type="submit"
            className="gps-btn bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-md flex-1 sm:flex-none justify-center"
          >
            <UserPlus size={15} />
            <span>{lang === 'ur' ? 'داخلہ محفوظ کریں' : 'Save Admission'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
