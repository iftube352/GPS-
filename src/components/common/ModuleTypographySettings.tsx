import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckCircle2,
  Copy,
  Eye,
  Italic,
  Layers,
  Palette,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Underline,
} from 'lucide-react';
import { AppTypographyState, Language, ModuleTypographyConfig } from '../../types';
import {
  DEFAULT_LOCAL_ARABIC_STACK,
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_PASHTO_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontManager,
  RegisteredFont,
} from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import {
  AppModuleDescriptor,
  getAllDiscoveredAppModules,
  getSubmoduleIdsForModule,
  ModuleCategoryTag,
} from '../../services/moduleRegistry';
import { ModuleFontSelector } from './ModuleFontSelector';
import { FontStyleToolbar } from './FontStyleToolbar';

export interface ModuleTypographySettingsProps {
  typography: AppTypographyState;
  fonts: RegisteredFont[];
  lang: Language;
  onUpdated: () => void;
  onToast: (msg: string) => void;
}

const WEIGHT_OPTIONS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

export const ModuleTypographySettings: React.FC<ModuleTypographySettingsProps> = ({
  typography,
  fonts,
  lang,
  onUpdated,
  onToast,
}) => {
  const modules = useMemo(() => getAllDiscoveredAppModules(), []);
  const categories = useMemo(() => {
    const set = new Set<ModuleCategoryTag>();
    modules.forEach((m) => set.add(m.category));
    return Array.from(set);
  }, [modules]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'customized' | ModuleCategoryTag>('all');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id || 'home');
  const [draft, setDraft] = useState<ModuleTypographyConfig>({ enabled: false });
  const [applyScope, setApplyScope] = useState<'module_only' | 'with_submodules'>('module_only');
  const [copySourceId, setCopySourceId] = useState<string>('');
  const [dirty, setDirty] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const selectedModule: AppModuleDescriptor | undefined = useMemo(
    () => modules.find((m) => m.id === selectedModuleId) || modules[0],
    [modules, selectedModuleId]
  );

  const submodules = useMemo(() => {
    if (!selectedModule) return [];
    const subIds = getSubmoduleIdsForModule(selectedModule.id);
    return subIds
      .map((id) => modules.find((m) => m.id === id))
      .filter(Boolean) as AppModuleDescriptor[];
  }, [selectedModule, modules]);

  // Sync draft when switching module or typography changes externally
  useEffect(() => {
    if (!selectedModule) return;
    const saved = typography.modules[selectedModule.id];
    setDraft(saved ? { ...saved } : { enabled: false });
    setApplyScope(saved?.applyToSubmodules ? 'with_submodules' : 'module_only');
    setDirty(false);
  }, [selectedModule?.id, typography.modules]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modules.filter((m) => {
      const cfg = typography.modules[m.id];
      if (categoryFilter === 'customized' && !cfg?.enabled) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'customized' &&
        m.category !== categoryFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.en} ${m.ur} ${m.id} ${m.description} ${m.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [modules, searchQuery, categoryFilter, typography.modules]);

  const customizedModules = useMemo(
    () => modules.filter((m) => Boolean(typography.modules[m.id]?.enabled)),
    [modules, typography.modules]
  );

  const updateDraft = (patch: Partial<ModuleTypographyConfig>) => {
    const fontKeys: (keyof ModuleTypographyConfig)[] = [
      'fontId',
      'urduFontId',
      'pashtoFontId',
      'arabicFontId',
      'englishFontId',
      'headingFontId',
      'cardSubtitleFontId',
      'cardLabelFontId',
      'bodyFontId',
      'buttonFontId',
      'smallInfoFontId',
    ];
    for (const k of fontKeys) {
      const val = patch[k];
      if (typeof val === 'string' && val) {
        void CustomFontService.ensureFontLoaded(val);
      }
    }
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const clearDraftKey = (key: keyof ModuleTypographyConfig) => {
    setDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDirty(true);
  };

  const handleSaveModule = () => {
    if (!selectedModule) return;
    const applyToSubmodules = submodules.length > 0 && applyScope === 'with_submodules';
    FontManager.saveModuleTypography(
      selectedModule.id,
      { ...draft, applyToSubmodules },
      { applyToSubmodules }
    );
    setDirty(false);
    onUpdated();
    onToast(
      applyToSubmodules
        ? `Saved typography for "${selectedModule.en}" and ${submodules.length} submodule(s).`
        : `Saved typography for "${selectedModule.en}".`
    );
  };

  const handleCopyFromModule = () => {
    if (!selectedModule || !copySourceId) return;
    const sourceCfg = typography.modules[copySourceId];
    if (!sourceCfg) {
      onToast('Selected source module does not have saved typography settings yet.');
      return;
    }
    const sourceMeta = modules.find((m) => m.id === copySourceId);
    setDraft({ ...sourceCfg, enabled: true, applyToSubmodules: false });
    setDirty(true);
    onToast(
      `Copied typography from "${sourceMeta?.en || copySourceId}". Click Save to apply to "${selectedModule.en}".`
    );
  };

  const handleResetSingleModule = () => {
    if (!selectedModule) return;
    FontManager.resetModuleTypography(selectedModule.id);
    setDraft({ enabled: false });
    setDirty(false);
    onUpdated();
    onToast(`Reset "${selectedModule.en}" back to Global Defaults.`);
  };

  const handleApplyCardSettingsGlobally = () => {
    if (!selectedModule) return;
    const applyToSubmodules = submodules.length > 0 && applyScope === 'with_submodules';
    FontManager.saveModuleTypography(
      selectedModule.id,
      { ...draft, enabled: true, applyToSubmodules },
      { applyToSubmodules }
    );
    const saved = FontManager.applyCardSettingsGlobally(selectedModule.id);
    FontManager.applyGlobalTypographyToDocument(saved, fonts, CustomFontService.getFontPreferences());
    setDirty(false);
    onUpdated();
    onToast(
      `Applied "${selectedModule.en}" card fonts globally across the application (English, Urdu, Pashto & components).`
    );
  };

  const handleResetAllModules = () => {
    FontManager.resetAllModulesTypography();
    setDraft({ enabled: false });
    setDirty(false);
    setConfirmResetAll(false);
    onUpdated();
    onToast('All module-specific typography settings reset to application defaults.');
  };

  // Compute live preview stacks for the draft BEFORE saving
  const findFont = (id?: string) => (id ? fonts.find((f) => f.id === id) : undefined);
  const pPrimary = findFont(draft.fontId);
  const pUrdu = findFont(draft.urduFontId) || (pPrimary?.supportsUrdu ? pPrimary : undefined);
  const pPashto =
    findFont(draft.pashtoFontId) ||
    pUrdu ||
    (pPrimary?.supportsPashto || pPrimary?.supportsUrdu ? pPrimary : undefined);
  const pArabic =
    findFont(draft.arabicFontId) ||
    pUrdu ||
    (pPrimary?.supportsArabic || pPrimary?.supportsUrdu ? pPrimary : undefined);
  const pEnglish = findFont(draft.englishFontId) || pPrimary;
  const pHeading = findFont(draft.headingFontId) || pEnglish || pPrimary;
  const pSubtitle = findFont(draft.cardSubtitleFontId) || pUrdu || pEnglish || pPrimary;
  const pBody = findFont(draft.bodyFontId) || pEnglish || pPrimary;
  const pButton = findFont(draft.buttonFontId) || pEnglish || pPrimary;

  const isDraftBold = Boolean(draft.bold);
  const previewHeadingStack = FontManager.resolveFontStackWithBold(
    pHeading,
    isDraftBold,
    DEFAULT_LOCAL_ENGLISH_STACK,
    fonts
  ).stack;
  const previewSubtitleStack = FontManager.resolveFontStackWithBold(
    pSubtitle,
    isDraftBold,
    DEFAULT_LOCAL_URDU_STACK,
    fonts
  ).stack;
  const previewBodyStack = FontManager.resolveFontStackWithBold(
    pBody || pEnglish,
    isDraftBold,
    DEFAULT_LOCAL_ENGLISH_STACK,
    fonts
  ).stack;
  const previewButtonStack = FontManager.resolveFontStackWithBold(
    pButton,
    isDraftBold,
    DEFAULT_LOCAL_ENGLISH_STACK,
    fonts
  ).stack;
  const previewUrduStack = FontManager.resolveFontStackWithBold(
    pUrdu,
    isDraftBold,
    DEFAULT_LOCAL_URDU_STACK,
    fonts
  ).stack;
  const previewPashtoStack = FontManager.resolveFontStackWithBold(
    pPashto,
    isDraftBold,
    DEFAULT_LOCAL_PASHTO_STACK,
    fonts
  ).stack;
  const previewArabicStack = FontManager.resolveFontStackWithBold(
    pArabic,
    isDraftBold,
    DEFAULT_LOCAL_ARABIC_STACK,
    fonts
  ).stack;

  const previewWeight = draft.bold ? 700 : draft.fontWeight || undefined;
  const previewCommon: React.CSSProperties = {
    fontWeight: previewWeight,
    fontStyle: draft.italic ? 'italic' : undefined,
    textDecoration: draft.underline ? 'underline' : undefined,
    letterSpacing: typeof draft.letterSpacing === 'number' ? `${draft.letterSpacing}px` : undefined,
    textAlign: draft.textAlign && draft.textAlign !== 'inherit' ? draft.textAlign : undefined,
    color: draft.textColor || undefined,
  };

  return (
    <div className="space-y-4">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Layers size={16} className="text-emerald-600" />
            <span>Module-Wise Typography Customization</span>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
              {customizedModules.length} / {modules.length} Active
            </span>
          </h3>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Assign independent fonts, sizes, spacing, direction &amp; styles to any module or submodule without affecting other screens.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetAll(true)}
          className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5"
        >
          <RotateCcw size={13} />
          <span>Reset All Modules</span>
        </button>
      </div>

      {/* Main 2-Column Layout: Left Module List + Right Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Module & Submodule Explorer */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 shadow-xs">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search modules & submodules..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                categoryFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              All ({modules.length})
            </button>
            <button
              type="button"
              onClick={() => setCategoryFilter('customized')}
              className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                categoryFilter === 'customized'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              Customized ({customizedModules.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="max-h-[520px] overflow-y-auto space-y-1.5 pr-1" data-testid="module-typography-list">
            {filteredModules.map((mod) => {
              const cfg = typography.modules[mod.id];
              const isSelected = selectedModule?.id === mod.id;
              const isEnabled = Boolean(cfg?.enabled);
              const primaryName = cfg?.fontId
                ? fonts.find((f) => f.id === cfg.fontId)?.displayName
                : undefined;

              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setSelectedModuleId(mod.id)}
                  data-testid={`module-typo-item-${mod.id}`}
                  className={`w-full text-left rounded-xl border p-2.5 transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/25'
                      : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {mod.parentId ? '↳ ' : ''}
                        {mod.en}
                      </div>
                      <div
                        dir="rtl"
                        lang="ur"
                        className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-urdu truncate"
                      >
                        {mod.ur}
                      </div>
                    </div>
                    {isEnabled ? (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                        <CheckCircle2 size={10} />
                        Custom
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                        Global
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 mt-1">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {primaryName ? `Font: ${primaryName}` : mod.category}
                    </span>
                    {mod.submoduleIds && mod.submoduleIds.length > 0 && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 shrink-0">
                        {mod.submoduleIds.length} sub
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Module Typography Editor & Live Preview */}
        {selectedModule && (
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4 shadow-xs">
              {/* Module Header & Enable Toggle */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <SlidersHorizontal size={16} className="text-emerald-600" />
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      {selectedModule.en}
                    </h4>
                    <span
                      dir="rtl"
                      lang="ur"
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-urdu"
                    >
                      ({selectedModule.ur})
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedModule.description}
                  </p>
                </div>

                {/* Independent Enable Toggle */}
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.enabled)}
                    onChange={(e) => updateDraft({ enabled: e.target.checked })}
                    data-testid="module-typography-enable-toggle"
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                    {draft.enabled ? 'Custom Typography Enabled' : 'Using Global Default'}
                  </span>
                </label>
              </div>

              {/* Copy Settings From Another Module */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-2.5 flex flex-wrap items-center gap-2">
                <Copy size={14} className="text-sky-600 shrink-0" />
                <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                  Copy from module:
                </span>
                <select
                  value={copySourceId}
                  onChange={(e) => setCopySourceId(e.target.value)}
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  <option value="">Select configured module...</option>
                  {customizedModules
                    .filter((m) => m.id !== selectedModule.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.en} ({m.ur})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!copySourceId}
                  onClick={handleCopyFromModule}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-[11px] font-black"
                >
                  Copy Settings
                </button>
              </div>

              {/* MODULE 05 — Language & Component Font Assignments (10 Independent Slots per Card/Module) */}
              <div className="space-y-3">
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  1. Card / Module Language Fonts (English, Urdu, Pashto &amp; Arabic)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ModuleFontSelector
                    label="Card English Font (LTR)"
                    labelUr="کارڈ انگریزی فونٹ"
                    value={draft.englishFontId}
                    fonts={fonts}
                    onChange={(englishFontId) => updateDraft({ englishFontId, enabled: true })}
                    testId="module-font-english"
                  />
                  <ModuleFontSelector
                    label="Card Urdu Font (RTL)"
                    labelUr="کارڈ اردو فونٹ"
                    value={draft.urduFontId}
                    fonts={fonts}
                    preferUrduFirst
                    onChange={(urduFontId) => updateDraft({ urduFontId, enabled: true })}
                    testId="module-font-urdu"
                  />
                  <ModuleFontSelector
                    label="Card Pashto Font (RTL)"
                    labelUr="کارڈ پشتو فونٹ"
                    value={draft.pashtoFontId}
                    fonts={fonts}
                    preferUrduFirst
                    onChange={(pashtoFontId) => updateDraft({ pashtoFontId, enabled: true })}
                    testId="module-font-pashto"
                  />
                  <ModuleFontSelector
                    label="Card Arabic Font (RTL)"
                    labelUr="کارڈ عربی فونٹ"
                    value={draft.arabicFontId}
                    fonts={fonts}
                    preferUrduFirst
                    onChange={(arabicFontId) => updateDraft({ arabicFontId, enabled: true })}
                    testId="module-font-arabic"
                  />
                </div>

                {/* Functional Bold (B) & Point Size (A− 12 pt A+) Controls for this Module / Card */}
                <FontStyleToolbar
                  label={`Bold & Base Font Size — ${selectedModule.en}`}
                  isBold={Boolean(draft.bold)}
                  onToggleBold={(nextBold) =>
                    updateDraft({ bold: nextBold, fontWeight: nextBold ? 700 : 400, enabled: true })
                  }
                  fontSizePt={
                    typeof draft.fontSizePt === 'number'
                      ? draft.fontSizePt
                      : typeof draft.fontSize === 'number'
                      ? Math.max(8, Math.min(36, Math.round((draft.fontSize * 72) / 96)))
                      : 12
                  }
                  hasCustomSize={
                    typeof draft.fontSizePt === 'number' || typeof draft.fontSize === 'number'
                  }
                  onChangeFontSizePt={(pt) => {
                    const px = Math.round((pt * 96) / 72);
                    updateDraft({ fontSizePt: pt, fontSize: px, enabled: true });
                  }}
                  onResetSize={() => {
                    clearDraftKey('fontSizePt');
                    clearDraftKey('fontSize');
                  }}
                  selectedFont={pEnglish || pUrdu || pPashto || pArabic || pPrimary}
                  allFonts={fonts}
                  testIdPrefix={`module-style-toolbar-${selectedModule.id}`}
                />

                <div className="text-[11px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-400 pt-1">
                  2. Individual Card Elements (Title, Subtitle, Labels, Descriptions, Buttons &amp; Small Info)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ModuleFontSelector
                    label="Card Title / Heading Font"
                    labelUr="کارڈ ٹائٹل / ہیڈنگ فونٹ"
                    value={draft.headingFontId}
                    fonts={fonts}
                    onChange={(headingFontId) => updateDraft({ headingFontId, enabled: true })}
                    testId="module-font-heading"
                  />
                  <ModuleFontSelector
                    label="Card Subtitle Font"
                    labelUr="کارڈ سب ٹائٹل فونٹ"
                    value={draft.cardSubtitleFontId}
                    fonts={fonts}
                    preferUrduFirst
                    onChange={(cardSubtitleFontId) =>
                      updateDraft({ cardSubtitleFontId, enabled: true })
                    }
                    testId="module-font-subtitle"
                  />
                  <ModuleFontSelector
                    label="Card Labels Font"
                    labelUr="کارڈ لیبلز فونٹ"
                    value={draft.cardLabelFontId}
                    fonts={fonts}
                    onChange={(cardLabelFontId) => updateDraft({ cardLabelFontId, enabled: true })}
                    testId="module-font-label"
                  />
                  <ModuleFontSelector
                    label="Card Description / Body Font"
                    labelUr="کارڈ تفصیل / پیراگراف فونٹ"
                    value={draft.bodyFontId}
                    fonts={fonts}
                    onChange={(bodyFontId) => updateDraft({ bodyFontId, enabled: true })}
                    testId="module-font-body"
                  />
                  <ModuleFontSelector
                    label="Card Buttons Font"
                    labelUr="کارڈ بٹن فونٹ"
                    value={draft.buttonFontId}
                    fonts={fonts}
                    onChange={(buttonFontId) => updateDraft({ buttonFontId, enabled: true })}
                    testId="module-font-button"
                  />
                  <ModuleFontSelector
                    label="Small Information Text Font"
                    labelUr="چھوٹی معلوماتی تحریر کا فونٹ"
                    value={draft.smallInfoFontId}
                    fonts={fonts}
                    onChange={(smallInfoFontId) => updateDraft({ smallInfoFontId, enabled: true })}
                    testId="module-font-small-info"
                  />
                  <ModuleFontSelector
                    label="Module Primary Fallback Font"
                    labelUr="ماڈیول بنیادی فونٹ"
                    value={draft.fontId}
                    fonts={fonts}
                    onChange={(fontId) => updateDraft({ fontId, enabled: true })}
                    testId="module-font-primary"
                  />
                </div>
              </div>

              {/* Size Controls: Title, Subtitle, Body/Description, Button, Small Info, Base */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {(
                  [
                    { key: 'headingSize', label: 'Card Title Size', min: 12, max: 42, fallback: 18 },
                    { key: 'subtitleSize', label: 'Card Subtitle Size', min: 11, max: 32, fallback: 16 },
                    { key: 'bodySize', label: 'Description / Body Size', min: 10, max: 28, fallback: 14 },
                    { key: 'buttonSize', label: 'Button Text Size', min: 10, max: 24, fallback: 13 },
                    { key: 'smallInfoSize', label: 'Small Info Text Size', min: 9, max: 20, fallback: 11 },
                    { key: 'fontSize', label: 'Module Base Font Size', min: 11, max: 30, fallback: 14 },
                  ] as const
                ).map((item) => {
                  const val = draft[item.key];
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                          {item.label}
                        </label>
                        <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                          {val ? `${val}px` : 'Global'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={item.min}
                          max={item.max}
                          step={1}
                          value={val || item.fallback}
                          onChange={(e) =>
                            updateDraft({ [item.key]: Number(e.target.value), enabled: true })
                          }
                          className="flex-1 accent-emerald-600"
                        />
                        {val && (
                          <button
                            type="button"
                            onClick={() => clearDraftKey(item.key)}
                            className="text-[10px] font-black text-slate-500 hover:text-rose-600"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Weight, Style Toggles, Line Height, Letter Spacing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                    Font Weight
                  </label>
                  <select
                    value={draft.fontWeight ? String(draft.fontWeight) : ''}
                    onChange={(e) => {
                      if (!e.target.value) clearDraftKey('fontWeight');
                      else updateDraft({ fontWeight: Number(e.target.value), enabled: true });
                    }}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100"
                  >
                    <option value="">Inherit Global Weight</option>
                    {WEIGHT_OPTIONS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                    Style Toggles
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateDraft({ bold: !draft.bold, enabled: true })}
                      className={`py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 ${
                        draft.bold
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Bold size={13} />
                      <span>Bold</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ italic: !draft.italic, enabled: true })}
                      className={`py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 ${
                        draft.italic
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Italic size={13} />
                      <span>Italic</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ underline: !draft.underline, enabled: true })}
                      className={`py-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 ${
                        draft.underline
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Underline size={13} />
                      <span>Under</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                      Line Height
                    </label>
                    <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                      {typeof draft.lineHeight === 'number' ? draft.lineHeight.toFixed(2) : 'Global'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={1.1}
                      max={3.0}
                      step={0.05}
                      value={draft.lineHeight ?? 1.6}
                      onChange={(e) =>
                        updateDraft({ lineHeight: Number(e.target.value), enabled: true })
                      }
                      className="flex-1 accent-emerald-600"
                    />
                    {typeof draft.lineHeight === 'number' && (
                      <button
                        type="button"
                        onClick={() => clearDraftKey('lineHeight')}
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
                      Letter Spacing
                    </label>
                    <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                      {typeof draft.letterSpacing === 'number' ? `${draft.letterSpacing}px` : 'Global'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={-1.5}
                      max={6}
                      step={0.25}
                      value={draft.letterSpacing ?? 0}
                      onChange={(e) =>
                        updateDraft({ letterSpacing: Number(e.target.value), enabled: true })
                      }
                      className="flex-1 accent-emerald-600"
                    />
                    {typeof draft.letterSpacing === 'number' && (
                      <button
                        type="button"
                        onClick={() => clearDraftKey('letterSpacing')}
                        className="text-[10px] font-black text-slate-500 hover:text-rose-600"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Alignment, Direction & Color */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                    Alignment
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
                      const sel = (draft.textAlign || 'inherit') === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => updateDraft({ textAlign: item.id, enabled: true })}
                          className={`py-2 rounded-lg border text-[10px] font-black flex items-center justify-center ${
                            sel
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {'icon' in item ? <item.icon size={12} /> : item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 block">
                    Direction (RTL / LTR)
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'inherit', label: 'Auto' },
                        { id: 'ltr', label: 'LTR' },
                        { id: 'rtl', label: 'RTL' },
                      ] as const
                    ).map((d) => {
                      const sel = (draft.direction || 'inherit') === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => updateDraft({ direction: d.id, enabled: true })}
                          className={`py-2 rounded-lg border text-[11px] font-black ${
                            sel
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

                <div className="space-y-1">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Palette size={12} className="text-emerald-600" />
                    <span>Text Color</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.textColor || '#0f172a'}
                      onChange={(e) => updateDraft({ textColor: e.target.value, enabled: true })}
                      className="w-10 h-9 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent"
                    />
                    {draft.textColor ? (
                      <button
                        type="button"
                        onClick={() => clearDraftKey('textColor')}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-black text-slate-700 dark:text-slate-200"
                      >
                        Clear
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-500">Default</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Submodule Inheritance Scope (when module has submodules) */}
              {submodules.length > 0 && (
                <div className="rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 p-3 space-y-2">
                  <div className="text-[11px] font-black text-sky-900 dark:text-sky-200">
                    Submodule Application Scope ({submodules.length} submodules under {selectedModule.en})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="subScope"
                        checked={applyScope === 'module_only'}
                        onChange={() => {
                          setApplyScope('module_only');
                          setDirty(true);
                        }}
                        className="accent-emerald-600"
                      />
                      <span>Apply to this module only (keep submodules independent)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="subScope"
                        checked={applyScope === 'with_submodules'}
                        onChange={() => {
                          setApplyScope('with_submodules');
                          setDirty(true);
                        }}
                        className="accent-emerald-600"
                      />
                      <span>Apply to this module AND all {submodules.length} submodules</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Save, Apply Globally & Reset Bar (MODULE 05 & MODULE 06) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  data-testid="reset-selected-card-fonts-btn"
                  onClick={handleResetSingleModule}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>Reset Selected Card Fonts</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="apply-card-fonts-globally-btn"
                    onClick={handleApplyCardSettingsGlobally}
                    className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
                    title="Copy this card's English, Urdu, Pashto & component fonts to Global Typography"
                  >
                    <Layers size={14} />
                    <span>Apply Globally</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveModule}
                    data-testid="module-typography-save-btn"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
                  >
                    <Save size={14} />
                    <span>
                      {dirty
                        ? `Save "${selectedModule.en}" Card Fonts`
                        : `Saved (${selectedModule.en})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Live Preview Before Applying (English + Urdu + Pashto) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h5 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Eye size={14} className="text-emerald-600" />
                  <span>
                    Live Card &amp; Module Preview — {selectedModule.en}{' '}
                    {dirty ? '(Unsaved Draft)' : '(Active)'}
                  </span>
                </h5>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                    draft.enabled
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {draft.enabled ? 'Individual Card Override Active' : 'Inheriting Global Typography'}
                </span>
              </div>

              <div
                dir={
                  draft.direction && draft.direction !== 'inherit'
                    ? draft.direction
                    : lang === 'ur'
                    ? 'rtl'
                    : 'ltr'
                }
                className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div
                    style={{
                      ...previewCommon,
                      fontFamily: previewHeadingStack,
                      fontSize: `${draft.headingSize || (draft.fontSize ? Math.round(draft.fontSize * 1.35) : 18)}px`,
                      lineHeight: draft.lineHeight || 1.35,
                    }}
                    className="text-slate-900 dark:text-white font-bold"
                  >
                    {selectedModule.en} — Card Title
                  </div>
                  <div
                    dir="rtl"
                    lang="ur"
                    style={{
                      ...previewCommon,
                      fontFamily: previewSubtitleStack,
                      fontSize: `${draft.subtitleSize || 16}px`,
                      lineHeight: 1.85,
                      letterSpacing: '0px',
                    }}
                    className="text-emerald-800 dark:text-emerald-300 font-bold"
                  >
                    {selectedModule.ur}
                  </div>
                </div>

                <p
                  style={{
                    ...previewCommon,
                    fontFamily: previewBodyStack,
                    fontSize: `${draft.bodySize || draft.fontSize || 14}px`,
                    lineHeight: draft.lineHeight || 1.65,
                  }}
                  className="text-slate-700 dark:text-slate-200"
                >
                  {selectedModule.description}. Government Primary School Chambai Kohat.
                </p>

                <div
                  dir="rtl"
                  lang="ur"
                  style={{
                    ...previewCommon,
                    fontFamily: previewUrduStack,
                    fontSize: `${Math.max(15, (draft.bodySize || draft.fontSize || 14) + 1)}px`,
                    lineHeight: draft.lineHeight || (pUrdu?.isNastaleeq ? 2.2 : 1.95),
                    letterSpacing: '0px',
                  }}
                  className="text-emerald-900 dark:text-emerald-200 font-bold"
                >
                  گورنمنٹ پرائمری سکول چمبئی کوہاٹ (ای ایم آئی ایس: 16454)
                </div>

                <div
                  dir="rtl"
                  lang="ps"
                  style={{
                    ...previewCommon,
                    fontFamily: previewPashtoStack,
                    fontSize: `${Math.max(14, draft.bodySize || draft.fontSize || 14)}px`,
                    lineHeight: draft.lineHeight || 1.95,
                    letterSpacing: '0px',
                  }}
                  className="text-purple-900 dark:text-purple-200 font-bold"
                >
                  د چمبۍ دولتي لومړنی ښوونځی کوهاټ — پښتو متن
                </div>

                <div
                  dir="rtl"
                  lang="ar"
                  style={{
                    ...previewCommon,
                    fontFamily: previewArabicStack,
                    fontSize: `${Math.max(14, draft.bodySize || draft.fontSize || 14)}px`,
                    lineHeight: draft.lineHeight || 1.9,
                    letterSpacing: '0px',
                  }}
                  className="text-teal-900 dark:text-teal-200 font-bold"
                >
                  المدرسة الابتدائية الحكومية تشمبي كوهات — النص العربي
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <span
                      style={{
                        ...previewCommon,
                        fontFamily: previewButtonStack,
                        fontSize: `${draft.buttonSize || Math.max(11, (draft.fontSize || 14) - 1)}px`,
                      }}
                      className="inline-flex items-center px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold shadow-xs"
                    >
                      Save &amp; Print
                    </span>
                    <span
                      dir="rtl"
                      lang="ur"
                      style={{
                        ...previewCommon,
                        fontFamily: previewUrduStack,
                        fontSize: `${draft.buttonSize || 13}px`,
                        letterSpacing: '0px',
                      }}
                      className="inline-flex items-center px-3.5 py-1 rounded-xl bg-slate-900 text-white font-bold shadow-xs"
                    >
                      ریکارڈ محفوظ کریں
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: `${draft.smallInfoSize || 11}px`,
                    }}
                    className="text-slate-500 dark:text-slate-400 font-bold"
                  >
                    Small Info Badge • EMIS 16454
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirm Reset All Modules Modal */}
      {confirmResetAll && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-rose-500 shadow-2xl space-y-3">
            <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
              Reset All Modules to Application Defaults?
            </h4>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              All custom typography overrides across all {modules.length} modules and submodules will be cleared so every screen inherits your Global Typography settings.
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
                onClick={handleResetAllModules}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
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
