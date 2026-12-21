import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Crop,
  FlipHorizontal2,
  Loader2,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_DOCUMENT_QUAD,
  DEFAULT_SCAN_ADJUSTMENTS,
  SCAN_FILTER_PRESETS,
  ScanAdjustments,
  ScanFilterPresetId,
  ScanPoint,
  detectDocumentQuadFromRgba,
  loadImageElement,
  renderEnhancedScanDataUrl,
  validateScanQuad,
} from '../../../services/scannerImageEngine';
import { MyScanWorkingPage } from './myScanTypes';

interface EditorSnapshot {
  corners: ScanPoint[];
  filterId: ScanFilterPresetId;
  adjustments: ScanAdjustments;
}

interface MyScanImageEditorPanelProps {
  page: MyScanWorkingPage;
  totalPages: number;
  currentPageIndex: number;
  onSelectPageIndex: (idx: number) => void;
  onApplyToCurrent: (
    updatedProcessedUrl: string,
    corners: ScanPoint[],
    filterId: ScanFilterPresetId,
    adjustments: ScanAdjustments
  ) => void;
  onApplyFilterToAllPages: (
    filterId: ScanFilterPresetId,
    adjustments: ScanAdjustments
  ) => Promise<void>;
  onCancelToCamera: () => void;
}

type StudioTab = 'filters' | 'crop' | 'adjust';

const MAGNIFIER_SIZE = 104;
const MAGNIFIER_ZOOM = 2.8;

export const MyScanImageEditorPanel: React.FC<MyScanImageEditorPanelProps> = ({
  page,
  totalPages,
  currentPageIndex,
  onSelectPageIndex,
  onApplyToCurrent,
  onApplyFilterToAllPages,
  onCancelToCamera,
}) => {
  const [corners, setCorners] = useState<ScanPoint[]>(page.corners || DEFAULT_DOCUMENT_QUAD);
  const [pendingCorners, setPendingCorners] = useState<ScanPoint[]>(
    page.corners || DEFAULT_DOCUMENT_QUAD
  );
  const [cropError, setCropError] = useState<string | null>(null);
  const [filterId, setFilterId] = useState<ScanFilterPresetId>(page.filterId || 'magic_color');
  const [adjustments, setAdjustments] = useState<ScanAdjustments>(
    page.adjustments || DEFAULT_SCAN_ADJUSTMENTS
  );
  const [previewUrl, setPreviewUrl] = useState<string>(page.processedDataUrl);
  const [isRendering, setIsRendering] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);
  const [activeTab, setActiveTab] = useState<StudioTab>(
    page.uncertainCorners ? 'crop' : 'filters'
  );
  const [compareBeforeAfter, setCompareBeforeAfter] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [filterThumbs, setFilterThumbs] = useState<Record<string, string>>({});
  const [activeDragIdx, setActiveDragIdx] = useState<number | null>(null);
  const [cropStageSize, setCropStageSize] = useState<{ w: number; h: number }>({ w: 320, h: 320 });

  const [history, setHistory] = useState<EditorSnapshot[]>([
    {
      corners: page.corners || DEFAULT_DOCUMENT_QUAD,
      filterId: page.filterId || 'magic_color',
      adjustments: page.adjustments || DEFAULT_SCAN_ADJUSTMENTS,
    },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const cropBoxRef = useRef<HTMLDivElement | null>(null);
  const magnifierCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedOrigImgRef = useRef<HTMLImageElement | null>(null);
  const draggingCornerIdxRef = useRef<number | null>(null);

  useEffect(() => {
    const snap: EditorSnapshot = {
      corners: page.corners || DEFAULT_DOCUMENT_QUAD,
      filterId: page.filterId || 'magic_color',
      adjustments: page.adjustments || DEFAULT_SCAN_ADJUSTMENTS,
    };
    setCorners(snap.corners);
    setPendingCorners(snap.corners);
    setCropError(null);
    setFilterId(snap.filterId);
    setAdjustments(snap.adjustments);
    setPreviewUrl(page.processedDataUrl);
    setActiveTab(page.uncertainCorners ? 'crop' : 'filters');
    setActiveDragIdx(null);
    draggingCornerIdxRef.current = null;
    setHistory([snap]);
    setHistoryIdx(0);
  }, [page.id]);

  // Preload full-res source image once for instant 60fps zoom magnifier rendering
  useEffect(() => {
    let alive = true;
    loadedOrigImgRef.current = null;
    void loadImageElement(page.originalDataUrl)
      .then((img) => {
        if (alive) {
          loadedOrigImgRef.current = img;
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [page.originalDataUrl]);

  // Keep crop box measured accurately across device widths & densities
  useEffect(() => {
    const el = cropBoxRef.current;
    if (!el || activeTab !== 'crop') return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setCropStageSize({ w: r.width, h: r.height });
      }
    };
    sync();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, [activeTab, page.id]);

  // Draw live zoomed region underneath active dragged crop point into circular magnifier canvas
  useEffect(() => {
    if (activeDragIdx === null) return;
    const canvas = magnifierCanvasRef.current;
    const img = loadedOrigImgRef.current;
    const pt = pendingCorners[activeDragIdx];
    if (!canvas || !img || !pt) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return;

    ctx.clearRect(0, 0, MAGNIFIER_SIZE, MAGNIFIER_SIZE);
    ctx.fillStyle = '#090C10';
    ctx.fillRect(0, 0, MAGNIFIER_SIZE, MAGNIFIER_SIZE);

    // Map stage display scale -> magnified source sampling window
    const displayW = Math.max(120, cropStageSize.w);
    const ratioToOrig = natW / displayW;
    const sampleSize = (MAGNIFIER_SIZE / MAGNIFIER_ZOOM) * ratioToOrig;
    const centerX = pt.x * natW;
    const centerY = pt.y * natH;

    const sx = centerX - sampleSize / 2;
    const sy = centerY - sampleSize / 2;

    // Handle source boundaries safely by computing clamped overlap rect
    const srcLeft = Math.max(0, sx);
    const srcTop = Math.max(0, sy);
    const srcRight = Math.min(natW, sx + sampleSize);
    const srcBottom = Math.min(natH, sy + sampleSize);
    const clippedW = srcRight - srcLeft;
    const clippedH = srcBottom - srcTop;

    if (clippedW > 0 && clippedH > 0) {
      const dstX = ((srcLeft - sx) / sampleSize) * MAGNIFIER_SIZE;
      const dstY = ((srcTop - sy) / sampleSize) * MAGNIFIER_SIZE;
      const dstW = (clippedW / sampleSize) * MAGNIFIER_SIZE;
      const dstH = (clippedH / sampleSize) * MAGNIFIER_SIZE;
      ctx.drawImage(img, srcLeft, srcTop, clippedW, clippedH, dstX, dstY, dstW, dstH);
    }
  }, [activeDragIdx, cropStageSize.w, pendingCorners]);

  // Generate real miniature live preview thumbnails of the captured document for each vFlat filter
  useEffect(() => {
    let cancelled = false;
    const generateFilterPreviews = async () => {
      try {
        const img = await loadImageElement(page.originalDataUrl);
        const tw = 96;
        const th = Math.max(
          72,
          Math.round((tw * (img.naturalHeight || 120)) / (img.naturalWidth || 96))
        );
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = tw;
        thumbCanvas.height = th;
        const tctx = thumbCanvas.getContext('2d');
        if (!tctx) return;
        tctx.drawImage(img, 0, 0, tw, th);
        const tinyOriginalUrl = thumbCanvas.toDataURL('image/jpeg', 0.8);

        for (const preset of SCAN_FILTER_PRESETS) {
          if (cancelled) return;
          const rendered = await renderEnhancedScanDataUrl(
            tinyOriginalUrl,
            DEFAULT_DOCUMENT_QUAD,
            preset.id,
            DEFAULT_SCAN_ADJUSTMENTS
          );
          if (cancelled) return;
          setFilterThumbs((prev) => ({ ...prev, [preset.id]: rendered }));
        }
      } catch {
        // Ignore thumbnail generation error on synthetic/empty image
      }
    };
    setFilterThumbs({});
    void generateFilterPreviews();
    return () => {
      cancelled = true;
    };
  }, [page.id, page.originalDataUrl]);

  const pushSnapshot = (next: EditorSnapshot) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIdx + 1);
      const updated = [...sliced, next];
      setHistoryIdx(updated.length - 1);
      return updated;
    });
  };

  useEffect(() => {
    let active = true;
    setIsRendering(true);
    const timer = window.setTimeout(() => {
      void renderEnhancedScanDataUrl(
        page.originalDataUrl,
        corners,
        filterId,
        adjustments,
        page.targetAspectRatio
      )
        .then((resUrl) => {
          if (active) setPreviewUrl(resUrl);
        })
        .finally(() => {
          if (active) setIsRendering(false);
        });
    }, 80);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [adjustments, corners, filterId, page.originalDataUrl, page.targetAspectRatio]);

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const prev = history[historyIdx - 1];
    setHistoryIdx(historyIdx - 1);
    setCorners(prev.corners);
    setPendingCorners(prev.corners);
    setFilterId(prev.filterId);
    setAdjustments(prev.adjustments);
    setCropError(null);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const next = history[historyIdx + 1];
    setHistoryIdx(historyIdx + 1);
    setCorners(next.corners);
    setPendingCorners(next.corners);
    setFilterId(next.filterId);
    setAdjustments(next.adjustments);
    setCropError(null);
  };

  const handleAutoDetectCorners = async () => {
    setCropError(null);
    try {
      const img = await loadImageElement(page.originalDataUrl);
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = Math.max(
        100,
        Math.round((200 * (img.naturalHeight || 120)) / (img.naturalWidth || 200))
      );
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const detected = detectDocumentQuadFromRgba(
        ctx.getImageData(0, 0, c.width, c.height).data,
        c.width,
        c.height
      );
      setPendingCorners(detected.corners);
    } catch {
      setPendingCorners(DEFAULT_DOCUMENT_QUAD);
    }
  };

  const handleFullFrameCorners = () => {
    setCropError(null);
    setPendingCorners([
      { x: 0.01, y: 0.01 },
      { x: 0.99, y: 0.01 },
      { x: 0.99, y: 0.99 },
      { x: 0.01, y: 0.99 },
    ]);
  };

  const handleConfirmManualCrop = async () => {
    const check = validateScanQuad(pendingCorners);
    if (!check.valid) {
      setCropError(
        check.reason ||
          'Invalid crop points. Adjust all 4 corners cleanly around the document and tap OK.'
      );
      return;
    }

    setCropError(null);
    setIsRendering(true);
    try {
      const confirmedCorners = pendingCorners.map((p) => ({ ...p }));
      const croppedUrl = await renderEnhancedScanDataUrl(
        page.originalDataUrl,
        confirmedCorners,
        filterId,
        adjustments,
        page.targetAspectRatio
      );
      setCorners(confirmedCorners);
      setPreviewUrl(croppedUrl);
      pushSnapshot({ corners: confirmedCorners, filterId, adjustments });
      setActiveTab('filters');
    } finally {
      setIsRendering(false);
    }
  };

  const handleResetOriginal = () => {
    const resetSnap: EditorSnapshot = {
      corners: [
        { x: 0.02, y: 0.02 },
        { x: 0.98, y: 0.02 },
        { x: 0.98, y: 0.98 },
        { x: 0.02, y: 0.98 },
      ],
      filterId: 'original',
      adjustments: {
        ...DEFAULT_SCAN_ADJUSTMENTS,
        brightness: 0,
        exposure: 0,
        contrast: 0,
        sharpness: 0,
        saturation: 0,
        noiseReduction: 0,
        intensity: 100,
        rotationDeg: 0,
        dewarpBookCurve: false,
        cleanFingerBorders: false,
      },
    };
    setCorners(resetSnap.corners);
    setPendingCorners(resetSnap.corners);
    setCropError(null);
    setFilterId(resetSnap.filterId);
    setAdjustments(resetSnap.adjustments);
    pushSnapshot(resetSnap);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const idx = draggingCornerIdxRef.current;
    if (idx === null || !cropBoxRef.current) return;
    const rect = cropBoxRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setCropStageSize({ w: rect.width, h: rect.height });
    const nx = Math.min(0.99, Math.max(0.01, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(0.99, Math.max(0.01, (e.clientY - rect.top) / rect.height));
    setCropError(null);
    setPendingCorners((prev) => prev.map((pt, i) => (i === idx ? { x: nx, y: ny } : pt)));
  };

  const handlePointerUp = () => {
    if (draggingCornerIdxRef.current !== null) {
      draggingCornerIdxRef.current = null;
      setActiveDragIdx(null);
    }
  };

  const updateAdj = (patch: Partial<ScanAdjustments>, recordHistory = true) => {
    const next = { ...adjustments, ...patch };
    setAdjustments(next);
    if (recordHistory) {
      pushSnapshot({ corners, filterId, adjustments: next });
    }
  };

  const handleRotate = (delta: 90 | 270 | 180) => {
    const nextDeg = (((adjustments.rotationDeg + delta) % 360) as 0 | 90 | 180 | 270);
    updateAdj({ rotationDeg: nextDeg });
  };

  const quadPoints = pendingCorners
    .map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`)
    .join(' ');

  const isCropActive = activeTab === 'crop';

  // Compute smart non-obstructing coordinates for the circular zoom loupe
  const activePoint = activeDragIdx !== null ? pendingCorners[activeDragIdx] : null;
  const loupePos = (() => {
    if (!activePoint) return null;
    const stageW = Math.max(160, cropStageSize.w);
    const stageH = Math.max(160, cropStageSize.h);
    const px = activePoint.x * stageW;
    const py = activePoint.y * stageH;
    const half = MAGNIFIER_SIZE / 2;
    const clampedLeft = Math.min(stageW - half - 6, Math.max(half + 6, px));
    const placeBelow = activePoint.y < 0.28;
    const rawTop = placeBelow ? py + half + 30 : py - half - 34;
    const clampedTop = Math.min(stageH - half - 4, Math.max(half + 4, rawTop));
    return { left: clampedLeft, top: clampedTop };
  })();

  const pendingChanged = pendingCorners.some(
    (p, i) =>
      Math.abs(p.x - (corners[i]?.x ?? p.x)) > 0.002 ||
      Math.abs(p.y - (corners[i]?.y ?? p.y)) > 0.002
  );

  return (
    <div className="flex flex-col w-full h-full min-h-full bg-[#090C10] text-white">
      {/* VFLAT TOP STUDIO HEADER */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#0F141B] border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onCancelToCamera}
          className="h-10 px-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Camera</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={historyIdx <= 0}
            onClick={handleUndo}
            aria-label="Undo"
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/18 disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            disabled={historyIdx >= history.length - 1}
            onClick={handleRedo}
            aria-label="Redo"
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/18 disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            onClick={() => handleRotate(90)}
            aria-label="Rotate 90 degrees"
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/18 flex items-center justify-center cursor-pointer"
          >
            <RotateCw size={16} />
          </button>
          <button
            type="button"
            onClick={handleResetOriginal}
            title="Reset to Original"
            className="h-9 px-2.5 rounded-full bg-white/8 hover:bg-white/18 text-[11px] font-bold cursor-pointer"
          >
            Reset
          </button>
        </div>

        <button
          type="button"
          onClick={() => onApplyToCurrent(previewUrl, corners, filterId, adjustments)}
          className="h-10 px-4 rounded-full bg-[#00E5CC] hover:brightness-105 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-[0_0_14px_rgba(0,229,204,0.35)] cursor-pointer"
        >
          <Check size={16} />
          <span>Save</span>
        </button>
      </div>

      {/* PAGE SWITCHER IF MULTI-PAGE */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0F141B]/90 border-b border-slate-800/70 overflow-x-auto no-scrollbar">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectPageIndex(idx)}
              className={`h-7 px-3 rounded-full text-[11px] font-black shrink-0 cursor-pointer transition-colors ${
                idx === currentPageIndex
                  ? 'bg-[#00E5CC] text-slate-950'
                  : 'bg-white/10 text-slate-300 hover:bg-white/20'
              }`}
            >
              Page {idx + 1}
            </button>
          ))}
        </div>
      )}

      {/* PREVIEW STAGE */}
      <div className="relative flex-1 min-h-[240px] bg-black flex flex-col items-center justify-center p-3 overflow-hidden">
        {!isCropActive && (
          <button
            type="button"
            onClick={() => setCompareBeforeAfter((v) => !v)}
            className={`absolute top-2.5 right-3 z-20 h-8 px-3 rounded-full text-[11px] font-black flex items-center gap-1.5 border cursor-pointer transition-colors ${
              compareBeforeAfter
                ? 'bg-[#00E5CC] text-slate-950 border-[#00E5CC]'
                : 'bg-black/65 text-white border-white/20 hover:bg-black/85'
            }`}
          >
            <FlipHorizontal2 size={13} />
            <span>Compare</span>
          </button>
        )}

        {isCropActive && cropError && (
          <div
            data-testid="crop-validation-error"
            className="mb-2 max-w-md px-3 py-1.5 rounded-xl bg-rose-600/95 text-white text-xs font-bold flex items-center gap-2 shadow-lg z-20"
          >
            <AlertTriangle size={14} className="shrink-0" />
            <span>{cropError}</span>
          </div>
        )}

        {isCropActive && !cropError && (
          <div className="mb-2 px-3 py-1 rounded-full bg-white/10 text-slate-200 text-[11px] font-semibold">
            {pendingChanged
              ? 'Corners adjusted · Tap OK to crop & preview'
              : 'Drag any corner point (zoom loupe helps align), then tap OK'}
          </div>
        )}

        {isCropActive ? (
          <div
            ref={cropBoxRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative max-h-full max-w-full inline-flex touch-none select-none"
          >
            <img
              src={page.originalDataUrl}
              alt="4-corner perspective crop"
              draggable={false}
              className="max-h-[44vh] w-auto object-contain rounded-lg select-none"
            />
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <polygon
                points={quadPoints}
                fill={cropError ? 'rgba(244, 63, 94, 0.18)' : 'rgba(0, 229, 204, 0.16)'}
                stroke={cropError ? '#FB7185' : '#00E5CC'}
                strokeWidth="0.9"
              />
            </svg>

            {/* 4 Independent Precision Touch Handles (>= 44px hitbox) */}
            {pendingCorners.map((pt, idx) => {
              const isDraggingThis = activeDragIdx === idx;
              return (
                <div
                  key={idx}
                  data-testid={`crop-corner-handle-${idx}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingCornerIdxRef.current = idx;
                    setActiveDragIdx(idx);
                    if (cropBoxRef.current) {
                      const r = cropBoxRef.current.getBoundingClientRect();
                      if (r.width > 0 && r.height > 0) {
                        setCropStageSize({ w: r.width, h: r.height });
                      }
                    }
                  }}
                  style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing z-20"
                >
                  <span
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-transform ${
                      isDraggingThis
                        ? 'scale-115 bg-[#FACC15] border-white shadow-[0_0_14px_rgba(250,204,21,0.9)]'
                        : 'bg-[#00E5CC]/90 border-white shadow-[0_0_12px_rgba(0,229,204,0.8)]'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-slate-950" />
                  </span>
                </div>
              );
            })}

            {/* PHASE 1: Live Circular Zoom Magnifier Preview */}
            {activeDragIdx !== null && loupePos && (
              <div
                data-testid="crop-point-magnifier"
                style={{
                  left: `${loupePos.left}px`,
                  top: `${loupePos.top}px`,
                  width: `${MAGNIFIER_SIZE}px`,
                  height: `${MAGNIFIER_SIZE}px`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full overflow-hidden border-[3px] border-[#00E5CC] ring-2 ring-black/70 shadow-[0_8px_28px_rgba(0,0,0,0.75)] bg-black pointer-events-none z-30"
              >
                <canvas
                  ref={magnifierCanvasRef}
                  width={MAGNIFIER_SIZE}
                  height={MAGNIFIER_SIZE}
                  className="w-full h-full block"
                />
                {/* Crisp Crosshair Reticle & Center Target Dot aligned with crop point */}
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <line x1="50" y1="8" x2="50" y2="41" stroke="#FACC15" strokeWidth="1.6" strokeOpacity="0.9" />
                  <line x1="50" y1="59" x2="50" y2="92" stroke="#FACC15" strokeWidth="1.6" strokeOpacity="0.9" />
                  <line x1="8" y1="50" x2="41" y2="50" stroke="#FACC15" strokeWidth="1.6" strokeOpacity="0.9" />
                  <line x1="59" y1="50" x2="92" y2="50" stroke="#FACC15" strokeWidth="1.6" strokeOpacity="0.9" />
                  <circle cx="50" cy="50" r="8" fill="none" stroke="#00E5CC" strokeWidth="1.5" />
                  <circle cx="50" cy="50" r="2.6" fill="#FACC15" stroke="#090C10" strokeWidth="1" />
                </svg>
              </div>
            )}
          </div>
        ) : compareBeforeAfter ? (
          <div className="relative max-h-[46vh] inline-flex overflow-hidden rounded-lg border border-slate-700">
            <img
              src={previewUrl}
              alt="Enhanced"
              className="max-h-[46vh] w-auto object-contain"
            />
            <div
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              className="absolute inset-0"
            >
              <img
                src={page.originalDataUrl}
                alt="Original"
                className="w-full h-full object-contain"
              />
            </div>
            <div
              style={{ left: `${splitPct}%` }}
              className="absolute inset-y-0 w-0.5 bg-[#00E5CC] pointer-events-none"
            />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-bold">
              Original
            </span>
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#00E5CC] text-slate-950 text-[10px] font-black">
              vFlat Scan
            </span>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            <img
              src={previewUrl}
              alt="Enhanced document preview"
              className="max-h-[46vh] w-auto object-contain rounded-lg shadow-2xl border border-slate-800"
            />
            {isRendering && (
              <div className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full bg-black/80 text-xs font-bold flex items-center gap-1.5 border border-white/15">
                <Loader2 size={13} className="animate-spin text-[#00E5CC]" />
                <span>Enhancing...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {compareBeforeAfter && !isCropActive && (
        <div className="px-4 py-1.5 bg-[#0F141B] border-t border-slate-800/80 flex items-center gap-3">
          <span className="text-[11px] font-bold text-slate-300 shrink-0">Split</span>
          <input
            type="range"
            min={5}
            max={95}
            value={splitPct}
            onChange={(e) => setSplitPct(Number(e.target.value))}
            className="flex-1 accent-[#00E5CC]"
          />
          <span className="text-[11px] font-black w-9 text-right text-[#00E5CC]">{splitPct}%</span>
        </div>
      )}

      {/* VFLAT BOTTOM STUDIO CONTROLS + TABS */}
      <div className="bg-[#0F141B] border-t border-slate-800/80 px-3 pt-2.5 pb-6 space-y-2.5">
        {/* Tab Body */}
        {activeTab === 'filters' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black text-[#00E5CC] uppercase tracking-wider flex items-center gap-1">
                <Sparkles size={13} />
                <span>Scan Filters</span>
              </span>
              {totalPages > 1 && (
                <button
                  type="button"
                  disabled={applyingAll}
                  onClick={async () => {
                    setApplyingAll(true);
                    await onApplyFilterToAllPages(filterId, adjustments);
                    setApplyingAll(false);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/22 text-[10.5px] font-black cursor-pointer"
                >
                  {applyingAll ? 'Applying...' : 'Apply to All Pages'}
                </button>
              )}
            </div>

            {/* Live Thumbnail Filter Carousel */}
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1 no-scrollbar">
              {SCAN_FILTER_PRESETS.map((preset) => {
                const active = filterId === preset.id;
                const thumbSrc = filterThumbs[preset.id];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setFilterId(preset.id);
                      pushSnapshot({ corners, filterId: preset.id, adjustments });
                    }}
                    className={`w-[72px] shrink-0 rounded-xl p-1 border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'border-[#00E5CC] bg-[#00E5CC]/15 ring-1 ring-[#00E5CC]'
                        : 'border-slate-700/80 bg-slate-900/90 hover:border-slate-500'
                    }`}
                  >
                    <div className="w-full aspect-[3/4] rounded-lg overflow-hidden bg-slate-800 flex items-center justify-center">
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={preset.label}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span
                          className="w-5 h-5 rounded-full border border-white/40"
                          style={{ backgroundColor: preset.swatch }}
                        />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold leading-tight truncate w-full text-center ${
                        active ? 'text-[#00E5CC]' : 'text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'crop' && (
          <div className="space-y-2 py-0.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleAutoDetectCorners()}
                  className="h-10 px-3 rounded-full bg-white/14 hover:bg-white/22 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Wand2 size={14} className="text-[#00E5CC]" />
                  <span>Auto Detect</span>
                </button>
                <button
                  type="button"
                  onClick={handleFullFrameCorners}
                  className="h-10 px-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 size={14} />
                  <span>Full Frame</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRotate(270)}
                  className="h-10 px-3 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateAdj({ dewarpBookCurve: !adjustments.dewarpBookCurve })}
                  className={`h-10 px-3 rounded-full text-xs font-bold cursor-pointer ${
                    adjustments.dewarpBookCurve
                      ? 'bg-[#00E5CC]/25 text-[#00E5CC] border border-[#00E5CC]'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  Dewarp
                </button>
                <button
                  type="button"
                  onClick={() => updateAdj({ cleanFingerBorders: !adjustments.cleanFingerBorders })}
                  className={`h-10 px-3 rounded-full text-xs font-bold cursor-pointer ${
                    adjustments.cleanFingerBorders
                      ? 'bg-[#00E5CC]/25 text-[#00E5CC] border border-[#00E5CC]'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  Erase Fingers
                </button>
              </div>

              {/* PHASE 2: Explicit Crop Confirmation OK Button */}
              <button
                type="button"
                data-testid="crop-confirm-ok-btn"
                onClick={() => void handleConfirmManualCrop()}
                className="h-11 px-5 rounded-full bg-[#FACC15] hover:bg-[#fde047] text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-[0_0_16px_rgba(250,204,21,0.45)] shrink-0 cursor-pointer"
              >
                <Check size={16} strokeWidth={2.5} />
                <span>OK</span>
              </button>
            </div>
          </div>
        )}

        {activeTab === 'adjust' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[26vh] overflow-y-auto py-0.5">
            {[
              {
                label: 'Intensity',
                val: adjustments.intensity ?? 100,
                min: 0,
                max: 100,
                onChange: (v: number) => updateAdj({ intensity: v }, false),
                onCommit: (v: number) => updateAdj({ intensity: v }, true),
              },
              {
                label: 'Exposure',
                val: adjustments.exposure ?? 0,
                min: -50,
                max: 50,
                onChange: (v: number) => updateAdj({ exposure: v }, false),
                onCommit: (v: number) => updateAdj({ exposure: v }, true),
              },
              {
                label: 'Brightness',
                val: adjustments.brightness,
                min: -50,
                max: 50,
                onChange: (v: number) => updateAdj({ brightness: v }, false),
                onCommit: (v: number) => updateAdj({ brightness: v }, true),
              },
              {
                label: 'Contrast',
                val: adjustments.contrast,
                min: -50,
                max: 50,
                onChange: (v: number) => updateAdj({ contrast: v }, false),
                onCommit: (v: number) => updateAdj({ contrast: v }, true),
              },
              {
                label: 'Sharpness',
                val: adjustments.sharpness,
                min: 0,
                max: 100,
                onChange: (v: number) => updateAdj({ sharpness: v }, false),
                onCommit: (v: number) => updateAdj({ sharpness: v }, true),
              },
              {
                label: 'Saturation',
                val: adjustments.saturation ?? 0,
                min: -50,
                max: 50,
                onChange: (v: number) => updateAdj({ saturation: v }, false),
                onCommit: (v: number) => updateAdj({ saturation: v }, true),
              },
              {
                label: 'Noise Clean',
                val: adjustments.noiseReduction ?? 0,
                min: 0,
                max: 100,
                onChange: (v: number) => updateAdj({ noiseReduction: v }, false),
                onCommit: (v: number) => updateAdj({ noiseReduction: v }, true),
              },
            ].map((s) => (
              <div
                key={s.label}
                className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800"
              >
                <span className="text-[11px] font-bold w-20 shrink-0 text-slate-300">
                  {s.label}
                </span>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => s.onChange(Number(e.target.value))}
                  onPointerUp={(e) => s.onCommit(Number((e.target as HTMLInputElement).value))}
                  className="flex-1 accent-[#00E5CC]"
                />
                <span className="text-[11px] font-black w-7 text-right text-[#00E5CC]">
                  {s.val}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* vFlat Studio Bottom Tab Switcher */}
        <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80">
          {(
            [
              { id: 'filters', label: 'Filters', Icon: Sparkles },
              { id: 'crop', label: 'Crop & Dewarp', Icon: Crop },
              { id: 'adjust', label: 'Adjust', Icon: SlidersHorizontal },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'crop') {
                    setPendingCorners(corners);
                    setCropError(null);
                  }
                  setActiveTab(id);
                }}
                className={`h-10 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00E5CC]/18 text-[#00E5CC] border border-[#00E5CC]/50'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
