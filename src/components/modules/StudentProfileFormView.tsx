import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  History,
  Image as ImageIcon,
  Languages,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ActiveScreen, FormRevisionEntry, Student } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  ADMISSION_CLASS_OPTIONS,
  formatPakistanCnic,
  formatPakistanMobile,
  getAdmissionClassDisplayName,
} from '../../utils/studentAgeAndFormat';
import {
  getOfficialSchoolLogoSrc,
  getStudentProfileFieldIconSvg,
  preloadOfficialSchoolLogoDataUrl,
  renderOfficialStudentProfileHtml,
  subscribeSchoolLogoReady,
} from '../../services/admissionFormsHtmlService';
import {
  diffStudentChangedFields,
  extract13DigitBoxes,
  formatDateDDMMYYYY,
  getStudentAttendanceSummary,
  getStudentExaminationSummary,
} from '../../services/studentAcademicService';
import { FormattedDateInput } from '../common/FormattedDateInput';
import { DateFormatter } from '../../utils/dateFormatter';
import {
  exportVisualHtmlToJpg,
  exportVisualHtmlToPdf,
  printHtmlDocument,
} from '../../services/printAndFileService';
import {
  TranslationService,
  TranslationServiceStatus,
} from '../../services/translationService';
import { FitToWidthDocumentFrame } from '../common/FitToWidthDocumentFrame';
import {
  OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH,
  StudentFormPhotoControls,
  StudentProfileGraduatePlaceholderSvg,
} from '../common/StudentFormPhotoControls';

interface StudentProfileFormViewProps {
  student: Student;
  defaultLang?: 'en' | 'ur';
  onStudentSaved: (updated: Student) => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

const DoubleBorderBox: React.FC<{
  classHex: string;
  outerStyle?: React.CSSProperties;
  innerStyle?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ classHex, outerStyle, innerStyle, children }) => (
  <div
    style={{
      border: `1.8px solid ${classHex}`,
      borderRadius: '10px',
      padding: '2px',
      backgroundColor: '#FFFFFF',
      ...outerStyle,
    }}
  >
    <div
      style={{
        border: `1px solid ${classHex}`,
        borderRadius: '7px',
        padding: '6px 10px',
        backgroundColor: '#FFFFFF',
        ...innerStyle,
      }}
    >
      {children}
    </div>
  </div>
);

const FieldIconSvg: React.FC<{
  icon: 'student' | 'father' | 'calendar' | 'cap' | 'phone';
  color: string;
}> = ({ icon, color }) => (
  <span
    style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center' }}
    dangerouslySetInnerHTML={{ __html: getStudentProfileFieldIconSvg(icon, color) }}
  />
);

export const StudentProfileFormView: React.FC<StudentProfileFormViewProps> = ({
  student,
  defaultLang = 'en',
  onStudentSaved,
  onNavigate,
}) => {
  const [formLang, setFormLang] = useState<'en' | 'ur'>(defaultLang);
  const [isEditing, setIsEditing] = useState(false);
  const [showTranslateAssist, setShowTranslateAssist] = useState(false);
  const [showRevisionHistory, setShowRevisionHistory] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [draft, setDraft] = useState<Student>(() => structuredClone(student));
  const [liveTick, setLiveTick] = useState(0);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Translation Suggestion Assistant state (for Teacher Remarks / Notes)
  const [translateStatus, setTranslateStatus] = useState<TranslationServiceStatus | null>(null);
  const [translateTargetField, setTranslateTargetField] = useState<'teacherRemarks' | 'additionalNotes'>('teacherRemarks');
  const [translateDirection, setTranslateDirection] = useState<'en_to_ur' | 'ur_to_en'>('en_to_ur');
  const [translateSource, setTranslateSource] = useState('');
  const [translateSuggestion, setTranslateSuggestion] = useState('');
  const [translateLoading, setTranslateLoading] = useState(false);
  const [translateInfo, setTranslateInfo] = useState<string | null>(null);

  const [, setLogoReadyTick] = useState(0);

  useEffect(() => {
    preloadOfficialSchoolLogoDataUrl();
    return subscribeSchoolLogoReady(() => {
      setLogoReadyTick((t) => t + 1);
    });
  }, []);

  useEffect(() => {
    setDraft(structuredClone(student));
    setIsEditing(false);
    setStatusMessage(null);
  }, [student.id, student]);

  // Listen live to Attendance & Examination Module updates
  useEffect(() => {
    const bump = () => setLiveTick((t) => t + 1);
    window.addEventListener('gps-attendance-updated', bump);
    window.addEventListener('gps-results-updated', bump);
    window.addEventListener('gps-students-updated', bump);
    return () => {
      window.removeEventListener('gps-attendance-updated', bump);
      window.removeEventListener('gps-results-updated', bump);
      window.removeEventListener('gps-students-updated', bump);
    };
  }, []);

  useEffect(() => {
    if (!showTranslateAssist) return;
    let active = true;
    TranslationService.checkStatus().then((st) => {
      if (active) setTranslateStatus(st);
    });
    return () => {
      active = false;
    };
  }, [showTranslateAssist]);

  useEffect(() => {
    if (!showTranslateAssist) return;
    const p = draft.profileData || {};
    if (translateTargetField === 'teacherRemarks') {
      setTranslateSource(
        translateDirection === 'ur_to_en'
          ? p.teacherRemarksUr || p.teacherRemarks || ''
          : p.teacherRemarks || p.teacherRemarksUr || ''
      );
    } else {
      setTranslateSource(
        translateDirection === 'ur_to_en'
          ? p.additionalNotesUr || p.additionalNotes || ''
          : p.additionalNotes || p.additionalNotesUr || ''
      );
    }
    setTranslateSuggestion('');
    setTranslateInfo(null);
  }, [showTranslateAssist, translateTargetField, translateDirection, draft]);

  // Live Real Attendance & Live Real Examination Data
  const attendanceSummary = useMemo(
    () => getStudentAttendanceSummary(student.id),
    [student.id, liveTick]
  );
  const examSummary = useMemo(
    () => getStudentExaminationSummary(student.id),
    [student.id, liveTick]
  );

  const isUr = formLang === 'ur';
  const classHex = getClassHexColor(draft.classId);
  const bannerText = classHex.toUpperCase() === '#FFC000' ? '#0F172A' : '#FFFFFF';
  const clsMeta = getClassMetaByIdOrName(draft.classId);
  const classDisplay = isUr
    ? clsMeta.urduName
    : getAdmissionClassDisplayName(draft.classId || draft.className);
  const photo = (draft.photoUrl || draft.avatarUrl || '').trim();
  const logoSrc = getOfficialSchoolLogoSrc(classHex) || OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH;
  const cnicDigits = extract13DigitBoxes(draft.fatherCnic);
  const p = draft.profileData || {};
  const u = draft.urduData || {};

  // Build subject rows matching STUDENT_PROFILE_f1e2fcfe.pdf:
  // Always display English, Maths, Urdu in that exact order, plus any additional recorded subjects
  const subjectRows = useMemo(() => {
    const canonicalPdfSubjects: Array<{ label: string; aliases: string[] }> = [
      { label: 'English', aliases: ['english', 'انگریزی'] },
      { label: 'Maths', aliases: ['maths', 'math', 'mathematics', 'ریاضی'] },
      { label: 'Urdu', aliases: ['urdu', 'اردو'] },
    ];

    const findTermMark = (
      semesterSubjects: Array<{ subjectName: string; obtainedMarks: number; totalMarks: number }> | undefined,
      aliases: string[]
    ) => {
      if (!semesterSubjects) return null;
      return (
        semesterSubjects.find((s) =>
          aliases.some(
            (a) =>
              s.subjectName.toLowerCase() === a.toLowerCase() ||
              s.subjectName.toLowerCase().includes(a.toLowerCase())
          )
        ) || null
      );
    };

    const matched = new Set<string>();
    const rows: Array<{
      label: string;
      term1: string;
      term2: string;
      term3: string;
      autoCombined: string;
    }> = [];

    for (const item of canonicalPdfSubjects) {
      const s1 = findTermMark(examSummary.semester1?.subjects, item.aliases);
      const s2 = findTermMark(examSummary.semester2?.subjects, item.aliases);
      if (s1) matched.add(s1.subjectName.toLowerCase());
      if (s2) matched.add(s2.subjectName.toLowerCase());
      const autoCombined =
        s1 && s2
          ? `${s1.obtainedMarks + s2.obtainedMarks} / ${s1.totalMarks + s2.totalMarks}`
          : '';
      const customTerm3 = draft.profileData?.thirdTermMarks?.[item.label] || '';
      rows.push({
        label: item.label,
        term1: s1 ? `${s1.obtainedMarks} / ${s1.totalMarks}` : '',
        term2: s2 ? `${s1 ? '' : ''}${s2.obtainedMarks} / ${s2.totalMarks}` : '',
        term3: customTerm3 || autoCombined,
        autoCombined,
      });
    }

    const extraNames = new Set<string>();
    examSummary.semester1?.subjects.forEach((s) => {
      if (!matched.has(s.subjectName.toLowerCase())) extraNames.add(s.subjectName);
    });
    examSummary.semester2?.subjects.forEach((s) => {
      if (!matched.has(s.subjectName.toLowerCase())) extraNames.add(s.subjectName);
    });

    Array.from(extraNames).forEach((subName) => {
      const s1 = examSummary.semester1?.subjects.find(
        (s) => s.subjectName.toLowerCase() === subName.toLowerCase()
      );
      const s2 = examSummary.semester2?.subjects.find(
        (s) => s.subjectName.toLowerCase() === subName.toLowerCase()
      );
      const autoCombined =
        s1 && s2
          ? `${s1.obtainedMarks + s2.obtainedMarks} / ${s1.totalMarks + s2.totalMarks}`
          : '';
      const customTerm3 = draft.profileData?.thirdTermMarks?.[subName] || '';
      rows.push({
        label: subName,
        term1: s1 ? `${s1.obtainedMarks} / ${s1.totalMarks}` : '',
        term2: s2 ? `${s2.obtainedMarks} / ${s2.totalMarks}` : '',
        term3: customTerm3 || autoCombined,
        autoCombined,
      });
    });

    return rows;
  }, [examSummary, draft.profileData?.thirdTermMarks]);

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    setStatusMessage({ type, text });
    if (type !== 'error') {
      window.setTimeout(() => {
        setStatusMessage((prev) => (prev?.text === text ? null : prev));
      }, 4500);
    }
  };

  const handleSave = () => {
    if (!draft.name.trim() || !draft.fatherName.trim()) {
      showToast('error', 'Student Name and Father Name are required.');
      return;
    }

    const updatedClsMeta = getClassMetaByIdOrName(draft.classId);
    const changedFields = diffStudentChangedFields(student, draft);
    const revisionEntry: FormRevisionEntry = {
      id: `rev-${Date.now()}`,
      formType: 'student_profile',
      timestamp: new Date().toISOString(),
      summary:
        changedFields.length > 0
          ? `Updated Student Profile (${changedFields.slice(0, 4).join(', ')}${changedFields.length > 4 ? ` +${changedFields.length - 4} more` : ''})`
          : 'Saved Student Profile verification',
      changedFields,
    };

    const finalRecord: Student = {
      ...student,
      ...draft,
      // Strictly protect permanent Student ID
      id: student.id,
      className: updatedClsMeta.displayName,
      contactNo: draft.fatherMobile || draft.contactNo || '',
      mobileNo: draft.fatherMobile || draft.mobileNo || '',
      profileData: {
        ...(draft.profileData || {}),
        updatedAt: revisionEntry.timestamp,
      },
      revisionHistory: [revisionEntry, ...(student.revisionHistory || [])].slice(0, 40),
    };

    StorageService.saveStudent(finalRecord);
    setDraft(structuredClone(finalRecord));
    setIsEditing(false);
    onStudentSaved(finalRecord);
    showToast(
      'success',
      `Student Profile saved & synchronized with Centralized Student Database.`
    );
  };

  const handleCancel = () => {
    setDraft(structuredClone(student));
    setIsEditing(false);
    setStatusMessage(null);
  };

  const handleRequestSuggestion = async () => {
    setTranslateLoading(true);
    setTranslateInfo(null);
    const result = await TranslationService.suggestTranslation({
      text: translateSource,
      source: translateDirection === 'ur_to_en' ? 'ur' : 'en',
      target: translateDirection === 'ur_to_en' ? 'en' : 'ur',
    });
    setTranslateLoading(false);
    if (result.ok) {
      setTranslateSuggestion(result.translatedText);
      setTranslateInfo('Suggestion ready. Review or edit, then click Apply.');
    } else {
      setTranslateInfo(
        result.message ||
          'Enter or edit remarks manually below before applying.'
      );
    }
  };

  const handleApplySuggestion = () => {
    const val = translateSuggestion.trim();
    if (!val) return;
    setDraft((prev) => ({
      ...prev,
      profileData: {
        ...(prev.profileData || {}),
        ...(translateTargetField === 'teacherRemarks'
          ? translateDirection === 'en_to_ur'
            ? { teacherRemarksUr: val }
            : { teacherRemarks: val }
          : translateDirection === 'en_to_ur'
            ? { additionalNotesUr: val }
            : { additionalNotes: val }),
      },
    }));
    showToast('success', 'Applied approved translation. Click Save Changes to persist.');
  };

  const handlePrintPreview = () => {
    const html = renderOfficialStudentProfileHtml(draft, formLang, attendanceSummary, examSummary);
    printHtmlDocument(
      `Student Profile — ${draft.name} (${draft.admissionNo})`,
      html,
      'portrait',
      false,
      'Admission/Admission Documents/PDF Records'
    );
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const html = renderOfficialStudentProfileHtml(draft, formLang, attendanceSummary, examSummary);
      await exportVisualHtmlToPdf(`Student_Profile_${draft.admissionNo}_${draft.name}`, html, {
        orientation: 'portrait',
        includeHeader: false,
        subFolder: 'Admission/Admission Documents/PDF Records',
        moduleName: 'Admission',
      });
      showToast('success', `Exported Student Profile PDF for ${draft.name}.`);
    } catch {
      showToast('error', 'PDF export failed. Please try Print Preview instead.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJpg = async () => {
    setIsExporting(true);
    try {
      const html = renderOfficialStudentProfileHtml(draft, formLang, attendanceSummary, examSummary);
      await exportVisualHtmlToJpg(`Student_Profile_${draft.admissionNo}_${draft.name}`, html, {
        orientation: 'portrait',
        includeHeader: false,
        subFolder: 'Admission/Admission Documents/Images',
        moduleName: 'Admission',
      });
      showToast('success', `Exported Student Profile JPG for ${draft.name}.`);
    } catch {
      showToast('error', 'JPG export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const profileRevisions = (draft.revisionHistory || []).filter(
    (r) => r.formType === 'student_profile'
  );

  const render571GroupedCnicBoxes = () => {
    const renderSegment = (slice: string[]) =>
      slice.map((d, idx) => (
        <span
          key={idx}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '16px',
            height: '20px',
            borderTop: `1.5px solid ${classHex}`,
            borderBottom: `1.5px solid ${classHex}`,
            borderRight: `1.5px solid ${classHex}`,
            borderLeft: idx === 0 ? `1.5px solid ${classHex}` : 'none',
            fontFamily: "'Courier New', monospace",
            fontSize: '11px',
            fontWeight: 900,
            color: '#0F172A',
            backgroundColor: '#FFFFFF',
          }}
        >
          {d}
        </span>
      ));

    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', direction: 'ltr', gap: '5px' }}>
        <span style={{ display: 'inline-flex' }}>{renderSegment(cnicDigits.slice(0, 5))}</span>
        <span style={{ display: 'inline-flex' }}>{renderSegment(cnicDigits.slice(5, 12))}</span>
        <span style={{ display: 'inline-flex' }}>{renderSegment(cnicDigits.slice(12, 13))}</span>
      </span>
    );
  };

  return (
    <div className="space-y-3 w-full max-w-full">
      {/* Header Bar with Language Switch & Live Class Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            style={{ backgroundColor: classHex, color: bannerText }}
            className="px-2.5 py-1 rounded-lg text-[11px] font-black shrink-0"
          >
            {getAdmissionClassDisplayName(draft.classId)}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
              Official STUDENT PROFILE — {draft.name}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              Live Sync: Attendance + Semester 1 &amp; 2 Exams • Permanent ID: {draft.id}
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label="Student Profile Language Toggle"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0"
        >
          <button
            type="button"
            onClick={() => setFormLang('en')}
            className={`h-8 px-3 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1 ${
              formLang === 'en'
                ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
            }`}
          >
            <Languages size={13} />
            <span>English</span>
          </button>
          <button
            type="button"
            onClick={() => setFormLang('ur')}
            className={`h-8 px-3 rounded-lg text-sm font-bold font-urdu transition-all cursor-pointer flex items-center gap-1 ${
              formLang === 'ur'
                ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
            }`}
            dir="rtl"
            lang="ur"
          >
            <span>اردو</span>
          </button>
        </div>
      </div>

      {/* Exact Four Equal-Size Action Buttons (Global Button Design System) */}
      <div
        role="toolbar"
        aria-label="Student Profile actions"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full"
      >
        <button
          type="button"
          onClick={handlePrintPreview}
          data-preserve-dark-text="true"
          className="gps-btn gps-btn-sm w-full h-10 bg-[#FACC15] hover:bg-[#EAB308] text-slate-950 shadow-sm border-[#CA8A04]/30"
        >
          <Printer size={15} />
          <span>Print Preview</span>
        </button>

        <button
          type="button"
          disabled={isExporting}
          onClick={handleExportPdf}
          className="gps-btn gps-btn-sm w-full h-10 bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-sm border-[#BE123C]/30"
        >
          <FileText size={15} />
          <span>PDF Export</span>
        </button>

        <button
          type="button"
          disabled={isExporting}
          onClick={handleExportJpg}
          className="gps-btn gps-btn-sm w-full h-10 bg-[#16A34A] hover:bg-[#15803D] text-white shadow-sm border-[#15803D]/30"
        >
          <ImageIcon size={15} />
          <span>JPG Export</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (isEditing) {
              handleCancel();
            } else {
              setIsEditing(true);
            }
          }}
          className={`gps-btn gps-btn-sm w-full h-10 shadow-sm ${
            isEditing
              ? 'bg-slate-800 hover:bg-slate-900 text-white border-slate-700'
              : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white border-[#1D4ED8]/30'
          }`}
        >
          <Edit3 size={15} />
          <span>{isEditing ? 'Editing...' : 'Edit'}</span>
        </button>
      </div>

      {/* PART A: Gallery & Camera Photo Upload Controls for STUDENT PROFILE */}
      <StudentFormPhotoControls
        student={student}
        draftPhotoUrl={photo}
        classHex={classHex}
        formLabel="STUDENT PROFILE"
        onPhotoPreviewChange={(nextUrl) =>
          setDraft((prev) => ({ ...prev, photoUrl: nextUrl, avatarUrl: nextUrl }))
        }
        onPhotoPersisted={(updatedStudent, msg) => {
          setDraft((prev) => ({
            ...prev,
            photoUrl: updatedStudent.photoUrl,
            avatarUrl: updatedStudent.avatarUrl,
          }));
          onStudentSaved(updatedStudent);
          showToast('success', msg);
        }}
      />

      {/* Toast Notice */}
      {statusMessage && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
              : statusMessage.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                : 'bg-blue-50 text-blue-900 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={15} className="shrink-0" />
            ) : (
              <AlertCircle size={15} className="shrink-0" />
            )}
            <span className="break-words">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss"
            className="p-0.5 opacity-70 hover:opacity-100 shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Edit Mode Control Bar */}
      {isEditing && (
        <div className="p-3 rounded-2xl bg-blue-50/90 dark:bg-slate-900 border border-blue-200 dark:border-blue-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Edit Mode Active — Personal, Family &amp; 3rd Term fields are editable. Changing Class updates the profile color live.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTranslateAssist((v) => !v)}
              className={`gps-btn gps-btn-sm h-8 text-[11px] ${
                showTranslateAssist
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
              }`}
            >
              <Sparkles size={13} />
              <span>Translate Remarks</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="gps-btn gps-btn-sm h-9 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              <Save size={14} />
              <span>Save Profile Changes</span>
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="gps-btn gps-btn-sm h-9 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
            >
              <X size={14} />
              <span>Cancel</span>
            </button>
          </div>

          {showTranslateAssist && (
            <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-900 dark:text-slate-100">
                  Bilingual Translation Assistant (Teacher Remarks / Notes)
                </span>
                {translateStatus && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Built-in Dictionary Ready (No API Key Required)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={translateTargetField}
                  onChange={(e) => setTranslateTargetField(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-bold"
                >
                  <option value="teacherRemarks">Teacher Remarks</option>
                  <option value="additionalNotes">Additional Notes</option>
                </select>
                <select
                  value={translateDirection}
                  onChange={(e) => setTranslateDirection(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-bold"
                >
                  <option value="en_to_ur">English → Urdu (اردو)</option>
                  <option value="ur_to_en">Urdu (اردو) → English</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={translateSource}
                  onChange={(e) => setTranslateSource(e.target.value)}
                  placeholder="Source text..."
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                />
                <input
                  type="text"
                  value={translateSuggestion}
                  onChange={(e) => setTranslateSuggestion(e.target.value)}
                  dir={translateDirection === 'en_to_ur' ? 'rtl' : 'ltr'}
                  placeholder="Editable suggestion..."
                  className={`px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs ${
                    translateDirection === 'en_to_ur' ? 'font-urdu text-sm' : ''
                  }`}
                />
              </div>
              {translateInfo && (
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  {translateInfo}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={translateLoading}
                  onClick={handleRequestSuggestion}
                  className="gps-btn gps-btn-sm h-8 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Sparkles size={13} />
                  <span>{translateLoading ? 'Requesting...' : 'Get Suggestion'}</span>
                </button>
                <button
                  type="button"
                  disabled={!translateSuggestion.trim()}
                  onClick={handleApplySuggestion}
                  className="gps-btn gps-btn-sm h-8 bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-45"
                >
                  <Check size={13} />
                  <span>Apply Approved Text</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
       * OFFICIAL A4 STUDENT PROFILE MATCHING STUDENT_PROFILE_f1e2fcfe.pdf INSIDE FIT-TO-WIDTH VIEWPORT
       * ==================================================================== */}
      <FitToWidthDocumentFrame
        documentWidthPx={780}
        zoomLabel={`STUDENT PROFILE (${isUr ? 'اردو' : 'English'}) • ${getAdmissionClassDisplayName(draft.classId)} Color Theme`}
      >
        <div
          data-preserve-light="true"
          style={{
            backgroundColor: '#FFFFFF',
            padding: '10px',
            fontFamily: "'Plus Jakarta Sans', 'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', Arial, sans-serif",
            color: '#0F172A',
          }}
        >
          {/* Outer Thick & Inner Thin Double Rounded Border matching STUDENT_PROFILE_f1e2fcfe.pdf */}
          <div
            style={{
              border: `5px solid ${classHex}`,
              borderRadius: '26px',
              padding: '4px',
              backgroundColor: '#FFFFFF',
            }}
          >
            <div
              style={{
                border: `1.5px solid ${classHex}`,
                borderRadius: '20px',
                padding: '16px 20px 14px 20px',
                backgroundColor: '#FFFFFF',
              }}
            >
              {/* TOP BANNER: Original Uploaded School Logo (Left, opposite side of photo) + Solid Rounded Student Profile Banner */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  marginBottom: '12px',
                }}
              >
                <div
                  style={{
                    width: '80px',
                    height: '80px',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={logoSrc}
                    alt="Govt. Primary School Chambai Kohat Official Logo"
                    style={{
                      width: '78px',
                      height: '78px',
                      objectFit: 'contain',
                      display: 'block',
                    }}
                  />
                </div>

                <div
                  style={{
                    flex: 1,
                    backgroundColor: classHex,
                    color: bannerText,
                    borderRadius: '14px',
                    padding: '13px 18px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      fontSize: '32px',
                      fontWeight: 900,
                      letterSpacing: '0.01em',
                      lineHeight: 1.1,
                    }}
                  >
                    Student Profile
                  </div>
                </div>
              </div>

              {/* UPPER PERSONAL FIELDS (Rows 1–4) ON LEFT + GRADUATE STUDENT PHOTO BOX ON RIGHT */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch', marginBottom: '7px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  {/* Row 1: Name. _______________ + graduate student icon */}
                  <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: classHex, fontWeight: 800, fontSize: '13px', whiteSpace: 'nowrap' }}>
                        Name.
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={isUr ? u.nameUr ?? '' : draft.name}
                          placeholder={isUr ? draft.name : 'Student full name'}
                          onChange={(e) =>
                            isUr
                              ? setDraft((prev) => ({
                                  ...prev,
                                  urduData: { ...(prev.urduData || {}), nameUr: e.target.value },
                                }))
                              : setDraft((prev) => ({ ...prev, name: e.target.value }))
                          }
                          dir={isUr ? 'rtl' : 'ltr'}
                          className={isUr ? 'font-urdu' : ''}
                          style={{
                            flex: 1,
                            borderBottom: `1.5px solid ${classHex}`,
                            color: '#0F172A',
                            fontWeight: 900,
                            fontSize: isUr ? '16px' : '13.5px',
                            backgroundColor: '#F8FAFC',
                            padding: '0 4px',
                            outline: 'none',
                          }}
                        />
                      ) : (
                        <span
                          dir={isUr ? 'rtl' : 'ltr'}
                          className={isUr ? 'font-urdu' : ''}
                          style={{
                            flex: 1,
                            borderBottom: `1.5px solid ${classHex}`,
                            padding: '0 6px 1px 6px',
                            color: '#0F172A',
                            fontWeight: 900,
                            fontSize: isUr ? '16px' : '14px',
                          }}
                        >
                          {(isUr ? u.nameUr || draft.name : draft.name) || '\u00A0'}
                        </span>
                      )}
                      <FieldIconSvg icon="student" color={classHex} />
                    </div>
                  </DoubleBorderBox>

                  {/* Row 2: Father's Name. _______________ + father icon */}
                  <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: classHex, fontWeight: 800, fontSize: '13px', whiteSpace: 'nowrap' }}>
                        Father&apos;s Name.
                      </span>
                      {isEditing ? (
                        <input
                          type="text"
                          value={isUr ? u.fatherNameUr ?? '' : draft.fatherName}
                          placeholder={isUr ? draft.fatherName : "Father's full name"}
                          onChange={(e) =>
                            isUr
                              ? setDraft((prev) => ({
                                  ...prev,
                                  urduData: { ...(prev.urduData || {}), fatherNameUr: e.target.value },
                                }))
                              : setDraft((prev) => ({ ...prev, fatherName: e.target.value }))
                          }
                          dir={isUr ? 'rtl' : 'ltr'}
                          className={isUr ? 'font-urdu' : ''}
                          style={{
                            flex: 1,
                            borderBottom: `1.5px solid ${classHex}`,
                            color: '#0F172A',
                            fontWeight: 800,
                            fontSize: isUr ? '16px' : '13px',
                            backgroundColor: '#F8FAFC',
                            padding: '0 4px',
                            outline: 'none',
                          }}
                        />
                      ) : (
                        <span
                          dir={isUr ? 'rtl' : 'ltr'}
                          className={isUr ? 'font-urdu' : ''}
                          style={{
                            flex: 1,
                            borderBottom: `1.5px solid ${classHex}`,
                            padding: '0 6px 1px 6px',
                            color: '#0F172A',
                            fontWeight: 800,
                            fontSize: isUr ? '16px' : '13.5px',
                          }}
                        >
                          {(isUr ? u.fatherNameUr || draft.fatherName : draft.fatherName) || '\u00A0'}
                        </span>
                      )}
                      <FieldIconSvg icon="father" color={classHex} />
                    </div>
                  </DoubleBorderBox>

                  {/* Row 3: DoB. ___________ + calendar icon | Class. ___________ + mortarboard cap icon */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: '8px' }}>
                    <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 9px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                          DoB.
                        </span>
                        {isEditing ? (
                          <FormattedDateInput
                            value={draft.dob || ''}
                            onChange={(iso) => setDraft((prev) => ({ ...prev, dob: iso }))}
                            className="flex-1 border-b border-slate-400 bg-slate-50 px-1.5 py-0.5 text-[11.5px] font-extrabold font-mono text-slate-900"
                          />
                        ) : (
                          <span
                            style={{
                              flex: 1,
                              borderBottom: `1.5px solid ${classHex}`,
                              padding: '0 4px 1px 4px',
                              color: '#0F172A',
                              fontWeight: 800,
                              fontSize: '12.5px',
                              fontFamily: "'Courier New', monospace",
                              textAlign: 'center',
                            }}
                          >
                            {formatDateDDMMYYYY(draft.dob) || '\u00A0'}
                          </span>
                        )}
                        <FieldIconSvg icon="calendar" color={classHex} />
                      </div>
                    </DoubleBorderBox>

                    <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 9px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                          Class.
                        </span>
                        {isEditing ? (
                          <select
                            value={draft.classId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              const nextMeta = getClassMetaByIdOrName(nextId);
                              setDraft((prev) => ({
                                ...prev,
                                classId: nextId,
                                className: nextMeta.displayName,
                              }));
                            }}
                            style={{
                              flex: 1,
                              borderBottom: `1.5px solid ${classHex}`,
                              color: '#0F172A',
                              fontWeight: 900,
                              fontSize: '12px',
                              backgroundColor: '#F8FAFC',
                              outline: 'none',
                            }}
                          >
                            {ADMISSION_CLASS_OPTIONS.map((cls) => (
                              <option key={cls.id} value={cls.id}>
                                {cls.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            style={{
                              flex: 1,
                              borderBottom: `1.5px solid ${classHex}`,
                              padding: '0 4px 1px 4px',
                              color: '#0F172A',
                              fontWeight: 900,
                              fontSize: '12.5px',
                              textAlign: 'center',
                            }}
                          >
                            {classDisplay}
                          </span>
                        )}
                        <FieldIconSvg icon="cap" color={classHex} />
                      </div>
                    </DoubleBorderBox>
                  </div>

                  {/* Row 4: Adm No. ___________ | Adm Date. ___________ + calendar icon */}
                  <div style={{ display: 'grid', gridTemplateColumns: '0.9fr 1.1fr', gap: '8px' }}>
                    <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 9px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                          Adm No.
                        </span>
                        <span
                          style={{
                            flex: 1,
                            borderBottom: `1.5px solid ${classHex}`,
                            padding: '0 4px 1px 4px',
                            color: '#0F172A',
                            fontWeight: 900,
                            fontSize: '13px',
                            fontFamily: "'Courier New', monospace",
                            textAlign: 'center',
                          }}
                        >
                          {draft.admissionNo}
                        </span>
                      </div>
                    </DoubleBorderBox>

                    <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 9px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                          Adm Date.
                        </span>
                        {isEditing ? (
                          <FormattedDateInput
                            value={draft.admissionDate || ''}
                            onChange={(iso) => setDraft((prev) => ({ ...prev, admissionDate: iso }))}
                            className="flex-1 border-b border-slate-400 bg-slate-50 px-1.5 py-0.5 text-[11.5px] font-extrabold font-mono text-slate-900"
                          />
                        ) : (
                          <span
                            style={{
                              flex: 1,
                              borderBottom: `1.5px solid ${classHex}`,
                              padding: '0 4px 1px 4px',
                              color: '#0F172A',
                              fontWeight: 800,
                              fontSize: '12px',
                              fontFamily: "'Courier New', monospace",
                              textAlign: 'center',
                            }}
                          >
                            {formatDateDDMMYYYY(draft.admissionDate) || '\u00A0'}
                          </span>
                        )}
                        <FieldIconSvg icon="calendar" color={classHex} />
                      </div>
                    </DoubleBorderBox>
                  </div>
                </div>

                {/* Right: Double-Bordered Student Photo Frame matching STUDENT_PROFILE_f1e2fcfe.pdf */}
                <DoubleBorderBox
                  classHex={classHex}
                  outerStyle={{ width: '170px', flexShrink: 0, display: 'flex' }}
                  innerStyle={{
                    padding: '4px',
                    width: '100%',
                    height: '178px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                >
                  {photo ? (
                    <img
                      src={photo}
                      alt={draft.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        borderRadius: '4px',
                      }}
                    />
                  ) : (
                    <StudentProfileGraduatePlaceholderSvg accentHex={classHex} />
                  )}
                </DoubleBorderBox>
              </div>

              {/* Row 5: Mother Tongue. _______________ | Father Profession. _______________ */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '7px' }}>
                <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                      Mother Tongue.
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={isUr ? u.motherTongueUr ?? p.motherTongue ?? '' : p.motherTongue ?? ''}
                        onChange={(e) =>
                          isUr
                            ? setDraft((prev) => ({
                                ...prev,
                                urduData: { ...(prev.urduData || {}), motherTongueUr: e.target.value },
                              }))
                            : setDraft((prev) => ({
                                ...prev,
                                profileData: { ...(prev.profileData || {}), motherTongue: e.target.value },
                              }))
                        }
                        placeholder="Pashto / Urdu / Hindko"
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          color: '#0F172A',
                          fontWeight: 800,
                          fontSize: '13px',
                          backgroundColor: '#F8FAFC',
                          padding: '0 4px',
                          outline: 'none',
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          padding: '0 6px 1px 6px',
                          color: '#0F172A',
                          fontWeight: 800,
                          fontSize: '13px',
                        }}
                      >
                        {(isUr ? u.motherTongueUr || p.motherTongue : p.motherTongue) || '\u00A0'}
                      </span>
                    )}
                  </div>
                </DoubleBorderBox>

                <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                      Father Profession.
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={isUr ? u.fatherJobUr ?? draft.fatherJob ?? '' : draft.fatherJob ?? ''}
                        onChange={(e) =>
                          isUr
                            ? setDraft((prev) => ({
                                ...prev,
                                urduData: { ...(prev.urduData || {}), fatherJobUr: e.target.value },
                              }))
                            : setDraft((prev) => ({ ...prev, fatherJob: e.target.value }))
                        }
                        placeholder="Occupation"
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          color: '#0F172A',
                          fontWeight: 800,
                          fontSize: '13px',
                          backgroundColor: '#F8FAFC',
                          padding: '0 4px',
                          outline: 'none',
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          padding: '0 6px 1px 6px',
                          color: '#0F172A',
                          fontWeight: 800,
                          fontSize: '13px',
                        }}
                      >
                        {(isUr ? u.fatherJobUr || draft.fatherJob : draft.fatherJob) || '\u00A0'}
                      </span>
                    )}
                  </div>
                </DoubleBorderBox>
              </div>

              {/* Row 6: Father CNIC No. (5 - 7 - 1 Grouped 13 Boxes) | Mobile #. _______________ + phone icon */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.28fr 0.72fr', gap: '8px', marginBottom: '10px' }}>
                <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '5px 8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ color: classHex, fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' }}>
                      Father CNIC No.
                    </span>
                    {isEditing ? (
                      <input
                        type="text"
                        maxLength={15}
                        value={draft.fatherCnic || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, fatherCnic: formatPakistanCnic(e.target.value) }))
                        }
                        placeholder="00000-0000000-0"
                        style={{
                          width: '215px',
                          border: `1.5px solid ${classHex}`,
                          borderRadius: '5px',
                          fontFamily: "'Courier New', monospace",
                          fontSize: '12px',
                          fontWeight: 800,
                          color: '#0F172A',
                          backgroundColor: '#F8FAFC',
                          padding: '1px 6px',
                        }}
                      />
                    ) : (
                      render571GroupedCnicBoxes()
                    )}
                  </div>
                </DoubleBorderBox>

                <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 9px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: classHex, fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                      Mobile #.
                    </span>
                    {isEditing ? (
                      <input
                        type="tel"
                        maxLength={12}
                        value={draft.fatherMobile || draft.contactNo || draft.mobileNo || ''}
                        onChange={(e) => {
                          const fmt = formatPakistanMobile(e.target.value);
                          setDraft((prev) => ({ ...prev, fatherMobile: fmt, contactNo: fmt, mobileNo: fmt }));
                        }}
                        placeholder="03XX-XXXXXXX"
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          fontFamily: "'Courier New', monospace",
                          fontWeight: 800,
                          fontSize: '12px',
                          color: '#0F172A',
                          backgroundColor: '#F8FAFC',
                          padding: '0 4px',
                          outline: 'none',
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          flex: 1,
                          borderBottom: `1.5px solid ${classHex}`,
                          padding: '0 4px 1px 4px',
                          color: '#0F172A',
                          fontWeight: 800,
                          fontSize: '12.5px',
                          fontFamily: "'Courier New', monospace",
                          textAlign: 'center',
                        }}
                      >
                        {draft.fatherMobile || draft.contactNo || draft.mobileNo || '\u00A0'}
                      </span>
                    )}
                    <FieldIconSvg icon="phone" color={classHex} />
                  </div>
                </DoubleBorderBox>
              </div>

              {/* ====================================================================
               * OUTER DOUBLE-BORDERED LOWER CONTAINER ENCLOSING STUDENT PROGRESS REPORT & ATTENDANCE REPORT
               * (Exact match to STUDENT_PROFILE_f1e2fcfe.pdf)
               * ==================================================================== */}
              <div
                style={{
                  border: `2px solid ${classHex}`,
                  borderRadius: '16px',
                  padding: '3px',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <div
                  style={{
                    border: `1px solid ${classHex}`,
                    borderRadius: '13px',
                    padding: '10px',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  {/* STUDENT PROGRESS REPORT BANNER */}
                  <div
                    style={{
                      backgroundColor: classHex,
                      color: bannerText,
                      borderRadius: '11px',
                      padding: '7px 14px',
                      textAlign: 'center',
                      fontSize: '24px',
                      fontWeight: 900,
                      marginBottom: '9px',
                      letterSpacing: '0.01em',
                    }}
                  >
                    Student Progress Report
                  </div>

                  {/* 4 Solid Rounded Header Pills: Subject | 1st Term | 2nd Term | 3rd Term */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.05fr 1fr 1fr 1fr',
                      gap: '8px',
                      marginBottom: '7px',
                    }}
                  >
                    <div
                      style={{
                        backgroundColor: classHex,
                        color: bannerText,
                        borderRadius: '9px',
                        padding: '7px 10px',
                        textAlign: 'center',
                        fontSize: '15.5px',
                        fontWeight: 900,
                      }}
                    >
                      Subject
                    </div>
                    <div
                      style={{
                        backgroundColor: classHex,
                        color: bannerText,
                        borderRadius: '9px',
                        padding: '7px 10px',
                        textAlign: 'center',
                        fontSize: '15.5px',
                        fontWeight: 900,
                      }}
                    >
                      1st Term
                    </div>
                    <div
                      style={{
                        backgroundColor: classHex,
                        color: bannerText,
                        borderRadius: '9px',
                        padding: '7px 10px',
                        textAlign: 'center',
                        fontSize: '15.5px',
                        fontWeight: 900,
                      }}
                    >
                      2nd Term
                    </div>
                    <div
                      style={{
                        backgroundColor: classHex,
                        color: bannerText,
                        borderRadius: '9px',
                        padding: '7px 10px',
                        textAlign: 'center',
                        fontSize: '15.5px',
                        fontWeight: 900,
                      }}
                    >
                      3rd Term
                    </div>
                  </div>

                  {/* Subject Rows: English, Maths, Urdu (+ any additional recorded subjects) */}
                  {subjectRows.map((row) => (
                    <div
                      key={row.label}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.05fr 1fr 1fr 1fr',
                        gap: '8px',
                        marginBottom: '7px',
                      }}
                    >
                      <DoubleBorderBox
                        classHex={classHex}
                        innerStyle={{ padding: '7px 12px', display: 'flex', alignItems: 'center' }}
                      >
                        <div style={{ fontSize: '15px', fontWeight: 900, color: classHex }}>{row.label}</div>
                      </DoubleBorderBox>

                      <DoubleBorderBox
                        classHex={classHex}
                        innerStyle={{
                          padding: '7px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: 900,
                            color: '#0F172A',
                            fontFamily: "'Courier New', monospace",
                            minHeight: '19px',
                          }}
                        >
                          {row.term1}
                        </div>
                      </DoubleBorderBox>

                      <DoubleBorderBox
                        classHex={classHex}
                        innerStyle={{
                          padding: '7px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '13.5px',
                            fontWeight: 900,
                            color: '#0F172A',
                            fontFamily: "'Courier New', monospace",
                            minHeight: '19px',
                          }}
                        >
                          {row.term2}
                        </div>
                      </DoubleBorderBox>

                      <DoubleBorderBox
                        classHex={classHex}
                        innerStyle={{
                          padding: '7px 10px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            value={draft.profileData?.thirdTermMarks?.[row.label] ?? row.autoCombined}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                profileData: {
                                  ...(prev.profileData || {}),
                                  thirdTermMarks: {
                                    ...(prev.profileData?.thirdTermMarks || {}),
                                    [row.label]: e.target.value,
                                  },
                                },
                              }))
                            }
                            placeholder={row.autoCombined || 'Marks'}
                            style={{
                              width: '100%',
                              textAlign: 'center',
                              fontSize: '13px',
                              fontWeight: 900,
                              color: '#0F172A',
                              fontFamily: "'Courier New', monospace",
                              backgroundColor: '#F8FAFC',
                              outline: 'none',
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              fontSize: '13.5px',
                              fontWeight: 900,
                              color: '#0F172A',
                              fontFamily: "'Courier New', monospace",
                              minHeight: '19px',
                            }}
                          >
                            {row.term3}
                          </div>
                        )}
                      </DoubleBorderBox>
                    </div>
                  ))}

                  {/* ATTENDANCE REPORT BANNER */}
                  <div
                    style={{
                      backgroundColor: classHex,
                      color: bannerText,
                      borderRadius: '11px',
                      padding: '7px 14px',
                      textAlign: 'center',
                      fontSize: '24px',
                      fontWeight: 900,
                      margin: '10px 0 9px 0',
                      letterSpacing: '0.01em',
                    }}
                  >
                    Attendance Report
                  </div>

                  {/* Bottom 2-Column Split: Attendance Rows (Left) + Overall Grade Box (Right) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.28fr 0.72fr', gap: '8px', alignItems: 'stretch' }}>
                    {/* Left Column: Days of School, Days Attended (corrected spelling per Part C), Days Absent */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: '8px', flex: 1 }}>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{ padding: '10px 12px', height: '100%', display: 'flex', alignItems: 'center' }}
                        >
                          <div style={{ fontSize: '15.5px', fontWeight: 900, color: classHex }}>Days of School</div>
                        </DoubleBorderBox>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{
                            padding: '10px 12px',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '16px',
                              fontWeight: 900,
                              color: '#0F172A',
                              fontFamily: "'Courier New', monospace",
                            }}
                          >
                            {attendanceSummary.hasRecords ? attendanceSummary.totalSchoolDays : ''}
                          </div>
                        </DoubleBorderBox>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: '8px', flex: 1 }}>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{ padding: '10px 12px', height: '100%', display: 'flex', alignItems: 'center' }}
                        >
                          <div style={{ fontSize: '15.5px', fontWeight: 900, color: classHex }}>Days Attended</div>
                        </DoubleBorderBox>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{
                            padding: '10px 12px',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '16px',
                              fontWeight: 900,
                              color: '#0F172A',
                              fontFamily: "'Courier New', monospace",
                            }}
                          >
                            {attendanceSummary.hasRecords ? attendanceSummary.presentDays : ''}
                          </div>
                        </DoubleBorderBox>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: '8px', flex: 1 }}>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{ padding: '10px 12px', height: '100%', display: 'flex', alignItems: 'center' }}
                        >
                          <div style={{ fontSize: '15.5px', fontWeight: 900, color: classHex }}>Days Absent</div>
                        </DoubleBorderBox>
                        <DoubleBorderBox
                          classHex={classHex}
                          innerStyle={{
                            padding: '10px 12px',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '16px',
                              fontWeight: 900,
                              color: '#0F172A',
                              fontFamily: "'Courier New', monospace",
                            }}
                          >
                            {attendanceSummary.hasRecords ? attendanceSummary.absentDays : ''}
                          </div>
                        </DoubleBorderBox>
                      </div>
                    </div>

                    {/* Right Column: Overall Grade Double-Bordered Card with Position | Percentage Table & Grading Scale Legend */}
                    <DoubleBorderBox
                      classHex={classHex}
                      outerStyle={{ display: 'flex' }}
                      innerStyle={{ padding: '8px 10px', width: '100%' }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                        <div
                          style={{
                            textAlign: 'center',
                            fontSize: '18px',
                            fontWeight: 900,
                            color: classHex,
                            marginBottom: '4px',
                          }}
                        >
                          Overall Grade
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '6px' }}>
                          <thead>
                            <tr>
                              <th
                                style={{
                                  border: `1.5px solid ${classHex}`,
                                  padding: '3px 6px',
                                  fontSize: '12px',
                                  fontWeight: 900,
                                  color: classHex,
                                  textAlign: 'center',
                                  width: '50%',
                                }}
                              >
                                Position
                              </th>
                              <th
                                style={{
                                  border: `1.5px solid ${classHex}`,
                                  padding: '3px 6px',
                                  fontSize: '12px',
                                  fontWeight: 900,
                                  color: classHex,
                                  textAlign: 'center',
                                  width: '50%',
                                }}
                              >
                                Percentage
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td
                                style={{
                                  border: `1.5px solid ${classHex}`,
                                  padding: '12px 6px',
                                  fontSize: '13.5px',
                                  fontWeight: 900,
                                  color: '#0F172A',
                                  textAlign: 'center',
                                  height: '44px',
                                }}
                              >
                                {examSummary.overallPerformance
                                  ? `${examSummary.overallPerformance.positionLabel} (${examSummary.overallPerformance.grade})`
                                  : ''}
                              </td>
                              <td
                                style={{
                                  border: `1.5px solid ${classHex}`,
                                  padding: '12px 6px',
                                  fontSize: '14px',
                                  fontWeight: 900,
                                  color: '#0F172A',
                                  textAlign: 'center',
                                  fontFamily: "'Courier New', monospace",
                                  height: '44px',
                                }}
                              >
                                {examSummary.overallPerformance ? `${examSummary.overallPerformance.percentage}%` : ''}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                        <div
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            color: classHex,
                            lineHeight: 1.45,
                            textAlign: 'center',
                            fontFamily: "'Courier New', monospace",
                          }}
                        >
                          A+ 91 - 100 &nbsp; A 81 - 90 &nbsp; B 71 - 80
                          <br />
                          C &nbsp;61 - 70 &nbsp;&nbsp; D 51 - 60 &nbsp; E 41 - 50
                        </div>
                      </div>
                    </DoubleBorderBox>
                  </div>
                </div>
              </div>

              {/* Optional Editable Teacher Remarks & Additional Notes in Edit Mode */}
              {(isEditing || p.teacherRemarks || p.teacherRemarksUr || p.additionalNotes || p.additionalNotesUr) && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px', fontSize: '11px' }}>
                  <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                    <div style={{ color: classHex, fontWeight: 900, fontSize: '10.5px', marginBottom: '2px' }}>
                      {isUr ? 'استاد کے ریمارکس / Teacher Remarks' : 'Teacher Remarks'}
                    </div>
                    {isEditing ? (
                      <textarea
                        rows={2}
                        value={isUr ? p.teacherRemarksUr || '' : p.teacherRemarks || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            profileData: {
                              ...(prev.profileData || {}),
                              ...(isUr ? { teacherRemarksUr: e.target.value } : { teacherRemarks: e.target.value }),
                            },
                          }))
                        }
                        dir={isUr ? 'rtl' : 'ltr'}
                        placeholder={isUr ? 'استاد کے ریمارکس درج کریں...' : 'Enter teacher remarks...'}
                        className={isUr ? 'font-urdu' : ''}
                        style={{
                          width: '100%',
                          color: '#0F172A',
                          fontWeight: 600,
                          backgroundColor: '#F8FAFC',
                          padding: '3px 5px',
                          borderRadius: '6px',
                        }}
                      />
                    ) : (
                      <div
                        dir={isUr ? 'rtl' : 'ltr'}
                        className={isUr ? 'font-urdu' : ''}
                        style={{ color: '#0F172A', fontWeight: 600 }}
                      >
                        {(isUr ? p.teacherRemarksUr || p.teacherRemarks : p.teacherRemarks) || '—'}
                      </div>
                    )}
                  </DoubleBorderBox>

                  <DoubleBorderBox classHex={classHex} innerStyle={{ padding: '6px 10px' }}>
                    <div style={{ color: classHex, fontWeight: 900, fontSize: '10.5px', marginBottom: '2px' }}>
                      {isUr ? 'اضافی نوٹس / Additional Notes' : 'Additional Notes'}
                    </div>
                    {isEditing ? (
                      <textarea
                        rows={2}
                        value={isUr ? p.additionalNotesUr || '' : p.additionalNotes || ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            profileData: {
                              ...(prev.profileData || {}),
                              ...(isUr ? { additionalNotesUr: e.target.value } : { additionalNotes: e.target.value }),
                            },
                          }))
                        }
                        dir={isUr ? 'rtl' : 'ltr'}
                        placeholder={isUr ? 'اضافی نوٹس درج کریں...' : 'Additional notes...'}
                        className={isUr ? 'font-urdu' : ''}
                        style={{
                          width: '100%',
                          color: '#0F172A',
                          fontWeight: 600,
                          backgroundColor: '#F8FAFC',
                          padding: '3px 5px',
                          borderRadius: '6px',
                        }}
                      />
                    ) : (
                      <div
                        dir={isUr ? 'rtl' : 'ltr'}
                        className={isUr ? 'font-urdu' : ''}
                        style={{ color: '#0F172A', fontWeight: 600 }}
                      >
                        {(isUr ? p.additionalNotesUr || p.additionalNotes : p.additionalNotes) || '—'}
                      </div>
                    )}
                  </DoubleBorderBox>
                </div>
              )}
            </div>
          </div>
        </div>
      </FitToWidthDocumentFrame>

      {/* Authorized Navigation Shortcuts to Official Attendance & Exam Modules */}
      {onNavigate && (
        <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="text-[11px] font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <ExternalLink size={13} className="text-blue-600 dark:text-blue-400" />
            <span>Update Official Academic Registers (Changes Sync Automatically to Student Profile)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('student_attendance')}
              className="gps-btn gps-btn-sm h-9 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <CalendarCheck size={14} />
              <span>Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('other_exam_1')}
              className="gps-btn gps-btn-sm h-9 bg-blue-600 hover:bg-blue-700 text-white"
            >
              <BookOpen size={14} />
              <span>1st Semester</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('other_exam_2')}
              className="gps-btn gps-btn-sm h-9 bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <BookOpen size={14} />
              <span>2nd Semester</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('other_results')}
              className="gps-btn gps-btn-sm h-9 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <GraduationCap size={14} />
              <span>Report Card</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Revision History Log */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRevisionHistory((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-black text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <History size={14} className="text-purple-600 dark:text-purple-400" />
            <span>Student Profile Revision History ({profileRevisions.length})</span>
          </span>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {showRevisionHistory ? 'Hide' : 'Show'}
          </span>
        </button>
        {showRevisionHistory && (
          <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
            {profileRevisions.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400 py-1">
                No edits recorded on this Student Profile yet.
              </p>
            ) : (
              profileRevisions.map((rev) => (
                <div
                  key={rev.id}
                  className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                >
                  <span className="font-bold text-slate-800 dark:text-slate-100">{rev.summary}</span>
                  <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                    {DateFormatter.formatDateTime(rev.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
