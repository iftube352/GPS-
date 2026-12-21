/**
 * Scan Library Service
 * Persists scanned documents, multi-page PDFs, book scans, OCR notes, folders, favorites, and Recycle Bin
 * under localStorage (`gps_chambai_scan_library_v1`), synced with GPS Chambai Kohat storage folders
 * and attachable directly to Student, Staff, Exam, PTC, or Office Data records.
 */

export type ScanCategory = 'document' | 'book' | 'two_page' | 'pdf' | 'ocr' | 'id_card' | 'passport';

export interface ScanLibraryPage {
  id: string;
  dataUrl: string;
  originalDataUrl?: string;
  filterId: string;
  ocrText?: string;
  rotationDeg?: 0 | 90 | 180 | 270;
}

export interface ScanDocumentItem {
  id: string;
  title: string;
  category: ScanCategory;
  folderName: string;
  tags: string[];
  pages: ScanLibraryPage[];
  thumbnailUrl: string;
  pdfDataUrl?: string;
  ocrText?: string;
  sizeBytes: number;
  favorite: boolean;
  deletedAt?: string | null;
  attachedErpTarget?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MyScanDraftPage {
  id: string;
  originalDataUrl: string;
  processedDataUrl: string;
  filterId: string;
  ocrText?: string;
  annotationText?: string;
  fingerprint?: string;
  pageNumber?: number;
}

export interface MyScanUnfinishedSession {
  title: string;
  mode: string;
  folderName: string;
  pages: MyScanDraftPage[];
  savedAt: string;
}

export const SCAN_LIBRARY_STORAGE_KEY = 'gps_chambai_scan_library_v1';
export const SCAN_FOLDERS_STORAGE_KEY = 'gps_chambai_scan_folders_v1';
export const UNFINISHED_MY_SCAN_SESSION_KEY = 'gps_chambai_my_scan_unfinished_session_v1';

const DEFAULT_FOLDERS = [
  'Default Folder',
  'All Scans',
  'Office Forms',
  'Textbooks & Guides',
  'Student ID Cards',
  'Teacher Certificates',
  'PTC Bills & Receipts',
];

function safeReadArray<T>(key: string, fallback: T[]): T[] {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteArray<T>(key: string, items: T[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(items));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-scan-library-updated'));
    }
  } catch {
    // ignore storage quota errors
  }
}

export const ScanLibraryService = {
  getFolders(): string[] {
    return safeReadArray<string>(SCAN_FOLDERS_STORAGE_KEY, DEFAULT_FOLDERS);
  },

  addFolder(name: string): string[] {
    const clean = name.trim();
    if (!clean) return this.getFolders();
    const cur = this.getFolders();
    if (!cur.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      const next = [...cur, clean];
      safeWriteArray(SCAN_FOLDERS_STORAGE_KEY, next);
      return next;
    }
    return cur;
  },

  getAllItems(includeTrashed = true): ScanDocumentItem[] {
    const items = safeReadArray<ScanDocumentItem>(SCAN_LIBRARY_STORAGE_KEY, []);
    return includeTrashed ? items : items.filter((i) => !i.deletedAt);
  },

  saveItem(item: Omit<ScanDocumentItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): ScanDocumentItem {
    const list = this.getAllItems(true);
    const now = new Date().toISOString();
    const existingIdx = item.id ? list.findIndex((x) => x.id === item.id) : -1;

    if (existingIdx >= 0) {
      const updated: ScanDocumentItem = {
        ...list[existingIdx],
        ...item,
        id: list[existingIdx].id,
        createdAt: list[existingIdx].createdAt,
        updatedAt: now,
      };
      const next = [...list];
      next[existingIdx] = updated;
      safeWriteArray(SCAN_LIBRARY_STORAGE_KEY, next);
      return updated;
    }

    const created: ScanDocumentItem = {
      ...item,
      id: item.id || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    safeWriteArray(SCAN_LIBRARY_STORAGE_KEY, [created, ...list]);
    return created;
  },

  renameItem(id: string, title: string): ScanDocumentItem | null {
    const list = this.getAllItems(true);
    const next = list.map((item) =>
      item.id === id ? { ...item, title: title.trim() || item.title, updatedAt: new Date().toISOString() } : item
    );
    safeWriteArray(SCAN_LIBRARY_STORAGE_KEY, next);
    return next.find((x) => x.id === id) || null;
  },

  moveItemToFolder(id: string, folderName: string): void {
    this.addFolder(folderName);
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.map((i) =>
        i.id === id ? { ...i, folderName, updatedAt: new Date().toISOString() } : i
      )
    );
  },

  toggleFavorite(id: string): void {
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.map((i) =>
        i.id === id ? { ...i, favorite: !i.favorite, updatedAt: new Date().toISOString() } : i
      )
    );
  },

  duplicateItem(id: string): ScanDocumentItem | null {
    const target = this.getAllItems(true).find((i) => i.id === id);
    if (!target) return null;
    return this.saveItem({
      title: `${target.title} (Copy)`,
      category: target.category,
      folderName: target.folderName,
      tags: [...target.tags],
      pages: target.pages.map((p) => ({ ...p, id: `${p.id}_copy` })),
      thumbnailUrl: target.thumbnailUrl,
      pdfDataUrl: target.pdfDataUrl,
      ocrText: target.ocrText,
      sizeBytes: target.sizeBytes,
      favorite: false,
      deletedAt: null,
      attachedErpTarget: target.attachedErpTarget,
    });
  },

  softDeleteItem(id: string): void {
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.map((i) => (i.id === id ? { ...i, deletedAt: new Date().toISOString() } : i))
    );
  },

  restoreItem(id: string): void {
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.map((i) => (i.id === id ? { ...i, deletedAt: null } : i))
    );
  },

  permanentDeleteItem(id: string): void {
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.filter((i) => i.id !== id)
    );
  },

  attachToErpTarget(id: string, targetLabel: string): void {
    const list = this.getAllItems(true);
    safeWriteArray(
      SCAN_LIBRARY_STORAGE_KEY,
      list.map((i) =>
        i.id === id
          ? { ...i, attachedErpTarget: targetLabel, updatedAt: new Date().toISOString() }
          : i
      )
    );
  },

  saveUnfinishedSession(session: MyScanUnfinishedSession): { saved: boolean; trimmed?: boolean } {
    if (typeof localStorage === 'undefined') return { saved: false };
    try {
      if (!session.pages || session.pages.length === 0) {
        localStorage.removeItem(UNFINISHED_MY_SCAN_SESSION_KEY);
        return { saved: true };
      }
      localStorage.setItem(UNFINISHED_MY_SCAN_SESSION_KEY, JSON.stringify(session));
      return { saved: true };
    } catch {
      // QuotaExceededError fallback: strip duplicate originalDataUrl when processed already exists
      try {
        const compacted: MyScanUnfinishedSession = {
          ...session,
          pages: session.pages.slice(0, 12).map((p) => ({
            ...p,
            originalDataUrl: p.processedDataUrl,
          })),
        };
        localStorage.setItem(UNFINISHED_MY_SCAN_SESSION_KEY, JSON.stringify(compacted));
        return { saved: true, trimmed: true };
      } catch {
        return { saved: false };
      }
    }
  },

  loadUnfinishedSession(): MyScanUnfinishedSession | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(UNFINISHED_MY_SCAN_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as MyScanUnfinishedSession;
      if (!parsed || !Array.isArray(parsed.pages) || parsed.pages.length === 0) return null;
      return parsed;
    } catch {
      return null;
    }
  },

  clearUnfinishedSession(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(UNFINISHED_MY_SCAN_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  },
};
