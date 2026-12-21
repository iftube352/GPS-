import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Edit3,
  Eraser,
  Eye,
  FileText,
  Folder,
  FolderPlus,
  Highlighter,
  Layers,
  Pause,
  PenTool,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  SquareSplitHorizontal,
  Star,
  Trash2,
  Type,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  generatePdfBlobFromImageDataUrl,
  saveFileToGpsChambaiFolder,
  shareDocumentOrFile,
} from '../../services/printAndFileService';
import { StorageService } from '../../services/storage';
import { DateFormatter } from '../../utils/dateFormatter';
import {
  DEFAULT_SCAN_ADJUSTMENTS,
  SCAN_FILTER_PRESETS,
  SCAN_SUBMODES,
  ScanAdjustments,
  ScanFilterPresetId,
  ScanPoint,
  ScanSubMode,
  analyzeHandwritingCloudAi,
  loadImageElement,
  removeHandwritingLocal,
  resizeScanDataUrl,
  splitBookSpreadDataUrl,
} from '../../services/scannerImageEngine';
import {
  OcrLanguageOption,
  buildOcrTextBlob,
  buildOcrWordDocBlob,
  pauseTtsPlayback,
  resumeTtsPlayback,
  runCloudVisionOcr,
  runOfflineTesseractOcr,
  speakTextAloud,
  splitSentencesForTts,
  stopTtsPlayback,
} from '../../services/ocrAndTtsService';
import {
  PdfOrientationPreset,
  PdfPageSizePreset,
  PdfQualityPreset,
  buildScansZipBlob,
  createMultiPagePdfBytes,
  mergePdfByteArrays,
  rotatePdfBytes,
  splitOrExtractPdfPages,
  uint8ArrayToDataUrl,
} from '../../services/pdfStudioService';
import { ScanDocumentItem, ScanLibraryService } from '../../services/scanLibraryService';

export type StudioTabId = 'enhance' | 'book_erase' | 'ocr_tts' | 'pdf_export' | 'library';

export interface StudioBatchPage {
  id: string;
  rawUrl: string;
  enhancedUrl: string;
  ocrText?: string;
  rotationDeg?: 0 | 90 | 180 | 270;
}

interface AnnotationStroke {
  id: string;
  tool: 'draw' | 'highlight';
  color: string;
  points: Array<{ x: number; y: number }>;
}

interface AnnotationTextItem {
  id: string;
  x: number; // 0..1
  y: number; // 0..1
  text: string;
  color: string;
}

interface ScanHistorySnapshot {
  resultUrl: string;
  corners: ScanPoint[];
  filterId: ScanFilterPresetId;
  adjustments: ScanAdjustments;
}

export interface CameraScanStudioModalProps {
  isOpen: boolean;
  initialTab: StudioTabId;
  lang: 'en' | 'ur';
  scanSubMode: ScanSubMode;
  scanSourceDataUrl: string | null;
  scannedResultUrl: string | null;
  scanCorners: ScanPoint[];
  scanFilterId: ScanFilterPresetId;
  scanAdjustments: ScanAdjustments;
  batchPages: StudioBatchPage[];
  ocrText: string;
  onSetScanSourceDataUrl: (url: string | null) => void;
  onSetScannedResultUrl: (url: string | null) => void;
  onSetScanCorners: React.Dispatch<React.SetStateAction<ScanPoint[]>>;
  onSetScanFilterId: (id: ScanFilterPresetId) => void;
  onSetScanAdjustments: React.Dispatch<React.SetStateAction<ScanAdjustments>>;
  onSetBatchPages: React.Dispatch<React.SetStateAction<StudioBatchPage[]>>;
  onSetOcrText: (txt: string) => void;
  onApplyEnhancedRender: (
    rawUrl: string,
    corners: ScanPoint[],
    filter: ScanFilterPresetId,
    adj: ScanAdjustments
  ) => Promise<string>;
  onOpenImagePicker: () => void;
  onCloseToCamera: () => void;
  onToast: (msg: string) => void;
  onBusy: (msg: string | null) => void;
}

function parsePageRangeList(expr: string, maxPages: number): number[] {
  const result: number[] = [];
  const parts = expr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPages, parseInt(bStr, 10) || a);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
        result.push(i - 1);
      }
    } else {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= maxPages) result.push(n - 1);
    }
  }
  return Array.from(new Set(result));
}

export const CameraScanStudioModal: React.FC<CameraScanStudioModalProps> = ({
  isOpen,
  initialTab,
  lang,
  scanSubMode,
  scanSourceDataUrl,
  scannedResultUrl,
  scanCorners,
  scanFilterId,
  scanAdjustments,
  batchPages,
  ocrText,
  onSetScanSourceDataUrl,
  onSetScannedResultUrl,
  onSetScanCorners,
  onSetScanFilterId,
  onSetScanAdjustments,
  onSetBatchPages,
  onSetOcrText,
  onApplyEnhancedRender,
  onOpenImagePicker,
  onCloseToCamera,
  onToast,
  onBusy,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTabId>(initialTab);
  const [beforeAfterPct, setBeforeAfterPct] = useState(100);
  const [activeCornerIdx, setActiveCornerIdx] = useState<number | null>(null);
  const [docTitle, setDocTitle] = useState(`GPS_Scan_${DateFormatter.todayFormatted()}`);
  const [resizeScalePct, setResizeScalePct] = useState<number>(100);

  // Undo / Redo Stack
  const [historyStack, setHistoryStack] = useState<ScanHistorySnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // Annotations Overlay
  const [annotationTool, setAnnotationTool] = useState<'none' | 'draw' | 'highlight' | 'text'>('none');
  const [annotationColor, setAnnotationColor] = useState<string>('#ef4444');
  const [strokes, setStrokes] = useState<AnnotationStroke[]>([]);
  const [textNotes, setTextNotes] = useState<AnnotationTextItem[]>([]);
  const [pendingTextPrompt, setPendingTextPrompt] = useState<{ x: number; y: number } | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState('');
  const activeStrokeRef = useRef<AnnotationStroke | null>(null);
  const annotContainerRef = useRef<HTMLDivElement | null>(null);

  // Book & Handwriting Erase
  const [spinePositionPct, setSpinePositionPct] = useState(50);
  const [bookReadOrder, setBookReadOrder] = useState<'rtl' | 'ltr'>('rtl');
  const [eraseStrength, setEraseStrength] = useState(72);
  const [handwritingRemoved, setHandwritingRemoved] = useState(false);
  const [preEraseUrl, setPreEraseUrl] = useState<string | null>(null);

  // OCR & TTS
  const [ocrLang, setOcrLang] = useState<OcrLanguageOption>('eng+urd');
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);
  const [ocrDir, setOcrDir] = useState<'auto' | 'rtl' | 'ltr'>('auto');
  const [ocrSearchQuery, setOcrSearchQuery] = useState('');
  const [ttsState, setTtsState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [ttsRate, setTtsRate] = useState<number>(1);
  const [ttsSentenceIdx, setTtsSentenceIdx] = useState<number>(0);
  const [ttsTotalSentences, setTtsTotalSentences] = useState<number>(0);
  const [ttsVoiceURI, setTtsVoiceURI] = useState<string>('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const ocrTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // PDF Studio & External PDF Tools
  const [pdfPageSize, setPdfPageSize] = useState<PdfPageSizePreset>('a4');
  const [pdfOrientation, setPdfOrientation] = useState<PdfOrientationPreset>('auto');
  const [pdfMarginPt, setPdfMarginPt] = useState<number>(18);
  const [pdfQuality, setPdfQuality] = useState<PdfQualityPreset>('medium');
  const [pdfAddNumbers, setPdfAddNumbers] = useState<boolean>(true);
  const [pdfSearchableOcr, setPdfSearchableOcr] = useState<boolean>(true);
  const [pdfPasswordNote, setPdfPasswordNote] = useState<string>('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfPreviewMeta, setPdfPreviewMeta] = useState<string>('');
  const [externalPdfFiles, setExternalPdfFiles] = useState<Array<{ name: string; bytes: Uint8Array }>>([]);
  const [splitRangeExpr, setSplitRangeExpr] = useState('1-2');
  const externalPdfInputRef = useRef<HTMLInputElement | null>(null);

  // ERP Attachment + Confirmation
  const [erpTargetType, setErpTargetType] = useState<'office_data' | 'student' | 'staff' | 'ptc'>('office_data');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [erpNote, setErpNote] = useState<string>('');
  const [confirmErpModal, setConfirmErpModal] = useState<boolean>(false);

  // Scan Library & Recycle Bin
  const [libraryItems, setLibraryItems] = useState<ScanDocumentItem[]>(() => ScanLibraryService.getAllItems());
  const [folders, setFolders] = useState<string[]>(() => ScanLibraryService.getFolders());
  const [selectedFolder, setSelectedFolder] = useState<string>('All Scans');
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [librarySearch, setLibrarySearch] = useState<string>('');
  const [libraryView, setLibraryView] = useState<'active' | 'bin'>('active');
  const [renamingScanId, setRenamingScanId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmPermanentDeleteId, setConfirmPermanentDeleteId] = useState<string | null>(null);

  const students = useMemo(() => StorageService.getStudents(), [isOpen]);
  const staffList = useMemo(() => StorageService.getStaff(), [isOpen]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setLibraryItems(ScanLibraryService.getAllItems());
    setFolders(ScanLibraryService.getFolders());
    if (students.length > 0 && !selectedStudentId) setSelectedStudentId(students[0].id);
    if (staffList.length > 0 && !selectedStaffId) setSelectedStaffId(staffList[0].id);
  }, [isOpen, students, staffList, selectedStudentId, selectedStaffId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => setAvailableVoices(window.speechSynthesis.getVoices?.() || []);
    syncVoices();
    window.speechSynthesis.onvoiceschanged = syncVoices;
    return () => {
      if (window.speechSynthesis.onvoiceschanged === syncVoices) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  // Seed initial snapshot when a new scan arrives
  useEffect(() => {
    if (scannedResultUrl && historyStack.length === 0) {
      setHistoryStack([
        {
          resultUrl: scannedResultUrl,
          corners: scanCorners,
          filterId: scanFilterId,
          adjustments: scanAdjustments,
        },
      ]);
      setHistoryIndex(0);
    }
  }, [scannedResultUrl, historyStack.length, scanCorners, scanFilterId, scanAdjustments]);

  if (!isOpen) return null;

  const refreshLibrary = () => {
    setLibraryItems(ScanLibraryService.getAllItems());
    setFolders(ScanLibraryService.getFolders());
  };

  const pushSnapshot = (snap: ScanHistorySnapshot) => {
    const trimmed = historyStack.slice(0, historyIndex + 1);
    const next = [...trimmed, snap].slice(-15);
    setHistoryStack(next);
    setHistoryIndex(next.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const prev = historyStack[historyIndex - 1];
    setHistoryIndex(historyIndex - 1);
    onSetScannedResultUrl(prev.resultUrl);
    onSetScanCorners(prev.corners);
    onSetScanFilterId(prev.filterId);
    onSetScanAdjustments(prev.adjustments);
    onToast('Undid last edit');
  };

  const handleRedo = () => {
    if (historyIndex >= historyStack.length - 1) return;
    const nxt = historyStack[historyIndex + 1];
    setHistoryIndex(historyIndex + 1);
    onSetScannedResultUrl(nxt.resultUrl);
    onSetScanCorners(nxt.corners);
    onSetScanFilterId(nxt.filterId);
    onSetScanAdjustments(nxt.adjustments);
    onToast('Redid edit');
  };

  const handleRegenerate = async (
    nextFilter: ScanFilterPresetId = scanFilterId,
    nextAdj: ScanAdjustments = scanAdjustments
  ) => {
    onSetScanFilterId(nextFilter);
    onSetScanAdjustments(nextAdj);
    if (!scanSourceDataUrl) return;
    onBusy('Updating enhanced A4 scan...');
    try {
      let out = await onApplyEnhancedRender(scanSourceDataUrl, scanCorners, nextFilter, nextAdj);
      if (resizeScalePct < 100) {
        out = await resizeScanDataUrl(out, resizeScalePct);
        onSetScannedResultUrl(out);
      }
      setHandwritingRemoved(false);
      setPreEraseUrl(null);
      pushSnapshot({ resultUrl: out, corners: scanCorners, filterId: nextFilter, adjustments: nextAdj });
    } finally {
      onBusy(null);
    }
  };

  const handleBurnAnnotations = async () => {
    if (!scannedResultUrl || (strokes.length === 0 && textNotes.length === 0)) return;
    onBusy('Applying pen, highlight & text annotations...');
    try {
      const img = await loadImageElement(scannedResultUrl);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);

      for (const s of strokes) {
        if (s.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = s.color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (s.tool === 'highlight') {
          ctx.globalAlpha = 0.34;
          ctx.lineWidth = Math.max(18, Math.round(w * 0.025));
        } else {
          ctx.globalAlpha = 0.95;
          ctx.lineWidth = Math.max(4, Math.round(w * 0.005));
        }
        ctx.beginPath();
        ctx.moveTo(s.points[0].x * w, s.points[0].y * h);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * w, s.points[i].y * h);
        }
        ctx.stroke();
        ctx.restore();
      }

      for (const t of textNotes) {
        ctx.save();
        const fontSize = Math.max(20, Math.round(w * 0.028));
        ctx.font = `800 ${fontSize}px sans-serif`;
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x * w, t.y * h);
        ctx.restore();
      }

      const nextUrl = canvas.toDataURL('image/jpeg', 0.93);
      onSetScannedResultUrl(nextUrl);
      pushSnapshot({
        resultUrl: nextUrl,
        corners: scanCorners,
        filterId: scanFilterId,
        adjustments: scanAdjustments,
      });
      setStrokes([]);
      setTextNotes([]);
      setAnnotationTool('none');
      onToast('Saved markings onto scan!');
    } finally {
      onBusy(null);
    }
  };

  const handleBookSplit = async () => {
    const src = scannedResultUrl || scanSourceDataUrl;
    if (!src) return;
    onBusy('Splitting 2-page book spread...');
    try {
      const [leftPage, rightPage] = await splitBookSpreadDataUrl(src, spinePositionPct);
      const ordered =
        bookReadOrder === 'rtl'
          ? [
              { id: `bk_r_${Date.now()}`, rawUrl: rightPage, enhancedUrl: rightPage },
              { id: `bk_l_${Date.now() + 1}`, rawUrl: leftPage, enhancedUrl: leftPage },
            ]
          : [
              { id: `bk_l_${Date.now()}`, rawUrl: leftPage, enhancedUrl: leftPage },
              { id: `bk_r_${Date.now() + 1}`, rawUrl: rightPage, enhancedUrl: rightPage },
            ];
      onSetBatchPages((prev) => [...prev, ...ordered]);
      onSetScannedResultUrl(ordered[0].enhancedUrl);
      onToast(
        `Split into 2 pages (${bookReadOrder.toUpperCase()} order) and added to PDF Queue!`
      );
    } finally {
      onBusy(null);
    }
  };

  const handleToggleHandwritingErase = async () => {
    if (!scannedResultUrl) return;
    if (!handwritingRemoved) {
      setPreEraseUrl(scannedResultUrl);
      onBusy('Cleaning handwritten ink & pencil marks...');
      try {
        const cleaned = await removeHandwritingLocal(scannedResultUrl, eraseStrength);
        onSetScannedResultUrl(cleaned);
        setHandwritingRemoved(true);
        pushSnapshot({
          resultUrl: cleaned,
          corners: scanCorners,
          filterId: scanFilterId,
          adjustments: scanAdjustments,
        });
        onToast('Handwriting ink erased! Save separately or restore original anytime.');
      } finally {
        onBusy(null);
      }
    } else if (preEraseUrl) {
      onSetScannedResultUrl(preEraseUrl);
      setHandwritingRemoved(false);
      onToast('Restored original handwriting.');
    }
  };

  const handleSaveCleanedSeparately = () => {
    if (!scannedResultUrl) return;
    const cleanTitle = `${docTitle.trim() || 'Scan'}_Cleaned`;
    const fileName = `${cleanTitle.replace(/\s+/g, '_')}.jpg`;
    saveFileToGpsChambaiFolder(
      fileName,
      scannedResultUrl,
      'image/jpeg',
      'GPS Chambai Kohat/Pictures',
      'Camera Scanner'
    );
    ScanLibraryService.saveItem({
      title: cleanTitle,
      category: 'document',
      folderName: selectedFolder === 'All Scans' ? 'Office Forms' : selectedFolder,
      tags: ['cleaned', scanFilterId],
      pages: [
        {
          id: `pg_clean_${Date.now()}`,
          dataUrl: scannedResultUrl,
          originalDataUrl: preEraseUrl || scanSourceDataUrl || undefined,
          filterId: scanFilterId,
          ocrText: ocrText || undefined,
        },
      ],
      thumbnailUrl: scannedResultUrl,
      ocrText: ocrText || undefined,
      sizeBytes: scannedResultUrl.length,
      favorite: false,
    });
    refreshLibrary();
    onToast(`Saved cleaned copy "${cleanTitle}" separately without modifying original!`);
  };

  const handleRunOcr = async (useCloud: boolean) => {
    const src = scannedResultUrl || scanSourceDataUrl;
    if (!src) {
      onToast('Capture or select a scanned page first.');
      return;
    }
    if (useCloud) {
      setOcrProgress('Running Cloud Vision OCR...');
      const res = await runCloudVisionOcr(src, ocrLang);
      setOcrProgress(null);
      if (res.ok) {
        onSetOcrText(res.text);
        onToast('Cloud Vision OCR complete!');
      } else {
        onToast(res.error || 'Cloud OCR unavailable.');
      }
      return;
    }
    const res = await runOfflineTesseractOcr(src, ocrLang, (pct, msg) =>
      setOcrProgress(`${pct}% — ${msg}`)
    );
    setOcrProgress(null);
    if (res.ok) {
      onSetOcrText(res.text);
      onToast('Offline OCR extracted text!');
    } else {
      onToast(res.error || 'Offline OCR could not detect text.');
    }
  };

  const handleStartOrToggleTts = (startAt = 0) => {
    const sentences = splitSentencesForTts(ocrText);
    if (sentences.length === 0) {
      onToast('Extract or type text first before reading aloud.');
      return;
    }
    setTtsTotalSentences(sentences.length);
    const bounded = Math.max(0, Math.min(sentences.length - 1, startAt));
    const res = speakTextAloud(ocrText, {
      rate: ttsRate,
      voiceURI: ttsVoiceURI || undefined,
      startIndex: bounded,
      onBoundarySentence: (idx) => setTtsSentenceIdx(idx),
      onEnd: () => {
        setTtsState('idle');
        setTtsSentenceIdx(0);
      },
      onError: (m) => {
        setTtsState('idle');
        onToast(m);
      },
    });
    if (res.totalSentences > 0) {
      setTtsState('playing');
    }
  };

  const resolvedQueuePages = (): StudioBatchPage[] => {
    if (batchPages.length > 0) return batchPages;
    if (scannedResultUrl) {
      return [
        {
          id: 'single_active',
          rawUrl: scanSourceDataUrl || scannedResultUrl,
          enhancedUrl: scannedResultUrl,
          ocrText,
          rotationDeg: scanAdjustments.rotationDeg,
        },
      ];
    }
    return [];
  };

  const buildCurrentPdfBytes = async (): Promise<Uint8Array> => {
    const qPages = resolvedQueuePages();
    if (qPages.length === 0) {
      throw new Error('Add or capture at least one page before building a PDF.');
    }
    return createMultiPagePdfBytes(
      qPages.map((p, idx) => ({
        id: p.id,
        imageDataUrl: idx === qPages.length - 1 && batchPages.length === 0 && scannedResultUrl ? scannedResultUrl : p.enhancedUrl,
        ocrText: p.ocrText || ocrText || undefined,
        rotationDeg: p.rotationDeg,
      })),
      {
        pageSize: pdfPageSize,
        orientation: pdfOrientation,
        marginPt: pdfMarginPt,
        quality: pdfQuality,
        title: docTitle.trim() || 'GPS Chambai Scan',
        passwordNote: pdfPasswordNote.trim() || undefined,
        addPageNumbers: pdfAddNumbers && qPages.length > 1,
        includeSearchableOcrLayer: pdfSearchableOcr && Boolean(ocrText.trim()),
        headerNote: 'GPS Chambai Kohat — Verified Scan',
      }
    );
  };

  const handlePreviewPdf = async () => {
    try {
      onBusy('Generating live PDF preview...');
      const bytes = await buildCurrentPdfBytes();
      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const url = URL.createObjectURL(blob);
      setPdfPreviewUrl(url);
      setPdfPreviewMeta(
        `${resolvedQueuePages().length} page(s) • ${Math.max(1, Math.round(bytes.byteLength / 1024))} KB • ${pdfPageSize.toUpperCase()}`
      );
      onToast('PDF Preview generated!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PDF preview failed.');
    } finally {
      onBusy(null);
    }
  };

  const handleSaveToScanLibrary = async (silent = false): Promise<ScanDocumentItem | null> => {
    const qPages = resolvedQueuePages();
    if (qPages.length === 0) {
      if (!silent) onToast('No scan page ready to save.');
      return null;
    }
    let pdfDataUrl: string | undefined;
    let totalBytes = qPages.reduce((acc, p) => acc + p.enhancedUrl.length, 0);
    try {
      const bytes = await buildCurrentPdfBytes();
      totalBytes = bytes.byteLength;
      pdfDataUrl = uint8ArrayToDataUrl(bytes, 'application/pdf');
    } catch {
      // fallback without pdf bytes
    }
    const item = ScanLibraryService.saveItem({
      title: docTitle.trim() || `GPS Scan ${DateFormatter.todayFormatted()}`,
      category: pdfDataUrl ? 'pdf' : scanSubMode === 'book' ? 'book' : ocrText.trim() ? 'ocr' : 'document',
      folderName: selectedFolder === 'All Scans' ? 'Office Forms' : selectedFolder,
      tags: [scanSubMode, scanFilterId],
      pages: qPages.map((p) => ({
        id: p.id,
        dataUrl: p.enhancedUrl,
        originalDataUrl: p.rawUrl,
        filterId: scanFilterId,
        ocrText: p.ocrText,
        rotationDeg: p.rotationDeg,
      })),
      thumbnailUrl: qPages[0].enhancedUrl,
      pdfDataUrl,
      ocrText: ocrText.trim() || undefined,
      sizeBytes: totalBytes,
      favorite: false,
    });
    refreshLibrary();
    if (!silent) onToast(`Saved "${item.title}" to Scan Library!`);
    return item;
  };

  const handleExportFormat = async (format: 'pdf' | 'jpg' | 'png' | 'txt' | 'doc' | 'zip') => {
    const qPages = resolvedQueuePages();
    const baseName = (docTitle.trim() || 'GPS_Scan').replace(/[^\w\s-]/g, '').replace(/\s+/g, '_');
    onBusy(`Exporting ${format.toUpperCase()}...`);
    try {
      if (format === 'pdf') {
        const bytes = await buildCurrentPdfBytes();
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        const res = saveFileToGpsChambaiFolder(
          `${baseName}.pdf`,
          blob,
          'application/pdf',
          'GPS Chambai Kohat/PDF',
          'Camera Scanner'
        );
        await handleSaveToScanLibrary(true);
        onToast(`Saved PDF -> ${res.folderPath}`);
      } else if (format === 'jpg' || format === 'png') {
        if (qPages.length === 0) throw new Error('No scan page available.');
        const mime = format === 'png' ? 'image/png' : 'image/jpeg';
        const res = saveFileToGpsChambaiFolder(
          `${baseName}.${format}`,
          qPages[0].enhancedUrl,
          mime,
          'GPS Chambai Kohat/Pictures',
          'Camera Scanner'
        );
        onToast(`Saved ${format.toUpperCase()} -> ${res.folderPath}`);
      } else if (format === 'txt') {
        if (!ocrText.trim()) throw new Error('Run OCR first before exporting .TXT.');
        const res = saveFileToGpsChambaiFolder(
          `${baseName}.txt`,
          buildOcrTextBlob(ocrText),
          'text/plain',
          'GPS Chambai Kohat/Export',
          'Camera OCR'
        );
        onToast(`Saved TXT -> ${res.folderPath}`);
      } else if (format === 'doc') {
        if (!ocrText.trim()) throw new Error('Run OCR first before exporting Word .DOC.');
        const res = saveFileToGpsChambaiFolder(
          `${baseName}.doc`,
          buildOcrWordDocBlob(docTitle || 'Scanned Document', ocrText),
          'application/msword',
          'GPS Chambai Kohat/Export',
          'Camera OCR'
        );
        onToast(`Saved Word .DOC -> ${res.folderPath}`);
      } else if (format === 'zip') {
        if (qPages.length === 0) throw new Error('No scan page available for ZIP.');
        const zipItems: Array<{ fileName: string; bytesOrDataUrl: Uint8Array | string; mimeType?: string }> =
          qPages.map((p, idx) => ({
            fileName: `${baseName}_Page_${idx + 1}.jpg`,
            bytesOrDataUrl: p.enhancedUrl,
            mimeType: 'image/jpeg',
          }));
        try {
          const pdfBytes = await buildCurrentPdfBytes();
          zipItems.push({ fileName: `${baseName}.pdf`, bytesOrDataUrl: pdfBytes, mimeType: 'application/pdf' });
        } catch {
          // optional
        }
        if (ocrText.trim()) {
          zipItems.push({ fileName: `${baseName}_OCR.txt`, bytesOrDataUrl: ocrText, mimeType: 'text/plain' });
        }
        const blob = await buildScansZipBlob(zipItems);
        const res = saveFileToGpsChambaiFolder(
          `${baseName}_Bundle.zip`,
          blob,
          'application/zip',
          'GPS Chambai Kohat/Export',
          'Camera Scanner'
        );
        onToast(`Saved ZIP Bundle -> ${res.folderPath}`);
      }
    } catch (err) {
      if (format === 'pdf' && scannedResultUrl) {
        const fallbackBlob = generatePdfBlobFromImageDataUrl(scannedResultUrl, 'portrait');
        const res = saveFileToGpsChambaiFolder(
          `${baseName}.pdf`,
          fallbackBlob,
          'application/pdf',
          'GPS Chambai Kohat/PDF',
          'Camera Scanner'
        );
        onToast(`Saved PDF -> ${res.folderPath}`);
      } else {
        onToast(err instanceof Error ? err.message : 'Export failed.');
      }
    } finally {
      onBusy(null);
    }
  };

  const handleShareCurrentScan = async () => {
    const qPages = resolvedQueuePages();
    if (qPages.length === 0 && !ocrText.trim()) {
      onToast('Capture or select a scan first.');
      return;
    }
    try {
      const pdfBytes = await buildCurrentPdfBytes();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      await shareDocumentOrFile({
        title: docTitle || 'GPS Chambai Scan',
        text: ocrText ? ocrText.slice(0, 180) : docTitle || 'Scanned Document',
        blob,
        fileName: `${(docTitle || 'GPS_Scan').replace(/\s+/g, '_')}.pdf`,
        mimeType: 'application/pdf',
      });
    } catch {
      if (qPages[0]?.enhancedUrl) {
        await shareDocumentOrFile({
          title: docTitle || 'GPS Chambai Scan',
          text: ocrText || docTitle || 'Scanned Document',
          dataUrl: qPages[0].enhancedUrl,
          fileName: `${(docTitle || 'GPS_Scan').replace(/\s+/g, '_')}.jpg`,
          mimeType: 'image/jpeg',
        });
      }
    }
  };

  const handleExternalPdfOp = async (op: 'merge' | 'split' | 'rotate') => {
    try {
      if (op === 'merge') {
        if (externalPdfFiles.length < 2) throw new Error('Select at least 2 PDF files first.');
        const merged = await mergePdfByteArrays(externalPdfFiles.map((f) => f.bytes));
        const url = uint8ArrayToDataUrl(merged, 'application/pdf');
        const res = saveFileToGpsChambaiFolder(
          `Merged_${Date.now()}.pdf`,
          url,
          'application/pdf',
          'GPS Chambai Kohat/PDF',
          'Camera PDF Studio'
        );
        onToast(`Merged ${externalPdfFiles.length} PDFs -> ${res.folderPath}`);
      } else if (op === 'split') {
        if (externalPdfFiles.length === 0) throw new Error('Select a PDF file first.');
        const indices = parsePageRangeList(splitRangeExpr, 500);
        const extracted = await splitOrExtractPdfPages(externalPdfFiles[0].bytes, indices);
        const url = uint8ArrayToDataUrl(extracted, 'application/pdf');
        const res = saveFileToGpsChambaiFolder(
          `Extracted_${externalPdfFiles[0].name}`,
          url,
          'application/pdf',
          'GPS Chambai Kohat/PDF',
          'Camera PDF Studio'
        );
        onToast(`Extracted pages (${splitRangeExpr}) -> ${res.folderPath}`);
      } else {
        if (externalPdfFiles.length === 0) throw new Error('Select a PDF file first.');
        const rotated = await rotatePdfBytes(externalPdfFiles[0].bytes, 90);
        const url = uint8ArrayToDataUrl(rotated, 'application/pdf');
        const res = saveFileToGpsChambaiFolder(
          `Rotated90_${externalPdfFiles[0].name}`,
          url,
          'application/pdf',
          'GPS Chambai Kohat/PDF',
          'Camera PDF Studio'
        );
        onToast(`Rotated PDF 90° -> ${res.folderPath}`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'PDF operation failed.');
    }
  };

  const erpTargetDescription = (() => {
    if (erpTargetType === 'student') {
      const st = students.find((s) => s.id === selectedStudentId);
      return st ? `Student: ${st.name} (Adm #${st.admissionNo}, ${st.className})` : 'Student Record';
    }
    if (erpTargetType === 'staff') {
      const sf = staffList.find((s) => s.id === selectedStaffId);
      return sf ? `Staff: ${sf.name} (${sf.designation})` : 'Staff Record';
    }
    if (erpTargetType === 'ptc') return 'PTC Funds & Vouchers Register';
    return 'Office Data & Orders Register';
  })();

  const handleConfirmAttachToErp = async () => {
    setConfirmErpModal(false);
    const qPages = resolvedQueuePages();
    if (qPages.length === 0) {
      onToast('No scan pages available to attach.');
      return;
    }
    onBusy('Attaching scan to school record...');
    try {
      const pdfBytes = await buildCurrentPdfBytes();
      const pdfDataUrl = uint8ArrayToDataUrl(pdfBytes, 'application/pdf');
      const fileName = `${(docTitle.trim() || 'Scan').replace(/\s+/g, '_')}.pdf`;
      const category =
        erpTargetType === 'student'
          ? 'Student Scan'
          : erpTargetType === 'staff'
          ? 'Staff Scan'
          : erpTargetType === 'ptc'
          ? 'PTC Voucher Scan'
          : 'Scanned Document';
      const subFolder =
        erpTargetType === 'student'
          ? 'GPS Chambai Kohat/Students/Scans'
          : erpTargetType === 'staff'
          ? 'GPS Chambai Kohat/Staff Data'
          : erpTargetType === 'ptc'
          ? 'GPS Chambai Kohat/PTC Funds'
          : 'GPS Chambai Kohat/Office Data';

      const saveRes = saveFileToGpsChambaiFolder(fileName, pdfDataUrl, 'application/pdf', subFolder, 'Camera Scanner');
      StorageService.addOfficeDoc({
        id: `od-scan-${Date.now()}`,
        title: `${docTitle.trim() || 'Scanned Document'} (${erpTargetDescription})`,
        refNo: `SCAN-${Date.now().toString().slice(-5)}`,
        date: DateFormatter.todayIso(),
        category,
        remarks: `${erpNote ? `${erpNote} · ` : ''}Attached to ${erpTargetDescription} (${qPages.length}p PDF)`,
        fileDataUrl: pdfDataUrl,
        fileName,
        fileSize: `${Math.max(1, Math.round(pdfBytes.byteLength / 1024))} KB`,
        mimeType: 'application/pdf',
        sourceModule: 'Camera Scanner',
      } as Parameters<typeof StorageService.addOfficeDoc>[0]);

      const saved = await handleSaveToScanLibrary(true);
      if (saved) {
        ScanLibraryService.attachToErpTarget(saved.id, erpTargetDescription);
        refreshLibrary();
      }
      onToast(`Attached to ${erpTargetDescription} (${saveRes.folderPath})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to attach scan.');
    } finally {
      onBusy(null);
    }
  };

  const activeScans = libraryItems.filter((i) => !i.deletedAt);
  const trashedScans = libraryItems.filter((i) => Boolean(i.deletedAt));
  const displayedLibrary = (libraryView === 'active' ? activeScans : trashedScans).filter((item) => {
    const matchFolder = libraryView === 'bin' || selectedFolder === 'All Scans' || item.folderName === selectedFolder;
    const q = librarySearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.ocrText || '').toLowerCase().includes(q) ||
      item.folderName.toLowerCase().includes(q);
    return matchFolder && matchSearch;
  });

  const qPagesCount = resolvedQueuePages().length;
  const paragraphs = ocrText
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const isOcrRtl =
    ocrDir === 'rtl' || (ocrDir === 'auto' && /[\u0600-\u06FF\u0750-\u077F]/.test(ocrText));
  const ocrSearchMatches =
    ocrSearchQuery.trim() && ocrText
      ? ocrText.toLowerCase().split(ocrSearchQuery.trim().toLowerCase()).length - 1
      : 0;

  return (
    <div className="fixed inset-0 z-[140] bg-slate-950 text-white flex flex-col">
      <input
        ref={externalPdfInputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = e.target.files;
          if (!files) return;
          const loaded: Array<{ name: string; bytes: Uint8Array }> = [];
          for (let i = 0; i < files.length; i++) {
            const ab = await files[i].arrayBuffer();
            loaded.push({ name: files[i].name, bytes: new Uint8Array(ab) });
          }
          setExternalPdfFiles((prev) => [...prev, ...loaded]);
          e.target.value = '';
        }}
      />

      {/* Top Studio Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-black border-b border-white/10 gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-sm font-black text-emerald-400 truncate">
            {lang === 'ur' ? 'کیمرہ اسکین و پی ڈی ایف اسٹوڈیو' : 'Scan & PDF Studio'} —{' '}
            {SCAN_SUBMODES.find((s) => s.id === scanSubMode)?.label || 'Document'}
          </h3>
          <p className="text-[10px] text-slate-400 truncate tabular-nums">
            {qPagesCount} Page(s) Ready • {activeScans.length} Saved Scans • {trashedScans.length} Recycle Bin
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="w-8 h-8 rounded-lg bg-white/10 disabled:opacity-35 flex items-center justify-center"
            title="Undo Edit"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyIndex >= historyStack.length - 1}
            className="w-8 h-8 rounded-lg bg-white/10 disabled:opacity-35 flex items-center justify-center"
            title="Redo Edit"
          >
            <Redo2 size={14} />
          </button>
          <button
            type="button"
            onClick={onOpenImagePicker}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1"
          >
            <Upload size={13} />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopTtsPlayback();
              setTtsState('idle');
              onSetScanSourceDataUrl(null);
              onCloseToCamera();
            }}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black"
          >
            + Camera
          </button>
          <button
            type="button"
            onClick={() => {
              stopTtsPlayback();
              setTtsState('idle');
              onSetScanSourceDataUrl(null);
              onSetScannedResultUrl(null);
              onCloseToCamera();
            }}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
            aria-label="Close Studio"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Studio 5-Tab Bar */}
      <div className="bg-slate-900 border-b border-white/10 px-3 py-2 shrink-0">
        <div className="grid grid-cols-5 gap-1 max-w-3xl mx-auto">
          {(
            [
              { id: 'enhance', label: 'Crop & Filter' },
              { id: 'book_erase', label: 'Book & Ink' },
              { id: 'ocr_tts', label: 'OCR & Audio' },
              { id: 'pdf_export', label: 'PDF & ERP' },
              { id: 'library', label: `Library (${activeScans.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`py-1.5 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-black truncate transition-colors ${
                activeTab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Studio Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* TAB 1: CROP, ROTATE, RESIZE, 15 FILTERS, ANNOTATE */}
        {activeTab === 'enhance' && (
          <div className="max-w-4xl mx-auto space-y-3">
            {!scanSourceDataUrl && !scannedResultUrl ? (
              <div className="rounded-3xl bg-slate-900 border border-white/15 p-8 text-center space-y-3">
                <p className="text-sm font-bold text-slate-200">
                  Capture a page from Camera or import photo(s) from your device to crop, enhance, or annotate.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={onCloseToCamera}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
                  >
                    Back to Camera
                  </button>
                  <button
                    type="button"
                    onClick={onOpenImagePicker}
                    className="px-4 py-2 rounded-xl bg-white/15 text-white font-bold text-xs"
                  >
                    Import Photo(s)
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col md:flex-row items-center justify-center gap-3">
                  {/* Left: 4-Corner Drag Quad on Source */}
                  {scanSourceDataUrl && (
                    <div
                      onPointerMove={(e) => {
                        if (activeCornerIdx === null) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const nx = Math.min(0.98, Math.max(0.02, (e.clientX - rect.left) / rect.width));
                        const ny = Math.min(0.98, Math.max(0.02, (e.clientY - rect.top) / rect.height));
                        onSetScanCorners((prev) =>
                          prev.map((p, idx) => (idx === activeCornerIdx ? { x: nx, y: ny } : p))
                        );
                      }}
                      onPointerUp={() => setActiveCornerIdx(null)}
                      onPointerLeave={() => setActiveCornerIdx(null)}
                      className="relative max-w-xs w-full aspect-[3/4] rounded-2xl overflow-hidden bg-black border border-white/15 touch-none shrink-0"
                    >
                      <img src={scanSourceDataUrl} alt="Source quad" className="w-full h-full object-contain" />
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                        <polygon
                          points={scanCorners.map((c) => `${c.x * 100},${c.y * 100}`).join(' ')}
                          fill="rgba(16, 185, 129, 0.14)"
                          stroke="#34d399"
                          strokeWidth="0.9"
                        />
                      </svg>
                      {scanCorners.map((pt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onPointerDown={() => setActiveCornerIdx(idx)}
                          style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-amber-400 border-2 border-slate-950 shadow-xl flex items-center justify-center text-[10px] font-black text-slate-950"
                        >
                          {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Right: Enhanced Result + Annotation Canvas + Before/After */}
                  {scannedResultUrl && (
                    <div className="max-w-sm w-full rounded-2xl bg-white p-2 shadow-2xl space-y-1.5 text-slate-900">
                      <div
                        ref={annotContainerRef}
                        onPointerDown={(e) => {
                          if (annotationTool === 'none' || !annotContainerRef.current) return;
                          const rect = annotContainerRef.current.getBoundingClientRect();
                          const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                          const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
                          if (annotationTool === 'text') {
                            setPendingTextPrompt({ x, y });
                            setPendingTextValue('');
                            return;
                          }
                          activeStrokeRef.current = {
                            id: `st_${Date.now()}`,
                            tool: annotationTool,
                            color: annotationColor,
                            points: [{ x, y }],
                          };
                        }}
                        onPointerMove={(e) => {
                          if (!activeStrokeRef.current || !annotContainerRef.current) return;
                          const rect = annotContainerRef.current.getBoundingClientRect();
                          const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                          const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
                          activeStrokeRef.current = {
                            ...activeStrokeRef.current,
                            points: [...activeStrokeRef.current.points, { x, y }],
                          };
                          const current = activeStrokeRef.current;
                          setStrokes((prev) => [
                            ...prev.filter((p) => p.id !== current.id),
                            current,
                          ]);
                        }}
                        onPointerUp={() => {
                          activeStrokeRef.current = null;
                        }}
                        className="relative overflow-hidden rounded-xl bg-slate-100 touch-none select-none"
                      >
                        <img
                          src={scanSourceDataUrl || scannedResultUrl}
                          alt="Original"
                          className="w-full h-auto max-h-[40vh] object-contain pointer-events-none"
                        />
                        <div
                          className="absolute inset-0 overflow-hidden pointer-events-none"
                          style={{ clipPath: `inset(0 ${100 - beforeAfterPct}% 0 0)` }}
                        >
                          <img
                            src={scannedResultUrl}
                            alt="Enhanced preview"
                            className="w-full h-full object-contain bg-white"
                          />
                        </div>
                        {/* Annotation Overlay SVG */}
                        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
                          {strokes.map((s) => (
                            <polyline
                              key={s.id}
                              fill="none"
                              stroke={s.color}
                              strokeOpacity={s.tool === 'highlight' ? 0.35 : 0.95}
                              strokeWidth={s.tool === 'highlight' ? 3.2 : 0.8}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={s.points.map((pt) => `${pt.x * 100},${pt.y * 100}`).join(' ')}
                            />
                          ))}
                          {textNotes.map((t) => (
                            <text
                              key={t.id}
                              x={t.x * 100}
                              y={t.y * 100}
                              fill={t.color}
                              fontSize="4"
                              fontWeight="800"
                            >
                              {t.text}
                            </text>
                          ))}
                        </svg>
                      </div>

                      {pendingTextPrompt && (
                        <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-lg">
                          <input
                            type="text"
                            autoFocus
                            value={pendingTextValue}
                            onChange={(e) => setPendingTextValue(e.target.value)}
                            placeholder="Type note on scan..."
                            className="flex-1 px-2 py-1 text-xs rounded border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (pendingTextValue.trim()) {
                                setTextNotes((prev) => [
                                  ...prev,
                                  {
                                    id: `txt_${Date.now()}`,
                                    x: pendingTextPrompt.x,
                                    y: pendingTextPrompt.y,
                                    text: pendingTextValue.trim(),
                                    color: annotationColor,
                                  },
                                ]);
                              }
                              setPendingTextPrompt(null);
                            }}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-bold"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingTextPrompt(null)}
                            className="px-2 py-1 rounded bg-slate-200 text-xs font-bold"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      <div className="flex items-center gap-2 px-1 text-[10px] font-black text-slate-700">
                        <SquareSplitHorizontal size={13} className="text-emerald-600" />
                        <span>Before/After ({beforeAfterPct}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={beforeAfterPct}
                          onChange={(e) => setBeforeAfterPct(Number(e.target.value))}
                          className="flex-1 accent-emerald-600"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Annotation Toolbar */}
                <div className="bg-slate-900 border border-white/10 rounded-2xl p-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black text-slate-300">Markups:</span>
                  <button
                    type="button"
                    onClick={() => setAnnotationTool((t) => (t === 'draw' ? 'none' : 'draw'))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                      annotationTool === 'draw' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                    }`}
                  >
                    <PenTool size={13} />
                    <span>Draw</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnnotationTool((t) => (t === 'highlight' ? 'none' : 'highlight'))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                      annotationTool === 'highlight' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                    }`}
                  >
                    <Highlighter size={13} />
                    <span>Highlight</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnnotationTool((t) => (t === 'text' ? 'none' : 'text'))}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${
                      annotationTool === 'text' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                    }`}
                  >
                    <Type size={13} />
                    <span>Add Text</span>
                  </button>
                  <div className="flex items-center gap-1 px-1">
                    {['#ef4444', '#2563eb', '#eab308', '#16a34a', '#0f172a'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAnnotationColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-5 h-5 rounded-full border-2 ${
                          annotationColor === c ? 'border-white scale-110' : 'border-white/30'
                        }`}
                        aria-label={`Color ${c}`}
                      />
                    ))}
                  </div>
                  {(strokes.length > 0 || textNotes.length > 0) && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleBurnAnnotations()}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black"
                      >
                        Apply Markings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStrokes([]);
                          setTextNotes([]);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/80 text-white text-xs font-bold"
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>

                {/* 15 Document Filters */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {SCAN_FILTER_PRESETS.map((flt) => (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => void handleRegenerate(flt.id, scanAdjustments)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black whitespace-nowrap flex items-center gap-1.5 ${
                        scanFilterId === flt.id ? 'bg-emerald-400 text-slate-950' : 'bg-white/10 text-white'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ background: flt.swatch }} />
                      <span>{flt.label}</span>
                    </button>
                  ))}
                </div>

                {/* Sliders + Rotate Left/Right + Resize + Apply */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
                  <label className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl">
                    <span>Bright</span>
                    <input
                      type="range"
                      min={-40}
                      max={40}
                      value={scanAdjustments.brightness}
                      onChange={(e) =>
                        onSetScanAdjustments((a) => ({ ...a, brightness: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl">
                    <span>Contrast</span>
                    <input
                      type="range"
                      min={-30}
                      max={50}
                      value={scanAdjustments.contrast}
                      onChange={(e) =>
                        onSetScanAdjustments((a) => ({ ...a, contrast: Number(e.target.value) }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 bg-white/5 px-2.5 py-2 rounded-xl">
                    <span>Resize {resizeScalePct}%</span>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      step={10}
                      value={resizeScalePct}
                      onChange={(e) => setResizeScalePct(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextDeg = ((scanAdjustments.rotationDeg + 270) % 360) as 0 | 90 | 180 | 270;
                        void handleRegenerate(scanFilterId, { ...scanAdjustments, rotationDeg: nextDeg });
                      }}
                      className="flex-1 py-2 rounded-xl bg-white/10 text-white font-black flex items-center justify-center gap-1"
                    >
                      <RotateCcw size={13} />
                      <span>-90°</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextDeg = ((scanAdjustments.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270;
                        void handleRegenerate(scanFilterId, { ...scanAdjustments, rotationDeg: nextDeg });
                      }}
                      className="flex-1 py-2 rounded-xl bg-white/10 text-white font-black flex items-center justify-center gap-1"
                    >
                      <RotateCw size={13} />
                      <span>+90°</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRegenerate(scanFilterId, scanAdjustments)}
                    className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 font-black text-xs flex items-center gap-1.5"
                  >
                    <Check size={14} />
                    <span>Apply Crop &amp; Sliders</span>
                  </button>
                  {scannedResultUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onSetBatchPages((prev) => [
                          ...prev,
                          {
                            id: `q_${Date.now()}`,
                            rawUrl: scanSourceDataUrl || scannedResultUrl,
                            enhancedUrl: scannedResultUrl,
                            ocrText: ocrText || undefined,
                            rotationDeg: scanAdjustments.rotationDeg,
                          },
                        ]);
                        onToast('Added page to PDF Batch Queue!');
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5"
                    >
                      <Plus size={14} />
                      <span>Add to Batch Queue</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSaveToScanLibrary(false)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs flex items-center gap-1.5 ml-auto"
                  >
                    <CheckCircle2 size={14} />
                    <span>Save to Library</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: BOOK MODE (RTL/LTR SPLIT + DEWARP) & HANDWRITING ERASER */}
        {activeTab === 'book_erase' && (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Book 2-Page Split Card */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-sm font-black text-sky-400 flex items-center gap-2">
                  <BookOpen size={16} />
                  <span>Two-Page Book Scanner &amp; Spine Dewarp</span>
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBookReadOrder('rtl')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      bookReadOrder === 'rtl' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    RTL (Urdu / Arabic)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookReadOrder('ltr')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                      bookReadOrder === 'ltr' ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    LTR (English)
                  </button>
                </div>
              </div>
              <label className="flex items-center gap-3 text-xs font-bold text-slate-300">
                <span>Spine Center Split ({spinePositionPct}%)</span>
                <input
                  type="range"
                  min={35}
                  max={65}
                  value={spinePositionPct}
                  onChange={(e) => setSpinePositionPct(Number(e.target.value))}
                  className="flex-1 accent-sky-400"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleBookSplit()}
                  disabled={!scannedResultUrl && !scanSourceDataUrl}
                  className="px-4 py-2 rounded-xl bg-sky-500 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <BookOpen size={14} />
                  <span>Split Two-Page Book Spread</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = {
                      ...scanAdjustments,
                      dewarpBookCurve: !scanAdjustments.dewarpBookCurve,
                    };
                    void handleRegenerate(scanFilterId, next);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-black ${
                    scanAdjustments.dewarpBookCurve ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  Curve Dewarp: {scanAdjustments.dewarpBookCurve ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = {
                      ...scanAdjustments,
                      cleanFingerBorders: !scanAdjustments.cleanFingerBorders,
                    };
                    void handleRegenerate(scanFilterId, next);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-black ${
                    scanAdjustments.cleanFingerBorders ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  Clean Finger Borders: {scanAdjustments.cleanFingerBorders ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Handwriting & Ink Eraser Card */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-4 space-y-3">
              <h4 className="text-sm font-black text-rose-400 flex items-center gap-2">
                <Eraser size={16} />
                <span>Handwriting &amp; Pen Marks Eraser (Non-Destructive)</span>
              </h4>
              <label className="flex items-center gap-3 text-xs font-bold text-slate-300">
                <span>Cleanup Strength ({eraseStrength}%)</span>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={eraseStrength}
                  onChange={(e) => setEraseStrength(Number(e.target.value))}
                  className="flex-1 accent-rose-400"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleHandwritingErase()}
                  disabled={!scannedResultUrl}
                  className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 disabled:opacity-40 ${
                    handwritingRemoved ? 'bg-amber-400 text-slate-950' : 'bg-rose-500 text-white'
                  }`}
                >
                  <Eraser size={14} />
                  <span>{handwritingRemoved ? 'Restore Original Ink' : 'Erase Pen / Handwriting (Offline)'}</span>
                </button>
                {handwritingRemoved && (
                  <button
                    type="button"
                    onClick={handleSaveCleanedSeparately}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
                  >
                    Save Cleaned Version Separately
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!scannedResultUrl) return;
                    onBusy('Sending scan to Cloud AI (with consent)...');
                    const res = await analyzeHandwritingCloudAi(scannedResultUrl);
                    onBusy(null);
                    if (res.ok && res.cleanedText) {
                      onSetOcrText(res.cleanedText);
                      setActiveTab('ocr_tts');
                      onToast('Cloud AI extracted clean text!');
                    } else {
                      onToast(res.error || 'Cloud AI failed.');
                    }
                  }}
                  disabled={!scannedResultUrl}
                  className="px-4 py-2 rounded-xl bg-violet-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Sparkles size={14} />
                  <span>Cloud AI Clean Extract</span>
                </button>
              </div>
              {scannedResultUrl && (
                <img
                  src={scannedResultUrl}
                  alt="Current preview"
                  className="max-h-56 mx-auto rounded-xl bg-white p-1 object-contain"
                />
              )}
            </div>
          </div>
        )}

        {/* TAB 3: FULL OCR (ENG/URDU/PASHTO/ARABIC + SEARCH + PARAGRAPHS) & FULL TTS */}
        {activeTab === 'ocr_tts' && (
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value as OcrLanguageOption)}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-white"
                >
                  <option value="eng+urd">English + Urdu</option>
                  <option value="eng">English Only</option>
                  <option value="urd">Urdu Only</option>
                  <option value="pus">Pashto (پښتو)</option>
                  <option value="ara">Arabic (عربي)</option>
                  <option value="eng+urd+ara">Eng + Urdu + Arabic</option>
                </select>
                <button
                  type="button"
                  onClick={() => void handleRunOcr(false)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
                >
                  Offline OCR
                </button>
                <button
                  type="button"
                  onClick={() => void handleRunOcr(true)}
                  className="px-3.5 py-2 rounded-xl bg-violet-500 text-white text-xs font-black"
                >
                  Cloud Vision OCR
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setOcrDir((d) => (d === 'auto' ? 'rtl' : d === 'rtl' ? 'ltr' : 'auto'))
                  }
                  className="px-2.5 py-2 rounded-xl bg-white/10 text-xs font-bold ml-auto"
                >
                  Dir: {ocrDir.toUpperCase()}
                </button>
              </div>
              {ocrProgress && <div className="text-xs font-bold text-amber-300">{ocrProgress}</div>}

              {/* Search, Select All, Copy */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={ocrSearchQuery}
                    onChange={(e) => setOcrSearchQuery(e.target.value)}
                    placeholder="Find text in OCR..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-800 border border-white/15 text-xs text-white"
                  />
                </div>
                {ocrSearchQuery.trim() && (
                  <span className="text-[11px] font-bold text-amber-300">
                    {ocrSearchMatches} match(es)
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    ocrTextareaRef.current?.select();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(ocrText);
                    onToast('Copied OCR text!');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold flex items-center gap-1"
                >
                  <Copy size={12} />
                  <span>Copy</span>
                </button>
              </div>

              <textarea
                ref={ocrTextareaRef}
                rows={6}
                dir={isOcrRtl ? 'rtl' : 'ltr'}
                value={ocrText}
                onChange={(e) => onSetOcrText(e.target.value)}
                placeholder="Extracted text appears here..."
                className="w-full rounded-xl bg-slate-950 border border-white/15 p-3 text-xs leading-relaxed text-white"
              />

              {/* Selectable Paragraphs */}
              {paragraphs.length > 1 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400">
                    Tap Paragraph to Copy or Read
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {paragraphs.map((p, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(p);
                          onToast(`Copied Paragraph ${i + 1}`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-left max-w-[220px] truncate"
                      >
                        P{i + 1}: {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Full TTS Audio Player */}
              <div className="bg-slate-950/80 border border-amber-400/25 rounded-xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Volume2 size={14} />
                    <span>
                      Text-to-Speech Reader
                      {ttsTotalSentences > 0 ? ` (Sentence ${ttsSentenceIdx + 1}/${ttsTotalSentences})` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    {[0.75, 1, 1.25, 1.5].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTtsRate(r)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                          ttsRate === r ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ttsState === 'idle' && (
                    <button
                      type="button"
                      onClick={() => handleStartOrToggleTts(0)}
                      disabled={!ocrText.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 disabled:opacity-40 text-xs font-black flex items-center gap-1"
                    >
                      <Play size={13} />
                      <span>Play</span>
                    </button>
                  )}
                  {ttsState === 'playing' && (
                    <button
                      type="button"
                      onClick={() => {
                        pauseTtsPlayback();
                        setTtsState('paused');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1"
                    >
                      <Pause size={13} />
                      <span>Pause</span>
                    </button>
                  )}
                  {ttsState === 'paused' && (
                    <button
                      type="button"
                      onClick={() => {
                        resumeTtsPlayback();
                        setTtsState('playing');
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1"
                    >
                      <Play size={13} />
                      <span>Resume</span>
                    </button>
                  )}
                  {ttsState !== 'idle' && (
                    <button
                      type="button"
                      onClick={() => {
                        stopTtsPlayback();
                        setTtsState('idle');
                        setTtsSentenceIdx(0);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black flex items-center gap-1"
                    >
                      <VolumeX size={13} />
                      <span>Stop</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStartOrToggleTts(Math.max(0, ttsSentenceIdx - 1))}
                    disabled={!ocrText.trim() || ttsSentenceIdx <= 0}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 disabled:opacity-35 text-xs font-bold flex items-center gap-1"
                  >
                    <SkipBack size={12} />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartOrToggleTts(ttsSentenceIdx + 1)}
                    disabled={!ocrText.trim()}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 disabled:opacity-35 text-xs font-bold flex items-center gap-1"
                  >
                    <span>Next</span>
                    <SkipForward size={12} />
                  </button>
                  {availableVoices.length > 0 && (
                    <select
                      value={ttsVoiceURI}
                      onChange={(e) => setTtsVoiceURI(e.target.value)}
                      className="px-2 py-1.5 rounded-xl bg-slate-800 border border-white/15 text-[11px] font-bold text-white max-w-[180px]"
                    >
                      <option value="">Default System Voice</option>
                      {availableVoices.slice(0, 25).map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleExportFormat('txt')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold"
                  >
                    Save .TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportFormat('doc')}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold"
                  >
                    Save Word .DOC
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: MULTI-PAGE PDF STUDIO, EXPORT, SHARE & ERP ATTACH */}
        {activeTab === 'pdf_export' && (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Document Title & Folder */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Document Title</label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">Save Folder</label>
                <select
                  value={selectedFolder}
                  onChange={(e) => setSelectedFolder(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/15 text-xs font-bold text-white"
                >
                  {folders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Multi-Page Queue Management */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Layers size={14} />
                  <span>PDF Page Queue ({resolvedQueuePages().length} page(s))</span>
                </h4>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenImagePicker}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Plus size={12} />
                    <span>Add Photo(s)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCloseToCamera}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black"
                  >
                    + Capture Page
                  </button>
                </div>
              </div>

              {resolvedQueuePages().length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                  {resolvedQueuePages().map((pg, idx) => (
                    <div
                      key={pg.id}
                      className="flex items-center gap-2.5 bg-slate-800/80 border border-white/10 rounded-xl p-2"
                    >
                      <img
                        src={pg.enhancedUrl}
                        alt={`Page ${idx + 1}`}
                        className="w-12 h-16 rounded-lg object-cover bg-white shrink-0"
                        style={{ transform: pg.rotationDeg ? `rotate(${pg.rotationDeg}deg)` : undefined }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-black">Page {idx + 1}</div>
                        <div className="text-[10px] text-slate-400">
                          Rot: {pg.rotationDeg || 0}°
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (batchPages.length === 0 || idx === 0) return;
                            onSetBatchPages((prev) => {
                              const arr = [...prev];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return arr;
                            });
                          }}
                          disabled={batchPages.length === 0 || idx === 0}
                          className="w-7 h-7 rounded-lg bg-white/10 disabled:opacity-30 flex items-center justify-center"
                          title="Move Up"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (batchPages.length === 0 || idx >= batchPages.length - 1) return;
                            onSetBatchPages((prev) => {
                              const arr = [...prev];
                              [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                              return arr;
                            });
                          }}
                          disabled={batchPages.length === 0 || idx >= batchPages.length - 1}
                          className="w-7 h-7 rounded-lg bg-white/10 disabled:opacity-30 flex items-center justify-center"
                          title="Move Down"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const list = batchPages.length > 0 ? batchPages : resolvedQueuePages();
                            const target = list[idx];
                            const nextDeg = (((target.rotationDeg || 0) + 90) % 360) as 0 | 90 | 180 | 270;
                            if (batchPages.length > 0) {
                              onSetBatchPages((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, rotationDeg: nextDeg } : p))
                              );
                            } else {
                              onSetScanAdjustments((a) => ({ ...a, rotationDeg: nextDeg }));
                            }
                          }}
                          className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center"
                          title="Rotate 90°"
                        >
                          <RotateCw size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const list = batchPages.length > 0 ? batchPages : resolvedQueuePages();
                            const clone = { ...list[idx], id: `dup_${Date.now()}` };
                            onSetBatchPages([...list.slice(0, idx + 1), clone, ...list.slice(idx + 1)]);
                            onToast('Duplicated page');
                          }}
                          className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center"
                          title="Duplicate Page"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (batchPages.length > 0) {
                              onSetBatchPages((prev) => prev.filter((_, i) => i !== idx));
                            } else {
                              onSetScannedResultUrl(null);
                              onSetScanSourceDataUrl(null);
                            }
                          }}
                          className="w-7 h-7 rounded-lg bg-rose-600/80 flex items-center justify-center"
                          title="Remove Page"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PDF Settings & Export */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-3.5 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
                <select
                  value={pdfPageSize}
                  onChange={(e) => setPdfPageSize(e.target.value as PdfPageSizePreset)}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15"
                >
                  <option value="a4">Page: A4</option>
                  <option value="a5">Page: A5</option>
                  <option value="letter">Page: Letter</option>
                  <option value="fit_image">Page: Fit Image</option>
                </select>
                <select
                  value={pdfOrientation}
                  onChange={(e) => setPdfOrientation(e.target.value as PdfOrientationPreset)}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15"
                >
                  <option value="auto">Orient: Auto</option>
                  <option value="portrait">Orient: Portrait</option>
                  <option value="landscape">Orient: Landscape</option>
                </select>
                <select
                  value={pdfMarginPt}
                  onChange={(e) => setPdfMarginPt(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15"
                >
                  <option value={0}>Margin: None</option>
                  <option value={18}>Margin: Normal</option>
                  <option value={36}>Margin: Wide</option>
                </select>
                <select
                  value={pdfQuality}
                  onChange={(e) => setPdfQuality(e.target.value as PdfQualityPreset)}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15"
                >
                  <option value="high">Quality: High</option>
                  <option value="medium">Quality: Balanced</option>
                  <option value="compact">Quality: Compact</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pdfAddNumbers}
                    onChange={(e) => setPdfAddNumbers(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Page Numbers</span>
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pdfSearchableOcr}
                    onChange={(e) => setPdfSearchableOcr(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Searchable OCR Layer</span>
                </label>
                <input
                  type="text"
                  value={pdfPasswordNote}
                  onChange={(e) => setPdfPasswordNote(e.target.value)}
                  placeholder="Optional protection ref note..."
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/15 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handlePreviewPdf()}
                  className="px-3.5 py-2 rounded-xl bg-white/15 text-white text-xs font-black flex items-center gap-1.5"
                >
                  <Eye size={14} />
                  <span>Preview PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportFormat('pdf')}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <FileText size={14} />
                  <span>Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareCurrentScan()}
                  className="px-3.5 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-black flex items-center gap-1.5"
                >
                  <Share2 size={14} />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportFormat('jpg')}
                  className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
                >
                  Save JPG
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportFormat('png')}
                  className="px-3 py-2 rounded-xl bg-teal-400 text-slate-950 text-xs font-black"
                >
                  Save PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportFormat('zip')}
                  className="px-3 py-2 rounded-xl bg-indigo-500 text-white text-xs font-black"
                >
                  Save ZIP
                </button>
              </div>

              {pdfPreviewUrl && (
                <div className="bg-slate-950 border border-emerald-400/30 rounded-xl p-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-300 px-1">
                    <span>Live PDF Preview ({pdfPreviewMeta})</span>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(pdfPreviewUrl);
                        setPdfPreviewUrl(null);
                      }}
                      className="text-slate-300 underline"
                    >
                      Close Preview
                    </button>
                  </div>
                  <iframe
                    src={pdfPreviewUrl}
                    title="Generated PDF Preview"
                    className="w-full h-64 rounded-lg bg-white"
                  />
                </div>
              )}
            </div>

            {/* External PDF Merge / Split / Rotate Tools */}
            <div className="bg-slate-900 border border-white/10 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="text-xs font-black text-indigo-300">
                  Merge, Split &amp; Rotate External PDFs ({externalPdfFiles.length} loaded)
                </h4>
                <button
                  type="button"
                  onClick={() => externalPdfInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-indigo-500 text-white text-xs font-black"
                >
                  Choose PDF File(s)
                </button>
              </div>
              {externalPdfFiles.length > 0 && (
                <div className="text-[11px] text-slate-300 font-semibold">
                  Loaded: {externalPdfFiles.map((f) => f.name).join(' · ')}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleExternalPdfOp('merge')}
                  className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-black"
                >
                  Merge All PDFs
                </button>
                <input
                  type="text"
                  value={splitRangeExpr}
                  onChange={(e) => setSplitRangeExpr(e.target.value)}
                  placeholder="Pages e.g. 1-2, 4"
                  className="w-28 px-2.5 py-1.5 rounded-xl bg-slate-800 border border-white/15 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void handleExternalPdfOp('split')}
                  className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-black"
                >
                  Extract Range
                </button>
                <button
                  type="button"
                  onClick={() => void handleExternalPdfOp('rotate')}
                  className="px-3 py-1.5 rounded-xl bg-white/15 text-xs font-black"
                >
                  Rotate 1st PDF 90°
                </button>
              </div>
            </div>

            {/* ERP Attachment (Explicit Confirmation) */}
            <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-3.5 space-y-2.5">
              <h4 className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                <CreditCard size={14} />
                <span>Attach Scan Directly to School Record</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
                <select
                  value={erpTargetType}
                  onChange={(e) =>
                    setErpTargetType(e.target.value as 'office_data' | 'student' | 'staff' | 'ptc')
                  }
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15 text-white"
                >
                  <option value="office_data">Office Data &amp; Orders</option>
                  <option value="student">Student Record</option>
                  <option value="staff">Staff / Teacher Record</option>
                  <option value="ptc">PTC Funds Register</option>
                </select>
                {erpTargetType === 'student' && (
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15 text-white"
                  >
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} (Adm #{st.admissionNo})
                      </option>
                    ))}
                  </select>
                )}
                {erpTargetType === 'staff' && (
                  <select
                    value={selectedStaffId}
                    onChange={(e) => setSelectedStaffId(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15 text-white"
                  >
                    {staffList.map((sf) => (
                      <option key={sf.id} value={sf.id}>
                        {sf.name} ({sf.designation})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  value={erpNote}
                  onChange={(e) => setErpNote(e.target.value)}
                  placeholder="Reference note (optional)..."
                  className="px-2.5 py-2 rounded-xl bg-slate-800 border border-white/15 text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => setConfirmErpModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
              >
                Attach Scan to Selected Record
              </button>
            </div>
          </div>
        )}

        {/* TAB 5: INTEGRATED SCAN LIBRARY & RECYCLE BIN */}
        {activeTab === 'library' && (
          <div className="max-w-4xl mx-auto space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLibraryView('active')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                  libraryView === 'active' ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-white'
                }`}
              >
                Saved Scans ({activeScans.length})
              </button>
              <button
                type="button"
                onClick={() => setLibraryView('bin')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                  libraryView === 'bin' ? 'bg-rose-500 text-white' : 'bg-white/10 text-white'
                }`}
              >
                Recycle Bin ({trashedScans.length})
              </button>
              <div className="relative flex-1 min-w-[160px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="Search scans or OCR text..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/15 text-xs text-white"
                />
              </div>
            </div>

            {/* Folders Strip */}
            {libraryView === 'active' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {folders.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSelectedFolder(f)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      selectedFolder === f ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    <Folder size={11} />
                    <span>{f}</span>
                  </button>
                ))}
                <div className="flex items-center gap-1 ml-auto">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="New folder..."
                    className="w-28 px-2 py-1 rounded-lg bg-slate-900 border border-white/15 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newFolderName.trim()) return;
                      ScanLibraryService.addFolder(newFolderName.trim());
                      setSelectedFolder(newFolderName.trim());
                      setNewFolderName('');
                      refreshLibrary();
                      onToast('Folder created');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black flex items-center gap-1"
                  >
                    <FolderPlus size={12} />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            )}

            {displayedLibrary.length === 0 ? (
              <div className="rounded-2xl bg-slate-900 border border-white/10 p-6 text-center text-xs text-slate-400">
                {libraryView === 'bin' ? 'Recycle Bin is empty.' : 'No saved scans in this folder yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {displayedLibrary.map((item) => {
                  const isBin = Boolean(item.deletedAt);
                  return (
                    <div
                      key={item.id}
                      className="bg-slate-900 border border-white/15 rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div className="relative h-36 bg-black">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">
                            Document
                          </div>
                        )}
                        {!isBin && (
                          <button
                            type="button"
                            onClick={() => {
                              ScanLibraryService.toggleFavorite(item.id);
                              refreshLibrary();
                            }}
                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center"
                            aria-label="Toggle favorite"
                          >
                            <Star
                              size={14}
                              fill={item.favorite ? '#fbbf24' : 'none'}
                              className={item.favorite ? 'text-amber-400' : 'text-white'}
                            />
                          </button>
                        )}
                      </div>
                      <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                        <div>
                          {renamingScanId === item.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="flex-1 px-2 py-1 rounded bg-slate-800 border border-white/20 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  ScanLibraryService.renameItem(item.id, renameDraft);
                                  setRenamingScanId(null);
                                  refreshLibrary();
                                }}
                                className="px-2 py-1 rounded bg-emerald-500 text-slate-950 text-[11px] font-black"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <h5 className="text-xs font-black truncate">{item.title}</h5>
                          )}
                          <p className="text-[10px] text-slate-400 tabular-nums">
                            {item.pages.length}p · {item.folderName}
                          </p>
                          {item.attachedErpTarget && (
                            <p className="text-[10px] text-emerald-400 font-bold truncate">
                              Attached: {item.attachedErpTarget}
                            </p>
                          )}
                        </div>

                        {isBin ? (
                          <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() => {
                                ScanLibraryService.restoreItem(item.id);
                                refreshLibrary();
                                onToast(`Restored "${item.title}"`);
                              }}
                              className="flex-1 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black"
                            >
                              Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmPermanentDeleteId(item.id)}
                              className="flex-1 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-black"
                            >
                              Delete Forever
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                            <button
                              type="button"
                              onClick={() => {
                                const first = item.pages[0];
                                if (first) {
                                  onSetScanSourceDataUrl(first.originalDataUrl || first.dataUrl);
                                  onSetScannedResultUrl(first.dataUrl);
                                  onSetBatchPages(
                                    item.pages.map((p) => ({
                                      id: p.id,
                                      rawUrl: p.originalDataUrl || p.dataUrl,
                                      enhancedUrl: p.dataUrl,
                                      ocrText: p.ocrText,
                                      rotationDeg: p.rotationDeg,
                                    }))
                                  );
                                  onSetOcrText(item.ocrText || '');
                                  setDocTitle(item.title);
                                  setActiveTab('enhance');
                                  onToast(`Loaded "${item.title}" into Studio`);
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-black"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingScanId(item.id);
                                setRenameDraft(item.title);
                              }}
                              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] font-bold"
                              title="Rename"
                            >
                              <Edit3 size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                ScanLibraryService.duplicateItem(item.id);
                                refreshLibrary();
                                onToast('Duplicated scan');
                              }}
                              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] font-bold"
                              title="Duplicate"
                            >
                              <Copy size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (item.pdfDataUrl) {
                                  saveFileToGpsChambaiFolder(
                                    `${item.title}.pdf`,
                                    item.pdfDataUrl,
                                    'application/pdf',
                                    'GPS Chambai Kohat/PDF',
                                    'Camera Scanner'
                                  );
                                  onToast(`Saved "${item.title}.pdf"`);
                                } else if (item.pages[0]?.dataUrl) {
                                  const b = generatePdfBlobFromImageDataUrl(item.pages[0].dataUrl, 'portrait');
                                  saveFileToGpsChambaiFolder(
                                    `${item.title}.pdf`,
                                    b,
                                    'application/pdf',
                                    'GPS Chambai Kohat/PDF',
                                    'Camera Scanner'
                                  );
                                  onToast(`Saved "${item.title}.pdf"`);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-white/10 text-[11px] font-bold"
                              title="Download PDF"
                            >
                              <Download size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                ScanLibraryService.softDeleteItem(item.id);
                                refreshLibrary();
                                onToast('Moved to Recycle Bin');
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600/80 text-white text-[11px] font-bold ml-auto"
                              title="Move to Recycle Bin"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Explicit ERP Attachment Confirmation Modal */}
      {confirmErpModal && (
        <div className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-white/20 rounded-3xl max-w-sm w-full p-5 space-y-3">
            <h4 className="text-sm font-black text-emerald-400">Confirm Record Attachment</h4>
            <p className="text-xs text-slate-200 leading-relaxed">
              Attach <span className="font-black text-white">{docTitle}</span> ({resolvedQueuePages().length} page PDF) to{' '}
              <span className="font-black text-amber-300">{erpTargetDescription}</span>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmErpModal(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAttachToErp()}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
              >
                Confirm Attach
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Permanent Delete Confirmation Modal */}
      {confirmPermanentDeleteId && (
        <div className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-3xl max-w-sm w-full p-5 space-y-3">
            <h4 className="text-sm font-black text-rose-400">Delete Scan Permanently?</h4>
            <p className="text-xs text-slate-200">
              This will permanently remove the scan from your device library and cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmPermanentDeleteId(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  ScanLibraryService.permanentDeleteItem(confirmPermanentDeleteId);
                  setConfirmPermanentDeleteId(null);
                  refreshLibrary();
                  onToast('Permanently deleted scan');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
