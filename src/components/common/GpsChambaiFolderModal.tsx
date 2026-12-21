import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  Video,
  Music,
  Trash2,
  X,
  HardDrive,
  Search,
  Eye,
  Upload,
  ShieldCheck,
  CheckCircle2,
  Type,
  FolderSync,
  FolderOutput,
  Share2,
  Grid,
  List as ListIcon,
  CheckSquare,
  Square,
  Edit3,
  AlertTriangle,
  ArrowUpDown,
  ChevronRight,
  Loader2,
} from 'lucide-react';
import { DateFormatter } from '../../utils/dateFormatter';
import {
  StorageFolderService,
  StoredFileEntry,
  OFFICIAL_GPS_CHAMBAI_FOLDERS,
  UNIFIED_SUBFOLDER_DESCRIPTIONS,
  PhoneStorageConnectionStatus,
  normalizeToUnifiedGpsChambaiFolder,
} from '../../services/storageFolderService';
import {
  DuplicateResolution,
  exportFileToPhoneStorage,
  exportMultipleFilesToPhoneStorage,
  getFileExtension,
  importFileFromPhoneStorage,
  pickFilesFromNativeAndroidSaf,
  shareStoredFile,
  SupportedFileCategory,
  getAcceptStringForCategory,
} from '../../services/universalFileService';
import { useModuleBottomActions } from './GlobalBottomActionBar';

export interface GpsChambaiFolderModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  selectFilterMimePrefix?: string;
  onSelectFile?: (entry: StoredFileEntry, dataUrl: string) => void;
  /** When true, renders inline as a full screen File Manager module instead of a fixed modal */
  standaloneScreen?: boolean;
  lang?: 'en' | 'ur';
  onBack?: () => void;
}

type SortByOption = 'date_desc' | 'date_asc' | 'name_asc' | 'size_desc' | 'type_asc';
type TypeFilterOption = 'all' | 'ttf' | 'pdf' | 'txt' | 'images' | 'docx' | 'xlsx' | 'mp4' | 'mp3';

export const GpsChambaiFolderModal: React.FC<GpsChambaiFolderModalProps> = ({
  isOpen: controlledOpen,
  onClose,
  selectFilterMimePrefix,
  onSelectFile,
  standaloneScreen = false,
  lang = 'en',
  onBack,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = standaloneScreen ? true : isControlled ? Boolean(controlledOpen) : internalOpen;

  const handleClose = () => {
    if (standaloneScreen && onBack) {
      onBack();
      return;
    }
    if (onClose) {
      onClose();
    } else {
      setInternalOpen(false);
    }
  };

  const [selectedFolder, setSelectedFolder] = useState<string>('GPS Chambai Kohat');
  const [files, setFiles] = useState<StoredFileEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<SortByOption>('date_desc');
  const [typeFilter, setTypeFilter] = useState<TypeFilterOption>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewFile, setPreviewFile] = useState<StoredFileEntry | null>(null);
  const [storageStatus, setStorageStatus] = useState<PhoneStorageConnectionStatus>({
    isConnected: false,
    mode: 'indexeddb_sandbox',
    directoryName: 'GPS Chambai Kohat',
    displayPath: 'Internal Storage/Pictures/GPS Chambai Kohat/',
    subfoldersReady: true,
  });
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [busyState, setBusyState] = useState<{
    active: boolean;
    label: string;
    progress: number;
  }>({ active: false, label: '', progress: 0 });

  // Rename & Delete confirmations
  const [renameTarget, setRenameTarget] = useState<StoredFileEntry | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [deleteConfirmTargets, setDeleteConfirmTargets] = useState<StoredFileEntry[] | null>(null);

  // Duplicate filename prompt for both Import & Export
  const [duplicateDialog, setDuplicateDialog] = useState<{
    mode: 'import' | 'export';
    fileName: string;
    destination: string;
    resolve: (decision: DuplicateResolution) => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadFilesAndStatus = async () => {
    const [all, conn] = await Promise.all([
      StorageFolderService.getAllFiles(),
      StorageFolderService.getPhoneStorageConnectionStatus(),
    ]);
    setFiles(all);
    setStorageStatus(conn);
  };

  useEffect(() => {
    StorageFolderService.initFolderStructure();
    loadFilesAndStatus();

    const handleOpen = (e: Event) => {
      if (isControlled || standaloneScreen) return;
      const customEvent = e as CustomEvent<{
        folderPath?: string;
        openUploadPicker?: boolean;
      }>;
      const rawFolder = customEvent.detail?.folderPath;
      const upperRaw = (rawFolder || '').toUpperCase();
      if (rawFolder && upperRaw !== 'GPS CHAMBAI' && upperRaw !== 'GPS CHAMBAI KOHAT') {
        setSelectedFolder(normalizeToUnifiedGpsChambaiFolder(rawFolder));
      } else {
        setSelectedFolder('GPS Chambai Kohat');
      }
      setInternalOpen(true);
      loadFilesAndStatus();
      if (customEvent.detail?.openUploadPicker) {
        setTimeout(() => fileInputRef.current?.click(), 180);
      }
    };

    const handleUpdated = () => {
      if (isOpen) loadFilesAndStatus();
    };

    window.addEventListener('gps-open-folder-modal', handleOpen);
    window.addEventListener('gps-storage-updated', handleUpdated);
    return () => {
      window.removeEventListener('gps-open-folder-modal', handleOpen);
      window.removeEventListener('gps-storage-updated', handleUpdated);
    };
  }, [isOpen, isControlled, standaloneScreen]);

  // Include any additional module-specific folders discovered in stored files
  const allFoldersList = useMemo(() => {
    const set = new Set<string>(OFFICIAL_GPS_CHAMBAI_FOLDERS);
    files.forEach((f) => {
      if (f.folderPath) set.add(f.folderPath);
    });
    return Array.from(set);
  }, [files]);

  const filteredFiles = useMemo(() => {
    const list = files.filter((f) => {
      const matchesFolder =
        selectedFolder === 'GPS Chambai Kohat' ||
        selectedFolder === 'GPS CHAMBAI' ||
        f.folderPath === selectedFolder ||
        f.folderPath.toUpperCase().startsWith(selectedFolder.toUpperCase() + '/');

      const matchesMime =
        !selectFilterMimePrefix ||
        (f.mimeType || '').toLowerCase().startsWith(selectFilterMimePrefix.toLowerCase());

      const ext = getFileExtension(f.fileName);
      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'images' && ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) ||
        ext === typeFilter;

      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        f.fileName.toLowerCase().includes(q) ||
        f.moduleName.toLowerCase().includes(q) ||
        f.folderPath.toLowerCase().includes(q);

      return matchesFolder && matchesMime && matchesType && matchesQuery;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'name_asc':
          return a.fileName.localeCompare(b.fileName);
        case 'size_desc':
          return (b.sizeBytes || 0) - (a.sizeBytes || 0);
        case 'type_asc':
          return getFileExtension(a.fileName).localeCompare(getFileExtension(b.fileName));
        case 'date_desc':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [files, selectedFolder, selectFilterMimePrefix, typeFilter, searchQuery, sortBy]);

  const selectedFilesList = useMemo(
    () => filteredFiles.filter((f) => selectedIds.has(f.id)),
    [filteredFiles, selectedIds]
  );

  const toggleSelectFile = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (filteredFiles.length === 0) return;
    const allSelected = filteredFiles.every((f) => selectedIds.has(f.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredFiles.map((f) => f.id)));
    }
  };

  const askDuplicate = (
    mode: 'import' | 'export',
    fileName: string,
    destination: string
  ): Promise<DuplicateResolution> => {
    return new Promise((resolve) => {
      setDuplicateDialog({ mode, fileName, destination, resolve });
    });
  };

  const handleAuthorizePhoneStorage = async () => {
    const res = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
    setStorageStatus(res.status);
    setStatusBanner({
      type: res.ok ? 'success' : 'info',
      text: res.message,
    });
    await loadFilesAndStatus();
  };

  // MODULE 01: Upload From Phone Storage (All 9 supported types: TTF, PDF, TXT, JPG/JPEG, PNG, DOCX, XLSX, MP4, MP3)
  const triggerUploadFromPhone = async () => {
    const category: SupportedFileCategory =
      typeFilter === 'ttf'
        ? 'fonts'
        : typeFilter === 'pdf'
        ? 'pdf'
        : typeFilter === 'images'
        ? 'images'
        : typeFilter === 'xlsx'
        ? 'excel'
        : typeFilter === 'mp4'
        ? 'video'
        : typeFilter === 'mp3'
        ? 'audio'
        : typeFilter === 'docx' || typeFilter === 'txt'
        ? 'documents'
        : 'all';

    const nativeFiles = await pickFilesFromNativeAndroidSaf(category, true);
    if (nativeFiles !== null) {
      if (nativeFiles.length > 0) {
        await importPickedFiles(nativeFiles, category);
      }
      return;
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const importPickedFiles = async (
    pickedFiles: File[],
    category: SupportedFileCategory = 'all'
  ) => {
    setBusyState({ active: true, label: 'Importing from Phone Storage...', progress: 5 });
    let importedCount = 0;
    let firstError = '';
    try {
      for (let i = 0; i < pickedFiles.length; i++) {
        const file = pickedFiles[i];
        const res = await importFileFromPhoneStorage(file, {
          category,
          targetFolder:
            selectedFolder !== 'GPS Chambai Kohat' && selectedFolder !== 'GPS CHAMBAI'
              ? selectedFolder
              : undefined,
          moduleName: 'File Manager (Phone Storage Import)',
          onProgress: (p) =>
            setBusyState({
              active: true,
              label: `Importing ${file.name} (${i + 1}/${pickedFiles.length})...`,
              progress: Math.round(((i + p / 100) / pickedFiles.length) * 100),
            }),
          onDuplicate: (existing, incoming) =>
            askDuplicate('import', incoming, existing.folderPath),
        });
        if (res.ok) importedCount++;
        else if (!res.cancelled && !firstError) firstError = res.errorMessage || 'Import failed.';
      }
      await loadFilesAndStatus();
      if (importedCount > 0 && !firstError) {
        setStatusBanner({
          type: 'success',
          text: `Imported ${importedCount} file(s) from original phone storage into ${selectedFolder}/. Source phone files remain unchanged.`,
        });
      } else if (firstError) {
        setStatusBanner({
          type: 'error',
          text: `${firstError}${importedCount > 0 ? ` (${importedCount} valid file(s) imported)` : ''}`,
        });
      }
    } finally {
      setBusyState({ active: false, label: '', progress: 0 });
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (picked.length === 0) return;
    await importPickedFiles(picked, 'all');
  };

  // MODULE 02: Export To Original Phone Storage (Single, Multiple, Entire Folder, Export As)
  const handleExportEntries = async (
    entries: StoredFileEntry[],
    chooseDestination: boolean = true
  ) => {
    if (entries.length === 0) {
      setStatusBanner({ type: 'info', text: 'Select at least one file to export to phone storage.' });
      return;
    }

    setBusyState({
      active: true,
      label: `Exporting ${entries.length} file(s) to Phone Storage...`,
      progress: 10,
    });

    try {
      if (entries.length === 1 && chooseDestination) {
        const res = await exportFileToPhoneStorage(entries[0], {
          chooseDestination: true,
          onDuplicate: (name, dest) => askDuplicate('export', name, dest),
        });
        if (res.ok) {
          setStatusBanner({
            type: 'success',
            text: `Exported "${res.savedFileName || res.fileName}" (${formatSize(
              res.bytesWritten
            )}) to ${res.destinationPath}${
              res.verified ? ' — Verified intact' : ''
            }. Original app file preserved.`,
          });
        } else if (res.cancelled) {
          setStatusBanner({ type: 'info', text: res.errorMessage || 'Export cancelled.' });
        } else {
          setStatusBanner({ type: 'error', text: res.errorMessage || 'Export failed.' });
        }
        return;
      }

      const batch = await exportMultipleFilesToPhoneStorage(entries, {
        chooseDestination,
        onProgress: (cur, tot, fname) =>
          setBusyState({
            active: true,
            label: `Exporting ${fname} (${cur}/${tot})...`,
            progress: Math.round((cur / tot) * 100),
          }),
        onDuplicate: (name, dest) => askDuplicate('export', name, dest),
      });

      if (batch.cancelled) {
        setStatusBanner({ type: 'info', text: 'Export cancelled by user.' });
      } else if (batch.succeeded > 0) {
        setStatusBanner({
          type: 'success',
          text: `Exported ${batch.succeeded}/${batch.total} file(s) to ${batch.destinationPath}${
            batch.skipped > 0 ? ` (${batch.skipped} skipped)` : ''
          }. All source files in app storage remain intact.`,
        });
      } else {
        setStatusBanner({
          type: 'error',
          text: batch.results[0]?.errorMessage || 'Could not export selected files.',
        });
      }
    } finally {
      setBusyState({ active: false, label: '', progress: 0 });
    }
  };

  const handleShareEntry = async (entry: StoredFileEntry) => {
    const res = await shareStoredFile(entry);
    setStatusBanner({ type: res.ok ? 'success' : 'info', text: res.message });
  };

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameInput.trim()) return;
    await StorageFolderService.renameFile(renameTarget.id, renameInput.trim());
    setRenameTarget(null);
    setRenameInput('');
    await loadFilesAndStatus();
    setStatusBanner({ type: 'success', text: `Renamed file to "${renameInput.trim()}".` });
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmTargets || deleteConfirmTargets.length === 0) return;
    for (const item of deleteConfirmTargets) {
      await StorageFolderService.deleteFile(item.id);
      if (previewFile?.id === item.id) setPreviewFile(null);
    }
    setSelectedIds(new Set());
    const count = deleteConfirmTargets.length;
    setDeleteConfirmTargets(null);
    await loadFilesAndStatus();
    setStatusBanner({ type: 'info', text: `Deleted ${count} file(s) from app storage.` });
  };

  // Register bottom action bar when running as standalone File Manager screen
  useModuleBottomActions(
    standaloneScreen ? 'file_manager' : '',
    standaloneScreen
      ? [
          {
            id: 'upload_phone_storage',
            label: 'Upload Phone',
            labelUr: 'فون سے اپلوڈ',
            icon: <Upload size={15} />,
            variant: 'info',
            onClick: triggerUploadFromPhone,
            title: 'Upload From Phone Storage',
          },
          {
            id: 'export_phone_storage',
            label: selectedFilesList.length > 0 ? `Export (${selectedFilesList.length})` : 'Export Folder',
            labelUr: 'فون میں ایکسپورٹ',
            icon: <FolderOutput size={15} />,
            variant: 'success',
            onClick: () =>
              handleExportEntries(
                selectedFilesList.length > 0 ? selectedFilesList : filteredFiles,
                true
              ),
            title: 'Export To Phone Storage',
          },
          {
            id: 'select_all',
            label: 'Select All',
            labelUr: 'سب منتخب',
            icon: <CheckSquare size={15} />,
            variant: 'neutral',
            active: filteredFiles.length > 0 && filteredFiles.every((f) => selectedIds.has(f.id)),
            onClick: handleToggleSelectAll,
          },
          {
            id: 'authorize_saf',
            label: storageStatus.isConnected ? 'SAF Ready' : 'Authorize',
            labelUr: 'فولڈر اجازت',
            icon: <ShieldCheck size={15} />,
            variant: 'warning',
            onClick: handleAuthorizePhoneStorage,
          },
          ...(selectedFilesList.length > 0
            ? [
                {
                  id: 'delete_selected',
                  label: `Delete (${selectedFilesList.length})`,
                  labelUr: 'حذف کریں',
                  icon: <Trash2 size={15} />,
                  variant: 'danger' as const,
                  onClick: () => setDeleteConfirmTargets(selectedFilesList),
                  overflowOnly: true,
                },
              ]
            : []),
        ]
      : [],
    [
      standaloneScreen,
      selectedFilesList.length,
      filteredFiles.length,
      selectedIds.size,
      storageStatus.isConnected,
      selectedFolder,
      typeFilter,
    ]
  );

  if (!isOpen) return null;

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
  };

  const getFileIcon = (mime: string, fileName: string) => {
    const ext = getFileExtension(fileName);
    if (['ttf', 'otf', 'woff', 'woff2'].includes(ext)) return <Type size={18} className="text-purple-600" />;
    if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext))
      return <ImageIcon size={18} className="text-emerald-600" />;
    if (mime.startsWith('video/') || ext === 'mp4') return <Video size={18} className="text-indigo-600" />;
    if (mime.startsWith('audio/') || ext === 'mp3') return <Music size={18} className="text-amber-600" />;
    if (mime.includes('excel') || mime.includes('spreadsheet') || ['xls', 'xlsx', 'csv'].includes(ext))
      return <FileSpreadsheet size={18} className="text-green-700" />;
    return <FileText size={18} className="text-blue-600" />;
  };

  const breadcrumbs =
    selectedFolder === 'GPS Chambai Kohat' || selectedFolder === 'GPS CHAMBAI'
      ? ['Internal Storage', 'Pictures', 'GPS Chambai Kohat']
      : ['Internal Storage', 'Pictures', ...selectedFolder.split('/')];

  const shellContent = (
    <div
      className={
        standaloneScreen
          ? 'bg-white dark:bg-slate-900 w-full min-h-[calc(100dvh-165px)] flex flex-col overflow-hidden'
          : 'bg-white dark:bg-slate-900 w-full max-w-5xl h-[92vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden'
      }
    >
      {/* Hidden Universal Phone Storage File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={getAcceptStringForCategory('all')}
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Header */}
      <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shrink-0">
            <HardDrive size={18} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black tracking-tight truncate">
                File Manager — GPS Chambai Kohat
              </h3>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                9 File Types • SAF Export
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              TTF, PDF, TXT, JPG/JPEG, PNG, DOCX, XLSX, MP4, MP3 • {files.length} app file(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={triggerUploadFromPhone}
            disabled={busyState.active}
            data-testid="fm-upload-from-phone-btn"
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Upload size={14} />
            <span>Upload From Phone Storage</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleExportEntries(
                selectedFilesList.length > 0 ? selectedFilesList : filteredFiles,
                true
              )
            }
            disabled={busyState.active || filteredFiles.length === 0}
            data-testid="fm-export-to-phone-btn"
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            title="Export Selected Files or Entire Folder to Phone Storage"
          >
            <FolderOutput size={14} />
            <span>
              {selectedFilesList.length > 0
                ? `Export To Phone Storage (${selectedFilesList.length})`
                : 'Export Folder To Phone Storage'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleAuthorizePhoneStorage}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border cursor-pointer ${
              storageStatus.isConnected
                ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-300'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400'
            }`}
          >
            {storageStatus.isConnected ? <ShieldCheck size={14} /> : <FolderSync size={14} />}
            <span>{storageStatus.isConnected ? 'SAF Connected' : 'Authorize Folder'}</span>
          </button>

          {!standaloneScreen && (
            <button
              type="button"
              onClick={handleClose}
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Busy Progress Bar */}
      {busyState.active && (
        <div className="bg-blue-50 dark:bg-blue-950/60 border-b border-blue-200 dark:border-blue-800 px-4 py-2 space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-blue-900 dark:text-blue-200">
            <span className="flex items-center gap-1.5">
              <Loader2 size={14} className="animate-spin" />
              {busyState.label}
            </span>
            <span>{busyState.progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-blue-200 dark:bg-blue-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-200"
              style={{ width: `${busyState.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Status Notification Banner */}
      {statusBanner && (
        <div
          className={`border-b px-4 py-2 text-xs font-black flex items-center justify-between gap-2 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : statusBanner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {statusBanner.type === 'error' ? (
              <AlertTriangle size={15} className="text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            )}
            <span className="break-words">{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-[11px] font-black underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Body */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Folder Tree */}
        <div className="w-full md:w-64 bg-slate-50 dark:bg-slate-950/50 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-2.5 overflow-y-auto max-h-44 md:max-h-none shrink-0">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5 px-2">
            App-Managed Folders
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedFolder('GPS Chambai Kohat');
              setSelectedIds(new Set());
            }}
            className={`w-full text-left px-2.5 py-2 rounded-xl text-xs font-black flex items-center justify-between transition-all mb-1 cursor-pointer ${
              selectedFolder === 'GPS Chambai Kohat' || selectedFolder === 'GPS CHAMBAI'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <FolderOpen size={14} className="shrink-0 text-amber-400" />
              <span className="truncate">GPS Chambai Kohat (All)</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-black/15">{files.length}</span>
          </button>

          <div className="space-y-0.5 pl-2 border-l-2 border-slate-200 dark:border-slate-800 ml-2">
            {allFoldersList.map((folder) => {
              const meta = UNIFIED_SUBFOLDER_DESCRIPTIONS[folder];
              const shortName =
                meta?.labelEn ||
                folder.replace(/^GPS Chambai Kohat\//i, '').replace(/^GPS CHAMBAI\//i, '');
              const count = files.filter((f) => f.folderPath === folder).length;
              const active = selectedFolder === folder;
              return (
                <button
                  key={folder}
                  type="button"
                  onClick={() => {
                    setSelectedFolder(folder);
                    setSelectedIds(new Set());
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-between transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Folder
                      size={13}
                      className={`shrink-0 ${active ? 'text-amber-300' : 'text-amber-500'}`}
                    />
                    <span className="truncate">{shortName}/</span>
                  </span>
                  <span
                    className={`text-[10px] px-1.5 rounded-full font-black ${
                      active
                        ? 'bg-white/20 text-white'
                        : count > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right File Explorer */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
          {/* Breadcrumbs + Search + Sort + Filter + Grid/List */}
          <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Breadcrumb navigation */}
              <nav aria-label="Folder Breadcrumb" className="flex items-center gap-1 text-xs font-black text-slate-700 dark:text-slate-200 flex-wrap">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && <ChevronRight size={13} className="text-slate-400" />}
                    <button
                      type="button"
                      onClick={() => {
                        if (idx <= 2) setSelectedFolder('GPS Chambai Kohat');
                      }}
                      className={`hover:text-emerald-600 cursor-pointer ${
                        idx === breadcrumbs.length - 1 ? 'text-emerald-700 dark:text-emerald-400' : ''
                      }`}
                    >
                      {crumb}
                    </button>
                  </React.Fragment>
                ))}
              </nav>

              {/* Grid / List + Select All */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                >
                  {filteredFiles.length > 0 && filteredFiles.every((f) => selectedIds.has(f.id)) ? (
                    <CheckSquare size={13} className="text-emerald-600" />
                  ) : (
                    <Square size={13} />
                  )}
                  <span>Select All</span>
                </button>

                {selectedFilesList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmTargets(selectedFilesList)}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} />
                    <span>Delete ({selectedFilesList.length})</span>
                  </button>
                )}

                <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    title="Grid View"
                  >
                    <Grid size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    title="List View"
                  >
                    <ListIcon size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Search, Type Filter & Sort */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files, folders, modules..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as TypeFilterOption)}
                aria-label="Filter by file type"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="all">All Types</option>
                <option value="images">Images (JPG/PNG)</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX</option>
                <option value="xlsx">XLSX</option>
                <option value="txt">TXT</option>
                <option value="ttf">TTF Fonts</option>
                <option value="mp4">MP4 Videos</option>
                <option value="mp3">MP3 Audio</option>
              </select>

              <div className="flex items-center gap-1">
                <ArrowUpDown size={13} className="text-slate-400" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortByOption)}
                  aria-label="Sort files"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <option value="date_desc">Newest First</option>
                  <option value="date_asc">Oldest First</option>
                  <option value="name_asc">Name (A-Z)</option>
                  <option value="size_desc">Largest First</option>
                  <option value="type_asc">File Type</option>
                </select>
              </div>
            </div>
          </div>

          {/* File List / Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {filteredFiles.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <FolderOpen size={44} className="text-slate-300 mb-2" />
                <p className="text-sm font-black text-slate-600 dark:text-slate-300">
                  No files inside &ldquo;{selectedFolder}&rdquo;
                </p>
                <p className="text-xs text-slate-400 max-w-md mt-1">
                  Tap &ldquo;Upload From Phone Storage&rdquo; to import TTF, PDF, TXT, JPG/JPEG, PNG, DOCX, XLSX, MP4, or MP3 files from your phone.
                </p>
                <button
                  type="button"
                  onClick={triggerUploadFromPhone}
                  className="mt-3 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Upload size={14} />
                  <span>Upload From Phone Storage</span>
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                    : 'flex flex-col gap-1.5'
                }
              >
                {filteredFiles.map((file) => {
                  const isChecked = selectedIds.has(file.id);
                  const ext = getFileExtension(file.fileName);
                  return (
                    <div
                      key={file.id}
                      className={`p-2.5 rounded-2xl border transition-all flex items-start justify-between gap-2 ${
                        isChecked
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleSelectFile(file.id)}
                          className="mt-1 text-slate-500 hover:text-emerald-600 shrink-0 cursor-pointer"
                          aria-label={`Select ${file.fileName}`}
                        >
                          {isChecked ? (
                            <CheckSquare size={16} className="text-emerald-600" />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>

                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                          {getFileIcon(file.mimeType, file.fileName)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                            {file.fileName}
                          </h4>
                          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 truncate">
                            {file.folderPath}/ • .{ext.toUpperCase()}
                          </p>
                          <p className="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">
                            {formatSize(file.sizeBytes)} • {DateFormatter.format(file.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
                        {onSelectFile && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFile(file, file.dataUrl);
                              handleClose();
                            }}
                            className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black cursor-pointer"
                          >
                            Select
                          </button>
                        )}
                        {(file.mimeType.startsWith('image/') ||
                          file.mimeType.startsWith('audio/') ||
                          file.mimeType.startsWith('video/') ||
                          ext === 'txt') && (
                          <button
                            type="button"
                            onClick={() => setPreviewFile(file)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 text-slate-600 dark:text-slate-300 hover:text-emerald-800 cursor-pointer"
                            title="Preview File"
                          >
                            <Eye size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleExportEntries([file], true)}
                          className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white transition-colors cursor-pointer"
                          title="Export To Phone Storage (Choose Destination)"
                        >
                          <FolderOutput size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareEntry(file)}
                          className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white transition-colors cursor-pointer"
                          title="Share File"
                        >
                          <Share2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(file);
                            setRenameInput(file.fileName);
                          }}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white transition-colors cursor-pointer"
                          title="Rename File"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTargets([file])}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                          title="Delete File"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Overlay */}
      {previewFile && (
        <div className="fixed inset-0 z-[110] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                {previewFile.fileName}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-600 hover:text-white cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="max-h-96 overflow-auto rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-2">
              {previewFile.mimeType.startsWith('image/') ? (
                <img
                  src={previewFile.dataUrl}
                  alt={previewFile.fileName}
                  className="max-h-80 object-contain rounded-xl"
                />
              ) : previewFile.mimeType.startsWith('video/') ? (
                <video controls src={previewFile.dataUrl} className="max-h-80 w-full rounded-xl" />
              ) : previewFile.mimeType.startsWith('audio/') ? (
                <audio controls src={previewFile.dataUrl} className="w-full" />
              ) : (
                <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap p-2 w-full">
                  {(() => {
                    try {
                      const b64 = previewFile.dataUrl.split(',')[1] || '';
                      return atob(b64).slice(0, 4000);
                    } catch {
                      return 'Preview unavailable for this file.';
                    }
                  })()}
                </pre>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleExportEntries([previewFile], true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <FolderOutput size={13} />
                <span>Export To Phone Storage</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmRename}
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border border-slate-200 dark:border-slate-700"
          >
            <h4 className="text-sm font-black text-slate-900 dark:text-white">Rename File</h4>
            <input
              type="text"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmTargets && (
        <div className="fixed inset-0 z-[120] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border border-rose-200 dark:border-rose-800">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={20} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Delete {deleteConfirmTargets.length} File(s)?
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  This removes the selected file(s) from the app&apos;s internal folder. Original files on your phone storage are never affected.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmTargets(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-black cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Filename Resolution Dialog (Never Silently Overwrite) */}
      {duplicateDialog && (
        <div className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border border-amber-300">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  File Already Exists
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  &ldquo;{duplicateDialog.fileName}&rdquo; already exists in{' '}
                  <span className="font-bold">{duplicateDialog.destination}</span>. Would you like to Replace, Rename, or Cancel?
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = duplicateDialog.resolve;
                  setDuplicateDialog(null);
                  res('replace');
                }}
                className="px-2 py-2 rounded-xl bg-amber-600 text-white text-xs font-black cursor-pointer"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = duplicateDialog.resolve;
                  setDuplicateDialog(null);
                  res('rename');
                }}
                className="px-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = duplicateDialog.resolve;
                  setDuplicateDialog(null);
                  res('cancel');
                }}
                className="px-2 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (standaloneScreen) {
    return shellContent;
  }

  return (
    <div className="fixed inset-0 z-[95] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-fade-in">
      {shellContent}
    </div>
  );
};
