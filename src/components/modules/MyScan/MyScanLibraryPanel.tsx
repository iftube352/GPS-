import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Copy,
  Edit3,
  FileArchive,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  ScanCategory,
  ScanDocumentItem,
  ScanLibraryService,
} from '../../../services/scanLibraryService';
import {
  buildScansZipBlob,
  createMultiPagePdfBytes,
} from '../../../services/pdfStudioService';
import { saveFileToGpsChambaiFolder } from '../../../services/printAndFileService';
import { DateFormatter } from '../../../utils/dateFormatter';
import { FormattedDateInput } from '../../common/FormattedDateInput';

interface MyScanLibraryPanelProps {
  onOpenDocumentInStudio: (doc: ScanDocumentItem, targetPanel: 'editor' | 'ocr_tts' | 'pdf_export') => void;
  onBackToCamera: () => void;
}

type SortMode = 'newest' | 'oldest' | 'title' | 'size';
type DateRangeMode = 'all' | 'today' | '7d' | '30d' | 'custom';

export const MyScanLibraryPanel: React.FC<MyScanLibraryPanelProps> = ({
  onOpenDocumentInStudio,
  onBackToCamera,
}) => {
  const [items, setItems] = useState<ScanDocumentItem[]>(() =>
    ScanLibraryService.getAllItems(true)
  );
  const [folders, setFolders] = useState<string[]>(() => ScanLibraryService.getFolders());
  const [activeFolder, setActiveFolder] = useState<string>('All Scans');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | ScanCategory | 'favorites' | 'bin'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [dateRange, setDateRange] = useState<DateRangeMode>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingItem, setRenamingItem] = useState<ScanDocumentItem | null>(null);
  const [renameText, setRenameText] = useState('');
  const [movingItem, setMovingItem] = useState<ScanDocumentItem | null>(null);
  const [confirmPermDelete, setConfirmPermDelete] = useState<ScanDocumentItem | null>(null);
  const [notice, setNotice] = useState('');

  const refresh = () => {
    setItems(ScanLibraryService.getAllItems(true));
    setFolders(ScanLibraryService.getFolders());
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const todayStr = DateFormatter.todayIso();

    const list = items.filter((doc) => {
      const isTrashed = Boolean(doc.deletedAt);
      if (categoryFilter === 'bin') {
        if (!isTrashed) return false;
      } else {
        if (isTrashed) return false;
        if (categoryFilter === 'favorites' && !doc.favorite) return false;
        if (
          categoryFilter !== 'all' &&
          categoryFilter !== 'favorites' &&
          doc.category !== categoryFilter
        ) {
          return false;
        }
      }

      if (activeFolder !== 'All Scans' && categoryFilter !== 'bin') {
        if (doc.folderName !== activeFolder) return false;
      }

      if (dateRange !== 'all') {
        const createdMs = new Date(doc.createdAt).getTime();
        if (dateRange === 'today' && doc.createdAt.slice(0, 10) !== todayStr) return false;
        if (dateRange === '7d' && now - createdMs > 7 * 86400 * 1000) return false;
        if (dateRange === '30d' && now - createdMs > 30 * 86400 * 1000) return false;
        if (dateRange === 'custom') {
          const docDay = doc.createdAt.slice(0, 10);
          if (customFrom && docDay < customFrom) return false;
          if (customTo && docDay > customTo) return false;
        }
      }

      if (!q) return true;
      const inTitle = doc.title.toLowerCase().includes(q);
      const inFolder = doc.folderName.toLowerCase().includes(q);
      const inTags = doc.tags.some((t) => t.toLowerCase().includes(q));
      const inOcr = (doc.ocrText || '').toLowerCase().includes(q);
      const inPageOcr = doc.pages.some((p) => (p.ocrText || '').toLowerCase().includes(q));
      return inTitle || inFolder || inTags || inOcr || inPageOcr;
    });

    return list.sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'size') {
        return b.sizeBytes - a.sizeBytes;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [
    activeFolder,
    categoryFilter,
    customFrom,
    customTo,
    dateRange,
    items,
    searchQuery,
    sortBy,
  ]);

  const handleBulkExportZip = async () => {
    const selectedDocs = filteredItems.filter((d) => selectedIds.has(d.id));
    if (selectedDocs.length === 0) return;
    const entries: Array<{ fileName: string; bytesOrDataUrl: Uint8Array | string; mimeType?: string }> =
      [];
    for (const doc of selectedDocs) {
      const safeTitle = doc.title.replace(/[^a-zA-Z0-9._-]/g, '_');
      doc.pages.forEach((p, idx) => {
        entries.push({
          fileName: `${safeTitle}_p${idx + 1}.jpg`,
          bytesOrDataUrl: p.dataUrl,
          mimeType: 'image/jpeg',
        });
      });
      if (doc.ocrText?.trim()) {
        entries.push({
          fileName: `${safeTitle}_OCR.txt`,
          bytesOrDataUrl: new TextEncoder().encode(doc.ocrText),
          mimeType: 'text/plain',
        });
      }
    }
    const zip = await buildScansZipBlob(entries);
    await saveFileToGpsChambaiFolder(
      `MyScan_Bulk_${selectedDocs.length}_Docs.zip`,
      zip,
      'application/zip',
      'MyScan_ZIPs',
      'My Scan'
    );
    setNotice(`Exported ${selectedDocs.length} document(s) as ZIP.`);
  };

  const handleBulkExportPdf = async () => {
    const selectedDocs = filteredItems.filter((d) => selectedIds.has(d.id));
    if (selectedDocs.length === 0) return;
    const allPages = selectedDocs.flatMap((d) =>
      d.pages.map((p) => ({
        id: p.id,
        imageDataUrl: p.dataUrl,
        rotationDeg: p.rotationDeg,
        ocrText: p.ocrText,
      }))
    );
    const bytes = await createMultiPagePdfBytes(allPages, {
      title: `Combined ${selectedDocs.length} Scans`,
      addPageNumbers: true,
      includeSearchableOcrLayer: true,
    });
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    await saveFileToGpsChambaiFolder(
      `MyScan_Combined_${Date.now()}.pdf`,
      new Blob([copy.buffer], { type: 'application/pdf' }),
      'application/pdf',
      'MyScan_PDFs',
      'My Scan'
    );
    setNotice(`Combined ${selectedDocs.length} documents (${allPages.length} pages) into 1 PDF.`);
  };

  return (
    <div className="flex flex-col w-full h-full min-h-[100dvh] bg-slate-950 text-white">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-900 border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onBackToCamera}
          className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={17} />
          <span>Back to Camera</span>
        </button>

        <h2 className="text-sm font-black truncate">Camera Scan Library ({filteredItems.length})</h2>

        <div className="flex items-center gap-1.5">
          {selectedIds.size > 0 && (
            <>
              <button
                type="button"
                onClick={() => void handleBulkExportZip()}
                className="min-h-[40px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <FileArchive size={14} />
                <span>ZIP ({selectedIds.size})</span>
              </button>
              <button
                type="button"
                onClick={() => void handleBulkExportPdf()}
                className="min-h-[40px] px-3 rounded-xl bg-teal-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <FileText size={14} />
                <span>PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 max-w-5xl w-full mx-auto space-y-3">
        {notice && (
          <div className="p-2.5 rounded-xl bg-teal-950/70 border border-teal-600 text-xs text-teal-100 font-bold">
            {notice}
          </div>
        )}

        {/* SEARCH, SORT & DATE FILTER */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 flex-1 min-w-[200px]">
              <Search size={16} className="text-teal-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, folder, tags, or OCR text..."
                className="bg-transparent text-xs text-white focus:outline-none flex-1"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="title">Title (A–Z)</option>
              <option value="size">Largest Size</option>
            </select>

            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5">
              <Calendar size={14} className="text-amber-300" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeMode)}
                className="bg-transparent text-xs text-white focus:outline-none"
              >
                <option value="all" className="bg-slate-900">All Dates</option>
                <option value="today" className="bg-slate-900">Today</option>
                <option value="7d" className="bg-slate-900">Last 7 Days</option>
                <option value="30d" className="bg-slate-900">Last 30 Days</option>
                <option value="custom" className="bg-slate-900">Custom Range</option>
              </select>
            </div>
          </div>

          {dateRange === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <FormattedDateInput
                value={customFrom}
                onChange={setCustomFrom}
                className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5"
              />
              <span>to</span>
              <FormattedDateInput
                value={customTo}
                onChange={setCustomTo}
                className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5"
              />
            </div>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'document' as const, label: 'Documents' },
              { id: 'book' as const, label: 'Books' },
              { id: 'two_page' as const, label: 'Two-Page' },
              { id: 'id_card' as const, label: 'ID Cards' },
              { id: 'ocr' as const, label: 'OCR Notes' },
              { id: 'pdf' as const, label: 'PDFs' },
              { id: 'favorites' as const, label: 'Favorites' },
              { id: 'bin' as const, label: 'Recycle Bin' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat.id
                    ? cat.id === 'bin'
                      ? 'bg-rose-600 text-white'
                      : 'bg-teal-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Folder Filter + Create Folder */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
            {folders.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setActiveFolder(f)}
                className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  activeFolder === f
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Folder size={12} />
                <span>{f}</span>
              </button>
            ))}
            <div className="flex items-center gap-1 ml-auto">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="New folder..."
                className="w-28 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (newFolderName.trim()) {
                    ScanLibraryService.addFolder(newFolderName);
                    setNewFolderName('');
                    refresh();
                  }
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus size={14} />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        {/* DOCUMENT LIST */}
        {filteredItems.length === 0 ? (
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-10 text-center space-y-2">
            <p className="text-sm font-black text-slate-300">No Scanned Documents Found</p>
            <p className="text-xs text-slate-400">
              Capture or import a scan from the camera and tap "Save to Library" in PDF Studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredItems.map((doc) => {
              const checked = selectedIds.has(doc.id);
              const isTrashed = Boolean(doc.deletedAt);
              return (
                <div
                  key={doc.id}
                  className={`rounded-2xl bg-slate-900 border p-3 space-y-2.5 ${
                    checked ? 'border-amber-400' : 'border-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(doc.id)) next.delete(doc.id);
                          else next.add(doc.id);
                          return next;
                        });
                      }}
                      className="mt-1 w-4 h-4 accent-amber-400 shrink-0"
                    />
                    <img
                      src={doc.thumbnailUrl}
                      alt={doc.title}
                      onClick={() =>
                        !isTrashed && onOpenDocumentInStudio(doc, 'pdf_export')
                      }
                      className="w-16 h-20 rounded-xl object-cover bg-black border border-slate-700 shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="text-xs font-black text-white truncate">{doc.title}</h3>
                        {!isTrashed && (
                          <button
                            type="button"
                            onClick={() => {
                              ScanLibraryService.toggleFavorite(doc.id);
                              refresh();
                            }}
                            className="shrink-0 cursor-pointer"
                          >
                            <Star
                              size={15}
                              className={
                                doc.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                              }
                            />
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] text-teal-300 font-bold truncate">
                        {doc.folderName} · {doc.pages.length} pg ·{' '}
                        {(doc.sizeBytes / 1024).toFixed(0)} KB
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {DateFormatter.format(doc.updatedAt)} · {doc.category}
                      </div>
                      {doc.ocrText && (
                        <p className="text-[10px] text-slate-300 line-clamp-2">{doc.ocrText}</p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  {isTrashed ? (
                    <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          ScanLibraryService.restoreItem(doc.id);
                          refresh();
                        }}
                        className="flex-1 min-h-[38px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPermDelete(doc)}
                        className="flex-1 min-h-[38px] rounded-xl bg-rose-700 hover:bg-rose-600 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Delete Forever</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => onOpenDocumentInStudio(doc, 'editor')}
                        className="min-h-[36px] px-2.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-[11px] font-black cursor-pointer"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDocumentInStudio(doc, 'ocr_tts')}
                        className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                      >
                        OCR
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingItem(doc);
                          setRenameText(doc.title);
                        }}
                        title="Rename"
                        className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          ScanLibraryService.duplicateItem(doc.id);
                          refresh();
                        }}
                        title="Duplicate"
                        className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMovingItem(doc)}
                        title="Move to Folder"
                        className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
                      >
                        <FolderInput size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          ScanLibraryService.softDeleteItem(doc.id);
                          refresh();
                        }}
                        title="Move to Recycle Bin"
                        className="w-9 h-9 rounded-lg bg-rose-950 hover:bg-rose-900 text-rose-300 flex items-center justify-center ml-auto cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RENAME MODAL */}
      {renamingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-4 space-y-3">
            <h3 className="text-sm font-black">Rename Document</h3>
            <input
              type="text"
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingItem(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  ScanLibraryService.renameItem(renamingItem.id, renameText);
                  setRenamingItem(null);
                  refresh();
                }}
                className="min-h-[40px] px-4 rounded-xl bg-teal-600 text-xs font-black cursor-pointer"
              >
                Save Name
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOVE FOLDER MODAL */}
      {movingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-4 space-y-3">
            <h3 className="text-sm font-black">Move "{movingItem.title}" to Folder</h3>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {folders.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    ScanLibraryService.moveItemToFolder(movingItem.id, f);
                    setMovingItem(null);
                    refresh();
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-teal-700 text-left text-xs font-bold cursor-pointer"
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMovingItem(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PERMANENT DELETE CONFIRMATION */}
      {confirmPermDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-rose-700 p-4 space-y-3">
            <h3 className="text-sm font-black text-rose-300">Permanently Delete Scan?</h3>
            <p className="text-xs text-slate-300">
              Are you sure you want to permanently remove "{confirmPermDelete.title}"? This action
              cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPermDelete(null)}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  ScanLibraryService.permanentDeleteItem(confirmPermDelete.id);
                  setConfirmPermDelete(null);
                  refresh();
                }}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-xs font-black cursor-pointer"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
