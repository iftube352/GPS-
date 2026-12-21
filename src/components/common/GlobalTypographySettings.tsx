import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Italic,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
  Underline,
} from 'lucide-react';
import {
  AppTypographyState,
  Language,
  TypographyGlobalSlotKey,
  TypographyStyleOptions,
} from '../../types';
import { FontManager, RegisteredFont } from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import { ModuleFontSelector } from './ModuleFontSelector';
import { FontPreview } from './FontPreview';
import { FontStyleToolbar } from './FontStyleToolbar';

export interface GlobalTypographySettingsProps {
  typography: AppTypographyState;
  fonts: RegisteredFont[];
  lang: Language;
  onUpdated: () => void;
  onToast: (msg: string) => void;
}

interface SlotMeta {
  key: TypographyGlobalSlotKey;
  en: string;
  ur: string;
  desc: string;
  preferUrdu?: boolean;
}

const GLOBAL_SLOTS: SlotMeta[] = [
  {
    key: 'english',
    en: 'Global English Font',
    ur: 'گلوبل انگریزی فونٹ',
    desc: 'Latin / English font for English headings, labels, codes, dates, and student details.',
  },
  {
    key: 'urdu',
    en: 'Global Urdu Font',
    ur: 'گلوبل اردو فونٹ (RTL)',
    desc: 'Dedicated Urdu & Nastaleeq font for all RTL Urdu text, headers, notices, and certificates.',
    preferUrdu: true,
  },
  {
    key: 'pashto',
    en: 'Global Pashto Font',
    ur: 'گلوبل پشتو فونٹ (RTL)',
    desc: 'Dedicated Pashto font supporting Pashto characters (ښ، ږ، څ، ځ، ډ، ټ، ړ، ڼ، ۍ), ligatures & RTL shaping.',
    preferUrdu: true,
  },
  {
    key: 'arabic',
    en: 'Global Arabic Font',
    ur: 'گلوبل عربی فونٹ (RTL)',
    desc: 'Dedicated Arabic & Quranic font for RTL Arabic text, verses, diacritics, and Arabic notices.',
    preferUrdu: true,
  },
  {
    key: 'defaultApp',
    en: 'Default Application Font',
    ur: 'بنیادی ایپ فونٹ',
    desc: 'Primary fallback font applied across the entire GPS Chambai application.',
  },
  {
    key: 'heading',
    en: 'Heading Font',
    ur: 'ہیڈنگ فونٹ',
    desc: 'Applied to screen titles, section headers, and h1–h6 headings.',
  },
  {
    key: 'body',
    en: 'Body Text Font',
    ur: 'پیراگراف / باڈی فونٹ',
    desc: 'Applied to paragraphs, descriptions, notes, and readable content.',
  },
  {
    key: 'button',
    en: 'Button Font',
    ur: 'بٹن فونٹ',
    desc: 'Applied to action buttons, submit controls, and interactive pills.',
  },
  {
    key: 'navigation',
    en: 'Navigation Font',
    ur: 'نیویگیشن اور مینیو فونٹ',
    desc: 'Applied to header navigation bars, tabs, and bottom bar menus.',
  },
  {
    key: 'table',
    en: 'Table Font',
    ur: 'ٹیبل اور رجسٹر فونٹ',
    desc: 'Applied to student tables, attendance registers, financial ledgers, and marksheets.',
  },
];

const WEIGHT_OPTIONS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export const GlobalTypographySettings: React.FC<GlobalTypographySettingsProps> = ({
  typography,
  fonts,
  lang,
  onUpdated,
  onToast,
}) => {
  const [activeSlot, setActiveSlot] = useState<TypographyGlobalSlotKey>('english');
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmResetEverything, setConfirmResetEverything] = useState(false);

  const currentMeta = GLOBAL_SLOTS.find((s) => s.key === activeSlot) || GLOBAL_SLOTS[0];
  const currentStyle: TypographyStyleOptions = typography.global[activeSlot] || {};

  const activeFont = useMemo(
    () => (currentStyle.fontId ? fonts.find((f) => f.id === currentStyle.fontId) || null : null),
    [currentStyle.fontId, fonts]
  );

  const applySlotPatch = (patch: Partial<TypographyStyleOptions>, toastMsg?: string) => {
    if (patch.fontId) {
      void CustomFontService.ensureFontLoaded(patch.fontId);
    }
    FontManager.updateGlobalSlot(activeSlot, patch);
    const updatedState = FontManager.getTypographyState();
    FontManager.applyGlobalTypographyToDocument(
      updatedState,
      fonts,
      CustomFontService.getFontPreferences()
    );
    onUpdated();
    if (toastMsg) onToast(toastMsg);
  };

  const clearStyleKey = (key: keyof TypographyStyleOptions) => {
    const next: TypographyStyleOptions = { ...currentStyle };
    delete next[key];
    const current = FontManager.getTypographyState();
    const saved = FontManager.saveTypographyState({
      ...current,
      global: {
        ...current.global,
        [activeSlot]: next,
      },
    });
    FontManager.applyGlobalTypographyToDocument(saved, fonts, CustomFontService.getFontPreferences());
    onUpdated();
  };

  const handleResetSlot = () => {
    const saved = FontManager.resetGlobalSlot(activeSlot);
    FontManager.applyGlobalTypographyToDocument(saved, fonts, CustomFontService.getFontPreferences());
    onUpdated();
    onToast(`Reset ${currentMeta.en} to application default.`);
  };

  const handleResetAllGlobal = () => {
    const saved = FontManager.resetAllGlobalTypography();
    FontManager.applyGlobalTypographyToDocument(saved, fonts, CustomFontService.getFontPreferences());
    setConfirmResetAll(false);
    onUpdated();
    onToast('All global typography settings restored to defaults.');
  };

  const handleResetAllFontSettingsEverywhere = () => {
    const saved = FontManager.resetAllFontSettings();
    FontManager.applyGlobalTypographyToDocument(saved, fonts, CustomFontService.getFontPreferences());
    setConfirmResetEverything(false);
    onUpdated();
    onToast('Reset all global, card/module, and document font settings to factory defaults.');
  };

  const configuredCount = GLOBAL_SLOTS.filter((slot) => {
    const s = typography.global[slot.key];
    return Boolean(s && Object.keys(s).length > 0);
  }).length;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles size={16} className="text-emerald-600" />
              <span>GLOBAL LANGUAGE FONTS &amp; TYPOGRAPHY</span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
                {configuredCount} / {GLOBAL_SLOTS.length} Customized
              </span>
            </h3>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Independent Global English, Global Urdu (RTL), Global Pashto (RTL), and Global Arabic (RTL) font selection with Bold &amp; Point Size controls.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="reset-global-fonts-btn"
              onClick={() => setConfirmResetAll(true)}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              <span>Reset Global Fonts</span>
            </button>
            <button
              type="button"
              data-testid="reset-all-font-settings-btn"
              onClick={() => setConfirmResetEverything(true)}
              className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5"
            >
              <RotateCcw size={13} />
              <span>Reset All Font Settings</span>
            </button>
          </div>
        </div>

        {/* MODULE 06 — 4-Tier Font Priority Hierarchy Banner */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Active Priority Order:
          </span>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black text-slate-700 dark:text-slate-200">
            <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
              1. Individual Component Font
            </span>
            <span>→</span>
            <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300">
              2. Individual Card / Module Font
            </span>
            <span>→</span>
            <span className="px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300">
              3. Global Language Font (EN / UR / PS / AR)
            </span>
            <span>→</span>
            <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
              4. Default System Font
            </span>
          </div>
        </div>
      </div>

      {/* 9 Global Target Selector Cards (Global English, Global Urdu, Global Pashto first) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-testid="global-typography-slot-grid">
        {GLOBAL_SLOTS.map((slot) => {
          const cfg = typography.global[slot.key] || {};
          const assignedFont = cfg.fontId ? fonts.find((f) => f.id === cfg.fontId) : undefined;
          const isActive = activeSlot === slot.key;
          const hasOverrides = Object.keys(cfg).length > 0;

          return (
            <button
              key={slot.key}
              type="button"
              onClick={() => setActiveSlot(slot.key)}
              data-testid={`global-slot-${slot.key}`}
              className={`text-left rounded-2xl border p-2.5 transition-all space-y-1 ${
                isActive
                  ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/30 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                  {slot.en}
                </span>
                {hasOverrides && (
                  <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Check size={10} />
                  </span>
                )}
              </div>
              <div
                dir="rtl"
                lang="ur"
                className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-urdu truncate"
              >
                {slot.ur}
              </div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {assignedFont ? assignedFont.displayName : 'Default System / Inherit'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Slot Controls + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4 shadow-xs">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Type size={15} className="text-emerald-600" />
                <span>{currentMeta.en}</span>
              </h4>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                {currentMeta.desc}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetSlot}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-[11px] font-black flex items-center gap-1 shrink-0"
            >
              <RotateCcw size={12} />
              <span>Reset Slot</span>
            </button>
          </div>

          {/* Font Family Selector */}
          <ModuleFontSelector
            label="Font Family"
            labelUr="فونٹ منتخب کریں"
            value={currentStyle.fontId}
            fonts={fonts}
            defaultLabel="Default (Application Fallback)"
            preferUrduFirst={currentMeta.preferUrdu}
            testId={`global-font-select-${activeSlot}`}
            onChange={(fontId) => {
              if (!fontId) {
                clearStyleKey('fontId');
                onToast(`Cleared font family for ${currentMeta.en}.`);
              } else {
                const f = fonts.find((x) => x.id === fontId);
                applySlotPatch(
                  { fontId },
                  `Applied "${f?.displayName || fontId}" to ${currentMeta.en}.`
                );
              }
            }}
          />

          {/* Bold (B) & Point Size (A− 12 pt A+) Controls right next to Applied Font */}
          <FontStyleToolbar
            label={`Bold & Font Size — ${currentMeta.en}`}
            isBold={Boolean(currentStyle.bold)}
            onToggleBold={(nextBold) => {
              applySlotPatch(
                { bold: nextBold, fontWeight: nextBold ? 700 : 400 },
                `${currentMeta.en}: Bold ${nextBold ? 'ON' : 'OFF'}.`
              );
            }}
            fontSizePt={
              typeof currentStyle.fontSizePt === 'number'
                ? currentStyle.fontSizePt
                : typeof currentStyle.fontSize === 'number'
                ? Math.max(8, Math.min(36, Math.round((currentStyle.fontSize * 72) / 96)))
                : activeSlot === 'urdu' || activeSlot === 'pashto' || activeSlot === 'arabic'
                ? 14
                : 12
            }
            hasCustomSize={
              typeof currentStyle.fontSizePt === 'number' || typeof currentStyle.fontSize === 'number'
            }
            onChangeFontSizePt={(pt) => {
              const px = Math.round((pt * 96) / 72);
              applySlotPatch({ fontSizePt: pt, fontSize: px });
            }}
            onResetSize={() => {
              const next: TypographyStyleOptions = { ...currentStyle };
              delete next.fontSizePt;
              delete next.fontSize;
              const current = FontManager.getTypographyState();
              const saved = FontManager.saveTypographyState({
                ...current,
                global: { ...current.global, [activeSlot]: next },
              });
              FontManager.applyGlobalTypographyToDocument(
                saved,
                fonts,
                CustomFontService.getFontPreferences()
              );
              onUpdated();
            }}
            selectedFont={activeFont}
            allFonts={fonts}
            testIdPrefix={`global-style-toolbar-${activeSlot}`}
          />

          {/* Fine Font Weight Selector */}
          <div className="space-y-1">
            <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
              Fine Font Weight
            </label>
            <select
              value={currentStyle.fontWeight ? String(currentStyle.fontWeight) : ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) clearStyleKey('fontWeight');
                else {
                  const num = Number(val);
                  applySlotPatch({ fontWeight: num, bold: num >= 700 });
                }
              }}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
            >
              <option value="">Default Weight</option>
              {WEIGHT_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w} {w === 400 ? '(Normal)' : w === 700 ? '(Bold)' : w === 900 ? '(Black)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Bold, Italic, Underline Toggles */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
              Font Style &amp; Decoration
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => applySlotPatch({ bold: !currentStyle.bold })}
                className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  currentStyle.bold
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Bold size={14} />
                <span>Bold</span>
              </button>
              <button
                type="button"
                onClick={() => applySlotPatch({ italic: !currentStyle.italic })}
                className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  currentStyle.italic
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Italic size={14} />
                <span>Italic</span>
              </button>
              <button
                type="button"
                onClick={() => applySlotPatch({ underline: !currentStyle.underline })}
                className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                  currentStyle.underline
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Underline size={14} />
                <span>Underline</span>
              </button>
            </div>
          </div>

          {/* Letter Spacing & Line Height */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                  Letter Spacing
                </label>
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                  {typeof currentStyle.letterSpacing === 'number'
                    ? `${currentStyle.letterSpacing}px`
                    : 'Default'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={-1.5}
                  max={6}
                  step={0.25}
                  value={currentStyle.letterSpacing ?? 0}
                  onChange={(e) => applySlotPatch({ letterSpacing: Number(e.target.value) })}
                  className="flex-1 accent-emerald-600"
                />
                {typeof currentStyle.letterSpacing === 'number' && (
                  <button
                    type="button"
                    onClick={() => clearStyleKey('letterSpacing')}
                    className="text-[10px] font-black text-slate-500 hover:text-rose-600"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                  Line Height
                </label>
                <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                  {typeof currentStyle.lineHeight === 'number'
                    ? currentStyle.lineHeight.toFixed(2)
                    : 'Default'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={1.1}
                  max={3.0}
                  step={0.05}
                  value={currentStyle.lineHeight ?? (activeSlot === 'urdu' ? 2.15 : 1.5)}
                  onChange={(e) => applySlotPatch({ lineHeight: Number(e.target.value) })}
                  className="flex-1 accent-emerald-600"
                />
                {typeof currentStyle.lineHeight === 'number' && (
                  <button
                    type="button"
                    onClick={() => clearStyleKey('lineHeight')}
                    className="text-[10px] font-black text-slate-500 hover:text-rose-600"
                  >
                    Auto
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Text Alignment & Text Direction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                Text Alignment
              </label>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    { id: 'inherit', label: 'Auto' },
                    { id: 'left', icon: AlignLeft },
                    { id: 'center', icon: AlignCenter },
                    { id: 'right', icon: AlignRight },
                    { id: 'justify', icon: AlignJustify },
                  ] as const
                ).map((item) => {
                  const selected = (currentStyle.textAlign || 'inherit') === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => applySlotPatch({ textAlign: item.id })}
                      className={`py-2 rounded-lg border text-[10px] font-black flex items-center justify-center ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {'icon' in item ? <item.icon size={13} /> : item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                Text Direction (RTL / LTR)
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'inherit', label: 'Auto' },
                    { id: 'ltr', label: 'LTR →' },
                    { id: 'rtl', label: '← RTL' },
                  ] as const
                ).map((dir) => {
                  const selected = (currentStyle.direction || 'inherit') === dir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      onClick={() => applySlotPatch({ direction: dir.id })}
                      className={`py-2 rounded-lg border text-[11px] font-black ${
                        selected
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {dir.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Text Color */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 flex items-center gap-1">
              <Palette size={13} className="text-emerald-600" />
              <span>Text Color (Optional Override)</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                value={currentStyle.textColor || '#0f172a'}
                onChange={(e) => applySlotPatch({ textColor: e.target.value })}
                className="w-10 h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent"
              />
              {['#0f172a', '#065f46', '#1e3a8a', '#7c2d12', '#581c87', '#be123c'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => applySlotPatch({ textColor: hex })}
                  className={`w-7 h-7 rounded-full border-2 ${
                    currentStyle.textColor === hex ? 'border-emerald-500 scale-110' : 'border-white shadow-xs'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
              {currentStyle.textColor && (
                <button
                  type="button"
                  onClick={() => clearStyleKey('textColor')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-700 dark:text-slate-200"
                >
                  Clear Color
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live WYSIWYG Preview */}
        <div className="lg:col-span-6">
          <FontPreview font={activeFont} allFonts={fonts} lang={lang} styleOptions={currentStyle} />
        </div>
      </div>

      {/* Confirm Reset Global Fonts Modal */}
      {confirmResetAll && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-amber-500 shadow-2xl space-y-3">
            <h4 className="text-sm font-black text-amber-800 dark:text-amber-300">
              Reset Global Language &amp; UI Fonts?
            </h4>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              All 9 global font slots (Global English, Global Urdu, Global Pashto, Default, Heading, Body, Button, Navigation, and Table) will be restored to default settings. Your individual card/module and document fonts will remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetAllGlobal}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black"
              >
                Confirm Reset Global
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset All Font Settings (Global + Modules + Documents) Modal */}
      {confirmResetEverything && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-rose-500 shadow-2xl space-y-3">
            <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
              Reset All Font Settings Across Entire Application?
            </h4>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              This will reset all Global Language Fonts (English, Urdu, Pashto), all Individual Home/Module Card Fonts, and all Document &amp; Printed Material Fonts back to factory defaults. Your uploaded font files in My Fonts will not be deleted.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetEverything(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-reset-all-font-settings-btn"
                onClick={handleResetAllFontSettingsEverywhere}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                Confirm Reset All Font Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
