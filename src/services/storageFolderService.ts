import { DateFormatter } from '../utils/dateFormatter';

export type FileAvailabilityStatus = 'available' | 'missing' | 'folder_revoked';

export interface StoredFileEntry {
  id: string;
  folderPath: string; // Canonical unified path, e.g. "GPS Chambai Kohat/Documents"
  originalFolderPath?: string; // Optional legacy/context tag for module filtering
  fileName: string;
  extension?: string; // e.g. ".pdf", ".docx"
  mimeType: string;
  sizeBytes: number;
  fileSize: number; // Alias of sizeBytes for backward compatibility
  dataUrl: string; // Base64 Data URL or text content
  storageUri?: string; // Authorized directory / storage URI reference
  createdAt: string;
  lastVerifiedAt?: string;
  availabilityStatus?: FileAvailabilityStatus;
  moduleName: string;
  sourceModule?: string;
  classId?: string;
  subject?: string;
  description?: string;
  syncedToAuthorizedFolder?: boolean;
  scanDocId?: string;
  documentType?: string;
  pageCount?: number;
  formattedTime?: string;
}

export type StoredFileRecord = StoredFileEntry;

export interface PhoneStorageConnectionStatus {
  isConnected: boolean;
  mode: 'android_saf' | 'web_fsa' | 'indexeddb_sandbox';
  directoryName: string;
  displayPath: string;
  authorizedAt?: string;
  subfoldersReady: boolean;
}

export const UNIFIED_ROOT_FOLDER = 'GPS Chambai Kohat';
export const UNIFIED_DISPLAY_ROOT = 'Downloads/GPS Chambai Kohat/';

export interface ModuleFolderNode {
  moduleFolder: string;
  labelEn: string;
  labelUr: string;
  subfolders: string[];
  isDynamic?: boolean;
}

export const MODULE_FOLDER_TREE: ModuleFolderNode[] = [
  {
    moduleFolder: 'Gallery',
    labelEn: 'Gallery',
    labelUr: 'گیلری',
    subfolders: [
      'Stickers/Signature & Stamp',
      'Stickers/Camera Stickers',
      'Stickers/Video & Photo Borders',
      'Stickers/School Logos',
      'Stickers/Educational Stickers',
      'Stickers/Custom Folders',
      'Files/PDF',
      'Files/Word',
      'Files/Excel',
      'Files/PowerPoint',
      'Files/Text',
      'Files/Images',
      'Files/Videos',
      'Files/Audio',
      'Files/Custom Folders',
      'Media/Photos',
      'Media/Videos',
    ],
  },
  {
    moduleFolder: 'Students Records',
    labelEn: 'Students Records',
    labelUr: 'طلبہ ریکارڈ',
    subfolders: ['Active Students', 'Certificate Issued', 'Struck Off', 'Re-Admitted'],
  },
  {
    moduleFolder: 'Report Cards',
    labelEn: 'Report Cards',
    labelUr: 'رپورٹ کارڈز',
    subfolders: ['Class KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  },
  {
    moduleFolder: 'Certificates',
    labelEn: 'Certificates',
    labelUr: 'سرٹیفکیٹس',
    subfolders: ['Issued', 'Templates'],
  },
  {
    moduleFolder: 'Award Lists',
    labelEn: 'Award Lists',
    labelUr: 'ایوارڈ لسٹ',
    subfolders: ['PDF', 'Images', 'Excel', 'Word'],
  },
  { moduleFolder: 'Examination', labelEn: 'Examination', labelUr: 'امتحانات', subfolders: [] },
  { moduleFolder: 'Timetables', labelEn: 'Timetables', labelUr: 'ٹائم ٹیبل', subfolders: [] },
  {
    moduleFolder: 'Attendance',
    labelEn: 'Attendance',
    labelUr: 'حاضری',
    subfolders: ['Daily Attendance', 'Monthly Registers', 'Attendance Reports'],
  },
  { moduleFolder: 'School Diary', labelEn: 'School Diary', labelUr: 'اسکول ڈائری', subfolders: [] },
  { moduleFolder: 'ID Cards', labelEn: 'ID Cards', labelUr: 'شناختی کارڈ', subfolders: [] },
  { moduleFolder: 'Signatures & Stamps', labelEn: 'Signatures & Stamps', labelUr: 'دستخط اور سٹمپ', subfolders: [] },
  { moduleFolder: 'School Logos', labelEn: 'School Logos', labelUr: 'اسکول لوگو', subfolders: [] },
  { moduleFolder: 'Themes & Backgrounds', labelEn: 'Themes & Backgrounds', labelUr: 'تھیمز اور پس منظر', subfolders: [] },
  { moduleFolder: 'Backups', labelEn: 'Backups', labelUr: 'بیک اپس', subfolders: [] },
  {
    moduleFolder: 'Admission',
    labelEn: 'Admission',
    labelUr: 'داخلہ',
    subfolders: ['Student Photos', 'Student ID Cards', 'Admission Forms', 'Admission Reports'],
  },
  {
    moduleFolder: 'Students',
    labelEn: 'Students',
    labelUr: 'طلبہ',
    subfolders: ['Student Profiles', 'Student Documents', 'Student Reports'],
  },
  { moduleFolder: 'Staff Data', labelEn: 'Staff Data', labelUr: 'اسٹاف ڈیٹا', subfolders: ['Staff Photos'] },
  {
    moduleFolder: 'Office Data',
    labelEn: 'Office Data',
    labelUr: 'آفس ڈیٹا',
    subfolders: ['PDF', 'Word Documents', 'Excel Files', 'Text Files', 'Images'],
  },
  {
    moduleFolder: 'My Scan',
    labelEn: 'My Scan',
    labelUr: 'مائی سکین',
    subfolders: ['PDF', 'Images', 'OCR Text', 'DOCX', 'Exports'],
  },
  {
    moduleFolder: 'Books',
    labelEn: 'Books',
    labelUr: 'کتب',
    subfolders: ['KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  },
  {
    moduleFolder: 'Guides',
    labelEn: 'Guides',
    labelUr: 'گائیڈز',
    subfolders: ['KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'],
  },
  { moduleFolder: 'PTC Fund', labelEn: 'PTC Fund', labelUr: 'پی ٹی سی فنڈ', subfolders: [] },
  { moduleFolder: 'Videos', labelEn: 'Videos', labelUr: 'ویڈیوز', subfolders: [] },
  { moduleFolder: 'SSR', labelEn: 'SSR', labelUr: 'ایس ایس آر', subfolders: [] },
  { moduleFolder: 'AI Teaching Suite', labelEn: 'AI Teaching Suite', labelUr: 'مصنوعی ذہانت', subfolders: [] },
  { moduleFolder: 'Reports', labelEn: 'Reports', labelUr: 'رپورٹس', subfolders: [] },
  { moduleFolder: 'Export', labelEn: 'Export', labelUr: 'ایکسپورٹ', subfolders: [] },
  { moduleFolder: 'Import', labelEn: 'Import', labelUr: 'امپورٹ', subfolders: [] },
  { moduleFolder: 'Backup', labelEn: 'Backup', labelUr: 'بیک اپ', subfolders: [] },
  { moduleFolder: 'Restore', labelEn: 'Restore', labelUr: 'ری سٹور', subfolders: [] },
  { moduleFolder: 'Fonts', labelEn: 'Fonts', labelUr: 'فونٹس', subfolders: [] },
  { moduleFolder: 'Customize', labelEn: 'Customize', labelUr: 'کسٹمائز', subfolders: [] },
  { moduleFolder: 'Storage', labelEn: 'Storage', labelUr: 'اسٹوریج', subfolders: [] },
  { moduleFolder: 'Other', labelEn: 'Other', labelUr: 'دیگر', subfolders: [] },
  { moduleFolder: 'Other Files', labelEn: 'Other Files', labelUr: 'دیگر فائلیں', subfolders: [] },
];

/**
 * Canonical module-wise + nested subfolder paths under "Downloads/GPS Chambai Kohat/".
 * Retains legacy top-level type folders for 100% backward compatibility.
 */
export const OFFICIAL_GPS_CHAMBAI_FOLDERS: string[] = [
  ...MODULE_FOLDER_TREE.flatMap((node) => [
    `${UNIFIED_ROOT_FOLDER}/${node.moduleFolder}`,
    ...node.subfolders.map((sub) => `${UNIFIED_ROOT_FOLDER}/${node.moduleFolder}/${sub}`),
  ]),
  'GPS Chambai Kohat/Gallery/Stickers',
  'GPS Chambai Kohat/Gallery/Files',
  'GPS Chambai Kohat/Gallery/Media',
  'GPS Chambai Kohat/Pictures',
  'GPS Chambai Kohat/Images',
  'GPS Chambai Kohat/PDF',
  'GPS Chambai Kohat/Documents',
  'GPS Chambai Kohat/Excel',
];

export const UNIFIED_SUBFOLDER_DESCRIPTIONS: Record<
  string,
  { labelEn: string; labelUr: string; purposeEn: string }
> = {
  'GPS Chambai Kohat/Pictures': {
    labelEn: 'Pictures',
    labelUr: 'پکچرز فولڈر',
    purposeEn: 'Camera photos, filtered shots, document scans & gallery images (.jpg, .png)',
  },
  'GPS Chambai Kohat/Images': {
    labelEn: 'Images',
    labelUr: 'تصاویر فولڈر',
    purposeEn: 'Student & staff photos, gallery pictures, JPG exports & scans (.jpg, .png, .webp)',
  },
  'GPS Chambai Kohat/Videos': {
    labelEn: 'Videos',
    labelUr: 'ویڈیوز فولڈر',
    purposeEn: 'Camera recordings & educational school videos (.mp4, .webm)',
  },
  'GPS Chambai Kohat/PDF': {
    labelEn: 'PDF',
    labelUr: 'پی ڈی ایف فولڈر',
    purposeEn: 'PDF documents, camera PDF scans, circulars, exam papers & printable A4 sheets (.pdf)',
  },
  'GPS Chambai Kohat/Documents': {
    labelEn: 'Documents',
    labelUr: 'دستاویزات فولڈر',
    purposeEn: 'Word (.doc, .docx) files, office notifications, orders & performas',
  },
  'GPS Chambai Kohat/Excel': {
    labelEn: 'Excel',
    labelUr: 'ایکسل فولڈر',
    purposeEn: 'Excel (.xlsx, .xls, .csv) registers, admission sheets & financial ledgers',
  },
  'GPS Chambai Kohat/Reports': {
    labelEn: 'Reports',
    labelUr: 'رپورٹس فولڈر',
    purposeEn: 'Attendance registers, semester exam results, enrolment & audit reports',
  },
  'GPS Chambai Kohat/Certificates': {
    labelEn: 'Certificates',
    labelUr: 'سرٹیفکیٹس فولڈر',
    purposeEn: 'School Leaving Certificates (SLC), Character & Merit Certificates',
  },
  'GPS Chambai Kohat/Export': {
    labelEn: 'Export',
    labelUr: 'ایکسپورٹ فولڈر',
    purposeEn: 'All exported PDFs, JPGs, Excel sheets, Word files, ID cards & reports',
  },
  'GPS Chambai Kohat/Import': {
    labelEn: 'Import',
    labelUr: 'امپورٹ فولڈر',
    purposeEn: 'Files imported from phone storage into school modules',
  },
  'GPS Chambai Kohat/Backup': {
    labelEn: 'Backup',
    labelUr: 'بیک اپ فولڈر',
    purposeEn: 'Full school ZIP backups, database backups, safety snapshots & records',
  },
  'GPS Chambai Kohat/Restore': {
    labelEn: 'Restore',
    labelUr: 'ری سٹور فولڈر',
    purposeEn: 'Backup packages staged or selected for safe database & file restoration',
  },
  'GPS Chambai Kohat/Fonts': {
    labelEn: 'Fonts',
    labelUr: 'فونٹس فولڈر',
    purposeEn: 'Imported Urdu & English font files (.ttf, .otf, .woff, .woff2)',
  },
  'GPS Chambai Kohat/Books': {
    labelEn: 'Books',
    labelUr: 'کتب فولڈر',
    purposeEn: 'KP Textbook Board PDF books, stock lists & demand/received records',
  },
  'GPS Chambai Kohat/Guides': {
    labelEn: 'Guides',
    labelUr: 'گائیڈز فولڈر',
    purposeEn: 'Teacher guides, lesson plans & curriculum teaching aids',
  },
  'GPS Chambai Kohat/PTC Fund': {
    labelEn: 'PTC Fund',
    labelUr: 'پی ٹی سی فنڈ فولڈر',
    purposeEn: 'PTC fund receipts, vouchers, student/class distributions, donations & ledgers',
  },
  'GPS Chambai Kohat/Other Files': {
    labelEn: 'Other Files',
    labelUr: 'دیگر فائلیں',
    purposeEn: 'General attachments and custom module files',
  },
  'GPS Chambai Kohat/My Scan': {
    labelEn: 'My Scan',
    labelUr: 'مائی سکین',
    purposeEn: 'Scanned documents, book pages, PDFs, OCR text & Word exports',
  },
  'GPS Chambai Kohat/My Scan/PDF': {
    labelEn: 'My Scan PDFs',
    labelUr: 'مائی سکین پی ڈی ایف',
    purposeEn: 'Multi-page PDF scans created in My Scan',
  },
  'GPS Chambai Kohat/My Scan/Images': {
    labelEn: 'My Scan Images',
    labelUr: 'مائی سکین تصاویر',
    purposeEn: 'Enhanced JPG and PNG scanned document pages',
  },
  'GPS Chambai Kohat/My Scan/OCR Text': {
    labelEn: 'My Scan OCR Text',
    labelUr: 'مائی سکین تحریر',
    purposeEn: 'Extracted UTF-8 OCR text (.txt) files',
  },
  'GPS Chambai Kohat/My Scan/DOCX': {
    labelEn: 'My Scan DOCX',
    labelUr: 'مائی سکین ورڈ',
    purposeEn: 'Editable Word (.docx) documents from My Scan',
  },
  'GPS Chambai Kohat/My Scan/Exports': {
    labelEn: 'My Scan Exports',
    labelUr: 'مائی سکین ایکسپورٹس',
    purposeEn: 'Complete ZIP document bundles & packaged exports',
  },
};

export function mapClassIdToFolderName(classId: string): string {
  const normalized = (classId || '').trim().toLowerCase();
  if (normalized.includes('kachi') || normalized === 'kg' || normalized.includes('kg ') || normalized.includes('ece')) {
    return 'KG';
  }
  if (normalized === 'c-1' || normalized.includes('1st') || normalized === 'class 1' || normalized === 'class 1st') {
    return 'Class 1';
  }
  if (normalized === 'c-2' || normalized.includes('2nd') || normalized === 'class 2' || normalized === 'class 2nd') {
    return 'Class 2';
  }
  if (normalized === 'c-3' || normalized.includes('3rd') || normalized === 'class 3' || normalized === 'class 3rd') {
    return 'Class 3';
  }
  if (normalized === 'c-4' || normalized.includes('4th') || normalized === 'class 4' || normalized === 'class 4th') {
    return 'Class 4';
  }
  if (normalized === 'c-5' || normalized.includes('5th') || normalized === 'class 5' || normalized === 'class 5th') {
    return 'Class 5';
  }
  return (classId || 'General').replace(/[/\\?%*:|"<>]/g, '_');
}

const DB_NAME = 'GpsChambaiDeviceStorageDB';
const DB_VERSION = 2;
const STORE_FILES = 'files';
const STORE_HANDLES = 'dir_handles';
const LOCAL_INDEX_KEY = 'gps_chambai_storage_folder_index';
const LOCAL_FILES_META_KEY = 'gps_chambai_storage_files_meta_v2';
const MIGRATION_FLAG_KEY = 'gps_chambai_unified_storage_migrated_v1_3_3';
const SAF_AUTH_STATUS_KEY = 'gps_chambai_phone_storage_auth_v1_1_0';
const HANDLE_RECORD_ID = 'gps_chambai_root_dir_handle';

function sanitizeFolderSegment(segment: string): string {
  return segment.trim().replace(/[\\?%*:|"<>]/g, '_');
}

function classifyOfficeDataSubfolder(mimeType: string, fileName: string, explicitSub?: string): string {
  const lowerSub = (explicitSub || '').trim().toLowerCase();
  if (lowerSub === 'pdf') return 'PDF';
  if (lowerSub === 'word documents' || lowerSub === 'word') return 'Word Documents';
  if (lowerSub === 'excel files' || lowerSub === 'excel') return 'Excel Files';
  if (lowerSub === 'text files' || lowerSub === 'text') return 'Text Files';
  if (lowerSub === 'images' || lowerSub === 'image') return 'Images';

  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  if (ext === 'pdf' || lowerMime.includes('pdf')) return 'PDF';
  if (['doc', 'docx', 'rtf'].includes(ext) || lowerMime.includes('word') || lowerMime.includes('rtf')) {
    return 'Word Documents';
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || lowerMime.includes('excel') || lowerMime.includes('spreadsheet') || lowerMime.includes('csv')) {
    return 'Excel Files';
  }
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext) || lowerMime.startsWith('image/')) {
    return 'Images';
  }
  if (['txt', 'md', 'json', 'log', 'xml'].includes(ext) || lowerMime.startsWith('text/plain')) {
    return 'Text Files';
  }
  return explicitSub ? sanitizeFolderSegment(explicitSub) : 'PDF';
}

/**
 * Maps any folder path (nested module paths, legacy paths, or dynamic custom module paths)
 * into the canonical "GPS Chambai Kohat/..." hierarchy without duplicate root folders.
 */
export function normalizeToUnifiedGpsChambaiFolder(
  rawFolderPath?: string,
  mimeType: string = '',
  fileName: string = ''
): string {
  let cleanRaw = (rawFolderPath || '').trim().replace(/^\/+|\/+$/g, '');
  cleanRaw = cleanRaw
    .replace(/^Internal Storage\/+/i, '')
    .replace(/^Downloads?\/+/i, '')
    .replace(/^Pictures\/+/i, '')
    .replace(/^GPS CHAMBAI KOHAT\/?/i, '')
    .replace(/^GPS CHAMBAI\/?/i, '');

  const rawSegments = cleanRaw
    .split('/')
    .map((s) => sanitizeFolderSegment(s))
    .filter(Boolean);

  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();

  if (rawSegments.length > 0) {
    const first = rawSegments[0];
    const firstLower = first.toLowerCase();
    const rest = rawSegments.slice(1);
    const restJoinedLower = rest.join('/').toLowerCase();

    // Generic / legacy default buckets -> let MIME/filename refine
    const isGenericLegacy =
      firstLower === 'general' ||
      firstLower === 'pdf & print records' ||
      firstLower === 'backup & restore' ||
      (firstLower === 'export' && rest.length === 0);

    if (!isGenericLegacy) {
      if (firstLower === 'admission') {
        const sub = rest[0]?.toLowerCase() || '';
        if (sub.includes('photo')) {
          return [UNIFIED_ROOT_FOLDER, 'Admission', 'Student Photos', ...rest.slice(1)].join('/');
        }
        if (sub.includes('id card')) {
          return [UNIFIED_ROOT_FOLDER, 'Admission', 'Student ID Cards', ...rest.slice(1)].join('/');
        }
        if (sub.includes('report')) {
          return [UNIFIED_ROOT_FOLDER, 'Admission', 'Admission Reports'].join('/');
        }
        if (sub.includes('document') || sub.includes('form')) {
          return [UNIFIED_ROOT_FOLDER, 'Admission', 'Admission Forms', ...rest.slice(1)].join('/');
        }
        return [UNIFIED_ROOT_FOLDER, 'Admission', ...rest].join('/');
      }

      if (firstLower === 'students' || firstLower === 'student') {
        const sub = rest[0]?.toLowerCase() || '';
        if (sub.includes('profile')) return `${UNIFIED_ROOT_FOLDER}/Students/Student Profiles`;
        if (sub.includes('report')) return `${UNIFIED_ROOT_FOLDER}/Students/Student Reports`;
        if (sub.includes('doc')) return `${UNIFIED_ROOT_FOLDER}/Students/Student Documents`;
        return [UNIFIED_ROOT_FOLDER, 'Students', ...rest].join('/');
      }

      if (firstLower === 'staff data' || firstLower === 'staff') {
        return [UNIFIED_ROOT_FOLDER, 'Staff Data', ...rest].join('/');
      }

      if (firstLower === 'attendance' || firstLower === 'student attendance') {
        const sub = restJoinedLower;
        if (sub.includes('daily')) return `${UNIFIED_ROOT_FOLDER}/Attendance/Daily Attendance`;
        if (sub.includes('register')) return `${UNIFIED_ROOT_FOLDER}/Attendance/Monthly Registers`;
        if (sub.includes('report')) return `${UNIFIED_ROOT_FOLDER}/Attendance/Attendance Reports`;
        return rest.length > 0
          ? [UNIFIED_ROOT_FOLDER, 'Attendance', ...rest].join('/')
          : `${UNIFIED_ROOT_FOLDER}/Attendance`;
      }

      if (firstLower === 'examination' || firstLower === 'exam' || firstLower === 'results') {
        return [UNIFIED_ROOT_FOLDER, 'Examination', ...rest].join('/');
      }

      if (firstLower === 'office data') {
        const sub = classifyOfficeDataSubfolder(mimeType, fileName, rest[0]);
        return `${UNIFIED_ROOT_FOLDER}/Office Data/${sub}`;
      }

      if (firstLower === 'my scan' || firstLower === 'myscan' || firstLower.startsWith('myscan_')) {
        const subJoined = `${firstLower} ${restJoinedLower}`;
        if (subJoined.includes('ocr') && ext === 'txt') {
          return `${UNIFIED_ROOT_FOLDER}/My Scan/OCR Text`;
        }
        if (subJoined.includes('ocr text') || ext === 'txt') {
          return `${UNIFIED_ROOT_FOLDER}/My Scan/OCR Text`;
        }
        if (subJoined.includes('docx') || subJoined.includes('doc') || ext === 'docx' || ext === 'doc') {
          return `${UNIFIED_ROOT_FOLDER}/My Scan/DOCX`;
        }
        if (subJoined.includes('zip') || subJoined.includes('export') || ext === 'zip') {
          return `${UNIFIED_ROOT_FOLDER}/My Scan/Exports`;
        }
        if (
          subJoined.includes('image') ||
          ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ||
          lowerMime.startsWith('image/')
        ) {
          return `${UNIFIED_ROOT_FOLDER}/My Scan/Images`;
        }
        return `${UNIFIED_ROOT_FOLDER}/My Scan/PDF`;
      }

      if (firstLower === 'books & guides') {
        const sub = rest[0]?.toLowerCase() || '';
        if (sub === 'guides' || sub === 'guide') {
          return [UNIFIED_ROOT_FOLDER, 'Guides', ...rest.slice(1)].join('/');
        }
        if (sub.includes('demand')) {
          return `${UNIFIED_ROOT_FOLDER}/Books/Book Demand`;
        }
        return [UNIFIED_ROOT_FOLDER, 'Books', ...rest.slice(sub === 'books' ? 1 : 0)].join('/');
      }

      if (firstLower === 'books' || firstLower === 'book') {
        const mappedRest = rest.map((seg, idx) =>
          idx === 0 ? mapClassIdToFolderName(seg) : seg
        );
        return [UNIFIED_ROOT_FOLDER, 'Books', ...mappedRest].join('/');
      }

      if (firstLower === 'guides' || firstLower === 'guide' || firstLower === 'lesson plans') {
        const mappedRest = rest.map((seg, idx) =>
          idx === 0 ? mapClassIdToFolderName(seg) : seg
        );
        return [UNIFIED_ROOT_FOLDER, 'Guides', ...mappedRest].join('/');
      }

      if (firstLower.includes('ptc')) {
        return [UNIFIED_ROOT_FOLDER, 'PTC Fund', ...rest].join('/');
      }

      if (firstLower === 'gallery' || firstLower === 'camera') {
        const sub0 = rest[0]?.toLowerCase() || '';
        if (sub0 === 'stickers' || sub0 === 'files' || sub0 === 'media') {
          return [UNIFIED_ROOT_FOLDER, 'Gallery', ...rest].join('/');
        }
        if (restJoinedLower.includes('video')) return `${UNIFIED_ROOT_FOLDER}/Gallery/Media/Videos`;
        return [UNIFIED_ROOT_FOLDER, 'Gallery', ...rest].join('/');
      }

      if (firstLower === 'report cards' || firstLower === 'report card' || firstLower === 'dmc') {
        const mappedRest = rest.map((seg, idx) => {
          if (idx === 0) {
            const cls = mapClassIdToFolderName(seg);
            return cls === 'KG' ? 'Class KG' : cls;
          }
          return seg;
        });
        return [UNIFIED_ROOT_FOLDER, 'Report Cards', ...mappedRest].join('/');
      }

      if (firstLower === 'award lists' || firstLower === 'award list') {
        return [UNIFIED_ROOT_FOLDER, 'Award Lists', ...rest].join('/');
      }

      if (firstLower === 'students records' || firstLower === 'student records') {
        return [UNIFIED_ROOT_FOLDER, 'Students Records', ...rest].join('/');
      }

      if (firstLower === 'timetables' || firstLower === 'timetable') {
        return [UNIFIED_ROOT_FOLDER, 'Timetables', ...rest].join('/');
      }

      if (firstLower === 'id cards' || firstLower === 'id card') {
        return [UNIFIED_ROOT_FOLDER, 'ID Cards', ...rest].join('/');
      }

      if (firstLower === 'signatures & stamps' || firstLower === 'signatures') {
        return [UNIFIED_ROOT_FOLDER, 'Signatures & Stamps', ...rest].join('/');
      }

      if (firstLower === 'school logos') {
        return [UNIFIED_ROOT_FOLDER, 'School Logos', ...rest].join('/');
      }

      if (firstLower === 'themes & backgrounds' || firstLower === 'themes') {
        return [UNIFIED_ROOT_FOLDER, 'Themes & Backgrounds', ...rest].join('/');
      }

      if (firstLower === 'backups') {
        return [UNIFIED_ROOT_FOLDER, 'Backups', ...rest].join('/');
      }

      if (firstLower === 'videos' || firstLower === 'video') {
        return [UNIFIED_ROOT_FOLDER, 'Videos', ...rest].join('/');
      }

      if (firstLower === 'school diary' || firstLower === 'daily diary') {
        return [UNIFIED_ROOT_FOLDER, 'School Diary', ...rest].join('/');
      }

      if (firstLower === 'ssr') {
        return [UNIFIED_ROOT_FOLDER, 'SSR', ...rest].join('/');
      }

      if (firstLower.includes('ai teaching')) {
        return [UNIFIED_ROOT_FOLDER, 'AI Teaching Suite', ...rest].join('/');
      }

      if (firstLower.includes('certificate') || firstLower === 'slc') {
        return [UNIFIED_ROOT_FOLDER, 'Certificates', ...rest].join('/');
      }

      if (firstLower === 'class' || firstLower === 'classes') {
        const mappedRest = rest.map((seg, idx) =>
          idx === 0 ? mapClassIdToFolderName(seg) : seg
        );
        return [UNIFIED_ROOT_FOLDER, 'Students', ...mappedRest].join('/');
      }

      if (firstLower === 'customize' || firstLower === 'theme') {
        return [UNIFIED_ROOT_FOLDER, 'Customize', ...rest].join('/');
      }

      if (firstLower === 'storage') {
        return [UNIFIED_ROOT_FOLDER, 'Storage', ...rest].join('/');
      }

      if (firstLower === 'other files') {
        return [UNIFIED_ROOT_FOLDER, 'Other Files', ...rest].join('/');
      }

      if (firstLower === 'other') {
        return [UNIFIED_ROOT_FOLDER, 'Other', ...rest].join('/');
      }

      // Preserve canonical top-level folders or dynamic custom modules automatically!
      return [UNIFIED_ROOT_FOLDER, first, ...rest].join('/');
    }
  }

  const lowerRaw = cleanRaw.toLowerCase();
  if (lowerRaw.includes('restore')) return `${UNIFIED_ROOT_FOLDER}/Restore`;
  if (lowerRaw.includes('backup') || fileName.toLowerCase().includes('backup')) {
    return `${UNIFIED_ROOT_FOLDER}/Backup`;
  }
  if (lowerRaw.includes('font') || ['ttf', 'otf', 'woff', 'woff2'].includes(ext) || lowerMime.includes('font')) {
    return `${UNIFIED_ROOT_FOLDER}/Fonts`;
  }
  if (lowerRaw.includes('certificate') || lowerRaw.includes('slc')) {
    return `${UNIFIED_ROOT_FOLDER}/Certificates`;
  }
  if (lowerRaw.includes('video') || lowerMime.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', '3gp'].includes(ext)) {
    return `${UNIFIED_ROOT_FOLDER}/Videos`;
  }
  if (lowerRaw.includes('excel') || ['xls', 'xlsx', 'csv'].includes(ext) || lowerMime.includes('excel') || lowerMime.includes('spreadsheet')) {
    return `${UNIFIED_ROOT_FOLDER}/Excel`;
  }
  if (lowerRaw.includes('pdf') || ext === 'pdf' || lowerMime === 'application/pdf') {
    return `${UNIFIED_ROOT_FOLDER}/PDF`;
  }
  if (lowerMime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return `${UNIFIED_ROOT_FOLDER}/Images`;
  }
  if (lowerRaw.includes('report')) return `${UNIFIED_ROOT_FOLDER}/Reports`;
  if (lowerRaw.includes('export')) return `${UNIFIED_ROOT_FOLDER}/Export`;
  if (lowerRaw.includes('import')) return `${UNIFIED_ROOT_FOLDER}/Import`;
  if (['doc', 'docx', 'rtf', 'ppt', 'pptx', 'txt'].includes(ext) || lowerMime.includes('word') || lowerMime.includes('rtf')) {
    return `${UNIFIED_ROOT_FOLDER}/Documents`;
  }
  return `${UNIFIED_ROOT_FOLDER}/Other Files`;
}

function readMetaCache(): StoredFileRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_FILES_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMetaCache(list: StoredFileRecord[]): void {
  try {
    // Store lightweight metadata (without full dataUrl payload) in localStorage for instant sync queries
    const slim = list.slice(0, 600).map((item) => ({
      ...item,
      dataUrl: '',
    }));
    localStorage.setItem(LOCAL_FILES_META_KEY, JSON.stringify(slim));
  } catch {
    // ignore quota limits
  }
}

function upsertMetaCacheEntry(entry: StoredFileRecord): void {
  const list = readMetaCache().filter((item) => item.id !== entry.id);
  writeMetaCache([{ ...entry, dataUrl: '' }, ...list]);
}

function removeMetaCacheEntry(id: string): void {
  const list = readMetaCache().filter((item) => item.id !== id);
  writeMetaCache(list);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        const store = db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        store.createIndex('folderPath', 'folderPath', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveDirectoryHandleToIdb(handle: any): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).put(handle, HANDLE_RECORD_ID);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // ignore if browser blocks structured cloning of handle
  }
}

async function getDirectoryHandleFromIdb(): Promise<any | null> {
  try {
    const db = await openDatabase();
    return await new Promise<any | null>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).get(HANDLE_RECORD_ID);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

async function ensureNestedDirectoryHandle(
  rootHandle: any,
  relativeSubPath: string,
  create: boolean = true
): Promise<any | null> {
  if (!rootHandle) return null;
  const cleanRel = relativeSubPath
    .replace(/^GPS Chambai Kohat\/+/i, '')
    .replace(/^GPS CHAMBAI\/+/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (!cleanRel) return rootHandle;
  const segments = cleanRel.split('/').filter(Boolean);
  let current = rootHandle;
  for (const seg of segments) {
    current = await current.getDirectoryHandle(seg, { create });
  }
  return current;
}

function dataUrlOrStringToBlob(dataUrlOrContent: string | Blob, mimeType: string): Blob {
  if (dataUrlOrContent instanceof Blob) return dataUrlOrContent;
  if (typeof dataUrlOrContent === 'string' && dataUrlOrContent.startsWith('data:')) {
    const parts = dataUrlOrContent.split(',');
    const meta = parts[0] || '';
    const base64 = parts[1] || '';
    const mimeMatch = meta.match(/data:([^;]+)/);
    const resolvedMime = mimeMatch ? mimeMatch[1] : mimeType || 'application/octet-stream';
    try {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: resolvedMime });
    } catch {
      return new Blob([dataUrlOrContent], { type: resolvedMime });
    }
  }
  return new Blob([String(dataUrlOrContent)], { type: mimeType || 'text/plain;charset=utf-8' });
}

function blobToBase64Raw(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : '');
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

export interface SaveFileToFolderParams {
  folderPath: string;
  fileName: string;
  dataUrlOrContent?: string | Blob;
  dataUrl?: string;
  data?: string | Blob;
  mimeType?: string;
  moduleName?: string;
  moduleSource?: string;
  sourceModule?: string;
  sizeBytes?: number;
  classId?: string;
  subject?: string;
  description?: string;
  scanDocId?: string;
  documentType?: string;
  pageCount?: number;
  formattedTime?: string;
  existingId?: string;
  overwrite?: boolean;
}

export const StorageFolderService = {
  mapClassIdToFolderName,

  formatFileSize(bytes: number): string {
    const safeBytes = Number(bytes) || 0;
    if (safeBytes < 1024) return `${safeBytes} B`;
    const kb = safeBytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(2)} MB`;
  },

  /**
   * Initializes the unified GPS CHAMBAI folder structure and safely migrates
   * any files stored in legacy folders without deleting existing files.
   */
  initFolderStructure(): string[] {
    try {
      localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(OFFICIAL_GPS_CHAMBAI_FOLDERS));
      const bridge = (window as any).AndroidBridge;
      if (bridge?.initFolders) {
        bridge.initFolders(JSON.stringify(OFFICIAL_GPS_CHAMBAI_FOLDERS));
      }
      if (bridge?.ensureDownloadsHierarchy) {
        bridge.ensureDownloadsHierarchy(JSON.stringify(OFFICIAL_GPS_CHAMBAI_FOLDERS));
      }
      this.migrateLegacyFilesToUnifiedFolders().catch(() => {});
    } catch {
      // ignore storage quota errors
    }
    return OFFICIAL_GPS_CHAMBAI_FOLDERS;
  },

  /** Backward-compatible alias called in App.tsx */
  initFolders(): string[] {
    return this.initFolderStructure();
  },

  getAllFolders(): string[] {
    return OFFICIAL_GPS_CHAMBAI_FOLDERS;
  },

  /**
   * Non-destructive migration of any existing files from old multi-folder paths
   * into the 15 canonical "GPS CHAMBAI/..." subfolders.
   */
  async migrateLegacyFilesToUnifiedFolders(): Promise<number> {
    try {
      const db = await openDatabase();
      const allFiles: StoredFileEntry[] = await new Promise((resolve) => {
        const tx = db.transaction(STORE_FILES, 'readonly');
        const req = tx.objectStore(STORE_FILES).getAll();
        req.onsuccess = () => resolve((req.result as StoredFileEntry[]) || []);
        req.onerror = () => resolve([]);
      });

      let migratedCount = 0;
      const officialSet = new Set(OFFICIAL_GPS_CHAMBAI_FOLDERS);
      const toUpdate: StoredFileEntry[] = [];
      const normalizedList: StoredFileRecord[] = [];

      for (const entry of allFiles) {
        const sizeVal = entry.sizeBytes ?? entry.fileSize ?? 0;
        if (!officialSet.has(entry.folderPath)) {
          const mappedFolder = normalizeToUnifiedGpsChambaiFolder(
            entry.folderPath,
            entry.mimeType,
            entry.fileName
          );
          const updated: StoredFileRecord = {
            ...entry,
            originalFolderPath: entry.originalFolderPath || entry.folderPath,
            folderPath: mappedFolder,
            sizeBytes: sizeVal,
            fileSize: sizeVal,
          };
          toUpdate.push(updated);
          normalizedList.push(updated);
          migratedCount++;
        } else {
          normalizedList.push({
            ...entry,
            sizeBytes: sizeVal,
            fileSize: sizeVal,
          });
        }
      }

      if (toUpdate.length > 0) {
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          const store = tx.objectStore(STORE_FILES);
          for (const item of toUpdate) {
            store.put(item);
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        window.dispatchEvent(new CustomEvent('gps-storage-updated'));
      }

      normalizedList.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      writeMetaCache(normalizedList);

      db.close();
      localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
      return migratedCount;
    } catch {
      return 0;
    }
  },

  /**
   * Returns current phone storage authorization status (Android SAF, Web File System Access API, or App Sandbox).
   */
  async getPhoneStorageConnectionStatus(): Promise<PhoneStorageConnectionStatus> {
    try {
      const bridge = (window as any).AndroidBridge;
      if (bridge) {
        let savedMeta: any = null;
        try {
          const raw = localStorage.getItem(SAF_AUTH_STATUS_KEY);
          if (raw) savedMeta = JSON.parse(raw);
        } catch {
          // ignore
        }
        const hasSaf =
          typeof bridge.hasSafFolderTreePermission === 'function'
            ? Boolean(bridge.hasSafFolderTreePermission())
            : true;
        return {
          isConnected: hasSaf || Boolean(savedMeta?.isConnected),
          mode: 'android_saf',
          directoryName: 'GPS Chambai Kohat',
          displayPath: UNIFIED_DISPLAY_ROOT,
          authorizedAt: savedMeta?.authorizedAt || new Date().toISOString(),
          subfoldersReady: true,
        };
      }

      const handle = await getDirectoryHandleFromIdb();
      if (handle && typeof handle.queryPermission === 'function') {
        const perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          return {
            isConnected: true,
            mode: 'web_fsa',
            directoryName: handle.name || 'GPS Chambai Kohat',
            displayPath: `${UNIFIED_DISPLAY_ROOT} (${handle.name})`,
            subfoldersReady: true,
          };
        }
      }

      const rawMeta = localStorage.getItem(SAF_AUTH_STATUS_KEY);
      if (rawMeta) {
        const parsed = JSON.parse(rawMeta);
        if (parsed && parsed.isConnected) {
          return {
            ...parsed,
            directoryName: 'GPS Chambai Kohat',
            displayPath: UNIFIED_DISPLAY_ROOT,
          };
        }
      }
    } catch {
      // ignore
    }

    return {
      isConnected: false,
      mode: 'indexeddb_sandbox',
      directoryName: 'GPS Chambai Kohat',
      displayPath: UNIFIED_DISPLAY_ROOT,
      subfoldersReady: true,
    };
  },

  /**
   * Prompts the user with a real OS folder picker (Android SAF / Chromium showDirectoryPicker)
   * starting in Downloads to grant persistent read/write access to "Downloads/GPS Chambai Kohat/"
   * and automatically creates all organized subfolders inside it.
   */
  async authorizeRealPhoneGpsChambaiFolder(): Promise<{
    ok: boolean;
    status: PhoneStorageConnectionStatus;
    message: string;
  }> {
    try {
      const bridge = (window as any).AndroidBridge;
      if (bridge) {
        if (typeof bridge.requestFolderTreePermission === 'function') {
          const authResult = await new Promise<{ status: string; errorMessage?: string }>((resolve) => {
            let settled = false;
            const timer = window.setTimeout(() => {
              if (!settled) {
                settled = true;
                resolve({ status: 'fallback_ok' });
              }
            }, 60000);
            (window as any).__gpsFolderTreeCallback = (payload: any) => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              resolve(payload || { status: 'error' });
            };
            bridge.requestFolderTreePermission();
          });
          if (authResult?.status === 'cancelled') {
            const current = await this.getPhoneStorageConnectionStatus();
            return {
              ok: false,
              status: current,
              message: 'Folder authorization was cancelled by user.',
            };
          }
        }
        bridge.initFolders?.(JSON.stringify(OFFICIAL_GPS_CHAMBAI_FOLDERS));
        bridge.ensureDownloadsHierarchy?.(JSON.stringify(OFFICIAL_GPS_CHAMBAI_FOLDERS));
        const status: PhoneStorageConnectionStatus = {
          isConnected: true,
          mode: 'android_saf',
          directoryName: 'GPS Chambai Kohat',
          displayPath: UNIFIED_DISPLAY_ROOT,
          authorizedAt: new Date().toISOString(),
          subfoldersReady: true,
        };
        localStorage.setItem(SAF_AUTH_STATUS_KEY, JSON.stringify(status));
        await this.syncAllStoredFilesToAuthorizedDirectory();
        window.dispatchEvent(new CustomEvent('gps-storage-updated'));
        return {
          ok: true,
          status,
          message:
            'Authorized Downloads/GPS Chambai Kohat/ on Android device and created all subfolders.',
        };
      }

      const showDirPicker = (window as any).showDirectoryPicker;
      if (typeof showDirPicker === 'function') {
        const selectedHandle = await showDirPicker({
          id: 'gps_chambai_kohat_downloads_root',
          mode: 'readwrite',
          startIn: 'downloads',
        });

        let gpsRootHandle = selectedHandle;
        const normalizedSel = (selectedHandle.name || '').toUpperCase().replace(/[_-]/g, ' ');
        if (normalizedSel !== 'GPS CHAMBAI KOHAT') {
          try {
            gpsRootHandle = await selectedHandle.getDirectoryHandle('GPS Chambai Kohat', {
              create: true,
            });
          } catch {
            gpsRootHandle = selectedHandle;
          }
        }

        for (const folderPath of OFFICIAL_GPS_CHAMBAI_FOLDERS) {
          try {
            await ensureNestedDirectoryHandle(gpsRootHandle, folderPath, true);
          } catch {
            // ignore individual subfolder creation warnings
          }
        }

        await saveDirectoryHandleToIdb(gpsRootHandle);

        const status: PhoneStorageConnectionStatus = {
          isConnected: true,
          mode: 'web_fsa',
          directoryName: gpsRootHandle.name || 'GPS Chambai Kohat',
          displayPath: UNIFIED_DISPLAY_ROOT,
          authorizedAt: new Date().toISOString(),
          subfoldersReady: true,
        };
        localStorage.setItem(SAF_AUTH_STATUS_KEY, JSON.stringify(status));

        await this.syncAllStoredFilesToAuthorizedDirectory(gpsRootHandle);
        window.dispatchEvent(new CustomEvent('gps-storage-updated'));

        return {
          ok: true,
          status,
          message:
            'Connected to phone storage folder "Downloads/GPS Chambai Kohat/" and created all subfolders.',
        };
      }

      this.initFolderStructure();
      const fallbackStatus: PhoneStorageConnectionStatus = {
        isConnected: true,
        mode: 'indexeddb_sandbox',
        directoryName: 'GPS Chambai Kohat',
        displayPath: UNIFIED_DISPLAY_ROOT,
        authorizedAt: new Date().toISOString(),
        subfoldersReady: true,
      };
      localStorage.setItem(SAF_AUTH_STATUS_KEY, JSON.stringify(fallbackStatus));
      window.dispatchEvent(new CustomEvent('gps-storage-updated'));
      return {
        ok: true,
        status: fallbackStatus,
        message:
          'Unified Downloads/GPS Chambai Kohat/ folder structure is active. All PDF, Word, Excel, JPG & Video exports save into GPS Chambai Kohat.',
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        const current = await this.getPhoneStorageConnectionStatus();
        return {
          ok: false,
          status: current,
          message: 'Folder authorization was cancelled by user.',
        };
      }
      const current = await this.getPhoneStorageConnectionStatus();
      return {
        ok: false,
        status: current,
        message: 'Could not authorize folder access. Please try again.',
      };
    }
  },

  async checkFileExistsInFolder(folderPath: string, fileName: string): Promise<boolean> {
    const canonical = normalizeToUnifiedGpsChambaiFolder(folderPath, '', fileName);
    const safeName = (fileName || '').trim().replace(/[/\\?%*:|"<>]/g, '_');
    if (!safeName) return false;

    try {
      const bridge = (window as any).AndroidBridge;
      if (bridge?.checkDownloadsFileExists) {
        if (bridge.checkDownloadsFileExists(canonical, safeName)) return true;
      }
      const rootHandle = await getDirectoryHandleFromIdb();
      if (rootHandle && typeof rootHandle.queryPermission === 'function') {
        const perm = await rootHandle.queryPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          const subHandle = await ensureNestedDirectoryHandle(rootHandle, canonical, false);
          if (subHandle) {
            try {
              await subHandle.getFileHandle(safeName, { create: false });
              return true;
            } catch {
              // not found in Web FSA handle
            }
          }
        }
      }
      const existing = await this.getFilesByFolder(canonical);
      return existing.some(
        (f) => f.folderPath === canonical && f.fileName.toLowerCase() === safeName.toLowerCase()
      );
    } catch {
      return false;
    }
  },

  async writeFileToAuthorizedDirectory(
    canonicalFolderPath: string,
    fileName: string,
    dataUrlOrContent: string | Blob,
    mimeType: string,
    overwrite: boolean = true
  ): Promise<boolean> {
    let wroteAny = false;
    try {
      const bridge = (window as any).AndroidBridge;
      if (bridge?.saveFileToDownloadsSubfolder) {
        const blob = dataUrlOrStringToBlob(dataUrlOrContent, mimeType);
        const b64 = await blobToBase64Raw(blob);
        if (b64) {
          const rawRes = bridge.saveFileToDownloadsSubfolder(
            canonicalFolderPath,
            fileName,
            mimeType,
            b64,
            overwrite
          );
          try {
            const parsed = JSON.parse(rawRes);
            if (parsed?.ok) wroteAny = true;
          } catch {
            // ignore JSON parse errors
          }
        }
      }
    } catch {
      // ignore Android write fallback
    }

    try {
      const rootHandle = await getDirectoryHandleFromIdb();
      if (!rootHandle || typeof rootHandle.queryPermission !== 'function') return wroteAny;
      const perm = await rootHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') return wroteAny;

      const subHandle = await ensureNestedDirectoryHandle(rootHandle, canonicalFolderPath, true);
      if (!subHandle) return wroteAny;
      const fileHandle = await subHandle.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      const blob = dataUrlOrStringToBlob(dataUrlOrContent, mimeType);
      await writable.write(blob);
      await writable.close();
      return true;
    } catch {
      return wroteAny;
    }
  },

  async syncAllStoredFilesToAuthorizedDirectory(rootHandleOverride?: any): Promise<number> {
    try {
      const rootHandle = rootHandleOverride || (await getDirectoryHandleFromIdb());
      if (!rootHandle) return 0;
      const allFiles = await this.getAllFiles();
      let count = 0;
      for (const file of allFiles) {
        const canonical = normalizeToUnifiedGpsChambaiFolder(
          file.folderPath,
          file.mimeType,
          file.fileName
        );
        try {
          const subHandle = await ensureNestedDirectoryHandle(rootHandle, canonical, true);
          if (!subHandle) continue;
          const fileHandle = await subHandle.getFileHandle(file.fileName, { create: true });
          const writable = await fileHandle.createWritable();
          const blob = dataUrlOrStringToBlob(file.dataUrl, file.mimeType);
          await writable.write(blob);
          await writable.close();
          count++;
        } catch {
          // ignore individual file errors
        }
      }
      return count;
    } catch {
      return 0;
    }
  },

  /**
   * Saves a file into one of the 15 unified "GPS CHAMBAI/..." folders in IndexedDB
   * AND writes to the authorized phone storage folder when connected.
   */
  async saveFileToFolder(params: SaveFileToFolderParams): Promise<StoredFileRecord> {
    const rawContent = params.dataUrlOrContent ?? params.dataUrl ?? params.data ?? '';
    const resolvedMime = params.mimeType || 'application/octet-stream';
    const resolvedModule = params.moduleName || params.moduleSource || params.sourceModule || 'General';

    let dataUrl = '';
    let sizeBytes = params.sizeBytes || 0;

    if (rawContent instanceof Blob) {
      sizeBytes = rawContent.size;
      dataUrl = await new Promise<string>((res, rej) => {
        const reader = new FileReader();
        reader.onloadend = () => res((reader.result as string) || '');
        reader.onerror = () => rej(reader.error);
        reader.readAsDataURL(rawContent);
      });
    } else if (typeof rawContent === 'string' && rawContent.startsWith('data:')) {
      dataUrl = rawContent;
      if (!sizeBytes) {
        const base64Part = dataUrl.split(',')[1] || '';
        sizeBytes = Math.round((base64Part.length * 3) / 4);
      }
    } else {
      const blob = new Blob([String(rawContent)], { type: resolvedMime });
      sizeBytes = sizeBytes || blob.size;
      dataUrl = await new Promise<string>((res, rej) => {
        const reader = new FileReader();
        reader.onloadend = () => res((reader.result as string) || '');
        reader.onerror = () => rej(reader.error);
        reader.readAsDataURL(blob);
      });
    }

    const canonicalFolder = normalizeToUnifiedGpsChambaiFolder(
      params.folderPath,
      resolvedMime,
      params.fileName
    );
    const safeFileName = (params.fileName || 'File').replace(/[/\\?%*:|"<>]/g, '_');
    const dotIdx = safeFileName.lastIndexOf('.');
    const ext = dotIdx > 0 ? safeFileName.slice(dotIdx).toLowerCase() : '';
    const now = new Date();
    const nowIso = now.toISOString();
    const defaultFormattedTime =
      params.formattedTime || DateFormatter.formatDateTime(now);

    let resolvedId = params.existingId || `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let uniqueFileName = safeFileName;

    try {
      const existingAll = await this.getAllFiles();
      if (params.scanDocId) {
        const matchSameScan = existingAll.find(
          (f) =>
            f.scanDocId === params.scanDocId &&
            (f.extension || '').toLowerCase() === ext
        );
        if (matchSameScan) {
          resolvedId = matchSameScan.id;
        }
      }
      // Reuse existing record ID if overwrite requested
      if (params.overwrite) {
        const sameTarget = existingAll.find(
          (f) =>
            f.folderPath === canonicalFolder &&
            f.fileName.toLowerCase() === uniqueFileName.toLowerCase()
        );
        if (sameTarget) {
          resolvedId = sameTarget.id;
        }
      } else {
        // Ensure unique non-overwriting filename when saving a distinct document
        const collidesOther = existingAll.some(
          (f) =>
            f.id !== resolvedId &&
            f.folderPath === canonicalFolder &&
            f.fileName.toLowerCase() === uniqueFileName.toLowerCase()
        );
        if (collidesOther && params.scanDocId) {
          const stem = dotIdx > 0 ? safeFileName.slice(0, dotIdx) : safeFileName;
          const stamp = nowIso.replace(/[-:T.Z]/g, '').slice(0, 14);
          uniqueFileName = `${stem}_${stamp}${ext}`;
        }
      }
    } catch {
      // ignore pre-check errors
    }

    const entry: StoredFileRecord = {
      id: resolvedId,
      folderPath: canonicalFolder,
      originalFolderPath: params.folderPath,
      fileName: uniqueFileName,
      extension: ext,
      mimeType: resolvedMime,
      sizeBytes,
      fileSize: sizeBytes,
      dataUrl,
      storageUri: `${canonicalFolder}/${uniqueFileName}`,
      createdAt: nowIso,
      lastVerifiedAt: nowIso,
      availabilityStatus: 'available',
      moduleName: resolvedModule,
      sourceModule: params.sourceModule || resolvedModule,
      classId: params.classId,
      subject: params.subject,
      description: params.description,
      scanDocId: params.scanDocId,
      documentType: params.documentType,
      pageCount: params.pageCount,
      formattedTime: defaultFormattedTime,
    };

    try {
      const syncedDisk = await this.writeFileToAuthorizedDirectory(
        canonicalFolder,
        uniqueFileName,
        rawContent,
        resolvedMime,
        params.overwrite ?? true
      ).catch(() => false);
      if (syncedDisk) {
        entry.syncedToAuthorizedFolder = true;
      }

      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_FILES, 'readwrite');
        const store = tx.objectStore(STORE_FILES);
        store.put(entry);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });

      upsertMetaCacheEntry(entry);

      window.dispatchEvent(
        new CustomEvent('gps-storage-updated', { detail: { folderPath: canonicalFolder } })
      );
    } catch (e) {
      console.warn('IndexedDB storage save fallback:', e);
    }

    return entry;
  },

  /**
   * Verified upsert for My Scan documents into Office Files (IndexedDB) + optional authorized Web FSA directory.
   */
  async upsertScanFileVerified(params: SaveFileToFolderParams): Promise<{
    record: StoredFileRecord;
    officeFilesVerified: boolean;
    phoneDirectoryWritten: boolean;
    error?: string;
  }> {
    try {
      const record = await this.saveFileToFolder(params);
      const readBack = await this.getFileDataUrl(record.id);
      const officeFilesVerified = Boolean(readBack && readBack.length > 0);
      return {
        record,
        officeFilesVerified,
        phoneDirectoryWritten: Boolean(record.syncedToAuthorizedFolder),
        error: officeFilesVerified ? undefined : 'IndexedDB verification readback failed',
      };
    } catch (err) {
      const canonicalFolder = normalizeToUnifiedGpsChambaiFolder(
        params.folderPath,
        params.mimeType || 'application/octet-stream',
        params.fileName
      );
      return {
        record: {
          id: `file-failed-${Date.now()}`,
          folderPath: canonicalFolder,
          fileName: params.fileName,
          mimeType: params.mimeType || 'application/octet-stream',
          sizeBytes: params.sizeBytes || 0,
          fileSize: params.sizeBytes || 0,
          dataUrl: '',
          createdAt: new Date().toISOString(),
          moduleName: params.moduleName || 'My Scan',
          sourceModule: params.sourceModule || 'My Scan',
        },
        officeFilesVerified: false,
        phoneDirectoryWritten: false,
        error: err instanceof Error ? err.message : 'Failed to save to Office Files',
      };
    }
  },

  /** Backward-compatible convenience helper used by ProfileCvA4View and HomeCustomizationModal */
  async saveDataUrlFile(
    folderPath: string,
    fileName: string,
    dataUrl: string,
    mimeType: string = 'image/jpeg',
    moduleName: string = 'General'
  ): Promise<StoredFileRecord> {
    return this.saveFileToFolder({
      folderPath,
      fileName,
      dataUrlOrContent: dataUrl,
      mimeType,
      moduleName,
    });
  },

  /** Synchronous folder metadata lookup for modules like SsrModule & ClassModule */
  getFilesInFolder(folderPath: string): StoredFileRecord[] {
    const allMeta = readMetaCache();
    const targetLower = (folderPath || '').trim().toLowerCase();
    const canonicalTarget = normalizeToUnifiedGpsChambaiFolder(folderPath).toLowerCase();
    return allMeta.filter((f) => {
      const fp = (f.folderPath || '').toLowerCase();
      const orig = (f.originalFolderPath || '').toLowerCase();
      return (
        orig === targetLower ||
        orig.endsWith('/' + targetLower) ||
        orig.includes(targetLower) ||
        fp === canonicalTarget
      );
    });
  },

  /** Retrieves a single file's Base64 DataURL from IndexedDB by ID */
  async getFileDataUrl(id: string): Promise<string | null> {
    try {
      const db = await openDatabase();
      return await new Promise<string | null>((resolve) => {
        const tx = db.transaction(STORE_FILES, 'readonly');
        const req = tx.objectStore(STORE_FILES).get(id);
        req.onsuccess = () => {
          db.close();
          const rec = req.result as StoredFileEntry | undefined;
          resolve(rec?.dataUrl || null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      });
    } catch {
      return null;
    }
  },

  /** Renames a stored file in IndexedDB and metadata cache */
  async renameFile(id: string, newFileName: string): Promise<boolean> {
    const safeName = (newFileName || '').trim().replace(/[/\\?%*:|"<>]/g, '_');
    if (!safeName) return false;
    try {
      const db = await openDatabase();
      const existing: StoredFileRecord | undefined = await new Promise((resolve) => {
        const tx = db.transaction(STORE_FILES, 'readonly');
        const req = tx.objectStore(STORE_FILES).get(id);
        req.onsuccess = () => resolve(req.result as StoredFileRecord | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (!existing) {
        db.close();
        return false;
      }
      const updated: StoredFileRecord = {
        ...existing,
        fileName: safeName,
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_FILES, 'readwrite');
        tx.objectStore(STORE_FILES).put(updated);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      upsertMetaCacheEntry(updated);
      window.dispatchEvent(new CustomEvent('gps-storage-updated'));
      return true;
    } catch {
      return false;
    }
  },

  async getAllFiles(): Promise<StoredFileRecord[]> {
    try {
      const db = await openDatabase();
      return await new Promise<StoredFileRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_FILES, 'readonly');
        const store = tx.objectStore(STORE_FILES);
        const req = store.getAll();
        req.onsuccess = () => {
          db.close();
          const list = ((req.result as StoredFileEntry[]) || []).map((item) => {
            const sizeVal = item.sizeBytes ?? item.fileSize ?? 0;
            return {
              ...item,
              sizeBytes: sizeVal,
              fileSize: sizeVal,
              folderPath: normalizeToUnifiedGpsChambaiFolder(
                item.folderPath,
                item.mimeType,
                item.fileName
              ),
            };
          });
          list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          writeMetaCache(list);
          resolve(list);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return [];
    }
  },

  async getFilesByFolder(folderPath: string): Promise<StoredFileRecord[]> {
    const all = await this.getAllFiles();
    const normalizedTarget = folderPath.trim();
    const upperTarget = normalizedTarget.toUpperCase();
    if (upperTarget === 'GPS CHAMBAI' || upperTarget === 'GPS CHAMBAI KOHAT') {
      return all;
    }
    const canonical = normalizeToUnifiedGpsChambaiFolder(normalizedTarget);
    return all.filter(
      (f) =>
        f.folderPath === canonical ||
        f.folderPath.toUpperCase().startsWith(canonical.toUpperCase() + '/')
    );
  },

  async deleteFile(id: string): Promise<void> {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_FILES, 'readwrite');
        tx.objectStore(STORE_FILES).delete(id);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
      removeMetaCacheEntry(id);
      window.dispatchEvent(new CustomEvent('gps-storage-updated'));
    } catch (e) {
      console.warn('Failed to delete file:', e);
    }
  },

  /**
   * Bulk restores file entries (e.g. from a Full ZIP Backup) without overwriting newer files unless requested.
   */
  async restoreFileEntries(entries: StoredFileEntry[]): Promise<number> {
    if (!Array.isArray(entries) || entries.length === 0) return 0;
    try {
      const db = await openDatabase();
      let restored = 0;
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_FILES, 'readwrite');
        const store = tx.objectStore(STORE_FILES);
        for (const item of entries) {
          if (!item || !item.fileName || !item.dataUrl) continue;
          const canonicalFolder = normalizeToUnifiedGpsChambaiFolder(
            item.folderPath,
            item.mimeType,
            item.fileName
          );
          const sizeVal = item.sizeBytes ?? item.fileSize ?? 0;
          store.put({
            ...item,
            id: item.id || `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            folderPath: canonicalFolder,
            sizeBytes: sizeVal,
            fileSize: sizeVal,
          });
          restored++;
        }
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      });
      await this.getAllFiles();
      window.dispatchEvent(new CustomEvent('gps-storage-updated'));
      return restored;
    } catch {
      return 0;
    }
  },

  /**
   * Queries stored files belonging to a specific sourceModule (e.g. 'Office Data', 'Other Module').
   */
  async getFilesBySourceModule(sourceModule: string): Promise<StoredFileRecord[]> {
    const all = await this.getAllFiles();
    const normTarget = (sourceModule || '').trim().toLowerCase();
    return all.filter((f) => {
      const src = (f.sourceModule || f.moduleName || '').trim().toLowerCase();
      return src === normTarget;
    });
  },

  /**
   * Reconciles app-managed file records against an authorized phone storage directory
   * (Web FSA handle or Android SAF metadata):
   * - Detects revoked folder permissions ('folder_revoked')
   * - Removes stale records when backing files were deleted externally from phone storage
   * - Cleans up corresponding Office Data metadata links so deleted files never linger
   */
  async reconcileWithAuthorizedFolder(): Promise<{
    status: 'ok' | 'no_handle' | 'folder_revoked';
    verifiedCount: number;
    removedIds: string[];
    flaggedIds: string[];
    message: string;
  }> {
    const removedIds: string[] = [];
    const flaggedIds: string[] = [];
    let verifiedCount = 0;

    try {
      const rootHandle = await getDirectoryHandleFromIdb();
      if (!rootHandle) {
        return {
          status: 'no_handle',
          verifiedCount: 0,
          removedIds: [],
          flaggedIds: [],
          message: 'Direct save active (no linked Web folder handle to reconcile).',
        };
      }

      if (typeof rootHandle.queryPermission === 'function') {
        const perm = await rootHandle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') {
          const all = await this.getAllFiles();
          const toFlag = all.filter((f) => f.syncedToAuthorizedFolder);
          if (toFlag.length > 0) {
            const db = await openDatabase();
            await new Promise<void>((resolve) => {
              const tx = db.transaction(STORE_FILES, 'readwrite');
              const store = tx.objectStore(STORE_FILES);
              toFlag.forEach((f) => {
                flaggedIds.push(f.id);
                store.put({
                  ...f,
                  availabilityStatus: 'folder_revoked' as FileAvailabilityStatus,
                  lastVerifiedAt: new Date().toISOString(),
                });
              });
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => {
                db.close();
                resolve();
              };
            });
            await this.getAllFiles();
          }
          window.dispatchEvent(new CustomEvent('gps-storage-updated'));
          return {
            status: 'folder_revoked',
            verifiedCount: 0,
            removedIds: [],
            flaggedIds,
            message: 'Phone storage folder permission was revoked. Reconnect folder to resume file sync.',
          };
        }
      }

      const all = await this.getAllFiles();
      const nowIso = new Date().toISOString();
      const updatedRecords: StoredFileRecord[] = [];

      for (const file of all) {
        if (!file.syncedToAuthorizedFolder) continue;
        const canonical = normalizeToUnifiedGpsChambaiFolder(
          file.folderPath,
          file.mimeType,
          file.fileName
        );
        try {
          const subHandle = await ensureNestedDirectoryHandle(rootHandle, canonical, false);
          if (!subHandle) throw Object.assign(new Error('NotFound'), { name: 'NotFoundError' });
          await subHandle.getFileHandle(file.fileName, { create: false });
          verifiedCount += 1;
          updatedRecords.push({
            ...file,
            availabilityStatus: 'available',
            lastVerifiedAt: nowIso,
          });
        } catch (err: any) {
          if (err?.name === 'NotFoundError') {
            // Externally deleted from phone storage -> clean up DB record
            removedIds.push(file.id);
          } else {
            flaggedIds.push(file.id);
            updatedRecords.push({
              ...file,
              availabilityStatus: 'missing',
              lastVerifiedAt: nowIso,
            });
          }
        }
      }

      if (removedIds.length > 0 || updatedRecords.length > 0) {
        const db = await openDatabase();
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          const store = tx.objectStore(STORE_FILES);
          removedIds.forEach((id) => store.delete(id));
          updatedRecords.forEach((rec) => store.put(rec));
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        });

        // Clean up matching Office Docs references if externally deleted
        if (removedIds.length > 0 && typeof localStorage !== 'undefined') {
          const removedSet = new Set(removedIds);
          try {
            const rawDocs = localStorage.getItem('gps_chambai_office_docs');
            if (rawDocs) {
              const parsed = JSON.parse(rawDocs);
              if (Array.isArray(parsed)) {
                const filtered = parsed.filter(
                  (d: any) => !d?.storageFileId || !removedSet.has(d.storageFileId)
                );
                if (filtered.length !== parsed.length) {
                  localStorage.setItem('gps_chambai_office_docs', JSON.stringify(filtered));
                  window.dispatchEvent(new CustomEvent('gps-office-docs-updated'));
                }
              }
            }
          } catch {
            // ignore
          }
        }

        await this.getAllFiles();
        window.dispatchEvent(new CustomEvent('gps-storage-updated'));
      }

      return {
        status: 'ok',
        verifiedCount,
        removedIds,
        flaggedIds,
        message:
          removedIds.length > 0
            ? `Synced with phone storage: ${verifiedCount} verified, removed ${removedIds.length} externally deleted file(s).`
            : `Synced with phone storage (${verifiedCount} folder file(s) verified).`,
      };
    } catch {
      return {
        status: 'no_handle',
        verifiedCount: 0,
        removedIds: [],
        flaggedIds: [],
        message: 'Storage sync check complete.',
      };
    }
  },

  getRootFolder(): string {
    return UNIFIED_ROOT_FOLDER;
  },

  getModuleFolderTree(): ModuleFolderNode[] {
    const nodes: ModuleFolderNode[] = MODULE_FOLDER_TREE.map((n) => ({
      ...n,
      subfolders: [...n.subfolders],
    }));
    try {
      const rawCustom = localStorage.getItem('gps_chambai_custom_modules');
      if (rawCustom) {
        const parsed = JSON.parse(rawCustom);
        if (Array.isArray(parsed)) {
          for (const cm of parsed) {
            const title = (cm?.title || cm?.name || '').trim();
            if (!title) continue;
            const cleanName = sanitizeFolderSegment(title);
            if (!nodes.some((n) => n.moduleFolder.toLowerCase() === cleanName.toLowerCase())) {
              nodes.push({
                moduleFolder: cleanName,
                labelEn: title,
                labelUr: cm?.urduTitle || title,
                subfolders: [],
                isDynamic: true,
              });
            }
          }
        }
      }
      const rawClasses = localStorage.getItem('gps_chambai_classes');
      if (rawClasses) {
        const parsed = JSON.parse(rawClasses);
        if (Array.isArray(parsed)) {
          for (const cls of parsed) {
            const folderName = mapClassIdToFolderName(cls?.id || cls?.name || '');
            if (!folderName) continue;
            for (const target of ['Books', 'Guides']) {
              const node = nodes.find((n) => n.moduleFolder === target);
              if (node && !node.subfolders.includes(folderName)) {
                node.subfolders.push(folderName);
              }
            }
          }
        }
      }
    } catch {
      // ignore localStorage read errors
    }
    return nodes;
  },

  async getOrCreateModuleFolder(moduleName: string): Promise<string> {
    const canonical = normalizeToUnifiedGpsChambaiFolder(moduleName);
    const rootHandle = await getDirectoryHandleFromIdb();
    if (rootHandle) {
      try {
        const perm = await rootHandle.queryPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          await ensureNestedDirectoryHandle(rootHandle, canonical, true);
        }
      } catch {
        // ignore Web FSA warning
      }
    }
    return canonical;
  },

  async getOrCreateSubfolder(moduleName: string, ...subSegments: string[]): Promise<string> {
    const joined = [moduleName, ...subSegments].filter(Boolean).join('/');
    return this.getOrCreateModuleFolder(joined);
  },

  async exportFileToModule(params: SaveFileToFolderParams): Promise<StoredFileRecord> {
    return this.saveFileToFolder(params);
  },

  async browseModuleFiles(folderPath: string): Promise<StoredFileRecord[]> {
    return this.getFilesByFolder(folderPath);
  },

  async importFileToModule(
    file: File,
    moduleFolderPath: string,
    moduleName: string = 'Import'
  ): Promise<StoredFileRecord> {
    return this.saveFileToFolder({
      folderPath: moduleFolderPath,
      fileName: file.name,
      dataUrlOrContent: file,
      mimeType: file.type || 'application/octet-stream',
      moduleName,
      sourceModule: moduleName,
    });
  },

  async verifyFolderAccess(): Promise<PhoneStorageConnectionStatus> {
    return this.getPhoneStorageConnectionStatus();
  },

  async refreshModuleFolder(folderPath?: string): Promise<{
    files: StoredFileRecord[];
    folders: ModuleFolderNode[];
    totalBytes: number;
    status: PhoneStorageConnectionStatus;
  }> {
    await this.reconcileWithAuthorizedFolder();
    const [all, status] = await Promise.all([
      folderPath ? this.getFilesByFolder(folderPath) : this.getAllFiles(),
      this.getPhoneStorageConnectionStatus(),
    ]);
    const totalBytes = all.reduce((sum, item) => sum + (item.sizeBytes || item.fileSize || 0), 0);
    return {
      files: all,
      folders: this.getModuleFolderTree(),
      totalBytes,
      status,
    };
  },

  async previewOrganizeRootFiles(): Promise<
    Array<{
      id: string;
      fileName: string;
      fromFolder: string;
      toFolder: string;
    }>
  > {
    const all = await this.getAllFiles();
    const proposals: Array<{
      id: string;
      fileName: string;
      fromFolder: string;
      toFolder: string;
    }> = [];

    for (const file of all) {
      const hint =
        file.originalFolderPath && file.originalFolderPath !== file.folderPath
          ? file.originalFolderPath
          : file.sourceModule || file.moduleName || '';
      if (!hint) continue;
      const suggested = normalizeToUnifiedGpsChambaiFolder(
        hint,
        file.mimeType,
        file.fileName
      );
      if (suggested && suggested !== file.folderPath) {
        proposals.push({
          id: file.id,
          fileName: file.fileName,
          fromFolder: file.folderPath,
          toFolder: suggested,
        });
      }
    }
    return proposals;
  },

  async organizeRootFiles(approvedIds?: string[]): Promise<number> {
    const proposals = await this.previewOrganizeRootFiles();
    const targetMap = new Map<string, string>();
    for (const p of proposals) {
      if (!approvedIds || approvedIds.includes(p.id)) {
        targetMap.set(p.id, p.toFolder);
      }
    }
    if (targetMap.size === 0) return 0;

    const db = await openDatabase();
    const allEntries: StoredFileEntry[] = await new Promise((resolve) => {
      const tx = db.transaction(STORE_FILES, 'readonly');
      const req = tx.objectStore(STORE_FILES).getAll();
      req.onsuccess = () => resolve((req.result as StoredFileEntry[]) || []);
      req.onerror = () => resolve([]);
    });

    const toPut: StoredFileEntry[] = [];
    for (const item of allEntries) {
      const dest = targetMap.get(item.id);
      if (dest) {
        toPut.push({
          ...item,
          folderPath: dest,
          storageUri: `${dest}/${item.fileName}`,
        });
      }
    }

    if (toPut.length > 0) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_FILES, 'readwrite');
        const store = tx.objectStore(STORE_FILES);
        toPut.forEach((item) => store.put(item));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
    db.close();
    await this.getAllFiles();
    window.dispatchEvent(new CustomEvent('gps-storage-updated'));
    return toPut.length;
  },

  /**
   * Bidirectional synchronization between Downloads/GPS Chambai Kohat/, Web FSA/Android SAF,
   * IndexedDB file store, and all module folders. Non-destructive.
   */
  async syncAllModulesBidirectional(): Promise<{
    foldersEnsured: number;
    pushedToDisk: number;
    reconciledCount: number;
    removedCount: number;
    displayPath: string;
  }> {
    this.initFolderStructure();
    let pushedToDisk = 0;
    const bridge = (window as any).AndroidBridge;

    const allFiles = await this.getAllFiles();
    const rootHandle = await getDirectoryHandleFromIdb();

    for (const f of allFiles) {
      if (!f.syncedToAuthorizedFolder && f.dataUrl) {
        const ok = await this.writeFileToAuthorizedDirectory(
          f.folderPath,
          f.fileName,
          f.dataUrl,
          f.mimeType,
          false
        ).catch(() => false);
        if (ok) pushedToDisk++;
      }
    }

    let reconciledCount = 0;
    let removedCount = 0;
    if (rootHandle) {
      const rec = await this.reconcileWithAuthorizedFolder();
      reconciledCount = rec.verifiedCount;
      removedCount = rec.removedIds.length;
    } else if (bridge?.listDownloadsSubfolderFiles) {
      for (const folder of OFFICIAL_GPS_CHAMBAI_FOLDERS) {
        try {
          const listedJson = bridge.listDownloadsSubfolderFiles(folder);
          const parsed = JSON.parse(listedJson || '[]');
          if (Array.isArray(parsed)) {
            reconciledCount += parsed.length;
          }
        } catch {
          // ignore per-folder scan errors
        }
      }
    }

    window.dispatchEvent(new CustomEvent('gps-storage-updated'));
    return {
      foldersEnsured: OFFICIAL_GPS_CHAMBAI_FOLDERS.length,
      pushedToDisk,
      reconciledCount,
      removedCount,
      displayPath: UNIFIED_DISPLAY_ROOT,
    };
  },
};
