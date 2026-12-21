import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Download,
  Upload,
  RotateCcw,
  ShieldCheck,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileArchive,
  FileJson,
  HardDrive,
  RefreshCw,
  FolderOpen,
  Eye,
  Clock,
  FolderSync,
  Share2,
} from 'lucide-react';
import { Language } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  StorageFolderService,
  StoredFileEntry,
  PhoneStorageConnectionStatus,
} from '../../../services/storageFolderService';
import {
  exportAndSaveRealPdf,
  printHtmlDocument,
  saveBlobToNativeAndroidPhoneStorage,
  saveFileToModuleFolder,
  shareDocumentOrFile,
} from '../../../services/printAndFileService';
import { CustomFontService } from '../../../services/customFontService';
import { loadAwardListState } from '../../../services/awardListService';
import {
  BackupProgressEvent,
  buildBackupTimestamp,
  collectDomainLocalStorageSnapshot,
  createFullVerifiedZipBackup,
  dataUrlOrContentToBytes,
  formatByteSize,
  inspectBackupArchive,
  StagedBackupInspection,
} from '../../../services/zipBackupService';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../../common/UniversalFilePicker';
import { DateFormatter } from '../../../utils/dateFormatter';

interface Props {
  lang: Language;
  onBack: () => void;
}

interface BackupRestoreLogEntry {
  id: string;
  action:
    | 'Full ZIP Backup'
    | 'JSON Backup'
    | 'Safety Pre-Restore Backup'
    | 'Restore Completed'
    | 'Factory Reset';
  filename: string;
  timestamp: string;
  recordSummary: string;
  targetFolder: string;
}

interface StagedRestorePreview extends StagedBackupInspection {
  hasNewerCurrentRecords: boolean;
}

const LOG_KEY = 'gps_chambai_backup_restore_logs';
const CANONICAL_BACKUP_FOLDER = 'GPS Chambai Kohat/Backup';
const CANONICAL_RESTORE_FOLDER = 'GPS Chambai Kohat/Restore';

const PTC_EXTRA_KEYS = [
  'gps_chambai_ptc_reserved_v1',
  'gps_chambai_ptc_audit_log_v1',
  'gps_chambai_ptc_archived_v1',
  'gps_chambai_ptc_recycle_bin_v2',
  'gps_chambai_ptc_rate_history_v1',
  'gps_chambai_ptc_student_distributions_v1',
  'gps_chambai_ptc_class_distributions_v1',
  'gps_chambai_ptc_donations_v1',
  'gps_chambai_ptc_other_funds_v1',
];

function isBackupOrRestoreFolder(folderPath: string): boolean {
  const norm = (folderPath || '').toLowerCase();
  return (
    norm === 'gps chambai kohat/backup' ||
    norm === 'gps chambai kohat/restore' ||
    norm === 'gps chambai/backup' ||
    norm === 'gps chambai/restore'
  );
}

export const BackupRestoreSubmodule: React.FC<Props> = ({ lang, onBack }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<BackupProgressEvent | null>(null);
  const [confirmOverwriteNewer, setConfirmOverwriteNewer] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [stagedRestore, setStagedRestore] = useState<StagedRestorePreview | null>(null);
  const [availableFolderBackups, setAvailableFolderBackups] = useState<StoredFileEntry[]>([]);
  const [phoneStorageStatus, setPhoneStorageStatus] = useState<PhoneStorageConnectionStatus>({
    isConnected: false,
    mode: 'indexeddb_sandbox',
    directoryName: 'GPS Chambai Kohat',
    displayPath: 'Internal Storage/GPS Chambai Kohat/',
    subfoldersReady: true,
  });

  const [logs, setLogs] = useState<BackupRestoreLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(LOG_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const refreshBackupsFromUnifiedStorage = async () => {
    const [allFiles, conn] = await Promise.all([
      StorageFolderService.getAllFiles(),
      StorageFolderService.getPhoneStorageConnectionStatus(),
    ]);
    setPhoneStorageStatus(conn);
    const backupFiles = allFiles.filter(
      (f) =>
        isBackupOrRestoreFolder(f.folderPath) &&
        (f.fileName.toLowerCase().endsWith('.zip') || f.fileName.toLowerCase().endsWith('.json'))
    );
    setAvailableFolderBackups(backupFiles);
  };

  useEffect(() => {
    refreshBackupsFromUnifiedStorage();
    window.addEventListener('gps-storage-updated', refreshBackupsFromUnifiedStorage);
    return () =>
      window.removeEventListener('gps-storage-updated', refreshBackupsFromUnifiedStorage);
  }, []);

  const addLog = (entry: Omit<BackupRestoreLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: BackupRestoreLogEntry = {
      ...entry,
      id: `log-${Date.now()}`,
      timestamp: DateFormatter.formatDateTime(new Date()),
    };
    setLogs((prev) => {
      const next = [newEntry, ...prev].slice(0, 30);
      try {
        localStorage.setItem(LOG_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const students = StorageService.getStudents();
  const staff = StorageService.getStaff();
  const attendance = StorageService.getAttendance();
  const results = StorageService.getResults();
  const books = StorageService.getBooks();
  const gallery = StorageService.getGallery();
  const finances = StorageService.getFinances();
  const docs = StorageService.getOfficeDocs();

  const collectPtcExtras = (): Record<string, string> => {
    const map: Record<string, string> = {};
    for (const key of PTC_EXTRA_KEYS) {
      const val = localStorage.getItem(key);
      if (val) map[key] = val;
    }
    return map;
  };

  /**
   * Downloads a Blob directly without re-saving duplicate copies into IndexedDB.
   * Works cleanly in both web browsers and Android WebView APKs.
   */
  const downloadZipBlobDirectly = async (fileName: string, blob: Blob, mimeType = 'application/zip') => {
    // Write directly to Phone Storage Download/GPS Chambai Kohat/Backup/ inside Android APK
    // (uses AndroidBridge.saveFileToDownloadsSubfolder or classes.dex __GPS_SAVE_FILE__ MediaStore bridge)
    const nativeRes = await saveBlobToNativeAndroidPhoneStorage(
      fileName,
      blob,
      mimeType,
      CANONICAL_BACKUP_FOLDER
    );
    if (nativeRes.handled) {
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.dataset.universalBypass = 'true';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        link.remove();
      } catch {
        // ignore
      }
    }, 2000);
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  /**
   * Generates a complete verified v2 Full School ZIP Backup (JSON categories + binary files),
   * verifies central directory/entries, saves ONCE to GPS Chambai Kohat/Backup, and downloads cleanly.
   */
  const createFullZipBackupInternal = async (
    isSafetyPreRestore: boolean = false
  ): Promise<{
    ok: boolean;
    fileName: string;
    archiveSizeBytes: number;
    fileCount: number;
    blob: Blob;
    savedInVault: boolean;
  }> => {
    const rawJson = StorageService.exportDatabaseJSON();

    let allStoredFiles: StoredFileEntry[] = [];
    try {
      allStoredFiles = await StorageFolderService.getAllFiles();
    } catch {
      allStoredFiles = [];
    }

    const ptcExtras = collectPtcExtras();

    let importedFontsMeta: unknown[] = [];
    try {
      importedFontsMeta = CustomFontService.getImportedFonts();
    } catch {
      importedFontsMeta = [];
    }

    const domainLocalStorage = collectDomainLocalStorageSnapshot();

    let awardListState: unknown = null;
    try {
      awardListState = loadAwardListState();
    } catch {
      awardListState = null;
    }

    let scanLibraryMeta: unknown[] = [];
    try {
      const rawScan = localStorage.getItem('gps_chambai_scan_library_v1');
      if (rawScan) scanLibraryMeta = JSON.parse(rawScan);
    } catch {
      scanLibraryMeta = [];
    }

    const res = await createFullVerifiedZipBackup({
      databaseJson: rawJson,
      storedFiles: allStoredFiles,
      domainLocalStorage,
      ptcExtras,
      importedFontsMeta,
      awardListState,
      scanLibraryMeta,
      isSafetyPreRestore,
      onProgress: (ev) => setProgress(ev),
    });

    // Save ONCE into canonical Backup vault (never triple-duplicate multi-MB blobs in IndexedDB)
    let savedInVault = false;
    try {
      await StorageFolderService.saveFileToFolder({
        folderPath: CANONICAL_BACKUP_FOLDER,
        fileName: res.fileName,
        dataUrlOrContent: res.blob,
        mimeType: 'application/zip',
        moduleName: isSafetyPreRestore ? 'Backup & Restore (Safety Snapshot)' : 'Backup & Restore',
      });
      savedInVault = true;
    } catch (vaultErr) {
      console.warn('Backup vault save skipped (proceeding with direct download):', vaultErr);
    }

    if (!isSafetyPreRestore) {
      await downloadZipBlobDirectly(res.fileName, res.blob, 'application/zip');
    }

    addLog({
      action: isSafetyPreRestore ? 'Safety Pre-Restore Backup' : 'Full ZIP Backup',
      filename: res.fileName,
      targetFolder: CANONICAL_BACKUP_FOLDER,
      recordSummary: `${students.length} Students, ${staff.length} Staff, ${finances.length} PTC, ${res.manifest.fileCount} Binary Files (${formatByteSize(res.archiveSizeBytes)})`,
    });

    await refreshBackupsFromUnifiedStorage();
    return {
      ok: true,
      fileName: res.fileName,
      archiveSizeBytes: res.archiveSizeBytes,
      fileCount: res.manifest.fileCount,
      blob: res.blob,
      savedInVault,
    };
  };

  const handleFullZipBackup = async () => {
    setBusy(true);
    setStatusMsg(null);
    setProgress({ stage: 'preparing_db', percent: 5, message: 'Starting Full ZIP Backup...' });
    try {
      const res = await createFullZipBackupInternal(false);
      setStatusMsg({
        type: 'success',
        text: res.savedInVault
          ? `Verified Full Backup "${res.fileName}" (${formatByteSize(res.archiveSizeBytes)}, ${res.fileCount} files) saved to ${CANONICAL_BACKUP_FOLDER}/ & downloaded!`
          : `Verified Full Backup "${res.fileName}" (${formatByteSize(res.archiveSizeBytes)}, ${res.fileCount} files) downloaded!`,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setStatusMsg({
        type: 'error',
        text: `Full ZIP Backup failed: ${detail}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleJsonBackup = async () => {
    setBusy(true);
    try {
      const rawJson = StorageService.exportDatabaseJSON();
      const blob = new Blob([rawJson], { type: 'application/json;charset=utf-8' });
      const ts = buildBackupTimestamp();
      const filename = `GPS_Chambai_Database_Backup_${ts}.json`;
      saveFileToModuleFolder(CANONICAL_BACKUP_FOLDER, filename, blob, 'application/json');
      await StorageFolderService.saveFileToFolder({
        folderPath: CANONICAL_RESTORE_FOLDER,
        fileName: filename,
        dataUrlOrContent: blob,
        mimeType: 'application/json',
        moduleName: 'Backup & Restore',
      });

      addLog({
        action: 'JSON Backup',
        filename,
        targetFolder: CANONICAL_BACKUP_FOLDER,
        recordSummary: `${students.length} Students, ${staff.length} Staff, ${finances.length} PTC Records`,
      });
      await refreshBackupsFromUnifiedStorage();
      setStatusMsg({
        type: 'success',
        text: `Database JSON backup "${filename}" saved to ${CANONICAL_BACKUP_FOLDER}/!`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: `JSON Backup failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const inspectAndStageBackupBlob = async (
    blobOrFile: Blob,
    fileName: string,
    sourceLabel: string
  ) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const inspected = await inspectBackupArchive(blobOrFile, fileName, sourceLabel);
      if (!inspected.valid) {
        setStatusMsg({
          type: 'error',
          text: inspected.error || 'Selected file is not a valid GPS Chambai backup.',
        });
        return;
      }

      const hasNewerCurrentRecords =
        students.length > inspected.studentCount || finances.length > inspected.ptcTxCount;

      setStagedRestore({
        ...inspected,
        hasNewerCurrentRecords,
      });
      setConfirmOverwriteNewer(!hasNewerCurrentRecords);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: `Backup validation failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFileSelectedFromPhone = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const inspected = await inspectBackupArchive(file, file.name, 'Phone Storage');
    if (!inspected.valid) {
      setStatusMsg({
        type: 'error',
        text: inspected.error || 'Invalid or corrupted backup file rejected safely.',
      });
      return;
    }

    try {
      await StorageFolderService.saveFileToFolder({
        folderPath: CANONICAL_RESTORE_FOLDER,
        fileName: file.name,
        dataUrlOrContent: file,
        mimeType: file.type || 'application/zip',
        moduleName: 'Restore From Phone Storage',
      });
    } catch {
      // non-fatal if storage mirror fails
    }

    const hasNewerCurrentRecords =
      students.length > inspected.studentCount || finances.length > inspected.ptcTxCount;

    setStagedRestore({
      ...inspected,
      hasNewerCurrentRecords,
    });
    setConfirmOverwriteNewer(!hasNewerCurrentRecords);
  };

  const entryToBlob = (entry: StoredFileEntry): Blob => {
    const { bytes, mimeType } = dataUrlOrContentToBytes(
      entry.dataUrl || '',
      entry.mimeType || 'application/zip'
    );
    return new Blob([bytes as BlobPart], { type: mimeType });
  };

  const handleStageStoredBackup = async (entry: StoredFileEntry) => {
    try {
      const blob = entryToBlob(entry);
      await inspectAndStageBackupBlob(blob, entry.fileName, `${entry.folderPath}/`);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: `Could not read stored backup "${entry.fileName}": ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const handleDownloadStoredBackup = async (entry: StoredFileEntry) => {
    try {
      const blob = entryToBlob(entry);
      await downloadZipBlobDirectly(entry.fileName, blob, entry.mimeType || 'application/zip');
      setStatusMsg({
        type: 'success',
        text: `Downloaded "${entry.fileName}" (${formatByteSize(blob.size)}).`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: `Could not download "${entry.fileName}": ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  };

  const handleShareStoredBackup = async (entry: StoredFileEntry) => {
    try {
      await shareDocumentOrFile({
        title: entry.fileName,
        text: `GPS Chambai Kohat Backup (${entry.folderPath})`,
        dataUrl: entry.dataUrl,
        fileName: entry.fileName,
        mimeType: entry.mimeType || 'application/zip',
      });
    } catch {
      await handleDownloadStoredBackup(entry);
    }
  };

  const handleExecuteConfirmedRestore = async () => {
    if (!stagedRestore) return;
    if (stagedRestore.hasNewerCurrentRecords && !confirmOverwriteNewer) {
      setStatusMsg({
        type: 'error',
        text: 'Please confirm overwriting current records before proceeding with restoration.',
      });
      return;
    }

    setBusy(true);
    setStatusMsg(null);
    try {
      const safetyRes = await createFullZipBackupInternal(true);

      const importedOk = StorageService.importDatabaseJSON(stagedRestore.rawPayloadJson);
      if (!importedOk) {
        setStatusMsg({
          type: 'error',
          text: 'Failed to import database records: invalid or incompatible backup format.',
        });
        setBusy(false);
        return;
      }

      // Restore full gps_chambai_* domain keys (Award List, Fonts, Scan Library, Camera stickers, etc.)
      if (stagedRestore.domainLocalStorage) {
        Object.entries(stagedRestore.domainLocalStorage).forEach(([k, v]) => {
          if (k.startsWith('gps_chambai_') && typeof v === 'string') {
            try {
              localStorage.setItem(k, v);
            } catch {
              // ignore individual quota failure
            }
          }
        });
      }

      if (stagedRestore.ptcExtras) {
        Object.entries(stagedRestore.ptcExtras).forEach(([k, v]) => {
          if (typeof v === 'string') {
            try {
              localStorage.setItem(k, v);
            } catch {
              // ignore
            }
          }
        });
      }

      let restoredFilesCount = 0;
      if (stagedRestore.storedFilesArray.length > 0) {
        restoredFilesCount = await StorageFolderService.restoreFileEntries(
          stagedRestore.storedFilesArray
        );
      }

      addLog({
        action: 'Restore Completed',
        filename: stagedRestore.fileName,
        targetFolder: CANONICAL_RESTORE_FOLDER,
        recordSummary: `Restored ${stagedRestore.studentCount} Students, ${stagedRestore.staffCount} Staff, ${stagedRestore.ptcTxCount} PTC, ${restoredFilesCount} Files (Safety snapshot: ${safetyRes.fileName})`,
      });

      setStatusMsg({
        type: 'success',
        text: `Restoration successful from "${stagedRestore.fileName}" (${restoredFilesCount} file(s) restored)! Safety snapshot saved as "${safetyRes.fileName}".`,
      });
      setStagedRestore(null);
      window.dispatchEvent(new CustomEvent('gps-students-updated'));
      window.dispatchEvent(new CustomEvent('gps-staff-updated'));
      window.dispatchEvent(new CustomEvent('gps-ptc-updated'));
      window.dispatchEvent(new CustomEvent('gps-results-updated'));
      window.dispatchEvent(new CustomEvent('gps-storage-updated'));
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: `Restore failed safely: ${err instanceof Error ? err.message : String(err)}. Your previous data was protected by the safety snapshot.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePrintBackupCertificate = () => {
    const html = `
      <div style="margin-bottom:14px;padding:12px;border:1px solid #065f46;border-radius:8px;background:#ecfdf5;">
        <strong>Unified Phone Storage Location:</strong> Internal Storage / GPS Chambai Kohat / Backup &amp; Restore
      </div>
      <table>
        <thead>
          <tr><th>Module / Database Table</th><th>Active Records</th><th>Unified Destination Folder</th></tr>
        </thead>
        <tbody>
          <tr><td>Student Admission &amp; Enrolment</td><td>${students.length} Students</td><td>${CANONICAL_BACKUP_FOLDER}/</td></tr>
          <tr><td>Teaching &amp; Support Staff</td><td>${staff.length} Staff Members</td><td>${CANONICAL_BACKUP_FOLDER}/</td></tr>
          <tr><td>Attendance Registers</td><td>${attendance.length} Entries</td><td>GPS Chambai Kohat/Reports/</td></tr>
          <tr><td>Examination &amp; DMC Results</td><td>${results.length} Result Cards</td><td>GPS Chambai Kohat/Reports/</td></tr>
          <tr><td>Books &amp; Teaching Guides</td><td>${books.length} Items</td><td>GPS Chambai Kohat/Books/</td></tr>
          <tr><td>School Gallery Photos &amp; Videos</td><td>${gallery.length} Media Items</td><td>GPS Chambai Kohat/Pictures/</td></tr>
          <tr><td>PTC Financial Ledger &amp; Distributions</td><td>${finances.length} Transactions</td><td>GPS Chambai Kohat/PTC Fund/</td></tr>
          <tr><td>Office Notifications, Orders &amp; Performas</td><td>${docs.length} Documents</td><td>GPS Chambai Kohat/Documents/</td></tr>
        </tbody>
      </table>
    `;
    printHtmlDocument(
      'School Data Backup Verification Report',
      html,
      'portrait',
      true,
      'GPS Chambai Kohat/Reports'
    );
  };

  const handleSaveBackupReportPdf = () => {
    const rows = [
      ['Student Admission & Enrolment', `${students.length} Students`, CANONICAL_BACKUP_FOLDER],
      ['Teaching & Support Staff', `${staff.length} Staff Members`, CANONICAL_BACKUP_FOLDER],
      ['Attendance Registers', `${attendance.length} Entries`, 'GPS Chambai Kohat/Reports'],
      ['Examination & DMC Results', `${results.length} Result Cards`, 'GPS Chambai Kohat/Reports'],
      ['Books & Teaching Guides', `${books.length} Items`, 'GPS Chambai Kohat/Books'],
      ['School Gallery Media', `${gallery.length} Items`, 'GPS Chambai Kohat/Pictures'],
      ['PTC Financial Ledger', `${finances.length} Transactions`, 'GPS Chambai Kohat/PTC Fund'],
      ['Office Documents', `${docs.length} Documents`, 'GPS Chambai Kohat/Documents'],
    ];
    const res = exportAndSaveRealPdf(
      'School Data Backup Verification Report',
      ['Module / Database Table', 'Active Records', 'Unified Storage Path'],
      rows,
      `GPS_Chambai_Backup_Verification_${DateFormatter.todayFormatted()}.pdf`,
      'GPS Chambai Kohat/Reports'
    );
    setStatusMsg({
      type: 'success',
      text: `Saved ${res.filename} to Internal Storage/${res.folderPath}`,
    });
  };

  useModuleBottomActions(
    'other_backup',
    [
      {
        id: 'back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={15} />,
        variant: 'neutral',
        onClick: onBack,
      },
      {
        id: 'backup_zip_now',
        label: 'Backup ZIP',
        labelUr: 'بیک اپ',
        icon: <FileArchive size={15} />,
        variant: 'primary',
        disabled: busy,
        onClick: handleFullZipBackup,
      },
      {
        id: 'authorize_folder',
        label: phoneStorageStatus.isConnected ? 'Synced' : 'Link Folder',
        labelUr: 'فولڈر لنک',
        icon: <FolderSync size={15} />,
        variant: 'warning',
        onClick: async () => {
          const res = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
          setPhoneStorageStatus(res.status);
          setStatusMsg({ type: res.ok ? 'success' : 'error', text: res.message });
        },
      },
      {
        id: 'print_backup_report',
        label: 'Print Report',
        labelUr: 'پرنٹ',
        icon: <ShieldCheck size={15} />,
        variant: 'neutral',
        onClick: handlePrintBackupCertificate,
        overflowOnly: true,
      },
      {
        id: 'pdf_backup_report',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'secondary',
        onClick: handleSaveBackupReportPdf,
        overflowOnly: true,
      },
    ],
    [busy, phoneStorageStatus.isConnected, lang]
  );

  return (
    <div className="space-y-4 pb-8" data-testid="backup-restore-submodule">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-3xl p-4 shadow-lg border border-emerald-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
            Unified ZIP Backup &amp; Restore • v1.6.4
          </span>
          <UniversalFilePicker
            category="all"
            targetFolder={CANONICAL_BACKUP_FOLDER}
            moduleName="Backup & Restore"
            compact
            lang={lang}
            onImported={() => refreshBackupsFromUnifiedStorage()}
          />
        </div>

        <div className="flex items-center gap-3 mt-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold">
              {lang === 'ur'
                ? 'مرکزی زپ بیک اپ اور ری سٹور سسٹم'
                : 'Verified ZIP Backup & Safe Restore Center'}
            </h2>
            <p className="text-xs text-emerald-200/80">
              Saves verified v2 ZIP archives to{' '}
              <span className="font-black text-amber-300">
                Internal Storage/{CANONICAL_BACKUP_FOLDER}/
              </span>{' '}
              and restores safely from{' '}
              <span className="font-black text-amber-300">{CANONICAL_RESTORE_FOLDER}/</span>
            </p>
          </div>
        </div>

        {busy && progress && (
          <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-200">
              <span>{progress.message}</span>
              <span className="tabular-nums">{progress.percent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Status Alert */}
      {statusMsg && (
        <div
          data-testid="backup-status-alert"
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-bold ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Database Inventory */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Live School Records &amp; Files Included in Full ZIP Backup
            </h3>
          </div>
          <span className="text-[11px] font-bold text-emerald-700">
            Destination: Internal Storage/{CANONICAL_BACKUP_FOLDER}/
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Students', count: students.length, color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
            { label: 'Staff & Teachers', count: staff.length, color: 'bg-blue-50 text-blue-800 border-blue-200' },
            { label: 'Attendance Logs', count: attendance.length, color: 'bg-amber-50 text-amber-800 border-amber-200' },
            { label: 'Exam Results', count: results.length, color: 'bg-purple-50 text-purple-800 border-purple-200' },
            { label: 'Books & Guides', count: books.length, color: 'bg-teal-50 text-teal-800 border-teal-200' },
            { label: 'Gallery Media', count: gallery.length, color: 'bg-pink-50 text-pink-800 border-pink-200' },
            { label: 'PTC Fund Records', count: finances.length, color: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
            { label: 'Office Documents', count: docs.length, color: 'bg-slate-100 text-slate-800 border-slate-300' },
          ].map((item) => (
            <div key={item.label} className={`p-2.5 rounded-xl border ${item.color}`}>
              <div className="text-base font-black tabular-nums">{item.count}</div>
              <div className="text-[11px] font-bold opacity-85">{item.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. Full ZIP Backup */}
        <div className="bg-white rounded-2xl p-4 border-2 border-emerald-500/40 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2.5">
              <FileArchive className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-black text-slate-900">1. Create Full Backup (ZIP)</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Creates a verified DEFLATE ZIP containing complete database JSONs, Award List edits,
              Settings, Scan Library, and all uploaded binary files inside{' '}
              <span className="font-bold text-slate-700">
                {CANONICAL_BACKUP_FOLDER}/
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            data-testid="create-full-zip-backup-btn"
            onClick={handleFullZipBackup}
            disabled={busy}
            className="mt-4 w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Create &amp; Verify Full ZIP Backup</span>
          </button>
        </div>

        {/* 2. JSON Database Backup */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center mb-2.5">
              <FileJson className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-black text-slate-900">2. Export Database Snapshot (.JSON)</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Saves a fast JSON snapshot of all database tables directly inside{' '}
              <span className="font-bold text-slate-700">{CANONICAL_BACKUP_FOLDER}/</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleJsonBackup}
            disabled={busy}
            className="mt-4 w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Save JSON Backup</span>
          </button>
        </div>

        {/* 3. Restore Backup */}
        <div className="bg-white rounded-2xl p-4 border-2 border-amber-500/40 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center mb-2.5">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-black text-slate-900">3. Restore Backup (.ZIP or .JSON)</h3>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Verifies archive integrity, previews record &amp; file counts, saves a safety ZIP
              snapshot first, and safely rejects corrupted/invalid files.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,.json,application/zip,application/json"
              onChange={handleRestoreFileSelectedFromPhone}
              className="hidden"
            />
            <button
              type="button"
              data-testid="select-backup-restore-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="mt-4 w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Select Backup from Phone Storage</span>
            </button>
          </div>
        </div>
      </div>

      {/* Staged Restore Preview & Integrity Validation Panel */}
      {stagedRestore && (
        <div
          data-testid="staged-restore-panel"
          className="bg-amber-50/90 border-2 border-amber-500 rounded-3xl p-4 shadow-md space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="w-5 h-5 text-amber-700" />
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Backup Preview &amp; Integrity Verification Ready
                </h3>
                <p className="text-[11px] font-semibold text-slate-600">
                  File: <span className="font-black">{stagedRestore.fileName}</span> (
                  {stagedRestore.fileSizeFormatted}) • Source: {stagedRestore.sourceLabel}
                </p>
              </div>
            </div>
            <span className="text-[11px] font-bold text-emerald-800">
              Integrity Verified · v{stagedRestore.backupVersion} (Format {stagedRestore.backupFormatVersion})
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <div className="text-[10px] font-bold text-slate-500">Backup Date</div>
              <div className="text-xs font-black text-slate-900 mt-0.5">
                {DateFormatter.formatDateTime(stagedRestore.exportedAt)}
              </div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <div className="text-[10px] font-bold text-slate-500">Students</div>
              <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
                {stagedRestore.studentCount}
              </div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <div className="text-[10px] font-bold text-slate-500">Staff Records</div>
              <div className="text-sm font-black text-blue-700 tabular-nums mt-0.5">
                {stagedRestore.staffCount}
              </div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <div className="text-[10px] font-bold text-slate-500">PTC &amp; Results</div>
              <div className="text-sm font-black text-indigo-700 tabular-nums mt-0.5">
                {stagedRestore.ptcTxCount} / {stagedRestore.examResultCount}
              </div>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-amber-200">
              <div className="text-[10px] font-bold text-slate-500">Binary Files</div>
              <div className="text-sm font-black text-amber-800 tabular-nums mt-0.5">
                {stagedRestore.attachedFilesCount}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-3 border border-amber-200 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Automatic Safety Snapshot: Before restoring, a full verified ZIP backup of your current
                data will be saved in <code className="font-black">{CANONICAL_BACKUP_FOLDER}/</code>.
              </span>
            </div>

            {stagedRestore.hasNewerCurrentRecords && (
              <label className="flex items-center gap-2 text-rose-800 font-bold cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={confirmOverwriteNewer}
                  onChange={(e) => setConfirmOverwriteNewer(e.target.checked)}
                />
                <span>
                  Current app has more/newer records than this backup. I confirm replacing current
                  records after creating the automatic safety snapshot.
                </span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setStagedRestore(null)}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-black cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="confirm-safe-restore-btn"
              disabled={busy || (stagedRestore.hasNewerCurrentRecords && !confirmOverwriteNewer)}
              onClick={handleExecuteConfirmedRestore}
              className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Safe Restore Now</span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Backups inside Backup & Restore folders */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Saved Backups ({availableFolderBackups.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-[11px] font-black text-blue-700 hover:underline cursor-pointer"
          >
            + Browse Other Backup from Phone Storage
          </button>
        </div>

        {availableFolderBackups.length === 0 ? (
          <p className="text-xs text-slate-400 italic">
            No backups stored in {CANONICAL_BACKUP_FOLDER} yet. Click &ldquo;Create &amp; Verify Full ZIP Backup&rdquo; above to create one.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {availableFolderBackups.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-black text-slate-800 truncate">{item.fileName}</div>
                  <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="font-bold text-emerald-700">{item.folderPath}/</span>
                    <span>·</span>
                    <span className="tabular-nums font-bold">
                      {StorageFolderService.formatFileSize(item.sizeBytes || item.fileSize)}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {DateFormatter.formatDateTime(item.createdAt)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDownloadStoredBackup(item)}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    title="Download ZIP"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareStoredBackup(item)}
                    className="px-2.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                    title="Share Backup"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStageStoredBackup(item)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview &amp; Restore</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backup & Restore Activity Log */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Recent Backup &amp; Restore Activity Log
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Official Seed</span>
          </button>
        </div>

        {showResetConfirm && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-rose-800">
              Reset all data to official GPS Chambai default seed records? A safety ZIP backup will be created first.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  setBusy(true);
                  createFullZipBackupInternal(true).finally(() => {
                    StorageService.resetToDefaults();
                    addLog({
                      action: 'Factory Reset',
                      filename: 'Official Seed Restored',
                      targetFolder: CANONICAL_BACKUP_FOLDER,
                      recordSummary: 'Reset to default school dataset after creating safety backup',
                    });
                    window.location.reload();
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}

        {logs.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No backups generated in this session yet.</p>
        ) : (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-black text-slate-800">{log.action}:</span>{' '}
                  <span className="font-mono text-emerald-800">{log.filename}</span>
                  <div className="text-[11px] text-slate-500">
                    {log.recordSummary} · Folder: <span className="font-bold">{log.targetFolder}/</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-slate-400">{log.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
