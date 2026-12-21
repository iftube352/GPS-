import { ScanAdjustments, ScanFilterPresetId, ScanPoint } from '../../../services/scannerImageEngine';
import { ScanCategory } from '../../../services/scanLibraryService';

export type MyScanCameraMode =
  | 'document'
  | 'book'
  | 'two_page'
  | 'id_card'
  | 'passport'
  | 'auto'
  | 'batch';

export type MyScanPageDetectionMode = 'single' | 'two_page' | 'auto_detect';

export type MyScanPanelView =
  | 'camera'
  | 'editor'
  | 'book_erase'
  | 'ocr_tts'
  | 'pdf_export'
  | 'library'
  | 'settings'
  | 'two_page_order';

export interface MyScanWorkingPage {
  id: string;
  originalDataUrl: string;
  processedDataUrl: string;
  corners: ScanPoint[];
  filterId: ScanFilterPresetId;
  adjustments: ScanAdjustments;
  ocrText?: string;
  annotationText?: string;
  fingerprint: string;
  selected?: boolean;
  pageNumber?: number;
  sideLabel?: string;
  targetAspectRatio?: { width: number; height: number };
  uncertainCorners?: boolean;
}

export interface MyScanSettings {
  shutterSound: boolean;
  enhanceColors: boolean;
  removeFingers: boolean;
  straighten: boolean;
  saveScansToGallery: boolean;
  vibrateWhenScanning: boolean;
  scanOrientation: 'portrait' | 'landscape' | 'auto';
  scanResolution: 'high' | 'medium' | 'standard';
  twoPageOrder: 'left_first' | 'right_first';
  customTimerSec: 0 | 3 | 5 | 10;
  darkMode: boolean;
  scannerLang: 'en' | 'ur' | 'ps';
  pageMode: MyScanPageDetectionMode;
}

export const MY_SCAN_SETTINGS_STORAGE_KEY = 'gps_chambai_my_scan_settings_v1';

export const DEFAULT_MY_SCAN_SETTINGS: MyScanSettings = {
  shutterSound: false,
  enhanceColors: true,
  removeFingers: true,
  straighten: true,
  saveScansToGallery: true,
  vibrateWhenScanning: false,
  scanOrientation: 'portrait',
  scanResolution: 'high',
  twoPageOrder: 'left_first',
  customTimerSec: 5,
  darkMode: false,
  scannerLang: 'en',
  pageMode: 'single',
};

export function loadMyScanSettings(): MyScanSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_MY_SCAN_SETTINGS;
    const raw = localStorage.getItem(MY_SCAN_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_MY_SCAN_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<MyScanSettings>;
    return {
      ...DEFAULT_MY_SCAN_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_MY_SCAN_SETTINGS;
  }
}

export function saveMyScanSettings(next: MyScanSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MY_SCAN_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export const MY_SCAN_MODES: Array<{
  id: MyScanCameraMode;
  label: string;
  labelUr: string;
  labelPs: string;
  category: ScanCategory;
  defaultFilter: ScanFilterPresetId;
}> = [
  {
    id: 'document',
    label: 'Document',
    labelUr: 'دستاویز',
    labelPs: 'اسناد',
    category: 'document',
    defaultFilter: 'magic_color',
  },
  {
    id: 'book',
    label: 'Book',
    labelUr: 'کتاب',
    labelPs: 'کتاب',
    category: 'book',
    defaultFilter: 'clean_white',
  },
  {
    id: 'two_page',
    label: 'Two-Page',
    labelUr: 'دو صفحات',
    labelPs: 'دوه مخونه',
    category: 'two_page',
    defaultFilter: 'clean_white',
  },
  {
    id: 'id_card',
    label: 'ID Card',
    labelUr: 'شناختی کارڈ',
    labelPs: 'تذکره',
    category: 'id_card',
    defaultFilter: 'enhanced_color',
  },
  {
    id: 'passport',
    label: 'Passport',
    labelUr: 'پاسپورٹ',
    labelPs: 'پاسپورټ',
    category: 'passport',
    defaultFilter: 'enhanced_color',
  },
  {
    id: 'auto',
    label: 'Auto Scan',
    labelUr: 'آٹو اسکین',
    labelPs: 'اټو سکین',
    category: 'document',
    defaultFilter: 'magic_pro',
  },
  {
    id: 'batch',
    label: 'Batch',
    labelUr: 'بیچ اسکین',
    labelPs: 'ګڼ مخونه',
    category: 'document',
    defaultFilter: 'magic_color',
  },
];

export type MyScanErpTargetCategory =
  | 'student_record'
  | 'staff_record'
  | 'attendance_doc'
  | 'exam_paper'
  | 'school_report'
  | 'ptc_receipt'
  | 'official_letter';
