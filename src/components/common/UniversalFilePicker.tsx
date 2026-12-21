import React, { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Type,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FolderOpen,
} from 'lucide-react';
import {
  CATEGORY_EXTENSIONS,
  DuplicateResolution,
  getAcceptStringForCategory,
  getFileExtension,
  ImportedPhoneFileResult,
  importFileFromPhoneStorage,
  pickFilesFromNativeAndroidSaf,
  SupportedFileCategory,
  UniversalFileService,
} from '../../services/universalFileService';
import { StoredFileEntry } from '../../services/storageFolderService';

export interface UniversalFilePickerProps {
  /** Allowed file category preset */
  category?: SupportedFileCategory;
  /** Allow multi-file selection */
  multiple?: boolean;
  /** Target subfolder under GPS CHAMBAI/ (auto-inferred from file type if omitted) */
  targetFolder?: string;
  /** Source module name recorded in file metadata */
  moduleName: string;
  /** Optional custom label (defaults to "Upload From Phone Storage") */
  buttonLabel?: string;
  /** Compact button style for inline headers / toolbars */
  compact?: boolean;
  /** Additional CSS class on trigger button */
  className?: string;
  /** Show inline preview/filter panel instead of just a button */
  showFilterBar?: boolean;
  /** Called after one or more files finish importing */
  onImported?: (results: ImportedPhoneFileResult[]) => void;
  /** Language */
  lang?: 'en' | 'ur';
}

const FILTER_CHIPS: { id: SupportedFileCategory; label: string; exts: string }[] = [
  { id: 'all', label: 'All Supported', exts: 'PDF, DOCX, TXT, JPG, PNG, XLSX, CSV, TTF, OTF, MP4, MP3' },
  { id: 'images', label: 'Images', exts: 'JPG, JPEG, PNG, WEBP' },
  { id: 'pdf', label: 'PDF', exts: 'PDF' },
  { id: 'documents', label: 'Documents', exts: 'TXT, DOC, DOCX, PDF, CSV' },
  { id: 'excel', label: 'Excel / CSV', exts: 'XLSX, XLS, CSV' },
  { id: 'video', label: 'Videos', exts: 'MP4' },
  { id: 'audio', label: 'Audio', exts: 'MP3' },
  { id: 'fonts', label: 'Fonts', exts: 'TTF, OTF, WOFF, WOFF2' },
];

export const UniversalFilePicker: React.FC<UniversalFilePickerProps> = ({
  category = 'all',
  multiple = true,
  targetFolder,
  moduleName,
  buttonLabel,
  compact = false,
  className = '',
  showFilterBar = false,
  onImported,
  lang = 'en',
}) => {
  const [activeCategory, setActiveCategory] = useState<SupportedFileCategory>(category);
  const [isImporting, setIsImporting] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [currentFileName, setCurrentFileName] = useState('');
  const [recentResults, setRecentResults] = useState<ImportedPhoneFileResult[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Duplicate conflict dialog state
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    existingFile: StoredFileEntry;
    incomingName: string;
    resolve: (decision: DuplicateResolution) => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const askDuplicateDecision = (
    existingFile: StoredFileEntry,
    incomingName: string
  ): Promise<DuplicateResolution> => {
    return new Promise((resolve) => {
      setDuplicatePrompt({ existingFile, incomingName, resolve });
    });
  };

  const processSelectedFiles = async (files: File[]) => {
    if (!files || files.length === 0) return;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsImporting(true);
    setProgressPercent(5);
    setStatusMessage(null);

    const results: ImportedPhoneFileResult[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        if (controller.signal.aborted) break;
        const file = files[i];
        setCurrentFileName(`${file.name} (${i + 1}/${files.length})`);

        const res = await importFileFromPhoneStorage(file, {
          category: activeCategory,
          targetFolder,
          moduleName,
          abortSignal: controller.signal,
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / files.length) * 100);
            setProgressPercent(overall);
          },
          onDuplicate: askDuplicateDecision,
        });
        results.push(res);
      }

      setRecentResults(results);
      const okCount = results.filter((r) => r.ok).length;
      const failList = results.filter((r) => !r.ok && !r.cancelled);
      const cancelCount = results.filter((r) => r.cancelled).length;

      if (okCount > 0 && failList.length === 0) {
        const dest = results.find((r) => r.ok)?.folderPath || 'GPS CHAMBAI';
        setStatusMessage({
          type: 'success',
          text: `Imported ${okCount} file(s) from phone storage into Internal Storage/${dest}/. Original phone file left unchanged.`,
        });
      } else if (failList.length > 0) {
        setStatusMessage({
          type: 'error',
          text: `${failList[0].errorMessage || 'Import failed.'}${
            okCount > 0 ? ` (${okCount} other file(s) imported)` : ''
          }`,
        });
      } else if (cancelCount > 0) {
        setStatusMessage({
          type: 'info',
          text: 'File import cancelled. No files were overwritten.',
        });
      }

      if (onImported && results.length > 0) {
        onImported(results);
      }
    } finally {
      setIsImporting(false);
      setProgressPercent(0);
      setCurrentFileName('');
      abortControllerRef.current = null;
    }
  };

  const handleTriggerClick = async () => {
    if (isImporting) return;
    // Prefer native Android ACTION_OPEN_DOCUMENT SAF bridge when available
    const nativeFiles = await pickFilesFromNativeAndroidSaf(activeCategory, multiple);
    if (nativeFiles !== null) {
      if (nativeFiles.length === 0) {
        setStatusMessage({ type: 'info', text: 'File selection cancelled.' });
        return;
      }
      await processSelectedFiles(nativeFiles);
      return;
    }

    // Standard system file picker (Android WebView WebChromeClient -> ACTION_OPEN_DOCUMENT, or OS file dialog)
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (picked.length === 0) return;
    await processSelectedFiles(picked);
  };

  const handleCancelImport = () => {
    abortControllerRef.current?.abort();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const renderIconForExt = (fileName: string) => {
    const ext = getFileExtension(fileName);
    if (ext === 'ttf') return <Type size={16} className="text-purple-600" />;
    if (['jpg', 'jpeg', 'png'].includes(ext)) return <ImageIcon size={16} className="text-emerald-600" />;
    if (ext === 'mp4') return <Video size={16} className="text-rose-600" />;
    if (ext === 'mp3') return <Music size={16} className="text-amber-600" />;
    if (ext === 'xlsx') return <FileSpreadsheet size={16} className="text-green-700" />;
    return <FileText size={16} className="text-blue-600" />;
  };

  const acceptAttr = getAcceptStringForCategory(activeCategory);
  const allowedExtsLabel = (CATEGORY_EXTENSIONS[activeCategory] || CATEGORY_EXTENSIONS.all)
    .map((e) => `.${e.toUpperCase()}`)
    .join(', ');

  const displayLabel =
    buttonLabel ||
    (lang === 'ur' ? 'فون اسٹوریج سے اپلوڈ کریں' : 'Upload From Phone Storage');

  return (
    <div className="inline-flex flex-col gap-2 max-w-full">
      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={acceptAttr}
        onChange={handleFileInputChange}
        className="hidden"
        data-testid="universal-phone-file-input"
      />

      {showFilterBar && (
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setActiveCategory(chip.id)}
              title={chip.exts}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${
                activeCategory === chip.id
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleTriggerClick}
          disabled={isImporting}
          data-testid="upload-from-phone-storage-btn"
          title={`Upload From Phone Storage (${allowedExtsLabel})`}
          className={
            className ||
            `inline-flex items-center justify-center gap-1.5 rounded-xl font-black transition-all active:scale-95 cursor-pointer shadow-xs ${
              compact
                ? 'px-3 py-1.5 text-[11px] bg-blue-600 hover:bg-blue-500 text-white'
                : 'px-4 py-2.5 text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white'
            } disabled:opacity-60`
          }
        >
          {isImporting ? (
            <Loader2 size={compact ? 13 : 15} className="animate-spin shrink-0" />
          ) : (
            <Upload size={compact ? 13 : 15} className="shrink-0" />
          )}
          <span className={lang === 'ur' ? 'font-urdu text-xs' : ''}>
            {isImporting ? `Importing ${progressPercent}%...` : displayLabel}
          </span>
        </button>

        {isImporting && (
          <button
            type="button"
            onClick={handleCancelImport}
            className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
          >
            <X size={13} />
            <span>Cancel</span>
          </button>
        )}
      </div>

      {/* Live Progress Bar */}
      {isImporting && (
        <div className="w-full max-w-md bg-slate-100 dark:bg-slate-800 rounded-xl p-2 border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 dark:text-slate-200 mb-1">
            <span className="truncate">{currentFileName}</span>
            <span>{progressPercent}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Status Notification */}
      {statusMessage && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-start justify-between gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
              : statusMessage.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200'
              : 'bg-slate-100 border-slate-300 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
          }`}
        >
          <div className="flex items-start gap-1.5 min-w-0">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : statusMessage.type === 'error' ? (
              <AlertTriangle size={14} className="text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <FolderOpen size={14} className="text-slate-500 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-500 hover:text-slate-800 shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Imported Preview Strip */}
      {showFilterBar && recentResults.some((r) => r.ok) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {recentResults
            .filter((r) => r.ok && r.entry)
            .slice(0, 4)
            .map((r) => {
              const ext = getFileExtension(r.savedFileName);
              return (
                <div
                  key={r.entry!.id}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center gap-2"
                >
                  {['jpg', 'jpeg', 'png'].includes(ext) && r.dataUrl ? (
                    <img
                      src={r.dataUrl}
                      alt={r.savedFileName}
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {renderIconForExt(r.savedFileName)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-black text-slate-800 dark:text-slate-100 truncate">
                      {r.savedFileName}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {formatSize(r.sizeBytes)} • {r.folderPath}
                    </div>
                    {ext === 'mp3' && r.dataUrl && (
                      <audio controls src={r.dataUrl} className="w-full h-6 mt-1" />
                    )}
                    {ext === 'mp4' && r.dataUrl && (
                      <video controls src={r.dataUrl} className="w-full max-h-24 mt-1 rounded" />
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* Duplicate File Detection Modal */}
      {duplicatePrompt && (
        <div className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle size={18} />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Duplicate File Detected
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  &ldquo;{duplicatePrompt.incomingName}&rdquo; already exists in{' '}
                  <span className="font-bold">{duplicatePrompt.existingFile.folderPath}</span>.
                  Choose how to proceed without accidental data loss:
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const res = duplicatePrompt.resolve;
                  setDuplicatePrompt(null);
                  res('rename');
                }}
                className="px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
              >
                Keep Both
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = duplicatePrompt.resolve;
                  setDuplicatePrompt(null);
                  res('replace');
                }}
                className="px-2.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = duplicatePrompt.resolve;
                  setDuplicatePrompt(null);
                  res('cancel');
                }}
                className="px-2.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { UniversalFileService };
