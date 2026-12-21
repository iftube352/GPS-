import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  FileArchive,
  FilePlus2,
  FileText,
  FolderCheck,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  RefreshCw,
  RotateCw,
  Scissors,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  combineIdCardFrontBackToA4,
  loadImageElement,
} from '../../../services/scannerImageEngine';
import {
  PdfOrientationPreset,
  PdfPageSizePreset,
  PdfQualityPreset,
  buildScansZipBlob,
  createMultiPagePdfBytes,
  getPdfPageCount,
  mergePdfByteArrays,
  splitOrExtractPdfPages,
  uint8ArrayToDataUrl,
} from '../../../services/pdfStudioService';
import { buildOcrDocxBlob, buildOcrTextBlob } from '../../../services/ocrAndTtsService';
import {
  ScanCategory,
  ScanLibraryService,
} from '../../../services/scanLibraryService';
import {
  DualScanSaveResult,
  saveDualDestinationScanFile,
  saveFileToGpsChambaiFolder,
  shareDocumentOrFile,
} from '../../../services/printAndFileService';
import { StorageFolderService } from '../../../services/storageFolderService';
import { StorageService } from '../../../services/storage';
import { DocumentPreviewModal, PreviewableFilePayload } from '../../common/DocumentPreviewModal';
import { MyScanErpTargetCategory, MyScanWorkingPage } from './myScanTypes';
import { DateFormatter } from '../../../utils/dateFormatter';

interface LastSavedScanArtifact {
  title: string;
  fileName: string;
  content: Blob | string;
  mimeType: string;
  subFolder: string;
  scanDocId?: string;
  documentType: string;
  pageCount: number;
  description?: string;
}

interface MyScanPdfAndExportPanelProps {
  pages: MyScanWorkingPage[];
  defaultTitle: string;
  defaultFolder: string;
  defaultCategory: ScanCategory;
  existingDocId?: string;
  onUpdatePages: (nextPages: MyScanWorkingPage[]) => void;
  onOpenPageInEditor: (pageIndex: number) => void;
  onSaveComplete: (savedDocId: string) => void;
  onBackToCamera: () => void;
  onOpenOfficeFiles?: () => void;
}

async function convertDataUrlToPngBlob(dataUrl: string): Promise<Blob> {
  const img = await loadImageElement(dataUrl);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
  }
  return await new Promise((resolve) => {
    c.toBlob(
      (b) => resolve(b || new Blob([], { type: 'image/png' })),
      'image/png'
    );
  });
}

function parsePageRangeInput(rangeStr: string, totalPages: number): number[] {
  const result: number[] = [];
  const parts = rangeStr
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((x) => x.trim());
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(totalPages, parseInt(bStr, 10) || totalPages);
      for (let i = a; i <= b; i++) {
        if (!result.includes(i - 1)) result.push(i - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages && !result.includes(p - 1)) {
        result.push(p - 1);
      }
    }
  }
  return result;
}

export const MyScanPdfAndExportPanel: React.FC<MyScanPdfAndExportPanelProps> = ({
  pages,
  defaultTitle,
  defaultFolder,
  defaultCategory,
  existingDocId,
  onUpdatePages,
  onOpenPageInEditor,
  onSaveComplete,
  onBackToCamera,
  onOpenOfficeFiles,
}) => {
  const mergeInputRef = useRef<HTMLInputElement | null>(null);
  const splitInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(
    defaultTitle || `Scan_${DateFormatter.todayFormatted()}`
  );
  const [folders, setFolders] = useState<string[]>(() => ScanLibraryService.getFolders());
  const [folderName, setFolderName] = useState(defaultFolder || 'All Scans');
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);

  const [category, setCategory] = useState<ScanCategory>(defaultCategory || 'document');
  const [pageSize, setPageSize] = useState<PdfPageSizePreset>('a4');
  const [orientation, setOrientation] = useState<PdfOrientationPreset>('auto');
  const [quality, setQuality] = useState<PdfQualityPreset>('medium');
  const [marginPt, setMarginPt] = useState<number>(18);
  const [headerNote, setHeaderNote] = useState('');
  const [password, setPassword] = useState('');
  const [addPageNumbers, setAddPageNumbers] = useState(true);
  const [includeOcrLayer, setIncludeOcrLayer] = useState(true);
  const [selectedOnly, setSelectedOnly] = useState(false);

  const [busyMsg, setBusyMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string>('');
  const [pdfByteSize, setPdfByteSize] = useState<number>(0);

  // Dual-save confirmation & preview states
  const [lastSavedArtifact, setLastSavedArtifact] = useState<LastSavedScanArtifact | null>(null);
  const [dualSaveModalResult, setDualSaveModalResult] = useState<DualScanSaveResult | null>(null);
  const [dualSaveBusy, setDualSaveBusy] = useState(false);
  const [previewDocPayload, setPreviewDocPayload] = useState<PreviewableFilePayload | null>(null);

  // Split External PDF state
  const [splitTargetPdfBytes, setSplitTargetPdfBytes] = useState<Uint8Array | null>(null);
  const [splitTargetName, setSplitTargetName] = useState('');
  const [splitTotalPages, setSplitTotalPages] = useState(0);
  const [splitRangeInput, setSplitRangeInput] = useState('1');

  // Optional School ERP Attachment state
  const [showErpAttach, setShowErpAttach] = useState(false);
  const [erpType, setErpType] = useState<MyScanErpTargetCategory>('official_letter');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [updateStudentPhoto, setUpdateStudentPhoto] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [erpRefNo, setErpRefNo] = useState(`GPSC/${new Date().getFullYear()}/SCAN`);
  const [confirmErpOpen, setConfirmErpOpen] = useState(false);

  const students = useMemo(() => StorageService.getStudents(), []);
  const staff = useMemo(() => StorageService.getStaff(), []);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const targetPages = useMemo(() => {
    if (!selectedOnly) return pages;
    const sel = pages.filter((p) => p.selected !== false);
    return sel.length > 0 ? sel : pages;
  }, [pages, selectedOnly]);

  const combinedOcrText = useMemo(
    () =>
      targetPages
        .map((p, i) => (p.ocrText ? `[Page ${i + 1}]\n${p.ocrText}` : ''))
        .filter(Boolean)
        .join('\n\n'),
    [targetPages]
  );

  const generateCurrentPdfBytes = async (): Promise<Uint8Array> => {
    return await createMultiPagePdfBytes(
      targetPages.map((p) => ({
        id: p.id,
        imageDataUrl: p.processedDataUrl,
        rotationDeg: p.adjustments.rotationDeg,
        ocrText: p.ocrText,
        annotationText: p.annotationText,
      })),
      {
        title: title.trim() || 'GPS Chambai My Scan',
        pageSize,
        orientation,
        quality,
        marginPt,
        headerNote: headerNote.trim() || undefined,
        passwordNote: password.trim() || undefined,
        addPageNumbers,
        includeSearchableOcrLayer: includeOcrLayer,
      }
    );
  };

  const handleBuildPreviewPdf = async () => {
    if (targetPages.length === 0) return;
    setBusyMsg('Building PDF preview...');
    setFeedbackMsg('');
    try {
      const bytes = await generateCurrentPdfBytes();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/pdf' });
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const nextUrl = URL.createObjectURL(blob);
      setPdfPreviewUrl(nextUrl);
      setPdfByteSize(bytes.byteLength);
      setFeedbackMsg(
        `PDF ready (${targetPages.length} page${targetPages.length > 1 ? 's' : ''}, ${(
          bytes.byteLength / 1024
        ).toFixed(1)} KB${password.trim() ? ', Password Encrypted' : ''}).`
      );
    } catch (err) {
      setFeedbackMsg(`PDF error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const executeDualSaveAndShowModal = async (artifact: LastSavedScanArtifact, triggerBrowserDownloadFallback = false) => {
    const dualRes = await saveDualDestinationScanFile({
      fileName: artifact.fileName,
      content: artifact.content,
      mimeType: artifact.mimeType,
      subFolder: artifact.subFolder,
      scanDocId: artifact.scanDocId,
      documentType: artifact.documentType,
      pageCount: artifact.pageCount,
      description: artifact.description,
      triggerBrowserDownloadFallback,
    });
    setLastSavedArtifact(artifact);
    setDualSaveModalResult(dualRes);
    return dualRes;
  };

  const handleRetryDualSave = async (withDownloadFallback = false) => {
    if (!lastSavedArtifact) return;
    setDualSaveBusy(true);
    try {
      await executeDualSaveAndShowModal(lastSavedArtifact, withDownloadFallback);
    } finally {
      setDualSaveBusy(false);
    }
  };

  const handleAuthorizePhoneFolderAndRetry = async () => {
    if (!lastSavedArtifact) return;
    setDualSaveBusy(true);
    try {
      const auth = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
      if (auth.ok) {
        await executeDualSaveAndShowModal(lastSavedArtifact, false);
      } else {
        setFeedbackMsg(auth.message || 'Folder access was not granted by browser. Use Download Copy instead.');
      }
    } finally {
      setDualSaveBusy(false);
    }
  };

  const handleOpenSavedArtifactPreview = () => {
    if (!dualSaveModalResult || !lastSavedArtifact) return;
    setPreviewDocPayload({
      id: dualSaveModalResult.officeFiles.recordId,
      storageFileId: dualSaveModalResult.officeFiles.recordId,
      title: lastSavedArtifact.title || dualSaveModalResult.fileName,
      fileName: dualSaveModalResult.fileName,
      mimeType: lastSavedArtifact.mimeType,
      dataUrl: typeof lastSavedArtifact.content === 'string' ? lastSavedArtifact.content : undefined,
      category: 'My Scan',
      date: dualSaveModalResult.formattedTime,
      sourceModule: 'My Scan',
    });
  };

  const handleSaveToScanLibrary = async () => {
    if (pages.length === 0) return;
    setBusyMsg('Saving to Office Files & Phone Storage...');
    try {
      const pdfBytes = await generateCurrentPdfBytes();
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const pdfBlob = new Blob([copy.buffer], { type: 'application/pdf' });
      const pdfDataUrl =
        pdfBytes.byteLength <= 1_400_000
          ? uint8ArrayToDataUrl(pdfBytes, 'application/pdf')
          : undefined;
      const saved = ScanLibraryService.saveItem({
        id: existingDocId,
        title: title.trim() || 'Untitled Scan',
        category,
        folderName,
        tags: ['My Scan', category, password.trim() ? 'Encrypted' : 'PDF'].filter(Boolean),
        pages: pages.map((p) => ({
          id: p.id,
          dataUrl: p.processedDataUrl,
          originalDataUrl: p.originalDataUrl,
          filterId: p.filterId,
          ocrText: p.ocrText,
          rotationDeg: p.adjustments.rotationDeg,
        })),
        thumbnailUrl: pages[0].processedDataUrl,
        pdfDataUrl,
        ocrText: combinedOcrText || undefined,
        sizeBytes: pdfBytes.byteLength,
        favorite: false,
        deletedAt: null,
      });
      ScanLibraryService.clearUnfinishedSession();

      const baseName = (saved.title || 'MyScan_Document').replace(/[^a-zA-Z0-9._-]/g, '_');
      const dualRes = await executeDualSaveAndShowModal({
        title: saved.title,
        fileName: `${baseName}.pdf`,
        content: pdfBlob,
        mimeType: 'application/pdf',
        subFolder: 'My Scan/PDF',
        scanDocId: saved.id,
        documentType: category,
        pageCount: pages.length,
        description: `My Scan ${category} PDF (${pages.length} page${pages.length === 1 ? '' : 's'})`,
      });

      setFeedbackMsg(
        dualRes.officeFiles.ok && dualRes.phoneStorage.ok
          ? `Verified dual-save complete: "${dualRes.fileName}" saved in Office Files and Phone Storage.`
          : `Saved "${dualRes.fileName}" to Office Files (${dualRes.officeFiles.ok ? 'Verified' : 'Failed'}). Check Phone Storage status in the dialog.`
      );
      onSaveComplete(saved.id);
    } catch (err) {
      setFeedbackMsg(`Save error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleExportFormat = async (
    fmt: 'pdf' | 'jpg' | 'png' | 'docx' | 'txt' | 'zip'
  ) => {
    if (targetPages.length === 0) return;
    const baseName = (title.trim() || 'MyScan_Document').replace(/[^a-zA-Z0-9._-]/g, '_');
    setBusyMsg(`Dual-saving ${fmt.toUpperCase()}...`);
    try {
      if (fmt === 'pdf') {
        const bytes = await generateCurrentPdfBytes();
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const blob = new Blob([copy.buffer], { type: 'application/pdf' });
        await executeDualSaveAndShowModal({
          title: title.trim() || baseName,
          fileName: `${baseName}.pdf`,
          content: blob,
          mimeType: 'application/pdf',
          subFolder: 'My Scan/PDF',
          scanDocId: existingDocId,
          documentType: category,
          pageCount: targetPages.length,
          description: `My Scan PDF (${targetPages.length} page${targetPages.length === 1 ? '' : 's'})`,
        });
        setFeedbackMsg(`Dual-save processed for ${baseName}.pdf.`);
      } else if (fmt === 'jpg') {
        if (targetPages.length === 1) {
          await executeDualSaveAndShowModal({
            title: title.trim() || baseName,
            fileName: `${baseName}.jpg`,
            content: targetPages[0].processedDataUrl,
            mimeType: 'image/jpeg',
            subFolder: 'My Scan/Images',
            scanDocId: existingDocId,
            documentType: `${category}_image`,
            pageCount: 1,
            description: `My Scan JPEG Page (${category})`,
          });
          setFeedbackMsg(`Dual-save processed for ${baseName}.jpg.`);
        } else {
          const zip = await buildScansZipBlob(
            targetPages.map((p, idx) => ({
              fileName: `${baseName}_Page_${idx + 1}.jpg`,
              bytesOrDataUrl: p.processedDataUrl,
              mimeType: 'image/jpeg',
            }))
          );
          await executeDualSaveAndShowModal({
            title: title.trim() || baseName,
            fileName: `${baseName}_JPG_Pages.zip`,
            content: zip,
            mimeType: 'application/zip',
            subFolder: 'My Scan/Images',
            scanDocId: existingDocId,
            documentType: `${category}_images_zip`,
            pageCount: targetPages.length,
            description: `My Scan ${targetPages.length} JPG pages archive`,
          });
          setFeedbackMsg(`Dual-save processed for ${targetPages.length} JPG pages (${baseName}_JPG_Pages.zip).`);
        }
      } else if (fmt === 'png') {
        if (targetPages.length === 1) {
          const pngBlob = await convertDataUrlToPngBlob(targetPages[0].processedDataUrl);
          await executeDualSaveAndShowModal({
            title: title.trim() || baseName,
            fileName: `${baseName}.png`,
            content: pngBlob,
            mimeType: 'image/png',
            subFolder: 'My Scan/Images',
            scanDocId: existingDocId,
            documentType: `${category}_png`,
            pageCount: 1,
            description: `My Scan PNG Page (${category})`,
          });
          setFeedbackMsg(`Dual-save processed for ${baseName}.png.`);
        } else {
          const items = await Promise.all(
            targetPages.map(async (p, idx) => {
              const pngBlob = await convertDataUrlToPngBlob(p.processedDataUrl);
              const ab = await pngBlob.arrayBuffer();
              return {
                fileName: `${baseName}_Page_${idx + 1}.png`,
                bytesOrDataUrl: new Uint8Array(ab),
                mimeType: 'image/png',
              };
            })
          );
          const zip = await buildScansZipBlob(items);
          await executeDualSaveAndShowModal({
            title: title.trim() || baseName,
            fileName: `${baseName}_PNG_Pages.zip`,
            content: zip,
            mimeType: 'application/zip',
            subFolder: 'My Scan/Images',
            scanDocId: existingDocId,
            documentType: `${category}_png_zip`,
            pageCount: targetPages.length,
            description: `My Scan ${targetPages.length} PNG pages archive`,
          });
          setFeedbackMsg(`Dual-save processed for ${targetPages.length} PNG pages (${baseName}_PNG_Pages.zip).`);
        }
      } else if (fmt === 'docx') {
        const text =
          combinedOcrText ||
          `Document: ${title}\nTotal Pages: ${targetPages.length}\nNote: Run OCR Scanner first to populate full document text.`;
        const blob = await buildOcrDocxBlob(title || 'My Scan Document', text);
        await executeDualSaveAndShowModal({
          title: title.trim() || baseName,
          fileName: `${baseName}.docx`,
          content: blob,
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          subFolder: 'My Scan/DOCX',
          scanDocId: existingDocId,
          documentType: `${category}_docx`,
          pageCount: targetPages.length,
          description: `My Scan Word Document (${targetPages.length} page${targetPages.length === 1 ? '' : 's'})`,
        });
        setFeedbackMsg(`Dual-save processed for Word document ${baseName}.docx.`);
      } else if (fmt === 'txt') {
        const text =
          combinedOcrText ||
          `Document: ${title}\nTotal Pages: ${targetPages.length}\n(No OCR text extracted yet.)`;
        const blob = buildOcrTextBlob(text);
        await executeDualSaveAndShowModal({
          title: title.trim() || baseName,
          fileName: `${baseName}.txt`,
          content: blob,
          mimeType: 'text/plain;charset=utf-8',
          subFolder: 'My Scan/OCR Text',
          scanDocId: existingDocId,
          documentType: `${category}_ocr_text`,
          pageCount: targetPages.length,
          description: `My Scan OCR Text (${targetPages.length} page${targetPages.length === 1 ? '' : 's'})`,
        });
        setFeedbackMsg(`Dual-save processed for ${baseName}.txt.`);
      } else if (fmt === 'zip') {
        const pdfBytes = await generateCurrentPdfBytes();
        const items: Array<{
          fileName: string;
          bytesOrDataUrl: Uint8Array | string;
          mimeType?: string;
        }> = [
          { fileName: `${baseName}.pdf`, bytesOrDataUrl: pdfBytes, mimeType: 'application/pdf' },
          ...targetPages.map((p, idx) => ({
            fileName: `${baseName}_Page_${idx + 1}.jpg`,
            bytesOrDataUrl: p.processedDataUrl,
            mimeType: 'image/jpeg',
          })),
        ];
        if (combinedOcrText.trim()) {
          const enc = new TextEncoder().encode(combinedOcrText);
          items.push({
            fileName: `${baseName}_OCR.txt`,
            bytesOrDataUrl: enc,
            mimeType: 'text/plain;charset=utf-8',
          });
        }
        const zipBlob = await buildScansZipBlob(items);
        await executeDualSaveAndShowModal({
          title: title.trim() || baseName,
          fileName: `${baseName}_Bundle.zip`,
          content: zipBlob,
          mimeType: 'application/zip',
          subFolder: 'My Scan/Exports',
          scanDocId: existingDocId,
          documentType: `${category}_bundle_zip`,
          pageCount: targetPages.length,
          description: `My Scan ZIP bundle (${items.length} files)`,
        });
        setFeedbackMsg(`Dual-save processed for complete ZIP bundle (${items.length} files).`);
      }
    } catch (err) {
      setFeedbackMsg(`Export error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleSharePdf = async (channel: 'system' | 'whatsapp' | 'email') => {
    if (targetPages.length === 0) return;
    setBusyMsg('Preparing PDF to share...');
    try {
      const pdfBytes = await generateCurrentPdfBytes();
      const copy = new Uint8Array(pdfBytes.byteLength);
      copy.set(pdfBytes);
      const blob = new Blob([copy.buffer], { type: 'application/pdf' });
      const fileName = `${(title.trim() || 'MyScan').replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`;

      if (channel === 'system') {
        await shareDocumentOrFile({
          title: title || 'GPS Chambai My Scan',
          text: `Scanned PDF (${targetPages.length} pages) via GPS Chambai Kohat My Scan`,
          fileName,
          blob,
          mimeType: 'application/pdf',
        });
        setFeedbackMsg('Share sheet opened (works for Android Share / Bluetooth / Nearby Share).');
      } else if (channel === 'whatsapp') {
        const fileObj = new File([blob], fileName, { type: 'application/pdf' });
        if (
          typeof navigator !== 'undefined' &&
          'canShare' in navigator &&
          navigator.canShare?.({ files: [fileObj] })
        ) {
          await navigator.share({
            files: [fileObj],
            title: title || 'My Scan PDF',
            text: `GPS Chambai Kohat — ${title}`,
          });
        } else {
          await saveFileToGpsChambaiFolder(
            fileName,
            blob,
            'application/pdf',
            'MyScan_PDFs',
            'My Scan'
          );
          const msg = encodeURIComponent(
            `GPS Chambai Kohat — Scanned Document: ${title} (${targetPages.length} pages). Attach saved file: ${fileName}`
          );
          window.open(`https://wa.me/?text=${msg}`, '_blank', 'noopener,noreferrer');
          setFeedbackMsg(
            `Saved ${fileName} locally and opened WhatsApp (direct file share unavailable in this browser).`
          );
        }
      } else if (channel === 'email') {
        await saveFileToGpsChambaiFolder(
          fileName,
          blob,
          'application/pdf',
          'MyScan_PDFs',
          'My Scan'
        );
        const subject = encodeURIComponent(`GPS Chambai Scan: ${title}`);
        const body = encodeURIComponent(
          `Attached scanned document: ${title} (${targetPages.length} pages).\n\n${
            combinedOcrText ? `OCR Excerpt:\n${combinedOcrText.slice(0, 600)}` : ''
          }`
        );
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
        setFeedbackMsg(`Saved ${fileName} locally & opened email composer.`);
      }
    } catch (err) {
      setFeedbackMsg(`Share info: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleCombineIdCardA4 = async () => {
    if (pages.length < 2) return;
    setBusyMsg('Combining Front & Back ID Card on single A4 sheet...');
    try {
      const combinedUrl = await combineIdCardFrontBackToA4(
        pages[0].processedDataUrl,
        pages[1].processedDataUrl
      );
      const next: MyScanWorkingPage = {
        ...pages[0],
        id: `id_a4_${Date.now()}`,
        originalDataUrl: combinedUrl,
        processedDataUrl: combinedUrl,
        sideLabel: 'Combined Front+Back A4',
        selected: true,
      };
      onUpdatePages([next, ...pages.slice(2)]);
      setCategory('id_card');
      setFeedbackMsg('Combined Pages 1 & 2 into a crisp single A4 ID Card layout.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleMergeExternalPdfs = async (files: FileList) => {
    if (files.length < 2) {
      setFeedbackMsg('Select 2 or more PDF files to merge.');
      return;
    }
    setBusyMsg(`Merging ${files.length} PDF files...`);
    try {
      const buffers = await Promise.all(
        Array.from(files).map(async (f) => new Uint8Array(await f.arrayBuffer()))
      );
      const mergedBytes = await mergePdfByteArrays(buffers);
      const copy = new Uint8Array(mergedBytes.byteLength);
      copy.set(mergedBytes);
      const blob = new Blob([copy.buffer], { type: 'application/pdf' });
      const fileName = `Merged_${files.length}_PDFs_${Date.now()}.pdf`;
      await executeDualSaveAndShowModal({
        title: `Merged ${files.length} PDFs`,
        fileName,
        content: blob,
        mimeType: 'application/pdf',
        subFolder: 'My Scan/PDF',
        documentType: 'merged_pdf',
        pageCount: files.length,
        description: `Merged ${files.length} PDF files via My Scan`,
      });
      setFeedbackMsg(`Merged ${files.length} PDFs successfully and saved as ${fileName}.`);
    } catch (err) {
      setFeedbackMsg(`Merge failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleLoadPdfForSplit = async (file: File) => {
    setBusyMsg('Loading PDF for splitting...');
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const count = await getPdfPageCount(buf);
      setSplitTargetPdfBytes(buf);
      setSplitTargetName(file.name);
      setSplitTotalPages(count);
      setSplitRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');
    } catch (err) {
      setFeedbackMsg(`Could not open PDF: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleExecutePdfSplit = async () => {
    if (!splitTargetPdfBytes || splitTotalPages <= 0) return;
    const indices = parsePageRangeInput(splitRangeInput, splitTotalPages);
    if (indices.length === 0) {
      setFeedbackMsg(`Enter valid page numbers (1-${splitTotalPages}), e.g. 1-2 or 1,3.`);
      return;
    }
    setBusyMsg('Extracting selected PDF pages...');
    try {
      const outBytes = await splitOrExtractPdfPages(splitTargetPdfBytes, indices);
      const copy = new Uint8Array(outBytes.byteLength);
      copy.set(outBytes);
      const blob = new Blob([copy.buffer], { type: 'application/pdf' });
      const outName = `Split_${splitTargetName.replace(/\.pdf$/i, '')}_pages.pdf`;
      await executeDualSaveAndShowModal({
        title: outName,
        fileName: outName,
        content: blob,
        mimeType: 'application/pdf',
        subFolder: 'My Scan/PDF',
        documentType: 'split_pdf',
        pageCount: indices.length,
        description: `Extracted ${indices.length} page(s) from ${splitTargetName}`,
      });
      setFeedbackMsg(
        `Extracted ${indices.length} page(s) from ${splitTargetName} into ${outName}.`
      );
    } catch (err) {
      setFeedbackMsg(`Split failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const handleConfirmErpAttachment = async () => {
    if (targetPages.length === 0) return;
    setBusyMsg('Attaching scan to School ERP...');
    try {
      const pdfBytes = await generateCurrentPdfBytes();
      const fileDataUrl = uint8ArrayToDataUrl(pdfBytes, 'application/pdf');
      const today = DateFormatter.todayIso();

      let targetDescription = '';
      let officeCategory = 'Notification';
      let urduTitle = title;

      if (erpType === 'student_record') {
        const st = students.find((s) => s.id === selectedStudentId);
        if (!st) {
          setFeedbackMsg('Please select an existing Student record first.');
          setBusyMsg('');
          return;
        }
        officeCategory = 'Student Record';
        targetDescription = `Attached to Student: ${st.name} (Adm# ${st.admissionNo}, Class: ${
          st.className || st.classId
        })`;
        if (updateStudentPhoto) {
          StorageService.saveStudent({
            ...st,
            photoUrl: targetPages[0].processedDataUrl,
            avatarUrl: targetPages[0].processedDataUrl,
            photoUpdatedAt: new Date().toISOString(),
          });
        }
      } else if (erpType === 'staff_record') {
        const sf = staff.find((s) => s.id === selectedStaffId);
        if (!sf) {
          setFeedbackMsg('Please select an existing Teacher/Staff member first.');
          setBusyMsg('');
          return;
        }
        officeCategory = 'Staff Record';
        targetDescription = `Attached to Staff: ${sf.name} (${sf.designation})`;
      } else {
        const labelMap: Record<MyScanErpTargetCategory, string> = {
          student_record: 'Student Record',
          staff_record: 'Staff Record',
          attendance_doc: 'Attendance Document',
          exam_paper: 'Exam Paper',
          school_report: 'School Report',
          ptc_receipt: 'PTC Fund Receipt',
          official_letter: 'Official Letter / Register',
        };
        officeCategory = labelMap[erpType];
        targetDescription = `${labelMap[erpType]} scanned via My Scan`;
      }

      StorageService.addOfficeDoc({
        id: `doc_myscan_${Date.now()}`,
        title: title.trim() || 'My Scan Document',
        urduTitle,
        category: officeCategory,
        referenceNo: erpRefNo.trim() || `GPSC/${new Date().getFullYear()}`,
        refNo: erpRefNo.trim() || `GPSC/${new Date().getFullYear()}`,
        date: today,
        issuingAuthority: 'GPS Chambai Kohat (My Scan)',
        fileFormat: 'PDF',
        fileName: `${(title.trim() || 'MyScan').replace(/[^a-zA-Z0-9._-]/g, '_')}.pdf`,
        fileSize: `${(pdfBytes.byteLength / 1024).toFixed(1)} KB`,
        fileDataUrl,
        description: targetDescription,
        remarks: targetDescription,
        uploadedAt: new Date().toISOString(),
        status: 'Active',
      });

      if (existingDocId) {
        ScanLibraryService.attachToErpTarget(existingDocId, targetDescription);
      }

      setConfirmErpOpen(false);
      setFeedbackMsg(`Attached safely: ${targetDescription}`);
    } catch (err) {
      setFeedbackMsg(`ERP attach error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyMsg('');
    }
  };

  const movePage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onUpdatePages(copy);
  };

  return (
    <div className="flex flex-col w-full h-full min-h-[100dvh] bg-slate-950 text-white">
      {/* Hidden inputs for external PDF Merge & Split */}
      <input
        ref={mergeInputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleMergeExternalPdfs(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={splitInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadPdfForSplit(f);
          e.target.value = '';
        }}
      />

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

        <h2 className="text-sm font-black truncate">PDF Studio, Export & Share</h2>

        <button
          type="button"
          disabled={pages.length === 0 || Boolean(busyMsg)}
          onClick={() => void handleSaveToScanLibrary()}
          className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <Check size={16} />
          <span>Save & Dual-Export</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-5xl w-full mx-auto space-y-4">
        {feedbackMsg && (
          <div className="p-3 rounded-2xl bg-teal-950/70 border border-teal-600 text-xs text-teal-100 flex items-center gap-2 font-bold">
            <CheckCircle2 size={17} className="text-teal-400 shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}
        {busyMsg && (
          <div className="p-3 rounded-2xl bg-slate-900 border border-slate-700 text-xs text-amber-300 flex items-center gap-2 font-bold">
            <Loader2 size={16} className="animate-spin" />
            <span>{busyMsg}</span>
          </div>
        )}

        {/* SECTION 1: BATCH PAGE ORGANIZER */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-teal-300">
              <Layers size={16} />
              <span>Scanned Pages ({pages.length})</span>
            </div>
            <div className="flex items-center gap-2">
              {pages.length >= 2 && (
                <button
                  type="button"
                  onClick={() => void handleCombineIdCardA4()}
                  className="min-h-[38px] px-3 rounded-xl bg-cyan-900/70 hover:bg-cyan-800 border border-cyan-600 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard size={14} />
                  <span>Combine ID Front+Back A4</span>
                </button>
              )}
              <label className="flex items-center gap-1.5 text-xs font-bold bg-slate-800 px-3 py-1.5 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedOnly}
                  onChange={(e) => setSelectedOnly(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
                <span>Export Selected Only</span>
              </label>
            </div>
          </div>

          {pages.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No active batch pages captured yet. Go Back to Camera to capture or import pages, or
              use External PDF Merge / Split below.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pages.map((pg, idx) => (
                <div
                  key={pg.id}
                  className={`p-2.5 rounded-2xl border space-y-2 ${
                    pg.selected !== false
                      ? 'bg-slate-950 border-teal-700/70'
                      : 'bg-slate-950/50 border-slate-800 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-black cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pg.selected !== false}
                        onChange={(e) => {
                          onUpdatePages(
                            pages.map((item) =>
                              item.id === pg.id ? { ...item, selected: e.target.checked } : item
                            )
                          );
                        }}
                        className="w-4 h-4 accent-teal-500"
                      />
                      <span>Page {idx + 1}</span>
                      {pg.sideLabel && (
                        <span className="text-[10px] text-amber-300">({pg.sideLabel})</span>
                      )}
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => movePage(idx, -1)}
                        disabled={idx === 0}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePage(idx, 1)}
                        disabled={idx === pages.length - 1}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPageInEditor(idx)}
                        title="Edit Page"
                        className="w-8 h-8 rounded-lg bg-teal-900/70 hover:bg-teal-800 text-teal-200 flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePages(
                            pages.map((item) =>
                              item.id === pg.id
                                ? {
                                    ...item,
                                    adjustments: {
                                      ...item.adjustments,
                                      rotationDeg: (((item.adjustments.rotationDeg + 90) %
                                        360) as 0 | 90 | 180 | 270),
                                    },
                                  }
                                : item
                            )
                          )
                        }
                        title="Rotate PDF Page 90°"
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <RotateCw size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdatePages(pages.filter((item) => item.id !== pg.id))}
                        title="Remove Page"
                        className="w-8 h-8 rounded-lg bg-rose-950 hover:bg-rose-900 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <img
                    src={pg.processedDataUrl}
                    alt={`Page ${idx + 1}`}
                    style={{
                      transform: pg.adjustments.rotationDeg
                        ? `rotate(${pg.adjustments.rotationDeg}deg)`
                        : undefined,
                    }}
                    className="w-full h-36 object-contain bg-black rounded-xl"
                  />
                  <input
                    type="text"
                    value={pg.annotationText || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePages(
                        pages.map((item) =>
                          item.id === pg.id ? { ...item, annotationText: val } : item
                        )
                      );
                    }}
                    placeholder="Optional page note / watermark..."
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-[11px] text-white"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* SECTION 2: PDF CREATION SETTINGS & LIVE PREVIEW */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="text-xs font-black text-teal-300 flex items-center gap-2">
            <FileText size={16} />
            <span>PDF Studio Settings</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Document Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Library Folder
              </label>
              <div className="flex gap-1.5">
                <select
                  value={folderName}
                  onChange={(e) => setFolderName(e.target.value)}
                  className="flex-1 min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                >
                  {folders.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewFolderInput((s) => !s)}
                  className="w-11 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
                  title="New Folder"
                >
                  <FolderPlus size={16} />
                </button>
              </div>
              {showNewFolderInput && (
                <div className="flex gap-1.5 mt-1.5">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name..."
                    className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newFolderName.trim()) {
                        const updated = ScanLibraryService.addFolder(newFolderName);
                        setFolders(updated);
                        setFolderName(newFolderName.trim());
                        setNewFolderName('');
                        setShowNewFolderInput(false);
                      }
                    }}
                    className="px-3 rounded-lg bg-teal-600 text-xs font-black cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">Page Size</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value as PdfPageSizePreset)}
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
              >
                <option value="a4">A4 (Standard School)</option>
                <option value="a5">A5 (Booklet)</option>
                <option value="letter">US Letter</option>
                <option value="fit_image">Original Image Size</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Orientation
              </label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as PdfOrientationPreset)}
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
              >
                <option value="auto">Auto (Match Page)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                PDF Compression
              </label>
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value as PdfQualityPreset)}
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
              >
                <option value="high">High Resolution</option>
                <option value="medium">Balanced (Recommended)</option>
                <option value="compact">Compact Size</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Page Margins
              </label>
              <select
                value={marginPt}
                onChange={(e) => setMarginPt(Number(e.target.value))}
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
              >
                <option value={0}>Borderless (0 pt)</option>
                <option value={18}>Normal Margin (18 pt)</option>
                <option value={36}>Wide Margin (36 pt)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                <Lock size={12} className="text-amber-300" />
                <span>Optional Password Encrypt PDF</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank for open PDF"
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                Header Note (Optional)
              </label>
              <input
                type="text"
                value={headerNote}
                onChange={(e) => setHeaderNote(e.target.value)}
                placeholder="GPS Chambai Kohat..."
                className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addPageNumbers}
                  onChange={(e) => setAddPageNumbers(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
                <span>Include Page Numbers</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeOcrLayer}
                  onChange={(e) => setIncludeOcrLayer(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
                <span>Searchable OCR Layer</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              disabled={targetPages.length === 0 || Boolean(busyMsg)}
              onClick={() => void handleBuildPreviewPdf()}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={15} />
              <span>Generate Live PDF Preview</span>
            </button>
            {pdfByteSize > 0 && (
              <span className="text-xs font-bold text-slate-300">
                Built Size: {(pdfByteSize / 1024).toFixed(1)} KB
              </span>
            )}
          </div>

          {pdfPreviewUrl && (
            <div className="rounded-xl overflow-hidden border border-slate-700 bg-white">
              <iframe
                title="Live PDF Preview"
                src={pdfPreviewUrl}
                className="w-full h-72"
              />
            </div>
          )}
        </div>

        {/* SECTION 3: EXPORT FORMATS & SHARE */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="text-xs font-black text-amber-300 flex items-center gap-2">
            <Download size={16} />
            <span>Export to Device Storage & Share</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {[
              { id: 'pdf' as const, label: 'Export PDF', icon: <FileText size={16} /> },
              { id: 'jpg' as const, label: 'Export JPG', icon: <ImageIcon size={16} /> },
              { id: 'png' as const, label: 'Export PNG', icon: <ImageIcon size={16} /> },
              { id: 'docx' as const, label: 'Export DOCX', icon: <FileText size={16} /> },
              { id: 'txt' as const, label: 'Export TXT', icon: <FileText size={16} /> },
              { id: 'zip' as const, label: 'Export ZIP', icon: <FileArchive size={16} /> },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={targetPages.length === 0 || Boolean(busyMsg)}
                onClick={() => void handleExportFormat(btn.id)}
                className="min-h-[46px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="text-teal-300">{btn.icon}</span>
                <span>{btn.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={targetPages.length === 0 || Boolean(busyMsg)}
              onClick={() => void handleSharePdf('system')}
              className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={15} />
              <span>Share / Nearby / Bluetooth</span>
            </button>
            <button
              type="button"
              disabled={targetPages.length === 0 || Boolean(busyMsg)}
              onClick={() => void handleSharePdf('whatsapp')}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle size={15} />
              <span>Share via WhatsApp</span>
            </button>
            <button
              type="button"
              disabled={targetPages.length === 0 || Boolean(busyMsg)}
              onClick={() => void handleSharePdf('email')}
              className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Mail size={15} />
              <span>Share via Email</span>
            </button>
          </div>
        </div>

        {/* SECTION 4: MERGE & SPLIT EXTERNAL PDFs */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="text-xs font-black text-indigo-300 flex items-center gap-2">
            <Scissors size={16} />
            <span>External PDF Merge & Split Utilities</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => mergeInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <FilePlus2 size={15} />
              <span>Merge 2+ PDFs into One</span>
            </button>
            <button
              type="button"
              onClick={() => splitInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Scissors size={15} />
              <span>Load PDF to Split / Extract Pages</span>
            </button>
          </div>

          {splitTargetPdfBytes && (
            <div className="p-3 rounded-xl bg-slate-950 border border-indigo-700/70 flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold text-indigo-200">
                {splitTargetName} ({splitTotalPages} pages)
              </span>
              <input
                type="text"
                value={splitRangeInput}
                onChange={(e) => setSplitRangeInput(e.target.value)}
                placeholder="e.g. 1-2, 4"
                className="w-36 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void handleExecutePdfSplit()}
                className="min-h-[38px] px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-black cursor-pointer"
              >
                Extract Selected Pages
              </button>
            </div>
          )}
        </div>

        {/* SECTION 5: OPTIONAL SCHOOL ERP ATTACHMENTS (CONFIRMATION GATED) */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black text-emerald-300 flex items-center gap-2">
              <Building2 size={16} />
              <span>Optional School ERP Attachment</span>
            </div>
            <button
              type="button"
              onClick={() => setShowErpAttach((s) => !s)}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-black cursor-pointer"
            >
              {showErpAttach ? 'Hide ERP Attach' : 'Attach to School Record'}
            </button>
          </div>

          {showErpAttach && (
            <div className="space-y-3 pt-2 border-t border-slate-800">
              <p className="text-[11px] text-slate-300">
                Scans remain independent unless you explicitly confirm attaching below. Attaching
                to a student or teacher updates existing records without creating duplicates.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    School Module Target
                  </label>
                  <select
                    value={erpType}
                    onChange={(e) => setErpType(e.target.value as MyScanErpTargetCategory)}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                  >
                    <option value="official_letter">Official Letters & Registers</option>
                    <option value="student_record">Student Admission / ID / Photo</option>
                    <option value="staff_record">Teacher / Staff Records</option>
                    <option value="attendance_doc">Attendance Documents</option>
                    <option value="exam_paper">Exam Papers</option>
                    <option value="school_report">School Reports</option>
                    <option value="ptc_receipt">PTC Fund Receipts</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Reference No.
                  </label>
                  <input
                    type="text"
                    value={erpRefNo}
                    onChange={(e) => setErpRefNo(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
                  />
                </div>
              </div>

              {erpType === 'student_record' && (
                <div className="space-y-2">
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                  >
                    <option value="">-- Select Existing Student ({students.length}) --</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} (Adm# {st.admissionNo} · {st.className || st.classId})
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={updateStudentPhoto}
                      onChange={(e) => setUpdateStudentPhoto(e.target.checked)}
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span>Also update this student's profile photo from Page 1</span>
                  </label>
                </div>
              )}

              {erpType === 'staff_record' && (
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                >
                  <option value="">-- Select Existing Staff Member ({staff.length}) --</option>
                  {staff.map((sf) => (
                    <option key={sf.id} value={sf.id}>
                      {sf.name} ({sf.designation})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                disabled={targetPages.length === 0 || Boolean(busyMsg)}
                onClick={() => setConfirmErpOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-xs font-black cursor-pointer"
              >
                Attach Scan to Selected School Record
              </button>
            </div>
          )}
        </div>
      </div>

      {/* EXPLICIT ERP ATTACHMENT CONFIRMATION MODAL */}
      {confirmErpOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 space-y-4">
            <h3 className="text-base font-black text-white">Confirm School Record Attachment</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Confirm saving <strong>{title || 'this scan'}</strong> to{' '}
              <strong>Office Data / {erpType.replace('_', ' ')}</strong>
              {erpType === 'student_record' && updateStudentPhoto
                ? ' and replacing the selected student profile photo'
                : ''}
              ?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmErpOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmErpAttachment()}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-black cursor-pointer"
              >
                Confirm & Attach
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VERIFIED DUAL-SAVE STATUS CONFIRMATION MODAL */}
      {dualSaveModalResult && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FolderCheck size={20} className="text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white truncate">
                    Dual-Save Verification Report
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {dualSaveModalResult.fileName} · {lastSavedArtifact?.pageCount || pages.length} page(s) · {dualSaveModalResult.formattedTime}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDualSaveModalResult(null)}
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {/* Destination A: Office Files */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-white">
                    <Building2 size={15} className="text-teal-400" />
                    <span>Destination A: Office Files (In-App)</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-black ${
                      dualSaveModalResult.officeFiles.ok
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/70'
                        : 'bg-rose-950 text-rose-300 border border-rose-700/70'
                    }`}
                  >
                    {dualSaveModalResult.officeFiles.ok ? 'Saved & Verified' : 'Failed'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 break-all">
                  {dualSaveModalResult.officeFiles.ok
                    ? `IndexedDB readback verified inside ${dualSaveModalResult.folderPath}`
                    : dualSaveModalResult.officeFiles.error || 'Could not verify IndexedDB write.'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {onOpenOfficeFiles && dualSaveModalResult.officeFiles.ok && (
                    <button
                      type="button"
                      onClick={() => {
                        setDualSaveModalResult(null);
                        onOpenOfficeFiles();
                      }}
                      className="min-h-[36px] px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink size={13} />
                      <span>Open Office Files</span>
                    </button>
                  )}
                  {!dualSaveModalResult.officeFiles.ok && (
                    <button
                      type="button"
                      disabled={dualSaveBusy}
                      onClick={() => void handleRetryDualSave(false)}
                      className="min-h-[36px] px-3 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Retry Office Files</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Destination B: Phone Internal Storage */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-white">
                    <HardDrive size={15} className="text-amber-400" />
                    <span>Destination B: Phone Internal Storage</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-black ${
                      dualSaveModalResult.phoneStorage.ok
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/70'
                        : dualSaveModalResult.phoneStorage.needsAuthorization
                        ? 'bg-amber-950 text-amber-300 border border-amber-700/70'
                        : 'bg-rose-950 text-rose-300 border border-rose-700/70'
                    }`}
                  >
                    {dualSaveModalResult.phoneStorage.ok
                      ? 'Saved'
                      : dualSaveModalResult.phoneStorage.needsAuthorization
                      ? 'Folder Access Needed'
                      : 'Failed'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 break-all">
                  {dualSaveModalResult.phoneStorage.ok
                    ? `Written to: ${dualSaveModalResult.phoneStorage.pathOrMethod}`
                    : dualSaveModalResult.phoneStorage.error ||
                      `Target: ${dualSaveModalResult.phoneStorage.pathOrMethod}`}
                </p>
                {!dualSaveModalResult.phoneStorage.ok && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {dualSaveModalResult.phoneStorage.needsAuthorization && (
                      <button
                        type="button"
                        disabled={dualSaveBusy}
                        onClick={() => void handleAuthorizePhoneFolderAndRetry()}
                        className="min-h-[36px] px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
                      >
                        <FolderCheck size={13} />
                        <span>Authorize Phone Folder & Save</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={dualSaveBusy}
                      onClick={() => void handleRetryDualSave(true)}
                      className="min-h-[36px] px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Download Copy</span>
                    </button>
                    <button
                      type="button"
                      disabled={dualSaveBusy}
                      onClick={() => void handleRetryDualSave(false)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw size={13} />
                      <span>Retry</span>
                    </button>
                  </div>
                )}
              </div>

              {!dualSaveModalResult.phoneStorage.ok && (
                <div className="flex items-start gap-2 text-[11px] text-amber-300/90 bg-amber-950/30 border border-amber-800/50 rounded-xl px-3 py-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>
                    In browser/iframe mode without folder permission, direct disk writes require clicking Authorize Phone Folder or Download Copy. Inside the Android APK, files write automatically to Phone Storage.
                  </span>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleOpenSavedArtifactPreview}
                className="min-h-[40px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <FileText size={14} />
                <span>Open Document</span>
              </button>
              <button
                type="button"
                onClick={() => setDualSaveModalResult(null)}
                className="min-h-[40px] px-5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {previewDocPayload && (
        <DocumentPreviewModal
          file={previewDocPayload}
          onClose={() => setPreviewDocPayload(null)}
        />
      )}
    </div>
  );
};
