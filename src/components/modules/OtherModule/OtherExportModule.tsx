import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  FolderSync,
  HardDrive,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { StorageService } from '../../../services/storage';
import { UniversalDownloadService } from '../../../services/universalDownloadService';
import {
  ModuleFolderNode,
  PhoneStorageConnectionStatus,
  StorageFolderService,
  StoredFileRecord,
  UNIFIED_ROOT_FOLDER,
} from '../../../services/storageFolderService';
import { FontPreferenceStorage } from '../../../services/fontManager';
import { triggerDirectDownload } from '../../../services/printAndFileService';
import { DocumentPreviewModal, PreviewableFilePayload } from '../../common/DocumentPreviewModal';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { DateFormatter } from '../../../utils/dateFormatter';

interface OtherExportModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
}

const EXPORT_NAMESPACE_KEY = 'gps_chambai_other_export_settings_v1';

export const OtherExportModule: React.FC<OtherExportModuleProps> = ({
  lang,
  onBack,
}) => {
  const [phoneStatus, setPhoneStatus] = useState<PhoneStorageConnectionStatus>({
    isConnected: false,
    mode: 'indexeddb_sandbox',
    directoryName: UNIFIED_ROOT_FOLDER,
    displayPath: 'Internal Storage/GPS Chambai Kohat',
    subfoldersReady: false,
  });
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [studentCount, setStudentCount] = useState<number>(0);
  const [staffCount, setStaffCount] = useState<number>(0);

  // Module-wise folder browser state
  const [folderTree, setFolderTree] = useState<ModuleFolderNode[]>(() =>
    StorageFolderService.getModuleFolderTree()
  );
  const [allFiles, setAllFiles] = useState<StoredFileRecord[]>([]);
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>(
    `${UNIFIED_ROOT_FOLDER}/Admission`
  );
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFilePayload | null>(null);
  const [organizePreview, setOrganizePreview] = useState<
    Array<{ id: string; fileName: string; fromFolder: string; toFolder: string }> | null
  >(null);

  useOverlayBackHandler(
    Boolean(organizePreview),
    () => setOrganizePreview(null),
    'storage_organize_preview'
  );

  const refreshStorageSummary = async (silent = false) => {
    setIsRefreshing(true);
    try {
      const summary = await StorageFolderService.refreshModuleFolder();
      setPhoneStatus(summary.status);
      setAllFiles(summary.files);
      setFolderTree(summary.folders);
      if (!silent) {
        setStatusNotice(
          lang === 'ur'
            ? `اسٹوریج ریفریش ہو گیا: ${summary.files.length} فائلیں موجود ہیں۔`
            : `Refreshed phone storage index: ${summary.files.length} file(s) across ${summary.folders.length} module folders.`
        );
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void refreshStorageSummary(true);
    const students = StorageService.getStudents();
    const staff = StorageService.getStaff();
    setStudentCount(students.length);
    setStaffCount(staff.length);
    const onUpdated = () => {
      void refreshStorageSummary(true);
    };
    window.addEventListener('gps-storage-updated', onUpdated);
    return () => window.removeEventListener('gps-storage-updated', onUpdated);
  }, []);

  const totalStorageBytes = useMemo(
    () => allFiles.reduce((acc, f) => acc + (f.sizeBytes || f.fileSize || 0), 0),
    [allFiles]
  );

  const totalFolderCount = useMemo(
    () =>
      folderTree.reduce((acc, node) => acc + 1 + node.subfolders.length, 0),
    [folderTree]
  );

  const filesInSelectedFolder = useMemo(() => {
    const prefix = selectedFolderPath.toLowerCase();
    return allFiles.filter((f) => {
      const fp = (f.folderPath || '').toLowerCase();
      return fp === prefix || fp.startsWith(`${prefix}/`);
    });
  }, [allFiles, selectedFolderPath]);

  const recordExportEvent = (exportType: string) => {
    try {
      localStorage.setItem(
        EXPORT_NAMESPACE_KEY,
        JSON.stringify({
          lastExportType: exportType,
          lastExportedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  };

  const handleConnectPhoneStorage = async () => {
    const res = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
    setPhoneStatus(res.status);
    setStatusNotice(res.message);
    if (res.ok) {
      await refreshStorageSummary(true);
    }
  };

  const handlePreviewOrganizeFiles = async () => {
    const proposals = await StorageFolderService.previewOrganizeRootFiles();
    if (proposals.length === 0) {
      setStatusNotice(
        lang === 'ur'
          ? 'تمام فائلیں پہلے سے اپنے متعلقہ ماڈیول فولڈرز میں محفوظ ہیں۔'
          : 'All existing files are already organized into their module-wise subfolders.'
      );
      return;
    }
    setOrganizePreview(proposals);
  };

  const handleConfirmOrganizeFiles = async () => {
    if (!organizePreview) return;
    const count = await StorageFolderService.organizeRootFiles(
      organizePreview.map((p) => p.id)
    );
    setOrganizePreview(null);
    await refreshStorageSummary(true);
    setStatusNotice(
      lang === 'ur'
        ? `${count} فائلیں محفوظ طریقے سے ماڈیول فولڈرز میں منتقل کر دی گئیں۔`
        : `Organized ${count} file(s) safely into their canonical module subfolders.`
    );
  };

  const handleExportFullDatabaseJson = async () => {
    const rawDbJson = StorageService.exportDatabaseJSON();
    const payload = {
      app: 'GPS Chambai School Management System',
      version: '1.6.4',
      exportedAt: new Date().toISOString(),
      database: JSON.parse(rawDbJson),
    };
    const jsonString = JSON.stringify(payload, null, 2);
    const stamp = DateFormatter.todayFormatted();
    const fileName = `GPS_Chambai_Full_Database_${stamp}.json`;

    await UniversalDownloadService.triggerBlobOrDataDownload(
      fileName,
      jsonString,
      'application/json'
    );
    await StorageFolderService.saveFileToFolder({
      folderPath: 'GPS Chambai Kohat/Backup',
      fileName,
      dataUrlOrContent: jsonString,
      mimeType: 'application/json',
      moduleName: 'Backup',
    });
    recordExportEvent('full_database_json');
    setStatusNotice(
      lang === 'ur'
        ? `مکمل اسکول ڈیٹا بیس (${fileName}) فون اسٹوریج میں محفوظ ہو گیا۔`
        : `Exported full school database (${fileName}) directly to GPS Chambai Kohat/Backup.`
    );
  };

  const handleExportStudentsCsv = async () => {
    const students = StorageService.getStudents();
    const headers = [
      'Admission No',
      'Student Name',
      'Father Name',
      'Class',
      'Date of Birth',
      'Form-B / CNIC',
      'Father CNIC',
      'Contact No',
      'Status',
    ];
    const rows = students.map((s) =>
      [
        s.admissionNo || '',
        s.name || '',
        s.fatherName || '',
        s.className || '',
        DateFormatter.format(s.dob, ''),
        s.bFormNo || '',
        s.fatherCnic || '',
        s.contactNo || s.mobileNo || '',
        s.status || 'Active',
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const stamp = DateFormatter.todayFormatted();
    const fileName = `GPS_Chambai_Students_Register_${stamp}.csv`;

    await UniversalDownloadService.triggerBlobOrDataDownload(
      fileName,
      csvContent,
      'text/csv;charset=utf-8'
    );
    await StorageFolderService.saveFileToFolder({
      folderPath: 'GPS Chambai Kohat/Students/Student Reports',
      fileName,
      dataUrlOrContent: csvContent,
      mimeType: 'text/csv',
      moduleName: 'Students',
    });
    recordExportEvent('students_csv');
    setStatusNotice(
      lang === 'ur'
        ? `طلباء کا رجسٹر (${fileName}) فون اسٹوریج میں محفوظ ہو گیا۔`
        : `Exported students register (${fileName}) to GPS Chambai Kohat/Students/Student Reports.`
    );
  };

  const handleExportTypographySettings = async () => {
    const jsonString = FontPreferenceStorage.exportBackupJson();
    const stamp = DateFormatter.todayFormatted();
    const fileName = `GPS_Chambai_Font_Settings_${stamp}.json`;
    await UniversalDownloadService.triggerBlobOrDataDownload(
      fileName,
      jsonString,
      'application/json'
    );
    await StorageFolderService.saveFileToFolder({
      folderPath: 'GPS Chambai Kohat/Fonts',
      fileName,
      dataUrlOrContent: jsonString,
      mimeType: 'application/json',
      moduleName: 'Fonts',
    });
    recordExportEvent('typography_json');
    setStatusNotice(
      lang === 'ur'
        ? `فونٹ سیٹنگز (${fileName}) فون اسٹوریج میں محفوظ ہو گئیں۔`
        : `Exported typography & font settings (${fileName}) to GPS Chambai Kohat/Fonts.`
    );
  };

  const handleDownloadStoredFile = async (entry: StoredFileRecord) => {
    const raw = entry.dataUrl || (await StorageFolderService.getFileDataUrl(entry.id));
    if (!raw) {
      setStatusNotice(`Could not load content for ${entry.fileName}`);
      return;
    }
    triggerDirectDownload(entry.fileName, raw, entry.mimeType);
    setStatusNotice(`Downloaded ${entry.fileName}`);
  };

  return (
    <div
      data-testid="other-export-module-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0D9488] to-[#0F766E] text-white px-4 py-3.5 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0 cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Share2 size={18} className="text-teal-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'فون اسٹوریج اور ایکسپورٹ' : 'Phone Storage & Export'}
                </h1>
              </div>
              <p className="text-[11px] text-teal-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'ماڈیول وائز فولڈرز: GPS Chambai Kohat'
                  : 'Module-Wise Storage Folders • GPS Chambai Kohat'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshStorageSummary(false)}
            disabled={isRefreshing}
            className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{lang === 'ur' ? 'ریفریش' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-3.5 pt-4 space-y-4">
        {statusNotice && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Check size={15} className="text-emerald-600 shrink-0" />
              <span className="truncate">{statusNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice('')}
              className="text-[11px] font-black underline shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        {/* Phone Storage Summary & Module Subfolder Browser */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'ur'
                ? '1. فون اسٹوریج اور ماڈیول فولڈرز (GPS Chambai Kohat)'
                : '1. Phone Storage Root & Module Folders'}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                phoneStatus.isConnected
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {phoneStatus.isConnected ? 'Permission Granted' : 'Direct MediaStore / IndexedDB Active'}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-600/15 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                <HardDrive size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-slate-900 dark:text-slate-100 truncate">
                  {phoneStatus.displayPath || `Internal Storage/${UNIFIED_ROOT_FOLDER}`}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {totalFolderCount} Module Folders • {allFiles.length} Files •{' '}
                  {StorageFolderService.formatFileSize(totalStorageBytes)} used
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConnectPhoneStorage}
                className="flex-1 min-w-[180px] py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <FolderSync size={15} />
                <span>
                  {phoneStatus.isConnected
                    ? 'Reconnect / Verify Phone Folder'
                    : 'Link Phone Storage Folder'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handlePreviewOrganizeFiles()}
                className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Sparkles size={15} />
                <span>Organize Existing Files</span>
              </button>
            </div>
          </div>

          {/* Interactive Module Folder Tree */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
            <div className="md:col-span-5 max-h-72 overflow-y-auto pr-1 space-y-1">
              {folderTree.map((node) => {
                const moduleFull = `${UNIFIED_ROOT_FOLDER}/${node.moduleFolder}`;
                const moduleCount = allFiles.filter(
                  (f) =>
                    f.folderPath.toLowerCase() === moduleFull.toLowerCase() ||
                    f.folderPath.toLowerCase().startsWith(`${moduleFull.toLowerCase()}/`)
                ).length;
                const isSelectedModule =
                  selectedFolderPath.toLowerCase() === moduleFull.toLowerCase() ||
                  selectedFolderPath.toLowerCase().startsWith(`${moduleFull.toLowerCase()}/`);

                return (
                  <div key={node.moduleFolder} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedFolderPath(moduleFull)}
                      className={`w-full px-2.5 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        selectedFolderPath === moduleFull
                          ? 'bg-teal-600 text-white'
                          : isSelectedModule
                            ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                            : 'bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {isSelectedModule ? (
                          <FolderOpen size={14} className="shrink-0" />
                        ) : (
                          <Folder size={14} className="shrink-0" />
                        )}
                        <span className="truncate">
                          {node.labelEn}
                          {node.isDynamic ? ' (Custom)' : ''}
                        </span>
                      </span>
                      <span className="text-[10px] font-black opacity-80 shrink-0">
                        {moduleCount}
                      </span>
                    </button>

                    {node.subfolders.length > 0 && isSelectedModule && (
                      <div className="pl-5 space-y-0.5">
                        {node.subfolders.map((sub) => {
                          const subPath = `${moduleFull}/${sub}`;
                          const subCount = allFiles.filter(
                            (f) => f.folderPath.toLowerCase() === subPath.toLowerCase()
                          ).length;
                          return (
                            <button
                              key={subPath}
                              type="button"
                              onClick={() => setSelectedFolderPath(subPath)}
                              className={`w-full px-2.5 py-1.5 rounded-lg text-left text-[11px] font-semibold flex items-center justify-between gap-2 cursor-pointer ${
                                selectedFolderPath === subPath
                                  ? 'bg-teal-700 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <ChevronRight size={12} className="shrink-0" />
                                <span className="truncate">{sub}</span>
                              </span>
                              <span className="text-[10px] font-black opacity-80">{subCount}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Selected Folder File List */}
            <div className="md:col-span-7 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 flex flex-col max-h-72">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-black text-slate-800 dark:text-slate-200 truncate">
                  {selectedFolderPath}
                </div>
                <span className="text-[10px] font-black text-teal-700 dark:text-teal-300 shrink-0">
                  {filesInSelectedFolder.length} file(s)
                </span>
              </div>

              <div className="flex-1 overflow-y-auto pt-2 space-y-1.5">
                {filesInSelectedFolder.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-8 text-xs font-semibold text-slate-500">
                    <Folder size={24} className="mb-1.5 opacity-50" />
                    <span>No files saved in {selectedFolderPath} yet.</span>
                  </div>
                ) : (
                  filesInSelectedFolder.map((f) => (
                    <div
                      key={f.id}
                      className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {f.fileName}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {StorageFolderService.formatFileSize(f.sizeBytes || f.fileSize)} •{' '}
                          {f.folderPath}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              id: f.id,
                              title: f.fileName,
                              fileName: f.fileName,
                              mimeType: f.mimeType,
                              sizeLabel: StorageFolderService.formatFileSize(
                                f.sizeBytes || f.fileSize
                              ),
                              dataUrl: f.dataUrl,
                              storageFileId: f.id,
                              sourceModule: f.sourceModule || f.moduleName,
                            })
                          }
                          className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 cursor-pointer"
                          title="Preview"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadStoredFile(f)}
                          className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                          title="Download"
                        >
                          <Download size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Export Actions Grid */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'ur'
              ? '2. براہ راست فون اسٹوریج ایکسپورٹ'
              : '2. Direct Export to Module Phone Storage'}
          </h2>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              data-testid="export-full-database-btn"
              onClick={handleExportFullDatabaseJson}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-teal-50 dark:hover:bg-teal-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                  <Database size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                    {lang === 'ur'
                      ? 'مکمل اسکول ڈیٹا بیس بیک اپ (JSON)'
                      : 'Export Full School Database Backup (.JSON)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {studentCount} Students • {staffCount} Staff • Saves to GPS Chambai Kohat/Backup
                  </div>
                </div>
              </div>
              <Download size={17} className="text-teal-700 dark:text-teal-400 shrink-0" />
            </button>

            <button
              type="button"
              data-testid="export-students-csv-btn"
              onClick={handleExportStudentsCsv}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                    {lang === 'ur'
                      ? 'طلباء کا داخلہ رجسٹر ایکسپورٹ کریں (Excel / CSV)'
                      : 'Export Admitted Students Register (.CSV / Excel)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    All {studentCount} students • Saves to GPS Chambai Kohat/Students/Student Reports
                  </div>
                </div>
              </div>
              <Download size={17} className="text-emerald-700 dark:text-emerald-400 shrink-0" />
            </button>

            <button
              type="button"
              data-testid="export-typography-json-btn"
              onClick={handleExportTypographySettings}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-sky-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <FileText size={19} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                    {lang === 'ur'
                      ? 'فونٹ سیٹنگز بیک اپ ایکسپورٹ کریں (.JSON)'
                      : 'Export Font & Typography Settings (.JSON)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Saves to GPS Chambai Kohat/Fonts
                  </div>
                </div>
              </div>
              <Download size={17} className="text-sky-700 dark:text-sky-400 shrink-0" />
            </button>
          </div>
        </div>
      </div>

      {/* Preview + Confirm Organize Existing Files Dialog */}
      {organizePreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  Organize Existing Files into Module Folders
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  {organizePreview.length} file(s) will be grouped cleanly without deleting any data.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrganizePreview(null)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-1.5 pr-1">
              {organizePreview.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <div className="font-black text-slate-900 dark:text-slate-100 truncate">
                    {p.fileName}
                  </div>
                  <div className="text-[10.5px] font-semibold text-slate-500">
                    {p.fromFolder} → <span className="text-teal-700 dark:text-teal-300">{p.toFolder}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setOrganizePreview(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmOrganizeFiles()}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-black cursor-pointer"
              >
                Confirm &amp; Organize ({organizePreview.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {previewFile && (
        <DocumentPreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />
      )}
    </div>
  );
};
