/**
 * PDF Studio Service (Powered by pdf-lib, pdfjs-dist, and JSZip)
 * - Multi-page PDF builder (supports A4, Letter, Fit-to-Image, rotation, annotations, & searchable OCR text layer)
 * - PDF Merge, Split by page ranges, Reorder, Rotate, Compress
 * - ZIP multi-item bundler
 */

import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { dataUrlOrContentToBytes, encodeBytesToBase64 } from './zipBackupService';

export type PdfPageSizePreset = 'a4' | 'a5' | 'letter' | 'fit_image';
export type PdfQualityPreset = 'high' | 'medium' | 'compact';
export type PdfOrientationPreset = 'auto' | 'portrait' | 'landscape';

export interface PdfInputPage {
  id: string;
  imageDataUrl: string;
  rotationDeg?: 0 | 90 | 180 | 270;
  ocrText?: string;
  annotationText?: string;
}

export interface PdfCreationOptions {
  pageSize?: PdfPageSizePreset;
  orientation?: PdfOrientationPreset;
  quality?: PdfQualityPreset;
  marginPt?: number;
  headerNote?: string;
  title?: string;
  passwordNote?: string;
  addPageNumbers?: boolean;
  includeSearchableOcrLayer?: boolean;
}

async function reencodeImageForPdf(
  dataUrl: string,
  qualityPreset: PdfQualityPreset
): Promise<{ bytes: Uint8Array; dataUrl: string; width: number; height: number }> {
  if (typeof document === 'undefined') {
    const { bytes } = dataUrlOrContentToBytes(dataUrl, 'image/jpeg');
    return { bytes, dataUrl, width: 595, height: 842 };
  }
  const q = qualityPreset === 'compact' ? 0.55 : qualityPreset === 'medium' ? 0.78 : 0.93;
  const maxDim = qualityPreset === 'compact' ? 1100 : qualityPreset === 'medium' ? 1600 : 2400;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * scale));
      c.height = Math.max(1, Math.round(h * scale));
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const jpegUrl = c.toDataURL('image/jpeg', q);
        resolve({
          bytes: dataUrlOrContentToBytes(jpegUrl, 'image/jpeg').bytes,
          dataUrl: jpegUrl,
          width: c.width,
          height: c.height,
        });
      } else {
        resolve({
          bytes: dataUrlOrContentToBytes(dataUrl, 'image/jpeg').bytes,
          dataUrl,
          width: w,
          height: h,
        });
      }
    };
    img.onerror = () =>
      resolve({
        bytes: dataUrlOrContentToBytes(dataUrl, 'image/jpeg').bytes,
        dataUrl,
        width: 595,
        height: 842,
      });
    img.src = dataUrl;
  });
}

async function createEncryptedPdfWithJsPdf(
  pages: PdfInputPage[],
  opts: PdfCreationOptions
): Promise<Uint8Array> {
  const pwd = (opts.passwordNote || '').trim();
  const pageSize = opts.pageSize ?? 'a4';
  const orientation = opts.orientation ?? 'auto';
  const quality = opts.quality ?? 'medium';
  const marginPt = opts.marginPt ?? 18;

  const prepared: Array<{
    item: PdfInputPage;
    dataUrl: string;
    imgW: number;
    imgH: number;
    pageW: number;
    pageH: number;
  }> = [];

  for (const item of pages) {
    const encoded = await reencodeImageForPdf(item.imageDataUrl, quality);
    let pageW = 595.28;
    let pageH = 841.89;
    if (pageSize === 'a5') {
      pageW = 419.53;
      pageH = 595.28;
    } else if (pageSize === 'letter') {
      pageW = 612;
      pageH = 792;
    } else if (pageSize === 'fit_image') {
      pageW = Math.max(200, encoded.width);
      pageH = Math.max(200, encoded.height);
    }

    if (pageSize !== 'fit_image') {
      const wantLandscape =
        orientation === 'landscape' ||
        (orientation === 'auto' && encoded.width > encoded.height * 1.1);
      if (wantLandscape && pageW < pageH) {
        [pageW, pageH] = [pageH, pageW];
      } else if (orientation === 'portrait' && pageW > pageH) {
        [pageW, pageH] = [pageH, pageW];
      }
    }

    prepared.push({
      item,
      dataUrl: encoded.dataUrl,
      imgW: encoded.width,
      imgH: encoded.height,
      pageW,
      pageH,
    });
  }

  const first = prepared[0];
  const doc = new jsPDF({
    unit: 'pt',
    format: [first.pageW, first.pageH],
    orientation: first.pageW > first.pageH ? 'landscape' : 'portrait',
    encryption: {
      userPassword: pwd,
      ownerPassword: pwd,
      userPermissions: ['print', 'copy'],
    },
  });

  if (opts.title?.trim()) {
    doc.setProperties({ title: opts.title.trim() });
  }

  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    if (i > 0) {
      doc.addPage([p.pageW, p.pageH], p.pageW > p.pageH ? 'landscape' : 'portrait');
    }

    if (opts.includeSearchableOcrLayer && p.item.ocrText?.trim()) {
      const asciiSafe = p.item.ocrText.replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 6000);
      const lines = asciiSafe.split('\n').slice(0, 55);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      let yCursor = 24;
      for (const line of lines) {
        if (!line.trim()) continue;
        doc.text(line.slice(0, 110), 20, Math.min(p.pageH - 18, yCursor), {
          renderingMode: 'invisible',
        });
        yCursor += 12;
      }
    }

    const drawMargin = pageSize === 'fit_image' ? 0 : marginPt;
    const availW = Math.max(40, p.pageW - drawMargin * 2);
    const availH = Math.max(40, p.pageH - drawMargin * 2);
    const scale = Math.min(availW / p.imgW, availH / p.imgH);
    const drawW = p.imgW * scale;
    const drawH = p.imgH * scale;
    const drawX = (p.pageW - drawW) / 2;
    const drawY = (p.pageH - drawH) / 2;

    const imgFmt = p.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    doc.addImage(p.dataUrl, imgFmt, drawX, drawY, drawW, drawH, undefined, 'FAST');

    if (p.item.annotationText?.trim()) {
      doc.setFontSize(10);
      doc.setTextColor(217, 26, 64);
      doc.text(p.item.annotationText.replace(/[^\x20-\x7E]/g, ' ').slice(0, 120), 20, 18);
    } else if (opts.headerNote?.trim()) {
      doc.setFontSize(9);
      doc.setTextColor(64, 76, 102);
      doc.text(opts.headerNote.replace(/[^\x20-\x7E]/g, ' ').slice(0, 120), 20, 16);
    }

    if (opts.addPageNumbers) {
      doc.setFontSize(8.5);
      doc.setTextColor(90, 102, 115);
      doc.text(`Page ${i + 1} of ${prepared.length}`, p.pageW - 95, p.pageH - 12);
    }
  }

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

export async function createMultiPagePdfBytes(
  pages: PdfInputPage[],
  opts: PdfCreationOptions = {}
): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error('Add at least one scanned page before creating a PDF.');
  }

  if (opts.passwordNote?.trim()) {
    return await createEncryptedPdfWithJsPdf(pages, opts);
  }

  const pdfDoc = await PDFDocument.create();
  if (opts.title?.trim()) {
    pdfDoc.setTitle(opts.title.trim());
  }
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pageSize = opts.pageSize ?? 'a4';
  const orientation = opts.orientation ?? 'auto';
  const quality = opts.quality ?? 'medium';
  const marginPt = opts.marginPt ?? 18;

  for (let i = 0; i < pages.length; i++) {
    const item = pages[i];
    const encoded = await reencodeImageForPdf(item.imageDataUrl, quality);
    const isPng =
      encoded.bytes.length > 4 &&
      encoded.bytes[0] === 0x89 &&
      encoded.bytes[1] === 0x50 &&
      encoded.bytes[2] === 0x4e &&
      encoded.bytes[3] === 0x47;
    const embedded = isPng ? await pdfDoc.embedPng(encoded.bytes) : await pdfDoc.embedJpg(encoded.bytes);
    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW = 595.28; // A4
    let pageH = 841.89;
    if (pageSize === 'a5') {
      pageW = 419.53;
      pageH = 595.28;
    } else if (pageSize === 'letter') {
      pageW = 612;
      pageH = 792;
    } else if (pageSize === 'fit_image') {
      pageW = imgW;
      pageH = imgH;
    }

    if (pageSize !== 'fit_image') {
      const wantLandscape =
        orientation === 'landscape' || (orientation === 'auto' && imgW > imgH * 1.1);
      if (wantLandscape && pageW < pageH) {
        [pageW, pageH] = [pageH, pageW];
      } else if (orientation === 'portrait' && pageW > pageH) {
        [pageW, pageH] = [pageH, pageW];
      }
    }

    const page = pdfDoc.addPage([pageW, pageH]);
    if (item.rotationDeg) {
      page.setRotation(degrees(item.rotationDeg));
    }

    // Draw invisible OCR text layer behind image for selectable/searchable PDF
    if (opts.includeSearchableOcrLayer && item.ocrText?.trim()) {
      const asciiSafe = item.ocrText.replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 6000);
      const lines = asciiSafe.split('\n').slice(0, 55);
      let yCursor = pageH - 28;
      for (const line of lines) {
        if (!line.trim()) continue;
        page.drawText(line.slice(0, 110), {
          x: 20,
          y: Math.max(18, yCursor),
          size: 8,
          font,
          color: rgb(1, 1, 1),
          opacity: 0.01,
        });
        yCursor -= 12;
      }
    }

    const drawMargin = pageSize === 'fit_image' ? 0 : marginPt;
    const availW = Math.max(40, pageW - drawMargin * 2);
    const availH = Math.max(40, pageH - drawMargin * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const drawX = (pageW - drawW) / 2;
    const drawY = (pageH - drawH) / 2;

    page.drawImage(embedded, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });

    if (item.annotationText?.trim()) {
      const note = item.annotationText.replace(/[^\x20-\x7E]/g, ' ').slice(0, 120);
      page.drawText(note, {
        x: 20,
        y: pageH - 20,
        size: 10,
        font,
        color: rgb(0.85, 0.1, 0.25),
      });
    } else if (opts.headerNote?.trim()) {
      const header = opts.headerNote.replace(/[^\x20-\x7E]/g, ' ').slice(0, 120);
      page.drawText(header, {
        x: 20,
        y: pageH - 16,
        size: 9,
        font,
        color: rgb(0.25, 0.3, 0.4),
      });
    }

    if (opts.addPageNumbers) {
      page.drawText(`Page ${i + 1} of ${pages.length}`, {
        x: pageW - 95,
        y: 12,
        size: 8.5,
        font,
        color: rgb(0.35, 0.4, 0.45),
      });
    }
  }

  return await pdfDoc.save();
}

export async function getPdfPageCount(pdfBuffer: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(pdfBuffer);
  return doc.getPageCount();
}

export async function mergePdfByteArrays(pdfBuffers: Uint8Array[]): Promise<Uint8Array> {
  if (pdfBuffers.length < 2) {
    throw new Error('Select at least 2 PDF documents to merge.');
  }
  const merged = await PDFDocument.create();
  for (const buf of pdfBuffers) {
    const doc = await PDFDocument.load(buf);
    const indices = doc.getPageIndices();
    const copied = await merged.copyPages(doc, indices);
    for (const p of copied) merged.addPage(p);
  }
  return await merged.save();
}

export async function splitOrExtractPdfPages(
  pdfBuffer: Uint8Array,
  zeroBasedPageIndices: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(pdfBuffer);
  const total = src.getPageCount();
  const validIndices = zeroBasedPageIndices.filter((i) => i >= 0 && i < total);
  if (validIndices.length === 0) {
    throw new Error(`No valid pages selected (document has ${total} page(s)).`);
  }
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, validIndices);
  for (const p of copied) out.addPage(p);
  return await out.save();
}

export async function rotatePdfBytes(
  pdfBuffer: Uint8Array,
  rotationDeltaDeg: 90 | 180 | 270
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(pdfBuffer);
  for (const page of doc.getPages()) {
    const cur = page.getRotation().angle;
    page.setRotation(degrees((cur + rotationDeltaDeg) % 360));
  }
  return await doc.save();
}

export async function buildScansZipBlob(
  items: Array<{ fileName: string; bytesOrDataUrl: Uint8Array | string; mimeType?: string }>
): Promise<Blob> {
  const zip = new JSZip();
  const seen = new Set<string>();
  for (const item of items) {
    let name = item.fileName.replace(/[\\/:*?"<>|]/g, '_');
    while (seen.has(name)) {
      name = `copy_${name}`;
    }
    seen.add(name);
    if (item.bytesOrDataUrl instanceof Uint8Array) {
      zip.file(name, item.bytesOrDataUrl, { binary: true });
    } else {
      const { bytes } = dataUrlOrContentToBytes(
        item.bytesOrDataUrl,
        item.mimeType || 'application/octet-stream'
      );
      zip.file(name, bytes, { binary: true });
    }
  }
  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

export function uint8ArrayToDataUrl(bytes: Uint8Array, mimeType: string): string {
  const b64 = encodeBytesToBase64(bytes);
  return `data:${mimeType};base64,${b64}`;
}
