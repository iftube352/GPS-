import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import {
  User,
  QrCode as QrCodeIcon,
  Printer,
  X,
  Camera,
  Trash2,
  Edit3,
  Eye,
  CheckCircle2,
} from 'lucide-react';
import { Student, SchoolClass, Language } from '../../types';
import { StorageService } from '../../services/storage';
import { printHtmlDocument } from '../../services/printAndFileService';
import { getClassHexColor } from '../../utils/classColors';
import {
  buildStudentQrPayload,
  formatAgeDetailed,
  getAdmissionClassDisplayName,
  splitNameForTwoToneCard,
} from '../../utils/studentAgeAndFormat';
import { renderStudentQrIdCardHtml } from '../../services/admissionTemplateService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';
import { DateFormatter } from '../../utils/dateFormatter';

interface StudentIdCardProps {
  student: Student;
  schoolClass?: SchoolClass;
  currentLang: Language;
  onClose?: () => void;
  showModalControls?: boolean;
  onPhotoUpdated?: (updatedStudent: Student) => void;
  onEdit?: (student: Student) => void;
  onDelete?: (student: Student) => void;
  onViewProfile?: (student: Student) => void;
  isSelected?: boolean;
  onSelect?: (student: Student) => void;
  compact?: boolean;
}

const SchoolSealEmblem: React.FC<{ accentHex: string; uid: string; size?: number }> = ({
  accentHex,
  uid,
  size = 54,
}) => {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Govt. Primary School Chambai Kohat Seal"
      className="shrink-0"
    >
      <defs>
        <path id={`seal_top_${safeUid}`} d="M 16,60 A 44,44 0 1,1 104,60" />
        <path id={`seal_bot_${safeUid}`} d="M 24,78 A 40,40 0 0,0 96,78" />
      </defs>
      <circle cx="60" cy="60" r="57" fill={accentHex} />
      <circle cx="60" cy="60" r="39" fill="#FFFFFF" />
      <text
        fill="#FFFFFF"
        fontSize="10.2"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
        letterSpacing="0.4"
      >
        <textPath href={`#seal_top_${safeUid}`} startOffset="50%" textAnchor="middle">
          Govt. Primary School Chambai
        </textPath>
      </text>
      <text
        fill="#FFFFFF"
        fontSize="10.5"
        fontWeight="900"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
        letterSpacing="2.2"
      >
        <textPath href={`#seal_bot_${safeUid}`} startOffset="50%" textAnchor="middle">
          KOHAT
        </textPath>
      </text>
      <g
        fill="none"
        stroke={accentHex}
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M 60,44 C 52,39 42,38 34,43 L 28,70 C 39,67 51,69 60,77 C 69,69 81,67 92,70 L 86,43 C 78,38 68,39 60,44 Z"
          fill="#FFFFFF"
        />
        <line x1="60" y1="44" x2="60" y2="77" />
        <path
          d="M 32,73 C 42,71 52,73 60,80 C 68,73 78,71 88,73"
          strokeWidth="2"
        />
      </g>
      <text
        x="46"
        y="57"
        fill={accentHex}
        fontSize="7"
        fontWeight="700"
        textAnchor="middle"
        fontFamily="Noto Nastaliq Urdu, serif"
      >
        تقویٰ
      </text>
      <text
        x="74"
        y="57"
        fill={accentHex}
        fontSize="7"
        fontWeight="700"
        textAnchor="middle"
        fontFamily="Noto Nastaliq Urdu, serif"
      >
        علم
      </text>
    </svg>
  );
};

export const StudentIdCard: React.FC<StudentIdCardProps> = ({
  student,
  schoolClass,
  currentLang,
  onClose,
  showModalControls = false,
  onPhotoUpdated,
  onEdit,
  onDelete,
  onViewProfile,
  isSelected = false,
  onSelect,
  compact = false,
}) => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [imgError, setImgError] = useState(false);
  const [currentAvatar, setCurrentAvatar] = useState<string | undefined>(
    student.photoUrl || student.avatarUrl
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const classHex = getClassHexColor(schoolClass?.id || student.classId);
  const classLabel = getAdmissionClassDisplayName(schoolClass?.id || student.classId || student.className);
  const detailedAge = formatAgeDetailed(student.dob);
  const { firstPart, accentPart } = splitNameForTwoToneCard(student.name);
  const secureQrPayload = buildStudentQrPayload(student);

  useEffect(() => {
    setCurrentAvatar(student.photoUrl || student.avatarUrl);
    setImgError(false);
  }, [student.photoUrl, student.avatarUrl, student.id]);

  // Generate QR Code encoding ONLY permanent Student ID securely (NEVER Father CNIC)
  useEffect(() => {
    if (!secureQrPayload) return;
    let active = true;
    QRCode.toDataURL(secureQrPayload, {
      width: 240,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrCodeDataUrl(url);
      })
      .catch((err) => console.error('QR code generation error:', err));
    return () => {
      active = false;
    };
  }, [secureQrPayload]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validMime = /^image\/(jpeg|jpg|png|webp)$/i.test(file.type);
    const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!validMime && !validExt) {
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result as string;
      if (!rawDataUrl) return;

      const img = new Image();
      img.onerror = () => {
        setCurrentAvatar(rawDataUrl);
        setImgError(false);
        const updatedStudent: Student = {
          ...student,
          photoUrl: rawDataUrl,
          avatarUrl: rawDataUrl,
        };
        StorageService.saveStudent(updatedStudent);
        onPhotoUpdated?.(updatedStudent);
      };
      img.onload = () => {
        let finalDataUrl = rawDataUrl;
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
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            finalDataUrl = canvas.toDataURL('image/jpeg', 0.86);
          }
        } catch {
          finalDataUrl = rawDataUrl;
        }
        setCurrentAvatar(finalDataUrl);
        setImgError(false);
        const updatedStudent: Student = {
          ...student,
          photoUrl: finalDataUrl,
          avatarUrl: finalDataUrl,
        };
        StorageService.saveStudent(updatedStudent);
        onPhotoUpdated?.(updatedStudent);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemovePhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentAvatar(undefined);
    setImgError(false);
    const updatedStudent: Student = {
      ...student,
      photoUrl: '',
      avatarUrl: undefined,
    };
    StorageService.saveStudent(updatedStudent);
    onPhotoUpdated?.(updatedStudent);
  };

  const handlePrintIdCard = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const cardHtml = renderStudentQrIdCardHtml(student, qrCodeDataUrl);
    printHtmlDocument(
      `Student Identity Card — ${student.name} (${student.admissionNo})`,
      `<div style="padding:18px 0;">${cardHtml}</div>`,
      false,
      false
    );
  };

  const cardVisual = (
    <div
      data-preserve-light="true"
      onClick={() => onSelect?.(student)}
      style={{
        boxShadow: isSelected
          ? `0 0 0 3px ${classHex}, 0 12px 28px -8px ${classHex}55`
          : '0 8px 22px -6px rgba(15, 23, 42, 0.14)',
        borderColor: isSelected ? classHex : '#e2e8f0',
      }}
      className={`w-full ${
        compact ? 'max-w-[290px]' : 'max-w-[330px]'
      } mx-auto bg-white border rounded-[20px] overflow-hidden print-break-inside-avoid relative text-slate-900 select-none transition-all ${
        onSelect ? 'cursor-pointer hover:-translate-y-0.5' : ''
      }`}
    >
      {/* Selected indicator badge */}
      {isSelected && (
        <div
          style={{ backgroundColor: classHex }}
          className="absolute top-2 right-2 z-20 px-2 py-0.5 rounded-full text-[9px] font-black text-white shadow-sm flex items-center gap-1 no-print"
        >
          <CheckCircle2 size={10} />
          <span>Selected</span>
        </div>
      )}

      {/* Top Header: Circular Official School Seal (Left) + Identity Card Title (Right) */}
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2.5 bg-white">
        <SchoolSealEmblem
          accentHex={classHex}
          uid={`${student.id}_${showModalControls ? 'modal' : 'inline'}`}
          size={compact ? 48 : 56}
        />
        <div className="flex-1 min-w-0 text-left pl-1">
          <div
            style={{ color: classHex }}
            className={`${
              compact ? 'text-xl' : 'text-[23px]'
            } font-black tracking-tight leading-none`}
          >
            Identity Card
          </div>
          <div className="text-[9.5px] font-extrabold text-slate-500 mt-1 tracking-wide truncate">
            EMIS: 16454 • CLASS {classLabel}
          </div>
        </div>
      </div>

      {/* Horizontal Class-Colored Ribbon Band with Large Centered Overlapping Circular Student Photo */}
      <div
        className={`relative ${
          compact ? 'h-[118px]' : 'h-[136px]'
        } flex items-center justify-center bg-white`}
      >
        {/* Solid Full-Width Class Color Band */}
        <div
          style={{ backgroundColor: classHex }}
          className={`absolute inset-x-0 ${
            compact ? 'top-[22px] h-[66px]' : 'top-[26px] h-[74px]'
          }`}
        />

        {/* Rounded-Square Student Photo Overlapping Band (MODULE 09) */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (onViewProfile) {
              onViewProfile(student);
            } else {
              fileInputRef.current?.click();
            }
          }}
          title={
            onViewProfile
              ? `Click to open ${student.name}'s ID Card & Student Profile`
              : 'Tap to upload or update student photo'
          }
          style={{ borderColor: classHex }}
          className={`relative z-10 group ${
            compact ? 'w-[106px] h-[106px]' : 'w-[124px] h-[124px]'
          } rounded-2xl border-[4px] bg-slate-100 overflow-hidden shadow-lg flex items-center justify-center cursor-pointer ring-2 ring-white`}
        >
          {currentAvatar && !imgError ? (
            <img
              src={currentAvatar}
              alt={student.name}
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white">
              <User className="w-12 h-12 text-white" />
            </div>
          )}

          {/* Camera Upload Button in Corner */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="absolute bottom-1.5 right-1.5 p-1.5 bg-slate-900/85 hover:bg-slate-900 text-amber-300 rounded-xl shadow-xs no-print"
            title="Upload or change student photo"
            aria-label="Upload or change student photo"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>

          {currentAvatar && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              className="absolute top-1.5 right-2 p-1 bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-rose-700 shadow-xs no-print"
              title="Remove photo"
              aria-label="Remove photo"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}

          <input
            type="file"
            ref={fileInputRef}
            onChange={handlePhotoUpload}
            accept="image/*"
            className="hidden"
          />
        </div>
      </div>

      {/* Lower Body with Vertical Class-Colored Edge Accent Lines (matching reference image) */}
      <div className="relative px-5 pt-1.5 pb-3.5 bg-white">
        {/* Left Edge Vertical Accent Line (Solid top + Dashed bottom segment) */}
        <div
          style={{ backgroundColor: classHex }}
          className="absolute left-2.5 top-0 bottom-8 w-[2px] pointer-events-none"
        />
        <div
          style={{ borderLeft: `2px dashed ${classHex}` }}
          className="absolute left-2.5 bottom-3 h-4 w-[2px] pointer-events-none"
        />

        {/* Right Edge Vertical Accent Line (Dashed top segment + Solid bottom) */}
        <div
          style={{ borderRight: `2px dashed ${classHex}` }}
          className="absolute right-2.5 top-1 h-4 w-[2px] pointer-events-none"
        />
        <div
          style={{ backgroundColor: classHex }}
          className="absolute right-2.5 top-6 bottom-2.5 w-[2px] pointer-events-none"
        />

        {/* Centered Bold Two-Tone Student Name (First part Black, Accent part Class Color) */}
        <div className="text-center mb-2 leading-tight px-1">
          <span
            className={`${
              compact ? 'text-base' : 'text-[18px]'
            } font-black text-slate-950 tracking-tight`}
          >
            {firstPart}
          </span>
          {accentPart && (
            <>
              {' '}
              <span
                style={{ color: classHex }}
                className={`${
                  compact ? 'text-base' : 'text-[18px]'
                } font-black tracking-tight`}
              >
                {accentPart}
              </span>
            </>
          )}
        </div>

        {/* Compact Student Details (Strictly NO Father CNIC or Private Fields) */}
        <div className="border-t border-b border-slate-200 py-1.5 px-1 mb-2.5 text-[10px] space-y-0.5 leading-snug">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-500 shrink-0">Father:</span>
            <span className="font-extrabold text-slate-900 truncate text-right">
              {student.fatherName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-500 shrink-0">Adm No.:</span>
            <span className="font-mono font-black text-slate-900 truncate">
              {student.admissionNo}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-500 shrink-0">Class / Roll:</span>
            <span style={{ color: classHex }} className="font-black truncate">
              {classLabel} • Roll #{student.rollNo || '01'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-500 shrink-0">DOB:</span>
            <span className="font-bold text-slate-800">{DateFormatter.format(student.dob)}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-slate-500 shrink-0">Age:</span>
            <span className="font-extrabold text-slate-900">{detailedAge}</span>
          </div>
        </div>

        {/* Centered Scannable QR Code (Encodes Permanent Student ID Securely) */}
        <div className="flex flex-col items-center justify-center">
          <div
            style={{ borderColor: classHex }}
            className={`${
              compact ? 'w-[86px] h-[86px]' : 'w-[98px] h-[98px]'
            } bg-white p-1 rounded-xl border-2 shadow-2xs flex items-center justify-center`}
          >
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt={`QR Code for ${student.name}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400 text-[9px] font-bold">
                QR...
              </div>
            )}
          </div>
          <span className="mt-1 text-[8.5px] font-extrabold text-slate-500 tracking-wider uppercase">
            GPS CHAMBAI KOHAT • {student.id}
          </span>
        </div>
      </div>

      {/* Inline Card Action Controls (no-print) */}
      {!showModalControls && (onEdit || onDelete || onViewProfile) && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-1.5 no-print"
        >
          <button
            type="button"
            onClick={handlePrintIdCard}
            style={{ backgroundColor: classHex, color: classHex === '#FFC000' ? '#0F172A' : '#FFFFFF' }}
            className="gps-btn gps-btn-sm flex-1 shadow-2xs"
            title="Print QR Student ID Card"
          >
            <Printer size={14} />
            <span>ID Card</span>
          </button>
          {onViewProfile && (
            <button
              type="button"
              onClick={() => onViewProfile(student)}
              className="gps-btn-icon bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
              title="Open Official Student Profile"
              aria-label="Open Official Student Profile"
            >
              <Eye size={15} />
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(student)}
              className="gps-btn-icon bg-white hover:bg-slate-100 text-slate-700 border-slate-200"
              title="Edit Student"
              aria-label="Edit Student"
            >
              <Edit3 size={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(student)}
              className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
              title="Archive / Delete Student"
              aria-label="Archive / Delete Student"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );

  useOverlayBackHandler(Boolean(showModalControls && onClose), () => onClose?.(), 'student_id_card');

  if (!showModalControls) {
    return cardVisual;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-3xl shadow-2xl p-4 sm:p-5 border border-slate-200 flex flex-col items-center max-h-[92vh] overflow-y-auto w-full max-w-md">
        <div className="w-full gps-module-header pb-3 mb-3 border-b border-slate-200 no-print">
          <span className="font-black text-slate-900 text-sm flex items-center gap-1.5 min-w-0">
            <QrCodeIcon style={{ color: classHex }} className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {currentLang === 'ur' ? 'طالب علم شناختی کارڈ' : 'QR Student Identity Card'}
            </span>
          </span>
          <div className="gps-btn-toolbar">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="gps-btn gps-btn-sm bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
            >
              <Camera size={14} style={{ color: classHex }} />
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={handlePrintIdCard}
              style={{ backgroundColor: classHex, color: classHex === '#FFC000' ? '#0F172A' : '#FFFFFF' }}
              className="gps-btn gps-btn-sm shadow-sm"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="gps-btn-icon text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {cardVisual}
      </div>
    </div>
  );
};
