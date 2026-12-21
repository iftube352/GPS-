import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  RotateCcw,
  Search,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { ActiveScreen, AppTypographyState } from '../../types';
import { CustomFontService } from '../../services/customFontService';
import {
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontLoader,
  FontManager,
  FontRegistry,
  GroupedFontFamilyEntry,
  RegisteredFont,
} from '../../services/fontManager';

interface FontManagerModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
}

export const FontManagerModule: React.FC<FontManagerModuleProps> = ({
  lang,
  onBack,
}) => {
  const [allFonts, setAllFonts] = useState<RegisteredFont[]>(() => {
    FontLoader.registerAllProjectFontFaces(FontRegistry.getProjectFonts());
    return CustomFontService.getAllAvailableFonts();
  });
  const [typographyState, setTypographyState] = useState<AppTypographyState>(() =>
    FontManager.getTypographyState()
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [isBold, setIsBold] = useState<boolean>(() =>
    Boolean(FontManager.getTypographyState().global.defaultApp?.bold)
  );
  const [selectedFontId, setSelectedFontId] = useState<string>(
    () => FontManager.getTypographyState().global.defaultApp?.fontId || ''
  );
  const [statusNotice, setStatusNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const refreshFonts = useCallback(() => {
    const refreshed = CustomFontService.getAllAvailableFonts();
    const state = FontManager.getTypographyState();
    setAllFonts(refreshed);
    setTypographyState(state);
    setSelectedFontId(state.global.defaultApp?.fontId || '');
    setIsBold(Boolean(state.global.defaultApp?.bold));
  }, []);

  useEffect(() => {
    FontLoader.registerAllProjectFontFaces(FontRegistry.getProjectFonts());
    void FontRegistry.refreshFromServerIfAvailable(true).then(() => {
      setAllFonts(CustomFontService.getAllAvailableFonts());
    });

    const onUpdate = () => refreshFonts();
    window.addEventListener('gps-custom-fonts-updated', onUpdate);
    window.addEventListener('gps-typography-updated', onUpdate);
    return () => {
      window.removeEventListener('gps-custom-fonts-updated', onUpdate);
      window.removeEventListener('gps-typography-updated', onUpdate);
    };
  }, [refreshFonts]);

  // Build strictly deduplicated font list: each font appears ONCE with a single clean name
  const uniqueFonts = useMemo<GroupedFontFamilyEntry[]>(() => {
    const grouped = FontManager.getGroupedFontFamilies(
      allFonts,
      undefined,
      selectedFontId || undefined
    );
    const seenNames = new Set<string>();
    const result: GroupedFontFamilyEntry[] = [];

    for (const group of grouped) {
      const cleanName = (group.primaryFont.displayName || group.familyName || '')
        .replace(/\s+/g, ' ')
        .trim();
      const nameKey = cleanName.toLowerCase();
      if (!cleanName || seenNames.has(nameKey)) continue;
      seenNames.add(nameKey);
      result.push({
        ...group,
        familyName: cleanName,
      });
    }

    return result.sort((a, b) =>
      a.familyName.localeCompare(b.familyName, undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
  }, [allFonts, selectedFontId]);

  const filteredFonts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return uniqueFonts;
    return uniqueFonts.filter((g) => g.familyName.toLowerCase().includes(q));
  }, [uniqueFonts, searchQuery]);

  // Ensure fonts load cleanly for live preview
  useEffect(() => {
    for (const group of uniqueFonts) {
      const f = group.regularFont || group.primaryFont;
      if (f.source === 'my_fonts_folder') {
        void FontLoader.ensureProjectFontLoaded(f);
      } else {
        void CustomFontService.ensureFontLoaded(f.id);
      }
    }
  }, [uniqueFonts]);

  const activeAppliedFontId = typographyState.global.defaultApp?.fontId || '';

  const activeAppliedGroup = useMemo(() => {
    if (!activeAppliedFontId) return undefined;
    return uniqueFonts.find((g) => g.allVariantIds.includes(activeAppliedFontId));
  }, [uniqueFonts, activeAppliedFontId]);

  const selectedGroup = useMemo(() => {
    if (!selectedFontId) return undefined;
    return uniqueFonts.find((g) => g.allVariantIds.includes(selectedFontId));
  }, [uniqueFonts, selectedFontId]);

  const previewResolution = useMemo(() => {
    const targetId = selectedGroup?.primaryFont.id || selectedFontId;
    if (!targetId) {
      return {
        stack: `${DEFAULT_LOCAL_URDU_STACK}, ${DEFAULT_LOCAL_ENGLISH_STACK}`,
        fontWeight: isBold ? 700 : 400,
      };
    }
    const res = FontManager.resolveEffectiveFontWithBold(
      targetId,
      isBold,
      allFonts,
      `${DEFAULT_LOCAL_URDU_STACK}, ${DEFAULT_LOCAL_ENGLISH_STACK}`
    );
    return {
      stack: res.stack,
      fontWeight: isBold ? 700 : 400,
    };
  }, [selectedGroup, selectedFontId, isBold, allFonts]);

  const applySingleFontToWholeApp = async (
    group: GroupedFontFamilyEntry,
    boldFlag: boolean
  ) => {
    const primary = group.regularFont || group.primaryFont;
    if (primary.source === 'my_fonts_folder') {
      await FontLoader.ensureProjectFontLoaded(primary);
    } else {
      await CustomFontService.ensureFontLoaded(primary.id);
    }
    if (boldFlag && group.boldFont) {
      if (group.boldFont.source === 'my_fonts_folder') {
        await FontLoader.ensureProjectFontLoaded(group.boldFont);
      } else {
        await CustomFontService.ensureFontLoaded(group.boldFont.id);
      }
    }

    // Apply this single font across the entire app (clears any old language/module/doc splits)
    const updated = FontManager.applyFontToAllLocations(primary.id);

    // Sync single Bold style flag consistently if enabled
    const finalState: AppTypographyState = {
      ...updated,
      global: {
        ...updated.global,
        defaultApp: {
          ...updated.global.defaultApp,
          bold: boldFlag,
          fontWeight: boldFlag ? 700 : 400,
        },
        english: {
          ...updated.global.english,
          bold: boldFlag,
          fontWeight: boldFlag ? 700 : 400,
        },
        urdu: {
          ...updated.global.urdu,
          bold: boldFlag,
          fontWeight: boldFlag ? 700 : 400,
        },
        pashto: {
          ...(updated.global.pashto || {}),
          bold: boldFlag,
          fontWeight: boldFlag ? 700 : 400,
        },
        arabic: {
          ...(updated.global.arabic || {}),
          bold: boldFlag,
          fontWeight: boldFlag ? 700 : 400,
        },
      },
    };
    FontManager.saveTypographyState(finalState);
    await CustomFontService.applyFontPreferencesToDocument();
    FontManager.applyGlobalTypographyToDocument(
      finalState,
      CustomFontService.getAllAvailableFonts()
    );

    setTypographyState(finalState);
    setSelectedFontId(primary.id);
    setStatusNotice({
      type: 'success',
      text:
        lang === 'ur'
          ? `"${group.familyName}" پورے ایپ پر لاگو کر دیا گیا ہے۔`
          : `"${group.familyName}" applied to the entire app.`,
    });
  };

  const handleToggleBold = async () => {
    const nextBold = !isBold;
    setIsBold(nextBold);
    if (selectedGroup) {
      await applySingleFontToWholeApp(selectedGroup, nextBold);
    }
  };

  const handleResetToDefault = async () => {
    const resetState = FontManager.resetAllFontSettings();
    await CustomFontService.applyFontPreferencesToDocument();
    FontManager.applyGlobalTypographyToDocument(
      resetState,
      CustomFontService.getAllAvailableFonts()
    );
    setTypographyState(resetState);
    setSelectedFontId('');
    setIsBold(false);
    setStatusNotice({
      type: 'success',
      text:
        lang === 'ur'
          ? 'پورے ایپ کا فونٹ ڈیفالٹ پر بحال کر دیا گیا ہے۔'
          : 'App font reset to system default.',
    });
  };

  const handleUploadFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await CustomFontService.importFontFile(file);
      if (!res.ok || !res.font) {
        throw new Error(
          (lang === 'ur' ? res.messageUr : res.messageEn) ||
            'Unable to upload font file.'
        );
      }
      const refreshed = CustomFontService.getAllAvailableFonts();
      setAllFonts(refreshed);
      const uploaded = refreshed.find((f) => f.id === res.font!.id);
      if (uploaded) {
        await applySingleFontToWholeApp(
          {
            familyKey: uploaded.displayName.toLowerCase(),
            familyName: uploaded.displayName,
            primaryFont: uploaded,
            regularFont: uploaded,
            availableStyles: ['Regular'],
            hasDedicatedBoldFile: false,
            allVariantIds: [uploaded.id],
            supportsEnglish: Boolean(uploaded.supportsEnglish ?? true),
            supportsUrdu: uploaded.supportsUrdu,
            supportsPashto: Boolean(uploaded.supportsPashto ?? uploaded.supportsUrdu),
            supportsArabic: Boolean(uploaded.supportsArabic ?? uploaded.supportsUrdu),
            isNastaleeq: uploaded.isNastaleeq,
          },
          isBold
        );
      }
    } catch (err) {
      setStatusNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload font file.',
      });
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveUploadedFont = async (
    e: React.MouseEvent,
    font: RegisteredFont
  ) => {
    e.stopPropagation();
    const ok = await CustomFontService.removeImportedFont(font.id);
    if (ok) {
      refreshFonts();
      setStatusNotice({
        type: 'success',
        text:
          lang === 'ur'
            ? `"${font.displayName}" حذف کر دیا گیا۔`
            : `Removed "${font.displayName}".`,
      });
    }
  };

  return (
    <div
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
      data-testid="simple-app-font-manager"
    >
      {/* Simple Top Header */}
      <div className="bg-gradient-to-r from-[#046C4E] to-[#057A55] text-white px-4 py-3.5 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Type size={18} className="text-emerald-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'ایپ فونٹ (App Font)' : 'App Font'}
                </h1>
              </div>
              <p className="text-[11px] text-emerald-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'صرف ایک فونٹ منتخب کریں اور پورے ایپ پر لاگو کریں'
                  : 'Select a single font to change the entire app'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={uploadInputRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              onChange={handleUploadFont}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={isUploading}
              className="h-9 px-3 rounded-xl bg-white text-[#046C4E] hover:bg-emerald-50 text-xs font-black flex items-center gap-1.5 transition-all shadow-xs"
            >
              <Upload size={14} />
              <span>
                {isUploading
                  ? lang === 'ur'
                    ? 'شامل ہو رہا ہے...'
                    : 'Uploading...'
                  : lang === 'ur'
                  ? 'فونٹ شامل کریں'
                  : 'Add Font'}
              </span>
            </button>

            <button
              type="button"
              data-testid="font-reset-default-btn"
              onClick={handleResetToDefault}
              className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
              title="Reset to default font"
            >
              <RotateCcw size={14} />
              <span className="hidden sm:inline">
                {lang === 'ur' ? 'ڈیفالٹ' : 'Default'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-3.5 pt-4 space-y-4">
        {statusNotice && (
          <div
            className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
              statusNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{statusNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-[11px] font-black underline shrink-0"
            >
              OK
            </button>
          </div>
        )}

        {/* Current Applied Font & Single Live Preview */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                {lang === 'ur' ? 'موجودہ ایپ فونٹ' : 'Active App Font'}
              </span>
              <h2
                data-testid="active-app-font-name"
                className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate"
              >
                {activeAppliedGroup
                  ? activeAppliedGroup.familyName
                  : lang === 'ur'
                  ? 'ڈیفالٹ سسٹم فونٹ'
                  : 'Default System Font'}
              </h2>
            </div>

            <button
              type="button"
              data-testid="font-bold-toggle-btn"
              aria-pressed={isBold}
              onClick={handleToggleBold}
              className={`h-9 px-3.5 rounded-xl font-black text-xs flex items-center gap-1.5 border transition-all ${
                isBold
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className="font-serif text-sm font-black">B</span>
              <span>{lang === 'ur' ? 'بولڈ' : 'Bold'}</span>
            </button>
          </div>

          {/* Live App Preview Box */}
          <div
            data-testid="font-live-preview-box"
            style={{
              fontFamily: previewResolution.stack,
              fontWeight: previewResolution.fontWeight,
            }}
            className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-center"
          >
            <p
              dir="rtl"
              lang="ur"
              className="text-base sm:text-lg text-slate-900 dark:text-slate-100 leading-[2.0]"
            >
              گورنمنٹ پرائمری سکول چمبئی کوہاٹ
            </p>
            <p
              dir="ltr"
              className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
            >
              Government Primary School Chambai Kohat — 0123456789
            </p>
          </div>
        </div>

        {/* Search & Clean Single-Name Font List */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-3">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                lang === 'ur' ? 'فونٹ تلاش کریں...' : 'Search fonts...'
              }
              data-testid="font-search-input"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div
            data-testid="simple-font-list"
            className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          >
            {/* Default System Option */}
            <button
              type="button"
              onClick={handleResetToDefault}
              className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-2 ${
                !activeAppliedFontId
                  ? 'border-[#046C4E] bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/25'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-emerald-500'
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                  {lang === 'ur' ? 'ڈیفالٹ سسٹم فونٹ' : 'Default System Font'}
                </div>
                <div
                  dir="rtl"
                  className="text-xs text-slate-600 dark:text-slate-300 truncate leading-[1.8]"
                >
                  پاکستان زندہ باد — ABC 123
                </div>
              </div>
              {!activeAppliedFontId && (
                <div className="w-6 h-6 rounded-full bg-[#046C4E] text-white flex items-center justify-center shrink-0">
                  <Check size={14} />
                </div>
              )}
            </button>

            {/* Unique Fonts — Strictly 1 Name Per Card (Zero Duplicates) */}
            {filteredFonts.map((group) => {
              const targetFont = group.regularFont || group.primaryFont;
              const isApplied = group.allVariantIds.includes(activeAppliedFontId);
              const itemStack = `"${targetFont.cssFamily}", ${DEFAULT_LOCAL_URDU_STACK}, ${DEFAULT_LOCAL_ENGLISH_STACK}`;

              return (
                <div
                  key={group.familyKey}
                  role="button"
                  tabIndex={0}
                  data-testid={`simple-font-item-${group.familyKey}`}
                  onClick={() => void applySingleFontToWholeApp(group, isBold)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void applySingleFontToWholeApp(group, isBold);
                    }
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isApplied
                      ? 'border-[#046C4E] bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/25'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    {/* Single Font Name Only */}
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                      {group.familyName}
                    </div>

                    {/* Live Font Sample */}
                    <div
                      style={{
                        fontFamily: itemStack,
                        fontWeight: isBold ? 700 : 400,
                        lineHeight: group.isNastaleeq ? '1.95' : '1.5',
                      }}
                      className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 truncate"
                    >
                      {group.supportsUrdu
                        ? 'پاکستان ہمارا وطن ہے — GPS Chambai'
                        : 'GPS Chambai Kohat — 0123456789'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {targetFont.source === 'user_uploaded' && (
                      <button
                        type="button"
                        onClick={(e) => void handleRemoveUploadedFont(e, targetFont)}
                        className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors"
                        title={lang === 'ur' ? 'حذف کریں' : 'Delete uploaded font'}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}

                    {isApplied && (
                      <div className="w-6 h-6 rounded-full bg-[#046C4E] text-white flex items-center justify-center shrink-0">
                        <Check size={14} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filteredFonts.length === 0 && (
            <p className="text-center text-xs font-bold text-slate-500 py-4">
              {lang === 'ur' ? 'کوئی فونٹ نہیں ملا۔' : 'No matching font found.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
