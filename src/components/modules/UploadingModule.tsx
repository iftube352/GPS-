import React, { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { ActiveScreen, Student } from '../../types';
import { StorageService } from '../../services/storage';
import { getClassHexColor, getClassMetaByIdOrName } from '../../utils/classColors';
import {
  ADMISSION_CLASS_OPTIONS,
  buildStudentQrPayload,
  formatPakistanCnic,
  formatPakistanMobile,
  getLocalTodayIso,
  isValidPastOrTodayDob,
} from '../../utils/studentAgeAndFormat';
import { pickFilesFromNativeAndroidSaf } from '../../services/universalFileService';
import { saveStringToNativeAndroidPhoneStorage } from '../../services/printAndFileService';
import { UniversalDownloadService } from '../../services/universalDownloadService';

interface UploadingModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

interface ParsedStudentRow {
  rowId: string;
  rowNumber: number;
  admissionNo: string;
  admissionDate: string;
  name: string;
  fatherName: string;
  dob: string;
  gender: 'Male' | 'Female';
  fatherCnic: string;
  fatherMobile: string;
  classId: string;
  className: string;
  rollNo: string;
  religion: string;
  nation: string;
  fatherJob: string;
  fatherSalary: string;
  permanentAddress: string;
  currentAddress: string;
  missingOptionalFields: string[];
}

const SAMPLE_COLUMNS = [
  'Class',
  'Admission No',
  'Admission Date',
  'Student Name',
  'Father Name',
  'Gender (M/F)',
  'Date of Birth (YYYY-MM-DD)',
  'Father CNIC',
  'Father Mobile',
  'Roll No',
  'Religion',
  'Nation',
  'Father Occupation',
  'Father Monthly Income',
  'Permanent Address',
  'Current Address',
];

function escapeHtmlCell(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeCsvCell(val: string): string {
  const s = String(val || '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Saves file directly to Mobile Phone Storage (native Android MediaStore.Downloads / SAF
 * inside APK, or standard browser download in web browser) — NOT in-app virtual storage.
 */
async function downloadDirectToPhoneStorage(
  fileName: string,
  content: string,
  mimeType: string
): Promise<{ ok: boolean; savedPath: string }> {
  const nativeRes = saveStringToNativeAndroidPhoneStorage(
    fileName,
    content,
    mimeType,
    'Download/GPS Chambai Kohat'
  );
  if (nativeRes.handled) {
    return {
      ok: true,
      savedPath: nativeRes.savedPath || `Download/GPS Chambai Kohat/${fileName}`,
    };
  }

  try {
    const item = await UniversalDownloadService.triggerBlobOrDataDownload(
      fileName,
      content,
      mimeType,
      fileName
    );
    if (item.serverRelayUrl) {
      return {
        ok: true,
        savedPath: `Downloads/${fileName}`,
      };
    }
  } catch {
    // fallback to browser anchor download below
  }

  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.dataset.universalBypass = 'true';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    return { ok: false, savedPath: '' };
  }
  return {
    ok: true,
    savedPath: `Downloads/${fileName}`,
  };
}

function normalizeHeaderKey(header: string): string {
  return String(header || '')
    .toLowerCase()
    .replace(/[()._:/\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapHeaderToField(
  normHeader: string
):
  | 'class'
  | 'admissionNo'
  | 'admissionDate'
  | 'name'
  | 'fatherName'
  | 'gender'
  | 'dob'
  | 'fatherCnic'
  | 'fatherMobile'
  | 'rollNo'
  | 'religion'
  | 'nation'
  | 'fatherJob'
  | 'fatherSalary'
  | 'permanentAddress'
  | 'currentAddress'
  | null {
  if (!normHeader) return null;
  if (
    normHeader === 'class' ||
    normHeader.startsWith('class ') ||
    normHeader.includes('grade') ||
    normHeader.includes('jamaat') ||
    normHeader.includes('کلاس') ||
    normHeader.includes('جماعت')
  ) {
    return 'class';
  }
  if (
    normHeader.includes('adm no') ||
    normHeader.includes('admission no') ||
    normHeader.includes('reg no') ||
    normHeader.includes('داخلہ نمبر')
  ) {
    return 'admissionNo';
  }
  if (
    normHeader.includes('adm date') ||
    normHeader.includes('admission date') ||
    normHeader.includes('date of admission') ||
    normHeader.includes('تاریخ داخلہ')
  ) {
    return 'admissionDate';
  }
  if (
    normHeader.includes('father name') ||
    normHeader.includes('f name') ||
    normHeader.includes('guardian') ||
    normHeader.includes('والد کا نام')
  ) {
    return 'fatherName';
  }
  if (
    normHeader === 'name' ||
    normHeader.includes('student name') ||
    normHeader.includes('pupil name') ||
    normHeader.includes('طالب علم')
  ) {
    return 'name';
  }
  if (normHeader.includes('gender') || normHeader === 'sex' || normHeader.includes('جنس')) {
    return 'gender';
  }
  if (
    normHeader === 'dob' ||
    normHeader.includes('date of birth') ||
    normHeader.includes('birth date') ||
    normHeader.includes('تاریخ پیدائش')
  ) {
    return 'dob';
  }
  if (normHeader.includes('cnic') || normHeader.includes('b form') || normHeader.includes('شناختی')) {
    return 'fatherCnic';
  }
  if (
    normHeader.includes('mobile') ||
    normHeader.includes('phone') ||
    normHeader.includes('contact') ||
    normHeader.includes('cell') ||
    normHeader.includes('موبائل')
  ) {
    return 'fatherMobile';
  }
  if (normHeader.includes('roll')) {
    return 'rollNo';
  }
  if (normHeader.includes('religion') || normHeader.includes('مذہب')) {
    return 'religion';
  }
  if (normHeader.includes('nation') || normHeader.includes('قوم')) {
    return 'nation';
  }
  if (
    normHeader.includes('occupation') ||
    normHeader.includes('job') ||
    normHeader.includes('پیشہ')
  ) {
    return 'fatherJob';
  }
  if (
    normHeader.includes('salary') ||
    normHeader.includes('income') ||
    normHeader.includes('آمدنی')
  ) {
    return 'fatherSalary';
  }
  if (normHeader.includes('permanent')) {
    return 'permanentAddress';
  }
  if (normHeader.includes('current') || normHeader.includes('present')) {
    return 'currentAddress';
  }
  if (normHeader.includes('address') || normHeader.includes('پتہ')) {
    return 'permanentAddress';
  }
  return null;
}

function excelSerialToIso(serial: number): string {
  if (!Number.isFinite(serial) || serial < 1000 || serial > 90000) return '';
  const utcDays = Math.floor(serial - 25569);
  const dt = new Date(utcDays * 86400 * 1000);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeDateInput(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{5}$/.test(s)) {
    return excelSerialToIso(Number(s));
  }
  const dmy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(s);
  if (dmy) {
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    let yr = Number(dmy[3]);
    if (yr < 100) yr += yr > 50 ? 1900 : 2000;
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b : b > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

function resolveClassId(rawClass: string, fallbackClassId: string): string {
  const safeFallback = fallbackClassId === 'all' ? 'c-1' : fallbackClassId;
  const clean = String(rawClass || '').trim().toLowerCase();
  if (!clean) return safeFallback;
  if (
    clean.includes('kachi') ||
    clean.includes('nursery') ||
    clean.includes('ece') ||
    clean === 'n' ||
    clean === '0' ||
    clean.includes('کچی')
  ) {
    return 'c-kachi';
  }
  if (clean.includes('prep') || clean === 'kg' || clean.includes('پریپ')) {
    return 'c-prep';
  }
  if (
    /\b1\b|class\s*1|1st|one|\bi\b|class\s*i\b|پہلی|اول/i.test(clean)
  ) {
    return 'c-1';
  }
  if (
    /\b2\b|class\s*2|2nd|two|\bii\b|class\s*ii\b|دوسری|دوم/i.test(clean)
  ) {
    return 'c-2';
  }
  if (
    /\b3\b|class\s*3|3rd|three|\biii\b|class\s*iii\b|تیسری|سوم/i.test(clean)
  ) {
    return 'c-3';
  }
  if (
    /\b4\b|class\s*4|4th|four|\biv\b|class\s*iv\b|چوتھی|چہارم/i.test(clean)
  ) {
    return 'c-4';
  }
  if (
    /\b5\b|class\s*5|5th|five|\bv\b|class\s*v\b|پانچویں|پنجم/i.test(clean)
  ) {
    return 'c-5';
  }
  const matched = getClassMetaByIdOrName(clean);
  return matched?.id || safeFallback;
}

function normalizeGenderValue(raw: string): 'Male' | 'Female' {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'f' || s === 'female' || s === 'girl' || s === 'لڑکی') {
    return 'Female';
  }
  return 'Male';
}

function parseDelimitedText(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/)[0] || '';
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter =
    tabCount >= commaCount && tabCount >= semiCount && tabCount > 0
      ? '\t'
      : semiCount > commaCount
      ? ';'
      : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

async function parseXlsxFile(file: File): Promise<string[][]> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const xmlStr = await ssFile.async('text');
    const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
    const siNodes = Array.from(doc.getElementsByTagName('si'));
    for (const si of siNodes) {
      const tNodes = Array.from(si.getElementsByTagName('t'));
      sharedStrings.push(tNodes.map((t) => t.textContent || '').join(''));
    }
  }

  const sheetNames = Object.keys(zip.files)
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(n))
    .sort();
  if (sheetNames.length === 0) return [];

  const sheetXml = await zip.file(sheetNames[0])!.async('text');
  const sheetDoc = new DOMParser().parseFromString(sheetXml, 'application/xml');
  const rowNodes = Array.from(sheetDoc.getElementsByTagName('row'));
  const result: string[][] = [];

  for (const rNode of rowNodes) {
    const cells = Array.from(rNode.getElementsByTagName('c'));
    const rowArr: string[] = [];
    for (const cNode of cells) {
      const ref = cNode.getAttribute('r') || '';
      const colIdx = ref ? colRefToIndex(ref) : rowArr.length;
      const type = cNode.getAttribute('t') || '';
      let val = '';
      if (type === 'inlineStr') {
        const isNode = cNode.getElementsByTagName('is')[0];
        val = isNode?.textContent || '';
      } else {
        const vNode = cNode.getElementsByTagName('v')[0];
        const raw = vNode?.textContent || '';
        if (type === 's') {
          const idx = parseInt(raw, 10);
          val = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : raw;
        } else {
          val = raw;
        }
      }
      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = val.trim();
    }
    if (rowArr.some((c) => c !== '')) {
      result.push(rowArr);
    }
  }
  return result;
}

async function parseSpreadsheetFile(file: File): Promise<string[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    return parseXlsxFile(file);
  }
  const text = await file.text();
  const trimmed = text.trim();
  if (/^\s*<(?:!DOCTYPE|html|table|thead|tbody|tr)/i.test(trimmed)) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const trNodes = Array.from(doc.querySelectorAll('tr'));
    return trNodes
      .map((tr) =>
        Array.from(tr.querySelectorAll('th,td')).map((cell) => (cell.textContent || '').trim())
      )
      .filter((r) => r.some((c) => c !== ''));
  }
  if (/^\s*<\?xml|<Workbook/i.test(trimmed)) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    const rowNodes = Array.from(doc.getElementsByTagName('Row'));
    return rowNodes
      .map((r) =>
        Array.from(r.getElementsByTagName('Cell')).map((c) => (c.textContent || '').trim())
      )
      .filter((r) => r.some((c) => c !== ''));
  }
  return parseDelimitedText(text);
}

export const UploadingModule: React.FC<UploadingModuleProps> = ({
  lang,
  onBack,
  onNavigate,
}) => {
  const [selectedClassOption, setSelectedClassOption] = useState<string>('all');
  const [applyClassToAllRows, setApplyClassToAllRows] = useState<boolean>(false);

  const [parsedRows, setParsedRows] = useState<ParsedStudentRow[]>([]);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [syncSummary, setSyncSummary] = useState<{
    count: number;
    classes: string[];
    breakdown: Array<{ className: string; count: number }>;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAllClassesMode = selectedClassOption === 'all';
  const selectedClassMeta = useMemo(
    () =>
      selectedClassOption === 'all'
        ? null
        : getClassMetaByIdOrName(selectedClassOption),
    [selectedClassOption]
  );

  const buildSampleRows = (): string[][] => {
    const today = getLocalTodayIso();
    if (isAllClassesMode) {
      return [
        [
          'Kachi',
          '',
          today,
          'Zainab Bibi',
          'Kamran Khan',
          'F',
          '2021-03-10',
          '14301-1234567-1',
          '0333-9123456',
          '',
          'Islam',
          'Pakistani',
          'Farmer',
          '25000',
          'Chambai Kohat',
          'Chambai Kohat',
        ],
        [
          'Prep',
          '',
          today,
          'Hamza Ali',
          'Tariq Mahmood',
          'M',
          '2020-05-14',
          '',
          '0334-9001122',
          '',
          'Islam',
          'Pakistani',
          'Shopkeeper',
          '',
          'Chambai Kohat',
          '',
        ],
        [
          'Class 1st',
          '',
          today,
          'Muhammad Ali',
          'Aslam Khan',
          'M',
          '2019-04-12',
          '14301-7654321-3',
          '0333-9123456',
          '',
          'Islam',
          'Pakistani',
          'Labour',
          '22000',
          'Chambai Kohat',
          'Chambai Kohat',
        ],
        [
          'Class 2nd',
          '',
          today,
          'Ayesha Bibi',
          'Sajid Khan',
          'F',
          '2018-08-20',
          '',
          '',
          '',
          'Islam',
          'Pakistani',
          '',
          '',
          'Village Chambai Kohat',
          '',
        ],
        [
          'Class 3rd',
          '',
          today,
          'Usman Ghani',
          'Farooq Shah',
          'M',
          '2017-02-11',
          '',
          '0300-9876543',
          '',
          'Islam',
          'Pakistani',
          '',
          '',
          'Chambai Kohat',
          '',
        ],
      ];
    }

    const clsName = selectedClassMeta?.displayName || 'Class 1st';
    return [
      [
        clsName,
        '',
        today,
        'Muhammad Ali',
        'Tariq Mahmood',
        'M',
        '2019-04-12',
        '14301-1234567-1',
        '0333-9123456',
        '',
        'Islam',
        'Pakistani',
        'Farmer',
        '25000',
        'Chambai Kohat',
        'Chambai Kohat',
      ],
      [
        clsName,
        '',
        today,
        'Ayesha Bibi',
        'Sajid Khan',
        'F',
        '2019-08-20',
        '',
        '',
        '',
        'Islam',
        'Pakistani',
        '',
        '',
        'Village Chambai Kohat',
        '',
      ],
    ];
  };

  const handleDownloadSampleExcel = async () => {
    setErrorMsg(null);
    const sampleRows = buildSampleRows();
    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8" /></head>
        <body>
          <table border="1">
            <thead>
              <tr>${SAMPLE_COLUMNS.map((c) => `<th>${escapeHtmlCell(c)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${sampleRows
                .map(
                  (row) =>
                    `<tr>${row.map((cell) => `<td>${escapeHtmlCell(cell)}</td>`).join('')}</tr>`
                )
                .join('')}
            </tbody>
          </table>
        </body>
      </html>
    `;

    const suffix = isAllClassesMode
      ? 'All_Classes'
      : (selectedClassMeta?.displayName || 'Class_1st').replace(/[^a-zA-Z0-9]/g, '_');
    const res = await downloadDirectToPhoneStorage(
      `GPS_Chambai_Students_Sample_${suffix}.xls`,
      htmlTable,
      'application/vnd.ms-excel'
    );
    if (res.ok) {
      setDownloadNotice(
        lang === 'ur'
          ? `سیمپل ایکسل فائل فون سٹوریج میں ڈاؤنلوڈ ہو گئی: ${res.savedPath}`
          : `Sample Excel downloaded to Phone Storage: ${res.savedPath}`
      );
    }
  };

  const handleDownloadSampleCsv = async () => {
    setErrorMsg(null);
    const sampleRows = buildSampleRows();
    const csvContent =
      '\uFEFF' +
      [SAMPLE_COLUMNS, ...sampleRows]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');
    const suffix = isAllClassesMode
      ? 'All_Classes'
      : (selectedClassMeta?.displayName || 'Class_1st').replace(/[^a-zA-Z0-9]/g, '_');
    const res = await downloadDirectToPhoneStorage(
      `GPS_Chambai_Students_Sample_${suffix}.csv`,
      csvContent,
      'text/csv'
    );
    if (res.ok) {
      setDownloadNotice(
        lang === 'ur'
          ? `سیمپل CSV فائل فون سٹوریج میں ڈاؤنلوڈ ہو گئی: ${res.savedPath}`
          : `Sample CSV downloaded to Phone Storage: ${res.savedPath}`
      );
    }
  };

  const processUploadedFile = async (file: File) => {
    setIsParsing(true);
    setErrorMsg(null);
    setSyncSummary(null);
    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        setErrorMsg(
          lang === 'ur'
            ? 'فائل میں طلبہ کا ڈیٹا نہیں ملا۔ براہِ کرم سیمپل فارمیٹ استعمال کریں۔'
            : 'No student rows found in file. Please include a header row and at least 1 student row.'
        );
        setParsedRows([]);
        return;
      }

      const headerRow = matrix[0];
      const mappedHeaders = headerRow.map((h) => mapHeaderToField(normalizeHeaderKey(h)));
      const hasNameCol = mappedHeaders.includes('name');
      if (!hasNameCol) {
        setErrorMsg(
          lang === 'ur'
            ? 'فائل میں Student Name کا کالم موجود ہونا ضروری ہے۔'
            : 'Could not detect a "Student Name" column. Please use the sample format.'
        );
        setParsedRows([]);
        return;
      }

      const todayIso = getLocalTodayIso();
      let nextSeqNum = parseInt(
        StorageService.getNextAvailableFourDigitAdmissionNo(),
        10
      );
      if (Number.isNaN(nextSeqNum) || nextSeqNum < 1) nextSeqNum = 3244;

      const existingUsedAdm = new Set(
        StorageService.getAllStudentsIncludingArchived().map((s) =>
          String(s.admissionNo || '').trim().toUpperCase()
        )
      );
      const existingUsedRollsByClass = new Map<string, number>();

      const allocateAdmNo = (rawAdm: string): string => {
        const cleaned = rawAdm.trim();
        if (cleaned && /^\d{4}$/.test(cleaned) && !existingUsedAdm.has(cleaned)) {
          existingUsedAdm.add(cleaned);
          return cleaned;
        }
        while (nextSeqNum <= 9999) {
          const cand = String(nextSeqNum).padStart(4, '0');
          nextSeqNum += 1;
          if (!existingUsedAdm.has(cand)) {
            existingUsedAdm.add(cand);
            return cand;
          }
        }
        return String(Date.now()).slice(-4);
      };

      const allocateRollNo = (clsId: string, rawRoll: string): string => {
        const cleaned = rawRoll.trim();
        if (cleaned) return cleaned;
        if (!existingUsedRollsByClass.has(clsId)) {
          const nextRoll = parseInt(StorageService.generateNextRollNo(clsId), 10) || 1;
          existingUsedRollsByClass.set(clsId, nextRoll);
        }
        const assigned = existingUsedRollsByClass.get(clsId)!;
        existingUsedRollsByClass.set(clsId, assigned + 1);
        return String(assigned).padStart(2, '0');
      };

      const rows: ParsedStudentRow[] = [];
      for (let i = 1; i < matrix.length; i++) {
        const rawRow = matrix[i];
        const obj: Record<string, string> = {};
        mappedHeaders.forEach((fieldKey, idx) => {
          if (fieldKey && rawRow[idx] !== undefined) {
            obj[fieldKey] = rawRow[idx].trim();
          }
        });

        const studentName = (obj.name || '').trim();
        if (!studentName) continue; // only skip completely nameless rows

        const targetClassId =
          !isAllClassesMode && applyClassToAllRows
            ? selectedClassOption
            : resolveClassId(obj.class || '', selectedClassOption);
        const clsMeta = getClassMetaByIdOrName(targetClassId);

        const rawAdmDate = normalizeDateInput(obj.admissionDate || '');
        const admDate = rawAdmDate || todayIso;

        const rawDob = normalizeDateInput(obj.dob || '');
        const validDob = rawDob && isValidPastOrTodayDob(rawDob) ? rawDob : '';

        const rawCnic = (obj.fatherCnic || '').trim();
        const formattedCnic = rawCnic ? formatPakistanCnic(rawCnic) : '';

        const rawMobile = (obj.fatherMobile || '').trim();
        const formattedMobile = rawMobile ? formatPakistanMobile(rawMobile) : '';

        const missingOptionalFields: string[] = [];
        if (!obj.fatherName?.trim()) missingOptionalFields.push('Father Name');
        if (!formattedCnic) missingOptionalFields.push('Father CNIC');
        if (!formattedMobile) missingOptionalFields.push('Phone No');
        if (!validDob) missingOptionalFields.push('DOB');

        rows.push({
          rowId: `up-${Date.now()}-${i}`,
          rowNumber: i + 1,
          admissionNo: allocateAdmNo(obj.admissionNo || ''),
          admissionDate: admDate,
          name: studentName,
          fatherName: obj.fatherName?.trim() || '-',
          dob: validDob || '2019-01-01',
          gender: normalizeGenderValue(obj.gender || ''),
          fatherCnic: formattedCnic,
          fatherMobile: formattedMobile,
          classId: clsMeta.id,
          className: clsMeta.displayName,
          rollNo: allocateRollNo(clsMeta.id, obj.rollNo || ''),
          religion: obj.religion?.trim() || 'Islam',
          nation: obj.nation?.trim() || 'Pakistani',
          fatherJob: obj.fatherJob?.trim() || '',
          fatherSalary: obj.fatherSalary?.trim() || '',
          permanentAddress: obj.permanentAddress?.trim() || '',
          currentAddress: obj.currentAddress?.trim() || '',
          missingOptionalFields,
        });
      }

      if (rows.length === 0) {
        setErrorMsg(
          lang === 'ur'
            ? 'کوئی طالب علم ریکارڈ نہیں ملا۔ کم از کم Student Name پُر کریں۔'
            : 'No student rows with a Student Name were found in the uploaded file.'
        );
      }
      setSelectedFileName(file.name);
      setParsedRows(rows);
    } catch {
      setErrorMsg(
        lang === 'ur'
          ? 'فائل پڑھنے میں مسئلہ پیش آیا۔ براہِ کرم .xlsx, .xls یا .csv فائل استعمال کریں۔'
          : 'Could not read spreadsheet file. Please select a valid .xlsx, .xls, or .csv file.'
      );
      setParsedRows([]);
    } finally {
      setIsParsing(false);
    }
  };

  const handlePickUploadFile = async () => {
    if (isParsing) return;
    try {
      const nativeFiles = await pickFilesFromNativeAndroidSaf('excel', false);
      if (nativeFiles !== null) {
        if (nativeFiles.length > 0) {
          await processUploadedFile(nativeFiles[0]);
        }
        return;
      }
    } catch {
      // fall back to standard input element
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleRemoveRow = (rowId: string) => {
    setParsedRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const classBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    parsedRows.forEach((r) => {
      counts.set(r.className, (counts.get(r.className) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([className, count]) => ({ className, count }));
  }, [parsedRows]);

  const handleSyncAllStudents = () => {
    if (parsedRows.length === 0) return;
    const syncedClasses = new Set<string>();
    const classCounts = new Map<string, number>();

    parsedRows.forEach((r, idx) => {
      const permanentId = `st-${Date.now()}-${idx}`;
      const record: Student = {
        id: permanentId,
        admissionNo: r.admissionNo,
        admissionDate: r.admissionDate,
        name: r.name,
        fatherName: r.fatherName,
        dob: r.dob,
        gender: r.gender,
        fatherCnic: r.fatherCnic,
        fatherMobile: r.fatherMobile,
        contactNo: r.fatherMobile,
        mobileNo: r.fatherMobile,
        bFormNo: '',
        classId: r.classId,
        className: r.className,
        section: 'A',
        admissionCategory: 'F',
        enrolmentType: 'F',
        rollNo: r.rollNo,
        religion: r.religion,
        nation: r.nation,
        fatherJob: r.fatherJob,
        fatherSalary: r.fatherSalary,
        permanentAddress: r.permanentAddress,
        currentAddress: r.currentAddress,
        address: r.permanentAddress || r.currentAddress,
        photoUrl: '',
        avatarUrl: '',
        status: 'Active',
        isArchived: false,
        qrToken: buildStudentQrPayload({ id: permanentId }),
      };
      StorageService.saveStudent(record);
      StorageService.recordConfirmedFourDigitAdmissionNo(r.admissionNo);
      syncedClasses.add(r.className);
      classCounts.set(r.className, (classCounts.get(r.className) || 0) + 1);
    });

    setSyncSummary({
      count: parsedRows.length,
      classes: Array.from(syncedClasses),
      breakdown: Array.from(classCounts.entries()).map(([className, count]) => ({
        className,
        count,
      })),
    });
    setParsedRows([]);
    setSelectedFileName('');
  };

  return (
    <div
      data-testid="admission-uploading-module"
      className="p-3 sm:p-4 space-y-3.5 pb-20 max-w-3xl mx-auto"
    >
      {/* Top Header */}
      <div className="bg-gradient-to-r from-[#EA580C] to-[#C2410C] rounded-2xl p-3.5 text-white shadow-md">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0 cursor-pointer"
              aria-label="Back to Students Records"
            >
              <ArrowLeft size={19} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
              {lang === 'ur' ? 'اپلوڈنگ (Uploading)' : 'Uploading'}
            </h1>
            <p className="text-[11px] text-orange-100 font-semibold truncate">
              {lang === 'ur'
                ? 'ایک یا تمام کلاسوں کا ڈیٹا ایکسل / CSV سے خودکار متعلقہ کلاس میں اپلوڈ کریں'
                : 'Bulk upload students from Excel / CSV — auto-routed to each student’s Class'}
            </p>
          </div>
        </div>
      </div>

      {/* Success Banner */}
      {syncSummary && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-black text-emerald-900 dark:text-emerald-200">
                {syncSummary.count} Students Uploaded &amp; Synced!
              </h3>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5">
                Auto-adjusted into Classes:{' '}
                {syncSummary.breakdown
                  .map((b) => `${b.className} (${b.count})`)
                  .join(', ')}{' '}
                — synced with Students Record, Attendance, Monthly New Admission, Daily Enrollment,
                Exam &amp; Dashboard.
              </p>
            </div>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('admission_students_record')}
              className="gps-btn gps-btn-sm bg-emerald-700 hover:bg-emerald-600 text-white"
            >
              <Users size={14} />
              <span>View in Students Record</span>
            </button>
          )}
        </div>
      )}

      {/* Download Confirmation */}
      {downloadNotice && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-2xl p-3.5 flex items-start gap-2.5 text-emerald-900 dark:text-emerald-200 text-xs font-bold">
          <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
          <span>{downloadNotice}</span>
        </div>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 rounded-2xl p-3.5 flex items-start gap-2.5 text-rose-800 dark:text-rose-200 text-xs font-bold">
          <AlertCircle size={17} className="shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step 1: Class Selection & Download Sample to Phone Storage */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
            {lang === 'ur'
              ? '1. کلاس منتخب کریں اور فون سٹوریج میں سیمپل ڈاؤنلوڈ کریں'
              : '1. Select Class & Download Sample Sheet'}
          </h2>
        </div>

        <div>
          <label className="block text-[11px] font-black text-slate-700 dark:text-slate-300 mb-1">
            {lang === 'ur' ? 'سیمپل / ڈیفالٹ کلاس' : 'Target Class'}
          </label>
          <select
            value={selectedClassOption}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSelectedClassOption(nextVal);
              if (nextVal === 'all') setApplyClassToAllRows(false);
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
          >
            <option value="all">
              {lang === 'ur'
                ? 'تمام کلاسز (فائل کے Class کالم سے خودکار ایڈجسٹ)'
                : 'All Classes (Auto-Detect from Class Column)'}
            </option>
            {ADMISSION_CLASS_OPTIONS.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.label}
              </option>
            ))}
          </select>
        </div>

        {!isAllClassesMode && (
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={applyClassToAllRows}
              onChange={(e) => setApplyClassToAllRows(e.target.checked)}
              className="w-4 h-4 rounded accent-orange-600"
            />
            <span>
              Assign all uploaded students to{' '}
              <strong>{selectedClassMeta?.displayName}</strong> (override Class column)
            </span>
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadSampleExcel}
            className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm py-3"
          >
            <Download size={16} />
            <span>
              {lang === 'ur'
                ? 'فون میں ایکسل سیمپل ڈاؤنلوڈ (.xls)'
                : 'Download Sample Excel (.xls)'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="gps-btn bg-slate-900 hover:bg-slate-800 text-white shadow-sm py-3"
          >
            <FileSpreadsheet size={16} />
            <span>
              {lang === 'ur'
                ? 'فون میں CSV سیمپل ڈاؤنلوڈ (.csv)'
                : 'Download Sample CSV (.csv)'}
            </span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
          {lang === 'ur'
            ? 'سیمپل براہِ راست موبائل فون سٹوریج (Download / GPS Chambai Kohat) میں ڈاؤنلوڈ ہوتا ہے۔ اگر ایک ہی فائل میں تمام کلاسز کا ڈیٹا ہو تو Class کالم کو دیکھ کر ہر طالب علم خودبخود اپنی کلاس میں ایڈجسٹ ہو جاتا ہے۔'
            : 'Sample downloads directly to your mobile Phone Storage (Download/GPS Chambai Kohat). If one file contains students from multiple classes, each student is automatically placed into their matching Class from the Class column.'}
        </p>
      </div>

      {/* Step 2: Upload Filled File from Phone Storage */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
          {lang === 'ur'
            ? '2. پُر کی گئی فائل فون سٹوریج سے اپلوڈ کریں'
            : '2. Upload Filled Excel / CSV File'}
        </h2>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileInputChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={handlePickUploadFile}
          disabled={isParsing}
          className="w-full py-5 px-4 rounded-2xl border-2 border-dashed border-orange-400 dark:border-orange-600 bg-orange-50/70 dark:bg-orange-950/20 hover:bg-orange-100/70 text-orange-800 dark:text-orange-200 flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Upload size={22} />
          <span className="text-xs sm:text-sm font-black">
            {isParsing
              ? 'Reading file...'
              : selectedFileName
              ? `Loaded: ${selectedFileName} (Tap to pick another)`
              : lang === 'ur'
              ? 'فون سٹوریج سے ایکسل (.xlsx / .xls / .csv) فائل منتخب کریں'
              : 'Choose Filled Excel (.xlsx / .xls) or CSV File'}
          </span>
        </button>
      </div>

      {/* Step 3: Review Parsed Students & Sync to Whole App */}
      {parsedRows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                Ready to Upload ({parsedRows.length} Students across {classBreakdown.length}{' '}
                {classBreakdown.length === 1 ? 'Class' : 'Classes'})
              </h3>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {classBreakdown.map((b) => `${b.className}: ${b.count}`).join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncAllStudents}
              className="gps-btn bg-emerald-600 hover:bg-emerald-500 text-white shadow-md px-4 py-2.5"
            >
              <CheckCircle2 size={16} />
              <span>Save &amp; Sync All ({parsedRows.length})</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {parsedRows.map((row) => {
              const clsHex = getClassHexColor(row.classId);
              return (
                <div
                  key={row.rowId}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 flex items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      <span className="font-black" style={{ color: clsHex }}>
                        {row.className}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Adm #{row.admissionNo}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Roll {row.rollNo}</span>
                    </div>

                    <div className="text-sm font-black text-slate-900 dark:text-slate-100 truncate">
                      {row.name}{' '}
                      <span className="font-semibold text-slate-500 dark:text-slate-400 text-xs">
                        s/d of {row.fatherName}
                      </span>
                    </div>

                    {row.missingOptionalFields.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <Info size={12} className="shrink-0" />
                        <span>
                          Incomplete ({row.missingOptionalFields.join(', ')}) — edit later in Student
                          Profile
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.rowId)}
                    aria-label={`Remove ${row.name}`}
                    className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 shrink-0"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
