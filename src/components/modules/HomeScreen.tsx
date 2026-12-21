import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Trash2,
  FolderInput,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  DeviceFrameMode,
} from '../../types';
import { StorageService, DEFAULT_CUSTOMIZATION } from '../../services/storage';
import { AppThemeMode, ThemeService } from '../../services/themeService';
import { DISTINCT_HOME_CARD_THEMES } from '../../services/homeCardThemeManager';
import { FontManager } from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import {
  DESKTOP_MODE,
  normalizeDeviceMode,
  TABLET_MODE,
} from '../../services/deviceLayoutManager';
import {
  MonoAdmissionsIcon,
  MonoQrAttendanceIcon,
  MonoStaffDataIcon,
  MonoGalleryIcon,
  MonoPdfEbookIcon,
  MonoOthersIcon,
  MonoAiIcon,
  MonoStudentsIcon,
  MonoExamIcon,
  MonoOfficeDataIcon,
  RenderModuleIcon,
} from '../common/MonochromeIcons';
import { HOME_REFERENCE_ICON_MAP } from '../common/HomeReferenceIcons';
import { useViewMode } from '../common/ViewModeToggle';
import {
  HomeCustomizationModal,
  CustomizableCardMeta,
} from './HomeCustomizationModal';
import {
  CORE_SYSTEM_MODULES,
  getActiveModulesForLocation,
  saveModuleDeletion,
  ModuleManagerModal,
} from '../common/ModuleManagerModal';
import { EducationPortalButtons } from '../common/EducationPortalButtons';
import { HomeStudentFloatingSearch } from '../common/HomeStudentFloatingSearch';
import { DashboardSection } from './DashboardModule';
import {
  buildModuleCardSurfaceStyle,
  getCardFinishOverlayStyle,
} from '../../utils/glassCardStyle';
import {
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  resolveCardVisualFinish,
  resolveDashboardPreset,
} from '../../data/dashboardWallpaperPresets';

interface HomeScreenProps {
  onNavigate: (screen: ActiveScreen) => void;
  lang: 'en' | 'ur';
  deviceMode?: DeviceFrameMode;
}

export interface HomeModuleCardDef {
  id: ActiveScreen;
  customKey: string;
  en: string;
  ur: string;
  desc: string;
  defaultGradientFrom: string;
  defaultGradientTo: string;
  shadowColor: string;
  Icon: React.FC<{ size?: number; className?: string }>;
}

/**
 * Exact 10 Home Screen module cards matching GPS Chambai Kohat reference design
 * (`Screenshot_20261211_141822_GPS Chambai.jpg`):
 * Row 1: Students Records (#1D5AEF) | Daily Attendance (#DC1414)
 * Row 2: Staff Data (#058A07)       | Classes (#B2B508)
 * Row 3: AI Teaching Suite (#742BD9)| Gallery (#EC1C6E)
 * Row 4: Books & Guides (#0099CC)   | Exam (#E89704)
 * Row 5: Office Data (#9C4C03)      | Others (#525659)
 */
export const HOME_MODULES: HomeModuleCardDef[] = [
  {
    id: 'admission',
    customKey: 'admission',
    en: 'Students Records',
    ur: 'طلبہ ریکارڈ',
    desc: 'New Admission, Students Record, Monthly Admission, Daily Enrollment & Uploading',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.admission.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.admission.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission.shadowColor,
    Icon: MonoAdmissionsIcon,
  },
  {
    id: 'other_attendance',
    customKey: 'other_attendance',
    en: 'Daily Attendance',
    ur: 'روزانہ حاضری',
    desc: 'Teacher Attendance, Students Attendance & QR Attendance',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_attendance.shadowColor,
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'staff',
    customKey: 'staff',
    en: 'Staff Data',
    ur: 'اسٹاف ڈیٹا',
    desc: 'Teachers, Documents & Certificates',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.staff.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.staff.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.staff.shadowColor,
    Icon: MonoStaffDataIcon,
  },
  {
    id: 'classes',
    customKey: 'classes',
    en: 'Classes',
    ur: 'کلاسز',
    desc: 'Class, Certificate Issue, Struck Off, Lesson Plans & Student Diary',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.classes.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.classes.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.classes.shadowColor,
    Icon: MonoStudentsIcon,
  },
  {
    id: 'other_ai',
    customKey: 'other_ai',
    en: 'AI Teaching Suite',
    ur: 'مصنوعی ذہانت (AI)',
    desc: 'Worksheet, Lesson & Quiz Generator',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.other_ai.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.other_ai.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_ai.shadowColor,
    Icon: MonoAiIcon,
  },
  {
    id: 'gallery',
    customKey: 'gallery',
    en: 'Gallery',
    ur: 'گیلری',
    desc: 'Images, Classroom Videos & Full-Screen Camera Studio',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.gallery.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.gallery.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.gallery.shadowColor,
    Icon: MonoGalleryIcon,
  },
  {
    id: 'books',
    customKey: 'books',
    en: 'Books & Guides',
    ur: 'کتابیں اور گائیڈز',
    desc: 'Textbooks, Teacher Guides & Book Demand Library',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.books.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.books.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.books.shadowColor,
    Icon: MonoPdfEbookIcon,
  },
  {
    id: 'exam_hub',
    customKey: 'exam_hub',
    en: 'Exam',
    ur: 'امتحانات',
    desc: '1st Semester Exam, 2nd Semester Exam, Time Table & Result',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.exam_hub.shadowColor,
    Icon: MonoExamIcon,
  },
  {
    id: 'office_data_hub',
    customKey: 'office_data_hub',
    en: 'Office Data',
    ur: 'آفس ڈیٹا',
    desc: 'SSR, PTC Funds & Office Data and Orders',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.office_data_hub.shadowColor,
    Icon: MonoOfficeDataIcon,
  },
  {
    id: 'other',
    customKey: 'other',
    en: 'Others',
    ur: 'دیگر',
    desc: 'Module Management & Future Modules',
    defaultGradientFrom: DISTINCT_HOME_CARD_THEMES.other.gradientFrom,
    defaultGradientTo: DISTINCT_HOME_CARD_THEMES.other.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other.shadowColor,
    Icon: MonoOthersIcon,
  },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigate,
  lang,
  deviceMode = 'mobile',
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [viewMode] = useViewMode(
    'home_screen',
    customization.homeViewMode || 'grid'
  );
  const [themeMode, setThemeMode] = useState<AppThemeMode>(() => ThemeService.getThemeMode());
  const [isRearranging, setIsRearranging] = useState<boolean>(() => {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('gps_home_move_mode') === '1') {
        sessionStorage.removeItem('gps_home_move_mode');
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });
  const [isDeleteMode] = useState(false);
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [moduleModalTab, setModuleModalTab] = useState<'create' | 'move' | 'delete'>('create');
  const [preselectedModuleId, setPreselectedModuleId] = useState<string | undefined>(undefined);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [typographyRevision, setTypographyRevision] = useState(0);

  useEffect(() => {
    const refresh = () => {
      const next = StorageService.getCustomization();
      setCustomization(next);
    };
    const onThemeChange = () => setThemeMode(ThemeService.getThemeMode());
    const onEnterRearrange = () => setIsRearranging(true);
    const onFontChange = () => setTypographyRevision((r) => r + 1);
    window.addEventListener('gps-customization-updated', refresh);
    window.addEventListener('gps-theme-changed', onThemeChange);
    window.addEventListener('gps-enter-home-rearrange', onEnterRearrange);
    window.addEventListener('gps-typography-updated', onFontChange);
    window.addEventListener('gps-custom-fonts-updated', onFontChange);
    window.addEventListener('gps-font-preferences-updated', onFontChange);
    return () => {
      window.removeEventListener('gps-customization-updated', refresh);
      window.removeEventListener('gps-theme-changed', onThemeChange);
      window.removeEventListener('gps-enter-home-rearrange', onEnterRearrange);
      window.removeEventListener('gps-typography-updated', onFontChange);
      window.removeEventListener('gps-custom-fonts-updated', onFontChange);
      window.removeEventListener('gps-font-preferences-updated', onFontChange);
    };
  }, []);

  const allAvailableFonts = useMemo(
    () => CustomFontService.getAllAvailableFonts(),
    [typographyRevision]
  );
  const activeFontPrefs = useMemo(
    () => CustomFontService.getFontPreferences(),
    [typographyRevision]
  );
  const activeTypographyState = useMemo(
    () => FontManager.getTypographyState(),
    [typographyRevision, customization]
  );

  const allCustomizableCardsMeta: CustomizableCardMeta[] = useMemo(() => {
    const seen = new Set<string>();
    const list: CustomizableCardMeta[] = [];
    for (const m of CORE_SYSTEM_MODULES) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      list.push({
        id: m.id,
        key: m.customKey,
        group: 'Home Screen' as const,
        defaultEn: m.en,
        defaultUr: m.ur,
        defaultDesc: m.desc,
        defaultFrom: m.gradientFrom,
        defaultTo: m.gradientTo,
        DefaultIcon: m.Icon,
      });
    }
    return list;
  }, []);

  const orderedModules: HomeModuleCardDef[] = useMemo(() => {
    return getActiveModulesForLocation(customization, 'home').map((item) => ({
      id: item.id,
      customKey: item.customKey,
      en: item.en,
      ur: item.ur,
      desc: item.desc,
      defaultGradientFrom: item.gradientFrom,
      defaultGradientTo: item.gradientTo,
      shadowColor: item.shadowColor,
      Icon: item.Icon,
    }));
  }, [customization]);

  const handleOpenModuleModal = (
    tab: 'create' | 'move' | 'delete',
    targetModId?: string
  ) => {
    setPreselectedModuleId(targetModId);
    setModuleModalTab(tab);
    setModuleModalOpen(true);
  };

  const handleDeleteCardDirect = (modId: string) => {
    if (modId === 'other') return;
    const updated = saveModuleDeletion(customization, modId, false);
    setCustomization(updated);
  };

  const handleReorderModules = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const currentOrder = orderedModules.map((m) => m.id);
    const fromIdx = currentOrder.indexOf(fromId as ActiveScreen);
    const toIdx = currentOrder.indexOf(toId as ActiveScreen);
    if (fromIdx < 0 || toIdx < 0) return;
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);
    const updated: AppCustomizationSettings = {
      ...customization,
      homeCardOrder: nextOrder,
    };
    setCustomization(updated);
    StorageService.saveCustomization(updated);
  };

  const handleMoveIndex = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= orderedModules.length) return;
    const currentOrder = orderedModules.map((m) => m.id);
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    const updated: AppCustomizationSettings = {
      ...customization,
      homeCardOrder: nextOrder,
    };
    setCustomization(updated);
    StorageService.saveCustomization(updated);
  };

  const handleResetCardOrder = () => {
    const updated: AppCustomizationSettings = {
      ...customization,
      homeCardOrder: [...(DEFAULT_CUSTOMIZATION.homeCardOrder || [])],
    };
    setCustomization(updated);
    StorageService.saveCustomization(updated);
  };

  const activeDeviceMode = normalizeDeviceMode(deviceMode);

  const cardHeightClass =
    customization.cardSize === 'compact'
      ? activeDeviceMode === DESKTOP_MODE
        ? 'min-h-[88px]'
        : activeDeviceMode === TABLET_MODE
        ? 'min-h-[84px]'
        : 'min-h-[78px]'
      : customization.cardSize === 'spacious'
      ? activeDeviceMode === DESKTOP_MODE
        ? 'min-h-[110px]'
        : activeDeviceMode === TABLET_MODE
        ? 'min-h-[104px]'
        : 'min-h-[96px]'
      : activeDeviceMode === DESKTOP_MODE
      ? 'min-h-[100px]'
      : activeDeviceMode === TABLET_MODE
      ? 'min-h-[94px]'
      : 'min-h-[86px]';

  const effectiveCols =
    viewMode === 'list'
      ? activeDeviceMode === DESKTOP_MODE || activeDeviceMode === TABLET_MODE
        ? 2
        : 1
      : activeDeviceMode === DESKTOP_MODE
      ? 4
      : activeDeviceMode === TABLET_MODE
      ? 3
      : 2;

  const gridColsClass =
    effectiveCols === 4
      ? 'grid-cols-4'
      : effectiveCols === 3
      ? 'grid-cols-3'
      : effectiveCols === 2
      ? 'grid-cols-2'
      : 'grid-cols-1';

  const maxContainerClass =
    activeDeviceMode === DESKTOP_MODE
      ? 'max-w-7xl'
      : activeDeviceMode === TABLET_MODE
      ? 'max-w-5xl'
      : 'max-w-xl';

  const isDarkTheme = themeMode === 'night' || customization.themeMode === 'dark';
  const wpConfig = customization.wallpaperConfig;
  const dashWpConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };
  const useUnifiedBg = dashWpConfig.applyBackgroundEverywhere !== false;
  const activeHomeFinish = resolveCardVisualFinish(dashWpConfig, 'home');
  const finishOverlayStyle = getCardFinishOverlayStyle(activeHomeFinish);
  const glassOpacityPct = dashWpConfig.cardGlassOpacity ?? 36;
  const homeScreenWallpaperUrl =
    !useUnifiedBg &&
    (customization.homeWallpaperUrl ||
      (wpConfig?.targetMode === 'home_screen' ? wpConfig?.url : '') ||
      '');
  const homePresetId = wpConfig?.presetId || 'theme_default';
  const homeGradientPreset =
    !useUnifiedBg &&
    !homeScreenWallpaperUrl &&
    homePresetId !== 'theme_default' &&
    homePresetId !== 'solid' &&
    homePresetId !== 'custom'
      ? resolveDashboardPreset(homePresetId)
      : null;
  const homeSolidBgColor =
    wpConfig?.bgColor || customization.homeBgColor || '';

  return (
    <div
      data-testid="home-screen-root"
      data-device-mode={activeDeviceMode}
      data-home-card-style={activeHomeFinish}
      className={`relative ${
        activeDeviceMode === DESKTOP_MODE
          ? 'px-5 pt-3 pb-6'
          : activeDeviceMode === TABLET_MODE
          ? 'px-4 pt-2.5 pb-5'
          : 'px-2.5 pt-2 pb-5'
      } flex flex-col justify-between min-h-full select-none overflow-x-clip ${
        isDarkTheme ? 'text-slate-100' : ''
      }`}
      style={{
        background: useUnifiedBg
          ? 'transparent'
          : homeGradientPreset
          ? homeGradientPreset.cssBackground
          : homeSolidBgColor
          ? homeSolidBgColor
          : isDarkTheme
          ? '#0f172a'
          : '#F4F5F8',
      }}
    >
      {/* Optional Home Screen Background Wallpaper Layer when Unified Backdrop is off */}
      {homeScreenWallpaperUrl && (
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
          <img
            src={homeScreenWallpaperUrl}
            alt=""
            style={{
              objectFit: wpConfig?.fit || 'cover',
              filter: `blur(${wpConfig?.blur ?? 0}px) brightness(${wpConfig?.brightness ?? 100}%)`,
              opacity: (wpConfig?.opacity ?? 100) / 100,
            }}
            className="w-full h-full"
          />
          <div
            style={{
              backgroundColor: wpConfig?.overlayColor || '#0f172a',
              opacity: (wpConfig?.overlayOpacity ?? 20) / 100,
            }}
            className="absolute inset-0"
          />
        </div>
      )}

      <div className={`relative z-10 w-full ${maxContainerClass} mx-auto flex flex-col gap-3`}>
        {/* ================= SECTION 1: OPENING DASHBOARD (RIGHT AFTER SPLASH SCREEN) ================= */}
        <DashboardSection
          lang={lang}
          deviceMode={activeDeviceMode}
          logoUrl={
            customization.customLogoDataUrl ||
            customization.schoolLogoUrl ||
            '/assets/aistudio/20260903_200547_79893d25.png'
          }
          isDarkTheme={isDarkTheme}
          onNavigate={onNavigate}
        />

        {/* Subtle Scroll Divider: Scroll up to transition smoothly into Home Screen Modules */}
        <div className="flex items-center gap-2 pt-1">
          <div className={`h-px flex-1 ${isDarkTheme ? 'bg-slate-700' : 'bg-slate-300/90'}`} />
          <a
            href="#home-modules-section"
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById('home-modules-section')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase px-2.5 py-1 rounded-lg transition-colors ${
              isDarkTheme
                ? 'text-slate-300 hover:text-white bg-slate-800/80'
                : 'text-slate-600 hover:text-slate-900 bg-white/80 border border-slate-200/80'
            }`}
          >
            <span>{lang === 'ur' ? 'ہوم سکرین ماڈیولز' : 'Home Screen Modules'}</span>
            <ChevronDown size={13} />
          </a>
          <div className={`h-px flex-1 ${isDarkTheme ? 'bg-slate-700' : 'bg-slate-300/90'}`} />
        </div>

        {/* ================= SECTION 2: HOME SCREEN (SEARCH, PORTALS & 3D MODULE CARDS) ================= */}
        <div id="home-modules-section" className="flex flex-col gap-2.5 scroll-mt-2">
          <HomeStudentFloatingSearch
            lang={lang}
            isDarkTheme={isDarkTheme}
            onNavigate={onNavigate}
          />

          <EducationPortalButtons lang={lang} />
        </div>

        {/* Active Card Movement Banner when MOVE CARD mode is toggled */}
        {isRearranging && (
          <div className="bg-amber-400 text-slate-950 px-3 py-2 rounded-2xl text-xs font-black flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <span>
              Card Move Mode Active: Drag any card or use the small buttons above each card to rearrange. Saved automatically!
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetCardOrder}
                className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[10px] font-black flex items-center gap-1"
              >
                <RotateCcw size={11} />
                <span>Default Order</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRearranging(false)}
                className="px-2.5 py-1 rounded-xl bg-white text-slate-900 text-[10px] font-black"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* ================= BAND 3: ALL HOME SCREEN MODULE CARDS (ADAPTS TO MOBILE 2-COL, TABLET 3-COL, DESKTOP 4-COL) ================= */}
        <div
          data-testid="home-cards-grid"
          data-columns={String(effectiveCols)}
          data-device-mode={activeDeviceMode}
          data-card-count={orderedModules.length}
          className={`grid ${gridColsClass}`}
          style={{ gap: `${customization.cardSpacing ?? (activeDeviceMode === DESKTOP_MODE ? 14 : 12)}px` }}
        >
          {orderedModules.map((mod, idx) => {
            const adv = customization.cardAdvancedConfigs?.[mod.customKey] || {};
            const customName = customization.cardCustomNames?.[mod.customKey];
            const displayEn = customName?.en?.trim() || mod.en;
            const displayUr = customName?.ur?.trim() || mod.ur;
            const displayDesc = customName?.desc?.trim() || mod.desc;

            const fromCol =
              adv.gradientFrom ||
              customization.cardColors?.[mod.customKey] ||
              mod.defaultGradientFrom;
            const midCol = adv.gradientMid || '#10b981';
            const toCol =
              adv.gradientTo ||
              customization.cardGradientToColors?.[mod.customKey] ||
              mod.defaultGradientTo;
            const solidCol =
              adv.solidColor ||
              customization.cardColors?.[mod.customKey] ||
              mod.defaultGradientFrom;
            const angle = adv.gradientAngle ?? 135;
            const colorMode = adv.colorMode || 'solid';

            const customBorderColor =
              customization.cardBorderColors?.[mod.customKey] || 'rgba(255,255,255,0.28)';
            const customTextColor = customization.cardTextColors?.[mod.customKey] || '#FFFFFF';
            const borderWidth = customization.cardBorderWidth ?? 1;
            const shadowSetting = adv.shadow || customization.cardShadow || 'md';
            const boxShadowValue =
              shadowSetting === 'none'
                ? 'none'
                : shadowSetting === 'sm'
                ? `0 2px 6px -1px ${mod.shadowColor}`
                : shadowSetting === 'lg'
                ? `0 12px 24px -4px ${mod.shadowColor}, inset 0 1px 1px rgba(255,255,255,0.35)`
                : shadowSetting === 'xl'
                ? `0 16px 32px -4px ${mod.shadowColor}, inset 0 1px 2px rgba(255,255,255,0.45)`
                : `0 8px 18px -4px ${mod.shadowColor}, inset 0 1px 1px rgba(255,255,255,0.35)`;

            const radiusPx = adv.borderRadius ?? customization.cardBorderRadius ?? 16;
            const cardOpacity = (adv.cardOpacity ?? 100) / 100;

            // Resolve individual card typography (MODULE 05 & MODULE 06 4-tier priority hierarchy)
            const cardFonts = FontManager.resolveCardFontStyles(
              mod.id,
              activeTypographyState,
              activeFontPrefs,
              allAvailableFonts
            );
            const effectiveTextColor = cardFonts.textColor || customTextColor;

            const bgStyle: React.CSSProperties = buildModuleCardSurfaceStyle({
              finish: activeHomeFinish,
              fromCol,
              midCol,
              toCol,
              solidCol,
              colorMode,
              gradientType: adv.gradientType,
              angle,
              glassOpacityPercent: glassOpacityPct,
              defaultRadius: radiusPx,
              defaultShadow: boxShadowValue,
              borderWidth,
              customBorderColor,
              customShadowColor: mod.shadowColor,
              textColor: effectiveTextColor,
              cardOpacity,
            });

            // Determine if this card has an individual picture OR a shared wallpaper
            const hasCardWallpaper =
              wpConfig?.url &&
              (wpConfig.targetMode === 'all_cards' ||
                (wpConfig.targetMode === 'selected_cards' &&
                  (wpConfig.selectedCardKeys || []).includes(mod.customKey)));
            const cardPictureSrc =
              adv.pictureUrl || (hasCardWallpaper ? wpConfig?.url : '');
            const cardPicFit = adv.pictureUrl
              ? adv.pictureFit || 'cover'
              : wpConfig?.fit || 'cover';
            const cardPicPos = adv.picturePosition || 'center';
            const cardPicOpacity = adv.pictureUrl
              ? (adv.pictureOpacity ?? 100) / 100
              : (wpConfig?.opacity ?? 100) / 100;
            const cardOverlayCol = adv.pictureUrl
              ? adv.overlayColor || '#000000'
              : wpConfig?.overlayColor || '#0f172a';
            const cardOverlayOp = adv.pictureUrl
              ? (adv.overlayOpacity ?? 35) / 100
              : (wpConfig?.overlayOpacity ?? 25) / 100;

            const hasUserCustomIcon = Boolean(
              customization.customIcons?.[mod.customKey] ||
                customization.cardBuiltInIcons?.[mod.customKey]
            );
            const RefIconComponent =
              HOME_REFERENCE_ICON_MAP[mod.customKey] ||
              HOME_REFERENCE_ICON_MAP[mod.id] ||
              HOME_REFERENCE_ICON_MAP.default_3d;
            const iconSizePx =
              adv.customIconSize ||
              (customization.cardSize === 'compact'
                ? 44
                : customization.cardSize === 'spacious'
                ? 54
                : 48);
            const iconBadgeBg = adv.iconBgColor || '#ffffff';
            const iconBadgeOp = (adv.iconBgOpacity ?? 95) / 100;
            const iconAlignment = adv.iconAlignment || 'left';

            const isBeingDragged = draggedId === mod.id;
            const isDragTarget = dragOverId === mod.id && draggedId !== mod.id;

            const renderCardIconVisual = (listCompact = false) => {
              if (!hasUserCustomIcon && RefIconComponent) {
                return (
                  <div
                    data-testid={`home-card-icon-3d-${mod.id}`}
                    className="shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform duration-200"
                  >
                    <RefIconComponent size={listCompact ? 44 : iconSizePx} />
                  </div>
                );
              }
              return (
                <div
                  style={{
                    backgroundColor: iconBadgeBg,
                    opacity: iconBadgeOp,
                  }}
                  className={`${
                    listCompact ? 'w-10 h-10 rounded-xl' : 'w-11 h-11 rounded-2xl'
                  } shadow-sm flex items-center justify-center border border-black/5 group-hover:scale-105 transition-transform shrink-0`}
                >
                  <RenderModuleIcon
                    moduleKey={mod.customKey}
                    DefaultIcon={mod.Icon}
                    size={Math.min(customization.iconSize || 24, 28)}
                    className="text-black"
                  />
                </div>
              );
            };

            const renderCardPictureLayer = () =>
              cardPictureSrc ? (
                <>
                  <img
                    src={cardPictureSrc}
                    alt=""
                    style={{
                      objectFit: cardPicFit,
                      objectPosition: cardPicPos,
                      opacity: cardPicOpacity,
                      filter:
                        !adv.pictureUrl && hasCardWallpaper
                          ? `blur(${wpConfig?.blur ?? 0}px) brightness(${wpConfig?.brightness ?? 100}%)`
                          : undefined,
                    }}
                    className="absolute inset-0 w-full h-full pointer-events-none z-0"
                  />
                  <div
                    style={{
                      backgroundColor: cardOverlayCol,
                      opacity: cardOverlayOp,
                    }}
                    className="absolute inset-0 pointer-events-none z-0"
                  />
                </>
              ) : null;

            // Optional horizontal action strip above card ONLY when Move/Delete management mode is active (never overlaps titles/icons)
            const renderCardActionStripAbove = () => {
              if (!isRearranging && !(isDeleteMode && mod.id !== 'other')) return null;
              return (
                <div
                  className="mb-1 flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isDeleteMode && mod.id !== 'other' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenModuleModal('move', mod.id)}
                        className="px-2 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-900 text-amber-300 text-[10px] font-bold flex items-center gap-1"
                        title="Move into another module"
                      >
                        <FolderInput size={12} />
                        <span>Move</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCardDirect(mod.id)}
                        className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold flex items-center gap-1"
                        title="Delete Module"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenModuleModal('move', mod.id)}
                        className="px-2 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 shadow-xs"
                        title="Move into another module"
                      >
                        <FolderInput size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveIndex(idx, -1)}
                        className="p-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white shadow-xs"
                        title="Move Left / Up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveIndex(idx, 1)}
                        className="p-1 rounded-lg bg-slate-800 hover:bg-slate-900 text-white shadow-xs"
                        title="Move Right / Down"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </>
                  )}
                </div>
              );
            };

            if (viewMode === 'list') {
              return (
                <div
                  key={mod.id}
                  draggable
                  onDragStart={() => setDraggedId(mod.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(mod.id);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedId) handleReorderModules(draggedId, mod.id);
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`relative transition-all ${
                    isBeingDragged ? 'opacity-60 scale-95' : ''
                  } ${isDragTarget ? 'ring-2 ring-amber-400 rounded-3xl' : ''}`}
                >
                  {renderCardActionStripAbove()}
                  <button
                    type="button"
                    data-testid={`home-card-${mod.id}`}
                    onClick={() => {
                      if (!isRearranging) onNavigate(mod.id);
                    }}
                    style={bgStyle}
                    className="oneui-card-press-wide group relative w-full min-h-[72px] overflow-hidden px-3.5 py-2.5 flex items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-emerald-600 cursor-pointer"
                  >
                    {renderCardPictureLayer()}
                    {finishOverlayStyle && (
                      <div
                        style={finishOverlayStyle}
                        className="absolute inset-0 pointer-events-none z-0"
                        aria-hidden="true"
                      />
                    )}
                    {!cardPictureSrc && (
                      <svg
                        viewBox="0 0 320 90"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        preserveAspectRatio="none"
                      >
                        <path
                          d="M-10,64 C80,28 190,82 330,18 L330,100 L-10,100 Z"
                          fill="rgba(255,255,255,0.12)"
                        />
                      </svg>
                    )}
                    <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
                      {renderCardIconVisual(true)}
                      <div className="min-w-0 flex-1" dir="ltr">
                        <span
                          className="block text-[14.5px] sm:text-[15.5px] font-bold tracking-tight leading-snug truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
                          style={{
                            color: effectiveTextColor,
                            fontFamily: cardFonts.titleStack,
                            fontSize: cardFonts.titleSize ? `${cardFonts.titleSize}px` : undefined,
                            fontWeight: cardFonts.fontWeight,
                            fontStyle: cardFonts.italic ? 'italic' : undefined,
                            textDecoration: cardFonts.underline ? 'underline' : undefined,
                            lineHeight: cardFonts.lineHeight,
                            letterSpacing:
                              typeof cardFonts.letterSpacing === 'number'
                                ? `${cardFonts.letterSpacing}px`
                                : undefined,
                          }}
                        >
                          {displayEn}
                        </span>
                        <p
                          className="text-[11px] font-medium opacity-90 truncate"
                          style={{
                            color: effectiveTextColor,
                            fontFamily: cardFonts.descriptionStack,
                            fontSize: cardFonts.descriptionSize
                              ? `${cardFonts.descriptionSize}px`
                              : undefined,
                            fontWeight: cardFonts.fontWeight,
                            fontStyle: cardFonts.italic ? 'italic' : undefined,
                            lineHeight: cardFonts.lineHeight,
                          }}
                        >
                          {displayDesc}
                        </p>
                      </div>
                    </div>
                    <div className="relative z-10 flex items-center gap-2 shrink-0">
                      <span
                        dir="rtl"
                        lang="ur"
                        className="font-urdu text-[16px] sm:text-[18px] font-semibold leading-[1.7] text-right drop-shadow-[0_1px_3px_rgba(0,0,0,0.22)]"
                        style={{
                          color: effectiveTextColor,
                          fontFamily: cardFonts.subtitleStack,
                          fontSize: cardFonts.subtitleSize
                            ? `${cardFonts.subtitleSize}px`
                            : undefined,
                          fontWeight: cardFonts.fontWeight,
                        }}
                      >
                        {displayUr}
                      </span>
                      <ChevronRight size={18} className="opacity-85 shrink-0" />
                    </div>
                  </button>
                </div>
              );
            }

            return (
              <div
                key={mod.id}
                draggable
                onDragStart={() => setDraggedId(mod.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverId(mod.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId) handleReorderModules(draggedId, mod.id);
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`relative flex flex-col transition-all ${
                  isBeingDragged ? 'opacity-60 scale-95' : ''
                } ${isDragTarget ? 'ring-2 ring-amber-400 rounded-2xl' : ''}`}
              >
                {renderCardActionStripAbove()}
                <button
                  type="button"
                  data-testid={`home-card-${mod.id}`}
                  data-card-radius={radiusPx}
                  onClick={() => {
                    if (!isRearranging) onNavigate(mod.id);
                  }}
                  style={bgStyle}
                  className={`oneui-card-press group relative w-full ${cardHeightClass} overflow-hidden px-2.5 sm:px-3 py-2 flex flex-col justify-between text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-emerald-600 cursor-pointer`}
                >
                  {renderCardPictureLayer()}
                  {finishOverlayStyle && (
                    <div
                      style={finishOverlayStyle}
                      className="absolute inset-0 pointer-events-none z-0"
                      aria-hidden="true"
                    />
                  )}

                  {/* Translucent Curved Wave Bands & Sparkle Accents */}
                  {!cardPictureSrc && (
                    <svg
                      viewBox="0 0 220 110"
                      className="absolute inset-0 w-full h-full pointer-events-none"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M-10,75 C60,40 130,95 230,30 L230,120 L-10,120 Z"
                        fill="rgba(255,255,255,0.13)"
                      />
                      <path
                        d="M70,-10 C115,45 155,75 230,90 L230,-10 Z"
                        fill="rgba(255,255,255,0.10)"
                      />
                      <circle cx="152" cy="26" r="2" fill="rgba(255,255,255,0.82)" />
                      <circle cx="135" cy="40" r="1.5" fill="rgba(255,255,255,0.70)" />
                      <path
                        d="M172 18 L174 23 L179 25 L174 27 L172 32 L170 27 L165 25 L170 23 Z"
                        fill="rgba(255,255,255,0.85)"
                      />
                      <path
                        d="M24 72 L25.2 75 L28.2 76.2 L25.2 77.4 L24 80.4 L22.8 77.4 L19.8 76.2 L22.8 75 Z"
                        fill="rgba(255,255,255,0.8)"
                      />
                    </svg>
                  )}

                  {/* TOP ROW: Preserved 3D Icon (Left) + Jameel Noori Nastaleeq Urdu Title RTL (Right) */}
                  <div
                    className={`relative z-10 flex items-center justify-between gap-1.5 w-full ${
                      iconAlignment === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <div className="shrink-0">
                      {renderCardIconVisual(false)}
                    </div>

                    <div className="min-w-0 flex-1 flex justify-end">
                      <span
                        dir="rtl"
                        lang="ur"
                        className="font-urdu block text-[14.5px] sm:text-[16.5px] font-semibold leading-[1.7] text-right break-words drop-shadow-[0_1px_2.5px_rgba(0,0,0,0.22)]"
                        style={{
                          color: effectiveTextColor,
                          fontFamily: cardFonts.subtitleStack,
                          fontSize: cardFonts.subtitleSize
                            ? `${cardFonts.subtitleSize}px`
                            : undefined,
                          fontWeight: cardFonts.fontWeight,
                        }}
                      >
                        {displayUr}
                      </span>
                    </div>
                  </div>

                  {/* BOTTOM ROW: Crisp White English Title LTR (Bottom-Left) */}
                  <div className="relative z-10 w-full mt-0.5" dir="ltr" lang="en">
                    <span
                      className="block text-[12.5px] sm:text-[13.5px] font-bold tracking-[-0.01em] leading-tight text-left truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.20)]"
                      style={{
                        color: effectiveTextColor,
                        fontFamily: cardFonts.titleStack,
                        fontSize: cardFonts.titleSize ? `${cardFonts.titleSize}px` : undefined,
                        fontWeight: cardFonts.fontWeight,
                        fontStyle: cardFonts.italic ? 'italic' : undefined,
                        textDecoration: cardFonts.underline ? 'underline' : undefined,
                        lineHeight: cardFonts.lineHeight,
                        letterSpacing:
                          typeof cardFonts.letterSpacing === 'number'
                            ? `${cardFonts.letterSpacing}px`
                            : undefined,
                      }}
                    >
                      {displayEn}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom 4 control buttons (GPS Chambai Storage, Move, List, Customize) relocated into Other module (Prompt 06) */}

      {/* ================= COMPLETE HOME SCREEN CUSTOMIZATION MODAL ================= */}
      <HomeCustomizationModal
        isOpen={isCustomizeModalOpen}
        onClose={() => setIsCustomizeModalOpen(false)}
        lang={lang}
        cardsMeta={allCustomizableCardsMeta}
        onCustomizationApplied={(updated) => setCustomization(updated)}
      />

      {/* ================= CREATE / MOVE / DELETE MODULE MODAL ================= */}
      <ModuleManagerModal
        isOpen={moduleModalOpen}
        onClose={() => setModuleModalOpen(false)}
        initialTab={moduleModalTab}
        defaultTargetLocation="home"
        preselectedModuleId={preselectedModuleId}
        lang={lang}
        customization={customization}
        onUpdated={(updated) => setCustomization(updated)}
      />
    </div>
  );
};
