import { StorageService } from './storage';
import { StorageFolderService } from './storageFolderService';

export type StickerVaultFolderKind =
  | 'signatures'
  | 'stickers'
  | 'borders'
  | 'documents'
  | 'general';

export type StickerVaultSection = 'stickers' | 'files';

export type StickerVaultFileKind =
  | 'image'
  | 'pdf'
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'video'
  | 'audio'
  | 'document';

export type StickerVaultAssetRole =
  | 'signature'
  | 'stamp'
  | 'sticker'
  | 'border'
  | 'document';

export type VaultDuplicateResolution =
  | 'keep_both'
  | 'auto_rename'
  | 'replace'
  | 'skip';

export type VaultSortOrder =
  | 'newest'
  | 'oldest'
  | 'name_asc'
  | 'name_desc'
  | 'size_desc'
  | 'type';

export type VaultIntegrityStatus = 'ok' | 'missing' | 'builtin';

export interface StickerVaultFolder {
  id: string;
  name: string;
  color: string;
  kind: StickerVaultFolderKind;
  section?: StickerVaultSection;
  parentId?: string | null;
  isBuiltIn?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface StickerVaultFile {
  id: string;
  folderId: string;
  name: string;
  fileName: string;
  dataUrl: string;
  mimeType: string;
  extension: string;
  fileKind: StickerVaultFileKind;
  assetRole: StickerVaultAssetRole;
  sizeBytes?: number;
  checksum?: string;
  isBuiltIn?: boolean;
  integrityStatus?: VaultIntegrityStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface PlacedDocSigStamp {
  id: string;
  assetId: string;
  name: string;
  dataUrl: string;
  assetRole: StickerVaultAssetRole;
  xPx: number;
  yPx: number;
  widthPx: number;
  rotationDeg: number;
}

export interface UploadJobFailedItem {
  fileName: string;
  relativePath?: string;
  folderId: string;
  mimeType: string;
  sizeBytes: number;
  errorMessage: string;
}

export interface UploadJobRecord {
  id: string;
  targetFolderId: string;
  targetFolderName: string;
  status: 'running' | 'interrupted' | 'completed' | 'cancelled' | 'partial_failed';
  totalCount: number;
  processedCount: number;
  uploadedCount: number;
  skippedCount: number;
  failedCount: number;
  currentFileName?: string;
  failedItems: UploadJobFailedItem[];
  startedAt: string;
  updatedAt: string;
}

export interface BatchUploadProgress {
  jobId: string;
  total: number;
  processed: number;
  uploaded: number;
  skipped: number;
  failed: number;
  percent: number;
  currentFileName: string;
  currentTargetFolderName: string;
}

export interface BatchUploadSummary {
  jobId: string;
  status: 'completed' | 'cancelled' | 'partial_failed';
  total: number;
  uploaded: number;
  skipped: number;
  failed: number;
  cancelled: boolean;
  createdFiles: StickerVaultFile[];
  failedItems: UploadJobFailedItem[];
  createdSubfolderCount: number;
}

export interface BatchUploadInputItem {
  file?: File | Blob;
  blob?: Blob;
  dataUrl?: string;
  fileName: string;
  name?: string;
  mimeType?: string;
  sizeBytes?: number;
  relativePath?: string;
}

export interface DuplicateConflictDecision {
  resolution: VaultDuplicateResolution;
  applyToAll?: boolean;
}

export interface ProcessBatchOptions {
  targetFolderId: string;
  preserveFolderStructure?: boolean;
  defaultDuplicateResolution?: VaultDuplicateResolution;
  onProgress?: (progress: BatchUploadProgress) => void;
  onDuplicateConflict?: (info: {
    incomingName: string;
    incomingSizeBytes: number;
    targetFolder: StickerVaultFolder;
    existingFile: StickerVaultFile;
  }) => Promise<DuplicateConflictDecision>;
  abortSignal?: AbortSignal;
}

export interface StorageDiagnosticsReport {
  engine: 'IndexedDB Blob Vault' | 'In-Memory Fallback';
  persistentGranted: boolean;
  totalFolders: number;
  rootFolders: number;
  nestedSubfolders: number;
  totalFiles: number;
  builtInAssets: number;
  userUploadedFiles: number;
  vaultUsedBytes: number;
  estimatedOriginUsageBytes: number | null;
  estimatedQuotaBytes: number | null;
  deviceAvailableBytes: number | null;
  interruptedJobsCount: number;
  missingBlobCount: number;
  lastIntegrityCheckAt: string | null;
}

const VAULT_IDB_NAME = 'GpsChambaiStickerFileVaultDB';
const VAULT_IDB_VERSION = 1;
const STORE_FOLDERS = 'folders';
const STORE_FILES_META = 'files_meta';
const STORE_FILE_BLOBS = 'file_blobs';
const STORE_UPLOAD_JOBS = 'upload_jobs';
const STORE_PLACED_OVERLAYS = 'placed_overlays';

const LEGACY_FOLDERS_KEY = 'gps_chambai_sticker_vault_folders_v1';
const LEGACY_FILES_KEY = 'gps_chambai_sticker_vault_files_v1';
const LEGACY_OVERLAYS_KEY = 'gps_chambai_placed_sig_stamps_v1';
const LEGACY_CAMERA_STICKERS_KEY = 'gps_chambai_camera_uploaded_stickers_v2';
const LEGACY_SEED_KEY = 'gps_chambai_sticker_vault_seed_v1';
const IDB_MIGRATED_KEY = 'gps_chambai_vault_idb_migrated_v2';
const META_BACKUP_KEY = 'gps_chambai_vault_light_meta_v2';

export const VAULT_FOLDER_COLORS: string[] = [
  '#059669',
  '#7C3AED',
  '#EA580C',
  '#2563EB',
  '#DB2777',
  '#0D9488',
  '#D97706',
  '#0284C7',
  '#4F46E5',
  '#334155',
];

function buildSvgBorderDataUrl(opts: {
  outerColor: string;
  innerColor: string;
  cornerColor: string;
  badgeText?: string;
}): string {
  const { outerColor, innerColor, cornerColor, badgeText = 'GPS CHAMBAI KOHAT' } = opts;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" fill="none">
    <rect x="14" y="14" width="1172" height="772" rx="28" stroke="${outerColor}" stroke-width="18"/>
    <rect x="34" y="34" width="1132" height="732" rx="18" stroke="${innerColor}" stroke-width="5" stroke-dasharray="18 8"/>
    <path d="M26 96 L26 26 L96 26" stroke="${cornerColor}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M1104 26 L1174 26 L1174 96" stroke="${cornerColor}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M26 704 L26 774 L96 774" stroke="${cornerColor}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M1104 774 L1174 774 L1174 704" stroke="${cornerColor}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="52" cy="52" r="10" fill="${cornerColor}"/>
    <circle cx="1148" cy="52" r="10" fill="${cornerColor}"/>
    <circle cx="52" cy="748" r="10" fill="${cornerColor}"/>
    <circle cx="1148" cy="748" r="10" fill="${cornerColor}"/>
    <rect x="420" y="734" width="360" height="44" rx="22" fill="${outerColor}"/>
    <text x="600" y="763" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="22" font-weight="900" letter-spacing="2">${badgeText}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function inferSectionFromFolderKind(kind: StickerVaultFolderKind): StickerVaultSection {
  return kind === 'documents' ? 'files' : 'stickers';
}

export const DEFAULT_VAULT_FOLDERS: StickerVaultFolder[] = [
  {
    id: 'folder-signatures',
    name: 'Signatures & Stamps',
    color: '#059669',
    kind: 'signatures',
    section: 'stickers',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'folder-stickers',
    name: 'Camera Stickers',
    color: '#7C3AED',
    kind: 'stickers',
    section: 'stickers',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'folder-borders',
    name: 'Video & Photo Borders',
    color: '#EA580C',
    kind: 'borders',
    section: 'stickers',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'folder-school-logos',
    name: 'School Logos',
    color: '#0D9488',
    kind: 'stickers',
    section: 'stickers',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'folder-educational-stickers',
    name: 'Educational Stickers',
    color: '#4F46E5',
    kind: 'stickers',
    section: 'stickers',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'folder-documents',
    name: 'Documents & Files',
    color: '#2563EB',
    kind: 'documents',
    section: 'files',
    parentId: null,
    isBuiltIn: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_VAULT_FILES: StickerVaultFile[] = [
  {
    id: 'sig-stamp-official',
    folderId: 'folder-signatures',
    name: 'Head Teacher Official Stamp',
    fileName: 'head_teacher_stamp.png',
    dataUrl: '/assets/aistudio/image_020_a379be76.png',
    mimeType: 'image/png',
    extension: 'png',
    fileKind: 'image',
    assetRole: 'stamp',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sig-hand-1',
    folderId: 'folder-signatures',
    name: 'Head Teacher Signature 1',
    fileName: 'head_teacher_signature_1.png',
    dataUrl: '/assets/aistudio/image_019_11ad539e.png',
    mimeType: 'image/png',
    extension: 'png',
    fileKind: 'image',
    assetRole: 'signature',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sig-hand-2',
    folderId: 'folder-signatures',
    name: 'PSHT Signature 2',
    fileName: 'psht_signature_2.png',
    dataUrl: '/assets/aistudio/image_021_491fb5ac.png',
    mimeType: 'image/png',
    extension: 'png',
    fileKind: 'image',
    assetRole: 'signature',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'stk-school-crest',
    folderId: 'folder-stickers',
    name: 'GPS Chambai Crest',
    fileName: 'Logo_1_7cf873f7.png',
    dataUrl: '/assets/aistudio/Logo_1_7cf873f7.png',
    mimeType: 'image/png',
    extension: 'png',
    fileKind: 'image',
    assetRole: 'sticker',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'stk-school-seal',
    folderId: 'folder-stickers',
    name: 'GPS Chambai Official Seal',
    fileName: '20260903_200547_79893d25.png',
    dataUrl: '/assets/aistudio/20260903_200547_79893d25.png',
    mimeType: 'image/png',
    extension: 'png',
    fileKind: 'image',
    assetRole: 'sticker',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'brd-emerald-gold',
    folderId: 'folder-borders',
    name: 'Emerald & Gold Frame',
    fileName: 'emerald_gold_border.svg',
    dataUrl: buildSvgBorderDataUrl({
      outerColor: '#059669',
      innerColor: '#FBBF24',
      cornerColor: '#F59E0B',
      badgeText: 'GPS CHAMBAI KOHAT',
    }),
    mimeType: 'image/svg+xml',
    extension: 'svg',
    fileKind: 'image',
    assetRole: 'border',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'brd-royal-blue',
    folderId: 'folder-borders',
    name: 'Royal Blue Ribbon Border',
    fileName: 'royal_blue_border.svg',
    dataUrl: buildSvgBorderDataUrl({
      outerColor: '#1D4ED8',
      innerColor: '#38BDF8',
      cornerColor: '#FDE047',
      badgeText: 'ANNUAL DAY • GPS CHAMBAI',
    }),
    mimeType: 'image/svg+xml',
    extension: 'svg',
    fileKind: 'image',
    assetRole: 'border',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'brd-rose-celebration',
    folderId: 'folder-borders',
    name: 'Rose Celebration Frame',
    fileName: 'rose_celebration_border.svg',
    dataUrl: buildSvgBorderDataUrl({
      outerColor: '#DB2777',
      innerColor: '#F472B6',
      cornerColor: '#FDE047',
      badgeText: 'CEREMONY • GPS CHAMBAI',
    }),
    mimeType: 'image/svg+xml',
    extension: 'svg',
    fileKind: 'image',
    assetRole: 'border',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'brd-classic-gold',
    folderId: 'folder-borders',
    name: 'Classic Golden Border',
    fileName: 'classic_gold_border.svg',
    dataUrl: buildSvgBorderDataUrl({
      outerColor: '#B45309',
      innerColor: '#FDE047',
      cornerColor: '#F59E0B',
      badgeText: 'EMIS 16454 • KOHAT',
    }),
    mimeType: 'image/svg+xml',
    extension: 'svg',
    fileKind: 'image',
    assetRole: 'border',
    isBuiltIn: true,
    integrityStatus: 'builtin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

// ============================================================================
// In-Memory State Mirror + ObjectURL Registry
// ============================================================================
let foldersCache: StickerVaultFolder[] | null = null;
let filesCache: StickerVaultFile[] | null = null;
let placedOverlaysCache: Record<string, PlacedDocSigStamp[]> | null = null;
let uploadJobsCache: UploadJobRecord[] | null = null;
let vaultInitialized = false;
let initPromise: Promise<void> | null = null;
let persistentStorageGranted = false;
let lastIntegrityCheckAt: string | null = null;

const objectUrlCache = new Map<string, string>();
const inMemoryBlobFallback = new Map<string, Blob>();

function safeReadLocal<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteLocal(key: string, value: unknown): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function emitVaultEvent() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('gps-sticker-vault-updated'));
  }
}

function emitOverlayEvent(docKey?: string) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(
      new CustomEvent('gps-sig-overlays-updated', { detail: { docKey } })
    );
  }
}

function escapeHtmlAttr(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(VAULT_IDB_NAME, VAULT_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
          db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_FILES_META)) {
          const fs = db.createObjectStore(STORE_FILES_META, { keyPath: 'id' });
          fs.createIndex('folderId', 'folderId', { unique: false });
          fs.createIndex('fileName', 'fileName', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_FILE_BLOBS)) {
          db.createObjectStore(STORE_FILE_BLOBS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_UPLOAD_JOBS)) {
          db.createObjectStore(STORE_UPLOAD_JOBS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_PLACED_OVERLAYS)) {
          db.createObjectStore(STORE_PLACED_OVERLAYS, { keyPath: 'docKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB vault'));
    } catch (err) {
      reject(err);
    }
  });
}

function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error || new Error(`IDB getAll failed: ${storeName}`));
  });
}

function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error || new Error(`IDB get failed: ${storeName}`));
  });
}

function idbPut(db: IDBDatabase, storeName: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onerror = () => reject(req.error || new Error(`IDB put failed: ${storeName}`));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`IDB tx put failed: ${storeName}`));
    tx.onabort = () => reject(tx.error || new Error(`IDB tx aborted: ${storeName}`));
  });
}

function idbDelete(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onerror = () => reject(req.error || new Error(`IDB delete failed: ${storeName}`));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`IDB tx delete failed: ${storeName}`));
  });
}

function dataUrlToBlobSync(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    return new Blob([dataUrl], { type: fallbackMime });
  }
  const meta = dataUrl.slice(0, commaIdx);
  const mimeMatch = meta.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const payload = dataUrl.slice(commaIdx + 1);
  if (meta.includes(';base64')) {
    const bin = atob(payload);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      arr[i] = bin.charCodeAt(i);
    }
    return new Blob([arr], { type: mime });
  }
  return new Blob([decodeURIComponent(payload)], { type: mime });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== 'undefined') {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Failed to read blob'));
      reader.readAsDataURL(blob);
      return;
    }
    blob
      .arrayBuffer()
      .then((buf) => {
        const bytes = new Uint8Array(buf);
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        resolve(`data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`);
      })
      .catch(reject);
  });
}

async function computeQuickChecksum(blob: Blob): Promise<string> {
  try {
    // Fast deterministic digest on head + tail + size for instant deduplication/verification
    const headSize = Math.min(blob.size, 65536);
    const headBuf = await blob.slice(0, headSize).arrayBuffer();
    if (typeof crypto !== 'undefined' && crypto.subtle && blob.size <= 12 * 1024 * 1024) {
      const fullBuf = blob.size <= headSize ? headBuf : await blob.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', fullBuf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    const view = new Uint8Array(headBuf);
    let h = 2166136261 ^ blob.size;
    for (let i = 0; i < view.length; i++) {
      h ^= view[i];
      h = Math.imul(h, 16777619);
    }
    return `fnv-${blob.size}-${(h >>> 0).toString(16)}`;
  } catch {
    return `sz-${blob.size}-${Date.now().toString(36)}`;
  }
}

function registerObjectUrl(fileId: string, blob: Blob): string {
  inMemoryBlobFallback.set(fileId, blob);
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const old = objectUrlCache.get(fileId);
    if (old && old.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(old);
      } catch {
        // ignore
      }
    }
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(fileId, url);
    return url;
  }
  return '';
}

function revokeObjectUrl(fileId: string): void {
  inMemoryBlobFallback.delete(fileId);
  const old = objectUrlCache.get(fileId);
  if (old && old.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(old);
    } catch {
      // ignore
    }
  }
  objectUrlCache.delete(fileId);
}

export function classifyFileMetadata(
  fileName: string,
  mimeType: string,
  folderKind: StickerVaultFolderKind
): { extension: string; fileKind: StickerVaultFileKind; assetRole: StickerVaultAssetRole } {
  const cleanName = (fileName || '').trim();
  const extMatch = cleanName.match(/\.([a-zA-Z0-9]+)$/);
  const extFromName = extMatch ? extMatch[1].toLowerCase() : '';
  const mime = (mimeType || '').toLowerCase();

  let extension = extFromName;
  if (!extension) {
    if (mime.includes('png')) extension = 'png';
    else if (mime.includes('gif')) extension = 'gif';
    else if (mime.includes('webp')) extension = 'webp';
    else if (mime.includes('svg')) extension = 'svg';
    else if (mime.includes('jpeg') || mime.includes('jpg')) extension = 'jpg';
    else if (mime.includes('mp4')) extension = 'mp4';
    else if (mime.includes('webm')) extension = 'webm';
    else if (mime.includes('quicktime')) extension = 'mov';
    else if (mime.includes('mpeg') || mime.includes('mp3')) extension = 'mp3';
    else if (mime.includes('wav')) extension = 'wav';
    else if (mime.includes('ogg')) extension = 'ogg';
    else if (mime.includes('pdf')) extension = 'pdf';
    else if (mime.includes('presentationml') || mime.includes('powerpoint')) extension = 'pptx';
    else if (mime.includes('wordprocessingml')) extension = 'docx';
    else if (mime.includes('msword')) extension = 'doc';
    else if (mime.includes('spreadsheetml')) extension = 'xlsx';
    else if (mime.includes('ms-excel')) extension = 'xls';
    else if (mime.includes('text/plain')) extension = 'txt';
    else extension = 'file';
  }

  let fileKind: StickerVaultFileKind = 'document';
  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico'].includes(extension)
  ) {
    fileKind = 'image';
  } else if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'mkv', '3gp', 'avi', 'm4v'].includes(extension)
  ) {
    fileKind = 'video';
  } else if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'].includes(extension)
  ) {
    fileKind = 'audio';
  } else if (extension === 'pdf' || mime.includes('pdf')) {
    fileKind = 'pdf';
  } else if (['doc', 'docx', 'rtf', 'odt'].includes(extension) || mime.includes('word')) {
    fileKind = 'word';
  } else if (
    ['xls', 'xlsx', 'csv', 'ods'].includes(extension) ||
    mime.includes('excel') ||
    mime.includes('spreadsheet')
  ) {
    fileKind = 'excel';
  } else if (
    ['ppt', 'pptx', 'odp'].includes(extension) ||
    mime.includes('powerpoint') ||
    mime.includes('presentation')
  ) {
    fileKind = 'powerpoint';
  }

  let assetRole: StickerVaultAssetRole = 'document';
  if (folderKind === 'signatures' && fileKind === 'image') {
    assetRole =
      cleanName.toLowerCase().includes('stamp') || cleanName.toLowerCase().includes('seal')
        ? 'stamp'
        : 'signature';
  } else if (folderKind === 'borders' && fileKind === 'image') {
    assetRole = 'border';
  } else if ((folderKind === 'stickers' || folderKind === 'general') && fileKind === 'image') {
    assetRole = 'sticker';
  }

  return { extension, fileKind, assetRole };
}

function normalizeFolderRecord(f: StickerVaultFolder): StickerVaultFolder {
  const c = (f.color || '').toLowerCase();
  const safeColor =
    c === '#dc2626' || c === '#ef4444' || c === '#b91c1c' ? '#0284C7' : f.color;
  return {
    ...f,
    color: safeColor,
    parentId: f.parentId === undefined ? null : f.parentId,
    section: f.section || inferSectionFromFolderKind(f.kind),
  };
}

function ensureBuiltInSeededInMemory(): {
  folders: StickerVaultFolder[];
  files: StickerVaultFile[];
  overlays: Record<string, PlacedDocSigStamp[]>;
} {
  if (!foldersCache) {
    const backupMeta = safeReadLocal<{ folders?: StickerVaultFolder[] } | null>(
      META_BACKUP_KEY,
      null
    );
    const legacyFolders = safeReadLocal<StickerVaultFolder[] | null>(LEGACY_FOLDERS_KEY, null);
    const seedSource = backupMeta?.folders || legacyFolders || [];
    const merged = [...seedSource.map(normalizeFolderRecord)];
    for (const def of DEFAULT_VAULT_FOLDERS) {
      if (!merged.some((f) => f.id === def.id)) {
        merged.unshift({ ...def });
      }
    }
    foldersCache = merged;
  }

  if (!filesCache) {
    const legacyFiles = safeReadLocal<StickerVaultFile[]>(LEGACY_FILES_KEY, []);
    const mergedFiles: StickerVaultFile[] = [...legacyFiles];
    for (const defFile of DEFAULT_VAULT_FILES) {
      if (!mergedFiles.some((f) => f.id === defFile.id)) {
        mergedFiles.push({ ...defFile });
      }
    }
    // Check legacy camera stickers once if not already present
    const legacyCam = safeReadLocal<Array<{ id: string; name: string; dataUrl: string }>>(
      LEGACY_CAMERA_STICKERS_KEY,
      []
    );
    for (const leg of legacyCam) {
      if (
        leg?.dataUrl &&
        !mergedFiles.some((f) => f.id === leg.id || f.dataUrl === leg.dataUrl)
      ) {
        mergedFiles.push({
          id: leg.id || `stk-migrated-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          folderId: 'folder-stickers',
          name: leg.name || 'Camera Sticker',
          fileName: `${(leg.name || 'sticker').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`,
          dataUrl: leg.dataUrl,
          mimeType: 'image/png',
          extension: 'png',
          fileKind: 'image',
          assetRole: 'sticker',
          isBuiltIn: false,
          integrityStatus: 'ok',
          createdAt: new Date().toISOString(),
        });
      }
    }
    filesCache = mergedFiles;
  }

  if (!placedOverlaysCache) {
    placedOverlaysCache = safeReadLocal<Record<string, PlacedDocSigStamp[]>>(
      LEGACY_OVERLAYS_KEY,
      {}
    );
  }

  if (!uploadJobsCache) {
    uploadJobsCache = [];
  }

  return {
    folders: foldersCache,
    files: filesCache,
    overlays: placedOverlaysCache,
  };
}

function makeAutoRenamedFileName(fileName: string, existingLowerNames: Set<string>): string {
  if (!existingLowerNames.has(fileName.toLowerCase())) return fileName;
  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const ext = dot > 0 ? fileName.slice(dot) : '';
  let idx = 1;
  while (idx < 100000) {
    const cand = `${base} (${idx})${ext}`;
    if (!existingLowerNames.has(cand.toLowerCase())) return cand;
    idx++;
  }
  return `${base}_${Date.now()}${ext}`;
}

function persistLightMetaSnapshot(): void {
  if (!foldersCache) return;
  safeWriteLocal(META_BACKUP_KEY, {
    folders: foldersCache,
    updatedAt: new Date().toISOString(),
  });
}

async function persistFolderToIdb(folder: StickerVaultFolder): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbPut(db, STORE_FOLDERS, folder);
  } finally {
    db.close();
  }
}

async function deleteFolderFromIdb(folderId: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbDelete(db, STORE_FOLDERS, folderId);
  } finally {
    db.close();
  }
}

async function persistFileAndBlobToIdb(
  meta: StickerVaultFile,
  blob?: Blob
): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    if (blob) {
      await idbPut(db, STORE_FILE_BLOBS, {
        id: meta.id,
        blob,
        sizeBytes: blob.size,
        mimeType: meta.mimeType,
        checksum: meta.checksum || '',
      });
    }
    const storedMeta: StickerVaultFile = {
      ...meta,
      // Do not duplicate blob: URLs inside persisted IndexedDB metadata
      dataUrl: meta.dataUrl.startsWith('blob:') ? '' : meta.dataUrl,
    };
    await idbPut(db, STORE_FILES_META, storedMeta);
  } finally {
    db.close();
  }
}

async function deleteFileAndBlobFromIdb(fileId: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbDelete(db, STORE_FILES_META, fileId);
    await idbDelete(db, STORE_FILE_BLOBS, fileId);
  } finally {
    db.close();
  }
}

async function persistUploadJobToIdb(job: UploadJobRecord): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbPut(db, STORE_UPLOAD_JOBS, job);
  } finally {
    db.close();
  }
}

async function deleteUploadJobFromIdb(jobId: string): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbDelete(db, STORE_UPLOAD_JOBS, jobId);
  } finally {
    db.close();
  }
}

async function persistPlacedOverlaysToIdb(
  docKey: string,
  items: PlacedDocSigStamp[]
): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  try {
    await idbPut(db, STORE_PLACED_OVERLAYS, { docKey, items });
  } finally {
    db.close();
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; message?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.code === 22 ||
    e.code === 1014 ||
    Boolean(e.message && /quota|storage full|disk full/i.test(e.message))
  );
}

export const StickerVaultService = {
  /**
   * Resets only in-memory caches (never deletes IndexedDB or persistent storage).
   * Designed for realistic cold-start persistence testing.
   */
  resetMemoryCacheForTesting(): void {
    for (const id of Array.from(objectUrlCache.keys())) {
      revokeObjectUrl(id);
    }
    foldersCache = null;
    filesCache = null;
    placedOverlaysCache = null;
    uploadJobsCache = null;
    vaultInitialized = false;
    initPromise = null;
  },

  /**
   * Initializes IndexedDB persistent engine, requests durable storage from OS/browser,
   * safely migrates any legacy localStorage records once without deleting user assets,
   * hydrates Blob ObjectURLs for instant UI playback/rendering, and detects interrupted upload jobs.
   */
  async initPersistentVault(forceReload = false): Promise<void> {
    if (forceReload) {
      this.resetMemoryCacheForTesting();
    }
    if (vaultInitialized) return;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        if (
          typeof navigator !== 'undefined' &&
          navigator.storage &&
          typeof navigator.storage.persist === 'function'
        ) {
          persistentStorageGranted = await navigator.storage.persist().catch(() => false);
        }
      } catch {
        persistentStorageGranted = false;
      }

      if (!hasIndexedDb()) {
        ensureBuiltInSeededInMemory();
        vaultInitialized = true;
        emitVaultEvent();
        return;
      }

      try {
        const db = await openVaultDb();
        if (!db) {
          ensureBuiltInSeededInMemory();
          vaultInitialized = true;
          return;
        }
        try {
          let idbFolders = (await idbGetAll<StickerVaultFolder>(db, STORE_FOLDERS)).map(
            normalizeFolderRecord
          );
          let idbFiles = await idbGetAll<StickerVaultFile>(db, STORE_FILES_META);
          const idbBlobs = await idbGetAll<{
            id: string;
            blob: Blob;
            sizeBytes?: number;
          }>(db, STORE_FILE_BLOBS);
          const idbJobs = await idbGetAll<UploadJobRecord>(db, STORE_UPLOAD_JOBS);
          const idbOverlayRows = await idbGetAll<{
            docKey: string;
            items: PlacedDocSigStamp[];
          }>(db, STORE_PLACED_OVERLAYS);

          const blobMap = new Map<string, Blob>();
          for (const row of idbBlobs) {
            if (row && row.id && row.blob) {
              blobMap.set(row.id, row.blob);
            }
          }

          // First-time migration from legacy localStorage OR initial seeding
          const alreadyMigrated =
            typeof localStorage !== 'undefined' &&
            localStorage.getItem(IDB_MIGRATED_KEY) === '1';

          if (!alreadyMigrated || idbFolders.length === 0) {
            const legacyFolders = safeReadLocal<StickerVaultFolder[]>(LEGACY_FOLDERS_KEY, []).map(
              normalizeFolderRecord
            );
            for (const f of [...DEFAULT_VAULT_FOLDERS, ...legacyFolders]) {
              if (!idbFolders.some((x) => x.id === f.id)) {
                const normalized = normalizeFolderRecord(f);
                idbFolders.push(normalized);
                await idbPut(db, STORE_FOLDERS, normalized);
              }
            }

            const legacyFiles = safeReadLocal<StickerVaultFile[]>(LEGACY_FILES_KEY, []);
            const legacyCam = safeReadLocal<
              Array<{ id: string; name: string; dataUrl: string }>
            >(LEGACY_CAMERA_STICKERS_KEY, []);

            const combinedSeed: StickerVaultFile[] = [
              ...DEFAULT_VAULT_FILES,
              ...legacyFiles,
            ];
            for (const leg of legacyCam) {
              if (
                leg?.dataUrl &&
                !combinedSeed.some((f) => f.id === leg.id || f.dataUrl === leg.dataUrl)
              ) {
                combinedSeed.push({
                  id:
                    leg.id ||
                    `stk-migrated-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  folderId: 'folder-stickers',
                  name: leg.name || 'Camera Sticker',
                  fileName: `${(leg.name || 'sticker').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`,
                  dataUrl: leg.dataUrl,
                  mimeType: 'image/png',
                  extension: 'png',
                  fileKind: 'image',
                  assetRole: 'sticker',
                  isBuiltIn: false,
                  createdAt: new Date().toISOString(),
                });
              }
            }

            for (const rawFile of combinedSeed) {
              if (idbFiles.some((x) => x.id === rawFile.id)) continue;
              let blob: Blob | undefined;
              let storedUrl = rawFile.dataUrl || '';
              if (!rawFile.isBuiltIn && storedUrl.startsWith('data:')) {
                try {
                  blob = dataUrlToBlobSync(storedUrl, rawFile.mimeType);
                  storedUrl = '';
                } catch {
                  // keep dataUrl fallback if decoding fails
                }
              }
              const cleanMeta: StickerVaultFile = {
                ...rawFile,
                dataUrl: storedUrl,
                sizeBytes: rawFile.sizeBytes ?? blob?.size,
                integrityStatus: rawFile.isBuiltIn ? 'builtin' : 'ok',
              };
              if (blob) {
                blobMap.set(cleanMeta.id, blob);
                await idbPut(db, STORE_FILE_BLOBS, {
                  id: cleanMeta.id,
                  blob,
                  sizeBytes: blob.size,
                  mimeType: cleanMeta.mimeType,
                });
              }
              idbFiles.push(cleanMeta);
              await idbPut(db, STORE_FILES_META, cleanMeta);
            }

            const legacyOverlays = safeReadLocal<Record<string, PlacedDocSigStamp[]>>(
              LEGACY_OVERLAYS_KEY,
              {}
            );
            for (const [docKey, items] of Object.entries(legacyOverlays)) {
              if (
                Array.isArray(items) &&
                items.length > 0 &&
                !idbOverlayRows.some((r) => r.docKey === docKey)
              ) {
                const row = { docKey, items };
                idbOverlayRows.push(row);
                await idbPut(db, STORE_PLACED_OVERLAYS, row);
              }
            }

            try {
              if (typeof localStorage !== 'undefined') {
                localStorage.setItem(IDB_MIGRATED_KEY, '1');
                localStorage.setItem(LEGACY_SEED_KEY, '1');
              }
            } catch {
              // ignore
            }
          } else {
            // Always verify built-in folders & assets are present
            for (const def of DEFAULT_VAULT_FOLDERS) {
              if (!idbFolders.some((f) => f.id === def.id)) {
                const normalized = normalizeFolderRecord(def);
                idbFolders.unshift(normalized);
                await idbPut(db, STORE_FOLDERS, normalized);
              }
            }
            for (const defFile of DEFAULT_VAULT_FILES) {
              if (!idbFiles.some((f) => f.id === defFile.id)) {
                idbFiles.push({ ...defFile });
                await idbPut(db, STORE_FILES_META, defFile);
              }
            }
          }

          // Hydrate filesCache with live ObjectURLs for every stored binary Blob
          const hydratedFiles: StickerVaultFile[] = idbFiles.map((meta) => {
            if (meta.isBuiltIn) {
              return { ...meta, integrityStatus: 'builtin' };
            }
            const blob = blobMap.get(meta.id);
            if (blob) {
              const objUrl = registerObjectUrl(meta.id, blob);
              return {
                ...meta,
                dataUrl: objUrl || meta.dataUrl,
                sizeBytes: meta.sizeBytes ?? blob.size,
                integrityStatus: 'ok',
              };
            }
            if (
              meta.dataUrl &&
              (meta.dataUrl.startsWith('data:') ||
                meta.dataUrl.startsWith('/') ||
                meta.dataUrl.startsWith('http'))
            ) {
              return { ...meta, integrityStatus: 'ok' };
            }
            return { ...meta, integrityStatus: 'missing' };
          });

          // Mark any stale 'running' upload jobs from prior terminated sessions as 'interrupted'
          const normalizedJobs: UploadJobRecord[] = [];
          for (const job of idbJobs) {
            if (job.status === 'running') {
              const interruptedJob: UploadJobRecord = {
                ...job,
                status: 'interrupted',
                updatedAt: new Date().toISOString(),
              };
              await idbPut(db, STORE_UPLOAD_JOBS, interruptedJob);
              normalizedJobs.push(interruptedJob);
            } else {
              normalizedJobs.push(job);
            }
          }

          const overlaysObj: Record<string, PlacedDocSigStamp[]> = {};
          for (const row of idbOverlayRows) {
            if (row?.docKey && Array.isArray(row.items)) {
              overlaysObj[row.docKey] = row.items;
            }
          }

          foldersCache = idbFolders;
          filesCache = hydratedFiles;
          placedOverlaysCache = overlaysObj;
          uploadJobsCache = normalizedJobs;
          persistLightMetaSnapshot();
          lastIntegrityCheckAt = new Date().toISOString();
          vaultInitialized = true;
          emitVaultEvent();
        } finally {
          db.close();
        }
      } catch {
        ensureBuiltInSeededInMemory();
        vaultInitialized = true;
        emitVaultEvent();
      }
    })();

    try {
      await initPromise;
    } finally {
      initPromise = null;
    }
  },

  // =========================================================================
  // FOLDER & NESTED SUBFOLDER TREE OPERATIONS
  // =========================================================================

  getFolders(parentId?: string | null): StickerVaultFolder[] {
    const { folders } = ensureBuiltInSeededInMemory();
    if (parentId === undefined) return [...folders];
    return folders.filter((f) => (f.parentId ?? null) === (parentId ?? null));
  },

  getFolderById(folderId: string): StickerVaultFolder | undefined {
    const { folders } = ensureBuiltInSeededInMemory();
    return folders.find((f) => f.id === folderId);
  },

  getRootFolders(section: 'all' | StickerVaultSection = 'all'): StickerVaultFolder[] {
    const roots = this.getFolders(null);
    if (section === 'all') return roots;
    return roots.filter((f) => (f.section || inferSectionFromFolderKind(f.kind)) === section);
  },

  getChildFolders(parentId: string): StickerVaultFolder[] {
    return this.getFolders(parentId);
  },

  getFolderBreadcrumbs(folderId: string): StickerVaultFolder[] {
    const { folders } = ensureBuiltInSeededInMemory();
    const byId = new Map(folders.map((f) => [f.id, f]));
    const trail: StickerVaultFolder[] = [];
    const visited = new Set<string>();
    let cur: StickerVaultFolder | undefined = byId.get(folderId);
    while (cur && !visited.has(cur.id)) {
      visited.add(cur.id);
      trail.unshift(cur);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return trail;
  },

  getDescendantFolderIds(folderId: string): string[] {
    const { folders } = ensureBuiltInSeededInMemory();
    const descendants: string[] = [];
    const queue: string[] = [folderId];
    const visited = new Set<string>([folderId]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const f of folders) {
        if ((f.parentId ?? null) === current && !visited.has(f.id)) {
          visited.add(f.id);
          descendants.push(f.id);
          queue.push(f.id);
        }
      }
    }
    return descendants;
  },

  getDirectFileCount(folderId: string): number {
    const { files } = ensureBuiltInSeededInMemory();
    return files.filter((f) => f.folderId === folderId).length;
  },

  getRecursiveFileCount(folderId: string): number {
    const { files } = ensureBuiltInSeededInMemory();
    const scope = new Set([folderId, ...this.getDescendantFolderIds(folderId)]);
    return files.filter((f) => scope.has(f.folderId)).length;
  },

  createFolder(input: {
    name: string;
    color?: string;
    kind?: StickerVaultFolderKind;
    section?: StickerVaultSection;
    parentId?: string | null;
  }): StickerVaultFolder {
    const { folders } = ensureBuiltInSeededInMemory();
    const parent = input.parentId ? folders.find((f) => f.id === input.parentId) : null;
    const resolvedKind = input.kind || parent?.kind || 'stickers';
    const resolvedSection =
      input.section || parent?.section || inferSectionFromFolderKind(resolvedKind);

    const newFolder: StickerVaultFolder = {
      id: `folder-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim() || 'Custom Folder',
      color: input.color || VAULT_FOLDER_COLORS[folders.length % VAULT_FOLDER_COLORS.length],
      kind: resolvedKind,
      section: resolvedSection,
      parentId: parent ? parent.id : null,
      isBuiltIn: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    foldersCache = [...folders, newFolder];
    persistLightMetaSnapshot();
    void persistFolderToIdb(newFolder);
    try {
      const physPath = this.getPhysicalStoragePathForFolder(newFolder.id);
      void StorageFolderService.getOrCreateModuleFolder(physPath).catch(() => {});
    } catch {
      // ignore physical folder mirror error
    }
    emitVaultEvent();
    return newFolder;
  },

  getPhysicalStoragePathForFolder(folderId: string, fileKind?: StickerVaultFileKind): string {
    const trail = this.getFolderBreadcrumbs(folderId);
    if (trail.length === 0) return 'GPS Chambai Kohat/Gallery/Stickers/Custom Folders';
    const root = trail[0];
    const rest = trail.slice(1).map((f) => f.name.replace(/[/\\?%*:|"<>]/g, '_'));
    let basePath = 'GPS Chambai Kohat/Gallery/Stickers/Custom Folders';
    if (root.id === 'folder-signatures') {
      basePath = 'GPS Chambai Kohat/Gallery/Stickers/Signature & Stamp';
    } else if (root.id === 'folder-stickers') {
      basePath = 'GPS Chambai Kohat/Gallery/Stickers/Camera Stickers';
    } else if (root.id === 'folder-borders') {
      basePath = 'GPS Chambai Kohat/Gallery/Stickers/Video & Photo Borders';
    } else if (root.id === 'folder-school-logos') {
      basePath = 'GPS Chambai Kohat/Gallery/Stickers/School Logos';
    } else if (root.id === 'folder-educational-stickers') {
      basePath = 'GPS Chambai Kohat/Gallery/Stickers/Educational Stickers';
    } else if (root.id === 'folder-documents' || root.section === 'files' || root.kind === 'documents') {
      if (root.id === 'folder-documents') {
        const subByKind =
          fileKind === 'pdf'
            ? 'PDF'
            : fileKind === 'word'
              ? 'Word'
              : fileKind === 'excel'
                ? 'Excel'
                : fileKind === 'powerpoint'
                  ? 'PowerPoint'
                  : fileKind === 'image'
                    ? 'Images'
                    : fileKind === 'video'
                      ? 'Videos'
                      : fileKind === 'audio'
                        ? 'Audio'
                        : 'Text';
        basePath =
          rest.length > 0
            ? 'GPS Chambai Kohat/Gallery/Files/Custom Folders'
            : fileKind
              ? `GPS Chambai Kohat/Gallery/Files/${subByKind}`
              : 'GPS Chambai Kohat/Gallery/Files';
      } else {
        basePath = `GPS Chambai Kohat/Gallery/Files/Custom Folders/${root.name.replace(/[/\\?%*:|"<>]/g, '_')}`;
      }
    } else {
      basePath = `GPS Chambai Kohat/Gallery/Stickers/Custom Folders/${root.name.replace(/[/\\?%*:|"<>]/g, '_')}`;
    }
    return rest.length > 0 ? `${basePath}/${rest.join('/')}` : basePath;
  },

  async syncVaultWithPhysicalStorage(): Promise<{ syncedFiles: number; ensuredFolders: number }> {
    await this.initPersistentVault();
    const { folders, files } = ensureBuiltInSeededInMemory();
    let ensuredFolders = 0;
    let syncedFiles = 0;
    for (const f of folders) {
      try {
        const path = this.getPhysicalStoragePathForFolder(f.id);
        await StorageFolderService.getOrCreateModuleFolder(path);
        ensuredFolders++;
      } catch {
        // ignore folder error
      }
    }
    for (const file of files) {
      if (file.isBuiltIn) continue;
      try {
        const blob = await this.getFileBlob(file.id);
        if (!blob) continue;
        const path = this.getPhysicalStoragePathForFolder(file.folderId, file.fileKind);
        await StorageFolderService.writeFileToAuthorizedDirectory(
          path,
          file.fileName,
          blob,
          file.mimeType,
          false
        );
        syncedFiles++;
      } catch {
        // ignore file mirror error
      }
    }
    return { syncedFiles, ensuredFolders };
  },

  updateFolder(
    folderId: string,
    patch: Partial<Pick<StickerVaultFolder, 'name' | 'color' | 'kind' | 'section'>>
  ): void {
    const { folders } = ensureBuiltInSeededInMemory();
    let updatedFolder: StickerVaultFolder | null = null;
    foldersCache = folders.map((f) => {
      if (f.id !== folderId) return f;
      const nextKind = patch.kind !== undefined && !f.isBuiltIn ? patch.kind : f.kind;
      const next: StickerVaultFolder = {
        ...f,
        ...(patch.name !== undefined ? { name: patch.name.trim() || f.name } : {}),
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        kind: nextKind,
        section:
          patch.section ||
          (patch.kind !== undefined && !f.isBuiltIn
            ? inferSectionFromFolderKind(nextKind)
            : f.section),
        updatedAt: new Date().toISOString(),
      };
      updatedFolder = next;
      return next;
    });

    if (updatedFolder) {
      persistLightMetaSnapshot();
      void persistFolderToIdb(updatedFolder);
      emitVaultEvent();
    }
  },

  moveFolder(
    folderId: string,
    newParentId: string | null
  ): { ok: boolean; error?: string } {
    const { folders } = ensureBuiltInSeededInMemory();
    const target = folders.find((f) => f.id === folderId);
    if (!target) return { ok: false, error: 'Folder not found.' };
    if (target.isBuiltIn) {
      return { ok: false, error: 'Built-in system root folders cannot be moved.' };
    }
    if (newParentId) {
      if (newParentId === folderId) {
        return { ok: false, error: 'Cannot move a folder inside itself.' };
      }
      const descendants = new Set(this.getDescendantFolderIds(folderId));
      if (descendants.has(newParentId)) {
        return { ok: false, error: 'Cannot move a folder into one of its own subfolders.' };
      }
      const parentExists = folders.some((f) => f.id === newParentId);
      if (!parentExists) {
        return { ok: false, error: 'Destination folder not found.' };
      }
    }

    const updated: StickerVaultFolder = {
      ...target,
      parentId: newParentId ?? null,
      updatedAt: new Date().toISOString(),
    };
    foldersCache = folders.map((f) => (f.id === folderId ? updated : f));
    persistLightMetaSnapshot();
    void persistFolderToIdb(updated);
    emitVaultEvent();
    return { ok: true };
  },

  async deleteFolderWithOptions(
    folderId: string,
    mode: 'move_contents' | 'delete_recursive',
    moveTargetFolderId?: string | null
  ): Promise<{
    ok: boolean;
    movedFiles: number;
    movedFolders: number;
    deletedFiles: number;
    deletedFolders: number;
    error?: string;
  }> {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const target = folders.find((f) => f.id === folderId);
    if (!target || target.isBuiltIn) {
      return {
        ok: false,
        movedFiles: 0,
        movedFolders: 0,
        deletedFiles: 0,
        deletedFolders: 0,
        error: 'Built-in folders cannot be deleted.',
      };
    }

    if (mode === 'move_contents') {
      const destId =
        moveTargetFolderId ??
        target.parentId ??
        (target.section === 'files' ? 'folder-documents' : 'folder-stickers');
      if (destId === folderId || this.getDescendantFolderIds(folderId).includes(destId)) {
        return {
          ok: false,
          movedFiles: 0,
          movedFolders: 0,
          deletedFiles: 0,
          deletedFolders: 0,
          error: 'Invalid destination folder for moving contents.',
        };
      }
      const destFolder = folders.find((f) => f.id === destId);
      if (!destFolder) {
        return {
          ok: false,
          movedFiles: 0,
          movedFolders: 0,
          deletedFiles: 0,
          deletedFolders: 0,
          error: 'Destination folder does not exist.',
        };
      }

      let movedFolders = 0;
      const updatedFoldersToSave: StickerVaultFolder[] = [];
      foldersCache = folders
        .filter((f) => f.id !== folderId)
        .map((f) => {
          if ((f.parentId ?? null) === folderId) {
            movedFolders++;
            const nextF: StickerVaultFolder = {
              ...f,
              parentId: destFolder.id,
              updatedAt: new Date().toISOString(),
            };
            updatedFoldersToSave.push(nextF);
            return nextF;
          }
          return f;
        });

      let movedFiles = 0;
      const updatedFilesToSave: StickerVaultFile[] = [];
      filesCache = files.map((file) => {
        if (file.folderId !== folderId) return file;
        movedFiles++;
        const meta = classifyFileMetadata(file.fileName, file.mimeType, destFolder.kind);
        const nextFile: StickerVaultFile = {
          ...file,
          folderId: destFolder.id,
          assetRole: file.isBuiltIn ? file.assetRole : meta.assetRole,
          updatedAt: new Date().toISOString(),
        };
        updatedFilesToSave.push(nextFile);
        return nextFile;
      });

      persistLightMetaSnapshot();
      await deleteFolderFromIdb(folderId);
      for (const uf of updatedFoldersToSave) await persistFolderToIdb(uf);
      for (const ufile of updatedFilesToSave) await persistFileAndBlobToIdb(ufile);
      emitVaultEvent();

      return {
        ok: true,
        movedFiles,
        movedFolders,
        deletedFiles: 0,
        deletedFolders: 1,
      };
    }

    // delete_recursive
    const descendantIds = this.getDescendantFolderIds(folderId);
    const deleteFolderSet = new Set([folderId, ...descendantIds]);
    const filesToDelete = files.filter((f) => deleteFolderSet.has(f.folderId));

    foldersCache = folders.filter((f) => !deleteFolderSet.has(f.id));
    filesCache = files.filter((f) => !deleteFolderSet.has(f.folderId));

    persistLightMetaSnapshot();
    for (const delFid of deleteFolderSet) {
      await deleteFolderFromIdb(delFid);
    }
    for (const delFile of filesToDelete) {
      revokeObjectUrl(delFile.id);
      await deleteFileAndBlobFromIdb(delFile.id);
    }
    emitVaultEvent();

    return {
      ok: true,
      movedFiles: 0,
      movedFolders: 0,
      deletedFiles: filesToDelete.length,
      deletedFolders: deleteFolderSet.size,
    };
  },

  deleteFolder(folderId: string): boolean {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const target = folders.find((f) => f.id === folderId);
    if (!target || target.isBuiltIn) return false;

    const deleteSet = new Set([folderId, ...this.getDescendantFolderIds(folderId)]);
    const filesToRemove = files.filter((f) => deleteSet.has(f.folderId));

    foldersCache = folders.filter((f) => !deleteSet.has(f.id));
    filesCache = files.filter((f) => !deleteSet.has(f.folderId));
    persistLightMetaSnapshot();

    for (const fId of deleteSet) void deleteFolderFromIdb(fId);
    for (const f of filesToRemove) {
      revokeObjectUrl(f.id);
      void deleteFileAndBlobFromIdb(f.id);
    }
    emitVaultEvent();
    return true;
  },

  // =========================================================================
  // FILE READ, UPLOAD, DUPLICATES, COPY, MOVE, SEARCH & SORT
  // =========================================================================

  getFiles(folderId?: string): StickerVaultFile[] {
    const { files } = ensureBuiltInSeededInMemory();
    if (!folderId) return [...files];
    return files.filter((f) => f.folderId === folderId);
  },

  getFilesRecursive(folderId: string): StickerVaultFile[] {
    const { files } = ensureBuiltInSeededInMemory();
    const scope = new Set([folderId, ...this.getDescendantFolderIds(folderId)]);
    return files.filter((f) => scope.has(f.folderId));
  },

  findDuplicateFileInFolder(folderId: string, fileName: string): StickerVaultFile | undefined {
    const lower = (fileName || '').trim().toLowerCase();
    return this.getFiles(folderId).find((f) => f.fileName.toLowerCase() === lower);
  },

  sortFiles(list: StickerVaultFile[], sortBy: VaultSortOrder): StickerVaultFile[] {
    const copy = [...list];
    switch (sortBy) {
      case 'oldest':
        return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      case 'name_asc':
        return copy.sort((a, b) => a.name.localeCompare(b.name));
      case 'name_desc':
        return copy.sort((a, b) => b.name.localeCompare(a.name));
      case 'size_desc':
        return copy.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
      case 'type':
        return copy.sort(
          (a, b) => a.fileKind.localeCompare(b.fileKind) || a.extension.localeCompare(b.extension)
        );
      case 'newest':
      default:
        return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
  },

  searchFiles(opts: {
    query: string;
    folderId?: string | null;
    recursive?: boolean;
    fileKind?: StickerVaultFileKind | 'all';
    section?: 'all' | StickerVaultSection;
  }): StickerVaultFile[] {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const q = (opts.query || '').trim().toLowerCase();

    let scopeIds: Set<string> | null = null;
    if (opts.folderId) {
      scopeIds = opts.recursive
        ? new Set([opts.folderId, ...this.getDescendantFolderIds(opts.folderId)])
        : new Set([opts.folderId]);
    } else if (opts.section && opts.section !== 'all') {
      scopeIds = new Set(
        folders
          .filter((f) => (f.section || inferSectionFromFolderKind(f.kind)) === opts.section)
          .map((f) => f.id)
      );
    }

    return files.filter((f) => {
      if (scopeIds && !scopeIds.has(f.folderId)) return false;
      if (opts.fileKind && opts.fileKind !== 'all' && f.fileKind !== opts.fileKind) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.fileName.toLowerCase().includes(q) ||
        f.extension.toLowerCase().includes(q) ||
        f.fileKind.toLowerCase().includes(q)
      );
    });
  },

  /**
   * Synchronous compatible wrapper for callers that already hold a dataUrl (e.g., CameraModule).
   * Writes immediately to memory cache and asynchronously stores Blob into IndexedDB without localStorage size limits.
   */
  addFile(input: {
    folderId: string;
    name: string;
    fileName: string;
    dataUrl: string;
    mimeType: string;
    sizeBytes?: number;
    assetRoleOverride?: StickerVaultAssetRole;
  }): { file?: StickerVaultFile; error?: string } {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const folder = folders.find((f) => f.id === input.folderId) || folders[0];
    const meta = classifyFileMetadata(input.fileName, input.mimeType, folder.kind);
    const id = `svf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let blob: Blob | undefined;
    let displayUrl = input.dataUrl;
    if (input.dataUrl && input.dataUrl.startsWith('data:')) {
      try {
        blob = dataUrlToBlobSync(input.dataUrl, input.mimeType || 'application/octet-stream');
        const objUrl = registerObjectUrl(id, blob);
        if (objUrl) displayUrl = objUrl;
      } catch {
        // retain provided dataUrl if conversion skipped
      }
    }

    const item: StickerVaultFile = {
      id,
      folderId: folder.id,
      name:
        input.name.trim() || input.fileName.replace(/\.[^/.]+$/, '') || 'Uploaded File',
      fileName: input.fileName || 'uploaded_file',
      dataUrl: displayUrl,
      mimeType: input.mimeType || 'application/octet-stream',
      extension: meta.extension,
      fileKind: meta.fileKind,
      assetRole: input.assetRoleOverride || meta.assetRole,
      sizeBytes: input.sizeBytes ?? blob?.size,
      isBuiltIn: false,
      integrityStatus: 'ok',
      createdAt: new Date().toISOString(),
    };

    filesCache = [item, ...files];
    void persistFileAndBlobToIdb(item, blob).catch(() => {
      // ignore background error; async path returns explicit errors
    });
    emitVaultEvent();
    return { file: item };
  },

  /**
   * Unlimited binary-safe async file ingestion backed directly by IndexedDB Blob storage.
   * Zero artificial 3.5 MB / 5 MB limits.
   */
  async addFileAsync(input: {
    folderId: string;
    file?: File | Blob;
    blob?: Blob;
    dataUrl?: string;
    name?: string;
    fileName: string;
    mimeType?: string;
    sizeBytes?: number;
    assetRoleOverride?: StickerVaultAssetRole;
    duplicateMode?: VaultDuplicateResolution;
    existingFileIdToReplace?: string;
  }): Promise<{
    file?: StickerVaultFile;
    skipped?: boolean;
    error?: string;
    errorCode?: 'STORAGE_QUOTA_EXCEEDED' | 'INVALID_FILE' | 'WRITE_FAILED';
  }> {
    await this.initPersistentVault();
    const { folders, files } = ensureBuiltInSeededInMemory();
    const folder = folders.find((f) => f.id === input.folderId) || folders[0];

    let blob: Blob | undefined = input.blob || input.file;
    const rawMime =
      input.mimeType || (blob && blob.type) || 'application/octet-stream';

    if (!blob && input.dataUrl) {
      if (input.dataUrl.startsWith('data:')) {
        blob = dataUrlToBlobSync(input.dataUrl, rawMime);
      } else {
        blob = new Blob([input.dataUrl], { type: rawMime });
      }
    }

    if (!blob) {
      return {
        error: `No binary content found for "${input.fileName}".`,
        errorCode: 'INVALID_FILE',
      };
    }

    let finalFileName = (input.fileName || 'uploaded_file').trim() || 'uploaded_file';
    const existingInFolder = files.filter((f) => f.folderId === folder.id);
    const duplicate = existingInFolder.find(
      (f) => f.fileName.toLowerCase() === finalFileName.toLowerCase()
    );

    if (input.duplicateMode === 'skip' && duplicate) {
      return { skipped: true };
    }

    if (input.duplicateMode === 'auto_rename' && duplicate) {
      const lowerSet = new Set(existingInFolder.map((f) => f.fileName.toLowerCase()));
      finalFileName = makeAutoRenamedFileName(finalFileName, lowerSet);
    }

    const replaceId =
      input.duplicateMode === 'replace'
        ? input.existingFileIdToReplace || duplicate?.id
        : undefined;

    const id = replaceId || `svf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const meta = classifyFileMetadata(finalFileName, rawMime, folder.kind);
    const checksum = await computeQuickChecksum(blob);
    const objUrl = registerObjectUrl(id, blob);

    const baseDisplayName =
      (input.name || '').trim() ||
      finalFileName.replace(/\.[^/.]+$/, '') ||
      finalFileName;

    const item: StickerVaultFile = {
      id,
      folderId: folder.id,
      name: baseDisplayName,
      fileName: finalFileName,
      dataUrl: objUrl || input.dataUrl || '',
      mimeType: rawMime,
      extension: meta.extension,
      fileKind: meta.fileKind,
      assetRole: input.assetRoleOverride || meta.assetRole,
      sizeBytes: input.sizeBytes ?? blob.size,
      checksum,
      isBuiltIn: false,
      integrityStatus: 'ok',
      createdAt:
        replaceId && duplicate ? duplicate.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await persistFileAndBlobToIdb(item, blob);
    } catch (err) {
      revokeObjectUrl(id);
      if (isQuotaError(err)) {
        return {
          error: `Device storage is full — could not save "${finalFileName}". Free space or delete unused files.`,
          errorCode: 'STORAGE_QUOTA_EXCEEDED',
        };
      }
      return {
        error:
          err instanceof Error
            ? err.message
            : `Failed to write "${finalFileName}" to persistent storage.`,
        errorCode: 'WRITE_FAILED',
      };
    }

    const latestFiles = ensureBuiltInSeededInMemory().files;
    if (replaceId) {
      filesCache = [item, ...latestFiles.filter((f) => f.id !== replaceId)];
    } else {
      filesCache = [item, ...latestFiles];
    }

    // Best-effort two-way mirror to unified Downloads/GPS Chambai Kohat/Gallery/... storage
    try {
      const physFolder = this.getPhysicalStoragePathForFolder(folder.id, item.fileKind);
      void StorageFolderService.saveFileToFolder({
        folderPath: physFolder,
        fileName: item.fileName,
        dataUrlOrContent: blob,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        moduleName: 'Gallery',
        sourceModule: 'Gallery',
        overwrite: input.duplicateMode === 'replace',
      }).catch(() => {});
    } catch {
      // keep vault upload independent of disk mirror errors
    }

    emitVaultEvent();
    return { file: item };
  },

  /**
   * Resolves (or creates nested subfolders for) a relative folder path such as "2026/KG/Stickers".
   */
  resolveOrCreateSubfolderPath(
    rootParentId: string,
    relativeDirSegments: string[]
  ): { folder: StickerVaultFolder; createdCount: number } {
    const parentFolder = this.getFolderById(rootParentId) || this.getFolders()[0];
    let currentParent = parentFolder;
    let createdCount = 0;

    for (const rawSeg of relativeDirSegments) {
      const seg = rawSeg.trim();
      if (!seg || seg === '.' || seg === '..') continue;
      const children = this.getChildFolders(currentParent.id);
      const existing = children.find(
        (c) => c.name.toLowerCase() === seg.toLowerCase()
      );
      if (existing) {
        currentParent = existing;
      } else {
        currentParent = this.createFolder({
          name: seg,
          color: currentParent.color,
          kind: currentParent.kind,
          section: currentParent.section,
          parentId: currentParent.id,
        });
        createdCount++;
      }
    }

    return { folder: currentParent, createdCount };
  },

  /**
   * Sequential non-blocking batch upload processor supporting 1 to hundreds+ files,
   * folder-tree uploads, duplicate resolution prompts, cancellation, and failure tracking.
   */
  async processUploadBatch(
    items: BatchUploadInputItem[],
    options: ProcessBatchOptions
  ): Promise<BatchUploadSummary> {
    await this.initPersistentVault();
    const targetRoot =
      this.getFolderById(options.targetFolderId) || this.getFolders()[0];
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const job: UploadJobRecord = {
      id: jobId,
      targetFolderId: targetRoot.id,
      targetFolderName: targetRoot.name,
      status: 'running',
      totalCount: items.length,
      processedCount: 0,
      uploadedCount: 0,
      skippedCount: 0,
      failedCount: 0,
      failedItems: [],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    uploadJobsCache = [job, ...(uploadJobsCache || [])];
    void persistUploadJobToIdb(job);

    const createdFiles: StickerVaultFile[] = [];
    let rememberAllResolution: VaultDuplicateResolution | null = null;
    let createdSubfolderCount = 0;
    let cancelled = false;

    for (let i = 0; i < items.length; i++) {
      if (options.abortSignal?.aborted) {
        cancelled = true;
        break;
      }

      const item = items[i];
      let destFolder = targetRoot;

      if (options.preserveFolderStructure && item.relativePath) {
        const parts = item.relativePath.split(/[\\/]+/).filter(Boolean);
        // Strip filename (last segment)
        if (parts.length > 1) {
          const dirSegs = parts.slice(0, -1);
          const resolved = this.resolveOrCreateSubfolderPath(targetRoot.id, dirSegs);
          destFolder = resolved.folder;
          createdSubfolderCount += resolved.createdCount;
        }
      }

      options.onProgress?.({
        jobId,
        total: items.length,
        processed: i,
        uploaded: job.uploadedCount,
        skipped: job.skippedCount,
        failed: job.failedCount,
        percent: items.length > 0 ? Math.round((i / items.length) * 100) : 100,
        currentFileName: item.fileName,
        currentTargetFolderName: destFolder.name,
      });

      const existingMatch = this.findDuplicateFileInFolder(destFolder.id, item.fileName);
      let dupMode: VaultDuplicateResolution =
        options.defaultDuplicateResolution || 'keep_both';

      if (existingMatch) {
        if (rememberAllResolution) {
          dupMode = rememberAllResolution;
        } else if (options.onDuplicateConflict) {
          const decision = await options.onDuplicateConflict({
            incomingName: item.fileName,
            incomingSizeBytes:
              item.sizeBytes ?? item.blob?.size ?? item.file?.size ?? 0,
            targetFolder: destFolder,
            existingFile: existingMatch,
          });
          dupMode = decision.resolution;
          if (decision.applyToAll) {
            rememberAllResolution = decision.resolution;
          }
        }
      }

      if (options.abortSignal?.aborted) {
        cancelled = true;
        break;
      }

      const res = await this.addFileAsync({
        folderId: destFolder.id,
        file: item.file,
        blob: item.blob,
        dataUrl: item.dataUrl,
        name: item.name,
        fileName: item.fileName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
        duplicateMode: existingMatch ? dupMode : undefined,
        existingFileIdToReplace: existingMatch?.id,
      });

      job.processedCount = i + 1;
      job.currentFileName = item.fileName;
      job.updatedAt = new Date().toISOString();

      if (res.skipped) {
        job.skippedCount++;
      } else if (res.file) {
        job.uploadedCount++;
        createdFiles.push(res.file);
      } else {
        job.failedCount++;
        job.failedItems.push({
          fileName: item.fileName,
          relativePath: item.relativePath,
          folderId: destFolder.id,
          mimeType: item.mimeType || item.file?.type || 'application/octet-stream',
          sizeBytes: item.sizeBytes ?? item.file?.size ?? 0,
          errorMessage: res.error || 'Failed to store file.',
        });
      }

      // Persist job checkpoint cleanly & yield control so UI remains responsive
      if (i % 5 === 0 || i === items.length - 1) {
        await persistUploadJobToIdb({ ...job }).catch(() => {});
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    job.status = cancelled
      ? 'cancelled'
      : job.failedCount > 0
      ? 'partial_failed'
      : 'completed';
    job.updatedAt = new Date().toISOString();

    if (job.status === 'completed') {
      uploadJobsCache = (uploadJobsCache || []).filter((j) => j.id !== job.id);
      await deleteUploadJobFromIdb(job.id).catch(() => {});
    } else {
      uploadJobsCache = (uploadJobsCache || []).map((j) => (j.id === job.id ? job : j));
      await persistUploadJobToIdb(job).catch(() => {});
    }

    options.onProgress?.({
      jobId,
      total: items.length,
      processed: job.processedCount,
      uploaded: job.uploadedCount,
      skipped: job.skippedCount,
      failed: job.failedCount,
      percent: 100,
      currentFileName: '',
      currentTargetFolderName: targetRoot.name,
    });

    emitVaultEvent();

    return {
      jobId,
      status: job.status === 'cancelled' ? 'cancelled' : job.failedCount > 0 ? 'partial_failed' : 'completed',
      total: items.length,
      uploaded: job.uploadedCount,
      skipped: job.skippedCount,
      failed: job.failedCount,
      cancelled,
      createdFiles,
      failedItems: [...job.failedItems],
      createdSubfolderCount,
    };
  },

  getInterruptedUploadJobs(): UploadJobRecord[] {
    ensureBuiltInSeededInMemory();
    return (uploadJobsCache || []).filter(
      (j) => j.status === 'interrupted' || j.status === 'partial_failed'
    );
  },

  async dismissUploadJob(jobId: string): Promise<void> {
    uploadJobsCache = (uploadJobsCache || []).filter((j) => j.id !== jobId);
    await deleteUploadJobFromIdb(jobId).catch(() => {});
    emitVaultEvent();
  },

  async getFileBlob(fileId: string): Promise<Blob | null> {
    const inMem = inMemoryBlobFallback.get(fileId);
    if (inMem) return inMem;

    const { files } = ensureBuiltInSeededInMemory();
    const meta = files.find((f) => f.id === fileId);

    if (hasIndexedDb()) {
      try {
        const db = await openVaultDb();
        if (db) {
          try {
            const row = await idbGet<{ id: string; blob: Blob }>(db, STORE_FILE_BLOBS, fileId);
            if (row?.blob) {
              registerObjectUrl(fileId, row.blob);
              return row.blob;
            }
          } finally {
            db.close();
          }
        }
      } catch {
        // ignore
      }
    }

    if (meta?.dataUrl) {
      if (meta.dataUrl.startsWith('data:')) {
        return dataUrlToBlobSync(meta.dataUrl, meta.mimeType);
      }
      if (typeof fetch === 'function') {
        try {
          const resp = await fetch(meta.dataUrl);
          if (resp.ok) return await resp.blob();
        } catch {
          // ignore
        }
      }
    }
    return null;
  },

  async loadFileDataUrl(fileId: string): Promise<string> {
    const { files } = ensureBuiltInSeededInMemory();
    const file = files.find((f) => f.id === fileId);
    if (!file) return '';
    if (file.dataUrl && !file.dataUrl.startsWith('blob:')) {
      return file.dataUrl;
    }
    const blob = await this.getFileBlob(fileId);
    if (!blob) return file.dataUrl || '';
    return blobToDataUrl(blob);
  },

  deleteFile(fileId: string): void {
    const { files } = ensureBuiltInSeededInMemory();
    const target = files.find((f) => f.id === fileId);
    if (target?.isBuiltIn) return;
    filesCache = files.filter((f) => f.id !== fileId);
    revokeObjectUrl(fileId);
    void deleteFileAndBlobFromIdb(fileId);
    emitVaultEvent();
  },

  bulkDeleteFiles(fileIds: string[]): number {
    const idSet = new Set(fileIds);
    const { files } = ensureBuiltInSeededInMemory();
    let deletedCount = 0;
    const remaining: StickerVaultFile[] = [];
    for (const f of files) {
      if (idSet.has(f.id) && !f.isBuiltIn) {
        deletedCount++;
        revokeObjectUrl(f.id);
        void deleteFileAndBlobFromIdb(f.id);
      } else {
        remaining.push(f);
      }
    }
    filesCache = remaining;
    emitVaultEvent();
    return deletedCount;
  },

  renameFile(fileId: string, newName: string): void {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const { files } = ensureBuiltInSeededInMemory();
    let updated: StickerVaultFile | null = null;
    filesCache = files.map((f) => {
      if (f.id !== fileId) return f;
      const dotIdx = f.fileName.lastIndexOf('.');
      const extSuffix = dotIdx > 0 ? f.fileName.slice(dotIdx) : f.extension ? `.${f.extension}` : '';
      const next: StickerVaultFile = {
        ...f,
        name: trimmed,
        fileName: `${trimmed.replace(/[\\/:*?"<>|]/g, '_')}${extSuffix}`,
        updatedAt: new Date().toISOString(),
      };
      updated = next;
      return next;
    });
    if (updated) {
      void persistFileAndBlobToIdb(updated);
      emitVaultEvent();
    }
  },

  moveFileToFolder(fileId: string, targetFolderId: string): void {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const target = folders.find((f) => f.id === targetFolderId);
    if (!target) return;
    let updated: StickerVaultFile | null = null;
    filesCache = files.map((f) => {
      if (f.id !== fileId) return f;
      const meta = classifyFileMetadata(f.fileName, f.mimeType, target.kind);
      const next: StickerVaultFile = {
        ...f,
        folderId: targetFolderId,
        assetRole: f.isBuiltIn ? f.assetRole : meta.assetRole,
        updatedAt: new Date().toISOString(),
      };
      updated = next;
      return next;
    });
    if (updated) {
      void persistFileAndBlobToIdb(updated);
      emitVaultEvent();
    }
  },

  bulkMoveFiles(fileIds: string[], targetFolderId: string): number {
    const idSet = new Set(fileIds);
    const { folders, files } = ensureBuiltInSeededInMemory();
    const target = folders.find((f) => f.id === targetFolderId);
    if (!target) return 0;

    let movedCount = 0;
    filesCache = files.map((f) => {
      if (!idSet.has(f.id) || f.folderId === targetFolderId) return f;
      movedCount++;
      const meta = classifyFileMetadata(f.fileName, f.mimeType, target.kind);
      const next: StickerVaultFile = {
        ...f,
        folderId: targetFolderId,
        assetRole: f.isBuiltIn ? f.assetRole : meta.assetRole,
        updatedAt: new Date().toISOString(),
      };
      void persistFileAndBlobToIdb(next);
      return next;
    });
    if (movedCount > 0) emitVaultEvent();
    return movedCount;
  },

  async copyFileToFolder(
    fileId: string,
    targetFolderId: string
  ): Promise<{ file?: StickerVaultFile; error?: string }> {
    const { folders, files } = ensureBuiltInSeededInMemory();
    const source = files.find((f) => f.id === fileId);
    const destFolder = folders.find((f) => f.id === targetFolderId);
    if (!source || !destFolder) {
      return { error: 'Source file or destination folder not found.' };
    }

    const blob = await this.getFileBlob(fileId);
    const lowerExisting = new Set(
      files.filter((f) => f.folderId === targetFolderId).map((f) => f.fileName.toLowerCase())
    );
    const uniqueFileName = makeAutoRenamedFileName(source.fileName, lowerExisting);

    if (blob) {
      return this.addFileAsync({
        folderId: targetFolderId,
        blob,
        fileName: uniqueFileName,
        name: uniqueFileName.replace(/\.[^/.]+$/, ''),
        mimeType: source.mimeType,
        sizeBytes: blob.size,
      });
    }

    // Built-in / static URL asset copy
    const id = `svf-copy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const meta = classifyFileMetadata(uniqueFileName, source.mimeType, destFolder.kind);
    const copied: StickerVaultFile = {
      ...source,
      id,
      folderId: targetFolderId,
      name: uniqueFileName.replace(/\.[^/.]+$/, ''),
      fileName: uniqueFileName,
      assetRole: meta.assetRole,
      isBuiltIn: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    filesCache = [copied, ...ensureBuiltInSeededInMemory().files];
    await persistFileAndBlobToIdb(copied);
    emitVaultEvent();
    return { file: copied };
  },

  // =========================================================================
  // INTEGRITY VERIFICATION & STORAGE DIAGNOSTICS
  // =========================================================================

  async verifyAllFilesIntegrity(): Promise<{
    totalChecked: number;
    verifiedOk: number;
    missingCount: number;
    missingFileIds: string[];
  }> {
    await this.initPersistentVault();
    const { files } = ensureBuiltInSeededInMemory();
    const missingIds: string[] = [];
    let verifiedOk = 0;

    if (!hasIndexedDb()) {
      for (const f of files) {
        if (f.isBuiltIn || f.dataUrl || inMemoryBlobFallback.has(f.id)) verifiedOk++;
        else missingIds.push(f.id);
      }
      lastIntegrityCheckAt = new Date().toISOString();
      return {
        totalChecked: files.length,
        verifiedOk,
        missingCount: missingIds.length,
        missingFileIds: missingIds,
      };
    }

    const db = await openVaultDb();
    if (!db) {
      return {
        totalChecked: files.length,
        verifiedOk: files.length,
        missingCount: 0,
        missingFileIds: [],
      };
    }

    try {
      const updatedList: StickerVaultFile[] = [];
      for (const f of files) {
        if (f.isBuiltIn) {
          verifiedOk++;
          updatedList.push({ ...f, integrityStatus: 'builtin' });
          continue;
        }
        const blobRow = await idbGet<{ id: string; blob: Blob }>(db, STORE_FILE_BLOBS, f.id);
        if (blobRow?.blob && blobRow.blob.size > 0) {
          verifiedOk++;
          updatedList.push({ ...f, integrityStatus: 'ok' });
        } else if (
          f.dataUrl &&
          (f.dataUrl.startsWith('data:') ||
            f.dataUrl.startsWith('/') ||
            f.dataUrl.startsWith('http'))
        ) {
          verifiedOk++;
          updatedList.push({ ...f, integrityStatus: 'ok' });
        } else {
          missingIds.push(f.id);
          const broken: StickerVaultFile = { ...f, integrityStatus: 'missing' };
          updatedList.push(broken);
          await idbPut(db, STORE_FILES_META, {
            ...broken,
            dataUrl: broken.dataUrl.startsWith('blob:') ? '' : broken.dataUrl,
          });
        }
      }
      filesCache = updatedList;
      lastIntegrityCheckAt = new Date().toISOString();
      emitVaultEvent();
      return {
        totalChecked: files.length,
        verifiedOk,
        missingCount: missingIds.length,
        missingFileIds: missingIds,
      };
    } finally {
      db.close();
    }
  },

  async getStorageDiagnostics(): Promise<StorageDiagnosticsReport> {
    await this.initPersistentVault();
    const { folders, files } = ensureBuiltInSeededInMemory();

    let estimatedOriginUsageBytes: number | null = null;
    let estimatedQuotaBytes: number | null = null;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.storage &&
        typeof navigator.storage.estimate === 'function'
      ) {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number') estimatedOriginUsageBytes = est.usage;
        if (typeof est.quota === 'number') estimatedQuotaBytes = est.quota;
      }
    } catch {
      // ignore
    }

    let deviceAvailableBytes: number | null = null;
    try {
      const bridge =
        typeof window !== 'undefined'
          ? (window as unknown as {
              AndroidBridge?: { getAvailableStorageBytes?: () => number };
            }).AndroidBridge
          : undefined;
      if (bridge && typeof bridge.getAvailableStorageBytes === 'function') {
        const avail = Number(bridge.getAvailableStorageBytes());
        if (Number.isFinite(avail) && avail > 0) deviceAvailableBytes = avail;
      }
    } catch {
      // ignore
    }

    const userUploadedFiles = files.filter((f) => !f.isBuiltIn);
    const vaultUsedBytes = userUploadedFiles.reduce(
      (sum, f) => sum + (Number(f.sizeBytes) || 0),
      0
    );
    const rootFolders = folders.filter((f) => !f.parentId).length;
    const missingBlobCount = files.filter((f) => f.integrityStatus === 'missing').length;

    return {
      engine: hasIndexedDb() ? 'IndexedDB Blob Vault' : 'In-Memory Fallback',
      persistentGranted: persistentStorageGranted,
      totalFolders: folders.length,
      rootFolders,
      nestedSubfolders: folders.length - rootFolders,
      totalFiles: files.length,
      builtInAssets: files.length - userUploadedFiles.length,
      userUploadedFiles: userUploadedFiles.length,
      vaultUsedBytes,
      estimatedOriginUsageBytes,
      estimatedQuotaBytes,
      deviceAvailableBytes,
      interruptedJobsCount: this.getInterruptedUploadJobs().length,
      missingBlobCount,
      lastIntegrityCheckAt,
    };
  },

  // =========================================================================
  // COMPATIBILITY GETTERS FOR CAMERA, SIGNATURES, BORDERS & OVERLAYS
  // =========================================================================

  getSignatureAndStampAssets(): StickerVaultFile[] {
    const folders = this.getFolders();
    const sigFolderIds = new Set(
      folders.filter((f) => f.kind === 'signatures').map((f) => f.id)
    );
    const allFiles = this.getFiles();
    const fromVault = allFiles.filter(
      (f) =>
        f.fileKind === 'image' &&
        (sigFolderIds.has(f.folderId) ||
          f.assetRole === 'signature' ||
          f.assetRole === 'stamp')
    );

    const results: StickerVaultFile[] = [...fromVault];
    const seenUrls = new Set(results.map((r) => r.dataUrl));

    try {
      const profileSigs = StorageService.getSignaturesAndStamp();
      const extras: Array<{
        id: string;
        name: string;
        url?: string;
        role: StickerVaultAssetRole;
      }> = [
        {
          id: 'profile-stamp-override',
          name: 'Profile Official Stamp',
          url: profileSigs?.officialStampUrl,
          role: 'stamp',
        },
        {
          id: 'profile-sig1-override',
          name: 'Profile Signature 1',
          url: profileSigs?.signature1Url,
          role: 'signature',
        },
        {
          id: 'profile-sig2-override',
          name: 'Profile Signature 2',
          url: profileSigs?.signature2Url,
          role: 'signature',
        },
      ];
      for (const ex of extras) {
        if (ex.url && !seenUrls.has(ex.url)) {
          seenUrls.add(ex.url);
          results.push({
            id: ex.id,
            folderId: 'folder-signatures',
            name: ex.name,
            fileName: `${ex.id}.png`,
            dataUrl: ex.url,
            mimeType: 'image/png',
            extension: 'png',
            fileKind: 'image',
            assetRole: ex.role,
            isBuiltIn: false,
            integrityStatus: 'ok',
            createdAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      // ignore
    }

    return results.sort((a, b) => {
      const scoreA = a.assetRole === 'stamp' ? 0 : 1;
      const scoreB = b.assetRole === 'stamp' ? 0 : 1;
      return scoreA - scoreB;
    });
  },

  getCameraStickers(): StickerVaultFile[] {
    const folders = this.getFolders();
    const stickerFolderIds = new Set(
      folders
        .filter((f) => f.kind === 'stickers' || f.kind === 'general')
        .map((f) => f.id)
    );
    return this.getFiles().filter(
      (f) =>
        f.fileKind === 'image' &&
        (stickerFolderIds.has(f.folderId) || f.assetRole === 'sticker')
    );
  },

  getBorderFrames(): StickerVaultFile[] {
    const folders = this.getFolders();
    const borderFolderIds = new Set(
      folders.filter((f) => f.kind === 'borders').map((f) => f.id)
    );
    return this.getFiles().filter(
      (f) =>
        f.fileKind === 'image' &&
        (borderFolderIds.has(f.folderId) || f.assetRole === 'border')
    );
  },

  // =========================================================================
  // DOCUMENT SIGNATURE & STAMP OVERLAYS (PER-DOCUMENT PERSISTENCE)
  // =========================================================================

  getAllPlacedOverlaysMap(): Record<string, PlacedDocSigStamp[]> {
    const { overlays } = ensureBuiltInSeededInMemory();
    return overlays;
  },

  getPlacedOverlays(docKey: string): PlacedDocSigStamp[] {
    const map = this.getAllPlacedOverlaysMap();
    return Array.isArray(map[docKey]) ? map[docKey] : [];
  },

  setPlacedOverlays(docKey: string, items: PlacedDocSigStamp[]): void {
    const { overlays } = ensureBuiltInSeededInMemory();
    placedOverlaysCache = { ...overlays, [docKey]: items };
    void persistPlacedOverlaysToIdb(docKey, items);
    emitOverlayEvent(docKey);
  },

  addPlacedOverlay(
    docKey: string,
    asset: Pick<StickerVaultFile, 'id' | 'name' | 'dataUrl' | 'assetRole'>
  ): PlacedDocSigStamp {
    const existing = this.getPlacedOverlays(docKey);
    const isStamp = asset.assetRole === 'stamp';
    const sameCount = existing.length;
    const defaultX = isStamp ? -24 + sameCount * 8 : 16 + sameCount * 8;
    const defaultY = isStamp ? -34 : -22;
    const defaultWidth = isStamp ? 92 : 118;

    const placed: PlacedDocSigStamp = {
      id: `placed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      assetId: asset.id,
      name: asset.name,
      dataUrl: asset.dataUrl,
      assetRole: asset.assetRole,
      xPx: defaultX,
      yPx: defaultY,
      widthPx: defaultWidth,
      rotationDeg: 0,
    };
    this.setPlacedOverlays(docKey, [...existing, placed]);

    // Ensure embedded dataUrl for offline print/PDF if source was a blob: URL
    if (asset.dataUrl.startsWith('blob:')) {
      void this.loadFileDataUrl(asset.id).then((resolvedDataUrl) => {
        if (resolvedDataUrl && resolvedDataUrl !== placed.dataUrl) {
          const cur = this.getPlacedOverlays(docKey);
          this.setPlacedOverlays(
            docKey,
            cur.map((x) => (x.id === placed.id ? { ...x, dataUrl: resolvedDataUrl } : x))
          );
        }
      });
    }

    return placed;
  },

  updatePlacedOverlay(
    docKey: string,
    overlayId: string,
    patch: Partial<Pick<PlacedDocSigStamp, 'xPx' | 'yPx' | 'widthPx' | 'rotationDeg'>>
  ): void {
    const existing = this.getPlacedOverlays(docKey);
    const next = existing.map((item) =>
      item.id === overlayId
        ? {
            ...item,
            ...(patch.xPx !== undefined ? { xPx: patch.xPx } : {}),
            ...(patch.yPx !== undefined ? { yPx: patch.yPx } : {}),
            ...(patch.widthPx !== undefined
              ? { widthPx: Math.max(32, Math.min(340, patch.widthPx)) }
              : {}),
            ...(patch.rotationDeg !== undefined ? { rotationDeg: patch.rotationDeg } : {}),
          }
        : item
    );
    this.setPlacedOverlays(docKey, next);
  },

  removePlacedOverlay(docKey: string, overlayId: string): void {
    const existing = this.getPlacedOverlays(docKey);
    this.setPlacedOverlays(
      docKey,
      existing.filter((item) => item.id !== overlayId)
    );
  },

  clearPlacedOverlays(docKey: string): void {
    this.setPlacedOverlays(docKey, []);
  },

  renderPlacedOverlaysHtml(docKey: string): string {
    const items = this.getPlacedOverlays(docKey);
    if (items.length === 0) return '';
    return items
      .map(
        (item) =>
          `<img src="${escapeHtmlAttr(item.dataUrl)}" alt="${escapeHtmlAttr(
            item.name
          )}" style="position:absolute;left:calc(50% + ${Math.round(
            item.xPx
          )}px);top:calc(50% + ${Math.round(
            item.yPx
          )}px);transform:translate(-50%,-50%) rotate(${Math.round(
            item.rotationDeg
          )}deg);width:${Math.round(
            item.widthPx
          )}px;height:auto;max-width:none;pointer-events:none;z-index:12;object-fit:contain;" />`
      )
      .join('');
  },
};
