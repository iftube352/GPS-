/**
 * OCR & Text-to-Speech Service
 * - Offline OCR powered by tesseract.js (with honest error reporting when language models are unreachable offline)
 * - Optional explicit-consent Cloud Vision OCR (/api/gemini/ocr)
 * - Real TXT, legacy Word (.doc), and authentic OOXML Word (.docx) ZIP export helpers
 * - Browser Web Speech API (speechSynthesis) TTS playback with rate, pitch, voice & sentence controls
 */

import JSZip from 'jszip';
import { escapeHtml } from './awardListService';

export type OcrLanguageOption =
  | 'eng'
  | 'urd'
  | 'pus'
  | 'ara'
  | 'eng+urd'
  | 'eng+urd+ara'
  | 'eng+urd+pus+ara';

export interface OcrExtractionResult {
  ok: boolean;
  text: string;
  confidence?: number;
  engine: 'tesseract_offline' | 'gemini_cloud';
  error?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function runOfflineTesseractOcr(
  imageDataUrl: string,
  lang: OcrLanguageOption = 'eng',
  onProgress?: (pct: number, status: string) => void
): Promise<OcrExtractionResult> {
  try {
    onProgress?.(5, 'Initializing offline OCR engine...');
    const tesseract = await import('tesseract.js');
    const worker = await tesseract.createWorker(lang, 1, {
      logger: (m: { status?: string; progress?: number }) => {
        if (typeof m.progress === 'number') {
          onProgress?.(
            Math.max(10, Math.round(m.progress * 100)),
            m.status || 'Recognizing text...'
          );
        }
      },
    });
    try {
      const { data } = await worker.recognize(imageDataUrl);
      const cleaned = (data?.text || '').trim();
      if (!cleaned) {
        return {
          ok: false,
          text: '',
          confidence: data?.confidence,
          engine: 'tesseract_offline',
          error: 'No readable text was detected on this scan. Try Document White or High Contrast filter.',
        };
      }
      return {
        ok: true,
        text: cleaned,
        confidence: data?.confidence,
        engine: 'tesseract_offline',
      };
    } finally {
      await worker.terminate();
    }
  } catch (err) {
    return {
      ok: false,
      text: '',
      engine: 'tesseract_offline',
      error: `Offline OCR failed (${err instanceof Error ? err.message : String(err)}). Ensure OCR language data (${lang}) is cached or use Cloud Vision OCR.`,
    };
  }
}

export async function runCloudVisionOcr(
  imageDataUrl: string,
  lang: OcrLanguageOption = 'eng+urd'
): Promise<OcrExtractionResult> {
  try {
    const res = await fetch('/api/gemini/ocr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, language: lang }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        text: '',
        engine: 'gemini_cloud',
        error: data?.error || 'Cloud OCR request failed.',
      };
    }
    return {
      ok: true,
      text: String(data.text || '').trim(),
      engine: 'gemini_cloud',
    };
  } catch (err) {
    return {
      ok: false,
      text: '',
      engine: 'gemini_cloud',
      error: `Cloud OCR requires internet access: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function buildOcrTextBlob(text: string): Blob {
  return new Blob([text], { type: 'text/plain;charset=utf-8' });
}

export function buildOcrWordDocBlob(title: string, text: string): Blob {
  const isUrdu = /[\u0600-\u06FF]/.test(text);
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="font-family:${isUrdu ? "'Jameel Noori Nastaleeq', Arial" : 'Calibri, Arial'},sans-serif;font-size:13pt;line-height:1.6;" dir="${
    isUrdu ? 'rtl' : 'ltr'
  }">
  <h2>${escapeHtml(title)}</h2>
  <pre style="white-space:pre-wrap;font-family:inherit;">${escapeHtml(text)}</pre>
</body></html>`;
  return new Blob(['\ufeff', html], { type: 'application/msword' });
}

/**
 * Generates an authentic OOXML Word document (.docx ZIP container) preserving LTR/RTL script paragraphs.
 */
export async function buildOcrDocxBytes(title: string, text: string): Promise<Uint8Array> {
  const zip = new JSZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const lines = [title.trim(), ...text.split(/\r?\n/)].filter((l, idx) => idx === 0 || l.length > 0);
  const paragraphsXml = lines
    .map((line, idx) => {
      const hasRtl = /[\u0600-\u06FF]/.test(line);
      const isHeading = idx === 0 && title.trim().length > 0;
      const pPr = hasRtl ? '<w:pPr><w:bidi/></w:pPr>' : '';
      const rPr = isHeading
        ? `<w:rPr><w:b/><w:sz w:val="32"/>${hasRtl ? '<w:rtl/>' : ''}</w:rPr>`
        : `<w:rPr><w:sz w:val="24"/>${hasRtl ? '<w:rtl/>' : ''}</w:rPr>`;
      return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`;
    })
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphsXml}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels')?.file('.rels', relsXml);
  zip.folder('word')?.file('document.xml', documentXml);

  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function buildOcrDocxBlob(title: string, text: string): Promise<Blob> {
  const bytes = await buildOcrDocxBytes(title, text);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export function splitSentencesForTts(text: string): string[] {
  return text
    .split(/(?<=[.!?\u06D4\u061F\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getAvailableTtsVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices?.() || [];
}

export function stopTtsPlayback(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function pauseTtsPlayback(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeTtsPlayback(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function speakTextAloud(
  text: string,
  opts?: {
    rate?: number;
    pitch?: number;
    lang?: string;
    voiceURI?: string;
    startIndex?: number;
    onBoundarySentence?: (index: number) => void;
    onEnd?: () => void;
    onError?: (msg: string) => void;
  }
): { supported: boolean; totalSentences: number } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts?.onError?.('Text-to-Speech is not supported on this device browser.');
    return { supported: false, totalSentences: 0 };
  }

  window.speechSynthesis.cancel();
  const sentences = splitSentencesForTts(text);
  if (sentences.length === 0) {
    opts?.onError?.('No text available to read aloud.');
    return { supported: true, totalSentences: 0 };
  }

  const voices = window.speechSynthesis.getVoices?.() || [];
  const chosenVoice = opts?.voiceURI
    ? voices.find((v) => v.voiceURI === opts.voiceURI)
    : undefined;

  let idx = Math.max(0, Math.min(sentences.length - 1, opts?.startIndex ?? 0));
  const speakNext = () => {
    if (idx >= sentences.length) {
      opts?.onEnd?.();
      return;
    }
    const chunk = sentences[idx];
    opts?.onBoundarySentence?.(idx);
    const utt = new SpeechSynthesisUtterance(chunk);
    const hasUrduOrPashto = /[\u0600-\u06FF]/.test(chunk);
    utt.lang = opts?.lang || (hasUrduOrPashto ? 'ur-PK' : 'en-US');
    if (chosenVoice) {
      utt.voice = chosenVoice;
    }
    utt.rate = Math.min(2, Math.max(0.6, opts?.rate ?? 1));
    utt.pitch = Math.min(1.5, Math.max(0.5, opts?.pitch ?? 1));
    utt.onend = () => {
      idx++;
      speakNext();
    };
    utt.onerror = () => {
      opts?.onEnd?.();
    };
    window.speechSynthesis.speak(utt);
  };

  speakNext();
  return { supported: true, totalSentences: sentences.length };
}
