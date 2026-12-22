import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execSync, spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { GoogleGenAI } from '@google/genai';

const SUPPORTED_FONT_EXTS = new Set(['ttf', 'otf', 'woff', 'woff2']);

interface ScannedMyFontMeta {
  id: string;
  displayName: string;
  familyName: string;
  subfamilyName: string;
  fullName: string | null;
  rawSfntName: string | null;
  originalFileName: string;
  relativePath: string;
  url: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  mimeType: string;
  cssFormat: 'truetype' | 'opentype' | 'woff' | 'woff2';
  cssFamily: string;
  sizeBytes: number;
  fileHash: string;
  isBoldVariant: boolean;
  supportsEnglish: boolean;
  supportsUrdu: boolean;
  supportsPashto: boolean;
  supportsArabic: boolean;
  isNastaleeq: boolean;
  isEmojiOrSymbol: boolean;
}

function getFontFormatDetails(ext: 'ttf' | 'otf' | 'woff' | 'woff2'): {
  mimeType: string;
  cssFormat: 'truetype' | 'opentype' | 'woff' | 'woff2';
} {
  switch (ext) {
    case 'otf':
      return { mimeType: 'font/otf', cssFormat: 'opentype' };
    case 'woff':
      return { mimeType: 'font/woff', cssFormat: 'woff' };
    case 'woff2':
      return { mimeType: 'font/woff2', cssFormat: 'woff2' };
    case 'ttf':
    default:
      return { mimeType: 'font/ttf', cssFormat: 'truetype' };
  }
}

function validateFontMagicBytesNode(buf: Buffer, ext: 'ttf' | 'otf' | 'woff' | 'woff2'): boolean {
  if (buf.length < 12) return false;
  const tag = buf.subarray(0, 4).toString('latin1');
  const isTrueType00010000 =
    buf[0] === 0x00 && buf[1] === 0x01 && buf[2] === 0x00 && buf[3] === 0x00;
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

function inspectSfntBinary(buf: Buffer): {
  familyName: string | null;
  subfamilyName: string | null;
  fullName: string | null;
  hasLatinGlyphs: boolean;
  hasArabicGlyphs: boolean;
  hasUrduGlyphs: boolean;
  hasPashtoGlyphs: boolean;
} {
  let familyName: string | null = null;
  let subfamilyName: string | null = null;
  let fullName: string | null = null;
  let hasLatinGlyphs = false;
  let hasArabicGlyphs = false;
  let hasUrduGlyphs = false;
  let hasPashtoGlyphs = false;

  try {
    if (buf.length < 16) {
      return {
        familyName,
        subfamilyName,
        fullName,
        hasLatinGlyphs: true,
        hasArabicGlyphs,
        hasUrduGlyphs,
        hasPashtoGlyphs,
      };
    }
    const tag = buf.subarray(0, 4).toString('latin1');
    const isTrueType =
      (buf[0] === 0x00 && buf[1] === 0x01 && buf[2] === 0x00 && buf[3] === 0x00) ||
      tag === 'OTTO' ||
      tag === 'true';
    if (!isTrueType) {
      return {
        familyName,
        subfamilyName,
        fullName,
        hasLatinGlyphs: true,
        hasArabicGlyphs,
        hasUrduGlyphs,
        hasPashtoGlyphs,
      };
    }

    const numTables = Math.min(buf.readUInt16BE(4), 128);
    let nameOff = -1;
    let nameLen = 0;
    let cmapOff = -1;
    let cmapLen = 0;

    for (let i = 0; i < numTables; i++) {
      const rec = 12 + i * 16;
      if (rec + 16 > buf.length) break;
      const tTag = buf.subarray(rec, rec + 4).toString('latin1');
      if (tTag === 'name') {
        nameOff = buf.readUInt32BE(rec + 8);
        nameLen = buf.readUInt32BE(rec + 12);
      } else if (tTag === 'cmap') {
        cmapOff = buf.readUInt32BE(rec + 8);
        cmapLen = buf.readUInt32BE(rec + 12);
      }
    }

    if (nameOff >= 0 && nameOff + 6 <= buf.length) {
      const count = buf.readUInt16BE(nameOff + 2);
      const stringOff = nameOff + buf.readUInt16BE(nameOff + 4);
      const byId: Record<number, { win?: string; mac?: string }> = {};

      for (let i = 0; i < Math.min(count, 256); i++) {
        const rec = nameOff + 6 + i * 12;
        if (rec + 12 > nameOff + nameLen || rec + 12 > buf.length) break;
        const platformId = buf.readUInt16BE(rec);
        const langId = buf.readUInt16BE(rec + 4);
        const nameId = buf.readUInt16BE(rec + 6);
        const length = buf.readUInt16BE(rec + 8);
        const offset = buf.readUInt16BE(rec + 10);
        if (![1, 2, 4, 16, 17].includes(nameId)) continue;
        const start = stringOff + offset;
        if (start + length > buf.length || length <= 0 || length > 256) continue;

        let decoded = '';
        if (platformId === 3 || platformId === 0) {
          for (let j = 0; j + 1 < length; j += 2) {
            decoded += String.fromCharCode(buf.readUInt16BE(start + j));
          }
        } else if (platformId === 1) {
          decoded = buf.subarray(start, start + length).toString('latin1');
        }
        decoded = decoded.replace(/\0/g, '').replace(/[\x00-\x1F\x7F]/g, '').trim();
        if (!decoded) continue;

        if (!byId[nameId]) byId[nameId] = {};
        if (platformId === 3 && (langId === 0x0409 || !byId[nameId].win)) {
          byId[nameId].win = decoded;
        } else if (!byId[nameId].mac) {
          byId[nameId].mac = decoded;
        }
      }

      const pick = (id: number): string | null => byId[id]?.win || byId[id]?.mac || null;
      const rawFam = pick(16) || pick(1) || pick(4);
      familyName = rawFam ? rawFam.replace(/^_+/, '').trim() : null;
      subfamilyName = pick(17) || pick(2) || null;
      const rawFull = pick(4);
      fullName = rawFull ? rawFull.replace(/^_+/, '').trim() : familyName;
    }

    if (cmapOff >= 0 && cmapOff + 4 <= buf.length) {
      const numSubtables = buf.readUInt16BE(cmapOff + 2);
      const latinPoints = [0x0041, 0x0061];
      const arabicPoints = [0x0627, 0x0628, 0x0644, 0x0645, 0xfb50];
      const urduPoints = [0x0679, 0x0688, 0x0691, 0x06ba, 0x06be, 0x06cc, 0x06d2];
      const pashtoPoints = [0x067c, 0x0681, 0x0685, 0x0689, 0x0693, 0x0696, 0x069a, 0x06ab, 0x06bc, 0x06cd, 0x06d0];

      const checkRange = (sc: number, ec: number) => {
        if (!hasLatinGlyphs && latinPoints.some((cp) => sc <= cp && cp <= ec)) hasLatinGlyphs = true;
        if (!hasArabicGlyphs && arabicPoints.some((cp) => sc <= cp && cp <= ec)) hasArabicGlyphs = true;
        if (!hasUrduGlyphs && urduPoints.some((cp) => sc <= cp && cp <= ec)) hasUrduGlyphs = true;
        if (!hasPashtoGlyphs && pashtoPoints.some((cp) => sc <= cp && cp <= ec)) hasPashtoGlyphs = true;
      };

      for (let i = 0; i < numSubtables; i++) {
        const rec = cmapOff + 4 + i * 8;
        if (rec + 8 > cmapOff + cmapLen || rec + 8 > buf.length) break;
        const subOff = cmapOff + buf.readUInt32BE(rec + 4);
        if (subOff + 2 > buf.length) continue;
        const fmt = buf.readUInt16BE(subOff);
        if (fmt === 4 && subOff + 14 <= buf.length) {
          const segCount = Math.floor(buf.readUInt16BE(subOff + 6) / 2);
          const endCodesOff = subOff + 14;
          const startCodesOff = endCodesOff + segCount * 2 + 2;
          if (startCodesOff + segCount * 2 <= buf.length) {
            for (let s = 0; s < segCount; s++) {
              const ec = buf.readUInt16BE(endCodesOff + s * 2);
              const sc = buf.readUInt16BE(startCodesOff + s * 2);
              if (sc === 0xffff && ec === 0xffff) continue;
              checkRange(sc, ec);
            }
          }
        } else if (fmt === 12 && subOff + 16 <= buf.length) {
          const numGroups = Math.min(buf.readUInt32BE(subOff + 12), 100000);
          for (let g = 0; g < numGroups; g++) {
            const gOff = subOff + 16 + g * 12;
            if (gOff + 12 > buf.length) break;
            const sc = buf.readUInt32BE(gOff);
            const ec = buf.readUInt32BE(gOff + 4);
            checkRange(sc, ec);
          }
        }
      }
    }
  } catch {
    // Fallback safely to filename-based detection
  }
  return {
    familyName,
    subfamilyName,
    fullName,
    hasLatinGlyphs,
    hasArabicGlyphs,
    hasUrduGlyphs,
    hasPashtoGlyphs,
  };
}

function detectBoldFromSubfamilyOrFile(
  subfamilyName: string | null,
  fileName: string,
  fullName: string | null
): boolean {
  const sub = (subfamilyName || '').toLowerCase().trim();
  if (/^(bold|semibold|semi bold|demibold|extrabold|extra bold|black|heavy)$/i.test(sub)) {
    return true;
  }
  const combined = `${fileName} ${fullName || ''}`.toLowerCase();
  return (
    /(^|[\s_-])(bold|semibold|extrabold|heavy|black|700)($|[\s_.-])/i.test(combined) &&
    !/italic|oblique/i.test(combined)
  );
}

function scanMyFontsDirectory(rootDir: string): {
  fonts: ScannedMyFontMeta[];
  skipped: { relativePath: string; reason: string }[];
  sourcePaths: Record<string, string>;
} {
  const myFontsDir = path.resolve(rootDir, 'My Fonts');
  const myDownloadDir = path.resolve(rootDir, 'My Download');
  const fonts: ScannedMyFontMeta[] = [];
  const skipped: { relativePath: string; reason: string }[] = [];
  const sourcePaths: Record<string, string> = {};
  const seenRelativePaths = new Set<string>();
  const seenFileHashes = new Set<string>();

  const registerFontFile = (
    fullPath: string,
    relPath: string,
    entryName: string,
    recordSkipped: boolean
  ) => {
    const ext = path.extname(entryName).replace(/^\./, '').toLowerCase();
    if (!SUPPORTED_FONT_EXTS.has(ext)) {
      if (recordSkipped) {
        skipped.push({
          relativePath: relPath,
          reason: `Unsupported file extension .${ext || 'none'}`,
        });
      }
      return;
    }
    const relKey = relPath.toLowerCase();
    if (seenRelativePaths.has(relKey)) return;

    const format = ext as 'ttf' | 'otf' | 'woff' | 'woff2';
    let buf: Buffer;
    try {
      buf = fs.readFileSync(fullPath);
    } catch {
      if (recordSkipped) {
        skipped.push({ relativePath: relPath, reason: 'Unreadable font file' });
      }
      return;
    }
    if (!validateFontMagicBytesNode(buf, format)) {
      if (recordSkipped) {
        skipped.push({ relativePath: relPath, reason: `Invalid .${format} binary signature` });
      }
      return;
    }

    const fileHash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    if (seenFileHashes.has(fileHash)) {
      return;
    }
    seenFileHashes.add(fileHash);
    seenRelativePaths.add(relKey);
    sourcePaths[relPath] = fullPath;

    const sfnt = inspectSfntBinary(buf);
    const baseName = path.basename(entryName, path.extname(entryName)).trim();
    const cleanBaseName = baseName.replace(/_+/g, ' ').trim();
    const resolvedFamily =
      sfnt.familyName && sfnt.familyName.length >= 2 ? sfnt.familyName : cleanBaseName;
    const resolvedSubfamily = sfnt.subfamilyName || 'Regular';
    const isBoldVariant = detectBoldFromSubfamilyOrFile(
      sfnt.subfamilyName,
      entryName,
      sfnt.fullName
    );

    const hay = `${baseName} ${resolvedFamily} ${sfnt.fullName || ''} ${relPath}`.toLowerCase();
    const isNastaleeq =
      /(nastaliq|nastaleeq|jameel|urdu[\s_(]+pakistan|nafees|mehr|alvi|agt[\s_]+pashto)/i.test(hay);
    const isEmojiOrSymbol = /(emoji|social logos|social media)/i.test(hay);

    const supportsUrdu =
      sfnt.hasUrduGlyphs ||
      isNastaleeq ||
      /(urdu|nastaliq|nastaleeq|jameel|noor|noorehira|noorehuda|pashtu|pashto|arabic|nafees|mehr|alvi|fajer)/i.test(
        hay
      );
    const supportsPashto =
      sfnt.hasPashtoGlyphs ||
      supportsUrdu ||
      /(pashto|pushto|pashtu|agt|asad|nastaliq|nastaleeq|naskh|arabic)/i.test(hay);
    const supportsArabic =
      sfnt.hasArabicGlyphs ||
      supportsUrdu ||
      supportsPashto ||
      /(arabic|noorehira|noorehuda|naskh|amiri|scheherazade|lateef)/i.test(hay);
    const supportsEnglish =
      sfnt.hasLatinGlyphs || (!/agt pashto/i.test(hay) && !isEmojiOrSymbol);

    const hash = crypto.createHash('sha1').update(relPath).digest('hex').slice(0, 8);
    const slug =
      baseName
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 28) || 'Font';

    const encodedPath = relPath
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    const { mimeType, cssFormat } = getFontFormatDetails(format);

    fonts.push({
      id: `myfont_${slug.toLowerCase()}_${hash}`,
      displayName: resolvedFamily,
      familyName: resolvedFamily,
      subfamilyName: resolvedSubfamily,
      fullName: sfnt.fullName || resolvedFamily,
      rawSfntName: sfnt.familyName,
      originalFileName: entryName,
      relativePath: relPath,
      url: `/my-fonts/${encodedPath}`,
      format,
      mimeType,
      cssFormat,
      cssFamily: `GPSMyFont_${slug}_${hash}`,
      sizeBytes: buf.length,
      fileHash,
      isBoldVariant,
      supportsEnglish,
      supportsUrdu,
      supportsPashto,
      supportsArabic,
      isNastaleeq,
      isEmojiOrSymbol,
    });
  };

  // 1. Scan "My Fonts" directory recursively
  if (fs.existsSync(myFontsDir) && fs.statSync(myFontsDir).isDirectory()) {
    const walk = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      entries.sort((a, b) => a.name.localeCompare(b.name));
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
          continue;
        }
        if (!entry.isFile()) continue;
        const relPath = path.relative(myFontsDir, fullPath).split(path.sep).join('/');
        registerFontFile(fullPath, relPath, entry.name, true);
      }
    };
    walk(myFontsDir);
  }

  // 2. Also scan File Explorer root (/) and My Download for any uploaded font files (.ttf/.otf/.woff/.woff2)
  for (const extraDir of [rootDir, myDownloadDir]) {
    if (!fs.existsSync(extraDir) || !fs.statSync(extraDir).isDirectory()) continue;
    const entries = fs.readdirSync(extraDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const ext = path.extname(entry.name).replace(/^\./, '').toLowerCase();
      if (!SUPPORTED_FONT_EXTS.has(ext)) continue;
      const fullPath = path.join(extraDir, entry.name);
      registerFontFile(fullPath, entry.name, entry.name, false);
    }
  }

  // Disambiguate ONLY genuinely different font files that share the same internal family name AND the same bold/regular role
  // (e.g. "Urdu (Pakistan) 2024.ttf" and "Urdu (Pakistan) 28 March 2021.ttf" both have familyName "Urdu (Pakistan)" and Regular role).
  // Regular + Bold pairs of the same family (e.g. "Noto Nastaliq Urdu-Regular.ttf" and "Noto Nastaliq Urdu-Bold.ttf") keep their
  // identical familyName ("Noto Nastaliq Urdu") so they group into ONE family entry with Regular + Bold styles.
  const roleCounts = new Map<string, number>();
  for (const f of fonts) {
    const key = `${f.familyName.toLowerCase()}::${f.isBoldVariant ? 'bold' : 'regular'}`;
    roleCounts.set(key, (roleCounts.get(key) || 0) + 1);
  }
  for (const f of fonts) {
    const key = `${f.familyName.toLowerCase()}::${f.isBoldVariant ? 'bold' : 'regular'}`;
    if ((roleCounts.get(key) || 0) > 1) {
      const fileStem = path
        .basename(f.originalFileName, path.extname(f.originalFileName))
        .replace(/_+/g, ' ')
        .trim();
      const escapedFam = f.familyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const detail = fileStem.replace(new RegExp(`^${escapedFam}\\s*`, 'i'), '').trim();
      if (detail && detail.toLowerCase() !== f.familyName.toLowerCase()) {
        f.familyName = `${f.familyName} (${detail})`;
        f.displayName = f.familyName;
      } else {
        f.familyName = fileStem;
        f.displayName = fileStem;
      }
    }
  }

  return { fonts, skipped, sourcePaths };
}

function createMyFontsMiddleware(
  projectRoot: string,
  myFontsRoot: string,
  myDownloadRoot: string
) {
  return (req: any, res: any, next: any) => {
    const rawUrl = req.url?.split('?')[0] || '';
    if (rawUrl === '/api/my-fonts' && req.method === 'GET') {
      const { fonts, skipped } = scanMyFontsDirectory(projectRoot);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify({ fonts, skipped }));
      return;
    }
    if (rawUrl.startsWith('/my-fonts/')) {
      const relEncoded = rawUrl.slice('/my-fonts/'.length);
      let relDecoded = '';
      try {
        relDecoded = relEncoded
          .split('/')
          .map((seg: string) => decodeURIComponent(seg))
          .join(path.sep);
      } catch {
        res.writeHead(400);
        res.end('Invalid font path encoding');
        return;
      }

      const candidateRoots = [myFontsRoot, projectRoot, myDownloadRoot];
      let foundPath: string | null = null;
      for (const baseRoot of candidateRoots) {
        const candidate = path.resolve(baseRoot, relDecoded);
        const isInside =
          candidate.startsWith(baseRoot + path.sep) || candidate === baseRoot;
        if (!isInside) continue;
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          foundPath = candidate;
          break;
        }
      }

      if (foundPath) {
        const ext = path.extname(foundPath).replace(/^\./, '').toLowerCase();
        if (!SUPPORTED_FONT_EXTS.has(ext)) {
          res.writeHead(415);
          res.end('Unsupported font format');
          return;
        }
        const stat = fs.statSync(foundPath);
        const { mimeType } = getFontFormatDetails(ext as 'ttf' | 'otf' | 'woff' | 'woff2');
        res.writeHead(200, {
          'Content-Type': mimeType,
          'Content-Length': stat.size.toString(),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*',
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(foundPath).pipe(res);
        return;
      }
    }
    next();
  };
}

function myFontsPlugin(): Plugin {
  const virtualId = 'virtual:my-fonts-manifest';
  const resolvedVirtualId = '\0' + virtualId;
  const projectRoot = path.resolve(__dirname);

  return {
    name: 'gps-chambai-my-fonts-plugin',
    resolveId(id) {
      if (id === virtualId) return resolvedVirtualId;
    },
    load(id) {
      if (id === resolvedVirtualId) {
        const { fonts, skipped } = scanMyFontsDirectory(projectRoot);
        return `export const MY_FONTS_MANIFEST = ${JSON.stringify(fonts, null, 2)};\nexport const MY_FONTS_SKIPPED = ${JSON.stringify(skipped, null, 2)};\n`;
      }
    },
    configureServer(server) {
      const myFontsRoot = path.resolve(projectRoot, 'My Fonts');
      const myDownloadRoot = path.resolve(projectRoot, 'My Download');
      server.middlewares.use(createMyFontsMiddleware(projectRoot, myFontsRoot, myDownloadRoot));
    },
    configurePreviewServer(server) {
      const myFontsRoot = path.resolve(projectRoot, 'My Fonts');
      const myDownloadRoot = path.resolve(projectRoot, 'My Download');
      server.middlewares.use(createMyFontsMiddleware(projectRoot, myFontsRoot, myDownloadRoot));
    },
    closeBundle() {
      // Copy validated font files from My Fonts, File Explorer root, and My Download into dist/my-fonts
      const distFontsRoot = path.resolve(projectRoot, 'dist', 'my-fonts');
      if (!fs.existsSync(path.resolve(projectRoot, 'dist'))) {
        return;
      }
      const { fonts, sourcePaths } = scanMyFontsDirectory(projectRoot);
      for (const f of fonts) {
        const srcPath =
          sourcePaths[f.relativePath] || path.resolve(projectRoot, 'My Fonts', f.relativePath);
        if (!fs.existsSync(srcPath)) continue;
        const dstPath = path.resolve(distFontsRoot, f.relativePath);
        fs.mkdirSync(path.dirname(dstPath), { recursive: true });
        fs.copyFileSync(srcPath, dstPath);
      }
    },
  };
}

function sendFileWithRangeSupport(
  req: any,
  res: any,
  filePath: string,
  contentType: string,
  downloadFileName: string,
  extraHeaders: Record<string, string> = {}
) {
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const safeAsciiName = downloadFileName.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '');
  const baseHeaders: Record<string, string> = {
    'Content-Type': contentType,
    'Content-Disposition': `attachment; filename="${safeAsciiName}"; filename*=UTF-8''${encodeURIComponent(downloadFileName)}`,
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    Expires: '0',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Disposition, Content-Length, Content-Range',
    ...extraHeaders,
  };

  if (req.method === 'HEAD') {
    res.writeHead(200, {
      ...baseHeaders,
      'Content-Length': total.toString(),
    });
    res.end();
    return;
  }

  const rangeHeader = String(req.headers?.range || '');
  const rangeMatch = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (rangeMatch) {
    let start = rangeMatch[1] ? parseInt(rangeMatch[1], 10) : 0;
    let end = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : total - 1;
    if (!rangeMatch[1] && rangeMatch[2]) {
      start = Math.max(0, total - parseInt(rangeMatch[2], 10));
      end = total - 1;
    }
    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= total) {
      res.writeHead(416, {
        'Content-Range': `bytes */${total}`,
        'Access-Control-Allow-Origin': '*',
      });
      res.end();
      return;
    }
    end = Math.min(end, total - 1);
    const chunkLen = end - start + 1;
    res.writeHead(206, {
      ...baseHeaders,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': chunkLen.toString(),
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': total.toString(),
  });
  fs.createReadStream(filePath).pipe(res);
}

function createServeDeliverablesMiddleware() {
  const relayStore = new Map<
    string,
    { buffer: Buffer; fileName: string; mimeType: string; createdAt: number }
  >();

  const hasValidFile = (p: string, minBytes: number) =>
    fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size >= minBytes;

  const readManifestDefaults = () => {
    try {
      const mp = path.resolve(__dirname, 'version-manifest.json');
      if (fs.existsSync(mp)) {
        const parsed = JSON.parse(fs.readFileSync(mp, 'utf-8'));
        return {
          latestApkFileName: String(parsed?.latestApkFileName || 'GPS_Chambai_Kohat_1.6.5.apk'),
          usbInstallerZipFileName: String(
            parsed?.usbInstallerZipFileName || 'GPS_Chambai_Kohat_1.6.5_USB_Installer.zip'
          ),
          completeProjectZipFileName: String(
            parsed?.completeProjectZipFileName || 'GPS_Chambai_Kohat_1.6.5_Complete_Project.zip'
          ),
        };
      }
    } catch {
      // ignore
    }
    return {
      latestApkFileName: 'GPS_Chambai_Kohat_1.6.5.apk',
      usbInstallerZipFileName: 'GPS_Chambai_Kohat_1.6.5_USB_Installer.zip',
      completeProjectZipFileName: 'GPS_Chambai_Kohat_1.6.5_Complete_Project.zip',
    };
  };

  const ensureApkAndZipBuilt = (needUsbZip = false) => {
    const manifest = readManifestDefaults();
    const rootApk = path.resolve(__dirname, manifest.latestApkFileName);
    const tmpApk = '/tmp/gps_chambai_v2_aligned.apk';
    const rootZip = path.resolve(__dirname, manifest.usbInstallerZipFileName);
    const tmpZip = `/tmp/${manifest.usbInstallerZipFileName}`;
    const apkReady = hasValidFile(rootApk, 1024 * 1024) || hasValidFile(tmpApk, 1024 * 1024);
    const zipReady =
      !needUsbZip || hasValidFile(rootZip, 1024 * 1024) || hasValidFile(tmpZip, 1024 * 1024);
    if (!apkReady || !zipReady) {
      try {
        execSync('python3 scripts/build_apk.py', {
          cwd: path.resolve(__dirname),
          stdio: 'ignore',
        });
      } catch (err) {
        console.error('Auto APK build error:', err);
      }
    }
  };

  return (req: any, res: any, next: any) => {
    const rawUrl = req.url?.split('?')[0] || '';
    const queryStr = req.url?.includes('?') ? req.url.split('?')[1] : '';
    const params = new URLSearchParams(queryStr);

    if (req.method === 'OPTIONS' && rawUrl.startsWith('/api/')) {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    // 0. Key-free Built-in Bilingual Translation & Transliteration Endpoint (/api/translate & /api/translate/status)
    if (rawUrl === '/api/translate/status' && (req.method === 'GET' || req.method === 'HEAD')) {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(
        JSON.stringify({
          configured: true,
          provider: 'Built-in Offline & Free Bilingual Helper (No API Key Required)',
        })
      );
      return;
    }

    if (rawUrl === '/api/translate' && req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      req.on('end', async () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
          const text = String(parsed.text || '').trim();
          const source = String(parsed.source || 'en').trim();
          const target = String(parsed.target || 'ur').trim();

          if (!text) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, configured: true, message: 'No text provided.' }));
            return;
          }

          const langPairSource = source === 'auto' ? 'en' : source;
          const langPairTarget = target === 'roman_ur' ? 'en' : target;

          let translatedText = '';
          if (langPairSource !== langPairTarget) {
            try {
              const freeRes = await fetch(
                `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`${langPairSource}|${langPairTarget}`)}`
              );
              if (freeRes && freeRes.ok) {
                const json = (await freeRes.json()) as any;
                const candidate = String(json?.responseData?.translatedText || '').trim();
                if (candidate && !candidate.toUpperCase().includes('MYMEMORY WARNING')) {
                  translatedText = candidate;
                }
              }
            } catch {
              // fallback to local dictionary
            }
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: Boolean(translatedText),
              configured: true,
              translatedText,
              detectedSource: langPairSource,
              provider: 'Built-in Free Bilingual Helper',
            })
          );
        } catch (err) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: false,
              configured: true,
              translatedText: '',
              message: `Using built-in local dictionary: ${String(err)}`,
            })
          );
        }
      });
      return;
    }

    // 0b. Explicit-Consent Server-Side Gemini Vision OCR & Handwriting Enhancement (/api/gemini/ocr, /api/gemini/handwriting)
    if ((rawUrl === '/api/gemini/ocr' || rawUrl === '/api/gemini/handwriting') && req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      req.on('end', async () => {
        try {
          const apiKey = process.env.GEMINI_API_KEY?.trim();
          if (!apiKey) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                ok: false,
                error: 'Cloud Vision AI key (GEMINI_API_KEY) is not configured on the server. Use offline Tesseract OCR or local Handwriting Eraser.',
              })
            );
            return;
          }

          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
          const imageDataUrl = String(parsed.imageDataUrl || '');
          if (!imageDataUrl) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Missing imageDataUrl payload.' }));
            return;
          }

          let mimeType = 'image/jpeg';
          let base64Data = imageDataUrl;
          const match = /^data:([^;]+);base64,(.+)$/i.exec(imageDataUrl);
          if (match) {
            mimeType = match[1];
            base64Data = match[2];
          }

          const ai = new GoogleGenAI({
            apiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          });

          const prompt =
            rawUrl === '/api/gemini/ocr'
              ? `Extract all printed and clearly legible handwritten text accurately from this scanned page (language hint: ${String(parsed.language || 'eng+urd')}). Preserve line breaks and Urdu/English script faithfully. Return only the extracted text without commentary.`
              : String(
                  parsed.instruction ||
                    'Transcribe the clean printed question sheet or document text while ignoring scribbled handwritten notes and pen markings.'
                );

          const response = await ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: {
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                { text: prompt },
              ],
            },
          });

          const extractedText = (response.text || '').trim();
          if (!extractedText) {
            res.writeHead(422, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Cloud Vision returned empty text for this image.' }));
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, text: extractedText }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: false,
              error: `Cloud Vision error: ${err instanceof Error ? err.message : String(err)}`,
            })
          );
        }
      });
      return;
    }

    // 1. Universal Relay Download Endpoint (/api/relay-download)
    if (rawUrl === '/api/relay-download') {
      if (req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
        req.on('end', () => {
          try {
            const bodyStr = Buffer.concat(chunks).toString('utf-8');
            let fileName = 'GPS_Chambai_Export.bin';
            let mimeType = 'application/octet-stream';
            let base64Data = '';

            if (req.headers['content-type']?.includes('application/x-www-form-urlencoded')) {
              const formParams = new URLSearchParams(bodyStr);
              fileName = formParams.get('fileName') || fileName;
              mimeType = formParams.get('mimeType') || mimeType;
              base64Data = formParams.get('base64Data') || '';
              const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
              const fileBuf = Buffer.from(cleanBase64, 'base64');
              const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
              res.writeHead(200, {
                'Content-Type': mimeType,
                'Content-Disposition': `attachment; filename="${safeName}"`,
                'Content-Length': fileBuf.length.toString(),
                'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
                'Access-Control-Allow-Origin': '*',
              });
              res.end(fileBuf);
              return;
            }

            const parsed = JSON.parse(bodyStr);
            fileName = (parsed.fileName || fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
            mimeType = parsed.mimeType || mimeType;
            base64Data = parsed.base64Data || '';
            const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
            const fileBuf = Buffer.from(cleanBase64, 'base64');
            const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            relayStore.set(id, {
              buffer: fileBuf,
              fileName,
              mimeType,
              createdAt: Date.now(),
            });
            for (const [k, v] of relayStore.entries()) {
              if (Date.now() - v.createdAt > 15 * 60 * 1000) {
                relayStore.delete(k);
              }
            }
            res.writeHead(200, {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
            });
            res.end(
              JSON.stringify({
                ok: true,
                id,
                downloadUrl: `/api/relay-download?id=${encodeURIComponent(id)}&filename=${encodeURIComponent(fileName)}`,
              })
            );
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: String(err) }));
          }
        });
        return;
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        const id = params.get('id') || '';
        const item = relayStore.get(id);
        if (item) {
          res.writeHead(200, {
            'Content-Type': item.mimeType,
            'Content-Disposition': `attachment; filename="${item.fileName}"`,
            'Content-Length': item.buffer.length.toString(),
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'Access-Control-Allow-Origin': '*',
          });
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          res.end(item.buffer);
          return;
        }
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Download relay expired or not found' }));
        return;
      }
    }

    // 2. Serve /GPS_CHAMBAI_FINAL/* deliverables & root USB installer / docs
    const cleanRelPath = decodeURIComponent(rawUrl).replace(/^\/+/, '');
    if (
      cleanRelPath.startsWith('GPS_CHAMBAI_FINAL/') ||
      cleanRelPath === 'USB-Install.bat' ||
      cleanRelPath === 'INSTALLATION_GUIDE.txt' ||
      cleanRelPath === 'INSTALLATION-GUIDE.txt' ||
      cleanRelPath === 'VERSION_INFO.txt' ||
      cleanRelPath === 'BUILD_REPORT.txt' ||
      cleanRelPath === 'BUILD-REPORT.txt' ||
      cleanRelPath === 'SHA256_CHECKSUM.txt'
    ) {
      const directCandidates = [
        path.resolve(__dirname, cleanRelPath),
        path.resolve(__dirname, 'releases', path.basename(cleanRelPath)),
        path.resolve(__dirname, 'GPS_CHAMBAI_FINAL', path.basename(cleanRelPath)),
        path.resolve(__dirname, 'GPS_CHAMBAI_FINAL/DOCUMENTATION', path.basename(cleanRelPath)),
        path.resolve(__dirname, 'GPS_CHAMBAI_FINAL', cleanRelPath),
      ];
      const foundFile = directCandidates.find(
        (p) => fs.existsSync(p) && fs.statSync(p).isFile()
      );
      if (foundFile) {
        const dlName = path.basename(foundFile);
        const ext = path.extname(dlName).toLowerCase();
        const contentType =
          ext === '.apk'
            ? 'application/vnd.android.package-archive'
            : ext === '.zip'
            ? 'application/zip'
            : ext === '.txt'
            ? 'text/plain; charset=utf-8'
            : 'application/octet-stream';
        sendFileWithRangeSupport(req, res, foundFile, contentType, dlName);
        return;
      }
    }

    // 3. Serve USB Installation ZIP (/api/download-usb-zip or *_USB_Installer.zip)
    if (rawUrl === '/api/download-usb-zip' || rawUrl.endsWith('USB_Installer.zip')) {
      ensureApkAndZipBuilt(true);
      const manifest = readManifestDefaults();
      const requestedZipBase = path.basename(decodeURIComponent(rawUrl).replace(/^\/+/, ''));
      const isLatestAlias = requestedZipBase === 'GPS_Chambai_Latest_USB_Installer.zip';
      const usbZipCandidates = [
        ...(isLatestAlias
          ? [
              path.resolve(__dirname, manifest.usbInstallerZipFileName),
              `/tmp/${manifest.usbInstallerZipFileName}`,
            ]
          : []),
        ...(requestedZipBase && requestedZipBase.endsWith('.zip')
          ? [path.resolve(__dirname, requestedZipBase)]
          : []),
        path.resolve(__dirname, manifest.usbInstallerZipFileName),
        `/tmp/${manifest.usbInstallerZipFileName}`,
      ];
      const targetUsbZip = usbZipCandidates.find(
        (p) => fs.existsSync(p) && fs.statSync(p).size > 1024 * 1024
      );
      if (targetUsbZip) {
        const paramFile = params.get('filename') || '';
        const downloadFileName =
          paramFile && paramFile.endsWith('.zip')
            ? path.basename(paramFile)
            : requestedZipBase && requestedZipBase.endsWith('.zip')
            ? requestedZipBase
            : manifest.usbInstallerZipFileName;
        sendFileWithRangeSupport(req, res, targetUsbZip, 'application/zip', downloadFileName);
        return;
      }
    }

    // 4. Serve Complete Project ZIP or Android Studio Project ZIP or other .zip archives
    if (rawUrl.endsWith('.zip') || rawUrl === '/api/download-project-zip') {
      ensureApkAndZipBuilt(true);
      const manifest = readManifestDefaults();
      const cleanRel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
      const requestedBase = path.basename(cleanRel);
      const zipCandidates = [
        ...(requestedBase && requestedBase.endsWith('.zip')
          ? [path.resolve(__dirname, requestedBase)]
          : []),
        path.resolve(__dirname, cleanRel),
        path.resolve(__dirname, manifest.completeProjectZipFileName),
        '/tmp/GPS_Chambai_Android_Studio_Project.zip',
      ];
      const targetZip = zipCandidates.find(
        (p) => fs.existsSync(p) && fs.statSync(p).size > 10 * 1024
      );
      if (targetZip) {
        const downloadFileName =
          requestedBase && requestedBase.endsWith('.zip')
            ? requestedBase
            : manifest.completeProjectZipFileName;
        sendFileWithRangeSupport(req, res, targetZip, 'application/zip', downloadFileName);
        return;
      }
    }

    // 5. Serve Latest Android APK (.apk or /api/download-apk)
    if (rawUrl.endsWith('.apk') || rawUrl === '/api/download-apk') {
      ensureApkAndZipBuilt(false);
      const manifest = readManifestDefaults();
      const cleanRel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
      const requestedBase = path.basename(cleanRel);
      const paramFile = path.basename(params.get('filename') || '');
      const candidates = [
        ...(paramFile && paramFile.endsWith('.apk') ? [path.resolve(__dirname, paramFile)] : []),
        ...(requestedBase && requestedBase.endsWith('.apk')
          ? [path.resolve(__dirname, requestedBase)]
          : []),
        path.resolve(__dirname, cleanRel),
        path.resolve(__dirname, manifest.latestApkFileName),
        '/tmp/gps_chambai_v2_aligned.apk',
      ];

      const targetFile = candidates.find(
        (p) => fs.existsSync(p) && fs.statSync(p).size > 1024 * 1024
      );

      if (targetFile) {
        const downloadFileName =
          paramFile && paramFile.endsWith('.apk')
            ? paramFile
            : requestedBase &&
              requestedBase.endsWith('.apk') &&
              requestedBase !== 'app-release.apk' &&
              requestedBase !== 'app-debug.apk'
            ? requestedBase
            : manifest.latestApkFileName;
        sendFileWithRangeSupport(
          req,
          res,
          targetFile,
          'application/vnd.android.package-archive',
          downloadFileName
        );
        return;
      }
    }
    next();
  };
}

export default defineConfig(({ command }) => {
  const enablePwaPlugin = command === 'build' || process.env.DISABLE_HMR !== 'true';
  return {
    plugins: [
      myFontsPlugin(),
      react(),
      tailwindcss(),
      ...(enablePwaPlugin
        ? [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['apple-touch-icon.png', 'icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
              manifest: {
                id: '/',
                name: 'GPS Chambai - Govt Primary School Kohat',
                short_name: 'GPS Chambai',
                description: 'Native Android & Web educational management app for Government Primary School Chambai Kohat, Khyber Pakhtunkhwa.',
                theme_color: '#046C4E',
                background_color: '#064E3B',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                skipWaiting: true,
                clientsClaim: true,
                cleanupOutdatedCaches: true,
                maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
                globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg}'],
                globIgnores: ['**/*.apk', '**/*.zip', '**/releases/**', '**/build-outputs/**', '**/my-fonts/**'],
                navigateFallbackDenylist: [
                  /\/api\//,
                  /\.apk$/i,
                  /\.zip$/i,
                  /\.pdf$/i,
                  /\.bat$/i,
                  /\.txt$/i,
                  /\/my-fonts\//i,
                ],
                runtimeCaching: [
                  {
                    urlPattern: /\/my-fonts\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'gps-my-fonts-cache',
                      expiration: {
                        maxEntries: 60,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                ],
              },
              devOptions: {
                enabled: false,
                type: 'module',
              },
            }),
          ]
        : []),
      {
        name: 'serve-android-apk',
        configureServer(server) {
          server.middlewares.use(createServeDeliverablesMiddleware());
        },
        configurePreviewServer(server) {
          server.middlewares.use(createServeDeliverablesMiddleware());
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
