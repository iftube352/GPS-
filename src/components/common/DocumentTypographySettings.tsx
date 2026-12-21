import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Printer,
  RotateCcw,
  Save,
  Search,
} from 'lucide-react';
import {
  AppTypographyState,
  DocumentFontConfig,
  DocumentFontTypeKey,
  Language,
} from '../../types';
import {
  ALL_DOCUMENT_FONT_TYPES,
  DEFAULT_LOCAL_ARABIC_STACK,
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_PASHTO_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontManager,
  RegisteredFont,
} from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import { ModuleFontSelector } from './ModuleFontSelector';
import { FontStyleToolbar } from './FontStyleToolbar';

export interface DocumentTypographySettingsProps {
  typography: AppTypographyState;
  fonts: RegisteredFont[];
  lang: Language;
  onUpdated: () => void;
  onToast: (msg: string) => void;
}

export const DocumentTypographySettings: React.FC<DocumentTypographySettingsProps> = ({
  typography,
  fonts,
  lang,
  onUpdated,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDocType, setSelectedDocType] = useState<DocumentFontTypeKey>('student_id_card');
  const [draft, setDraft] = useState<DocumentFontConfig>({ enabled: false });
  const [dirty, setDirty] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const selectedDocMeta = useMemo(
    () =>
      ALL_DOCUMENT_FONT_TYPES.find((d) => d.key === selectedDocType) ||
      ALL_DOCUMENT_FONT_TYPES[0],
    [selectedDocType]
  );

  useEffect(() => {
    const saved = typography.documents?.[selectedDocType];
    setDraft(saved ? { ...saved } : { enabled: false });
    setDirty(false);
  }, [selectedDocType, typography.documents]);

  const filteredDocTypes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_DOCUMENT_FONT_TYPES;
    return ALL_DOCUMENT_FONT_TYPES.filter((d) =>
      `${d.en} ${d.ur} ${d.pashto} ${d.description} ${d.key}`.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const customizedCount = useMemo(
    () =>
      ALL_DOCUMENT_FONT_TYPES.filter((d) => {
        const cfg = typography.documents?.[d.key];
        return Boolean(
          cfg &&
            cfg.enabled !== false &&
            (cfg.englishFontId ||
              cfg.urduFontId ||
              cfg.pashtoFontId ||
              cfg.headingSize ||
              cfg.bodySize ||
              cfg.lineHeight)
        );
      }).length,
    [typography.documents]
  );

  const updateDraft = (patch: Partial<DocumentFontConfig>) => {
    (['englishFontId', 'urduFontId', 'pashtoFontId', 'arabicFontId'] as const).forEach((k) => {
      const val = patch[k];
      if (typeof val === 'string' && val) {
        void CustomFontService.ensureFontLoaded(val);
      }
    });
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const clearDraftKey = (key: keyof DocumentFontConfig) => {
    setDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setDirty(true);
  };

  const handleSaveDocFont = () => {
    const saved = FontManager.saveDocumentFontConfig(selectedDocType, {
      ...draft,
      enabled: true,
    });
    FontManager.applyGlobalTypographyToDocument(
      saved,
      fonts,
      CustomFontService.getFontPreferences()
    );
    setDirty(false);
    onUpdated();
    onToast(
      `Saved document fonts for "${selectedDocMeta.en}". Active across Previews, PDF, JPG & A4 Prints.`
    );
  };

  const handleResetDocFont = () => {
    const saved = FontManager.resetDocumentFontConfig(selectedDocType);
    FontManager.applyGlobalTypographyToDocument(
      saved,
      fonts,
      CustomFontService.getFontPreferences()
    );
    setDraft({ enabled: false });
    setDirty(false);
    onUpdated();
    onToast(`Reset "${selectedDocMeta.en}" back to Global Language Fonts.`);
  };

  const handleResetAllDocuments = () => {
    const saved = FontManager.resetAllDocumentFonts();
    FontManager.applyGlobalTypographyToDocument(
      saved,
      fonts,
      CustomFontService.getFontPreferences()
    );
    setDraft({ enabled: false });
    setDirty(false);
    setConfirmResetAll(false);
    onUpdated();
    onToast('All 14 document & printed material font settings reset to defaults.');
  };

  const findFont = (id?: string) => (id ? fonts.find((f) => f.id === id) : undefined);
  const pEn =
    findFont(draft.englishFontId) ||
    findFont(typography.global.english?.fontId) ||
    findFont(typography.global.defaultApp?.fontId);
  const pUr =
    findFont(draft.urduFontId) ||
    findFont(typography.global.urdu?.fontId) ||
    findFont(typography.global.defaultApp?.fontId);
  const pPs =
    findFont(draft.pashtoFontId) ||
    pUr ||
    findFont(typography.global.pashto?.fontId) ||
    findFont(typography.global.urdu?.fontId);
  const pAr =
    findFont(draft.arabicFontId) ||
    findFont(typography.global.arabic?.fontId) ||
    pUr;

  const docBold = Boolean(draft.bold);
  const enResolved = FontManager.resolveFontStackWithBold(pEn, docBold, DEFAULT_LOCAL_ENGLISH_STACK, fonts);
  const urResolved = FontManager.resolveFontStackWithBold(pUr, docBold, DEFAULT_LOCAL_URDU_STACK, fonts);
  const psResolved = FontManager.resolveFontStackWithBold(pPs, docBold, DEFAULT_LOCAL_PASHTO_STACK, fonts);
  const arResolved = FontManager.resolveFontStackWithBold(pAr, docBold, DEFAULT_LOCAL_ARABIC_STACK, fonts);

  const enStack = enResolved.stack;
  const urStack = urResolved.stack;
  const psStack = psResolved.stack;
  const arStack = arResolved.stack;

  return (
    <div className="space-y-4" data-testid="document-typography-settings">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div>
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Printer size={16} className="text-emerald-600" />
            <span>Document &amp; Printed Material Font Customization</span>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
              {customizedCount} / {ALL_DOCUMENT_FONT_TYPES.length} Customized
            </span>
          </h3>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Configure separate English, Urdu (RTL), and Pashto (RTL) fonts for each document type. Applied automatically in on-screen previews, PDF exports, JPG exports, and A4 printouts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetAll(true)}
          className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-black flex items-center gap-1.5"
        >
          <RotateCcw size={13} />
          <span>Reset All Document Fonts</span>
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: 14 Document Types List */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5 shadow-xs">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search document types..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
            />
          </div>

          <div
            className="max-h-[540px] overflow-y-auto space-y-1.5 pr-1"
            data-testid="document-font-type-list"
          >
            {filteredDocTypes.map((doc) => {
              const cfg = typography.documents?.[doc.key];
              const isSelected = selectedDocType === doc.key;
              const isCustom = Boolean(
                cfg &&
                  cfg.enabled !== false &&
                  (cfg.englishFontId || cfg.urduFontId || cfg.pashtoFontId)
              );

              return (
                <button
                  key={doc.key}
                  type="button"
                  onClick={() => setSelectedDocType(doc.key)}
                  data-testid={`doc-font-item-${doc.key}`}
                  className={`w-full text-left rounded-xl border p-2.5 transition-all ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/25'
                      : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {doc.en}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          dir="rtl"
                          lang="ur"
                          className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-urdu truncate"
                        >
                          {doc.ur}
                        </span>
                        <span
                          dir="rtl"
                          lang="ps"
                          className="text-[10px] font-bold text-purple-700 dark:text-purple-400 font-pashto truncate"
                        >
                          • {doc.pashto}
                        </span>
                      </div>
                    </div>
                    {isCustom ? (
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
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Document Font Editor + Tri-Lingual Print Preview */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <FileText size={16} className="text-emerald-600" />
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    {selectedDocMeta.en}
                  </h4>
                  <span
                    dir="rtl"
                    lang="ur"
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 font-urdu"
                  >
                    ({selectedDocMeta.ur})
                  </span>
                  <span
                    dir="rtl"
                    lang="ps"
                    className="text-xs font-bold text-purple-700 dark:text-purple-400 font-pashto"
                  >
                    ({selectedDocMeta.pashto})
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedDocMeta.description}
                </p>
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.enabled !== false && Boolean(draft.enabled)}
                  onChange={(e) => updateDraft({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                  {draft.enabled ? 'Document Override Active' : 'Using Global Language Fonts'}
                </span>
              </label>
            </div>

            {/* 4 Independent Language Font Selectors for this Document Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ModuleFontSelector
                label="Document English Font (LTR)"
                labelUr="دستاویز انگریزی فونٹ"
                value={draft.englishFontId}
                fonts={fonts}
                onChange={(englishFontId) => updateDraft({ englishFontId, enabled: true })}
                testId={`doc-english-font-${selectedDocType}`}
              />
              <ModuleFontSelector
                label="Document Urdu Font (RTL)"
                labelUr="دستاویز اردو فونٹ"
                value={draft.urduFontId}
                fonts={fonts}
                preferUrduFirst
                onChange={(urduFontId) => updateDraft({ urduFontId, enabled: true })}
                testId={`doc-urdu-font-${selectedDocType}`}
              />
              <ModuleFontSelector
                label="Document Pashto Font (RTL)"
                labelUr="دستاویز پشتو فونٹ"
                value={draft.pashtoFontId}
                fonts={fonts}
                preferUrduFirst
                onChange={(pashtoFontId) => updateDraft({ pashtoFontId, enabled: true })}
                testId={`doc-pashto-font-${selectedDocType}`}
              />
              <ModuleFontSelector
                label="Document Arabic Font (RTL)"
                labelUr="دستاویز عربی فونٹ"
                value={draft.arabicFontId}
                fonts={fonts}
                preferUrduFirst
                onChange={(arabicFontId) => updateDraft({ arabicFontId, enabled: true })}
                testId={`doc-arabic-font-${selectedDocType}`}
              />
            </div>

            {/* Bold (B) & Point Size (A− 12 pt A+) Controls for Document */}
            <FontStyleToolbar
              label={`Bold & Base Font Size — ${selectedDocMeta.en}`}
              isBold={Boolean(draft.bold)}
              onToggleBold={(nextBold) => updateDraft({ bold: nextBold, enabled: true })}
              fontSizePt={
                typeof draft.fontSizePt === 'number'
                  ? draft.fontSizePt
                  : typeof draft.bodySize === 'number'
                  ? Math.max(8, Math.min(36, Math.round((draft.bodySize * 72) / 96)))
                  : 12
              }
              hasCustomSize={typeof draft.fontSizePt === 'number' || typeof draft.bodySize === 'number'}
              onChangeFontSizePt={(pt) => {
                const px = Math.round((pt * 96) / 72);
                updateDraft({ fontSizePt: pt, bodySize: px, enabled: true });
              }}
              onResetSize={() => {
                clearDraftKey('fontSizePt');
                clearDraftKey('bodySize');
              }}
              selectedFont={pEn || pUr || pPs || pAr}
              allFonts={fonts}
              testIdPrefix={`doc-style-toolbar-${selectedDocType}`}
            />

            {/* Document Heading Size, Body Size & Line Spacing */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                    Document Heading Size
                  </label>
                  <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                    {draft.headingSize ? `${draft.headingSize}px` : 'Auto'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={13}
                    max={34}
                    step={1}
                    value={draft.headingSize || 18}
                    onChange={(e) =>
                      updateDraft({ headingSize: Number(e.target.value), enabled: true })
                    }
                    className="flex-1 accent-emerald-600"
                  />
                  {draft.headingSize && (
                    <button
                      type="button"
                      onClick={() => clearDraftKey('headingSize')}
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
                    Document Body Text Size
                  </label>
                  <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                    {draft.bodySize ? `${draft.bodySize}px` : 'Auto'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={10}
                    max={24}
                    step={1}
                    value={draft.bodySize || 13}
                    onChange={(e) =>
                      updateDraft({ bodySize: Number(e.target.value), enabled: true })
                    }
                    className="flex-1 accent-emerald-600"
                  />
                  {draft.bodySize && (
                    <button
                      type="button"
                      onClick={() => clearDraftKey('bodySize')}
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
                    Line Spacing
                  </label>
                  <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                    {typeof draft.lineHeight === 'number' ? draft.lineHeight.toFixed(2) : 'Auto'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={1.15}
                    max={2.6}
                    step={0.05}
                    value={draft.lineHeight || 1.95}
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
            </div>

            {/* Save & Reset Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleResetDocFont}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1.5"
              >
                <RotateCcw size={13} />
                <span>Reset {selectedDocMeta.en} Fonts</span>
              </button>

              <button
                type="button"
                data-testid="doc-font-save-btn"
                onClick={handleSaveDocFont}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
              >
                <Save size={14} />
                <span>
                  {dirty
                    ? `Save "${selectedDocMeta.en}" Fonts`
                    : `Saved (${selectedDocMeta.en})`}
                </span>
              </button>
            </div>
          </div>

          {/* Live A4 / Document Print Preview Box */}
          <div
            data-preserve-light="true"
            className="bg-white rounded-2xl border-2 border-slate-300 p-4 space-y-3 shadow-sm text-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Eye size={14} className="text-emerald-700" />
                <span>Live Print &amp; Export Preview — {selectedDocMeta.en}</span>
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                PDF • JPG • A4 Print
              </span>
            </div>

            <div className="space-y-2">
              <div
                dir="ltr"
                lang="en"
                style={{
                  fontFamily: enStack,
                  fontSize: `${draft.headingSize || 17}px`,
                }}
                className="font-bold text-slate-900"
              >
                Government Primary School Chambai Kohat — {selectedDocMeta.en}
              </div>
              <p
                dir="ltr"
                lang="en"
                style={{
                  fontFamily: enStack,
                  fontSize: `${draft.bodySize || 13}px`,
                }}
                className="text-slate-700"
              >
                EMIS Code: 16454 | Elementary &amp; Secondary Education Department, Khyber Pakhtunkhwa.
              </p>
              <div
                dir="rtl"
                lang="ur"
                style={{
                  fontFamily: urStack,
                  fontSize: `${Math.max(15, (draft.bodySize || 13) + 2)}px`,
                  lineHeight: draft.lineHeight || 2.05,
                }}
                className="font-bold text-emerald-900 pt-1"
              >
                گورنمنٹ پرائمری سکول چمبئی کوہاٹ — {selectedDocMeta.ur}
              </div>
              <div
                dir="rtl"
                lang="ps"
                style={{
                  fontFamily: psStack,
                  fontSize: `${draft.fontSizePt ? draft.fontSizePt : Math.max(11, Math.round(((draft.bodySize || 14) * 72) / 96))}pt`,
                  fontWeight: docBold ? psResolved.fontWeight : 400,
                  lineHeight: draft.lineHeight || 1.95,
                }}
                className="text-purple-900"
              >
                د چمبۍ دولتي لومړنی ښوونځی کوهاټ — {selectedDocMeta.pashto}
              </div>
              <div
                dir="rtl"
                lang="ar"
                style={{
                  fontFamily: arStack,
                  fontSize: `${draft.fontSizePt ? draft.fontSizePt : Math.max(11, Math.round(((draft.bodySize || 14) * 72) / 96))}pt`,
                  fontWeight: docBold ? arResolved.fontWeight : 400,
                  lineHeight: draft.lineHeight || 1.9,
                }}
                className="text-teal-900"
              >
                المدرسة الابتدائية الحكومية تشمبي كوهات — {selectedDocMeta.en}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Reset All Document Fonts Modal */}
      {confirmResetAll && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-5 border-2 border-rose-500 shadow-2xl space-y-3">
            <h4 className="text-sm font-black text-rose-700 dark:text-rose-400">
              Reset All Document &amp; Printed Material Fonts?
            </h4>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              All 14 document types (ID Cards, Profiles, Admission Forms, Exam Papers, Result Sheets, Report Cards, Certificates, and Reports) will revert to your Global Language Fonts.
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
                onClick={handleResetAllDocuments}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                Confirm Reset All Documents
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
