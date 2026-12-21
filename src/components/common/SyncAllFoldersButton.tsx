import React, { useState } from 'react';
import { FolderSync, CheckCircle2, AlertTriangle, Loader2, X, HardDrive } from 'lucide-react';
import {
  SyncAllProgress,
  SyncAllResult,
  syncAllModulesToPhoneStorage,
} from '../../services/syncAllFoldersService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface SyncAllFoldersButtonProps {
  lang: 'en' | 'ur';
  compact?: boolean;
  className?: string;
}

export const SyncAllFoldersButton: React.FC<SyncAllFoldersButtonProps> = ({
  lang,
  compact = true,
  className = '',
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<SyncAllProgress | null>(null);
  const [result, setResult] = useState<SyncAllResult | null>(null);

  useOverlayBackHandler(
    modalOpen && !isRunning,
    () => setModalOpen(false),
    'sync_all_folders_modal'
  );

  const handleStartSync = async () => {
    if (isRunning) return;
    setModalOpen(true);
    setIsRunning(true);
    setResult(null);
    setProgress({
      percent: 4,
      currentFolder: 'Preparing...',
      foldersDone: 0,
      totalFolders: 35,
      filesWritten: 0,
      message:
        lang === 'ur'
          ? 'تمام ماڈیولز کے فولڈر اور ڈیٹا تیار ہو رہے ہیں...'
          : 'Preparing all module folders and data...',
    });

    try {
      const res = await syncAllModulesToPhoneStorage((p) => {
        setProgress(p);
      });
      setResult(res);
    } catch (err) {
      setResult({
        ok: false,
        mode: 'android_phone_storage',
        rootPath: 'Download/GPS Chambai Kohat/',
        foldersCreated: 0,
        filesExported: 0,
        errors: [err instanceof Error ? err.message : String(err)],
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="sync-all-folders-btn"
        onClick={handleStartSync}
        disabled={isRunning}
        title={
          lang === 'ur'
            ? 'تمام ماڈیولز کے فولڈر بنا کر تمام ڈیٹا Download/GPS Chambai Kohat/ میں ایکسپورٹ کریں'
            : 'Sync All Folder (all Data & all Folder) -> Download/GPS Chambai Kohat/'
        }
        className={`inline-flex items-center gap-1.5 rounded-lg font-extrabold tracking-tight transition-all active:scale-95 cursor-pointer border shrink-0 ${
          compact
            ? 'px-2 py-1 text-[10px] bg-emerald-600/95 hover:bg-emerald-500 text-white border-emerald-400/50 shadow-2xs'
            : 'px-3 py-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500 shadow-sm'
        } ${isRunning ? 'opacity-70 cursor-wait' : ''} ${className}`}
      >
        {isRunning ? (
          <Loader2 size={compact ? 11 : 13} className="animate-spin shrink-0" />
        ) : (
          <FolderSync size={compact ? 11 : 13} strokeWidth={2.5} className="shrink-0" />
        )}
        <span className="truncate">
          {lang === 'ur'
            ? 'Sync All Folder (تمام ڈیٹا)'
            : 'Sync All Folder'}
        </span>
      </button>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[9990] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Sync All Folder Progress"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-700 to-teal-700 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <HardDrive size={16} className="shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">
                    Sync All Folder (all Data &amp; all Folder)
                  </div>
                  <div className="text-[10px] text-emerald-100 truncate">
                    Download/GPS Chambai Kohat/
                  </div>
                </div>
              </div>
              {!isRunning && (
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="p-4 space-y-3">
              {isRunning && progress && (
                <>
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span className="truncate pr-2">{progress.currentFolder}</span>
                    <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-200"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {progress.message}
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 rounded-lg px-2.5 py-1.5 border border-slate-200 dark:border-slate-700">
                    <span>Folders: {progress.foldersDone} / {progress.totalFolders}</span>
                    <span>Files: {progress.filesWritten}</span>
                  </div>
                </>
              )}

              {!isRunning && result && (
                <>
                  <div
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                      result.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    {result.ok ? (
                      <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 min-w-0">
                      <div className="font-black">
                        {result.ok
                          ? lang === 'ur'
                            ? 'تمام ماڈیولز کے فولڈر اور ڈیٹا کامیابی سے ایکسپورٹ ہو گئے!'
                            : 'All Module Folders & Data Synced Successfully!'
                          : lang === 'ur'
                          ? 'سنک مکمل نہیں ہو سکا'
                          : 'Sync Completed With Issues'}
                      </div>
                      <div className="text-[11px] opacity-90 break-all">
                        Path: {result.rootPath}
                      </div>
                      <div className="text-[11px] font-bold">
                        {result.foldersCreated} folders · {result.filesExported} files exported
                      </div>
                      {result.errors.length > 0 && (
                        <div className="text-[10px] opacity-80">
                          {result.errors.length} item(s) could not be written directly.
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                    >
                      {lang === 'ur' ? 'بند کریں' : 'Done'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
