import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Eraser,
  Loader2,
  Redo2,
  Sparkles,
  SquareSplitHorizontal,
  Undo2,
} from 'lucide-react';
import {
  DEFAULT_SCAN_ADJUSTMENTS,
  analyzeHandwritingCloudAi,
  computeImageFingerprint,
  removeHandwritingLocal,
  renderEnhancedScanDataUrl,
  splitBookSpreadDataUrl,
} from '../../../services/scannerImageEngine';
import { MyScanWorkingPage } from './myScanTypes';

interface MyScanBookAndErasePanelProps {
  initialTab: 'book' | 'erase';
  initialOrderDirection?: 'ltr' | 'rtl';
  page: MyScanWorkingPage;
  onReplaceWithSplitPages: (pageId: string, splitPages: MyScanWorkingPage[]) => void;
  onApplyCleanedImage: (pageId: string, newDataUrl: string, asSeparateCopy: boolean) => void;
  onBackToCamera: () => void;
}

export const MyScanBookAndErasePanel: React.FC<MyScanBookAndErasePanelProps> = ({
  initialTab,
  initialOrderDirection = 'ltr',
  page,
  onReplaceWithSplitPages,
  onApplyCleanedImage,
  onBackToCamera,
}) => {
  const [activeTab, setActiveTab] = useState<'book' | 'erase'>(initialTab);

  // Book & Two-Page Split state
  const [spinePct, setSpinePct] = useState(50);
  const [orderDirection, setOrderDirection] = useState<'ltr' | 'rtl'>(initialOrderDirection);
  const [dewarpCurve, setDewarpCurve] = useState(true);
  const [cleanFingerMargins, setCleanFingerMargins] = useState(true);
  const [autoPageNumbering, setAutoPageNumbering] = useState(true);
  const [splitPreview, setSplitPreview] = useState<[string, string] | null>(null);
  const [isSplitting, setIsSplitting] = useState(false);

  // Handwriting Removal state
  const [eraseStrength, setEraseStrength] = useState(72);
  const [eraseHistory, setEraseHistory] = useState<string[]>([page.processedDataUrl]);
  const [eraseHistIdx, setEraseHistIdx] = useState(0);
  const [isCleaningLocal, setIsCleaningLocal] = useState(false);

  const [cloudConsentGranted, setCloudConsentGranted] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudResultText, setCloudResultText] = useState('');
  const [cloudError, setCloudError] = useState('');

  const currentErasePreview = eraseHistory[eraseHistIdx] || page.processedDataUrl;

  const handlePreviewBookSplit = async () => {
    setIsSplitting(true);
    try {
      const enhancedSource = await renderEnhancedScanDataUrl(
        page.originalDataUrl,
        page.corners,
        page.filterId,
        {
          ...DEFAULT_SCAN_ADJUSTMENTS,
          ...page.adjustments,
          dewarpBookCurve: dewarpCurve,
          cleanFingerBorders: cleanFingerMargins,
        }
      );
      const [leftUrl, rightUrl] = await splitBookSpreadDataUrl(enhancedSource, spinePct);
      setSplitPreview([leftUrl, rightUrl]);
    } finally {
      setIsSplitting(false);
    }
  };

  const handleCommitBookSplit = async () => {
    setIsSplitting(true);
    try {
      let pair = splitPreview;
      if (!pair) {
        const enhancedSource = await renderEnhancedScanDataUrl(
          page.originalDataUrl,
          page.corners,
          page.filterId,
          {
            ...DEFAULT_SCAN_ADJUSTMENTS,
            ...page.adjustments,
            dewarpBookCurve: dewarpCurve,
            cleanFingerBorders: cleanFingerMargins,
          }
        );
        pair = await splitBookSpreadDataUrl(enhancedSource, spinePct);
      }

      const [leftUrl, rightUrl] = pair;
      const ordered =
        orderDirection === 'rtl'
          ? [
              { url: rightUrl, sideLabel: 'Right Page (1 - RTL)' },
              { url: leftUrl, sideLabel: 'Left Page (2 - RTL)' },
            ]
          : [
              { url: leftUrl, sideLabel: 'Left Page (1 - LTR)' },
              { url: rightUrl, sideLabel: 'Right Page (2 - LTR)' },
            ];

      const fullQuad = [
        { x: 0.01, y: 0.01 },
        { x: 0.99, y: 0.01 },
        { x: 0.99, y: 0.99 },
        { x: 0.01, y: 0.99 },
      ];

      const newPages: MyScanWorkingPage[] = ordered.map((item, idx) => ({
        id: `${page.id}_split_${idx + 1}_${Date.now()}`,
        originalDataUrl: item.url,
        processedDataUrl: item.url,
        corners: fullQuad,
        filterId: page.filterId,
        adjustments: {
          ...page.adjustments,
          dewarpBookCurve: dewarpCurve,
          cleanFingerBorders: cleanFingerMargins,
        },
        fingerprint: computeImageFingerprint(item.url),
        selected: true,
        pageNumber: autoPageNumbering ? idx + 1 : undefined,
        annotationText: autoPageNumbering ? `Book Page ${idx + 1}` : undefined,
        sideLabel: item.sideLabel,
      }));

      onReplaceWithSplitPages(page.id, newPages);
    } finally {
      setIsSplitting(false);
    }
  };

  const handleRunLocalHandwritingErase = async () => {
    setIsCleaningLocal(true);
    try {
      const cleaned = await removeHandwritingLocal(currentErasePreview, eraseStrength);
      setEraseHistory((prev) => {
        const next = [...prev.slice(0, eraseHistIdx + 1), cleaned];
        setEraseHistIdx(next.length - 1);
        return next;
      });
    } finally {
      setIsCleaningLocal(false);
    }
  };

  const handleRunCloudHandwritingClean = async () => {
    if (!cloudConsentGranted) return;
    setCloudBusy(true);
    setCloudError('');
    const res = await analyzeHandwritingCloudAi(
      page.processedDataUrl,
      'Remove handwritten notes/scribbles conceptually and transcribe only clean printed questions or textbook text accurately.'
    );
    setCloudBusy(false);
    if (res.ok && res.cleanedText) {
      setCloudResultText(res.cleanedText);
    } else {
      setCloudError(res.error || 'Cloud cleanup failed.');
    }
  };

  return (
    <div className="flex flex-col w-full h-full min-h-[100dvh] bg-slate-950 text-white">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onBackToCamera}
          className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={17} />
          <span>Back to Camera</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('book')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'book'
                ? 'bg-teal-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <BookOpen size={16} />
            <span>Book & Two-Page Split</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('erase')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'erase'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Eraser size={16} />
            <span>Handwriting Eraser</span>
          </button>
        </div>
      </div>

      {activeTab === 'book' ? (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-4xl w-full mx-auto space-y-4">
          {/* Interactive Spread Guide */}
          <div className="relative bg-black rounded-2xl border border-slate-800 p-3 flex items-center justify-center">
            {splitPreview ? (
              <div className="grid grid-cols-2 gap-3 w-full">
                <div className="bg-slate-900 rounded-xl p-2 text-center border border-teal-700">
                  <div className="text-[11px] font-black text-teal-300 mb-1">
                    {orderDirection === 'ltr' ? 'Page 1 (Left)' : 'Page 2 (Left)'}
                  </div>
                  <img
                    src={splitPreview[0]}
                    alt="Left book half"
                    className="max-h-72 mx-auto rounded-lg object-contain"
                  />
                </div>
                <div className="bg-slate-900 rounded-xl p-2 text-center border border-teal-700">
                  <div className="text-[11px] font-black text-teal-300 mb-1">
                    {orderDirection === 'ltr' ? 'Page 2 (Right)' : 'Page 1 (Right)'}
                  </div>
                  <img
                    src={splitPreview[1]}
                    alt="Right book half"
                    className="max-h-72 mx-auto rounded-lg object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="relative inline-flex max-w-full">
                <img
                  src={page.processedDataUrl}
                  alt="Book spread preview"
                  className="max-h-80 w-auto object-contain rounded-lg"
                />
                <div
                  style={{ left: `${spinePct}%` }}
                  className="absolute inset-y-0 w-1 bg-amber-400 shadow-lg pointer-events-none"
                >
                  <span className="absolute top-2 -translate-x-1/2 px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black whitespace-nowrap">
                    Spine {spinePct}%
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <SquareSplitHorizontal size={18} className="text-teal-400 shrink-0" />
              <span className="text-xs font-black w-32 shrink-0">Book Spine Position</span>
              <input
                type="range"
                min={25}
                max={75}
                value={spinePct}
                onChange={(e) => {
                  setSpinePct(Number(e.target.value));
                  setSplitPreview(null);
                }}
                className="flex-1 accent-teal-400"
              />
              <span className="text-xs font-black w-12 text-right">{spinePct}%</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrderDirection((d) => (d === 'ltr' ? 'rtl' : 'ltr'))}
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-black flex items-center justify-between cursor-pointer"
              >
                <span>Page Reading Order:</span>
                <span className="text-teal-300">
                  {orderDirection === 'rtl' ? 'RTL (Urdu / Arabic)' : 'LTR (English)'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAutoPageNumbering((v) => !v)}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer ${
                  autoPageNumbering
                    ? 'bg-teal-900/50 border-teal-600 text-teal-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <span>Automatic Page Numbering</span>
                <span>{autoPageNumbering ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDewarpCurve((v) => !v);
                  setSplitPreview(null);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer ${
                  dewarpCurve
                    ? 'bg-teal-900/50 border-teal-600 text-teal-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <span>Curved-Page Dewarping</span>
                <span>{dewarpCurve ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCleanFingerMargins((v) => !v);
                  setSplitPreview(null);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer ${
                  cleanFingerMargins
                    ? 'bg-teal-900/50 border-teal-600 text-teal-200'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <span>Finger & Margin Shadow Clean</span>
                <span>{cleanFingerMargins ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSplitting}
                onClick={() => void handlePreviewBookSplit()}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {isSplitting && <Loader2 size={15} className="animate-spin" />}
                <span>Preview Split Pages</span>
              </button>
              <button
                type="button"
                disabled={isSplitting}
                onClick={() => void handleCommitBookSplit()}
                className="min-h-[44px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={16} />
                <span>Split into 2 Separate Pages</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-4xl w-full mx-auto space-y-4">
          {/* Honest Disclaimer Banner */}
          <div className="rounded-2xl bg-amber-950/60 border border-amber-700/70 p-3 flex items-start gap-2.5 text-xs text-amber-100">
            <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-black">Honest Ink Removal Capability Note</div>
              <p className="text-[11px] text-amber-200/90 leading-relaxed">
                Local pixel cleaning removes colored ballpoint ink (blue/red/green) and faint pencil
                shading while sharpening dark printed typography. Printed characters completely
                covered by thick black ink cannot be visually invented locally—use Optional Cloud AI
                below to transcribe clean printed text from the page.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-3 text-center">
              <div className="text-[11px] font-bold text-slate-400 mb-1.5">Original Scan</div>
              <img
                src={page.originalDataUrl}
                alt="Original before ink removal"
                className="max-h-64 mx-auto rounded-lg object-contain"
              />
            </div>
            <div className="bg-slate-900 rounded-2xl border border-teal-800 p-3 text-center">
              <div className="text-[11px] font-bold text-teal-300 mb-1.5">
                Cleaned Preview (Reversible)
              </div>
              <img
                src={currentErasePreview}
                alt="Cleaned after ink removal"
                className="max-h-64 mx-auto rounded-lg object-contain"
              />
            </div>
          </div>

          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <Eraser size={17} className="text-amber-400 shrink-0" />
              <span className="text-xs font-black w-32 shrink-0">Ink Removal Strength</span>
              <input
                type="range"
                min={15}
                max={100}
                value={eraseStrength}
                onChange={(e) => setEraseStrength(Number(e.target.value))}
                className="flex-1 accent-amber-400"
              />
              <span className="text-xs font-black w-10 text-right">{eraseStrength}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isCleaningLocal}
                onClick={() => void handleRunLocalHandwritingErase()}
                className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {isCleaningLocal ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Eraser size={15} />
                )}
                <span>Clean Handwritten Marks (Offline)</span>
              </button>

              <button
                type="button"
                disabled={eraseHistIdx <= 0}
                onClick={() => setEraseHistIdx((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Undo2 size={15} />
                <span>Undo</span>
              </button>

              <button
                type="button"
                disabled={eraseHistIdx >= eraseHistory.length - 1}
                onClick={() =>
                  setEraseHistIdx((i) => Math.min(eraseHistory.length - 1, i + 1))
                }
                className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Redo2 size={15} />
                <span>Redo</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={eraseHistory.length <= 1 && eraseHistIdx === 0}
                onClick={() => onApplyCleanedImage(page.id, currentErasePreview, true)}
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-black cursor-pointer"
              >
                Save Cleaned as New Copy (Keep Original)
              </button>
              <button
                type="button"
                onClick={() => onApplyCleanedImage(page.id, currentErasePreview, false)}
                className="min-h-[44px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={15} />
                <span>Apply to Current Page</span>
              </button>
            </div>
          </div>

          {/* Explicit-Consent Cloud AI Handwriting Transcription */}
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black text-teal-300">
              <Sparkles size={16} />
              <span>Optional Cloud AI Clean Transcription (Explicit Consent Required)</span>
            </div>
            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={cloudConsentGranted}
                onChange={(e) => setCloudConsentGranted(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-teal-500"
              />
              <span>
                I consent to upload this single scan frame to the school server Gemini Vision
                endpoint for handwriting cleanup & clean printed text recovery.
              </span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!cloudConsentGranted || cloudBusy}
                onClick={() => void handleRunCloudHandwritingClean()}
                className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {cloudBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                <span>Analyze Printed Sheet (Cloud AI)</span>
              </button>
            </div>
            {cloudError && <p className="text-xs text-rose-400 font-bold">{cloudError}</p>}
            {cloudResultText && (
              <textarea
                readOnly
                value={cloudResultText}
                rows={5}
                className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-slate-100"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
