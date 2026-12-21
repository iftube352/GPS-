import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';

interface FitToWidthDocumentFrameProps {
  /** Logical printable A4 document width in pixels (default 794px) */
  documentWidthPx?: number;
  /** Optional ref attached to the unscaled printable paper element for PDF/JPG capture */
  paperRef?: React.RefObject<HTMLDivElement | null>;
  /** Extra label shown in zoom strip */
  zoomLabel?: string;
  children: React.ReactNode;
}

/**
 * Responsive Fit-to-Width A4 document viewport (Prompt 09 Part L):
 * - Automatically fits the complete official A4 sheet inside any mobile, tablet, or desktop container width.
 * - Zero horizontal clipping or overflow in Fit mode.
 * - Preserves exact printable aspect ratio & crisp typography.
 * - Provides optional Zoom In / Zoom Out / Reset Fit controls.
 */
export const FitToWidthDocumentFrame: React.FC<FitToWidthDocumentFrameProps> = ({
  documentWidthPx = 794,
  paperRef,
  zoomLabel,
  children,
}) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const internalPaperRef = useRef<HTMLDivElement>(null);
  const activePaperRef = paperRef || internalPaperRef;

  const [containerWidth, setContainerWidth] = useState<number>(documentWidthPx);
  const [naturalHeight, setNaturalHeight] = useState<number>(1120);
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualScale, setManualScale] = useState<number>(1);

  useEffect(() => {
    const outerEl = outerRef.current;
    if (!outerEl) return;

    const measureOuter = () => {
      const w = outerEl.clientWidth;
      if (w > 40) setContainerWidth(w);
    };
    measureOuter();

    const ro = new ResizeObserver(measureOuter);
    ro.observe(outerEl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const paperEl = activePaperRef.current;
    if (!paperEl) return;

    const measurePaper = () => {
      const h = paperEl.scrollHeight || paperEl.offsetHeight;
      if (h > 100) setNaturalHeight(h);
    };
    measurePaper();

    const ro = new ResizeObserver(measurePaper);
    ro.observe(paperEl);
    return () => ro.disconnect();
  }, [activePaperRef, children]);

  const availableWidth = Math.max(240, containerWidth - 12);
  const fitScale = Math.min(1, availableWidth / documentWidthPx);
  const effectiveScale = zoomMode === 'fit' ? fitScale : manualScale;
  const scaledWidth = Math.round(documentWidthPx * effectiveScale);
  const scaledHeight = Math.ceil(naturalHeight * effectiveScale);
  const displayPercent = Math.round(effectiveScale * 100);

  return (
    <div className="w-full space-y-2">
      {/* Compact Fit-to-Width & Zoom Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs">
        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate">
          {zoomLabel || 'A4 Printable Document • Fit to Width'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setZoomMode('manual');
              setManualScale((prev) =>
                Number(Math.max(0.35, (zoomMode === 'fit' ? fitScale : prev) - 0.1).toFixed(2))
              );
            }}
            aria-label="Zoom out"
            title="Zoom Out"
            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            onClick={() => setZoomMode('fit')}
            title="Fit to Width"
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors ${
              zoomMode === 'fit'
                ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <Maximize2 size={12} />
            <span className="tabular-nums">{displayPercent}%</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomMode('manual');
              setManualScale((prev) =>
                Number(Math.min(1.35, (zoomMode === 'fit' ? fitScale : prev) + 0.1).toFixed(2))
              );
            }}
            aria-label="Zoom in"
            title="Zoom In"
            className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      {/* Responsive Paper Viewport */}
      <div
        ref={outerRef}
        className={`w-full rounded-2xl bg-slate-200/70 dark:bg-slate-900/90 border border-slate-300/80 dark:border-slate-700 p-1.5 sm:p-2 flex justify-center ${
          zoomMode === 'fit' ? 'overflow-x-hidden' : 'overflow-x-auto'
        }`}
      >
        <div
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
            position: 'relative',
            flexShrink: 0,
          }}
        >
          <div
            ref={activePaperRef}
            style={{
              width: `${documentWidthPx}px`,
              transform: `scale(${effectiveScale})`,
              transformOrigin: 'top left',
              backgroundColor: '#FFFFFF',
              color: '#0F172A',
            }}
            className="shadow-xl rounded-xl overflow-hidden"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
