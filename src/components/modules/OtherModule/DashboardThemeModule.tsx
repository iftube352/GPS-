import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Palette,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppCustomizationSettings,
  DashboardCardFinishId,
  DashboardDesignStyleId,
  DashboardWallpaperConfig,
} from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  CARD_VISUAL_FINISHES,
  DASHBOARD_DESIGN_THEMES,
  DASHBOARD_WALLPAPER_PRESETS,
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  getCardFinishSpec,
  normalizeDashboardDesignStyleId,
  resolveDashboardDesignTheme,
  resolveTemplateCardFilter,
} from '../../../data/dashboardWallpaperPresets';
import {
  compressFileToDataUrl,
  pickImageFromAndroidOrWeb,
} from '../../../utils/androidPhotoPicker';
import { DashboardSection } from '../DashboardModule';

interface DashboardThemeModuleProps {
  lang: 'en' | 'ur';
  onBack?: () => void;
  embedded?: boolean;
  onStatusNotice?: (msg: string) => void;
}

const DASHBOARD_SOLID_COLOR_SWATCHES = [
  { name: 'Emerald', hex: '#046C4E' },
  { name: 'Midnight', hex: '#0F172A' },
  { name: 'Royal Blue', hex: '#1E3A8A' },
  { name: 'Deep Teal', hex: '#115E59' },
  { name: 'Soft Mint', hex: '#ECFDF5' },
  { name: 'Clean Slate', hex: '#F1F5F9' },
  { name: 'Warm Sand', hex: '#FEF3C7' },
  { name: 'Royal Plum', hex: '#581C87' },
];

export const DashboardThemeModule: React.FC<DashboardThemeModuleProps> = ({
  lang,
  onBack,
  embedded = false,
  onStatusNotice,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [localNotice, setLocalNotice] = useState('');
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fileManagerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const notify = (msg: string) => {
    if (onStatusNotice) {
      onStatusNotice(msg);
    } else {
      setLocalNotice(msg);
    }
  };

  const wpConfig: DashboardWallpaperConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };
  const activeStyleId: DashboardDesignStyleId = normalizeDashboardDesignStyleId(
    wpConfig.designStyleId
  );
  const activeDesignTheme = resolveDashboardDesignTheme(activeStyleId);
  const customImageUrl =
    wpConfig.url || customization.dashboardWallpaperUrl || '';
  const cardGlassOpacity = wpConfig.cardGlassOpacity ?? 36;
  const activeSolidColor =
    wpConfig.bgColor && wpConfig.bgColor.trim() ? wpConfig.bgColor : '#046C4E';

  /**
   * Updates ONLY Dashboard background & template settings.
   * Deliberately sets applyBackgroundEverywhere = false when changing the Dashboard
   * background so it NEVER overwrites the independent Home Screen background.
   */
  const saveDashboardConfig = (
    patch: Partial<DashboardWallpaperConfig>,
    notice?: string,
    detachFromGlobal = true
  ) => {
    const current = StorageService.getCustomization();
    const prevWp: DashboardWallpaperConfig = {
      ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
      ...(current.dashboardWallpaperConfig || {}),
    };
    const nextWp: DashboardWallpaperConfig = {
      ...prevWp,
      ...patch,
      ...(detachFromGlobal ? { applyBackgroundEverywhere: false } : {}),
    };
    const nextUrl =
      patch.url !== undefined
        ? patch.url
        : prevWp.url || current.dashboardWallpaperUrl || '';

    const updated: AppCustomizationSettings = {
      ...current,
      dashboardWallpaperUrl: nextUrl,
      // Explicitly preserve current.homeWallpaperUrl, current.wallpaperConfig, and current.homeBgColor untouched
      dashboardWallpaperConfig: {
        ...nextWp,
        url: nextUrl,
      },
    };
    StorageService.saveCustomization(updated);
    setCustomization(updated);
    if (notice) notify(notice);
  };

  const handleSelectDesignStyle = (themeId: DashboardDesignStyleId) => {
    const theme = resolveDashboardDesignTheme(themeId);
    const nextFilters = {
      ...(wpConfig.dashboardTemplateFilters || {}),
      [themeId]: 'none' as const,
    };
    saveDashboardConfig(
      {
        designStyleId: themeId,
        dashboardCardDesign: 'none',
        dashboardTemplateFilters: nextFilters,
        presetId: customImageUrl
          ? wpConfig.presetId
          : wpConfig.presetId === 'solid'
          ? 'solid'
          : 'theme_default',
      },
      lang === 'ur'
        ? `ڈیش بورڈ ٹیمپلیٹ "${theme.nameUr}" فعال کر دیا گیا۔`
        : `Dashboard template switched to "${theme.nameEn}".`,
      false
    );
  };

  const handleSelectTemplateFilter = (
    themeId: DashboardDesignStyleId,
    finishId: DashboardCardFinishId
  ) => {
    const currentFilter = resolveTemplateCardFilter(wpConfig, themeId);
    const isSameTemplate = activeStyleId === themeId;
    const nextFilter: DashboardCardFinishId | 'none' =
      isSameTemplate && currentFilter === finishId ? 'none' : finishId;
    const finishSpec = getCardFinishSpec(finishId);
    const theme = resolveDashboardDesignTheme(themeId);
    const nextFilters = {
      ...(wpConfig.dashboardTemplateFilters || {}),
      [themeId]: nextFilter,
    };
    saveDashboardConfig(
      {
        designStyleId: themeId,
        dashboardCardDesign: nextFilter,
        dashboardTemplateFilters: nextFilters,
      },
      nextFilter === 'none'
        ? lang === 'ur'
          ? `"${theme.nameUr}" اصل اسٹائل پر بحال کر دیا گیا۔`
          : `Restored "${theme.nameEn}" to original reference design.`
        : lang === 'ur'
        ? `"${finishSpec.nameEn}" فلٹر ڈیش بورڈ کارڈز پر لاگو کر دیا گیا۔`
        : `Applied "${finishSpec.nameEn}" filter to Dashboard #${theme.order}.`,
      false
    );
  };

  const handleUploadFromGallery = async () => {
    const picked = await pickImageFromAndroidOrWeb({
      maxWidth: 1200,
      maxHeight: 1200,
      quality: 0.84,
      fallbackInputRef: galleryInputRef,
    });
    if (!picked) return;
    saveDashboardConfig(
      { url: picked.dataUrl, presetId: 'custom' },
      lang === 'ur'
        ? 'ڈیش بورڈ کا الگ بیک گراؤنڈ گیلری سے اپ لوڈ کر دیا گیا (ہوم اسکرین تبدیل نہیں ہوئی)۔'
        : 'Dashboard background uploaded from gallery (Home Screen unchanged).'
    );
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await compressFileToDataUrl(file, 1200, 1200, 0.84);
      saveDashboardConfig(
        { url: res.dataUrl, presetId: 'custom' },
        lang === 'ur'
          ? 'ڈیش بورڈ کا الگ بیک گراؤنڈ محفوظ کر دیا گیا۔'
          : 'Dashboard background updated (Home Screen unchanged).'
      );
    } catch {
      notify(
        lang === 'ur'
          ? 'تصویر لوڈ کرنے میں مسئلہ پیش آیا۔'
          : 'Unable to load the selected image.'
      );
    }
  };

  const handleResetDashboard = () => {
    saveDashboardConfig(
      {
        designStyleId: 'design_01',
        dashboardCardDesign: 'none',
        dashboardTemplateFilters: {},
        presetId: 'theme_default',
        bgColor: '',
        url: '',
        blur: 0,
        brightness: 100,
        opacity: 100,
        fit: 'cover',
        overlayOpacity: 4,
        cardGlassOpacity: 36,
      },
      lang === 'ur'
        ? 'ڈیش بورڈ تھیم اور بیک گراؤنڈ ڈیفالٹ پر بحال کر دیے گئے۔'
        : 'Dashboard templates and background reset to default.'
    );
  };

  const cardSurfaceClass =
    'bg-white/90 dark:bg-slate-900/90 backdrop-blur-md rounded-3xl border border-slate-200/85 dark:border-slate-800 shadow-sm p-4 space-y-3';

  const body = (
    <div className={embedded ? 'space-y-4' : 'max-w-2xl mx-auto px-3.5 pt-4 space-y-4'}>
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={fileManagerInputRef}
        type="file"
        accept="*/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {!embedded && localNotice && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50/95 dark:bg-emerald-950/85 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <Check size={15} className="text-emerald-600 shrink-0" />
            <span className="truncate">{localNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setLocalNotice('')}
            className="text-[11px] font-black underline shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Independent Dashboard Background Changer */}
      <div
        className={cardSurfaceClass}
        data-testid="dashboard-background-changer"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ImageIcon size={16} className="text-purple-600 shrink-0" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                {lang === 'ur'
                  ? 'ڈیش بورڈ کا الگ بیک گراؤنڈ (Dashboard Background)'
                  : 'Independent Dashboard Background'}
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'ur'
                ? 'یہ تبدیلی صرف ڈیش بورڈ پر لاگو ہوگی، ہوم اسکرین کا بیک گراؤنڈ الگ رہے گا۔'
                : 'Changes apply ONLY to the Dashboard. Your Home Screen background remains separate.'}
            </p>
          </div>

          <button
            type="button"
            data-testid="dashboard-bg-default-btn"
            onClick={() =>
              saveDashboardConfig(
                { url: '', presetId: 'theme_default', bgColor: '' },
                lang === 'ur'
                  ? 'ڈیش بورڈ کا اصل ڈیزائن بیک گراؤنڈ فعال کر دیا گیا۔'
                  : 'Dashboard restored to active theme default scene.'
              )
            }
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all shrink-0 ${
              !customImageUrl &&
              (wpConfig.presetId || 'theme_default') === 'theme_default'
                ? 'bg-purple-600 text-white border-purple-600'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            {lang === 'ur' ? 'اصل سین' : 'Default Scene'}
          </button>
        </div>

        {/* Upload Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="upload-dashboard-wallpaper-btn"
            onClick={() => void handleUploadFromGallery()}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#9333EA] to-[#6D28D9] hover:brightness-105 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
          >
            <Upload size={16} />
            <span>
              {lang === 'ur'
                ? 'گیلری سے تصویر لگائیں'
                : 'Choose from Phone Gallery'}
            </span>
          </button>

          <button
            type="button"
            data-testid="storage-dashboard-wallpaper-btn"
            onClick={() => fileManagerInputRef.current?.click()}
            className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
          >
            <FolderOpen size={16} />
            <span>
              {lang === 'ur'
                ? 'فون فائلز سے منتخب کریں'
                : 'Browse Phone Files'}
            </span>
          </button>
        </div>

        {customImageUrl && (
          <button
            type="button"
            data-testid="remove-dashboard-wallpaper-btn"
            onClick={() =>
              saveDashboardConfig(
                { url: '', presetId: 'theme_default' },
                lang === 'ur'
                  ? 'ڈیش بورڈ کی اپ لوڈ شدہ تصویر ہٹا دی گئی۔'
                  : 'Dashboard photo removed; restored default scene.'
              )
            }
            className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center justify-center gap-2"
          >
            <Trash2 size={14} />
            <span>
              {lang === 'ur'
                ? 'ڈیش بورڈ تصویر ہٹائیں'
                : 'Remove Uploaded Photo'}
            </span>
          </button>
        )}

        {/* Solid Color Picker + Quick Swatches */}
        <div className="pt-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Palette size={13} className="text-purple-600" />
              {lang === 'ur'
                ? 'سادہ رنگ منتخب کریں (Solid Color)'
                : 'Dashboard Solid Color'}
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="color"
                data-testid="dashboard-bg-color-picker"
                value={activeSolidColor}
                onChange={(e) =>
                  saveDashboardConfig(
                    {
                      presetId: 'solid',
                      bgColor: e.target.value,
                      url: '',
                    },
                    lang === 'ur'
                      ? 'ڈیش بورڈ کا رنگ تبدیل کر دیا گیا۔'
                      : `Dashboard color set to ${e.target.value}.`
                  )
                }
                className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent"
              />
              <span className="uppercase tabular-nums">{activeSolidColor}</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            {DASHBOARD_SOLID_COLOR_SWATCHES.map((sw) => {
              const active =
                !customImageUrl &&
                wpConfig.presetId === 'solid' &&
                (wpConfig.bgColor || '').toLowerCase() === sw.hex.toLowerCase();
              return (
                <button
                  key={sw.hex}
                  type="button"
                  data-testid={`dashboard-solid-swatch-${sw.hex.replace('#', '')}`}
                  onClick={() =>
                    saveDashboardConfig(
                      { presetId: 'solid', bgColor: sw.hex, url: '' },
                      lang === 'ur'
                        ? `ڈیش بورڈ کا رنگ "${sw.name}" سیٹ کر دیا گیا۔`
                        : `Dashboard color set to ${sw.name}.`
                    )
                  }
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                    active
                      ? 'border-purple-600 ring-2 ring-purple-500/40 bg-purple-50 dark:bg-purple-950/40'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-md border border-black/15 shrink-0"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Built-in Gradient Presets */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
          {DASHBOARD_WALLPAPER_PRESETS.map((preset) => {
            const isActive =
              !customImageUrl &&
              (wpConfig.presetId || 'theme_default') === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`dashboard-wallpaper-preset-${preset.id}`}
                onClick={() =>
                  saveDashboardConfig(
                    { url: '', presetId: preset.id, bgColor: '' },
                    lang === 'ur'
                      ? `ڈیش بورڈ وال پیپر "${preset.nameUr}" سیٹ کر دیا گیا۔`
                      : `Dashboard wallpaper set to "${preset.nameEn}".`
                  )
                }
                className={`group rounded-2xl border p-2 text-left transition-all ${
                  isActive
                    ? 'border-purple-600 ring-2 ring-purple-500/40 bg-purple-50/40 dark:bg-purple-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:border-purple-400'
                }`}
              >
                <div
                  className="h-11 w-full rounded-xl mb-1.5 relative overflow-hidden border border-white/60 shadow-inner"
                  style={{ background: preset.cssBackground }}
                >
                  {isActive && (
                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs">
                      <Check size={12} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-black text-slate-800 dark:text-slate-100 truncate">
                  {lang === 'ur' ? preset.nameUr : preset.nameEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Fine-Tuning Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div>
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>{lang === 'ur' ? 'کارڈ گلاس شفافیت' : 'Card Glass Opacity'}</span>
              <span className="tabular-nums text-purple-600">{cardGlassOpacity}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={75}
              value={cardGlassOpacity}
              onChange={(e) =>
                saveDashboardConfig({ cardGlassOpacity: Number(e.target.value) }, undefined, false)
              }
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>{lang === 'ur' ? 'وال پیپر دھندلاہٹ (Blur)' : 'Blur'}</span>
              <span className="tabular-nums text-purple-600">{wpConfig.blur ?? 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              value={wpConfig.blur ?? 0}
              onChange={(e) =>
                saveDashboardConfig({ blur: Number(e.target.value) })
              }
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>{lang === 'ur' ? 'چمک (Brightness)' : 'Brightness'}</span>
              <span className="tabular-nums text-purple-600">{wpConfig.brightness ?? 100}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={140}
              value={wpConfig.brightness ?? 100}
              onChange={(e) =>
                saveDashboardConfig({ brightness: Number(e.target.value) })
              }
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>{lang === 'ur' ? 'ڈارک شیڈ (Overlay)' : 'Dark Tint Overlay'}</span>
              <span className="tabular-nums text-purple-600">{wpConfig.overlayOpacity ?? 4}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={70}
              value={wpConfig.overlayOpacity ?? 4}
              onChange={(e) =>
                saveDashboardConfig({ overlayOpacity: Number(e.target.value) })
              }
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-bold mb-1">
              <span>{lang === 'ur' ? 'وال پیپر اوپیسٹی' : 'Wallpaper Opacity'}</span>
              <span className="tabular-nums text-purple-600">{wpConfig.opacity ?? 100}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={wpConfig.opacity ?? 100}
              onChange={(e) =>
                saveDashboardConfig({ opacity: Number(e.target.value) })
              }
              className="w-full accent-purple-600"
            />
          </div>

          <div>
            <span className="block text-[11px] font-bold mb-1">
              {lang === 'ur' ? 'تصویر فٹنگ (Fit)' : 'Wallpaper Fit'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['cover', 'contain'] as const).map((fitOpt) => (
                <button
                  key={fitOpt}
                  type="button"
                  onClick={() => saveDashboardConfig({ fit: fitOpt })}
                  className={`py-1.5 rounded-xl text-xs font-black border capitalize ${
                    (wpConfig.fit || 'cover') === fitOpt
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {fitOpt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Preview of Dashboard */}
      <div className={cardSurfaceClass}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {lang === 'ur' ? 'لائیو ڈیش بورڈ پروویو' : 'Live Dashboard Preview'}
          </span>
          <span className="text-[10.5px] font-bold text-purple-700 dark:text-purple-300 truncate">
            {(() => {
              const f = resolveTemplateCardFilter(wpConfig, activeStyleId);
              if (f !== 'none') return getCardFinishSpec(f).nameEn;
              return lang === 'ur' ? activeDesignTheme.nameUr : activeDesignTheme.nameEn;
            })()}
          </span>
        </div>
        <div
          data-testid="dashboard-wallpaper-live-preview"
          className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 pointer-events-none"
        >
          <DashboardSection
            lang={lang}
            deviceMode="mobile"
            previewMode
            isDarkTheme={customization.themeMode === 'dark'}
            overrideDashboardStyle={activeStyleId}
            overrideCardFilter={resolveTemplateCardFilter(wpConfig, activeStyleId)}
            logoUrl={
              customization.customLogoDataUrl ||
              customization.schoolLogoUrl ||
              '/assets/aistudio/20260903_200547_79893d25.png'
            }
          />
        </div>
      </div>

      {/* 11 Dashboard Design Templates + 7 Filters */}
      <div
        className={cardSurfaceClass}
        data-testid="dashboard-design-templates-section"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Layers size={16} className="text-fuchsia-600 shrink-0" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate">
              {lang === 'ur'
                ? 'ڈیش بورڈ ڈیزائن ٹیمپلیٹس (11 اسٹائل)'
                : 'Dashboard Design Templates (11 Styles)'}
            </h2>
          </div>
          <span className="text-[11px] font-black text-fuchsia-700 dark:text-fuchsia-300 shrink-0">
            #{activeDesignTheme.order}
          </span>
        </div>

        <p className="text-[11px] text-slate-600 dark:text-slate-300">
          {lang === 'ur'
            ? '11 ریفرنس ڈیزائنز میں سے کوئی بھی ڈیش بورڈ منتخب کریں۔ نیچے دیے گئے بڑے فلٹر بٹنز سے کارڈ اسٹائل تبدیل کریں۔'
            : 'Choose any of the 11 reference dashboard designs below. Use the large filter buttons at the bottom to change the card style.'}
        </p>

        {/* 11 Templates Grid */}
        <div
          data-testid="dashboard-11-designs-grid"
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5"
        >
          {DASHBOARD_DESIGN_THEMES.map((theme) => {
            const isSelected = activeStyleId === theme.id;
            const activeFilter = resolveTemplateCardFilter(wpConfig, theme.id);
            const activeFilterSpec =
              activeFilter !== 'none' ? getCardFinishSpec(activeFilter) : null;
            const displayTitle = activeFilterSpec
              ? lang === 'ur'
                ? `${activeFilterSpec.nameEn} · ${activeFilterSpec.nameUr}`
                : activeFilterSpec.nameEn
              : lang === 'ur'
              ? theme.nameUr
              : theme.nameEn;

            return (
              <div
                key={theme.id}
                className={`group rounded-2xl border p-1.5 text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-fuchsia-600 ring-2 ring-fuchsia-500/45 bg-fuchsia-50/70 dark:bg-fuchsia-950/35 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700 hover:border-fuchsia-400 bg-slate-50/75 dark:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  data-testid={`dashboard-design-option-${theme.id}`}
                  onClick={() => handleSelectDesignStyle(theme.id)}
                  className="w-full text-left flex flex-col cursor-pointer focus:outline-none"
                >
                  <div className="relative w-full aspect-[9/15] rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-white/60">
                    <img
                      src={theme.referenceThumbUrl}
                      alt={theme.nameEn}
                      loading="lazy"
                      className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-200"
                    />
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-fuchsia-600 text-white flex items-center justify-center shadow-md ring-2 ring-white">
                        <Check size={13} />
                      </span>
                    )}
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-black tabular-nums">
                      #{String(theme.order).padStart(2, '0')}
                    </span>
                    {activeFilterSpec && (
                      <span
                        className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md text-[9px] font-black shadow-sm"
                        style={{
                          background: activeFilterSpec.buttonBg,
                          color: activeFilterSpec.buttonText,
                        }}
                      >
                        {activeFilterSpec.shortCode}
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1.5 px-0.5 text-[10.5px] font-black leading-tight line-clamp-2 min-h-[26px] ${
                      activeFilterSpec
                        ? 'text-fuchsia-700 dark:text-fuchsia-300'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {displayTitle}
                  </p>
                </button>
              </div>
            );
          })}
        </div>

        {/* 7 Large Filter Buttons at the End */}
        <div
          data-testid="dashboard-active-7-filters-row"
          className="pt-3 mt-2 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {lang === 'ur'
                ? 'شفاف گلاس کارڈ فلٹرز (7 اسٹائل)'
                : '7 Transparent Card Filters'}
            </span>
            {resolveTemplateCardFilter(wpConfig, activeStyleId) !== 'none' && (
              <button
                type="button"
                onClick={() => handleSelectDesignStyle(activeStyleId)}
                className="text-xs font-black text-fuchsia-700 dark:text-fuchsia-300 hover:underline cursor-pointer"
              >
                {lang === 'ur' ? 'اصل ڈیزائن بحال کریں' : 'Original v1.4.3'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {CARD_VISUAL_FINISHES.map((fin, idx) => {
              const activeForCurrent =
                resolveTemplateCardFilter(wpConfig, activeStyleId) === fin.id;
              return (
                <button
                  key={fin.id}
                  type="button"
                  data-testid={`dashboard-active-filter-btn-${fin.id}`}
                  title={fin.nameEn}
                  aria-label={`${fin.nameEn} filter`}
                  onClick={() =>
                    handleSelectTemplateFilter(
                      activeStyleId,
                      fin.id as DashboardCardFinishId
                    )
                  }
                  style={{
                    background: fin.buttonBg,
                    color: fin.buttonText,
                  }}
                  className={`min-h-[58px] px-3 py-2.5 rounded-2xl text-left flex flex-col justify-between transition-all cursor-pointer border shadow-sm ${
                    activeForCurrent
                      ? 'ring-2 ring-fuchsia-500 border-white shadow-md scale-[1.02]'
                      : 'border-white/35 opacity-95 hover:opacity-100 active:scale-[0.98]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-[11px] font-black opacity-90">
                      {idx + 1}. {fin.shortCode}
                    </span>
                    {activeForCurrent && (
                      <span className="w-5 h-5 rounded-full bg-white/95 text-slate-900 flex items-center justify-center shrink-0">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <div className="mt-1">
                    <p className="text-xs font-black leading-tight truncate">
                      {fin.nameEn}
                    </p>
                    <p
                      dir="rtl"
                      className="font-urdu text-[11px] opacity-90 leading-tight truncate"
                    >
                      {fin.nameUr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div data-testid="embedded-dashboard-module" className="w-full">
        {body}
      </div>
    );
  }

  return (
    <div
      data-testid="other-dashboard-wallpaper-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      <div className="bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white px-4 py-3.5 shadow-sm">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0"
                aria-label="Back"
              >
                <ArrowLeft size={19} />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <LayoutGrid size={18} className="text-purple-200 shrink-0" />
                <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                  {lang === 'ur' ? 'ڈیش بورڈ (Dashboard)' : 'Dashboard'}
                </h1>
              </div>
              <p className="text-[11px] text-purple-100/95 font-medium truncate">
                {lang === 'ur'
                  ? '11 ڈیش بورڈ ڈیزائنز، 7 فلٹرز اور الگ ڈیش بورڈ بیک گراؤنڈ'
                  : '11 Templates, 7 Card Filters & Independent Dashboard Background'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDashboard}
            className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-all shrink-0"
          >
            <RotateCcw size={14} />
            <span>{lang === 'ur' ? 'ری سیٹ' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {body}
    </div>
  );
};
