import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Printer,
  Trash2,
  Upload,
  FileText,
  X,
  Download,
  Share2,
  Eye,
  Edit3,
  FolderSync,
  AlertTriangle,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { OfficeDocument } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  printHtmlDocument,
  readFileAsDataUrl,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  shareDocumentOrFile,
  triggerDirectDownload,
  SUPPORTED_UPLOAD_ACCEPT,
} from '../../../services/printAndFileService';
import {
  FileAvailabilityStatus,
  PhoneStorageConnectionStatus,
  StorageFolderService,
  StoredFileRecord,
} from '../../../services/storageFolderService';
import { getFileExtension } from '../../../services/universalFileService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { UniversalFilePicker } from '../../common/UniversalFilePicker';
import { DocumentPreviewModal, PreviewableFilePayload } from '../../common/DocumentPreviewModal';
import { useOverlayBackHandler } from '../../../services/navigationGuardService';
import { OtherFilesSubmodule } from './OtherFilesSubmodule';
import { DateFormatter } from '../../../utils/dateFormatter';

interface SubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
  initialTab?: 'office_docs' | 'other_files';
}

interface ExtendedOfficeDoc extends OfficeDocument {
  fileDataUrl?: string;
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  storageFileId?: string;
  sourceModule?: string;
}

export const OfficeDataSubmodule: React.FC<SubmoduleProps> = ({
  onBack,
  lang,
  initialTab = 'office_docs',
}) => {
  const [activeTab, setActiveTab] = useState<'office_docs' | 'other_files'>(initialTab);
  const [docs, setDocs] = useState<ExtendedOfficeDoc[]>([]);
  const [storageRecordsById, setStorageRecordsById] = useState<Record<string, StoredFileRecord>>({});
  const [phoneStatus, setPhoneStatus] = useState<PhoneStorageConnectionStatus>({
    isConnected: false,
    mode: 'indexeddb_sandbox',
    directoryName: 'GPS Chambai Kohat',
    displayPath: 'Internal Storage/GPS Chambai Kohat',
    subfoldersReady: false,
  });
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [isSyncingFolder, setIsSyncingFolder] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<PreviewableFilePayload | null>(null);
  const [renamingDoc, setRenamingDoc] = useState<ExtendedOfficeDoc | null>(null);
  const [renameText, setRenameText] = useState('');
  useOverlayBackHandler(showAddModal, () => setShowAddModal(false), 'office_add_modal');
  useOverlayBackHandler(Boolean(renamingDoc), () => setRenamingDoc(null), 'office_rename_modal');
  const [viewMode] = useViewMode('office_data', 'list');
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [refNo, setRefNo] = useState('GPSC/2026/101');
  const [date, setDate] = useState(() => DateFormatter.todayIso());
  const [category, setCategory] = useState<OfficeDocument['category']>('Circular');
  const [remarks, setRemarks] = useState('');
  const [uploadedFileMeta, setUploadedFileMeta] = useState<{
    fileName: string;
    sizeLabel: string;
    dataUrl: string;
    mimeType: string;
    fileId?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 3500);
  };

  const refresh = async () => {
    setDocs(StorageService.getOfficeDocs() as ExtendedOfficeDoc[]);
    const [files, status] = await Promise.all([
      StorageFolderService.getAllFiles(),
      StorageFolderService.getPhoneStorageConnectionStatus(),
    ]);
    const map: Record<string, StoredFileRecord> = {};
    files.forEach((f) => {
      map[f.id] = f;
    });
    setStorageRecordsById(map);
    setPhoneStatus(status);
  };

  const runFolderSync = async (silent = false) => {
    setIsSyncingFolder(true);
    try {
      const result = await StorageFolderService.reconcileWithAuthorizedFolder();
      if (!silent || result.removedIds.length > 0 || result.status === 'folder_revoked') {
        setSyncMessage(result.message);
      }
      await refresh();
    } finally {
      setIsSyncingFolder(false);
    }
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    void runFolderSync(true);
    const onDocsChanged = (): void => {
      void refresh();
    };
    const onStorageChanged = (): void => {
      void refresh();
    };
    window.addEventListener('gps-office-docs-updated', onDocsChanged);
    window.addEventListener('gps-storage-updated', onStorageChanged);
    return () => {
      window.removeEventListener('gps-office-docs-updated', onDocsChanged);
      window.removeEventListener('gps-storage-updated', onStorageChanged);
    };
  }, []);

  const handleReconnectFolder = async () => {
    const res = await StorageFolderService.authorizeRealPhoneGpsChambaiFolder();
    setPhoneStatus(res.status);
    setSyncMessage(res.message);
    if (res.ok) {
      await runFolderSync(false);
    }
  };

  const getFolderForCategory = (cat: OfficeDocument['category']) => {
    if (cat === 'Order') return 'Office Data/Order';
    if (cat === 'Circular') return 'Office Data/Notifications';
    return 'Office Data/Performa';
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const targetFolder = getFolderForCategory(category);
      const res = await readFileAsDataUrl(file, targetFolder, 'Office Data');
      setUploadedFileMeta({
        fileName: res.fileName,
        sizeLabel: res.sizeLabel,
        dataUrl: res.dataUrl,
        mimeType: res.mimeType,
        fileId: res.fileId,
      });
      if (!title) setTitle(res.fileName);
      showToast(`Loaded "${res.fileName}" (${res.sizeLabel}) into GPS Chambai/${targetFolder}`);
    } catch {
      showToast('Failed to read file');
    }
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newRecord: ExtendedOfficeDoc = {
      id: `od-${Date.now()}`,
      title: title.trim(),
      refNo: refNo.trim(),
      date,
      category,
      remarks: uploadedFileMeta
        ? `${remarks} [File: ${uploadedFileMeta.fileName} (${uploadedFileMeta.sizeLabel})]`.trim()
        : remarks,
      fileDataUrl: uploadedFileMeta?.dataUrl,
      fileName: uploadedFileMeta?.fileName,
      fileSize: uploadedFileMeta?.sizeLabel,
      mimeType: uploadedFileMeta?.mimeType,
      storageFileId: uploadedFileMeta?.fileId,
      sourceModule: 'Office Data',
    };
    StorageService.addOfficeDoc(newRecord);
    setTitle('');
    setRemarks('');
    setUploadedFileMeta(null);
    setShowAddModal(false);
    void refresh();
    showToast('Saved Office Document record');
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingDoc || !renameText.trim()) return;
    const nextTitle = renameText.trim();
    StorageService.saveOfficeDoc({
      ...renamingDoc,
      title: nextTitle,
    });
    if (renamingDoc.storageFileId) {
      await StorageFolderService.renameFile(renamingDoc.storageFileId, nextTitle);
    }
    setRenamingDoc(null);
    await refresh();
    showToast('Renamed Office Document');
  };

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        (d.title || '').toLowerCase().includes(q) ||
        (d.fileName || '').toLowerCase().includes(q) ||
        (d.refNo || '').toLowerCase().includes(q) ||
        (d.category || '').toLowerCase().includes(q) ||
        (d.remarks || '').toLowerCase().includes(q)
    );
  }, [docs, searchQuery]);

  const buildRegisterHtml = () => {
    const rows = docs
      .map(
        (d, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${d.refNo}</strong></td>
          <td>${DateFormatter.format(d.date)}</td>
          <td><strong>${d.title}</strong></td>
          <td>${d.category}</td>
          <td>${d.remarks}</td>
        </tr>
      `
      )
      .join('');

    return `
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Reference No</th>
            <th>Date</th>
            <th>Document Title</th>
            <th>Category</th>
            <th>Remarks / Attached File</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  };

  const handlePrintOfficeRegister = () => {
    printHtmlDocument(
      'Official School Dispatch & Office Record Register — GPS Chambai Kohat',
      buildRegisterHtml()
    );
  };

  const handleSaveRegisterPdf = async () => {
    await exportAndSaveRealPdf(
      'Official School Dispatch & Office Record Register — GPS Chambai Kohat',
      ['#', 'Ref No', 'Date', 'Document Title', 'Category', 'Remarks'],
      docs.map((d, i) => [
        String(i + 1),
        d.refNo,
        DateFormatter.format(d.date),
        d.title,
        d.category,
        d.remarks,
      ]),
      'GPS_Chambai_Office_Dispatch_Register.pdf',
      'Office Data/Notifications'
    );
    showToast('Saved PDF to GPS Chambai/Office Data/Notifications/');
  };

  const handleSaveRegisterDoc = async () => {
    await exportAndSaveWordDoc(
      'Official School Dispatch & Office Record Register — GPS Chambai Kohat',
      buildRegisterHtml(),
      'GPS_Chambai_Office_Dispatch_Register.doc',
      'Office Data/Notifications'
    );
    showToast('Saved Word Doc to GPS Chambai/Office Data/Notifications/');
  };

  const handleDownloadSingleDoc = async (doc: ExtendedOfficeDoc) => {
    const stored = doc.storageFileId ? storageRecordsById[doc.storageFileId] : undefined;
    const rawData = doc.fileDataUrl || (doc.storageFileId ? await StorageFolderService.getFileDataUrl(doc.storageFileId) : null);
    if (rawData) {
      triggerDirectDownload(doc.fileName || stored?.fileName || `${doc.title}.pdf`, rawData);
      showToast(`Downloaded ${doc.fileName || doc.title}`);
      return;
    }
    await exportAndSaveRealPdf(
      `Office Document — ${doc.title}`,
      ['Field', 'Detail'],
      [
        ['Document Title', doc.title],
        ['Reference Number', doc.refNo],
        ['Date', DateFormatter.format(doc.date)],
        ['Category', doc.category],
        ['Remarks', doc.remarks],
      ],
      `${doc.title.replace(/\s+/g, '_')}.pdf`,
      getFolderForCategory(doc.category)
    );
    showToast(`Saved PDF for ${doc.title}`);
  };

  const handleShareSingleDoc = async (doc: ExtendedOfficeDoc) => {
    const rawData =
      doc.fileDataUrl ||
      (doc.storageFileId ? await StorageFolderService.getFileDataUrl(doc.storageFileId) : undefined);
    await shareDocumentOrFile({
      title: doc.title,
      text: `GPS Chambai Office Document: ${doc.title} (Ref: ${doc.refNo}, Date: ${DateFormatter.format(doc.date)}) — ${doc.remarks}`,
      fileName: doc.fileName,
      dataUrl: rawData || undefined,
      mimeType: doc.mimeType,
    });
  };

  const handleOpenPreview = (doc: ExtendedOfficeDoc) => {
    const stored = doc.storageFileId ? storageRecordsById[doc.storageFileId] : undefined;
    setPreviewPayload({
      id: doc.id,
      title: doc.title,
      fileName: doc.fileName || stored?.fileName || doc.title,
      mimeType: doc.mimeType || stored?.mimeType,
      sizeLabel: doc.fileSize,
      dataUrl: doc.fileDataUrl,
      storageFileId: doc.storageFileId,
      category: doc.category,
      refNo: doc.refNo,
      date: DateFormatter.format(doc.date),
      remarks: doc.remarks,
      sourceModule: 'Office Data',
      availabilityStatus: stored?.availabilityStatus,
    });
  };

  useModuleBottomActions(
    'other_office_data',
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
        id: 'add_office_doc',
        label: 'Add Doc',
        labelUr: 'نیا ریکارڈ',
        icon: <Plus size={15} />,
        variant: 'primary',
        onClick: () => setShowAddModal(true),
      },
      {
        id: 'print_office',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'warning',
        onClick: handlePrintOfficeRegister,
      },
      {
        id: 'pdf_office',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'info',
        onClick: handleSaveRegisterPdf,
      },
      {
        id: 'doc_office',
        label: 'Word DOC',
        labelUr: 'ورڈ',
        icon: <FileText size={15} />,
        variant: 'secondary',
        onClick: handleSaveRegisterDoc,
      },
    ],
    [docs.length, lang]
  );

  const hasRevokedFiles = Object.values(storageRecordsById).some(
    (r) => r.availabilityStatus === 'folder_revoked'
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {statusToast && (
        <div className="fixed bottom-20 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl text-xs font-black shadow-xl border border-indigo-400/40">
          {statusToast}
        </div>
      )}

      <div className="bg-gradient-to-r from-indigo-700 to-slate-900 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight truncate">
              {lang === 'ur' ? 'دفتری ریکارڈ' : 'Office Data'}
            </h2>
            <p className="text-[11px] text-white/85 font-semibold">
              Supports DOC, DOCX, TXT, RTF, XLS, XLSX, CSV, PDF, JPG, PNG, MP3, MP4
            </p>
          </div>
        </div>

        <UniversalFilePicker
          category="all"
          targetFolder="Documents"
          moduleName="Office Data"
          compact
          lang={lang}
          onImported={(results) => {
            const ok = results.filter((r) => r.ok && r.entry);
            ok.forEach((r, idx) => {
              const newRecord: ExtendedOfficeDoc = {
                id: `od-${Date.now()}-${idx}`,
                title: r.savedFileName,
                refNo: `GPSC/${new Date().getFullYear()}/${docs.length + idx + 1}`,
                date: DateFormatter.todayIso(),
                category: 'Circular',
                remarks: `Imported from Phone Storage (${r.folderPath})`,
                fileDataUrl: r.dataUrl,
                fileName: r.savedFileName,
                fileSize: `${(r.sizeBytes / 1024).toFixed(1)} KB`,
                mimeType: r.mimeType,
                storageFileId: r.entry?.id,
                sourceModule: 'Office Data',
              };
              StorageService.addOfficeDoc(newRecord);
            });
            if (ok.length > 0) {
              void refresh();
              showToast(`Imported ${ok.length} document(s) from Phone Storage into Office Data`);
            }
          }}
        />
      </div>

      {/* Unified Office Data Tabs: Office Documents | Other Files (permanently moved into Office Data) */}
      <div
        role="tablist"
        aria-label="Office Data Sections"
        className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-200/90 dark:bg-slate-800 border border-slate-300/70 dark:border-slate-700"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'office_docs'}
          onClick={() => setActiveTab('office_docs')}
          className={`h-9 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            activeTab === 'office_docs'
              ? 'bg-indigo-700 text-white shadow-xs'
              : 'text-slate-700 dark:text-slate-200 hover:bg-white/60'
          }`}
        >
          {lang === 'ur' ? 'دفتری دستاویزات' : `Office Documents (${docs.length})`}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'other_files'}
          data-testid="office-data-tab-other-files"
          onClick={() => setActiveTab('other_files')}
          className={`h-9 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
            activeTab === 'other_files'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-700 dark:text-slate-200 hover:bg-white/60'
          }`}
        >
          {lang === 'ur' ? 'دیگر فائلیں (Other Files)' : 'Other Files'}
        </button>
      </div>

      {activeTab === 'other_files' ? (
        <OtherFilesSubmodule onBack={onBack} lang={lang} embeddedInOfficeData />
      ) : (
        <>
      {/* Phone Folder Sync & Search Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {phoneStatus.isConnected && !hasRevokedFiles ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : hasRevokedFiles ? (
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
            ) : (
              <FolderSync size={16} className="text-indigo-600 shrink-0" />
            )}
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 truncate">
              {syncMessage || `${phoneStatus.displayPath} · ${docs.length} record(s)`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void runFolderSync(false)}
              disabled={isSyncingFolder}
              className="gps-btn gps-btn-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
            >
              <FolderSync size={14} className={isSyncingFolder ? 'animate-spin' : ''} />
              <span>{isSyncingFolder ? 'Syncing...' : 'Sync / Refresh'}</span>
            </button>
            {(!phoneStatus.isConnected || hasRevokedFiles) && (
              <button
                type="button"
                onClick={handleReconnectFolder}
                className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <span>{hasRevokedFiles ? 'Reconnect Folder' : 'Link Folder'}</span>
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
            placeholder="Search office documents by title, filename, ref no, category..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className={viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-2.5'}>
        {filteredDocs.map((doc) => {
          const stored = doc.storageFileId ? storageRecordsById[doc.storageFileId] : undefined;
          const fileNameDisplay = doc.fileName || stored?.fileName || '';
          const extBadge = getFileExtension(fileNameDisplay || doc.title).toUpperCase();
          const availStatus: FileAvailabilityStatus = stored?.availabilityStatus || 'available';

          return (
            <div
              key={doc.id}
              data-testid={`office-doc-card-${doc.id}`}
              className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex flex-col items-center justify-center shrink-0 border border-indigo-200/70 dark:border-indigo-800">
                  <FileText size={16} />
                  {extBadge && <span className="text-[8px] font-black mt-0.5">{extBadge}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-200">
                      {doc.category}
                    </span>
                    <span className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                      {doc.refNo} • {DateFormatter.format(doc.date)}
                    </span>
                    {doc.fileSize && (
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        • {doc.fileSize}
                      </span>
                    )}
                    {availStatus !== 'available' && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {availStatus === 'folder_revoked' ? 'Folder Access Needed' : 'File Missing'}
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 mt-1 break-words">
                    {doc.title}
                  </h4>
                  {fileNameDisplay && fileNameDisplay !== doc.title && (
                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mt-0.5 truncate">
                      {fileNameDisplay}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-0.5 break-words">
                    {doc.remarks}
                  </p>
                </div>
              </div>

              <div className="gps-btn-toolbar justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleOpenPreview(doc)}
                  className="gps-btn gps-btn-sm bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-600"
                >
                  <Eye size={16} />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadSingleDoc(doc)}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                >
                  <Download size={16} />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenamingDoc(doc);
                    setRenameText(doc.title);
                  }}
                  className="gps-btn gps-btn-sm bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                >
                  <Edit3 size={16} />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareSingleDoc(doc)}
                  className="gps-btn gps-btn-sm bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
                >
                  <Share2 size={16} />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    StorageService.deleteOfficeDoc(doc.id);
                    if (doc.storageFileId) {
                      void StorageFolderService.deleteFile(doc.storageFileId);
                    }
                    void refresh();
                    showToast('Deleted Office Document');
                  }}
                  className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                  aria-label="Delete Document"
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      {/* Full Built-In Offline Preview Modal (PDF Canvas, DOCX, XLSX, CSV, RTF, TXT, Images, Audio, Video) */}
      {previewPayload && (
        <DocumentPreviewModal
          file={previewPayload}
          onClose={() => setPreviewPayload(null)}
        />
      )}

      {/* Rename Modal */}
      {renamingDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleRenameSubmit}
            className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
              Rename Office Document
            </h3>
            <input
              type="text"
              required
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-bold"
            />
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setRenamingDoc(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-700"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                Add / Upload Office Document
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
                aria-label="Close"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Upload File (DOC, DOCX, RTF, TXT, XLS, XLSX, CSV, PDF, JPG, PNG, MP3, MP4)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept={`${SUPPORTED_UPLOAD_ACCEPT},*/*`}
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="gps-btn gps-btn-full border-2 border-dashed border-indigo-300 bg-indigo-50/40 hover:bg-indigo-50 text-indigo-900 dark:text-indigo-200 dark:bg-indigo-950/40"
              >
                <Upload size={16} />
                <span>
                  {uploadedFileMeta
                    ? `${uploadedFileMeta.fileName} (${uploadedFileMeta.sizeLabel})`
                    : 'Choose Office File from Device'}
                </span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Document Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Reference No
                </label>
                <input
                  type="text"
                  value={refNo}
                  onChange={(e) => setRefNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as OfficeDocument['category'])
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-bold"
                >
                  <option value="Circular">Circular (Notifications)</option>
                  <option value="Order">Order</option>
                  <option value="Inspection">Inspection (Performa)</option>
                  <option value="Monthly Return">Monthly Return (Performa)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
                Remarks
              </label>
              <textarea
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-xs font-semibold"
              />
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-indigo-700 hover:bg-indigo-600 text-white border-indigo-700"
              >
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
