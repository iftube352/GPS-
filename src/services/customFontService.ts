/**
 * Application-private Custom Font Import & Management Service (PROMPT 06)
 *
 * - Supports .ttf and .otf (always validated via binary signature + FontFace decode).
 * - Supports .woff and .woff2 only when the active rendering engine supports FontFace decoding.
 * - Stores font binaries in app-private IndexedDB (and mirrors native Android imports inside
 *   context.filesDir/GPS_Chambai/Fonts/). Never touches Android system fonts.
 * - Zero external dependencies.
 */

import { AppFontPreferences, FontAssignmentScope } from '../types';
import { StorageService } from './storage';
import { StorageFolderService } from './storageFolderService';
import {
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontLoader,
  FontManager,
  FontPreferenceStorage,
  FontRegistry,
  RegisteredFont,
} from './fontManager';

export type SupportedFontFormat = 'ttf' | 'otf' | 'woff' | 'woff2';

export const FONT_ASSIGNMENT_SCOPES: readonly {
  key: FontAssignmentScope;
  labelEn: string;
  labelUr: string;
  descEn: string;
}[] = [
  {
    key: 'appWide',
    labelEn: 'Application Default Font',
    labelUr: 'ایپلی کیشن ڈیفالٹ فونٹ',
    descEn: 'Base typeface across all screens, cards, tables, lists, and forms when a specific language font is not overridden.',
  },
  {
    key: 'urdu',
    labelEn: 'Urdu Font (RTL)',
    labelUr: 'اردو فونٹ (RTL)',
    descEn: 'Right-to-left Urdu text with proper Nastaleeq shaping, ligatures, joining, and line height.',
  },
  {
    key: 'pashto',
    labelEn: 'Pashto Font (RTL)',
    labelUr: 'پشتو فونٹ (RTL)',
    descEn: 'Right-to-left Pashto text with proper Pashto characters (ښ، ږ، څ، ځ، ډ، ټ، ړ، ڼ، ۍ), ligatures, and shaping.',
  },
  {
    key: 'arabic',
    labelEn: 'Arabic Font (RTL)',
    labelUr: 'عربی فونٹ (RTL)',
    descEn: 'Right-to-left Arabic & Quranic script with proper diacritics, ligatures, and Naskh shaping.',
  },
  {
    key: 'english',
    labelEn: 'English Font (LTR)',
    labelUr: 'انگریزی فونٹ (LTR)',
    descEn: 'Left-to-right English headings, labels, inputs, forms, and numeric tables.',
  },
  {
    key: 'documentPreview',
    labelEn: 'Document Preview Font',
    labelUr: 'ڈاکومنٹ پریویو فونٹ',
    descEn: 'Live screen preview of registers, lists, and school documents.',
  },
  {
    key: 'certificateReport',
    labelEn: 'Certificate & Report Font',
    labelUr: 'سرٹیفکیٹ اور رپورٹ فونٹ',
    descEn: 'SLC, character certificates, result cards, and official reports preview.',
  },
  {
    key: 'menuAndButton',
    labelEn: 'Menu & Button Font',
    labelUr: 'مینیو اور بٹن فونٹ',
    descEn: 'Navigation menus, toolbars, action buttons, tabs, and controls.',
  },
] as const;

const DEFAULT_ENGLISH_STACK = DEFAULT_LOCAL_ENGLISH_STACK;
const DEFAULT_URDU_STACK = DEFAULT_LOCAL_URDU_STACK;

export interface ImportedFontRecord {
  id: string;
  /** Human-readable font name (parsed from SFNT name table when available, else sanitized basename) */
  displayName: string;
  /** Safe filename inside app-private storage */
  fileName: string;
  /** Original picked file name */
  originalFileName: string;
  format: SupportedFontFormat;
  sizeBytes: number;
  /** Unique CSS font-family name registered via FontFace API */
  cssFamily: string;
  /** Storage location descriptor */
  storageLocation: 'android_private' | 'app_indexeddb' | 'my_fonts_folder';
  importedAt: string;
  /** Optional fields populated for project My Fonts folder assets */
  url?: string;
  relativePath?: string;
  supportsUrdu?: boolean;
  isNastaleeq?: boolean;
  isEmojiOrSymbol?: boolean;
}

export interface FontImportResult {
  ok: boolean;
  status: 'imported' | 'cancelled' | 'invalid_extension' | 'invalid_file' | 'too_large' | 'unsupported_format' | 'error';
  messageEn: string;
  messageUr: string;
  font?: ImportedFontRecord;
}

export interface FontEngineCapabilities {
  ttf: boolean;
  otf: boolean;
  woff: boolean;
  woff2: boolean;
}

interface NativeFontPickerPayload {
  status: 'ok' | 'cancelled' | 'error';
  errorCode?: string;
  errorMessage?: string;
  displayName?: string;
  originalFileName?: string;
  fileName?: string;
  extension?: string;
  sizeBytes?: number;
  base64?: string;
}

const META_STORAGE_KEY = 'gps_chambai_imported_fonts_meta_v1';
const IDB_NAME = 'gps_chambai_private_fonts_db';
const IDB_STORE = 'font_binaries';
const IDB_VERSION = 1;
const MAX_FONT_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB (supports large Nastaleeq fonts safely)

const loadedFontIds = new Set<string>();

/** Detect rendering engine support for font formats without external libraries. */
export function detectFontEngineCapabilities(): FontEngineCapabilities {
  const hasFontFace =
    typeof window !== 'undefined' &&
    typeof FontFace !== 'undefined' &&
    typeof document !== 'undefined' &&
    Boolean(document.fonts);

  // Modern Chromium / Android System WebView (API 24+) supports WOFF & WOFF2 via CSS Font Loading API
  let supportsWoff2 = false;
  if (hasFontFace && typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    try {
      supportsWoff2 =
        CSS.supports('font-display', 'swap') ||
        /Chrome|Chromium|Android|Edg|Firefox|Safari/i.test(navigator.userAgent);
    } catch {
      supportsWoff2 = true;
    }
  } else {
    supportsWoff2 = hasFontFace;
  }

  return {
    ttf: true,
    otf: true,
    woff: hasFontFace,
    woff2: supportsWoff2,
  };
}

export function getAllowedFontExtensions(): SupportedFontFormat[] {
  const caps = detectFontEngineCapabilities();
  const list: SupportedFontFormat[] = ['ttf', 'otf'];
  if (caps.woff) list.push('woff');
  if (caps.woff2) list.push('woff2');
  return list;
}

export function getAcceptAttribute(): string {
  const exts = getAllowedFontExtensions();
  return exts.map((e) => `.${e}`).join(',');
}

function extractExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx < 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase().trim();
}

function sanitizeBaseName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const raw = dot > 0 ? fileName.slice(0, dot) : fileName;
  const cleaned = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || 'Custom Font';
}

function makeSafeStorageFileName(id: string, format: SupportedFontFormat): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return `font_${safeId}.${format}`;
}

/** Validate binary font magic bytes so renamed/corrupt files are rejected before decoding. */
export function validateFontMagicBytes(buffer: ArrayBuffer, ext: SupportedFontFormat): boolean {
  if (buffer.byteLength < 12) return false;
  const bytes = new Uint8Array(buffer, 0, 12);
  const tag =
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const isTrueType00010000 =
    bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00;

  switch (ext) {
    case 'ttf':
      return isTrueType00010000 || tag === 'true' || tag === 'typ1' || tag === 'ttcf';
    case 'otf':
      return tag === 'OTTO' || isTrueType00010000;
    case 'woff':
      return tag === 'wOFF';
    case 'woff2':
      return tag === 'wOF2';
    default:
      return false;
  }
}

/**
 * Best-effort SFNT 'name' table parser (Name ID 4: Full Font Name, Name ID 1: Family Name)
 * for .ttf and .otf files. Falls back safely to sanitized file name on any non-SFNT format.
 */
function parseSfntFontName(buffer: ArrayBuffer): string | null {
  try {
    if (buffer.byteLength < 16) return null;
    const view = new DataView(buffer);
    const numTables = view.getUint16(4, false);
    if (numTables === 0 || numTables > 128) return null;

    let nameTableOffset = -1;
    let nameTableLength = 0;

    for (let i = 0; i < numTables; i++) {
      const recordOffset = 12 + i * 16;
      if (recordOffset + 16 > buffer.byteLength) break;
      const tag = String.fromCharCode(
        view.getUint8(recordOffset),
        view.getUint8(recordOffset + 1),
        view.getUint8(recordOffset + 2),
        view.getUint8(recordOffset + 3)
      );
      if (tag === 'name') {
        nameTableOffset = view.getUint32(recordOffset + 8, false);
        nameTableLength = view.getUint32(recordOffset + 12, false);
        break;
      }
    }

    if (nameTableOffset < 0 || nameTableOffset + 6 > buffer.byteLength) return null;
    const count = view.getUint16(nameTableOffset + 2, false);
    const stringOffset = nameTableOffset + view.getUint16(nameTableOffset + 4, false);

    let fullName: string | null = null;
    let familyName: string | null = null;

    for (let i = 0; i < count; i++) {
      const rec = nameTableOffset + 6 + i * 12;
      if (rec + 12 > nameTableOffset + nameTableLength || rec + 12 > buffer.byteLength) break;
      const platformId = view.getUint16(rec, false);
      const nameId = view.getUint16(rec + 6, false);
      const length = view.getUint16(rec + 8, false);
      const offset = view.getUint16(rec + 10, false);

      if (nameId !== 4 && nameId !== 1) continue;
      const strStart = stringOffset + offset;
      if (strStart + length > buffer.byteLength || length <= 0 || length > 256) continue;

      let decoded = '';
      if (platformId === 3 || platformId === 0) {
        // UTF-16BE
        for (let j = 0; j + 1 < length; j += 2) {
          decoded += String.fromCharCode(view.getUint16(strStart + j, false));
        }
      } else if (platformId === 1) {
        // Mac Roman / ASCII
        for (let j = 0; j < length; j++) {
          decoded += String.fromCharCode(view.getUint8(strStart + j));
        }
      }
      decoded = decoded.replace(/\0/g, '').trim();
      if (!decoded) continue;

      if (nameId === 4 && (!fullName || platformId === 3)) fullName = decoded;
      if (nameId === 1 && (!familyName || platformId === 3)) familyName = decoded;
    }

    const best = familyName || fullName || null;
    return best ? best.replace(/^_+/, '').trim() : null;
  } catch {
    return null;
  }
}

/** Verify actual rendering engine readability using CSS FontFace API. */
async function verifyFontFaceReadability(cssFamily: string, buffer: ArrayBuffer): Promise<FontFace | null> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    return null;
  }
  const face = new FontFace(cssFamily, buffer.slice(0));
  const loaded = await face.load();
  document.fonts.add(loaded);
  return loaded;
}

function openFontDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open font database'));
  });
}

async function saveBinaryToIdb(id: string, buffer: ArrayBuffer): Promise<void> {
  const db = await openFontDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(buffer.slice(0), id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save font binary'));
    };
  });
}

async function readBinaryFromIdb(id: string): Promise<ArrayBuffer | null> {
  const db = await openFontDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as ArrayBuffer | undefined) || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to read font binary'));
    };
  });
}

async function deleteBinaryFromIdb(id: string): Promise<void> {
  const db = await openFontDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete font binary'));
    };
  });
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(sub));
  }
  return btoa(binary);
}

function getFontMimeAndCssFormat(format: SupportedFontFormat): { mime: string; cssFormat: string } {
  switch (format) {
    case 'otf':
      return { mime: 'font/otf', cssFormat: 'opentype' };
    case 'woff':
      return { mime: 'font/woff', cssFormat: 'woff' };
    case 'woff2':
      return { mime: 'font/woff2', cssFormat: 'woff2' };
    case 'ttf':
    default:
      return { mime: 'font/ttf', cssFormat: 'truetype' };
  }
}

export function isJameelNooriFontRecord(font: Pick<ImportedFontRecord, 'displayName' | 'originalFileName' | 'format'>): boolean {
  if (font.format !== 'ttf' && font.format !== 'otf') return false;
  const hay = `${font.displayName} ${font.originalFileName}`.toLowerCase();
  return hay.includes('jameel') || hay.includes('nastaleeq') || hay.includes('nastaliq');
}

function getNativeFontBridge(): {
  pickFontFile?: () => void;
  deletePrivateFont?: (fileName: string) => boolean;
} | null {
  if (typeof window === 'undefined') return null;
  const bridge = (
    window as unknown as {
      AndroidBridge?: {
        pickFontFile?: () => void;
        deletePrivateFont?: (fileName: string) => boolean;
      };
    }
  ).AndroidBridge;
  return bridge || null;
}

export const CustomFontService = {
  getImportedFonts(): ImportedFontRecord[] {
    try {
      const raw = localStorage.getItem(META_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  /**
   * Returns unified list of ALL usable fonts:
   *  1. All validated fonts automatically scanned from the project's "My Fonts" folder
   *  2. All user-uploaded custom fonts from app-private IndexedDB storage
   */
  getAllAvailableFonts(): RegisteredFont[] {
    const projectFonts = FontRegistry.getProjectFonts();
    const uploaded = this.getImportedFonts();
    const seenIds = new Set(projectFonts.map((f) => f.id));
    const seenFamilies = new Set(projectFonts.map((f) => f.cssFamily));

    const uploadedRegistered: RegisteredFont[] = [];
    for (const rec of uploaded) {
      if (seenIds.has(rec.id) || seenFamilies.has(rec.cssFamily)) continue;
      seenIds.add(rec.id);
      seenFamilies.add(rec.cssFamily);
      const { mime, cssFormat } = getFontMimeAndCssFormat(rec.format);
      const isUrdu =
        Boolean(rec.supportsUrdu) ||
        isJameelNooriFontRecord(rec) ||
        /(urdu|nastaliq|nastaleeq|noor|pashtu|pashto|arabic|nafees)/i.test(
          `${rec.displayName} ${rec.originalFileName}`
        );
      const isPashto =
        isUrdu ||
        /(pashto|pashtu|pushto|pakhto|afghan|naskh|amiri|scheherazade|lateef|noto|tahoma|arabic)/i.test(
          `${rec.displayName} ${rec.originalFileName}`
        );
      const isArabic =
        isUrdu ||
        /(arabic|quran|naskh|kufi|amiri|scheherazade|lateef|harmattan|tahoma)/i.test(
          `${rec.displayName} ${rec.originalFileName}`
        );
      uploadedRegistered.push({
        id: rec.id,
        displayName: rec.displayName,
        originalFileName: rec.originalFileName,
        relativePath: rec.originalFileName,
        format: rec.format,
        mimeType: mime,
        cssFormat: cssFormat as 'truetype' | 'opentype' | 'woff' | 'woff2',
        cssFamily: rec.cssFamily,
        sizeBytes: rec.sizeBytes,
        source: 'user_uploaded',
        supportsUrdu: isUrdu,
        supportsPashto: isPashto,
        supportsArabic: isArabic,
        isNastaleeq: isJameelNooriFontRecord(rec),
        isEmojiOrSymbol: /(emoji|logo|symbol)/i.test(`${rec.displayName} ${rec.originalFileName}`),
        importedAt: rec.importedAt,
      });
    }

    return [...projectFonts, ...uploadedRegistered];
  },

  /** Rename any user-uploaded or project font's display name (persists across restarts). */
  renameFont(fontId: string, newDisplayName: string): boolean {
    const trimmed = newDisplayName.trim();
    if (!fontId || !trimmed) return false;
    const uploaded = this.getImportedFonts();
    let updatedUploaded = false;
    const nextUploaded = uploaded.map((rec) => {
      if (rec.id === fontId) {
        updatedUploaded = true;
        return { ...rec, displayName: trimmed };
      }
      return rec;
    });
    if (updatedUploaded) {
      this.saveImportedFontsMeta(nextUploaded);
    }
    const updatedProject = FontRegistry.renameFont(fontId, trimmed);
    return updatedUploaded || updatedProject;
  },

  saveImportedFontsMeta(list: ImportedFontRecord[]): void {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('gps-custom-fonts-updated'));
  },

  /** Re-register My Fonts @font-face declarations and stored app-private fonts into document.fonts. */
  async hydrateLoadedFonts(): Promise<void> {
    FontManager.initProjectFonts();
    const list = this.getImportedFonts();
    for (const font of list) {
      if (loadedFontIds.has(font.id)) continue;
      try {
        const buf = await readBinaryFromIdb(font.id);
        if (buf && buf.byteLength > 0) {
          await verifyFontFaceReadability(font.cssFamily, buf);
          loadedFontIds.add(font.id);
        }
      } catch {
        // Keep metadata intact even if preview hydration fails on an older browser
      }
    }
  },

  hasNativeAndroidFontPicker(): boolean {
    const bridge = getNativeFontBridge();
    return typeof bridge?.pickFontFile === 'function';
  },

  /**
   * Launch native Android ACTION_OPEN_DOCUMENT font picker via AndroidBridge,
   * validate readability, and save into app-private storage.
   */
  pickFontFromNativeAndroid(): Promise<FontImportResult> {
    return new Promise((resolve) => {
      const bridge = getNativeFontBridge();
      if (typeof bridge?.pickFontFile !== 'function') {
        resolve({
          ok: false,
          status: 'error',
          messageEn: 'Native Android document picker is not available in this browser.',
          messageUr: 'اس براؤزر میں اینڈرائیڈ فائل پکر دستیاب نہیں ہے۔',
        });
        return;
      }

      const win = window as unknown as {
        __gpsFontPickerCallback?: (payload: NativeFontPickerPayload) => void;
      };

      win.__gpsFontPickerCallback = async (payload: NativeFontPickerPayload) => {
        delete win.__gpsFontPickerCallback;
        if (!payload || payload.status === 'cancelled') {
          resolve({
            ok: false,
            status: 'cancelled',
            messageEn: 'Font selection was cancelled.',
            messageUr: 'فونٹ کا انتخاب منسوخ کر دیا گیا۔',
          });
          return;
        }
        if (payload.status !== 'ok' || !payload.base64) {
          resolve({
            ok: false,
            status: payload.errorCode === 'INVALID_EXTENSION' ? 'invalid_extension' : 'invalid_file',
            messageEn:
              payload.errorMessage ||
              'The selected file is not a valid readable font file.',
            messageUr:
              payload.errorMessage ||
              'منتخب کی گئی فائل درست اور قابلِ استعمال فونٹ فائل نہیں ہے۔',
          });
          return;
        }

        try {
          const buffer = base64ToArrayBuffer(payload.base64);
          const result = await this.validateAndImportBuffer({
            originalFileName: payload.originalFileName || payload.fileName || 'custom.ttf',
            storedFileNameOverride: payload.fileName,
            buffer,
            storageLocation: 'android_private',
          });
          if (!result.ok && payload.fileName && typeof bridge.deletePrivateFont === 'function') {
            try {
              bridge.deletePrivateFont(payload.fileName);
            } catch {
              // ignore cleanup failure
            }
          }
          resolve(result);
        } catch {
          resolve({
            ok: false,
            status: 'invalid_file',
            messageEn: 'Failed to read or decode the selected font file.',
            messageUr: 'منتخب کردہ فونٹ فائل کو پڑھنے یا ڈیکوڈ کرنے میں خرابی پیش آئی۔',
          });
        }
      };

      try {
        bridge.pickFontFile();
      } catch {
        delete win.__gpsFontPickerCallback;
        resolve({
          ok: false,
          status: 'error',
          messageEn: 'Could not open Android document picker.',
          messageUr: 'اینڈرائیڈ ڈاکومنٹ پکر کھولا نہیں جا سکا۔',
        });
      }
    });
  },

  /** Validate and import a File selected via HTML file input (web or WebView fallback). */
  async importFontFile(file: File): Promise<FontImportResult> {
    const buffer = await file.arrayBuffer();
    return this.validateAndImportBuffer({
      originalFileName: file.name,
      buffer,
      storageLocation: 'app_indexeddb',
    });
  },

  /** Core validation + readability check + app-private storage persistence. */
  async validateAndImportBuffer(params: {
    originalFileName: string;
    storedFileNameOverride?: string;
    buffer: ArrayBuffer;
    storageLocation: 'android_private' | 'app_indexeddb';
  }): Promise<FontImportResult> {
    const { originalFileName, storedFileNameOverride, buffer, storageLocation } = params;
    const ext = extractExtension(originalFileName);
    const allowed = getAllowedFontExtensions();

    if (!ext || !['ttf', 'otf', 'woff', 'woff2'].includes(ext)) {
      return {
        ok: false,
        status: 'invalid_extension',
        messageEn: `Unsupported file type ".${ext || 'unknown'}". Allowed formats: ${allowed
          .map((f) => `.${f}`)
          .join(', ')}.`,
        messageUr: `غیر مجاز فائل فارمیٹ ".${ext || 'نامعلوم'}"۔ صرف ${allowed
          .map((f) => `.${f}`)
          .join('، ')} فائلیں قابلِ قبول ہیں۔`,
      };
    }

    const format = ext as SupportedFontFormat;
    if (!allowed.includes(format)) {
      return {
        ok: false,
        status: 'unsupported_format',
        messageEn: `The .${format} format is not supported by this device's rendering engine. Please choose a .ttf or .otf font.`,
        messageUr: `اس ڈیوائس کا رینڈرنگ انجن .${format} فارمیٹ کو سپورٹ نہیں کرتا۔ براہِ کرم .ttf یا .otf فونٹ منتخب کریں۔`,
      };
    }

    if (buffer.byteLength === 0) {
      return {
        ok: false,
        status: 'invalid_file',
        messageEn: 'The selected font file is empty (0 bytes).',
        messageUr: 'منتخب کردہ فونٹ فائل خالی (0 بائٹس) ہے۔',
      };
    }

    if (buffer.byteLength > MAX_FONT_SIZE_BYTES) {
      return {
        ok: false,
        status: 'too_large',
        messageEn: 'Font file exceeds the 25 MB limit.',
        messageUr: 'فونٹ فائل کا سائز 25 ایم بی کی حد سے زیادہ ہے۔',
      };
    }

    // 1. Validate binary font header signature
    if (!validateFontMagicBytes(buffer, format)) {
      return {
        ok: false,
        status: 'invalid_file',
        messageEn: `"${originalFileName}" is not a valid .${format} font file (corrupted or mismatched header).`,
        messageUr: `"${originalFileName}" درست .${format} فونٹ فائل نہیں ہے (خراب یا غلط ہیڈر)۔`,
      };
    }

    const id = `cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const cssFamily = `GPSChambaiCustomFont_${id}`;

    // 2. Verify actual rendering readability via FontFace decoding
    try {
      await verifyFontFaceReadability(cssFamily, buffer);
      loadedFontIds.add(id);
    } catch {
      return {
        ok: false,
        status: 'invalid_file',
        messageEn: `"${originalFileName}" could not be loaded by the font engine. The file may be corrupted or incompatible.`,
        messageUr: `"${originalFileName}" فونٹ انجن میں لوڈ نہیں ہو سکی۔ فائل خراب یا غیر مطابقت پذیر ہو سکتی ہے۔`,
      };
    }

    // 3. Extract human-readable font name
    const parsedName =
      format === 'ttf' || format === 'otf' ? parseSfntFontName(buffer) : null;
    const displayName = parsedName || sanitizeBaseName(originalFileName);
    const fileName = storedFileNameOverride || makeSafeStorageFileName(id, format);

    // 4. Persist binary into app-private IndexedDB storage
    try {
      await saveBinaryToIdb(id, buffer);
    } catch {
      return {
        ok: false,
        status: 'error',
        messageEn: 'Could not save the font file into app-private storage.',
        messageUr: 'فونٹ فائل کو ایپ کی نجی سٹوریج میں محفوظ نہیں کیا جا سکا۔',
      };
    }

    const record: ImportedFontRecord = {
      id,
      displayName,
      fileName,
      originalFileName,
      format,
      sizeBytes: buffer.byteLength,
      cssFamily,
      storageLocation,
      importedAt: new Date().toISOString(),
    };

    const existing = this.getImportedFonts();
    this.saveImportedFontsMeta([record, ...existing]);

    // Mirror the validated font file into unified phone storage: GPS CHAMBAI/Fonts/
    try {
      const { mime } = getFontMimeAndCssFormat(format);
      const b64 = arrayBufferToBase64(buffer);
      await StorageFolderService.saveFileToFolder({
        folderPath: 'GPS CHAMBAI/Fonts',
        fileName: originalFileName || fileName,
        dataUrlOrContent: `data:${mime};base64,${b64}`,
        mimeType: mime,
        moduleName: 'Customize / Upload Font',
      });
    } catch {
      // Non-blocking mirror
    }

    return {
      ok: true,
      status: 'imported',
      messageEn: `Imported "${displayName}" (.${format.toUpperCase()}) into GPS CHAMBAI/Fonts/.`,
      messageUr: `"${displayName}" (.${format.toUpperCase()}) کامیابی سے GPS CHAMBAI/Fonts میں شامل ہو گیا۔`,
      font: record,
    };
  },

  /** Remove an imported font from app-private storage (IndexedDB + Android private folder). */
  async removeImportedFont(id: string): Promise<boolean> {
    const list = this.getImportedFonts();
    const target = list.find((f) => f.id === id);
    if (!target) return false;

    try {
      await deleteBinaryFromIdb(id);
    } catch {
      // Continue removing metadata & native file cleanly
    }

    const bridge = getNativeFontBridge();
    if (typeof bridge?.deletePrivateFont === 'function') {
      try {
        bridge.deletePrivateFont(target.fileName);
      } catch {
        // Ignore if file already absent on native side
      }
    }

    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.forEach((face) => {
        if (face.family === target.cssFamily || face.family === `"${target.cssFamily}"`) {
          document.fonts.delete(face);
        }
      });
    }
    loadedFontIds.delete(id);

    const next = list.filter((f) => f.id !== id);
    this.saveImportedFontsMeta(next);

    // Clear any persistent font assignment referencing the removed font (both legacy prefs & typographyConfig)
    const currentState = FontManager.getTypographyState();
    let stateChanged = false;
    const nextGlobal = { ...currentState.global };
    (Object.keys(nextGlobal) as (keyof typeof nextGlobal)[]).forEach((slotKey) => {
      if (nextGlobal[slotKey]?.fontId === id) {
        nextGlobal[slotKey] = { ...nextGlobal[slotKey], fontId: undefined };
        stateChanged = true;
      }
    });
    const nextModules = { ...currentState.modules };
    Object.entries(nextModules).forEach(([modId, modCfg]) => {
      if (!modCfg) return;
      const updated = { ...modCfg };
      let modChanged = false;
      ([
        'fontId',
        'urduFontId',
        'pashtoFontId',
        'arabicFontId',
        'englishFontId',
        'headingFontId',
        'cardSubtitleFontId',
        'cardLabelFontId',
        'bodyFontId',
        'buttonFontId',
        'smallInfoFontId',
      ] as const).forEach(
        (field) => {
          if (updated[field] === id) {
            delete updated[field];
            modChanged = true;
          }
        }
      );
      if (modChanged) {
        nextModules[modId] = updated;
        stateChanged = true;
      }
    });
    const nextDocuments = { ...(currentState.documents || {}) };
    Object.entries(nextDocuments).forEach(([docKey, docCfg]) => {
      if (!docCfg) return;
      const updatedDoc = { ...docCfg };
      let docChanged = false;
      (['englishFontId', 'urduFontId', 'pashtoFontId', 'arabicFontId'] as const).forEach((field) => {
        if (updatedDoc[field] === id) {
          delete updatedDoc[field];
          docChanged = true;
        }
      });
      if (docChanged) {
        nextDocuments[docKey as keyof typeof nextDocuments] = updatedDoc;
        stateChanged = true;
      }
    });
    if (stateChanged) {
      FontManager.saveTypographyState({
        ...currentState,
        global: nextGlobal,
        modules: nextModules,
        documents: nextDocuments,
      });
    }

    const currentPrefs = this.getFontPreferences();
    let prefsChanged = false;
    const cleanedPrefs: AppFontPreferences = { ...currentPrefs };
    (Object.keys(cleanedPrefs) as FontAssignmentScope[]).forEach((scope) => {
      if (cleanedPrefs[scope] === id) {
        delete cleanedPrefs[scope];
        prefsChanged = true;
      }
    });
    if (prefsChanged) {
      await this.saveFontPreferences(cleanedPrefs);
    } else {
      await this.applyFontPreferencesToDocument(cleanedPrefs);
    }
    return true;
  },

  /** Ensure any project or user-uploaded font is loaded into document.fonts. */
  async ensureFontLoaded(fontId: string): Promise<boolean> {
    if (!fontId) return false;
    const all = this.getAllAvailableFonts();
    const target = all.find((f) => f.id === fontId);
    if (!target) return false;
    if (target.source === 'my_fonts_folder') {
      return FontLoader.ensureProjectFontLoaded(target);
    }
    if (loadedFontIds.has(fontId)) return true;
    try {
      const buf = await readBinaryFromIdb(fontId);
      if (buf && buf.byteLength > 0) {
        await verifyFontFaceReadability(target.cssFamily, buf);
        loadedFontIds.add(fontId);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  },

  /** Read persistent font preferences from localStorage. */
  getFontPreferences(): AppFontPreferences {
    return FontPreferenceStorage.load();
  },

  /** Persist font preferences via FontPreferenceStorage and immediately apply live rendering. */
  async saveFontPreferences(prefs: AppFontPreferences): Promise<AppFontPreferences> {
    const allFonts = this.getAllAvailableFonts();
    const validIds = new Set(allFonts.map((f) => f.id));
    const sanitized: AppFontPreferences = {};
    const scopes: FontAssignmentScope[] = [
      'appWide',
      'urdu',
      'pashto',
      'arabic',
      'english',
      'heading',
      'body',
      'button',
      'navigation',
      'table',
      'documentPreview',
      'certificateReport',
      'menuAndButton',
    ];
    for (const scope of scopes) {
      const val = prefs[scope];
      if (val && validIds.has(val)) {
        sanitized[scope] = val;
      }
    }

    FontPreferenceStorage.save(sanitized);
    await this.applyFontPreferencesToDocument(sanitized);
    return sanitized;
  },

  /** Restore all font assignments (or a single scope) back to built-in default fonts. */
  async restoreDefaultFonts(scope?: FontAssignmentScope): Promise<AppFontPreferences> {
    if (!scope) {
      FontPreferenceStorage.clear();
      await this.applyFontPreferencesToDocument({});
      return {};
    }
    const next = { ...this.getFontPreferences() };
    delete next[scope];
    return this.saveFontPreferences(next);
  },

  /** Resolve effective CSS font-family stack for any assignment scope. */
  resolveFontStack(
    scope: FontAssignmentScope,
    prefs?: AppFontPreferences,
    fontsList?: RegisteredFont[]
  ): string {
    const activePrefs = prefs || this.getFontPreferences();
    const list = fontsList || this.getAllAvailableFonts();
    return FontManager.resolveStack(scope, activePrefs, list);
  },

  /**
   * Hydrate all project "My Fonts" + user-uploaded IndexedDB fonts and apply CSS custom
   * properties across the document root (--app-font-family, --urdu-font-family,
   * --english-font-family, --heading-font-family, --body-font-family, --button-font-family, etc.).
   */
  async applyFontPreferencesToDocument(prefsOverride?: AppFontPreferences): Promise<void> {
    if (typeof document === 'undefined') return;
    await this.hydrateLoadedFonts();

    const prefs = prefsOverride || this.getFontPreferences();
    const allFonts = this.getAllAvailableFonts();
    await FontManager.applyFontsToRoot(prefs, allFonts);
  },

  /**
   * Builds standalone @font-face CSS rules for a specific set of font IDs (both My Fonts folder
   * assets and IndexedDB user-uploaded fonts), including companion Bold variants when present.
   * Used by Examination Paper Preview, Print, PDF, JPG & Word DOC export so custom fonts render faithfully.
   */
  async buildEmbeddedFontFaceCssForIds(fontIds: string[]): Promise<string> {
    const allFonts = this.getAllAvailableFonts();
    const expandedIds = new Set<string>();
    for (const id of fontIds) {
      if (!id) continue;
      expandedIds.add(id);
      const bv = FontManager.findBoldVariantFont(id, allFonts);
      if (bv) expandedIds.add(bv.id);
    }

    const originPrefix =
      typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
        ? window.location.origin
        : '';

    const rules: string[] = [];
    for (const id of expandedIds) {
      const rec = allFonts.find((f) => f.id === id);
      if (!rec) continue;

      if (rec.source === 'my_fonts_folder' && rec.url) {
        const rule = FontLoader.buildFontFaceCssRule(rec, originPrefix);
        if (rule) rules.push(rule);
        continue;
      }

      try {
        const buf = await readBinaryFromIdb(rec.id);
        if (!buf || buf.byteLength === 0) continue;
        const b64 = arrayBufferToBase64(buf);
        const { mime, cssFormat } = getFontMimeAndCssFormat(rec.format);
        rules.push(
          `@font-face { font-family: "${rec.cssFamily}"; src: url("data:${mime};base64,${b64}") format("${cssFormat}"); font-weight: 100 900; font-style: normal; font-display: swap; }`
        );
      } catch {
        // Skip unreadable binary cleanly
      }
    }

    return rules.join('\n');
  },

  /**
   * Inject assigned custom fonts (both My Fonts folder & uploaded IndexedDB fonts)
   * into live Document / Certificate & Report PREVIEW iframe HTML.
   * Documents marked with data-paper-font-controlled="true" keep their own Paper Font Settings
   * without being overridden by global Font Manager rules.
   */
  async injectPreviewFontsIntoHtml(html: string, title = ''): Promise<string> {
    if (!html) return html;

    // Examination papers carry their own Paper Font Settings (Module 2/3/4) — only inject missing @font-face rules!
    if (html.includes('data-paper-font-controlled="true"')) {
      const attrMatch = html.match(/data-paper-font-ids="([^"]*)"/);
      const ids = (attrMatch?.[1] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (ids.length === 0 || html.includes('id="gps-paper-embedded-fonts"')) {
        return html;
      }
      const embeddedCss = await this.buildEmbeddedFontFaceCssForIds(ids);
      if (!embeddedCss) return html;
      const block = `<style id="gps-paper-embedded-fonts">\n${embeddedCss}\n</style>`;
      if (/<\/head>/i.test(html)) {
        return html.replace(/<\/head>/i, `${block}\n</head>`);
      }
      return `${block}\n${html}`;
    }

    const prefs = this.getFontPreferences();
    const allFonts = this.getAllAvailableFonts();
    const typoState = FontManager.getTypographyState();

    // Detect specific DocumentFontTypeKey from document title & HTML content (MODULE 07)
    const detectedDocType = FontManager.detectDocumentTypeFromTitle(title, html);
    const resolvedDocFonts = FontManager.resolveDocumentFontStacks(
      detectedDocType,
      typoState,
      prefs,
      allFonts
    );
    const docCfg = typoState.documents?.[detectedDocType];

    const isCertOrReport = /certificate|slc|leaving|character|report|result|award|dmc|card|merit/i.test(
      title
    );
    const primaryScope: FontAssignmentScope = isCertOrReport
      ? 'certificateReport'
      : 'documentPreview';

    const neededIds = new Set<string>();
    [
      docCfg?.englishFontId,
      docCfg?.urduFontId,
      docCfg?.pashtoFontId,
      docCfg?.arabicFontId,
      typoState.global.english?.fontId,
      typoState.global.urdu?.fontId,
      typoState.global.pashto?.fontId,
      typoState.global.arabic?.fontId,
      typoState.global.defaultApp?.fontId,
      prefs[primaryScope],
      prefs.documentPreview,
      prefs.certificateReport,
      prefs.urdu,
      prefs.pashto,
      prefs.arabic,
      prefs.english,
      prefs.appWide,
    ].forEach((id) => {
      if (id) neededIds.add(id);
    });

    const fontFaceCss = await this.buildEmbeddedFontFaceCssForIds(Array.from(neededIds));

    const hasDocOverride = Boolean(
      docCfg &&
        docCfg.enabled !== false &&
        (docCfg.englishFontId ||
          docCfg.urduFontId ||
          docCfg.pashtoFontId ||
          docCfg.arabicFontId ||
          docCfg.headingSize ||
          docCfg.bodySize ||
          docCfg.lineHeight)
    );

    if (!fontFaceCss && !hasDocOverride) return html;

    const englishStack = resolvedDocFonts.englishStack;
    const urduStack = resolvedDocFonts.urduStack;
    const pashtoStack = resolvedDocFonts.pashtoStack;
    const arabicStack = resolvedDocFonts.arabicStack;
    const docStack =
      docCfg?.enabled !== false && docCfg?.englishFontId
        ? englishStack
        : this.resolveFontStack(primaryScope, prefs, allFonts) || englishStack;

    const activeUrduId = docCfg?.urduFontId || typoState.global.urdu?.fontId || prefs.urdu;
    const activeUrdu =
      allFonts.find((f) => f.id === activeUrduId) ||
      allFonts.find((f) => f.id === prefs.appWide && f.supportsUrdu);
    const urduLineHeight = resolvedDocFonts.lineHeight
      ? String(resolvedDocFonts.lineHeight)
      : activeUrdu?.isNastaleeq
      ? '2.25'
      : '1.95';

    const headingSizeRule = resolvedDocFonts.headingSize
      ? `h1, h2, h3, .doc-heading { font-size: ${resolvedDocFonts.headingSize}px !important; }`
      : '';
    const bodySizeRule = resolvedDocFonts.bodySize
      ? `body, td, th, p, li { font-size: ${resolvedDocFonts.bodySize}px; }`
      : '';

    const styleBlock = `
<style id="gps-custom-preview-fonts" data-doc-type="${detectedDocType}">
${fontFaceCss}
body {
  font-family: ${docStack} !important;
  font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "calt" 1;
  font-variant-ligatures: common-ligatures contextual;
}
${headingSizeRule}
${bodySizeRule}
[dir="ltr"], :lang(en), .font-english {
  direction: ltr;
  font-family: ${englishStack} !important;
}
[dir="rtl"], :lang(ur), .urdu-text, .font-urdu {
  font-family: ${urduStack} !important;
  direction: rtl;
  unicode-bidi: plaintext;
  line-height: ${urduLineHeight};
  letter-spacing: 0px !important;
  font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "calt" 1;
  font-variant-ligatures: common-ligatures contextual;
  text-rendering: optimizeLegibility;
}
:lang(ps), .pashto-text, .font-pashto, [data-lang="ps"] {
  font-family: ${pashtoStack} !important;
  direction: rtl;
  unicode-bidi: plaintext;
  line-height: ${urduLineHeight};
  letter-spacing: 0px !important;
  font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "calt" 1;
  font-variant-ligatures: common-ligatures contextual;
  text-rendering: optimizeLegibility;
}
:lang(ar), .arabic-text, .font-arabic, [data-lang="ar"] {
  font-family: ${arabicStack} !important;
  direction: rtl;
  unicode-bidi: plaintext;
  line-height: ${urduLineHeight};
  letter-spacing: 0px !important;
  font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "calt" 1;
  font-variant-ligatures: common-ligatures contextual;
  text-rendering: optimizeLegibility;
}
</style>`;

    if (/<\/head>/i.test(html)) {
      return html.replace(/<\/head>/i, `${styleBlock}\n</head>`);
    }
    return `${styleBlock}\n${html}`;
  },
};
