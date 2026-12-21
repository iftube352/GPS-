import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileText,
  Languages,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Type,
} from 'lucide-react';
import {
  PaperFontSettingsMap,
  PaperLanguageCode,
  PaperLanguageFontConfig,
} from '../../../types';
import {
  FontManager,
  RegisteredFont,
} from '../../../services/fontManager';
import { CustomFontService } from '../../../services/customFontService';
import {
  PAPER_FONT_SIZE_MAX_PT,
  PAPER_FONT_SIZE_MIN_PT,
  PAPER_LANGUAGE_ORDER,
  PAPER_LANGUAGES_META,
  PaperFontSettingsService,
} from '../../../services/paperFontSettingsService';
import { ModuleFontSelector } from '../../common/ModuleFontSelector';
import { FontStyleToolbar } from '../../common/FontStyleToolbar';

export interface PaperFontSettingsPanelProps {
  fonts: RegisteredFont[];
  initialLanguage?: PaperLanguageCode;
  onSettingsChanged?: (settings: PaperFontSettingsMap) => void;
  onBackToEditor?: () => void;
  onToast?: (msg: string) => void;
}

interface CompactPtControlProps {
  label: string;
  valuePt: number;
  onChange: (nextPt: number) => void;
  testId: string;
}

const CompactPtControl: React.FC<CompactPtControlProps> = ({
  label,
  valuePt,
  onChange,
  testId,
}) => {
  const clamp = (v: number) =>
    Math.max(PAPER_FONT_SIZE_MIN_PT, Math.min(PAPER_FONT_SIZE_MAX_PT, Math.round(v * 2) / 2));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 p-2 space-y-1">
      <div className="text-[10px] font-black text-slate-600 dark:text-slate-300 truncate">
        {label}
      </div>
      <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 overflow-hidden">
        <button
          type="button"
          data-testid={`${testId}-dec`}
          disabled={valuePt <= PAPER_FONT_SIZE_MIN_PT}
          onClick={() => onChange(clamp(valuePt - 1))}
          className="px-2 py-1 text-[11px] font-black text-slate-800 dark:text-slate-100 hover:bg-emerald-50 disabled:opacity-35 border-r border-slate-200 dark:border-slate-700 cursor-pointer"
        >
          A−
        </button>
        <input
          type="number"
          min={PAPER_FONT_SIZE_MIN_PT}
          max={PAPER_FONT_SIZE_MAX_PT}
          value={valuePt}
          data-testid={`${testId}-input`}
          onChange={(e) => {
            const n = parseFloat(e.target.value);
            if (Number.isFinite(n) && n >= PAPER_FONT_SIZE_MIN_PT && n <= PAPER_FONT_SIZE_MAX_PT) {
              onChange(clamp(n));
            }
          }}
          className="w-full min-w-[38px] text-center bg-transparent text-xs font-black text-slate-900 dark:text-white focus:outline-none py-1"
        />
        <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 pr-1.5 select-none">
          pt
        </span>
        <button
          type="button"
          data-testid={`${testId}-inc`}
          disabled={valuePt >= PAPER_FONT_SIZE_MAX_PT}
          onClick={() => onChange(clamp(valuePt + 1))}
          className="px-2 py-1 text-[11px] font-black text-slate-800 dark:text-slate-100 hover:bg-emerald-50 disabled:opacity-35 border-l border-slate-200 dark:border-slate-700 cursor-pointer"
        >
          A+
        </button>
      </div>
    </div>
  );
};

export const PaperFontSettingsPanel: React.FC<PaperFontSettingsPanelProps> = ({
  fonts,
  initialLanguage = 'en',
  onSettingsChanged,
  onBackToEditor,
  onToast,
}) => {
  const [selectedLang, setSelectedLang] = useState<PaperLanguageCode>(initialLanguage);
  const [settingsMap, setSettingsMap] = useState<PaperFontSettingsMap>(() =>
    PaperFontSettingsService.loadAll()
  );
  const [customPreviewText, setCustomPreviewText] = useState<Record<PaperLanguageCode, string>>({
    en: PAPER_LANGUAGES_META.en.sampleQuestion,
    ur: PAPER_LANGUAGES_META.ur.sampleQuestion,
    ps: PAPER_LANGUAGES_META.ps.sampleQuestion,
    ar: PAPER_LANGUAGES_META.ar.sampleQuestion,
  });
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    const sync = () => setSettingsMap(PaperFontSettingsService.loadAll());
    window.addEventListener('gps-paper-font-settings-updated', sync);
    return () => window.removeEventListener('gps-paper-font-settings-updated', sync);
  }, []);

  const currentCfg: PaperLanguageFontConfig = settingsMap[selectedLang];
  const langMeta = PAPER_LANGUAGES_META[selectedLang];
  const isRtl = currentCfg.textDirection === 'rtl';

  const selectedFont = useMemo(
    () => (currentCfg.fontId ? fonts.find((f) => f.id === currentCfg.fontId) || null : null),
    [currentCfg.fontId, fonts]
  );

  // Ensure the selected font and its bold variant are loaded into document.fonts for genuine preview
  useEffect(() => {
    if (!selectedFont) return;
    void CustomFontService.ensureFontLoaded(selectedFont.id);
    if (currentCfg.isBold) {
      const boldVar = FontManager.findBoldVariantFont(selectedFont, fonts);
      if (boldVar) void CustomFontService.ensureFontLoaded(boldVar.id);
    }
  }, [selectedFont, currentCfg.isBold, fonts]);

  const resolvedPreview = useMemo(
    () =>
      PaperFontSettingsService.resolveEffectivePaperStyle({
        language: selectedLang,
        allFonts: fonts,
      }),
    [selectedLang, settingsMap, fonts]
  );

  const updateCurrentLanguage = (patch: Partial<PaperLanguageFontConfig>, toastMsg?: string) => {
    if (patch.fontId) {
      void CustomFontService.ensureFontLoaded(patch.fontId);
    }
    const updatedCfg = PaperFontSettingsService.saveForLanguage(selectedLang, patch);
    const nextAll = PaperFontSettingsService.loadAll();
    setSettingsMap(nextAll);
    onSettingsChanged?.(nextAll);
    if (toastMsg) {
      onToast?.(toastMsg);
    }
    return updatedCfg;
  };

  const handleScaleAllSizesWithBase = (nextBasePt: number) => {
    const delta = nextBasePt - currentCfg.fontSizePt;
    const clamp = (v: number) =>
      Math.max(PAPER_FONT_SIZE_MIN_PT, Math.min(PAPER_FONT_SIZE_MAX_PT, Math.round(v * 2) / 2));
    updateCurrentLanguage({
      fontSizePt: nextBasePt,
      headingFontSizePt: clamp(currentCfg.headingFontSizePt + delta),
      questionFontSizePt: clamp(currentCfg.questionFontSizePt + delta),
      optionsFontSizePt: clamp(currentCfg.optionsFontSizePt + delta),
      instructionsFontSizePt: clamp(currentCfg.instructionsFontSizePt + delta),
    });
  };

  const handleResetLanguage = () => {
    PaperFontSettingsService.resetLanguage(selectedLang);
    const nextAll = PaperFontSettingsService.loadAll();
    setSettingsMap(nextAll);
    onSettingsChanged?.(nextAll);
    onToast?.(`Reset ${langMeta.label} Paper Font Settings to defaults.`);
  };

  const handleResetAllLanguages = () => {
    PaperFontSettingsService.resetAll();
    const nextAll = PaperFontSettingsService.loadAll();
    setSettingsMap(nextAll);
    setConfirmResetAll(false);
    onSettingsChanged?.(nextAll);
    onToast?.('Reset all 4 Examination Paper Language Font Settings to defaults.');
  };

  const langTabAccent: Record<PaperLanguageCode, string> = {
    en: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    ur: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    ps: 'bg-purple-600 text-white border-purple-600 shadow-sm',
    ar: 'bg-teal-600 text-white border-teal-600 shadow-sm',
  };

  return (
    <div data-testid="paper-font-settings-panel" className="space-y-4">
      {/* Header Card */}
      <div className="bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white rounded-3xl p-4 shadow-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {onBackToEditor && (
              <button
                type="button"
                onClick={onBackToEditor}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
                title="Back to Exam Paper Editor"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
              <Type size={20} className="text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black tracking-tight">
                  Paper Font Settings
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/30 border border-emerald-400/40 text-emerald-200">
                  Independent of App Font Manager
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-300">
                Configure separate Examination Paper fonts, Bold, point sizes (pt), spacing &amp; RTL/LTR for English, Urdu, Pashto, and Arabic papers.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="paper-font-reset-all-btn"
            onClick={() => setConfirmResetAll(true)}
            className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 text-[11px] font-black flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Reset All 4 Languages</span>
          </button>
        </div>

        {/* 4 Paper Language Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist">
          {PAPER_LANGUAGE_ORDER.map((code) => {
            const meta = PAPER_LANGUAGES_META[code];
            const cfg = settingsMap[code];
            const assigned = cfg.fontId ? fonts.find((f) => f.id === cfg.fontId) : undefined;
            const active = selectedLang === code;

            return (
              <button
                key={code}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`paper-lang-tab-${code}`}
                onClick={() => setSelectedLang(code)}
                className={`rounded-2xl border p-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? langTabAccent[code]
                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-black">{meta.label} Paper Font</span>
                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-black/25">
                    {cfg.fontSizePt}pt{cfg.isBold ? ' • B' : ''}
                  </span>
                </div>
                <div
                  dir={meta.direction}
                  lang={code}
                  className="text-[11px] font-bold opacity-90 truncate mt-0.5"
                >
                  {meta.nativeLabel}
                </div>
                <div className="text-[10px] font-semibold opacity-80 truncate mt-0.5">
                  {assigned ? assigned.displayName : 'Default Paper Font'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Workspace: Controls + Real Live Exam Paper Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Active Language Paper Font Controls */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4 shadow-xs">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Languages size={15} className="text-emerald-600" />
                <span>
                  {langMeta.label} Paper Font Settings ({langMeta.nativeLabel})
                </span>
              </h4>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Changes here affect ONLY {langMeta.label} examination papers — never the app UI or other paper languages.
              </p>
            </div>
            <button
              type="button"
              data-testid={`paper-font-reset-${selectedLang}`}
              onClick={handleResetLanguage}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset {langMeta.label}</span>
            </button>
          </div>

          {/* 1. Font Family Selector */}
          <ModuleFontSelector
            label={`${langMeta.label} Paper Font Family`}
            labelUr={
              selectedLang === 'ur'
                ? 'اردو پیپر فونٹ'
                : selectedLang === 'ps'
                ? 'پښتو پیپر فونټ'
                : selectedLang === 'ar'
                ? 'خط الورقة العربية'
                : 'Select Paper Font'
            }
            value={currentCfg.fontId || undefined}
            fonts={fonts}
            defaultLabel={`Default ${langMeta.label} Paper Font`}
            preferUrduFirst={selectedLang !== 'en'}
            testId={`paper-font-select-${selectedLang}`}
            onChange={(fontId) => {
              const found = fontId ? fonts.find((f) => f.id === fontId) : undefined;
              updateCurrentLanguage(
                { fontId: fontId || '' },
                found
                  ? `Set ${langMeta.label} Paper Font to "${found.displayName}".`
                  : `Cleared custom font for ${langMeta.label} papers.`
              );
            }}
          />

          {/* 2. Functional Bold (B) + Base Font Size (A−  12 pt  A+) */}
          <FontStyleToolbar
            label={`${langMeta.label} Paper Bold & Base Font Size`}
            isBold={currentCfg.isBold}
            onToggleBold={(nextBold) =>
              updateCurrentLanguage(
                { isBold: nextBold },
                `${langMeta.label} Paper Bold turned ${nextBold ? 'ON' : 'OFF'}.`
              )
            }
            fontSizePt={currentCfg.fontSizePt}
            onChangeFontSizePt={handleScaleAllSizesWithBase}
            minPt={PAPER_FONT_SIZE_MIN_PT}
            maxPt={PAPER_FONT_SIZE_MAX_PT}
            selectedFont={selectedFont}
            allFonts={fonts}
            testIdPrefix={`paper-font-toolbar-${selectedLang}`}
          />

          {/* 3. Individual Paper Section Font Sizes (pt) */}
          <div className="space-y-2">
            <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              <Sliders size={12} />
              <span>Paper Section Font Sizes (pt)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <CompactPtControl
                label="Paper Title / Heading"
                valuePt={currentCfg.headingFontSizePt}
                onChange={(headingFontSizePt) => updateCurrentLanguage({ headingFontSizePt })}
                testId={`paper-heading-size-${selectedLang}`}
              />
              <CompactPtControl
                label="Instructions Text"
                valuePt={currentCfg.instructionsFontSizePt}
                onChange={(instructionsFontSizePt) =>
                  updateCurrentLanguage({ instructionsFontSizePt })
                }
                testId={`paper-instructions-size-${selectedLang}`}
              />
              <CompactPtControl
                label="Question Text"
                valuePt={currentCfg.questionFontSizePt}
                onChange={(questionFontSizePt) => updateCurrentLanguage({ questionFontSizePt })}
                testId={`paper-question-size-${selectedLang}`}
              />
              <CompactPtControl
                label="MCQ Options / Choices"
                valuePt={currentCfg.optionsFontSizePt}
                onChange={(optionsFontSizePt) => updateCurrentLanguage({ optionsFontSizePt })}
                testId={`paper-options-size-${selectedLang}`}
              />
            </div>
          </div>

          {/* 4. Line Spacing & Paragraph Spacing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                  Line Spacing
                </label>
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                  {currentCfg.lineSpacing.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min={1.1}
                max={3.0}
                step={0.05}
                value={currentCfg.lineSpacing}
                onChange={(e) => updateCurrentLanguage({ lineSpacing: Number(e.target.value) })}
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                  Question / Paragraph Spacing
                </label>
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                  {currentCfg.paragraphSpacingPt} pt
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={28}
                step={1}
                value={currentCfg.paragraphSpacingPt}
                onChange={(e) =>
                  updateCurrentLanguage({ paragraphSpacingPt: Number(e.target.value) })
                }
                className="w-full accent-emerald-600"
              />
            </div>
          </div>

          {/* 5. Alignment & Text Direction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                Text Alignment
              </label>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'left', icon: AlignLeft, title: 'Left' },
                    { id: 'center', icon: AlignCenter, title: 'Center' },
                    { id: 'right', icon: AlignRight, title: 'Right' },
                    { id: 'justify', icon: AlignJustify, title: 'Justify' },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = currentCfg.textAlign === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.title}
                      onClick={() => updateCurrentLanguage({ textAlign: item.id })}
                      className={`py-2 rounded-lg border flex items-center justify-center cursor-pointer ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Icon size={13} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                Text Direction
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'ltr', label: 'LTR → (Left to Right)' },
                    { id: 'rtl', label: '← RTL (Right to Left)' },
                  ] as const
                ).map((d) => {
                  const active = currentCfg.textDirection === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        updateCurrentLanguage({
                          textDirection: d.id,
                          textAlign: d.id === 'rtl' ? 'right' : 'left',
                        })
                      }
                      className={`py-2 px-2 rounded-lg border text-[10px] font-black cursor-pointer ${
                        active
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Save & Persistence Status Footer */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={14} />
              <span>Auto-saved &amp; persisted for {langMeta.label} papers</span>
            </span>
            <button
              type="button"
              data-testid="paper-font-save-btn"
              onClick={() => {
                PaperFontSettingsService.saveForLanguage(selectedLang, currentCfg);
                onToast?.(
                  `Saved ${langMeta.label} Paper Font Settings (${resolvedPreview.selectedFontName}, ${currentCfg.fontSizePt}pt${currentCfg.isBold ? ', Bold' : ''}).`
                );
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Save size={14} />
              <span>Save {langMeta.label} Settings</span>
            </button>
          </div>
        </div>

        {/* Right: Genuine Live Exam Paper Preview (A4 Paper Sheet Simulation) */}
        <div className="lg:col-span-6 space-y-3">
          <div
            data-testid={`paper-font-live-preview-${selectedLang}`}
            data-preserve-light="true"
            className="bg-white rounded-2xl border-2 border-slate-900 p-4 shadow-md text-slate-950 space-y-3"
          >
            {/* Preview Top Meta */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                <Eye size={14} className="text-emerald-700" />
                <span>Live {langMeta.label} Exam Paper Preview</span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  {resolvedPreview.selectedFontName}
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-900 text-white">
                  {currentCfg.fontSizePt} pt • {currentCfg.isBold ? (resolvedPreview.boldVariantUsed ? 'Bold File' : 'Bold') : 'Regular'}
                </span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                  {currentCfg.textDirection}
                </span>
              </div>
            </div>

            {/* Real Styled Paper Surface */}
            <div
              dir={currentCfg.textDirection}
              lang={selectedLang}
              data-paper-font-controlled="true"
              data-paper-lang={selectedLang}
              style={{
                fontFamily: resolvedPreview.fontFamilyStack,
                fontSize: `${currentCfg.fontSizePt}pt`,
                fontWeight: resolvedPreview.fontWeight,
                lineHeight: currentCfg.lineSpacing,
                textAlign: currentCfg.textAlign,
                letterSpacing: isRtl ? '0px' : undefined,
              }}
              className="border border-slate-800 rounded-xl p-4 bg-white text-slate-950"
            >
              {/* School Header */}
              <div
                className="text-center border-b-2 border-double border-emerald-800 pb-2"
                style={{ marginBottom: `${currentCfg.paragraphSpacingPt}pt` }}
              >
                <div
                  style={{
                    fontSize: `${Math.min(36, currentCfg.headingFontSizePt + 1)}pt`,
                    fontWeight: 800,
                    lineHeight: Math.max(1.35, currentCfg.lineSpacing * 0.9),
                  }}
                  className="text-emerald-950"
                >
                  {langMeta.labels.schoolHeader}
                </div>
                <div
                  style={{
                    fontSize: `${currentCfg.headingFontSizePt}pt`,
                    fontWeight: 700,
                    lineHeight: Math.max(1.35, currentCfg.lineSpacing * 0.92),
                  }}
                  className="text-slate-900 mt-1"
                >
                  {langMeta.sampleTitle}
                </div>
              </div>

              {/* Meta Row */}
              <div
                className="grid grid-cols-2 gap-1.5 border border-slate-400 rounded-lg p-2 bg-slate-50"
                style={{
                  fontSize: `${Math.max(8, currentCfg.fontSizePt - 1)}pt`,
                  marginBottom: `${currentCfg.paragraphSpacingPt}pt`,
                }}
              >
                <div>
                  <strong>{langMeta.labels.studentName}:</strong> _______________
                </div>
                <div>
                  <strong>{langMeta.labels.className}:</strong> Class 5
                </div>
                <div>
                  <strong>{langMeta.labels.timeAllowed}:</strong> 2 Hours
                </div>
                <div>
                  <strong>{langMeta.labels.totalMarks}:</strong> 50
                </div>
              </div>

              {/* Instructions */}
              <div
                className="bg-emerald-50/70 border border-emerald-300 rounded-lg px-3 py-1.5 text-slate-900"
                style={{
                  fontSize: `${currentCfg.instructionsFontSizePt}pt`,
                  fontWeight: currentCfg.isBold ? resolvedPreview.fontWeight : 600,
                  lineHeight: currentCfg.lineSpacing,
                  marginBottom: `${currentCfg.paragraphSpacingPt}pt`,
                }}
              >
                <strong>{langMeta.labels.instructions}:</strong> {langMeta.sampleInstructions}
              </div>

              {/* Question Block */}
              <div
                className="border-b border-dashed border-slate-300 pb-2.5"
                style={{ marginBottom: `${currentCfg.paragraphSpacingPt}pt` }}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <span
                    style={{
                      fontSize: `${currentCfg.questionFontSizePt}pt`,
                      fontWeight: 700,
                    }}
                    className="text-emerald-900"
                  >
                    {langMeta.labels.questionPrefix(1)}
                  </span>
                  <span
                    style={{
                      fontSize: `${Math.max(8, currentCfg.questionFontSizePt - 1)}pt`,
                      fontWeight: 700,
                    }}
                    className="text-slate-700 shrink-0"
                  >
                    {langMeta.labels.marksLabel(10)}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: `${currentCfg.questionFontSizePt}pt`,
                    fontWeight: resolvedPreview.fontWeight,
                    lineHeight: currentCfg.lineSpacing,
                  }}
                >
                  {customPreviewText[selectedLang]}
                </div>
              </div>

              {/* MCQ Options */}
              <div>
                <div
                  style={{
                    fontSize: `${currentCfg.questionFontSizePt}pt`,
                    fontWeight: 700,
                  }}
                  className="text-emerald-900 mb-1"
                >
                  {langMeta.labels.questionPrefix(2)}
                </div>
                <div
                  className="grid grid-cols-2 gap-x-4 gap-y-1"
                  style={{
                    fontSize: `${currentCfg.optionsFontSizePt}pt`,
                    fontWeight: resolvedPreview.fontWeight,
                    lineHeight: currentCfg.lineSpacing,
                  }}
                >
                  {langMeta.sampleOptions.map((opt, idx) => (
                    <div key={idx}>{opt}</div>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Live Test Question Input */}
            <div className="space-y-1 pt-1">
              <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <FileText size={11} />
                <span>Test Your Own {langMeta.label} Question Text Live:</span>
              </label>
              <textarea
                rows={2}
                dir={currentCfg.textDirection}
                lang={selectedLang}
                value={customPreviewText[selectedLang]}
                onChange={(e) =>
                  setCustomPreviewText((prev) => ({ ...prev, [selectedLang]: e.target.value }))
                }
                style={{
                  fontFamily: resolvedPreview.fontFamilyStack,
                  lineHeight: currentCfg.lineSpacing,
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-sm text-slate-900"
              />
            </div>

            {/* Priority Reminder */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[10px] font-semibold text-slate-600 flex items-start gap-2">
              <Sparkles size={13} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Applied automatically to new {langMeta.label} exam papers, Print Preview, Direct Print, PDF, DOCX, and JPG exports. Older saved papers keep their saved typography unless manually updated.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Reset All Modal */}
      {confirmResetAll && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-rose-500 shadow-2xl space-y-3">
            <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
              Reset All 4 Paper Language Font Settings?
            </h4>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              English, Urdu, Pashto, and Arabic Paper Font Settings will be restored to default paper font sizes and regular weight. Your general application Font Manager settings will not be affected.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetAllLanguages}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
              >
                Confirm Reset All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
