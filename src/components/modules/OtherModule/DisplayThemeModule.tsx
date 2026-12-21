import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  AppCustomizationSettings,
  CardVisualFinishId,
  DashboardWallpaperConfig,
  HomeWallpaperConfig,
} from '../../../types';
import { StorageService } from '../../../services/storage';
import { ThemeService } from '../../../services/themeService';
import { DISTINCT_HOME_CARD_THEMES } from '../../../services/homeCardThemeManager';
import { CustomFontService, getAcceptAttribute } from '../../../services/customFontService';
import {
  FontManager,
  RegisteredFont,
  createDefaultTypographyState,
  getGroupedFontFamilies,
} from '../../../services/fontManager';
import {
  CARD_VISUAL_FINISHES,
  DASHBOARD_WALLPAPER_PRESETS,
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  ORIGINAL_SOLID_FINISH,
  resolveCardVisualFinish,
  resolveDashboardPreset,
} from '../../../data/dashboardWallpaperPresets';
import {
  buildModuleCardSurfaceStyle,
  getCardFinishOverlayStyle,
} from '../../../utils/glassCardStyle';
import {
  RefAdmissionIcon,
  RefDailyAttendanceIcon,
} from '../../common/HomeReferenceIcons';
import {
  compressFileToDataUrl,
  pickImageFromAndroidOrWeb,
} from '../../../utils/androidPhotoPicker';
import {
  CustomizableCardMeta,
  HomeCustomizationModal,
  HomeCustomizationStudioHandle,
} from '../HomeCustomizationModal';
import { HOME_MODULES } from '../HomeScreen';
import { APPROVED_OTHER_CARDBOX_MODULES } from './OtherDashboard';

interface DisplayThemeModuleProps {
  lang: 'en' | 'ur';
  onBack: () => void;
}

const CUSTOMIZE_NAMESPACE_KEY = 'gps_chambai_other_customize_settings_v1';

const HEADER_THEME_PRESETS = [
  { name: 'Emerald Official', color: '#046C4E', to: '#057A55' },
  { name: 'Royal Cobalt', color: '#1E40AF', to: '#1D4ED8' },
  { name: 'Deep Indigo', color: '#312E81', to: '#4338CA' },
  { name: 'Plum Sovereign', color: '#6B21A8', to: '#7E22CE' },
  { name: 'Teal Horizon', color: '#115E59', to: '#0D9488' },
  { name: 'Slate Executive', color: '#0F172A', to: '#1E293B' },
];

const HOME_SOLID_COLOR_PRESETS = [
  { name: 'Classic Gray', hex: '#F4F5F8' },
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Soft Mint', hex: '#ECFDF5' },
  { name: 'Sky Tint', hex: '#EFF6FF' },
  { name: 'Lavender', hex: '#F5F3FF' },
  { name: 'Warm Cream', hex: '#FFF7ED' },
  { name: 'Midnight', hex: '#0F172A' },
];

type CardTargetTab = 'home' | 'other' | 'both';
type UnifiedMenuTab = 'wallpaper' | 'card_styles' | 'theme' | 'fonts' | 'customize';

export const DisplayThemeModule: React.FC<DisplayThemeModuleProps> = ({
  lang,
  onBack,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [activeTab, setActiveTab] = useState<UnifiedMenuTab>('wallpaper');
  const [cardTargetTab, setCardTargetTab] = useState<CardTargetTab>('home');
  const [statusNotice, setStatusNotice] = useState('');
  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState(false);

  // Dual Global Font System state (Urdu separate | English & Numbers separate)
  const [fontsVersion, setFontsVersion] = useState(0);
  const [urduFontId, setUrduFontId] = useState<string>(() => {
    const st = FontManager.getTypographyState();
    return st.global.urdu.fontId || CustomFontService.getFontPreferences().urdu || '';
  });
  const [urduBold, setUrduBold] = useState<boolean>(() => {
    return Boolean(FontManager.getTypographyState().global.urdu.bold);
  });
  const [urduLineHeight, setUrduLineHeight] = useState<number>(() => {
    const lh = FontManager.getTypographyState().global.urdu.lineHeight;
    return typeof lh === 'number' ? lh : 2.1;
  });
  const [englishFontId, setEnglishFontId] = useState<string>(() => {
    const st = FontManager.getTypographyState();
    const prefs = CustomFontService.getFontPreferences();
    return st.global.english.fontId || prefs.english || prefs.appWide || '';
  });
  const [englishBold, setEnglishBold] = useState<boolean>(() => {
    return Boolean(FontManager.getTypographyState().global.english.bold);
  });

  const studioRef = useRef<HomeCustomizationStudioHandle | null>(null);
  const homeGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const homeFileManagerInputRef = useRef<HTMLInputElement | null>(null);
  const fontFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    const refreshFonts = () => setFontsVersion((v) => v + 1);
    window.addEventListener('gps-customization-updated', refresh);
    window.addEventListener('gps-custom-fonts-updated', refreshFonts);
    window.addEventListener('gps-font-preferences-updated', refreshFonts);
    return () => {
      window.removeEventListener('gps-customization-updated', refresh);
      window.removeEventListener('gps-custom-fonts-updated', refreshFonts);
      window.removeEventListener('gps-font-preferences-updated', refreshFonts);
    };
  }, []);

  const allFonts = useMemo<RegisteredFont[]>(() => {
    void fontsVersion;
    return CustomFontService.getAllAvailableFonts();
  }, [fontsVersion]);

  const urduFontOptions = useMemo(
    () => getGroupedFontFamilies(allFonts, 'ur', urduFontId),
    [allFonts, urduFontId]
  );

  const englishFontOptions = useMemo(
    () => getGroupedFontFamilies(allFonts, 'en', englishFontId),
    [allFonts, englishFontId]
  );

  const selectedUrduFont = useMemo(
    () => allFonts.find((f) => f.id === urduFontId),
    [allFonts, urduFontId]
  );
  const selectedEnglishFont = useMemo(
    () => allFonts.find((f) => f.id === englishFontId),
    [allFonts, englishFontId]
  );

  const cardsMeta = useMemo<CustomizableCardMeta[]>(
    () => [
      ...HOME_MODULES.map((m) => ({
        id: m.id,
        key: m.customKey,
        group: 'Home Screen' as const,
        defaultEn: m.en,
        defaultUr: m.ur,
        defaultDesc: m.desc,
        defaultFrom: m.defaultGradientFrom,
        defaultTo: m.defaultGradientTo,
        DefaultIcon: m.Icon,
      })),
      ...APPROVED_OTHER_CARDBOX_MODULES.map((m) => ({
        id: m.id,
        key: m.customKey,
        group: 'Other Module' as const,
        defaultEn: m.en,
        defaultUr: m.ur,
        defaultDesc: m.desc,
        defaultFrom: m.gradientFrom,
        defaultTo: m.gradientTo,
        DefaultIcon: m.Icon,
      })),
      {
        id: 'other_display_theme',
        key: 'other_display_theme',
        group: 'Other Module' as const,
        defaultEn: 'Display Theme',
        defaultUr: 'ڈسپلے تھیم',
        defaultDesc: 'Unified Wallpaper, Card Styles, Fonts & Customization Studio',
        defaultFrom: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientFrom,
        defaultTo: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientTo,
        DefaultIcon: Palette,
      },
    ],
    []
  );

  const wpConfig: DashboardWallpaperConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };
  const homeWpConfig: HomeWallpaperConfig = {
    url: '',
    presetId: 'theme_default',
    bgColor: '',
    targetMode: 'home_screen',
    selectedCardKeys: [],
    blur: 0,
    brightness: 100,
    opacity: 100,
    fit: 'cover',
    overlayColor: '#0f172a',
    overlayOpacity: 20,
    ...(customization.wallpaperConfig || {}),
  };

  const cardGlassOpacity = wpConfig.cardGlassOpacity ?? 36;
  const homeCustomImageUrl =
    customization.homeWallpaperUrl ||
    (homeWpConfig.targetMode === 'home_screen' ? homeWpConfig.url : '') ||
    '';
  const homePresetId = homeWpConfig.presetId || 'theme_default';
  const homeSolidColor =
    homeWpConfig.bgColor || customization.homeBgColor || '#F4F5F8';
  const homeActiveGradient =
    homePresetId !== 'theme_default' &&
    homePresetId !== 'solid' &&
    homePresetId !== 'custom'
      ? resolveDashboardPreset(homePresetId)
      : null;

  const activeHomeFinish: CardVisualFinishId = resolveCardVisualFinish(
    wpConfig,
    'home'
  );
  const activeOtherFinish: CardVisualFinishId = resolveCardVisualFinish(
    wpConfig,
    'other'
  );

  const applyDualFontsGlobally = async (
    nextUrduId: string,
    nextEnglishId: string,
    nextUrduBold: boolean,
    nextEnglishBold: boolean,
    nextUrduLineHeight: number,
    showNotice = true
  ) => {
    const currentState = FontManager.getTypographyState();
    const currentPrefs = CustomFontService.getFontPreferences();

    const nextState = {
      ...currentState,
      global: {
        ...currentState.global,
        defaultApp: {
          ...currentState.global.defaultApp,
          fontId: nextEnglishId || undefined,
          bold: nextEnglishBold,
        },
        english: {
          ...currentState.global.english,
          fontId: nextEnglishId || undefined,
          bold: nextEnglishBold,
        },
        urdu: {
          ...currentState.global.urdu,
          fontId: nextUrduId || undefined,
          bold: nextUrduBold,
          lineHeight: nextUrduLineHeight,
        },
        heading: {
          ...currentState.global.heading,
          fontId: nextEnglishId || undefined,
        },
        body: {
          ...currentState.global.body,
          fontId: nextEnglishId || undefined,
        },
        button: {
          ...currentState.global.button,
          fontId: nextEnglishId || undefined,
        },
        navigation: {
          ...currentState.global.navigation,
          fontId: nextEnglishId || undefined,
        },
        table: {
          ...currentState.global.table,
          fontId: nextEnglishId || undefined,
        },
      },
    };
    FontManager.saveTypographyState(nextState);

    const nextPrefs = {
      ...currentPrefs,
      appWide: nextEnglishId || undefined,
      english: nextEnglishId || undefined,
      urdu: nextUrduId || undefined,
      heading: nextEnglishId || undefined,
      body: nextEnglishId || undefined,
      button: nextEnglishId || undefined,
      navigation: nextEnglishId || undefined,
      table: nextEnglishId || undefined,
      menuAndButton: nextEnglishId || undefined,
      documentPreview: nextEnglishId || undefined,
      certificateReport: nextEnglishId || undefined,
    };
    await CustomFontService.saveFontPreferences(nextPrefs);
    await FontManager.applyFontsToRoot(nextPrefs, CustomFontService.getAllAvailableFonts());

    if (showNotice) {
      setStatusNotice(
        lang === 'ur'
          ? 'اردو اور انگلش/نمبرز فونٹس پوری ایپ پر لاگو کر دیے گئے۔'
          : 'Urdu & English/Numbers fonts applied globally across the entire app.'
      );
    }
  };

  const handleUploadCustomFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await CustomFontService.importFontFile(file);
    if (res.ok && res.font) {
      setFontsVersion((v) => v + 1);
      setStatusNotice(
        lang === 'ur'
          ? `فونٹ "${res.font.displayName}" اپ لوڈ ہو گیا۔ اب فہرست سے منتخب کریں۔`
          : `Font "${res.font.displayName}" uploaded. Select it from the dropdown.`
      );
    } else {
      setStatusNotice(lang === 'ur' ? res.messageUr : res.messageEn);
    }
  };

  const saveCardFinishConfig = (
    patch: Partial<DashboardWallpaperConfig>,
    notice?: string
  ) => {
    const current = StorageService.getCustomization();
    const prevWp: DashboardWallpaperConfig = {
      ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
      ...(current.dashboardWallpaperConfig || {}),
    };
    const updated: AppCustomizationSettings = {
      ...current,
      dashboardWallpaperConfig: {
        ...prevWp,
        ...patch,
      },
    };
    StorageService.saveCustomization(updated);
    setCustomization(updated);
    if (notice) setStatusNotice(notice);
  };

  const saveHomeBackgroundConfig = (
    patch: Partial<HomeWallpaperConfig>,
    nextBgColor?: string,
    notice?: string
  ) => {
    const current = StorageService.getCustomization();
    const prevHomeWp: HomeWallpaperConfig = {
      url: '',
      presetId: 'theme_default',
      bgColor: '',
      targetMode: 'home_screen',
      selectedCardKeys: [],
      blur: 0,
      brightness: 100,
      opacity: 100,
      fit: 'cover',
      overlayColor: '#0f172a',
      overlayOpacity: 20,
      ...(current.wallpaperConfig || {}),
    };
    const nextHomeWp: HomeWallpaperConfig = {
      ...prevHomeWp,
      ...patch,
      targetMode: 'home_screen',
      ...(nextBgColor !== undefined ? { bgColor: nextBgColor } : {}),
    };
    const nextUrl =
      patch.url !== undefined
        ? patch.url
        : prevHomeWp.url || current.homeWallpaperUrl || '';

    const prevDashWp: DashboardWallpaperConfig = {
      ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
      ...(current.dashboardWallpaperConfig || {}),
    };

    const updated: AppCustomizationSettings = {
      ...current,
      homeWallpaperUrl: nextUrl,
      ...(nextBgColor !== undefined ? { homeBgColor: nextBgColor } : {}),
      wallpaperConfig: {
        ...nextHomeWp,
        url: nextUrl,
      },
      // Keep Display & Theme wallpaper strictly independent from the separate Dashboard module
      dashboardWallpaperConfig: {
        ...prevDashWp,
        applyBackgroundEverywhere: false,
      },
    };
    StorageService.saveCustomization(updated);
    setCustomization(updated);
    if (notice) setStatusNotice(notice);
  };

  const saveCustomizationPatch = (
    patch: Partial<AppCustomizationSettings>,
    notice: string
  ) => {
    const current = StorageService.getCustomization();
    const next: AppCustomizationSettings = {
      ...current,
      ...patch,
    };
    StorageService.saveCustomization(next);
    if (patch.themeMode !== undefined) {
      ThemeService.syncFromCustomization(patch.themeMode);
    }
    setCustomization(next);
    try {
      localStorage.setItem(
        CUSTOMIZE_NAMESPACE_KEY,
        JSON.stringify({
          themeMode: next.themeMode,
          headerBgColor: next.headerBgColor,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
    setStatusNotice(notice);
  };

  const handleSelectHomeOrOtherFinish = (finishId: CardVisualFinishId) => {
    const finishSpec =
      finishId === 'original_solid'
        ? ORIGINAL_SOLID_FINISH
        : CARD_VISUAL_FINISHES.find((f) => f.id === finishId) ||
          CARD_VISUAL_FINISHES[0];

    const isGlass = finishId !== 'original_solid';
    const patch: Partial<DashboardWallpaperConfig> = {};

    if (cardTargetTab === 'home') {
      patch.homeCardDesign = finishId;
      patch.homeCards3dGlass = isGlass;
    } else if (cardTargetTab === 'other') {
      patch.otherCardDesign = finishId;
      patch.otherCards3dGlass = isGlass;
    } else {
      patch.homeCardDesign = finishId;
      patch.otherCardDesign = finishId;
      patch.homeCards3dGlass = isGlass;
      patch.otherCards3dGlass = isGlass;
    }

    saveCardFinishConfig(
      patch,
      lang === 'ur'
        ? `کارڈز ڈیزائن "${finishSpec.nameEn}" فعال کر دیا گیا۔`
        : `Cards style updated to "${finishSpec.nameEn}".`
    );
  };

  const handleUploadHomeWallpaper = async () => {
    const picked = await pickImageFromAndroidOrWeb({
      maxWidth: 1200,
      maxHeight: 1200,
      quality: 0.84,
      fallbackInputRef: homeGalleryInputRef,
    });
    if (!picked) return;
    saveHomeBackgroundConfig(
      { url: picked.dataUrl, presetId: 'custom' },
      undefined,
      lang === 'ur'
        ? 'بیک گراؤنڈ وال پیپر گیلری سے اپ لوڈ کر دیا گیا۔'
        : 'Background wallpaper uploaded from gallery.'
    );
  };

  const handleHomeFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await compressFileToDataUrl(file, 1200, 1200, 0.84);
      saveHomeBackgroundConfig(
        { url: res.dataUrl, presetId: 'custom' },
        undefined,
        lang === 'ur'
          ? 'بیک گراؤنڈ وال پیپر محفوظ کر دیا گیا۔'
          : 'Background wallpaper updated.'
      );
    } catch {
      setStatusNotice(
        lang === 'ur'
          ? 'تصویر لوڈ کرنے میں مسئلہ پیش آیا۔'
          : 'Unable to load the selected image.'
      );
    }
  };

  // Master APPLY button inside unified header
  const handleMasterApply = async () => {
    if (activeTab === 'customize' && studioRef.current) {
      studioRef.current.saveNow();
    }
    await applyDualFontsGlobally(
      urduFontId,
      englishFontId,
      urduBold,
      englishBold,
      urduLineHeight,
      false
    );
    const current = StorageService.getCustomization();
    StorageService.saveCustomization(current);
    setCustomization(current);
    setStatusNotice(
      lang === 'ur'
        ? 'تمام ڈسپلے، تھیم، وال پیپر، کارڈ اسٹائل اور فونٹس اپلائی اور محفوظ ہو گئے۔'
        : 'All Display, Theme, Wallpaper, Card Styles & Fonts applied and saved!'
    );
  };

  // Master RESET button (resets currently active tab)
  const handleResetActiveTab = async () => {
    if (activeTab === 'wallpaper') {
      saveHomeBackgroundConfig(
        {
          url: '',
          presetId: 'theme_default',
          bgColor: '',
          blur: 0,
          brightness: 100,
          opacity: 100,
          fit: 'cover',
          overlayOpacity: 20,
        },
        '#F4F5F8',
        lang === 'ur'
          ? 'وال پیپر ڈیفالٹ پر بحال کر دیا گیا۔'
          : 'Wallpaper reset to default.'
      );
    } else if (activeTab === 'card_styles') {
      saveCardFinishConfig(
        {
          homeCardDesign: 'original_solid',
          otherCardDesign: 'original_solid',
          homeCards3dGlass: false,
          otherCards3dGlass: false,
        },
        lang === 'ur'
          ? 'کارڈ اسٹائل اصل سولڈ رنگوں پر بحال کر دیے گئے۔'
          : 'Card styles reset to Original Solid Colors.'
      );
    } else if (activeTab === 'theme') {
      saveCustomizationPatch(
        { themeMode: 'light', headerBgColor: '#046C4E' },
        lang === 'ur'
          ? 'ڈے موڈ اور ہیڈر کلر ڈیفالٹ پر بحال کر دیے گئے۔'
          : 'Theme mode & header color reset to default.'
      );
    } else if (activeTab === 'fonts') {
      setUrduFontId('');
      setEnglishFontId('');
      setUrduBold(false);
      setEnglishBold(false);
      setUrduLineHeight(2.1);
      await applyDualFontsGlobally('', '', false, false, 2.1, false);
      setStatusNotice(
        lang === 'ur'
          ? 'اردو اور انگلش/نمبرز فونٹس ڈیفالٹ پر بحال کر دیے گئے۔'
          : 'Urdu & English/Numbers fonts reset to default.'
      );
    } else if (activeTab === 'customize' && studioRef.current) {
      studioRef.current.resetSelectedCard();
      setStatusNotice(
        lang === 'ur'
          ? 'منتخب کارڈ ڈیفالٹ پر بحال کر دیا گیا۔'
          : 'Selected card reset to default.'
      );
    }
  };

  // Master RESET ALL button (factory resets Display & Theme + dual fonts, preserves separate Dashboard module)
  const handleConfirmResetAll = async () => {
    const current = StorageService.getCustomization();
    const prevDashWp: DashboardWallpaperConfig = {
      ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
      ...(current.dashboardWallpaperConfig || {}),
    };
    const baseReset = StorageService.resetCustomization();
    const nextSettings: AppCustomizationSettings = {
      ...baseReset,
      homeBgColor: '#F4F5F8',
      homeWallpaperUrl: '',
      themeMode: 'light',
      headerBgColor: '#046C4E',
      wallpaperConfig: {
        url: '',
        presetId: 'theme_default',
        bgColor: '',
        targetMode: 'home_screen',
        selectedCardKeys: [],
        blur: 0,
        brightness: 100,
        opacity: 100,
        fit: 'cover',
        overlayColor: '#0f172a',
        overlayOpacity: 20,
      },
      // Preserve independent Dashboard module settings
      dashboardWallpaperUrl: current.dashboardWallpaperUrl,
      dashboardWallpaperConfig: {
        ...prevDashWp,
        homeCardDesign: 'original_solid',
        otherCardDesign: 'original_solid',
        homeCards3dGlass: false,
        otherCards3dGlass: false,
        applyBackgroundEverywhere: false,
      },
    };
    StorageService.saveCustomization(nextSettings);
    ThemeService.syncFromCustomization('light');
    setCustomization(nextSettings);

    // Reset global dual fonts cleanly
    setUrduFontId('');
    setEnglishFontId('');
    setUrduBold(false);
    setEnglishBold(false);
    setUrduLineHeight(2.1);
    const defaultTypo = createDefaultTypographyState();
    FontManager.saveTypographyState({
      ...FontManager.getTypographyState(),
      global: defaultTypo.global,
    });
    await CustomFontService.saveFontPreferences({});
    await FontManager.applyFontsToRoot({}, CustomFontService.getAllAvailableFonts());

    setConfirmResetAllOpen(false);
    setStatusNotice(
      lang === 'ur'
        ? 'ڈسپلے اور تھیم کی تمام سیٹنگز اور فونٹس ڈیفالٹ پر بحال کر دیے گئے۔'
        : 'All Display & Theme settings and fonts restored to factory defaults.'
    );
  };

  const handleResetCardColors = () => {
    const current = StorageService.getCustomization();
    const resetCardColors: Record<string, string> = {
      ...(current.cardColors || {}),
    };
    const resetGradientTo: Record<string, string> = {
      ...(current.cardGradientToColors || {}),
    };
    for (const [modId, theme] of Object.entries(DISTINCT_HOME_CARD_THEMES)) {
      resetCardColors[modId] = theme.gradientFrom;
      resetGradientTo[modId] = theme.gradientTo;
    }
    const updated: AppCustomizationSettings = {
      ...current,
      cardColors: resetCardColors as AppCustomizationSettings['cardColors'],
      cardGradientToColors: resetGradientTo,
    };
    StorageService.saveCustomization(updated);
    setCustomization(updated);
    setStatusNotice(
      lang === 'ur'
        ? 'تمام کارڈز کے اصلی رنگ بحال کر دیے گئے ہیں۔'
        : 'All card colors restored to official palettes.'
    );
  };

  const selectedFinishForTarget: CardVisualFinishId =
    cardTargetTab === 'other' ? activeOtherFinish : activeHomeFinish;

  const previewOverlay = getCardFinishOverlayStyle(selectedFinishForTarget);
  const sampleCardStyle1 = buildModuleCardSurfaceStyle({
    finish: selectedFinishForTarget,
    fromCol: '#1D4ED8',
    toCol: '#1E40AF',
    solidCol: '#1D4ED8',
    glassOpacityPercent: cardGlassOpacity,
    defaultRadius: 16,
    defaultShadow: '0 8px 18px -4px rgba(29, 78, 216, 0.34)',
    borderWidth: 1,
    customShadowColor: 'rgba(29, 78, 216, 0.34)',
    textColor: '#FFFFFF',
  });
  const sampleCardStyle2 = buildModuleCardSurfaceStyle({
    finish: selectedFinishForTarget,
    fromCol: '#15803D',
    toCol: '#166534',
    solidCol: '#15803D',
    glassOpacityPercent: cardGlassOpacity,
    defaultRadius: 16,
    defaultShadow: '0 8px 18px -4px rgba(21, 128, 61, 0.34)',
    borderWidth: 1,
    customShadowColor: 'rgba(21, 128, 61, 0.34)',
    textColor: '#FFFFFF',
  });

  const homeAndOtherFinishes = [...CARD_VISUAL_FINISHES, ORIGINAL_SOLID_FINISH];
  const homePreviewBackground = homeActiveGradient
    ? homeActiveGradient.cssBackground
    : homeSolidColor;

  const menuTabs: { id: UnifiedMenuTab; en: string; ur: string; Icon: React.FC<{ size?: number }> }[] = [
    { id: 'wallpaper', en: 'Wallpaper', ur: 'وال پیپر', Icon: ImageIcon },
    { id: 'card_styles', en: 'Card Styles', ur: 'کارڈ اسٹائل', Icon: LayoutGrid },
    { id: 'theme', en: 'Theme & Header', ur: 'تھیم / ہیڈر', Icon: Sun },
    { id: 'fonts', en: 'Fonts', ur: 'فونٹس', Icon: Type },
    { id: 'customize', en: 'Customize', ur: 'کسٹمائز', Icon: Sliders },
  ];

  const urduPreviewFontFamily = selectedUrduFont
    ? `"${selectedUrduFont.cssFamily}", 'Jameel Noori Nastaleeq', serif`
    : `'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', serif`;

  const englishPreviewFontFamily = selectedEnglishFont
    ? `"${selectedEnglishFont.cssFamily}", system-ui, sans-serif`
    : `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

  return (
    <div
      data-testid="other-display-theme-screen"
      className="min-h-full pb-28 bg-transparent text-slate-900 dark:text-slate-100"
    >
      <input
        ref={homeGalleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleHomeFileChange}
        className="hidden"
      />
      <input
        ref={homeFileManagerInputRef}
        type="file"
        accept="*/*"
        onChange={handleHomeFileChange}
        className="hidden"
      />
      <input
        ref={fontFileInputRef}
        type="file"
        accept={getAcceptAttribute()}
        onChange={handleUploadCustomFont}
        className="hidden"
      />

      {/* SINGLE UNIFIED DISPLAY & THEME STUDIO CONTAINER */}
      <div className="max-w-5xl mx-auto px-2.5 sm:px-4 pt-3">
        <div
          data-testid="unified-display-theme-menu"
          className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-xl overflow-hidden"
        >
          {/* UNIFIED HEADER + MASTER ACTION BAR (Apply | Reset | Reset All) */}
          <div className="bg-gradient-to-r from-[#0F172A] via-[#581C87] to-[#A21CAF] text-white px-4 py-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                    <Palette size={18} className="text-fuchsia-200 shrink-0" />
                    <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                      {lang === 'ur'
                        ? 'ڈسپلے اور تھیم اسٹوڈیو'
                        : 'Display & Theme Studio'}
                    </h1>
                  </div>
                  <p className="text-[11px] text-fuchsia-100/90 font-medium truncate">
                    {lang === 'ur'
                      ? 'وال پیپر، کارڈ اسٹائل، تھیم، اردو/انگلش فونٹس اور مکمل کسٹمائزیشن ایک ہی مینیو میں'
                      : 'Wallpaper, Card Styles, Theme, Dual Fonts & Full Card Customization in One Menu'}
                  </p>
                </div>
              </div>

              {/* 3 Master Buttons: Apply | Reset | Reset All */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="display-theme-apply-btn"
                  onClick={() => void handleMasterApply()}
                  className="h-9 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Save size={14} />
                  <span>{lang === 'ur' ? 'اپلائی' : 'Apply'}</span>
                </button>

                <button
                  type="button"
                  data-testid="display-theme-reset-btn"
                  onClick={() => void handleResetActiveTab()}
                  className="h-9 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <RotateCcw size={14} />
                  <span>{lang === 'ur' ? 'ریسیٹ' : 'Reset'}</span>
                </button>

                <button
                  type="button"
                  data-testid="display-theme-reset-all-btn"
                  onClick={() => setConfirmResetAllOpen(true)}
                  className="h-9 px-3 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-95 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <RotateCcw size={14} />
                  <span>{lang === 'ur' ? 'ریسیٹ آل' : 'Reset All'}</span>
                </button>
              </div>
            </div>

            {/* Unified 5-Tab Navigation Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
              {menuTabs.map((tab) => {
                const Icon = tab.Icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`unified-tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-slate-950 shadow-md'
                        : 'bg-white/12 text-white/95 hover:bg-white/22'
                    }`}
                  >
                    <Icon size={15} />
                    <span className="truncate">
                      {lang === 'ur' ? tab.ur : tab.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STATUS NOTICE BAR */}
          {statusNotice && (
            <div className="mx-4 mt-3 px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/85 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Check size={15} className="text-emerald-600 shrink-0" />
                <span className="truncate">{statusNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusNotice('')}
                className="text-[11px] font-black underline shrink-0"
              >
                OK
              </button>
            </div>
          )}

          {/* UNIFIED BODY AREA */}
          <div className="p-4 space-y-4">
            {/* ===== TAB 1: HOME SCREEN BACKGROUND WALLPAPER ===== */}
            {activeTab === 'wallpaper' && (
              <div data-testid="home-screen-background-changer" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                      {lang === 'ur'
                        ? 'ہوم اسکرین بیک گراؤنڈ وال پیپر'
                        : 'Home Screen Background Wallpaper'}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'ur'
                        ? 'اپنی گیلری سے تصویر، سادہ رنگ یا گریڈینٹ منتخب کریں۔'
                        : 'Choose an independent photo, solid color, or gradient for the Home Screen.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="home-bg-default-btn"
                    onClick={() =>
                      saveHomeBackgroundConfig(
                        { url: '', presetId: 'theme_default' },
                        '#F4F5F8',
                        lang === 'ur'
                          ? 'وال پیپر ڈیفالٹ پر بحال کر دیا گیا۔'
                          : 'Wallpaper reset to default solid.'
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border ${
                      !homeCustomImageUrl &&
                      (homePresetId === 'theme_default' || !homePresetId)
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lang === 'ur' ? 'ڈیفالٹ سولڈ' : 'Default Solid'}
                  </button>
                </div>

                {/* Live Preview */}
                <div
                  data-testid="home-screen-bg-live-preview"
                  className="relative rounded-2xl overflow-hidden p-3.5 border border-slate-200/80 dark:border-slate-700 shadow-inner min-h-[116px] flex items-center justify-center"
                  style={{ background: homePreviewBackground }}
                >
                  {homeCustomImageUrl && (
                    <img
                      src={homeCustomImageUrl}
                      alt=""
                      style={{
                        objectFit: homeWpConfig.fit || 'cover',
                        filter: `blur(${homeWpConfig.blur ?? 0}px) brightness(${homeWpConfig.brightness ?? 100}%)`,
                        opacity: (homeWpConfig.opacity ?? 100) / 100,
                      }}
                      className="absolute inset-0 w-full h-full pointer-events-none"
                    />
                  )}
                  {homeCustomImageUrl && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundColor: homeWpConfig.overlayColor || '#0f172a',
                        opacity: (homeWpConfig.overlayOpacity ?? 20) / 100,
                      }}
                    />
                  )}
                  <div className="relative z-10 w-full max-w-md grid grid-cols-2 gap-3">
                    <div
                      style={sampleCardStyle1}
                      className="relative overflow-hidden min-h-[72px] p-2.5 flex flex-col justify-between"
                    >
                      {previewOverlay && (
                        <div style={previewOverlay} className="absolute inset-0 pointer-events-none z-0" />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-1">
                        <RefAdmissionIcon size={32} />
                        <span dir="rtl" className="font-urdu text-[13px] font-bold text-white drop-shadow">
                          داخلہ
                        </span>
                      </div>
                      <span className="relative z-10 text-xs font-black text-white drop-shadow">
                        Admission
                      </span>
                    </div>
                    <div
                      style={sampleCardStyle2}
                      className="relative overflow-hidden min-h-[72px] p-2.5 flex flex-col justify-between"
                    >
                      {previewOverlay && (
                        <div style={previewOverlay} className="absolute inset-0 pointer-events-none z-0" />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-1">
                        <RefDailyAttendanceIcon size={32} />
                        <span dir="rtl" className="font-urdu text-[13px] font-bold text-white drop-shadow">
                          روزانہ حاضری
                        </span>
                      </div>
                      <span className="relative z-10 text-xs font-black text-white drop-shadow">
                        Daily Attendance
                      </span>
                    </div>
                  </div>
                </div>

                {/* Upload Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="upload-home-wallpaper-btn"
                    onClick={() => void handleUploadHomeWallpaper()}
                    className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] hover:brightness-105 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Upload size={16} />
                    <span>{lang === 'ur' ? 'گیلری سے وال پیپر' : 'Choose from Phone Gallery'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="storage-home-wallpaper-btn"
                    onClick={() => homeFileManagerInputRef.current?.click()}
                    className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <FolderOpen size={16} />
                    <span>{lang === 'ur' ? 'فون فائلز سے منتخب کریں' : 'Browse Phone Files'}</span>
                  </button>
                </div>

                {homeCustomImageUrl && (
                  <button
                    type="button"
                    data-testid="remove-home-wallpaper-btn"
                    onClick={() =>
                      saveHomeBackgroundConfig(
                        { url: '', presetId: 'theme_default' },
                        undefined,
                        lang === 'ur' ? 'تصویر ہٹا دی گئی۔' : 'Uploaded photo removed.'
                      )
                    }
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Trash2 size={14} />
                    <span>{lang === 'ur' ? 'اپ لوڈ شدہ تصویر ہٹائیں' : 'Remove Uploaded Photo'}</span>
                  </button>
                )}

                {/* Solid Color Swatches */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      {lang === 'ur' ? 'سادہ رنگ (Solid Color)' : 'Solid Background Color'}
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="color"
                        data-testid="home-bg-color-picker"
                        value={homeSolidColor}
                        onChange={(e) =>
                          saveHomeBackgroundConfig(
                            { presetId: 'solid', url: '' },
                            e.target.value,
                            `Color set to ${e.target.value}.`
                          )
                        }
                        className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer bg-transparent"
                      />
                      <span className="uppercase tabular-nums">{homeSolidColor}</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {HOME_SOLID_COLOR_PRESETS.map((sw) => {
                      const active =
                        !homeCustomImageUrl &&
                        (homePresetId === 'solid' || homePresetId === 'theme_default') &&
                        homeSolidColor.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          onClick={() =>
                            saveHomeBackgroundConfig(
                              { presetId: 'solid', url: '' },
                              sw.hex,
                              `Color set to ${sw.name}.`
                            )
                          }
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                            active
                              ? 'border-emerald-600 ring-2 ring-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40'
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

                {/* Gradient Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {DASHBOARD_WALLPAPER_PRESETS.map((preset) => {
                    const isActive = !homeCustomImageUrl && homePresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          saveHomeBackgroundConfig(
                            { url: '', presetId: preset.id },
                            undefined,
                            `Wallpaper set to "${preset.nameEn}".`
                          )
                        }
                        className={`rounded-2xl border p-2 text-left transition-all ${
                          isActive
                            ? 'border-emerald-600 ring-2 ring-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <div
                          className="h-10 w-full rounded-xl mb-1.5 relative overflow-hidden border border-white/60 shadow-inner"
                          style={{ background: preset.cssBackground }}
                        >
                          {isActive && (
                            <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                              <Check size={12} />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-black truncate">
                          {lang === 'ur' ? preset.nameUr : preset.nameEn}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Fine-tuning Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>{lang === 'ur' ? 'دھندلاہٹ (Blur)' : 'Blur'}</span>
                      <span className="tabular-nums text-emerald-600">{homeWpConfig.blur ?? 0}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={homeWpConfig.blur ?? 0}
                      onChange={(e) => saveHomeBackgroundConfig({ blur: Number(e.target.value) })}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>{lang === 'ur' ? 'چمک (Brightness)' : 'Brightness'}</span>
                      <span className="tabular-nums text-emerald-600">{homeWpConfig.brightness ?? 100}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={homeWpConfig.brightness ?? 100}
                      onChange={(e) => saveHomeBackgroundConfig({ brightness: Number(e.target.value) })}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>{lang === 'ur' ? 'ڈارک شیڈ (Overlay)' : 'Dark Tint Overlay'}</span>
                      <span className="tabular-nums text-emerald-600">{homeWpConfig.overlayOpacity ?? 20}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      value={homeWpConfig.overlayOpacity ?? 20}
                      onChange={(e) => saveHomeBackgroundConfig({ overlayOpacity: Number(e.target.value) })}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-bold mb-1">
                      <span>{lang === 'ur' ? 'شفافیت (Opacity)' : 'Opacity'}</span>
                      <span className="tabular-nums text-emerald-600">{homeWpConfig.opacity ?? 100}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      value={homeWpConfig.opacity ?? 100}
                      onChange={(e) => saveHomeBackgroundConfig({ opacity: Number(e.target.value) })}
                      className="w-full accent-emerald-600"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <span className="block text-[11px] font-bold mb-1">
                      {lang === 'ur' ? 'تصویر فٹنگ (Fit)' : 'Wallpaper Fit'}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['cover', 'contain'] as const).map((fitOpt) => (
                        <button
                          key={fitOpt}
                          type="button"
                          onClick={() => saveHomeBackgroundConfig({ fit: fitOpt })}
                          className={`py-2 rounded-xl text-xs font-black border capitalize ${
                            (homeWpConfig.fit || 'cover') === fitOpt
                              ? 'bg-emerald-600 text-white border-emerald-600'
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
            )}

            {/* ===== TAB 2: HOME & OTHER CARDS BOX DESIGN ===== */}
            {activeTab === 'card_styles' && (
              <div data-testid="home-cards-design-section" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    {lang === 'ur' ? 'ہوم اور ادر کارڈز باکس ڈیزائن' : 'Home & Other Cards Box Design'}
                  </h2>
                  <span className="text-xs font-black text-violet-700 dark:text-violet-300">
                    {selectedFinishForTarget === 'original_solid'
                      ? ORIGINAL_SOLID_FINISH.nameEn
                      : CARD_VISUAL_FINISHES.find((f) => f.id === selectedFinishForTarget)?.nameEn}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="quick-apply-3d-glass-everywhere"
                    onClick={() =>
                      saveCardFinishConfig(
                        {
                          homeCardDesign: '3d_glassmorphism',
                          otherCardDesign: '3d_glassmorphism',
                          homeCards3dGlass: true,
                          otherCards3dGlass: true,
                        },
                        lang === 'ur'
                          ? 'تمام کارڈز 3D Glassmorphism پر سیٹ ہو گئے۔'
                          : 'Applied 3D Glassmorphism across Home & Other Cards.'
                      )
                    }
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0284C7] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Sparkles size={14} />
                    <span>{lang === 'ur' ? 'سب کارڈز 3D گلاس' : 'All 3D Glassmorphism'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="quick-restore-home-solid"
                    onClick={() =>
                      saveCardFinishConfig(
                        {
                          homeCardDesign: 'original_solid',
                          otherCardDesign: 'original_solid',
                          homeCards3dGlass: false,
                          otherCards3dGlass: false,
                        },
                        lang === 'ur'
                          ? 'کارڈز اصل سولڈ رنگوں میں بحال ہو گئے۔'
                          : 'Restored Original Solid Card Colors.'
                      )
                    }
                    className="min-h-[44px] px-3 py-2 rounded-2xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <RotateCcw size={14} />
                    <span>{lang === 'ur' ? 'اصل سولڈ رنگ' : 'Restore Solid Cards'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/90">
                  {(
                    [
                      { id: 'home' as const, en: 'Home Cards', ur: 'ہوم کارڈز' },
                      { id: 'other' as const, en: 'Other Cards', ur: 'ادر کارڈز' },
                      { id: 'both' as const, en: 'All Together', ur: 'تمام ایک ساتھ' },
                    ] as const
                  ).map((tab) => {
                    const active = cardTargetTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCardTargetTab(tab.id)}
                        className={`min-h-[38px] rounded-xl text-xs font-black transition-all ${
                          active
                            ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-300 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'ur' ? tab.ur : tab.en}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {homeAndOtherFinishes.map((fin) => {
                    const isSelected = selectedFinishForTarget === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        data-testid={`home-card-finish-${fin.id}`}
                        onClick={() => handleSelectHomeOrOtherFinish(fin.id)}
                        className={`min-h-[72px] rounded-2xl border p-2.5 text-left transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-violet-600 ring-2 ring-violet-500/40 bg-violet-50/75 dark:bg-violet-950/40 shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-800/50 hover:border-violet-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="w-8 h-5 rounded-md border border-white/80 shadow-xs shrink-0"
                            style={{ background: fin.swatchCss }}
                          />
                          {isSelected && (
                            <span className="w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                              <Check size={11} />
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <p className="text-xs font-black leading-tight">{fin.nameEn}</p>
                          <p dir="rtl" className="font-urdu text-[11px] text-slate-600 dark:text-slate-300 leading-tight truncate">
                            {fin.nameUr}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===== TAB 3: DAY / NIGHT MODE & HEADER PALETTE ===== */}
            {activeTab === 'theme' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                    {lang === 'ur' ? 'ڈے / نائٹ موڈ اور ہیڈر کلر تھیم' : 'Day / Night Mode & Header Palette'}
                  </h2>
                  <button
                    type="button"
                    onClick={handleResetCardColors}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw size={13} />
                    <span>{lang === 'ur' ? 'کارڈ رنگ بحال' : 'Reset Card Colors'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      saveCustomizationPatch(
                        { themeMode: 'light' },
                        lang === 'ur' ? 'ڈے موڈ فعال کر دیا گیا۔' : 'Day mode activated.'
                      )
                    }
                    className={`min-h-[58px] px-4 py-3 rounded-2xl font-black text-sm border flex items-center justify-center gap-2 transition-all ${
                      (customization.themeMode || 'light') !== 'dark'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-md'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Sun size={20} />
                    <span>{lang === 'ur' ? 'ڈے موڈ (Day)' : 'Day Mode'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      saveCustomizationPatch(
                        { themeMode: 'dark' },
                        lang === 'ur' ? 'نائٹ موڈ فعال کر دیا گیا۔' : 'Night mode activated.'
                      )
                    }
                    className={`min-h-[58px] px-4 py-3 rounded-2xl font-black text-sm border flex items-center justify-center gap-2 transition-all ${
                      customization.themeMode === 'dark'
                        ? 'bg-slate-900 dark:bg-purple-600 text-white border-slate-900 dark:border-purple-500 shadow-md'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <Moon size={20} />
                    <span>{lang === 'ur' ? 'نائٹ موڈ (Night)' : 'Night Mode'}</span>
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'ur' ? 'ہیڈر کلر پیلیٹ (Header Palette)' : 'Header Color Palette'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {HEADER_THEME_PRESETS.map((preset) => {
                      const active =
                        (customization.headerBgColor || '#046C4E').toLowerCase() ===
                        preset.color.toLowerCase();
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() =>
                            saveCustomizationPatch(
                              { headerBgColor: preset.color },
                              `Header theme updated to ${preset.name}.`
                            )
                          }
                          style={{
                            background: `linear-gradient(135deg, ${preset.color} 0%, ${preset.to} 100%)`,
                          }}
                          className={`min-h-[50px] px-3.5 py-2 rounded-2xl text-white font-black text-xs flex items-center justify-between gap-2 shadow-sm transition-transform ${
                            active ? 'ring-2 ring-slate-950 dark:ring-white scale-[1.02]' : 'opacity-90'
                          }`}
                        >
                          <span className="truncate">{preset.name}</span>
                          {active && <Check size={15} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ===== TAB 4: DUAL GLOBAL FONT SYSTEM (URDU | ENGLISH & NUMBERS) ===== */}
            {activeTab === 'fonts' && (
              <div data-testid="dual-global-font-section" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-slate-100">
                      {lang === 'ur'
                        ? 'گلوبل فونٹ سسٹم (اردو الگ • انگلش اور نمبرز الگ)'
                        : 'Global Dual Font System (Urdu & English/Numbers)'}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'ur'
                        ? 'یہ فونٹس پوری ایپ پر لاگو ہوتے ہیں: اردو حروف اردو فونٹ میں اور انگلش/نمبرز (0-9) انگلش فونٹ میں نظر آئیں گے۔'
                        : 'Applies across the entire app: Urdu script uses the Urdu font while English letters and all numbers (0-9) use the English & Numbers font.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="upload-custom-font-btn"
                    onClick={() => fontFileInputRef.current?.click()}
                    className="h-9 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <Upload size={14} />
                    <span>{lang === 'ur' ? 'فونٹ اپ لوڈ' : 'Upload Font'}</span>
                  </button>
                </div>

                {/* Two Side-by-Side Dedicated Font Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* CARD A: URDU FONT */}
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                        <Type size={15} />
                        {lang === 'ur' ? '1. اردو فونٹ (Urdu Font)' : '1. Urdu Font (RTL)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setUrduBold((b) => !b)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                          urduBold
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        B {urduBold ? 'Bold' : 'Normal'}
                      </button>
                    </div>

                    <select
                      data-testid="select-global-urdu-font"
                      value={urduFontId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUrduFontId(val);
                        void applyDualFontsGlobally(val, englishFontId, urduBold, englishBold, urduLineHeight);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Default System Urdu (Jameel Noori / Nastaliq)</option>
                      {urduFontOptions.map((grp) => (
                        <option key={grp.primaryFont.id} value={grp.primaryFont.id}>
                          {grp.familyName}
                        </option>
                      ))}
                    </select>

                    <div>
                      <div className="flex justify-between text-[11px] font-bold mb-1">
                        <span>{lang === 'ur' ? 'اردو لائن اسپیس' : 'Urdu Line Height'}</span>
                        <span className="tabular-nums text-emerald-700 dark:text-emerald-300">
                          {urduLineHeight.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1.5}
                        max={2.8}
                        step={0.05}
                        value={urduLineHeight}
                        onChange={(e) => {
                          const lh = Number(e.target.value);
                          setUrduLineHeight(lh);
                          void applyDualFontsGlobally(urduFontId, englishFontId, urduBold, englishBold, lh, false);
                        }}
                        className="w-full accent-emerald-600"
                      />
                    </div>

                    <div
                      dir="rtl"
                      style={{
                        fontFamily: urduPreviewFontFamily,
                        fontWeight: urduBold ? 700 : 400,
                        lineHeight: urduLineHeight,
                      }}
                      className="rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 px-3 py-2.5 text-lg text-slate-900 dark:text-slate-100"
                    >
                      گورنمنٹ پرائمری سکول چمبئی کوہاٹ — طلبہ اور اساتذہ کا ریکارڈ
                    </div>
                  </div>

                  {/* CARD B: ENGLISH & NUMBERS FONT */}
                  <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/25 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                        <Type size={15} />
                        {lang === 'ur'
                          ? '2. انگلش اور نمبرز فونٹ (English & Numbers)'
                          : '2. English & Numbers Font (0-9)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEnglishBold((b) => !b)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                          englishBold
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        B {englishBold ? 'Bold' : 'Normal'}
                      </button>
                    </div>

                    <select
                      data-testid="select-global-english-font"
                      value={englishFontId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEnglishFontId(val);
                        void applyDualFontsGlobally(urduFontId, val, urduBold, englishBold, urduLineHeight);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Default System English &amp; Numbers</option>
                      {englishFontOptions.map((grp) => (
                        <option key={grp.primaryFont.id} value={grp.primaryFont.id}>
                          {grp.familyName}
                        </option>
                      ))}
                    </select>

                    <div
                      style={{
                        fontFamily: englishPreviewFontFamily,
                        fontWeight: englishBold ? 700 : 400,
                      }}
                      className="rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 px-3 py-3 space-y-1 text-slate-900 dark:text-slate-100"
                    >
                      <p className="text-sm">GPS Chambai Kohat — Student Portal</p>
                      <p className="text-base tabular-nums">
                        0123456789 • 25-Mar-2026 • Rs. 45,800
                      </p>
                    </div>
                  </div>
                </div>

                {/* Combined Mixed Live Preview */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {lang === 'ur'
                        ? 'ملا جلا لائیو پروویو (اردو + انگلش + نمبرز)'
                        : 'Combined Live Preview (Urdu + English + Numbers)'}
                    </span>
                    <button
                      type="button"
                      data-testid="apply-dual-fonts-btn"
                      onClick={() =>
                        void applyDualFontsGlobally(
                          urduFontId,
                          englishFontId,
                          urduBold,
                          englishBold,
                          urduLineHeight
                        )
                      }
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5"
                    >
                      <Check size={14} />
                      <span>{lang === 'ur' ? 'فونٹس پوری ایپ پر لاگو کریں' : 'Apply Fonts Globally'}</span>
                    </button>
                  </div>
                  <p className="text-base text-slate-900 dark:text-slate-100 leading-relaxed">
                    کلاس 5th • داخلہ نمبر 0421 • تاریخ 25-Mar-2026 • کل طلبہ 148 • GPS Chambai Kohat
                  </p>
                </div>
              </div>
            )}

            {/* ===== TAB 5: FULL CARD CUSTOMIZATION STUDIO (INLINE, BARE — NO DUPLICATE HEADER) ===== */}
            {activeTab === 'customize' && (
              <HomeCustomizationModal
                ref={studioRef}
                embedded
                bare
                isOpen
                cardsMeta={cardsMeta}
                onCustomizationApplied={(updated: AppCustomizationSettings) => {
                  setCustomization(updated);
                  setStatusNotice(
                    lang === 'ur'
                      ? 'کارڈ کسٹمائزیشن محفوظ کر دی گئی۔'
                      : 'Card customization saved.'
                  );
                }}
                lang={lang}
              />
            )}
          </div>
        </div>
      </div>

      {/* INLINE CONFIRM RESET ALL DIALOG (Never window.confirm) */}
      {confirmResetAllOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-5 border-2 border-rose-600 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle size={24} className="shrink-0" />
              <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                {lang === 'ur'
                  ? 'تمام ڈسپلے اور تھیم سیٹنگز ری سیٹ کریں؟'
                  : 'Reset All Display & Theme Settings?'}
              </h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold leading-relaxed">
              {lang === 'ur'
                ? 'وال پیپر، کارڈ اسٹائل، ڈے/نائٹ موڈ، ہیڈر رنگ، کارڈ کسٹمائزیشن اور اردو/انگلش فونٹس ڈیفالٹ پر بحال ہو جائیں گے۔ طلبہ اور اسکول کا ریکارڈ محفوظ رہے گا۔'
                : 'This restores wallpaper, card styles, Day/Night mode, header color, card customizations, and global Urdu/English fonts to defaults. All student and school records remain safe.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetAllOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-black"
              >
                {lang === 'ur' ? 'کینسل' : 'Cancel'}
              </button>
              <button
                type="button"
                data-testid="confirm-display-theme-reset-all"
                onClick={() => void handleConfirmResetAll()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                {lang === 'ur' ? 'جی ہاں، ری سیٹ آل' : 'Yes, Reset All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
