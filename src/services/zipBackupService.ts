import JSZip from 'jszip';
import type { StoredFileEntry } from './storageFolderService';

export type BackupProgressStage =
  | 'preparing_db'
  | 'collecting_files'
  | 'building_zip'
  | 'verifying_integrity'
  | 'completed';

export interface BackupProgressEvent {
  stage: BackupProgressStage;
  percent: number;
  message: string;
}

export interface ZipManifestFileEntry {
  id: string;
  zipPath: string;
  folderPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  moduleName: string;
  sourceModule?: string;
  description?: string;
}

export interface ZipBackupManifest {
  appName: string;
  appVersion: string;
  versionCode: number;
  packageId: string;
  backupFormatVersion: string;
  backupType: 'FULL_UNIFIED_BACKUP' | 'SAFETY_PRE_RESTORE';
  createdAt: string;
  databaseVersion: string;
  dataCategories: string[];
  fileCount: number;
  archiveContentBytes: number;
  sha256Digest: string;
  domainStorageKeyCount: number;
  fileEntries: ZipManifestFileEntry[];
}

export interface BackupCreationInput {
  databaseJson: string;
  storedFiles: StoredFileEntry[];
  domainLocalStorage: Record<string, string>;
  ptcExtras: Record<string, string>;
  importedFontsMeta?: unknown[];
  awardListState?: unknown;
  scanLibraryMeta?: unknown;
  isSafetyPreRestore?: boolean;
  onProgress?: (ev: BackupProgressEvent) => void;
}

export interface BackupVerificationResult {
  valid: boolean;
  error?: string;
  archiveSizeBytes: number;
  entryCount: number;
  verifiedFileCount: number;
  manifest?: ZipBackupManifest;
}

export interface BackupCreationResult {
  ok: boolean;
  fileName: string;
  blob: Blob;
  uint8Array: Uint8Array;
  archiveSizeBytes: number;
  manifest: ZipBackupManifest;
  verification: BackupVerificationResult;
}

export interface StagedBackupInspection {
  valid: boolean;
  error?: string;
  fileName: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  sourceLabel: string;
  backupVersion: string;
  backupFormatVersion: string;
  exportedAt: string;
  studentCount: number;
  staffCount: number;
  ptcTxCount: number;
  examResultCount: number;
  attachedFilesCount: number;
  domainKeysCount: number;
  rawPayloadJson: string;
  storedFilesArray: StoredFileEntry[];
  ptcExtras: Record<string, string>;
  domainLocalStorage: Record<string, string>;
}

export function decodeBase64ToBytes(base64: string): Uint8Array {
  const cleaned = String(base64 || '')
    .replace(/\s+/g, '')
    .replace(/[^A-Za-z0-9+/=_-]/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  if (!cleaned) return new Uint8Array(0);
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return new Uint8Array(Buffer.from(cleaned, 'base64'));
  }
  // Fix missing padding if present
  const padded = cleaned.length % 4 === 0 ? cleaned : cleaned + '='.repeat(4 - (cleaned.length % 4));
  const binaryStr = atob(padded);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export function encodeBytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x4000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

export function dataUrlOrContentToBytes(
  dataUrlOrContent: string,
  fallbackMime = 'application/octet-stream'
): { bytes: Uint8Array; mimeType: string } {
  const raw = String(dataUrlOrContent ?? '');
  if (raw.startsWith('data:')) {
    const commaIdx = raw.indexOf(',');
    if (commaIdx !== -1) {
      const header = raw.slice(5, commaIdx);
      const body = raw.slice(commaIdx + 1);
      const headerParts = header.split(';').map((p) => p.trim()).filter(Boolean);
      const isB64 = headerParts.some((p) => p.toLowerCase() === 'base64');
      const mimeCandidate = headerParts.find((p) => p.includes('/'));
      const mimeType = mimeCandidate || fallbackMime;
      if (isB64) {
        return { bytes: decodeBase64ToBytes(body), mimeType };
      }
      try {
        return { bytes: new TextEncoder().encode(decodeURIComponent(body)), mimeType };
      } catch {
        return { bytes: new TextEncoder().encode(body), mimeType };
      }
    }
  }
  return { bytes: new TextEncoder().encode(raw), mimeType: fallbackMime };
}

function isAlreadyCompressedBinary(fileName: string, mimeType: string): boolean {
  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  return (
    /\.(jpg|jpeg|png|webp|gif|mp4|webm|mov|mkv|3gp|mp3|wav|m4a|ogg|aac|pdf|docx|xlsx|pptx|zip|rar|7z|woff2)$/i.test(
      lowerName
    ) ||
    lowerMime.startsWith('image/') ||
    lowerMime.startsWith('video/') ||
    lowerMime.startsWith('audio/') ||
    lowerMime === 'application/pdf' ||
    lowerMime.includes('zip')
  );
}

async function resolveStoredEntryBytes(entry: StoredFileEntry): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  const fallbackMime = entry.mimeType || 'application/octet-stream';
  const raw = entry.dataUrl;
  if (!raw) return null;
  try {
    if (typeof raw === 'string') {
      if (raw.startsWith('data:')) {
        const parsed = dataUrlOrContentToBytes(raw, fallbackMime);
        return parsed.bytes.byteLength > 0 ? parsed : null;
      }
      if (raw.startsWith('blob:') || raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/')) {
        const res = await fetch(raw);
        if (!res.ok) return null;
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (bytes.byteLength === 0) return null;
        return { bytes, mimeType: res.headers.get('content-type') || fallbackMime };
      }
      const parsed = dataUrlOrContentToBytes(raw, fallbackMime);
      return parsed.bytes.byteLength > 0 ? parsed : null;
    }
    return null;
  } catch (err) {
    console.warn(`Skipping unreadable file during ZIP backup: ${entry.fileName}`, err);
    return null;
  }
}

export async function computeSha256Hex(input: Uint8Array | string): Promise<string> {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      const digest = await subtle.digest('SHA-256', bytes as BufferSource);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below for non-WebCrypto runtimes
  }
  // Deterministic 64-hex-char fallback digest
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (bytes[i] + i) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  ).repeat(4);
}

function sanitizeZipPathSegment(seg: string): string {
  return String(seg || 'item')
    .replace(/[\\:*?"<>|]/g, '_')
    .replace(/\.\.+/g, '_')
    .replace(/^\/+|\/+$/g, '')
    .trim() || 'item';
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function buildBackupTimestamp(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}_${hh}${min}${ss}`;
}

export function collectDomainLocalStorageSnapshot(storageObj?: Storage): Record<string, string> {
  const store = storageObj ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const snapshot: Record<string, string> = {};
  if (!store) return snapshot;
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key) continue;
    if (key.startsWith('gps_chambai_')) {
      const val = store.getItem(key);
      if (val !== null) snapshot[key] = val;
    }
  }
  return snapshot;
}

export async function createFullVerifiedZipBackup(
  input: BackupCreationInput
): Promise<BackupCreationResult> {
  const emit = input.onProgress ?? (() => {});

  emit({ stage: 'preparing_db', percent: 15, message: 'Preparing complete school database...' });
  const dbParsed = JSON.parse(input.databaseJson);
  if (!dbParsed || typeof dbParsed !== 'object') {
    throw new Error('Cannot create backup: exported school database JSON is invalid.');
  }

  const zip = new JSZip();
  const usedPaths = new Set<string>();
  const addZipText = (relPath: string, content: string) => {
    usedPaths.add(relPath);
    zip.file(relPath, content);
  };

  const dataCategories = [
    'students',
    'staff',
    'attendance',
    'exam_results',
    'semester_exam_papers',
    'books_and_guides',
    'gallery_photos_videos',
    'ptc_finances',
    'ptc_fund_ledger_and_distributions',
    'office_documents',
    'award_list',
    'scan_library',
    'settings',
    'customization',
    'local_storage_domain_state',
    'stored_files',
  ];

  addZipText('database.json', input.databaseJson);
  addZipText('students.json', JSON.stringify(dbParsed.students || [], null, 2));
  addZipText('staff.json', JSON.stringify(dbParsed.staff || [], null, 2));
  addZipText('attendance.json', JSON.stringify(dbParsed.attendance || [], null, 2));
  addZipText('exam_results.json', JSON.stringify(dbParsed.results || [], null, 2));
  addZipText('semester_exam_papers.json', JSON.stringify(dbParsed.examPapers || [], null, 2));
  addZipText('books_and_guides.json', JSON.stringify(dbParsed.books || [], null, 2));
  addZipText('gallery_photos_videos.json', JSON.stringify(dbParsed.gallery || [], null, 2));
  addZipText('ptc_finances.json', JSON.stringify(dbParsed.ptcTransactions || [], null, 2));
  addZipText('ptc_fund_ledger_and_distributions.json', JSON.stringify(input.ptcExtras || {}, null, 2));
  addZipText('office_documents.json', JSON.stringify(dbParsed.officeDocs || [], null, 2));
  addZipText('award_list.json', JSON.stringify(input.awardListState ?? null, null, 2));
  addZipText('scan_library.json', JSON.stringify(input.scanLibraryMeta ?? [], null, 2));
  addZipText('settings.json', JSON.stringify(dbParsed.settings || {}, null, 2));
  addZipText('customization.json', JSON.stringify(dbParsed.customization || {}, null, 2));
  addZipText(
    'local_storage_domain_state.json',
    JSON.stringify(input.domainLocalStorage || {}, null, 2)
  );
  if (input.importedFontsMeta) {
    addZipText('imported_fonts_meta.json', JSON.stringify(input.importedFontsMeta, null, 2));
  }

  emit({ stage: 'collecting_files', percent: 45, message: 'Collecting uploaded documents, images & PDFs...' });

  // Exclude existing .zip archives so backup archives never nest inside each other exponentially
  const filesToPackage = (input.storedFiles || []).filter(
    (f) => f && f.fileName && !f.fileName.toLowerCase().endsWith('.zip')
  );

  const manifestEntries: ZipManifestFileEntry[] = [];
  let totalRawFileBytes = 0;
  let skippedFileCount = 0;

  for (let i = 0; i < filesToPackage.length; i++) {
    const entry = filesToPackage[i];
    if (!entry.dataUrl) {
      skippedFileCount++;
      continue;
    }

    if (filesToPackage.length > 0 && i % 5 === 0) {
      const pct = 45 + Math.round((i / filesToPackage.length) * 25);
      emit({
        stage: 'collecting_files',
        percent: pct,
        message: `Packaging file ${i + 1} of ${filesToPackage.length}: ${entry.fileName}`,
      });
    }

    const resolved = await resolveStoredEntryBytes(entry);
    if (!resolved) {
      skippedFileCount++;
      continue;
    }

    const { bytes, mimeType } = resolved;
    const folderSegments = (entry.folderPath || 'GPS Chambai Kohat/Documents')
      .split('/')
      .filter(Boolean)
      .map(sanitizeZipPathSegment);
    const cleanName = sanitizeZipPathSegment(entry.fileName);

    let candidatePath = ['files', ...folderSegments, cleanName].join('/');
    let suffix = 1;
    while (usedPaths.has(candidatePath)) {
      const dotIdx = cleanName.lastIndexOf('.');
      const stem = dotIdx > 0 ? cleanName.slice(0, dotIdx) : cleanName;
      const ext = dotIdx > 0 ? cleanName.slice(dotIdx) : '';
      candidatePath = ['files', ...folderSegments, `${stem}_${suffix}${ext}`].join('/');
      suffix++;
    }
    usedPaths.add(candidatePath);
    const useStore = isAlreadyCompressedBinary(entry.fileName, mimeType);
    zip.file(candidatePath, bytes, {
      binary: true,
      compression: useStore ? 'STORE' : 'DEFLATE',
    });

    totalRawFileBytes += bytes.byteLength;
    manifestEntries.push({
      id: entry.id,
      zipPath: candidatePath,
      folderPath: entry.folderPath || 'GPS Chambai Kohat/Documents',
      fileName: entry.fileName,
      mimeType: mimeType || entry.mimeType || 'application/octet-stream',
      sizeBytes: bytes.byteLength,
      createdAt: entry.createdAt || new Date().toISOString(),
      moduleName: entry.moduleName || 'Backup & Restore',
      sourceModule: entry.sourceModule,
      description: entry.description,
    });
  }

  if (skippedFileCount > 0) {
    console.warn(`Full ZIP Backup skipped ${skippedFileCount} empty/unreadable file(s).`);
  }

  const sha256Digest = await computeSha256Hex(
    `${input.databaseJson}::${manifestEntries.map((m) => `${m.zipPath}:${m.sizeBytes}`).join('|')}`
  );

  const manifest: ZipBackupManifest = {
    appName: 'GPS Chambai Kohat',
    appVersion: '1.6.5',
    versionCode: 78,
    packageId: 'pk.edu.gpschambai.schoolapp',
    backupFormatVersion: '2.0',
    backupType: input.isSafetyPreRestore ? 'SAFETY_PRE_RESTORE' : 'FULL_UNIFIED_BACKUP',
    createdAt: new Date().toISOString(),
    databaseVersion: String(dbParsed.version || '2.0.0'),
    dataCategories,
    fileCount: manifestEntries.length,
    archiveContentBytes: totalRawFileBytes + input.databaseJson.length,
    sha256Digest,
    domainStorageKeyCount: Object.keys(input.domainLocalStorage || {}).length,
    fileEntries: manifestEntries,
  };

  addZipText('backup_manifest.json', JSON.stringify(manifest, null, 2));

  emit({ stage: 'building_zip', percent: 75, message: 'Compressing full backup ZIP archive...' });

  const uint8Array = await zip.generateAsync(
    {
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 3 },
      streamFiles: false,
    },
    (meta) => {
      const pct = 75 + Math.round((meta.percent / 100) * 14);
      emit({
        stage: 'building_zip',
        percent: Math.min(89, pct),
        message: `Building ZIP archive (${Math.round(meta.percent)}%)...`,
      });
    }
  );

  if (!uint8Array || uint8Array.byteLength === 0) {
    throw new Error('ZIP generator returned an empty archive buffer.');
  }

  emit({ stage: 'verifying_integrity', percent: 90, message: 'Verifying ZIP archive integrity...' });

  const verification = await verifyZipArchiveIntegrity(uint8Array);
  if (!verification.valid) {
    throw new Error(verification.error || 'Generated ZIP failed integrity verification.');
  }

  const blob = new Blob([uint8Array as BlobPart], { type: 'application/zip' });
  const ts = buildBackupTimestamp();
  const fileName = input.isSafetyPreRestore
    ? `GPS_Chambai_Safety_PreRestore_${ts}.zip`
    : `GPS_Chambai_Full_Backup_${ts}.zip`;

  emit({ stage: 'completed', percent: 100, message: `Verified backup ready (${formatByteSize(uint8Array.byteLength)})` });

  return {
    ok: true,
    fileName,
    blob,
    uint8Array,
    archiveSizeBytes: uint8Array.byteLength,
    manifest,
    verification,
  };
}

export async function verifyZipArchiveIntegrity(
  zipBytesOrBlob: Uint8Array | ArrayBuffer | Blob
): Promise<BackupVerificationResult> {
  try {
    let rawBytes: Uint8Array;
    if (zipBytesOrBlob instanceof Uint8Array) {
      rawBytes = zipBytesOrBlob;
    } else if (zipBytesOrBlob instanceof ArrayBuffer) {
      rawBytes = new Uint8Array(zipBytesOrBlob);
    } else {
      rawBytes = new Uint8Array(await zipBytesOrBlob.arrayBuffer());
    }

    if (rawBytes.byteLength < 22) {
      return {
        valid: false,
        error: 'ZIP verification failed: file is empty or truncated (< 22 bytes).',
        archiveSizeBytes: rawBytes.byteLength,
        entryCount: 0,
        verifiedFileCount: 0,
      };
    }

    // Check PK signature header
    if (rawBytes[0] !== 0x50 || rawBytes[1] !== 0x4b) {
      return {
        valid: false,
        error: 'Invalid ZIP archive: missing PK header signature.',
        archiveSizeBytes: rawBytes.byteLength,
        entryCount: 0,
        verifiedFileCount: 0,
      };
    }

    const zip = await JSZip.loadAsync(rawBytes);
    const entryNames = Object.keys(zip.files).filter((n) => !zip.files[n].dir);

    const dbEntry = zip.file('database.json');
    if (!dbEntry) {
      return {
        valid: false,
        error: 'Invalid GPS Chambai backup ZIP: database.json is missing.',
        archiveSizeBytes: rawBytes.byteLength,
        entryCount: entryNames.length,
        verifiedFileCount: 0,
      };
    }

    const dbText = await dbEntry.async('string');
    const dbParsed = JSON.parse(dbText);
    if (!dbParsed || typeof dbParsed !== 'object') {
      return {
        valid: false,
        error: 'Corrupted database.json inside ZIP archive.',
        archiveSizeBytes: rawBytes.byteLength,
        entryCount: entryNames.length,
        verifiedFileCount: 0,
      };
    }

    let manifest: ZipBackupManifest | undefined;
    const manifestEntry = zip.file('backup_manifest.json');
    if (manifestEntry) {
      const mText = await manifestEntry.async('string');
      manifest = JSON.parse(mText) as ZipBackupManifest;
    }

    let verifiedFileCount = 0;
    if (manifest && Array.isArray(manifest.fileEntries)) {
      for (const fe of manifest.fileEntries) {
        const zFile = zip.file(fe.zipPath);
        if (!zFile) {
          return {
            valid: false,
            error: `Archive integrity mismatch: missing binary file "${fe.zipPath}".`,
            archiveSizeBytes: rawBytes.byteLength,
            entryCount: entryNames.length,
            verifiedFileCount,
          };
        }
        // Check exact byte size only for smaller files (<= 2MB) to avoid OOM spikes on mobile WebView
        if (fe.sizeBytes <= 2 * 1024 * 1024) {
          const extracted = await zFile.async('uint8array');
          if (extracted.byteLength !== fe.sizeBytes) {
            return {
              valid: false,
              error: `Archive size mismatch for "${fe.fileName}" (expected ${fe.sizeBytes} bytes, found ${extracted.byteLength}).`,
              archiveSizeBytes: rawBytes.byteLength,
              entryCount: entryNames.length,
              verifiedFileCount,
            };
          }
        }
        verifiedFileCount++;
      }
    }

    return {
      valid: true,
      archiveSizeBytes: rawBytes.byteLength,
      entryCount: entryNames.length,
      verifiedFileCount,
      manifest,
    };
  } catch (err) {
    return {
      valid: false,
      error: `Corrupted or unreadable ZIP archive: ${err instanceof Error ? err.message : String(err)}`,
      archiveSizeBytes: 0,
      entryCount: 0,
      verifiedFileCount: 0,
    };
  }
}

export async function inspectBackupArchive(
  blobOrBytes: Blob | Uint8Array,
  fileName: string,
  sourceLabel: string
): Promise<StagedBackupInspection> {
  const bytes =
    blobOrBytes instanceof Uint8Array
      ? blobOrBytes
      : new Uint8Array(await blobOrBytes.arrayBuffer());
  const fileSizeBytes = bytes.byteLength;
  const fileSizeFormatted = formatByteSize(fileSizeBytes);

  if (fileSizeBytes === 0) {
    return {
      valid: false,
      error: 'Selected backup file is 0 bytes (empty).',
      fileName,
      fileSizeBytes: 0,
      fileSizeFormatted,
      sourceLabel,
      backupVersion: 'unknown',
      backupFormatVersion: 'unknown',
      exportedAt: '',
      studentCount: 0,
      staffCount: 0,
      ptcTxCount: 0,
      examResultCount: 0,
      attachedFilesCount: 0,
      domainKeysCount: 0,
      rawPayloadJson: '',
      storedFilesArray: [],
      ptcExtras: {},
      domainLocalStorage: {},
    };
  }

  const looksLikeZip =
    fileName.toLowerCase().endsWith('.zip') ||
    (bytes.byteLength >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b);

  let jsonText = '';
  let backupVersion = '1.0.0';
  let backupFormatVersion = '1.0';
  let exportedAt = new Date().toISOString();
  let ptcExtras: Record<string, string> = {};
  let domainLocalStorage: Record<string, string> = {};
  const storedFilesArray: StoredFileEntry[] = [];

  try {
    if (looksLikeZip) {
      const integrity = await verifyZipArchiveIntegrity(bytes);
      if (!integrity.valid) {
        return {
          valid: false,
          error: integrity.error || 'Selected file is not a valid ZIP backup.',
          fileName,
          fileSizeBytes,
          fileSizeFormatted,
          sourceLabel,
          backupVersion,
          backupFormatVersion,
          exportedAt,
          studentCount: 0,
          staffCount: 0,
          ptcTxCount: 0,
          examResultCount: 0,
          attachedFilesCount: 0,
          domainKeysCount: 0,
          rawPayloadJson: '',
          storedFilesArray: [],
          ptcExtras: {},
          domainLocalStorage: {},
        };
      }

      const zip = await JSZip.loadAsync(bytes);
      const dbFile = zip.file('database.json');
      if (!dbFile) {
        throw new Error('database.json missing from ZIP.');
      }
      jsonText = await dbFile.async('string');

      const manifestFile = zip.file('backup_manifest.json');
      let manifest: Partial<ZipBackupManifest> & { ptcExtras?: Record<string, string> } = {};
      if (manifestFile) {
        try {
          manifest = JSON.parse(await manifestFile.async('string'));
          backupVersion = manifest.appVersion || backupVersion;
          backupFormatVersion = manifest.backupFormatVersion || backupFormatVersion;
          exportedAt = manifest.createdAt || exportedAt;
          if (manifest.ptcExtras) ptcExtras = manifest.ptcExtras;
        } catch {
          // ignore partial manifest
        }
      }

      const ptcFile = zip.file('ptc_fund_ledger_and_distributions.json');
      if (ptcFile) {
        try {
          ptcExtras = { ...ptcExtras, ...JSON.parse(await ptcFile.async('string')) };
        } catch {
          // ignore
        }
      }

      const domainLsFile = zip.file('local_storage_domain_state.json');
      if (domainLsFile) {
        try {
          domainLocalStorage = JSON.parse(await domainLsFile.async('string')) || {};
        } catch {
          domainLocalStorage = {};
        }
      }

      // v2 binary files reconstruction
      if (Array.isArray(manifest.fileEntries) && manifest.fileEntries.length > 0) {
        for (const fe of manifest.fileEntries) {
          const zFile = zip.file(fe.zipPath);
          if (!zFile) continue;
          const fileBytes = await zFile.async('uint8array');
          const b64 = encodeBytesToBase64(fileBytes);
          const mime = fe.mimeType || 'application/octet-stream';
          const dataUrl = `data:${mime};base64,${b64}`;
          storedFilesArray.push({
            id: fe.id,
            folderPath: fe.folderPath,
            fileName: fe.fileName,
            mimeType: mime,
            sizeBytes: fileBytes.byteLength,
            fileSize: fileBytes.byteLength,
            dataUrl,
            createdAt: fe.createdAt || new Date().toISOString(),
            moduleName: fe.moduleName || 'Backup Restore',
            sourceModule: fe.sourceModule,
            description: fe.description,
          });
        }
      } else {
        // Legacy v1 stored_files_bundle.json fallback
        const bundleFile = zip.file('stored_files_bundle.json');
        if (bundleFile) {
          try {
            const parsedArr = JSON.parse(await bundleFile.async('string'));
            if (Array.isArray(parsedArr)) {
              for (const item of parsedArr) {
                if (item && item.fileName && item.dataUrl) {
                  storedFilesArray.push(item as StoredFileEntry);
                }
              }
            }
          } catch {
            // ignore corrupted legacy bundle
          }
        }
      }
    } else {
      jsonText = new TextDecoder().decode(bytes);
    }

    const parsed = JSON.parse(jsonText);
    const dataNode = parsed?.data || parsed?.databasePayload?.data || parsed;
    if (
      !dataNode ||
      typeof dataNode !== 'object' ||
      (!Array.isArray(dataNode.students) &&
        !Array.isArray(dataNode.staff) &&
        !Array.isArray(dataNode.classes) &&
        !Array.isArray(dataNode.ptcTransactions))
    ) {
      return {
        valid: false,
        error: 'Backup integrity check failed: Missing recognized GPS Chambai school database tables.',
        fileName,
        fileSizeBytes,
        fileSizeFormatted,
        sourceLabel,
        backupVersion,
        backupFormatVersion,
        exportedAt,
        studentCount: 0,
        staffCount: 0,
        ptcTxCount: 0,
        examResultCount: 0,
        attachedFilesCount: 0,
        domainKeysCount: 0,
        rawPayloadJson: '',
        storedFilesArray: [],
        ptcExtras: {},
        domainLocalStorage: {},
      };
    }

    if (parsed.exportDate) exportedAt = parsed.exportDate;
    else if (parsed.exportedAt) exportedAt = parsed.exportedAt;

    const studentCount = Array.isArray(dataNode.students) ? dataNode.students.length : 0;
    const staffCount = Array.isArray(dataNode.staff) ? dataNode.staff.length : 0;
    const ptcTxCount = Array.isArray(dataNode.ptcTransactions)
      ? dataNode.ptcTransactions.length
      : Array.isArray(dataNode.finances)
      ? dataNode.finances.length
      : 0;
    const examResultCount = Array.isArray(dataNode.results)
      ? dataNode.results.length
      : Array.isArray(dataNode.examResults)
      ? dataNode.examResults.length
      : 0;

    return {
      valid: true,
      fileName,
      fileSizeBytes,
      fileSizeFormatted,
      sourceLabel,
      backupVersion,
      backupFormatVersion,
      exportedAt,
      studentCount,
      staffCount,
      ptcTxCount,
      examResultCount,
      attachedFilesCount: storedFilesArray.length,
      domainKeysCount: Object.keys(domainLocalStorage).length,
      rawPayloadJson: JSON.stringify(dataNode),
      storedFilesArray,
      ptcExtras,
      domainLocalStorage,
    };
  } catch (err) {
    return {
      valid: false,
      error: `Invalid backup file: ${err instanceof Error ? err.message : String(err)}`,
      fileName,
      fileSizeBytes,
      fileSizeFormatted,
      sourceLabel,
      backupVersion,
      backupFormatVersion,
      exportedAt,
      studentCount: 0,
      staffCount: 0,
      ptcTxCount: 0,
      examResultCount: 0,
      attachedFilesCount: 0,
      domainKeysCount: 0,
      rawPayloadJson: '',
      storedFilesArray: [],
      ptcExtras: {},
      domainLocalStorage: {},
    };
  }
}
