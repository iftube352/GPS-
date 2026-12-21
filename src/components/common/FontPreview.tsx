import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  CheckCircle2,
  Eye,
  FileText,
  Languages,
  Loader2,
  RotateCcw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { Language, TypographyStyleOptions } from '../../types';
import {
  DEFAULT_LOCAL_ARABIC_STACK,
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_PASHTO_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontLoader,
  FontManager,
  FontRegistry,
  RegisteredFont,
} from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import { FontStyleToolbar } from './FontStyleToolbar';

export interface FontPreviewProps {
  font: RegisteredFont | null;
  allFonts?: RegisteredFont[];
  lang?: Language;
  compact?: boolean;
  styleOptions?: TypographyStyleOptions;
  onApplyAsDefault?: (font: RegisteredFont) => void;
  onApplyAsUrdu?: (font: RegisteredFont) => void;
  onApplyAsPashto?: (font: RegisteredFont) => void;
  onApplyAsArabic?: (font: RegisteredFont) => void;
  onApplyAsEnglish?: (font: RegisteredFont) => void;
  onCancelPreview?: () => void;
}

const DEFAULT_EN_HEADING = 'Government Primary School Chambai Kohat';
const DEFAULT_EN_PARAGRAPH =
  'Official student profiles, attendance registers, examination papers, certificates and daily academic records (EMIS Code: 16454).';
const DEFAULT_UR_HEADING = 'گورنمنٹ پرائمری سکول چمبئی کوہاٹ';
const DEFAULT_UR_PARAGRAPH =
  'علم روشنی ہے۔ تمام طلبہ، اساتذہ، روزانہ حاضری، داخلہ ریکارڈ اور امتحانی نتائج کا مکمل ڈیجیٹل نظام۔';
const DEFAULT_PS_HEADING = 'د چمبۍ دولتي لومړنی ښوونځی کوهاټ';
const DEFAULT_PS_PARAGRAPH =
  'پوهه رڼا ده۔ د زده کوونکو داخلې، ورځنۍ حاضري، ازموینې، پایلې او د ښوونځي بشپړ ډیجیټل ریکارډ۔';
const DEFAULT_AR_HEADING = 'المدرسة الابتدائية الحكومية تشمبي كوهات';
const DEFAULT_AR_PARAGRAPH =
  'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — طلب العلم فريضة على كل مسلم، والاجتهاد في الدراسة مفتاح النجاح والتفوق.';
const DEFAULT_NUMBERS = '0123456789  |  ۰۱۲۳۴۵۶۷۸۹  |  ٠١٢٣٤٥٦٧٨٩  |  EMIS: 16454';

export const FontPreview: React.FC<FontPreviewProps> = ({
  font,
  allFonts = [],
  lang = 'en',
  compact = false,
  styleOptions,
  onApplyAsDefault,
  onApplyAsUrdu,
  onApplyAsPashto,
  onApplyAsArabic,
  onApplyAsEnglish,
  onCancelPreview,
}) => {
  const [englishHeading, setEnglishHeading] = useState(DEFAULT_EN_HEADING);
  const [englishBody, setEnglishBody] = useState(DEFAULT_EN_PARAGRAPH);
  const [urduHeading, setUrduHeading] = useState(DEFAULT_UR_HEADING);
  const [urduBody, setUrduBody] = useState(DEFAULT_UR_PARAGRAPH);
  const [pashtoHeading, setPashtoHeading] = useState(DEFAULT_PS_HEADING);
  const [pashtoBody, setPashtoBody] = useState(DEFAULT_PS_PARAGRAPH);
  const [arabicHeading, setArabicHeading] = useState(DEFAULT_AR_HEADING);
  const [arabicBody, setArabicBody] = useState(DEFAULT_AR_PARAGRAPH);
  const [numbersText, setNumbersText] = useState(DEFAULT_NUMBERS);
  const [previewDirection, setPreviewDirection] = useState<'all' | 'en' | 'ur' | 'ps' | 'ar'>('all');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Interactive Live Preview Style Controls (uses real pt + real Bold toggle)
  const initialPt =
    styleOptions?.fontSizePt ??
    (styleOptions?.fontSize ? Math.round((styleOptions.fontSize * 72) / 96) : 12);
  const [customFontSizePt, setCustomFontSizePt] = useState<number>(initialPt);
  const [customBold, setCustomBold] = useState<boolean>(Boolean(styleOptions?.bold));
  const [customTextAlign, setCustomTextAlign] = useState<'left' | 'center' | 'right' | 'justify' | 'inherit'>(
    styleOptions?.textAlign || 'inherit'
  );
  const [customLineHeight, setCustomLineHeight] = useState<number>(styleOptions?.lineHeight || 1.75);
  const [customLetterSpacing, setCustomLetterSpacing] = useState<number>(styleOptions?.letterSpacing || 0);
  const [applyTargetScope, setApplyTargetScope] = useState<'english' | 'urdu' | 'pashto' | 'arabic' | 'defaultApp'>('english');

  useEffect(() => {
    if (typeof styleOptions?.fontSizePt === 'number') {
      setCustomFontSizePt(styleOptions.fontSizePt);
    } else if (typeof styleOptions?.fontSize === 'number') {
      setCustomFontSizePt(Math.max(8, Math.min(36, Math.round((styleOptions.fontSize * 72) / 96))));
    }
  }, [styleOptions?.fontSizePt, styleOptions?.fontSize]);

  useEffect(() => {
    if (typeof styleOptions?.bold === 'boolean') {
      setCustomBold(styleOptions.bold);
    }
  }, [styleOptions?.bold]);

  useEffect(() => {
    if (font?.supportsArabic && !font.isNastaleeq) {
      setApplyTargetScope('arabic');
    } else if (font?.supportsUrdu) {
      setApplyTargetScope('urdu');
    } else {
      setApplyTargetScope('english');
    }
  }, [font]);

  const effectiveBold = styleOptions !== undefined ? Boolean(styleOptions.bold) : customBold;

  // Ensure both the primary font AND its dedicated bold variant file (if any) are loaded into document.fonts
  useEffect(() => {
    let active = true;
    if (!font) {
      setLoading(false);
      setLoaded(true);
      return;
    }

    const boldVariant = effectiveBold ? FontManager.findBoldVariantFont(font, allFonts) : undefined;
    const tasks: Promise<boolean>[] = [];

    if (font.source === 'my_fonts_folder') {
      if (!FontRegistry.isFontLoaded(font.id)) {
        tasks.push(FontLoader.ensureProjectFontLoaded(font));
      }
    } else {
      tasks.push(CustomFontService.ensureFontLoaded(font.id));
    }

    if (boldVariant) {
      tasks.push(
        boldVariant.source === 'my_fonts_folder'
          ? FontLoader.ensureProjectFontLoaded(boldVariant)
          : CustomFontService.ensureFontLoaded(boldVariant.id)
      );
    }

    if (tasks.length === 0) {
      setLoading(false);
      setLoaded(true);
      return;
    }

    setLoading(true);
    void Promise.all(tasks).then((results) => {
      if (!active) return;
      setLoading(false);
      setLoaded(results.some(Boolean));
    });

    return () => {
      active = false;
    };
  }, [font, effectiveBold, allFonts]);

  // Resolve real font family stacks (using dedicated Bold font variant when available + Bold is ON)
  const resolvedEn = FontManager.resolveFontStackWithBold(
    font || undefined,
    effectiveBold,
    DEFAULT_LOCAL_ENGLISH_STACK,
    allFonts
  );
  const resolvedUr = FontManager.resolveFontStackWithBold(
    font || undefined,
    effectiveBold,
    DEFAULT_LOCAL_URDU_STACK,
    allFonts
  );
  const resolvedPs = FontManager.resolveFontStackWithBold(
    font || undefined,
    effectiveBold,
    DEFAULT_LOCAL_PASHTO_STACK,
    allFonts
  );
  const resolvedAr = FontManager.resolveFontStackWithBold(
    font || undefined,
    effectiveBold,
    DEFAULT_LOCAL_ARABIC_STACK,
    allFonts
  );

  const activeSizePt =
    typeof styleOptions?.fontSizePt === 'number'
      ? styleOptions.fontSizePt
      : typeof styleOptions?.fontSize === 'number'
      ? Math.max(8, Math.min(36, Math.round((styleOptions.fontSize * 72) / 96)))
      : customFontSizePt;

  const headingSizePt = Math.min(40, Math.round(activeSizePt * 1.28 * 2) / 2);
  const effectiveWeight = effectiveBold
    ? resolvedEn.fontWeight
    : styleOptions?.fontWeight || 400;
  const effectiveAlign =
    styleOptions?.textAlign && styleOptions.textAlign !== 'inherit'
      ? styleOptions.textAlign
      : customTextAlign !== 'inherit'
      ? customTextAlign
      : undefined;
  const enLineHeight = styleOptions?.lineHeight || customLineHeight || 1.55;
  const urLineHeight = styleOptions?.lineHeight || customLineHeight || (font?.isNastaleeq ? 2.2 : 1.95);
  const psLineHeight = styleOptions?.lineHeight || customLineHeight || 1.95;
  const arLineHeight = styleOptions?.lineHeight || customLineHeight || 1.9;

  const sharedStyle: React.CSSProperties = {
    fontWeight: effectiveWeight as React.CSSProperties['fontWeight'],
    fontStyle: styleOptions?.italic ? 'italic' : undefined,
    textDecoration: styleOptions?.underline ? 'underline' : undefined,
    letterSpacing:
      typeof styleOptions?.letterSpacing === 'number'
        ? `${styleOptions.letterSpacing}px`
        : `${customLetterSpacing}px`,
    textAlign: effectiveAlign,
    color: styleOptions?.textColor || undefined,
  };

  const handleResetPreviewControls = () => {
    setCustomFontSizePt(12);
    setCustomBold(false);
    setCustomTextAlign('inherit');
    setCustomLineHeight(1.75);
    setCustomLetterSpacing(0);
    setEnglishHeading(DEFAULT_EN_HEADING);
    setEnglishBody(DEFAULT_EN_PARAGRAPH);
    setUrduHeading(DEFAULT_UR_HEADING);
    setUrduBody(DEFAULT_UR_PARAGRAPH);
    setPashtoHeading(DEFAULT_PS_HEADING);
    setPashtoBody(DEFAULT_PS_PARAGRAPH);
    setArabicHeading(DEFAULT_AR_HEADING);
    setArabicBody(DEFAULT_AR_PARAGRAPH);
    setNumbersText(DEFAULT_NUMBERS);
  };

  const handlePrimaryApply = () => {
    if (!font) return;
    if (applyTargetScope === 'english' && onApplyAsEnglish) {
      onApplyAsEnglish(font);
    } else if (applyTargetScope === 'urdu' && onApplyAsUrdu) {
      onApplyAsUrdu(font);
    } else if (applyTargetScope === 'pashto' && onApplyAsPashto) {
      onApplyAsPashto(font);
    } else if (applyTargetScope === 'arabic' && onApplyAsArabic) {
      onApplyAsArabic(font);
    } else if (onApplyAsDefault) {
      onApplyAsDefault(font);
    }
  };

  return (
    <div
      data-testid="font-live-preview-card"
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 space-y-3.5 shadow-xs"
    >
      {/* Preview Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Eye size={14} className="text-emerald-600 shrink-0" />
            <span className="text-xs font-black text-slate-900 dark:text-white truncate">
              {font
                ? font.displayName
                : lang === 'ur'
                ? 'ڈیفالٹ سسٹم فونٹ'
                : 'Default System Font'}
            </span>
            {font && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                .{font.format}
              </span>
            )}
            <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
              {activeSizePt} pt • {effectiveBold ? (resolvedEn.usedBoldVariant ? 'Bold File' : 'Bold (700)') : 'Regular'}
            </span>
            {font?.supportsUrdu && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                Urdu / Pashto / Arabic RTL
              </span>
            )}
            {font && !font.supportsUrdu && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-sky-100 text-sky-800">
                English / Latin
              </span>
            )}
            {loading ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                <Loader2 size={11} className="animate-spin" />
                Loading...
              </span>
            ) : loaded ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                <CheckCircle2 size={11} />
                Live Engine
              </span>
            ) : null}
          </div>
          {font && (
            <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
              File: {font.originalFileName} • Family: {font.cssFamily} •{' '}
              {font.sizeBytes >= 1024 * 1024
                ? `${(font.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                : `${Math.max(1, Math.round(font.sizeBytes / 1024))} KB`}
            </p>
          )}
        </div>

        {/* 4-Language View Filter */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(
            [
              { id: 'all', label: 'All (4)' },
              { id: 'en', label: 'English' },
              { id: 'ur', label: 'Urdu' },
              { id: 'ps', label: 'Pashto' },
              { id: 'ar', label: 'Arabic' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setPreviewDirection(mode.id)}
              className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                previewDirection === mode.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Live Preview Controls (when not externally controlled by slot editor) */}
      {!compact && styleOptions === undefined && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <Sliders size={12} className="text-emerald-600" />
              <span>Live Preview Typography Controls (Real Engine)</span>
            </span>
            <button
              type="button"
              onClick={handleResetPreviewControls}
              className="text-[10px] font-black text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={11} />
              <span>Reset Preview</span>
            </button>
          </div>

          <FontStyleToolbar
            isBold={customBold}
            onToggleBold={setCustomBold}
            fontSizePt={customFontSizePt}
            onChangeFontSizePt={setCustomFontSizePt}
            selectedFont={font}
            allFonts={allFonts}
            compact
            testIdPrefix="preview-toolbar"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1">
                Line Spacing: {customLineHeight.toFixed(2)}
              </label>
              <input
                type="range"
                min={1.1}
                max={2.6}
                step={0.05}
                value={customLineHeight}
                onChange={(e) => setCustomLineHeight(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1">
                Letter Spacing: {customLetterSpacing}px
              </label>
              <input
                type="range"
                min={-1}
                max={4}
                step={0.5}
                value={customLetterSpacing}
                onChange={(e) => setCustomLetterSpacing(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 mb-1">
                Text Alignment
              </label>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'left', icon: <AlignLeft size={12} /> },
                    { id: 'center', icon: <AlignCenter size={12} /> },
                    { id: 'right', icon: <AlignRight size={12} /> },
                    { id: 'justify', icon: <AlignJustify size={12} /> },
                  ] as const
                ).map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() =>
                      setCustomTextAlign((prev) => (prev === al.id ? 'inherit' : al.id))
                    }
                    className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                      customTextAlign === al.id
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {al.icon}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Apply & Cancel Action Bar */}
      {font && (onApplyAsDefault || onApplyAsUrdu || onApplyAsPashto || onApplyAsArabic || onApplyAsEnglish) && (
        <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {onApplyAsEnglish && (
              <button
                type="button"
                onClick={() => onApplyAsEnglish(font)}
                className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black cursor-pointer"
              >
                Apply English
              </button>
            )}
            {onApplyAsUrdu && (
              <button
                type="button"
                onClick={() => onApplyAsUrdu(font)}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Languages size={12} />
                <span>Apply Urdu</span>
              </button>
            )}
            {onApplyAsPashto && (
              <button
                type="button"
                onClick={() => onApplyAsPashto(font)}
                className="px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Languages size={12} />
                <span>Apply Pashto</span>
              </button>
            )}
            {onApplyAsArabic && (
              <button
                type="button"
                onClick={() => onApplyAsArabic(font)}
                className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Languages size={12} />
                <span>Apply Arabic</span>
              </button>
            )}
            {onApplyAsDefault && (
              <button
                type="button"
                onClick={() => onApplyAsDefault(font)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <Sparkles size={12} />
                <span>Apply Default</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={applyTargetScope}
              onChange={(e) => setApplyTargetScope(e.target.value as typeof applyTargetScope)}
              className="px-2 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-[11px] font-black text-slate-800 dark:text-slate-100"
            >
              <option value="english">Target: Global English</option>
              <option value="urdu">Target: Global Urdu</option>
              <option value="pashto">Target: Global Pashto</option>
              <option value="arabic">Target: Global Arabic</option>
              <option value="defaultApp">Target: App Default</option>
            </select>
            <button
              type="button"
              data-testid="font-preview-apply-btn"
              onClick={handlePrimaryApply}
              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-black shadow-xs cursor-pointer"
            >
              Apply
            </button>
            {onCancelPreview && (
              <button
                type="button"
                data-testid="font-preview-cancel-btn"
                onClick={() => {
                  handleResetPreviewControls();
                  onCancelPreview();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-[11px] font-black flex items-center gap-1 cursor-pointer"
              >
                <X size={12} />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1. English LTR Preview */}
      {(previewDirection === 'all' || previewDirection === 'en') && (
        <div
          dir={styleOptions?.direction === 'rtl' ? 'rtl' : 'ltr'}
          lang="en"
          data-testid="font-preview-english-block"
          className="rounded-xl bg-sky-50/60 dark:bg-sky-950/25 border border-sky-200 dark:border-sky-800/60 p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-800 dark:text-sky-300">
              English Sample (LTR) — {activeSizePt} pt • {effectiveBold ? 'Bold' : 'Regular'}
            </span>
          </div>
          <div
            style={{
              ...sharedStyle,
              fontFamily: resolvedEn.stack,
              fontSize: `${headingSizePt}pt`,
              lineHeight: 1.35,
            }}
            className="text-slate-900 dark:text-white break-words"
          >
            {englishHeading}
          </div>
          <p
            style={{
              ...sharedStyle,
              fontFamily: resolvedEn.stack,
              fontSize: `${activeSizePt}pt`,
              lineHeight: enLineHeight,
            }}
            className="text-slate-700 dark:text-slate-200 break-words"
          >
            {englishBody}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span
              style={{
                ...sharedStyle,
                fontFamily: resolvedEn.stack,
                fontSize: `${Math.max(8, activeSizePt - 1)}pt`,
              }}
              className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-sky-600 text-white shadow-xs"
            >
              Admission Card Button
            </span>
            <span
              style={{
                ...sharedStyle,
                fontFamily: resolvedEn.stack,
                fontSize: `${Math.max(8, activeSizePt - 1)}pt`,
              }}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white shadow-xs"
            >
              <FileText size={12} />
              <span>Official Document Heading</span>
            </span>
          </div>
        </div>
      )}

      {/* 2. Urdu RTL Preview */}
      {(previewDirection === 'all' || previewDirection === 'ur') && (
        <div
          dir={styleOptions?.direction === 'ltr' ? 'ltr' : 'rtl'}
          lang="ur"
          data-testid="font-preview-urdu-block"
          className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-3 space-y-2.5"
        >
          <div
            dir="ltr"
            className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 text-left"
          >
            Urdu Sample (RTL / اردو) — {activeSizePt} pt • {effectiveBold ? 'Bold' : 'Regular'}
          </div>
          <div
            style={{
              ...sharedStyle,
              fontFamily: resolvedUr.stack,
              fontSize: `${headingSizePt}pt`,
              lineHeight: urLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-900 dark:text-white break-words"
          >
            {urduHeading}
          </div>
          <p
            style={{
              ...sharedStyle,
              fontFamily: resolvedUr.stack,
              fontSize: `${activeSizePt}pt`,
              lineHeight: urLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-800 dark:text-slate-200 break-words"
          >
            {urduBody}
          </p>
        </div>
      )}

      {/* 3. Pashto RTL Preview */}
      {(previewDirection === 'all' || previewDirection === 'ps') && (
        <div
          dir={styleOptions?.direction === 'ltr' ? 'ltr' : 'rtl'}
          lang="ps"
          data-testid="font-preview-pashto-block"
          className="rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 p-3 space-y-2.5"
        >
          <div
            dir="ltr"
            className="text-[10px] font-black uppercase tracking-wider text-purple-800 dark:text-purple-300 text-left"
          >
            Pashto Sample (RTL / پښتو) — {activeSizePt} pt • {effectiveBold ? 'Bold' : 'Regular'}
          </div>
          <div
            style={{
              ...sharedStyle,
              fontFamily: resolvedPs.stack,
              fontSize: `${headingSizePt}pt`,
              lineHeight: psLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-900 dark:text-white break-words"
          >
            {pashtoHeading}
          </div>
          <p
            style={{
              ...sharedStyle,
              fontFamily: resolvedPs.stack,
              fontSize: `${activeSizePt}pt`,
              lineHeight: psLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-800 dark:text-slate-200 break-words"
          >
            {pashtoBody}
          </p>
        </div>
      )}

      {/* 4. Arabic RTL Preview */}
      {(previewDirection === 'all' || previewDirection === 'ar') && (
        <div
          dir={styleOptions?.direction === 'ltr' ? 'ltr' : 'rtl'}
          lang="ar"
          data-testid="font-preview-arabic-block"
          className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/60 p-3 space-y-2.5"
        >
          <div
            dir="ltr"
            className="text-[10px] font-black uppercase tracking-wider text-teal-800 dark:text-teal-300 text-left"
          >
            Arabic Sample (RTL / العربية) — {activeSizePt} pt • {effectiveBold ? 'Bold' : 'Regular'}
          </div>
          <div
            style={{
              ...sharedStyle,
              fontFamily: resolvedAr.stack,
              fontSize: `${headingSizePt}pt`,
              lineHeight: arLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-900 dark:text-white break-words"
          >
            {arabicHeading}
          </div>
          <p
            style={{
              ...sharedStyle,
              fontFamily: resolvedAr.stack,
              fontSize: `${activeSizePt}pt`,
              lineHeight: arLineHeight,
              letterSpacing: '0px',
            }}
            className="text-slate-800 dark:text-slate-200 break-words"
          >
            {arabicBody}
          </p>
        </div>
      )}

      {/* Numbers & Codes Preview */}
      <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 p-3">
        <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1">
          Numbers &amp; Figures Preview
        </div>
        <div
          style={{
            ...sharedStyle,
            fontFamily: resolvedEn.stack,
            fontSize: `${activeSizePt}pt`,
            lineHeight: 1.6,
          }}
          className="text-slate-900 dark:text-white break-words"
        >
          {numbersText}
        </div>
      </div>

      {/* Editable Sample Text Inputs for all 4 languages */}
      {!compact && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div>
            <label className="block text-[10px] font-black text-slate-500 mb-1">
              English Sample Text (LTR)
            </label>
            <input
              type="text"
              value={englishHeading}
              onChange={(e) => setEnglishHeading(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-500 mb-1">
              Urdu Sample Text (RTL)
            </label>
            <input
              type="text"
              dir="rtl"
              lang="ur"
              value={urduHeading}
              onChange={(e) => setUrduHeading(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-500 mb-1">
              Pashto Sample Text (RTL)
            </label>
            <input
              type="text"
              dir="rtl"
              lang="ps"
              value={pashtoHeading}
              onChange={(e) => setPashtoHeading(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[10px] font-black text-slate-500 mb-1">
              Arabic Sample Text (RTL)
            </label>
            <input
              type="text"
              dir="rtl"
              lang="ar"
              value={arabicHeading}
              onChange={(e) => setArabicHeading(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
