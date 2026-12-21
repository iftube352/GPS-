import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  FileText,
  Languages,
  Loader2,
  Pause,
  Play,
  ScanLine,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  OcrLanguageOption,
  buildOcrDocxBlob,
  buildOcrTextBlob,
  getAvailableTtsVoices,
  pauseTtsPlayback,
  resumeTtsPlayback,
  runCloudVisionOcr,
  runOfflineTesseractOcr,
  speakTextAloud,
  splitSentencesForTts,
  stopTtsPlayback,
} from '../../../services/ocrAndTtsService';
import { saveDualDestinationScanFile } from '../../../services/printAndFileService';
import { MyScanWorkingPage } from './myScanTypes';

interface MyScanOcrTtsPanelProps {
  initialTab: 'ocr' | 'tts';
  pages: MyScanWorkingPage[];
  activePageIndex: number;
  onSelectPageIndex: (idx: number) => void;
  onUpdatePageOcrText: (pageId: string, ocrText: string) => void;
  onBackToCamera: () => void;
}

const OCR_LANG_OPTIONS: Array<{ id: OcrLanguageOption; label: string }> = [
  { id: 'eng', label: 'English' },
  { id: 'urd', label: 'Urdu (اردو)' },
  { id: 'pus', label: 'Pashto (پښتو)' },
  { id: 'ara', label: 'Arabic (العربية)' },
  { id: 'eng+urd', label: 'English + Urdu' },
  { id: 'eng+urd+pus+ara', label: 'Mixed (En+Ur+Ps+Ar)' },
];

export const MyScanOcrTtsPanel: React.FC<MyScanOcrTtsPanelProps> = ({
  initialTab,
  pages,
  activePageIndex,
  onSelectPageIndex,
  onUpdatePageOcrText,
  onBackToCamera,
}) => {
  const [activeTab, setActiveTab] = useState<'ocr' | 'tts'>(initialTab);
  const currentPage = pages[activePageIndex] || pages[0];

  const [ocrLang, setOcrLang] = useState<OcrLanguageOption>('eng+urd');
  const [ocrScope, setOcrScope] = useState<'current' | 'all'>('current');
  const [extractedText, setExtractedText] = useState<string>(currentPage?.ocrText || '');
  const [rtlDir, setRtlDir] = useState<boolean>(() =>
    /[\u0600-\u06FF]/.test(currentPage?.ocrText || '')
  );
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgressPct, setOcrProgressPct] = useState(0);
  const [ocrStatusMsg, setOcrStatusMsg] = useState('');
  const [ocrError, setOcrError] = useState('');
  const [cloudConsent, setCloudConsent] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [paragraphView, setParagraphView] = useState(false);
  const [selectedParagraphs, setSelectedParagraphs] = useState<Set<number>>(new Set());

  // TTS Studio State
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const [ttsPitch, setTtsPitch] = useState(1.0);
  const [ttsLangFilter, setTtsLangFilter] = useState<'auto' | 'en' | 'ur' | 'ps' | 'ar'>('auto');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [ttsState, setTtsState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [currentSentenceIdx, setCurrentSentenceIdx] = useState<number>(0);
  const [ttsNotice, setTtsNotice] = useState<string>('');

  useEffect(() => {
    setExtractedText(currentPage?.ocrText || '');
    setRtlDir(/[\u0600-\u06FF]/.test(currentPage?.ocrText || ''));
  }, [currentPage?.id]);

  useEffect(() => {
    const loadVoices = () => {
      const list = getAvailableTtsVoices();
      setVoices(list);
    };
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
        stopTtsPlayback();
      };
    }
    return () => stopTtsPlayback();
  }, []);

  const paragraphs = useMemo(
    () =>
      extractedText
        .split(/\n{1,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [extractedText]
  );

  const sentences = useMemo(() => splitSentencesForTts(extractedText), [extractedText]);

  const searchMatchesCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !extractedText) return 0;
    return extractedText.toLowerCase().split(q).length - 1;
  }, [extractedText, searchQuery]);

  const filteredVoices = useMemo(() => {
    if (ttsLangFilter === 'auto') return voices;
    return voices.filter((v) => v.lang.toLowerCase().startsWith(ttsLangFilter));
  }, [ttsLangFilter, voices]);

  const commitText = (nextText: string) => {
    setExtractedText(nextText);
    if (currentPage) {
      onUpdatePageOcrText(currentPage.id, nextText);
    }
  };

  const handleRunOfflineOcr = async () => {
    if (!currentPage) return;
    setOcrBusy(true);
    setOcrError('');
    setOcrProgressPct(8);

    if (ocrScope === 'current') {
      const res = await runOfflineTesseractOcr(
        currentPage.processedDataUrl,
        ocrLang,
        (pct, status) => {
          setOcrProgressPct(pct);
          setOcrStatusMsg(status);
        }
      );
      setOcrBusy(false);
      if (res.ok) {
        commitText(res.text);
        setRtlDir(/[\u0600-\u06FF]/.test(res.text));
      } else {
        setOcrError(res.error || 'Offline OCR failed.');
      }
      return;
    }

    // Batch All Pages OCR
    const combined: string[] = [];
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      setOcrStatusMsg(`Scanning Page ${i + 1} of ${pages.length}...`);
      const res = await runOfflineTesseractOcr(pg.processedDataUrl, ocrLang, (pct) => {
        setOcrProgressPct(Math.round(((i + pct / 100) / pages.length) * 100));
      });
      if (res.ok && res.text) {
        onUpdatePageOcrText(pg.id, res.text);
        combined.push(`--- Page ${i + 1} ---\n${res.text}`);
      } else if (res.error) {
        setOcrError(res.error);
      }
    }
    setOcrBusy(false);
    if (combined.length > 0) {
      const joined = combined.join('\n\n');
      setExtractedText(joined);
      setRtlDir(/[\u0600-\u06FF]/.test(joined));
    }
  };

  const handleRunCloudOcr = async () => {
    if (!currentPage || !cloudConsent) return;
    setOcrBusy(true);
    setOcrError('');
    setOcrStatusMsg('Uploading single scan to Cloud Vision AI...');
    setOcrProgressPct(55);
    const res = await runCloudVisionOcr(currentPage.processedDataUrl, ocrLang);
    setOcrBusy(false);
    setOcrProgressPct(100);
    if (res.ok) {
      commitText(res.text);
      setRtlDir(/[\u0600-\u06FF]/.test(res.text));
    } else {
      setOcrError(res.error || 'Cloud OCR failed.');
    }
  };

  const handleCopyText = async () => {
    const selectedText =
      selectedParagraphs.size > 0
        ? paragraphs.filter((_, idx) => selectedParagraphs.has(idx)).join('\n')
        : extractedText;
    if (!selectedText.trim()) return;
    await navigator.clipboard?.writeText(selectedText);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 1800);
  };

  const handleExportTxt = async () => {
    if (!extractedText.trim()) return;
    const blob = buildOcrTextBlob(extractedText);
    const res = await saveDualDestinationScanFile({
      fileName: `MyScan_OCR_${Date.now()}.txt`,
      content: blob,
      mimeType: 'text/plain;charset=utf-8',
      subFolder: 'My Scan/OCR Text',
      documentType: 'ocr_text',
      pageCount: pages.length,
      description: 'My Scan OCR Text Extraction',
    });
    setTtsNotice(
      `Office Files: ${res.officeFiles.ok ? 'Saved & Verified' : 'Failed'} · Phone Storage: ${
        res.phoneStorage.ok ? res.phoneStorage.pathOrMethod : res.phoneStorage.error || 'Authorize folder or export via PDF Studio'
      }`
    );
  };

  const handleExportDocx = async () => {
    if (!extractedText.trim()) return;
    const blob = await buildOcrDocxBlob('GPS Chambai My Scan OCR Document', extractedText);
    const res = await saveDualDestinationScanFile({
      fileName: `MyScan_OCR_${Date.now()}.docx`,
      content: blob,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      subFolder: 'My Scan/DOCX',
      documentType: 'ocr_docx',
      pageCount: pages.length,
      description: 'My Scan OCR Word Document',
    });
    setTtsNotice(
      `Office Files: ${res.officeFiles.ok ? 'Saved & Verified' : 'Failed'} · Phone Storage: ${
        res.phoneStorage.ok ? res.phoneStorage.pathOrMethod : res.phoneStorage.error || 'Authorize folder or export via PDF Studio'
      }`
    );
  };

  const startPlaybackFrom = (startIndex: number) => {
    setTtsNotice('');
    if (!extractedText.trim()) {
      setTtsNotice('Extract or type text first before reading aloud.');
      return;
    }
    const langHint =
      ttsLangFilter === 'en'
        ? 'en-US'
        : ttsLangFilter === 'ur'
        ? 'ur-PK'
        : ttsLangFilter === 'ps'
        ? 'ps-AF'
        : ttsLangFilter === 'ar'
        ? 'ar-SA'
        : undefined;

    if (langHint && filteredVoices.length === 0) {
      setTtsNotice(
        `No dedicated OS speech voice for "${ttsLangFilter.toUpperCase()}" was reported by this device; using browser fallback speech.`
      );
    }

    const res = speakTextAloud(extractedText, {
      rate: ttsSpeed,
      pitch: ttsPitch,
      lang: langHint,
      voiceURI: selectedVoiceURI || undefined,
      startIndex,
      onBoundarySentence: (idx) => {
        setCurrentSentenceIdx(idx);
        setTtsState('playing');
      },
      onEnd: () => {
        setTtsState('idle');
      },
      onError: (msg) => {
        setTtsNotice(msg);
        setTtsState('idle');
      },
    });
    if (!res.supported) {
      setTtsState('idle');
    }
  };

  const handleMoveParagraph = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= paragraphs.length) return;
    const copy = [...paragraphs];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    commitText(copy.join('\n\n'));
  };

  return (
    <div className="flex flex-col w-full h-full min-h-[100dvh] bg-slate-950 text-white">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            stopTtsPlayback();
            onBackToCamera();
          }}
          className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={17} />
          <span>Back to Camera</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('ocr')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'ocr' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <ScanLine size={16} />
            <span>OCR Scanner</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tts')}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'tts' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Volume2 size={16} />
            <span>Read Aloud (TTS)</span>
          </button>
        </div>
      </div>

      {/* PAGE SELECTOR */}
      {pages.length > 1 && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/70 border-b border-slate-800 overflow-x-auto">
          {pages.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPageIndex(idx)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-black cursor-pointer shrink-0 ${
                idx === activePageIndex
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Page {idx + 1}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-4xl w-full mx-auto space-y-4">
        {activeTab === 'ocr' ? (
          <>
            {/* OCR Language & Engine Controls */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-teal-300">
                  <Languages size={17} />
                  <span>OCR Language & Engine</span>
                </div>
                {pages.length > 1 && (
                  <div className="flex items-center gap-1 bg-slate-800 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setOcrScope('current')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                        ocrScope === 'current' ? 'bg-teal-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      Current Page
                    </button>
                    <button
                      type="button"
                      onClick={() => setOcrScope('all')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                        ocrScope === 'all' ? 'bg-teal-600 text-white' : 'text-slate-300'
                      }`}
                    >
                      All {pages.length} Pages
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {OCR_LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOcrLang(opt.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      ocrLang === opt.id
                        ? 'bg-teal-600 border-teal-400 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!currentPage || ocrBusy}
                  onClick={() => void handleRunOfflineOcr()}
                  className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {ocrBusy ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <ScanLine size={15} />
                  )}
                  <span>Extract Text (Offline Tesseract)</span>
                </button>

                <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-800 px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cloudConsent}
                    onChange={(e) => setCloudConsent(e.target.checked)}
                    className="w-4 h-4 accent-amber-400"
                  />
                  <span>Consent Cloud Vision OCR</span>
                </label>

                <button
                  type="button"
                  disabled={!currentPage || !cloudConsent || ocrBusy}
                  onClick={() => void handleRunCloudOcr()}
                  className="min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles size={15} />
                  <span>Cloud AI OCR</span>
                </button>
              </div>

              {ocrBusy && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold text-teal-300">
                    <span>{ocrStatusMsg}</span>
                    <span>{ocrProgressPct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${ocrProgressPct}%` }}
                      className="h-full bg-teal-500 transition-all"
                    />
                  </div>
                </div>
              )}

              {ocrError && (
                <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-700 text-xs text-rose-200 flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{ocrError}</span>
                </div>
              )}
            </div>

            {/* Text Editor, Search & Paragraph Selector */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 flex-1 min-w-[200px]">
                  <Search size={15} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search extracted text..."
                    className="bg-transparent text-xs text-white focus:outline-none flex-1"
                  />
                  {searchQuery && (
                    <span className="text-[11px] font-black text-amber-300">
                      {searchMatchesCount} match{searchMatchesCount === 1 ? '' : 'es'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRtlDir((r) => !r)}
                    className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black cursor-pointer"
                  >
                    {rtlDir ? 'RTL (Urdu/Pashto)' : 'LTR (English)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setParagraphView((p) => !p)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-black cursor-pointer ${
                      paragraphView
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {paragraphView ? 'Full Editor' : 'Paragraph Mode'}
                  </button>
                </div>
              </div>

              {paragraphView ? (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {paragraphs.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">
                      No paragraphs yet. Extract text above or switch to Full Editor to type.
                    </p>
                  ) : (
                    paragraphs.map((para, idx) => {
                      const isSel = selectedParagraphs.has(idx);
                      return (
                        <div
                          key={idx}
                          dir={rtlDir ? 'rtl' : 'ltr'}
                          className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                            isSel
                              ? 'bg-teal-950/60 border-teal-500'
                              : 'bg-slate-950 border-slate-800'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSel}
                            onChange={() => {
                              setSelectedParagraphs((prev) => {
                                const next = new Set(prev);
                                if (next.has(idx)) next.delete(idx);
                                else next.add(idx);
                                return next;
                              });
                            }}
                            className="mt-1 w-4 h-4 accent-teal-500"
                          />
                          <p className="flex-1 text-xs leading-relaxed whitespace-pre-wrap">{para}</p>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveParagraph(idx, -1)}
                              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveParagraph(idx, 1)}
                              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                commitText(
                                  paragraphs.filter((_, i) => i !== idx).join('\n\n')
                                )
                              }
                              className="w-8 h-8 rounded-lg bg-rose-950 text-rose-300 hover:bg-rose-900 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <textarea
                  value={extractedText}
                  onChange={(e) => commitText(e.target.value)}
                  dir={rtlDir ? 'rtl' : 'ltr'}
                  rows={10}
                  placeholder="Extracted OCR text will appear here (fully editable)..."
                  style={
                    rtlDir
                      ? { fontFamily: "var(--app-font-urdu, 'Jameel Noori Nastaleeq', sans-serif)" }
                      : undefined
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-white leading-relaxed focus:outline-none focus:border-teal-500"
                />
              )}

              {/* Highlighted Search Preview Strip */}
              {searchQuery.trim() && extractedText.trim() && (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-amber-700/60 text-xs max-h-28 overflow-y-auto">
                  {extractedText
                    .split(new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
                    .map((part, idx) =>
                      part.toLowerCase() === searchQuery.trim().toLowerCase() ? (
                        <mark key={idx} className="bg-amber-400 text-slate-950 px-0.5 rounded font-black">
                          {part}
                        </mark>
                      ) : (
                        <span key={idx}>{part}</span>
                      )
                    )}
                </div>
              )}

              {/* Export Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={!extractedText.trim()}
                  onClick={() => void handleCopyText()}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  {copySuccess ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                  <span>
                    {copySuccess
                      ? 'Copied!'
                      : selectedParagraphs.size > 0
                      ? 'Copy Selected'
                      : 'Copy All'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!extractedText.trim()}
                  onClick={() => void handleExportTxt()}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={15} />
                  <span>Export .TXT</span>
                </button>
                <button
                  type="button"
                  disabled={!extractedText.trim()}
                  onClick={() => void handleExportDocx()}
                  className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText size={15} />
                  <span>Export Word (.DOCX)</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          /* TEXT TO SPEECH STUDIO */
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-indigo-300">
                <Volume2 size={19} />
                <span>Text-to-Speech Reader ({sentences.length} sentences)</span>
              </div>
              <div className="flex items-center gap-1.5">
                {(['auto', 'en', 'ur', 'ps', 'ar'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setTtsLangFilter(code)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-black uppercase cursor-pointer ${
                      ttsLangFilter === code
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            {ttsNotice && (
              <div className="p-2.5 rounded-xl bg-amber-950/70 border border-amber-700 text-xs text-amber-200">
                {ttsNotice}
              </div>
            )}

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <button
                type="button"
                disabled={currentSentenceIdx <= 0}
                onClick={() => startPlaybackFrom(Math.max(0, currentSentenceIdx - 1))}
                aria-label="Previous Sentence"
                className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
              >
                <SkipBack size={18} />
              </button>

              {ttsState === 'playing' ? (
                <button
                  type="button"
                  onClick={() => {
                    pauseTtsPlayback();
                    setTtsState('paused');
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Pause size={17} />
                  <span>Pause</span>
                </button>
              ) : ttsState === 'paused' ? (
                <button
                  type="button"
                  onClick={() => {
                    resumeTtsPlayback();
                    setTtsState('playing');
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={17} />
                  <span>Resume</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startPlaybackFrom(currentSentenceIdx)}
                  className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={17} />
                  <span>Play Aloud</span>
                </button>
              )}

              <button
                type="button"
                disabled={currentSentenceIdx >= sentences.length - 1}
                onClick={() =>
                  startPlaybackFrom(Math.min(sentences.length - 1, currentSentenceIdx + 1))
                }
                aria-label="Next Sentence"
                className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
              >
                <SkipForward size={18} />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopTtsPlayback();
                  setTtsState('idle');
                }}
                aria-label="Stop Playback"
                className="min-h-[44px] px-3.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <Square size={14} />
                <span>Stop</span>
              </button>
            </div>

            {/* Speed, Pitch & Voice Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex items-center gap-2 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                <span className="text-xs font-bold shrink-0">Speed</span>
                <input
                  type="range"
                  min={0.6}
                  max={2.0}
                  step={0.1}
                  value={ttsSpeed}
                  onChange={(e) => setTtsSpeed(Number(e.target.value))}
                  className="flex-1 accent-indigo-400"
                />
                <span className="text-xs font-black w-9 text-right">{ttsSpeed.toFixed(1)}x</span>
              </div>

              <div className="flex items-center gap-2 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                <span className="text-xs font-bold shrink-0">Pitch</span>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.1}
                  value={ttsPitch}
                  onChange={(e) => setTtsPitch(Number(e.target.value))}
                  className="flex-1 accent-indigo-400"
                />
                <span className="text-xs font-black w-9 text-right">{ttsPitch.toFixed(1)}</span>
              </div>

              <select
                value={selectedVoiceURI}
                onChange={(e) => setSelectedVoiceURI(e.target.value)}
                className="min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              >
                <option value="">System Default Voice ({filteredVoices.length})</option>
                {filteredVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            {/* Live Highlighted Sentence List */}
            <div className="space-y-1.5 max-h-72 overflow-y-auto bg-slate-950 rounded-2xl p-3 border border-slate-800">
              {sentences.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  Switch to OCR Scanner to extract text from your scan, or paste text there.
                </p>
              ) : (
                sentences.map((sent, idx) => {
                  const active = idx === currentSentenceIdx && ttsState !== 'idle';
                  return (
                    <button
                      key={idx}
                      type="button"
                      dir={/[\u0600-\u06FF]/.test(sent) ? 'rtl' : 'ltr'}
                      onClick={() => startPlaybackFrom(idx)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs leading-relaxed transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white font-bold shadow'
                          : idx === currentSentenceIdx
                          ? 'bg-slate-800 text-indigo-200'
                          : 'hover:bg-slate-900 text-slate-300'
                      }`}
                    >
                      {sent}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
