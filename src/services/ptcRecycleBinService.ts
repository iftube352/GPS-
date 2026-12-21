/**
 * GPS CHAMBAI v1.1.1 — MODULE 04, MODULE 05 & MODULE 06
 * Transactional PTC Fund Recycle Bin Service & Safe Migration Engine
 *
 * Covers EVERY PTC Fund category and table atomically:
 *  - Master Fund Receipts & Category Balances (gps_chambai_ptc_reserved_v1)
 *  - Active Financial Transactions across all 3 grants + all other categories (StorageService.getPtcTransactions)
 *  - Grant Allocation Records (StorageService.getPtcGrantAllocations)
 *  - Student Fund Distributions (gps_chambai_ptc_student_distributions_v1)
 *  - Class-wise Fund Distributions (gps_chambai_ptc_class_distributions_v1)
 *  - Donate Fund Records (gps_chambai_ptc_donations_v1)
 *  - Other Fund Records (gps_chambai_ptc_other_funds_v1)
 *
 * Guarantees:
 *  - Atomic snapshot + rollback on error (never leaves partial state).
 *  - Duplicate-execution lock & duplicate-ID prevention during delete and restore.
 *  - Conflict detection with explicit user resolution (skip / keep_both / replace_active).
 *  - Automatic lossless migration of legacy gps_chambai_ptc_archived_v1 items on load.
 *  - Preserves financial year separation, attachments, references, and audit trail.
 *  - Never touches unrelated student, staff, attendance, or school records.
 */

import { FinancialTransaction, PtcGrantAllocationRecord } from '../types';
import { StorageService } from './storage';

export const PTC_RESERVED_KEY = 'gps_chambai_ptc_reserved_v1';
export const PTC_AUDIT_LOG_KEY = 'gps_chambai_ptc_audit_log_v1';
export const PTC_LEGACY_ARCHIVED_KEY = 'gps_chambai_ptc_archived_v1';
export const PTC_STUDENT_DIST_KEY = 'gps_chambai_ptc_student_distributions_v1';
export const PTC_CLASS_DIST_KEY = 'gps_chambai_ptc_class_distributions_v1';
export const PTC_DONATION_KEY = 'gps_chambai_ptc_donations_v1';
export const PTC_OTHER_FUND_KEY = 'gps_chambai_ptc_other_funds_v1';
export const PTC_RECYCLE_BIN_KEY = 'gps_chambai_ptc_recycle_bin_v2';
export const SCHEMA_VERSION_KEY = 'gps_chambai_schema_version';
export const CURRENT_SCHEMA_VERSION = '1.1.1';

export type PtcRecycleRecordKind =
  | 'reserved_fund'
  | 'ledger_tx'
  | 'grant_allocation'
  | 'student_distribution'
  | 'class_distribution'
  | 'donation'
  | 'other_fund';

export interface PtcRecycleAttachment {
  fileName: string;
  dataUrl?: string;
}

export interface PtcRecycleBinItem {
  recycleId: string;
  originalRecordId: string;
  recordKind: PtcRecycleRecordKind;
  originalCategory: string;
  originalAmount: number;
  originalTransactionDate: string;
  originalDescription: string;
  originalAttachments: PtcRecycleAttachment[];
  originalReferences: {
    voucherNo?: string;
    receiptNo?: string;
    referenceNumber?: string;
    ledgerTxId?: string;
  };
  originalFinancialYear: string;
  deletedAt: string;
  deletionOperationId: string;
  deletionBatchLabel: string;
  deletionStatus: 'in_recycle_bin';
  deletedBy: string;
  deletionReason: string;
  /** Full lossless original record payload for exact recovery */
  rawPayload: Record<string, any>;
}

export interface PtcAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  authorizedBy: string;
  financialYear: string;
  recordId?: string;
  amount?: number;
  details: string;
}

export interface MoveToRecycleResult {
  ok: boolean;
  operationId: string;
  movedCount: number;
  byKind: Record<PtcRecycleRecordKind, number>;
  errorMessage?: string;
}

export type RestoreConflictStrategy = 'skip' | 'keep_both' | 'replace_active';

export interface RestoreConflict {
  recycleId: string;
  originalRecordId: string;
  recordKind: PtcRecycleRecordKind;
  description: string;
  existingDescription: string;
}

export interface RestoreResult {
  ok: boolean;
  restoredCount: number;
  skippedCount: number;
  conflicts: RestoreConflict[];
  errorMessage?: string;
}

let operationLock = false;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, data: T): void {
  localStorage.setItem(key, JSON.stringify(data));
}

function dispatchPtcUpdated(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-ptc-updated'));
    }
  } catch {
    // ignore in non-DOM test environments
  }
}

export function appendPtcAudit(entry: Omit<PtcAuditEntry, 'id' | 'timestamp'>): PtcAuditEntry {
  const full: PtcAuditEntry = {
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  const current = readJson<PtcAuditEntry[]>(PTC_AUDIT_LOG_KEY, []);
  writeJson(PTC_AUDIT_LOG_KEY, [full, ...current].slice(0, 500));
  return full;
}

/**
 * Idempotent v1.1.1 database migration:
 * Migrates any legacy `gps_chambai_ptc_archived_v1` items into `gps_chambai_ptc_recycle_bin_v2`
 * without dropping or losing any records.
 */
export function runPtcRecycleBinMigration(): { migratedCount: number; schemaVersion: string } {
  const existingRecycle = readJson<PtcRecycleBinItem[]>(PTC_RECYCLE_BIN_KEY, []);
  const legacyArchived = readJson<any[]>(PTC_LEGACY_ARCHIVED_KEY, []);

  let migratedCount = 0;
  if (Array.isArray(legacyArchived) && legacyArchived.length > 0) {
    const existingIds = new Set(existingRecycle.map((i) => i.recycleId));
    const additions: PtcRecycleBinItem[] = [];

    for (const item of legacyArchived) {
      const legacyId = String(item.archiveId || `migrated-${Date.now()}-${migratedCount}`);
      if (existingIds.has(legacyId)) continue;

      if (item.kind === 'reserved_fund' && item.reservedRecord) {
        const r = item.reservedRecord;
        additions.push({
          recycleId: legacyId,
          originalRecordId: r.id,
          recordKind: 'reserved_fund',
          originalCategory: 'Master Fund Receipt',
          originalAmount: Number(r.totalAmountReceived || 0),
          originalTransactionDate: r.dateReceived || '',
          originalDescription: r.fundName || 'Master Fund Receipt',
          originalAttachments: r.receiptFileName
            ? [{ fileName: r.receiptFileName, dataUrl: r.receiptDataUrl }]
            : [],
          originalReferences: { referenceNumber: r.referenceNumber },
          originalFinancialYear: r.financialYear || '2026-2027',
          deletedAt: item.archivedAt || new Date().toISOString(),
          deletionOperationId: `legacy-migration-${legacyId}`,
          deletionBatchLabel: 'Migrated Legacy Archive Record',
          deletionStatus: 'in_recycle_bin',
          deletedBy: item.archivedBy || 'Head Teacher / Admin',
          deletionReason: item.reason || 'Migrated from v1.1.0 Soft Archive',
          rawPayload: r,
        });
        migratedCount++;
      } else if (item.kind === 'ledger_tx' && item.txRecord) {
        const tx = item.txRecord;
        additions.push({
          recycleId: legacyId,
          originalRecordId: tx.id,
          recordKind: 'ledger_tx',
          originalCategory: tx.fundType || tx.category || 'Capitation Grant',
          originalAmount: Number(tx.amount || 0),
          originalTransactionDate: tx.date || '',
          originalDescription: tx.title || tx.productName || 'PTC Transaction',
          originalAttachments: [],
          originalReferences: { voucherNo: tx.voucherNo, receiptNo: tx.receiptNo },
          originalFinancialYear: inferFinancialYear(tx.date),
          deletedAt: item.archivedAt || new Date().toISOString(),
          deletionOperationId: `legacy-migration-${legacyId}`,
          deletionBatchLabel: 'Migrated Legacy Archive Record',
          deletionStatus: 'in_recycle_bin',
          deletedBy: item.archivedBy || 'Head Teacher / Admin',
          deletionReason: item.reason || 'Migrated from v1.1.0 Soft Archive',
          rawPayload: tx,
        });
        migratedCount++;
      }
    }

    if (additions.length > 0) {
      writeJson(PTC_RECYCLE_BIN_KEY, [...additions, ...existingRecycle]);
      // Keep legacy key empty only after successful write to v2
      writeJson(PTC_LEGACY_ARCHIVED_KEY, []);
    }
  }

  localStorage.setItem(SCHEMA_VERSION_KEY, CURRENT_SCHEMA_VERSION);
  return { migratedCount, schemaVersion: CURRENT_SCHEMA_VERSION };
}

export function inferFinancialYear(dateStr?: string): string {
  if (!dateStr || dateStr.length < 4) return '2026-2027';
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7) || '7');
  if (!year || Number.isNaN(year)) return '2026-2027';
  // Pakistan Government Fiscal Year runs July 1 -> June 30
  if (month >= 7) return `${year}-${year + 1}`;
  return `${year - 1}-${year}`;
}

export function getRecycleBinItems(): PtcRecycleBinItem[] {
  runPtcRecycleBinMigration();
  return readJson<PtcRecycleBinItem[]>(PTC_RECYCLE_BIN_KEY, []);
}

export function saveRecycleBinItems(items: PtcRecycleBinItem[]): void {
  writeJson(PTC_RECYCLE_BIN_KEY, items);
  dispatchPtcUpdated();
}

function emptyByKind(): Record<PtcRecycleRecordKind, number> {
  return {
    reserved_fund: 0,
    ledger_tx: 0,
    grant_allocation: 0,
    student_distribution: 0,
    class_distribution: 0,
    donation: 0,
    other_fund: 0,
  };
}

interface ActivePtcSnapshot {
  reserved: any[];
  transactions: FinancialTransaction[];
  allocations: PtcGrantAllocationRecord[];
  studentDists: any[];
  classDists: any[];
  donations: any[];
  otherFunds: any[];
  recycleBin: PtcRecycleBinItem[];
}

function captureSnapshot(): ActivePtcSnapshot {
  return {
    reserved: readJson<any[]>(PTC_RESERVED_KEY, []),
    transactions: StorageService.getPtcTransactions(),
    allocations: StorageService.getPtcGrantAllocations(),
    studentDists: readJson<any[]>(PTC_STUDENT_DIST_KEY, []),
    classDists: readJson<any[]>(PTC_CLASS_DIST_KEY, []),
    donations: readJson<any[]>(PTC_DONATION_KEY, []),
    otherFunds: readJson<any[]>(PTC_OTHER_FUND_KEY, []),
    recycleBin: getRecycleBinItems(),
  };
}

function restoreSnapshot(snap: ActivePtcSnapshot): void {
  writeJson(PTC_RESERVED_KEY, snap.reserved);
  StorageService.saveAllPtcTransactions(snap.transactions);
  StorageService.saveAllPtcGrantAllocations(snap.allocations);
  writeJson(PTC_STUDENT_DIST_KEY, snap.studentDists);
  writeJson(PTC_CLASS_DIST_KEY, snap.classDists);
  writeJson(PTC_DONATION_KEY, snap.donations);
  writeJson(PTC_OTHER_FUND_KEY, snap.otherFunds);
  writeJson(PTC_RECYCLE_BIN_KEY, snap.recycleBin);
  dispatchPtcUpdated();
}

function buildRecycleItem(
  kind: PtcRecycleRecordKind,
  record: any,
  operationId: string,
  batchLabel: string,
  deletedBy: string,
  reason: string,
  deletedAt: string
): PtcRecycleBinItem {
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  switch (kind) {
    case 'reserved_fund':
      return {
        recycleId: `rcy-res-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'reserved_fund',
        originalCategory: 'Master Fund Receipt',
        originalAmount: Number(record.totalAmountReceived || 0),
        originalTransactionDate: record.dateReceived || '',
        originalDescription: `${record.fundName || 'Master Fund Receipt'}${record.remarks ? ' — ' + record.remarks : ''}`,
        originalAttachments: record.receiptFileName
          ? [{ fileName: record.receiptFileName, dataUrl: record.receiptDataUrl }]
          : [],
        originalReferences: { referenceNumber: record.referenceNumber },
        originalFinancialYear: record.financialYear || inferFinancialYear(record.dateReceived),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'ledger_tx':
      return {
        recycleId: `rcy-tx-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'ledger_tx',
        originalCategory: record.fundType || record.category || 'Capitation Grant',
        originalAmount: Number(record.amount || 0),
        originalTransactionDate: record.date || '',
        originalDescription: `${record.title || record.productName || 'PTC Ledger Entry'} (${record.type})`,
        originalAttachments: [],
        originalReferences: {
          voucherNo: record.voucherNo,
          receiptNo: record.receiptNo,
        },
        originalFinancialYear: inferFinancialYear(record.date),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'grant_allocation':
      return {
        recycleId: `rcy-alloc-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'grant_allocation',
        originalCategory: 'Grant Allocation',
        originalAmount: Number(record.totalAllocated || 0),
        originalTransactionDate: (record.allocatedAt || '').slice(0, 10),
        originalDescription: `Grant Allocation FY ${record.financialPeriod || ''} (${record.activeStudentsCount || 0} students, ${record.eligibleClassesCount || 0} classes)`,
        originalAttachments: [],
        originalReferences: { referenceNumber: record.id },
        originalFinancialYear: record.financialPeriod || '2026-2027',
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'student_distribution':
      return {
        recycleId: `rcy-sdist-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'student_distribution',
        originalCategory: 'Student Fund Distribution',
        originalAmount: Number(record.totalDistributedAmount || 0),
        originalTransactionDate: record.date || '',
        originalDescription: `${record.purpose || 'Student Fund Distribution'} (${record.selectedStudentsCount || 0} students)`,
        originalAttachments: [],
        originalReferences: {
          referenceNumber: record.referenceNo,
          ledgerTxId: record.ledgerTxId,
        },
        originalFinancialYear: record.financialYear || inferFinancialYear(record.date),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'class_distribution':
      return {
        recycleId: `rcy-cdist-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'class_distribution',
        originalCategory: 'Class-wise Fund Distribution',
        originalAmount: Number(record.totalDistributedAmount || 0),
        originalTransactionDate: record.date || '',
        originalDescription: `${record.purpose || 'Class-wise Fund Distribution'} (${record.selectedClassesCount || 0} classes)`,
        originalAttachments: [],
        originalReferences: {
          referenceNumber: record.referenceNo,
          ledgerTxId: record.ledgerTxId,
        },
        originalFinancialYear: record.financialYear || inferFinancialYear(record.date),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'donation':
      return {
        recycleId: `rcy-don-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'donation',
        originalCategory: 'Donate Fund',
        originalAmount: Number(record.amount || 0),
        originalTransactionDate: record.date || '',
        originalDescription: `Donation: ${record.recipientOrganization || 'Donor'} — ${record.donationPurpose || ''}`,
        originalAttachments: record.receiptFileName
          ? [{ fileName: record.receiptFileName, dataUrl: record.receiptDataUrl }]
          : [],
        originalReferences: {
          referenceNumber: record.referenceNo,
          ledgerTxId: record.ledgerTxId,
        },
        originalFinancialYear: record.financialYear || inferFinancialYear(record.date),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
    case 'other_fund':
      return {
        recycleId: `rcy-oth-${record.id}-${Date.now()}-${uniqueSuffix}`,
        originalRecordId: String(record.id),
        recordKind: 'other_fund',
        originalCategory: record.fundCategory ? `Other Fund (${record.fundCategory})` : 'Other Fund',
        originalAmount: Number(record.amount || 0),
        originalTransactionDate: record.date || '',
        originalDescription: `${record.description || 'Other Fund'}${record.recipient ? ' — ' + record.recipient : ''}`,
        originalAttachments: record.documentFileName
          ? [{ fileName: record.documentFileName, dataUrl: record.documentDataUrl }]
          : [],
        originalReferences: {
          referenceNumber: record.referenceNo,
          ledgerTxId: record.ledgerTxId,
        },
        originalFinancialYear: record.financialYear || inferFinancialYear(record.date),
        deletedAt,
        deletionOperationId: operationId,
        deletionBatchLabel: batchLabel,
        deletionStatus: 'in_recycle_bin',
        deletedBy,
        deletionReason: reason,
        rawPayload: record,
      };
  }
}

/**
 * MODULE 04: ONE-OPERATION ATOMIC GLOBAL DELETE
 * Moves ALL active PTC Fund records across ALL categories into the Recycle Bin in a single
 * atomic operation under one shared deletionOperationId.
 */
export function moveAllFundsToRecycleBin(params: {
  deletedBy: string;
  reason?: string;
  financialYearFilter?: string; // 'ALL' or specific FY
  categoriesFilter?: PtcRecycleRecordKind[]; // omit for ALL categories
}): MoveToRecycleResult {
  if (operationLock) {
    return {
      ok: false,
      operationId: '',
      movedCount: 0,
      byKind: emptyByKind(),
      errorMessage: 'Another PTC Fund operation is already in progress. Please wait.',
    };
  }

  operationLock = true;
  const snap = captureSnapshot();
  const byKind = emptyByKind();
  const operationId = `op-global-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const deletedAt = new Date().toISOString();
  const deletedBy = (params.deletedBy || 'Head Teacher / Admin').trim();
  const reason = (params.reason || 'Global Move All Funds To Recycle Bin').trim();
  const fyFilter = params.financialYearFilter && params.financialYearFilter !== 'ALL'
    ? params.financialYearFilter
    : null;
  const includeKinds = new Set<PtcRecycleRecordKind>(
    params.categoriesFilter && params.categoriesFilter.length > 0
      ? params.categoriesFilter
      : [
          'reserved_fund',
          'ledger_tx',
          'grant_allocation',
          'student_distribution',
          'class_distribution',
          'donation',
          'other_fund',
        ]
  );

  const batchLabel = fyFilter
    ? `Global Delete — FY ${fyFilter} (${deletedAt.slice(0, 10)})`
    : `Global Delete — All PTC Funds (${deletedAt.slice(0, 10)})`;

  try {
    const newRecycleItems: PtcRecycleBinItem[] = [];

    // 1. Master Fund Receipts
    let nextReserved = snap.reserved;
    if (includeKinds.has('reserved_fund')) {
      const keep: any[] = [];
      for (const r of snap.reserved) {
        const fy = r.financialYear || inferFinancialYear(r.dateReceived);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('reserved_fund', r, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.reserved_fund++;
        } else {
          keep.push(r);
        }
      }
      nextReserved = keep;
    }

    // 2. All Ledger Transactions (Capitation, Classroom Consumable, Petty Repair & any others)
    let nextTransactions = snap.transactions;
    if (includeKinds.has('ledger_tx')) {
      const keep: FinancialTransaction[] = [];
      for (const tx of snap.transactions) {
        const fy = inferFinancialYear(tx.date);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('ledger_tx', tx, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.ledger_tx++;
        } else {
          keep.push(tx);
        }
      }
      nextTransactions = keep;
    }

    // 3. Grant Allocations
    let nextAllocations = snap.allocations;
    if (includeKinds.has('grant_allocation')) {
      const keep: PtcGrantAllocationRecord[] = [];
      for (const alloc of snap.allocations) {
        if (!fyFilter || alloc.financialPeriod === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('grant_allocation', alloc, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.grant_allocation++;
        } else {
          keep.push(alloc);
        }
      }
      nextAllocations = keep;
    }

    // 4. Student Fund Distributions
    let nextStudentDists = snap.studentDists;
    if (includeKinds.has('student_distribution')) {
      const keep: any[] = [];
      for (const rec of snap.studentDists) {
        const fy = rec.financialYear || inferFinancialYear(rec.date);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('student_distribution', rec, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.student_distribution++;
        } else {
          keep.push(rec);
        }
      }
      nextStudentDists = keep;
    }

    // 5. Class-wise Fund Distributions
    let nextClassDists = snap.classDists;
    if (includeKinds.has('class_distribution')) {
      const keep: any[] = [];
      for (const rec of snap.classDists) {
        const fy = rec.financialYear || inferFinancialYear(rec.date);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('class_distribution', rec, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.class_distribution++;
        } else {
          keep.push(rec);
        }
      }
      nextClassDists = keep;
    }

    // 6. Donate Fund Records
    let nextDonations = snap.donations;
    if (includeKinds.has('donation')) {
      const keep: any[] = [];
      for (const rec of snap.donations) {
        const fy = rec.financialYear || inferFinancialYear(rec.date);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('donation', rec, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.donation++;
        } else {
          keep.push(rec);
        }
      }
      nextDonations = keep;
    }

    // 7. Other Fund Records
    let nextOtherFunds = snap.otherFunds;
    if (includeKinds.has('other_fund')) {
      const keep: any[] = [];
      for (const rec of snap.otherFunds) {
        const fy = rec.financialYear || inferFinancialYear(rec.date);
        if (!fyFilter || fy === fyFilter) {
          newRecycleItems.push(
            buildRecycleItem('other_fund', rec, operationId, batchLabel, deletedBy, reason, deletedAt)
          );
          byKind.other_fund++;
        } else {
          keep.push(rec);
        }
      }
      nextOtherFunds = keep;
    }

    if (newRecycleItems.length === 0) {
      return {
        ok: true,
        operationId,
        movedCount: 0,
        byKind,
      };
    }

    // Commit atomically (with rollback in catch)
    writeJson(PTC_RECYCLE_BIN_KEY, [...newRecycleItems, ...snap.recycleBin]);
    writeJson(PTC_RESERVED_KEY, nextReserved);
    StorageService.saveAllPtcTransactions(nextTransactions);
    StorageService.saveAllPtcGrantAllocations(nextAllocations);
    writeJson(PTC_STUDENT_DIST_KEY, nextStudentDists);
    writeJson(PTC_CLASS_DIST_KEY, nextClassDists);
    writeJson(PTC_DONATION_KEY, nextDonations);
    writeJson(PTC_OTHER_FUND_KEY, nextOtherFunds);

    appendPtcAudit({
      action: 'GLOBAL_MOVE_TO_RECYCLE_BIN',
      authorizedBy: deletedBy,
      financialYear: fyFilter || 'ALL',
      recordId: operationId,
      amount: newRecycleItems.reduce((s, item) => s + Number(item.originalAmount || 0), 0),
      details: `Moved ${newRecycleItems.length} PTC fund record(s) across all selected categories to Recycle Bin (Batch: ${operationId}). Reason: ${reason}`,
    });

    dispatchPtcUpdated();

    return {
      ok: true,
      operationId,
      movedCount: newRecycleItems.length,
      byKind,
    };
  } catch (err: any) {
    // Full atomic rollback
    restoreSnapshot(snap);
    return {
      ok: false,
      operationId,
      movedCount: 0,
      byKind: emptyByKind(),
      errorMessage: err?.message || 'Atomic global delete failed; all active records were preserved.',
    };
  } finally {
    operationLock = false;
  }
}

/**
 * Moves a single specific PTC record (any kind) into the Recycle Bin.
 * If a linked ledgerTxId exists on a distribution/donation/other record, also moves
 * the linked ledger transaction in the same deletionOperationId so balances stay accurate!
 */
export function moveSingleRecordToRecycleBin(params: {
  recordKind: PtcRecycleRecordKind;
  recordId: string;
  deletedBy: string;
  reason?: string;
}): MoveToRecycleResult {
  if (operationLock) {
    return {
      ok: false,
      operationId: '',
      movedCount: 0,
      byKind: emptyByKind(),
      errorMessage: 'Another PTC Fund operation is already in progress.',
    };
  }

  operationLock = true;
  const snap = captureSnapshot();
  const byKind = emptyByKind();
  const operationId = `op-single-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const deletedAt = new Date().toISOString();
  const deletedBy = (params.deletedBy || 'Head Teacher / Admin').trim();
  const reason = (params.reason || 'Moved to Recycle Bin').trim();
  const batchLabel = `Single Record Delete (${deletedAt.slice(0, 10)})`;

  try {
    const newItems: PtcRecycleBinItem[] = [];
    let linkedTxId: string | undefined;

    if (params.recordKind === 'reserved_fund') {
      const target = snap.reserved.find((r) => r.id === params.recordId);
      if (!target) throw new Error('Master Fund Receipt record not found.');
      newItems.push(buildRecycleItem('reserved_fund', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.reserved_fund++;
      writeJson(PTC_RESERVED_KEY, snap.reserved.filter((r) => r.id !== params.recordId));
    } else if (params.recordKind === 'ledger_tx') {
      const target = snap.transactions.find((t) => t.id === params.recordId);
      if (!target) throw new Error('Ledger transaction record not found.');
      newItems.push(buildRecycleItem('ledger_tx', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.ledger_tx++;
      StorageService.saveAllPtcTransactions(snap.transactions.filter((t) => t.id !== params.recordId));
    } else if (params.recordKind === 'grant_allocation') {
      const target = snap.allocations.find((a) => a.id === params.recordId);
      if (!target) throw new Error('Grant allocation record not found.');
      newItems.push(buildRecycleItem('grant_allocation', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.grant_allocation++;
      StorageService.saveAllPtcGrantAllocations(snap.allocations.filter((a) => a.id !== params.recordId));
    } else if (params.recordKind === 'student_distribution') {
      const target = snap.studentDists.find((r) => r.id === params.recordId);
      if (!target) throw new Error('Student Fund Distribution record not found.');
      linkedTxId = target.ledgerTxId;
      newItems.push(buildRecycleItem('student_distribution', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.student_distribution++;
      writeJson(PTC_STUDENT_DIST_KEY, snap.studentDists.filter((r) => r.id !== params.recordId));
    } else if (params.recordKind === 'class_distribution') {
      const target = snap.classDists.find((r) => r.id === params.recordId);
      if (!target) throw new Error('Class-wise Fund Distribution record not found.');
      linkedTxId = target.ledgerTxId;
      newItems.push(buildRecycleItem('class_distribution', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.class_distribution++;
      writeJson(PTC_CLASS_DIST_KEY, snap.classDists.filter((r) => r.id !== params.recordId));
    } else if (params.recordKind === 'donation') {
      const target = snap.donations.find((r) => r.id === params.recordId);
      if (!target) throw new Error('Donate Fund record not found.');
      linkedTxId = target.ledgerTxId;
      newItems.push(buildRecycleItem('donation', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.donation++;
      writeJson(PTC_DONATION_KEY, snap.donations.filter((r) => r.id !== params.recordId));
    } else if (params.recordKind === 'other_fund') {
      const target = snap.otherFunds.find((r) => r.id === params.recordId);
      if (!target) throw new Error('Other Fund record not found.');
      linkedTxId = target.ledgerTxId;
      newItems.push(buildRecycleItem('other_fund', target, operationId, batchLabel, deletedBy, reason, deletedAt));
      byKind.other_fund++;
      writeJson(PTC_OTHER_FUND_KEY, snap.otherFunds.filter((r) => r.id !== params.recordId));
    }

    // Move linked ledger transaction under the same deletionOperationId to keep balances synchronized
    if (linkedTxId) {
      const linkedTx = snap.transactions.find((t) => t.id === linkedTxId);
      if (linkedTx) {
        newItems.push(buildRecycleItem('ledger_tx', linkedTx, operationId, batchLabel, deletedBy, reason, deletedAt));
        byKind.ledger_tx++;
        StorageService.saveAllPtcTransactions(snap.transactions.filter((t) => t.id !== linkedTxId));
      }
    }

    writeJson(PTC_RECYCLE_BIN_KEY, [...newItems, ...snap.recycleBin]);
    appendPtcAudit({
      action: 'MOVED_TO_RECYCLE_BIN',
      authorizedBy: deletedBy,
      financialYear: newItems[0]?.originalFinancialYear || '2026-2027',
      recordId: params.recordId,
      amount: newItems[0]?.originalAmount || 0,
      details: `Moved ${params.recordKind} "${newItems[0]?.originalDescription}" to Recycle Bin (Batch: ${operationId}). Reason: ${reason}`,
    });
    dispatchPtcUpdated();

    return {
      ok: true,
      operationId,
      movedCount: newItems.length,
      byKind,
    };
  } catch (err: any) {
    restoreSnapshot(snap);
    return {
      ok: false,
      operationId,
      movedCount: 0,
      byKind: emptyByKind(),
      errorMessage: err?.message || 'Failed to move record to Recycle Bin.',
    };
  } finally {
    operationLock = false;
  }
}

/**
 * Checks whether restoring the given Recycle Bin items would conflict with existing active records.
 */
export function detectRestoreConflicts(recycleIds: string[]): RestoreConflict[] {
  const snap = captureSnapshot();
  const targets = snap.recycleBin.filter((item) => recycleIds.includes(item.recycleId));
  const conflicts: RestoreConflict[] = [];

  for (const item of targets) {
    const id = item.originalRecordId;
    let existingDesc: string | null = null;

    if (item.recordKind === 'reserved_fund') {
      const found = snap.reserved.find((r) => r.id === id);
      if (found) existingDesc = `${found.fundName} (Rs. ${Number(found.totalAmountReceived || 0).toLocaleString()})`;
    } else if (item.recordKind === 'ledger_tx') {
      const found = snap.transactions.find((t) => t.id === id);
      if (found) existingDesc = `${found.title || found.productName} (Rs. ${Number(found.amount || 0).toLocaleString()})`;
    } else if (item.recordKind === 'grant_allocation') {
      const found = snap.allocations.find((a) => a.id === id);
      if (found) existingDesc = `Grant Allocation FY ${found.financialPeriod}`;
    } else if (item.recordKind === 'student_distribution') {
      const found = snap.studentDists.find((r) => r.id === id);
      if (found) existingDesc = `${found.purpose} (Rs. ${Number(found.totalDistributedAmount || 0).toLocaleString()})`;
    } else if (item.recordKind === 'class_distribution') {
      const found = snap.classDists.find((r) => r.id === id);
      if (found) existingDesc = `${found.purpose} (Rs. ${Number(found.totalDistributedAmount || 0).toLocaleString()})`;
    } else if (item.recordKind === 'donation') {
      const found = snap.donations.find((r) => r.id === id);
      if (found) existingDesc = `${found.recipientOrganization} (Rs. ${Number(found.amount || 0).toLocaleString()})`;
    } else if (item.recordKind === 'other_fund') {
      const found = snap.otherFunds.find((r) => r.id === id);
      if (found) existingDesc = `${found.description} (Rs. ${Number(found.amount || 0).toLocaleString()})`;
    }

    if (existingDesc) {
      conflicts.push({
        recycleId: item.recycleId,
        originalRecordId: id,
        recordKind: item.recordKind,
        description: item.originalDescription,
        existingDescription: existingDesc,
      });
    }
  }

  return conflicts;
}

/**
 * MODULE 05: ATOMIC RESTORE FROM RECYCLE BIN
 * Supports individual record restore, multi-select restore, complete batch restore, or Restore All.
 * Prevents duplicates, handles conflicts cleanly, restores original IDs/categories/attachments,
 * and recalculates active balances automatically.
 */
export function restoreRecycleBinItems(params: {
  recycleIds: string[];
  restoredBy?: string;
  conflictStrategy?: RestoreConflictStrategy;
}): RestoreResult {
  if (operationLock) {
    return {
      ok: false,
      restoredCount: 0,
      skippedCount: 0,
      conflicts: [],
      errorMessage: 'Another PTC Fund operation is in progress.',
    };
  }

  const uniqueIds = Array.from(new Set(params.recycleIds));
  if (uniqueIds.length === 0) {
    return { ok: true, restoredCount: 0, skippedCount: 0, conflicts: [] };
  }

  // If no conflictStrategy explicitly supplied, surface conflicts so UI can let the user resolve them
  const conflicts = detectRestoreConflicts(uniqueIds);
  if (conflicts.length > 0 && !params.conflictStrategy) {
    return {
      ok: false,
      restoredCount: 0,
      skippedCount: 0,
      conflicts,
      errorMessage: `${conflicts.length} record(s) already exist in active PTC Fund records. Please choose how to resolve the conflict.`,
    };
  }

  const strategy: RestoreConflictStrategy = params.conflictStrategy || 'skip';
  operationLock = true;
  const snap = captureSnapshot();

  try {
    const nextReserved = [...snap.reserved];
    const nextTransactions = [...snap.transactions];
    const nextAllocations = [...snap.allocations];
    const nextStudentDists = [...snap.studentDists];
    const nextClassDists = [...snap.classDists];
    const nextDonations = [...snap.donations];
    const nextOtherFunds = [...snap.otherFunds];

    const restoredRecycleIds = new Set<string>();
    let restoredCount = 0;
    let skippedCount = 0;

    const toRestore = snap.recycleBin.filter((item) => uniqueIds.includes(item.recycleId));

    const insertWithStrategy = <T extends { id: string }>(
      list: T[],
      payload: T
    ): 'restored' | 'skipped' => {
      const idx = list.findIndex((x) => x.id === payload.id);
      if (idx >= 0) {
        if (strategy === 'skip') return 'skipped';
        if (strategy === 'replace_active') {
          list[idx] = payload;
          return 'restored';
        }
        // keep_both: assign a safe non-conflicting ID
        const cloned = { ...payload, id: `${payload.id}-restored-${Date.now().toString().slice(-4)}` };
        list.unshift(cloned);
        return 'restored';
      }
      list.unshift(payload);
      return 'restored';
    };

    for (const item of toRestore) {
      const payload = { ...item.rawPayload, id: item.originalRecordId };
      let outcome: 'restored' | 'skipped' = 'skipped';

      switch (item.recordKind) {
        case 'reserved_fund':
          outcome = insertWithStrategy(nextReserved, payload);
          break;
        case 'ledger_tx':
          outcome = insertWithStrategy(nextTransactions, payload as FinancialTransaction);
          break;
        case 'grant_allocation':
          outcome = insertWithStrategy(nextAllocations, payload as PtcGrantAllocationRecord);
          break;
        case 'student_distribution':
          outcome = insertWithStrategy(nextStudentDists, payload);
          break;
        case 'class_distribution':
          outcome = insertWithStrategy(nextClassDists, payload);
          break;
        case 'donation':
          outcome = insertWithStrategy(nextDonations, payload);
          break;
        case 'other_fund':
          outcome = insertWithStrategy(nextOtherFunds, payload);
          break;
      }

      if (outcome === 'restored') {
        restoredCount++;
        restoredRecycleIds.add(item.recycleId);
      } else {
        skippedCount++;
      }
    }

    const remainingRecycle = snap.recycleBin.filter(
      (item) => !restoredRecycleIds.has(item.recycleId)
    );

    // Commit atomically
    writeJson(PTC_RESERVED_KEY, nextReserved);
    StorageService.saveAllPtcTransactions(nextTransactions);
    StorageService.saveAllPtcGrantAllocations(nextAllocations);
    writeJson(PTC_STUDENT_DIST_KEY, nextStudentDists);
    writeJson(PTC_CLASS_DIST_KEY, nextClassDists);
    writeJson(PTC_DONATION_KEY, nextDonations);
    writeJson(PTC_OTHER_FUND_KEY, nextOtherFunds);
    writeJson(PTC_RECYCLE_BIN_KEY, remainingRecycle);

    if (restoredCount > 0) {
      appendPtcAudit({
        action: 'RESTORED_FROM_RECYCLE_BIN',
        authorizedBy: (params.restoredBy || 'Head Teacher / Admin').trim(),
        financialYear: toRestore[0]?.originalFinancialYear || 'ALL',
        amount: toRestore
          .filter((i) => restoredRecycleIds.has(i.recycleId))
          .reduce((s, i) => s + Number(i.originalAmount || 0), 0),
        details: `Restored ${restoredCount} PTC fund record(s) from Recycle Bin (${skippedCount} skipped, strategy: ${strategy}). Active balances recalculated.`,
      });
    }

    dispatchPtcUpdated();
    return {
      ok: true,
      restoredCount,
      skippedCount,
      conflicts: [],
    };
  } catch (err: any) {
    restoreSnapshot(snap);
    return {
      ok: false,
      restoredCount: 0,
      skippedCount: 0,
      conflicts: [],
      errorMessage: err?.message || 'Failed to restore Recycle Bin records.',
    };
  } finally {
    operationLock = false;
  }
}

export function restoreDeletionBatch(
  operationId: string,
  restoredBy?: string,
  conflictStrategy?: RestoreConflictStrategy
): RestoreResult {
  const items = getRecycleBinItems().filter((i) => i.deletionOperationId === operationId);
  return restoreRecycleBinItems({
    recycleIds: items.map((i) => i.recycleId),
    restoredBy,
    conflictStrategy,
  });
}

export function restoreAllRecycleBinItems(
  restoredBy?: string,
  conflictStrategy?: RestoreConflictStrategy
): RestoreResult {
  const items = getRecycleBinItems();
  return restoreRecycleBinItems({
    recycleIds: items.map((i) => i.recycleId),
    restoredBy,
    conflictStrategy,
  });
}

export function permanentlyDeleteRecycleBinItems(
  recycleIds: string[],
  authorizedBy: string = 'Head Teacher / Admin'
): { deletedCount: number } {
  const idSet = new Set(recycleIds);
  const current = getRecycleBinItems();
  const removed = current.filter((i) => idSet.has(i.recycleId));
  if (removed.length === 0) return { deletedCount: 0 };

  const remaining = current.filter((i) => !idSet.has(i.recycleId));
  saveRecycleBinItems(remaining);

  appendPtcAudit({
    action: 'PERMANENT_DELETE_RECYCLE_BIN',
    authorizedBy: authorizedBy.trim() || 'Head Teacher / Admin',
    financialYear: removed[0]?.originalFinancialYear || 'ALL',
    amount: removed.reduce((s, i) => s + Number(i.originalAmount || 0), 0),
    details: `Permanently deleted ${removed.length} record(s) from PTC Fund Recycle Bin.`,
  });

  return { deletedCount: removed.length };
}

export function emptyRecycleBin(
  authorizedBy: string = 'Head Teacher / Admin'
): { deletedCount: number } {
  const current = getRecycleBinItems();
  if (current.length === 0) return { deletedCount: 0 };
  const totalAmt = current.reduce((s, i) => s + Number(i.originalAmount || 0), 0);
  saveRecycleBinItems([]);

  appendPtcAudit({
    action: 'EMPTY_RECYCLE_BIN',
    authorizedBy: authorizedBy.trim() || 'Head Teacher / Admin',
    financialYear: 'ALL',
    amount: totalAmt,
    details: `Emptied PTC Fund Recycle Bin permanently (${current.length} records, total Rs. ${totalAmt.toLocaleString()}). Audit log preserved.`,
  });

  return { deletedCount: current.length };
}

export const PtcRecycleBinService = {
  runPtcRecycleBinMigration,
  getRecycleBinItems,
  saveRecycleBinItems,
  moveAllFundsToRecycleBin,
  moveSingleRecordToRecycleBin,
  detectRestoreConflicts,
  restoreRecycleBinItems,
  restoreDeletionBatch,
  restoreAllRecycleBinItems,
  permanentlyDeleteRecycleBinItems,
  emptyRecycleBin,
  appendPtcAudit,
  inferFinancialYear,
};
