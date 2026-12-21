import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Folder,
  FolderPlus,
  Image as ImageIcon,
  FileText,
  FileSpreadsheet,
  Upload,
  Palette,
  Pencil,
  Trash2,
  Printer,
  Download,
  X,
  ArrowLeft,
  Search,
  Sparkles,
  Stamp,
  Frame,
  FolderInput,
  CheckCircle2,
  FolderOpen,
  Video,
  Music,
  Copy,
  RefreshCw,
  AlertTriangle,
  ChevronRight,
  CheckSquare,
  Square,
  HardDrive,
  Presentation,
  FolderTree,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import {
  BatchUploadInputItem,
  BatchUploadProgress,
  BatchUploadSummary,
  StickerVaultFile,
  StickerVaultFolder,
  StickerVaultFolderKind,
  StickerVaultSection,
  StickerVaultService,
  StorageDiagnosticsReport,
  UploadJobRecord,
  VAULT_FOLDER_COLORS,
  VaultDuplicateResolution,
  VaultSortOrder,
  inferSectionFromFolderKind,
} from '../../services/stickerVaultService';
import {
  printHtmlDocument,
  saveFileToGpsChambaiFolder,
} from '../../services/printAndFileService';
import { UniversalFilePicker } from '../common/UniversalFilePicker';
import { useOverlayBackHandler } from '../../services/navigationGuardService';
import { DateFormatter } from '../../utils/dateFormatter';
import { StorageFolderService, UNIFIED_DISPLAY_ROOT } from '../../services/storageFolderService';

interface GalleryStickersModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
}

const FOLDER_KIND_OPTIONS: Array<{
  kind: StickerVaultFolderKind;
  labelEn: string;
  labelUr: string;
  hint: string;
}> = [
  {
    kind: 'stickers',
    labelEn: 'Camera Stickers',
    labelUr: 'کیمرہ اسٹیکرز',
    hint: 'Transparent PNG, Animated GIF & Camera Stickers',
  },
  {
    kind: 'signatures',
    labelEn: 'Signatures & Stamps',
    labelUr: 'دستخط اور سٹمپ',
    hint: 'Shown on 5-second long press across certificates & forms',
  },
  {
    kind: 'borders',
    labelEn: 'Video & Photo Borders',
    labelUr: 'ویڈیو اور فوٹو بارڈر',
    hint: 'Decorative frames for Camera, Certificates & Export',
  },
  {
    kind: 'documents',
    labelEn: 'Documents & Media Files',
    labelUr: 'دستاویزات اور فائلیں',
    hint: 'MP4 Video, MP3 Audio, PDF, Word, Excel, PowerPoint & Text',
  },
  {
    kind: 'general',
    labelEn: 'General Gallery & Assets',
    labelUr: 'جنرل گیلری اور اثاثے',
    hint: 'Logos, Mixed Images, GIFs & Custom Media Assets',
  },
];

const SORT_OPTIONS: Array<{ value: VaultSortOrder; label: string }> = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name_asc', label: 'Name (A–Z)' },
  { value: 'name_desc', label: 'Name (Z–A)' },
  { value: 'size_desc', label: 'Largest Size' },
  { value: 'type', label: 'File Type' },
];

const ALL_ACCEPTED_FORMATS =
  '.png,.jpg,.jpeg,.webp,.gif,.svg,.bmp,.avif,.mp4,.webm,.mov,.mkv,.3gp,.mp3,.wav,.m4a,.ogg,.aac,.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf,.json,image/*,video/*,audio/*,application/pdf';

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0',
};

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Asset';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderFileGlyph(fileKind: StickerVaultFile['fileKind'], size = 34) {
  switch (fileKind) {
    case 'pdf':
      return <FileText size={size} className="text-indigo-600" />;
    case 'word':
      return <FileText size={size} className="text-blue-600" />;
    case 'excel':
      return <FileSpreadsheet size={size} className="text-emerald-600" />;
    case 'powerpoint':
      return <Presentation size={size} className="text-orange-600" />;
    case 'video':
      return <Video size={size} className="text-fuchsia-600" />;
    case 'audio':
      return <Music size={size} className="text-amber-600" />;
    default:
      return <FileText size={size} className="text-slate-600" />;
  }
}

export const GalleryStickersModule: React.FC<GalleryStickersModuleProps> = ({
  lang,
  onBack,
}) => {
  const [folders, setFolders] = useState<StickerVaultFolder[]>([]);
  const [files, setFiles] = useState<StickerVaultFile[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'all' | StickerVaultSection>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRecursive, setSearchRecursive] = useState(true);
  const [sortOrder, setSortOrder] = useState<VaultSortOrder>('newest');
  const [notice, setNotice] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<StorageDiagnosticsReport | null>(null);
  const [interruptedJobs, setInterruptedJobs] = useState<UploadJobRecord[]>([]);
  const [verifyingIntegrity, setVerifyingIntegrity] = useState(false);
  const [syncingStorage, setSyncingStorage] = useState(false);

  // Folder Create / Edit Modal
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<StickerVaultFolder | null>(null);
  const [createSubfolderParentId, setCreateSubfolderParentId] = useState<string | null>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderColorInput, setFolderColorInput] = useState('#7C3AED');
  const [folderKindInput, setFolderKindInput] = useState<StickerVaultFolderKind>('stickers');

  // Move Folder Modal
  const [movingFolder, setMovingFolder] = useState<StickerVaultFolder | null>(null);
  const [moveFolderTargetId, setMoveFolderTargetId] = useState<string>('__ROOT__');

  // Safe Delete Folder Modal
  const [deletingFolder, setDeletingFolder] = useState<StickerVaultFolder | null>(null);
  const [deleteMoveTargetId, setDeleteMoveTargetId] = useState<string>('');

  // File Selection & Bulk Actions
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set());
  const [bulkActionModal, setBulkActionModal] = useState<'move' | 'copy' | null>(null);
  const [bulkTargetFolderId, setBulkTargetFolderId] = useState<string>('');

  // Preview Modal
  const [previewFile, setPreviewFile] = useState<StickerVaultFile | null>(null);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showPhoneStoragePicker, setShowPhoneStoragePicker] = useState(false);

  // Batch Queue State
  const [uploadProgress, setUploadProgress] = useState<BatchUploadProgress | null>(null);
  const [uploadSummary, setUploadSummary] = useState<BatchUploadSummary | null>(null);
  const [queueMinimized, setQueueMinimized] = useState(false);
  const batchAbortRef = useRef<AbortController | null>(null);
  const failedRetryItemsRef = useRef<{
    targetFolderId: string;
    items: BatchUploadInputItem[];
  } | null>(null);

  // Duplicate Conflict Prompt State
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    incomingName: string;
    incomingSizeBytes: number;
    targetFolderName: string;
    existingFile: StickerVaultFile;
    applyToAll: boolean;
    resolve: (decision: {
      resolution: VaultDuplicateResolution;
      applyToAll: boolean;
    }) => void;
  } | null>(null);

  // Direct Upload Inputs
  const directMultiFileInputRef = useRef<HTMLInputElement>(null);
  const folderTreeInputRef = useRef<HTMLInputElement>(null);
  const directUploadFolderIdRef = useRef<string | null>(null);

  useOverlayBackHandler(showFolderModal, () => setShowFolderModal(false), 'stickers_folder_modal');
  useOverlayBackHandler(Boolean(movingFolder), () => setMovingFolder(null), 'stickers_move_folder_modal');
  useOverlayBackHandler(Boolean(deletingFolder), () => setDeletingFolder(null), 'stickers_delete_folder_modal');
  useOverlayBackHandler(Boolean(bulkActionModal), () => setBulkActionModal(null), 'stickers_bulk_modal');
  useOverlayBackHandler(Boolean(previewFile), () => setPreviewFile(null), 'stickers_preview_modal');
  useOverlayBackHandler(
    showPhoneStoragePicker,
    () => setShowPhoneStoragePicker(false),
    'stickers_storage_picker'
  );

  const loadDiagnostics = async () => {
    const diag = await StickerVaultService.getStorageDiagnostics();
    setDiagnostics(diag);
  };

  const refresh = () => {
    setFolders(StickerVaultService.getFolders());
    setFiles(StickerVaultService.getFiles());
    setInterruptedJobs(StickerVaultService.getInterruptedUploadJobs());
    void loadDiagnostics();
  };

  useEffect(() => {
    let mounted = true;
    void StickerVaultService.initPersistentVault().then(() => {
      if (mounted) refresh();
    });
    const onVaultUpdated = () => {
      if (mounted) refresh();
    };
    window.addEventListener('gps-sticker-vault-updated', onVaultUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('gps-sticker-vault-updated', onVaultUpdated);
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3800);
  };

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) || null,
    [folders, activeFolderId]
  );

  const breadcrumbs = useMemo(() => {
    if (!activeFolder) return [];
    return StickerVaultService.getFolderBreadcrumbs(activeFolder.id);
  }, [activeFolder, folders]);

  const visibleFolders = useMemo(() => {
    if (activeFolder) {
      return folders.filter((f) => (f.parentId ?? null) === activeFolder.id);
    }
    const roots = folders.filter((f) => !(f.parentId ?? null));
    if (activeSection === 'all') return roots;
    return roots.filter(
      (f) => (f.section || inferSectionFromFolderKind(f.kind)) === activeSection
    );
  }, [folders, activeFolder, activeSection]);

  const visibleFiles = useMemo(() => {
    const q = searchQuery.trim();
    let list: StickerVaultFile[];

    if (activeFolder) {
      list = q
        ? StickerVaultService.searchFiles({
            query: q,
            folderId: activeFolder.id,
            recursive: searchRecursive,
          })
        : files.filter((f) => f.folderId === activeFolder.id);
    } else if (q) {
      list = StickerVaultService.searchFiles({
        query: q,
        section: activeSection,
        recursive: true,
      });
    } else {
      list = [];
    }

    return StickerVaultService.sortFiles(list, sortOrder);
  }, [files, activeFolder, searchQuery, searchRecursive, activeSection, sortOrder]);

  const folderNameMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f.name])),
    [folders]
  );

  // =========================================================================
  // BATCH UPLOAD ENGINE CONNECTION
  // =========================================================================

  const promptDuplicateConflict = (info: {
    incomingName: string;
    incomingSizeBytes: number;
    targetFolder: StickerVaultFolder;
    existingFile: StickerVaultFile;
  }): Promise<{ resolution: VaultDuplicateResolution; applyToAll: boolean }> => {
    return new Promise((resolve) => {
      setDuplicatePrompt({
        incomingName: info.incomingName,
        incomingSizeBytes: info.incomingSizeBytes,
        targetFolderName: info.targetFolder.name,
        existingFile: info.existingFile,
        applyToAll: false,
        resolve,
      });
    });
  };

  const runBatchItems = async (
    items: BatchUploadInputItem[],
    targetFolderId: string,
    preserveFolderStructure: boolean
  ) => {
    if (items.length === 0) return;

    const controller = new AbortController();
    batchAbortRef.current = controller;
    setQueueMinimized(false);
    setUploadSummary(null);
    setUploadProgress({
      jobId: 'starting',
      total: items.length,
      processed: 0,
      uploaded: 0,
      skipped: 0,
      failed: 0,
      percent: 0,
      currentFileName: items[0].fileName,
      currentTargetFolderName: folderNameMap.get(targetFolderId) || 'Vault',
    });

    const summary = await StickerVaultService.processUploadBatch(items, {
      targetFolderId,
      preserveFolderStructure,
      onProgress: (prog) => setUploadProgress(prog),
      onDuplicateConflict: promptDuplicateConflict,
      abortSignal: controller.signal,
    });

    batchAbortRef.current = null;
    setUploadSummary(summary);
    setUploadProgress(null);

    if (summary.failedItems.length > 0) {
      const failedNames = new Set(summary.failedItems.map((fi) => fi.fileName));
      failedRetryItemsRef.current = {
        targetFolderId,
        items: items.filter((it) => failedNames.has(it.fileName)),
      };
    } else {
      failedRetryItemsRef.current = null;
    }

    refresh();
    flashNotice(
      summary.cancelled
        ? `Batch stopped: ${summary.uploaded} uploaded, ${summary.skipped} skipped.`
        : `Uploaded ${summary.uploaded} file(s)${
            summary.createdSubfolderCount > 0
              ? ` across ${summary.createdSubfolderCount} new subfolder(s)`
              : ''
          }${summary.failed > 0 ? ` (${summary.failed} failed)` : ''}.`
    );
  };

  const startFileListBatchUpload = async (
    pickedFiles: File[],
    targetFolderId: string,
    preserveFolderStructure: boolean
  ) => {
    const items: BatchUploadInputItem[] = pickedFiles.map((file) => {
      const withRel = file as File & { webkitRelativePath?: string };
      return {
        file,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        relativePath: withRel.webkitRelativePath || undefined,
      };
    });
    await runBatchItems(items, targetFolderId, preserveFolderStructure);
  };

  const handleRetryFailedBatch = async () => {
    const payload = failedRetryItemsRef.current;
    if (!payload || payload.items.length === 0) return;
    await runBatchItems(payload.items, payload.targetFolderId, true);
  };

  // =========================================================================
  // FOLDER MODAL HANDLERS
  // =========================================================================

  const openCreateFolderModal = (parentId: string | null = activeFolderId) => {
    const parent = parentId ? folders.find((f) => f.id === parentId) : null;
    setEditingFolder(null);
    setCreateSubfolderParentId(parentId);
    setFolderNameInput('');
    setFolderColorInput(
      parent?.color || VAULT_FOLDER_COLORS[folders.length % VAULT_FOLDER_COLORS.length]
    );
    setFolderKindInput(
      parent?.kind || (activeSection === 'files' ? 'documents' : 'stickers')
    );
    setShowFolderModal(true);
  };

  const openEditFolderModal = (folder: StickerVaultFolder, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingFolder(folder);
    setCreateSubfolderParentId(folder.parentId ?? null);
    setFolderNameInput(folder.name);
    setFolderColorInput(folder.color);
    setFolderKindInput(folder.kind);
    setShowFolderModal(true);
  };

  const handleSaveFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = folderNameInput.trim();
    if (!trimmed) return;

    if (editingFolder) {
      StickerVaultService.updateFolder(editingFolder.id, {
        name: trimmed,
        color: folderColorInput,
        kind: folderKindInput,
      });
      flashNotice(`Folder "${trimmed}" updated.`);
    } else {
      const created = StickerVaultService.createFolder({
        name: trimmed,
        color: folderColorInput,
        kind: folderKindInput,
        parentId: createSubfolderParentId,
      });
      setActiveFolderId(created.id);
      flashNotice(
        createSubfolderParentId
          ? `Subfolder "${created.name}" created.`
          : `Folder "${created.name}" created.`
      );
    }
    setShowFolderModal(false);
    refresh();
  };

  const openMoveFolderModal = (folder: StickerVaultFolder, e: React.MouseEvent) => {
    e.stopPropagation();
    if (folder.isBuiltIn) return;
    setMovingFolder(folder);
    setMoveFolderTargetId(folder.parentId || '__ROOT__');
  };

  const confirmMoveFolder = () => {
    if (!movingFolder) return;
    const targetParent = moveFolderTargetId === '__ROOT__' ? null : moveFolderTargetId;
    const res = StickerVaultService.moveFolder(movingFolder.id, targetParent);
    if (!res.ok) {
      flashNotice(res.error || 'Cannot move folder there.');
      return;
    }
    setMovingFolder(null);
    refresh();
    flashNotice(`Moved folder "${movingFolder.name}".`);
  };

  const requestDeleteFolder = (folder: StickerVaultFolder, e: React.MouseEvent) => {
    e.stopPropagation();
    if (folder.isBuiltIn) return;
    const fallbackTarget =
      folder.parentId ||
      (folder.section === 'files' ? 'folder-documents' : 'folder-stickers');
    setDeleteMoveTargetId(fallbackTarget);
    setDeletingFolder(folder);
  };

  const confirmDeleteFolder = async (mode: 'move_contents' | 'delete_recursive') => {
    if (!deletingFolder) return;
    const targetId = deletingFolder.id;
    const targetName = deletingFolder.name;
    const res = await StickerVaultService.deleteFolderWithOptions(
      targetId,
      mode,
      deleteMoveTargetId
    );
    setDeletingFolder(null);
    if (activeFolderId === targetId) {
      setActiveFolderId(deletingFolder.parentId ?? null);
    }
    refresh();
    if (res.ok) {
      flashNotice(
        mode === 'move_contents'
          ? `Moved ${res.movedFiles} file(s) & ${res.movedFolders} subfolder(s) safely, removed "${targetName}".`
          : `Deleted "${targetName}" and ${res.deletedFiles} nested file(s).`
      );
    } else {
      flashNotice(res.error || 'Could not delete folder.');
    }
  };

  const moveCandidatesForFolder = useMemo(() => {
    if (!movingFolder) return [];
    const invalid = new Set([
      movingFolder.id,
      ...StickerVaultService.getDescendantFolderIds(movingFolder.id),
    ]);
    return folders.filter((f) => !invalid.has(f.id));
  }, [movingFolder, folders]);

  // =========================================================================
  // BULK ACTIONS, PRINT, SAVE & INTEGRITY CHECK
  // =========================================================================

  const toggleSelectFile = (fileId: string) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const executeBulkMoveOrCopy = async () => {
    if (!bulkActionModal || !bulkTargetFolderId || selectedFileIds.size === 0) return;
    const ids = Array.from(selectedFileIds);
    if (bulkActionModal === 'move') {
      const count = StickerVaultService.bulkMoveFiles(ids, bulkTargetFolderId);
      flashNotice(`Moved ${count} selected file(s).`);
    } else {
      let copied = 0;
      for (const id of ids) {
        const res = await StickerVaultService.copyFileToFolder(id, bulkTargetFolderId);
        if (res.file) copied++;
      }
      flashNotice(`Copied ${copied} file(s) into target folder.`);
    }
    setBulkActionModal(null);
    setSelectionMode(false);
    setSelectedFileIds(new Set());
    refresh();
  };

  const executeBulkDelete = () => {
    if (selectedFileIds.size === 0) return;
    const count = StickerVaultService.bulkDeleteFiles(Array.from(selectedFileIds));
    setSelectionMode(false);
    setSelectedFileIds(new Set());
    refresh();
    flashNotice(`Deleted ${count} file(s) from persistent vault.`);
  };

  const handlePrintFile = async (file: StickerVaultFile) => {
    if (file.fileKind !== 'image') {
      flashNotice('Printing is supported for image, signature, stamp & border assets.');
      return;
    }
    const resolvedUrl = await StickerVaultService.loadFileDataUrl(file.id);
    const html = `<div style="padding:24px;text-align:center;font-family:sans-serif;">
      <h2 style="margin:0 0 8px 0;color:#0f172a;">${escapeHtml(file.name)}</h2>
      <p style="margin:0 0 18px 0;color:#64748b;font-size:12px;">GPS Chambai Kohat (EMIS 16454) • ${escapeHtml(file.fileName)}</p>
      <img src="${escapeHtml(resolvedUrl || file.dataUrl)}" alt="${escapeHtml(file.name)}" style="max-width:100%;max-height:760px;object-fit:contain;" />
    </div>`;
    printHtmlDocument(
      file.name,
      html,
      'portrait',
      true,
      'GPS Chambai Kohat/Stickers'
    );
  };

  const handleSaveToPhone = async (file: StickerVaultFile) => {
    const blob = await StickerVaultService.getFileBlob(file.id);
    const resolvedDataUrl = blob ? '' : await StickerVaultService.loadFileDataUrl(file.id);
    const payload: Blob | string = blob || resolvedDataUrl || file.dataUrl;
    if (!payload) {
      flashNotice('File binary payload could not be loaded.');
      return;
    }
    const targetPath = StickerVaultService.getPhysicalStoragePathForFolder(
      file.folderId,
      file.fileKind
    );
    const res = saveFileToGpsChambaiFolder(
      file.fileName,
      payload,
      file.mimeType,
      targetPath,
      'Gallery'
    );
    if (res.ok) {
      flashNotice(`Saved "${file.fileName}" to Downloads/${targetPath}/.`);
    } else {
      flashNotice('Unable to save file to device Downloads.');
    }
  };

  const handleSyncPhoneStorage = async () => {
    setSyncingStorage(true);
    try {
      const status = await StorageFolderService.getPhoneStorageConnectionStatus();
      if (!status.isConnected || status.mode === 'indexeddb_sandbox') {
        await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
      }
      const [vaultSync, modSync] = await Promise.all([
        StickerVaultService.syncVaultWithPhysicalStorage(),
        StorageFolderService.syncAllModulesBidirectional(),
      ]);
      refresh();
      flashNotice(
        `Synced with ${modSync.displayPath}: ${vaultSync.ensuredFolders} vault folders, ${vaultSync.syncedFiles} media files, ${modSync.pushedToDisk} module exports.`
      );
    } finally {
      setSyncingStorage(false);
    }
  };

  const handleVerifyIntegrity = async () => {
    setVerifyingIntegrity(true);
    const res = await StickerVaultService.verifyAllFilesIntegrity();
    setVerifyingIntegrity(false);
    refresh();
    flashNotice(
      res.missingCount === 0
        ? `All ${res.verifiedOk} vault files verified intact.`
        : `Checked ${res.totalChecked} files: ${res.missingCount} missing blob(s) flagged.`
    );
  };

  // =========================================================================
  // RENDER HELPERS
  // =========================================================================

  const renderFolderCardsGrid = (list: StickerVaultFolder[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {list.map((folder) => {
        const directCount = StickerVaultService.getDirectFileCount(folder.id);
        const childFoldersCount = StickerVaultService.getChildFolders(folder.id).length;
        const totalRecursiveCount = StickerVaultService.getRecursiveFileCount(folder.id);
        const kindMeta = FOLDER_KIND_OPTIONS.find((k) => k.kind === folder.kind);
        const FolderGlyph =
          folder.kind === 'signatures'
            ? Stamp
            : folder.kind === 'borders'
              ? Frame
              : folder.kind === 'documents'
                ? FileText
                : Sparkles;

        return (
          <div
            key={folder.id}
            role="button"
            tabIndex={0}
            data-testid={`vault-folder-card-${folder.id}`}
            onClick={() => {
              setActiveFolderId(folder.id);
              setSearchQuery('');
              setSelectedFileIds(new Set());
              setSelectionMode(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveFolderId(folder.id);
              }
            }}
            style={{ backgroundColor: folder.color }}
            className="group relative rounded-2xl p-4 text-white shadow-md hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between min-h-[138px] overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <FolderGlyph size={22} />
              </div>
              <div className="flex items-center gap-1 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    directUploadFolderIdRef.current = folder.id;
                    directMultiFileInputRef.current?.click();
                  }}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/35 flex items-center justify-center text-white"
                  title={`Upload directly into ${folder.name}`}
                >
                  <Upload size={14} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openCreateFolderModal(folder.id);
                  }}
                  className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/35 flex items-center justify-center text-white"
                  title="New Subfolder"
                >
                  <FolderPlus size={14} />
                </button>
                <button
                  type="button"
                  onClick={(e) => openEditFolderModal(folder, e)}
                  className="w-8 h-8 rounded-lg bg-black/20 hover:bg-black/35 flex items-center justify-center text-white"
                  title="Edit Folder Name / Color"
                >
                  <Palette size={14} />
                </button>
                {!folder.isBuiltIn && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => openMoveFolderModal(folder, e)}
                      className="w-8 h-8 rounded-lg bg-black/20 hover:bg-black/35 flex items-center justify-center text-white"
                      title="Move Folder"
                    >
                      <FolderInput size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => requestDeleteFolder(folder, e)}
                      className="w-8 h-8 rounded-lg bg-black/20 hover:bg-rose-600 flex items-center justify-center text-white"
                      title="Delete Folder"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="mt-2">
              <h3 className="text-base font-black leading-tight truncate">{folder.name}</h3>
              <p className="text-[11px] text-white/90 font-semibold mt-0.5 truncate">
                {kindMeta?.labelEn || 'Folder'} • {directCount} file{directCount === 1 ? '' : 's'}
                {childFoldersCount > 0
                  ? ` • ${childFoldersCount} subfolder${childFoldersCount === 1 ? '' : 's'} (${totalRecursiveCount} total)`
                  : ''}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );

  const directoryInputProps = {
    webkitdirectory: '',
    directory: '',
  } as unknown as React.InputHTMLAttributes<HTMLInputElement>;

  return (
    <div className="p-3.5 pb-16 space-y-4 animate-fade-in">
      {/* Hidden Direct Multi-File Upload Input */}
      <input
        ref={directMultiFileInputRef}
        type="file"
        accept={ALL_ACCEPTED_FORMATS}
        multiple
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          const destId = directUploadFolderIdRef.current;
          directUploadFolderIdRef.current = null;
          if (picked.length > 0 && destId) {
            void startFileListBatchUpload(picked, destId, false);
          }
        }}
      />

      {/* Hidden Folder Tree Upload Input */}
      <input
        ref={folderTreeInputRef}
        type="file"
        accept={ALL_ACCEPTED_FORMATS}
        multiple
        className="hidden"
        {...directoryInputProps}
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          const destId =
            directUploadFolderIdRef.current || activeFolderId || 'folder-documents';
          directUploadFolderIdRef.current = null;
          if (picked.length > 0) {
            void startFileListBatchUpload(picked, destId, true);
          }
        }}
      />

      {/* Top Gradient Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-violet-700 via-purple-700 to-fuchsia-600 text-white p-4 shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {activeFolder ? (
              <button
                type="button"
                onClick={() => {
                  setActiveFolderId(activeFolder.parentId ?? null);
                  setSearchQuery('');
                  setSelectedFileIds(new Set());
                  setSelectionMode(false);
                }}
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
                title="Back to Parent Folder"
              >
                <ArrowLeft size={18} />
              </button>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
                title="Back"
              >
                <ArrowLeft size={18} />
              </button>
            ) : null}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black truncate">
                {activeFolder
                  ? activeFolder.name
                  : lang === 'ur'
                    ? 'اسٹیکرز، دستخط اور لا محدود فائلیں'
                    : 'Stickers, Signatures & Unlimited Files'}
              </h2>
              <p className="text-xs text-purple-100 font-semibold truncate">
                {activeFolder
                  ? `Downloads/${StickerVaultService.getPhysicalStoragePathForFolder(activeFolder.id)} • ${visibleFolders.length} subfolder(s) • ${visibleFiles.length} file(s)`
                  : `${UNIFIED_DISPLAY_ROOT}Gallery/ • PNG, JPG, GIF, WEBP, Video, Audio, PDF, Word, Excel, PPT`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void handleSyncPhoneStorage()}
              disabled={syncingStorage}
              className="gps-btn gps-btn-sm bg-white/20 hover:bg-white/30 text-white border-white/30 font-bold"
              title="Connect & Sync with Downloads/GPS Chambai Kohat/"
            >
              <RefreshCw size={14} className={syncingStorage ? 'animate-spin' : ''} />
              <span>{syncingStorage ? 'Syncing...' : 'Sync Downloads'}</span>
            </button>
            {!activeFolder && (
              <button
                type="button"
                onClick={() => openCreateFolderModal(null)}
                className="gps-btn gps-btn-sm bg-white text-purple-800 hover:bg-purple-50 font-black"
              >
                <FolderPlus size={15} />
                <span>{lang === 'ur' ? 'نیا فولڈر' : 'New Folder'}</span>
              </button>
            )}
            {activeFolder && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateFolderModal(activeFolder.id)}
                  className="gps-btn gps-btn-sm bg-white/20 hover:bg-white/30 text-white border-white/30 font-bold"
                >
                  <FolderPlus size={15} />
                  <span>{lang === 'ur' ? 'سب فولڈر' : 'Subfolder'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    directUploadFolderIdRef.current = activeFolder.id;
                    directMultiFileInputRef.current?.click();
                  }}
                  className="gps-btn gps-btn-sm bg-white text-purple-800 hover:bg-purple-50 font-black"
                >
                  <Upload size={15} />
                  <span>{lang === 'ur' ? 'فائلیں اپلوڈ' : 'Batch Upload'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    directUploadFolderIdRef.current = activeFolder.id;
                    folderTreeInputRef.current?.click();
                  }}
                  className="gps-btn gps-btn-sm bg-emerald-500 hover:bg-emerald-600 text-white border-0 font-black"
                >
                  <FolderTree size={15} />
                  <span>Upload Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPhoneStoragePicker(true)}
                  className="gps-btn gps-btn-sm bg-white/20 hover:bg-white/30 text-white border-white/30 font-bold"
                >
                  <FolderOpen size={15} />
                  <span>Phone Storage</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Storage Diagnostics Strip */}
        {diagnostics && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/20 text-[11px] font-bold text-purple-100">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <HardDrive size={13} />
                {diagnostics.engine}
                {diagnostics.persistentGranted ? ' • Durable' : ''}
              </span>
              <span>
                {diagnostics.totalFolders} Folders ({diagnostics.nestedSubfolders} Subfolders)
              </span>
              <span>
                {diagnostics.userUploadedFiles} Uploaded + {diagnostics.builtInAssets} Built-in
              </span>
              <span>Vault Used: {formatBytes(diagnostics.vaultUsedBytes)}</span>
              {diagnostics.deviceAvailableBytes !== null ? (
                <span>Device Free: {formatBytes(diagnostics.deviceAvailableBytes)}</span>
              ) : diagnostics.estimatedQuotaBytes !== null &&
                diagnostics.estimatedOriginUsageBytes !== null ? (
                <span>
                  Quota Free:{' '}
                  {formatBytes(
                    Math.max(
                      0,
                      diagnostics.estimatedQuotaBytes - diagnostics.estimatedOriginUsageBytes
                    )
                  )}
                </span>
              ) : null}
              {diagnostics.missingBlobCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500 text-white">
                  <AlertTriangle size={12} />
                  {diagnostics.missingBlobCount} Missing Blob(s)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleVerifyIntegrity()}
              disabled={verifyingIntegrity}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={12} className={verifyingIntegrity ? 'animate-spin' : ''} />
              <span>{verifyingIntegrity ? 'Verifying...' : 'Verify Integrity'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 shadow-xs">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Interrupted Upload Job Recovery Alert */}
      {interruptedJobs.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3 space-y-2 shadow-xs">
          {interruptedJobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                <div>
                  <span className="font-black">
                    {job.status === 'interrupted'
                      ? 'Interrupted Batch Upload Detected'
                      : 'Partial Upload Errors'}
                  </span>{' '}
                  — Target: <strong>{job.targetFolderName}</strong> ({job.uploadedCount}/
                  {job.totalCount} saved, {job.failedCount} failed)
                </div>
              </div>
              <button
                type="button"
                onClick={() => void StickerVaultService.dismissUploadJob(job.id)}
                className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 font-bold text-amber-950"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Live Batch Upload Progress / Summary Banner */}
      {(uploadProgress || uploadSummary) && (
        <div className="rounded-2xl bg-white border border-purple-200 p-3.5 shadow-md space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Upload
                size={16}
                className={`shrink-0 ${
                  uploadProgress ? 'text-purple-600 animate-bounce' : 'text-emerald-600'
                }`}
              />
              <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                {uploadProgress
                  ? `Uploading to ${uploadProgress.currentTargetFolderName}: ${uploadProgress.processed}/${uploadProgress.total} (${uploadProgress.percent}%)`
                  : uploadSummary?.cancelled
                    ? `Batch Cancelled (${uploadSummary.uploaded} saved)`
                    : `Batch Complete: ${uploadSummary?.uploaded} saved, ${uploadSummary?.skipped} skipped, ${uploadSummary?.failed} failed`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {uploadProgress ? (
                <button
                  type="button"
                  onClick={() => batchAbortRef.current?.abort()}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-black"
                >
                  Cancel
                </button>
              ) : (
                <>
                  {uploadSummary &&
                    uploadSummary.failed > 0 &&
                    failedRetryItemsRef.current && (
                      <button
                        type="button"
                        onClick={() => void handleRetryFailedBatch()}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1"
                      >
                        <RefreshCw size={12} />
                        <span>Retry Failed</span>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setUploadSummary(null)}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                    title="Close"
                  >
                    <X size={14} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setQueueMinimized((v) => !v)}
                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                title={queueMinimized ? 'Expand Progress' : 'Minimize Progress'}
              >
                {queueMinimized ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
              </button>
            </div>
          </div>

          {!queueMinimized && uploadProgress && (
            <div className="space-y-1.5">
              <div className="w-full h-2.5 rounded-full bg-purple-100 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-fuchsia-600 transition-all duration-200"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-600">
                <span className="truncate max-w-[65%]">
                  Processing: {uploadProgress.currentFileName}
                </span>
                <span>
                  OK: {uploadProgress.uploaded} • Skip: {uploadProgress.skipped} • Fail:{' '}
                  {uploadProgress.failed}
                </span>
              </div>
            </div>
          )}

          {!queueMinimized && uploadSummary && uploadSummary.failedItems.length > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-900 space-y-1 max-h-32 overflow-y-auto">
              {uploadSummary.failedItems.map((fi, idx) => (
                <div key={`${fi.fileName}-${idx}`} className="truncate">
                  <strong>{fi.fileName}</strong>: {fi.errorMessage}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section Tabs (Root View) OR Breadcrumbs (Nested View) */}
      {!activeFolder ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1 border border-slate-200">
            {(
              [
                { id: 'all', label: 'All Folders' },
                { id: 'stickers', label: 'Stickers, Stamps & Borders' },
                { id: 'files', label: 'Documents & Media Files' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  activeSection === tab.id
                    ? 'bg-white text-purple-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across all folders & subfolders..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            {searchQuery.trim() && (
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as VaultSortOrder)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-600">
          <button
            type="button"
            onClick={() => {
              setActiveFolderId(null);
              setSearchQuery('');
              setSelectedFileIds(new Set());
              setSelectionMode(false);
            }}
            className="hover:text-purple-700 font-black cursor-pointer"
          >
            All Folders
          </button>
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.id}>
              <ChevronRight size={14} className="text-slate-400 shrink-0" />
              <button
                type="button"
                onClick={() => {
                  setActiveFolderId(crumb.id);
                  setSelectedFileIds(new Set());
                  setSelectionMode(false);
                }}
                className={`truncate max-w-[160px] cursor-pointer ${
                  idx === breadcrumbs.length - 1
                    ? 'text-purple-800 font-black'
                    : 'hover:text-purple-700'
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* ROOT FOLDER GRID OR NESTED SUBFOLDER + FILES VIEW */}
      {!activeFolder && !searchQuery.trim() ? (
        <div className="space-y-4">
          {renderFolderCardsGrid(visibleFolders)}

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 space-y-1">
            <p className="font-black text-slate-900">
              How Folders &amp; Unlimited Storage Work:
            </p>
            <p>
              • Tap any folder card or press its <strong>Upload</strong> icon to batch-upload PNG,
              JPG, WEBP, Animated GIF, SVG, MP4/WEBM videos, MP3/WAV audio, PDF, Word, Excel, or
              PowerPoint files.
            </p>
            <p>
              • All uploaded assets are persisted as native binary Blobs inside IndexedDB (governed
              only by your available device storage) across app restarts and updates.
            </p>
            <p>
              • <strong>Signatures &amp; Stamps</strong> appear automatically on 5-second long press
              across Award List, DMC, Report Card, Certificate, and Exam Timetable documents.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Subfolder Grid inside activeFolder */}
          {activeFolder && visibleFolders.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Subfolders ({visibleFolders.length})
                </span>
              </div>
              {renderFolderCardsGrid(visibleFolders)}
            </div>
          )}

          {/* File Filter, Sort, Search & Multi-Select Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {activeFolder && (
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search inside ${activeFolder.name}...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            )}

            {activeFolder && searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchRecursive((v) => !v)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  searchRecursive
                    ? 'bg-purple-50 border-purple-300 text-purple-800'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {searchRecursive ? 'Including Subfolders' : 'Current Folder Only'}
              </button>
            )}

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as VaultSortOrder)}
              className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  Sort: {o.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setSelectionMode((prev) => !prev);
                setSelectedFileIds(new Set());
              }}
              className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                selectionMode
                  ? 'bg-purple-700 border-purple-700 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {selectionMode ? <CheckSquare size={14} /> : <Square size={14} />}
              <span>{selectionMode ? 'Cancel Select' : 'Select Multiple'}</span>
            </button>

            {activeFolder && (
              <button
                type="button"
                onClick={() => {
                  directUploadFolderIdRef.current = activeFolder.id;
                  directMultiFileInputRef.current?.click();
                }}
                className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-700 text-white border-0"
              >
                <Upload size={14} />
                <span>Add Files</span>
              </button>
            )}
          </div>

          {/* Bulk Action Bar */}
          {selectionMode && (
            <div className="rounded-xl bg-slate-900 text-white p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-purple-600 text-white font-black">
                  {selectedFileIds.size} selected
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedFileIds(new Set(visibleFiles.map((f) => f.id)))
                  }
                  className="underline text-slate-300 hover:text-white cursor-pointer"
                >
                  Select All ({visibleFiles.length})
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={selectedFileIds.size === 0}
                  onClick={() => {
                    setBulkTargetFolderId(folders[0]?.id || 'folder-stickers');
                    setBulkActionModal('move');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <FolderInput size={13} />
                  <span>Move</span>
                </button>
                <button
                  type="button"
                  disabled={selectedFileIds.size === 0}
                  onClick={() => {
                    setBulkTargetFolderId(folders[0]?.id || 'folder-stickers');
                    setBulkActionModal('copy');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <Copy size={13} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  disabled={selectedFileIds.size === 0}
                  onClick={executeBulkDelete}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}

          {/* Files Grid */}
          {visibleFiles.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
              <ImageIcon size={36} className="mx-auto text-slate-400" />
              <div>
                <p className="text-sm font-black text-slate-800">
                  {searchQuery.trim()
                    ? 'No matching files found.'
                    : 'No files in this folder yet.'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Upload PNG, JPG, GIF, WEBP stickers, signatures, videos, audio, PDF, Word,
                  Excel, or PowerPoint files, or create nested subfolders.
                </p>
              </div>
              {activeFolder && (
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      directUploadFolderIdRef.current = activeFolder.id;
                      directMultiFileInputRef.current?.click();
                    }}
                    className="gps-btn gps-btn-sm bg-purple-600 text-white border-0"
                  >
                    <Upload size={14} />
                    <span>Upload Multiple Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateFolderModal(activeFolder.id)}
                    className="gps-btn gps-btn-sm bg-slate-100 text-slate-800 border-slate-300"
                  >
                    <FolderPlus size={14} />
                    <span>Create Subfolder</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {visibleFiles.map((file) => {
                const isSelected = selectedFileIds.has(file.id);
                const parentName = folderNameMap.get(file.folderId);
                return (
                  <div
                    key={file.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (selectionMode) {
                        toggleSelectFile(file.id);
                      } else {
                        setPreviewFile(file);
                        setRenamingFileId(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (selectionMode) toggleSelectFile(file.id);
                        else {
                          setPreviewFile(file);
                          setRenamingFileId(null);
                        }
                      }
                    }}
                    className={`rounded-2xl bg-white border p-2.5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col gap-2 relative ${
                      isSelected
                        ? 'border-purple-600 ring-2 ring-purple-500/40'
                        : file.integrityStatus === 'missing'
                          ? 'border-amber-300 bg-amber-50/30'
                          : 'border-slate-200'
                    }`}
                  >
                    {selectionMode && (
                      <div className="absolute top-2 left-2 z-10 w-6 h-6 rounded-lg bg-white/95 shadow flex items-center justify-center text-purple-700">
                        {isSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                      </div>
                    )}

                    {file.integrityStatus === 'missing' && (
                      <div
                        className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-black"
                        title="Sync or re-upload to refresh local preview"
                      >
                        CHECK
                      </div>
                    )}

                    <div
                      className="h-28 rounded-xl border border-slate-100 flex items-center justify-center overflow-hidden p-1.5 relative"
                      style={file.fileKind === 'image' ? CHECKERBOARD_STYLE : undefined}
                    >
                      {file.fileKind === 'image' && file.dataUrl ? (
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1 text-center">
                          {renderFileGlyph(file.fileKind, 34)}
                          <span className="text-[10px] font-black uppercase text-slate-600 px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                            .{file.extension || 'file'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">{file.name}</p>
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mt-0.5 gap-1">
                        <span className="uppercase truncate">
                          {file.extension} • {formatBytes(file.sizeBytes)}
                        </span>
                        <span className="shrink-0">
                          {DateFormatter.format(file.createdAt)}
                        </span>
                      </div>
                      {!activeFolder && parentName && (
                        <p className="text-[10px] font-bold text-purple-700 truncate mt-0.5">
                          In: {parentName}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Folder or Subfolder Modal */}
      {showFolderModal && (
        <div
          onClick={() => setShowFolderModal(false)}
          className="fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveFolder}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Folder size={18} className="text-purple-600" />
                <span>
                  {editingFolder
                    ? 'Edit Folder & Color'
                    : createSubfolderParentId
                      ? `New Subfolder inside "${folderNameMap.get(createSubfolderParentId) || 'Parent'}"`
                      : 'Create Custom Folder'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowFolderModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                Folder Name / فولڈر کا نام
              </label>
              <input
                type="text"
                required
                value={folderNameInput}
                onChange={(e) => setFolderNameInput(e.target.value)}
                placeholder="e.g., Annual Day Stickers / KG Files"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                Folder Color / رنگ منتخب کریں
              </label>
              <div className="flex flex-wrap gap-2">
                {VAULT_FOLDER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setFolderColorInput(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-8 h-8 rounded-xl transition-transform cursor-pointer ${
                      folderColorInput === hex
                        ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                    title={hex}
                  />
                ))}
                <input
                  type="color"
                  value={folderColorInput}
                  onChange={(e) => setFolderColorInput(e.target.value)}
                  className="w-9 h-8 rounded-lg border border-slate-300 cursor-pointer p-0.5"
                  title="Pick any custom folder color"
                />
              </div>
            </div>

            {(!editingFolder || !editingFolder.isBuiltIn) && (
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  Folder Purpose
                </label>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {FOLDER_KIND_OPTIONS.map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => setFolderKindInput(opt.kind)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                        folderKindInput === opt.kind
                          ? 'bg-purple-50 border-purple-400 text-purple-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-black">
                        {opt.labelEn} ({opt.labelUr})
                      </div>
                      <div className="text-[10.5px] text-slate-500">{opt.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFolderModal(false)}
                className="gps-btn gps-btn-sm bg-slate-100 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn gps-btn-sm bg-purple-700 hover:bg-purple-800 text-white border-0"
              >
                Save Folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move Folder Modal (with Cycle Prevention) */}
      {movingFolder && (
        <div
          onClick={() => setMovingFolder(null)}
          className="fixed inset-0 z-[132] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <FolderInput size={18} className="text-purple-600" />
                <span>Move Folder "{movingFolder.name}"</span>
              </h3>
              <button
                type="button"
                onClick={() => setMovingFolder(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1.5">
                Destination Parent Folder
              </label>
              <select
                value={moveFolderTargetId}
                onChange={(e) => setMoveFolderTargetId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
              >
                <option value="__ROOT__">Root Level (Top Folder)</option>
                {moveCandidatesForFolder.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {StickerVaultService.getFolderBreadcrumbs(cand.id)
                      .map((c) => c.name)
                      .join(' / ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovingFolder(null)}
                className="gps-btn gps-btn-sm bg-slate-100 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmMoveFolder}
                className="gps-btn gps-btn-sm bg-purple-700 text-white border-0"
              >
                Move Folder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Parent Folder Delete Modal */}
      {deletingFolder && (
        <div
          onClick={() => setDeletingFolder(null)}
          className="fixed inset-0 z-[133] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-rose-200 p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <AlertTriangle size={18} className="text-rose-600" />
                <span>Delete "{deletingFolder.name}"?</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeletingFolder(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This folder contains{' '}
              <strong>{StickerVaultService.getRecursiveFileCount(deletingFolder.id)}</strong>{' '}
              file(s) and{' '}
              <strong>{StickerVaultService.getDescendantFolderIds(deletingFolder.id).length}</strong>{' '}
              nested subfolder(s). Choose whether to safely move all contents before deleting or
              delete everything inside.
            </p>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <label className="block text-[11px] font-black text-slate-700">
                Move contents destination (Safe Mode):
              </label>
              <select
                value={deleteMoveTargetId}
                onChange={(e) => setDeleteMoveTargetId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-800 bg-white"
              >
                {folders
                  .filter(
                    (f) =>
                      f.id !== deletingFolder.id &&
                      !StickerVaultService.getDescendantFolderIds(deletingFolder.id).includes(f.id)
                  )
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void confirmDeleteFolder('move_contents')}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
              >
                Move Contents Safely &amp; Delete Empty Folder
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteFolder('delete_recursive')}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
              >
                Delete Folder &amp; All Nested Contents Permanently
              </button>
              <button
                type="button"
                onClick={() => setDeletingFolder(null)}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Move / Copy Modal */}
      {bulkActionModal && (
        <div
          onClick={() => setBulkActionModal(null)}
          className="fixed inset-0 z-[133] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-black text-slate-900">
              {bulkActionModal === 'move' ? 'Move' : 'Copy'} {selectedFileIds.size} Selected
              File(s)
            </h3>
            <select
              value={bulkTargetFolderId}
              onChange={(e) => setBulkTargetFolderId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
            >
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {StickerVaultService.getFolderBreadcrumbs(f.id)
                    .map((c) => c.name)
                    .join(' / ')}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkActionModal(null)}
                className="gps-btn gps-btn-sm bg-slate-100 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeBulkMoveOrCopy()}
                className="gps-btn gps-btn-sm bg-purple-700 text-white border-0"
              >
                Confirm {bulkActionModal === 'move' ? 'Move' : 'Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Conflict Resolution Modal */}
      {duplicatePrompt && (
        <div className="fixed inset-0 z-[150] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-amber-300 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle size={22} className="text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900">
                  Duplicate File in "{duplicatePrompt.targetFolderName}"
                </h3>
                <p className="text-xs text-slate-600 mt-1 break-all">
                  <strong>{duplicatePrompt.incomingName}</strong> (
                  {formatBytes(duplicatePrompt.incomingSizeBytes)}) matches existing file (
                  {formatBytes(duplicatePrompt.existingFile.sizeBytes)}).
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={duplicatePrompt.applyToAll}
                onChange={(e) =>
                  setDuplicatePrompt((prev) =>
                    prev ? { ...prev, applyToAll: e.target.checked } : prev
                  )
                }
              />
              <span>Apply this choice to all remaining conflicts in this batch</span>
            </label>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'keep_both', label: 'Keep Both', cls: 'bg-purple-700 text-white' },
                  { id: 'auto_rename', label: 'Rename Auto', cls: 'bg-blue-600 text-white' },
                  { id: 'replace', label: 'Replace Existing', cls: 'bg-amber-600 text-white' },
                  { id: 'skip', label: 'Skip File', cls: 'bg-slate-200 text-slate-800' },
                ] as const
              ).map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    const current = duplicatePrompt;
                    setDuplicatePrompt(null);
                    current.resolve({
                      resolution: choice.id,
                      applyToAll: current.applyToAll,
                    });
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-black cursor-pointer ${choice.cls}`}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Rich Media & Document File Preview Modal */}
      {previewFile && (
        <div
          onClick={() => setPreviewFile(null)}
          className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-black truncate">{previewFile.name}</h3>
                <p className="text-[11px] text-slate-300 truncate">
                  {previewFile.fileName} • {formatBytes(previewFile.sizeBytes)} •{' '}
                  {DateFormatter.format(previewFile.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4">
              {/* Transparent Checkerboard Image / GIF / SVG Preview */}
              {previewFile.fileKind === 'image' && (
                <div
                  className="rounded-2xl border border-slate-200 p-4 flex items-center justify-center min-h-[220px] max-h-[340px]"
                  style={CHECKERBOARD_STYLE}
                >
                  {previewFile.dataUrl ? (
                    <img
                      src={previewFile.dataUrl}
                      alt={previewFile.name}
                      className="max-w-full max-h-[290px] object-contain"
                    />
                  ) : (
                    <div className="text-xs font-bold text-rose-600">
                      Image blob unavailable.
                    </div>
                  )}
                </div>
              )}

              {/* Video Player Preview */}
              {previewFile.fileKind === 'video' && (
                <div className="rounded-2xl bg-black overflow-hidden">
                  <video
                    src={previewFile.dataUrl}
                    controls
                    className="w-full max-h-[300px]"
                  />
                </div>
              )}

              {/* Audio Player Preview */}
              {previewFile.fileKind === 'audio' && (
                <div className="rounded-2xl bg-slate-100 border border-slate-200 p-6 flex flex-col items-center gap-3">
                  <Music size={42} className="text-amber-600" />
                  <audio src={previewFile.dataUrl} controls className="w-full" />
                </div>
              )}

              {/* PDF Inline Viewer */}
              {previewFile.fileKind === 'pdf' && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
                  {previewFile.dataUrl ? (
                    <iframe
                      title={previewFile.name}
                      src={previewFile.dataUrl}
                      className="w-full h-[300px] border-0"
                    />
                  ) : (
                    <div className="p-8 text-center text-xs font-bold text-slate-600">
                      PDF binary unavailable.
                    </div>
                  )}
                </div>
              )}

              {/* Office / Document Badge Preview */}
              {!['image', 'video', 'audio', 'pdf'].includes(previewFile.fileKind) && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 flex flex-col items-center justify-center gap-2 text-center">
                  {renderFileGlyph(previewFile.fileKind, 44)}
                  <p className="text-sm font-black text-slate-800">{previewFile.fileName}</p>
                  <p className="text-xs text-slate-500">
                    {formatBytes(previewFile.sizeBytes)} • Stored safely in IndexedDB Vault
                  </p>
                </div>
              )}

              {/* Rename Inline */}
              {renamingFileId === previewFile.id && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
                    placeholder="Enter new file name"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      StickerVaultService.renameFile(previewFile.id, renameDraft);
                      setRenamingFileId(null);
                      const updated = StickerVaultService.getFiles().find(
                        (f) => f.id === previewFile.id
                      );
                      setPreviewFile(updated || null);
                      refresh();
                      flashNotice('File renamed.');
                    }}
                    className="gps-btn gps-btn-sm bg-emerald-600 text-white border-0"
                  >
                    Save
                  </button>
                </div>
              )}

              {/* Move & Copy Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <FolderInput size={14} className="text-slate-500 shrink-0" />
                  <select
                    value={previewFile.folderId}
                    onChange={(e) => {
                      const targetId = e.target.value;
                      if (targetId && targetId !== previewFile.folderId) {
                        StickerVaultService.moveFileToFolder(previewFile.id, targetId);
                        const updated = StickerVaultService.getFiles().find(
                          (f) => f.id === previewFile.id
                        );
                        setPreviewFile(updated || null);
                        refresh();
                        flashNotice('Moved file to target folder.');
                      }
                    }}
                    className="flex-1 bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
                  >
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        Move to: {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                  <Copy size={14} className="text-slate-500 shrink-0" />
                  <select
                    value=""
                    onChange={(e) => {
                      const targetId = e.target.value;
                      if (targetId) {
                        void StickerVaultService.copyFileToFolder(previewFile.id, targetId).then(
                          (res) => {
                            refresh();
                            if (res.file) flashNotice(`Copied "${res.file.fileName}".`);
                          }
                        );
                      }
                    }}
                    className="flex-1 bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
                  >
                    <option value="">Copy to another folder...</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {previewFile.fileKind === 'image' && (
                  <button
                    type="button"
                    onClick={() => void handlePrintFile(previewFile)}
                    className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-700 text-white border-0"
                  >
                    <Printer size={15} />
                    <span>Print</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSaveToPhone(previewFile)}
                  className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-700 text-white border-0"
                >
                  <Download size={15} />
                  <span>Save to Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingFileId(previewFile.id);
                    setRenameDraft(previewFile.name);
                  }}
                  className="gps-btn gps-btn-sm bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                >
                  <Pencil size={15} />
                  <span>Rename</span>
                </button>
                {!previewFile.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => {
                      StickerVaultService.deleteFile(previewFile.id);
                      setPreviewFile(null);
                      refresh();
                      flashNotice('File deleted.');
                    }}
                    className="gps-btn gps-btn-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* App & Phone Storage Universal Picker */}
      {showPhoneStoragePicker && activeFolder && (
        <div
          onClick={() => setShowPhoneStoragePicker(false)}
          className="fixed inset-0 z-[135] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                Import Files from Phone Storage
              </h3>
              <button
                type="button"
                onClick={() => setShowPhoneStoragePicker(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            <UniversalFilePicker
              category="all"
              moduleName="Gallery Stickers & Files"
              buttonLabel={`Upload into "${activeFolder.name}"`}
              showFilterBar
              onImported={(results) => {
                const items: BatchUploadInputItem[] = results
                  .filter((r) => r.ok && (r.dataUrl || r.entry?.dataUrl))
                  .map((r) => ({
                    dataUrl: r.dataUrl || r.entry?.dataUrl || '',
                    fileName: r.savedFileName || r.originalFileName,
                    name: (r.savedFileName || r.originalFileName).replace(/\.[^/.]+$/, ''),
                    mimeType: r.mimeType || 'application/octet-stream',
                    sizeBytes: r.sizeBytes || 0,
                  }));
                setShowPhoneStoragePicker(false);
                if (items.length > 0) {
                  void runBatchItems(items, activeFolder.id, false);
                } else {
                  flashNotice('No valid files added.');
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
