import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  FileType,
  FolderOpen,
  HardDrive,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppFontPreferences, FontAssignmentScope, Language } from '../../types';
import {
  CustomFontService,
  detectFontEngineCapabilities,
  FONT_ASSIGNMENT_SCOPES,
  getAcceptAttribute,
  isJameelNooriFontRecord,
} from '../../services/customFontService';
import {
  DEFAULT_LOCAL_ENGLISH_STACK,
  DEFAULT_LOCAL_URDU_STACK,
  FontLoader,
  FontManager,
  FontRegistry,
  RegisteredFont,
} from '../../services/fontManager';
import { FontPreview } from './FontPreview';

interface CustomizeFontUploadPanelProps {
  lang: Language;
  onStatusToast?: (msg: string) => void;
  onFontPreferencesChanged?: (nextPrefs: AppFontPreferences) => void;
}

interface ImportStatusBanner {
  state: 'idle' | 'importing' | 'success' | 'error';
  message: string;
}

type FontLibraryFilter = 'all' | 'urdu' | 'english' | 'my_fonts_folder' | 'user_uploaded';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const CustomizeFontUploadPanel: React.FC<CustomizeFontUploadPanelProps> = ({
  lang,
  onStatusToast,
  onFontPreferencesChanged,
}) => {
  const [fonts, setFonts] = useState<RegisteredFont[]>(() => {
    FontManager.initProjectFonts();
    return CustomFontService.getAllAvailableFonts();
  });
  const [savedPrefs, setSavedPrefs] = useState<AppFontPreferences>(() =>
    CustomFontService.getFontPreferences()
  );
  const [selectedPreviewFontId, setSelectedPreviewFontId] = useState<string>(() => {
    const prefs = CustomFontService.getFontPreferences();
    const firstAssigned =
      prefs.urdu ||
      prefs.appWide ||
      prefs.english ||
      prefs.documentPreview ||
      prefs.certificateReport ||
      prefs.menuAndButton;
    if (firstAssigned) return firstAssigned;
    const all = CustomFontService.getAllAvailableFonts();
    return all[0]?.id || 'default';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryFilter, setLibraryFilter] = useState<FontLibraryFilter>('all');
  const [status, setStatus] = useState<ImportStatusBanner>(() => {
    const projectCount = FontRegistry.getProjectFonts().length;
    return {
      state: 'idle',
      message:
        lang === 'ur'
          ? `My Fonts فولڈر سے ${projectCount} فونٹس خودکار طور پر رجسٹر ہو چکے ہیں۔ کوئی بھی فونٹ منتخب کریں، وہ فوراً لاگو ہو جائے گا۔`
          : `${projectCount} font${projectCount === 1 ? '' : 's'} automatically loaded from your My Fonts folder. Select any font below to apply immediately.`,
    };
  });
  const [pendingDeleteFont, setPendingDeleteFont] = useState<RegisteredFont | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const capabilities = detectFontEngineCapabilities();

  useEffect(() => {
    void CustomFontService.hydrateLoadedFonts();
    const syncState = () => {
      setFonts(CustomFontService.getAllAvailableFonts());
      setSavedPrefs(CustomFontService.getFontPreferences());
    };
    window.addEventListener('gps-custom-fonts-updated', syncState);
    return () => window.removeEventListener('gps-custom-fonts-updated', syncState);
  }, []);

  const projectFontsCount = useMemo(
    () => fonts.filter((f) => f.source === 'my_fonts_folder').length,
    [fonts]
  );
  const uploadedFontsCount = useMemo(
    () => fonts.filter((f) => f.source === 'user_uploaded').length,
    [fonts]
  );
  const urduFonts = useMemo(() => fonts.filter((f) => f.supportsUrdu), [fonts]);
  const nonUrduFonts = useMemo(() => fonts.filter((f) => !f.supportsUrdu), [fonts]);

  const selectedPreviewFont = useMemo(
    () =>
      selectedPreviewFontId !== 'default'
        ? fonts.find((f) => f.id === selectedPreviewFontId) || null
        : null,
    [fonts, selectedPreviewFontId]
  );

  const filteredFonts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fonts.filter((font) => {
      if (libraryFilter === 'urdu' && !font.supportsUrdu) return false;
      if (libraryFilter === 'english' && font.supportsUrdu) return false;
      if (libraryFilter === 'my_fonts_folder' && font.source !== 'my_fonts_folder') return false;
      if (libraryFilter === 'user_uploaded' && font.source !== 'user_uploaded') return false;
      if (!q) return true;
      return (
        font.displayName.toLowerCase().includes(q) ||
        font.originalFileName.toLowerCase().includes(q) ||
        font.relativePath.toLowerCase().includes(q) ||
        font.format.toLowerCase().includes(q)
      );
    });
  }, [fonts, libraryFilter, searchQuery]);

  /** Immediately load, apply, and persist font preferences so changes take effect right away */
  const commitFontPreferences = async (nextPrefs: AppFontPreferences, feedbackLabel?: string) => {
    setIsApplying(true);
    try {
      const persisted = await CustomFontService.saveFontPreferences(nextPrefs);
      setSavedPrefs(persisted);
      onFontPreferencesChanged?.(persisted);
      const assignedCount = Object.values(persisted).filter(Boolean).length;
      const msg =
        feedbackLabel ||
        (assignedCount > 0
          ? lang === 'ur'
            ? `فونٹ فوراً لاگو اور محفوظ ہو گیا (${assignedCount} فعال ترتیبات)۔`
            : `Font applied immediately and saved (${assignedCount} active assignment${assignedCount === 1 ? '' : 's'}).`
          : lang === 'ur'
          ? 'ڈیفالٹ فونٹ لاگو اور محفوظ ہو گیا۔'
          : 'Default font applied and saved.');
      setStatus({ state: 'success', message: msg });
      onStatusToast?.(msg);
    } catch {
      setStatus({
        state: 'error',
        message:
          lang === 'ur'
            ? 'فونٹ لوڈ کرنے میں خرابی پیش آئی۔ براہِ کرم دوسرا فونٹ منتخب کریں۔'
            : 'Could not load the selected font. Please try another font.',
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleScopeSelectImmediate = async (scope: FontAssignmentScope, fontId: string) => {
    setSelectedPreviewFontId(fontId);

    // If selecting a My Fonts asset, verify it actually loads cleanly first
    if (fontId !== 'default') {
      const targetFont = fonts.find((f) => f.id === fontId);
      if (targetFont && targetFont.source === 'my_fonts_folder') {
        setIsApplying(true);
        const loaded = await FontLoader.ensureProjectFontLoaded(targetFont);
        if (!loaded) {
          setFonts(CustomFontService.getAllAvailableFonts());
          setIsApplying(false);
          setStatus({
            state: 'error',
            message: `Font "${targetFont.originalFileName}" could not be loaded by the browser and was skipped.`,
          });
          return;
        }
      }
    }

    const next = { ...savedPrefs };
    if (!fontId || fontId === 'default') {
      delete next[scope];
    } else {
      next[scope] = fontId;
    }

    const scopeInfo = FONT_ASSIGNMENT_SCOPES.find((s) => s.key === scope);
    const chosenFont = fonts.find((f) => f.id === fontId);
    const label =
      fontId === 'default'
        ? `${scopeInfo?.labelEn || scope} reset to Default Font.`
        : `${scopeInfo?.labelEn || scope} set to "${chosenFont?.displayName || fontId}" (${chosenFont?.originalFileName || ''}).`;

    await commitFontPreferences(next, label);
  };

  const handleQuickApplyScope = async (
    scope: 'appWide' | 'urdu' | 'english' | 'all',
    fontId: string
  ) => {
    setSelectedPreviewFontId(fontId);
    if (scope === 'all') {
      const chosenFont = fonts.find((f) => f.id === fontId);
      if (chosenFont?.source === 'my_fonts_folder') {
        const loaded = await FontLoader.ensureProjectFontLoaded(chosenFont);
        if (!loaded) {
          setFonts(CustomFontService.getAllAvailableFonts());
          setStatus({
            state: 'error',
            message: `Font "${chosenFont.originalFileName}" could not be loaded.`,
          });
          return;
        }
      }
      await commitFontPreferences(
        {
          appWide: fontId,
          urdu: fontId,
          english: fontId,
          documentPreview: fontId,
          certificateReport: fontId,
          menuAndButton: fontId,
        },
        `Applied "${chosenFont?.displayName || fontId}" across all application scopes.`
      );
      return;
    }
    await handleScopeSelectImmediate(scope, fontId);
  };

  const handleUploadButtonClick = async () => {
    if (status.state === 'importing') return;

    if (CustomFontService.hasNativeAndroidFontPicker()) {
      setStatus({
        state: 'importing',
        message:
          lang === 'ur'
            ? 'اینڈرائیڈ فائل پکر کھل رہا ہے اور فونٹ کی جانچ جاری ہے...'
            : 'Opening Android document picker and validating font...',
      });
      const result = await CustomFontService.pickFontFromNativeAndroid();
      if (result.ok && result.font) {
        setFonts(CustomFontService.getAllAvailableFonts());
        setSelectedPreviewFontId(result.font.id);
        if (isJameelNooriFontRecord(result.font)) {
          await commitFontPreferences(
            { ...savedPrefs, urdu: result.font.id },
            lang === 'ur' ? result.messageUr : result.messageEn
          );
        } else {
          const msg = lang === 'ur' ? result.messageUr : result.messageEn;
          setStatus({ state: 'success', message: msg });
          onStatusToast?.(msg);
        }
      } else if (result.status === 'cancelled') {
        setStatus({
          state: 'idle',
          message: lang === 'ur' ? result.messageUr : result.messageEn,
        });
      } else {
        setStatus({
          state: 'error',
          message: lang === 'ur' ? result.messageUr : result.messageEn,
        });
      }
      return;
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatus({
      state: 'importing',
      message:
        lang === 'ur'
          ? `"${file.name}" کی توثیق اور امپورٹ جاری ہے...`
          : `Validating and importing "${file.name}"...`,
    });

    const result = await CustomFontService.importFontFile(file);
    if (result.ok && result.font) {
      setFonts(CustomFontService.getAllAvailableFonts());
      setSelectedPreviewFontId(result.font.id);
      if (isJameelNooriFontRecord(result.font)) {
        await commitFontPreferences(
          { ...savedPrefs, urdu: result.font.id },
          lang === 'ur' ? result.messageUr : result.messageEn
        );
      } else {
        const msg = lang === 'ur' ? result.messageUr : result.messageEn;
        setStatus({ state: 'success', message: msg });
        onStatusToast?.(msg);
      }
    } else {
      setStatus({
        state: 'error',
        message: lang === 'ur' ? result.messageUr : result.messageEn,
      });
    }
  };

  const handleRestoreDefaultFonts = async () => {
    setIsApplying(true);
    try {
      const restored = await CustomFontService.restoreDefaultFonts();
      setSavedPrefs(restored);
      setSelectedPreviewFontId('default');
      onFontPreferencesChanged?.(restored);
      const msg =
        lang === 'ur'
          ? 'تمام شعبوں کے لیے ڈیفالٹ فونٹ بحال کر دیا گیا۔'
          : 'Reset all font settings (Application Default, Urdu, English, Preview, Certificates, Menus) back to Default Font.';
      setStatus({ state: 'success', message: msg });
      onStatusToast?.(msg);
    } finally {
      setIsApplying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteFont || pendingDeleteFont.source !== 'user_uploaded') return;
    const removedId = pendingDeleteFont.id;
    const removedName = pendingDeleteFont.displayName;
    const removed = await CustomFontService.removeImportedFont(removedId);
    setPendingDeleteFont(null);
    if (removed) {
      const nextFonts = CustomFontService.getAllAvailableFonts();
      const nextPrefs = CustomFontService.getFontPreferences();
      setFonts(nextFonts);
      setSavedPrefs(nextPrefs);
      onFontPreferencesChanged?.(nextPrefs);
      if (selectedPreviewFontId === removedId) {
        setSelectedPreviewFontId(nextFonts[0]?.id || 'default');
      }
      const msg =
        lang === 'ur'
          ? `"${removedName}" ایپ کی نجی سٹوریج سے ہٹا دیا گیا۔`
          : `Removed "${removedName}" from app-private storage and restored affected scopes to default.`;
      setStatus({ state: 'idle', message: msg });
      onStatusToast?.(msg);
    }
  };

  const getActiveScopesForFont = (fontId: string): string[] => {
    return FONT_ASSIGNMENT_SCOPES.filter((s) => savedPrefs[s.key] === fontId).map((s) =>
      lang === 'ur' ? s.labelUr : s.labelEn
    );
  };

  const renderSelectOptions = (scopeKey: FontAssignmentScope) => {
    if (scopeKey === 'urdu') {
      return (
        <>
          <option value="default">Default Urdu Font (System / Nastaleeq Fallback)</option>
          {urduFonts.length > 0 && (
            <optgroup label={`Urdu / RTL Fonts from My Fonts (${urduFonts.length})`}>
              {urduFonts.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.displayName} — {font.originalFileName}
                </option>
              ))}
            </optgroup>
          )}
          {nonUrduFonts.length > 0 && (
            <optgroup label={`Other Available Fonts (${nonUrduFonts.length})`}>
              {nonUrduFonts.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.displayName} — {font.originalFileName}
                </option>
              ))}
            </optgroup>
          )}
        </>
      );
    }

    return (
      <>
        <option value="default">Default Font (Built-in System Font)</option>
        {nonUrduFonts.length > 0 && (
          <optgroup label={`English & Display Fonts (${nonUrduFonts.length})`}>
            {nonUrduFonts.map((font) => (
              <option key={font.id} value={font.id}>
                {font.displayName} — {font.originalFileName}
              </option>
            ))}
          </optgroup>
        )}
        {urduFonts.length > 0 && (
          <optgroup label={`Urdu & Multilingual Fonts (${urduFonts.length})`}>
            {urduFonts.map((font) => (
              <option key={font.id} value={font.id}>
                {font.displayName} — {font.originalFileName}
              </option>
            ))}
          </optgroup>
        )}
      </>
    );
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept={getAcceptAttribute()}
        className="hidden"
        onChange={handleFileInputChange}
        data-testid="font-file-input"
      />

      {/* 1. HEADER & CONTROLS */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="gps-module-header">
          <div className="space-y-0.5 min-w-0 flex-1">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <FileType size={16} className="text-emerald-700 shrink-0" />
              <span>
                {lang === 'ur'
                  ? 'I. فونٹ مینجر — My Fonts اور کسٹم فونٹس'
                  : 'I. Font Selection & My Fonts Manager'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-600 font-semibold leading-relaxed">
              {lang === 'ur'
                ? 'آپ کے My Fonts فولڈر سے تمام دستیاب فونٹس خودکار طور پر رجسٹر ہو چکے ہیں۔ اردو، انگریزی یا پوری ایپ کے لیے کوئی بھی فونٹ منتخب کریں اور فوراً تبدیلی دیکھیں۔'
                : 'All valid fonts from your project My Fonts folder are automatically registered and ready. Select any font for Urdu, English, or the entire app to apply immediately.'}
            </p>
          </div>

          <div className="gps-btn-toolbar">
            <button
              type="button"
              onClick={handleUploadButtonClick}
              disabled={status.state === 'importing'}
              data-testid="upload-font-button"
              className="gps-btn bg-emerald-700 hover:bg-emerald-600 text-white shadow-sm"
            >
              {status.state === 'importing' ? (
                <Loader2 size={16} className="animate-spin shrink-0" />
              ) : (
                <Upload size={16} className="shrink-0" />
              )}
              <span>
                {lang === 'ur'
                  ? 'مزید فونٹ اپلوڈ کریں'
                  : 'Upload From Phone Storage'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRestoreDefaultFonts}
              disabled={isApplying}
              data-testid="restore-default-font-button"
              className="gps-btn bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800"
            >
              <RotateCcw size={16} className="shrink-0" />
              <span>{lang === 'ur' ? 'ڈیفالٹ بحال کریں' : 'Reset to Default'}</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-600 pt-1 border-t border-slate-100">
          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
            <FolderOpen size={12} />
            My Fonts Folder: {projectFontsCount} fonts
          </span>
          <span aria-hidden="true">·</span>
          <span>Urdu / RTL Ready: {urduFonts.length}</span>
          <span aria-hidden="true">·</span>
          <span>
            Formats: <strong className="text-slate-900">.ttf</strong> ·{' '}
            <strong className="text-slate-900">.otf</strong>
            {capabilities.woff && (
              <>
                {' '}
                · <strong className="text-slate-900">.woff</strong>
              </>
            )}
            {capabilities.woff2 && (
              <>
                {' '}
                · <strong className="text-slate-900">.woff2</strong>
              </>
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <HardDrive size={12} />
            100% Local Offline Fonts
          </span>
        </div>

        {/* Status Banner */}
        <div
          role={status.state === 'error' ? 'alert' : 'status'}
          data-testid="font-import-status"
          data-status={status.state}
          className={`rounded-xl px-3 py-2.5 border text-xs font-bold flex items-start gap-2 ${
            status.state === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : status.state === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : status.state === 'importing'
              ? 'bg-blue-50 border-blue-200 text-blue-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {status.state === 'success' ? (
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
          ) : status.state === 'error' ? (
            <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
          ) : status.state === 'importing' || isApplying ? (
            <Loader2 size={15} className="text-blue-600 animate-spin shrink-0 mt-0.5" />
          ) : (
            <FileType size={15} className="text-slate-500 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-black uppercase tracking-wider opacity-75 block">
              {status.state === 'success'
                ? 'Active & Saved'
                : status.state === 'error'
                ? 'Font Error'
                : status.state === 'importing' || isApplying
                ? 'Loading Font...'
                : 'Ready'}
            </span>
            <p className="leading-snug mt-0.5">{status.message}</p>
          </div>
        </div>
      </div>

      {/* 2. FONT SELECTION DROPDOWNS (IMMEDIATE APPLICATION FOR URDU, ENGLISH, DEFAULT + SCOPES) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black text-slate-900">
              {lang === 'ur'
                ? 'فونٹ منتخب کریں (فوری طور پر لاگو ہوتا ہے)'
                : 'Active Font Selection (Applies Immediately)'}
            </h4>
            <p className="text-[11px] text-slate-500 font-semibold">
              {lang === 'ur'
                ? 'اردو فونٹ، انگریزی فونٹ، اور ایپلی کیشن ڈیفالٹ فونٹ الگ الگ منتخب کریں۔ تمام ترتیبات خودکار طور پر محفوظ رہتی ہیں۔'
                : 'Choose separate fonts for Urdu (RTL), English (LTR), and Application Default. Selections apply instantly and persist across reloads.'}
            </p>
          </div>
          {isApplying && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700">
              <Loader2 size={14} className="animate-spin" />
              Applying...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {FONT_ASSIGNMENT_SCOPES.map((scope) => {
            const currentVal = savedPrefs[scope.key] || 'default';
            const activeFontObj =
              currentVal !== 'default' ? fonts.find((f) => f.id === currentVal) : null;
            const isPrimaryScope =
              scope.key === 'appWide' || scope.key === 'urdu' || scope.key === 'english';
            return (
              <div
                key={scope.key}
                className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                  activeFontObj
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : isPrimaryScope
                    ? 'border-indigo-200 bg-slate-50/80'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor={`font-scope-${scope.key}`}
                    className="text-[11px] font-black text-slate-900"
                  >
                    {lang === 'ur' ? scope.labelUr : scope.labelEn}
                  </label>
                  {activeFontObj ? (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-emerald-700">
                      <Check size={10} />
                      Active
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold text-slate-400">Default</span>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 leading-snug">{scope.descEn}</p>
                <select
                  id={`font-scope-${scope.key}`}
                  data-testid={`font-scope-select-${scope.key}`}
                  value={currentVal}
                  disabled={isApplying}
                  onChange={(e) => {
                    void handleScopeSelectImmediate(scope.key, e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                >
                  {renderSelectOptions(scope.key)}
                </select>
                {activeFontObj && (
                  <div className="text-[10px] font-semibold text-slate-600 truncate">
                    File: <span className="text-slate-800">{activeFontObj.originalFileName}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. LIVE FONT PREVIEW (English LTR & Urdu RTL) */}
      <FontPreview
        lang={lang}
        font={selectedPreviewFont}
        onApplyAsDefault={(f) => {
          void handleQuickApplyScope('appWide', f.id);
        }}
        onApplyAsUrdu={(f) => {
          void handleQuickApplyScope('urdu', f.id);
        }}
        onApplyAsEnglish={(f) => {
          void handleQuickApplyScope('english', f.id);
        }}
      />

      {/* 4. ALL AVAILABLE FONTS BROWSER (My Fonts Folder + Uploaded Fonts with Live Specimen Cards) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-black text-slate-900">
              {lang === 'ur'
                ? `دستیاب فونٹس لائبریری (${filteredFonts.length} / ${fonts.length})`
                : `Available Fonts Library (${filteredFonts.length} of ${fonts.length})`}
            </h4>
            <p className="text-[10px] font-semibold text-slate-500">
              {projectFontsCount} from My Fonts folder · {uploadedFontsCount} uploaded from device
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ur' ? 'فونٹ تلاش کریں...' : 'Search font name or filename...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${fonts.length})` },
              { id: 'urdu', label: `Urdu / RTL (${urduFonts.length})` },
              { id: 'english', label: `English / Display (${nonUrduFonts.length})` },
              { id: 'my_fonts_folder', label: `My Fonts Folder (${projectFontsCount})` },
              ...(uploadedFontsCount > 0
                ? [{ id: 'user_uploaded' as const, label: `Uploaded (${uploadedFontsCount})` }]
                : []),
            ] as { id: FontLibraryFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setLibraryFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${
                libraryFilter === tab.id
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Built-in Default Font Card */}
        <div
          className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 transition-colors ${
            selectedPreviewFontId === 'default'
              ? 'border-indigo-500 bg-indigo-50/40'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <button
            type="button"
            onClick={() => setSelectedPreviewFontId('default')}
            className="text-left flex-1 min-w-0 cursor-pointer"
          >
            <div className="text-xs font-black text-slate-900">
              Default Font (Built-in Local System Typography)
            </div>
            <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
              Factory default · Clean English LTR &amp; Urdu RTL fallback
            </div>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedPreviewFontId('default')}
              className="gps-btn gps-btn-sm bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              Preview
            </button>
            <button
              type="button"
              onClick={handleRestoreDefaultFonts}
              className="gps-btn gps-btn-sm bg-slate-800 hover:bg-slate-700 text-white"
            >
              Use Default
            </button>
          </div>
        </div>

        {filteredFonts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center space-y-1.5">
            <FileType size={22} className="mx-auto text-slate-400" />
            <p className="text-xs font-bold text-slate-700">
              {searchQuery
                ? `No fonts matched "${searchQuery}".`
                : 'No fonts found in this category.'}
            </p>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1"
            data-testid="imported-fonts-list"
          >
            {filteredFonts.map((font) => {
              const isSelected = selectedPreviewFontId === font.id;
              const activeScopes = getActiveScopesForFont(font.id);
              const isActive = activeScopes.length > 0;

              return (
                <div
                  key={font.id}
                  data-testid={`imported-font-item-${font.id}`}
                  className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                    isActive
                      ? 'border-emerald-500 bg-emerald-50/35'
                      : isSelected
                      ? 'border-indigo-500 bg-indigo-50/35'
                      : 'border-slate-200 bg-slate-50/75'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPreviewFontId(font.id)}
                    className="text-left min-w-0 space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{font.displayName}</span>
                          {font.supportsUrdu && (
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-black text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded">
                              <Sparkles size={10} />
                              {font.isNastaleeq ? 'Urdu Nastaleeq' : 'Urdu / RTL'}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="truncate max-w-[210px]" title={font.relativePath}>
                            {font.originalFileName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>.{font.format.toUpperCase()}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatFileSize(font.sizeBytes)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600">
                            {font.source === 'my_fonts_folder' ? 'My Fonts' : 'Uploaded'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Live Inline Preview Rendered Directly in This Font */}
                    <div className="rounded-lg bg-white border border-slate-200/90 px-2.5 py-1.5 overflow-hidden">
                      {font.supportsUrdu ? (
                        <div
                          dir="rtl"
                          lang="ur"
                          className="text-sm text-slate-900 text-right truncate"
                          style={{
                            fontFamily: `"${font.cssFamily}", ${DEFAULT_LOCAL_URDU_STACK}`,
                            direction: 'rtl',
                            lineHeight: font.isNastaleeq ? 2.15 : 1.85,
                            letterSpacing: '0px',
                            fontFeatureSettings: '"kern" 1, "liga" 1, "clig" 1, "calt" 1',
                            fontVariantLigatures: 'common-ligatures contextual',
                          }}
                        >
                          گورنمنٹ پرائمری اسکول چمبئی کوہاٹ — ۱۲۳۴۵
                        </div>
                      ) : (
                        <div
                          dir="ltr"
                          className="text-sm text-slate-900 text-left truncate leading-snug"
                          style={{
                            fontFamily: `"${font.cssFamily}", ${DEFAULT_LOCAL_ENGLISH_STACK}`,
                            direction: 'ltr',
                          }}
                        >
                          GPS Chambai Kohat — Aa Bb Cc 12345
                        </div>
                      )}
                    </div>

                    {isActive && (
                      <div className="text-[10px] font-extrabold text-emerald-700 flex items-center gap-1">
                        <Check size={11} />
                        Active in: {activeScopes.join(', ')}
                      </div>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => void handleQuickApplyScope('appWide', font.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition-colors cursor-pointer ${
                        savedPrefs.appWide === font.id
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-emerald-50 hover:border-emerald-400'
                      }`}
                    >
                      {savedPrefs.appWide === font.id ? 'App Default ✓' : 'Set App'}
                    </button>

                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => void handleQuickApplyScope('english', font.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition-colors cursor-pointer ${
                        savedPrefs.english === font.id
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-blue-50 hover:border-blue-400'
                      }`}
                    >
                      {savedPrefs.english === font.id ? 'English ✓' : 'Set English'}
                    </button>

                    <button
                      type="button"
                      disabled={isApplying}
                      onClick={() => void handleQuickApplyScope('urdu', font.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition-colors cursor-pointer ${
                        savedPrefs.urdu === font.id
                          ? 'bg-indigo-700 text-white border-indigo-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-indigo-50 hover:border-indigo-400'
                      }`}
                    >
                      {savedPrefs.urdu === font.id ? 'Urdu ✓' : 'Set Urdu'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPreviewFontId(font.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold border transition-colors cursor-pointer ml-auto ${
                        isSelected
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {isSelected ? 'Previewing' : 'Preview'}
                    </button>

                    {font.source === 'user_uploaded' && (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteFont(font)}
                        data-testid={`remove-font-btn-${font.id}`}
                        className="px-2 py-1 rounded-lg text-[10px] font-extrabold border bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={11} />
                        <span>{lang === 'ur' ? 'ہٹائیں' : 'Remove'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Dialog for User-Uploaded Font Removal (never modifies My Fonts folder) */}
      {pendingDeleteFont && (
        <div
          className="fixed inset-0 z-70 bg-slate-950/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-remove-font-title"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-rose-200 shadow-2xl space-y-4">
            <div className="flex items-center gap-2.5 text-rose-700">
              <AlertTriangle size={20} className="shrink-0" />
              <h4 id="confirm-remove-font-title" className="text-sm font-black">
                {lang === 'ur' ? 'فونٹ ہٹانے کی تصدیق' : 'Remove Uploaded Font?'}
              </h4>
            </div>
            <p className="text-xs text-slate-600 font-semibold leading-relaxed">
              {lang === 'ur'
                ? `کیا آپ واقعی "${pendingDeleteFont.displayName}" کو ایپ کی نجی سٹوریج سے ہٹانا چاہتے ہیں؟`
                : `Are you sure you want to remove "${pendingDeleteFont.displayName}" (${pendingDeleteFont.originalFileName}) from app-private storage? Any scopes assigned to this font will restore to Default Font.`}
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setPendingDeleteFont(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                {lang === 'ur' ? 'منسوخ کریں' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                data-testid="confirm-remove-font-btn"
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white"
              >
                {lang === 'ur' ? 'جی ہاں، ہٹائیں' : 'Yes, Remove Font'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Named alias matching FontSettings architectural naming without creating a duplicate component
export const FontSettings = CustomizeFontUploadPanel;
