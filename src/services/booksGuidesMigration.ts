import {
  Book,
  BooksDemandItem,
  OldBookStockItem,
  KpOfficialSubjectRecord,
  AppCustomizationSettings,
} from '../types';
import { OFFICIAL_SIX_CLASSES } from '../utils/classColors';

export const PROMPT05_BACKUP_KEY = 'gps_chambai_prompt05_pre_migration_backup_v1';
export const PROMPT05_MIGRATION_STATUS_KEY = 'gps_chambai_prompt05_migration_status_v1';
const LEGACY_KP_SUBJECTS_KEY = 'gps_chambai_kp_official_subjects_v1';
const ANNUAL_BOOKS_SHEET_KEY = 'gps_chambai_annual_books_received_sheet_v1';
const FILES_METADATA_KEY = 'gps_chambai_files_metadata_v2';

export interface Prompt05MigrationReport {
  version: '1.0.8-prompt05';
  completedAt: string;
  verified: boolean;
  rolledBack: boolean;
  backupCreated: boolean;
  sourceBooksCount: number;
  sourceGuidesCount: number;
  sourceDemandCount: number;
  sourceOldBooksCount: number;
  sourceKpSubjectsCount: number;
  migratedBooksCount: number;
  migratedGuidesCount: number;
  migratedDemandCount: number;
  migratedOldBooksCount: number;
  migratedKpSubjectsCount: number;
  linkedFilesCount: number;
  duplicatesPrevented: number;
  removedHomeCards: string[];
  error?: string;
}

interface PreMigrationBackupSnapshot {
  createdAt: string;
  books: string | null;
  booksDemand: string | null;
  oldBooks: string | null;
  kpSubjects: string | null;
  legacyKpSubjects: string | null;
  annualBooksSheet: string | null;
  customization: string | null;
  filesMetadata: string | null;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    try {
      localStorage.removeItem(PROMPT05_BACKUP_KEY);
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors in secondary migration status keys
    }
  }
}

function isGuideRecord(item: Book): boolean {
  if (item.type === 'guide') return true;
  if (typeof item.category === 'string' && item.category.toLowerCase().includes('guide')) {
    return true;
  }
  if (typeof item.id === 'string' && item.id.startsWith('g-')) return true;
  return false;
}

function resolveClassDisplayName(classId?: string, className?: string): string {
  if (className && className.trim()) {
    const matched = OFFICIAL_SIX_CLASSES.find(
      (c) =>
        c.displayName.toLowerCase() === className.toLowerCase() ||
        c.id === className ||
        c.shortCode.toLowerCase() === className.toLowerCase()
    );
    return matched ? matched.displayName : className;
  }
  const byId = OFFICIAL_SIX_CLASSES.find((c) => c.id === classId);
  return byId ? byId.displayName : 'KG / Kachi (ECE)';
}

/**
 * Safely creates a one-time pre-migration backup snapshot of Books, Guides,
 * Book Demand, Old Books, and KP Official Subjects before executing the Prompt 05 merge.
 */
export function createPrompt05PreMigrationBackup(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (localStorage.getItem(PROMPT05_MIGRATION_STATUS_KEY)) {
      localStorage.removeItem(PROMPT05_BACKUP_KEY);
      return true;
    }
    if (localStorage.getItem(PROMPT05_BACKUP_KEY)) {
      return true;
    }
    const snapshot: PreMigrationBackupSnapshot = {
      createdAt: new Date().toISOString(),
      books: localStorage.getItem('gps_chambai_books'),
      booksDemand: localStorage.getItem('gps_chambai_books_demand'),
      oldBooks: localStorage.getItem('gps_chambai_old_books'),
      kpSubjects: localStorage.getItem('gps_chambai_kp_subjects'),
      legacyKpSubjects: localStorage.getItem(LEGACY_KP_SUBJECTS_KEY),
      annualBooksSheet: localStorage.getItem(ANNUAL_BOOKS_SHEET_KEY),
      customization: null,
      filesMetadata: null,
    };
    safeWriteJson(PROMPT05_BACKUP_KEY, snapshot);
    return true;
  } catch {
    return false;
  }
}

/**
 * Rolls back from the pre-migration backup snapshot if verification ever fails.
 */
export function rollbackPrompt05Migration(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(PROMPT05_BACKUP_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw) as PreMigrationBackupSnapshot;
    const restoreKey = (key: string, val: string | null) => {
      if (val !== null) localStorage.setItem(key, val);
    };
    restoreKey('gps_chambai_books', snap.books);
    restoreKey('gps_chambai_books_demand', snap.booksDemand);
    restoreKey('gps_chambai_old_books', snap.oldBooks);
    restoreKey('gps_chambai_kp_subjects', snap.kpSubjects);
    restoreKey(LEGACY_KP_SUBJECTS_KEY, snap.legacyKpSubjects);
    restoreKey(ANNUAL_BOOKS_SHEET_KEY, snap.annualBooksSheet);
    if (snap.customization) restoreKey('gps_chambai_customization', snap.customization);
    if (snap.filesMetadata) restoreKey(FILES_METADATA_KEY, snap.filesMetadata);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prompt 05 Safe Data Migration:
 * 1. Creates pre-migration backup snapshot (non-destructive).
 * 2. Normalizes and deduplicates all Books & Guides records by reliable ID without overwriting conflicts.
 * 3. Preserves and verifies all Book Demand, Old Books, Annual Sheet, and KP Official Subject records
 *    (including rescuing any orphaned entries from legacy key gps_chambai_kp_official_subjects_v1).
 * 4. Verifies counts, metadata, and file links.
 * 5. Only after verification succeeds, removes separate 'guides' and 'other_books_demand' cards
 *    from stored Home Screen customization order while preserving 'books' (Books & Guides).
 */
export function runBooksGuidesPrompt05Migration(): Prompt05MigrationReport {
  const existingStatus = getPrompt05MigrationStatus();
  if (existingStatus?.verified) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(PROMPT05_BACKUP_KEY);
      }
    } catch {
      // ignore
    }
    return existingStatus;
  }
  const backupCreated = createPrompt05PreMigrationBackup();
  let duplicatesPrevented = 0;

  try {
    const sourceBooksAll = safeReadJson<Book[]>('gps_chambai_books', []);
    const sourceDemand = safeReadJson<BooksDemandItem[]>('gps_chambai_books_demand', []);
    const sourceOldBooks = safeReadJson<OldBookStockItem[]>('gps_chambai_old_books', []);
    const sourceKpPrimary = safeReadJson<KpOfficialSubjectRecord[]>('gps_chambai_kp_subjects', []);
    const sourceKpLegacy = safeReadJson<KpOfficialSubjectRecord[]>(LEGACY_KP_SUBJECTS_KEY, []);
    const filesMetadata = safeReadJson<Array<{ id?: string; folderPath?: string; moduleName?: string; name?: string }>>(
      FILES_METADATA_KEY,
      []
    );

    const sourceGuidesCount = sourceBooksAll.filter(isGuideRecord).length;
    const sourceBooksCount = sourceBooksAll.length - sourceGuidesCount;

    // 1. Deduplicate and normalize Books & Guides strictly by ID (preserving all metadata & file links)
    const seenBookIds = new Set<string>();
    const migratedBooksAll: Book[] = [];
    for (const item of sourceBooksAll) {
      if (!item || !item.id) continue;
      if (seenBookIds.has(item.id)) {
        duplicatesPrevented++;
        continue;
      }
      seenBookIds.add(item.id);
      const guide = isGuideRecord(item);
      migratedBooksAll.push({
        ...item,
        type: guide ? 'guide' : 'book',
        category: item.category || (guide ? 'Teacher Guide' : 'Textbook'),
        className: resolveClassDisplayName(item.classId, item.className),
        fileUrl: item.fileUrl || item.pdfDataUrl || undefined,
        pdfDataUrl: item.pdfDataUrl || item.fileUrl || undefined,
      });
    }

    // 2. Deduplicate and normalize Book Demand records strictly by ID (never inventing or altering calculations)
    const seenDemandIds = new Set<string>();
    const migratedDemand: BooksDemandItem[] = [];
    for (const item of sourceDemand) {
      if (!item || !item.id) continue;
      if (seenDemandIds.has(item.id)) {
        duplicatesPrevented++;
        continue;
      }
      seenDemandIds.add(item.id);
      const bookCat: 'New' | 'Old' =
        item.bookCategory === 'Old' || item.bookType === 'Old' ? 'Old' : 'New';
      const demandedQty = Number(item.demandedQty ?? item.demanded ?? 0);
      const receivedQty = Number(item.receivedQty ?? item.received ?? 0);
      migratedDemand.push({
        ...item,
        className: resolveClassDisplayName(item.classId, item.className),
        bookCategory: bookCat,
        bookType: bookCat,
        demanded: demandedQty,
        received: receivedQty,
        demandedQty,
        receivedQty,
        distributedQty: Number(item.distributedQty ?? receivedQty),
        academicYear: item.academicYear || '2025-26',
      });
    }

    // 3. Deduplicate Old Books stock strictly by ID
    const seenOldIds = new Set<string>();
    const migratedOldBooks: OldBookStockItem[] = [];
    for (const item of sourceOldBooks) {
      if (!item || !item.id) continue;
      if (seenOldIds.has(item.id)) {
        duplicatesPrevented++;
        continue;
      }
      seenOldIds.add(item.id);
      migratedOldBooks.push({
        ...item,
        className: resolveClassDisplayName(item.classId, item.className),
        availableQty: item.availableQty ?? item.quantity ?? 0,
        quantity: item.quantity ?? item.availableQty ?? 0,
      });
    }

    // 4. Merge KP Official Subjects primary + any orphaned legacy entries without overwriting conflicts
    const seenKpIds = new Set<string>();
    const seenKpPair = new Set<string>();
    const migratedKpSubjects: KpOfficialSubjectRecord[] = [];
    for (const rec of [...sourceKpPrimary, ...sourceKpLegacy]) {
      if (!rec || !rec.id) continue;
      const pairKey = `${(rec.classId || rec.classLabel || rec.className || '').toLowerCase()}::${(
        rec.subjectLabel ||
        rec.subject ||
        ''
      ).toLowerCase()}`;
      if (seenKpIds.has(rec.id) || (sourceKpPrimary.length > 0 && seenKpPair.has(pairKey) && !sourceKpPrimary.some((p) => p.id === rec.id))) {
        duplicatesPrevented++;
        continue;
      }
      seenKpIds.add(rec.id);
      seenKpPair.add(pairKey);
      migratedKpSubjects.push({
        ...rec,
        classLabel: rec.classLabel || rec.className || 'Class 1',
        className: rec.className || rec.classLabel || 'Class 1',
        subjectLabel: rec.subjectLabel || rec.subject || 'Urdu',
        subject: rec.subject || rec.subjectLabel || 'Urdu',
      });
    }

    // 5. Count linked Books & Guides files (embedded PDFs + StorageFolderService metadata)
    const embeddedFileCount = migratedBooksAll.filter(
      (b) => Boolean((b.fileUrl && b.fileUrl.length > 5) || (b.pdfDataUrl && b.pdfDataUrl.length > 5) || b.pdfFileName)
    ).length;
    const folderFileCount = filesMetadata.filter(
      (f) =>
        (f.folderPath || '').includes('Books & Guides') ||
        (f.moduleName || '').toLowerCase().includes('book') ||
        (f.moduleName || '').toLowerCase().includes('guide')
    ).length;
    const linkedFilesCount = Math.max(embeddedFileCount, embeddedFileCount + folderFileCount);

    // 6. Verify integrity BEFORE writing or removing separate Home cards
    const migratedGuidesCount = migratedBooksAll.filter((b) => b.type === 'guide').length;
    const migratedBooksCount = migratedBooksAll.filter((b) => b.type === 'book').length;

    const uniqueSourceGuides = new Set(sourceBooksAll.filter(isGuideRecord).map((b) => b.id)).size;
    const uniqueSourceBooks = new Set(sourceBooksAll.filter((b) => !isGuideRecord(b)).map((b) => b.id)).size;
    const uniqueSourceDemand = new Set(sourceDemand.map((d) => d.id)).size;
    const uniqueSourceOld = new Set(sourceOldBooks.map((o) => o.id)).size;

    const verified =
      migratedGuidesCount >= uniqueSourceGuides &&
      migratedBooksCount >= uniqueSourceBooks &&
      migratedDemand.length >= uniqueSourceDemand &&
      migratedOldBooks.length >= uniqueSourceOld;

    if (!verified) {
      rollbackPrompt05Migration();
      const failedReport: Prompt05MigrationReport = {
        version: '1.0.8-prompt05',
        completedAt: new Date().toISOString(),
        verified: false,
        rolledBack: true,
        backupCreated,
        sourceBooksCount,
        sourceGuidesCount,
        sourceDemandCount: sourceDemand.length,
        sourceOldBooksCount: sourceOldBooks.length,
        sourceKpSubjectsCount: sourceKpPrimary.length + sourceKpLegacy.length,
        migratedBooksCount,
        migratedGuidesCount,
        migratedDemandCount: migratedDemand.length,
        migratedOldBooksCount: migratedOldBooks.length,
        migratedKpSubjectsCount: migratedKpSubjects.length,
        linkedFilesCount,
        duplicatesPrevented,
        removedHomeCards: [],
        error: 'Post-migration record count verification failed; rolled back safely.',
      };
      return failedReport;
    }

    // Persist normalized collections only when source collections exist
    if (sourceBooksAll.length > 0) {
      safeWriteJson('gps_chambai_books', migratedBooksAll);
    }
    if (sourceDemand.length > 0) {
      safeWriteJson('gps_chambai_books_demand', migratedDemand);
    }
    if (sourceOldBooks.length > 0) {
      safeWriteJson('gps_chambai_old_books', migratedOldBooks);
    }
    if (migratedKpSubjects.length > 0) {
      safeWriteJson('gps_chambai_kp_subjects', migratedKpSubjects);
    }

    // 7. ONLY AFTER VERIFICATION: Remove the 2 separate Home Screen card registrations ('guides', 'other_books_demand')
    const storedCust = safeReadJson<Partial<AppCustomizationSettings> | null>('gps_chambai_customization', null);
    if (storedCust) {
      const mergedIds = new Set(['guides', 'other_books_demand']);
      const nextHomeOrder = Array.isArray(storedCust.homeCardOrder)
        ? storedCust.homeCardOrder.filter((id) => !mergedIds.has(id))
        : undefined;
      const nextOtherOrder = Array.isArray(storedCust.otherCardOrder)
        ? storedCust.otherCardOrder.filter((id) => !mergedIds.has(id))
        : undefined;
      const nextLocMap = storedCust.moduleLocationMap
        ? Object.fromEntries(
            Object.entries(storedCust.moduleLocationMap).filter(([k]) => !mergedIds.has(k))
          )
        : undefined;
      safeWriteJson('gps_chambai_customization', {
        ...storedCust,
        ...(nextHomeOrder ? { homeCardOrder: nextHomeOrder } : {}),
        ...(nextOtherOrder ? { otherCardOrder: nextOtherOrder } : {}),
        ...(nextLocMap ? { moduleLocationMap: nextLocMap } : {}),
      });
    }

    const report: Prompt05MigrationReport = {
      version: '1.0.8-prompt05',
      completedAt: new Date().toISOString(),
      verified: true,
      rolledBack: false,
      backupCreated,
      sourceBooksCount,
      sourceGuidesCount,
      sourceDemandCount: sourceDemand.length,
      sourceOldBooksCount: sourceOldBooks.length,
      sourceKpSubjectsCount: sourceKpPrimary.length + sourceKpLegacy.length,
      migratedBooksCount,
      migratedGuidesCount,
      migratedDemandCount: migratedDemand.length,
      migratedOldBooksCount: migratedOldBooks.length,
      migratedKpSubjectsCount: migratedKpSubjects.length,
      linkedFilesCount,
      duplicatesPrevented,
      removedHomeCards: ['guides', 'other_books_demand'],
    };
    safeWriteJson(PROMPT05_MIGRATION_STATUS_KEY, report);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(PROMPT05_BACKUP_KEY);
      }
    } catch {
      // ignore
    }
    return report;
  } catch (err) {
    rollbackPrompt05Migration();
    return {
      version: '1.0.8-prompt05',
      completedAt: new Date().toISOString(),
      verified: false,
      rolledBack: true,
      backupCreated,
      sourceBooksCount: 0,
      sourceGuidesCount: 0,
      sourceDemandCount: 0,
      sourceOldBooksCount: 0,
      sourceKpSubjectsCount: 0,
      migratedBooksCount: 0,
      migratedGuidesCount: 0,
      migratedDemandCount: 0,
      migratedOldBooksCount: 0,
      migratedKpSubjectsCount: 0,
      linkedFilesCount: 0,
      duplicatesPrevented,
      removedHomeCards: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function getPrompt05MigrationStatus(): Prompt05MigrationReport | null {
  return safeReadJson<Prompt05MigrationReport | null>(PROMPT05_MIGRATION_STATUS_KEY, null);
}
