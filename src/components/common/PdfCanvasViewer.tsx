import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  ScrollText,
  Sparkles,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { dataUrlToUint8Array } from '../../services/universalFileService';

if (pdfjsLib?.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export type PdfReadingMode = 'flip' | 'scroll';

interface PdfCanvasViewerProps {
  sourceDataUrlOrUrl: string;
  title?: string;
  initialMode?: PdfReadingMode;
  onNumPagesLoaded?: (numPages: number) => void;
  className?: string;
}

/**
 * Helper to count total PDF pages offline from a DataURL or Uint8Array.
 */
export async function getOfflinePdfPageCount(dataUrlOrBytes: string | Uint8Array): Promise<number> {
  try {
    const bytes =
      typeof dataUrlOrBytes === 'string' ? dataUrlToUint8Array(dataUrlOrBytes) : dataUrlOrBytes;
    const task = pdfjsLib.getDocument({ data: bytes });
    const doc = await task.promise;
    const count = doc.numPages || 1;
    await doc.destroy().catch(() => {});
    return count;
  } catch {
    return 1;
  }
}

interface SingleCanvasPageProps {
  pdfDoc: any;
  pageNumber: number;
  targetCssWidth: number;
  maxAspectWidth?: number;
}

const SingleCanvasPage: React.FC<SingleCanvasPageProps> = ({
  pdfDoc,
  pageNumber,
  targetCssWidth,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pageDims, setPageDims] = useState<{ width: number; height: number } | null>(null);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let renderTask: any = null;

    const renderPage = async () => {
      if (!pdfDoc || !canvasRef.current) return;
      setRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const desiredCssWidth = Math.max(220, targetCssWidth);
        const cssScale = desiredCssWidth / baseViewport.width;
        const dpr = Math.min(2.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

        const cssViewport = page.getViewport({ scale: cssScale });
        const pixelViewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.max(1, Math.floor(pixelViewport.width));
        canvas.height = Math.max(1, Math.floor(pixelViewport.height));
        setPageDims({
          width: Math.round(cssViewport.width),
          height: Math.round(cssViewport.height),
        });

        renderTask = page.render({
          canvasContext: ctx,
          viewport: pixelViewport,
        });
        await renderTask.promise;
      } catch {
        // ignore cancellation errors cleanly
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    renderPage();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {
        // ignore
      }
    };
  }, [pdfDoc, pageNumber, targetCssWidth]);

  return (
    <div
      className="relative bg-white shadow-xl rounded-lg overflow-hidden border border-slate-300/80 mx-auto"
      style={
        pageDims
          ? { width: `${pageDims.width}px`, minHeight: `${pageDims.height}px` }
          : { width: `${Math.max(220, targetCssWidth)}px`, minHeight: '320px' }
      }
    >
      <canvas
        ref={canvasRef}
        style={
          pageDims
            ? { width: `${pageDims.width}px`, height: `${pageDims.height}px`, display: 'block' }
            : { width: '100%', height: 'auto', display: 'block' }
        }
      />
      {rendering && (
        <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
          <Loader2 size={22} className="animate-spin text-emerald-700" />
        </div>
      )}
    </div>
  );
};

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
  sourceDataUrlOrUrl,
  initialMode = 'flip',
  onNumPagesLoaded,
  className = '',
}) => {
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [readingMode, setReadingMode] = useState<PdfReadingMode>(initialMode);
  const [flipAnimated, setFlipAnimated] = useState(true);
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);

  const [zoomMode, setZoomMode] = useState<'fit-width' | 'manual'>('fit-width');
  const [manualZoomPct, setManualZoomPct] = useState(100);
  const [containerWidth, setContainerWidth] = useState(720);

  const viewportRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Measure container width dynamically so Fit-to-Width never clips horizontally
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setContainerWidth(rect.width);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Load PDF bytes cleanly offline via PDF.js
  useEffect(() => {
    let active = true;
    let loadedDoc: any = null;

    const load = async () => {
      if (!sourceDataUrlOrUrl || sourceDataUrlOrUrl.length < 5) {
        setErrorMsg('No PDF document source available.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        let taskParams: any;
        if (sourceDataUrlOrUrl.startsWith('data:')) {
          const bytes = dataUrlToUint8Array(sourceDataUrlOrUrl);
          taskParams = { data: bytes };
        } else if (sourceDataUrlOrUrl.startsWith('blob:') || sourceDataUrlOrUrl.startsWith('http') || sourceDataUrlOrUrl.startsWith('/')) {
          const resp = await fetch(sourceDataUrlOrUrl);
          const buf = await resp.arrayBuffer();
          taskParams = { data: new Uint8Array(buf) };
        } else {
          taskParams = { data: dataUrlToUint8Array(sourceDataUrlOrUrl) };
        }

        const loadingTask = pdfjsLib.getDocument(taskParams);
        const doc = await loadingTask.promise;
        if (!active) {
          await doc.destroy().catch(() => {});
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        const total = doc.numPages || 1;
        setNumPages(total);
        setCurrentPage(1);
        onNumPagesLoaded?.(total);
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || 'Unable to parse PDF file.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
      if (loadedDoc) {
        loadedDoc.destroy().catch(() => {});
      }
    };
  }, [sourceDataUrlOrUrl]);

  const fitCssWidth = Math.max(240, Math.min(960, containerWidth - 28));
  const targetCssWidth =
    zoomMode === 'fit-width' ? fitCssWidth : Math.round((fitCssWidth * manualZoomPct) / 100);

  const goToPage = (next: number, dir?: 'next' | 'prev') => {
    const clamped = Math.min(Math.max(1, next), Math.max(1, numPages));
    if (clamped === currentPage) return;
    if (readingMode === 'flip' && flipAnimated) {
      setFlipDirection(dir || (clamped > currentPage ? 'next' : 'prev'));
      setTimeout(() => {
        setCurrentPage(clamped);
        setTimeout(() => setFlipDirection(null), 220);
      }, 150);
    } else {
      setCurrentPage(clamped);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (readingMode !== 'flip' || zoomMode !== 'fit-width') return;
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (readingMode !== 'flip' || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0 && currentPage < numPages) {
        goToPage(currentPage + 1, 'next');
      } else if (dx > 0 && currentPage > 1) {
        goToPage(currentPage - 1, 'prev');
      }
    }
  };

  return (
    <div className={`flex flex-col w-full h-full ${className}`}>
      {/* Toolbar: Reading Mode (Page-Flip vs Vertical Scroll) + Page Navigation + Zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs text-white shrink-0">
        {/* Reading Mode Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReadingMode('flip')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors ${
              readingMode === 'flip'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <BookOpen size={13} />
            <span>Page-Flip</span>
          </button>
          <button
            type="button"
            onClick={() => setReadingMode('scroll')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors ${
              readingMode === 'scroll'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <ScrollText size={13} />
            <span>Vertical Scroll</span>
          </button>

          {readingMode === 'flip' && (
            <button
              type="button"
              onClick={() => setFlipAnimated((v) => !v)}
              title="Toggle 3D Page-Curl Animation vs Instant Turn"
              className={`px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 border cursor-pointer ${
                flipAnimated
                  ? 'bg-indigo-600/30 border-indigo-400/50 text-indigo-200'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              <Sparkles size={11} />
              <span>{flipAnimated ? '3D Curl On' : 'Instant Turn'}</span>
            </button>
          )}
        </div>

        {/* Page Navigation */}
        {numPages > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1, 'prev')}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              aria-label="Previous Page"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="text-[11px] font-bold text-slate-200 tabular-nums px-1">
              Page <strong className="text-white">{currentPage}</strong> of {numPages}
            </span>
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1, 'next')}
              disabled={currentPage >= numPages}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
              aria-label="Next Page"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomMode('fit-width')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
              zoomMode === 'fit-width'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
          >
            <Maximize2 size={13} />
            <span>Fit Width</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomMode('manual');
              setManualZoomPct((z) => Math.max(50, z - 20));
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            aria-label="Zoom Out"
          >
            <ZoomOut size={15} />
          </button>
          <span className="text-[11px] font-mono min-w-[40px] text-center tabular-nums">
            {zoomMode === 'fit-width' ? 'Fit' : `${manualZoomPct}%`}
          </span>
          <button
            type="button"
            onClick={() => {
              setZoomMode('manual');
              setManualZoomPct((z) => Math.min(240, z + 20));
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            aria-label="Zoom In"
          >
            <ZoomIn size={15} />
          </button>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div
        ref={viewportRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`flex-1 bg-slate-950/90 p-3 sm:p-4 overflow-y-auto ${
          zoomMode === 'fit-width' ? 'overflow-x-hidden' : 'overflow-x-auto'
        }`}
      >
        {loading ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 size={32} className="animate-spin text-emerald-400" />
            <span className="text-xs font-bold">Rendering PDF pages offline...</span>
          </div>
        ) : errorMsg ? (
          <div className="max-w-md mx-auto my-8 bg-slate-900 border border-amber-500/40 rounded-2xl p-5 text-center space-y-2 text-amber-200">
            <AlertTriangle size={28} className="mx-auto text-amber-400" />
            <div className="text-sm font-black">PDF Preview Unavailable</div>
            <p className="text-xs text-slate-300">{errorMsg}</p>
          </div>
        ) : readingMode === 'flip' ? (
          <div
            className="min-h-full flex flex-col items-center justify-center gap-3"
            style={{ perspective: '1600px' }}
          >
            <div
              className="relative transition-all duration-200 ease-out"
              style={{
                transformStyle: 'preserve-3d',
                transformOrigin: flipDirection === 'prev' ? 'right center' : 'left center',
                transform:
                  flipDirection === 'next'
                    ? 'rotateY(-18deg) scale(0.97)'
                    : flipDirection === 'prev'
                      ? 'rotateY(18deg) scale(0.97)'
                      : 'rotateY(0deg) scale(1)',
                opacity: flipDirection ? 0.72 : 1,
              }}
            >
              {/* Subtle Book Spine Highlight for Realistic Page-Flip Feel */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-4 z-10 rounded-l-lg bg-gradient-to-r from-black/20 via-black/5 to-transparent"
              />
              {pdfDoc && (
                <SingleCanvasPage
                  pdfDoc={pdfDoc}
                  pageNumber={currentPage}
                  targetCssWidth={targetCssWidth}
                />
              )}
            </div>

            {numPages > 1 && (
              <div className="flex items-center gap-3 pt-1 pb-2">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1, 'prev')}
                  disabled={currentPage <= 1}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft size={15} />
                  <span>Previous Page</span>
                </button>
                <span className="text-xs font-bold text-slate-400 tabular-nums">
                  {currentPage} / {numPages} (Swipe left/right)
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1, 'next')}
                  disabled={currentPage >= numPages}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next Page</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 pb-6">
            {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
              <div key={pageNum} className="space-y-1">
                <div className="text-center text-[10px] font-bold text-slate-400 tabular-nums">
                  Page {pageNum} of {numPages}
                </div>
                {pdfDoc && (
                  <SingleCanvasPage
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    targetCssWidth={targetCssWidth}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
