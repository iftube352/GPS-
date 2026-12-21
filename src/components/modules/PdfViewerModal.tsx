import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  BookOpen,
  Printer,
  FileText,
  Loader2,
} from 'lucide-react';
import { BookguideItem } from '../../types';
import { printHtmlDocument, saveFileToGpsChambaiFolder } from '../../services/printAndFileService';
import { StorageFolderService } from '../../services/storageFolderService';
import { StorageService } from '../../services/storage';
import { PdfCanvasViewer } from '../common/PdfCanvasViewer';
import { DocumentPreviewModal } from '../common/DocumentPreviewModal';
import { getFileExtension } from '../../services/universalFileService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface PdfViewerModalProps {
  item: BookguideItem;
  onClose: () => void;
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({ item, onClose }) => {
  const [resolvedDataUrl, setResolvedDataUrl] = useState<string>(
    () => item.fileUrl || item.pdfDataUrl || ''
  );
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(
    () => !item.fileUrl && !item.pdfDataUrl && Boolean(item.storageFileId)
  );
  const [detectedPages, setDetectedPages] = useState<number>(item.pages || 1);

  useEffect(() => {
    let active = true;
    setDetectedPages(item.pages || 1);
    const direct = item.fileUrl || item.pdfDataUrl || '';
    if (direct && direct.length > 5) {
      setResolvedDataUrl(direct);
      setIsLoadingFile(false);
      return;
    }
    if (item.storageFileId) {
      setIsLoadingFile(true);
      StorageFolderService.getFileDataUrl(item.storageFileId)
        .then((loaded) => {
          if (!active) return;
          if (loaded) setResolvedDataUrl(loaded);
        })
        .finally(() => {
          if (active) setIsLoadingFile(false);
        });
    } else {
      setIsLoadingFile(false);
    }
    return () => {
      active = false;
    };
  }, [item]);

  const lowerFileName = (item.pdfFileName || item.title || '').toLowerCase();
  const ext = getFileExtension(item.pdfFileName || item.title || '');
  const isPdfFile =
    resolvedDataUrl.startsWith('data:application/pdf') ||
    resolvedDataUrl.startsWith('data:application/x-pdf') ||
    item.mimeType === 'application/pdf' ||
    lowerFileName.endsWith('.pdf') ||
    ext === 'pdf';
  const hasUploadedData = Boolean(resolvedDataUrl && resolvedDataUrl.length > 5);
  const delegatingToDocumentPreview = !isLoadingFile && hasUploadedData && !isPdfFile;
  useOverlayBackHandler(!delegatingToDocumentPreview, onClose, 'pdf_viewer');

  // For uploaded non-PDF files (DOCX, DOC, RTF, XLSX, CSV, TXT, Images, Audio, Video),
  // delegate to our full offline DocumentPreviewModal so every format opens seamlessly inside the app.
  if (delegatingToDocumentPreview) {
    return (
      <DocumentPreviewModal
        file={{
          id: item.id,
          title: item.title,
          fileName: item.pdfFileName || item.title,
          mimeType: item.mimeType,
          sizeLabel: item.fileSize,
          dataUrl: resolvedDataUrl,
          storageFileId: item.storageFileId,
          category: item.type === 'guide' ? 'Teacher Guide' : 'Textbook',
          date: item.uploadedAt || item.dateAdded,
          remarks: item.description,
          sourceModule: 'Books & Guides',
        }}
        onClose={onClose}
      />
    );
  }

  const handlePagesLoaded = (numPages: number) => {
    setDetectedPages(numPages);
    if (numPages > 0 && item.pages !== numPages) {
      try {
        StorageService.saveBook({
          ...item,
          pages: numPages,
        });
      } catch {
        // ignore persistence warning
      }
    }
  };

  const handlePrintPdfBook = () => {
    printHtmlDocument(
      `${item.title} (${item.className || ''})`,
      `
        <div class="badge">${item.type === 'guide' ? 'TEACHER GUIDE' : 'TEXTBOOK'} • ${item.className || '-'}</div>
        <h2 style="font-size:20px;font-weight:900;margin:6px 0;">${item.title}</h2>
        <table>
          <tbody>
            <tr><th>Name</th><td><strong>${item.title}</strong></td></tr>
            <tr><th>Class</th><td>${item.className || '-'}</td></tr>
            ${item.subject ? `<tr><th>Subject</th><td>${item.subject}</td></tr>` : ''}
            ${item.language ? `<tr><th>Language</th><td>${item.language}</td></tr>` : ''}
            <tr><th>Pages</th><td>${detectedPages}</td></tr>
            <tr><th>File Name</th><td>${item.pdfFileName || '-'}</td></tr>
            <tr><th>File Size</th><td>${item.fileSize || '-'}</td></tr>
            ${item.description ? `<tr><th>Description</th><td>${item.description}</td></tr>` : ''}
          </tbody>
        </table>
      `
    );
  };

  const handleDownloadBook = () => {
    const safeBase = item.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Book';
    const fileName = item.pdfFileName || `${safeBase}.pdf`;
    if (hasUploadedData) {
      saveFileToGpsChambaiFolder(
        fileName,
        resolvedDataUrl,
        item.mimeType || 'application/pdf',
        item.type === 'guide' ? 'GPS Chambai Kohat/Guides' : 'GPS Chambai Kohat/Books',
        'Books & Guides'
      );
    } else {
      saveFileToGpsChambaiFolder(
        `${safeBase}.txt`,
        [
          'GPS CHAMBAI KOHAT',
          `Name: ${item.title}`,
          `Class: ${item.className || '-'}`,
          item.subject ? `Subject: ${item.subject}` : '',
          item.language ? `Language: ${item.language}` : '',
          item.description ? `Description: ${item.description}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        'text/plain;charset=utf-8',
        item.type === 'guide' ? 'GPS Chambai Kohat/Guides' : 'GPS Chambai Kohat/Books',
        'Books & Guides'
      );
    }
  };

  return (
    <div
      data-testid="books-pdf-reader-modal"
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-fade-in"
    >
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between px-3.5 sm:px-4 py-3 bg-slate-950 border-b border-slate-800 gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 shadow-sm"
            style={{ backgroundColor: item.coverColor || '#059669' }}
          >
            {item.type === 'guide' ? 'GD' : 'BK'}
          </div>
          <div className="min-w-0">
            <h3 className="font-black text-sm truncate leading-tight">{item.title}</h3>
            <p className="text-[11px] text-slate-400 truncate">
              {item.className || item.classId}
              {item.subject && item.subject !== item.title ? ` · ${item.subject}` : ''}
              {item.language ? ` · ${item.language}` : ''}
              {detectedPages > 0 ? ` · ${detectedPages} page${detectedPages === 1 ? '' : 's'}` : ''}
              {item.fileSize ? ` · ${item.fileSize}` : ''}
            </p>
          </div>
        </div>

        <div className="gps-btn-toolbar shrink-0">
          <button
            type="button"
            onClick={handlePrintPdfBook}
            className="gps-btn gps-btn-sm bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            title="Print Details"
          >
            <Printer size={14} />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBook}
            className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
            aria-label="Download to Phone Storage"
            title="Download to Phone Storage"
          >
            <Download size={14} />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="gps-btn-icon bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            aria-label="Close Preview"
            title="Close"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex flex-col">
        {isLoadingFile ? (
          <div className="my-auto flex flex-col items-center gap-3 text-slate-300">
            <Loader2 size={32} className="animate-spin text-emerald-400" />
            <span className="text-xs font-bold">Loading document preview...</span>
          </div>
        ) : hasUploadedData && isPdfFile ? (
          <PdfCanvasViewer
            sourceDataUrlOrUrl={resolvedDataUrl}
            title={item.title}
            initialMode="flip"
            onNumPagesLoaded={handlePagesLoaded}
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex items-start justify-center">
            <div className="w-full max-w-2xl bg-white text-slate-800 rounded-2xl shadow-2xl p-5 sm:p-6 border border-slate-200 space-y-5">
              <div className="border-b-2 border-emerald-700 pb-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                    {item.type === 'guide' ? 'Teacher Guide' : 'Textbook'} • {item.className || '-'}
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-500 font-semibold mt-0.5">
                    {[item.subject, item.language, item.uploadedAt || item.dateAdded]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0"
                  style={{ backgroundColor: item.coverColor || '#059669' }}
                >
                  <BookOpen size={24} />
                </div>
              </div>

              <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5">
                  <div className="font-black text-slate-900 flex items-center gap-1.5">
                    <FileText size={14} className="text-emerald-700" />
                    <span>Book Overview</span>
                  </div>
                  <p>
                    {item.description ||
                      `Study material for ${item.className || 'Primary Class'} — ${item.title}. Upload a PDF, Word, Excel, RTF, TXT, or Image file on this entry to read it offline inside the built-in viewer.`}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                <span>Govt. Primary School Chambai Kohat</span>
                <span>{detectedPages} page{detectedPages === 1 ? '' : 's'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
