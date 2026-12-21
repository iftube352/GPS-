import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  Printer,
  Download,
  X,
  FileText,
  CheckCircle2,
  Share2,
  FileSpreadsheet,
  Image as ImageIcon,
  Table,
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
} from 'lucide-react';
import {
  executeIframePrint,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  exportAndSaveExcelXls,
  exportVisualHtmlToPdf,
  exportVisualHtmlToJpg,
  canvasToPdfBlob,
  renderHtmlOrElementToVisualCanvas,
  shareDocumentOrFile,
} from '../../services/printAndFileService';
import { CustomFontService } from '../../services/customFontService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface PrintPreviewPayload {
  title: string;
  htmlContent: string;
  landscape?: boolean;
  includeHeader?: boolean;
  fullDocumentHtml: string;
  folderSubPath?: string;
}

type PreviewZoomMode = 'fit-width' | 'manual';
type PreviewMarginMode = 'narrow' | 'normal' | 'wide';

const MARGIN_MM_MAP: Record<PreviewMarginMode, string> = {
  narrow: '4mm',
  normal: '8mm',
  wide: '14mm',
};

function applyPrintOrientationAndMarginToHtml(
  html: string,
  orientation: 'portrait' | 'landscape',
  marginMode: PreviewMarginMode
): string {
  const marginMm = MARGIN_MM_MAP[marginMode];
  const rule = `@page { size: A4 ${orientation}; margin: ${marginMm}; }`;
  let out = html || '';
  if (/@page\s*\{[^}]*\}/i.test(out)) {
    out = out.replace(/@page\s*\{[^}]*\}/i, rule);
  } else if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `<style>${rule}</style></head>`);
  } else {
    out = `<style>${rule}</style>${out}`;
  }
  return out;
}

export const PrintPreviewModal: React.FC = () => {
  const [payload, setPayload] = useState<PrintPreviewPayload | null>(null);
  const [orientationOverride, setOrientationOverride] = useState<'portrait' | 'landscape'>('portrait');
  const [marginMode, setMarginMode] = useState<PreviewMarginMode>('normal');
  const [previewDocumentHtml, setPreviewDocumentHtml] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // MODULE 06 — Universal Fit-in-Width Default Preview Engine
  const [zoomMode, setZoomMode] = useState<PreviewZoomMode>('fit-width');
  const [manualScale, setManualScale] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(820);
  const [docContentHeight, setDocContentHeight] = useState<number>(1123);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useOverlayBackHandler(Boolean(payload), () => setPayload(null), 'print_preview');

  const orientation: 'portrait' | 'landscape' = orientationOverride;
  // Standard A4 pixel widths at 96 DPI (210mm x 297mm)
  const pageWidthPx = orientation === 'landscape' ? 1123 : 794;

  // Measure viewport width automatically via ResizeObserver for true Fit-in-Width scaling
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setContainerWidth(rect.width);
      }
    };

    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [payload]);

  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<PrintPreviewPayload>;
      if (customEvent.detail) {
        const initOrientation: 'portrait' | 'landscape' = customEvent.detail.landscape
          ? 'landscape'
          : 'portrait';
        setPayload(customEvent.detail);
        setOrientationOverride(initOrientation);
        setMarginMode('normal');
        setSavedNotice(null);
        // Always open EVERY document preview in FIT IN WIDTH mode by default
        setZoomMode('fit-width');
        setManualScale(1);
        setDocContentHeight(initOrientation === 'landscape' ? 820 : 1123);
      }
    };
    window.addEventListener('gps-open-print-preview', handler);
    return () => window.removeEventListener('gps-open-print-preview', handler);
  }, []);

  // Apply assigned Document Preview / Certificate & Report fonts + selected orientation/margins to the live preview iframe
  useEffect(() => {
    let cancelled = false;
    if (!payload) {
      setPreviewDocumentHtml('');
      return;
    }
    const baseWithLayout = applyPrintOrientationAndMarginToHtml(
      payload.fullDocumentHtml,
      orientationOverride,
      marginMode
    );
    setPreviewDocumentHtml(baseWithLayout);
    CustomFontService.injectPreviewFontsIntoHtml(baseWithLayout, payload.title)
      .then((injected) => {
        if (!cancelled) {
          setPreviewDocumentHtml(
            applyPrintOrientationAndMarginToHtml(injected, orientationOverride, marginMode)
          );
        }
      })
      .catch(() => {
        if (!cancelled) setPreviewDocumentHtml(baseWithLayout);
      });
    return () => {
      cancelled = true;
    };
  }, [payload, orientationOverride, marginMode]);

  const syncIframeContentHeight = useCallback(() => {
    try {
      const doc = iframeRef.current?.contentDocument;
      if (!doc || !doc.body) return;
      // Ensure iframe body does not introduce internal horizontal scrollbars
      doc.documentElement.style.overflowX = 'hidden';
      doc.body.style.overflowX = 'hidden';
      doc.body.style.margin = '0';
      doc.body.style.padding = MARGIN_MM_MAP[marginMode];
      doc.body.style.boxSizing = 'border-box';
      const measuredHeight = Math.max(
        doc.body.scrollHeight || 0,
        doc.documentElement.scrollHeight || 0,
        orientation === 'landscape' ? 794 : 1123
      );
      setDocContentHeight(measuredHeight + 32);
    } catch {
      // fallback to standard A4 height
    }
  }, [orientation, marginMode]);

  if (!payload) return null;

  // Exact Fit-in-Width scale: fills container width cleanly with zero horizontal overflow
  const horizontalPadding = containerWidth < 500 ? 16 : 32;
  const fitWidthScale = Math.min(
    1.35,
    Math.max(0.28, (containerWidth - horizontalPadding) / pageWidthPx)
  );
  const effectiveScale = zoomMode === 'fit-width' ? fitWidthScale : manualScale;
  const zoomPercent = Math.round(effectiveScale * 100);

  const scaledWidthPx = Math.floor(pageWidthPx * effectiveScale);
  const scaledHeightPx = Math.ceil(docContentHeight * effectiveScale);

  const subFolder = `GPS Chambai Kohat/${payload.folderSubPath || 'Export'}`;

  const handleZoomOut = () => {
    const next = Math.max(0.3, Number((effectiveScale - 0.1).toFixed(2)));
    setZoomMode('manual');
    setManualScale(next);
  };

  const handleZoomIn = () => {
    const next = Math.min(2.0, Number((effectiveScale + 0.1).toFixed(2)));
    setZoomMode('manual');
    setManualScale(next);
  };

  const handleFitWidth = () => {
    setZoomMode('fit-width');
  };

  const handleReset100 = () => {
    setZoomMode('manual');
    setManualScale(1);
  };

  const handleSystemPrint = () => {
    if (iframeRef.current?.contentWindow) {
      try {
        iframeRef.current.contentWindow.focus();
        iframeRef.current.contentWindow.print();
        return;
      } catch {
        // Fallback to hidden iframe print
      }
    }
    executeIframePrint(previewDocumentHtml || payload.fullDocumentHtml, payload.title);
  };

  const handleSaveRealPdf = async () => {
    setIsExporting(true);
    try {
      const iframeBody = iframeRef.current?.contentDocument?.body;
      const res = await exportVisualHtmlToPdf(
        payload.title,
        iframeBody || previewDocumentHtml || payload.fullDocumentHtml,
        {
          orientation,
          includeHeader: false,
          subFolder,
          moduleName: 'Universal Print & PDF Engine',
        }
      );
      setSavedNotice(`Saved A4 ${orientation} PDF (${res.filename}) to ${res.folderPath}`);
    } catch {
      const res = exportAndSaveRealPdf(payload.title, previewDocumentHtml || payload.fullDocumentHtml, {
        landscape: orientation === 'landscape',
        includeHeader: false,
        folderSubPath: payload.folderSubPath || 'PDF',
        moduleSource: 'Universal Print & PDF Engine',
      });
      setSavedNotice(`Saved A4 ${orientation} PDF (${res.filename}) to ${res.folderPath}`);
    } finally {
      setIsExporting(false);
      setTimeout(() => setSavedNotice(null), 5000);
    }
  };

  const handleSaveWordDoc = () => {
    const res = exportAndSaveWordDoc(payload.title, previewDocumentHtml || payload.fullDocumentHtml, {
      landscape: orientation === 'landscape',
      includeHeader: false,
      folderSubPath: payload.folderSubPath || 'Documents',
      moduleSource: 'Universal Print & PDF Engine',
    });
    setSavedNotice(`Saved Word DOC (${res.filename}) to ${res.folderPath}`);
    setTimeout(() => setSavedNotice(null), 5000);
  };

  const handleSaveExcelXls = () => {
    const res = exportAndSaveExcelXls(
      payload.title,
      payload.htmlContent || payload.fullDocumentHtml,
      subFolder,
      'Universal Print & PDF Engine'
    );
    setSavedNotice(`Saved Excel XLS (${res.filename}) to ${res.folderPath}`);
    setTimeout(() => setSavedNotice(null), 5000);
  };

  const handleSaveJpgImage = async () => {
    setIsExporting(true);
    try {
      const iframeBody = iframeRef.current?.contentDocument?.body;
      const res = await exportVisualHtmlToJpg(
        payload.title,
        iframeBody || previewDocumentHtml || payload.fullDocumentHtml,
        {
          orientation,
          includeHeader: false,
          subFolder,
          moduleName: 'Universal Print & PDF Engine',
        }
      );
      setSavedNotice(`Saved High-Res JPG (${res.filename}) to ${res.folderPath}`);
    } finally {
      setIsExporting(false);
      setTimeout(() => setSavedNotice(null), 5000);
    }
  };

  const handleSharePdf = async () => {
    setIsExporting(true);
    try {
      const iframeBody = iframeRef.current?.contentDocument?.body;
      const canvas = await renderHtmlOrElementToVisualCanvas(
        iframeBody || previewDocumentHtml || payload.fullDocumentHtml,
        orientation
      );
      const pdfBlob = canvasToPdfBlob(canvas, orientation);
      const safeName = `${payload.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      await shareDocumentOrFile({
        title: payload.title,
        text: `${payload.title} — Govt. Primary School Chambai Kohat (EMIS: 16454)`,
        fileBlob: pdfBlob,
        filename: safeName,
        mimeType: 'application/pdf',
      });
      setSavedNotice('Shared PDF via system share / WhatsApp');
    } finally {
      setIsExporting(false);
      setTimeout(() => setSavedNotice(null), 4000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-1.5 sm:p-4 animate-fade-in"
      data-preview-zoom-mode={zoomMode}
    >
      <div className="bg-white w-full max-w-6xl h-[95vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Action Toolbar */}
        <div className="bg-slate-900 text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight truncate">{payload.title}</h3>
              <p className="text-[10px] text-slate-400 font-semibold truncate">
                A4 {orientation === 'landscape' ? 'Landscape' : 'Portrait'} • Fit-in-Width Preview • GPS Chambai Kohat (EMIS: 16454)
              </p>
            </div>
          </div>

          <div className="gps-btn-toolbar">
            <button
              type="button"
              onClick={handleSystemPrint}
              className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
              title="Direct Print (A4 Page Setup)"
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleSaveRealPdf}
              disabled={isExporting}
              className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white shadow-sm"
              title="Save exact Print Preview layout as .PDF file"
            >
              <Download size={14} />
              <span>{isExporting ? 'Saving...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveWordDoc}
              className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
              title="Save editable Word (.doc) file"
            >
              <FileSpreadsheet size={14} />
              <span>DOC</span>
            </button>
            <button
              type="button"
              onClick={handleSaveExcelXls}
              className="gps-btn gps-btn-sm bg-teal-600 hover:bg-teal-500 text-white shadow-sm"
              title="Save Excel (.xls) file"
            >
              <Table size={14} />
              <span>XLS</span>
            </button>
            <button
              type="button"
              onClick={handleSaveJpgImage}
              disabled={isExporting}
              className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white shadow-sm"
              title="Save High-Resolution .JPG image"
            >
              <ImageIcon size={14} />
              <span>JPG</span>
            </button>
            <button
              type="button"
              onClick={handleSharePdf}
              disabled={isExporting}
              className="gps-btn gps-btn-sm bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm"
              title="Share PDF via WhatsApp or System Share"
            >
              <Share2 size={14} />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={() => setPayload(null)}
              className="gps-btn-icon bg-white/10 hover:bg-rose-600 text-white"
              aria-label="Close Print Preview"
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Zoom, A4 Orientation, Margins & Fit-in-Width Control Sub-Bar */}
        <div className="bg-slate-800 text-slate-100 px-3.5 py-2 border-b border-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-emerald-300">
            <span className="flex items-center gap-1.5">
              <Maximize2 size={13} />
              <span>
                {zoomMode === 'fit-width'
                  ? `Fit Width (${zoomPercent}%)`
                  : `Zoom (${zoomPercent}%)`}
              </span>
            </span>

            {/* A4 Portrait / Landscape Selector */}
            <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setOrientationOverride('portrait')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-black cursor-pointer ${
                  orientation === 'portrait'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                A4 Portrait
              </button>
              <button
                type="button"
                onClick={() => setOrientationOverride('landscape')}
                className={`px-2 py-1 rounded-md text-[10.5px] font-black cursor-pointer ${
                  orientation === 'landscape'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                A4 Landscape
              </button>
            </div>

            {/* Page Margin Preset */}
            <label className="inline-flex items-center gap-1 text-[10.5px] text-slate-300">
              <span>Margins:</span>
              <select
                aria-label="A4 Print Margins"
                value={marginMode}
                onChange={(e) => setMarginMode(e.target.value as PreviewMarginMode)}
                className="bg-slate-900 border border-slate-700 rounded-md px-1.5 py-1 text-[10.5px] font-black text-white"
              >
                <option value="narrow">Narrow (4mm)</option>
                <option value="normal">Normal (8mm)</option>
                <option value="wide">Wide (14mm)</option>
              </select>
            </label>
          </div>

          <div className="gps-btn-toolbar">
            <button
              type="button"
              onClick={handleFitWidth}
              className={`gps-btn gps-btn-sm ${
                zoomMode === 'fit-width'
                  ? 'bg-emerald-500 text-slate-950 shadow-xs'
                  : 'bg-slate-700 hover:bg-slate-600 text-white'
              }`}
              title="Fit Document to Screen Width (Default)"
            >
              <Maximize2 size={14} />
              <span>Fit Width</span>
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              className="gps-btn-icon bg-slate-700 hover:bg-slate-600 text-white"
              aria-label="Zoom Out"
              title="Zoom Out"
            >
              <ZoomOut size={16} />
            </button>
            <span className="font-mono text-[11px] font-black min-w-[48px] text-center bg-slate-900/80 px-2 py-2 rounded-xl border border-slate-700">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="gps-btn-icon bg-slate-700 hover:bg-slate-600 text-white"
              aria-label="Zoom In"
              title="Zoom In"
            >
              <ZoomIn size={16} />
            </button>
            <button
              type="button"
              onClick={handleReset100}
              className={`gps-btn gps-btn-sm ${
                zoomMode === 'manual' && manualScale === 1
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
              }`}
              title="Actual Size (100%)"
            >
              <RotateCcw size={14} />
              <span>100%</span>
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-emerald-800 text-xs font-bold shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
              <span className="break-words">{savedNotice}</span>
            </div>
          </div>
        )}

        {/* Fit-in-Width Document Viewport: Zero horizontal scroll on default Fit-Width, smooth vertical multi-page scroll */}
        <div
          ref={scrollContainerRef}
          className={`flex-1 bg-slate-200/90 p-2 sm:p-4 overflow-y-auto ${
            zoomMode === 'fit-width' ? 'overflow-x-hidden' : 'overflow-x-auto'
          }`}
        >
          <div className="w-full flex justify-center">
            <div
              data-preserve-light="true"
              style={{
                width: `${scaledWidthPx}px`,
                height: `${scaledHeightPx}px`,
                position: 'relative',
              }}
              className="bg-white rounded-xl shadow-lg border border-slate-300 overflow-hidden shrink-0"
            >
              <iframe
                ref={iframeRef}
                title={payload.title}
                srcDoc={previewDocumentHtml || payload.fullDocumentHtml}
                onLoad={syncIframeContentHeight}
                style={{
                  width: `${pageWidthPx}px`,
                  height: `${docContentHeight}px`,
                  transform: `scale(${effectiveScale})`,
                  transformOrigin: 'top left',
                  border: 0,
                  display: 'block',
                  backgroundColor: '#ffffff',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
