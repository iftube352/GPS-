/**
 * Dynamic Project & Custom Font + Global/Module Typography Engine
 * Components:
 *  - FontRegistry: Scans & tracks all valid fonts from the project's "My Fonts" folder + user-uploaded fonts.
 *  - FontLoader: Dynamically registers CSS @font-face rules and verifies real font loading via FontFace / document.fonts.
 *  - FontPreferenceStorage: Persists & restores global + per-module typography preferences in localStorage (compatible with existing customization storage), plus JSON backup export/import.
 *  - FontManager: Applies --app-font-family, --urdu-font-family, --english-font-family, --heading-font-family, --body-font-family, --button-font-family, --nav-font-family, --table-font-family, and module-scoped CSS custom properties.
 *
 * Zero external Google Fonts or internet font URLs.
 * Never stores temporary blob/object URLs as permanent font paths.
 */

import { MY_FONTS_MANIFEST, MY_FONTS_SKIPPED, ScannedMyFontAsset } from 'virtual:my-fonts-manifest';
import {
  AppFontPreferences,
  AppTypographyState,
  DocumentFontConfig,
  DocumentFontSettingsMap,
  DocumentFontTypeKey,
  FontAssignmentScope,
  GlobalTypographyConfig,
  ModuleTypographyConfig,
  TypographyGlobalSlotKey,
  TypographyStyleOptions,
} from '../types';
import { StorageService } from './storage';
import { getAllDiscoveredAppModules, getSubmoduleIdsForModule } from './moduleRegistry';

export type FontSourceKind = 'my_fonts_folder' | 'user_uploaded';

export interface RegisteredFont {
  id: string;
  displayName: string;
  familyName?: string;
  subfamilyName?: string;
  fullName?: string;
  originalFileName: string;
  relativePath: string;
  /** Local app URL (e.g. "/my-fonts/Urdu%20(Pakistan)%2026.ttf") for My Fonts folder fonts */
  url?: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  mimeType: string;
  cssFormat: 'truetype' | 'opentype' | 'woff' | 'woff2';
  cssFamily: string;
  sizeBytes: number;
  fileHash?: string;
  isBoldVariant?: boolean;
  source: FontSourceKind;
  supportsEnglish?: boolean;
  supportsUrdu: boolean;
  supportsPashto?: boolean;
  supportsArabic?: boolean;
  isNastaleeq: boolean;
  isEmojiOrSymbol: boolean;
  importedAt?: string;
}

export interface GroupedFontFamilyEntry {
  familyKey: string;
  familyName: string;
  primaryFont: RegisteredFont;
  regularFont?: RegisteredFont;
  boldFont?: RegisteredFont;
  availableStyles: ('Regular' | 'Bold')[];
  hasDedicatedBoldFile: boolean;
  allVariantIds: string[];
  supportsEnglish: boolean;
  supportsUrdu: boolean;
  supportsPashto: boolean;
  supportsArabic: boolean;
  isNastaleeq: boolean;
}

export interface DocumentFontTypeMeta {
  key: DocumentFontTypeKey;
  en: string;
  ur: string;
  pashto: string;
  description: string;
}

export const ALL_DOCUMENT_FONT_TYPES: DocumentFontTypeMeta[] = [
  {
    key: 'student_id_card',
    en: 'Student ID Cards',
    ur: 'طالب علم شناختی کارڈ',
    pashto: 'د زده کوونکي پېژندپاڼه',
    description: 'Student QR Identity Cards (Preview, Print, PDF & JPG Export)',
  },
  {
    key: 'student_profile',
    en: 'Student Profile',
    ur: 'طالب علم پروفائل فارم',
    pashto: 'د زده کوونکي پروفایل',
    description: 'Official A4 Student Profile & Academic Summary',
  },
  {
    key: 'admission_form',
    en: 'Admission Forms',
    ur: 'داخلہ فارم (ADM FORM)',
    pashto: 'د داخلې فورمه',
    description: 'Official Admission Form & Withdrawal Register',
  },
  {
    key: 'examination_paper',
    en: 'Examination Papers',
    ur: 'امتحانی پرچے',
    pashto: 'د ازموینې پاڼې',
    description: '1st & 2nd Semester Examination Papers',
  },
  {
    key: 'question_paper',
    en: 'Question Papers',
    ur: 'سوالیہ پرچے',
    pashto: 'د پوښتنو پاڼې',
    description: 'Subject Question Papers & AI Quizzes',
  },
  {
    key: 'result_sheet',
    en: 'Result Sheets',
    ur: 'رزلٹ شیٹس اور ایوارڈ لسٹ',
    pashto: 'د پایلو جدول',
    description: 'Class Result Sheets & Award Lists',
  },
  {
    key: 'report_card',
    en: 'Report Cards',
    ur: 'رپورٹ کارڈز (DMC)',
    pashto: 'راپور کارډونه',
    description: 'Detailed Marks Certificates (DMC) & Progress Cards',
  },
  {
    key: 'student_certificate',
    en: 'Student Certificates',
    ur: 'طالب علم سرٹیفکیٹس (SLC)',
    pashto: 'د زده کوونکي تصدیق پاڼې',
    description: 'School Leaving Certificates & Character Certificates',
  },
  {
    key: 'staff_id_card',
    en: 'Staff ID Cards',
    ur: 'سٹاف شناختی کارڈ',
    pashto: 'د کارکوونکو پېژندپاڼه',
    description: 'Teacher & Staff Identity Cards',
  },
  {
    key: 'staff_certificate',
    en: 'Staff Certificates',
    ur: 'سٹاف سرٹیفکیٹس',
    pashto: 'د کارکوونکو تصدیق پاڼې',
    description: 'Staff Experience & Appreciation Certificates',
  },
  {
    key: 'attendance_report',
    en: 'Attendance Reports',
    ur: 'حاضری رپورٹس اور رجسٹر',
    pashto: 'د حاضري راپورونه',
    description: 'Daily & Monthly Student/Teacher Attendance Registers',
  },
  {
    key: 'ptc_fund_report',
    en: 'PTC Fund Reports',
    ur: 'پی ٹی سی فنڈ رپورٹس',
    pashto: 'د پي ټي سي فنډ راپورونه',
    description: 'PTC Cashbook, Grants Allocation & Vouchers',
  },
  {
    key: 'school_report',
    en: 'School Reports',
    ur: 'سکول رپورٹس اور ایس ایس آر',
    pashto: 'د ښوونځي راپورونه',
    description: 'SSR, Enrolment, Lesson Plans & Official School Reports',
  },
  {
    key: 'other_document',
    en: 'Other Printable Documents',
    ur: 'دیگر پرنٹ دستاویزات',
    pashto: 'نور چاپي اسناد',
    description: 'Timetables, Notices, Orders & General A4 Printouts',
  },
];

const FONT_PREFS_BACKUP_KEY = 'gps_chambai_font_prefs_v1';
const TYPOGRAPHY_STATE_BACKUP_KEY = 'gps_chambai_typography_state_v2';
const CUSTOM_FONT_NAMES_KEY = 'gps_chambai_custom_font_names_v1';
const STYLE_ELEMENT_ID = 'gps-my-fonts-registry';

// Pure local / system fallback stacks (no external Google Fonts or internet URLs)
export const DEFAULT_LOCAL_ENGLISH_STACK =
  "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const DEFAULT_LOCAL_URDU_STACK =
  "'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Urdu Typesetting', 'Segoe UI', Tahoma, serif";
export const DEFAULT_LOCAL_PASHTO_STACK =
  "'Noto Naskh Arabic', 'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Urdu Typesetting', 'Segoe UI', Tahoma, serif";
export const DEFAULT_LOCAL_ARABIC_STACK =
  "'Amiri', 'Noto Naskh Arabic', 'Scheherazade New', 'Traditional Arabic', 'Jameel Noori Nastaleeq', Tahoma, serif";

export const EMPTY_GLOBAL_TYPOGRAPHY: GlobalTypographyConfig = {
  defaultApp: {},
  urdu: {},
  english: {},
  pashto: {},
  arabic: {},
  heading: {},
  body: {},
  button: {},
  navigation: {},
  table: {},
};

export function createDefaultTypographyState(): AppTypographyState {
  return {
    global: {
      defaultApp: {},
      urdu: {},
      english: {},
      pashto: {},
      arabic: {},
      heading: {},
      body: {},
      button: {},
      navigation: {},
      table: {},
    },
    modules: {},
    documents: {},
    updatedAt: new Date().toISOString(),
  };
}

const registeredStyleFamilies = new Set<string>();
const verifiedLoadedIds = new Set<string>();
const failedFontIds = new Set<string>();
let cachedProjectFonts: RegisteredFont[] = [];
let runtimeScanAttempted = false;

function loadCustomFontNamesMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CUSTOM_FONT_NAMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveCustomFontNamesMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(CUSTOM_FONT_NAMES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function toRegisteredFromScanned(item: ScannedMyFontAsset): RegisteredFont {
  const customNames = loadCustomFontNamesMap();
  const supportsPashto = Boolean(
    item.supportsPashto ??
      (item.supportsUrdu ||
        /pashto|pushto|pashtu|agt|asad|arabic|naskh|nastaleeq|nastaliq|urdu|amiri|scheherazade|lateef|harmattan|qalam|noori|jameel/i.test(
          `${item.displayName} ${item.originalFileName}`
        ))
  );
  const supportsArabic = Boolean(
    item.supportsArabic ??
      (item.supportsUrdu ||
        /arabic|quran|naskh|kufi|amiri|scheherazade|lateef|harmattan|urdu|nastaleeq|nastaliq|pashto|pushto|qalam|noori|jameel/i.test(
          `${item.displayName} ${item.originalFileName}`
        ))
  );
  const supportsEnglish = Boolean(
    item.supportsEnglish ?? (!/agt pashto/i.test(`${item.displayName} ${item.originalFileName}`) && !item.isEmojiOrSymbol)
  );
  const origFamily = item.familyName || item.displayName;
  return {
    id: item.id,
    displayName: customNames[item.id] || origFamily,
    familyName: origFamily,
    subfamilyName: item.subfamilyName || 'Regular',
    fullName: item.fullName || origFamily,
    originalFileName: item.originalFileName,
    relativePath: item.relativePath,
    url: item.url,
    format: item.format,
    mimeType: item.mimeType,
    cssFormat: item.cssFormat,
    cssFamily: item.cssFamily,
    sizeBytes: item.sizeBytes,
    fileHash: item.fileHash,
    isBoldVariant: Boolean(item.isBoldVariant),
    source: 'my_fonts_folder',
    supportsEnglish,
    supportsUrdu: item.supportsUrdu,
    supportsPashto,
    supportsArabic,
    isNastaleeq: item.isNastaleeq,
    isEmojiOrSymbol: item.isEmojiOrSymbol,
  };
}

function buildInitialProjectFonts(): RegisteredFont[] {
  const seenIds = new Set<string>();
  const seenFamilies = new Set<string>();
  const list: RegisteredFont[] = [];
  for (const item of MY_FONTS_MANIFEST || []) {
    if (!item || !item.id || !item.url || !item.cssFamily) continue;
    if (seenIds.has(item.id) || seenFamilies.has(item.cssFamily)) continue;
    seenIds.add(item.id);
    seenFamilies.add(item.cssFamily);
    list.push(toRegisteredFromScanned(item));
  }
  return list;
}

cachedProjectFonts = buildInitialProjectFonts();

/**
 * FontRegistry — Maintains the deduplicated registry of all valid fonts discovered in
 * the project's "My Fonts" folder, plus helpers for loading status, renaming & runtime rescanning.
 */
export const FontRegistry = {
  getProjectFonts(): RegisteredFont[] {
    const customNames = loadCustomFontNamesMap();
    return cachedProjectFonts
      .filter((f) => !failedFontIds.has(f.id))
      .map((f) => (customNames[f.id] ? { ...f, displayName: customNames[f.id] } : f));
  },

  getCustomDisplayName(fontId: string, fallbackName: string): string {
    const customNames = loadCustomFontNamesMap();
    return customNames[fontId] || fallbackName;
  },

  renameFont(fontId: string, newDisplayName: string): boolean {
    const cleaned = (newDisplayName || '').trim();
    if (!fontId || !cleaned) return false;
    const map = loadCustomFontNamesMap();
    map[fontId] = cleaned;
    saveCustomFontNamesMap(map);
    cachedProjectFonts = cachedProjectFonts.map((f) =>
      f.id === fontId ? { ...f, displayName: cleaned } : f
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-custom-fonts-updated'));
      window.dispatchEvent(new CustomEvent('gps-typography-updated'));
    }
    return true;
  },

  getSkippedFiles(): { relativePath: string; reason: string }[] {
    return MY_FONTS_SKIPPED || [];
  },

  getProjectFontById(id: string): RegisteredFont | undefined {
    const found = cachedProjectFonts.find((f) => f.id === id && !failedFontIds.has(f.id));
    if (!found) return undefined;
    const customNames = loadCustomFontNamesMap();
    return customNames[id] ? { ...found, displayName: customNames[id] } : found;
  },

  /**
   * Optional runtime rescan in development mode (/api/my-fonts) so newly uploaded
   * files in "My Fonts" appear immediately without rebuilding.
   */
  async refreshFromServerIfAvailable(force = false): Promise<RegisteredFont[]> {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return this.getProjectFonts();
    }
    if (runtimeScanAttempted && !force) {
      return this.getProjectFonts();
    }
    runtimeScanAttempted = true;
    try {
      const res = await fetch('/api/my-fonts', { cache: 'no-store' });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as { fonts?: ScannedMyFontAsset[] };
          if (Array.isArray(data?.fonts) && data.fonts.length > 0) {
            const seenIds = new Set<string>();
            const seenFamilies = new Set<string>();
            const next: RegisteredFont[] = [];
            for (const item of data.fonts) {
              if (!item?.id || !item?.url || !item?.cssFamily) continue;
              if (seenIds.has(item.id) || seenFamilies.has(item.cssFamily)) continue;
              seenIds.add(item.id);
              seenFamilies.add(item.cssFamily);
              next.push(toRegisteredFromScanned(item));
            }
            cachedProjectFonts = next;
            FontLoader.registerAllProjectFontFaces(next);
            window.dispatchEvent(new CustomEvent('gps-custom-fonts-updated'));
          }
        }
      }
    } catch {
      // Static build / offline / Android APK uses the bundled virtual:my-fonts-manifest
    }
    return this.getProjectFonts();
  },

  markFontFailed(id: string): void {
    failedFontIds.add(id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-custom-fonts-updated'));
    }
  },

  isFontFailed(id: string): boolean {
    return failedFontIds.has(id);
  },

  isFontLoaded(id: string): boolean {
    return verifiedLoadedIds.has(id);
  },
};

/**
 * FontLoader — Registers dynamic @font-face CSS rules for all detected My Fonts assets
 * and loads/verifies active fonts on demand so broken files never show up or cause errors.
 */
export const FontLoader = {
  resolveRuntimeFontUrl(rawUrl: string, originPrefix = ''): string {
    if (!rawUrl) return '';
    if (originPrefix) {
      if (typeof window !== 'undefined' && window.location?.href) {
        try {
          if (window.location.pathname.includes('/assets/www/') || window.location.protocol === 'file:') {
            return new URL(rawUrl.replace(/^\//, './'), window.location.href).href;
          }
        } catch {
          // Fallback to originPrefix + rawUrl
        }
      }
      return `${originPrefix}${rawUrl}`;
    }
    if (typeof document !== 'undefined' && document.baseURI) {
      if (document.baseURI.includes('/assets/www/') || document.baseURI.startsWith('file:')) {
        try {
          return new URL(rawUrl.replace(/^\//, './'), document.baseURI).href;
        } catch {
          // Fallback to rawUrl
        }
      }
    }
    return rawUrl;
  },

  buildFontFaceCssRule(font: RegisteredFont, originPrefix = ''): string {
    if (!font.url) return '';
    const fullUrl = this.resolveRuntimeFontUrl(font.url, originPrefix);
    const escapedUrl = fullUrl.replace(/"/g, '\\"');
    const escapedFamily = font.cssFamily.replace(/"/g, '\\"');
    return `@font-face {\n  font-family: "${escapedFamily}";\n  src: url("${escapedUrl}") format("${font.cssFormat}");\n  font-weight: 100 900;\n  font-style: normal;\n  font-display: swap;\n}`;
  },

  /**
   * Injects @font-face declarations for all valid fonts from the "My Fonts" folder
   * into a single deduplicated <style id="gps-my-fonts-registry"> tag in document.head.
   */
  registerAllProjectFontFaces(fonts: RegisteredFont[] = FontRegistry.getProjectFonts()): void {
    if (typeof document === 'undefined' || !document.head) return;

    let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ELEMENT_ID;
      document.head.appendChild(styleEl);
    }

    const newRules: string[] = [];
    for (const font of fonts) {
      if (!font.url || failedFontIds.has(font.id)) continue;
      if (registeredStyleFamilies.has(font.cssFamily)) continue;
      const rule = this.buildFontFaceCssRule(font);
      if (rule) {
        newRules.push(rule);
        registeredStyleFamilies.add(font.cssFamily);
      }
    }

    if (newRules.length > 0) {
      styleEl.textContent = (styleEl.textContent ? styleEl.textContent + '\n' : '') + newRules.join('\n');
    }
  },

  /**
   * Actively loads and verifies a specific project font so it renders immediately
   * when selected. Returns false gracefully if the font file cannot be loaded.
   */
  async ensureProjectFontLoaded(font: RegisteredFont): Promise<boolean> {
    if (typeof document === 'undefined' || !font.url) return false;
    if (failedFontIds.has(font.id)) return false;
    if (verifiedLoadedIds.has(font.id)) return true;

    this.registerAllProjectFontFaces([font]);

    try {
      if (typeof FontFace !== 'undefined' && document.fonts) {
        let alreadyLoaded = false;
        document.fonts.forEach((f) => {
          if (
            (f.family === font.cssFamily || f.family === `"${font.cssFamily}"`) &&
            f.status === 'loaded'
          ) {
            alreadyLoaded = true;
          }
        });
        if (alreadyLoaded) {
          verifiedLoadedIds.add(font.id);
          return true;
        }

        const resolvedUrl = this.resolveRuntimeFontUrl(font.url);
        const escapedUrl = resolvedUrl.replace(/"/g, '\\"');
        const face = new FontFace(font.cssFamily, `url("${escapedUrl}") format("${font.cssFormat}")`, {
          weight: '100 900',
          style: 'normal',
          display: 'swap',
        });
        const loaded = await face.load();
        document.fonts.add(loaded);
        verifiedLoadedIds.add(font.id);
        return true;
      }
      verifiedLoadedIds.add(font.id);
      return true;
    } catch {
      FontRegistry.markFontFailed(font.id);
      return false;
    }
  },
};

function sanitizeStyleOptions(raw?: Partial<TypographyStyleOptions>): TypographyStyleOptions {
  if (!raw || typeof raw !== 'object') return {};
  const next: TypographyStyleOptions = {};
  if (typeof raw.fontId === 'string' && raw.fontId.trim()) next.fontId = raw.fontId.trim();
  if (typeof raw.fontSizePt === 'number' && Number.isFinite(raw.fontSizePt)) {
    next.fontSizePt = Math.max(8, Math.min(36, Math.round(raw.fontSizePt * 2) / 2));
    next.fontSizeUnit = 'pt';
  }
  if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) {
    next.fontSize = Math.max(8, Math.min(48, Math.round(raw.fontSize * 2) / 2));
  }
  if (raw.fontSizeUnit === 'pt' || raw.fontSizeUnit === 'px') {
    next.fontSizeUnit = raw.fontSizeUnit;
  }
  if (typeof raw.fontWeight === 'number' && Number.isFinite(raw.fontWeight)) {
    next.fontWeight = Math.max(100, Math.min(900, Math.round(raw.fontWeight / 100) * 100));
  }
  if (typeof raw.bold === 'boolean') next.bold = raw.bold;
  if (typeof raw.italic === 'boolean') next.italic = raw.italic;
  if (typeof raw.underline === 'boolean') next.underline = raw.underline;
  if (typeof raw.letterSpacing === 'number' && Number.isFinite(raw.letterSpacing)) {
    next.letterSpacing = Math.max(-2, Math.min(8, Number(raw.letterSpacing.toFixed(2))));
  }
  if (typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)) {
    next.lineHeight = Math.max(1.0, Math.min(3.2, Number(raw.lineHeight.toFixed(2))));
  }
  if (raw.textAlign && ['inherit', 'left', 'center', 'right', 'justify'].includes(raw.textAlign)) {
    next.textAlign = raw.textAlign;
  }
  if (raw.direction && ['inherit', 'ltr', 'rtl'].includes(raw.direction)) {
    next.direction = raw.direction;
  }
  if (typeof raw.textColor === 'string' && raw.textColor.trim()) {
    next.textColor = raw.textColor.trim();
  }
  return next;
}

function sanitizeModuleConfig(raw?: Partial<ModuleTypographyConfig>): ModuleTypographyConfig {
  if (!raw || typeof raw !== 'object') return { enabled: false };
  const next: ModuleTypographyConfig = {
    enabled: Boolean(raw.enabled),
  };
  if (typeof raw.fontId === 'string' && raw.fontId.trim()) next.fontId = raw.fontId.trim();
  if (typeof raw.urduFontId === 'string' && raw.urduFontId.trim()) next.urduFontId = raw.urduFontId.trim();
  if (typeof raw.englishFontId === 'string' && raw.englishFontId.trim()) next.englishFontId = raw.englishFontId.trim();
  if (typeof raw.pashtoFontId === 'string' && raw.pashtoFontId.trim()) next.pashtoFontId = raw.pashtoFontId.trim();
  if (typeof raw.arabicFontId === 'string' && raw.arabicFontId.trim()) next.arabicFontId = raw.arabicFontId.trim();
  if (typeof raw.headingFontId === 'string' && raw.headingFontId.trim()) next.headingFontId = raw.headingFontId.trim();
  if (typeof raw.cardSubtitleFontId === 'string' && raw.cardSubtitleFontId.trim()) {
    next.cardSubtitleFontId = raw.cardSubtitleFontId.trim();
  }
  if (typeof raw.cardLabelFontId === 'string' && raw.cardLabelFontId.trim()) {
    next.cardLabelFontId = raw.cardLabelFontId.trim();
  }
  if (typeof raw.bodyFontId === 'string' && raw.bodyFontId.trim()) next.bodyFontId = raw.bodyFontId.trim();
  if (typeof raw.buttonFontId === 'string' && raw.buttonFontId.trim()) next.buttonFontId = raw.buttonFontId.trim();
  if (typeof raw.smallInfoFontId === 'string' && raw.smallInfoFontId.trim()) {
    next.smallInfoFontId = raw.smallInfoFontId.trim();
  }

  if (typeof raw.fontSizePt === 'number' && Number.isFinite(raw.fontSizePt)) {
    next.fontSizePt = Math.max(8, Math.min(36, Math.round(raw.fontSizePt * 2) / 2));
    next.fontSizeUnit = 'pt';
  }
  if (typeof raw.fontSize === 'number' && Number.isFinite(raw.fontSize)) {
    next.fontSize = Math.max(8, Math.min(36, Math.round(raw.fontSize * 2) / 2));
  }
  if (raw.fontSizeUnit === 'pt' || raw.fontSizeUnit === 'px') {
    next.fontSizeUnit = raw.fontSizeUnit;
  }
  if (typeof raw.headingSize === 'number' && Number.isFinite(raw.headingSize)) {
    next.headingSize = Math.max(10, Math.min(48, Math.round(raw.headingSize)));
  }
  if (typeof raw.subtitleSize === 'number' && Number.isFinite(raw.subtitleSize)) {
    next.subtitleSize = Math.max(9, Math.min(36, Math.round(raw.subtitleSize)));
  }
  if (typeof raw.bodySize === 'number' && Number.isFinite(raw.bodySize)) {
    next.bodySize = Math.max(8, Math.min(36, Math.round(raw.bodySize)));
  }
  if (typeof raw.buttonSize === 'number' && Number.isFinite(raw.buttonSize)) {
    next.buttonSize = Math.max(8, Math.min(28, Math.round(raw.buttonSize)));
  }
  if (typeof raw.smallInfoSize === 'number' && Number.isFinite(raw.smallInfoSize)) {
    next.smallInfoSize = Math.max(8, Math.min(24, Math.round(raw.smallInfoSize)));
  }
  if (typeof raw.fontWeight === 'number' && Number.isFinite(raw.fontWeight)) {
    next.fontWeight = Math.max(100, Math.min(900, Math.round(raw.fontWeight / 100) * 100));
  }
  if (typeof raw.bold === 'boolean') next.bold = raw.bold;
  if (typeof raw.italic === 'boolean') next.italic = raw.italic;
  if (typeof raw.underline === 'boolean') next.underline = raw.underline;
  if (typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)) {
    next.lineHeight = Math.max(1.0, Math.min(3.2, Number(raw.lineHeight.toFixed(2))));
  }
  if (typeof raw.letterSpacing === 'number' && Number.isFinite(raw.letterSpacing)) {
    next.letterSpacing = Math.max(-2, Math.min(8, Number(raw.letterSpacing.toFixed(2))));
  }
  if (raw.textAlign && ['inherit', 'left', 'center', 'right', 'justify'].includes(raw.textAlign)) {
    next.textAlign = raw.textAlign;
  }
  if (raw.direction && ['inherit', 'ltr', 'rtl'].includes(raw.direction)) {
    next.direction = raw.direction;
  }
  if (typeof raw.textColor === 'string' && raw.textColor.trim()) {
    next.textColor = raw.textColor.trim();
  }
  if (typeof raw.applyToSubmodules === 'boolean') {
    next.applyToSubmodules = raw.applyToSubmodules;
  }
  return next;
}

function sanitizeDocumentConfig(raw?: Partial<DocumentFontConfig>): DocumentFontConfig {
  if (!raw || typeof raw !== 'object') return { enabled: false };
  const next: DocumentFontConfig = {
    enabled: Boolean(
      raw.enabled ??
        (raw.englishFontId ||
          raw.urduFontId ||
          raw.pashtoFontId ||
          raw.arabicFontId ||
          raw.bold ||
          raw.fontSizePt ||
          raw.headingFontSize ||
          raw.headingSize ||
          raw.bodyFontSize ||
          raw.bodySize)
    ),
  };
  if (typeof raw.englishFontId === 'string' && raw.englishFontId.trim()) {
    next.englishFontId = raw.englishFontId.trim();
  }
  if (typeof raw.urduFontId === 'string' && raw.urduFontId.trim()) {
    next.urduFontId = raw.urduFontId.trim();
  }
  if (typeof raw.pashtoFontId === 'string' && raw.pashtoFontId.trim()) {
    next.pashtoFontId = raw.pashtoFontId.trim();
  }
  if (typeof raw.arabicFontId === 'string' && raw.arabicFontId.trim()) {
    next.arabicFontId = raw.arabicFontId.trim();
  }
  if (typeof raw.bold === 'boolean') {
    next.bold = raw.bold;
  }
  if (typeof raw.fontSizePt === 'number' && Number.isFinite(raw.fontSizePt)) {
    next.fontSizePt = Math.max(8, Math.min(36, Math.round(raw.fontSizePt * 2) / 2));
  }
  if (typeof raw.headingFontSize === 'number' && Number.isFinite(raw.headingFontSize)) {
    next.headingFontSize = Math.max(11, Math.min(36, Math.round(raw.headingFontSize)));
  }
  if (typeof raw.headingSize === 'number' && Number.isFinite(raw.headingSize)) {
    next.headingSize = Math.max(11, Math.min(36, Math.round(raw.headingSize)));
  }
  if (typeof raw.bodyFontSize === 'number' && Number.isFinite(raw.bodyFontSize)) {
    next.bodyFontSize = Math.max(9, Math.min(24, Math.round(raw.bodyFontSize)));
  }
  if (typeof raw.bodySize === 'number' && Number.isFinite(raw.bodySize)) {
    next.bodySize = Math.max(9, Math.min(28, Math.round(raw.bodySize)));
  }
  if (typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)) {
    next.lineHeight = Math.max(1.1, Math.min(3.0, Number(raw.lineHeight.toFixed(2))));
  }
  return next;
}

function normalizeTypographyState(
  rawState?: Partial<AppTypographyState>,
  legacyPrefs?: AppFontPreferences
): AppTypographyState {
  const base = createDefaultTypographyState();
  const rawGlobal = (rawState?.global || {}) as Partial<GlobalTypographyConfig>;

  const slots: TypographyGlobalSlotKey[] = [
    'defaultApp',
    'urdu',
    'english',
    'pashto',
    'arabic',
    'heading',
    'body',
    'button',
    'navigation',
    'table',
  ];
  for (const slot of slots) {
    base.global[slot] = sanitizeStyleOptions(rawGlobal[slot]);
  }

  // Seamlessly preserve/migrate previous legacy fontPreferences into the new Global Typography system
  if (legacyPrefs) {
    if (!base.global.defaultApp.fontId && legacyPrefs.appWide) {
      base.global.defaultApp.fontId = legacyPrefs.appWide;
    }
    if (!base.global.urdu.fontId && legacyPrefs.urdu) {
      base.global.urdu.fontId = legacyPrefs.urdu;
    }
    if (!base.global.english.fontId && legacyPrefs.english) {
      base.global.english.fontId = legacyPrefs.english;
    }
    if (!base.global.pashto?.fontId && legacyPrefs.pashto) {
      base.global.pashto = { ...(base.global.pashto || {}), fontId: legacyPrefs.pashto };
    }
    if (!base.global.arabic?.fontId && legacyPrefs.arabic) {
      base.global.arabic = { ...(base.global.arabic || {}), fontId: legacyPrefs.arabic };
    }
    if (!base.global.heading.fontId && legacyPrefs.heading) {
      base.global.heading.fontId = legacyPrefs.heading;
    }
    if (!base.global.body.fontId && legacyPrefs.body) {
      base.global.body.fontId = legacyPrefs.body;
    }
    if (!base.global.button.fontId && (legacyPrefs.button || legacyPrefs.menuAndButton)) {
      base.global.button.fontId = legacyPrefs.button || legacyPrefs.menuAndButton;
    }
    if (!base.global.navigation.fontId && (legacyPrefs.navigation || legacyPrefs.menuAndButton)) {
      base.global.navigation.fontId = legacyPrefs.navigation || legacyPrefs.menuAndButton;
    }
    if (!base.global.table.fontId && legacyPrefs.table) {
      base.global.table.fontId = legacyPrefs.table;
    }
  }

  const rawModules = rawState?.modules || {};
  const modules: Record<string, ModuleTypographyConfig> = {};
  for (const [modId, cfg] of Object.entries(rawModules)) {
    if (cfg && typeof cfg === 'object') {
      modules[modId] = sanitizeModuleConfig(cfg);
    }
  }
  base.modules = modules;

  const rawDocs = (rawState?.documents || {}) as DocumentFontSettingsMap;
  const documents: DocumentFontSettingsMap = {};
  for (const docMeta of ALL_DOCUMENT_FONT_TYPES) {
    const rawDoc = rawDocs[docMeta.key];
    if (rawDoc && typeof rawDoc === 'object') {
      documents[docMeta.key] = sanitizeDocumentConfig(rawDoc);
    }
  }
  base.documents = documents;
  base.updatedAt = rawState?.updatedAt || new Date().toISOString();
  return base;
}

function deriveLegacyPrefsFromTypography(
  state: AppTypographyState,
  existingLegacy?: AppFontPreferences
): AppFontPreferences {
  const next: AppFontPreferences = {
    ...(existingLegacy || {}),
    appWide: state.global.defaultApp.fontId || undefined,
    urdu: state.global.urdu.fontId || undefined,
    english: state.global.english.fontId || undefined,
    pashto: state.global.pashto?.fontId || undefined,
    arabic: state.global.arabic?.fontId || undefined,
    heading: state.global.heading.fontId || undefined,
    body: state.global.body.fontId || undefined,
    button: state.global.button.fontId || undefined,
    navigation: state.global.navigation.fontId || undefined,
    table: state.global.table.fontId || undefined,
    menuAndButton: state.global.button.fontId || state.global.navigation.fontId || undefined,
  };
  // Clean undefined keys
  for (const key of Object.keys(next) as (keyof AppFontPreferences)[]) {
    if (!next[key]) delete next[key];
  }
  return next;
}

/**
 * FontPreferenceStorage — Reads and persists both legacy font preferences and full
 * global + module-wise typography configurations in localStorage (with export/import backup).
 */
export const FontPreferenceStorage = {
  load(): AppFontPreferences {
    const custom = StorageService.getCustomization();
    const fromCustom = custom.fontPreferences || {};
    if (Object.keys(fromCustom).length > 0) {
      return { ...fromCustom };
    }
    try {
      const raw = localStorage.getItem(FONT_PREFS_BACKUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { ...parsed };
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return {};
  },

  save(prefs: AppFontPreferences): void {
    const current = StorageService.getCustomization();
    const currentTypography = this.loadTypographyState();
    const syncedTypography = normalizeTypographyState(
      {
        ...currentTypography,
        global: {
          ...currentTypography.global,
          defaultApp: { ...currentTypography.global.defaultApp, fontId: prefs.appWide },
          urdu: { ...currentTypography.global.urdu, fontId: prefs.urdu },
          english: { ...currentTypography.global.english, fontId: prefs.english },
          pashto: { ...(currentTypography.global.pashto || {}), fontId: prefs.pashto },
          arabic: { ...(currentTypography.global.arabic || {}), fontId: prefs.arabic },
          heading: {
            ...currentTypography.global.heading,
            fontId: prefs.heading ?? currentTypography.global.heading.fontId,
          },
          body: {
            ...currentTypography.global.body,
            fontId: prefs.body ?? currentTypography.global.body.fontId,
          },
          button: {
            ...currentTypography.global.button,
            fontId: prefs.button ?? prefs.menuAndButton ?? currentTypography.global.button.fontId,
          },
          navigation: {
            ...currentTypography.global.navigation,
            fontId:
              prefs.navigation ?? prefs.menuAndButton ?? currentTypography.global.navigation.fontId,
          },
          table: {
            ...currentTypography.global.table,
            fontId: prefs.table ?? currentTypography.global.table.fontId,
          },
        },
        updatedAt: new Date().toISOString(),
      },
      undefined
    );

    StorageService.saveCustomization({
      ...current,
      fontPreferences: { ...prefs },
      typographyConfig: syncedTypography,
    });
    try {
      localStorage.setItem(FONT_PREFS_BACKUP_KEY, JSON.stringify(prefs));
      localStorage.setItem(TYPOGRAPHY_STATE_BACKUP_KEY, JSON.stringify(syncedTypography));
    } catch {
      // Ignore storage quota errors
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-typography-updated'));
    }
  },

  loadTypographyState(): AppTypographyState {
    const custom = StorageService.getCustomization();
    const legacy = this.load();
    if (custom.typographyConfig && custom.typographyConfig.global) {
      return normalizeTypographyState(custom.typographyConfig, legacy);
    }
    try {
      const raw = localStorage.getItem(TYPOGRAPHY_STATE_BACKUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppTypographyState>;
        return normalizeTypographyState(parsed, legacy);
      }
    } catch {
      // Ignore malformed storage
    }
    return normalizeTypographyState(undefined, legacy);
  },

  saveTypographyState(state: AppTypographyState): AppTypographyState {
    const normalized = normalizeTypographyState(
      {
        ...state,
        updatedAt: new Date().toISOString(),
      },
      undefined
    );
    const current = StorageService.getCustomization();
    const derivedPrefs = deriveLegacyPrefsFromTypography(normalized, current.fontPreferences);

    StorageService.saveCustomization({
      ...current,
      fontPreferences: derivedPrefs,
      typographyConfig: normalized,
    });
    try {
      localStorage.setItem(FONT_PREFS_BACKUP_KEY, JSON.stringify(derivedPrefs));
      localStorage.setItem(TYPOGRAPHY_STATE_BACKUP_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gps-typography-updated'));
      window.dispatchEvent(new CustomEvent('gps-custom-fonts-updated'));
    }
    return normalized;
  },

  clear(): void {
    this.saveTypographyState(createDefaultTypographyState());
  },

  exportBackupJson(): string {
    const state = this.loadTypographyState();
    const payload = {
      schema: 'gps-chambai-typography-backup-v2',
      exportedAt: new Date().toISOString(),
      typographyConfig: state,
      fontPreferences: this.load(),
    };
    return JSON.stringify(payload, null, 2);
  },

  importBackupJson(rawJson: string): { ok: boolean; error?: string; state?: AppTypographyState } {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Invalid typography backup JSON format.' };
      }
      const incoming = parsed.typographyConfig || parsed;
      if (!incoming.global || typeof incoming.global !== 'object') {
        return { ok: false, error: 'Backup file does not contain global typography settings.' };
      }
      const saved = this.saveTypographyState(
        normalizeTypographyState(incoming, parsed.fontPreferences)
      );
      return { ok: true, state: saved };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to parse backup JSON.',
      };
    }
  },
};

function normalizeFontFamilyStem(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/\.(ttf|otf|woff2?|ttc)$/i, '')
    .replace(/[\s_-]+(regular|normal|book|medium|light|thin|roman|bold|semibold|extrabold|black|heavy|italic|oblique|mediumitalic|bolditalic|lightitalic)$/gi, '')
    .replace(/[\s_-]+(regular|normal|book|medium|light|thin|roman|bold|semibold|extrabold|black|heavy)$/gi, '')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

function isBoldVariantName(name: string): boolean {
  const lower = (name || '').toLowerCase();
  return /(^|[\s_-])(bold|semibold|extrabold|heavy|black)($|[\s_.-])/i.test(lower) && !/italic|oblique/i.test(lower);
}

export function findBoldVariantFont(
  fontOrId: string | RegisteredFont | undefined,
  allFonts: RegisteredFont[]
): RegisteredFont | undefined {
  if (!fontOrId) return undefined;
  const baseFont =
    typeof fontOrId === 'string'
      ? allFonts.find((f) => f.id === fontOrId)
      : fontOrId;
  if (!baseFont) return undefined;
  if (
    baseFont.isBoldVariant ||
    isBoldVariantName(baseFont.subfamilyName || '') ||
    isBoldVariantName(baseFont.displayName) ||
    isBoldVariantName(baseFont.originalFileName)
  ) {
    return baseFont;
  }

  // First check by exact SFNT familyName match (e.g., "Noto Nastaliq Urdu")
  const baseFamilyLower = (baseFont.familyName || baseFont.displayName || '').toLowerCase().trim();
  if (baseFamilyLower) {
    const byFamily = allFonts.find((candidate) => {
      if (candidate.id === baseFont.id) return false;
      const candFam = (candidate.familyName || candidate.displayName || '').toLowerCase().trim();
      const candIsBold =
        candidate.isBoldVariant ||
        isBoldVariantName(candidate.subfamilyName || '') ||
        isBoldVariantName(candidate.originalFileName) ||
        isBoldVariantName(candidate.displayName);
      return candIsBold && candFam === baseFamilyLower;
    });
    if (byFamily) return byFamily;
  }

  const baseStem =
    normalizeFontFamilyStem(baseFont.familyName || '') ||
    normalizeFontFamilyStem(baseFont.originalFileName) ||
    normalizeFontFamilyStem(baseFont.displayName);
  if (!baseStem) return undefined;

  return allFonts.find((candidate) => {
    if (candidate.id === baseFont.id) return false;
    const isBoldCandidate =
      candidate.isBoldVariant ||
      isBoldVariantName(candidate.subfamilyName || '') ||
      isBoldVariantName(candidate.originalFileName) ||
      isBoldVariantName(candidate.displayName);
    if (!isBoldCandidate) return false;
    const candStem =
      normalizeFontFamilyStem(candidate.familyName || '') ||
      normalizeFontFamilyStem(candidate.originalFileName) ||
      normalizeFontFamilyStem(candidate.displayName);
    return candStem === baseStem;
  });
}

export function getGroupedFontFamilies(
  allFonts: RegisteredFont[],
  language?: 'ur' | 'en' | 'ps' | 'ar',
  alwaysIncludeFontId?: string
): GroupedFontFamilyEntry[] {
  const byFamilyKey = new Map<string, GroupedFontFamilyEntry>();
  const seenHashes = new Set<string>();

  for (const font of allFonts) {
    if (!font || !font.id) continue;
    // Deduplicate identical binary files if fileHash is present
    if (font.fileHash) {
      if (seenHashes.has(font.fileHash) && font.id !== alwaysIncludeFontId) {
        continue;
      }
      seenHashes.add(font.fileHash);
    }

    const rawFamily = (font.familyName || font.displayName || font.originalFileName)
      .replace(/\.(ttf|otf|woff2?)$/i, '')
      .replace(/[\s_-]+(Regular|Bold)$/i, '')
      .trim();
    const familyKey = rawFamily.toLowerCase();
    const isBold =
      Boolean(font.isBoldVariant) ||
      isBoldVariantName(font.subfamilyName || '') ||
      isBoldVariantName(font.originalFileName);

    const supportsUrdu = Boolean(font.supportsUrdu);
    const supportsPashto = Boolean(font.supportsPashto ?? font.supportsUrdu);
    const supportsArabic = Boolean(font.supportsArabic ?? font.supportsUrdu);
    const supportsEnglish = Boolean(
      font.supportsEnglish ?? (!/agt pashto/i.test(rawFamily) && !font.isEmojiOrSymbol)
    );

    const existing = byFamilyKey.get(familyKey);
    if (!existing) {
      byFamilyKey.set(familyKey, {
        familyKey,
        familyName: rawFamily,
        primaryFont: font,
        regularFont: isBold ? undefined : font,
        boldFont: isBold ? font : undefined,
        availableStyles: [isBold ? 'Bold' : 'Regular'],
        hasDedicatedBoldFile: false,
        allVariantIds: [font.id],
        supportsEnglish,
        supportsUrdu,
        supportsPashto,
        supportsArabic,
        isNastaleeq: Boolean(font.isNastaleeq),
      });
    } else {
      if (!existing.allVariantIds.includes(font.id)) {
        existing.allVariantIds.push(font.id);
      }
      if (isBold && !existing.boldFont) {
        existing.boldFont = font;
        if (!existing.availableStyles.includes('Bold')) {
          existing.availableStyles.push('Bold');
        }
      } else if (!isBold && !existing.regularFont) {
        existing.regularFont = font;
        existing.primaryFont = font;
        if (!existing.availableStyles.includes('Regular')) {
          existing.availableStyles.unshift('Regular');
        }
      }
      existing.hasDedicatedBoldFile = Boolean(
        existing.regularFont && existing.boldFont && existing.regularFont.id !== existing.boldFont.id
      );
      existing.supportsEnglish = existing.supportsEnglish || supportsEnglish;
      existing.supportsUrdu = existing.supportsUrdu || supportsUrdu;
      existing.supportsPashto = existing.supportsPashto || supportsPashto;
      existing.supportsArabic = existing.supportsArabic || supportsArabic;
      existing.isNastaleeq = existing.isNastaleeq || Boolean(font.isNastaleeq);
    }
  }

  let list = Array.from(byFamilyKey.values());

  if (language) {
    list = list.filter((entry) => {
      if (alwaysIncludeFontId && entry.allVariantIds.includes(alwaysIncludeFontId)) {
        return true;
      }
      if (language === 'ur') return entry.supportsUrdu;
      if (language === 'ps') return entry.supportsPashto;
      if (language === 'ar') return entry.supportsArabic;
      if (language === 'en') return entry.supportsEnglish;
      return true;
    });
  }

  // Sort cleanly: for RTL languages (ur, ps, ar), Nastaliq/script-specialized fonts first, then alphabetically by original familyName
  list.sort((a, b) => {
    if (language === 'ps') {
      const aPashtoNative = /pashto|pushto|pashtu|agt|asad/i.test(a.familyName);
      const bPashtoNative = /pashto|pushto|pashtu|agt|asad/i.test(b.familyName);
      if (aPashtoNative !== bPashtoNative) return aPashtoNative ? -1 : 1;
    }
    if (language === 'ar') {
      const aArabicNative = /noore|hira|huda|arabic|naskh|amiri/i.test(a.familyName);
      const bArabicNative = /noore|hira|huda|arabic|naskh|amiri/i.test(b.familyName);
      if (aArabicNative !== bArabicNative) return aArabicNative ? -1 : 1;
    }
    if (language === 'ur') {
      if (a.isNastaleeq !== b.isNastaleeq) return a.isNastaleeq ? -1 : 1;
    }
    if (language === 'en') {
      const aLatinOnly = !a.supportsUrdu;
      const bLatinOnly = !b.supportsUrdu;
      if (aLatinOnly !== bLatinOnly) return aLatinOnly ? -1 : 1;
    }
    return a.familyName.localeCompare(b.familyName, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });

  return list;
}

export function resolveEffectiveFontWithBold(
  fontId: string | undefined,
  isBold: boolean | undefined,
  allFonts: RegisteredFont[],
  fallbackStack: string
): {
  baseFont?: RegisteredFont;
  effectiveFont?: RegisteredFont;
  boldVariantUsed: boolean;
  stack: string;
  fontWeight?: number;
} {
  const baseFont = fontId ? allFonts.find((f) => f.id === fontId) : undefined;
  if (!isBold) {
    return {
      baseFont,
      effectiveFont: baseFont,
      boldVariantUsed: false,
      stack: quoteFontStack(baseFont, fallbackStack),
      fontWeight: undefined,
    };
  }
  const boldVariant = findBoldVariantFont(fontId, allFonts);
  if (boldVariant && baseFont && boldVariant.id !== baseFont.id) {
    return {
      baseFont,
      effectiveFont: boldVariant,
      boldVariantUsed: true,
      stack: `"${boldVariant.cssFamily}", "${baseFont.cssFamily}", ${fallbackStack}`,
      fontWeight: 700,
    };
  }
  if (boldVariant && baseFont && boldVariant.id === baseFont.id) {
    return {
      baseFont,
      effectiveFont: boldVariant,
      boldVariantUsed: true,
      stack: quoteFontStack(boldVariant, fallbackStack),
      fontWeight: 700,
    };
  }
  return {
    baseFont,
    effectiveFont: baseFont,
    boldVariantUsed: false,
    stack: quoteFontStack(baseFont, fallbackStack),
    fontWeight: 700,
  };
}

export function getEffectiveFontSizeCss(opts?: {
  fontSizePt?: number;
  fontSize?: number;
  fontSizeUnit?: 'px' | 'pt';
}): string | undefined {
  if (!opts) return undefined;
  if (typeof opts.fontSizePt === 'number' && Number.isFinite(opts.fontSizePt)) {
    return `${opts.fontSizePt}pt`;
  }
  if (typeof opts.fontSize === 'number' && Number.isFinite(opts.fontSize)) {
    return `${opts.fontSize}${opts.fontSizeUnit === 'pt' ? 'pt' : 'px'}`;
  }
  return undefined;
}

export function getEffectiveFontSizePtNumber(
  opts: { fontSizePt?: number; fontSize?: number; fontSizeUnit?: 'px' | 'pt' } | undefined,
  defaultPt = 12
): number {
  if (!opts) return defaultPt;
  if (typeof opts.fontSizePt === 'number' && Number.isFinite(opts.fontSizePt)) {
    return opts.fontSizePt;
  }
  if (typeof opts.fontSize === 'number' && Number.isFinite(opts.fontSize)) {
    return opts.fontSizeUnit === 'pt'
      ? opts.fontSize
      : Math.max(8, Math.min(36, Math.round(opts.fontSize * 0.75)));
  }
  return defaultPt;
}

function quoteFontStack(font: RegisteredFont | undefined, fallback: string): string {
  if (!font) return fallback;
  return `"${font.cssFamily}", ${fallback}`;
}

function setOrRemoveVar(root: HTMLElement, name: string, value?: string): void {
  if (value && value.trim()) {
    root.style.setProperty(name, value);
  } else {
    root.style.removeProperty(name);
  }
}

function applySlotStyleVars(
  root: HTMLElement,
  prefix: string,
  opts: TypographyStyleOptions
): void {
  setOrRemoveVar(root, `--${prefix}-font-size`, getEffectiveFontSizeCss(opts));
  const weightVal = opts.bold ? '700' : opts.fontWeight ? String(opts.fontWeight) : undefined;
  setOrRemoveVar(root, `--${prefix}-font-weight`, weightVal);
  setOrRemoveVar(root, `--${prefix}-font-style`, opts.italic ? 'italic' : undefined);
  setOrRemoveVar(root, `--${prefix}-text-decoration`, opts.underline ? 'underline' : undefined);
  setOrRemoveVar(
    root,
    `--${prefix}-letter-spacing`,
    typeof opts.letterSpacing === 'number' ? `${opts.letterSpacing}px` : undefined
  );
  setOrRemoveVar(
    root,
    `--${prefix}-line-height`,
    typeof opts.lineHeight === 'number' ? String(opts.lineHeight) : undefined
  );
  setOrRemoveVar(
    root,
    `--${prefix}-text-align`,
    opts.textAlign && opts.textAlign !== 'inherit' ? opts.textAlign : undefined
  );
  setOrRemoveVar(
    root,
    `--${prefix}-direction`,
    opts.direction && opts.direction !== 'inherit' ? opts.direction : undefined
  );
  setOrRemoveVar(root, `--${prefix}-text-color`, opts.textColor || undefined);
}

/**
 * FontManager — Coordinates font registration, loading, persistence, global typography,
 * and independent module-wise typography application.
 */
export const FontManager = {
  findBoldVariantFont,
  getGroupedFontFamilies,
  resolveEffectiveFontWithBold,
  resolveFontStackWithBold(
    font: RegisteredFont | undefined,
    isBold: boolean | undefined,
    fallbackStack: string,
    allFonts: RegisteredFont[]
  ): { stack: string; fontWeight: number; usedBoldVariant: boolean; effectiveFont?: RegisteredFont } {
    const res = resolveEffectiveFontWithBold(font?.id, isBold, allFonts, fallbackStack);
    return {
      stack: res.stack,
      fontWeight: isBold ? 700 : 400,
      usedBoldVariant: res.boldVariantUsed,
      effectiveFont: res.effectiveFont,
    };
  },
  getEffectiveFontSizeCss,
  getEffectiveFontSizePtNumber,

  /**
   * Initializes all My Fonts @font-face declarations immediately on app boot.
   */
  initProjectFonts(): void {
    FontLoader.registerAllProjectFontFaces(FontRegistry.getProjectFonts());
    void FontRegistry.refreshFromServerIfAvailable();
  },

  getTypographyState(): AppTypographyState {
    return FontPreferenceStorage.loadTypographyState();
  },

  saveTypographyState(state: AppTypographyState): AppTypographyState {
    return FontPreferenceStorage.saveTypographyState(state);
  },

  updateGlobalSlot(
    slot: TypographyGlobalSlotKey,
    patch: Partial<TypographyStyleOptions>
  ): AppTypographyState {
    const current = this.getTypographyState();
    const next: AppTypographyState = {
      ...current,
      global: {
        ...current.global,
        [slot]: sanitizeStyleOptions({
          ...current.global[slot],
          ...patch,
        }),
      },
    };
    return this.saveTypographyState(next);
  },

  resetGlobalSlot(slot: TypographyGlobalSlotKey): AppTypographyState {
    const current = this.getTypographyState();
    const next: AppTypographyState = {
      ...current,
      global: {
        ...current.global,
        [slot]: {},
      },
    };
    return this.saveTypographyState(next);
  },

  resetAllGlobalTypography(): AppTypographyState {
    const current = this.getTypographyState();
    return this.saveTypographyState({
      ...current,
      global: createDefaultTypographyState().global,
    });
  },

  saveModuleTypography(
    moduleId: string,
    config: ModuleTypographyConfig,
    options?: { applyToSubmodules?: boolean }
  ): AppTypographyState {
    const current = this.getTypographyState();
    const cleaned = sanitizeModuleConfig(config);
    const nextModules: Record<string, ModuleTypographyConfig> = {
      ...current.modules,
      [moduleId]: cleaned,
    };

    if (options?.applyToSubmodules || cleaned.applyToSubmodules) {
      const subIds = getSubmoduleIdsForModule(moduleId);
      for (const subId of subIds) {
        nextModules[subId] = {
          ...cleaned,
          applyToSubmodules: false,
        };
      }
    }

    return this.saveTypographyState({
      ...current,
      modules: nextModules,
    });
  },

  copyModuleTypography(sourceModuleId: string, targetModuleId: string): AppTypographyState {
    const current = this.getTypographyState();
    const sourceCfg = current.modules[sourceModuleId];
    if (!sourceCfg) return current;
    return this.saveModuleTypography(targetModuleId, {
      ...sourceCfg,
      applyToSubmodules: false,
    });
  },

  resetModuleTypography(moduleId: string): AppTypographyState {
    const current = this.getTypographyState();
    const nextModules = { ...current.modules };
    delete nextModules[moduleId];
    return this.saveTypographyState({
      ...current,
      modules: nextModules,
    });
  },

  resetAllModulesTypography(): AppTypographyState {
    const current = this.getTypographyState();
    return this.saveTypographyState({
      ...current,
      modules: {},
    });
  },

  /**
   * MODULE 06 — Apply Globally: takes a selected card/module's English, Urdu, and Pashto
   * font settings and applies them as the Global Language Fonts across the application.
   */
  applyCardSettingsGlobally(sourceModuleId: string): AppTypographyState {
    const current = this.getTypographyState();
    const src = current.modules[sourceModuleId];
    if (!src) return current;

    const nextGlobal: GlobalTypographyConfig = {
      ...current.global,
      defaultApp: {
        ...current.global.defaultApp,
        ...(src.fontId ? { fontId: src.fontId } : {}),
        ...(src.fontSize ? { fontSize: src.fontSize } : {}),
      },
      english: {
        ...current.global.english,
        ...(src.englishFontId || src.fontId ? { fontId: src.englishFontId || src.fontId } : {}),
      },
      urdu: {
        ...current.global.urdu,
        ...(src.urduFontId ? { fontId: src.urduFontId } : {}),
      },
      pashto: {
        ...(current.global.pashto || {}),
        ...(src.pashtoFontId || src.urduFontId
          ? { fontId: src.pashtoFontId || src.urduFontId }
          : {}),
      },
      arabic: {
        ...(current.global.arabic || {}),
        ...(src.arabicFontId ? { fontId: src.arabicFontId } : {}),
      },
      heading: {
        ...current.global.heading,
        ...(src.headingFontId ? { fontId: src.headingFontId } : {}),
        ...(src.headingSize ? { fontSize: src.headingSize } : {}),
      },
      body: {
        ...current.global.body,
        ...(src.bodyFontId ? { fontId: src.bodyFontId } : {}),
        ...(src.bodySize ? { fontSize: src.bodySize } : {}),
      },
      button: {
        ...current.global.button,
        ...(src.buttonFontId ? { fontId: src.buttonFontId } : {}),
        ...(src.buttonSize ? { fontSize: src.buttonSize } : {}),
      },
    };

    return this.saveTypographyState({
      ...current,
      global: nextGlobal,
    });
  },

  /**
   * One-click Apply One Font to All Locations: updates every global font location
   * (Default App, English, Urdu, Pashto, Arabic, Heading, Body, Button, Navigation, Table)
   * and clears conflicting card/document font overrides so one font applies everywhere.
   */
  applyFontToAllLocations(fontId: string): AppTypographyState {
    const current = this.getTypographyState();
    const nextGlobal: GlobalTypographyConfig = {
      defaultApp: { ...current.global.defaultApp, fontId },
      english: { ...current.global.english, fontId },
      urdu: { ...current.global.urdu, fontId },
      pashto: { ...(current.global.pashto || {}), fontId },
      arabic: { ...(current.global.arabic || {}), fontId },
      heading: { ...current.global.heading, fontId },
      body: { ...current.global.body, fontId },
      button: { ...current.global.button, fontId },
      navigation: { ...current.global.navigation, fontId },
      table: { ...current.global.table, fontId },
    };
    return this.saveTypographyState({
      ...current,
      global: nextGlobal,
      modules: {},
      documents: {},
    });
  },

  /**
   * MODULE 06 — Reset All Font Settings: resets Global Language Fonts, all Individual
   * Card/Module font settings, and all Document font settings back to clean defaults.
   */
  resetAllFontSettings(): AppTypographyState {
    return this.saveTypographyState(createDefaultTypographyState());
  },

  /**
   * MODULE 07 — Document & Printed Material Font Customization
   */
  saveDocumentFontConfig(
    docType: DocumentFontTypeKey,
    config: Partial<DocumentFontConfig>
  ): AppTypographyState {
    const current = this.getTypographyState();
    const existing = current.documents?.[docType] || {};
    const merged = sanitizeDocumentConfig({
      ...existing,
      ...config,
      enabled:
        config.enabled !== undefined
          ? config.enabled
          : Boolean(
              (config.englishFontId ?? existing.englishFontId) ||
                (config.urduFontId ?? existing.urduFontId) ||
                (config.pashtoFontId ?? existing.pashtoFontId) ||
                (config.arabicFontId ?? existing.arabicFontId) ||
                (config.headingFontSize ?? existing.headingFontSize) ||
                (config.bodyFontSize ?? existing.bodyFontSize)
            ),
    });

    return this.saveTypographyState({
      ...current,
      documents: {
        ...(current.documents || {}),
        [docType]: merged,
      },
    });
  },

  resetDocumentFontConfig(docType: DocumentFontTypeKey): AppTypographyState {
    const current = this.getTypographyState();
    const nextDocs: DocumentFontSettingsMap = { ...(current.documents || {}) };
    delete nextDocs[docType];
    return this.saveTypographyState({
      ...current,
      documents: nextDocs,
    });
  },

  resetAllDocumentFonts(): AppTypographyState {
    const current = this.getTypographyState();
    return this.saveTypographyState({
      ...current,
      documents: {},
    });
  },

  /**
   * Automatically detects which of the 14 document types matches a given document title or HTML body.
   */
  detectDocumentTypeFromTitle(title?: string, htmlContent?: string): DocumentFontTypeKey {
    const hay = `${title || ''} ${(htmlContent || '').slice(0, 650)}`.toLowerCase();
    if (hay.includes('staff') && (hay.includes('identity card') || hay.includes('id card'))) {
      return 'staff_id_card';
    }
    if (hay.includes('staff') && hay.includes('certificate')) {
      return 'staff_certificate';
    }
    if (hay.includes('identity card') || hay.includes('id card') || hay.includes('qr student')) {
      return 'student_id_card';
    }
    if (hay.includes('student profile') || hay.includes('student_profile')) {
      return 'student_profile';
    }
    if (
      hay.includes('adm form') ||
      hay.includes('admission form') ||
      hay.includes('admission_form') ||
      hay.includes('admission register')
    ) {
      return 'admission_form';
    }
    if (hay.includes('question paper') || hay.includes('quiz')) {
      return 'question_paper';
    }
    if (hay.includes('semester') && (hay.includes('exam') || hay.includes('paper'))) {
      return 'examination_paper';
    }
    if (
      hay.includes('detailed marks certificate') ||
      hay.includes('dmc') ||
      hay.includes('report card')
    ) {
      return 'report_card';
    }
    if (hay.includes('result') || hay.includes('award list') || hay.includes('marksheet')) {
      return 'result_sheet';
    }
    if (
      hay.includes('school leaving certificate') ||
      hay.includes('slc') ||
      hay.includes('certificate')
    ) {
      return 'student_certificate';
    }
    if (hay.includes('attendance')) {
      return 'attendance_report';
    }
    if (hay.includes('ptc') || hay.includes('grant') || hay.includes('cashbook')) {
      return 'ptc_fund_report';
    }
    if (
      hay.includes('ssr') ||
      hay.includes('enrolment') ||
      hay.includes('lesson plan') ||
      hay.includes('school report')
    ) {
      return 'school_report';
    }
    return 'other_document';
  },

  /**
   * Resolves effective English, Urdu, and Pashto CSS font stacks for a specific document type
   * following the priority hierarchy:
   * 1. Document-specific font -> 2. Global language font -> 3. Default font
   */
  resolveDocumentFontStacks(
    docType: DocumentFontTypeKey,
    state: AppTypographyState,
    prefsOrFonts: AppFontPreferences | RegisteredFont[],
    maybeAllFonts?: RegisteredFont[]
  ): {
    englishStack: string;
    urduStack: string;
    pashtoStack: string;
    arabicStack: string;
    headingFontSize?: number;
    headingSize?: number;
    bodyFontSize?: number;
    bodySize?: number;
    lineHeight?: number;
    referencedFontIds: string[];
  } {
    const allFonts: RegisteredFont[] = Array.isArray(prefsOrFonts)
      ? prefsOrFonts
      : maybeAllFonts || [];
    const prefs: AppFontPreferences | undefined = Array.isArray(prefsOrFonts)
      ? undefined
      : prefsOrFonts;
    const findFont = (id?: string) => (id ? allFonts.find((f) => f.id === id) : undefined);
    const docCfg = state.documents?.[docType];
    const g = state.global;

    const enFont =
      (docCfg?.enabled !== false ? findFont(docCfg?.englishFontId) : undefined) ||
      findFont(g.english.fontId) ||
      findFont(prefs?.english) ||
      findFont(g.defaultApp.fontId) ||
      findFont(prefs?.appWide);
    const urFont =
      (docCfg?.enabled !== false ? findFont(docCfg?.urduFontId) : undefined) ||
      findFont(g.urdu.fontId) ||
      findFont(prefs?.urdu) ||
      (findFont(g.defaultApp.fontId)?.supportsUrdu ? findFont(g.defaultApp.fontId) : undefined);
    const psFont =
      (docCfg?.enabled !== false ? findFont(docCfg?.pashtoFontId) : undefined) ||
      findFont(g.pashto?.fontId) ||
      findFont(prefs?.pashto) ||
      urFont;
    const arFont =
      (docCfg?.enabled !== false ? findFont(docCfg?.arabicFontId) : undefined) ||
      findFont(g.arabic?.fontId) ||
      findFont(prefs?.arabic) ||
      urFont;

    const referencedFontIds = Array.from(
      new Set([enFont?.id, urFont?.id, psFont?.id, arFont?.id].filter(Boolean) as string[])
    );

    const hSize =
      docCfg?.enabled !== false ? docCfg?.headingSize ?? docCfg?.headingFontSize : undefined;
    const bSize =
      docCfg?.enabled !== false ? docCfg?.bodySize ?? docCfg?.bodyFontSize : undefined;

    return {
      englishStack: quoteFontStack(enFont, DEFAULT_LOCAL_ENGLISH_STACK),
      urduStack: quoteFontStack(urFont, DEFAULT_LOCAL_URDU_STACK),
      pashtoStack: quoteFontStack(psFont, DEFAULT_LOCAL_PASHTO_STACK),
      arabicStack: quoteFontStack(arFont, DEFAULT_LOCAL_ARABIC_STACK),
      headingFontSize: hSize,
      headingSize: hSize,
      bodyFontSize: bSize,
      bodySize: bSize,
      lineHeight: docCfg?.enabled !== false ? docCfg?.lineHeight : undefined,
      referencedFontIds,
    };
  },

  /**
   * MODULE 05 & MODULE 06 — Resolves exact typography styles for an individual Home/Other card
   * following the 4-tier priority order:
   * 1. Individual component font setting (title, subtitle, label, description, button, smallInfo)
   * 2. Individual module/card font setting (englishFontId, urduFontId, pashtoFontId, fontId)
   * 3. Global language font (global.english, global.urdu, global.pashto)
   * 4. Default font (global.defaultApp -> system default stack)
   */
  resolveCardFontStyles(
    cardId: string,
    state: AppTypographyState,
    prefsOrFonts: AppFontPreferences | RegisteredFont[],
    maybeAllFonts?: RegisteredFont[]
  ): {
    hasCardOverride: boolean;
    englishFamily: string;
    urduFamily: string;
    pashtoFamily: string;
    englishStack: string;
    urduStack: string;
    pashtoStack: string;
    titleFamily: string;
    subtitleFamily: string;
    labelFamily: string;
    descriptionFamily: string;
    buttonFamily: string;
    smallInfoFamily: string;
    titleStack: string;
    subtitleStack: string;
    labelStack: string;
    descriptionStack: string;
    buttonStack: string;
    smallInfoStack: string;
    titleSizePx?: number;
    subtitleSizePx?: number;
    descriptionSizePx?: number;
    buttonSizePx?: number;
    smallInfoSizePx?: number;
    titleSize?: number;
    subtitleSize?: number;
    descriptionSize?: number;
    buttonSize?: number;
    smallInfoSize?: number;
    fontWeight?: number;
    italic?: boolean;
    underline?: boolean;
    lineHeight?: number;
    letterSpacing?: number;
    textAlign?: 'inherit' | 'left' | 'center' | 'right' | 'justify';
    direction?: 'inherit' | 'ltr' | 'rtl';
    textColor?: string;
  } {
    const allFonts: RegisteredFont[] = Array.isArray(prefsOrFonts)
      ? prefsOrFonts
      : maybeAllFonts || [];
    const prefs: AppFontPreferences | undefined = Array.isArray(prefsOrFonts)
      ? undefined
      : prefsOrFonts;
    const findFont = (id?: string) => (id ? allFonts.find((f) => f.id === id) : undefined);
    const cfg = state.modules[cardId];
    const isCardEnabled = Boolean(cfg?.enabled);
    const g = state.global;

    // Tier 4: Default App Font
    const defaultFont = findFont(g.defaultApp.fontId) || findFont(prefs?.appWide);
    // Tier 3: Global Language Fonts
    const globalEn = findFont(g.english.fontId) || findFont(prefs?.english) || defaultFont;
    const globalUr =
      findFont(g.urdu.fontId) ||
      findFont(prefs?.urdu) ||
      (defaultFont?.supportsUrdu ? defaultFont : undefined);
    const globalPs = findFont(g.pashto?.fontId) || findFont(prefs?.pashto) || globalUr;

    // Tier 2: Individual Card Language Fonts
    const cardPrimary = isCardEnabled ? findFont(cfg?.fontId) : undefined;
    const cardEn = (isCardEnabled ? findFont(cfg?.englishFontId) : undefined) || cardPrimary || globalEn;
    const cardUr =
      (isCardEnabled ? findFont(cfg?.urduFontId) : undefined) ||
      (cardPrimary?.supportsUrdu ? cardPrimary : undefined) ||
      globalUr;
    const cardPs =
      (isCardEnabled ? findFont(cfg?.pashtoFontId) : undefined) ||
      (isCardEnabled ? findFont(cfg?.urduFontId) : undefined) ||
      globalPs;

    // Tier 1: Individual Component Font Settings within the Card
    const titleFont =
      (isCardEnabled ? findFont(cfg?.headingFontId) : undefined) ||
      cardEn ||
      findFont(g.heading.fontId) ||
      defaultFont;
    const subtitleFont =
      (isCardEnabled ? findFont(cfg?.cardSubtitleFontId) : undefined) ||
      cardUr ||
      cardEn;
    const labelFont =
      (isCardEnabled ? findFont(cfg?.cardLabelFontId) : undefined) ||
      cardEn;
    const descFont =
      (isCardEnabled ? findFont(cfg?.bodyFontId) : undefined) ||
      cardEn ||
      findFont(g.body.fontId) ||
      defaultFont;
    const btnFont =
      (isCardEnabled ? findFont(cfg?.buttonFontId) : undefined) ||
      cardEn ||
      findFont(g.button.fontId) ||
      defaultFont;
    const smallInfoFont =
      (isCardEnabled ? findFont(cfg?.smallInfoFontId) : undefined) ||
      cardEn;

    const englishStack = quoteFontStack(cardEn, DEFAULT_LOCAL_ENGLISH_STACK);
    const urduStack = quoteFontStack(cardUr, DEFAULT_LOCAL_URDU_STACK);
    const pashtoStack = quoteFontStack(cardPs, DEFAULT_LOCAL_PASHTO_STACK);
    const titleStack = quoteFontStack(titleFont, DEFAULT_LOCAL_ENGLISH_STACK);
    const subtitleStack = quoteFontStack(
      subtitleFont,
      subtitleFont?.supportsUrdu ? DEFAULT_LOCAL_URDU_STACK : DEFAULT_LOCAL_ENGLISH_STACK
    );
    const labelStack = quoteFontStack(labelFont, DEFAULT_LOCAL_ENGLISH_STACK);
    const descriptionStack = quoteFontStack(descFont, DEFAULT_LOCAL_ENGLISH_STACK);
    const buttonStack = quoteFontStack(btnFont, DEFAULT_LOCAL_ENGLISH_STACK);
    const smallInfoStack = quoteFontStack(smallInfoFont, DEFAULT_LOCAL_ENGLISH_STACK);

    const titleSizePx = isCardEnabled ? cfg?.headingSize : undefined;
    const subtitleSizePx = isCardEnabled ? cfg?.subtitleSize : undefined;
    const descriptionSizePx = isCardEnabled ? cfg?.bodySize || cfg?.fontSize : undefined;
    const buttonSizePx = isCardEnabled ? cfg?.buttonSize : undefined;
    const smallInfoSizePx = isCardEnabled ? cfg?.smallInfoSize : undefined;

    return {
      hasCardOverride: isCardEnabled,
      englishFamily: englishStack,
      urduFamily: urduStack,
      pashtoFamily: pashtoStack,
      englishStack,
      urduStack,
      pashtoStack,
      titleFamily: titleStack,
      subtitleFamily: subtitleStack,
      labelFamily: labelStack,
      descriptionFamily: descriptionStack,
      buttonFamily: buttonStack,
      smallInfoFamily: smallInfoStack,
      titleStack,
      subtitleStack,
      labelStack,
      descriptionStack,
      buttonStack,
      smallInfoStack,
      titleSizePx,
      subtitleSizePx,
      descriptionSizePx,
      buttonSizePx,
      smallInfoSizePx,
      titleSize: titleSizePx,
      subtitleSize: subtitleSizePx,
      descriptionSize: descriptionSizePx,
      buttonSize: buttonSizePx,
      smallInfoSize: smallInfoSizePx,
      fontWeight: isCardEnabled
        ? cfg?.bold
          ? 700
          : cfg?.fontWeight
        : undefined,
      italic: isCardEnabled ? cfg?.italic : undefined,
      underline: isCardEnabled ? cfg?.underline : undefined,
      lineHeight: isCardEnabled ? cfg?.lineHeight : undefined,
      letterSpacing: isCardEnabled ? cfg?.letterSpacing : undefined,
      textAlign: isCardEnabled ? cfg?.textAlign : undefined,
      direction: isCardEnabled ? cfg?.direction : undefined,
      textColor: isCardEnabled ? cfg?.textColor : undefined,
    };
  },

  /**
   * Lists every global slot, module/card & document type currently referencing a given fontId
   * so imported fonts cannot be deleted while active without user confirmation, and so
   * My Fonts Library can display live Applied Status badges.
   */
  getFontUsageLocations(fontId: string): string[] {
    if (!fontId) return [];
    const state = this.getTypographyState();
    const usedIn: string[] = [];

    const globalLabels: Record<TypographyGlobalSlotKey, string> = {
      defaultApp: 'Global Default App Font',
      urdu: 'Global Urdu Font',
      english: 'Global English Font',
      pashto: 'Global Pashto Font',
      arabic: 'Global Arabic Font',
      heading: 'Global Heading Font',
      body: 'Global Body Font',
      button: 'Global Button Font',
      navigation: 'Global Navigation Font',
      table: 'Global Table Font',
    };

    (Object.keys(globalLabels) as TypographyGlobalSlotKey[]).forEach((slot) => {
      if (state.global[slot]?.fontId === fontId) {
        usedIn.push(globalLabels[slot]);
      }
    });

    const moduleDescriptors = getAllDiscoveredAppModules();
    for (const [modId, cfg] of Object.entries(state.modules)) {
      if (!cfg?.enabled) continue;
      if (
        cfg.fontId === fontId ||
        cfg.urduFontId === fontId ||
        cfg.englishFontId === fontId ||
        cfg.pashtoFontId === fontId ||
        cfg.arabicFontId === fontId ||
        cfg.headingFontId === fontId ||
        cfg.cardSubtitleFontId === fontId ||
        cfg.cardLabelFontId === fontId ||
        cfg.bodyFontId === fontId ||
        cfg.buttonFontId === fontId ||
        cfg.smallInfoFontId === fontId
      ) {
        const meta = moduleDescriptors.find((m) => m.id === modId);
        usedIn.push(`Card/Module: ${meta?.en || modId}`);
      }
    }

    if (state.documents) {
      for (const docMeta of ALL_DOCUMENT_FONT_TYPES) {
        const dCfg = state.documents[docMeta.key];
        if (!dCfg?.enabled) continue;
        if (
          dCfg.englishFontId === fontId ||
          dCfg.urduFontId === fontId ||
          dCfg.pashtoFontId === fontId ||
          dCfg.arabicFontId === fontId
        ) {
          usedIn.push(`Doc: ${docMeta.en}`);
        }
      }
    }

    return usedIn;
  },

  /**
   * Resolves effective CSS font-family stack for a scope across both My Fonts & uploaded fonts.
   */
  resolveStack(
    scope: FontAssignmentScope,
    prefs: AppFontPreferences,
    allFonts: RegisteredFont[]
  ): string {
    const findFont = (id?: string) => (id ? allFonts.find((f) => f.id === id) : undefined);
    const directFont = findFont(prefs[scope]);
    const appWideFont = findFont(prefs.appWide);

    if (scope === 'urdu') {
      if (directFont) return `"${directFont.cssFamily}", ${DEFAULT_LOCAL_URDU_STACK}`;
      if (appWideFont && appWideFont.supportsUrdu) {
        return `"${appWideFont.cssFamily}", ${DEFAULT_LOCAL_URDU_STACK}`;
      }
      return DEFAULT_LOCAL_URDU_STACK;
    }

    if (scope === 'pashto') {
      if (directFont) return `"${directFont.cssFamily}", ${DEFAULT_LOCAL_PASHTO_STACK}`;
      const urduFallback = findFont(prefs.urdu);
      if (urduFallback) return `"${urduFallback.cssFamily}", ${DEFAULT_LOCAL_PASHTO_STACK}`;
      return DEFAULT_LOCAL_PASHTO_STACK;
    }

    if (scope === 'arabic') {
      if (directFont) return `"${directFont.cssFamily}", ${DEFAULT_LOCAL_ARABIC_STACK}`;
      const urduFallback = findFont(prefs.urdu);
      if (urduFallback) return `"${urduFallback.cssFamily}", ${DEFAULT_LOCAL_ARABIC_STACK}`;
      return DEFAULT_LOCAL_ARABIC_STACK;
    }

    if (scope === 'english') {
      if (directFont) return `"${directFont.cssFamily}", ${DEFAULT_LOCAL_ENGLISH_STACK}`;
      if (appWideFont) return `"${appWideFont.cssFamily}", ${DEFAULT_LOCAL_ENGLISH_STACK}`;
      return DEFAULT_LOCAL_ENGLISH_STACK;
    }

    const active = directFont || appWideFont;
    if (active) {
      return `"${active.cssFamily}", ${DEFAULT_LOCAL_ENGLISH_STACK}`;
    }
    return DEFAULT_LOCAL_ENGLISH_STACK;
  },

  /**
   * Applies all global font families + typography style CSS custom properties to documentElement.
   */
  applyGlobalTypographyToDocument(
    state: AppTypographyState,
    allFonts: RegisteredFont[],
    legacyPrefs?: AppFontPreferences
  ): void {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const root = document.documentElement;
    const findFont = (id?: string) => (id ? allFonts.find((f) => f.id === id) : undefined);

    const g = state.global;
    const defaultFontId = g.defaultApp.fontId || legacyPrefs?.appWide;
    const urduFontId = g.urdu.fontId || legacyPrefs?.urdu;
    const englishFontId = g.english.fontId || legacyPrefs?.english;
    const pashtoFontId = g.pashto?.fontId || legacyPrefs?.pashto;
    const arabicFontId = g.arabic?.fontId || legacyPrefs?.arabic;
    const headingFontId = g.heading.fontId || legacyPrefs?.heading;
    const bodyFontId = g.body.fontId || legacyPrefs?.body;
    const buttonFontId = g.button.fontId || legacyPrefs?.button || legacyPrefs?.menuAndButton;
    const navFontId = g.navigation.fontId || legacyPrefs?.navigation || legacyPrefs?.menuAndButton;
    const tableFontId = g.table.fontId || legacyPrefs?.table;

    const defaultFont = findFont(defaultFontId);
    const urduFont = findFont(urduFontId);
    const pashtoFont = findFont(pashtoFontId);
    const arabicFont = findFont(arabicFontId);
    const docFont = findFont(legacyPrefs?.documentPreview);
    const certFont = findFont(legacyPrefs?.certificateReport);

    const englishBoldVariant = englishFontId
      ? findBoldVariantFont(englishFontId, allFonts)
      : undefined;
    const urduBoldVariant = urduFontId
      ? findBoldVariantFont(urduFontId, allFonts)
      : undefined;

    // Build global unicode-range @font-face aliases so English letters + numbers (0-9)
    // and Urdu script render strictly in their respective chosen fonts across the entire app,
    // even inside mixed strings (e.g. "کلاس 5th • داخلہ 2026").
    const DUAL_FONT_STYLE_ID = 'gps-global-dual-font-style';
    const ENG_NUM_RANGE =
      'U+0000-00FF, U+0100-024F, U+0250-02AF, U+2000-206F, U+20A0-20CF, U+2100-214F';
    const URDU_SCRIPT_RANGE =
      'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF';
    const englishFontForAlias = findFont(englishFontId) || defaultFont;
    const dualRules: string[] = [];

    if (englishFontForAlias?.url) {
      const regUrl = FontLoader.resolveRuntimeFontUrl(englishFontForAlias.url).replace(/"/g, '\\"');
      if (englishBoldVariant?.url && englishBoldVariant.id !== englishFontForAlias.id) {
        const boldUrl = FontLoader.resolveRuntimeFontUrl(englishBoldVariant.url).replace(/"/g, '\\"');
        dualRules.push(
          `@font-face { font-family: "GPSGlobalEnglishNums"; src: url("${regUrl}") format("${englishFontForAlias.cssFormat}"); font-weight: 100 500; font-style: normal; font-display: swap; unicode-range: ${ENG_NUM_RANGE}; }`,
          `@font-face { font-family: "GPSGlobalEnglishNums"; src: url("${boldUrl}") format("${englishBoldVariant.cssFormat}"); font-weight: 600 900; font-style: normal; font-display: swap; unicode-range: ${ENG_NUM_RANGE}; }`
        );
      } else {
        dualRules.push(
          `@font-face { font-family: "GPSGlobalEnglishNums"; src: url("${regUrl}") format("${englishFontForAlias.cssFormat}"); font-weight: 100 900; font-style: normal; font-display: swap; unicode-range: ${ENG_NUM_RANGE}; }`
        );
      }
    }

    if (urduFont?.url) {
      const regUrl = FontLoader.resolveRuntimeFontUrl(urduFont.url).replace(/"/g, '\\"');
      if (urduBoldVariant?.url && urduBoldVariant.id !== urduFont.id) {
        const boldUrl = FontLoader.resolveRuntimeFontUrl(urduBoldVariant.url).replace(/"/g, '\\"');
        dualRules.push(
          `@font-face { font-family: "GPSGlobalUrduScript"; src: url("${regUrl}") format("${urduFont.cssFormat}"); font-weight: 100 500; font-style: normal; font-display: swap; unicode-range: ${URDU_SCRIPT_RANGE}; }`,
          `@font-face { font-family: "GPSGlobalUrduScript"; src: url("${boldUrl}") format("${urduBoldVariant.cssFormat}"); font-weight: 600 900; font-style: normal; font-display: swap; unicode-range: ${URDU_SCRIPT_RANGE}; }`
        );
      } else {
        dualRules.push(
          `@font-face { font-family: "GPSGlobalUrduScript"; src: url("${regUrl}") format("${urduFont.cssFormat}"); font-weight: 100 900; font-style: normal; font-display: swap; unicode-range: ${URDU_SCRIPT_RANGE}; }`
        );
      }
    }

    if (document.head) {
      let dualStyleEl = document.getElementById(DUAL_FONT_STYLE_ID) as HTMLStyleElement | null;
      if (dualRules.length > 0) {
        if (!dualStyleEl) {
          dualStyleEl = document.createElement('style');
          dualStyleEl.id = DUAL_FONT_STYLE_ID;
          document.head.appendChild(dualStyleEl);
        }
        dualStyleEl.textContent = dualRules.join('\n');
      } else if (dualStyleEl) {
        dualStyleEl.textContent = '';
      }
    }

    const aliasPrefixParts: string[] = [];
    if (englishFontForAlias?.url) aliasPrefixParts.push('"GPSGlobalEnglishNums"');
    if (urduFont?.url) aliasPrefixParts.push('"GPSGlobalUrduScript"');
    const aliasPrefix = aliasPrefixParts.length > 0 ? `${aliasPrefixParts.join(', ')}, ` : '';

    const appStack = resolveEffectiveFontWithBold(
      defaultFontId,
      g.defaultApp.bold,
      allFonts,
      DEFAULT_LOCAL_ENGLISH_STACK
    ).stack;
    const rawEnglishStack = englishFontId
      ? resolveEffectiveFontWithBold(englishFontId, g.english.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack
      : appStack;
    const rawUrduStack = urduFontId
      ? resolveEffectiveFontWithBold(urduFontId, g.urdu.bold, allFonts, DEFAULT_LOCAL_URDU_STACK).stack
      : defaultFont?.supportsUrdu
      ? resolveEffectiveFontWithBold(defaultFont.id, g.urdu.bold, allFonts, DEFAULT_LOCAL_URDU_STACK).stack
      : DEFAULT_LOCAL_URDU_STACK;

    const englishStack = `${aliasPrefix}${rawEnglishStack}, ${rawUrduStack}`;
    const urduStack = `${aliasPrefix}${rawUrduStack}, ${rawEnglishStack}`;
    const compositeAppStack = `${aliasPrefix}${appStack}, ${rawUrduStack}`;

    const pashtoStack = pashtoFontId
      ? resolveEffectiveFontWithBold(pashtoFontId, g.pashto?.bold, allFonts, DEFAULT_LOCAL_PASHTO_STACK).stack
      : DEFAULT_LOCAL_PASHTO_STACK;
    const arabicStack = arabicFontId
      ? resolveEffectiveFontWithBold(arabicFontId, g.arabic?.bold, allFonts, DEFAULT_LOCAL_ARABIC_STACK).stack
      : DEFAULT_LOCAL_ARABIC_STACK;
    const headingStack = headingFontId
      ? `${aliasPrefix}${resolveEffectiveFontWithBold(headingFontId, g.heading.bold, allFonts, appStack).stack}, ${rawUrduStack}`
      : compositeAppStack;
    const bodyStack = bodyFontId
      ? `${aliasPrefix}${resolveEffectiveFontWithBold(bodyFontId, g.body.bold, allFonts, rawEnglishStack).stack}, ${rawUrduStack}`
      : englishStack;
    const buttonStack = buttonFontId
      ? `${aliasPrefix}${resolveEffectiveFontWithBold(buttonFontId, g.button.bold, allFonts, appStack).stack}, ${rawUrduStack}`
      : compositeAppStack;
    const navStack = navFontId
      ? `${aliasPrefix}${resolveEffectiveFontWithBold(navFontId, g.navigation.bold, allFonts, appStack).stack}, ${rawUrduStack}`
      : compositeAppStack;
    const tableStack = tableFontId
      ? `${aliasPrefix}${resolveEffectiveFontWithBold(tableFontId, g.table.bold, allFonts, rawEnglishStack).stack}, ${rawUrduStack}`
      : bodyStack;
    const docStack = docFont ? `${aliasPrefix}${quoteFontStack(docFont, rawEnglishStack)}, ${rawUrduStack}` : bodyStack;
    const certStack = certFont ? `${aliasPrefix}${quoteFontStack(certFont, rawEnglishStack)}, ${rawUrduStack}` : bodyStack;

    // Core font-family tokens
    root.style.setProperty('--app-font-family', compositeAppStack);
    root.style.setProperty('--english-font-family', englishStack);
    root.style.setProperty('--urdu-font-family', urduStack);
    root.style.setProperty('--pashto-font-family', pashtoStack);
    root.style.setProperty('--arabic-font-family', arabicStack);
    root.style.setProperty('--heading-font-family', headingStack);
    root.style.setProperty('--body-font-family', bodyStack);
    root.style.setProperty('--button-font-family', buttonStack);
    root.style.setProperty('--nav-font-family', navStack);
    root.style.setProperty('--table-font-family', tableStack);

    // Backward-compatible legacy tokens
    root.style.setProperty('--app-font-app', compositeAppStack);
    root.style.setProperty('--app-font-english', englishStack);
    root.style.setProperty('--app-font-urdu', urduStack);
    root.style.setProperty('--app-font-pashto', pashtoStack);
    root.style.setProperty('--app-font-arabic', arabicStack);
    root.style.setProperty('--app-font-menu', buttonStack);
    root.style.setProperty('--app-font-doc-preview', docStack);
    root.style.setProperty('--app-font-certificate', certStack);

    // Nastaleeq-safe Urdu, Pashto & Arabic line-height unless user customized it explicitly
    const effectiveUrduLineHeight =
      typeof g.urdu.lineHeight === 'number'
        ? String(g.urdu.lineHeight)
        : urduFont?.isNastaleeq || defaultFont?.isNastaleeq
        ? '2.25'
        : '1.95';
    root.style.setProperty('--urdu-line-height', effectiveUrduLineHeight);

    const effectivePashtoLineHeight =
      typeof g.pashto?.lineHeight === 'number'
        ? String(g.pashto.lineHeight)
        : pashtoFont?.isNastaleeq
        ? '2.2'
        : '1.9';
    root.style.setProperty('--pashto-line-height', effectivePashtoLineHeight);

    const effectiveArabicLineHeight =
      typeof g.arabic?.lineHeight === 'number'
        ? String(g.arabic.lineHeight)
        : arabicFont?.isNastaleeq
        ? '2.2'
        : '1.95';
    root.style.setProperty('--arabic-line-height', effectiveArabicLineHeight);

    // Apply per-slot typography style tokens
    applySlotStyleVars(root, 'app', g.defaultApp);
    applySlotStyleVars(root, 'urdu', g.urdu);
    applySlotStyleVars(root, 'english', g.english);
    applySlotStyleVars(root, 'pashto', g.pashto || {});
    applySlotStyleVars(root, 'arabic', g.arabic || {});
    applySlotStyleVars(root, 'heading', g.heading);
    applySlotStyleVars(root, 'body', g.body);
    applySlotStyleVars(root, 'button', g.button);
    applySlotStyleVars(root, 'nav', g.navigation);
    applySlotStyleVars(root, 'table', g.table);

    // Mark active flags so CSS rules only apply overrides when user configured them
    root.dataset.hasGlobalDefaultStyle = hasAnyStyleOverride(g.defaultApp) ? 'true' : 'false';
    root.dataset.hasGlobalHeadingStyle = hasAnyStyleOverride(g.heading) ? 'true' : 'false';
    root.dataset.hasGlobalBodyStyle = hasAnyStyleOverride(g.body) ? 'true' : 'false';
    root.dataset.hasGlobalButtonStyle = hasAnyStyleOverride(g.button) ? 'true' : 'false';
    root.dataset.hasGlobalNavStyle = hasAnyStyleOverride(g.navigation) ? 'true' : 'false';
    root.dataset.hasGlobalTableStyle = hasAnyStyleOverride(g.table) ? 'true' : 'false';
    root.dataset.hasGlobalUrduStyle = hasAnyStyleOverride(g.urdu) ? 'true' : 'false';
    root.dataset.hasGlobalEnglishStyle = hasAnyStyleOverride(g.english) ? 'true' : 'false';
    root.dataset.hasGlobalPashtoStyle = hasAnyStyleOverride(g.pashto) ? 'true' : 'false';
    root.dataset.hasGlobalArabicStyle = hasAnyStyleOverride(g.arabic) ? 'true' : 'false';
  },

  /**
   * Backward-compatible entry point used by CustomFontService.
   */
  applyCssVariables(prefs: AppFontPreferences, allFonts: RegisteredFont[]): void {
    const state = this.getTypographyState();
    this.applyGlobalTypographyToDocument(state, allFonts, prefs);
  },

  async applyFontsToRoot(prefs: AppFontPreferences, allFonts: RegisteredFont[]): Promise<void> {
    const state = this.getTypographyState();
    const activeIds = new Set<string>();
    const addWithBold = (id?: string, bold?: boolean) => {
      if (!id) return;
      activeIds.add(id);
      if (bold) {
        const bv = findBoldVariantFont(id, allFonts);
        if (bv) activeIds.add(bv.id);
      }
    };
    Object.values(prefs || {}).forEach((id) => {
      if (id) activeIds.add(id);
    });
    Object.values(state.global).forEach((slot) => {
      if (slot?.fontId) addWithBold(slot.fontId, slot.bold);
    });
    Object.values(state.modules).forEach((mod) => {
      if (!mod?.enabled) return;
      [
        mod.fontId,
        mod.urduFontId,
        mod.englishFontId,
        mod.pashtoFontId,
        mod.arabicFontId,
        mod.headingFontId,
        mod.cardSubtitleFontId,
        mod.cardLabelFontId,
        mod.bodyFontId,
        mod.buttonFontId,
        mod.smallInfoFontId,
      ].forEach((id) => addWithBold(id, mod.bold));
    });
    if (state.documents) {
      Object.values(state.documents).forEach((docCfg) => {
        if (!docCfg?.enabled) return;
        [docCfg.englishFontId, docCfg.urduFontId, docCfg.pashtoFontId, docCfg.arabicFontId].forEach(
          (id) => {
            if (id) activeIds.add(id);
          }
        );
      });
    }

    await Promise.all(
      Array.from(activeIds).map(async (id) => {
        const font = allFonts.find((f) => f.id === id);
        if (font && font.source === 'my_fonts_folder') {
          await FontLoader.ensureProjectFontLoaded(font);
        }
      })
    );

    this.applyGlobalTypographyToDocument(state, allFonts, prefs);
  },

  /**
   * Builds module-scoped inline CSS custom properties for <ModuleTypographyScope />.
   * Ensures module typography overrides apply strictly inside the selected module
   * and NEVER bleed into any other module or global chrome.
   */
  buildModuleScopedStyle(
    moduleId: string,
    state: AppTypographyState,
    allFonts: RegisteredFont[]
  ): { enabled: boolean; style: Record<string, string>; activeFontIds: string[] } {
    const cfg = state.modules[moduleId];
    if (!cfg || !cfg.enabled) {
      return { enabled: false, style: {}, activeFontIds: [] };
    }

    const findFont = (id?: string) => (id ? allFonts.find((f) => f.id === id) : undefined);
    const primaryFont = findFont(cfg.fontId);
    const urduFont = findFont(cfg.urduFontId);
    const englishFont = findFont(cfg.englishFontId);
    const pashtoFont = findFont(cfg.pashtoFontId);
    const arabicFont = findFont(cfg.arabicFontId);
    const headingFont = findFont(cfg.headingFontId);
    const subtitleFont = findFont(cfg.cardSubtitleFontId);
    const labelFont = findFont(cfg.cardLabelFontId);
    const bodyFont = findFont(cfg.bodyFontId);
    const buttonFont = findFont(cfg.buttonFontId);
    const smallInfoFont = findFont(cfg.smallInfoFontId);

    const activeFontIds = Array.from(
      new Set(
        [
          cfg.fontId,
          cfg.urduFontId,
          cfg.englishFontId,
          cfg.pashtoFontId,
          cfg.arabicFontId,
          cfg.headingFontId,
          cfg.cardSubtitleFontId,
          cfg.cardLabelFontId,
          cfg.bodyFontId,
          cfg.buttonFontId,
          cfg.smallInfoFontId,
        ].filter(Boolean) as string[]
      )
    );

    const style: Record<string, string> = {};

    if (primaryFont) {
      const stack = resolveEffectiveFontWithBold(primaryFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--mod-font-family'] = stack;
      style['--app-font-family'] = stack;
      style['--app-font-app'] = stack;
      if (!englishFont) {
        style['--english-font-family'] = stack;
        style['--app-font-english'] = stack;
      }
      if (!urduFont && primaryFont.supportsUrdu) {
        const uStack = resolveEffectiveFontWithBold(primaryFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_URDU_STACK).stack;
        style['--urdu-font-family'] = uStack;
        style['--app-font-urdu'] = uStack;
      }
    }

    if (englishFont) {
      const stack = resolveEffectiveFontWithBold(englishFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--mod-english-font-family'] = stack;
      style['--english-font-family'] = stack;
      style['--app-font-english'] = stack;
    }

    if (urduFont) {
      const stack = resolveEffectiveFontWithBold(urduFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_URDU_STACK).stack;
      style['--mod-urdu-font-family'] = stack;
      style['--urdu-font-family'] = stack;
      style['--app-font-urdu'] = stack;
      style['--urdu-line-height'] = cfg.lineHeight
        ? String(cfg.lineHeight)
        : urduFont.isNastaleeq
        ? '2.25'
        : '1.95';
    }

    if (pashtoFont) {
      const stack = resolveEffectiveFontWithBold(pashtoFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_PASHTO_STACK).stack;
      style['--mod-pashto-font-family'] = stack;
      style['--pashto-font-family'] = stack;
      style['--app-font-pashto'] = stack;
    }

    if (arabicFont) {
      const stack = resolveEffectiveFontWithBold(arabicFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ARABIC_STACK).stack;
      style['--mod-arabic-font-family'] = stack;
      style['--arabic-font-family'] = stack;
      style['--app-font-arabic'] = stack;
    }

    if (headingFont) {
      const stack = resolveEffectiveFontWithBold(headingFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--mod-heading-font-family'] = stack;
      style['--heading-font-family'] = stack;
    } else if (primaryFont) {
      style['--mod-heading-font-family'] = resolveEffectiveFontWithBold(primaryFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--heading-font-family'] = style['--mod-heading-font-family'];
    }

    if (subtitleFont) {
      style['--mod-subtitle-font-family'] = quoteFontStack(subtitleFont, DEFAULT_LOCAL_ENGLISH_STACK);
    }
    if (labelFont) {
      style['--mod-label-font-family'] = quoteFontStack(labelFont, DEFAULT_LOCAL_ENGLISH_STACK);
    }
    if (smallInfoFont) {
      style['--mod-small-info-font-family'] = quoteFontStack(smallInfoFont, DEFAULT_LOCAL_ENGLISH_STACK);
    }

    if (bodyFont) {
      const stack = resolveEffectiveFontWithBold(bodyFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--mod-body-font-family'] = stack;
      style['--body-font-family'] = stack;
    } else if (primaryFont) {
      style['--mod-body-font-family'] = resolveEffectiveFontWithBold(primaryFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--body-font-family'] = style['--mod-body-font-family'];
    }

    if (buttonFont) {
      const stack = resolveEffectiveFontWithBold(buttonFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--mod-button-font-family'] = stack;
      style['--button-font-family'] = stack;
      style['--app-font-menu'] = stack;
    } else if (primaryFont) {
      style['--mod-button-font-family'] = resolveEffectiveFontWithBold(primaryFont.id, cfg.bold, allFonts, DEFAULT_LOCAL_ENGLISH_STACK).stack;
      style['--button-font-family'] = style['--mod-button-font-family'];
      style['--app-font-menu'] = style['--mod-button-font-family'];
    }

    const modBaseSize = getEffectiveFontSizeCss(cfg);
    if (modBaseSize) style['--mod-font-size'] = modBaseSize;
    if (cfg.headingSize) style['--mod-heading-size'] = `${cfg.headingSize}px`;
    if (cfg.subtitleSize) style['--mod-subtitle-size'] = `${cfg.subtitleSize}px`;
    if (cfg.bodySize) style['--mod-body-size'] = `${cfg.bodySize}px`;
    if (cfg.buttonSize) style['--mod-button-size'] = `${cfg.buttonSize}px`;
    if (cfg.smallInfoSize) style['--mod-small-info-size'] = `${cfg.smallInfoSize}px`;

    const weight = cfg.bold ? '700' : cfg.fontWeight ? String(cfg.fontWeight) : undefined;
    if (weight) style['--mod-font-weight'] = weight;
    if (cfg.italic) style['--mod-font-style'] = 'italic';
    if (cfg.underline) style['--mod-text-decoration'] = 'underline';
    if (typeof cfg.lineHeight === 'number') style['--mod-line-height'] = String(cfg.lineHeight);
    if (typeof cfg.letterSpacing === 'number') {
      style['--mod-letter-spacing'] = `${cfg.letterSpacing}px`;
    }
    if (cfg.textAlign && cfg.textAlign !== 'inherit') style['--mod-text-align'] = cfg.textAlign;
    if (cfg.direction && cfg.direction !== 'inherit') style['--mod-direction'] = cfg.direction;
    if (cfg.textColor) style['--mod-text-color'] = cfg.textColor;

    return { enabled: true, style, activeFontIds };
  },
};

function hasAnyStyleOverride(opts?: TypographyStyleOptions): boolean {
  if (!opts) return false;
  return Boolean(
    opts.fontSizePt ||
      opts.fontSize ||
      opts.fontWeight ||
      opts.bold ||
      opts.italic ||
      opts.underline ||
      typeof opts.letterSpacing === 'number' ||
      typeof opts.lineHeight === 'number' ||
      (opts.textAlign && opts.textAlign !== 'inherit') ||
      (opts.direction && opts.direction !== 'inherit') ||
      opts.textColor
  );
}
