/**
 * Separate Examination Paper Language Font Settings Service (Modules 2, 3, 4 & 5)
 *
 * Independent of the general application Font Manager.
 * Manages per-language paper typography settings for:
 *   - English ('en', LTR)
 *   - Urdu ('ur', RTL)
 *   - Pashto ('ps', RTL)
 *   - Arabic ('ar', RTL)
 *
 * Priority Order (Module 5):
 *   1. Current paper's manually selected font override (paper.paperFontOverride)
 *   2. Specific paper component sizes (heading, instructions, question, options)
 *   3. Saved paper snapshot (immutable for existing papers) OR Language-specific Paper Font Settings
 *   4. Existing global Font Manager language settings
 *   5. Application default local font stack
 */

import {
  PaperFontOverride,
  PaperFontSettingsMap,
  PaperLanguageCode,
  PaperLanguageFontConfig,
  SemesterExamPaper,
} from '../types';
import {
  DEFAULT_LOCAL_ARABIC_STACK,
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_PASHTO_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontManager,
  RegisteredFont,
} from './fontManager';

const STORAGE_KEY = 'gps_chambai_paper_font_settings_v1';

export const PAPER_FONT_SIZE_MIN_PT = 8;
export const PAPER_FONT_SIZE_MAX_PT = 36;

export interface PaperLanguageMeta {
  code: PaperLanguageCode;
  label: string;
  nativeLabel: string;
  direction: 'ltr' | 'rtl';
  defaultAlign: 'left' | 'right';
  sampleTitle: string;
  sampleInstructions: string;
  sampleQuestion: string;
  sampleOptions: string[];
  labels: {
    schoolHeader: string;
    studentName: string;
    className: string;
    subject: string;
    date: string;
    timeAllowed: string;
    totalMarks: string;
    instructions: string;
    questionPrefix: (num: number) => string;
    marksLabel: (marks: number) => string;
    teacherSign: string;
    headTeacherSign: string;
  };
}

export const PAPER_LANGUAGES_META: Record<PaperLanguageCode, PaperLanguageMeta> = {
  en: {
    code: 'en',
    label: 'English',
    nativeLabel: 'English (LTR)',
    direction: 'ltr',
    defaultAlign: 'left',
    sampleTitle: '1st Semester Examination — English (Class 5)',
    sampleInstructions: 'Attempt all questions neatly. Read each question carefully before answering.',
    sampleQuestion: 'Write five sentences about your school and explain why discipline is important.',
    sampleOptions: ['(A) Punctuality', '(B) Cleanliness', '(C) Respect for teachers', '(D) All of the above'],
    labels: {
      schoolHeader: 'GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT',
      studentName: 'Student Name',
      className: 'Class',
      subject: 'Subject',
      date: 'Date',
      timeAllowed: 'Time Allowed',
      totalMarks: 'Total Marks',
      instructions: 'Instructions',
      questionPrefix: (num) => `Q.${num}`,
      marksLabel: (m) => `(${m} Marks)`,
      teacherSign: 'Subject Teacher / Class Incharge',
      headTeacherSign: 'Head Teacher — GPS Chambai Kohat',
    },
  },
  ur: {
    code: 'ur',
    label: 'Urdu',
    nativeLabel: 'اردو (RTL)',
    direction: 'rtl',
    defaultAlign: 'right',
    sampleTitle: 'پہلا سمسٹر امتحان — اردو (جماعت پنجم)',
    sampleInstructions: 'تمام سوالات کے جوابات صاف اور خوشخط تحریر کریں۔ ہر سوال کے نمبر سامنے درج ہیں۔',
    sampleQuestion: 'اپنے سکول کے بارے میں پانچ جملے لکھیں اور علم کی اہمیت بیان کریں۔',
    sampleOptions: ['(الف) وقت کی پابندی', '(ب) صفائی نصف ایمان ہے', '(ج) اساتذہ کا احترام', '(د) مندرجہ بالا تمام'],
    labels: {
      schoolHeader: 'گورنمنٹ پرائمری سکول چمبئی کوہاٹ',
      studentName: 'نام طالب علم',
      className: 'جماعت',
      subject: 'مضمون',
      date: 'تاریخ',
      timeAllowed: 'کل وقت',
      totalMarks: 'کل نمبر',
      instructions: 'ہدایات',
      questionPrefix: (num) => `سوال نمبر ${num}`,
      marksLabel: (m) => `(${m} نمبر)`,
      teacherSign: 'دستخط کلاس ٹیچر',
      headTeacherSign: 'دستخط ہیڈ ٹیچر — جی پی ایس چمبئی کوہاٹ',
    },
  },
  ps: {
    code: 'ps',
    label: 'Pashto',
    nativeLabel: 'پښتو (RTL)',
    direction: 'rtl',
    defaultAlign: 'right',
    sampleTitle: 'لومړی سمسټر ازموینه — پښتو (پنځم ټولګی)',
    sampleInstructions: 'ټولې پوښتنې په پاک او ښایسته خط ولیکئ۔ د هرې پوښتنې نمرې مخامخ لیکل شوې دي۔',
    sampleQuestion: 'د خپل ښوونځي په اړه پنځه جملې ولیکئ او د زده کړې ارزښت بیان کړئ۔',
    sampleOptions: ['(الف) د وخت پابندي', '(ب) پاکوالی', '(ج) د ښوونکو درناوی', '(د) پورته ټول'],
    labels: {
      schoolHeader: 'د چمبۍ دولتي لومړنی ښوونځی کوہاټ',
      studentName: 'د زده کوونکي نوم',
      className: 'ټولګی',
      subject: 'مضمون',
      date: 'نېټه',
      timeAllowed: 'ټول وخت',
      totalMarks: 'ټولې نمرې',
      instructions: 'لارښوونې',
      questionPrefix: (num) => `پوښتنه ${num}`,
      marksLabel: (m) => `(${m} نمرې)`,
      teacherSign: 'د مضمون ښوونکی',
      headTeacherSign: 'د ښوونځي مشر — جي پي ايس چمبۍ کوهاټ',
    },
  },
  ar: {
    code: 'ar',
    label: 'Arabic',
    nativeLabel: 'العربية (RTL)',
    direction: 'rtl',
    defaultAlign: 'right',
    sampleTitle: 'امتحان الفصل الدراسي الأول — اللغة العربية (الصف الخامس)',
    sampleInstructions: 'أجب عن جميع الأسئلة بخط واضح ومرتب، والدرجات موضحة أمام كل سؤال.',
    sampleQuestion: 'اكتب خمس جمل مفيدة عن مدرستك وبيّن فضل طلب العلم والأدب.',
    sampleOptions: ['(أ) احترام المعلم', '(ب) المحافظة على الوقت', '(ج) النظافة والنظام', '(د) جميع ما سبق'],
    labels: {
      schoolHeader: 'المدرسة الابتدائية الحكومية تشمبي كوهات',
      studentName: 'اسم الطالب',
      className: 'الصف',
      subject: 'المادة',
      date: 'التاريخ',
      timeAllowed: 'الزمن المحدد',
      totalMarks: 'مجموع الدرجات',
      instructions: 'التعليمات',
      questionPrefix: (num) => `السؤال ${num}`,
      marksLabel: (m) => `(${m} درجات)`,
      teacherSign: 'توقيع معلم المادة',
      headTeacherSign: 'توقيع مدير المدرسة — تشمبي كوهات',
    },
  },
};

export const PAPER_LANGUAGE_ORDER: PaperLanguageCode[] = ['en', 'ur', 'ps', 'ar'];

export function createDefaultLanguagePaperFontConfig(
  lang: PaperLanguageCode
): PaperLanguageFontConfig {
  const isRtl = lang !== 'en';
  return {
    language: lang,
    fontId: '',
    isBold: false,
    fontSizePt: isRtl ? 14 : 12,
    headingFontSizePt: isRtl ? 18 : 16,
    questionFontSizePt: isRtl ? 14 : 12,
    optionsFontSizePt: isRtl ? 13 : 11,
    instructionsFontSizePt: isRtl ? 13 : 11,
    lineSpacing: lang === 'ur' ? 2.15 : isRtl ? 2.0 : 1.5,
    paragraphSpacingPt: isRtl ? 10 : 8,
    textAlign: isRtl ? 'right' : 'left',
    textDirection: isRtl ? 'rtl' : 'ltr',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultPaperFontSettingsMap(): PaperFontSettingsMap {
  return {
    en: createDefaultLanguagePaperFontConfig('en'),
    ur: createDefaultLanguagePaperFontConfig('ur'),
    ps: createDefaultLanguagePaperFontConfig('ps'),
    ar: createDefaultLanguagePaperFontConfig('ar'),
  };
}

function clampPt(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(PAPER_FONT_SIZE_MIN_PT, Math.min(PAPER_FONT_SIZE_MAX_PT, Math.round(n * 2) / 2));
}

function clampLineSpacing(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1.1, Math.min(3.2, Number(n.toFixed(2))));
}

function clampParagraphSpacing(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(36, Math.round(n)));
}

export function sanitizePaperLanguageFontConfig(
  lang: PaperLanguageCode,
  raw?: Partial<PaperLanguageFontConfig>
): PaperLanguageFontConfig {
  const def = createDefaultLanguagePaperFontConfig(lang);
  if (!raw || typeof raw !== 'object') return def;

  const validAlign =
    raw.textAlign && ['left', 'right', 'center', 'justify'].includes(raw.textAlign)
      ? raw.textAlign
      : def.textAlign;
  const validDir =
    raw.textDirection && (raw.textDirection === 'ltr' || raw.textDirection === 'rtl')
      ? raw.textDirection
      : def.textDirection;

  return {
    language: lang,
    fontId: typeof raw.fontId === 'string' ? raw.fontId.trim() : def.fontId,
    isBold: typeof raw.isBold === 'boolean' ? raw.isBold : def.isBold,
    fontSizePt: clampPt(raw.fontSizePt, def.fontSizePt),
    headingFontSizePt: clampPt(raw.headingFontSizePt, def.headingFontSizePt),
    questionFontSizePt: clampPt(raw.questionFontSizePt, def.questionFontSizePt),
    optionsFontSizePt: clampPt(raw.optionsFontSizePt, def.optionsFontSizePt),
    instructionsFontSizePt: clampPt(raw.instructionsFontSizePt, def.instructionsFontSizePt),
    lineSpacing: clampLineSpacing(raw.lineSpacing, def.lineSpacing),
    paragraphSpacingPt: clampParagraphSpacing(raw.paragraphSpacingPt, def.paragraphSpacingPt),
    textAlign: validAlign,
    textDirection: validDir,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function getDefaultStackForPaperLang(lang: PaperLanguageCode): string {
  switch (lang) {
    case 'ur':
      return DEFAULT_LOCAL_URDU_STACK;
    case 'ps':
      return DEFAULT_LOCAL_PASHTO_STACK;
    case 'ar':
      return DEFAULT_LOCAL_ARABIC_STACK;
    case 'en':
    default:
      return DEFAULT_LOCAL_ENGLISH_STACK;
  }
}

export interface ResolvedPaperTypography {
  language: PaperLanguageCode;
  config: PaperLanguageFontConfig;
  fontFamilyStack: string;
  fontWeight: number;
  boldVariantUsed: boolean;
  selectedFont?: RegisteredFont;
  selectedFontName: string;
  referencedFontIds: string[];
  sourceTier:
    | 'paper_override'
    | 'paper_snapshot'
    | 'paper_language_setting'
    | 'global_font_manager'
    | 'app_default';
}

export interface MixedLanguageSegment {
  text: string;
  lang: PaperLanguageCode;
  dir: 'ltr' | 'rtl';
  isExplicitTag: boolean;
}

const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_WORD_REGEX = /[A-Za-z][A-Za-z0-9\s.,;:!?()[\]{}'"%+=\-/_]*[A-Za-z0-9)]|[A-Za-z]{2,}/g;
const ARABIC_RUN_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u060C\u061B\u061F\u0640\s0-9٠-٩۰-۹،؛؟۔()[\]«»\-]*/g;
const PASHTO_SPECIFIC_REGEX = /[ښږڅځډټړڼۍې]/;

function escapeHtml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitAutoScriptRuns(
  chunk: string,
  primaryLang: PaperLanguageCode
): MixedLanguageSegment[] {
  if (!chunk) return [];
  const primaryDir: 'ltr' | 'rtl' = primaryLang === 'en' ? 'ltr' : 'rtl';
  const segments: MixedLanguageSegment[] = [];

  if (primaryLang === 'en') {
    // Inside an English paper, isolate any embedded Arabic/Urdu/Pashto RTL script runs
    if (!ARABIC_SCRIPT_REGEX.test(chunk)) {
      return [{ text: chunk, lang: 'en', dir: 'ltr', isExplicitTag: false }];
    }
    let lastIdx = 0;
    const re = new RegExp(ARABIC_RUN_REGEX.source, 'g');
    let match: RegExpExecArray | null;
    while ((match = re.exec(chunk)) !== null) {
      if (match.index > lastIdx) {
        segments.push({
          text: chunk.slice(lastIdx, match.index),
          lang: 'en',
          dir: 'ltr',
          isExplicitTag: false,
        });
      }
      const rtlRun = match[0];
      const detectedRtlLang: PaperLanguageCode = PASHTO_SPECIFIC_REGEX.test(rtlRun) ? 'ps' : 'ur';
      segments.push({
        text: rtlRun,
        lang: detectedRtlLang,
        dir: 'rtl',
        isExplicitTag: false,
      });
      lastIdx = match.index + rtlRun.length;
    }
    if (lastIdx < chunk.length) {
      segments.push({
        text: chunk.slice(lastIdx),
        lang: 'en',
        dir: 'ltr',
        isExplicitTag: false,
      });
    }
    return segments;
  }

  // Inside an RTL paper (Urdu, Pashto, Arabic), isolate inline English/Latin terms as strict LTR
  if (!/[A-Za-z]{2,}/.test(chunk)) {
    return [{ text: chunk, lang: primaryLang, dir: primaryDir, isExplicitTag: false }];
  }
  let lastIdx = 0;
  const re = new RegExp(LATIN_WORD_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = re.exec(chunk)) !== null) {
    if (match.index > lastIdx) {
      segments.push({
        text: chunk.slice(lastIdx, match.index),
        lang: primaryLang,
        dir: primaryDir,
        isExplicitTag: false,
      });
    }
    segments.push({
      text: match[0],
      lang: 'en',
      dir: 'ltr',
      isExplicitTag: false,
    });
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < chunk.length) {
    segments.push({
      text: chunk.slice(lastIdx),
      lang: primaryLang,
      dir: primaryDir,
      isExplicitTag: false,
    });
  }
  return segments;
}

export const PaperFontSettingsService = {
  loadAll(): PaperFontSettingsMap {
    const defaults = createDefaultPaperFontSettingsMap();
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<Record<PaperLanguageCode, Partial<PaperLanguageFontConfig>>>;
      if (!parsed || typeof parsed !== 'object') return defaults;
      return {
        en: sanitizePaperLanguageFontConfig('en', parsed.en),
        ur: sanitizePaperLanguageFontConfig('ur', parsed.ur),
        ps: sanitizePaperLanguageFontConfig('ps', parsed.ps),
        ar: sanitizePaperLanguageFontConfig('ar', parsed.ar),
      };
    } catch {
      return defaults;
    }
  },

  getForLanguage(lang: PaperLanguageCode): PaperLanguageFontConfig {
    return this.loadAll()[lang];
  },

  /**
   * Saves font settings strictly for the specified paper language.
   * Never modifies the other three paper languages or the general app Font Manager.
   */
  saveForLanguage(
    lang: PaperLanguageCode,
    patch: Partial<PaperLanguageFontConfig>
  ): PaperLanguageFontConfig {
    const all = this.loadAll();
    const updated = sanitizePaperLanguageFontConfig(lang, {
      ...all[lang],
      ...patch,
      language: lang,
      updatedAt: new Date().toISOString(),
    });
    const next: PaperFontSettingsMap = {
      ...all,
      [lang]: updated,
    };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('gps-paper-font-settings-updated', { detail: { language: lang } })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
    return updated;
  },

  resetLanguage(lang: PaperLanguageCode): PaperLanguageFontConfig {
    return this.saveForLanguage(lang, createDefaultLanguagePaperFontConfig(lang));
  },

  resetAll(): PaperFontSettingsMap {
    const defaults = createDefaultPaperFontSettingsMap();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gps-paper-font-settings-updated'));
      }
    } catch {
      // ignore
    }
    return defaults;
  },

  inferPaperLanguage(
    paper?: Partial<Pick<SemesterExamPaper, 'paperLanguage' | 'isUrduRtl' | 'languageMode' | 'subject'>>
  ): PaperLanguageCode {
    if (
      paper?.paperLanguage &&
      PAPER_LANGUAGE_ORDER.includes(paper.paperLanguage)
    ) {
      return paper.paperLanguage;
    }
    const subj = (paper?.subject || '').toLowerCase();
    if (/pashto|pashtu|پښتو/.test(subj)) return 'ps';
    if (/arabic|nazra|quran|عربي|عربی/.test(subj)) return 'ar';
    if (paper?.isUrduRtl || paper?.languageMode === 'ur' || /urdu|islamiat|اردو|اسلامیات/.test(subj)) {
      return 'ur';
    }
    return 'en';
  },

  /**
   * 5-Tier Settings Priority Resolution (Module 5):
   * 1. Current paper manual override (paperFontOverride)
   * 2. Specific component settings (heading / instructions / question / options)
   * 3. Saved paper snapshot (keeps existing papers unchanged when global defaults change)
   *    OR Language-specific Paper Font Settings (for new papers / live language defaults)
   * 4. Existing global Font Manager settings (global.english / urdu / pashto / arabic)
   * 5. Application default local font stack
   */
  resolveEffectivePaperStyle(params: {
    language: PaperLanguageCode;
    snapshot?: PaperLanguageFontConfig;
    override?: PaperFontOverride;
    allFonts: RegisteredFont[];
  }): ResolvedPaperTypography {
    const { language, snapshot, override, allFonts } = params;
    const savedLangCfg = this.getForLanguage(language);
    const baseCfg: PaperLanguageFontConfig = snapshot
      ? sanitizePaperLanguageFontConfig(language, snapshot)
      : savedLangCfg;

    const mergedConfig: PaperLanguageFontConfig = sanitizePaperLanguageFontConfig(language, {
      ...baseCfg,
      ...(override || {}),
      fontId:
        override && override.fontId !== undefined ? override.fontId : baseCfg.fontId,
      isBold:
        override && typeof override.isBold === 'boolean' ? override.isBold : baseCfg.isBold,
    });

    const hasOverrideFont = Boolean(override?.fontId);
    const hasSnapshotFont = Boolean(snapshot?.fontId);
    const hasPaperLangFont = Boolean(savedLangCfg.fontId);

    // Tier 4 fallback: Global Font Manager language slot
    const globalState = FontManager.getTypographyState();
    const globalSlot =
      language === 'en'
        ? globalState.global.english
        : language === 'ur'
        ? globalState.global.urdu
        : language === 'ps'
        ? globalState.global.pashto
        : globalState.global.arabic;
    const globalFontId = globalSlot?.fontId || (language === 'en' ? globalState.global.defaultApp?.fontId : undefined);

    const effectiveFontId = mergedConfig.fontId || globalFontId || '';
    const fallbackStack = getDefaultStackForPaperLang(language);

    const resolvedBold = FontManager.resolveEffectiveFontWithBold(
      effectiveFontId || undefined,
      mergedConfig.isBold,
      allFonts,
      fallbackStack
    );

    let sourceTier: ResolvedPaperTypography['sourceTier'] = 'app_default';
    if (hasOverrideFont || (override && Object.keys(override).length > 0)) {
      sourceTier = 'paper_override';
    } else if (hasSnapshotFont) {
      sourceTier = 'paper_snapshot';
    } else if (hasPaperLangFont) {
      sourceTier = 'paper_language_setting';
    } else if (globalFontId) {
      sourceTier = 'global_font_manager';
    }

    const referencedFontIds: string[] = [];
    if (resolvedBold.baseFont?.id) referencedFontIds.push(resolvedBold.baseFont.id);
    if (resolvedBold.effectiveFont?.id && !referencedFontIds.includes(resolvedBold.effectiveFont.id)) {
      referencedFontIds.push(resolvedBold.effectiveFont.id);
    }

    return {
      language,
      config: mergedConfig,
      fontFamilyStack: resolvedBold.stack,
      fontWeight: mergedConfig.isBold ? 700 : 400,
      boldVariantUsed: resolvedBold.boldVariantUsed,
      selectedFont: resolvedBold.baseFont,
      selectedFontName: resolvedBold.baseFont?.displayName || 'System Default',
      referencedFontIds,
      sourceTier,
    };
  },

  /**
   * Parses mixed-language text containing explicit tags ([en]...[/en], [ur]...[/ur], [ps]...[/ps], [ar]...[/ar])
   * AND automatically isolates inline opposite-script runs without corrupting primary paper direction.
   */
  parseMixedLanguageSegments(
    rawText: string,
    primaryLang: PaperLanguageCode
  ): MixedLanguageSegment[] {
    if (!rawText) return [];
    const tagRegex = /\[(en|ur|ps|ar)\]([\s\S]*?)\[\/\1\]/gi;
    const result: MixedLanguageSegment[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tagRegex.exec(rawText)) !== null) {
      if (match.index > lastIndex) {
        const plainChunk = rawText.slice(lastIndex, match.index);
        result.push(...splitAutoScriptRuns(plainChunk, primaryLang));
      }
      const tagLang = match[1].toLowerCase() as PaperLanguageCode;
      result.push({
        text: match[2],
        lang: tagLang,
        dir: tagLang === 'en' ? 'ltr' : 'rtl',
        isExplicitTag: true,
      });
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < rawText.length) {
      result.push(...splitAutoScriptRuns(rawText.slice(lastIndex), primaryLang));
    }

    return result;
  },

  /**
   * Collects all font IDs referenced by a paper (primary language + any mixed-language segments).
   */
  collectReferencedFontIdsForPaper(
    paper: SemesterExamPaper,
    allFonts: RegisteredFont[]
  ): string[] {
    const primaryLang = this.inferPaperLanguage(paper);
    const idSet = new Set<string>();
    const primaryResolved = this.resolveEffectivePaperStyle({
      language: primaryLang,
      snapshot: paper.appliedFontSnapshot,
      override: paper.paperFontOverride,
      allFonts,
    });
    primaryResolved.referencedFontIds.forEach((id) => idSet.add(id));

    // Also include all 4 paper language font IDs so mixed-language inline spans always render with their saved fonts
    for (const langCode of PAPER_LANGUAGE_ORDER) {
      const langResolved = this.resolveEffectivePaperStyle({
        language: langCode,
        allFonts,
      });
      langResolved.referencedFontIds.forEach((id) => idSet.add(id));
    }
    return Array.from(idSet);
  },

  /**
   * Renders mixed-language text to safe HTML with proper lang, dir, unicode-bidi: isolate,
   * and per-language Paper Font family + bold styling.
   */
  renderMixedLanguageHtml(
    rawText: string,
    primaryLang: PaperLanguageCode,
    allFonts: RegisteredFont[],
    resolvedByLang?: Partial<Record<PaperLanguageCode, ResolvedPaperTypography>>
  ): string {
    const segments = this.parseMixedLanguageSegments(rawText, primaryLang);
    if (segments.length === 0) return '';

    const getResolved = (code: PaperLanguageCode): ResolvedPaperTypography => {
      if (resolvedByLang && resolvedByLang[code]) return resolvedByLang[code]!;
      return this.resolveEffectivePaperStyle({ language: code, allFonts });
    };

    return segments
      .map((seg) => {
        const safeText = escapeHtml(seg.text).replace(/\n/g, '<br/>');
        if (seg.lang === primaryLang && !seg.isExplicitTag) {
          return safeText;
        }
        const styleInfo = getResolved(seg.lang);
        const fontStackSafe = styleInfo.fontFamilyStack.replace(/"/g, "'");
        const isRtl = seg.dir === 'rtl';
        return `<span class="paper-mixed-run" lang="${seg.lang}" dir="${seg.dir}" data-lang="${seg.lang}" style="font-family:${fontStackSafe};font-weight:${styleInfo.fontWeight};direction:${seg.dir};unicode-bidi:isolate;${isRtl ? 'letter-spacing:0px;' : ''}">${safeText}</span>`;
      })
      .join('');
  },

  /**
   * Builds a complete, standalone A4 Examination Paper HTML document with:
   * - data-paper-font-controlled="true" (prevents global print CSS from overwriting paper fonts)
   * - Embedded @font-face rules for custom & bundled fonts
   * - Exact Paper Language Font Settings (Heading, Instructions, Questions, Options, Bold, Spacing, Alignment, RTL/LTR)
   * - Mixed-language inline isolation
   */
  buildExamPaperPrintableHtml(
    paper: SemesterExamPaper,
    allFonts: RegisteredFont[],
    embeddedFontFaceCss = ''
  ): string {
    const primaryLang = this.inferPaperLanguage(paper);
    const meta = PAPER_LANGUAGES_META[primaryLang];

    const primaryResolved = this.resolveEffectivePaperStyle({
      language: primaryLang,
      snapshot: paper.appliedFontSnapshot,
      override: paper.paperFontOverride,
      allFonts,
    });
    const resolvedMap: Record<PaperLanguageCode, ResolvedPaperTypography> = {
      en: primaryLang === 'en' ? primaryResolved : this.resolveEffectivePaperStyle({ language: 'en', allFonts }),
      ur: primaryLang === 'ur' ? primaryResolved : this.resolveEffectivePaperStyle({ language: 'ur', allFonts }),
      ps: primaryLang === 'ps' ? primaryResolved : this.resolveEffectivePaperStyle({ language: 'ps', allFonts }),
      ar: primaryLang === 'ar' ? primaryResolved : this.resolveEffectivePaperStyle({ language: 'ar', allFonts }),
    };

    const cfg = primaryResolved.config;
    const isRtl = cfg.textDirection === 'rtl';
    const fontIdsCsv = this.collectReferencedFontIdsForPaper(paper, allFonts).join(',');
    const primaryFontStack = primaryResolved.fontFamilyStack;
    const paperWeight = primaryResolved.fontWeight;
    const paperTitle =
      (paper.paperTitle || '').trim() ||
      `${paper.semester} — ${paper.subject}`;
    const studentNameDisplay =
      (paper.studentNameField || paper.studentNamePlaceholder || '').trim() ||
      '___________________________';
    const instructionsText =
      (paper.instructions || '').trim() || meta.sampleInstructions;

    const renderText = (txt: string) =>
      this.renderMixedLanguageHtml(txt, primaryLang, allFonts, resolvedMap);

    const questionsHtml = (paper.questions || [])
      .map((q, idx) => {
        const qText = q.questionText || q.text || '';
        const options = Array.isArray(q.options) ? q.options.filter((o) => o && o.trim()) : [];
        const subItems = Array.isArray(q.subItems) ? q.subItems.filter((s) => s && s.trim()) : [];

        return `
        <div class="paper-question-block">
          <div class="paper-question-header">
            <div class="paper-question-title">
              <span>${escapeHtml(meta.labels.questionPrefix(idx + 1))}:</span>
              <span class="paper-question-cat">[${escapeHtml(q.category)}]</span>
            </div>
            <div class="paper-question-marks">${escapeHtml(meta.labels.marksLabel(q.marks))}</div>
          </div>
          <div class="paper-question-body">${renderText(qText)}</div>
          ${
            subItems.length > 0
              ? `<ol class="paper-subitems">${subItems
                  .map((item) => `<li>${renderText(item)}</li>`)
                  .join('')}</ol>`
              : ''
          }
          ${
            options.length > 0
              ? `<div class="paper-options-grid">${options
                  .map((opt) => `<div class="paper-option-item">${renderText(opt)}</div>`)
                  .join('')}</div>`
              : ''
          }
        </div>`;
      })
      .join('\n');

    return `<!DOCTYPE html>
<html lang="${primaryLang}" dir="${cfg.textDirection}" data-paper-font-controlled="true" data-paper-lang="${primaryLang}" data-paper-font-ids="${escapeHtml(fontIdsCsv)}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(paperTitle)} — GPS Chambai Kohat</title>
  ${
    embeddedFontFaceCss
      ? `<style id="gps-paper-embedded-fonts">\n${embeddedFontFaceCss}\n</style>`
      : ''
  }
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      direction: ${cfg.textDirection};
      font-family: ${primaryFontStack};
      font-size: ${cfg.fontSizePt}pt;
      font-weight: ${paperWeight};
      line-height: ${cfg.lineSpacing};
      text-align: ${cfg.textAlign};
      ${isRtl ? 'letter-spacing: 0px;' : ''}
      font-feature-settings: "kern" 1, "liga" 1, "clig" 1, "calt" 1;
      font-variant-ligatures: common-ligatures contextual;
      text-rendering: optimizeLegibility;
    }
    .paper-sheet {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
      padding: 14px 18px;
      border: 2px solid #0f172a;
      background: #ffffff;
    }
    .paper-school-header {
      text-align: center;
      border-bottom: 2.5px double #065f46;
      padding-bottom: 8pt;
      margin-bottom: ${cfg.paragraphSpacingPt}pt;
    }
    .paper-school-name {
      margin: 0;
      font-size: ${Math.min(36, cfg.headingFontSizePt + 2)}pt;
      font-weight: 800;
      color: #064e3b;
      line-height: ${Math.max(1.35, cfg.lineSpacing * 0.9)};
    }
    .paper-title-line {
      margin: 4pt 0 0 0;
      font-size: ${cfg.headingFontSizePt}pt;
      font-weight: 700;
      color: #0f172a;
      line-height: ${Math.max(1.35, cfg.lineSpacing * 0.92)};
    }
    .paper-meta-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: ${cfg.paragraphSpacingPt}pt;
      font-size: ${Math.max(9, cfg.fontSizePt - 0.5)}pt;
    }
    .paper-meta-table td {
      border: 1px solid #334155;
      padding: 5pt 8pt;
      font-weight: ${Math.max(600, paperWeight)};
      text-align: ${isRtl ? 'right' : 'left'};
      width: 50%;
    }
    .paper-instructions {
      background: #f8fafc;
      border: 1px solid #94a3b8;
      border-radius: 4px;
      padding: 6pt 10pt;
      margin-bottom: ${Math.max(10, cfg.paragraphSpacingPt + 2)}pt;
      font-size: ${cfg.instructionsFontSizePt}pt;
      font-weight: ${Math.max(600, paperWeight)};
      line-height: ${cfg.lineSpacing};
      text-align: ${cfg.textAlign};
    }
    .paper-question-block {
      margin-bottom: ${cfg.paragraphSpacingPt}pt;
      padding-bottom: ${Math.max(6, Math.round(cfg.paragraphSpacingPt * 0.8))}pt;
      border-bottom: 1px dashed #cbd5e1;
      page-break-inside: avoid;
    }
    .paper-question-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10pt;
      margin-bottom: 4pt;
    }
    .paper-question-title {
      font-size: ${cfg.questionFontSizePt}pt;
      font-weight: 700;
      color: #0f172a;
    }
    .paper-question-cat {
      font-size: ${Math.max(9, cfg.questionFontSizePt - 1.5)}pt;
      font-weight: 600;
      color: #475569;
      margin-inline-start: 6pt;
    }
    .paper-question-marks {
      font-size: ${Math.max(9, cfg.questionFontSizePt - 1)}pt;
      font-weight: 700;
      color: #065f46;
      white-space: nowrap;
    }
    .paper-question-body {
      font-size: ${cfg.questionFontSizePt}pt;
      font-weight: ${paperWeight};
      line-height: ${cfg.lineSpacing};
      text-align: ${cfg.textAlign};
      margin: 2pt 0 4pt 0;
    }
    .paper-subitems {
      margin: 4pt 0 4pt 0;
      padding-inline-start: 20pt;
      font-size: ${cfg.optionsFontSizePt}pt;
      line-height: ${cfg.lineSpacing};
    }
    .paper-options-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4pt 14pt;
      margin-top: 5pt;
      padding-inline-start: 10pt;
      font-size: ${cfg.optionsFontSizePt}pt;
      font-weight: ${paperWeight};
      line-height: ${cfg.lineSpacing};
    }
    .paper-option-item {
      padding: 2pt 0;
    }
    .paper-signatures {
      display: flex;
      justify-content: space-between;
      gap: 20pt;
      margin-top: 24pt;
      padding-top: 10pt;
      page-break-inside: avoid;
    }
    .paper-sig-box {
      width: 42%;
      border-top: 1.5px solid #334155;
      padding-top: 5pt;
      text-align: center;
      font-size: ${Math.max(9, cfg.fontSizePt - 1)}pt;
      font-weight: 700;
      color: #334155;
    }
  </style>
</head>
<body data-paper-font-controlled="true" data-paper-lang="${primaryLang}">
  <div class="paper-sheet" data-paper-font-controlled="true" data-paper-lang="${primaryLang}">
    <div class="paper-school-header">
      <h1 class="paper-school-name">${escapeHtml(meta.labels.schoolHeader)}</h1>
      <div class="paper-title-line">${renderText(paperTitle)}</div>
    </div>

    <table class="paper-meta-table">
      <tr>
        <td>${escapeHtml(meta.labels.studentName)}: ${escapeHtml(studentNameDisplay)}</td>
        <td>${escapeHtml(meta.labels.className)}: ${escapeHtml(paper.className)}</td>
      </tr>
      <tr>
        <td>${escapeHtml(meta.labels.subject)}: ${renderText(paper.subject)}</td>
        <td>${escapeHtml(meta.labels.date)}: ${escapeHtml(paper.examDate)}</td>
      </tr>
      <tr>
        <td>${escapeHtml(meta.labels.timeAllowed)}: ${escapeHtml(paper.timeAllowed || '2 Hours')}</td>
        <td>${escapeHtml(meta.labels.totalMarks)}: ${escapeHtml(String(paper.totalMarks))}</td>
      </tr>
    </table>

    <div class="paper-instructions">
      <strong>${escapeHtml(meta.labels.instructions)}:</strong> ${renderText(instructionsText)}
    </div>

    <div class="paper-questions-list">
      ${questionsHtml}
    </div>

    <div class="paper-signatures">
      <div class="paper-sig-box">${escapeHtml(meta.labels.teacherSign)}</div>
      <div class="paper-sig-box">${escapeHtml(meta.labels.headTeacherSign)}</div>
    </div>
  </div>
</body>
</html>`;
  },
};
