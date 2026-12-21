import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Flashlight,
  Focus,
  Folder,
  History,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ScanLine,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Sticker,
  Sun,
  SwitchCamera,
  Trash2,
  Upload,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  saveFileToGpsChambaiFolder,
  shareDocumentOrFile,
} from '../../services/printAndFileService';
import { extractVideoThumbnailDataUrl } from '../../utils/videoThumbnail';
import { StorageService } from '../../services/storage';
import { ActiveScreen } from '../../types';
import {
  SCAN_SUBMODES,
  DEFAULT_SCAN_ADJUSTMENTS,
  ScanAdjustments,
  ScanFilterPresetId,
  ScanSubMode,
  combineIdCardFrontBackToA4,
  renderEnhancedScanDataUrl,
} from '../../services/scannerImageEngine';
import { ScanLibraryService } from '../../services/scanLibraryService';
import {
  CameraScanStudioModal,
  StudioBatchPage,
  StudioTabId,
} from './CameraScanStudioModal';
import { MyScanModule } from './MyScan/MyScanModule';
import {
  StickerVaultFile,
  StickerVaultService,
} from '../../services/stickerVaultService';
import { DateFormatter } from '../../utils/dateFormatter';

interface CameraModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
  initialMode?: CameraMode;
}

type CameraMode = 'photo' | 'video' | 'scan' | 'barcode';
type CameraFilterId =
  | 'normal'
  | 'warm'
  | 'cool'
  | 'vivid'
  | 'bw'
  | 'pastel'
  | 'golden'
  | 'cinema'
  | 'emerald'
  | 'night';

interface CameraFilterOption {
  id: CameraFilterId;
  label: string;
  cssFilter: string;
  tintColor?: string;
  tintAlpha?: number;
  swatch: string;
}

interface StoredStickerItem {
  id: string;
  name: string;
  dataUrl: string;
  isUploaded?: boolean;
}

interface PlacedSticker {
  id: string;
  dataUrl: string;
  xPct: number; // 0..100
  yPct: number; // 0..100
  sizePct: number; // 10..80 (% of stage width)
  rotationDeg: number; // -180..180
}

interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

interface DetectedBarcodeHighlight {
  rawValue: string;
  format: string;
  points: NormalizedPoint[];
}

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
  focusMode?: string[];
  exposureCompensation?: { min: number; max: number; step?: number };
}

interface QrHistoryEntry {
  id: string;
  value: string;
  format: string;
  timestamp: string;
  matchedLabel?: string;
}

interface NativeBarcodeDetectorResult {
  rawValue?: string;
  format?: string;
  cornerPoints?: Array<{ x: number; y: number }>;
  boundingBox?: { x: number; y: number; width: number; height: number };
}

interface NativeBarcodeDetector {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement | ImageBitmap
  ) => Promise<NativeBarcodeDetectorResult[]>;
}

const STICKERS_STORAGE_KEY = 'gps_chambai_camera_uploaded_stickers_v2';
const LEGACY_STICKERS_KEY = 'gps_chambai_camera_stickers_v1';
const QR_HISTORY_STORAGE_KEY = 'gps_chambai_qr_scan_history_v1';

const ZOOM_PRESETS = [1, 2, 5, 10, 20, 30] as const;

const CAMERA_FILTERS: CameraFilterOption[] = [
  {
    id: 'normal',
    label: 'Normal',
    cssFilter: 'none',
    swatch: 'linear-gradient(135deg, #334155, #64748b)',
  },
  {
    id: 'warm',
    label: 'Warm',
    cssFilter: 'saturate(1.22) contrast(1.06) brightness(1.04) sepia(0.14)',
    tintColor: 'rgba(251, 146, 60, 0.10)',
    tintAlpha: 0.1,
    swatch: 'linear-gradient(135deg, #f97316, #fbbf24)',
  },
  {
    id: 'cool',
    label: 'Cool',
    cssFilter: 'saturate(1.10) contrast(1.08) brightness(1.03) hue-rotate(-8deg)',
    tintColor: 'rgba(56, 189, 248, 0.12)',
    tintAlpha: 0.12,
    swatch: 'linear-gradient(135deg, #0284c7, #38bdf8)',
  },
  {
    id: 'vivid',
    label: 'Vivid',
    cssFilter: 'saturate(1.48) contrast(1.16) brightness(1.04)',
    swatch: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
  },
  {
    id: 'bw',
    label: 'B&W',
    cssFilter: 'grayscale(1) contrast(1.24) brightness(1.04)',
    swatch: 'linear-gradient(135deg, #111827, #9ca3af)',
  },
  {
    id: 'pastel',
    label: 'Pastel',
    cssFilter: 'saturate(0.92) contrast(0.94) brightness(1.12)',
    tintColor: 'rgba(244, 114, 182, 0.10)',
    tintAlpha: 0.1,
    swatch: 'linear-gradient(135deg, #f9a8d4, #fde68a)',
  },
  {
    id: 'golden',
    label: 'Golden',
    cssFilter: 'sepia(0.28) saturate(1.35) contrast(1.08) brightness(1.05)',
    tintColor: 'rgba(245, 158, 11, 0.14)',
    tintAlpha: 0.14,
    swatch: 'linear-gradient(135deg, #d97706, #fde047)',
  },
  {
    id: 'cinema',
    label: 'Cinema',
    cssFilter: 'contrast(1.20) saturate(1.14) brightness(0.95)',
    tintColor: 'rgba(20, 184, 166, 0.10)',
    tintAlpha: 0.1,
    swatch: 'linear-gradient(135deg, #0f766e, #f59e0b)',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    cssFilter: 'saturate(1.26) contrast(1.10) hue-rotate(6deg)',
    tintColor: 'rgba(16, 185, 129, 0.12)',
    tintAlpha: 0.12,
    swatch: 'linear-gradient(135deg, #059669, #34d399)',
  },
  {
    id: 'night',
    label: 'Night Crisp',
    cssFilter: 'brightness(1.20) contrast(1.18) saturate(1.12)',
    swatch: 'linear-gradient(135deg, #1e1b4b, #4338ca)',
  },
];

const PRESET_SCHOOL_STICKERS: StoredStickerItem[] = [
  {
    id: 'stk_star_badge',
    name: 'Star Student',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
          <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#ef4444"/></linearGradient></defs>
          <circle cx="90" cy="90" r="82" fill="url(#g)" stroke="#ffffff" stroke-width="8"/>
          <polygon points="90,28 106,66 148,70 116,97 126,138 90,116 54,138 64,97 32,70 74,66" fill="#fef08a"/>
          <text x="90" y="160" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="16">GPS CHAMBAI</text>
        </svg>`
      ),
  },
  {
    id: 'stk_school_crest',
    name: 'GPS Kohat Seal',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="#065f46" stroke="#fbbf24" stroke-width="10"/>
          <circle cx="100" cy="100" r="72" fill="none" stroke="#a7f3d0" stroke-width="3" stroke-dasharray="6 4"/>
          <text x="100" y="88" text-anchor="middle" fill="#fde047" font-family="sans-serif" font-weight="900" font-size="22">GPS CHAMBAI</text>
          <text x="100" y="114" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="16">KOHAT • 16454</text>
          <text x="100" y="140" text-anchor="middle" fill="#a7f3d0" font-family="sans-serif" font-weight="700" font-size="12">KP EDUCATION</text>
        </svg>`
      ),
  },
  {
    id: 'stk_top_achiever',
    name: 'First Position',
    dataUrl:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 96">
          <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0f766e"/><stop offset="100%" stop-color="#059669"/></linearGradient></defs>
          <rect x="6" y="6" width="208" height="84" rx="42" fill="url(#b)" stroke="#fde047" stroke-width="6"/>
          <text x="110" y="45" text-anchor="middle" fill="#fde047" font-family="sans-serif" font-weight="900" font-size="22">EXCELLENT</text>
          <text x="110" y="70" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="700" font-size="13">GPS CHAMBAI KOHAT</text>
        </svg>`
      ),
  },
];

function loadSavedUploadedStickers(): StoredStickerItem[] {
  try {
    const raw = localStorage.getItem(STICKERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item: StoredStickerItem) =>
            item &&
            typeof item.dataUrl === 'string' &&
            !/rainbow07|studio\s*sj/i.test(item.name || '')
        );
      }
    }
    // Migrate legacy user-uploaded stickers if any (skip any old Rainbow07 sticker)
    const legacy = localStorage.getItem(LEGACY_STICKERS_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (item: StoredStickerItem) =>
              item &&
              typeof item.dataUrl === 'string' &&
              !/rainbow07|studio\s*sj/i.test(item.name || '')
          )
          .map((item: StoredStickerItem) => ({ ...item, isUploaded: true }));
      }
    }
  } catch {
    // ignore
  }
  return [];
}

/**
 * Automatic document quad edge detector using Sobel luminance gradients across 4 directional quadrants.
 * Returns normalized TL, TR, BR, BL coordinates + a confidence score (0..1).
 */
function detectDocumentQuadFromSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  workCanvas: HTMLCanvasElement
): { corners: NormalizedPoint[]; confidence: number } {
  const sampleSize = 180;
  workCanvas.width = sampleSize;
  workCanvas.height = sampleSize;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      corners: [
        { x: 0.08, y: 0.08 },
        { x: 0.92, y: 0.08 },
        { x: 0.92, y: 0.92 },
        { x: 0.08, y: 0.92 },
      ],
      confidence: 0,
    };
  }

  ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  const gray = new Float32Array(sampleSize * sampleSize);
  for (let i = 0; i < sampleSize * sampleSize; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  const grad = new Float32Array(sampleSize * sampleSize);
  let strongEdgeCount = 0;
  for (let y = 2; y < sampleSize - 2; y++) {
    for (let x = 2; x < sampleSize - 2; x++) {
      const idx = y * sampleSize + x;
      const gx =
        -gray[(y - 1) * sampleSize + (x - 1)] +
        gray[(y - 1) * sampleSize + (x + 1)] -
        2 * gray[y * sampleSize + (x - 1)] +
        2 * gray[y * sampleSize + (x + 1)] -
        gray[(y + 1) * sampleSize + (x - 1)] +
        gray[(y + 1) * sampleSize + (x + 1)];
      const gy =
        -gray[(y - 1) * sampleSize + (x - 1)] -
        2 * gray[(y - 1) * sampleSize + x] -
        gray[(y - 1) * sampleSize + (x + 1)] +
        gray[(y + 1) * sampleSize + (x - 1)] +
        2 * gray[(y + 1) * sampleSize + x] +
        gray[(y + 1) * sampleSize + (x + 1)];
      const mag = Math.hypot(gx, gy);
      grad[idx] = mag;
      if (mag > 85) strongEdgeCount++;
    }
  }

  const half = Math.floor(sampleSize / 2);
  const margin = 4;

  const findCorner = (
    xStart: number,
    xEnd: number,
    yStart: number,
    yEnd: number,
    scoreFn: (x: number, y: number, edge: number) => number,
    fallback: NormalizedPoint
  ): { point: NormalizedPoint; peak: number } => {
    let bestX = fallback.x * sampleSize;
    let bestY = fallback.y * sampleSize;
    let bestScore = -Infinity;
    let peakEdge = 0;

    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const edge = grad[y * sampleSize + x];
        if (edge < 58) continue;
        const s = scoreFn(x, y, edge);
        if (s > bestScore) {
          bestScore = s;
          bestX = x;
          bestY = y;
          peakEdge = edge;
        }
      }
    }

    return {
      point: {
        x: Math.min(0.97, Math.max(0.03, bestX / sampleSize)),
        y: Math.min(0.97, Math.max(0.03, bestY / sampleSize)),
      },
      peak: peakEdge,
    };
  };

  const tl = findCorner(
    margin,
    half - 4,
    margin,
    half - 4,
    (x, y, edge) => edge * 1.15 + ((sampleSize - x) + (sampleSize - y)) * 1.9,
    { x: 0.1, y: 0.1 }
  );
  const tr = findCorner(
    half + 4,
    sampleSize - margin,
    margin,
    half - 4,
    (x, y, edge) => edge * 1.15 + (x + (sampleSize - y)) * 1.9,
    { x: 0.9, y: 0.1 }
  );
  const br = findCorner(
    half + 4,
    sampleSize - margin,
    half + 4,
    sampleSize - margin,
    (x, y, edge) => edge * 1.15 + (x + y) * 1.9,
    { x: 0.9, y: 0.9 }
  );
  const bl = findCorner(
    margin,
    half - 4,
    half + 4,
    sampleSize - margin,
    (x, y, edge) => edge * 1.15 + ((sampleSize - x) + y) * 1.9,
    { x: 0.1, y: 0.9 }
  );

  const corners = [tl.point, tr.point, br.point, bl.point];
  // Compute polygon area in normalized coordinates (shoelace)
  const area =
    0.5 *
    Math.abs(
      corners[0].x * corners[1].y -
        corners[1].x * corners[0].y +
        corners[1].x * corners[2].y -
        corners[2].x * corners[1].y +
        corners[2].x * corners[3].y -
        corners[3].x * corners[2].y +
        corners[3].x * corners[0].y -
        corners[0].x * corners[3].y
    );

  const peaksFound = [tl.peak, tr.peak, br.peak, bl.peak].filter((p) => p >= 58).length;
  const edgeDensity = strongEdgeCount / (sampleSize * sampleSize);

  const confidence =
    peaksFound === 4 && area >= 0.18 && area <= 0.92 && edgeDensity > 0.015
      ? Math.min(1, 0.55 + area * 0.45)
      : Math.max(0, peaksFound * 0.14);

  return { corners, confidence };
}

function quadMaxDelta(a: NormalizedPoint[], b: NormalizedPoint[]): number {
  let maxD = 0;
  for (let i = 0; i < 4; i++) {
    const d = Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

function loadQrScanHistory(): QrHistoryEntry[] {
  try {
    const raw = localStorage.getItem(QR_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QrHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export const CameraModule: React.FC<CameraModuleProps> = ({
  lang,
  onBack,
  onNavigate,
  initialMode,
}) => {
  const [mode, setMode] = useState<CameraMode>(initialMode || 'photo');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  // Zoom 1x .. 30x & Exposure Compensation (-2 .. +2)
  const [zoom, setZoom] = useState<number>(1);
  const [showZoomSlider, setShowZoomSlider] = useState<boolean>(false);
  const [hwZoomRange, setHwZoomRange] = useState<{ min: number; max: number } | null>(null);
  const [exposureValue, setExposureValue] = useState<number>(0);
  const [showExposureSlider, setShowExposureSlider] = useState<boolean>(false);
  const [hwExposureRange, setHwExposureRange] = useState<{ min: number; max: number } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  // Filters tray state (replaces removed Rainbow07)
  const [selectedFilterId, setSelectedFilterId] = useState<CameraFilterId>('normal');
  const [showFilterStrip, setShowFilterStrip] = useState<boolean>(false);

  // Stickers drawer & stage state (uploaded stickers + presets + resize small/large)
  const [uploadedStickers, setUploadedStickers] = useState<StoredStickerItem[]>(() =>
    loadSavedUploadedStickers()
  );
  const [vaultStickers, setVaultStickers] = useState<StickerVaultFile[]>(() =>
    StickerVaultService.getCameraStickers()
  );
  const [vaultBorderFrames, setVaultBorderFrames] = useState<StickerVaultFile[]>(() =>
    StickerVaultService.getBorderFrames()
  );
  const [activeBorderFrame, setActiveBorderFrame] = useState<StickerVaultFile | null>(null);
  const [placedStickers, setPlacedStickers] = useState<PlacedSticker[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [showStickerSheet, setShowStickerSheet] = useState<boolean>(false);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState<string | null>(null);
  const [lastThumbUrl, setLastThumbUrl] = useState<string | null>(null);

  // Video recording state (+ Pause / Resume)
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedVideoBlob, setRecordedVideoBlob] = useState<Blob | null>(null);
  const [videoSchoolFrame, setVideoSchoolFrame] = useState<boolean>(false);
  const [videoMicMutedNotice, setVideoMicMutedNotice] = useState<boolean>(false);

  const pinchStickerStartSizeRef = useRef<number>(28);

  // Document Scanner & Integrated Studio state
  const [autoScanEnabled, setAutoScanEnabled] = useState<boolean>(true);
  const [liveScanCorners, setLiveScanCorners] = useState<NormalizedPoint[]>([
    { x: 0.12, y: 0.14 },
    { x: 0.88, y: 0.14 },
    { x: 0.88, y: 0.86 },
    { x: 0.12, y: 0.86 },
  ]);
  const [scanLockProgress, setScanLockProgress] = useState<number>(0); // 0..100
  const [scanConfidence, setScanConfidence] = useState<number>(0);
  const [scanSourceDataUrl, setScanSourceDataUrl] = useState<string | null>(null);
  const [scanCorners, setScanCorners] = useState<NormalizedPoint[]>([
    { x: 0.08, y: 0.08 },
    { x: 0.92, y: 0.08 },
    { x: 0.92, y: 0.92 },
    { x: 0.08, y: 0.92 },
  ]);
  const [scannedResultUrl, setScannedResultUrl] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState<boolean>(false);
  const [studioInitialTab, setStudioInitialTab] = useState<StudioTabId>('enhance');
  const [savedScansCount, setSavedScansCount] = useState<number>(
    () => ScanLibraryService.getAllItems().filter((i) => !i.deletedAt).length
  );

  // Upgraded Scanner Pro Studio state
  const [scanSubMode, setScanSubMode] = useState<ScanSubMode>('document');
  const [scanFilterId, setScanFilterId] = useState<ScanFilterPresetId>('magic_pro');
  const [scanAdjustments, setScanAdjustments] = useState<ScanAdjustments>(DEFAULT_SCAN_ADJUSTMENTS);
  const [batchPages, setBatchPages] = useState<StudioBatchPage[]>([]);
  const [idCardFrontUrl, setIdCardFrontUrl] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState('');

  // QR / Barcode auto-focusing, history & safety confirmation state
  const [qrResult, setQrResult] = useState<string | null>(null);
  const [qrFormat, setQrFormat] = useState<string>('QR / BARCODE');
  const [qrScanningActive, setQrScanningActive] = useState<boolean>(true);
  const [qrHighlight, setQrHighlight] = useState<DetectedBarcodeHighlight | null>(null);
  const [qrHistory, setQrHistory] = useState<QrHistoryEntry[]>(() => loadQrScanHistory());
  const [showQrHistoryModal, setShowQrHistoryModal] = useState<boolean>(false);
  const [confirmClearQrHistory, setConfirmClearQrHistory] = useState<boolean>(false);
  const [confirmDeleteQrEntryId, setConfirmDeleteQrEntryId] = useState<string | null>(null);
  const [pendingExternalUrl, setPendingExternalUrl] = useState<string | null>(null);
  const [focusReticle, setFocusReticle] = useState<{ xPct: number; yPct: number; key: number } | null>(
    null
  );

  // Camera hardware state
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const streamRequestIdRef = useRef<number>(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scanWorkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const stickerImageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const draggingStickerRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);
  const resizingStickerRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origSizePct: number;
  } | null>(null);

  // Stability refs for Auto-Scan
  const smoothedCornersRef = useRef<NormalizedPoint[]>([
    { x: 0.12, y: 0.14 },
    { x: 0.88, y: 0.14 },
    { x: 0.88, y: 0.86 },
    { x: 0.12, y: 0.86 },
  ]);
  const lastStableCornersRef = useRef<NormalizedPoint[] | null>(null);
  const stableStreakRef = useRef<number>(0);
  const autoCaptureCooldownRef = useRef<number>(0);

  // File input fallbacks
  const nativePhotoCaptureRef = useRef<HTMLInputElement | null>(null);
  const nativeVideoCaptureRef = useRef<HTMLInputElement | null>(null);
  const nativeScanPickRef = useRef<HTMLInputElement | null>(null);
  const nativeQrImagePickRef = useRef<HTMLInputElement | null>(null);
  const stickerUploadInputRef = useRef<HTMLInputElement | null>(null);
  const borderUploadInputRef = useRef<HTMLInputElement | null>(null);

  const activeFilter = useMemo(
    () => CAMERA_FILTERS.find((f) => f.id === selectedFilterId) || CAMERA_FILTERS[0],
    [selectedFilterId]
  );

  const selectedSticker = useMemo(
    () => placedStickers.find((s) => s.id === selectedStickerId) || null,
    [placedStickers, selectedStickerId]
  );

  const digitalZoomScale = useMemo(() => {
    if (!hwZoomRange) return zoom;
    if (zoom <= hwZoomRange.max) return 1;
    return Number((zoom / hwZoomRange.max).toFixed(2));
  }, [zoom, hwZoomRange]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Persist user uploaded stickers
  useEffect(() => {
    try {
      localStorage.setItem(STICKERS_STORAGE_KEY, JSON.stringify(uploadedStickers.slice(0, 30)));
    } catch {
      // ignore storage quota
    }
  }, [uploadedStickers]);

  // Preload placed sticker images & active border frame for crisp canvas drawing
  useEffect(() => {
    placedStickers.forEach((stk) => {
      if (!stickerImageCacheRef.current.has(stk.dataUrl)) {
        const im = new Image();
        im.onload = () => stickerImageCacheRef.current.set(stk.dataUrl, im);
        im.src = stk.dataUrl;
      }
    });
    if (activeBorderFrame && !stickerImageCacheRef.current.has(activeBorderFrame.dataUrl)) {
      const im = new Image();
      im.onload = () => stickerImageCacheRef.current.set(activeBorderFrame.dataUrl, im);
      im.src = activeBorderFrame.dataUrl;
    }
  }, [placedStickers, activeBorderFrame]);

  // Sync stickers & border frames dynamically with Gallery -> Stickers & Files
  useEffect(() => {
    const syncVault = () => {
      setVaultStickers(StickerVaultService.getCameraStickers());
      setVaultBorderFrames(StickerVaultService.getBorderFrames());
    };
    window.addEventListener('gps-sticker-vault-updated', syncVault);
    return () => window.removeEventListener('gps-sticker-vault-updated', syncVault);
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setTorchOn(false);
  }, []);

  const applyFocusMode = useCallback(async (track: MediaStreamTrack, focus: 'continuous' | 'single-shot') => {
    try {
      const caps = track.getCapabilities?.() as ExtendedTrackCapabilities | undefined;
      if (caps?.focusMode && caps.focusMode.includes(focus)) {
        await track.applyConstraints({
          advanced: [{ focusMode: focus } as MediaTrackConstraintSet],
        });
      }
    } catch {
      // hardware focus constraint not supported on all WebViews
    }
  }, []);

  const startCameraStream = useCallback(async () => {
    const reqId = ++streamRequestIdRef.current;
    stopCameraStream();
    setCameraError(null);
    setVideoMicMutedNotice(false);

    if (mode === 'scan') {
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        lang === 'ur'
          ? 'لائیو کیمرہ اس ڈیوائس پر دستیاب نہیں۔ نیچے سے فوٹو یا گیلری منتخب کریں۔'
          : 'Live camera preview unavailable here. Use the shutter or gallery button to capture from phone camera.'
      );
      return;
    }

    const candidates: Array<{ constraints: MediaStreamConstraints; micMutedFallback: boolean }> =
      mode === 'video'
        ? [
            {
              constraints: {
                video: {
                  facingMode: { ideal: facingMode },
                  width: { ideal: 1920 },
                  height: { ideal: 1080 },
                },
                audio: true,
              },
              micMutedFallback: false,
            },
            {
              constraints: {
                video: {
                  facingMode: { ideal: facingMode },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
                audio: true,
              },
              micMutedFallback: false,
            },
            {
              constraints: {
                video: {
                  facingMode: { ideal: facingMode },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
                audio: false,
              },
              micMutedFallback: true,
            },
            {
              constraints: {
                video: { facingMode: { ideal: facingMode } },
                audio: false,
              },
              micMutedFallback: true,
            },
            {
              constraints: {
                video: true,
                audio: false,
              },
              micMutedFallback: true,
            },
          ]
        : [
            {
              constraints: {
                video: {
                  facingMode: { ideal: facingMode },
                  width: { ideal: 1920 },
                  height: { ideal: 1080 },
                },
                audio: false,
              },
              micMutedFallback: false,
            },
            {
              constraints: {
                video: {
                  facingMode: { ideal: facingMode },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
                audio: false,
              },
              micMutedFallback: false,
            },
            {
              constraints: {
                video: { facingMode: { ideal: facingMode } },
                audio: false,
              },
              micMutedFallback: false,
            },
            {
              constraints: {
                video: true,
                audio: false,
              },
              micMutedFallback: false,
            },
          ];

    let acquiredStream: MediaStream | null = null;
    let usedMicFallback = false;

    for (const candidate of candidates) {
      if (reqId !== streamRequestIdRef.current) return;
      try {
        acquiredStream = await navigator.mediaDevices.getUserMedia(candidate.constraints);
        usedMicFallback = candidate.micMutedFallback;
        break;
      } catch {
        // Try next constraint fallback
      }
    }

    if (reqId !== streamRequestIdRef.current) {
      acquiredStream?.getTracks().forEach((tr) => tr.stop());
      return;
    }

    if (!acquiredStream) {
      setCameraError(
        lang === 'ur'
          ? 'کیمرہ پرمیشن کی ضرورت ہے۔ نیچے بٹن سے فون کا کیمرہ استعمال کریں۔'
          : 'Camera permission needed. Allow Camera access or tap capture to use phone camera.'
      );
      return;
    }

    try {
      streamRef.current = acquiredStream;
      setVideoMicMutedNotice(mode === 'video' && usedMicFallback);

      const videoTrack = acquiredStream.getVideoTracks()[0];
      if (videoTrack) {
        const caps = videoTrack.getCapabilities?.() as ExtendedTrackCapabilities | undefined;
        setTorchSupported(Boolean(caps?.torch));
        if (caps?.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max > 1) {
          setHwZoomRange({ min: caps.zoom.min || 1, max: caps.zoom.max });
        } else {
          setHwZoomRange(null);
        }
        if (caps?.exposureCompensation && typeof caps.exposureCompensation.max === 'number') {
          setHwExposureRange({
            min: caps.exposureCompensation.min ?? -2,
            max: caps.exposureCompensation.max ?? 2,
          });
        } else {
          setHwExposureRange(null);
        }
        await applyFocusMode(videoTrack, 'continuous');
      }

      if (videoRef.current) {
        videoRef.current.srcObject = acquiredStream;
        await videoRef.current.play().catch(() => {});
      }
      if (compositeCanvasRef.current && compositeCanvasRef.current.width === 0) {
        compositeCanvasRef.current.width = 1280;
        compositeCanvasRef.current.height = 720;
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        lang === 'ur'
          ? 'کیمرہ پرمیشن کی ضرورت ہے۔ نیچے بٹن سے فون کا کیمرہ استعمال کریں۔'
          : 'Camera permission needed. Allow Camera access or tap capture to use phone camera.'
      );
    }
  }, [applyFocusMode, facingMode, lang, mode, stopCameraStream]);

  useEffect(() => {
    void startCameraStream();
    return () => {
      stopCameraStream();
    };
  }, [startCameraStream, stopCameraStream]);

  // Apply zoom 1x..30x to hardware camera track when zoom changes
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track || !hwZoomRange) return;
    const hwVal = Math.min(hwZoomRange.max, Math.max(hwZoomRange.min, zoom));
    track
      .applyConstraints({
        advanced: [{ zoom: hwVal } as MediaTrackConstraintSet],
      })
      .catch(() => {});
  }, [zoom, hwZoomRange]);

  // Apply hardware exposure compensation when supported by device lens
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track || !hwExposureRange) return;
    const hwVal = Math.min(hwExposureRange.max, Math.max(hwExposureRange.min, exposureValue));
    track
      .applyConstraints({
        advanced: [{ exposureCompensation: hwVal } as unknown as MediaTrackConstraintSet],
      })
      .catch(() => {});
  }, [exposureValue, hwExposureRange]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      showToast(lang === 'ur' ? 'فلیش دستیاب نہیں ہے' : 'Flash/Torch not supported on this lens');
    }
  };

  // Tap-to-focus on live camera viewfinder
  const handleStageTapToFocus = async (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingStickerRef.current || resizingStickerRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-sticker-node="true"]')) return;
    setSelectedStickerId(null);

    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setFocusReticle({ xPct, yPct, key: Date.now() });

    const track = streamRef.current?.getVideoTracks()?.[0];
    if (track) {
      await applyFocusMode(track, 'single-shot');
      setTimeout(() => {
        void applyFocusMode(track, 'continuous');
      }, 900);
    }
  };

  useEffect(() => {
    if (!focusReticle) return;
    const t = setTimeout(() => setFocusReticle(null), 1100);
    return () => clearTimeout(t);
  }, [focusReticle]);

  // Pinch-to-zoom handlers (2-finger resize when sticker is selected, otherwise 1x..30x camera zoom)
  const handleStageTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      if (selectedStickerId && (mode === 'photo' || mode === 'video')) {
        const activeStk = placedStickers.find((s) => s.id === selectedStickerId);
        pinchStickerStartSizeRef.current = activeStk?.sizePct ?? 28;
      } else {
        pinchStartZoomRef.current = zoom;
      }
    }
  };

  const handleStageTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current && pinchStartDistRef.current > 10) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const curDist = Math.hypot(dx, dy);
      const ratio = curDist / pinchStartDistRef.current;
      if (selectedStickerId && (mode === 'photo' || mode === 'video')) {
        const nextSize = Math.min(
          85,
          Math.max(10, Math.round(pinchStickerStartSizeRef.current * ratio))
        );
        setPlacedStickers((prev) =>
          prev.map((s) => (s.id === selectedStickerId ? { ...s, sizePct: nextSize } : s))
        );
      } else {
        const nextZoom = Math.min(
          30,
          Math.max(1, Number((pinchStartZoomRef.current * ratio).toFixed(1)))
        );
        setZoom(nextZoom);
      }
    }
  };

  const handleStageTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  // Timer during video recording (pauses cleanly when isRecordingPaused is true)
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    if (isRecordingPaused) return;
    const id = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording, isRecordingPaused]);

  const effectiveCssFilter = useMemo(() => {
    const expFilter =
      exposureValue !== 0 ? `brightness(${(1 + exposureValue * 0.14).toFixed(2)})` : '';
    const joined = [
      activeFilter.cssFilter !== 'none' ? activeFilter.cssFilter : '',
      expFilter,
    ]
      .filter(Boolean)
      .join(' ');
    return joined || 'none';
  }, [activeFilter.cssFilter, exposureValue]);

  // Helper: draws video/image source cropped to active digital zoom + applied filter + exposure + placed stickers onto a target canvas
  const drawFrameWithZoomFilterAndStickers = useCallback(
    async (
      ctx: CanvasRenderingContext2D,
      source: HTMLVideoElement | HTMLImageElement,
      outW: number,
      outH: number,
      includeStickers: boolean,
      includeSchoolFrame: boolean
    ) => {
      const srcW =
        source instanceof HTMLVideoElement ? source.videoWidth || 1280 : source.naturalWidth || source.width;
      const srcH =
        source instanceof HTMLVideoElement ? source.videoHeight || 720 : source.naturalHeight || source.height;

      const scale = Math.max(1, digitalZoomScale);
      const cropW = srcW / scale;
      const cropH = srcH / scale;
      const sx = (srcW - cropW) / 2;
      const sy = (srcH - cropH) / 2;

      ctx.save();
      if (effectiveCssFilter !== 'none') {
        ctx.filter = effectiveCssFilter;
      }
      if (facingMode === 'user') {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source, sx, sy, cropW, cropH, 0, 0, outW, outH);
      ctx.restore();

      if (activeFilter.tintColor) {
        ctx.save();
        ctx.fillStyle = activeFilter.tintColor;
        ctx.fillRect(0, 0, outW, outH);
        ctx.restore();
      }

      if (includeSchoolFrame) {
        const pad = Math.round(Math.min(outW, outH) * 0.025);
        ctx.save();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = pad;
        ctx.strokeRect(pad / 2, pad / 2, outW - pad, outH - pad);
        ctx.fillStyle = 'rgba(6, 78, 59, 0.85)';
        ctx.fillRect(pad, outH - pad * 3.1, Math.min(360, outW * 0.56), pad * 2);
        ctx.fillStyle = '#fde047';
        ctx.font = `900 ${Math.max(14, Math.round(pad * 1.15))}px sans-serif`;
        ctx.fillText('GPS CHAMBAI KOHAT', pad * 1.7, outH - pad * 1.65);
        ctx.restore();
      }

      if (activeBorderFrame) {
        let brdImg = stickerImageCacheRef.current.get(activeBorderFrame.dataUrl);
        if (!brdImg) {
          brdImg = await new Promise<HTMLImageElement | undefined>((resolve) => {
            const im = new Image();
            im.onload = () => {
              stickerImageCacheRef.current.set(activeBorderFrame.dataUrl, im);
              resolve(im);
            };
            im.onerror = () => resolve(undefined);
            im.src = activeBorderFrame.dataUrl;
          });
        }
        if (brdImg) {
          ctx.save();
          ctx.drawImage(brdImg, 0, 0, outW, outH);
          ctx.restore();
        }
      }

      if (includeStickers && placedStickers.length > 0) {
        for (const stk of placedStickers) {
          let img = stickerImageCacheRef.current.get(stk.dataUrl);
          if (!img) {
            img = await new Promise<HTMLImageElement | undefined>((resolve) => {
              const im = new Image();
              im.onload = () => {
                stickerImageCacheRef.current.set(stk.dataUrl, im);
                resolve(im);
              };
              im.onerror = () => resolve(undefined);
              im.src = stk.dataUrl;
            });
          }
          if (!img) continue;
          const targetW = (stk.sizePct / 100) * outW;
          const aspect = (img.naturalHeight || 100) / Math.max(1, img.naturalWidth || 100);
          const targetH = targetW * aspect;
          const cx = (stk.xPct / 100) * outW;
          const cy = (stk.yPct / 100) * outH;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((stk.rotationDeg * Math.PI) / 180);
          ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
          ctx.restore();
        }
      }
    },
    [
      activeBorderFrame,
      activeFilter.tintColor,
      digitalZoomScale,
      effectiveCssFilter,
      facingMode,
      placedStickers,
    ]
  );

  // Continuous composite canvas loop during Video mode so MediaRecorder captures zoom + filter + exposure + stickers + frame
  useEffect(() => {
    if (mode !== 'video') return;
    let rafId = 0;

    const renderFrame = () => {
      const vid = videoRef.current;
      const canvas = compositeCanvasRef.current;
      if (vid && canvas && vid.readyState >= 2) {
        const vw = vid.videoWidth || 1280;
        const vh = vid.videoHeight || 720;
        if (canvas.width !== vw || canvas.height !== vh) {
          canvas.width = vw;
          canvas.height = vh;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const scale = Math.max(1, digitalZoomScale);
          const cropW = vw / scale;
          const cropH = vh / scale;
          const sx = (vw - cropW) / 2;
          const sy = (vh - cropH) / 2;

          ctx.save();
          if (effectiveCssFilter !== 'none') {
            ctx.filter = effectiveCssFilter;
          }
          if (facingMode === 'user') {
            ctx.translate(vw, 0);
            ctx.scale(-1, 1);
          }
          ctx.drawImage(vid, sx, sy, cropW, cropH, 0, 0, vw, vh);
          ctx.restore();

          if (activeFilter.tintColor) {
            ctx.save();
            ctx.fillStyle = activeFilter.tintColor;
            ctx.fillRect(0, 0, vw, vh);
            ctx.restore();
          }

          if (videoSchoolFrame) {
            const pad = Math.round(Math.min(vw, vh) * 0.025);
            ctx.save();
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = pad;
            ctx.strokeRect(pad / 2, pad / 2, vw - pad, vh - pad);
            ctx.fillStyle = 'rgba(6, 78, 59, 0.85)';
            ctx.fillRect(pad, vh - pad * 3.1, Math.min(360, vw * 0.56), pad * 2);
            ctx.fillStyle = '#fde047';
            ctx.font = `900 ${Math.max(14, Math.round(pad * 1.15))}px sans-serif`;
            ctx.fillText('GPS CHAMBAI KOHAT', pad * 1.7, vh - pad * 1.65);
            ctx.restore();
          }

          if (activeBorderFrame) {
            const cachedBorder = stickerImageCacheRef.current.get(activeBorderFrame.dataUrl);
            if (cachedBorder) {
              ctx.save();
              ctx.drawImage(cachedBorder, 0, 0, vw, vh);
              ctx.restore();
            }
          }

          placedStickers.forEach((stk) => {
            const cached = stickerImageCacheRef.current.get(stk.dataUrl);
            if (!cached) return;
            const targetW = (stk.sizePct / 100) * vw;
            const aspect = (cached.naturalHeight || 100) / Math.max(1, cached.naturalWidth || 100);
            const targetH = targetW * aspect;
            const cx = (stk.xPct / 100) * vw;
            const cy = (stk.yPct / 100) * vh;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((stk.rotationDeg * Math.PI) / 180);
            ctx.drawImage(cached, -targetW / 2, -targetH / 2, targetW, targetH);
            ctx.restore();
          });
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeBorderFrame,
    activeFilter.tintColor,
    digitalZoomScale,
    effectiveCssFilter,
    facingMode,
    mode,
    placedStickers,
    videoSchoolFrame,
  ]);

  // ==================== AUTOMATIC SCANNER (Auto Corner Fixing + Auto Capture) ====================
  const resolveDefaultStudioTab = useCallback((sub: ScanSubMode): StudioTabId => {
    if (sub === 'ocr' || sub === 'tts_reader') return 'ocr_tts';
    if (sub === 'book' || sub === 'handwriting_erase') return 'book_erase';
    if (sub === 'pdf_tools') return 'pdf_export';
    return 'enhance';
  }, []);

  const applyEnhancedRenderFromState = useCallback(
    async (
      rawUrl: string,
      cornersToUse: NormalizedPoint[],
      filterToUse: ScanFilterPresetId,
      adjToUse: ScanAdjustments
    ) => {
      try {
        const out = await renderEnhancedScanDataUrl(rawUrl, cornersToUse, filterToUse, adjToUse);
        setScannedResultUrl(out);
        setLastThumbUrl(out);
        return out;
      } catch {
        setScannedResultUrl(rawUrl);
        setLastThumbUrl(rawUrl);
        return rawUrl;
      }
    },
    []
  );

  const triggerScanCaptureFromVideo = useCallback(
    (fixedCorners: NormalizedPoint[], isAutoCapture: boolean) => {
      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) {
        nativeScanPickRef.current?.click();
        return;
      }
      const vw = vid.videoWidth || 1280;
      const vh = vid.videoHeight || 960;
      const scale = Math.max(1, digitalZoomScale);
      const cropW = vw / scale;
      const cropH = vh / scale;
      const sx = (vw - cropW) / 2;
      const sy = (vh - cropH) / 2;

      const c = document.createElement('canvas');
      c.width = vw;
      c.height = vh;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(vid, sx, sy, cropW, cropH, 0, 0, vw, vh);
      const rawUrl = c.toDataURL('image/jpeg', 0.94);

      setScanCorners(fixedCorners);
      setScanSourceDataUrl(rawUrl);
      setOcrText('');
      setStudioInitialTab(resolveDefaultStudioTab(scanSubMode));
      setStudioOpen(true);

      void (async () => {
        const enhanced = await applyEnhancedRenderFromState(rawUrl, fixedCorners, scanFilterId, scanAdjustments);
        if (scanSubMode === 'id_card') {
          if (!idCardFrontUrl) {
            setIdCardFrontUrl(enhanced);
            setScanSourceDataUrl(null);
            setStudioOpen(false);
            showToast('ID Card Front captured! Now scan the Back side.');
            return;
          } else {
            const combinedA4 = await combineIdCardFrontBackToA4(idCardFrontUrl, enhanced);
            setIdCardFrontUrl(null);
            setScannedResultUrl(combinedA4);
            setLastThumbUrl(combinedA4);
            setStudioInitialTab('enhance');
            setStudioOpen(true);
            showToast('Combined Front & Back ID Card onto single A4 sheet!');
            return;
          }
        }
        if (scanSubMode === 'batch') {
          setBatchPages((prev) => [...prev, { id: `pg_${Date.now()}`, rawUrl, enhancedUrl: enhanced }]);
        }
        showToast(
          isAutoCapture
            ? 'Auto-captured document & fixed 4 corners!'
            : 'Captured scan with auto-fixed corners!'
        );
      })();
    },
    [
      applyEnhancedRenderFromState,
      digitalZoomScale,
      idCardFrontUrl,
      resolveDefaultStudioTab,
      scanAdjustments,
      scanFilterId,
      scanSubMode,
      showToast,
    ]
  );

  useEffect(() => {
    if (mode !== 'scan' || !cameraReady || scanSourceDataUrl) {
      setScanLockProgress(0);
      stableStreakRef.current = 0;
      return;
    }

    if (!scanWorkCanvasRef.current) {
      scanWorkCanvasRef.current = document.createElement('canvas');
    }

    const timer = setInterval(() => {
      const vid = videoRef.current;
      const work = scanWorkCanvasRef.current;
      if (!vid || !work || vid.readyState < 2) return;

      const { corners, confidence } = detectDocumentQuadFromSource(vid, work);
      setScanConfidence(confidence);

      // Smooth corners via EMA so quad lines track steadily
      const alpha = 0.35;
      const nextSmoothed = corners.map((pt, i) => ({
        x: smoothedCornersRef.current[i].x * (1 - alpha) + pt.x * alpha,
        y: smoothedCornersRef.current[i].y * (1 - alpha) + pt.y * alpha,
      }));
      smoothedCornersRef.current = nextSmoothed;
      setLiveScanCorners(nextSmoothed);

      if (!autoScanEnabled || Date.now() < autoCaptureCooldownRef.current) {
        setScanLockProgress(0);
        stableStreakRef.current = 0;
        return;
      }

      if (confidence >= 0.72) {
        const prev = lastStableCornersRef.current;
        if (prev && quadMaxDelta(prev, nextSmoothed) < 0.038) {
          stableStreakRef.current += 1;
        } else {
          stableStreakRef.current = 1;
        }
        lastStableCornersRef.current = nextSmoothed;
        const pct = Math.min(100, Math.round((stableStreakRef.current / 5) * 100));
        setScanLockProgress(pct);

        if (stableStreakRef.current >= 5) {
          autoCaptureCooldownRef.current = Date.now() + 3000;
          stableStreakRef.current = 0;
          setScanLockProgress(0);
          triggerScanCaptureFromVideo(nextSmoothed, true);
        }
      } else {
        stableStreakRef.current = Math.max(0, stableStreakRef.current - 1);
        setScanLockProgress(Math.round((stableStreakRef.current / 5) * 100));
      }
    }, 220);

    return () => clearInterval(timer);
  }, [autoScanEnabled, cameraReady, mode, scanSourceDataUrl, triggerScanCaptureFromVideo]);

  // ==================== QR / BARCODE HISTORY, ENTITY MATCH & AUTO-FOCUS LIVE SCANNER ====================
  const recordQrDecoded = useCallback((rawVal: string, fmt: string) => {
    const clean = rawVal.trim();
    if (!clean) return;
    const upperFmt = (fmt || 'QR / BARCODE').toUpperCase();
    const term = clean.toLowerCase();

    const matchedStu = StorageService.getStudents().find(
      (s) =>
        s.admissionNo?.toLowerCase() === term ||
        s.rollNo?.toLowerCase() === term ||
        s.id?.toLowerCase() === term ||
        term.includes(s.admissionNo?.toLowerCase() || '__none__')
    );

    const allStaff = [...StorageService.getStaff(), ...StorageService.getOfficialTeachers()];
    const matchedStf = allStaff.find(
      (t) =>
        t.id?.toLowerCase() === term ||
        t.cnic?.toLowerCase() === term ||
        t.personalNo?.toLowerCase() === term ||
        term.includes((t.cnic || '__none__').toLowerCase()) ||
        (t.personalNo ? term.includes(t.personalNo.toLowerCase()) : false)
    );

    const matchedLabel = matchedStu
      ? `Student: ${matchedStu.name} (${matchedStu.classId})`
      : matchedStf
      ? `Staff: ${matchedStf.name} (${matchedStf.designation || 'Teacher'})`
      : undefined;

    setQrResult(clean);
    setQrFormat(upperFmt);
    setQrScanningActive(false);

    setQrHistory((prev) => {
      if (prev.length > 0 && prev[0].value === clean && Date.now() - new Date(prev[0].timestamp).getTime() < 3000) {
        return prev;
      }
      const next: QrHistoryEntry[] = [
        {
          id: `qrh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          value: clean,
          format: upperFmt,
          timestamp: new Date().toISOString(),
          matchedLabel,
        },
        ...prev,
      ].slice(0, 50);
      try {
        localStorage.setItem(QR_HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(QR_HISTORY_STORAGE_KEY, JSON.stringify(qrHistory.slice(0, 50)));
    } catch {
      // ignore quota errors
    }
  }, [qrHistory]);

  useEffect(() => {
    if (mode !== 'barcode' || !cameraReady || !qrScanningActive) {
      setQrHighlight(null);
      return;
    }

    let cancelled = false;
    let detector: NativeBarcodeDetector | null = null;
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts?: { formats?: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;

    if (BarcodeDetectorCtor) {
      try {
        detector = new BarcodeDetectorCtor({
          formats: [
            'qr_code',
            'code_128',
            'code_39',
            'code_93',
            'ean_13',
            'ean_8',
            'upc_a',
            'upc_e',
            'pdf417',
            'aztec',
            'data_matrix',
          ],
        });
      } catch {
        detector = new BarcodeDetectorCtor();
      }
    }

    let tickCount = 0;
    const intervalId = setInterval(async () => {
      if (cancelled) return;
      const vid = videoRef.current;
      if (!vid || vid.readyState < 2) return;
      tickCount += 1;

      if (tickCount % 7 === 0) {
        const tr = streamRef.current?.getVideoTracks()?.[0];
        if (tr) {
          void applyFocusMode(tr, 'continuous');
        }
      }

      if (detector) {
        try {
          const codes = await detector.detect(vid);
          if (codes.length > 0 && codes[0].rawValue) {
            const code = codes[0];
            const vw = Math.max(1, vid.videoWidth || 1280);
            const vh = Math.max(1, vid.videoHeight || 720);
            const pts: NormalizedPoint[] = code.cornerPoints?.length
              ? code.cornerPoints.map((p) => ({ x: p.x / vw, y: p.y / vh }))
              : code.boundingBox
              ? [
                  { x: code.boundingBox.x / vw, y: code.boundingBox.y / vh },
                  {
                    x: (code.boundingBox.x + code.boundingBox.width) / vw,
                    y: code.boundingBox.y / vh,
                  },
                  {
                    x: (code.boundingBox.x + code.boundingBox.width) / vw,
                    y: (code.boundingBox.y + code.boundingBox.height) / vh,
                  },
                  {
                    x: code.boundingBox.x / vw,
                    y: (code.boundingBox.y + code.boundingBox.height) / vh,
                  },
                ]
              : [];

            setQrHighlight({
              rawValue: code.rawValue || '',
              format: (code.format || 'QR_CODE').toUpperCase(),
              points: pts,
            });
            recordQrDecoded(code.rawValue || '', code.format || 'QR_CODE');
            return;
          } else {
            setQrHighlight(null);
          }
        } catch {
          // fall through to Html5Qrcode below
        }
      }

      // Fallback using Html5Qrcode.scanFile when native BarcodeDetector isn't present
      if (!detector && tickCount % 2 === 0) {
        try {
          const c = document.createElement('canvas');
          c.width = Math.min(720, vid.videoWidth || 640);
          c.height = Math.round((c.width * (vid.videoHeight || 480)) / Math.max(1, vid.videoWidth || 640));
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(vid, 0, 0, c.width, c.height);
          const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.85));
          if (!blob || cancelled) return;
          const file = new File([blob], 'qr-frame.jpg', { type: 'image/jpeg' });
          let host = document.getElementById('gps-cam-qr-hidden-host');
          if (!host) {
            host = document.createElement('div');
            host.id = 'gps-cam-qr-hidden-host';
            host.style.display = 'none';
            document.body.appendChild(host);
          }
          const qr = new Html5Qrcode('gps-cam-qr-hidden-host');
          const decoded = await qr.scanFile(file, false);
          qr.clear();
          if (decoded && !cancelled) {
            recordQrDecoded(decoded, 'QR / BARCODE');
          }
        } catch {
          // no barcode found in current frame
        }
      }
    }, 280);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [applyFocusMode, cameraReady, mode, qrScanningActive, recordQrDecoded]);

  // ==================== PHOTO CAPTURE & SAVE (PHONE STORAGE + GALLERY) ====================
  const compositeAndSavePhoto = async (source: HTMLVideoElement | HTMLImageElement) => {
    const srcW =
      source instanceof HTMLVideoElement ? source.videoWidth || 1280 : source.naturalWidth || 1280;
    const srcH =
      source instanceof HTMLVideoElement ? source.videoHeight || 960 : source.naturalHeight || 960;

    const c = document.createElement('canvas');
    c.width = srcW;
    c.height = srcH;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    await drawFrameWithZoomFilterAndStickers(ctx, source, srcW, srcH, true, false);

    const jpgUrl = c.toDataURL('image/jpeg', 0.94);
    const fileName = `GPS_Chambai_Photo_${Date.now()}.jpg`;
    saveFileToGpsChambaiFolder(
      fileName,
      jpgUrl,
      'image/jpeg',
      'GPS Chambai Kohat/Pictures',
      'Camera Photo'
    );

    try {
      StorageService.addGalleryItem({
        id: `cam-img-${Date.now()}`,
        title: `Camera Photo (${activeFilter.label})`,
        category: 'Campus Life',
        date: DateFormatter.todayIso(),
        imageUrl: jpgUrl,
        mediaType: 'photo',
        description: `Captured with GPS Chambai Kohat Camera (${zoom.toFixed(1)}x zoom, ${activeFilter.label} filter)`,
        photographerOrSource: 'GPS Chambai Camera',
      });
    } catch {
      // ignore storage quota errors on very large images
    }

    setLastThumbUrl(jpgUrl);
    setCapturedPhotoUrl(jpgUrl);
    showToast(`Saved "${fileName}" to Phone Storage & Gallery!`);
  };

  const handleCapturePhoto = async () => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2) {
      nativePhotoCaptureRef.current?.click();
      return;
    }
    await compositeAndSavePhoto(vid);
  };

  const handlePickedPhotoFromPhone = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rawUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string) || '');
      reader.readAsDataURL(file);
    });
    if (!rawUrl) return;
    const img = new Image();
    img.onload = () => {
      void compositeAndSavePhoto(img);
    };
    img.src = rawUrl;
  };

  // ==================== VIDEO RECORDING & SAVE (PHONE STORAGE + GALLERY) ====================
  const handleStartVideoRecording = () => {
    const activeStream = streamRef.current;
    if (!activeStream || typeof MediaRecorder === 'undefined') {
      nativeVideoCaptureRef.current?.click();
      return;
    }
    const canvas = compositeCanvasRef.current;
    const vid = videoRef.current;
    try {
      let recordingStream: MediaStream = activeStream;
      if (
        canvas &&
        vid &&
        vid.readyState >= 2 &&
        typeof canvas.captureStream === 'function'
      ) {
        try {
          if (canvas.width === 0 || canvas.height === 0) {
            canvas.width = vid.videoWidth || 1280;
            canvas.height = vid.videoHeight || 720;
          }
          const canvasStream = canvas.captureStream(30);
          if (canvasStream && canvasStream.getVideoTracks().length > 0) {
            const audioTracks = activeStream.getAudioTracks();
            if (audioTracks.length > 0) {
              canvasStream.addTrack(audioTracks[0]);
            }
            recordingStream = canvasStream;
          }
        } catch {
          recordingStream = activeStream;
        }
      }

      const preferredMimes = [
        'video/mp4;codecs=avc1,mp4a',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const chosenMime =
        preferredMimes.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
        '';

      recordedChunksRef.current = [];
      let recorder: MediaRecorder;
      try {
        recorder = chosenMime
          ? new MediaRecorder(recordingStream, { mimeType: chosenMime, videoBitsPerSecond: 2_600_000 })
          : new MediaRecorder(recordingStream);
      } catch {
        recorder = new MediaRecorder(recordingStream);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      const canvasThumbSnap = (() => {
        try {
          if (canvas && canvas.width > 0 && canvas.height > 0) {
            return canvas.toDataURL('image/jpeg', 0.8);
          }
          return '';
        } catch {
          return '';
        }
      })();

      recorder.onstop = () => {
        const mime = recorder.mimeType || chosenMime || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        const ext = mime.includes('mp4') ? 'mp4' : 'webm';
        const fileName = `GPS_Chambai_Video_${Date.now()}.${ext}`;
        saveFileToGpsChambaiFolder(
          fileName,
          blob,
          mime,
          'GPS Chambai Kohat/Videos',
          'Camera Video'
        );
        const objUrl = URL.createObjectURL(blob);
        setRecordedVideoBlob(blob);
        setRecordedVideoUrl(objUrl);
        setIsRecordingPaused(false);

        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = (reader.result as string) || '';
          if (dataUrl && dataUrl.length < 4_500_000) {
            try {
              const extractedThumb =
                (await extractVideoThumbnailDataUrl(blob)) || canvasThumbSnap;
              StorageService.saveVideo({
                id: `cam-vid-${Date.now()}`,
                title: fileName.replace(/\.[^.]+$/, ''),
                videoUrl: dataUrl,
                videoDataUrl: dataUrl,
                youtubeId: '',
                thumbnailUrl: extractedThumb,
                classId: 'all',
                subject: `Camera Video (${activeFilter.label})`,
                description: `Recorded in GPS Chambai Kohat Camera (${zoom.toFixed(1)}x zoom)`,
                dateAdded: DateFormatter.todayIso(),
              });
            } catch {
              // ignore quota error
            }
          }
        };
        reader.readAsDataURL(blob);
        showToast(`Saved "${fileName}" to Phone Storage & Videos!`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(400);
      setIsRecordingPaused(false);
      setIsRecording(true);
    } catch {
      nativeVideoCaptureRef.current?.click();
    }
  };

  const handleTogglePauseVideoRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === 'inactive') return;
    try {
      if (rec.state === 'recording') {
        rec.pause();
        setIsRecordingPaused(true);
        showToast('Video recording paused');
      } else if (rec.state === 'paused') {
        rec.resume();
        setIsRecordingPaused(false);
        showToast('Video recording resumed');
      }
    } catch {
      showToast('Pause/Resume is not supported on this device codec');
    }
  };

  const handleStopVideoRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingPaused(false);
    setIsRecording(false);
  };

  const handleNativePickedVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();
    const safeName = `GPS_Chambai_Video_${Date.now()}.${ext}`;
    saveFileToGpsChambaiFolder(
      safeName,
      file,
      file.type || 'video/mp4',
      'GPS Chambai Kohat/Videos',
      'Camera Video'
    );
    setRecordedVideoBlob(file);
    setRecordedVideoUrl(URL.createObjectURL(file));
    showToast(`Saved "${safeName}" to Phone Storage!`);
  };

  // ==================== DOCUMENT SCANNER ACTIONS ====================
  const refreshSavedScansCount = useCallback(() => {
    setSavedScansCount(ScanLibraryService.getAllItems().filter((i) => !i.deletedAt).length);
  }, []);

  const loadDocumentImageForScan = (dataUrl: string, openStudioTab?: StudioTabId) => {
    const img = new Image();
    img.onload = () => {
      const work = scanWorkCanvasRef.current || document.createElement('canvas');
      scanWorkCanvasRef.current = work;
      const { corners } = detectDocumentQuadFromSource(img, work);
      setScanCorners(corners);
      setScanSourceDataUrl(dataUrl);
      setOcrText('');
      setStudioInitialTab(openStudioTab || resolveDefaultStudioTab(scanSubMode));
      setStudioOpen(true);
      void applyEnhancedRenderFromState(dataUrl, corners, scanFilterId, scanAdjustments);
    };
    img.src = dataUrl;
  };

  const handleManualScanShutter = () => {
    triggerScanCaptureFromVideo(liveScanCorners, false);
  };

  const handlePickedScanImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const loadedUrls: string[] = [];
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string) || '');
        reader.readAsDataURL(file);
      });
      if (dataUrl) loadedUrls.push(dataUrl);
    }

    if (loadedUrls.length === 0) return;
    loadDocumentImageForScan(loadedUrls[0]);

    if (loadedUrls.length > 1 || scanSubMode === 'batch') {
      const newPages: StudioBatchPage[] = [];
      for (let i = 0; i < loadedUrls.length; i++) {
        const raw = loadedUrls[i];
        try {
          const enh = await renderEnhancedScanDataUrl(
            raw,
            [
              { x: 0.04, y: 0.04 },
              { x: 0.96, y: 0.04 },
              { x: 0.96, y: 0.96 },
              { x: 0.04, y: 0.96 },
            ],
            scanFilterId,
            scanAdjustments
          );
          newPages.push({ id: `imp_${Date.now()}_${i}`, rawUrl: raw, enhancedUrl: enh });
        } catch {
          newPages.push({ id: `imp_${Date.now()}_${i}`, rawUrl: raw, enhancedUrl: raw });
        }
      }
      setBatchPages((prev) => [...prev, ...newPages]);
      showToast(`Added ${newPages.length} imported page(s) to Multi-Page Batch & PDF Studio!`);
    }
  };

  // ==================== UPLOADED STICKERS & RESIZING ====================
  const handleUploadStickerFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const added: StoredStickerItem[] = [];
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string) || '');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const cleanTitle = file.name.replace(/\.[^.]+$/, '') || 'Sticker';
      StickerVaultService.addFile({
        folderId: 'folder-stickers',
        name: cleanTitle,
        fileName: file.name,
        dataUrl,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
      });
      added.push({
        id: `stk_up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanTitle,
        dataUrl,
        isUploaded: true,
      });
    }

    if (added.length > 0) {
      setUploadedStickers((prev) => [...added, ...prev]);
      placeStickerOnStage(added[0]);
      setShowStickerSheet(false);
      showToast(`Uploaded ${added.length} sticker${added.length > 1 ? 's' : ''} & synced with Gallery Stickers!`);
    }
  };

  const handleUploadBorderFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    let firstAdded: StickerVaultFile | null = null;
    for (const file of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      const res = StickerVaultService.addFile({
        folderId: 'folder-borders',
        name: file.name.replace(/\.[^.]+$/, '') || 'Border Frame',
        fileName: file.name,
        dataUrl,
        mimeType: file.type || 'image/png',
        sizeBytes: file.size,
      });
      if (res.file && !firstAdded) firstAdded = res.file;
    }

    if (firstAdded) {
      setActiveBorderFrame(firstAdded);
      setShowStickerSheet(false);
      showToast(`Border "${firstAdded.name}" applied to Photo & Video!`);
    }
  };

  const placeStickerOnStage = (stk: StoredStickerItem) => {
    const newId = `placed-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setPlacedStickers((prev) => [
      ...prev,
      {
        id: newId,
        dataUrl: stk.dataUrl,
        xPct: 50,
        yPct: 45,
        sizePct: 28,
        rotationDeg: 0,
      },
    ]);
    setSelectedStickerId(newId);
    setShowStickerSheet(false);
  };

  const updateSelectedSticker = (patch: Partial<PlacedSticker>) => {
    if (!selectedStickerId) return;
    setPlacedStickers((prev) =>
      prev.map((s) => (s.id === selectedStickerId ? { ...s, ...patch } : s))
    );
  };

  const handleStickerStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();

    if (resizingStickerRef.current) {
      const { id, startX, startY, origSizePct } = resizingStickerRef.current;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const deltaPct = ((dx + dy) / Math.max(120, rect.width)) * 95;
      const nextSize = Math.min(80, Math.max(10, Math.round(origSizePct + deltaPct)));
      setPlacedStickers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, sizePct: nextSize } : s))
      );
      return;
    }

    if (!draggingStickerRef.current) return;
    const { id, startX, startY, origXPct, origYPct } = draggingStickerRef.current;
    const dxPct = ((e.clientX - startX) / rect.width) * 100;
    const dyPct = ((e.clientY - startY) / rect.height) * 100;
    setPlacedStickers((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              xPct: Math.min(92, Math.max(8, origXPct + dxPct)),
              yPct: Math.min(90, Math.max(10, origYPct + dyPct)),
            }
          : s
      )
    );
  };

  const handleStickerStagePointerUp = () => {
    draggingStickerRef.current = null;
    resizingStickerRef.current = null;
  };

  // ==================== QR / BARCODE IMAGE PICK FALLBACK & ENTITY MATCHES ====================
  const handleDecodeQrFromPickedImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyMessage('Scanning QR / Barcode...');
    try {
      let host = document.getElementById('gps-cam-qr-hidden-host');
      if (!host) {
        host = document.createElement('div');
        host.id = 'gps-cam-qr-hidden-host';
        host.style.display = 'none';
        document.body.appendChild(host);
      }
      const qr = new Html5Qrcode('gps-cam-qr-hidden-host');
      const decoded = await qr.scanFile(file, false);
      qr.clear();
      recordQrDecoded(decoded, 'IMAGE SCAN');
    } catch {
      showToast('No QR or Barcode detected in selected image.');
    } finally {
      setBusyMessage(null);
    }
  };

  const matchedStudent = useMemo(() => {
    if (!qrResult) return null;
    const term = qrResult.trim().toLowerCase();
    return (
      StorageService.getStudents().find(
        (s) =>
          s.admissionNo?.toLowerCase() === term ||
          s.rollNo?.toLowerCase() === term ||
          s.id?.toLowerCase() === term ||
          term.includes(s.admissionNo?.toLowerCase() || '__none__')
      ) || null
    );
  }, [qrResult]);

  const matchedStaff = useMemo(() => {
    if (!qrResult) return null;
    const term = qrResult.trim().toLowerCase();
    const allStaff = [...StorageService.getStaff(), ...StorageService.getOfficialTeachers()];
    return (
      allStaff.find(
        (t) =>
          t.id?.toLowerCase() === term ||
          t.cnic?.toLowerCase() === term ||
          t.personalNo?.toLowerCase() === term ||
          term.includes((t.cnic || '__none__').toLowerCase()) ||
          (t.personalNo ? term.includes(t.personalNo.toLowerCase()) : false)
      ) || null
    );
  }, [qrResult]);

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const handlePrimaryShutter = () => {
    if (mode === 'photo') {
      void handleCapturePhoto();
    } else if (mode === 'video') {
      if (isRecording) handleStopVideoRecording();
      else handleStartVideoRecording();
    } else if (mode === 'scan') {
      handleManualScanShutter();
    } else if (mode === 'barcode') {
      setQrResult(null);
      setQrScanningActive(true);
      const tr = streamRef.current?.getVideoTracks()?.[0];
      if (tr) void applyFocusMode(tr, 'single-shot');
    }
  };

  if (mode === 'scan') {
    return (
      <div className="fixed inset-0 z-[120] bg-black flex flex-col select-none overflow-hidden">
        <MyScanModule
          lang={lang}
          onBack={onBack}
          onNavigate={onNavigate}
          onSwitchCameraMode={(nextMode) => {
            setMode(nextMode);
            if (nextMode === 'barcode') {
              setQrResult(null);
              setQrScanningActive(true);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[120] bg-black text-white flex flex-col select-none overflow-hidden">
      {/* Hidden native inputs for Phone Camera/Storage fallbacks & sticker uploads */}
      <input
        ref={nativePhotoCaptureRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handlePickedPhotoFromPhone}
      />
      <input
        ref={nativeVideoCaptureRef}
        type="file"
        accept="video/*"
        capture="environment"
        className="hidden"
        onChange={handleNativePickedVideo}
      />
      <input
        ref={nativeScanPickRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePickedScanImage}
      />
      <input
        ref={nativeQrImagePickRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleDecodeQrFromPickedImage}
      />
      <input
        ref={stickerUploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/*"
        multiple
        className="hidden"
        onChange={handleUploadStickerFiles}
      />
      <input
        ref={borderUploadInputRef}
        type="file"
        accept="image/png,image/webp,image/svg+xml,image/*"
        multiple
        className="hidden"
        onChange={handleUploadBorderFiles}
      />

      {/* ==================== FULL-SCREEN CAMERA STAGE ==================== */}
      <div
        ref={stageRef}
        onPointerDown={handleStageTapToFocus}
        onPointerMove={handleStickerStagePointerMove}
        onPointerUp={handleStickerStagePointerUp}
        onPointerCancel={handleStickerStagePointerUp}
        onTouchStart={handleStageTouchStart}
        onTouchMove={handleStageTouchMove}
        onTouchEnd={handleStageTouchEnd}
        className="relative flex-1 w-full h-full bg-black overflow-hidden touch-none"
      >
        {/* Live Camera Video Element (always visible beneath video composite canvas so Video mode never shows black while initializing) */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            filter: effectiveCssFilter,
            transform: `scale(${facingMode === 'user' ? -digitalZoomScale : digitalZoomScale}, ${digitalZoomScale})`,
            transformOrigin: 'center center',
          }}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-100 opacity-100"
        />

        {/* Video Mode Composite Canvas (Zoom + Filter + Stickers + Border + Optional School Frame) */}
        <canvas
          ref={compositeCanvasRef}
          className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
            mode === 'video' &&
            cameraReady &&
            (videoSchoolFrame ||
              Boolean(activeBorderFrame) ||
              placedStickers.length > 0 ||
              effectiveCssFilter !== 'none' ||
              Boolean(activeFilter.tintColor) ||
              digitalZoomScale > 1)
              ? 'block'
              : 'hidden'
          }`}
        />

        {mode === 'video' && videoMicMutedNotice && cameraReady && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/70 border border-amber-400/40 text-[11px] font-bold text-amber-200 pointer-events-none whitespace-nowrap">
            {lang === 'ur' ? 'مائیک دستیاب نہیں — خاموش ویڈیو کیمرہ کھل گیا' : 'Silent video mode (mic unavailable)'}
          </div>
        )}

        {/* Active Color Tint Overlay for Photo/Scan live parity */}
        {mode !== 'video' && activeFilter.tintColor && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: activeFilter.tintColor }}
          />
        )}

        {/* Active Decorative Border Frame Overlay (Photo & Video live parity) */}
        {(mode === 'photo' || mode === 'video') && activeBorderFrame && (
          <img
            src={activeBorderFrame.dataUrl}
            alt={activeBorderFrame.name}
            draggable={false}
            className="absolute inset-0 w-full h-full object-fill pointer-events-none z-10 select-none"
          />
        )}

        {/* Tap-to-Focus Samsung Circle Reticle */}
        {focusReticle && (
          <div
            key={focusReticle.key}
            style={{ left: `${focusReticle.xPct}%`, top: `${focusReticle.yPct}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.75)] pointer-events-none animate-ping-once flex items-center justify-center z-20"
          >
            <div className="w-2 h-2 rounded-full bg-amber-400" />
          </div>
        )}

        {/* Placed Stickers Layer (Draggable & Resizable) */}
        {(mode === 'photo' || mode === 'video') &&
          placedStickers.map((stk) => {
            const isSelected = selectedStickerId === stk.id;
            return (
              <div
                key={stk.id}
                data-sticker-node="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedStickerId(stk.id);
                  draggingStickerRef.current = {
                    id: stk.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origXPct: stk.xPct,
                    origYPct: stk.yPct,
                  };
                }}
                style={{
                  left: `${stk.xPct}%`,
                  top: `${stk.yPct}%`,
                  width: `${stk.sizePct}%`,
                  transform: `translate(-50%, -50%) rotate(${stk.rotationDeg}deg)`,
                }}
                className={`absolute cursor-move touch-none z-20 transition-shadow ${
                  isSelected
                    ? 'ring-2 ring-amber-400 rounded-2xl bg-black/15 shadow-xl'
                    : ''
                }`}
              >
                <img
                  src={stk.dataUrl}
                  alt="Camera sticker"
                  draggable={false}
                  className="w-full h-auto pointer-events-none select-none"
                />
                {isSelected && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPlacedStickers((prev) => prev.filter((x) => x.id !== stk.id));
                        setSelectedStickerId(null);
                      }}
                      className="absolute -top-3 -right-3 w-7 h-7 rounded-full bg-rose-600 text-white shadow-lg flex items-center justify-center"
                      aria-label="Remove sticker"
                    >
                      <X size={14} />
                    </button>
                    {/* Bottom-right Drag Resize Handle */}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        resizingStickerRef.current = {
                          id: stk.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origSizePct: stk.sizePct,
                        };
                      }}
                      className="absolute -bottom-3 -right-3 w-8 h-8 rounded-full bg-amber-400 text-slate-950 shadow-lg flex items-center justify-center cursor-nwse-resize"
                      title="Drag to resize sticker"
                    >
                      <Maximize2 size={14} />
                    </div>
                  </>
                )}
              </div>
            );
          })}


        {/* Live Auto-Focus QR / Barcode Detection Overlay (BARCODE Mode) */}
        {mode === 'barcode' && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10">
            {qrHighlight && qrHighlight.points.length >= 3 ? (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                <polygon
                  points={qrHighlight.points.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                  fill="rgba(250, 204, 21, 0.16)"
                  stroke="#facc15"
                  strokeWidth="0.8"
                />
              </svg>
            ) : (
              <div className="relative w-64 h-64 rounded-3xl border border-white/25 bg-black/10 flex items-center justify-center">
                <div className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-amber-400 rounded-tl-2xl" />
                <div className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-amber-400 rounded-tr-2xl" />
                <div className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-amber-400 rounded-bl-2xl" />
                <div className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-amber-400 rounded-br-2xl" />
                <div className="w-52 h-0.5 bg-amber-400/90 shadow-[0_0_12px_#facc15] animate-pulse" />
                <div className="absolute -bottom-9 px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <Focus size={13} />
                  <span>Auto-Focusing QR & Barcode</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Camera Error Overlay */}
        {cameraError && (
          <div className="absolute inset-0 flex items-center justify-center p-6 bg-slate-950/90 z-10">
            <div className="max-w-sm rounded-3xl bg-slate-900 border border-white/15 p-5 text-center space-y-3">
              <Camera size={38} className="mx-auto text-amber-400" />
              <p className="text-sm font-bold text-white leading-relaxed">{cameraError}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void startCameraStream()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-black flex items-center gap-1.5"
                >
                  <RefreshCw size={14} />
                  <span>Retry Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    mode === 'video'
                      ? nativeVideoCaptureRef.current?.click()
                      : nativePhotoCaptureRef.current?.click()
                  }
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <Upload size={14} />
                  <span>Open Phone Camera</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TOP SAMSUNG TRANSLUCENT BAR ==================== */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-0 inset-x-0 z-30 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-3 pt-3 pb-6 flex items-center justify-between gap-2"
        >
          {/* Left: Back + Flash */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (isRecording) handleStopVideoRecording();
                onBack?.();
              }}
              className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center active:scale-95 transition-transform"
              aria-label="Back"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              onClick={() => void handleToggleTorch()}
              disabled={!torchSupported && cameraReady}
              className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-95 transition-all ${
                torchOn
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-black/50 text-white border-white/15 disabled:opacity-40'
              }`}
              aria-label="Flash"
            >
              <Flashlight size={19} />
            </button>
          </div>

          {/* Center: Recording badge OR Auto-Scan toggle OR Zoom indicator */}
          <div className="flex items-center gap-2">
            {isRecording ? (
              <div
                className={`px-3.5 py-1.5 rounded-full text-white text-xs font-black flex items-center gap-2 shadow-lg ${
                  isRecordingPaused ? 'bg-amber-600/95' : 'bg-rose-600/95'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-white ${
                    isRecordingPaused ? '' : 'animate-pulse'
                  }`}
                />
                <span>
                  {isRecordingPaused ? 'PAUSED ' : ''}
                  {formatTimer(recordingSeconds)}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowZoomSlider((v) => !v)}
                className="px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-xs font-black text-amber-300 flex items-center gap-1"
              >
                <ZoomIn size={13} />
                <span>{zoom.toFixed(1)}x</span>
              </button>
            )}
          </div>

          {/* Right: Exposure + Filters + Top Sticker Icon (Photo/Video) OR QR Gallery & History */}
          <div className="flex items-center gap-2">
            {mode !== 'barcode' && (
              <button
                type="button"
                onClick={() => {
                  setShowExposureSlider((v) => !v);
                  setShowZoomSlider(false);
                }}
                className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-95 transition-all ${
                  showExposureSlider || exposureValue !== 0
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-black/50 text-white border-white/15'
                }`}
                aria-label="Exposure"
                title="Exposure Compensation"
              >
                <Sun size={18} />
              </button>
            )}

            {mode === 'video' && (
              <button
                type="button"
                onClick={() => setVideoSchoolFrame((v) => !v)}
                className={`h-11 px-3 rounded-full backdrop-blur-md border text-xs font-black flex items-center gap-1 active:scale-95 transition-all ${
                  videoSchoolFrame
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-black/50 text-white border-white/15'
                }`}
                title="Toggle School Video Frame"
              >
                <span>Frame</span>
              </button>
            )}

            {(mode === 'photo' || mode === 'video') && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowFilterStrip((v) => !v);
                    setShowStickerSheet(false);
                  }}
                  className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-95 transition-all ${
                    showFilterStrip || selectedFilterId !== 'normal'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-black/50 text-white border-white/15'
                  }`}
                  aria-label="Filters"
                  title="Camera Filters"
                >
                  <Sparkles size={19} />
                </button>

                {/* TOP STICKER ICON: Opens Uploaded Stickers + Size Controls */}
                <button
                  type="button"
                  onClick={() => {
                    setShowStickerSheet(true);
                    setShowFilterStrip(false);
                  }}
                  className={`relative w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center active:scale-95 transition-all ${
                    showStickerSheet || placedStickers.length > 0
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : 'bg-black/50 text-white border-white/15'
                  }`}
                  aria-label="Uploaded Stickers"
                  title="Uploaded Stickers"
                >
                  <Sticker size={19} />
                  {uploadedStickers.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                      {uploadedStickers.length}
                    </span>
                  )}
                </button>
              </>
            )}

            {mode === 'barcode' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowQrHistoryModal(true)}
                  className="relative w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center active:scale-95"
                  title="QR & Barcode Scan History"
                  aria-label="QR History"
                >
                  <History size={18} />
                  {qrHistory.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                      {qrHistory.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => nativeQrImagePickRef.current?.click()}
                  className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center active:scale-95"
                  title="Scan QR from Phone Gallery"
                  aria-label="Scan QR from Gallery"
                >
                  <ImageIcon size={19} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* ==================== SELECTED STICKER RESIZE / ROTATE BAR ==================== */}
        {selectedSticker && (mode === 'photo' || mode === 'video') && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-16 inset-x-3 z-30 flex justify-center"
          >
            <div className="bg-black/85 backdrop-blur-md border border-amber-400/50 rounded-2xl px-3 py-2 flex flex-wrap items-center gap-2 shadow-2xl max-w-md w-full">
              <span className="text-[11px] font-black text-amber-300 mr-1">
                Size {selectedSticker.sizePct}%
              </span>
              <button
                type="button"
                onClick={() =>
                  updateSelectedSticker({ sizePct: Math.max(10, selectedSticker.sizePct - 5) })
                }
                className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center"
                title="Make Sticker Smaller"
              >
                <Minimize2 size={15} />
              </button>
              <input
                type="range"
                min={10}
                max={80}
                value={selectedSticker.sizePct}
                onChange={(e) => updateSelectedSticker({ sizePct: Number(e.target.value) })}
                className="flex-1 min-w-[90px] accent-amber-400"
                aria-label="Sticker size"
              />
              <button
                type="button"
                onClick={() =>
                  updateSelectedSticker({ sizePct: Math.min(80, selectedSticker.sizePct + 5) })
                }
                className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center"
                title="Make Sticker Larger"
              >
                <Maximize2 size={15} />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSelectedSticker({
                    rotationDeg: (selectedSticker.rotationDeg - 15 + 360) % 360,
                  })
                }
                className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center"
                title="Rotate Left"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSelectedSticker({
                    rotationDeg: (selectedSticker.rotationDeg + 15) % 360,
                  })
                }
                className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center"
                title="Rotate Right"
              >
                <RotateCw size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlacedStickers((prev) => prev.filter((s) => s.id !== selectedSticker.id));
                  setSelectedStickerId(null);
                }}
                className="w-8 h-8 rounded-xl bg-rose-600 flex items-center justify-center"
                title="Delete Sticker"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        )}

        {/* ==================== FLOATING BOTTOM OVERLAYS (FILTER STRIP + 1x..30x ZOOM) ==================== */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-2 inset-x-0 z-30 flex flex-col items-center gap-2.5 px-3 pointer-events-none"
        >
          {/* Horizontal Filter Picker */}
          {showFilterStrip && (mode === 'photo' || mode === 'video') && (
            <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-black/80 backdrop-blur-md border border-white/15 p-2 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 min-w-max">
                {CAMERA_FILTERS.map((flt) => {
                  const active = flt.id === selectedFilterId;
                  return (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => setSelectedFilterId(flt.id)}
                      className={`flex flex-col items-center gap-1 px-2 py-1.5 rounded-xl transition-all ${
                        active ? 'bg-amber-400 text-slate-950 scale-105' : 'bg-white/10 text-white'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-full border border-white/40"
                        style={{ background: flt.swatch }}
                      />
                      <span className="text-[10px] font-black whitespace-nowrap">{flt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Expandable Exposure Slider (-2.0 .. +2.0) */}
          {showExposureSlider && mode !== 'barcode' && (
            <div className="pointer-events-auto w-full max-w-sm rounded-2xl bg-black/85 backdrop-blur-md border border-amber-400/30 px-4 py-2.5 flex items-center gap-3">
              <Sun size={15} className="text-amber-300 shrink-0" />
              <span className="text-[11px] font-black text-white">EV</span>
              <input
                type="range"
                min={-2}
                max={2}
                step={0.2}
                value={exposureValue}
                onChange={(e) => setExposureValue(Number(e.target.value))}
                className="flex-1 accent-amber-400"
                aria-label="Exposure Compensation"
              />
              <span className="text-xs font-black text-amber-300 w-10 text-right">
                {exposureValue > 0 ? `+${exposureValue.toFixed(1)}` : exposureValue.toFixed(1)}
              </span>
              <button
                type="button"
                onClick={() => setExposureValue(0)}
                className="px-2 py-1 rounded-lg bg-white/15 text-[10px] font-black text-white"
              >
                0
              </button>
            </div>
          )}

          {/* Expandable Precision Zoom Slider (1.0x - 30.0x) */}
          {showZoomSlider && (
            <div className="pointer-events-auto w-full max-w-sm rounded-2xl bg-black/80 backdrop-blur-md border border-white/20 px-4 py-2.5 flex items-center gap-3">
              <span className="text-xs font-black text-white">1x</span>
              <input
                type="range"
                min={1}
                max={30}
                step={0.5}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1 accent-amber-400"
                aria-label="Zoom 1x to 30x"
              />
              <span className="text-xs font-black text-amber-400">30x</span>
              <button
                type="button"
                onClick={() => setShowZoomSlider(false)}
                className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center"
              >
                <SlidersHorizontal size={13} />
              </button>
            </div>
          )}

          {/* Samsung Quick Zoom Pill Bar (1x, 2x, 5x, 10x, 20x, 30x) */}
          <div className="pointer-events-auto flex items-center gap-1 px-2 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/15">
            {ZOOM_PRESETS.map((zVal) => {
              const isClosest =
                Math.abs(zoom - zVal) < 0.6 ||
                (zVal === 30 && zoom >= 25) ||
                (zVal === 1 && zoom < 1.5);
              return (
                <button
                  key={zVal}
                  type="button"
                  onClick={() => setZoom(zVal)}
                  className={`min-w-[36px] h-8 px-2 rounded-full text-xs font-black transition-all ${
                    isClosest
                      ? 'bg-amber-400 text-slate-950 scale-105'
                      : 'text-white/85 hover:bg-white/15'
                  }`}
                >
                  {zVal}x
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowZoomSlider((v) => !v)}
              className="w-8 h-8 rounded-full text-amber-300 hover:bg-white/15 flex items-center justify-center"
              title="Fine Zoom Slider (1x - 30x)"
            >
              <SlidersHorizontal size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM SAMSUNG SHUTTER & MODE DOCK ==================== */}
      <div className="bg-black/95 border-t border-white/10 pt-2.5 pb-4 px-4 flex flex-col gap-3 shrink-0 z-30">
        {/* 4 Samsung Camera Mode Tabs */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'photo', label: lang === 'ur' ? 'فوٹو' : 'PHOTO' },
              { id: 'video', label: lang === 'ur' ? 'ویڈیو' : 'VIDEO' },
              { id: 'scan', label: lang === 'ur' ? 'اسکین' : 'SCAN' },
              { id: 'barcode', label: 'QR / BARCODE' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (isRecording) handleStopVideoRecording();
                  setMode(tab.id);
                  setShowStickerSheet(false);
                  if (tab.id === 'barcode') {
                    setQrResult(null);
                    setQrScanningActive(true);
                  }
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-black tracking-wider transition-all whitespace-nowrap ${
                  active
                    ? 'text-amber-400 bg-white/10'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Bottom 3-Column Thumb Controls: Gallery/Pause | Samsung Shutter | Switch Lens */}
        <div className="flex items-center justify-between max-w-md mx-auto w-full px-2">
          {/* Left Circular Gallery Thumbnail OR Video Pause/Resume when recording */}
          {mode === 'video' && isRecording ? (
            <button
              type="button"
              onClick={handleTogglePauseVideoRecording}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center active:scale-95 transition-transform ${
                isRecordingPaused
                  ? 'bg-amber-400 text-slate-950 border-amber-200'
                  : 'bg-slate-900 text-white border-white/40'
              }`}
              aria-label={isRecordingPaused ? 'Resume Video' : 'Pause Video'}
              title={isRecordingPaused ? 'Resume Recording' : 'Pause Recording'}
            >
              {isRecordingPaused ? <Play size={20} /> : <Pause size={20} />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (mode === 'video' && recordedVideoUrl) {
                  setRecordedVideoUrl(recordedVideoUrl);
                } else if (capturedPhotoUrl) {
                  setCapturedPhotoUrl(capturedPhotoUrl);
                } else if (onNavigate) {
                  onNavigate(mode === 'video' ? 'videos' : 'gallery_images');
                }
              }}
              className="w-12 h-12 rounded-full bg-slate-900 border-2 border-white/30 overflow-hidden flex items-center justify-center active:scale-95 transition-transform"
              title={mode === 'video' ? 'Open Videos' : 'Open Gallery Images'}
            >
              {lastThumbUrl ? (
                <img src={lastThumbUrl} alt="Last capture" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon size={20} className="text-slate-300" />
              )}
            </button>
          )}

          {/* Center Samsung Shutter Button */}
          <button
            type="button"
            onClick={handlePrimaryShutter}
            className="relative w-[72px] h-[72px] rounded-full border-4 border-white flex items-center justify-center active:scale-95 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.2)]"
            aria-label="Camera Shutter"
          >
            {mode === 'video' ? (
              isRecording ? (
                <span className="w-7 h-7 rounded-md bg-rose-500 animate-pulse" />
              ) : (
                <span className="w-14 h-14 rounded-full bg-rose-600 flex items-center justify-center">
                  <Video size={22} className="text-white" />
                </span>
              )
            ) : mode === 'barcode' ? (
              <span className="w-14 h-14 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center">
                <QrCode size={24} />
              </span>
            ) : (
              <span className="w-14 h-14 rounded-full bg-white" />
            )}
          </button>

          {/* Right Switch Front/Back Camera Button */}
          <button
            type="button"
            onClick={() =>
              setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))
            }
            className="w-12 h-12 rounded-full bg-slate-900 border border-white/25 flex items-center justify-center active:scale-95 transition-transform"
            aria-label="Switch Camera"
            title="Switch Front / Rear Camera"
          >
            <SwitchCamera size={22} className="text-white" />
          </button>
        </div>
      </div>

      {/* ==================== UPLOADED STICKERS BOTTOM SHEET ==================== */}
      {showStickerSheet && (
        <div
          onClick={() => setShowStickerSheet(false)}
          className="fixed inset-0 z-[135] bg-black/70 backdrop-blur-sm flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl bg-slate-900 border-t border-white/15 p-4 space-y-4 max-h-[75vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Sticker size={18} className="text-emerald-400" />
                  <span>
                    {lang === 'ur' ? 'اپلوڈ شدہ اسٹیکرز' : 'Uploaded Stickers'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Tap any sticker to place on camera, then drag or resize smaller/larger.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStickerSheet(false)}
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X size={17} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => stickerUploadInputRef.current?.click()}
                className="w-full py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Upload size={15} />
                <span>Upload Sticker (PNG / JPG / GIF)</span>
              </button>
              <button
                type="button"
                onClick={() => borderUploadInputRef.current?.click()}
                className="w-full py-2.5 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Layers size={15} />
                <span>Upload Video/Photo Border</span>
              </button>
            </div>

            {/* Video & Photo Borders Section (from Gallery Stickers -> Borders folder) */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-black uppercase tracking-wider text-orange-300">
                  Video &amp; Photo Borders ({vaultBorderFrames.length})
                </div>
                {activeBorderFrame && (
                  <button
                    type="button"
                    onClick={() => setActiveBorderFrame(null)}
                    className="text-[11px] font-black text-rose-400 hover:underline"
                  >
                    Remove Border
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {vaultBorderFrames.map((brd) => {
                  const isActive = activeBorderFrame?.id === brd.id;
                  return (
                    <button
                      key={brd.id}
                      type="button"
                      onClick={() => {
                        setActiveBorderFrame(isActive ? null : brd);
                        setShowStickerSheet(false);
                        showToast(isActive ? 'Border removed' : `Applied border: ${brd.name}`);
                      }}
                      className={`rounded-2xl p-2 flex flex-col items-center gap-1 border-2 transition-all ${
                        isActive
                          ? 'bg-orange-500/20 border-orange-400'
                          : 'bg-slate-800 border-white/15 hover:border-white/40'
                      }`}
                    >
                      <img
                        src={brd.dataUrl}
                        alt={brd.name}
                        className="w-full h-14 object-contain"
                      />
                      <span className="text-[10px] font-bold text-white truncate w-full text-center">
                        {brd.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gallery Stickers Vault Stickers */}
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-300 mb-2">
                Gallery Stickers ({vaultStickers.length})
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {vaultStickers.map((stk) => (
                  <div
                    key={stk.id}
                    className="relative group rounded-2xl bg-slate-800 border border-white/15 p-2 flex flex-col items-center gap-1"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        placeStickerOnStage({
                          id: stk.id,
                          name: stk.name,
                          dataUrl: stk.dataUrl,
                        })
                      }
                      className="w-full aspect-square flex items-center justify-center"
                    >
                      <img
                        src={stk.dataUrl}
                        alt={stk.name}
                        className="max-w-full max-h-full object-contain"
                      />
                    </button>
                    <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                      {stk.name}
                    </span>
                    {!stk.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => StickerVaultService.deleteFile(stk.id)}
                        className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow"
                        title="Delete Sticker"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Legacy / Preset School Stickers */}
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">
                School Preset Stickers
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {PRESET_SCHOOL_STICKERS.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => placeStickerOnStage(stk)}
                    className="rounded-2xl bg-slate-800/80 hover:bg-slate-700 border border-white/15 p-2.5 flex flex-col items-center gap-1"
                  >
                    <img
                      src={stk.dataUrl}
                      alt={stk.name}
                      className="w-12 h-12 object-contain"
                    />
                    <span className="text-[11px] font-bold text-white truncate w-full text-center">
                      {stk.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CAPTURED PHOTO PREVIEW MODAL ==================== */}
      {capturedPhotoUrl && (
        <div className="fixed inset-0 z-[140] bg-black flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-black/90 border-b border-white/10">
            <h3 className="text-sm font-black text-emerald-400 flex items-center gap-2">
              <CheckCircle2 size={17} />
              <span>Saved to Phone Storage & Gallery</span>
            </h3>
            <button
              type="button"
              onClick={() => setCapturedPhotoUrl(null)}
              className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-3 overflow-hidden">
            <img
              src={capturedPhotoUrl}
              alt="Captured photo"
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
            />
          </div>
          <div className="p-4 bg-black/90 border-t border-white/10 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                const fileName = `GPS_Chambai_Photo_${Date.now()}.jpg`;
                saveFileToGpsChambaiFolder(
                  fileName,
                  capturedPhotoUrl,
                  'image/jpeg',
                  'GPS Chambai Kohat/Pictures',
                  'Camera Photo'
                );
                showToast(`Downloaded "${fileName}" to Phone Storage!`);
              }}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5"
            >
              <Download size={15} />
              <span>Save Copy</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void shareDocumentOrFile({
                  title: 'GPS Chambai Photo',
                  text: 'Captured photo from GPS Chambai Kohat Camera',
                  fileName: `GPS_Chambai_Photo_${Date.now()}.jpg`,
                  dataUrl: capturedPhotoUrl,
                  mimeType: 'image/jpeg',
                })
              }
              className="px-4 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1.5"
            >
              <Share2 size={15} />
              <span>Share</span>
            </button>
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  setCapturedPhotoUrl(null);
                  onNavigate('gallery_images');
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5"
              >
                <ImageIcon size={15} />
                <span>Gallery</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCapturedPhotoUrl(null)}
              className="px-4 py-2.5 rounded-xl bg-white/15 text-white font-black text-xs"
            >
              Retake
            </button>
          </div>
        </div>
      )}

      {/* ==================== RECORDED VIDEO PREVIEW MODAL ==================== */}
      {recordedVideoUrl && (
        <div className="fixed inset-0 z-[140] bg-black flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-black/90 border-b border-white/10">
            <h3 className="text-sm font-black text-emerald-400 flex items-center gap-2">
              <CheckCircle2 size={17} />
              <span>Video Saved to Phone Storage</span>
            </h3>
            <button
              type="button"
              onClick={() => setRecordedVideoUrl(null)}
              className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-3">
            <video
              src={recordedVideoUrl}
              controls
              playsInline
              className="max-w-full max-h-full rounded-2xl bg-black"
            />
          </div>
          <div className="p-4 bg-black/90 border-t border-white/10 flex flex-wrap justify-center gap-2.5">
            {recordedVideoBlob && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const ext = recordedVideoBlob.type.includes('mp4') ? 'mp4' : 'webm';
                    const fileName = `GPS_Chambai_Video_${Date.now()}.${ext}`;
                    saveFileToGpsChambaiFolder(
                      fileName,
                      recordedVideoBlob,
                      recordedVideoBlob.type || 'video/mp4',
                      'GPS Chambai Kohat/Videos',
                      'Camera Video'
                    );
                    showToast(`Downloaded "${fileName}" to Phone Storage!`);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1.5"
                >
                  <Download size={15} />
                  <span>Download Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ext = recordedVideoBlob.type.includes('mp4') ? 'mp4' : 'webm';
                    void shareDocumentOrFile({
                      title: 'GPS Chambai Video',
                      text: 'Recorded video from GPS Chambai Kohat Camera',
                      fileName: `GPS_Chambai_Video_${Date.now()}.${ext}`,
                      blob: recordedVideoBlob,
                      mimeType: recordedVideoBlob.type || 'video/mp4',
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5"
                >
                  <Share2 size={15} />
                  <span>Share</span>
                </button>
              </>
            )}
            {onNavigate && (
              <button
                type="button"
                onClick={() => {
                  setRecordedVideoUrl(null);
                  onNavigate('videos');
                }}
                className="px-4 py-2.5 rounded-xl bg-white/15 text-white font-black text-xs flex items-center gap-1.5"
              >
                <Video size={15} />
                <span>Videos</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRecordedVideoUrl(null)}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ==================== INTEGRATED MY SCAN STUDIO MODAL (ENHANCE, BOOK/ERASE, OCR/TTS, PDF STUDIO, LIBRARY/BIN) ==================== */}
      <CameraScanStudioModal
        isOpen={studioOpen || Boolean(scanSourceDataUrl)}
        initialTab={studioInitialTab}
        lang={lang}
        scanSubMode={scanSubMode}
        scanSourceDataUrl={scanSourceDataUrl}
        scannedResultUrl={scannedResultUrl}
        scanCorners={scanCorners}
        scanFilterId={scanFilterId}
        scanAdjustments={scanAdjustments}
        batchPages={batchPages}
        ocrText={ocrText}
        onSetScanSourceDataUrl={setScanSourceDataUrl}
        onSetScannedResultUrl={setScannedResultUrl}
        onSetScanCorners={setScanCorners}
        onSetScanFilterId={setScanFilterId}
        onSetScanAdjustments={setScanAdjustments}
        onSetBatchPages={setBatchPages}
        onSetOcrText={setOcrText}
        onApplyEnhancedRender={applyEnhancedRenderFromState}
        onOpenImagePicker={() => nativeScanPickRef.current?.click()}
        onCloseToCamera={() => {
          setStudioOpen(false);
          refreshSavedScansCount();
        }}
        onToast={(msg) => {
          showToast(msg);
          refreshSavedScansCount();
        }}
        onBusy={setBusyMessage}
      />

      {/* ==================== QR / BARCODE RESULT BOTTOM CARD ==================== */}
      {mode === 'barcode' && qrResult && (
        <div className="fixed inset-x-3 bottom-28 z-[140] max-w-md mx-auto rounded-3xl bg-slate-900/95 backdrop-blur-md border border-amber-400/50 p-4 shadow-2xl space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase mb-1">
                {qrFormat}
              </span>
              <p className="text-sm font-black text-white break-all">{qrResult}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQrResult(null);
                setQrScanningActive(true);
              }}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {matchedStudent && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-2.5 text-xs">
              <div className="font-black text-emerald-300">
                Student Matched: {matchedStudent.name}
              </div>
              <div className="text-slate-300">
                Class: {matchedStudent.classId} • Adm No: {matchedStudent.admissionNo}
              </div>
            </div>
          )}

          {matchedStaff && (
            <div className="rounded-2xl bg-sky-500/15 border border-sky-400/40 p-2.5 text-xs">
              <div className="font-black text-sky-300">
                Staff Matched: {matchedStaff.name}
              </div>
              <div className="text-slate-300">
                {matchedStaff.designation || 'Teacher'} {matchedStaff.personalNo ? `• Personal No: ${matchedStaff.personalNo}` : ''}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(qrResult);
                showToast('Copied decoded text!');
              }}
              className="px-3.5 py-2 rounded-xl bg-white/15 text-xs font-black flex items-center gap-1.5"
            >
              <Copy size={14} />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void shareDocumentOrFile({
                  title: 'GPS Chambai QR Scan',
                  text: qrResult,
                  fileName: `QR_Scan_${Date.now()}.txt`,
                  blob: new Blob([qrResult], { type: 'text/plain' }),
                  mimeType: 'text/plain',
                })
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5"
            >
              <Share2 size={14} />
              <span>Share</span>
            </button>
            {/^https?:\/\//i.test(qrResult) && (
              <button
                type="button"
                onClick={() => setPendingExternalUrl(qrResult)}
                className="px-3.5 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
              >
                <ExternalLink size={14} />
                <span>Open Link</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQrResult(null);
                setQrScanningActive(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black flex items-center gap-1.5 ml-auto"
            >
              <RefreshCw size={14} />
              <span>Scan Again</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== QR / BARCODE SCAN HISTORY MODAL ==================== */}
      {showQrHistoryModal && (
        <div
          onClick={() => setShowQrHistoryModal(false)}
          className="fixed inset-0 z-[145] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-slate-900 border border-white/15 p-4 space-y-3 max-h-[80vh] flex flex-col"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History size={18} className="text-amber-400" />
                <h3 className="text-sm font-black text-white">
                  QR &amp; Barcode History ({qrHistory.length})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {qrHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearQrHistory(true)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600/90 text-white text-[11px] font-black"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowQrHistoryModal(false)}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {qrHistory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                  No QR or Barcode scans recorded yet.
                </div>
              ) : (
                qrHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-slate-800/80 border border-white/10 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[9px] font-black uppercase">
                          {item.format}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {DateFormatter.formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-white break-all">{item.value}</p>
                      {item.matchedLabel && (
                        <p className="text-[11px] font-black text-emerald-300">{item.matchedLabel}</p>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(item.value);
                            showToast('Copied QR history text!');
                          }}
                          className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-black text-white"
                        >
                          Copy
                        </button>
                        {/^https?:\/\//i.test(item.value) && (
                          <button
                            type="button"
                            onClick={() => setPendingExternalUrl(item.value)}
                            className="px-2 py-1 rounded-lg bg-sky-500 text-slate-950 text-[10px] font-black"
                          >
                            Open Link
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteQrEntryId(item.id)}
                      className="w-8 h-8 rounded-lg bg-rose-600/20 text-rose-300 hover:bg-rose-600 hover:text-white flex items-center justify-center shrink-0"
                      title="Delete entry"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM DELETE QR ENTRY MODAL ==================== */}
      {confirmDeleteQrEntryId && (
        <div className="fixed inset-0 z-[155] bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border border-white/15 p-4 space-y-3">
            <h4 className="text-sm font-black text-white">Delete QR History Entry?</h4>
            <p className="text-xs text-slate-300">
              This will permanently remove this scanned QR/Barcode record from your history.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteQrEntryId(null)}
                className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setQrHistory((prev) => prev.filter((x) => x.id !== confirmDeleteQrEntryId));
                  setConfirmDeleteQrEntryId(null);
                  showToast('Deleted QR history entry');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM CLEAR ALL QR HISTORY MODAL ==================== */}
      {confirmClearQrHistory && (
        <div className="fixed inset-0 z-[155] bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border border-white/15 p-4 space-y-3">
            <h4 className="text-sm font-black text-white">Clear All QR Scan History?</h4>
            <p className="text-xs text-slate-300">
              All {qrHistory.length} scanned QR/Barcode records will be permanently removed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearQrHistory(false)}
                className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-black"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setQrHistory([]);
                  setConfirmClearQrHistory(false);
                  showToast('Cleared all QR scan history');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EXTERNAL LINK SAFETY CONFIRMATION MODAL ==================== */}
      {pendingExternalUrl && (
        <div className="fixed inset-0 z-[160] bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border border-sky-400/40 p-4 space-y-3">
            <h4 className="text-sm font-black text-sky-300 flex items-center gap-2">
              <ExternalLink size={16} />
              <span>Open Scanned External Link?</span>
            </h4>
            <p className="text-xs text-slate-300 break-all bg-black/50 rounded-xl p-2.5 border border-white/10">
              {pendingExternalUrl}
            </p>
            <p className="text-[11px] text-slate-400">
              Verify this domain before proceeding outside GPS Chambai Kohat.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingExternalUrl(null)}
                className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-black"
              >
                Cancel
              </button>
              <a
                href={pendingExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingExternalUrl(null)}
                className="px-3.5 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black flex items-center gap-1"
              >
                <ExternalLink size={13} />
                <span>Open Link</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Toast & Busy Pill */}
      {(toastMsg || busyMessage) && (
        <div className="fixed top-16 inset-x-4 z-[150] flex justify-center pointer-events-none">
          <div className="px-4 py-2 rounded-full bg-emerald-600/95 text-white text-xs font-black shadow-xl border border-emerald-300/40">
            {busyMessage || toastMsg}
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraModule;
