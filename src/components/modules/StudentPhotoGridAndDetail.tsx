import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Printer,
  Share2,
  UserCheck,
  QrCode,
} from 'lucide-react';
import { ActiveScreen, Student } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  StudentClassSectionGroup,
  getAdmissionClassDisplayName,
  getEnrolmentTypeDisplayLabel,
  getEnrolmentTypeHex,
} from '../../utils/studentAgeAndFormat';
import {
  generateStudentQrDataUrl,
  renderStudentQrIdCardHtml,
} from '../../services/admissionTemplateService';
import {
  exportVisualHtmlToJpg,
  exportVisualHtmlToPdf,
  printHtmlDocument,
} from '../../services/printAndFileService';
import { StudentIdCard } from '../common/StudentIdCard';
import { StudentProfileFormView } from './StudentProfileFormView';

export interface StudentPhotoGridProps {
  students: Student[];
  sectionGroups?: StudentClassSectionGroup[];
  lang: 'en' | 'ur';
  selectedStudentId: string | null;
  onSelectStudent?: (student: Student) => void;
  onOpenStudentDetail: (student: Student, initialTab?: 'id_card' | 'profile') => void;
  onEditStudent?: (student: Student) => void;
  onDeleteStudent?: (student: Student) => void;
  onPhotoUpdated?: () => void;
}

const DefaultStudentAvatar: React.FC<{
  initials: string;
  accentHex: string;
  gender?: string;
}> = ({ initials, accentHex, gender }) => {
  const isFemale = gender === 'F' || gender === 'Female';
  return (
    <div
      style={{
        background: `linear-gradient(145deg, ${accentHex}22 0%, ${accentHex}0D 100%)`,
      }}
      className="w-full h-full flex flex-col items-center justify-center relative select-none overflow-hidden"
    >
      <svg
        viewBox="0 0 80 80"
        className="w-[74%] h-[74%] translate-y-1"
        aria-hidden="true"
      >
        <circle cx="40" cy="27" r="14" fill={accentHex} fillOpacity="0.28" />
        <circle cx="40" cy="27" r="11.5" fill={accentHex} fillOpacity="0.62" />
        {isFemale && (
          <path
            d="M25 30 C25 14, 55 14, 55 30 L57 42 C52 38, 47 36, 40 36 C33 36, 28 38, 23 42 Z"
            fill={accentHex}
            fillOpacity="0.32"
          />
        )}
        <path
          d="M15 74 C16 54, 26 46, 40 46 C54 46, 64 54, 65 74 Z"
          fill={accentHex}
          fillOpacity="0.58"
        />
        <path
          d="M32 47 L40 55 L48 47"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.9"
        />
      </svg>
      {initials && (
        <span
          style={{ color: accentHex }}
          className="absolute top-1.5 right-1.5 text-[9px] font-black leading-none opacity-85"
        >
          {initials}
        </span>
      )}
    </div>
  );
};

export const StudentPhotoGrid: React.FC<StudentPhotoGridProps> = ({
  students,
  sectionGroups,
  lang,
  selectedStudentId,
  onOpenStudentDetail,
}) => {
  const [failedPhotoKeys, setFailedPhotoKeys] = useState<Record<string, boolean>>({});

  const renderTileGrid = (list: Student[]) => (
    <div
      data-testid="admission-photo-grid"
      className="admission-photo-grid grid grid-cols-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-x-2 gap-y-3 sm:gap-x-3 sm:gap-y-4 w-full max-w-full"
    >
      {list.map((st) => {
        const classSource = st.classId || st.className;
        const classHex = getClassHexColor(classSource);
        const classDisplayName = getAdmissionClassDisplayName(classSource);
        const isSelected = selectedStudentId === st.id;
        const displayPhotoUrl = (st.photoUrl || st.avatarUrl || '').trim();
        const photoKey = `${st.id}:${displayPhotoUrl}`;
        const showPhoto = Boolean(displayPhotoUrl) && !failedPhotoKeys[photoKey];
        const initials = (st.name || 'ST')
          .split(' ')
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('');

        return (
          <button
            key={st.id}
            type="button"
            data-testid={`student-photo-tile-${st.id}`}
            data-student-id={st.id}
            data-admission-no={st.admissionNo}
            data-class-id={st.classId}
            data-border-color={classHex}
            onClick={() => onOpenStudentDetail(st, 'id_card')}
            title={`${st.name} (#${st.admissionNo}) — ${classDisplayName}. Click to open Student ID Card.`}
            aria-label={`Open Student ID Card for ${st.name}, ID ${st.admissionNo}, ${classDisplayName}`}
            className="group min-w-0 w-full flex flex-col items-center text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 rounded-2xl transition-transform duration-150 active:scale-[0.97]"
          >
            {/* Rounded-Square Student Photograph with Automatic Class-Colored Border */}
            <div
              data-testid={`student-photo-frame-${st.id}`}
              style={{
                borderColor: classHex,
                boxShadow: isSelected
                  ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${classHex}, 0 8px 18px -6px ${classHex}88`
                  : `0 4px 10px -4px ${classHex}66`,
              }}
              className="w-full aspect-square rounded-2xl border-[3px] sm:border-[3.5px] bg-white dark:bg-slate-800 overflow-hidden relative transition-transform duration-150 group-hover:scale-[1.03]"
            >
              {showPhoto ? (
                <img
                  src={displayPhotoUrl}
                  alt={st.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedPhotoKeys((prev) =>
                      prev[photoKey] ? prev : { ...prev, [photoKey]: true }
                    )
                  }
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <DefaultStudentAvatar
                  initials={initials}
                  accentHex={classHex}
                  gender={st.gender}
                />
              )}
            </div>

            {/* Compact Readable Student Name + Small Student ID Below Photograph */}
            <span className="mt-1.5 text-[10.5px] sm:text-xs font-bold leading-tight text-slate-900 dark:text-slate-100 w-full truncate px-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {st.name}
            </span>
            <span className="mt-0.5 text-[9px] sm:text-[10px] font-semibold tabular-nums leading-none text-slate-500 dark:text-slate-400 w-full truncate px-0.5">
              #{st.admissionNo}
            </span>
          </button>
        );
      })}
    </div>
  );

  const officialSections = (sectionGroups || []).filter((g) => !g.isAdditional);
  const additionalSections = (sectionGroups || []).filter((g) => g.isAdditional);

  return (
    <div className="space-y-3.5 w-full max-w-full" data-testid="student-photo-grid">
      {/* Subtle single-line gallery summary metadata */}
      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        <span>
          {lang === 'ur'
            ? 'شناختی کارڈ دیکھنے کے لیے طالب علم کی تصویر پر کلک کریں'
            : 'Tap any student photo to open their ID Card'}
        </span>
        <span className="tabular-nums font-bold text-slate-700 dark:text-slate-200 shrink-0">
          {students.length} {students.length === 1 ? 'Student' : 'Students'}
        </span>
      </div>

      {sectionGroups && sectionGroups.length > 0 ? (
        <div className="space-y-4">
          {officialSections.map((group) => (
            <div key={group.classId} className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: group.hex }}
                  />
                  <span className="text-xs font-black text-slate-900 dark:text-white">
                    {group.label}
                  </span>
                </div>
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  {group.students.length}
                </span>
              </div>
              {renderTileGrid(group.students)}
            </div>
          ))}

          {additionalSections.length > 0 && (
            <div className="space-y-3 pt-2 border-t-2 border-dashed border-slate-300 dark:border-slate-700">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  {lang === 'ur' ? 'اضافی کلاسز' : 'Additional Classes'}
                </span>
                <span className="text-[10.5px] font-bold text-slate-500 tabular-nums">
                  {additionalSections.reduce((acc, g) => acc + g.students.length, 0)} Students
                </span>
              </div>
              {additionalSections.map((group) => (
                <div key={group.classId} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: group.hex }}
                      />
                      <span className="text-xs font-black text-slate-900 dark:text-white">
                        {group.label}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      {group.students.length}
                    </span>
                  </div>
                  {renderTileGrid(group.students)}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        renderTileGrid(students)
      )}
    </div>
  );
};

export interface StudentDetailViewProps {
  student: Student;
  allFilteredStudents: Student[];
  initialTab?: 'id_card' | 'profile';
  lang: 'en' | 'ur';
  onBackToGrid: () => void;
  onSelectAnotherStudent: (student: Student) => void;
  onEditAdmissionRecord: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onStudentUpdated: (updated: Student) => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

export const StudentDetailView: React.FC<StudentDetailViewProps> = ({
  student,
  allFilteredStudents,
  initialTab = 'id_card',
  lang,
  onBackToGrid,
  onSelectAnotherStudent,
  onEditAdmissionRecord,
  onDeleteStudent,
  onStudentUpdated,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'id_card' | 'profile'>(initialTab);
  const [isExportingIdCard, setIsExportingIdCard] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, student.id]);

  const classHex = getClassHexColor(student.classId || student.className);
  const clsMeta = getClassMetaByIdOrName(student.classId || student.className);
  const classDisplayName = getAdmissionClassDisplayName(student.classId || student.className);
  const enrolmentHex = getEnrolmentTypeHex(student.enrolmentType || student.admissionCategory);
  const enrolmentLabel = getEnrolmentTypeDisplayLabel(
    student.enrolmentType || student.admissionCategory
  );

  const showToast = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const buildSingleIdCardHtml = async (): Promise<string> => {
    const qrUrl = await generateStudentQrDataUrl(student);
    return renderStudentQrIdCardHtml(student, qrUrl);
  };

  const handlePreviewIdCard = async () => {
    const html = await buildSingleIdCardHtml();
    printHtmlDocument(html, `Student_ID_Card_${student.admissionNo}_${student.name}`);
  };

  const handlePrintIdCard = async () => {
    const html = await buildSingleIdCardHtml();
    printHtmlDocument(html, `Student_ID_Card_${student.admissionNo}_${student.name}`);
  };

  const handleExportIdCardPdf = async () => {
    try {
      setIsExportingIdCard(true);
      const html = await buildSingleIdCardHtml();
      await exportVisualHtmlToPdf(
        html,
        `Student_ID_Card_${student.admissionNo}_${student.name}`,
        { orientation: 'portrait', includeHeader: false }
      );
      showToast(`Exported ${student.name}'s ID Card as PDF.`);
    } finally {
      setIsExportingIdCard(false);
    }
  };

  const handleExportIdCardJpg = async () => {
    try {
      setIsExportingIdCard(true);
      const html = await buildSingleIdCardHtml();
      await exportVisualHtmlToJpg(
        html,
        `Student_ID_Card_${student.admissionNo}_${student.name}`,
        { orientation: 'portrait', includeHeader: false }
      );
      showToast(`Exported ${student.name}'s ID Card as high-res JPG.`);
    } finally {
      setIsExportingIdCard(false);
    }
  };

  const handleShareStudentSummary = async () => {
    const summaryText = [
      `GPS CHAMBAI KOHAT — STUDENT RECORD`,
      `Name: ${student.name}`,
      `Father Name: ${student.fatherName}`,
      `Admission No: ${student.admissionNo}`,
      `Roll No: ${student.rollNo || 'N/A'}`,
      `Class: ${classDisplayName}`,
      `Enrolment Status: ${enrolmentLabel}`,
      `Father Contact: ${student.fatherMobile || student.contactNo || 'N/A'}`,
    ].join('\n');

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Student ID Card — ${student.name} (#${student.admissionNo})`,
          text: summaryText,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(summaryText);
      showToast('Student ID details copied to clipboard for sharing.');
    } catch {
      showToast('Ready to share student details.');
    }
  };

  const initials = (student.name || 'ST')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-3" data-testid="student-detail-view">
      {/* Top Navigation & Student Identity Banner */}
      <div
        style={{
          borderColor: `${classHex}66`,
          background: `linear-gradient(135deg, ${classHex}14 0%, rgba(255,255,255,0.95) 60%)`,
        }}
        className="p-3 sm:p-4 rounded-2xl border-2 bg-white dark:bg-slate-900 shadow-sm space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="back-to-student-grid-btn"
            onClick={onBackToGrid}
            className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
          >
            <ArrowLeft size={14} />
            <span>Back to Student Grid</span>
          </button>

          {/* Quick Switch Between Filtered Students Without Leaving Detail View */}
          {allFilteredStudents.length > 1 && (
            <div className="flex items-center gap-1.5 min-w-0 flex-1 sm:flex-initial sm:max-w-xs">
              <span className="text-[10.5px] font-black text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                Switch Student:
              </span>
              <select
                aria-label="Switch Student Record"
                value={student.id}
                onChange={(e) => {
                  const found = allFilteredStudents.find((s) => s.id === e.target.value);
                  if (found) onSelectAnotherStudent(found);
                }}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {allFilteredStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    #{st.admissionNo} — {st.name} ({getAdmissionClassDisplayName(st.classId)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Selected Student Header Summary with Rounded-Square Class-Bordered Photo */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                borderColor: classHex,
                boxShadow: `0 6px 16px -4px ${classHex}55`,
              }}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-[4px] bg-white dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0"
            >
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt={student.name}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <span
                  style={{ color: classHex }}
                  className="text-base font-black tracking-wider"
                >
                  {initials || 'ST'}
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  style={{ backgroundColor: classHex }}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-black text-white"
                >
                  {classDisplayName}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[10px] font-black">
                  Adm #{student.admissionNo}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[10px] font-black border border-slate-200 dark:border-slate-700">
                  Roll: {student.rollNo || '—'}
                </span>
                <span
                  style={{
                    backgroundColor: `${enrolmentHex}18`,
                    color: enrolmentHex,
                    borderColor: `${enrolmentHex}55`,
                  }}
                  className="px-2 py-0.5 rounded-lg border text-[10px] font-black"
                >
                  {enrolmentLabel}
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                {student.name}
              </h3>
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300 truncate">
                Father Name: <span className="text-slate-900 dark:text-white">{student.fatherName}</span>
                {student.fatherMobile || student.contactNo
                  ? ` • Contact: ${student.fatherMobile || student.contactNo}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEditAdmissionRecord(student)}
              className="h-8 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Edit3 size={13} />
              <span>Edit Admission Form</span>
            </button>
          </div>
        </div>

        {/* TWO REQUIRED TABS: TAB 1 — STUDENT ID CARD & TAB 2 — STUDENT PROFILE */}
        <div
          role="tablist"
          aria-label="Student Detail Tabs"
          className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800 border border-slate-300/80 dark:border-slate-700"
        >
          <button
            type="button"
            role="tab"
            data-testid="student-detail-tab-id-card"
            aria-selected={activeTab === 'id_card'}
            onClick={() => setActiveTab('id_card')}
            style={
              activeTab === 'id_card'
                ? { backgroundColor: classHex, color: '#FFFFFF' }
                : undefined
            }
            className={`h-10 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'id_card'
                ? 'shadow-md scale-[1.01]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            <CreditCard size={16} className="shrink-0" />
            <span className="truncate">TAB 1 — STUDENT ID CARD</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="student-detail-tab-profile"
            aria-selected={activeTab === 'profile'}
            onClick={() => setActiveTab('profile')}
            className={`h-10 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-emerald-600 text-white shadow-md scale-[1.01]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            <UserCheck size={16} className="shrink-0" />
            <span className="truncate">TAB 2 — STUDENT PROFILE</span>
          </button>
        </div>
      </div>

      {statusToast && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between">
          <span>{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            className="text-[11px] font-black underline ml-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1 CONTENT: STUDENT ID CARD VIEW */}
      {activeTab === 'id_card' ? (
        <div
          data-testid="student-id-card-view"
          className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4"
        >
          {/* ID Card Action Toolbar: Preview, Print, Export PDF, Export JPG, Share */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <QrCode size={16} className="text-blue-600" />
                <span>Official Student QR ID Card — {student.name}</span>
              </h4>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Rounded-square class-colored photo frame ({classDisplayName}) • QR Verified
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePreviewIdCard}
                className="h-8 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Eye size={13} />
                <span>Preview ID Card</span>
              </button>
              <button
                type="button"
                onClick={handlePrintIdCard}
                className="h-8 px-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Printer size={13} />
                <span>Print ID Card</span>
              </button>
              <button
                type="button"
                disabled={isExportingIdCard}
                onClick={handleExportIdCardPdf}
                className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <FileText size={13} />
                <span>Export PDF</span>
              </button>
              <button
                type="button"
                disabled={isExportingIdCard}
                onClick={handleExportIdCardJpg}
                className="h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <ImageIcon size={13} />
                <span>Export JPG</span>
              </button>
              <button
                type="button"
                onClick={handleShareStudentSummary}
                className="h-8 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Share2 size={13} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Centered Student ID Card Component + Quick Switch to Full Profile */}
          <div className="max-w-md mx-auto">
            <StudentIdCard
              student={student}
              schoolClass={{
                id: clsMeta.id,
                name: classDisplayName,
                urduName: clsMeta.urduName,
                section: student.section || 'A',
              }}
              currentLang={lang}
              isSelected={true}
              onPhotoUpdated={() => {
                const refreshed = StorageService.getStudents().find((s) => s.id === student.id);
                if (refreshed) onStudentUpdated(refreshed);
              }}
              onViewProfile={() => setActiveTab('profile')}
              onEdit={() => onEditAdmissionRecord(student)}
              onDelete={() => onDeleteStudent(student)}
            />
          </div>
        </div>
      ) : (
        /* TAB 2 CONTENT: COMPLETE STUDENT PROFILE VIEW (VIEW, EDIT, SAVE, CANCEL, PRINT, EXPORT) */
        <div data-testid="student-profile-view" className="space-y-3">
          <StudentProfileFormView
            student={student}
            defaultLang={lang}
            onStudentSaved={(updated) => {
              onStudentUpdated(updated);
              showToast(`Saved updated profile for ${updated.name}.`);
            }}
            onNavigate={onNavigate}
          />
        </div>
      )}
    </div>
  );
};
