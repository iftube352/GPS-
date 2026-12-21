import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronUp,
  FileText,
  Folder,
  FolderPlus,
  ImagePlus,
  RefreshCw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_DOCUMENT_QUAD,
  ScanNormalizedRect,
  ScanPoint,
  calculateQuadStability,
  detectDocumentQuadFromRgba,
  detectDocumentQuadInRoi,
} from '../../../services/scannerImageEngine';
import { ScanLibraryService } from '../../../services/scanLibraryService';
import {
  MyScanCameraMode,
  MyScanPageDetectionMode,
  MyScanPanelView,
  MyScanSettings,
} from './myScanTypes';

interface MyScanCameraViewProps {
  lang: 'en' | 'ur';
  mode: MyScanCameraMode;
  idCardSide?: 'front' | 'back';
  onChangeMode: (mode: MyScanCameraMode) => void;
  settings: MyScanSettings;
  onUpdateSettings: (patch: Partial<MyScanSettings>) => void;
  activeFolder: string;
  onChangeFolder: (folder: string) => void;
  pageCount: number;
  lastThumbnailUrl?: string;
  hasUnfinishedSession: boolean;
  unfinishedPageCount: number;
  onRestoreUnfinished: () => void;
  onDiscardUnfinished: () => void;
  onCaptureFrame: (
    rawDataUrl: string,
    detectedCorners: ScanPoint[],
    captureMode: MyScanCameraMode,
    isAutoCapture?: boolean,
    uncertainCorners?: boolean
  ) => void;
  onImportFiles: (files: FileList) => void;
  onOpenPanel: (panel: MyScanPanelView) => void;
  onOpenOcrTtsDirect: (tab: 'ocr' | 'tts') => void;
  onExitModule: () => void;
  onSwitchCameraMode?: (nextMode: 'photo' | 'video' | 'scan' | 'barcode') => void;
}

function playShutterClickSound() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.065);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 150);
  } catch {
    // ignore Web Audio restriction
  }
}

const PageModeIcon: React.FC<{ mode: MyScanPageDetectionMode; color: string }> = ({
  mode,
  color,
}) => {
  if (mode === 'two_page') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M2.5 6.5C2.5 5.4 3.4 4.5 4.5 4.5H10.5C11.3 4.5 12 5.2 12 6V18.5C12 19.1 11.4 19.5 10.8 19.5H4.5C3.4 19.5 2.5 18.6 2.5 17.5V6.5Z"
          stroke={color}
          strokeWidth="1.5"
        />
        <path
          d="M12 6C12 5.2 12.7 4.5 13.5 4.5H19.5C20.6 4.5 21.5 5.4 21.5 6.5V17.5C21.5 18.6 20.6 19.5 19.5 19.5H13.2C12.6 19.5 12 19.1 12 18.5V6Z"
          stroke={color}
          strokeWidth="1.5"
        />
        <text x="6.2" y="14.5" fill={color} fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
          1
        </text>
        <text x="15.2" y="14.5" fill={color} fontSize="7.5" fontWeight="700" fontFamily="sans-serif">
          2
        </text>
      </svg>
    );
  }
  if (mode === 'auto_detect') {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M3 7C3 5.9 3.9 5 5 5H10.5C11.3 5 12 5.6 12 6.4V18.2C12 18.8 11.4 19.2 10.8 19.2H5C3.9 19.2 3 18.3 3 17.2V7Z"
          stroke={color}
          strokeWidth="1.5"
        />
        <path
          d="M12 6.4C12 5.6 12.7 5 13.5 5H19C20.1 5 21 5.9 21 7V17.2C21 18.3 20.1 19.2 19 19.2H13.2C12.6 19.2 12 18.8 12 18.2V6.4Z"
          stroke={color}
          strokeWidth="1.5"
        />
        <rect x="6" y="9" width="12" height="6" rx="1.2" fill={color} fillOpacity="0.16" />
        <text
          x="12"
          y="13.8"
          textAnchor="middle"
          fill={color}
          fontSize="5.6"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          AUTO
        </text>
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 5.5C5 4.7 5.7 4 6.5 4H14.5L16.5 5.2V19.2L14.5 20H6.5C5.7 20 5 19.3 5 18.5V5.5Z"
        stroke={color}
        strokeWidth="1.5"
      />
      <path d="M16.5 5.5H19V18.5H16.5" stroke={color} strokeWidth="1.3" strokeDasharray="1.8 1.8" />
      <text x="9.3" y="14.5" fill={color} fontSize="8" fontWeight="700" fontFamily="sans-serif">
        1
      </text>
    </svg>
  );
};

const IdCardStickerIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="idCardStickerBg" x1="3" y1="6" x2="25" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={active ? '#14B8A6' : '#0EA5E9'} />
        <stop offset="100%" stopColor={active ? '#0F766E' : '#0284C7'} />
      </linearGradient>
    </defs>
    {/* White sticker border */}
    <rect x="1.5" y="4.5" width="25" height="19" rx="4" fill="#FFFFFF" stroke={active ? '#24B5A3' : '#CBD5E1'} strokeWidth="1.2" />
    {/* Card gradient fill */}
    <rect x="3" y="6" width="22" height="16" rx="2.7" fill="url(#idCardStickerBg)" />
    {/* Top stripe highlight */}
    <rect x="3" y="6" width="22" height="3.2" rx="1.6" fill="#FFFFFF" fillOpacity="0.24" />
    {/* Photo portrait box */}
    <rect x="4.8" y="10.4" width="6.2" height="7.6" rx="1.2" fill="#E0F2FE" />
    <circle cx="7.9" cy="13.1" r="1.4" fill="#0369A1" />
    <path d="M5.7 17.3C5.9 15.9 6.8 15.2 7.9 15.2C9 15.2 9.9 15.9 10.1 17.3H5.7Z" fill="#0369A1" />
    {/* Gold EMV/ID chip & text lines */}
    <rect x="12.6" y="10.8" width="3.8" height="2.6" rx="0.6" fill="#FACC15" />
    <rect x="17.5" y="11.2" width="5.6" height="1.5" rx="0.75" fill="#FFFFFF" fillOpacity="0.92" />
    <rect x="12.6" y="14.7" width="10.5" height="1.4" rx="0.7" fill="#FFFFFF" fillOpacity="0.88" />
    <rect x="12.6" y="17.2" width="7.8" height="1.4" rx="0.7" fill="#FFFFFF" fillOpacity="0.72" />
  </svg>
);

const PassportStickerIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="passportStickerBg" x1="5" y1="3" x2="23" y2="25" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={active ? '#1E3A8A' : '#312E81'} />
        <stop offset="100%" stopColor={active ? '#1D4ED8' : '#1E1B4B'} />
      </linearGradient>
    </defs>
    {/* White sticker border */}
    <rect x="4.5" y="1.5" width="19" height="25" rx="3.5" fill="#FFFFFF" stroke={active ? '#FACC15' : '#CBD5E1'} strokeWidth="1.2" />
    {/* Cover gradient */}
    <rect x="6" y="3" width="16" height="22" rx="2.3" fill="url(#passportStickerBg)" />
    {/* Spine edge */}
    <rect x="6" y="3" width="2.2" height="22" rx="1.1" fill="#FFFFFF" fillOpacity="0.18" />
    {/* Top passport bar */}
    <rect x="10.2" y="6" width="9.4" height="1.6" rx="0.8" fill="#FDE047" />
    {/* Gold globe emblem */}
    <circle cx="14.9" cy="13.3" r="3.9" stroke="#FACC15" strokeWidth="1.3" fill="#FACC15" fillOpacity="0.14" />
    <ellipse cx="14.9" cy="13.3" rx="1.8" ry="3.9" stroke="#FACC15" strokeWidth="1" />
    <line x1="11.1" y1="13.3" x2="18.7" y2="13.3" stroke="#FACC15" strokeWidth="1" />
    {/* Bottom biometric symbol */}
    <rect x="11.5" y="19.6" width="6.8" height="2.2" rx="0.8" stroke="#FDE047" strokeWidth="1" />
    <circle cx="14.9" cy="20.7" r="0.65" fill="#FDE047" />
  </svg>
);

function computeGuideFrameRect(
  scanMode: MyScanCameraMode,
  vfWidth: number,
  vfHeight: number
): ScanNormalizedRect | null {
  if (scanMode !== 'id_card' && scanMode !== 'passport') return null;
  const aspect = scanMode === 'id_card' ? 1.586 : 1.42;
  const safeW = Math.max(240, vfWidth);
  const safeH = Math.max(240, vfHeight);
  let wPx = safeW * 0.84;
  let hPx = wPx / aspect;
  const maxHPx = safeH * (scanMode === 'id_card' ? 0.56 : 0.62);
  if (hPx > maxHPx) {
    hPx = maxHPx;
    wPx = hPx * aspect;
  }
  const width = Math.min(0.92, Math.max(0.45, wPx / safeW));
  const height = Math.min(0.76, Math.max(0.28, hPx / safeH));
  const x = (1 - width) / 2;
  const y = Math.max(0.14, Math.min(0.84 - height, (1 - height) * 0.46));
  return { x, y, width, height };
}

function getObjectCoverMetrics(
  vfWidth: number,
  vfHeight: number,
  videoWidth: number,
  videoHeight: number
) {
  if (!vfWidth || !vfHeight || !videoWidth || !videoHeight) {
    return { rw: vfWidth || 1, rh: vfHeight || 1, ox: 0, oy: 0 };
  }
  const scale = Math.max(vfWidth / videoWidth, vfHeight / videoHeight);
  const rw = videoWidth * scale;
  const rh = videoHeight * scale;
  return {
    rw,
    rh,
    ox: (vfWidth - rw) / 2,
    oy: (vfHeight - rh) / 2,
  };
}

export const MyScanCameraView: React.FC<MyScanCameraViewProps> = ({
  lang,
  mode,
  idCardSide = 'front',
  onChangeMode,
  settings,
  onUpdateSettings,
  activeFolder,
  onChangeFolder,
  pageCount,
  lastThumbnailUrl,
  hasUnfinishedSession,
  unfinishedPageCount,
  onRestoreUnfinished,
  onDiscardUnfinished,
  onCaptureFrame,
  onImportFiles,
  onOpenPanel,
  onOpenOcrTtsDirect,
  onExitModule,
  onSwitchCameraMode,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevQuadRef = useRef<ScanPoint[] | null>(null);
  const smoothedQuadRef = useRef<ScanPoint[] | null>(null);
  const steadyFramesRef = useRef<number>(0);
  const validLockStreakRef = useRef<number>(0);
  const invalidDropStreakRef = useRef<number>(0);
  const lastAutoCaptureAtRef = useRef<number>(0);
  const lastAutoFrameSigRef = useRef<number[]>([]);
  const latestFrameSigRef = useRef<number[]>([]);
  const countdownTimerRef = useRef<number | null>(null);

  const [flashMode, setFlashMode] = useState<'off' | 'auto' | 'on'>('off');
  const [torchSupported, setTorchSupported] = useState(false);
  const [screenFlashPulse, setScreenFlashPulse] = useState(false);

  // CRITICAL: Must NEVER auto-capture until user explicitly presses the Auto button
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState<boolean>(false);

  const [timerArmed, setTimerArmed] = useState<boolean>(false);
  const [countdownSec, setCountdownSec] = useState<number>(0);

  const [detectedQuad, setDetectedQuad] = useState<ScanPoint[]>(DEFAULT_DOCUMENT_QUAD);
  const [quadLocked, setQuadLocked] = useState<boolean>(false);
  const [quadConfidence, setQuadConfidence] = useState<number>(0.25);
  const [steadyProgress, setSteadyProgress] = useState<number>(0);
  const [vfSize, setVfSize] = useState<{ w: number; h: number }>({ w: 390, h: 480 });

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraStarting, setCameraStarting] = useState(true);
  const [shutterFlash, setShutterFlash] = useState(false);

  const [showPageModeMenu, setShowPageModeMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [folders, setFolders] = useState<string[]>(() => ScanLibraryService.getFolders());
  const [newFolderName, setNewFolderName] = useState('');

  const isDark = settings.darkMode;
  const isIdCardMode = mode === 'id_card';
  const isPassportMode = mode === 'passport';
  const isSpecialGuideMode = isIdCardMode || isPassportMode;
  const guideRect = computeGuideFrameRect(mode, vfSize.w, vfSize.h);

  useEffect(() => {
    const el = viewfinderRef.current;
    if (!el) return;
    const syncSize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setVfSize({ w: r.width, h: r.height });
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  // Reset hysteresis lock cleanly when switching between Document / ID Card / Passport modes
  useEffect(() => {
    validLockStreakRef.current = 0;
    invalidDropStreakRef.current = 0;
    steadyFramesRef.current = 0;
    smoothedQuadRef.current = null;
    setQuadLocked(false);
    setSteadyProgress(0);
  }, [mode]);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
  }, []);

  const applyTorchConstraint = useCallback(async (enableTorch: boolean) => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      const caps = (track.getCapabilities?.() || {}) as Record<string, unknown>;
      if ('torch' in caps) {
        await track.applyConstraints({
          advanced: [{ torch: enableTorch } as MediaTrackConstraintSet],
        });
      }
    } catch {
      // Ignore unsupported torch
    }
  }, []);

  const startCamera = useCallback(async () => {
    setCameraStarting(true);
    setCameraError(null);
    stopStream();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraStarting(false);
      setCameraError(
        lang === 'ur'
          ? 'اس ڈیوائس پر کیمرہ API دستیاب نہیں ہے۔ آپ گیلری سے تصاویر درآمد کر سکتے ہیں۔'
          : 'Camera hardware API is unavailable on this browser/device. Use Import from Gallery.'
      );
      return;
    }

    const resWidth =
      settings.scanResolution === 'high'
        ? 1920
        : settings.scanResolution === 'medium'
        ? 1280
        : 960;
    const resHeight =
      settings.scanResolution === 'high'
        ? 1080
        : settings.scanResolution === 'medium'
        ? 720
        : 540;

    try {
      let stream: MediaStream | null = null;
      const attempts: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: resWidth },
            height: { ideal: resHeight },
          },
          audio: false,
        },
        {
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        },
        {
          video: true,
          audio: false,
        },
      ];

      let lastErr: unknown = null;
      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastErr = err;
        }
      }

      if (!stream) {
        throw lastErr || new Error('Camera unavailable');
      }

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() || {}) as Record<string, unknown>;
      setTorchSupported(Boolean('torch' in caps));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch((): void => undefined);
      }
      if (flashMode === 'on') {
        void applyTorchConstraint(true);
      }
      setCameraStarting(false);
    } catch (err) {
      setCameraStarting(false);
      const msg = err instanceof Error ? err.message : String(err);
      setCameraError(
        msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')
          ? 'Camera permission was denied. Tap Retry or Import a page.'
          : `Could not open camera (${msg}). You can retry or import pages.`
      );
    }
  }, [applyTorchConstraint, flashMode, lang, settings.scanResolution, stopStream]);

  useEffect(() => {
    void startCamera();
    return () => {
      stopStream();
      if (countdownTimerRef.current) {
        window.clearInterval(countdownTimerRef.current);
      }
    };
  }, [startCamera, stopStream]);

  useEffect(() => {
    if (flashMode === 'on') {
      void applyTorchConstraint(true);
    } else if (flashMode === 'off') {
      void applyTorchConstraint(false);
    }
  }, [applyTorchConstraint, flashMode]);

  const mapViewRectToVideoRoi = useCallback(
    (rectNorm: ScanNormalizedRect): ScanNormalizedRect => {
      const video = videoRef.current;
      const vw = video?.videoWidth || vfSize.w;
      const vh = video?.videoHeight || vfSize.h;
      const { rw, rh, ox, oy } = getObjectCoverMetrics(vfSize.w, vfSize.h, vw, vh);
      const x1 = Math.min(0.95, Math.max(0.01, (rectNorm.x * vfSize.w - ox) / rw));
      const y1 = Math.min(0.95, Math.max(0.01, (rectNorm.y * vfSize.h - oy) / rh));
      const x2 = Math.min(0.99, Math.max(x1 + 0.1, ((rectNorm.x + rectNorm.width) * vfSize.w - ox) / rw));
      const y2 = Math.min(0.99, Math.max(y1 + 0.1, ((rectNorm.y + rectNorm.height) * vfSize.h - oy) / rh));
      return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
    },
    [vfSize.h, vfSize.w]
  );

  const executeCapture = useCallback(async (isAutoCapture = false) => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return;
    }

    if (settings.shutterSound) {
      playShutterClickSound();
    }
    if (settings.vibrateWhenScanning && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(35);
    }

    if (flashMode !== 'off') {
      if (torchSupported) {
        await applyTorchConstraint(true);
      } else {
        setScreenFlashPulse(true);
        await new Promise((r) => setTimeout(r, 100));
      }
    }

    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 150);

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const canvas = document.createElement('canvas');
    canvas.width = vw;
    canvas.height = vh;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, vw, vh);
      const jpegQuality =
        settings.scanResolution === 'high'
          ? 0.94
          : settings.scanResolution === 'medium'
          ? 0.86
          : 0.78;
      const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);

      let captureQuad: ScanPoint[];
      if (isSpecialGuideMode && guideRect) {
        const videoRoi = mapViewRectToVideoRoi(guideRect);
        captureQuad = quadLocked
          ? detectedQuad
          : [
              { x: videoRoi.x, y: videoRoi.y },
              { x: videoRoi.x + videoRoi.width, y: videoRoi.y },
              { x: videoRoi.x + videoRoi.width, y: videoRoi.y + videoRoi.height },
              { x: videoRoi.x, y: videoRoi.y + videoRoi.height },
            ];
      } else {
        captureQuad =
          settings.straighten && quadLocked
            ? detectedQuad
            : [
                { x: 0.04, y: 0.04 },
                { x: 0.96, y: 0.04 },
                { x: 0.96, y: 0.96 },
                { x: 0.04, y: 0.96 },
              ];
      }

      const effectiveMode: MyScanCameraMode = isSpecialGuideMode
        ? mode
        : settings.pageMode === 'two_page'
        ? 'two_page'
        : mode;
      const uncertain = !quadLocked || quadConfidence < 0.62;
      onCaptureFrame(dataUrl, captureQuad, effectiveMode, isAutoCapture, uncertain);
    }

    if (flashMode === 'auto' && torchSupported) {
      void applyTorchConstraint(false);
    }
    setScreenFlashPulse(false);
  }, [
    applyTorchConstraint,
    detectedQuad,
    flashMode,
    guideRect,
    isSpecialGuideMode,
    mapViewRectToVideoRoi,
    mode,
    onCaptureFrame,
    quadConfidence,
    quadLocked,
    settings.pageMode,
    settings.scanResolution,
    settings.shutterSound,
    settings.straighten,
    settings.vibrateWhenScanning,
    torchSupported,
  ]);

  const handleShutterPress = () => {
    setShowPageModeMenu(false);
    setShowMoreMenu(false);
    setShowFolderPicker(false);

    if (timerArmed && countdownSec === 0) {
      const dur = settings.customTimerSec > 0 ? settings.customTimerSec : 5;
      setCountdownSec(dur);
      if (countdownTimerRef.current) window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = window.setInterval(() => {
        setCountdownSec((prev) => {
          if (prev <= 1) {
            if (countdownTimerRef.current) {
              window.clearInterval(countdownTimerRef.current);
              countdownTimerRef.current = null;
            }
            void executeCapture();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return;
    }

    void executeCapture();
  };

  // Live Page, ID Card, and Passport Corner Detection with Temporal Anti-Flicker Hysteresis
  useEffect(() => {
    if (cameraError || cameraStarting) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;

      if (!analysisCanvasRef.current) {
        analysisCanvasRef.current = document.createElement('canvas');
      }
      const c = analysisCanvasRef.current;
      const aw = 216;
      const ah = Math.max(108, Math.round((aw * video.videoHeight) / video.videoWidth));
      if (c.width !== aw || c.height !== ah) {
        c.width = aw;
        c.height = ah;
      }
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, aw, ah);
      const rgba = ctx.getImageData(0, 0, aw, ah).data;

      // Sample 24 points for visual scene-change check (prevents duplicate auto shots)
      const sig: number[] = [];
      for (let sy = 1; sy <= 4; sy++) {
        for (let sx = 1; sx <= 6; sx++) {
          const pxIdx = (Math.floor((ah * sy) / 5) * aw + Math.floor((aw * sx) / 7)) * 4;
          sig.push(Math.round(0.3 * rgba[pxIdx] + 0.59 * rgba[pxIdx + 1] + 0.11 * rgba[pxIdx + 2]));
        }
      }
      latestFrameSigRef.current = sig;

      const detection =
        isSpecialGuideMode && guideRect
          ? (() => {
              const videoRoi = mapViewRectToVideoRoi(guideRect);
              // Expand ROI slightly (+/- 4%) so edges near guide border are cleanly found
              const paddedRoi: ScanNormalizedRect = {
                x: Math.max(0, videoRoi.x - 0.03),
                y: Math.max(0, videoRoi.y - 0.03),
                width: Math.min(1 - Math.max(0, videoRoi.x - 0.03), videoRoi.width + 0.06),
                height: Math.min(1 - Math.max(0, videoRoi.y - 0.03), videoRoi.height + 0.06),
              };
              return detectDocumentQuadInRoi(rgba, aw, ah, paddedRoi);
            })()
          : detectDocumentQuadFromRgba(rgba, aw, ah);

      const { corners, confidence } = detection;
      const stability = calculateQuadStability(prevQuadRef.current, corners);
      prevQuadRef.current = corners;

      if (confidence >= 0.62) {
        validLockStreakRef.current += 1;
        invalidDropStreakRef.current = 0;

        const prevSmooth = smoothedQuadRef.current;
        const smoothed =
          prevSmooth && prevSmooth.length === 4
            ? corners.map((pt, idx) => {
                const dx = pt.x - prevSmooth[idx].x;
                const dy = pt.y - prevSmooth[idx].y;
                // Micro-jitter deadband prevents twinkling indicators on a stationary page
                if (Math.hypot(dx, dy) < 0.008) {
                  return prevSmooth[idx];
                }
                return {
                  x: prevSmooth[idx].x * 0.62 + pt.x * 0.38,
                  y: prevSmooth[idx].y * 0.62 + pt.y * 0.38,
                };
              })
            : corners;
        smoothedQuadRef.current = smoothed;
        setDetectedQuad(smoothed);
        if (validLockStreakRef.current >= 2) {
          setQuadLocked(true);
        }
      } else {
        invalidDropStreakRef.current += 1;
        validLockStreakRef.current = 0;
        if (invalidDropStreakRef.current >= 3) {
          smoothedQuadRef.current = null;
          setQuadLocked(false);
        }
      }
      setQuadConfidence(confidence);

      // Scene change check for Auto Capture
      let changedFromLastCapture = true;
      if (lastAutoFrameSigRef.current.length === sig.length && lastAutoCaptureAtRef.current > 0) {
        let diffSum = 0;
        for (let i = 0; i < sig.length; i++) {
          diffSum += Math.abs(sig[i] - lastAutoFrameSigRef.current[i]);
        }
        const meanDiff = diffSum / sig.length;
        const elapsed = Date.now() - lastAutoCaptureAtRef.current;
        changedFromLastCapture = meanDiff >= 9 || elapsed > 6500;
      }

      // NEVER auto-capture when autoCaptureEnabled is false (default)
      if (
        autoCaptureEnabled &&
        confidence >= 0.62 &&
        stability >= 0.8 &&
        changedFromLastCapture
      ) {
        steadyFramesRef.current += 1;
        setSteadyProgress(Math.min(1, steadyFramesRef.current / 3));
        const now = Date.now();
        if (steadyFramesRef.current >= 3 && now - lastAutoCaptureAtRef.current > 2100) {
          steadyFramesRef.current = 0;
          setSteadyProgress(0);
          lastAutoCaptureAtRef.current = now;
          lastAutoFrameSigRef.current = sig.slice();
          void executeCapture(true);
        }
      } else {
        steadyFramesRef.current = 0;
        setSteadyProgress(0);
      }
    }, 240);

    return () => window.clearInterval(interval);
  }, [
    autoCaptureEnabled,
    cameraError,
    cameraStarting,
    executeCapture,
    guideRect,
    isSpecialGuideMode,
    mapViewRectToVideoRoi,
  ]);

  const selectPageMode = (nextPageMode: MyScanPageDetectionMode) => {
    onUpdateSettings({ pageMode: nextPageMode });
    if (nextPageMode === 'two_page') {
      onChangeMode('two_page');
    } else {
      onChangeMode('document');
    }
    setShowPageModeMenu(false);
  };

  const pillStatusText =
    countdownSec > 0
      ? `Capturing in ${countdownSec}s...`
      : isIdCardMode
      ? autoCaptureEnabled
        ? quadLocked
          ? `ID Card (${idCardSide === 'back' ? 'Back' : 'Front'}) · Hold steady...`
          : `Align ID Card ${idCardSide === 'back' ? 'Back' : 'Front'} inside frame`
        : `ID Card (${idCardSide === 'back' ? 'Back' : 'Front'}) · Tap shutter`
      : isPassportMode
      ? autoCaptureEnabled
        ? quadLocked
          ? 'Passport detected · Hold steady...'
          : 'Align Passport inside frame'
        : 'Passport · Tap shutter to scan'
      : autoCaptureEnabled
      ? quadLocked
        ? steadyProgress > 0
          ? 'Page detected · Auto-capturing...'
          : 'Auto ON · Hold page steady...'
        : 'Auto ON · Show page or book...'
      : quadLocked
      ? 'Corners locked · Ready to scan'
      : 'Looking for something to scan...';

  const ringCircumference = 2 * Math.PI * 31;
  const ringOffset = ringCircumference * (1 - steadyProgress);
  const toolbarIconColor = isDark ? '#E5E7EB' : '#4B5563';

  // Map live detected video corners -> viewfinder % coordinates for crisp corner indicators
  const displayCorners = (() => {
    const video = videoRef.current;
    const vw = video?.videoWidth || vfSize.w;
    const vh = video?.videoHeight || vfSize.h;
    const { rw, rh, ox, oy } = getObjectCoverMetrics(vfSize.w, vfSize.h, vw, vh);
    return detectedQuad.map((p) => ({
      x: Math.min(99, Math.max(1, ((p.x * rw + ox) / Math.max(1, vfSize.w)) * 100)),
      y: Math.min(99, Math.max(1, ((p.y * rh + oy) / Math.max(1, vfSize.h)) * 100)),
    }));
  })();

  return (
    <div
      data-testid="my-scan-camera-view"
      className={`relative flex flex-col w-full h-full min-h-[100dvh] overflow-hidden select-none ${
        isDark ? 'bg-[#121417] text-white' : 'bg-white text-slate-900'
      }`}
    >
      {screenFlashPulse && (
        <div className="fixed inset-0 z-50 bg-white pointer-events-none opacity-90" />
      )}
      {shutterFlash && (
        <div className="fixed inset-0 z-40 bg-white/30 pointer-events-none transition-opacity" />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onImportFiles(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* TOP ~60%: CLEAN FULL-BLEED VFLAT CAMERA VIEWFINDER */}
      <div
        ref={viewfinderRef}
        onClick={() => {
          setShowPageModeMenu(false);
          setShowMoreMenu(false);
          setShowFolderPicker(false);
        }}
        className="relative flex-1 min-h-0 w-full bg-black overflow-hidden flex items-center justify-center"
      >
        {/* Top-left Back button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onExitModule();
          }}
          aria-label="Back"
          className="absolute top-3 left-3 z-30 w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 text-white/90 flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>

        {/* Camera Mode Switcher Strip when embedded inside Gallery -> Camera */}
        {onSwitchCameraMode && !(hasUnfinishedSession && unfinishedPageCount > 0) && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-1.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15"
          >
            {(
              [
                { id: 'photo', label: lang === 'ur' ? 'فوٹو' : 'PHOTO' },
                { id: 'video', label: lang === 'ur' ? 'ویڈیو' : 'VIDEO' },
                { id: 'scan', label: lang === 'ur' ? 'اسکین' : 'SCAN' },
                { id: 'barcode', label: 'QR' },
              ] as const
            ).map((tab) => {
              const active = tab.id === 'scan';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchCameraMode(tab.id)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black tracking-wide transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FACC15] text-slate-950'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Top-Right Make PDF pill once pages have been scanned */}
        {pageCount > 0 && !(hasUnfinishedSession && unfinishedPageCount > 0) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenPanel('pdf_export');
            }}
            data-testid="my-scan-top-make-pdf-btn"
            className="absolute top-14 right-3 z-30 px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <FileText size={14} />
            <span>Make PDF ({pageCount})</span>
          </button>
        )}

        {/* Unfinished session banner */}
        {hasUnfinishedSession && unfinishedPageCount > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-3 right-3 left-14 z-30 px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-between gap-2 shadow-lg"
          >
            <span className="text-[11px] font-bold truncate">
              Resume {unfinishedPageCount} scanned page(s)?
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onRestoreUnfinished}
                className="px-2.5 py-0.5 rounded-md bg-slate-950 text-white text-[10px] font-bold cursor-pointer"
              >
                Restore
              </button>
              <button
                type="button"
                onClick={onDiscardUnfinished}
                className="px-2 py-0.5 rounded-md bg-white/80 text-slate-900 text-[10px] font-semibold cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {cameraError ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 max-w-xs mx-4 p-5 rounded-2xl bg-slate-900/95 border border-slate-700 text-center space-y-3 shadow-2xl text-white"
          >
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#24B5A3]/20 text-[#24B5A3] flex items-center justify-center">
              <Camera size={24} />
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">{cameraError}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void startCamera()}
                className="min-h-[38px] px-4 rounded-full bg-[#24B5A3] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Retry</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-4 rounded-full bg-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus size={14} />
                <span>Import</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* ID Card / Passport Dedicated Cutout Mask & Proportion Guide */}
            {isSpecialGuideMode && guideRect && (
              <div
                data-testid={isIdCardMode ? 'id-card-guide-overlay' : 'passport-guide-overlay'}
                className="absolute inset-0 pointer-events-none z-10"
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="w-full h-full"
                >
                  {/* Dimmed background leaving ONLY target guide area bright */}
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    fill="rgba(0,0,0,0.68)"
                    d={`M0 0 H100 V100 H0 Z M${(guideRect.x * 100).toFixed(2)} ${(
                      guideRect.y * 100
                    ).toFixed(2)} H${((guideRect.x + guideRect.width) * 100).toFixed(2)} V${(
                      (guideRect.y + guideRect.height) *
                      100
                    ).toFixed(2)} H${(guideRect.x * 100).toFixed(2)} Z`}
                  />
                  {/* Crisp guide rectangle */}
                  <rect
                    x={guideRect.x * 100}
                    y={guideRect.y * 100}
                    width={guideRect.width * 100}
                    height={guideRect.height * 100}
                    fill="none"
                    stroke={isIdCardMode ? '#24B5A3' : '#FACC15'}
                    strokeWidth="0.55"
                    strokeDasharray="2.4 1.6"
                  />
                  {/* Subtle non-country-specific layout guides */}
                  {isIdCardMode ? (
                    <>
                      <rect
                        x={(guideRect.x + guideRect.width * 0.06) * 100}
                        y={(guideRect.y + guideRect.height * 0.22) * 100}
                        width={guideRect.width * 0.24 * 100}
                        height={guideRect.height * 0.56 * 100}
                        rx="0.8"
                        fill="none"
                        stroke="rgba(255,255,255,0.38)"
                        strokeWidth="0.35"
                      />
                      <line
                        x1={(guideRect.x + guideRect.width * 0.36) * 100}
                        y1={(guideRect.y + guideRect.height * 0.32) * 100}
                        x2={(guideRect.x + guideRect.width * 0.9) * 100}
                        y2={(guideRect.y + guideRect.height * 0.32) * 100}
                        stroke="rgba(255,255,255,0.32)"
                        strokeWidth="0.35"
                      />
                      <line
                        x1={(guideRect.x + guideRect.width * 0.36) * 100}
                        y1={(guideRect.y + guideRect.height * 0.5) * 100}
                        x2={(guideRect.x + guideRect.width * 0.85) * 100}
                        y2={(guideRect.y + guideRect.height * 0.5) * 100}
                        stroke="rgba(255,255,255,0.26)"
                        strokeWidth="0.35"
                      />
                    </>
                  ) : (
                    <>
                      {/* Passport photo & Machine-Readable Zone placeholder guides */}
                      <rect
                        x={(guideRect.x + guideRect.width * 0.06) * 100}
                        y={(guideRect.y + guideRect.height * 0.2) * 100}
                        width={guideRect.width * 0.22 * 100}
                        height={guideRect.height * 0.48 * 100}
                        rx="0.8"
                        fill="none"
                        stroke="rgba(250,204,21,0.42)"
                        strokeWidth="0.35"
                      />
                      <line
                        x1={(guideRect.x + guideRect.width * 0.06) * 100}
                        y1={(guideRect.y + guideRect.height * 0.78) * 100}
                        x2={(guideRect.x + guideRect.width * 0.94) * 100}
                        y2={(guideRect.y + guideRect.height * 0.78) * 100}
                        stroke="rgba(250,204,21,0.4)"
                        strokeWidth="0.35"
                        strokeDasharray="1.8 1.2"
                      />
                      <line
                        x1={(guideRect.x + guideRect.width * 0.06) * 100}
                        y1={(guideRect.y + guideRect.height * 0.88) * 100}
                        x2={(guideRect.x + guideRect.width * 0.94) * 100}
                        y2={(guideRect.y + guideRect.height * 0.88) * 100}
                        stroke="rgba(250,204,21,0.4)"
                        strokeWidth="0.35"
                        strokeDasharray="1.8 1.2"
                      />
                    </>
                  )}
                </svg>

                {/* Crisp Corner Framing Ticks & Header Label for Special Frame */}
                <div
                  style={{
                    left: `${guideRect.x * 100}%`,
                    top: `${Math.max(6, guideRect.y * 100 - 5.5)}%`,
                    width: `${guideRect.width * 100}%`,
                  }}
                  className="absolute flex items-center justify-center"
                >
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tracking-wide shadow ${
                      isIdCardMode
                        ? 'bg-[#24B5A3] text-slate-950'
                        : 'bg-[#FACC15] text-slate-950'
                    }`}
                  >
                    {isIdCardMode
                      ? `ID CARD · ${idCardSide === 'back' ? 'BACK SIDE' : 'FRONT SIDE'}`
                      : 'PASSPORT · DOCUMENT GUIDE'}
                  </span>
                </div>
              </div>
            )}

            {/* Two-Page Guide when Two Pages mode selected (Document/Book only) */}
            {!isSpecialGuideMode && settings.pageMode === 'two_page' && (
              <div className="absolute inset-y-6 left-1/2 -translate-x-1/2 w-[1px] border-l-2 border-dashed border-[#24B5A3]/90 pointer-events-none z-10 flex items-end justify-center pb-2">
                <span className="px-2 py-0.5 rounded-full bg-black/75 text-[#24B5A3] text-[10px] font-semibold whitespace-nowrap">
                  {settings.twoPageOrder === 'right_first' ? '2 | 1' : '1 | 2'}
                </span>
              </div>
            )}

            {/* Live vFlat-Style Accurate 4-Corner Indicators (Shown ONLY when locked onto real boundaries) */}
            {quadLocked && (
              <svg
                data-testid="live-corner-indicators"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none z-15"
              >
                {/* Faint hairline perimeter connecting the 4 corners */}
                <polygon
                  points={displayCorners.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')}
                  fill={isSpecialGuideMode ? 'rgba(36, 181, 163, 0.08)' : 'rgba(36, 181, 163, 0.06)'}
                  stroke={steadyProgress > 0 ? '#FACC15' : '#24B5A3'}
                  strokeOpacity="0.55"
                  strokeWidth="0.45"
                  strokeLinejoin="round"
                />
                {/* Precise L-bracket + corner dot at each of the 4 detected vertices */}
                {displayCorners.map((pt, idx) => {
                  const prev = displayCorners[(idx + 3) % 4];
                  const next = displayCorners[(idx + 1) % 4];
                  const armLen = 4.2;
                  const toPrevLen = Math.max(0.01, Math.hypot(prev.x - pt.x, prev.y - pt.y));
                  const toNextLen = Math.max(0.01, Math.hypot(next.x - pt.x, next.y - pt.y));
                  const ax = pt.x + ((prev.x - pt.x) / toPrevLen) * Math.min(armLen, toPrevLen * 0.25);
                  const ay = pt.y + ((prev.y - pt.y) / toPrevLen) * Math.min(armLen, toPrevLen * 0.25);
                  const bx = pt.x + ((next.x - pt.x) / toNextLen) * Math.min(armLen, toNextLen * 0.25);
                  const by = pt.y + ((next.y - pt.y) / toNextLen) * Math.min(armLen, toNextLen * 0.25);
                  const strokeCol = steadyProgress > 0 ? '#FACC15' : '#24B5A3';
                  return (
                    <g key={idx}>
                      <path
                        d={`M${ax.toFixed(2)} ${ay.toFixed(2)} L${pt.x.toFixed(2)} ${pt.y.toFixed(
                          2
                        )} L${bx.toFixed(2)} ${by.toFixed(2)}`}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth="1.05"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="1.15"
                        fill={strokeCol}
                        stroke="#FFFFFF"
                        strokeWidth="0.35"
                      />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Status Pill positioned cleanly below ID/Passport cutout or center in Doc mode */}
            <div
              className={`absolute left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-black/75 text-white text-[12px] font-medium whitespace-nowrap shadow-md pointer-events-none ${
                isSpecialGuideMode ? 'bottom-3' : 'top-[42%] -translate-y-1/2'
              }`}
            >
              {pillStatusText}
            </div>

            {countdownSec > 0 && (
              <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                <div className="w-20 h-20 rounded-full bg-black/70 text-white text-4xl font-bold flex items-center justify-center">
                  {countdownSec}
                </div>
              </div>
            )}
          </>
        )}

        {/* POPOVER 1: PAGE MODE DARK MENU (Screenshot 5 exact look) */}
        {showPageModeMenu && (
          <div
            onClick={(e) => e.stopPropagation()}
            data-testid="my-scan-page-mode-menu"
            className="absolute bottom-2 left-2.5 z-30 w-[196px] rounded-xl bg-[#161616]/95 backdrop-blur-md text-white shadow-2xl overflow-hidden divide-y divide-white/10"
          >
            {[
              { id: 'single' as const, label: 'Single Page' },
              { id: 'two_page' as const, label: 'Two Pages' },
              { id: 'auto_detect' as const, label: 'Auto-Detect' },
            ].map((item) => {
              const active = settings.pageMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPageMode(item.id)}
                  className={`w-full px-4 py-3.5 flex items-center gap-3.5 text-left text-[14px] font-medium cursor-pointer transition-colors ${
                    active ? 'bg-white/12 text-[#24B5A3]' : 'hover:bg-white/8 text-white'
                  }`}
                >
                  <PageModeIcon mode={item.id} color={active ? '#24B5A3' : '#FFFFFF'} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* POPOVER 2: "..." MORE OPTIONS OVERLAY CARD (Screenshot 3 exact look) */}
        {showMoreMenu && (
          <div
            onClick={(e) => e.stopPropagation()}
            data-testid="my-scan-more-menu"
            className="absolute inset-x-4 bottom-2.5 z-30 rounded-2xl bg-[#141414]/92 backdrop-blur-md text-white shadow-2xl border border-white/10 overflow-hidden"
          >
            {/* Top 2-column row: Shutter sound | Settings */}
            <div className="grid grid-cols-2 py-4 border-b border-white/10">
              <button
                type="button"
                onClick={() => onUpdateSettings({ shutterSound: !settings.shutterSound })}
                className="flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
              >
                {settings.shutterSound ? (
                  <Volume2 size={21} className="text-[#24B5A3]" />
                ) : (
                  <VolumeX size={21} className="text-white" />
                )}
                <span className="text-[13px] font-medium text-center leading-tight">
                  Shutter{'\n'}sound
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenPanel('settings');
                }}
                className="flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
              >
                <Settings size={21} className="text-white" />
                <span className="text-[13px] font-medium">Settings</span>
              </button>
            </div>

            {/* Send to PC / PDF Export */}
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                onOpenPanel('pdf_export');
              }}
              className="w-full px-4 py-3 text-left border-b border-white/10 hover:bg-white/5 cursor-pointer"
            >
              <div className="text-[14px] font-medium text-white">Send to PC</div>
              <div className="text-[11.5px] text-white/70 mt-0.5">
                Save scans directly to your computer.
              </div>
            </button>

            {/* Enhance colors toggle */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-white">Enhance colors</div>
                <div className="text-[11.5px] text-white/70 mt-0.5 leading-snug">
                  Boosts color saturation and contrast for improved image clarity.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enhanceColors}
                aria-label="Enhance colors"
                onClick={() => onUpdateSettings({ enhanceColors: !settings.enhanceColors })}
                className={`relative inline-flex items-center w-[46px] h-[26px] rounded-full shrink-0 cursor-pointer transition-colors ${
                  settings.enhanceColors ? 'bg-[#24B5A3]' : 'bg-white/25'
                }`}
              >
                <span
                  className={`inline-block w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
                    settings.enhanceColors ? 'translate-x-[23px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            {/* Remove fingers toggle */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-white">Remove fingers</div>
                <div className="text-[11.5px] text-white/70 mt-0.5 leading-snug">
                  Removes visible fingers from scans.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.removeFingers}
                aria-label="Remove fingers"
                onClick={() => onUpdateSettings({ removeFingers: !settings.removeFingers })}
                className={`relative inline-flex items-center w-[46px] h-[26px] rounded-full shrink-0 cursor-pointer transition-colors ${
                  settings.removeFingers ? 'bg-[#24B5A3]' : 'bg-white/25'
                }`}
              >
                <span
                  className={`inline-block w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
                    settings.removeFingers ? 'translate-x-[23px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            {/* Straighten toggle */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-white">Straighten</div>
                <div className="text-[11.5px] text-white/70 mt-0.5 leading-snug">
                  Adjusts alignment for straighter results.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.straighten}
                aria-label="Straighten"
                onClick={() => onUpdateSettings({ straighten: !settings.straighten })}
                className={`relative inline-flex items-center w-[46px] h-[26px] rounded-full shrink-0 cursor-pointer transition-colors ${
                  settings.straighten ? 'bg-[#24B5A3]' : 'bg-white/25'
                }`}
              >
                <span
                  className={`inline-block w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
                    settings.straighten ? 'translate-x-[23px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            {/* Bottom 2-column row: Studio / OCR | Import */}
            <div className="grid grid-cols-2 divide-x divide-white/10 py-3.5">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  if (pageCount > 0) {
                    onOpenPanel('pdf_export');
                  } else {
                    onOpenOcrTtsDirect('ocr');
                  }
                }}
                className="flex items-center justify-center gap-2 text-[13px] font-medium hover:opacity-85 cursor-pointer px-2"
              >
                <span>{pageCount > 0 ? `PDF Studio (${pageCount})` : 'OCR & Tools'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  fileInputRef.current?.click();
                }}
                className="flex items-center justify-center gap-2 text-[13px] font-medium hover:opacity-85 cursor-pointer px-2"
              >
                <ImagePlus size={18} />
                <span>Import</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ~40%: CLEAN VFLAT WHITE PANEL (5-ICON BAR + SHUTTER DOCK) */}
      <div
        className={`shrink-0 flex flex-col justify-between ${
          isDark ? 'bg-[#121417] text-slate-100' : 'bg-white text-[#111827]'
        }`}
      >
        {/* Row 1: Fixed 7-Button Equal-Sized Scan Toolbar */}
        <div
          className={`w-full overflow-x-auto no-scrollbar border-t ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div
            data-testid="scan-toolbar-7-row"
            className="grid grid-cols-7 min-w-[336px] w-full items-stretch"
          >
            {/* 1. Book / Page Mode Button (Original Icon & Callback Preserved) */}
            <button
              type="button"
              data-testid="scan-toolbar-book-btn"
              onClick={() => {
                setShowMoreMenu(false);
                setShowFolderPicker(false);
                setShowPageModeMenu((v) => !v);
              }}
              aria-label="Page scan mode"
              className="h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:opacity-80"
            >
              <div className="h-[26px] flex items-center justify-center">
                <PageModeIcon
                  mode={settings.pageMode}
                  color={
                    showPageModeMenu || (!isSpecialGuideMode && settings.pageMode === 'two_page')
                      ? '#24B5A3'
                      : toolbarIconColor
                  }
                />
              </div>
              <span
                className={`text-[9.5px] leading-none font-semibold whitespace-nowrap ${
                  !isSpecialGuideMode
                    ? isDark
                      ? 'text-slate-200'
                      : 'text-slate-700'
                    : isDark
                    ? 'text-slate-400'
                    : 'text-slate-500'
                }`}
              >
                Book
              </span>
            </button>

            {/* 2. Flash Toggle (Original Icon & Callback Preserved) */}
            <button
              type="button"
              data-testid="scan-toolbar-flash-btn"
              onClick={() =>
                setFlashMode((m) => (m === 'off' ? 'auto' : m === 'auto' ? 'on' : 'off'))
              }
              aria-label={`Flash ${flashMode}`}
              className="h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:opacity-80"
            >
              <div className="h-[26px] flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
                    stroke={
                      flashMode === 'on'
                        ? '#F59E0B'
                        : flashMode === 'auto'
                        ? '#24B5A3'
                        : toolbarIconColor
                    }
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  {flashMode === 'off' && (
                    <line
                      x1="4"
                      y1="5"
                      x2="20"
                      y2="19"
                      stroke={toolbarIconColor}
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  )}
                  {flashMode === 'auto' && (
                    <text
                      x="18"
                      y="19"
                      fill="#24B5A3"
                      fontSize="7"
                      fontWeight="800"
                      fontFamily="sans-serif"
                    >
                      A
                    </text>
                  )}
                </svg>
              </div>
              <span className="text-[9.5px] leading-none font-semibold whitespace-nowrap text-slate-500 dark:text-slate-300">
                {flashMode === 'on' ? 'Flash On' : flashMode === 'auto' ? 'Auto Fl' : 'Flash'}
              </span>
            </button>

            {/* 3. Clock / Timer Toggle (Original Icon & Callback Preserved) */}
            <button
              type="button"
              data-testid="scan-toolbar-timer-btn"
              onClick={() => setTimerArmed((t) => !t)}
              aria-label="Toggle timer"
              className="h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:opacity-80"
            >
              <div className="h-[26px] flex items-center justify-center">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
                  <circle
                    cx="12"
                    cy="13"
                    r="7.5"
                    stroke={timerArmed ? '#24B5A3' : '#CBD5E1'}
                    strokeWidth="1.6"
                  />
                  <path
                    d="M9.5 3.5H14.5M12 13V9.5"
                    stroke={timerArmed ? '#24B5A3' : '#CBD5E1'}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <span
                className={`text-[9.5px] leading-none font-semibold whitespace-nowrap ${
                  timerArmed ? 'text-[#24B5A3]' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                {timerArmed ? `${settings.customTimerSec || 5}s` : 'Timer'}
              </span>
            </button>

            {/* 4. Auto Capture Pill Button (Original Icon & Callback Preserved) */}
            <button
              type="button"
              data-testid="my-scan-auto-capture-btn"
              aria-pressed={autoCaptureEnabled}
              onClick={() => {
                setAutoCaptureEnabled((prev) => {
                  const next = !prev;
                  if (!next) {
                    steadyFramesRef.current = 0;
                    setSteadyProgress(0);
                  }
                  return next;
                });
              }}
              aria-label={autoCaptureEnabled ? 'Disable Auto Capture' : 'Enable Auto Capture'}
              className="h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <div className="h-[26px] flex items-center justify-center">
                <div
                  className={`relative px-2 py-1 rounded-full transition-all flex items-center justify-center gap-0.5 shadow-xs ${
                    autoCaptureEnabled
                      ? 'bg-[#FACC15] text-[#111827] ring-1 ring-[#CA8A04] shadow-[0_0_10px_rgba(250,204,21,0.5)]'
                      : isDark
                      ? 'bg-slate-900 text-slate-100 border border-slate-600 hover:bg-slate-800'
                      : 'bg-[#111827] text-white border border-black hover:bg-black'
                  }`}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <circle
                      cx="12"
                      cy="12"
                      r="8.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeDasharray="3.2 2.4"
                    />
                    <path
                      d="M12 6.8L13.35 10.65L17.2 12L13.35 13.35L12 17.2L10.65 13.35L6.8 12L10.65 10.65L12 6.8Z"
                      fill="currentColor"
                    />
                  </svg>
                </div>
              </div>
              <span
                className={`text-[9.5px] leading-none font-bold whitespace-nowrap ${
                  autoCaptureEnabled
                    ? 'text-[#CA8A04]'
                    : isDark
                    ? 'text-slate-200'
                    : 'text-slate-700'
                }`}
              >
                Auto
              </span>
            </button>

            {/* 5. NEW ID Card Mode Button (Sticker-Style Icon) */}
            <button
              type="button"
              data-testid="scan-toolbar-id-card-btn"
              aria-pressed={isIdCardMode}
              onClick={() => {
                setShowPageModeMenu(false);
                setShowMoreMenu(false);
                setShowFolderPicker(false);
                onChangeMode(
                  isIdCardMode
                    ? settings.pageMode === 'two_page'
                      ? 'two_page'
                      : 'document'
                    : 'id_card'
                );
              }}
              aria-label="ID Card Scan Mode"
              className={`h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                isIdCardMode ? 'bg-[#24B5A3]/12' : 'hover:opacity-85'
              }`}
            >
              <div className="h-[26px] flex items-center justify-center">
                <IdCardStickerIcon active={isIdCardMode} />
              </div>
              <span
                className={`text-[9.5px] leading-none font-semibold whitespace-nowrap ${
                  isIdCardMode
                    ? 'text-[#0F766E] dark:text-[#24B5A3] font-bold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                ID Card
              </span>
            </button>

            {/* 6. NEW Passport Mode Button (Sticker-Style Icon) */}
            <button
              type="button"
              data-testid="scan-toolbar-passport-btn"
              aria-pressed={isPassportMode}
              onClick={() => {
                setShowPageModeMenu(false);
                setShowMoreMenu(false);
                setShowFolderPicker(false);
                onChangeMode(
                  isPassportMode
                    ? settings.pageMode === 'two_page'
                      ? 'two_page'
                      : 'document'
                    : 'passport'
                );
              }}
              aria-label="Passport Scan Mode"
              className={`h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                isPassportMode ? 'bg-[#FACC15]/15' : 'hover:opacity-85'
              }`}
            >
              <div className="h-[26px] flex items-center justify-center">
                <PassportStickerIcon active={isPassportMode} />
              </div>
              <span
                className={`text-[9.5px] leading-none font-semibold whitespace-nowrap ${
                  isPassportMode
                    ? 'text-[#B45309] dark:text-[#FACC15] font-bold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Passport
              </span>
            </button>

            {/* 7. More (...) Menu Button (Original Icon & Callback Preserved) */}
            <button
              type="button"
              data-testid="scan-toolbar-more-btn"
              onClick={() => {
                setShowPageModeMenu(false);
                setShowFolderPicker(false);
                setShowMoreMenu((v) => !v);
              }}
              aria-label="More options"
              className="h-[58px] w-full px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer hover:opacity-80"
            >
              <div className="h-[26px] flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <circle
                    cx="12"
                    cy="12"
                    r="8.8"
                    stroke={showMoreMenu ? '#24B5A3' : toolbarIconColor}
                    strokeWidth="1.5"
                  />
                  <circle cx="8.5" cy="12" r="1.1" fill={showMoreMenu ? '#24B5A3' : toolbarIconColor} />
                  <circle cx="12" cy="12" r="1.1" fill={showMoreMenu ? '#24B5A3' : toolbarIconColor} />
                  <circle cx="15.5" cy="12" r="1.1" fill={showMoreMenu ? '#24B5A3' : toolbarIconColor} />
                </svg>
              </div>
              <span
                className={`text-[9.5px] leading-none font-semibold whitespace-nowrap ${
                  showMoreMenu ? 'text-[#24B5A3]' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                More
              </span>
            </button>
          </div>
        </div>

        {/* Row 2: Shutter Dock matching Screenshot 4 spatial rhythm */}
        <div className="relative px-4 pt-6 pb-5 flex items-center justify-between max-w-md w-full mx-auto">
          {/* Folder Dropdown Popover above Default Folder Pill */}
          {showFolderPicker && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute bottom-14 left-3 z-30 w-56 rounded-xl border shadow-xl p-2 space-y-1 ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-100'
                  : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {folders.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      onChangeFolder(f);
                      setShowFolderPicker(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium cursor-pointer ${
                      activeFolder === f
                        ? 'bg-[#24B5A3]/15 text-[#24B5A3] font-semibold'
                        : isDark
                        ? 'hover:bg-slate-800'
                        : 'hover:bg-slate-100'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="flex gap-1 pt-1 border-t border-slate-200/60">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder..."
                  className={`flex-1 min-w-0 rounded-lg px-2 py-1 text-xs border ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newFolderName.trim()) return;
                    const updated = ScanLibraryService.addFolder(newFolderName.trim());
                    setFolders(updated);
                    onChangeFolder(newFolderName.trim());
                    setNewFolderName('');
                    setShowFolderPicker(false);
                  }}
                  aria-label="Create Folder"
                  className="px-2 rounded-lg bg-[#24B5A3] text-white flex items-center justify-center cursor-pointer"
                >
                  <FolderPlus size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Left Slot: Latest Scan Preview Card + Default Folder Pill Below */}
          <div className="flex flex-col items-center gap-2.5 w-28">
            <button
              type="button"
              onClick={() => onOpenPanel(pageCount > 0 ? 'editor' : 'library')}
              aria-label="Open captured scan or library"
              className={`relative w-[58px] h-[74px] rounded-[4px] border overflow-hidden flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                isDark
                  ? 'bg-slate-800 border-slate-700'
                  : 'bg-[#F8FAFC] border-slate-200 shadow-xs'
              }`}
            >
              {lastThumbnailUrl ? (
                <img
                  src={lastThumbnailUrl}
                  alt="Latest scanned page"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-8 h-10 rounded-[2px] border border-dashed border-slate-300" />
              )}
              {pageCount > 1 && (
                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                  {pageCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowFolderPicker((s) => !s)}
              className={`px-3 py-1 rounded-full border text-[12px] font-medium flex items-center gap-1 whitespace-nowrap max-w-[126px] cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-200'
                  : 'bg-white border-slate-200 text-[#475569] shadow-2xs'
              }`}
            >
              <span className="truncate">{activeFolder}</span>
              <ChevronUp size={13} className="shrink-0" />
            </button>
          </div>

          {/* Center Slot: Signature Clean Circular Shutter Button */}
          <div className="flex flex-col items-center justify-center -mt-6">
            <button
              type="button"
              disabled={Boolean(cameraError)}
              onClick={handleShutterPress}
              aria-label="Capture Document Scan"
              className="relative w-[72px] h-[72px] flex items-center justify-center disabled:opacity-40 active:scale-95 transition-transform cursor-pointer focus:outline-none"
            >
              {autoCaptureEnabled && steadyProgress > 0 && (
                <svg
                  width="72"
                  height="72"
                  viewBox="0 0 74 74"
                  className="absolute inset-0 -rotate-90 pointer-events-none"
                >
                  <circle
                    cx="37"
                    cy="37"
                    r="31"
                    fill="none"
                    stroke="#24B5A3"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-[stroke-dashoffset] duration-200"
                  />
                </svg>
              )}
              <div
                className={`w-[64px] h-[64px] rounded-full border-[4px] flex items-center justify-center ${
                  isDark
                    ? 'bg-slate-100 border-slate-500'
                    : 'bg-white border-[#D1D5DB]'
                }`}
              />
            </button>
          </div>

          {/* Right Slot: Folder Library Button (or Make PDF when pages captured) */}
          <div className="flex flex-col items-center justify-center w-28 -mt-6">
            <button
              type="button"
              onClick={() => onOpenPanel(pageCount > 0 ? 'pdf_export' : 'library')}
              aria-label={pageCount > 0 ? `Make PDF (${pageCount})` : 'Open Library'}
              className="flex flex-col items-center justify-center gap-1 cursor-pointer hover:opacity-80 px-3 py-2"
            >
              {pageCount > 0 ? (
                <FileText size={24} strokeWidth={1.8} className="text-[#0D9488]" />
              ) : (
                <Folder
                  size={24}
                  strokeWidth={1.6}
                  className={isDark ? 'text-slate-300' : 'text-[#526071]'}
                />
              )}
              <span
                className={`text-[12.5px] font-semibold ${
                  pageCount > 0
                    ? 'text-[#0D9488] font-bold'
                    : isDark
                    ? 'text-slate-300'
                    : 'text-[#526071]'
                }`}
              >
                {pageCount > 0 ? `Make PDF (${pageCount})` : 'Library'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
