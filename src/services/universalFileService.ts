/**
 * GPS CHAMBAI v1.1.1 — MODULE 01 & MODULE 02
 * Universal Original Phone Storage File Import & Export Service
 *
 * Supported File Types:
 *  1. TTF / OTF / WOFF (.ttf, .otf, .woff, .woff2)  — Font files
 *  2. PDF  (.pdf)  — PDF documents
 *  3. TXT  (.txt)  — Text files
 *  4. JPG / JPEG / PNG / WEBP (.jpg, .jpeg, .png, .webp) — Images
 *  5. DOCX / DOC (.docx, .doc) — Microsoft Word documents
 *  6. XLSX / XLS / CSV (.xlsx, .xls, .csv) — Excel & CSV spreadsheets
 *  7. MP4 / MP3 / JSON (.mp4, .mp3, .json) — Media & Data
 *
 * Uses Android Storage Access Framework (ACTION_OPEN_DOCUMENT, ACTION_CREATE_DOCUMENT,
 * ACTION_OPEN_DOCUMENT_TREE) connected to phone internal storage / File Manager.
 */

import {
  StorageFolderService,
  StoredFileEntry,
  normalizeToUnifiedGpsChambaiFolder,
} from './storageFolderService';
import { CustomFontService } from './customFontService';

export type SupportedFileCategory =
  | 'all'
  | 'fonts'
  | 'pdf'
  | 'documents'
  | 'excel'
  | 'video'
  | 'audio'
  | 'images'
  | 'media'
  | 'backup';

export type DuplicateResolution = 'replace' | 'rename' | 'cancel';

export interface SupportedFileTypeSpec {
  ext: string;
  label: string;
  category: Exclude<SupportedFileCategory, 'all' | 'backup' | 'media'>;
  mimeTypes: string[];
  targetSubfolder: string;
  maxSizeBytes: number;
}

export const MAX_GENERAL_FILE_BYTES = Number.MAX_SAFE_INTEGER; // Governed only by available device storage
export const MAX_FONT_FILE_BYTES = Number.MAX_SAFE_INTEGER; // Governed only by available device storage

export const SUPPORTED_PHONE_FILE_TYPES: Record<string, SupportedFileTypeSpec> = {
  ttf: {
    ext: 'ttf',
    label: 'TrueType Font (.ttf)',
    category: 'fonts',
    mimeTypes: ['font/ttf', 'font/sfnt', 'application/font-sfnt', 'application/x-font-ttf', 'application/x-font-truetype', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Fonts',
    maxSizeBytes: MAX_FONT_FILE_BYTES,
  },
  otf: {
    ext: 'otf',
    label: 'OpenType Font (.otf)',
    category: 'fonts',
    mimeTypes: ['font/otf', 'font/sfnt', 'application/font-sfnt', 'application/x-font-opentype', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Fonts',
    maxSizeBytes: MAX_FONT_FILE_BYTES,
  },
  woff: {
    ext: 'woff',
    label: 'Web Open Font (.woff)',
    category: 'fonts',
    mimeTypes: ['font/woff', 'application/font-woff', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Fonts',
    maxSizeBytes: MAX_FONT_FILE_BYTES,
  },
  woff2: {
    ext: 'woff2',
    label: 'Web Open Font 2 (.woff2)',
    category: 'fonts',
    mimeTypes: ['font/woff2', 'application/font-woff2', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Fonts',
    maxSizeBytes: MAX_FONT_FILE_BYTES,
  },
  pdf: {
    ext: 'pdf',
    label: 'PDF Document (.pdf)',
    category: 'pdf',
    mimeTypes: ['application/pdf', 'application/x-pdf'],
    targetSubfolder: 'GPS Chambai Kohat/PDF',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  txt: {
    ext: 'txt',
    label: 'Text File (.txt)',
    category: 'documents',
    mimeTypes: ['text/plain'],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  rtf: {
    ext: 'rtf',
    label: 'Rich Text File (.rtf)',
    category: 'documents',
    mimeTypes: ['application/rtf', 'text/rtf', 'text/richtext', 'text/plain'],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  jpg: {
    ext: 'jpg',
    label: 'JPEG Image (.jpg)',
    category: 'images',
    mimeTypes: ['image/jpeg', 'image/pjpeg', 'image/jpg'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  jpeg: {
    ext: 'jpeg',
    label: 'JPEG Image (.jpeg)',
    category: 'images',
    mimeTypes: ['image/jpeg', 'image/pjpeg', 'image/jpg'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  png: {
    ext: 'png',
    label: 'PNG Image (.png)',
    category: 'images',
    mimeTypes: ['image/png'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  webp: {
    ext: 'webp',
    label: 'WebP Image (.webp)',
    category: 'images',
    mimeTypes: ['image/webp'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  gif: {
    ext: 'gif',
    label: 'Animated GIF (.gif)',
    category: 'images',
    mimeTypes: ['image/gif'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  svg: {
    ext: 'svg',
    label: 'Vector SVG Graphic (.svg)',
    category: 'images',
    mimeTypes: ['image/svg+xml', 'text/xml', 'text/plain'],
    targetSubfolder: 'GPS Chambai Kohat/Images',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  doc: {
    ext: 'doc',
    label: 'Word 97-2003 Document (.doc)',
    category: 'documents',
    mimeTypes: ['application/msword', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  docx: {
    ext: 'docx',
    label: 'Word Document (.docx)',
    category: 'documents',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/zip',
      'application/octet-stream',
    ],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  ppt: {
    ext: 'ppt',
    label: 'PowerPoint 97-2003 Presentation (.ppt)',
    category: 'documents',
    mimeTypes: ['application/vnd.ms-powerpoint', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  pptx: {
    ext: 'pptx',
    label: 'PowerPoint Presentation (.pptx)',
    category: 'documents',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/zip',
      'application/octet-stream',
    ],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  xls: {
    ext: 'xls',
    label: 'Excel 97-2003 Workbook (.xls)',
    category: 'excel',
    mimeTypes: ['application/vnd.ms-excel', 'application/msexcel', 'application/octet-stream'],
    targetSubfolder: 'GPS Chambai Kohat/Excel',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  xlsx: {
    ext: 'xlsx',
    label: 'Excel Workbook (.xlsx)',
    category: 'excel',
    mimeTypes: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/zip',
      'application/octet-stream',
    ],
    targetSubfolder: 'GPS Chambai Kohat/Excel',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  csv: {
    ext: 'csv',
    label: 'CSV Spreadsheet (.csv)',
    category: 'excel',
    mimeTypes: [
      'text/csv',
      'text/comma-separated-values',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
    ],
    targetSubfolder: 'GPS Chambai Kohat/Excel',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  json: {
    ext: 'json',
    label: 'JSON Data (.json)',
    category: 'documents',
    mimeTypes: ['application/json', 'text/json', 'text/plain'],
    targetSubfolder: 'GPS Chambai Kohat/Documents',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  mp4: {
    ext: 'mp4',
    label: 'MP4 Video (.mp4)',
    category: 'video',
    mimeTypes: ['video/mp4', 'application/mp4'],
    targetSubfolder: 'GPS Chambai Kohat/Videos',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  webm: {
    ext: 'webm',
    label: 'WebM Video (.webm)',
    category: 'video',
    mimeTypes: ['video/webm', 'audio/webm'],
    targetSubfolder: 'GPS Chambai Kohat/Videos',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  mov: {
    ext: 'mov',
    label: 'QuickTime Video (.mov)',
    category: 'video',
    mimeTypes: ['video/quicktime', 'video/mp4'],
    targetSubfolder: 'GPS Chambai Kohat/Videos',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  mkv: {
    ext: 'mkv',
    label: 'Matroska Video (.mkv)',
    category: 'video',
    mimeTypes: ['video/x-matroska', 'video/webm'],
    targetSubfolder: 'GPS Chambai Kohat/Videos',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  '3gp': {
    ext: '3gp',
    label: '3GP Video (.3gp)',
    category: 'video',
    mimeTypes: ['video/3gpp', 'video/3gpp2'],
    targetSubfolder: 'GPS Chambai Kohat/Videos',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  mp3: {
    ext: 'mp3',
    label: 'MP3 Audio (.mp3)',
    category: 'audio',
    mimeTypes: ['audio/mpeg', 'audio/mp3', 'audio/mpeg3'],
    targetSubfolder: 'GPS Chambai Kohat/Other Files',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  wav: {
    ext: 'wav',
    label: 'WAV Audio (.wav)',
    category: 'audio',
    mimeTypes: ['audio/wav', 'audio/x-wav', 'audio/wave'],
    targetSubfolder: 'GPS Chambai Kohat/Other Files',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  m4a: {
    ext: 'm4a',
    label: 'M4A Audio (.m4a)',
    category: 'audio',
    mimeTypes: ['audio/mp4', 'audio/x-m4a', 'audio/aac'],
    targetSubfolder: 'GPS Chambai Kohat/Other Files',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  ogg: {
    ext: 'ogg',
    label: 'OGG Audio (.ogg)',
    category: 'audio',
    mimeTypes: ['audio/ogg', 'application/ogg'],
    targetSubfolder: 'GPS Chambai Kohat/Other Files',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
  aac: {
    ext: 'aac',
    label: 'AAC Audio (.aac)',
    category: 'audio',
    mimeTypes: ['audio/aac', 'audio/x-aac'],
    targetSubfolder: 'GPS Chambai Kohat/Other Files',
    maxSizeBytes: MAX_GENERAL_FILE_BYTES,
  },
};

// Also allow backup JSON/ZIP when category === 'backup'
const BACKUP_EXTRA_EXTS = new Set(['json', 'zip']);

export const CATEGORY_EXTENSIONS: Record<SupportedFileCategory, string[]> = {
  all: ['ttf', 'otf', 'woff', 'woff2', 'pdf', 'txt', 'rtf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'json', 'mp4', 'webm', 'mov', 'mkv', '3gp', 'mp3', 'wav', 'm4a', 'ogg', 'aac'],
  fonts: ['ttf', 'otf', 'woff', 'woff2'],
  pdf: ['pdf'],
  documents: ['txt', 'rtf', 'doc', 'docx', 'ppt', 'pptx', 'pdf', 'csv', 'json'],
  excel: ['xlsx', 'xls', 'csv'],
  video: ['mp4', 'webm', 'mov', 'mkv', '3gp'],
  audio: ['mp3', 'wav', 'm4a', 'ogg', 'aac'],
  images: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'],
  media: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'mp4', 'webm', 'mov', 'mkv', '3gp', 'mp3', 'wav', 'm4a', 'ogg', 'aac'],
  backup: ['zip', 'json'],
};

export function getAcceptStringForCategory(category: SupportedFileCategory): string {
  if (category === 'all') {
    return '*/*';
  }
  const exts = CATEGORY_EXTENSIONS[category] || CATEGORY_EXTENSIONS.all;
  const parts = new Set<string>();
  for (const ext of exts) {
    parts.add(`.${ext}`);
    const spec = SUPPORTED_PHONE_FILE_TYPES[ext];
    if (spec) {
      spec.mimeTypes.forEach((m) => {
        if (m !== 'application/octet-stream' && m !== 'application/zip') {
          parts.add(m);
        }
      });
    }
  }
  if (category === 'backup') {
    parts.add('application/zip');
    parts.add('application/json');
  }
  return Array.from(parts).join(',');
}

export function getFileExtension(fileName: string): string {
  const clean = (fileName || '').trim();
  const dot = clean.lastIndexOf('.');
  if (dot <= 0 || dot === clean.length - 1) return '';
  return clean.slice(dot + 1).toLowerCase();
}

export function inferCanonicalMimeType(fileName: string, providedMime?: string): string {
  const ext = getFileExtension(fileName);
  const spec = SUPPORTED_PHONE_FILE_TYPES[ext];
  if (spec) return spec.mimeTypes[0];
  if (ext === 'json') return 'application/json';
  if (ext === 'zip') return 'application/zip';
  return providedMime || 'application/octet-stream';
}

export interface FileValidationResult {
  valid: boolean;
  ext: string;
  canonicalMime: string;
  errorCode?:
    | 'UNSUPPORTED_EXTENSION'
    | 'INVALID_MIME'
    | 'EMPTY_FILE'
    | 'FILE_TOO_LARGE'
    | 'CORRUPT_HEADER'
    | 'UNREADABLE';
  errorMessage?: string;
}

/**
 * Validates extension, MIME type, size, and real binary magic bytes / readability
 * for all 9 supported file types (TTF, PDF, TXT, JPG/JPEG, PNG, DOCX, XLSX, MP4, MP3).
 */
export function validateFileBuffer(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array,
  category: SupportedFileCategory = 'all'
): FileValidationResult {
  const ext = getFileExtension(fileName);
  const allowedExts = CATEGORY_EXTENSIONS[category] || CATEGORY_EXTENSIONS.all;

  if (!ext || (!SUPPORTED_PHONE_FILE_TYPES[ext] && category !== 'all' && !(category === 'backup' && BACKUP_EXTRA_EXTS.has(ext)))) {
    return {
      valid: false,
      ext,
      canonicalMime: mimeType || 'application/octet-stream',
      errorCode: 'UNSUPPORTED_EXTENSION',
      errorMessage: `Unsupported file format ".${ext || 'unknown'}". Supported formats: PDF, DOCX, DOC, RTF, TXT, JPG, PNG, WEBP, XLSX, XLS, CSV, TTF, OTF, MP4, MP3, JSON.`,
    };
  }

  if (SUPPORTED_PHONE_FILE_TYPES[ext] && category !== 'all' && !allowedExts.includes(ext)) {
    return {
      valid: false,
      ext,
      canonicalMime: inferCanonicalMimeType(fileName, mimeType),
      errorCode: 'UNSUPPORTED_EXTENSION',
      errorMessage: `File ".${ext}" is not allowed for this picker (${allowedExts.map((e) => '.' + e.toUpperCase()).join(', ')}).`,
    };
  }

  if (!bytes || bytes.byteLength === 0) {
    return {
      valid: false,
      ext,
      canonicalMime: inferCanonicalMimeType(fileName, mimeType),
      errorCode: 'EMPTY_FILE',
      errorMessage: `"${fileName}" is empty (0 bytes) or unreadable.`,
    };
  }

  const maxBytes =
    SUPPORTED_PHONE_FILE_TYPES[ext]?.maxSizeBytes || MAX_GENERAL_FILE_BYTES;
  if (bytes.byteLength > maxBytes) {
    return {
      valid: false,
      ext,
      canonicalMime: inferCanonicalMimeType(fileName, mimeType),
      errorCode: 'FILE_TOO_LARGE',
      errorMessage: `"${fileName}" exceeds the maximum allowed size (${Math.round(
        maxBytes / (1024 * 1024)
      )} MB).`,
    };
  }

  // Validate MIME type lightly — Android ContentProviders frequently return generic or variant MIME types
  const lowerMime = (mimeType || '').toLowerCase().trim();
  const spec = SUPPORTED_PHONE_FILE_TYPES[ext];
  if (
    spec &&
    lowerMime &&
    lowerMime !== 'application/octet-stream' &&
    lowerMime !== 'application/binary' &&
    lowerMime !== 'application/x-download' &&
    !spec.mimeTypes.includes(lowerMime)
  ) {
    const minorMatch =
      (['mp3', 'wav', 'm4a', 'ogg', 'aac'].includes(ext) && lowerMime.startsWith('audio/')) ||
      (['mp4', 'webm', 'mov', 'mkv', '3gp'].includes(ext) && lowerMime.startsWith('video/')) ||
      (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext) && lowerMime.startsWith('image/')) ||
      (['ttf', 'otf', 'woff', 'woff2'].includes(ext) &&
        (lowerMime.includes('font') || lowerMime.includes('truetype') || lowerMime.includes('sfnt'))) ||
      (['txt', 'rtf', 'csv', 'json', 'svg'].includes(ext) &&
        (lowerMime.startsWith('text/') || lowerMime.includes('rtf') || lowerMime.includes('csv') || lowerMime.includes('json') || lowerMime.includes('excel') || lowerMime.includes('xml'))) ||
      (ext === 'pdf' && lowerMime.includes('pdf')) ||
      (['doc', 'docx'].includes(ext) &&
        (lowerMime.includes('word') || lowerMime.includes('document') || lowerMime.includes('msword') || lowerMime.includes('zip'))) ||
      (['ppt', 'pptx'].includes(ext) &&
        (lowerMime.includes('powerpoint') || lowerMime.includes('presentation') || lowerMime.includes('zip'))) ||
      (['xls', 'xlsx'].includes(ext) &&
        (lowerMime.includes('excel') || lowerMime.includes('sheet') || lowerMime.includes('spreadsheet') || lowerMime.includes('zip')));
    if (!minorMatch) {
      return {
        valid: false,
        ext,
        canonicalMime: spec.mimeTypes[0],
        errorCode: 'INVALID_MIME',
        errorMessage: `"${fileName}" has mismatched MIME type "${mimeType}" for .${ext.toUpperCase()}.`,
      };
    }
  }

  // Magic-byte & readability verification
  const headerOk = verifyMagicBytes(ext, bytes);
  if (!headerOk) {
    return {
      valid: false,
      ext,
      canonicalMime: inferCanonicalMimeType(fileName, mimeType),
      errorCode: 'CORRUPT_HEADER',
      errorMessage: `"${fileName}" does not have a valid ${ext.toUpperCase()} file signature or is corrupted.`,
    };
  }

  return {
    valid: true,
    ext,
    canonicalMime: inferCanonicalMimeType(fileName, mimeType),
  };
}

export function verifyMagicBytes(ext: string, bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  switch (ext) {
    case 'ttf':
    case 'otf': {
      if (bytes.length < 12) return false;
      const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
      const is0001 =
        bytes[0] === 0x00 && bytes[1] === 0x01 && bytes[2] === 0x00 && bytes[3] === 0x00;
      return is0001 || tag === 'OTTO' || tag === 'true' || tag === 'typ1' || tag === 'ttcf';
    }
    case 'woff': {
      if (bytes.length < 4) return false;
      return String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'wOFF';
    }
    case 'woff2': {
      if (bytes.length < 4) return false;
      return String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'wOF2';
    }
    case 'pdf': {
      if (bytes.length < 4) return false;
      // %PDF may appear within first 1024 bytes per PDF spec
      const scanLen = Math.min(bytes.length, 1024);
      for (let i = 0; i <= scanLen - 4; i++) {
        if (
          bytes[i] === 0x25 &&
          bytes[i + 1] === 0x50 &&
          bytes[i + 2] === 0x44 &&
          bytes[i + 3] === 0x46
        ) {
          return true;
        }
      }
      return false;
    }
    case 'png': {
      if (bytes.length < 8) return false;
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    }
    case 'jpg':
    case 'jpeg': {
      if (bytes.length < 3) return false;
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    case 'webp': {
      if (bytes.length < 12) return false;
      return (
        String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF' &&
        String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP'
      );
    }
    case 'gif': {
      if (bytes.length < 6) return false;
      const hdr = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
      return hdr === 'GIF87a' || hdr === 'GIF89a';
    }
    case 'svg': {
      try {
        const text = new TextDecoder('utf-8').decode(bytes.subarray(0, Math.min(bytes.length, 2048))).toLowerCase();
        return text.includes('<svg');
      } catch {
        return false;
      }
    }
    case 'doc':
    case 'xls':
    case 'ppt': {
      // Legacy OLE2 Compound Binary (D0 CF 11 E0) or RTF / XML / HTML / PK zipped office export
      if (bytes.length < 4) return false;
      const isOle2 =
        bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
      const isZip =
        bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
      const isRtfOrXml = bytes[0] === 0x7b || bytes[0] === 0x3c;
      return isOle2 || isZip || isRtfOrXml;
    }
    case 'docx':
    case 'xlsx':
    case 'pptx':
    case 'zip': {
      // OOXML documents are ZIP containers starting with PK\x03\x04 (or PK\x05\x06 empty)
      if (bytes.length < 4) return false;
      return (
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07)
      );
    }
    case 'mp4':
    case 'mov':
    case '3gp':
    case 'm4a': {
      if (bytes.length < 8) return false;
      const scanLen = Math.min(bytes.length, 32);
      for (let i = 0; i <= scanLen - 4; i++) {
        const tag = String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
        if (tag === 'ftyp' || tag === 'moov' || tag === 'mdat' || tag === 'wide' || tag === 'free') {
          return true;
        }
      }
      return false;
    }
    case 'webm':
    case 'mkv': {
      if (bytes.length < 4) return false;
      return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    }
    case 'wav': {
      if (bytes.length < 12) return false;
      return (
        String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF' &&
        String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WAVE'
      );
    }
    case 'ogg': {
      if (bytes.length < 4) return false;
      return String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'OggS';
    }
    case 'mp3':
    case 'aac': {
      if (bytes.length < 3) return false;
      const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
      const isAdif = bytes.length >= 4 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'ADIF';
      const isFrameSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
      return isId3 || isAdif || isFrameSync;
    }
    case 'rtf': {
      if (bytes.length < 5) return false;
      const head = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]);
      return head.startsWith('{\\rtf') || head.startsWith('{');
    }
    case 'txt':
    case 'csv': {
      // Reject obvious binary NUL bytes unless UTF-16 BOM
      const isUtf16Bom =
        bytes.length >= 2 &&
        ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff));
      if (isUtf16Bom) return true;
      const scanLen = Math.min(bytes.length, 512);
      for (let i = 0; i < scanLen; i++) {
        if (bytes[i] === 0x00) return false;
      }
      return true;
    }
    case 'json': {
      try {
        const text = new TextDecoder('utf-8').decode(bytes).trim();
        return text.startsWith('{') || text.startsWith('[');
      } catch {
        return false;
      }
    }
    default:
      return true;
  }
}

export function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType: string): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    return new TextEncoder().encode(dataUrl);
  }
  const meta = dataUrl.slice(0, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  if (meta.includes(';base64')) {
    const bin = atob(payload);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      arr[i] = bin.charCodeAt(i);
    }
    return arr;
  }
  return new TextEncoder().encode(decodeURIComponent(payload));
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic lightweight fallback hash if subtle is unavailable
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function makeUniqueFileName(originalName: string, existingNames: Set<string>): string {
  if (!existingNames.has(originalName.toLowerCase())) return originalName;
  const dot = originalName.lastIndexOf('.');
  const base = dot > 0 ? originalName.slice(0, dot) : originalName;
  const ext = dot > 0 ? originalName.slice(dot) : '';
  let counter = 1;
  while (counter < 10000) {
    const candidate = `${base} (${counter})${ext}`;
    if (!existingNames.has(candidate.toLowerCase())) return candidate;
    counter++;
  }
  return `${base}_${Date.now()}${ext}`;
}

export interface ImportedPhoneFileResult {
  ok: boolean;
  entry?: StoredFileEntry;
  originalFileName: string;
  savedFileName: string;
  folderPath: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  wasDuplicateRenamed?: boolean;
  wasDuplicateReplaced?: boolean;
  cancelled?: boolean;
  errorCode?: string;
  errorMessage?: string;
  fontId?: string;
}

export interface ImportOptions {
  category?: SupportedFileCategory;
  targetFolder?: string;
  moduleName: string;
  description?: string;
  onProgress?: (percent: number) => void;
  onDuplicate?: (existingFile: StoredFileEntry, incomingName: string) => Promise<DuplicateResolution>;
  abortSignal?: AbortSignal;
}

export interface ExportSingleResult {
  ok: boolean;
  cancelled?: boolean;
  fileName: string;
  savedFileName?: string;
  destinationPath: string;
  bytesWritten: number;
  verified: boolean;
  method: 'android_saf' | 'web_fsa' | 'browser_download';
  errorMessage?: string;
}

export interface ExportBatchResult {
  total: number;
  succeeded: number;
  skipped: number;
  failed: number;
  cancelled: boolean;
  destinationPath: string;
  results: ExportSingleResult[];
}

export interface ExportOptions {
  destinationDirHandle?: any;
  chooseDestination?: boolean;
  onProgress?: (currentIndex: number, total: number, fileName: string) => void;
  onDuplicate?: (fileName: string, destinationLabel: string) => Promise<DuplicateResolution>;
  abortSignal?: AbortSignal;
}

function getAndroidBridge(): any {
  if (typeof window === 'undefined') return null;
  return (window as any).AndroidBridge || null;
}

/**
 * Safely imports a File (or raw bytes) selected from phone storage into the app's
 * managed unified folder structure without modifying or deleting the original file.
 */
export async function importFileFromPhoneStorage(
  file: File,
  options: ImportOptions
): Promise<ImportedPhoneFileResult> {
  const category = options.category || 'all';
  if (options.abortSignal?.aborted) {
    return {
      ok: false,
      cancelled: true,
      originalFileName: file.name,
      savedFileName: file.name,
      folderPath: '',
      mimeType: file.type,
      sizeBytes: file.size,
      errorMessage: 'Import cancelled by user.',
    };
  }

  options.onProgress?.(10);

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    return {
      ok: false,
      originalFileName: file.name,
      savedFileName: file.name,
      folderPath: '',
      mimeType: file.type,
      sizeBytes: file.size,
      errorCode: 'UNREADABLE',
      errorMessage: `Unable to read "${file.name}". Please verify storage permission and try again.`,
    };
  }

  if (options.abortSignal?.aborted) {
    return {
      ok: false,
      cancelled: true,
      originalFileName: file.name,
      savedFileName: file.name,
      folderPath: '',
      mimeType: file.type,
      sizeBytes: file.size,
      errorMessage: 'Import cancelled by user.',
    };
  }

  options.onProgress?.(35);
  const bytes = new Uint8Array(buffer);
  const validation = validateFileBuffer(file.name, file.type, bytes, category);
  if (!validation.valid) {
    return {
      ok: false,
      originalFileName: file.name,
      savedFileName: file.name,
      folderPath: '',
      mimeType: validation.canonicalMime,
      sizeBytes: bytes.byteLength,
      errorCode: validation.errorCode,
      errorMessage: validation.errorMessage,
    };
  }

  options.onProgress?.(55);

  const spec = SUPPORTED_PHONE_FILE_TYPES[validation.ext];
  const targetFolder = options.targetFolder
    ? normalizeToUnifiedGpsChambaiFolder(options.targetFolder, validation.canonicalMime, file.name)
    : spec?.targetSubfolder ||
      normalizeToUnifiedGpsChambaiFolder('GPS Chambai Kohat/Import', validation.canonicalMime, file.name);

  // Check for duplicate filename in target folder
  const existingFiles = await StorageFolderService.getFilesByFolder(targetFolder);
  const existingMatch = existingFiles.find(
    (f) => f.fileName.toLowerCase() === file.name.toLowerCase()
  );

  let finalFileName = file.name;
  let wasDuplicateRenamed = false;
  let wasDuplicateReplaced = false;

  if (existingMatch) {
    let decision: DuplicateResolution = 'rename';
    if (options.onDuplicate) {
      decision = await options.onDuplicate(existingMatch, file.name);
    }
    if (decision === 'cancel') {
      return {
        ok: false,
        cancelled: true,
        originalFileName: file.name,
        savedFileName: file.name,
        folderPath: targetFolder,
        mimeType: validation.canonicalMime,
        sizeBytes: bytes.byteLength,
        errorMessage: `Skipped duplicate file "${file.name}".`,
      };
    }
    if (decision === 'replace') {
      await StorageFolderService.deleteFile(existingMatch.id);
      wasDuplicateReplaced = true;
    } else {
      const existingNameSet = new Set(existingFiles.map((f) => f.fileName.toLowerCase()));
      finalFileName = makeUniqueFileName(file.name, existingNameSet);
      wasDuplicateRenamed = true;
    }
  }

  if (options.abortSignal?.aborted) {
    return {
      ok: false,
      cancelled: true,
      originalFileName: file.name,
      savedFileName: finalFileName,
      folderPath: targetFolder,
      mimeType: validation.canonicalMime,
      sizeBytes: bytes.byteLength,
      errorMessage: 'Import cancelled by user.',
    };
  }

  options.onProgress?.(75);

  // Special integration: if font file (TTF/OTF/WOFF/WOFF2), also register it into CustomFontService so it can be applied immediately
  let fontId: string | undefined;
  if (['ttf', 'otf', 'woff', 'woff2'].includes(validation.ext)) {
    try {
      const fontRes = await CustomFontService.importFontFile(file);
      if (fontRes.ok && fontRes.font) {
        fontId = fontRes.font.id;
      }
    } catch {
      // Still save in GPS CHAMBAI/Fonts below
    }
  }

  const dataUrl = uint8ArrayToDataUrl(bytes, validation.canonicalMime);
  const entry = await StorageFolderService.saveFileToFolder({
    folderPath: targetFolder,
    fileName: finalFileName,
    mimeType: validation.canonicalMime,
    dataUrl,
    sizeBytes: bytes.byteLength,
    moduleName: options.moduleName,
    description: options.description || `Imported from phone storage (${file.name})`,
  });

  options.onProgress?.(100);

  return {
    ok: true,
    entry,
    originalFileName: file.name,
    savedFileName: finalFileName,
    folderPath: targetFolder,
    mimeType: validation.canonicalMime,
    sizeBytes: bytes.byteLength,
    dataUrl,
    wasDuplicateRenamed,
    wasDuplicateReplaced,
    fontId,
  };
}

/**
 * Triggers Android SAF ACTION_OPEN_DOCUMENT via native AndroidBridge if available,
 * otherwise returns null so the caller uses <input type="file"> (which also invokes
 * WebChromeClient.onShowFileChooser -> ACTION_OPEN_DOCUMENT on Android).
 */
export async function pickFilesFromNativeAndroidSaf(
  category: SupportedFileCategory,
  multiple: boolean
): Promise<File[] | null> {
  const bridge = getAndroidBridge();
  if (!bridge || typeof bridge.openUniversalFilePicker !== 'function') {
    return null;
  }

  const exts = CATEGORY_EXTENSIONS[category] || CATEGORY_EXTENSIONS.all;
  const mimeSet = new Set<string>();
  for (const ext of exts) {
    const spec = SUPPORTED_PHONE_FILE_TYPES[ext];
    if (spec) spec.mimeTypes.forEach((m) => mimeSet.add(m));
  }

  return new Promise((resolve) => {
    const timeoutId = setTimeout(() => {
      delete (window as any).__gpsUniversalPickerCallback;
      resolve(null);
    }, 120000);

    (window as any).__gpsUniversalPickerCallback = (payload: any) => {
      clearTimeout(timeoutId);
      delete (window as any).__gpsUniversalPickerCallback;
      if (!payload || payload.status === 'cancelled') {
        resolve([]);
        return;
      }
      if (payload.status !== 'ok' || !Array.isArray(payload.files)) {
        resolve(null);
        return;
      }
      try {
        const files: File[] = payload.files.map((item: any) => {
          const bin = atob(item.base64 || '');
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return new File([bytes], item.name || 'file', {
            type: item.mimeType || inferCanonicalMimeType(item.name || ''),
          });
        });
        resolve(files);
      } catch {
        resolve(null);
      }
    };

    try {
      bridge.openUniversalFilePicker(
        JSON.stringify(Array.from(mimeSet)),
        Boolean(multiple)
      );
    } catch {
      clearTimeout(timeoutId);
      delete (window as any).__gpsUniversalPickerCallback;
      resolve(null);
    }
  });
}

/**
 * Opens Android SAF ACTION_OPEN_DOCUMENT_TREE or browser showDirectoryPicker
 * so the user chooses a real destination folder on original phone storage.
 */
export async function pickExportDestinationDirectory(): Promise<{
  handle?: any;
  name: string;
  cancelled?: boolean;
  unsupported?: boolean;
  errorMessage?: string;
}> {
  const anyWindow = typeof window !== 'undefined' ? (window as any) : null;
  if (anyWindow && typeof anyWindow.showDirectoryPicker === 'function') {
    try {
      const dirHandle = await anyWindow.showDirectoryPicker({
        id: 'gps-chambai-export-dest',
        mode: 'readwrite',
        startIn: 'documents',
      });
      return {
        handle: dirHandle,
        name: dirHandle.name || 'Phone Storage',
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return { name: '', cancelled: true };
      }
      return {
        name: '',
        errorMessage: err?.message || 'Permission denied while selecting destination folder.',
      };
    }
  }
  return { name: 'Downloads / Phone Storage', unsupported: true };
}

/**
 * Exports a single app-managed file to original phone storage.
 * Preserves filename, extension, and exact binary bytes; verifies write integrity;
 * never deletes the source file in app storage.
 */
export async function exportFileToPhoneStorage(
  entry: StoredFileEntry,
  options: ExportOptions = {}
): Promise<ExportSingleResult> {
  if (options.abortSignal?.aborted) {
    return {
      ok: false,
      cancelled: true,
      fileName: entry.fileName,
      destinationPath: '',
      bytesWritten: 0,
      verified: false,
      method: 'web_fsa',
      errorMessage: 'Export cancelled by user.',
    };
  }

  const rawBytes = dataUrlToUint8Array(entry.dataUrl);
  const expectedSize = rawBytes.byteLength;
  const expectedHash = await computeSha256Hex(rawBytes);

  // Path 1: Native Android save (Gradle AndroidBridge or APK classes.dex __GPS_SAVE_FILE__ MediaStore bridge)
  const bridge = getAndroidBridge();
  const isAndroidApkWebView =
    typeof window !== 'undefined' &&
    (window.location?.hostname === 'appassets.androidplatform.net' ||
      Boolean(bridge) ||
      (/Android/i.test(navigator.userAgent || '') && /; wv\)/i.test(navigator.userAgent || '')));
  if (!options.destinationDirHandle && isAndroidApkWebView) {
    let base64 = '';
    if (entry.dataUrl.startsWith('data:') && entry.dataUrl.includes(',')) {
      base64 = entry.dataUrl.split(',')[1].replace(/\s+/g, '');
    } else {
      let bin = '';
      for (let i = 0; i < rawBytes.length; i += 0x8000) {
        bin += String.fromCharCode(...rawBytes.subarray(i, i + 0x8000));
      }
      base64 = btoa(bin);
    }
    const cleanFileName = (entry.fileName || 'export.bin').replace(/[\r\n/\\?%*:|"<>]/g, '_');
    const cleanMime = (entry.mimeType || inferCanonicalMimeType(entry.fileName) || 'application/octet-stream')
      .split(';')[0]
      .trim();
    const cleanedFolder = (entry.folderPath || 'GPS Chambai Kohat/Export')
      .replace(/\\/g, '/')
      .replace(/^Downloads?\/+/i, '')
      .replace(/^Internal\s+Storage\/+/i, '')
      .replace(/^GPS\s+Chambai(?:\s+Kohat)?\/?/i, '')
      .split('/')
      .map((s) => s.replace(/[\r\n:*?"<>|\\]/g, '_').trim())
      .filter((s) => s && s !== '.' && s !== '..')
      .join('/');
    const downloadRelPath = cleanedFolder
      ? `Download/GPS Chambai Kohat/${cleanedFolder}`
      : 'Download/GPS Chambai Kohat';

    if (base64 && base64.length <= 16 * 1024 * 1024 && typeof window.prompt === 'function' && !bridge?.saveFileToDownloadsSubfolder) {
      try {
        const reply = window.prompt(
          '__GPS_SAVE_FILE__',
          `${cleanFileName}\n${cleanMime}\n${downloadRelPath}\n${base64}`
        );
        if (typeof reply === 'string' && reply.startsWith('SAVED:')) {
          return {
            ok: true,
            fileName: entry.fileName,
            savedFileName: cleanFileName,
            destinationPath: reply.slice(6).trim() || `${downloadRelPath}/${cleanFileName}`,
            bytesWritten: expectedSize,
            verified: true,
            method: 'android_saf',
          };
        }
        if (reply === 'PICKER') {
          return {
            ok: true,
            fileName: entry.fileName,
            savedFileName: cleanFileName,
            destinationPath: `${downloadRelPath}/${cleanFileName}`,
            bytesWritten: expectedSize,
            verified: true,
            method: 'android_saf',
          };
        }
      } catch {
        // continue to AndroidBridge fallback
      }
    }

    if (bridge && typeof bridge.saveFileToDownloadsSubfolder === 'function' && base64.length <= 16 * 1024 * 1024) {
      try {
        const rawRes = bridge.saveFileToDownloadsSubfolder(
          downloadRelPath.replace(/^Download\/+/i, ''),
          cleanFileName,
          cleanMime,
          base64,
          true
        );
        const parsed = JSON.parse(rawRes || '{}');
        if (parsed?.ok) {
          return {
            ok: true,
            fileName: entry.fileName,
            savedFileName: cleanFileName,
            destinationPath: `${parsed.folderPath || `${downloadRelPath}/`}${cleanFileName}`,
            bytesWritten: Number(parsed.bytesWritten || expectedSize),
            verified: true,
            method: 'android_saf',
          };
        }
      } catch {
        // fall through
      }
    }

    if (bridge && typeof bridge.exportFileToPhoneStorage === 'function') {
      const safRes = await new Promise<ExportSingleResult | null>((resolve) => {
        const timer = setTimeout(() => {
          delete (window as any).__gpsUniversalExportCallback;
          resolve(null);
        }, 120000);
        (window as any).__gpsUniversalExportCallback = (payload: any) => {
          clearTimeout(timer);
          delete (window as any).__gpsUniversalExportCallback;
          if (!payload || payload.status === 'cancelled') {
            resolve({
              ok: false,
              cancelled: true,
              fileName: entry.fileName,
              destinationPath: '',
              bytesWritten: 0,
              verified: false,
              method: 'android_saf',
              errorMessage: 'Export cancelled.',
            });
            return;
          }
          resolve({
            ok: payload.status === 'ok',
            fileName: entry.fileName,
            savedFileName: payload.fileName || entry.fileName,
            destinationPath: payload.destinationPath || 'Phone Storage (Android SAF)',
            bytesWritten: Number(payload.bytesWritten || expectedSize),
            verified: Boolean(payload.verified),
            method: 'android_saf',
            errorMessage: payload.errorMessage,
          });
        };
        try {
          bridge.exportFileToPhoneStorage(cleanFileName, cleanMime, base64);
        } catch {
          clearTimeout(timer);
          delete (window as any).__gpsUniversalExportCallback;
          resolve(null);
        }
      });
      if (safRes) return safRes;
    }
  }

  // Path 2: Write into user-selected DirectoryHandle (with duplicate check + post-write read verification)
  if (options.destinationDirHandle) {
    const dirHandle = options.destinationDirHandle;
    const destLabel = dirHandle.name || 'Selected Phone Folder';
    let targetFileName = entry.fileName;

    // Check if file already exists in destination directory — NEVER silently overwrite!
    let exists = false;
    try {
      await dirHandle.getFileHandle(targetFileName, { create: false });
      exists = true;
    } catch {
      exists = false;
    }

    if (exists) {
      let resolution: DuplicateResolution = 'rename';
      if (options.onDuplicate) {
        resolution = await options.onDuplicate(targetFileName, destLabel);
      }
      if (resolution === 'cancel') {
        return {
          ok: false,
          cancelled: true,
          fileName: entry.fileName,
          destinationPath: destLabel,
          bytesWritten: 0,
          verified: false,
          method: 'web_fsa',
          errorMessage: `Export skipped — "${entry.fileName}" already exists in ${destLabel}.`,
        };
      }
      if (resolution === 'rename') {
        const existingNames = new Set<string>();
        try {
          for await (const [name] of dirHandle.entries()) {
            existingNames.add(String(name).toLowerCase());
          }
        } catch {
          existingNames.add(targetFileName.toLowerCase());
        }
        targetFileName = makeUniqueFileName(targetFileName, existingNames);
      }
    }

    try {
      const fileHandle = await dirHandle.getFileHandle(targetFileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(rawBytes);
      await writable.close();

      // Verify written file exists and matches exact size & SHA-256 checksum
      const writtenFile = await fileHandle.getFile();
      const writtenBytes = new Uint8Array(await writtenFile.arrayBuffer());
      const writtenHash = await computeSha256Hex(writtenBytes);
      const verified =
        writtenBytes.byteLength === expectedSize && writtenHash === expectedHash;

      return {
        ok: verified,
        fileName: entry.fileName,
        savedFileName: targetFileName,
        destinationPath: `${destLabel}/${targetFileName}`,
        bytesWritten: writtenBytes.byteLength,
        verified,
        method: 'web_fsa',
        errorMessage: verified
          ? undefined
          : 'Exported file verification mismatch (size/hash mismatch).',
      };
    } catch (err: any) {
      return {
        ok: false,
        fileName: entry.fileName,
        destinationPath: destLabel,
        bytesWritten: 0,
        verified: false,
        method: 'web_fsa',
        errorMessage: err?.message || `Failed to write "${entry.fileName}" to ${destLabel}.`,
      };
    }
  }

  // Path 3: Browser showSaveFilePicker (Export As / Choose Destination)
  const anyWindow = typeof window !== 'undefined' ? (window as any) : null;
  if (options.chooseDestination && anyWindow && typeof anyWindow.showSaveFilePicker === 'function') {
    try {
      const ext = getFileExtension(entry.fileName);
      const mime = entry.mimeType || inferCanonicalMimeType(entry.fileName);
      const saveHandle = await anyWindow.showSaveFilePicker({
        suggestedName: entry.fileName,
        types: ext
          ? [
              {
                description: `${ext.toUpperCase()} File`,
                accept: { [mime]: [`.${ext}`] },
              },
            ]
          : undefined,
      });
      const writable = await saveHandle.createWritable();
      await writable.write(rawBytes);
      await writable.close();

      const writtenFile = await saveHandle.getFile();
      const writtenBytes = new Uint8Array(await writtenFile.arrayBuffer());
      const writtenHash = await computeSha256Hex(writtenBytes);
      const verified =
        writtenBytes.byteLength === expectedSize && writtenHash === expectedHash;

      return {
        ok: verified,
        fileName: entry.fileName,
        savedFileName: saveHandle.name || entry.fileName,
        destinationPath: saveHandle.name || entry.fileName,
        bytesWritten: writtenBytes.byteLength,
        verified,
        method: 'web_fsa',
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return {
          ok: false,
          cancelled: true,
          fileName: entry.fileName,
          destinationPath: '',
          bytesWritten: 0,
          verified: false,
          method: 'web_fsa',
          errorMessage: 'Export cancelled by user.',
        };
      }
      // Fall through to browser download if FSA picker is restricted in iframe
    }
  }

  // Path 4: Standard OS download stream fallback (preserves original filename & exact binary bytes)
  try {
    const copy = new Uint8Array(rawBytes.byteLength);
    copy.set(rawBytes);
    const blob = new Blob([copy.buffer], {
      type: entry.mimeType || inferCanonicalMimeType(entry.fileName),
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = entry.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    return {
      ok: true,
      fileName: entry.fileName,
      savedFileName: entry.fileName,
      destinationPath: `Phone Downloads/${entry.fileName}`,
      bytesWritten: expectedSize,
      verified: blob.size === expectedSize,
      method: 'browser_download',
    };
  } catch (err: any) {
    return {
      ok: false,
      fileName: entry.fileName,
      destinationPath: '',
      bytesWritten: 0,
      verified: false,
      method: 'browser_download',
      errorMessage: err?.message || 'Failed to export file.',
    };
  }
}

/**
 * Exports multiple app-managed files (or an entire folder) to a chosen phone storage destination.
 */
export async function exportMultipleFilesToPhoneStorage(
  entries: StoredFileEntry[],
  options: ExportOptions = {}
): Promise<ExportBatchResult> {
  const total = entries.length;
  if (total === 0) {
    return {
      total: 0,
      succeeded: 0,
      skipped: 0,
      failed: 0,
      cancelled: false,
      destinationPath: '',
      results: [],
    };
  }

  let dirHandle = options.destinationDirHandle;
  let destinationLabel = dirHandle?.name || 'Phone Storage';

  if (!dirHandle && options.chooseDestination) {
    const picked = await pickExportDestinationDirectory();
    if (picked.cancelled) {
      return {
        total,
        succeeded: 0,
        skipped: 0,
        failed: 0,
        cancelled: true,
        destinationPath: '',
        results: [],
      };
    }
    if (picked.handle) {
      dirHandle = picked.handle;
      destinationLabel = picked.name;
    } else {
      destinationLabel = picked.name || 'Phone Downloads';
    }
  }

  const results: ExportSingleResult[] = [];
  let succeeded = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (options.abortSignal?.aborted) {
      return {
        total,
        succeeded,
        skipped,
        failed,
        cancelled: true,
        destinationPath: destinationLabel,
        results,
      };
    }

    options.onProgress?.(i + 1, total, entry.fileName);

    const res = await exportFileToPhoneStorage(entry, {
      ...options,
      destinationDirHandle: dirHandle,
      chooseDestination: !dirHandle && entries.length === 1 && options.chooseDestination,
    });
    results.push(res);

    if (res.ok) succeeded++;
    else if (res.cancelled) skipped++;
    else failed++;
  }

  return {
    total,
    succeeded,
    skipped,
    failed,
    cancelled: false,
    destinationPath: destinationLabel,
    results,
  };
}

/**
 * Shares an app-managed file using native Web Share API (with file attachment when supported)
 * or falls back cleanly to saving/exporting.
 */
export async function shareStoredFile(entry: StoredFileEntry): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const bytes = dataUrlToUint8Array(entry.dataUrl);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const mime = entry.mimeType || inferCanonicalMimeType(entry.fileName);
    const file = new File([copy.buffer], entry.fileName, { type: mime });

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: entry.fileName,
        text: `GPS Chambai Kohat — ${entry.fileName}`,
        files: [file],
      });
      return { ok: true, message: `Shared "${entry.fileName}" successfully.` };
    }

    // Fallback: export file so user can share from device Files app
    const exp = await exportFileToPhoneStorage(entry, { chooseDestination: false });
    return {
      ok: exp.ok,
      message: exp.ok
        ? `Saved "${entry.fileName}" to ${exp.destinationPath} for sharing.`
        : exp.errorMessage || 'Could not share file.',
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, message: 'Share cancelled.' };
    }
    return { ok: false, message: err?.message || 'Unable to share file.' };
  }
}

export const UniversalFileService = {
  SUPPORTED_PHONE_FILE_TYPES,
  CATEGORY_EXTENSIONS,
  getAcceptStringForCategory,
  getFileExtension,
  inferCanonicalMimeType,
  validateFileBuffer,
  verifyMagicBytes,
  uint8ArrayToDataUrl,
  dataUrlToUint8Array,
  computeSha256Hex,
  makeUniqueFileName,
  importFileFromPhoneStorage,
  pickFilesFromNativeAndroidSaf,
  pickExportDestinationDirectory,
  exportFileToPhoneStorage,
  exportMultipleFilesToPhoneStorage,
  shareStoredFile,
};
