import JSZip from 'jszip';

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export interface ParsedDocxBlock {
  type: 'heading' | 'paragraph' | 'table';
  text?: string;
  rows?: string[][];
}

export interface ParsedDocxResult {
  blocks: ParsedDocxBlock[];
  plainText: string;
}

export interface LegacyDocExtractResult {
  format: 'rtf' | 'html' | 'text' | 'ole2_extracted' | 'binary_unsupported';
  text: string;
  html?: string;
  note?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

/**
 * Parses CSV / TSV text respecting RFC-4180 quotes and UTF-8 / Urdu characters.
 */
export function parseCsvToRows(rawText: string): string[][] {
  const clean = (rawText || '').replace(/^\uFEFF/, '');
  if (!clean.trim()) return [];

  // Detect delimiter (comma vs semicolon vs tab) from first line
  const firstLine = clean.split(/\r?\n/)[0] || '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delim = tabCount > commaCount && tabCount >= semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Parses RTF content cleanly into readable plain text, preserving Unicode \uN escapes and line breaks.
 */
export function parseRtfToPlainText(rtfRaw: string): string {
  const input = rtfRaw || '';
  if (!input.trimStart().startsWith('{')) return input;

  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
    'headerl',
    'headerr',
    'headerf',
    'footerl',
    'footerr',
    'footerf',
    'footnote',
    'xe',
    'tc',
    'rxe',
    'bkmkstart',
    'bkmkend',
  ]);

  let out = '';
  const stack: Array<{ uc: number; skip: boolean }> = [];
  let uc = 1;
  let skip = false;
  let skipChars = 0;

  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === '{') {
      stack.push({ uc, skip });
      i++;
      continue;
    }
    if (ch === '}') {
      const prev = stack.pop();
      if (prev) {
        uc = prev.uc;
        skip = prev.skip;
      }
      i++;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      i++;
      continue;
    }
    if (ch === '\\') {
      i++;
      if (i >= input.length) break;
      const next = input[i];
      if (next === '\\' || next === '{' || next === '}') {
        if (!skip) out += next;
        i++;
        continue;
      }
      if (next === '*') {
        skip = true;
        i++;
        continue;
      }
      if (next === "'" && i + 2 < input.length) {
        const hex = input.slice(i + 1, i + 3);
        const code = parseInt(hex, 16);
        if (!skip && skipChars === 0 && Number.isFinite(code)) {
          out += String.fromCharCode(code);
        }
        if (skipChars > 0) skipChars--;
        i += 3;
        continue;
      }
      if (next === '~') {
        if (!skip) out += ' ';
        i++;
        continue;
      }
      if (next === '\r' || next === '\n') {
        if (!skip) out += '\n';
        i++;
        continue;
      }

      // Control word
      const match = /^([a-zA-Z]+)(-?\d+)? ?/.exec(input.slice(i));
      if (match) {
        const word = match[1];
        const param = match[2] !== undefined ? Number(match[2]) : undefined;
        i += match[0].length;

        if (skipDestinations.has(word)) {
          skip = true;
        } else if (word === 'uc' && param !== undefined) {
          uc = Math.max(0, param);
        } else if (word === 'u' && param !== undefined) {
          const cp = param < 0 ? param + 65536 : param;
          if (!skip) out += String.fromCharCode(cp);
          skipChars = uc;
        } else if (!skip) {
          if (word === 'par' || word === 'line') out += '\n';
          else if (word === 'tab') out += '\t';
          else if (word === 'emdash') out += '—';
          else if (word === 'endash') out += '–';
        }
        continue;
      }
      i++;
      continue;
    }

    if (skipChars > 0) {
      skipChars--;
      i++;
      continue;
    }
    if (!skip) {
      out += ch;
    }
    i++;
  }

  return out.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Extracts text paragraphs and tables cleanly from OOXML .docx binary via JSZip.
 */
export async function parseDocxBytes(bytes: Uint8Array): Promise<ParsedDocxResult> {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Missing word/document.xml inside DOCX archive.');
  }
  const xml = await docFile.async('string');

  const blocks: ParsedDocxBlock[] = [];
  const bodyMatch = /<w:body[^>]*>([\s\S]*)<\/w:body>/i.exec(xml);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  const extractRunsText = (fragment: string): string => {
    const withBreaks = fragment
      .replace(/<w:tab[^>]*\/>/gi, '\t')
      .replace(/<w:br[^>]*\/>/gi, '\n')
      .replace(/<w:cr[^>]*\/>/gi, '\n');
    const parts: string[] = [];
    const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/gi;
    let m: RegExpExecArray | null;
    while ((m = tRegex.exec(withBreaks)) !== null) {
      parts.push(decodeXmlEntities(m[1]));
    }
    // Preserve newline tags inside runs if no <w:t> wrapped them directly
    if (parts.length === 0) {
      return decodeXmlEntities(withBreaks.replace(/<[^>]+>/g, '')).trim();
    }
    return parts.join('');
  };

  // Walk top-level <w:p> and <w:tbl> blocks in order inside <w:body>
  const topTokenRegex = /(<w:tbl(?:\s[^>]*)?>[\s\S]*?<\/w:tbl>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>)/gi;
  let token: RegExpExecArray | null;
  while ((token = topTokenRegex.exec(bodyXml)) !== null) {
    const chunk = token[1];
    if (chunk.startsWith('<w:tbl')) {
      const tableRows: string[][] = [];
      const trRegex = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/gi;
      let trMatch: RegExpExecArray | null;
      while ((trMatch = trRegex.exec(chunk)) !== null) {
        const rowCells: string[] = [];
        const tcRegex = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/gi;
        let tcMatch: RegExpExecArray | null;
        while ((tcMatch = tcRegex.exec(trMatch[1])) !== null) {
          const cellParagraphs: string[] = [];
          const pInCellRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/gi;
          let pCell: RegExpExecArray | null;
          while ((pCell = pInCellRegex.exec(tcMatch[1])) !== null) {
            const txt = extractRunsText(pCell[1]);
            if (txt) cellParagraphs.push(txt);
          }
          rowCells.push(cellParagraphs.join('\n'));
        }
        if (rowCells.length > 0) tableRows.push(rowCells);
      }
      if (tableRows.length > 0) {
        blocks.push({ type: 'table', rows: tableRows });
      }
    } else {
      const pStyleMatch = /<w:pStyle\s+w:val="([^"]+)"/i.exec(chunk);
      const isHeading = Boolean(pStyleMatch && /heading|title/i.test(pStyleMatch[1]));
      const text = extractRunsText(chunk).trim();
      if (text) {
        blocks.push({ type: isHeading ? 'heading' : 'paragraph', text });
      }
    }
  }

  const plainText = blocks
    .map((b) =>
      b.type === 'table'
        ? (b.rows || []).map((r) => r.join(' | ')).join('\n')
        : b.text || ''
    )
    .filter(Boolean)
    .join('\n\n');

  return { blocks, plainText };
}

/**
 * Parses multi-sheet .xlsx OOXML workbooks offline via JSZip.
 */
export async function parseXlsxBytes(bytes: Uint8Array): Promise<ParsedSheet[]> {
  const zip = await JSZip.loadAsync(bytes);

  // 1. Read shared strings table if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('string');
    const siRegex = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/gi;
    let m: RegExpExecArray | null;
    while ((m = siRegex.exec(ssXml)) !== null) {
      const tRegex = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/gi;
      let tMatch: RegExpExecArray | null;
      let combined = '';
      while ((tMatch = tRegex.exec(m[1])) !== null) {
        combined += decodeXmlEntities(tMatch[1]);
      }
      sharedStrings.push(combined);
    }
  }

  // 2. Map sheet names -> worksheet XML file paths
  const relMap = new Map<string, string>();
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('string');
    const relRegex = /<Relationship\s+[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/gi;
    let rm: RegExpExecArray | null;
    while ((rm = relRegex.exec(relsXml)) !== null) {
      const target = rm[2].replace(/^\/+/, '');
      relMap.set(rm[1], target.startsWith('xl/') ? target : `xl/${target}`);
    }
  }

  const sheetsMeta: Array<{ name: string; path: string }> = [];
  const wbFile = zip.file('xl/workbook.xml');
  if (wbFile) {
    const wbXml = await wbFile.async('string');
    const sheetRegex = /<sheet\s+[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/gi;
    let sm: RegExpExecArray | null;
    while ((sm = sheetRegex.exec(wbXml)) !== null) {
      const path = relMap.get(sm[2]);
      if (path && zip.file(path)) {
        sheetsMeta.push({ name: decodeXmlEntities(sm[1]), path });
      }
    }
  }

  // Fallback discovery if workbook.xml attr order differs
  if (sheetsMeta.length === 0) {
    const worksheetPaths = Object.keys(zip.files)
      .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    worksheetPaths.forEach((p, idx) => {
      sheetsMeta.push({ name: `Sheet ${idx + 1}`, path: p });
    });
  }

  const parsedSheets: ParsedSheet[] = [];

  for (const meta of sheetsMeta) {
    const sf = zip.file(meta.path);
    if (!sf) continue;
    const sheetXml = await sf.async('string');
    const rows: string[][] = [];
    let maxCols = 0;

    const rowRegex = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
      const cellsMap = new Map<number, string>();
      let seqCol = 0;
      const cellRegex = /<c\s*([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
        const attrs = cellMatch[1] || '';
        const inner = cellMatch[2] || '';
        const refMatch = /\br="([A-Z]+\d+)"/i.exec(attrs);
        const typeMatch = /\bt="([^"]+)"/i.exec(attrs);
        const colIdx = refMatch ? colRefToIndex(refMatch[1]) : seqCol;
        seqCol = colIdx + 1;
        if (colIdx + 1 > maxCols) maxCols = colIdx + 1;

        const cellType = (typeMatch?.[1] || '').toLowerCase();
        let val = '';
        if (cellType === 'inlineStr'.toLowerCase()) {
          const isMatch = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/i.exec(inner);
          val = isMatch ? decodeXmlEntities(isMatch[1]) : '';
        } else {
          const vMatch = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/i.exec(inner);
          const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
          if (cellType === 's') {
            const ssIdx = Number(rawV);
            val = Number.isInteger(ssIdx) && ssIdx >= 0 && ssIdx < sharedStrings.length ? sharedStrings[ssIdx] : rawV;
          } else if (cellType === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else {
            val = rawV;
          }
        }
        cellsMap.set(colIdx, val);
      }

      if (cellsMap.size > 0) {
        const maxKeyPlusOne = Math.max(...cellsMap.keys()) + 1;
        const rowArr = new Array(Math.max(maxCols, maxKeyPlusOne)).fill('');
        cellsMap.forEach((v, idx) => {
          rowArr[idx] = v;
        });
        rows.push(rowArr);
      }
    }

    // Pad all rows cleanly to uniform column width
    const uniformRows = rows.map((r) => {
      if (r.length >= maxCols) return r;
      return [...r, ...new Array(maxCols - r.length).fill('')];
    });
    parsedSheets.push({ name: meta.name, rows: uniformRows });
  }

  return parsedSheets;
}

/**
 * Inspects legacy .doc files: handles RTF/HTML/Word-HTML/UTF-8 text exports directly,
 * and attempts safe UTF-16LE/ASCII text extraction from binary OLE2 .doc or falls back honestly.
 */
export function parseLegacyDocBytes(bytes: Uint8Array): LegacyDocExtractResult {
  if (!bytes || bytes.length === 0) {
    return { format: 'binary_unsupported', text: '', note: 'Empty document.' };
  }

  const headUtf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 2048)));
  const trimmedHead = headUtf8.trimStart();

  if (trimmedHead.startsWith('{\\rtf')) {
    const fullText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    return { format: 'rtf', text: parseRtfToPlainText(fullText) };
  }

  if (trimmedHead.startsWith('<html') || trimmedHead.startsWith('<!DOCTYPE') || trimmedHead.includes('xmlns:w=')) {
    const fullHtml = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const bodyMatch = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(fullHtml);
    const textOnly = decodeXmlEntities((bodyMatch ? bodyMatch[1] : fullHtml).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' '))
      .replace(/\s+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    return { format: 'html', text: textOnly, html: bodyMatch ? bodyMatch[1] : fullHtml };
  }

  // Binary OLE2 header D0 CF 11 E0
  const isOle2 =
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0;

  if (!isOle2) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\u0000/g, '').trim();
    if (text.length > 0) return { format: 'text', text };
  }

  // Best-effort readable Unicode/ASCII run scan inside binary OLE2 .doc
  const segments: string[] = [];
  let asciiBuf = '';
  for (let i = 0; i < Math.min(bytes.length, 400000); i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) {
      asciiBuf += String.fromCharCode(b);
    } else {
      if (asciiBuf.trim().length >= 16 && !/^Root Entry|^WordDocument|^Microsoft|^Times New Roman|^Calibri/i.test(asciiBuf.trim())) {
        segments.push(asciiBuf.trim());
      }
      asciiBuf = '';
    }
  }
  if (asciiBuf.trim().length >= 16) segments.push(asciiBuf.trim());

  const cleanCombined = Array.from(new Set(segments))
    .filter((s) => /[a-zA-Z0-9]{3,}/.test(s))
    .join('\n\n')
    .trim();

  if (cleanCombined.length >= 24) {
    return {
      format: 'ole2_extracted',
      text: cleanCombined,
      note: 'Extracted readable text from legacy binary Word (.doc). Complex binary formatting requires converting to .docx or .pdf.',
    };
  }

  return {
    format: 'binary_unsupported',
    text: '',
    note: 'Legacy binary .doc layout cannot be natively rendered offline without external libraries. Use Download / Open Externally or convert to .docx / .pdf.',
  };
}
