import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  QrCode,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { StaffMember } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  parseTeacherQrPayload,
  resolveStaffAvatarSrc,
} from '../../../services/teacherIdCardService';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { FormattedDateInput } from '../../common/FormattedDateInput';
import { DateFormatter } from '../../../utils/dateFormatter';

interface TeacherQrAttendanceModalProps {
  isOpen: boolean;
  targetDate?: string;
  onClose: () => void;
  onAttendanceUpdated: () => void;
  lang?: 'en' | 'ur';
}

export const TeacherQrAttendanceModal: React.FC<TeacherQrAttendanceModalProps> = ({
  isOpen,
  targetDate,
  onClose,
  onAttendanceUpdated,
  lang = 'en',
}) => {
  const [scanDate, setScanDate] = useState<string>(
    () => targetDate || DateFormatter.todayIso()
  );
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{
    type: 'success' | 'duplicate' | 'error';
    message: string;
    staff?: StaffMember;
    timestamp?: string;
  } | null>(null);
  const [manualToken, setManualToken] = useState('');
  const [selectedTestStaffId, setSelectedTestStaffId] = useState('');
  const [sessionScans, setSessionScans] = useState<
    Array<{ staff: StaffMember; timestamp: string; alreadyScanned: boolean }>
  >([]);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isScanningRef = useRef(false);
  const lastDebounceRef = useRef<Record<string, number>>({});
  const scanDateRef = useRef(scanDate);
  scanDateRef.current = scanDate;

  const stopCamera = async () => {
    if (scannerRef.current && isScanningRef.current) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore camera cleanup errors
      } finally {
        isScanningRef.current = false;
        setCameraActive(false);
      }
    }
  };

  useOverlayBackHandler(
    isOpen,
    () => {
      stopCamera();
      onClose();
    },
    'teacher_qr_scanner_modal'
  );

  useEffect(() => {
    if (targetDate) {
      setScanDate(targetDate);
    }
  }, [targetDate]);

  const playChime = (ok: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(ok ? 880 : 280, ctx.currentTime);
      if (ok) {
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.14);
      }
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } catch {
      // ignore autoplay restriction
    }
  };

  const handleQrPayloadDetected = (rawPayload: string, bypassDebounce = false) => {
    const clean = (rawPayload || '').trim();
    if (!clean) {
      playChime(false);
      setScanFeedback({
        type: 'error',
        message: 'Please scan or enter a valid Teacher ID QR token.',
      });
      return;
    }

    const now = Date.now();
    if (
      !bypassDebounce &&
      lastDebounceRef.current[clean] &&
      now - lastDebounceRef.current[clean] < 3000
    ) {
      return;
    }
    lastDebounceRef.current[clean] = now;

    const activeDate = scanDateRef.current || DateFormatter.todayIso();
    const staffList = StorageService.getOfficialTeachers();
    const parsed = parseTeacherQrPayload(clean, staffList);

    if (!parsed.valid || !parsed.staff) {
      playChime(false);
      setScanFeedback({
        type: 'error',
        message: parsed.reason || 'Unknown QR code rejected.',
      });
      return;
    }

    const result = StorageService.recordTeacherQrAttendanceScan(
      parsed.staff,
      activeDate,
      clean
    );

    if (result.alreadyScanned) {
      playChime(false);
      setScanFeedback({
        type: 'duplicate',
        message: `Already Scanned Today (${activeDate}) at ${result.timestamp} — duplicate scan blocked.`,
        staff: parsed.staff,
        timestamp: result.timestamp,
      });
      return;
    }

    playChime(true);
    setScanFeedback({
      type: 'success',
      message: `${parsed.staff.name} marked Present at ${result.timestamp}.`,
      staff: parsed.staff,
      timestamp: result.timestamp,
    });
    setSessionScans((prev) => [
      { staff: parsed.staff!, timestamp: result.timestamp, alreadyScanned: false },
      ...prev.filter((item) => item.staff.id !== parsed.staff!.id),
    ]);
    onAttendanceUpdated();
  };

  const startCamera = async () => {
    try {
      setCameraError(null);
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode('teacher-qr-reader');
      }

      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        setCameraError('No video camera detected on this device.');
        return;
      }

      const backCamera = cameras.find(
        (c) =>
          c.label.toLowerCase().includes('back') ||
          c.label.toLowerCase().includes('rear')
      );
      const cameraId = backCamera ? backCamera.id : cameras[0].id;

      await scannerRef.current.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
        },
        (decodedText) => {
          handleQrPayloadDetected(decodedText, false);
        },
        () => {
          // ignore frame parse misses
        }
      );

      isScanningRef.current = true;
      setCameraActive(true);
    } catch {
      setCameraActive(false);
      setCameraError(
        'Camera preview unavailable or blocked in browser sandbox. Use manual QR verification below.'
      );
    }
  };

  useEffect(() => {
    if (isOpen) {
      setScanFeedback(null);
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const staffList = StorageService.getOfficialTeachers();

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 animate-fade-in">
      <div className="bg-white w-full max-w-xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 bg-[#05583a] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#e6df19] text-[#05583a]">
              <QrCode size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black leading-tight">
                {lang === 'ur'
                  ? 'اساتذہ کیو آر حاضری سکینر'
                  : 'Teacher QR Attendance Scanner'}
              </h3>
              <p className="text-[11px] text-emerald-100 font-semibold">
                Scan official KP Service ID Card QR • Duplicate &amp; Student QR protection enabled
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="gps-btn-icon bg-white/15 hover:bg-white/25 text-white border-white/20"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5 flex-1">
          {/* Date Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <div>
              <span className="text-xs font-black text-slate-800 block">
                Attendance Date
              </span>
              <span className="text-[10px] font-semibold text-slate-500">
                Each teacher QR can be scanned once per date
              </span>
            </div>
            <FormattedDateInput
              value={scanDate}
              onChange={setScanDate}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
            />
          </div>

          {/* Camera Container */}
          <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-700 p-3 text-center space-y-2">
            <div
              id="teacher-qr-reader"
              className="w-full max-w-[320px] mx-auto rounded-xl overflow-hidden min-h-[180px] bg-slate-950 flex items-center justify-center text-xs text-slate-400"
            />
            <div className="flex flex-wrap items-center justify-center gap-2">
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
                >
                  Stop Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                >
                  <Camera size={14} />
                  <span>Start / Retry Camera</span>
                </button>
              )}
            </div>
            {cameraError && (
              <div className="text-[11px] font-semibold text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded-xl px-3 py-2">
                {cameraError}
              </div>
            )}
          </div>

          {/* Scan Result Feedback Card */}
          {scanFeedback && (
            <div
              className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
                scanFeedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : scanFeedback.type === 'duplicate'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }`}
            >
              {scanFeedback.staff ? (
                <img
                  src={resolveStaffAvatarSrc(scanFeedback.staff)}
                  alt={scanFeedback.staff.name}
                  className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <ShieldAlert size={20} />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-xs font-black">
                  {scanFeedback.type === 'success' && (
                    <>
                      <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                      <span>QR Attendance Marked Present</span>
                    </>
                  )}
                  {scanFeedback.type === 'duplicate' && (
                    <>
                      <AlertCircle size={15} className="text-amber-700 shrink-0" />
                      <span>Already Scanned Today (Blocked Duplicate)</span>
                    </>
                  )}
                  {scanFeedback.type === 'error' && (
                    <>
                      <ShieldAlert size={15} className="text-rose-700 shrink-0" />
                      <span>Invalid / Unrecognized QR Rejected</span>
                    </>
                  )}
                </div>

                {scanFeedback.staff && (
                  <div className="text-xs font-bold">
                    {scanFeedback.staff.name} • {scanFeedback.staff.designation} (P.No:{' '}
                    {scanFeedback.staff.personalNo || '—'})
                  </div>
                )}

                <div className="text-[11px] font-semibold">{scanFeedback.message}</div>
              </div>
            </div>
          )}

          {/* Manual QR Verification / Hardware Fallback */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
            <div className="text-xs font-black text-slate-800">
              Manual / Handheld Scanner Token Verification
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="Paste or scan token e.g. GPS-CHAMBAI-TID:st-1|00800702"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono bg-white"
              />
              <button
                type="button"
                onClick={() => handleQrPayloadDetected(manualToken, true)}
                className="gps-btn gps-btn-sm bg-[#05583a] hover:bg-emerald-800 text-white border-[#05583a] shrink-0"
              >
                <UserCheck size={14} />
                <span>Verify QR Token</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <select
                value={selectedTestStaffId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedTestStaffId(id);
                  const found = staffList.find((s) => s.id === id);
                  if (found?.qrToken) setManualToken(found.qrToken);
                }}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="">Select Registered Teacher ID Card QR...</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.designation}) — {s.qrToken}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Session Check-ins List */}
          {sessionScans.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2">
              <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Clock size={14} className="text-emerald-700" />
                <span>Recorded in This Session ({sessionScans.length})</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {sessionScans.map((entry) => (
                  <div
                    key={entry.staff.id}
                    className="flex items-center justify-between bg-emerald-50/60 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs"
                  >
                    <span className="font-bold text-slate-900">
                      {entry.staff.name} ({entry.staff.designation})
                    </span>
                    <span className="font-mono font-bold text-emerald-800">
                      Present · {entry.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
