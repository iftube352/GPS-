import JSZip from 'jszip';
import {
  exportVisualHtmlToJpg,
  exportVisualHtmlToPdf,
  saveFileToGpsChambaiFolderAsync,
  SaveFileResult,
} from './printAndFileService';

export interface OfficeExportColumn {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  widthChars?: number;
}

export interface OfficeExportCellStyle {
  bgHex?: string; // e.g. '#00B050'
  textHex?: string; // e.g. '#FFFFFF' or '#0F172A'
  bold?: boolean;
}

export interface OfficeExportRow {
  cells: (string | number)[];
  cellStyles?: Record<number, OfficeExportCellStyle>;
  isTotalRow?: boolean;
}

export interface OfficeA4TablePayload {
  title: string;
  subtitle?: string;
  metaLines?: string[];
  columns: OfficeExportColumn[];
  rows: OfficeExportRow[];
  footerNote?: string;
  orientation?: 'portrait' | 'landscape';
  fileNameBase: string;
  subFolder?: string;
  moduleName?: string;
  overwrite?: boolean;
}

export interface OfficeXlsxSheetInput {
  sheetName: string;
  title: string;
  subtitle?: string;
  metaLines?: string[];
  columns: OfficeExportColumn[];
  rows: OfficeExportRow[];
  footerNote?: string;
  orientation?: 'portrait' | 'landscape';
}

export interface OfficeDocxPageInput {
  title: string;
  subtitle?: string;
  metaPairs?: Array<{ label: string; value: string }>;
  columns: OfficeExportColumn[];
  rows: OfficeExportRow[];
  summaryLines?: string[];
  footerLeft?: string;
  footerRight?: string;
}

function escapeXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanHex(hex?: string, fallback = 'FFFFFF'): string {
  if (!hex) return fallback;
  const cleaned = hex.replace('#', '').trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(cleaned) ? cleaned : fallback;
}

function toExcelColName(colIdx: number): string {
  let n = colIdx + 1;
  let name = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/**
 * Generates a real Office Open XML (.xlsx) workbook on A4 page layout
 * preserving exact class cell fill colors, borders, bold totals, and column widths.
 */
export async function exportTableToRealXlsx(
  payload: OfficeA4TablePayload
): Promise<SaveFileResult> {
  const zip = new JSZip();
  const isLandscape = (payload.orientation || 'landscape') === 'landscape';
  const totalCols = Math.max(1, payload.columns.length);
  const lastColLetter = toExcelColName(totalCols - 1);

  // Build dynamic fill/font/xf registry so custom class colors render faithfully in Excel/Sheets
  const fillHexList: string[] = ['none', 'gray125']; // 0, 1 reserved by OOXML spec
  const fillIndexByHex = new Map<string, number>();
  const ensureFill = (hex: string): number => {
    const norm = cleanHex(hex);
    if (fillIndexByHex.has(norm)) return fillIndexByHex.get(norm)!;
    const idx = fillHexList.length;
    fillHexList.push(norm);
    fillIndexByHex.set(norm, idx);
    return idx;
  };

  // Pre-register standard header, zebra, total, and class colors
  const headerFillIdx = ensureFill('065F46');
  const titleFillIdx = ensureFill('ECFDF5');
  const totalFillIdx = ensureFill('FEF3C7');
  const zebraFillIdx = ensureFill('F8FAFC');

  // Font definitions:
  // 0: default dark
  // 1: bold white (headers / dark colored class cells)
  // 2: bold dark (titles / totals / amber #FFC000 class cell)
  // 3: title 14pt bold emerald
  const cellXfs: string[] = [
    // 0: default left border
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    // 1: centered default
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    // 2: title row
    `<xf numFmtId="0" fontId="3" fillId="${titleFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    // 3: table header row
    `<xf numFmtId="0" fontId="1" fillId="${headerFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    // 4: total row bold center
    `<xf numFmtId="0" fontId="2" fillId="${totalFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    // 5: zebra left
    `<xf numFmtId="0" fontId="0" fillId="${zebraFillIdx}" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    // 6: zebra center
    `<xf numFmtId="0" fontId="0" fillId="${zebraFillIdx}" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    // 7: total row bold left
    `<xf numFmtId="0" fontId="2" fillId="${totalFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
  ];

  const customStyleCache = new Map<string, number>();
  const getCellStyleId = (
    colIdx: number,
    style?: OfficeExportCellStyle,
    isTotal?: boolean,
    isZebra?: boolean
  ): number => {
    const align = payload.columns[colIdx]?.align || 'center';
    if (style?.bgHex) {
      const bg = cleanHex(style.bgHex);
      const darkText = cleanHex(style.textHex, 'FFFFFF') !== 'FFFFFF';
      const key = `${bg}_${darkText ? 'D' : 'W'}_${align}`;
      if (customStyleCache.has(key)) return customStyleCache.get(key)!;
      const fillId = ensureFill(bg);
      const fontId = darkText ? 2 : 1;
      const xfId = cellXfs.length;
      cellXfs.push(
        `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" wrapText="1"/></xf>`
      );
      customStyleCache.set(key, xfId);
      return xfId;
    }
    if (isTotal) return align === 'left' ? 7 : 4;
    if (isZebra) return align === 'left' ? 5 : 6;
    return align === 'left' ? 0 : 1;
  };

  // Prepare worksheet rows XML
  const sheetRowsXml: string[] = [];
  let rowNum = 1;

  // Title Row
  sheetRowsXml.push(
    `<row r="${rowNum}" ht="28" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="2"><is><t>${escapeXml(
      `GOVT. PRIMARY SCHOOL CHAMBAI KOHAT — ${payload.title}`
    )}</t></is></c></row>`
  );
  const merges: string[] = [`A${rowNum}:${lastColLetter}${rowNum}`];
  rowNum++;

  if (payload.subtitle || (payload.metaLines && payload.metaLines.length > 0)) {
    const subText = [payload.subtitle, ...(payload.metaLines || [])]
      .filter(Boolean)
      .join('  |  ');
    sheetRowsXml.push(
      `<row r="${rowNum}" ht="22" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="1"><is><t>${escapeXml(
        subText
      )}</t></is></c></row>`
    );
    merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
    rowNum++;
  }

  // Header Row
  const headerCells = payload.columns
    .map(
      (col, cIdx) =>
        `<c r="${toExcelColName(cIdx)}${rowNum}" t="inlineStr" s="3"><is><t>${escapeXml(
          col.header
        )}</t></is></c>`
    )
    .join('');
  sheetRowsXml.push(`<row r="${rowNum}" ht="26" customHeight="1">${headerCells}</row>`);
  rowNum++;

  // Data Rows
  payload.rows.forEach((r, rIdx) => {
    const cellsXml = payload.columns
      .map((_, cIdx) => {
        const val = r.cells[cIdx] ?? '';
        const customStyle = r.cellStyles?.[cIdx];
        const styleId = getCellStyleId(cIdx, customStyle, r.isTotalRow, rIdx % 2 === 1);
        const ref = `${toExcelColName(cIdx)}${rowNum}`;
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}" s="${styleId}"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t>${escapeXml(
          val
        )}</t></is></c>`;
      })
      .join('');
    sheetRowsXml.push(
      `<row r="${rowNum}" ht="${r.isTotalRow ? 24 : 21}" customHeight="1">${cellsXml}</row>`
    );
    rowNum++;
  });

  if (payload.footerNote) {
    sheetRowsXml.push(
      `<row r="${rowNum}" ht="20" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="0"><is><t>${escapeXml(
        payload.footerNote
      )}</t></is></c></row>`
    );
    merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
  }

  const colsXml = payload.columns
    .map(
      (col, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${col.widthChars || 13}" customWidth="1"/>`
    )
    .join('');

  const fillsXml = fillHexList
    .map((f) => {
      if (f === 'none') return `<fill><patternFill patternType="none"/></fill>`;
      if (f === 'gray125') return `<fill><patternFill patternType="gray125"/></fill>`;
      return `<fill><patternFill patternType="solid"><fgColor rgb="FF${f}"/></patternFill></fill>`;
    })
    .join('');

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF065F46"/><name val="Calibri"/></font>
  </fonts>
  <fills count="${fillHexList.length}">${fillsXml}</fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${cellXfs.length}">${cellXfs.join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRowsXml.join('')}</sheetData>
  <mergeCells count="${merges.length}">${merges
    .map((m) => `<mergeCell ref="${m}"/>`)
    .join('')}</mergeCells>
  <pageMargins left="0.35" right="0.35" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="${isLandscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/package/2006/workbook" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escapeXml(payload.title.slice(0, 28))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
  );
  zip.file('xl/styles.xml', stylesXml);
  zip.file('xl/worksheets/sheet1.xml', sheetXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const fileName = `${payload.fileNameBase}.xlsx`;
  return saveFileToGpsChambaiFolderAsync(
    fileName,
    blob,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    payload.subFolder || 'GPS Chambai Kohat/Excel',
    payload.moduleName || 'Excel XLSX Export',
    payload.overwrite ?? true
  );
}

/**
 * Generates a real Office Open XML (.docx) Word document formatted for an A4 page
 * preserving class cell background colors, borders, and crisp tabular alignment.
 */
export async function exportTableToRealDocx(
  payload: OfficeA4TablePayload
): Promise<SaveFileResult> {
  const zip = new JSZip();
  const isLandscape = (payload.orientation || 'landscape') === 'landscape';
  // A4 dimensions in twips: 11906 x 16838
  const pgW = isLandscape ? 16838 : 11906;
  const pgH = isLandscape ? 11906 : 16838;
  const tblWidthDxa = isLandscape ? 15600 : 10700;

  const totalUnits = payload.columns.reduce((acc, c) => acc + (c.widthChars || 10), 0) || 1;
  const colWidthsDxa = payload.columns.map((c) =>
    Math.max(420, Math.round(((c.widthChars || 10) / totalUnits) * tblWidthDxa))
  );

  const buildCellXml = (
    text: string | number,
    widthDxa: number,
    opts: {
      bgHex?: string;
      textHex?: string;
      bold?: boolean;
      align?: 'left' | 'center' | 'right';
      fontSizeHalfPt?: number;
    } = {}
  ) => {
    const jc = opts.align === 'left' ? 'left' : opts.align === 'right' ? 'right' : 'center';
    const shd = opts.bgHex
      ? `<w:shd w:val="clear" w:color="auto" w:fill="${cleanHex(opts.bgHex)}"/>`
      : '';
    const color = opts.textHex ? `<w:color w:val="${cleanHex(opts.textHex)}"/>` : '';
    const bold = opts.bold ? '<w:b/>' : '';
    const sz = opts.fontSizeHalfPt || 18;
    return `<w:tc>
      <w:tcPr>
        <w:tcW w:w="${widthDxa}" w:type="dxa"/>
        ${shd}
        <w:vAlign w:val="center"/>
        <w:tcMar><w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>
      </w:tcPr>
      <w:p>
        <w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${jc}"/></w:pPr>
        <w:r><w:rPr>${bold}${color}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(
      text
    )}</w:t></w:r>
      </w:p>
    </w:tc>`;
  };

  const headerRowXml = `<w:tr>
    <w:trPr><w:tblHeader/></w:trPr>
    ${payload.columns
      .map((col, idx) =>
        buildCellXml(col.header, colWidthsDxa[idx], {
          bgHex: '065F46',
          textHex: 'FFFFFF',
          bold: true,
          align: 'center',
          fontSizeHalfPt: 18,
        })
      )
      .join('')}
  </w:tr>`;

  const bodyRowsXml = payload.rows
    .map((row, rIdx) => {
      const cellsXml = payload.columns
        .map((col, cIdx) => {
          const style = row.cellStyles?.[cIdx];
          const bgHex = style?.bgHex
            ? style.bgHex
            : row.isTotalRow
            ? 'FEF3C7'
            : rIdx % 2 === 1
            ? 'F8FAFC'
            : 'FFFFFF';
          const textHex = style?.textHex || '0F172A';
          return buildCellXml(row.cells[cIdx] ?? '', colWidthsDxa[cIdx], {
            bgHex,
            textHex,
            bold: Boolean(style?.bold || row.isTotalRow || style?.bgHex),
            align: col.align || 'center',
            fontSizeHalfPt: row.isTotalRow ? 19 : 18,
          });
        })
        .join('');
      return `<w:tr>${cellsXml}</w:tr>`;
    })
    .join('');

  const metaLineText = [payload.subtitle, ...(payload.metaLines || [])]
    .filter(Boolean)
    .join('  |  ');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:b/><w:color w:val="065F46"/><w:sz w:val="28"/></w:rPr><w:t>GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT (EMIS: 16454)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:after="80"/></w:pPr>
      <w:r><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="24"/></w:rPr><w:t>${escapeXml(
        payload.title
      )}</w:t></w:r>
    </w:p>
    ${
      metaLineText
        ? `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="140"/></w:pPr><w:r><w:rPr><w:color w:val="334155"/><w:sz w:val="18"/></w:rPr><w:t>${escapeXml(
            metaLineText
          )}</w:t></w:r></w:p>`
        : ''
    }
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="${tblWidthDxa}" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tblGrid>${colWidthsDxa
        .map((w) => `<w:gridCol w:w="${w}"/>`)
        .join('')}</w:tblGrid>
      ${headerRowXml}
      ${bodyRowsXml}
    </w:tbl>
    ${
      payload.footerNote
        ? `<w:p><w:pPr><w:spacing w:before="160"/></w:pPr><w:r><w:rPr><w:color w:val="475569"/><w:sz w:val="18"/></w:rPr><w:t>${escapeXml(
            payload.footerNote
          )}</w:t></w:r></w:p>`
        : ''
    }
    <w:sectPr>
      <w:pgSz w:w="${pgW}" w:h="${pgH}" w:orient="${isLandscape ? 'landscape' : 'portrait'}"/>
      <w:pgMar w:top="560" w:right="560" w:bottom="560" w:left="560" w:header="280" w:footer="280"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file('word/document.xml', documentXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const fileName = `${payload.fileNameBase}.docx`;
  return saveFileToGpsChambaiFolderAsync(
    fileName,
    blob,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    payload.subFolder || 'GPS Chambai Kohat/Documents',
    payload.moduleName || 'Word DOCX Export',
    payload.overwrite ?? true
  );
}

/**
 * Builds crisp A4-fitted standalone HTML for PDF & JPG visual export & printing.
 */
export function buildA4TablePrintableHtml(payload: OfficeA4TablePayload): string {
  const thCells = payload.columns
    .map(
      (col) =>
        `<th style="border:1.5px solid #064e3b;background:#065f46;color:#ffffff;padding:8px 6px;font-size:11.5px;font-weight:900;text-align:${
          col.align || 'center'
        };">${escapeHtml(col.header)}</th>`
    )
    .join('');

  const bodyRows = payload.rows
    .map((row, rIdx) => {
      const tds = payload.columns
        .map((col, cIdx) => {
          const st = row.cellStyles?.[cIdx];
          const bg = st?.bgHex
            ? st.bgHex
            : row.isTotalRow
            ? '#FEF3C7'
            : rIdx % 2 === 1
            ? '#F8FAFC'
            : '#FFFFFF';
          const color = st?.textHex || '#0F172A';
          const weight = st?.bold || row.isTotalRow || st?.bgHex ? 900 : 700;
          return `<td style="border:1px solid #94a3b8;background:${bg};color:${color};padding:7px 6px;font-size:11.5px;font-weight:${weight};text-align:${
            col.align || 'center'
          };font-variant-numeric:tabular-nums;">${escapeHtml(row.cells[cIdx] ?? '')}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  const metaHtml =
    payload.metaLines && payload.metaLines.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:14px;font-size:11px;font-weight:700;color:#334155;margin-top:4px;">${payload.metaLines
          .map((m) => `<span>${escapeHtml(m)}</span>`)
          .join('')}</div>`
      : '';

  return `<div data-standalone-doc="true" style="width:100%;max-width:1040px;margin:0 auto;padding:18px 20px;background:#ffffff;border:3px solid #065f46;font-family:'Plus Jakarta Sans','Jameel Noori Nastaleeq',sans-serif;color:#0f172a;box-sizing:border-box;">
    <div style="text-align:center;border-bottom:2px solid #065f46;padding-bottom:10px;margin-bottom:12px;">
      <div style="font-size:18px;font-weight:900;color:#065f46;letter-spacing:0.02em;">GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT (EMIS: 16454)</div>
      <div style="font-size:15px;font-weight:900;color:#0f172a;margin-top:3px;">${escapeHtml(
        payload.title
      )}</div>
      ${
        payload.subtitle
          ? `<div style="font-size:12px;font-weight:700;color:#047857;margin-top:2px;">${escapeHtml(
              payload.subtitle
            )}</div>`
          : ''
      }
      ${metaHtml}
    </div>
    <table style="width:100%;border-collapse:collapse;table-layout:auto;">
      <thead><tr>${thCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    </table>
    ${
      payload.footerNote
        ? `<div style="margin-top:18px;display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;color:#1e293b;">
            <span>${escapeHtml(payload.footerNote)}</span>
            <span>Headmaster Signature &amp; Stamp: ____________________</span>
          </div>`
        : ''
    }
  </div>`;
}

export async function exportA4TableBundle(
  format: 'pdf' | 'docx' | 'jpg' | 'xlsx',
  payload: OfficeA4TablePayload
): Promise<SaveFileResult> {
  if (format === 'xlsx') {
    return exportTableToRealXlsx(payload);
  }
  if (format === 'docx') {
    return exportTableToRealDocx(payload);
  }
  const html = buildA4TablePrintableHtml(payload);
  const orientation = payload.orientation || 'landscape';
  if (format === 'jpg') {
    return exportVisualHtmlToJpg(payload.title, html, {
      orientation,
      includeHeader: false,
      customFileName: `${payload.fileNameBase}.jpg`,
      subFolder: payload.subFolder || 'GPS Chambai Kohat/Images',
      moduleName: payload.moduleName || 'A4 JPG Export',
    });
  }
  return exportVisualHtmlToPdf(payload.title, html, {
    orientation,
    includeHeader: false,
    customFileName: `${payload.fileNameBase}.pdf`,
    subFolder: payload.subFolder || 'GPS Chambai Kohat/PDF',
    moduleName: payload.moduleName || 'A4 PDF Export',
    overwrite: payload.overwrite ?? true,
  });
}

function sanitizeExcelSheetName(rawName: string, index: number, usedNames: Set<string>): string {
  const cleaned = String(rawName || `Sheet${index + 1}`)
    .replace(/[\[\]:*?\/\\']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 26) || `Sheet${index + 1}`;
  let candidate = cleaned;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffixStr = ` ${suffix}`;
    candidate = `${cleaned.slice(0, Math.max(1, 30 - suffixStr.length))}${suffixStr}`;
    suffix++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Generates a real multi-sheet OOXML (.xlsx) workbook where each sheet can have its own columns,
 * cell colors, bold total rows, and A4 portrait/landscape print setup.
 */
export async function buildMultiSheetXlsxBlob(sheets: OfficeXlsxSheetInput[]): Promise<Blob> {
  const safeSheets = sheets.length > 0 ? sheets : [
    {
      sheetName: 'Summary',
      title: 'Summary Sheet',
      columns: [{ key: 'info', header: 'Information', align: 'left' as const, widthChars: 40 }],
      rows: [{ cells: ['No records selected'] }],
      orientation: 'portrait' as const,
    },
  ];
  const zip = new JSZip();

  const fillHexList: string[] = ['none', 'gray125'];
  const fillIndexByHex = new Map<string, number>();
  const ensureFill = (hex: string): number => {
    const norm = cleanHex(hex);
    if (fillIndexByHex.has(norm)) return fillIndexByHex.get(norm)!;
    const idx = fillHexList.length;
    fillHexList.push(norm);
    fillIndexByHex.set(norm, idx);
    return idx;
  };

  const headerFillIdx = ensureFill('065F46');
  const titleFillIdx = ensureFill('ECFDF5');
  const totalFillIdx = ensureFill('FEF3C7');
  const zebraFillIdx = ensureFill('F8FAFC');

  const cellXfs: string[] = [
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="3" fillId="${titleFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="1" fillId="${headerFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="2" fillId="${totalFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="${zebraFillIdx}" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="0" fillId="${zebraFillIdx}" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`,
    `<xf numFmtId="0" fontId="2" fillId="${totalFillIdx}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
  ];

  const customStyleCache = new Map<string, number>();
  const getCellStyleId = (
    align: 'left' | 'center' | 'right',
    style?: OfficeExportCellStyle,
    isTotal?: boolean,
    isZebra?: boolean
  ): number => {
    if (style?.bgHex) {
      const bg = cleanHex(style.bgHex);
      const darkText = cleanHex(style.textHex, 'FFFFFF') !== 'FFFFFF';
      const key = `${bg}_${darkText ? 'D' : 'W'}_${align}`;
      if (customStyleCache.has(key)) return customStyleCache.get(key)!;
      const fillId = ensureFill(bg);
      const fontId = darkText ? 2 : 1;
      const xfId = cellXfs.length;
      cellXfs.push(
        `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${align}" vertical="center" wrapText="1"/></xf>`
      );
      customStyleCache.set(key, xfId);
      return xfId;
    }
    if (isTotal) return align === 'left' ? 7 : 4;
    if (isZebra) return align === 'left' ? 5 : 6;
    return align === 'left' ? 0 : 1;
  };

  const usedSheetNames = new Set<string>();
  const sheetOverrides: string[] = [];
  const workbookSheetEntries: string[] = [];
  const workbookRels: string[] = [];

  safeSheets.forEach((sheetInput, idx) => {
    const sheetIndex = idx + 1;
    const isLandscape = (sheetInput.orientation || 'portrait') === 'landscape';
    const totalCols = Math.max(1, sheetInput.columns.length);
    const lastColLetter = toExcelColName(totalCols - 1);
    const sheetRowsXml: string[] = [];
    const merges: string[] = [];
    let rowNum = 1;

    sheetRowsXml.push(
      `<row r="${rowNum}" ht="28" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="2"><is><t>${escapeXml(
        `GOVT. PRIMARY SCHOOL CHAMBAI KOHAT — ${sheetInput.title}`
      )}</t></is></c></row>`
    );
    merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
    rowNum++;

    if (sheetInput.subtitle || (sheetInput.metaLines && sheetInput.metaLines.length > 0)) {
      const subText = [sheetInput.subtitle, ...(sheetInput.metaLines || [])]
        .filter(Boolean)
        .join('  |  ');
      sheetRowsXml.push(
        `<row r="${rowNum}" ht="22" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="1"><is><t>${escapeXml(
          subText
        )}</t></is></c></row>`
      );
      merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
      rowNum++;
    }

    const headerCells = sheetInput.columns
      .map(
        (col, cIdx) =>
          `<c r="${toExcelColName(cIdx)}${rowNum}" t="inlineStr" s="3"><is><t>${escapeXml(
            col.header
          )}</t></is></c>`
      )
      .join('');
    sheetRowsXml.push(`<row r="${rowNum}" ht="24" customHeight="1">${headerCells}</row>`);
    rowNum++;

    sheetInput.rows.forEach((r, rIdx) => {
      const cellsXml = sheetInput.columns
        .map((col, cIdx) => {
          const val = r.cells[cIdx] ?? '';
          const styleId = getCellStyleId(
            col.align || 'center',
            r.cellStyles?.[cIdx],
            r.isTotalRow,
            rIdx % 2 === 1
          );
          const ref = `${toExcelColName(cIdx)}${rowNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${styleId}"><v>${val}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t>${escapeXml(
            val
          )}</t></is></c>`;
        })
        .join('');
      sheetRowsXml.push(
        `<row r="${rowNum}" ht="${r.isTotalRow ? 24 : 20}" customHeight="1">${cellsXml}</row>`
      );
      rowNum++;
    });

    if (sheetInput.footerNote) {
      sheetRowsXml.push(
        `<row r="${rowNum}" ht="20" customHeight="1"><c r="A${rowNum}" t="inlineStr" s="0"><is><t>${escapeXml(
          sheetInput.footerNote
        )}</t></is></c></row>`
      );
      merges.push(`A${rowNum}:${lastColLetter}${rowNum}`);
    }

    const colsXml = sheetInput.columns
      .map(
        (col, i) =>
          `<col min="${i + 1}" max="${i + 1}" width="${col.widthChars || 14}" customWidth="1"/>`
      )
      .join('');

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRowsXml.join('')}</sheetData>
  <mergeCells count="${merges.length}">${merges
      .map((m) => `<mergeCell ref="${m}"/>`)
      .join('')}</mergeCells>
  <pageMargins left="0.35" right="0.35" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="${isLandscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

    zip.file(`xl/worksheets/sheet${sheetIndex}.xml`, sheetXml);
    const cleanSheetName = sanitizeExcelSheetName(sheetInput.sheetName, idx, usedSheetNames);
    sheetOverrides.push(
      `<Override PartName="/xl/worksheets/sheet${sheetIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    );
    workbookSheetEntries.push(
      `<sheet name="${escapeXml(cleanSheetName)}" sheetId="${sheetIndex}" r:id="rId${sheetIndex}"/>`
    );
    workbookRels.push(
      `<Relationship Id="rId${sheetIndex}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetIndex}.xml"/>`
    );
  });

  const fillsXml = fillHexList
    .map((f) => {
      if (f === 'none') return `<fill><patternFill patternType="none"/></fill>`;
      if (f === 'gray125') return `<fill><patternFill patternType="gray125"/></fill>`;
      return `<fill><patternFill patternType="solid"><fgColor rgb="FF${f}"/></patternFill></fill>`;
    })
    .join('');

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10.5"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF065F46"/><name val="Calibri"/></font>
  </fonts>
  <fills count="${fillHexList.length}">${fillsXml}</fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="${cellXfs.length}">${cellXfs.join('')}</cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  const stylesRelId = `rId${safeSheets.length + 1}`;
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheetOverrides.join('\n  ')}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRels.join('\n  ')}
  <Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/package/2006/workbook" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheetEntries.join('')}</sheets>
</workbook>`
  );
  zip.file('xl/styles.xml', stylesXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function exportMultiSheetXlsx(params: {
  sheets: OfficeXlsxSheetInput[];
  fileNameBase: string;
  subFolder?: string;
  moduleName?: string;
  overwrite?: boolean;
}): Promise<SaveFileResult> {
  const blob = await buildMultiSheetXlsxBlob(params.sheets);
  return saveFileToGpsChambaiFolderAsync(
    `${params.fileNameBase}.xlsx`,
    blob,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    params.subFolder || 'GPS Chambai Kohat/Excel',
    params.moduleName || 'Multi-Sheet Excel Export',
    params.overwrite ?? true
  );
}

/**
 * Generates a real multi-page OOXML (.docx) Word document formatted for A4 pages
 * where each page item gets its own page break, school banner, metadata table, colored marks/register table, and signatures.
 */
export async function buildMultiPageDocxBlob(params: {
  pages: OfficeDocxPageInput[];
  orientation?: 'portrait' | 'landscape';
}): Promise<Blob> {
  const zip = new JSZip();
  const isLandscape = (params.orientation || 'portrait') === 'landscape';
  const pgW = isLandscape ? 16838 : 11906;
  const pgH = isLandscape ? 11906 : 16838;
  const tblWidthDxa = isLandscape ? 15600 : 10700;

  const buildCellXml = (
    text: string | number,
    widthDxa: number,
    opts: {
      bgHex?: string;
      textHex?: string;
      bold?: boolean;
      align?: 'left' | 'center' | 'right';
      fontSizeHalfPt?: number;
    } = {}
  ) => {
    const jc = opts.align === 'left' ? 'left' : opts.align === 'right' ? 'right' : 'center';
    const shd = opts.bgHex
      ? `<w:shd w:val="clear" w:color="auto" w:fill="${cleanHex(opts.bgHex)}"/>`
      : '';
    const color = opts.textHex ? `<w:color w:val="${cleanHex(opts.textHex)}"/>` : '';
    const bold = opts.bold ? '<w:b/>' : '';
    const sz = opts.fontSizeHalfPt || 18;
    return `<w:tc>
      <w:tcPr>
        <w:tcW w:w="${widthDxa}" w:type="dxa"/>
        ${shd}
        <w:vAlign w:val="center"/>
        <w:tcMar><w:top w:w="65" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>
      </w:tcPr>
      <w:p>
        <w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${jc}"/></w:pPr>
        <w:r><w:rPr>${bold}${color}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(
      text
    )}</w:t></w:r>
      </w:p>
    </w:tc>`;
  };

  const pagesXml = params.pages
    .map((page, pIdx) => {
      const totalUnits = page.columns.reduce((acc, c) => acc + (c.widthChars || 10), 0) || 1;
      const colWidthsDxa = page.columns.map((c) =>
        Math.max(420, Math.round(((c.widthChars || 10) / totalUnits) * tblWidthDxa))
      );

      const metaRowsXml = (() => {
        if (!page.metaPairs || page.metaPairs.length === 0) return '';
        const half = Math.floor(tblWidthDxa / 2);
        const rows: string[] = [];
        for (let i = 0; i < page.metaPairs.length; i += 2) {
          const left = page.metaPairs[i];
          const right = page.metaPairs[i + 1];
          rows.push(`<w:tr>
            ${buildCellXml(`${left.label}: ${left.value}`, half, {
              bgHex: 'F8FAFC',
              textHex: '0F172A',
              bold: true,
              align: 'left',
              fontSizeHalfPt: 18,
            })}
            ${buildCellXml(right ? `${right.label}: ${right.value}` : '', tblWidthDxa - half, {
              bgHex: 'F8FAFC',
              textHex: '0F172A',
              bold: true,
              align: 'left',
              fontSizeHalfPt: 18,
            })}
          </w:tr>`);
        }
        return `<w:tbl>
          <w:tblPr>
            <w:tblW w:w="${tblWidthDxa}" w:type="dxa"/>
            <w:tblBorders>
              <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
              <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
              <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
              <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
              <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
              <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
            </w:tblBorders>
          </w:tblPr>
          <w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${tblWidthDxa - half}"/></w:tblGrid>
          ${rows.join('')}
        </w:tbl>
        <w:p><w:pPr><w:spacing w:after="100"/></w:pPr></w:p>`;
      })();

      const headerRowXml = `<w:tr>
        <w:trPr><w:tblHeader/></w:trPr>
        ${page.columns
          .map((col, idx) =>
            buildCellXml(col.header, colWidthsDxa[idx], {
              bgHex: '065F46',
              textHex: 'FFFFFF',
              bold: true,
              align: 'center',
              fontSizeHalfPt: 18,
            })
          )
          .join('')}
      </w:tr>`;

      const bodyRowsXml = page.rows
        .map((row, rIdx) => {
          const cellsXml = page.columns
            .map((col, cIdx) => {
              const style = row.cellStyles?.[cIdx];
              const bgHex = style?.bgHex
                ? style.bgHex
                : row.isTotalRow
                ? 'FEF3C7'
                : rIdx % 2 === 1
                ? 'F8FAFC'
                : 'FFFFFF';
              const textHex = style?.textHex || '0F172A';
              return buildCellXml(row.cells[cIdx] ?? '', colWidthsDxa[cIdx], {
                bgHex,
                textHex,
                bold: Boolean(style?.bold || row.isTotalRow || style?.bgHex),
                align: col.align || 'center',
                fontSizeHalfPt: row.isTotalRow ? 19 : 18,
              });
            })
            .join('');
          return `<w:tr>${cellsXml}</w:tr>`;
        })
        .join('');

      const summaryXml = (page.summaryLines || [])
        .map(
          (line) =>
            `<w:p><w:pPr><w:spacing w:before="80" w:after="40"/></w:pPr><w:r><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="19"/></w:rPr><w:t>${escapeXml(
              line
            )}</w:t></w:r></w:p>`
        )
        .join('');

      const footerHalf = Math.floor(tblWidthDxa / 2);
      const footerXml =
        page.footerLeft || page.footerRight
          ? `<w:p><w:pPr><w:spacing w:before="240"/></w:pPr></w:p>
             <w:tbl>
               <w:tblPr><w:tblW w:w="${tblWidthDxa}" w:type="dxa"/></w:tblPr>
               <w:tblGrid><w:gridCol w:w="${footerHalf}"/><w:gridCol w:w="${tblWidthDxa - footerHalf}"/></w:tblGrid>
               <w:tr>
                 ${buildCellXml(page.footerLeft || 'Class Teacher Signature: ________________', footerHalf, {
                   bold: true,
                   align: 'left',
                   fontSizeHalfPt: 18,
                 })}
                 ${buildCellXml(page.footerRight || 'Head Teacher / PSHT Stamp & Sign: ________________', tblWidthDxa - footerHalf, {
                   bold: true,
                   align: 'right',
                   fontSizeHalfPt: 18,
                 })}
               </w:tr>
             </w:tbl>`
          : '';

      const pageBreakXml =
        pIdx > 0 ? `<w:p><w:r><w:br w:type="page"/></w:r></w:p>` : '';

      return `${pageBreakXml}
        <w:p>
          <w:pPr><w:jc w:val="center"/><w:spacing w:after="50"/></w:pPr>
          <w:r><w:rPr><w:b/><w:color w:val="065F46"/><w:sz w:val="28"/></w:rPr><w:t>GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT (EMIS: 16454)</w:t></w:r>
        </w:p>
        <w:p>
          <w:pPr><w:jc w:val="center"/><w:spacing w:after="60"/></w:pPr>
          <w:r><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="23"/></w:rPr><w:t>${escapeXml(
            page.title
          )}</w:t></w:r>
        </w:p>
        ${
          page.subtitle
            ? `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="100"/></w:pPr><w:r><w:rPr><w:color w:val="334155"/><w:sz w:val="18"/></w:rPr><w:t>${escapeXml(
                page.subtitle
              )}</w:t></w:r></w:p>`
            : ''
        }
        ${metaRowsXml}
        <w:tbl>
          <w:tblPr>
            <w:tblW w:w="${tblWidthDxa}" w:type="dxa"/>
            <w:tblBorders>
              <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
              <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
              <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
              <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
              <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
              <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
            </w:tblBorders>
          </w:tblPr>
          <w:tblGrid>${colWidthsDxa.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>
          ${headerRowXml}
          ${bodyRowsXml}
        </w:tbl>
        ${summaryXml}
        ${footerXml}`;
    })
    .join('\n');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${pagesXml}
    <w:sectPr>
      <w:pgSz w:w="${pgW}" w:h="${pgH}" w:orient="${isLandscape ? 'landscape' : 'portrait'}"/>
      <w:pgMar w:top="520" w:right="520" w:bottom="520" w:left="520" w:header="240" w:footer="240"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file('word/document.xml', documentXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export async function exportMultiPageDocx(params: {
  pages: OfficeDocxPageInput[];
  orientation?: 'portrait' | 'landscape';
  fileNameBase: string;
  subFolder?: string;
  moduleName?: string;
  overwrite?: boolean;
}): Promise<SaveFileResult> {
  const blob = await buildMultiPageDocxBlob({
    pages: params.pages,
    orientation: params.orientation,
  });
  return saveFileToGpsChambaiFolderAsync(
    `${params.fileNameBase}.docx`,
    blob,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    params.subFolder || 'GPS Chambai Kohat/Documents',
    params.moduleName || 'Multi-Page Word DOCX Export',
    params.overwrite ?? true
  );
}

/**
 * Packages multiple JPG DataURLs or Blobs into a single downloadable ZIP archive inside the target folder.
 */
export async function exportImagesZipBundle(params: {
  entries: Array<{ fileName: string; dataUrlOrBlob: string | Blob }>;
  zipFileName: string;
  subFolder?: string;
  moduleName?: string;
  overwrite?: boolean;
}): Promise<SaveFileResult> {
  const zip = new JSZip();
  for (const item of params.entries) {
    if (!item.fileName || !item.dataUrlOrBlob) continue;
    const cleanEntryName = item.fileName.replace(/[/\\?%*:|"<>]/g, '_');
    if (typeof item.dataUrlOrBlob === 'string') {
      const b64 = item.dataUrlOrBlob.includes(',')
        ? item.dataUrlOrBlob.split(',')[1]
        : item.dataUrlOrBlob;
      zip.file(cleanEntryName, b64, { base64: true });
    } else {
      const ab = await item.dataUrlOrBlob.arrayBuffer();
      zip.file(cleanEntryName, ab);
    }
  }
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const finalZipName = params.zipFileName.toLowerCase().endsWith('.zip')
    ? params.zipFileName
    : `${params.zipFileName}.zip`;
  return saveFileToGpsChambaiFolderAsync(
    finalZipName,
    zipBlob,
    'application/zip',
    params.subFolder || 'GPS Chambai Kohat/Images',
    params.moduleName || 'Images ZIP Bundle',
    params.overwrite ?? true
  );
}
