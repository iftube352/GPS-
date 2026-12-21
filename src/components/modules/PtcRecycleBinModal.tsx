import React, { useMemo, useState } from 'react';
import {
  Trash2,
  RotateCcw,
  Search,
  X,
  AlertTriangle,
  CheckSquare,
  Square,
  Eye,
  Layers,
  CheckCircle2,
  ShieldAlert,
  Calendar,
  Filter,
} from 'lucide-react';
import {
  PtcRecycleBinItem,
  PtcRecycleBinService,
  RestoreConflict,
  RestoreConflictStrategy,
} from '../../services/ptcRecycleBinService';
import { DateFormatter } from '../../utils/dateFormatter';
import { FormattedDateInput } from '../common/FormattedDateInput';

interface PtcRecycleBinModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'ur';
  onChanged: () => void;
  onToast: (msg: string) => void;
}

export const PtcRecycleBinModal: React.FC<PtcRecycleBinModalProps> = ({
  isOpen,
  onClose,
  lang,
  onChanged,
  onToast,
}) => {
  const [items, setItems] = useState<PtcRecycleBinItem[]>(() =>
    PtcRecycleBinService.getRecycleBinItems()
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [fyFilter, setFyFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [viewMode, setViewMode] = useState<'records' | 'batches'>('records');

  const [detailItem, setDetailItem] = useState<PtcRecycleBinItem | null>(null);
  const [confirmPermDeleteIds, setConfirmPermDeleteIds] = useState<string[] | null>(null);
  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);

  // Conflict resolution modal state
  const [conflictState, setConflictState] = useState<{
    pendingIds: string[];
    conflicts: RestoreConflict[];
  } | null>(null);

  const reload = () => {
    const fresh = PtcRecycleBinService.getRecycleBinItems();
    setItems(fresh);
    setSelectedIds(new Set());
    onChanged();
  };

  React.useEffect(() => {
    if (isOpen) {
      setItems(PtcRecycleBinService.getRecycleBinItems());
      setSelectedIds(new Set());
    }
  }, [isOpen]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.originalCategory));
    return Array.from(set).sort();
  }, [items]);

  const financialYears = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => set.add(i.originalFinancialYear));
    return Array.from(set).sort().reverse();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.originalCategory !== categoryFilter) return false;
      if (fyFilter !== 'ALL' && item.originalFinancialYear !== fyFilter) return false;
      if (dateFilter) {
        const matchDeleted = item.deletedAt.slice(0, 10) === dateFilter;
        const matchTx = (item.originalTransactionDate || '').slice(0, 10) === dateFilter;
        if (!matchDeleted && !matchTx) return false;
      }
      if (!q) return true;
      return (
        item.originalDescription.toLowerCase().includes(q) ||
        item.originalCategory.toLowerCase().includes(q) ||
        item.originalRecordId.toLowerCase().includes(q) ||
        item.deletionOperationId.toLowerCase().includes(q) ||
        String(item.originalAmount).includes(q) ||
        (item.originalReferences.referenceNumber || '').toLowerCase().includes(q) ||
        (item.originalReferences.voucherNo || '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, categoryFilter, fyFilter, dateFilter]);

  const batches = useMemo(() => {
    const map = new Map<
      string,
      {
        operationId: string;
        label: string;
        deletedAt: string;
        deletedBy: string;
        reason: string;
        items: PtcRecycleBinItem[];
        totalAmount: number;
      }
    >();
    for (const item of filteredItems) {
      const existing = map.get(item.deletionOperationId);
      if (existing) {
        existing.items.push(item);
        existing.totalAmount += Number(item.originalAmount || 0);
      } else {
        map.set(item.deletionOperationId, {
          operationId: item.deletionOperationId,
          label: item.deletionBatchLabel,
          deletedAt: item.deletedAt,
          deletedBy: item.deletedBy,
          reason: item.deletionReason,
          items: [item],
          totalAmount: Number(item.originalAmount || 0),
        });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime()
    );
  }, [filteredItems]);

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (filteredItems.length === 0) return;
    const allChecked = filteredItems.every((i) => selectedIds.has(i.recycleId));
    if (allChecked) setSelectedIds(new Set());
    else setSelectedIds(new Set(filteredItems.map((i) => i.recycleId)));
  };

  const executeRestore = (recycleIds: string[], strategy?: RestoreConflictStrategy) => {
    if (recycleIds.length === 0) return;
    const res = PtcRecycleBinService.restoreRecycleBinItems({
      recycleIds,
      restoredBy: 'Head Teacher / Admin',
      conflictStrategy: strategy,
    });

    if (!res.ok && res.conflicts.length > 0) {
      setConflictState({ pendingIds: recycleIds, conflicts: res.conflicts });
      return;
    }

    if (res.ok) {
      reload();
      onToast(
        `Restored ${res.restoredCount} PTC fund record(s) cleanly${
          res.skippedCount > 0 ? ` (${res.skippedCount} duplicate(s) skipped)` : ''
        }. Active balances recalculated.`
      );
    } else {
      onToast(res.errorMessage || 'Could not restore selected records.');
    }
  };

  const handleConfirmPermanentDelete = () => {
    if (!confirmPermDeleteIds || confirmPermDeleteIds.length === 0) return;
    const res = PtcRecycleBinService.permanentlyDeleteRecycleBinItems(
      confirmPermDeleteIds,
      'Head Teacher / Admin'
    );
    setConfirmPermDeleteIds(null);
    reload();
    onToast(`Permanently deleted ${res.deletedCount} record(s) from Recycle Bin.`);
  };

  const handleConfirmEmptyBin = () => {
    const res = PtcRecycleBinService.emptyRecycleBin('Head Teacher / Admin');
    setConfirmEmptyOpen(false);
    reload();
    onToast(`Recycle Bin emptied (${res.deletedCount} records permanently deleted). Audit log retained.`);
  };

  const selectedArray = Array.from(selectedIds);
  const totalRecycleAmount = filteredItems.reduce(
    (sum, item) => sum + Number(item.originalAmount || 0),
    0
  );

  return (
    <div
      data-testid="ptc-recycle-bin-modal"
      className="fixed inset-0 z-[105] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-fade-in"
    >
      <div className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[92vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-700 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Trash2 size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black tracking-tight">
                  {lang === 'ur' ? 'پی ٹی سی فنڈ ری سائیکل بن' : 'PTC Fund Recycle Bin'}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-black/25 text-[10px] font-black">
                  {items.length} Record(s) • Rs. {totalRecycleAmount.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-amber-100 truncate">
                Recover individual records, complete deletion batches, or permanently remove deleted PTC Fund data.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-black/20 hover:bg-black/40 text-white flex items-center justify-center cursor-pointer"
            aria-label="Close Recycle Bin"
          >
            <X size={16} />
          </button>
        </div>

        {/* Top Action Bar inside Recycle Bin */}
        <div className="p-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          {/* Primary Operations */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => executeRestore(selectedArray)}
              data-testid="recycle-restore-selected-btn"
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Restore Selected ({selectedArray.length})</span>
            </button>

            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => executeRestore(items.map((i) => i.recycleId))}
              data-testid="recycle-restore-all-btn"
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={13} />
              <span>Restore All ({items.length})</span>
            </button>

            <button
              type="button"
              disabled={selectedArray.length === 0}
              onClick={() => setConfirmPermDeleteIds(selectedArray)}
              data-testid="recycle-perm-delete-selected-btn"
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Permanently Delete Selected</span>
            </button>

            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => setConfirmEmptyOpen(true)}
              data-testid="recycle-empty-bin-btn"
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-rose-800 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldAlert size={13} />
              <span>Empty Recycle Bin</span>
            </button>

            <div className="ml-auto flex items-center rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode('records')}
                className={`px-2.5 py-1.5 text-[11px] font-black cursor-pointer ${
                  viewMode === 'records'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                All Records ({filteredItems.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('batches')}
                className={`px-2.5 py-1.5 text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                  viewMode === 'batches'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Layers size={12} />
                <span>Deletion Batches ({batches.length})</span>
              </button>
            </div>
          </div>

          {/* Search & Filters (Category, Financial Year, Date) */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deleted funds, ref, batch..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1">
              <Filter size={13} className="text-slate-400 shrink-0" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by Category"
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              aria-label="Filter by Financial Year"
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <option value="ALL">All Financial Years</option>
              {financialYears.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              <Calendar size={13} className="text-slate-400 shrink-0" />
              <FormattedDateInput
                value={dateFilter}
                onChange={setDateFilter}
                aria-label="Filter by Date"
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs font-black text-rose-600 px-1 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-400">
              <Trash2 size={46} className="text-slate-300 mb-2" />
              <p className="text-sm font-black text-slate-600 dark:text-slate-300">
                PTC Fund Recycle Bin is Empty
              </p>
              <p className="text-xs text-slate-400 max-w-md mt-1">
                When funds or transactions are deleted via &ldquo;Delete Funds&rdquo; or &ldquo;Move All Funds To Recycle Bin&rdquo;, they appear safely here for recovery.
              </p>
            </div>
          ) : viewMode === 'batches' ? (
            <div className="space-y-3">
              {batches.map((batch) => (
                <div
                  key={batch.operationId}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3.5 space-y-2 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-black">
                          Batch ID: {batch.operationId}
                        </span>
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {batch.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {batch.items.length} record(s) • Total Rs. {batch.totalAmount.toLocaleString()} • Deleted by{' '}
                        <strong>{batch.deletedBy}</strong> on {DateFormatter.formatDateTime(batch.deletedAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => executeRestore(batch.items.map((i) => i.recycleId))}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Restore Complete Batch</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmPermDeleteIds(batch.items.map((i) => i.recycleId))
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                      >
                        Purge Batch
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {filteredItems.every((i) => selectedIds.has(i.recycleId)) ? (
                    <CheckSquare size={15} className="text-emerald-600" />
                  ) : (
                    <Square size={15} />
                  )}
                  <span>Select All Visible ({filteredItems.length})</span>
                </button>
              </div>

              <div className="space-y-2">
                {filteredItems.map((item) => {
                  const checked = selectedIds.has(item.recycleId);
                  return (
                    <div
                      key={item.recycleId}
                      className={`p-3 rounded-2xl border transition-all flex flex-wrap items-center justify-between gap-2.5 ${
                        checked
                          ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleSelect(item.recycleId)}
                          className="mt-0.5 text-slate-500 hover:text-emerald-600 shrink-0 cursor-pointer"
                        >
                          {checked ? (
                            <CheckSquare size={16} className="text-emerald-600" />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 text-[10px] font-black">
                              {item.originalCategory}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-bold">
                              FY {item.originalFinancialYear}
                            </span>
                            <span className="text-xs font-black text-emerald-700 dark:text-emerald-400">
                              Rs. {Number(item.originalAmount || 0).toLocaleString()}
                            </span>
                          </div>
                          <h4 className="text-xs font-black text-slate-900 dark:text-white mt-1 truncate">
                            {item.originalDescription}
                          </h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            Original Date: {DateFormatter.format(item.originalTransactionDate, 'N/A')} • Deleted:{' '}
                            {DateFormatter.formatDateTime(item.deletedAt)} • By: {item.deletedBy}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                          title="View Details"
                        >
                          <Eye size={13} />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => executeRestore([item.recycleId])}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw size={13} />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPermDeleteIds([item.recycleId])}
                          className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                          title="Permanently Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* View Details Drawer / Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-4 space-y-3 border border-slate-200 dark:border-slate-700 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Deleted PTC Record Details
              </h4>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="space-y-1.5 text-xs bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div><strong>Original Record ID:</strong> {detailItem.originalRecordId}</div>
              <div><strong>Record Kind:</strong> {detailItem.recordKind}</div>
              <div><strong>Original Category:</strong> {detailItem.originalCategory}</div>
              <div><strong>Amount:</strong> Rs. {Number(detailItem.originalAmount || 0).toLocaleString()}</div>
              <div><strong>Financial Year:</strong> {detailItem.originalFinancialYear}</div>
              <div><strong>Transaction Date:</strong> {DateFormatter.format(detailItem.originalTransactionDate, 'N/A')}</div>
              <div><strong>Description:</strong> {detailItem.originalDescription}</div>
              <div><strong>References:</strong> {detailItem.originalReferences.referenceNumber || detailItem.originalReferences.voucherNo || detailItem.originalReferences.receiptNo || 'None'}</div>
              <div><strong>Attachments:</strong> {detailItem.originalAttachments.length > 0 ? detailItem.originalAttachments.map((a) => a.fileName).join(', ') : 'None'}</div>
              <div><strong>Deleted At:</strong> {DateFormatter.formatDateTime(detailItem.deletedAt)}</div>
              <div><strong>Deletion Batch ID:</strong> {detailItem.deletionOperationId}</div>
              <div><strong>Deleted By:</strong> {detailItem.deletedBy}</div>
              <div><strong>Reason:</strong> {detailItem.deletionReason}</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = detailItem.recycleId;
                  setDetailItem(null);
                  executeRestore([id]);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Restore Record</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Conflict Resolution Dialog */}
      {conflictState && (
        <div className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-4 space-y-3 border border-amber-300 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Restore Conflict Detected ({conflictState.conflicts.length})
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Some selected Recycle Bin record(s) have the same ID as existing active PTC Fund records. Choose how to resolve safely without duplicating transactions:
                </p>
              </div>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xl text-[11px]">
              {conflictState.conflicts.map((c) => (
                <div key={c.recycleId} className="text-amber-950 dark:text-amber-200">
                  • <strong>{c.originalRecordId}</strong>: {c.description}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  const ids = conflictState.pendingIds;
                  setConflictState(null);
                  executeRestore(ids, 'skip');
                }}
                className="px-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
              >
                Skip Duplicates
              </button>
              <button
                type="button"
                onClick={() => {
                  const ids = conflictState.pendingIds;
                  setConflictState(null);
                  executeRestore(ids, 'replace_active');
                }}
                className="px-2 py-2 rounded-xl bg-amber-600 text-white text-xs font-black cursor-pointer"
              >
                Replace Active
              </button>
              <button
                type="button"
                onClick={() => setConflictState(null)}
                className="px-2 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strong Confirmation: Permanent Delete Selected */}
      {confirmPermDeleteIds && (
        <div className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border-2 border-rose-500 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={22} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
                  Permanently Delete {confirmPermDeleteIds.length} Record(s)?
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  This action is permanent and <strong>cannot be undone</strong>. Deleted records cannot be recovered after permanent deletion. An audit log entry will be retained.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPermDeleteIds(null)}
                className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPermanentDelete}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
              >
                Permanently Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strong Confirmation: Empty Recycle Bin */}
      {confirmEmptyOpen && (
        <div className="fixed inset-0 z-[130] bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-4 space-y-3 border-2 border-rose-600 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <ShieldAlert size={22} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
                  Empty PTC Fund Recycle Bin?
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  All <strong>{items.length}</strong> record(s) in the Recycle Bin will be permanently deleted. <strong>This action cannot be undone.</strong> Financial audit trail records will be preserved.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmEmptyOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEmptyBin}
                className="px-3 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-black cursor-pointer"
              >
                Confirm Empty Recycle Bin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
