import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FolderInput,
  FolderOpen,
  LayoutGrid,
  PlusCircle,
  Share2,
  Trash2,
  Type,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  DeviceFrameMode,
} from '../../../types';
import { StorageService } from '../../../services/storage';
import { HomeCardThemeManager } from '../../../services/homeCardThemeManager';
import { FontManager } from '../../../services/fontManager';
import { CustomFontService } from '../../../services/customFontService';
import {
  DESKTOP_MODE,
  normalizeDeviceMode,
  TABLET_MODE,
} from '../../../services/deviceLayoutManager';
import { HOME_REFERENCE_ICON_MAP } from '../../common/HomeReferenceIcons';
import { RenderModuleIcon } from '../../common/MonochromeIcons';
import { getActiveModulesForLocation } from '../../common/ModuleManagerModal';
import {
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  resolveCardVisualFinish,
} from '../../../data/dashboardWallpaperPresets';
import {
  buildModuleCardSurfaceStyle,
  getCardFinishOverlayStyle,
} from '../../../utils/glassCardStyle';

interface OtherDashboardProps {
  lang: 'en' | 'ur';
  deviceMode?: DeviceFrameMode;
  onNavigate?: (module: ActiveScreen) => void;
  onSelectModule?: (module: ActiveScreen) => void;
  onBackToHome?: () => void;
}

interface ApprovedOtherCardModule {
  id: ActiveScreen;
  customKey: string;
  en: string;
  ur: string;
  subtitle: string;
  desc: string;
  gradientFrom: string;
  gradientTo: string;
  shadowColor?: string;
  Icon: React.FC<{ size?: number; className?: string }>;
}

/**
 * APPROVED LIST OF CORE HOME-STYLE CARDBOX MODULES IN THE OTHER MODULE:
 * 1. List Grid      (other_list_grid)
 * 2. Font           (other_font)
 * 3. Export         (other_export)
 * 4. Create         (other_create)
 * 5. Move           (other_move)
 * 6. Delete         (other_delete)
 */
export const APPROVED_OTHER_CARDBOX_MODULES: ApprovedOtherCardModule[] = [
  {
    id: 'other_list_grid',
    customKey: 'other_list_grid',
    en: 'List Grid',
    ur: 'لسٹ اور گرڈ',
    subtitle: 'List & Grid Display Layout',
    desc: 'List & Grid Display Layout',
    gradientFrom: '#2563EB',
    gradientTo: '#1D4ED8',
    Icon: LayoutGrid,
  },
  {
    id: 'other_font',
    customKey: 'other_font',
    en: 'Font',
    ur: 'فونٹ',
    subtitle: 'Simple App-Wide Font Changer',
    desc: 'Simple App-Wide Font Changer',
    gradientFrom: '#D97706',
    gradientTo: '#B45309',
    Icon: Type,
  },
  {
    id: 'other_export',
    customKey: 'other_export',
    en: 'Export',
    ur: 'ایکسپورٹ',
    subtitle: 'Export Database, Files & Reports',
    desc: 'Export Database, Files & Reports',
    gradientFrom: '#0284C7',
    gradientTo: '#0369A1',
    Icon: Share2,
  },
  {
    id: 'other_create',
    customKey: 'other_create',
    en: 'Create',
    ur: 'بنائیں',
    subtitle: 'Create Custom Cardbox Modules',
    desc: 'Create Custom Cardbox Modules',
    gradientFrom: '#059669',
    gradientTo: '#047857',
    Icon: PlusCircle,
  },
  {
    id: 'other_move',
    customKey: 'other_move',
    en: 'Move',
    ur: 'منتقل کریں',
    subtitle: 'Move & Reorganize Modules',
    desc: 'Move & Reorganize Modules',
    gradientFrom: '#4F46E5',
    gradientTo: '#3730A3',
    Icon: FolderInput,
  },
  {
    id: 'other_delete',
    customKey: 'other_delete',
    en: 'Delete',
    ur: 'حذف کریں',
    subtitle: 'Delete & Restore Modules',
    desc: 'Delete & Restore Modules',
    gradientFrom: '#E11D48',
    gradientTo: '#BE123C',
    Icon: Trash2,
  },
];

export const OTHER_CORE_MODULES = APPROVED_OTHER_CARDBOX_MODULES;

export const OtherDashboard: React.FC<OtherDashboardProps> = ({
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

  // Merge 6 core Other modules with any modules moved into 'other' (other_files permanently lives in Office Data; other_display_theme permanently lives in Gallery)
  const allOtherCards: ApprovedOtherCardModule[] = useMemo(() => {
    const combined: ApprovedOtherCardModule[] = [...APPROVED_OTHER_CARDBOX_MODULES];
    const seenIds = new Set<string>(combined.map((m) => m.id));
    const movedInOther = getActiveModulesForLocation(customization, 'other');

    for (const item of movedInOther) {
      if (item.id === 'other_files' || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      combined.push({
        id: item.id,
        customKey: item.customKey,
        en: item.en,
        ur: item.ur,
        subtitle: item.desc,
        desc: item.desc,
        gradientFrom: item.gradientFrom,
        gradientTo: item.gradientTo,
        shadowColor: item.shadowColor,
        Icon: item.Icon,
      });
    }
    return combined;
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
  const activeOtherFinish = resolveCardVisualFinish(dashWpConfig, 'other');
  const finishOverlayStyle = getCardFinishOverlayStyle(activeOtherFinish);
  const glassOpacityPct = dashWpConfig.cardGlassOpacity ?? 36;

  return (
    <div
      data-testid="other-module-dashboard"
      data-device-mode={activeDeviceMode}
      data-other-card-style={activeOtherFinish}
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
      <div className="bg-gradient-to-r from-[#046C4E] to-[#057A55] text-white px-4 py-3.5 shadow-sm">
        <div className={`${maxContainerClass} mx-auto flex items-center justify-between gap-3`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 flex items-center justify-center transition-all shrink-0"
              aria-label="Back to Home"
            >
              <ArrowLeft size={19} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black tracking-tight truncate">
                {lang === 'ur' ? 'دیگر ماڈیولز (Other Modules)' : 'Other Modules'}
              </h1>
              <p className="text-[11px] text-emerald-100/90 font-medium truncate">
                {lang === 'ur'
                  ? 'لسٹ گرڈ، فونٹ، ایکسپورٹ، بنائیں، منتقل اور حذف'
                  : 'List Grid • Font • Export • Create • Move • Delete'}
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
          data-testid="other-eight-cardbox-grid"
          data-columns={String(effectiveCols)}
          data-card-count={allOtherCards.length}
          className={`grid ${gridColsClass}`}
          style={{
            gap: `${customization.cardSpacing ?? (activeDeviceMode === DESKTOP_MODE ? 14 : 12)}px`,
          }}
        >
          {allOtherCards.map((card) => {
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
              card.shadowColor || defaultTheme.shadowColor || 'rgba(4, 108, 78, 0.34)';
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
              finish: activeOtherFinish,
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
                  <div
                    data-testid={`other-card-icon-3d-${card.id}`}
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
                  data-testid={`other-cardbox-${card.id}`}
                  onClick={() => handleOpenModule(card.id)}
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
                data-testid={`other-cardbox-${card.id}`}
                data-card-radius={radiusPx}
                onClick={() => handleOpenModule(card.id)}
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

                {/* Translucent Curved Wave Bands & Sparkle Accents (Exact 1:1 Home Screen Cardbox Pattern) */}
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

                {/* TOP ROW: 3D Icon (Left) + RTL Urdu Title (Right) */}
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
            );
          })}
        </div>
      </div>
    </div>
  );
};
