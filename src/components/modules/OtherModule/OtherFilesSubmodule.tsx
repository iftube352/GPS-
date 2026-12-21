import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderSync,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  FileAvailabilityStatus,
  PhoneStorageConnectionStatus,
  StorageFolderService,
  StoredFileRecord,
} from '../../../services/storageFolderService';
import { getFileExtension } from '../../../services/universalFileService';
import { shareDocumentOrFile, triggerDirectDownload } from '../../../services/printAndFileService';
import { UniversalFilePicker } from '../../common/UniversalFilePicker';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { DocumentPreviewModal, PreviewableFilePayload } from '../../common/DocumentPreviewModal';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';

interface OtherFilesSubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
  embeddedInOfficeData?: boolean;
}

type FileTypeGroupFilter = 'ALL' | 'MY_SCAN' | 'DOCS' | 'SHEETS' | 'PDF' | 'MEDIA';

function formatReadableBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const OtherFilesSubmodule: React.FC<OtherFilesSubmoduleProps> = ({
  onBack,
  lang,
  embeddedInOfficeData = false,
}) => {
  const [files, setFiles] = useState<StoredFileRecord[]>([]);
  const [phoneStatus, setPhoneStatus] = useState<PhoneStorageConnectionStatus>({
    isConnected: false,
    mode: 'indexeddb_sandbox',
    directoryName: 'GPS Chambai Kohat',
    displayPath: 'Internal Storage/GPS Chambai Kohat',
    subfoldersReady: false,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<FileTypeGroupFilter>('ALL');
  const [viewMode] = useViewMode('other_files', 'list');
  const [syncMessage, setSyncMessage] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [previewPayload, setPreviewPayload] = useState<PreviewableFilePayload | null>(null);
  const [renamingFile, setRenamingFile] = useState<StoredFileRecord | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteFile, setConfirmDeleteFile] = useState<StoredFileRecord | null>(null);
  const [editingTextFile, setEditingTextFile] = useState<StoredFileRecord | null>(null);
  const [editTextContent, setEditTextContent] = useState('');
  useOverlayBackHandler(Boolean(renamingFile), () => setRenamingFile(null), 'other_files_rename');
  useOverlayBackHandler(Boolean(confirmDeleteFile), () => setConfirmDeleteFile(null), 'other_files_delete');
  useOverlayBackHandler(Boolean(editingTextFile), () => setEditingTextFile(null), 'other_files_edit');

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3200);
  };

  const refreshFiles = async () => {
    const [allStored, status] = await Promise.all([
      StorageFolderService.getAllFiles(),
      StorageFolderService.getPhoneStorageConnectionStatus(),
    ]);
    const scoped = allStored.filter(
      (f) =>
        f.sourceModule === 'Other Module' ||
        f.sourceModule === 'Other Files' ||
        f.sourceModule === 'My Scan' ||
        f.moduleName === 'My Scan' ||
        (f.folderPath || '').toLowerCase().includes('/other files') ||
        (f.folderPath || '').toLowerCase().includes('/my scan')
    );
    setFiles(scoped);
    setPhoneStatus(status);
  };

  const handleSyncFolder = async (silent = false) => {
    setIsSyncing(true);
    try {
      const res = await StorageFolderService.reconcileWithAuthorizedFolder();
      if (!silent || res.removedIds.length > 0 || res.status === 'folder_revoked') {
        setSyncMessage(res.message);
      }
      await refreshFiles();
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    void handleSyncFolder(true);
    const onUpdated = (): void => {
      void refreshFiles();
    };
    window.addEventListener('gps-storage-updated', onUpdated);
    return () => {
      window.removeEventListener('gps-storage-updated', onUpdated);
    };
  }, []);

  const handleLinkFolder = async () => {
    const res = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
    setPhoneStatus(res.status);
    setSyncMessage(res.message);
    if (res.ok) {
      await handleSyncFolder(false);
    }
  };

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((f) => {
      const ext = getFileExtension(f.fileName);
      const isScan =
        f.sourceModule === 'My Scan' ||
        f.moduleName === 'My Scan' ||
        (f.folderPath || '').toLowerCase().includes('/my scan');
      if (groupFilter === 'MY_SCAN' && !isScan) return false;
      if (groupFilter === 'PDF' && ext !== 'pdf') return false;
      if (groupFilter === 'DOCS' && !['doc', 'docx', 'rtf', 'txt', 'md'].includes(ext)) return false;
      if (groupFilter === 'SHEETS' && !['xls', 'xlsx', 'csv'].includes(ext)) return false;
      if (
        groupFilter === 'MEDIA' &&
        !['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'mp3', 'wav', 'm4a'].includes(ext)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        f.fileName.toLowerCase().includes(q) ||
        ext.includes(q) ||
        (f.folderPath || '').toLowerCase().includes(q) ||
        (f.documentType || '').toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q)
      );
    });
  }, [files, searchQuery, groupFilter]);

  const handleOpenPreview = (entry: StoredFileRecord) => {
    setPreviewPayload({
      id: entry.id,
      title: entry.fileName,
      fileName: entry.fileName,
      mimeType: entry.mimeType,
      sizeLabel: formatReadableBytes(entry.sizeBytes),
      dataUrl: entry.dataUrl,
      storageFileId: entry.id,
      date: entry.createdAt?.split('T')[0],
      sourceModule: 'Other Module',
      availabilityStatus: entry.availabilityStatus,
    });
  };

  const handleDownload = async (entry: StoredFileRecord) => {
    const raw = entry.dataUrl || (await StorageFolderService.getFileDataUrl(entry.id));
    if (!raw) {
      showToast('File content is not available for download.');
      return;
    }
    triggerDirectDownload(entry.fileName, raw);
    showToast(`Downloaded ${entry.fileName}`);
  };

  const handleShare = async (entry: StoredFileRecord) => {
    const raw = entry.dataUrl || (await StorageFolderService.getFileDataUrl(entry.id));
    await shareDocumentOrFile({
      title: entry.fileName,
      text: `GPS Chambai Other Module File: ${entry.fileName}`,
      fileName: entry.fileName,
      dataUrl: raw || undefined,
      mimeType: entry.mimeType,
    });
  };

  const handleRenameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFile || !renameValue.trim()) return;
    await StorageFolderService.renameFile(renamingFile.id, renameValue.trim());
    setRenamingFile(null);
    await refreshFiles();
    showToast('File renamed');
  };

  const handleExecuteConfirmedDelete = async () => {
    if (!confirmDeleteFile) return;
    const name = confirmDeleteFile.fileName;
    await StorageFolderService.deleteFile(confirmDeleteFile.id);
    setConfirmDeleteFile(null);
    await refreshFiles();
    showToast(`Deleted ${name}`);
  };

  const isTextEditableExt = (fileName: string) => {
    const ext = getFileExtension(fileName);
    return ['txt', 'md', 'csv', 'json', 'html', 'htm', 'log'].includes(ext);
  };

  const handleOpenTextEditor = async (entry: StoredFileRecord) => {
    const raw = entry.dataUrl || (await StorageFolderService.getFileDataUrl(entry.id));
    let decoded = '';
    if (raw) {
      if (raw.startsWith('data:')) {
        try {
          const commaIdx = raw.indexOf(',');
          const b64 = commaIdx >= 0 ? raw.slice(commaIdx + 1) : '';
          decoded = raw.includes(';base64,')
            ? new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))
            : decodeURIComponent(b64);
        } catch {
          decoded = raw;
        }
      } else {
        decoded = raw;
      }
    }
    setEditingTextFile(entry);
    setEditTextContent(decoded);
  };

  const handleSaveEditedTextFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTextFile) return;
    await StorageFolderService.saveFileToFolder({
      folderPath: editingTextFile.folderPath || 'GPS Chambai Kohat/Other Files',
      fileName: editingTextFile.fileName,
      dataUrlOrContent: editTextContent,
      mimeType: editingTextFile.mimeType || 'text/plain',
      moduleName: 'Office Data',
      sourceModule: 'Other Module',
    });
    setEditingTextFile(null);
    await refreshFiles();
    showToast(`Saved edits to ${editingTextFile.fileName}`);
  };

  useModuleBottomActions(
    'other_files',
    embeddedInOfficeData
      ? []
      : [
          {
            id: 'back',
            label: 'Back',
            labelUr: 'واپس',
            icon: <ArrowLeft size={15} />,
            variant: 'neutral',
            onClick: onBack,
          },
          {
            id: 'sync_other_files',
            label: 'Sync Folder',
            labelUr: 'فولڈر سنک',
            icon: <FolderSync size={15} />,
            variant: 'info',
            onClick: () => void handleSyncFolder(false),
          },
        ],
    [lang, embeddedInOfficeData]
  );

  const hasRevoked = files.some((f) => f.availabilityStatus === 'folder_revoked');

  return (
    <div
      data-testid="other-files-submodule"
      className={embeddedInOfficeData ? 'space-y-4 pb-6 animate-fade-in' : 'p-3.5 space-y-4 pb-24 animate-fade-in'}
    >
      {statusToast && (
        <div className="fixed bottom-20 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl text-xs font-black shadow-xl">
          {statusToast}
        </div>
      )}

      {/* Header */}
      <div className="bg-gradient-to-r from-cyan-700 to-teal-800 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="min-w-0">
          <h2 className="text-lg font-black tracking-tight truncate">
            {lang === 'ur' ? 'آفس فائلیں اور مائی سکین (Other Files)' : 'Office Files & My Scan'}
          </h2>
          <p className="text-[11px] text-white/85 font-semibold">
            Unified Office Files for My Scan PDFs/Images/OCR &amp; DOC, DOCX, XLS, XLSX, CSV, Media
          </p>
        </div>

        <UniversalFilePicker
          category="all"
          targetFolder="Other Files"
          moduleName="Other Module"
          compact
          lang={lang}
          buttonLabel={lang === 'ur' ? 'فائل اپلوڈ کریں' : 'Upload Files'}
          onImported={(results) => {
            const ok = results.filter((r) => r.ok);
            if (ok.length > 0) {
              void refreshFiles();
              showToast(`Uploaded ${ok.length} file(s) to Other Files`);
            }
          }}
        />
      </div>

      {/* Sync + Search + Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {phoneStatus.isConnected && !hasRevoked ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : hasRevoked ? (
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            ) : (
              <FolderSync size={16} className="text-cyan-600 shrink-0" />
            )}
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
              {syncMessage || `${phoneStatus.displayPath}/Other Files · ${files.length} file(s)`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleSyncFolder(false)}
              disabled={isSyncing}
              className="gps-btn gps-btn-sm bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300"
            >
              <FolderSync size={14} className={isSyncing ? 'animate-spin' : ''} />
              <span>{isSyncing ? 'Syncing...' : 'Sync / Refresh'}</span>
            </button>
            {(!phoneStatus.isConnected || hasRevoked) && (
              <button
                type="button"
                onClick={handleLinkFolder}
                className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <span>{hasRevoked ? 'Reconnect Folder' : 'Link Folder'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search uploaded files by name or extension..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'MY_SCAN', label: 'My Scan Scans' },
              { id: 'DOCS', label: 'DOC/DOCX/RTF/TXT' },
              { id: 'SHEETS', label: 'XLSX/CSV' },
              { id: 'PDF', label: 'PDF' },
              { id: 'MEDIA', label: 'Images/Audio/Video' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setGroupFilter(chip.id)}
              className={`gps-btn gps-btn-sm ${
                groupFilter === chip.id
                  ? 'bg-cyan-700 text-white border-cyan-700'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* File List */}
      {filteredFiles.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-700 text-center space-y-2">
          <FileText size={32} className="mx-auto text-cyan-600" />
          <p className="text-sm font-black text-slate-800 dark:text-slate-100">
            No files in Other Files yet.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload any Word, Excel, CSV, RTF, TXT, PDF, Image, Audio, Video, or general file using the Upload button above.
          </p>
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2.5'}>
          {filteredFiles.map((entry) => {
            const ext = getFileExtension(entry.fileName).toUpperCase() || 'FILE';
            const avail: FileAvailabilityStatus = entry.availabilityStatus || 'available';
            const dateLabel = entry.formattedTime || (entry.createdAt ? entry.createdAt.split('T')[0] : '');
            const isMyScan =
              entry.sourceModule === 'My Scan' ||
              entry.moduleName === 'My Scan' ||
              (entry.folderPath || '').toLowerCase().includes('/my scan');

            return (
              <div
                key={entry.id}
                data-testid={`other-file-card-${entry.id}`}
                className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 flex flex-col items-center justify-center shrink-0 border border-cyan-200/70 dark:border-cyan-800">
                    <FileText size={16} />
                    <span className="text-[8px] font-black mt-0.5">{ext}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-200">
                        {ext}
                      </span>
                      {isMyScan && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                          My Scan{entry.documentType ? ` • ${entry.documentType.toUpperCase()}` : ''}
                        </span>
                      )}
                      {typeof entry.pageCount === 'number' && entry.pageCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {entry.pageCount} page{entry.pageCount > 1 ? 's' : ''}
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {formatReadableBytes(entry.sizeBytes)} {dateLabel ? `• ${dateLabel}` : ''}
                      </span>
                      {avail !== 'available' && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {avail === 'folder_revoked' ? 'Folder Access Needed' : 'Missing'}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-1 break-words">
                      {entry.fileName}
                    </h4>
                  </div>
                </div>

                <div className="gps-btn-toolbar justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(entry)}
                    className="gps-btn gps-btn-sm bg-cyan-700 hover:bg-cyan-600 text-white border-cyan-700"
                  >
                    <Eye size={15} />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownload(entry)}
                    className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                  >
                    <Download size={15} />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingFile(entry);
                      setRenameValue(entry.fileName);
                    }}
                    className="gps-btn gps-btn-sm bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                  >
                    <Edit3 size={15} />
                    <span>Rename</span>
                  </button>
                  {isTextEditableExt(entry.fileName) && (
                    <button
                      type="button"
                      onClick={() => void handleOpenTextEditor(entry)}
                      className="gps-btn gps-btn-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                    >
                      <FileText size={15} />
                      <span>Edit</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleShare(entry)}
                    className="gps-btn gps-btn-sm bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFile(entry)}
                    className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                    aria-label="Delete File"
                    title="Delete"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewPayload && (
        <DocumentPreviewModal
          file={previewPayload}
          onClose={() => setPreviewPayload(null)}
        />
      )}

      {renamingFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSave}
            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
              Rename File
            </h3>
            <input
              type="text"
              required
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-bold"
            />
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setRenamingFile(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-cyan-700 hover:bg-cyan-600 text-white border-cyan-700"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {editingTextFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditedTextFile}
            className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
              Edit {editingTextFile.fileName}
            </h3>
            <textarea
              rows={10}
              value={editTextContent}
              onChange={(e) => setEditTextContent(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-mono"
            />
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setEditingTextFile(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDeleteFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-rose-200 dark:border-rose-800 space-y-3">
            <div className="flex items-center gap-2 text-rose-600">
              <Trash2 size={18} />
              <h3 className="text-sm font-black">Confirm File Deletion</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold break-words">
              Delete <span className="font-black text-slate-900 dark:text-white">{confirmDeleteFile.fileName}</span> permanently from Other Files storage?
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setConfirmDeleteFile(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleExecuteConfirmedDelete()}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
              >
                Delete File
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
