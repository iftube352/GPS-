import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { Student } from '../../types';
import { StorageService } from '../../services/storage';
import { compressDataUrlString, compressFileToDataUrl } from '../../utils/androidPhotoPicker';
import { getAdmissionClassDisplayName } from '../../utils/studentAgeAndFormat';
import { saveFileToGpsChambaiFolder } from '../../services/printAndFileService';

/**
 * Exact Original Official School Logo uploaded in Prompt 10:
 * /public/assets/aistudio/20260903_200806_592cee2e.png
 * ("Govt. Primary School Chambai KOHAT" circular royal-blue & white emblem)
 */
export const OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH =
  '/assets/aistudio/20260903_200806_592cee2e.png';

/**
 * Inline SVG student placeholder matching the boy-in-suit-and-tie illustration
 * from the top-right photo frame of ADM_FORM_0fcddd05.pdf
 */
export function getAdmFormStudentPlaceholderSvgHtml(): string {
  return `<svg viewBox="0 0 120 140" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Student Photograph Placeholder">
    <rect width="120" height="140" fill="#FFFFFF"/>
    <!-- Suit Jacket Shoulders -->
    <path d="M 14,138 C 14,104 34,94 60,94 C 86,94 106,104 106,138 Z" fill="#64748B"/>
    <!-- White Shirt V-Neck -->
    <polygon points="44,95 60,134 76,95" fill="#F8FAFC"/>
    <!-- Jacket Lapels -->
    <polygon points="37,96 47,95 57,127 42,135" fill="#475569"/>
    <polygon points="83,96 73,95 63,127 78,135" fill="#475569"/>
    <!-- Shirt Collar -->
    <polygon points="45,93 60,104 51,109 42,97" fill="#E2E8F0"/>
    <polygon points="75,93 60,104 69,109 78,97" fill="#E2E8F0"/>
    <!-- Blue Tie -->
    <polygon points="56,102 64,102 63,108 57,108" fill="#0284C7"/>
    <polygon points="57,108 63,108 66,131 60,137 54,131" fill="#0369A1"/>
    <!-- Neck -->
    <rect x="51" y="78" width="18" height="18" rx="6" fill="#FDBA74"/>
    <!-- Ears -->
    <circle cx="33" cy="56" r="6" fill="#FDBA74"/>
    <circle cx="87" cy="56" r="6" fill="#FDBA74"/>
    <!-- Head / Face -->
    <path d="M 34,50 C 34,30 86,30 86,50 C 86,72 75,85 60,85 C 45,85 34,72 34,50 Z" fill="#FED7AA"/>
    <!-- Brown Hair -->
    <path d="M 32,51 C 30,27 46,16 63,18 C 80,18 90,29 88,51 C 85,39 78,34 66,35 C 51,36 40,34 32,51 Z" fill="#78350F"/>
    <!-- Eyes & Eyebrows -->
    <path d="M 43,47 Q 48,44 53,47" stroke="#78350F" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M 67,47 Q 72,44 77,47" stroke="#78350F" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="48" cy="53" r="3" fill="#1E293B"/>
    <circle cx="72" cy="53" r="3" fill="#1E293B"/>
    <circle cx="49" cy="52" r="1" fill="#FFFFFF"/>
    <circle cx="73" cy="52" r="1" fill="#FFFFFF"/>
    <!-- Smile -->
    <path d="M 52,69 Q 60,76 68,69" stroke="#9A3412" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/**
 * Inline SVG graduate placeholder matching the mortarboard + gown + tie illustration
 * from the right photo box of STUDENT_PROFILE_f1e2fcfe.pdf
 */
export function getStudentProfileGraduatePlaceholderSvgHtml(accentColor = '#1E293B'): string {
  return `<svg viewBox="0 0 140 160" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Student Profile Graduate Placeholder">
    <rect width="140" height="160" fill="#FFFFFF"/>
    <!-- Graduation Gown Shoulders -->
    <path d="M 18,150 C 18,112 38,100 70,100 C 102,100 122,112 122,150 Z" fill="${accentColor}"/>
    <!-- White Shirt V-Opening -->
    <polygon points="52,100 70,138 88,100" fill="#FFFFFF"/>
    <!-- Tie inside V-Opening -->
    <polygon points="66,103 74,103 73,110 67,110" fill="${accentColor}"/>
    <polygon points="67,111 73,111 76,133 70,141 64,133" fill="${accentColor}"/>
    <!-- Head -->
    <circle cx="70" cy="69" r="21" fill="${accentColor}"/>
    <!-- White gap between cap and head -->
    <path d="M 48,54 Q 70,46 92,54" stroke="#FFFFFF" stroke-width="3.5" fill="none"/>
    <!-- Mortarboard Cap Skull -->
    <path d="M 47,44 L 47,53 Q 70,46 93,53 L 93,44 Z" fill="${accentColor}"/>
    <!-- Mortarboard Diamond Top -->
    <polygon points="70,22 114,37 70,51 26,37" fill="${accentColor}" stroke="#FFFFFF" stroke-width="1.5"/>
    <!-- Tassel on Left -->
    <line x1="36" y1="40" x2="36" y2="62" stroke="${accentColor}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="36" cy="64" r="3.5" fill="${accentColor}"/>
  </svg>`;
}

export const AdmFormStudentPlaceholderSvg: React.FC = () => (
  <div
    className="w-full h-full flex items-center justify-center p-1"
    dangerouslySetInnerHTML={{ __html: getAdmFormStudentPlaceholderSvgHtml() }}
  />
);

export const StudentProfileGraduatePlaceholderSvg: React.FC<{ accentHex?: string }> = ({
  accentHex = '#1E293B',
}) => (
  <div
    className="w-full h-full flex items-center justify-center p-1.5"
    dangerouslySetInnerHTML={{ __html: getStudentProfileGraduatePlaceholderSvgHtml(accentHex) }}
  />
);

interface StudentFormPhotoControlsProps {
  student: Student;
  draftPhotoUrl: string;
  classHex: string;
  formLabel: 'STUDENT PROFILE';
  onPhotoPreviewChange: (nextPhotoDataUrl: string) => void;
  onPhotoPersisted: (updatedStudent: Student, message: string) => void;
}

export const StudentFormPhotoControls: React.FC<StudentFormPhotoControlsProps> = ({
  student,
  draftPhotoUrl,
  classHex,
  formLabel,
  onPhotoPreviewChange,
  onPhotoPersisted,
}) => {
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [showCameraModal, setShowCameraModal] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const savedPhoto = (student.photoUrl || student.avatarUrl || '').trim();
  const currentPreviewPhoto = (draftPhotoUrl || '').trim();
  const hasUnsavedPhotoChange = currentPreviewPhoto !== savedPhoto;

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const startLiveCamera = async (facing: 'environment' | 'user') => {
    stopCameraStream();
    setCameraError(null);
    setCameraStarting(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live camera preview is not supported in this browser view. Tap "Open Device Camera App" below to capture directly.'
        );
        setCameraStarting(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 720 },
          height: { ideal: 900 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setCameraError(
        'Camera permission was declined or unavailable. You can tap "Open Device Camera App" below to take a photo with your Android camera.'
      );
    } finally {
      setCameraStarting(false);
    }
  };

  const handleOpenCameraModal = () => {
    setShowCameraModal(true);
    startLiveCamera(cameraFacingMode);
  };

  const handleCloseCameraModal = () => {
    stopCameraStream();
    setShowCameraModal(false);
    setCameraError(null);
  };

  const handleFlipCamera = () => {
    const nextMode = cameraFacingMode === 'environment' ? 'user' : 'environment';
    setCameraFacingMode(nextMode);
    startLiveCamera(nextMode);
  };

  const handleCaptureFromLiveStream = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      nativeCameraInputRef.current?.click();
      return;
    }
    setProcessingPhoto(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const rawDataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const compressed = await compressDataUrlString(rawDataUrl, 540, 660, 0.86);
        onPhotoPreviewChange(compressed);
        handleCloseCameraModal();
      }
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleFileInputSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingPhoto(true);
    try {
      const result = await compressFileToDataUrl(file, 540, 660, 0.86);
      if (result?.dataUrl) {
        onPhotoPreviewChange(result.dataUrl);
        if (showCameraModal) {
          handleCloseCameraModal();
        }
      }
    } catch {
      // ignore invalid file
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handlePersistPhotoNow = () => {
    const updatedRecord: Student = {
      ...student,
      id: student.id, // Strictly preserve permanent Student ID
      photoUrl: currentPreviewPhoto,
      avatarUrl: currentPreviewPhoto,
      updatedAt: new Date().toISOString(),
    };
    StorageService.saveStudent(updatedRecord);

    // Also archive into GPS Chambai/Admission/Students Photos/<Class> when a photo is present
    if (currentPreviewPhoto) {
      const clsFolder = getAdmissionClassDisplayName(student.classId || student.className);
      saveFileToGpsChambaiFolder(
        `${student.admissionNo}_${student.name}_Photo.jpg`,
        currentPreviewPhoto,
        'image/jpeg',
        `Admission/Students Photos/${clsFolder}`,
        'Admission'
      );
    }

    onPhotoPersisted(
      updatedRecord,
      currentPreviewPhoto
        ? `Photograph saved for ${student.name} (ID: ${student.id}) and synchronized across STUDENT PROFILE and Students & QR.`
        : `Photograph removed for ${student.name} (ID: ${student.id}) across all linked modules.`
    );
  };

  const handleConfirmRemovePhoto = () => {
    setShowRemoveConfirm(false);
    onPhotoPreviewChange('');
    const updatedRecord: Student = {
      ...student,
      id: student.id,
      photoUrl: '',
      avatarUrl: '',
      updatedAt: new Date().toISOString(),
    };
    StorageService.saveStudent(updatedRecord);
    onPhotoPersisted(
      updatedRecord,
      `Photograph removed for ${student.name} (ID: ${student.id}) and synchronized across STUDENT PROFILE and Students & QR.`
    );
  };

  const handleRevertUnsavedPhoto = () => {
    onPhotoPreviewChange(savedPhoto);
  };

  return (
    <div className="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            style={{ backgroundColor: `${classHex}18`, color: classHex, borderColor: `${classHex}44` }}
            className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0"
          >
            <Camera size={14} />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
              Student Photograph — {formLabel} (Synced via ID: {student.id})
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 truncate">
              {hasUnsavedPhotoChange
                ? 'New photo preview ready — click "Save Photo" to update STUDENT PROFILE & QR ID Card.'
                : currentPreviewPhoto
                  ? 'Photograph saved & synchronized across STUDENT PROFILE & QR ID Card.'
                  : 'No student photograph uploaded yet. Upload from Gallery or capture from Camera.'}
            </div>
          </div>
        </div>

        {/* Save / Revert / Remove Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {hasUnsavedPhotoChange && (
            <>
              <button
                type="button"
                onClick={handlePersistPhotoNow}
                className="gps-btn gps-btn-sm h-8 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] shadow-2xs"
              >
                <Save size={13} />
                <span>Save Photo</span>
              </button>
              <button
                type="button"
                onClick={handleRevertUnsavedPhoto}
                title="Restore previous saved photograph"
                className="gps-btn gps-btn-sm h-8 px-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 text-[11px]"
              >
                <RotateCcw size={13} />
                <span>Restore Previous</span>
              </button>
            </>
          )}

          {(currentPreviewPhoto || savedPhoto) && (
            <button
              type="button"
              onClick={() => setShowRemoveConfirm(true)}
              className="gps-btn gps-btn-sm h-8 px-2.5 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 text-[11px]"
            >
              <Trash2 size={13} />
              <span>Remove Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* PART A: Two Clearly Visible Options — Upload Photo from Gallery & Capture Photo from Camera */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          disabled={processingPhoto}
          onClick={() => galleryInputRef.current?.click()}
          className="gps-btn gps-btn-sm w-full h-9 bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-2xs border-[#1D4ED8]/30"
        >
          <ImageIcon size={15} />
          <span>{currentPreviewPhoto ? 'Replace Photo from Gallery' : 'Upload Photo from Gallery'}</span>
        </button>

        <button
          type="button"
          disabled={processingPhoto}
          onClick={handleOpenCameraModal}
          className="gps-btn gps-btn-sm w-full h-9 bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-2xs border-[#0F766E]/30"
        >
          <Camera size={15} />
          <span>Capture Photo from Camera</span>
        </button>
      </div>

      {/* Hidden Gallery Input (JPG, JPEG, PNG, WEBP) */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
        onChange={handleFileInputSelected}
        className="hidden"
      />

      {/* Hidden Native Android Camera Capture Input */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/*"
        capture="environment"
        onChange={handleFileInputSelected}
        className="hidden"
      />

      {/* Remove Photo Confirmation Dialog */}
      {showRemoveConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Remove Photograph"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
            <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-black">Remove student photograph for {student.name}?</div>
              <div className="text-[11px] font-semibold opacity-90">
                This will remove the photograph from STUDENT PROFILE and the QR Student ID Card.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleConfirmRemovePhoto}
              className="gps-btn gps-btn-sm h-8 px-3 bg-rose-600 hover:bg-rose-700 text-white text-xs"
            >
              <Check size={13} />
              <span>Yes, Remove</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRemoveConfirm(false)}
              className="gps-btn gps-btn-sm h-8 px-3 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 text-xs"
            >
              <X size={13} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Camera Capture Modal (with WebRTC live preview + Direct Android Camera App intent button) */}
      {showCameraModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Capture Student Photograph from Camera"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera size={16} className="text-teal-600 dark:text-teal-400" />
                <span className="text-xs font-black text-slate-900 dark:text-slate-100">
                  Capture Student Photo — {student.name}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseCameraModal}
                aria-label="Close camera"
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="relative w-full aspect-[3/4] max-h-80 mx-auto rounded-xl overflow-hidden bg-slate-950 border-2 border-slate-800 flex items-center justify-center">
                {!cameraError ? (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-5 text-center space-y-2 text-slate-200 text-xs">
                    <Camera size={28} className="mx-auto text-teal-400" />
                    <p className="font-bold">{cameraError}</p>
                  </div>
                )}

                {cameraStarting && (
                  <div className="absolute inset-0 bg-slate-950/75 flex items-center justify-center text-white text-xs font-bold">
                    Starting camera...
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {!cameraError && (
                  <button
                    type="button"
                    disabled={cameraStarting || processingPhoto}
                    onClick={handleCaptureFromLiveStream}
                    className="gps-btn gps-btn-sm h-10 bg-teal-600 hover:bg-teal-700 text-white"
                  >
                    <Camera size={15} />
                    <span>Capture Snapshot</span>
                  </button>
                )}

                {!cameraError && (
                  <button
                    type="button"
                    disabled={cameraStarting}
                    onClick={handleFlipCamera}
                    className="gps-btn gps-btn-sm h-10 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700"
                  >
                    <RefreshCw size={14} />
                    <span>Flip Front / Back</span>
                  </button>
                )}
              </div>

              <div className="pt-1 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="gps-btn gps-btn-sm flex-1 h-9 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Camera size={14} />
                  <span>Open Device Camera App</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseCameraModal}
                  className="gps-btn gps-btn-sm h-9 px-4 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
                >
                  <X size={14} />
                  <span>Cancel</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
