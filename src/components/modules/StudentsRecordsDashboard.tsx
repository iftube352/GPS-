import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  QrCode,
  Table2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  DeviceFrameMode,
} from '../../types';
import { StorageService } from '../../services/storage';
import {
  DISTINCT_HOME_CARD_THEMES,
  HomeCardThemeManager,
} from '../../services/homeCardThemeManager';
import { FontManager } from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';
import {
  DESKTOP_MODE,
  normalizeDeviceMode,
  TABLET_MODE,
} from '../../services/deviceLayoutManager';
import { HOME_REFERENCE_ICON_MAP } from '../common/HomeReferenceIcons';
import { RenderModuleIcon } from '../common/MonochromeIcons';
import { getActiveModulesForLocation } from '../common/ModuleManagerModal';
import {
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  resolveCardVisualFinish,
} from '../../data/dashboardWallpaperPresets';
import {
  buildModuleCardSurfaceStyle,
  getCardFinishOverlayStyle,
} from '../../utils/glassCardStyle';

interface StudentsRecordsDashboardProps {
  lang: 'en' | 'ur';
  deviceMode?: DeviceFrameMode;
  onNavigate?: (module: ActiveScreen) => void;
  onSelectModule?: (module: ActiveScreen) => void;
  onBackToHome?: () => void;
}

interface StudentsRecordsCardboxModule {
  id: ActiveScreen;
  customKey: string;
  en: string;
  ur: string;
  desc: string;
  gradientFrom: string;
  gradientTo: string;
  shadowColor?: string;
  Icon: React.FC<{ size?: number; className?: string }>;
}

const STUDENTS_RECORDS_ORDER = [
  'admission_new_admission',
  'admission_students_record',
  'admission_monthly_new',
  'admission_daily_enrollment',
  'admission_uploading',
];

const STUDENTS_RECORDS_FALLBACK_CARDS: StudentsRecordsCardboxModule[] = [
  {
    id: 'admission_new_admission',
    customKey: 'admission_new_admission',
    en: 'New Admission',
    ur: 'نیا داخلہ',
    desc: '18-Field Official Admission Form & Photo Capture',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_new_admission.shadowColor,
    Icon: UserPlus,
  },
  {
    id: 'admission_students_record',
    customKey: 'admission_students_record',
    en: 'Students Record',
    ur: 'طلبہ ریکارڈ',
    desc: 'Admission Register, QR ID Cards & Profiles',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_students_record.shadowColor,
    Icon: QrCode,
  },
  {
    id: 'admission_monthly_new',
    customKey: 'admission_monthly_new',
    en: 'Monthly New Admission',
    ur: 'ماہانہ نیا داخلہ',
    desc: 'Editable Class-Wise Monthly Admission & A4 Export',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.shadowColor,
    Icon: Table2,
  },
  {
    id: 'admission_daily_enrollment',
    customKey: 'admission_daily_enrollment',
    en: 'Daily Enrollment',
    ur: 'روزانہ اندراج',
    desc: 'Daily Enrollment Entry (F/G/P/D), Class & Gender',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.shadowColor,
    Icon: CalendarDays,
  },
  {
    id: 'admission_uploading',
    customKey: 'admission_uploading',
    en: 'Uploading',
    ur: 'اپلوڈنگ',
    desc: 'Sample Excel/CSV to Phone Storage & Bulk Student Import',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_uploading.shadowColor,
    Icon: Upload,
  },
];

export const StudentsRecordsDashboard: React.FC<StudentsRecordsDashboardProps> = ({
  lang,
  deviceMode = 'mobile',
  onNavigate,
  onSelectModule,
  onBackToHome,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [typographyRevision, setTypographyRevision] = useState(0);

  const handleOpenModule = (mod: ActiveScreen) => {
    if (onNavigate) {
      onNavigate(mod);
    } else if (onSelectModule) {
      onSelectModule(mod);
    }
  };

  const handleBack = () => {
    if (onBackToHome) {
      onBackToHome();
    } else {
      handleOpenModule('home');
    }
  };

  useEffect(() => {
    const handleRefresh = () => {
      setCustomization(StorageService.getCustomization());
    };
    const handleFontChange = () => setTypographyRevision((r) => r + 1);
    window.addEventListener('gps-customization-updated', handleRefresh);
    window.addEventListener('gps-typography-updated', handleFontChange);
    window.addEventListener('gps-custom-fonts-updated', handleFontChange);
    window.addEventListener('gps-font-preferences-updated', handleFontChange);
    return () => {
      window.removeEventListener('gps-customization-updated', handleRefresh);
      window.removeEventListener('gps-typography-updated', handleFontChange);
      window.removeEventListener('gps-custom-fonts-updated', handleFontChange);
      window.removeEventListener('gps-font-preferences-updated', handleFontChange);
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

  const allRecordCards: StudentsRecordsCardboxModule[] = useMemo(() => {
    const locationItems = getActiveModulesForLocation(customization, 'admission');
    const byId = new Map<string, StudentsRecordsCardboxModule>();
    for (const item of locationItems) {
      byId.set(item.id, {
        id: item.id,
        customKey: item.customKey,
        en: item.en,
        ur: item.ur,
        desc: item.desc,
        gradientFrom: item.gradientFrom,
        gradientTo: item.gradientTo,
        shadowColor: item.shadowColor,
        Icon: item.Icon,
      });
    }

    const ordered: StudentsRecordsCardboxModule[] = [];
    const seen = new Set<string>();

    const fallbackById = new Map(STUDENTS_RECORDS_FALLBACK_CARDS.map((c) => [c.id as string, c]));
    for (const id of STUDENTS_RECORDS_ORDER) {
      const found = byId.get(id) || fallbackById.get(id);
      if (found) {
        ordered.push(found);
        seen.add(id);
      }
    }
    for (const item of byId.values()) {
      if (!seen.has(item.id)) {
        ordered.push(item);
        seen.add(item.id);
      }
    }

    return ordered;
  }, [customization]);

  const activeDeviceMode = normalizeDeviceMode(deviceMode);
  const isListMode = customization.homeViewMode === 'list';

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

  const effectiveCols = isListMode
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

  const wpConfig = customization.wallpaperConfig;
  const dashWpConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };
  const useUnifiedBg = dashWpConfig.applyBackgroundEverywhere !== false;
  const activeCardFinish = resolveCardVisualFinish(dashWpConfig, 'other');
  const finishOverlayStyle = getCardFinishOverlayStyle(activeCardFinish);
  const glassOpacityPct = dashWpConfig.cardGlassOpacity ?? 36;

  return (
    <div
      data-testid="students-records-dashboard"
      data-device-mode={activeDeviceMode}
      data-other-card-style={activeCardFinish}
      className={`pb-28 min-h-full select-none ${
        useUnifiedBg ? 'bg-transparent' : 'bg-[#F4F5F8] dark:bg-slate-950'
      }`}
      style={{
        backgroundColor: useUnifiedBg
          ? 'transparent'
          : customization.homeBgColor || undefined,
      }}
    >
      {/* Top Header */}
      <div className="bg-gradient-to-r from-[#1D4ED8] to-[#1E40AF] text-white px-4 py-3.5 shadow-sm">
        <div className={`${maxContainerClass} mx-auto flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              className="w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0 cursor-pointer"
              aria-label="Back to Home"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                {lang === 'ur' ? 'طلبہ ریکارڈ (Students Records)' : 'Students Records'}
              </h1>
              <p className="text-[11px] text-blue-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'نیا داخلہ • طلبہ ریکارڈ • ماہانہ نیا داخلہ • روزانہ اندراج • اپلوڈنگ'
                  : 'New Admission • Students Record • Monthly New Admission • Daily Enrollment • Uploading'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Exact Home-Style 3D Cardbox Grid */}
      <div
        className={`${maxContainerClass} mx-auto ${
          activeDeviceMode === DESKTOP_MODE
            ? 'px-5 pt-4'
            : activeDeviceMode === TABLET_MODE
            ? 'px-4 pt-3.5'
            : 'px-2.5 pt-3'
        }`}
      >
        <div
          data-testid="students-records-cardbox-grid"
          data-columns={String(effectiveCols)}
          data-card-count={allRecordCards.length}
          className={`grid ${gridColsClass}`}
          style={{
            gap: `${customization.cardSpacing ?? (activeDeviceMode === DESKTOP_MODE ? 14 : 12)}px`,
          }}
        >
          {allRecordCards.map((card) => {
            const adv = customization.cardAdvancedConfigs?.[card.customKey] || {};
            const defaultTheme = HomeCardThemeManager.getCardTheme(card.customKey);

            const fromCol =
              adv.gradientFrom ||
              customization.cardColors?.[card.customKey] ||
              defaultTheme.gradientFrom ||
              card.gradientFrom;
            const midCol = adv.gradientMid || '#10b981';
            const toCol =
              adv.gradientTo ||
              customization.cardGradientToColors?.[card.customKey] ||
              defaultTheme.gradientTo ||
              card.gradientTo;
            const solidCol =
              adv.solidColor ||
              customization.cardColors?.[card.customKey] ||
              defaultTheme.gradientFrom ||
              card.gradientFrom;
            const shadowCol =
              card.shadowColor || defaultTheme.shadowColor || 'rgba(29, 78, 216, 0.34)';
            const angle = adv.gradientAngle ?? 135;
            const colorMode = adv.colorMode || 'solid';

            const customBorderColor =
              customization.cardBorderColors?.[card.customKey] || 'rgba(255,255,255,0.28)';
            const customTextColor = customization.cardTextColors?.[card.customKey] || '#FFFFFF';
            const borderWidth = customization.cardBorderWidth ?? 1;
            const shadowSetting = adv.shadow || customization.cardShadow || 'md';
            const boxShadowValue =
              shadowSetting === 'none'
                ? 'none'
                : shadowSetting === 'sm'
                ? `0 2px 6px -1px ${shadowCol}`
                : shadowSetting === 'lg'
                ? `0 12px 24px -4px ${shadowCol}, inset 0 1px 1px rgba(255,255,255,0.35)`
                : shadowSetting === 'xl'
                ? `0 16px 32px -4px ${shadowCol}, inset 0 1px 2px rgba(255,255,255,0.45)`
                : `0 8px 18px -4px ${shadowCol}, inset 0 1px 1px rgba(255,255,255,0.35)`;

            const radiusPx = adv.borderRadius ?? customization.cardBorderRadius ?? 16;
            const cardOpacity = (adv.cardOpacity ?? 100) / 100;

            const cardFonts = FontManager.resolveCardFontStyles(
              card.id,
              activeTypographyState,
              activeFontPrefs,
              allAvailableFonts
            );
            const effectiveTextColor = cardFonts.textColor || customTextColor;

            const bgStyle: React.CSSProperties = buildModuleCardSurfaceStyle({
              finish: activeCardFinish,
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
              customShadowColor: shadowCol,
              textColor: effectiveTextColor,
              cardOpacity,
            });

            const customName = customization.cardCustomNames?.[card.customKey];
            const displayEn = customName?.en?.trim() || card.en;
            const displayUr = customName?.ur?.trim() || card.ur;
            const displayDesc = customName?.desc?.trim() || card.desc;

            const hasCardWallpaper =
              wpConfig?.url &&
              (wpConfig.targetMode === 'all_cards' ||
                (wpConfig.targetMode === 'selected_cards' &&
                  (wpConfig.selectedCardKeys || []).includes(card.customKey)));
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
              customization.customIcons?.[card.customKey] ||
                customization.cardBuiltInIcons?.[card.customKey]
            );
            const RefIconComponent =
              HOME_REFERENCE_ICON_MAP[card.customKey] ||
              HOME_REFERENCE_ICON_MAP[card.id] ||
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

            const renderCardIconVisual = (listCompact = false) => {
              if (!hasUserCustomIcon && RefIconComponent) {
                return (
                  <div className="shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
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
                    moduleKey={card.customKey}
                    DefaultIcon={card.Icon}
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

            if (isListMode) {
              return (
                <button
                  key={card.id}
                  type="button"
                  data-testid={`students-records-cardbox-${card.id}`}
                  onClick={() => handleOpenModule(card.id)}
                  style={bgStyle}
                  className="oneui-card-press-wide group relative w-full min-h-[72px] overflow-hidden px-3.5 py-2.5 flex items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-blue-600 cursor-pointer"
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
                      aria-hidden="true"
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
              );
            }

            return (
              <button
                key={card.id}
                type="button"
                data-testid={`students-records-cardbox-${card.id}`}
                data-card-radius={radiusPx}
                onClick={() => handleOpenModule(card.id)}
                style={bgStyle}
                className={`oneui-card-press group relative w-full ${cardHeightClass} overflow-hidden px-2.5 sm:px-3 py-2 flex flex-col justify-between text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-blue-600 cursor-pointer`}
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

                <div
                  className={`relative z-10 flex items-center justify-between gap-1.5 w-full ${
                    iconAlignment === 'right' ? 'flex-row-reverse' : ''
                  }`}
                >
                  <div className="shrink-0">{renderCardIconVisual(false)}</div>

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
            );
          })}
        </div>
      </div>
    </div>
  );
};
