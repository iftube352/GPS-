import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  FileText,
  Film,
  Loader2,
  Maximize2,
  Music,
  Printer,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { StorageFolderService, FileAvailabilityStatus } from '../../services/storageFolderService';
import { dataUrlToUint8Array, getFileExtension } from '../../services/universalFileService';
import {
  ParsedDocxResult,
  ParsedSheet,
  parseCsvToRows,
  parseDocxBytes,
  parseLegacyDocBytes,
  parseRtfToPlainText,
  parseXlsxBytes,
} from '../../services/documentParserService';
import { printHtmlDocument, shareDocumentOrFile, triggerDirectDownload } from '../../services/printAndFileService';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

export interface PreviewableFilePayload {
  id?: string;
  title: string;
  fileName?: string;
  mimeType?: string;
  sizeLabel?: string;
  dataUrl?: string;
  storageFileId?: string;
  category?: string;
  refNo?: string;
  date?: string;
  remarks?: string;
  sourceModule?: string;
  availabilityStatus?: FileAvailabilityStatus;
}

interface DocumentPreviewModalProps {
  file: PreviewableFilePayload;
  onClose: () => void;
  onRemovedStale?: (id?: string) => void;
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob | null {
  try {
    if (!dataUrl.startsWith('data:')) return null;
    const bytes = dataUrlToUint8Array(dataUrl);
    const mimeMatch = /^data:([^;,]+)/i.exec(dataUrl);
    return new Blob([bytes.slice().buffer], { type: mimeMatch ? mimeMatch[1] : fallbackMime });
  } catch {
    return null;
  }
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  file,
  onClose,
}) => {
  useOverlayBackHandler(true, onClose, 'document_preview');
  const [resolvedDataUrl, setResolvedDataUrl] = useState<string>(file.dataUrl || '');
  const [loadingRaw, setLoadingRaw] = useState<boolean>(
    () => !file.dataUrl && Boolean(file.storageFileId)
  );
  const [blobUrl, setBlobUrl] = useState<string>('');

  // Parsed rich document states
  const [docxData, setDocxData] = useState<ParsedDocxResult | null>(null);
  const [sheets, setSheets] = useState<ParsedSheet[] | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [plainText, setPlainText] = useState<string | null>(null);
  const [parseNote, setParseNote] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  // Image zoom state
  const [imgZoomMode, setImgZoomMode] = useState<'fit-width' | 'manual'>('fit-width');
  const [imgZoomPct, setImgZoomPct] = useState(100);

  const effectiveName = file.fileName || file.title || 'document';
  const ext = getFileExtension(effectiveName);
  const mime = (file.mimeType || '').toLowerCase();

  const isPdf = ext === 'pdf' || mime.includes('pdf') || resolvedDataUrl.startsWith('data:application/pdf');
  const isImage =
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext) ||
    mime.startsWith('image/') ||
    resolvedDataUrl.startsWith('data:image/');
  const isVideo =
    ['mp4', 'webm', 'mov', 'mkv'].includes(ext) ||
    mime.startsWith('video/') ||
    resolvedDataUrl.startsWith('data:video/');
  const isAudio =
    ['mp3', 'wav', 'ogg', 'm4a'].includes(ext) ||
    mime.startsWith('audio/') ||
    resolvedDataUrl.startsWith('data:audio/');
  const isDocx = ext === 'docx' || mime.includes('wordprocessingml');
  const isDoc = ext === 'doc' || mime === 'application/msword';
  const isXlsx = ext === 'xlsx' || mime.includes('spreadsheetml');
  const isCsv = ext === 'csv' || mime.includes('csv');
  const isXls = ext === 'xls' || mime === 'application/vnd.ms-excel';
  const isRtf = ext === 'rtf' || mime.includes('rtf');
  const isText = ['txt', 'json', 'md', 'log', 'xml'].includes(ext) || mime.startsWith('text/plain') || mime === 'application/json';

  // Fetch from IndexedDB if only storageFileId was passed
  useEffect(() => {
    let active = true;
    if (file.dataUrl && file.dataUrl.length > 5) {
      setResolvedDataUrl(file.dataUrl);
      setLoadingRaw(false);
      return;
    }
    if (file.storageFileId) {
      setLoadingRaw(true);
      StorageFolderService.getFileDataUrl(file.storageFileId)
        .then((loaded) => {
          if (!active) return;
          if (loaded) setResolvedDataUrl(loaded);
        })
        .finally(() => {
          if (active) setLoadingRaw(false);
        });
    } else {
      setLoadingRaw(false);
    }
    return () => {
      active = false;
    };
  }, [file]);

  // Create Blob URL for media/download and parse office/text formats cleanly offline
  useEffect(() => {
    setDocxData(null);
    setSheets(null);
    setPlainText(null);
    setParseNote(null);
    setParseError(null);
    setActiveSheetIdx(0);

    if (!resolvedDataUrl || resolvedDataUrl.length <= 5) {
      setBlobUrl('');
      return;
    }

    const blob = dataUrlToBlob(resolvedDataUrl, file.mimeType || 'application/octet-stream');
    let objectUrl = '';
    if (blob) {
      objectUrl = URL.createObjectURL(blob);
      setBlobUrl(objectUrl);
    } else {
      setBlobUrl(resolvedDataUrl);
    }

    if (isPdf || isImage || isVideo || isAudio) {
      return () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    }

    let cancelled = false;
    const decodeOfficeFile = async () => {
      setParsing(true);
      try {
        const bytes = dataUrlToUint8Array(resolvedDataUrl);
        if (isDocx) {
          const parsed = await parseDocxBytes(bytes);
          if (!cancelled) setDocxData(parsed);
        } else if (isXlsx) {
          const parsedSheets = await parseXlsxBytes(bytes);
          if (!cancelled) {
            if (parsedSheets.length === 0) {
              setParseError('No readable worksheets were found inside this Excel workbook.');
            } else {
              setSheets(parsedSheets);
            }
          }
        } else if (isCsv) {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          const rows = parseCsvToRows(text);
          if (!cancelled) setSheets([{ name: 'CSV Sheet', rows }]);
        } else if (isRtf) {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          if (!cancelled) setPlainText(parseRtfToPlainText(text));
        } else if (isDoc) {
          const res = parseLegacyDocBytes(bytes);
          if (!cancelled) {
            if (res.format === 'binary_unsupported') {
              setParseNote(res.note || 'Legacy binary .doc preview is limited.');
            } else {
              setPlainText(res.text);
              if (res.note) setParseNote(res.note);
            }
          }
        } else if (isXls) {
          // Check if saved HTML/CSV/XML disguised as .xls
          const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          const trimmed = text.trimStart();
          if (trimmed.startsWith('<html') || trimmed.startsWith('<table')) {
            setParseNote('HTML-formatted Excel (.xls) detected — showing extracted text.');
            setPlainText(text.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, '\n').trim());
          } else if (!trimmed.includes('\u0000') && (trimmed.includes(',') || trimmed.includes('\t'))) {
            setSheets([{ name: 'Sheet 1', rows: parseCsvToRows(text) }]);
          } else {
            setParseNote('Legacy binary Excel (.xls) cannot be rendered natively offline without conversion to .xlsx or .csv. Use Download to open externally.');
          }
        } else if (isText) {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
          if (!cancelled) setPlainText(text);
        } else {
          // Safe fallback for general text-like unknown files
          const headSample = bytes.subarray(0, Math.min(bytes.length, 512));
          const hasBinaryNull = headSample.some((b) => b === 0);
          if (!hasBinaryNull) {
            const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
            if (!cancelled) {
              setPlainText(text);
              setParseNote(`Showing UTF-8 text preview for .${(ext || 'file').toUpperCase()}.`);
            }
          } else if (!cancelled) {
            setParseNote(
              `Binary .${(ext || 'FILE').toUpperCase()} file is ready in storage. Use Download / Open Externally to launch in your phone's native app.`
            );
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setParseError(err?.message || `Unable to preview .${(ext || 'file').toUpperCase()} file.`);
        }
      } finally {
        if (!cancelled) setParsing(false);
      }
    };

    decodeOfficeFile();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [resolvedDataUrl, ext, mime, isPdf, isImage, isVideo, isAudio, isDocx, isXlsx, isCsv, isRtf, isDoc, isXls, isText]);

  const handleDownload = () => {
    const dlName = file.fileName || `${file.title}.${ext || 'pdf'}`;
    if (resolvedDataUrl && resolvedDataUrl.length > 5) {
      triggerDirectDownload(dlName, resolvedDataUrl);
    }
  };

  const handleShare = async () => {
    await shareDocumentOrFile({
      title: file.title,
      text: `${file.title}${file.remarks ? ` — ${file.remarks}` : ''}`,
      fileName: file.fileName,
      dataUrl: resolvedDataUrl,
      mimeType: file.mimeType,
    });
  };

  const handlePrint = () => {
    if (isImage && resolvedDataUrl) {
      printHtmlDocument(file.title, `<img src="${resolvedDataUrl}" style="max-width:100%;height:auto;" />`);
      return;
    }
    if (plainText) {
      const esc = plainText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      printHtmlDocument(file.title, `<pre style="white-space:pre-wrap;font-size:12px;">${esc}</pre>`);
      return;
    }
    if (docxData) {
      const esc = docxData.plainText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      printHtmlDocument(file.title, `<pre style="white-space:pre-wrap;font-size:12px;">${esc}</pre>`);
      return;
    }
    if (sheets && sheets[activeSheetIdx]) {
      const sh = sheets[activeSheetIdx];
      const rowsHtml = sh.rows
        .map(
          (r) =>
            `<tr>${r
              .map((c) => `<td>${String(c).replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`)
              .join('')}</tr>`
        )
        .join('');
      printHtmlDocument(`${file.title} - ${sh.name}`, `<table><tbody>${rowsHtml}</tbody></table>`);
      return;
    }
    printHtmlDocument(
      file.title,
      `<p><strong>File:</strong> ${effectiveName}</p>${file.remarks ? `<p>${file.remarks}</p>` : ''}`
    );
  };

  const currentBadge = ext ? ext.toUpperCase() : isPdf ? 'PDF' : 'FILE';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col text-white animate-fade-in">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 sm:px-4 py-3 bg-slate-950 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-[10px] font-black shrink-0">
            {currentBadge}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white truncate">{file.title}</h3>
            <p className="text-[11px] text-slate-400 truncate">
              {effectiveName}
              {file.sizeLabel ? ` • ${file.sizeLabel}` : ''}
              {file.refNo ? ` • ${file.refNo}` : ''}
              {file.date ? ` • ${file.date}` : ''}
            </p>
          </div>
        </div>

        {/* Non-red Download / Share / Print buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrint}
            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Printer size={14} />
            <span className="hidden sm:inline">Print</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Share2 size={14} />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!resolvedDataUrl}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
          >
            <Download size={14} />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            aria-label="Close Preview"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Revoked/Missing warning if applicable */}
      {file.availabilityStatus && file.availabilityStatus !== 'available' && (
        <div className="bg-amber-500/20 border-b border-amber-400/40 px-4 py-2 text-xs font-bold text-amber-200 flex items-center gap-2 shrink-0">
          <AlertTriangle size={15} className="text-amber-300 shrink-0" />
          <span>
            {file.availabilityStatus === 'folder_revoked'
              ? 'Linked phone storage folder permission was revoked. Reconnect your GPS Chambai Kohat folder to re-verify sync.'
              : 'External file copy could not be verified on disk.'}
          </span>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {loadingRaw ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 size={32} className="animate-spin text-indigo-400" />
            <span className="text-xs font-bold">Loading document from storage...</span>
          </div>
        ) : !resolvedDataUrl || resolvedDataUrl.length <= 5 ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl p-6 text-center space-y-3 shadow-2xl">
              <FileText size={32} className="mx-auto text-indigo-600" />
              <h4 className="text-base font-black">{file.title}</h4>
              {file.remarks && (
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {file.remarks}
                </p>
              )}
              <p className="text-xs font-semibold text-slate-500">
                This office record has metadata only (no binary file attachment was attached).
              </p>
            </div>
          </div>
        ) : isPdf ? (
          <PdfCanvasViewer
            sourceDataUrlOrUrl={resolvedDataUrl}
            title={file.title}
            initialMode="scroll"
          />
        ) : isImage ? (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-end gap-1.5 px-3 py-2 bg-slate-900 border-b border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setImgZoomMode('fit-width')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                  imgZoomMode === 'fit-width' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-white'
                }`}
              >
                <Maximize2 size={13} />
                <span>Fit Width</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setImgZoomMode('manual');
                  setImgZoomPct((z) => Math.max(40, z - 20));
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomOut size={15} />
              </button>
              <span className="text-[11px] font-mono min-w-[40px] text-center tabular-nums">
                {imgZoomMode === 'fit-width' ? 'Fit' : `${imgZoomPct}%`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setImgZoomMode('manual');
                  setImgZoomPct((z) => Math.min(250, z + 20));
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomIn size={15} />
              </button>
            </div>
            <div
              className={`flex-1 p-4 overflow-y-auto flex items-center justify-center bg-slate-950 ${
                imgZoomMode === 'fit-width' ? 'overflow-x-hidden' : 'overflow-x-auto'
              }`}
            >
              <img
                src={blobUrl || resolvedDataUrl}
                alt={file.title}
                style={imgZoomMode === 'manual' ? { width: `${imgZoomPct}%`, maxWidth: 'none' } : undefined}
                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
              />
            </div>
          </div>
        ) : isVideo ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 bg-black">
            <video
              src={blobUrl || resolvedDataUrl}
              controls
              playsInline
              className="w-full max-w-4xl max-h-[78vh] rounded-2xl shadow-2xl bg-black"
            />
            <div className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
              <Film size={14} />
              <span>{effectiveName}</span>
            </div>
          </div>
        ) : isAudio ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-2xl">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-600/20 text-indigo-300 flex items-center justify-center">
                <Music size={30} />
              </div>
              <div>
                <h4 className="text-base font-black text-white">{file.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5">{effectiveName}</p>
              </div>
              <audio src={blobUrl || resolvedDataUrl} controls className="w-full" />
            </div>
          </div>
        ) : parsing ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 size={30} className="animate-spin text-indigo-400" />
            <span className="text-xs font-bold">Parsing {currentBadge} document offline...</span>
          </div>
        ) : parseError ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl p-6 text-center space-y-3">
              <AlertTriangle size={28} className="mx-auto text-amber-600" />
              <h4 className="text-base font-black">Could Not Render {currentBadge}</h4>
              <p className="text-xs text-slate-600">{parseError}</p>
              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
              >
                Download Original File
              </button>
            </div>
          </div>
        ) : sheets ? (
          <div className="flex-1 flex flex-col min-h-0 bg-white text-slate-900">
            {sheets.length > 1 && (
              <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 border-b border-slate-300 overflow-x-auto shrink-0">
                <FileSpreadsheet size={15} className="text-emerald-700 shrink-0" />
                {sheets.map((sh, idx) => (
                  <button
                    key={sh.name + idx}
                    type="button"
                    onClick={() => setActiveSheetIdx(idx)}
                    className={`px-3 py-1 rounded-lg text-xs font-black shrink-0 cursor-pointer ${
                      idx === activeSheetIdx
                        ? 'bg-emerald-700 text-white'
                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {sh.name} ({sh.rows.length})
                  </button>
                ))}
              </div>
            )}
            <div className="flex-1 overflow-auto p-3">
              {sheets[activeSheetIdx]?.rows.length === 0 ? (
                <div className="text-center py-12 text-xs font-bold text-slate-500">
                  Worksheet is empty.
                </div>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <tbody>
                    {sheets[activeSheetIdx].rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={rIdx === 0 ? 'bg-emerald-50 font-black text-emerald-950' : 'even:bg-slate-50'}
                      >
                        <td className="border border-slate-300 px-2 py-1.5 text-[10px] font-bold text-slate-400 bg-slate-100 text-center w-10">
                          {rIdx + 1}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="border border-slate-300 px-2.5 py-1.5 whitespace-pre-wrap break-words min-w-[70px] max-w-[260px]"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : docxData ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100">
            <div className="max-w-3xl mx-auto bg-white text-slate-900 rounded-2xl shadow-lg border border-slate-200 p-5 sm:p-8 space-y-3">
              {docxData.blocks.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No readable text found inside this .docx file.</p>
              ) : (
                docxData.blocks.map((blk, idx) =>
                  blk.type === 'heading' ? (
                    <h4 key={idx} className="text-base font-black text-slate-900 pt-2">
                      {blk.text}
                    </h4>
                  ) : blk.type === 'table' && blk.rows ? (
                    <div key={idx} className="overflow-x-auto my-2">
                      <table className="w-full border-collapse text-xs">
                        <tbody>
                          {blk.rows.map((r, ri) => (
                            <tr key={ri} className={ri === 0 ? 'bg-slate-100 font-bold' : ''}>
                              {r.map((c, ci) => (
                                <td key={ci} className="border border-slate-300 px-2.5 py-1.5 whitespace-pre-wrap">
                                  {c}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p key={idx} className="text-xs sm:text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                      {blk.text}
                    </p>
                  )
                )
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-100">
            <div className="max-w-3xl mx-auto bg-white text-slate-900 rounded-2xl shadow-lg border border-slate-200 p-5 sm:p-6 space-y-3">
              {parseNote && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                  {parseNote}
                </div>
              )}
              {plainText ? (
                <pre
                  dir="auto"
                  className="whitespace-pre-wrap break-words text-xs sm:text-sm font-sans leading-relaxed text-slate-800"
                >
                  {plainText}
                </pre>
              ) : (
                <div className="text-center py-6 space-y-3">
                  <FileText size={32} className="mx-auto text-indigo-600" />
                  <p className="text-xs text-slate-600 font-semibold">
                    {effectiveName} ({file.sizeLabel || currentBadge})
                  </p>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer"
                  >
                    Download / Open Externally
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
