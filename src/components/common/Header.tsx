import React, { useEffect, useState } from 'react';
import { ArrowLeft, Smartphone, Tablet, Monitor, LogOut, Menu } from 'lucide-react';
import { ActiveScreen, AppCustomizationSettings, DeviceFrameMode } from '../../types';
import { StorageService } from '../../services/storage';
import { AppThemeMode, ThemeService } from '../../services/themeService';
import {
  DESKTOP_MODE,
  DEVICE_LAYOUT_CONFIGS,
  MOBILE_MODE,
  normalizeDeviceMode,
  TABLET_MODE,
} from '../../services/deviceLayoutManager';
import { requestAppExitDialog } from '../../services/navigationGuardService';
import { DayNightThemeSwitch } from './DayNightThemeSwitch';

interface HeaderProps {
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  onBack?: () => void;
  onRequestExit?: () => void;
  lang: 'en' | 'ur';
  onToggleLang: () => void;
  deviceMode: DeviceFrameMode;
  onChangeDeviceMode: (mode: DeviceFrameMode) => void;
  onOpenFolderModal?: () => void;
  onOpenSideMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeScreen,
  onNavigate,
  onBack,
  onRequestExit,
  lang,
  deviceMode,
  onChangeDeviceMode,
  onOpenSideMenu,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [themeMode, setThemeMode] = useState<AppThemeMode>(() => ThemeService.getThemeMode());

  useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    const onThemeChange = () => setThemeMode(ThemeService.getThemeMode());
    window.addEventListener('gps-customization-updated', refresh);
    window.addEventListener('gps-theme-changed', onThemeChange);
    return () => {
      window.removeEventListener('gps-customization-updated', refresh);
      window.removeEventListener('gps-theme-changed', onThemeChange);
    };
  }, []);

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    onNavigate('home');
  };

  const isNight = themeMode === 'night' || customization.themeMode === 'dark';
  const activeMode = normalizeDeviceMode(deviceMode);
  const activeConfig = DEVICE_LAYOUT_CONFIGS[activeMode];

  const modeButtons = [
    {
      id: MOBILE_MODE,
      labelEn: 'Mobile',
      labelUr: 'موبائل',
      activeLabelEn: 'Mobile: Active',
      activeLabelUr: 'موبائل: فعال',
      Icon: Smartphone,
    },
    {
      id: TABLET_MODE,
      labelEn: 'Tablet',
      labelUr: 'ٹیبلٹ',
      activeLabelEn: 'Tablet: Active',
      activeLabelUr: 'ٹیبلٹ: فعال',
      Icon: Tablet,
    },
    {
      id: DESKTOP_MODE,
      labelEn: 'Desktop',
      labelUr: 'ڈیسک ٹاپ',
      activeLabelEn: 'Desktop: Active',
      activeLabelUr: 'ڈیسک ٹاپ: فعال',
      Icon: Monitor,
    },
  ] as const;

  return (
    <header
      data-testid="app-top-header"
      data-active-device-mode={activeMode}
      className="text-white px-2.5 py-1.5 shrink-0 shadow-md relative overflow-hidden z-30 transition-colors duration-300"
      style={{
        background: isNight
          ? 'linear-gradient(135deg, #090D16 0%, #0F172A 100%)'
          : `linear-gradient(135deg, ${customization.headerBgColor || '#046C4E'} 0%, #057A55 100%)`,
      }}
    >
      {/* Single-Line Top Bar: Original Light/Night Pill Switch on Left + 3 Equal Compact Device View Buttons on Right */}
      <div className="flex items-center justify-between gap-1.5 min-h-[34px] flex-nowrap">
        {/* Left: Side Menu Button + Back Button (when inside a module) + Original Day/Night Pill Switch */}
        <div className="flex items-center gap-1.5 min-w-0 flex-nowrap shrink-0">
          {onOpenSideMenu && (
            <button
              type="button"
              data-testid="header-side-menu-btn"
              onClick={onOpenSideMenu}
              className="w-7 h-7 rounded-xl bg-black/25 hover:bg-black/35 flex items-center justify-center transition-all active:scale-95 shrink-0 border border-white/15 cursor-pointer"
              aria-label={lang === 'ur' ? 'سائیڈ مینیو کھولیں' : 'Open Side Menu'}
              title={lang === 'ur' ? 'مینیو' : 'Menu'}
            >
              <Menu size={15} strokeWidth={2.5} />
            </button>
          )}
          {activeScreen !== 'home' && (
            <button
              type="button"
              onClick={handleBack}
              className="w-7 h-7 rounded-xl bg-black/25 hover:bg-black/35 flex items-center justify-center transition-all active:scale-95 shrink-0 border border-white/15 cursor-pointer"
              aria-label="Go Back"
              title="Back"
            >
              <ArrowLeft size={14} strokeWidth={2.5} />
            </button>
          )}
          <DayNightThemeSwitch lang={lang} />
        </div>

        {/* Right: Active Device Badge + 3 Equal-Sized Compact Device View Buttons (Mobile, Tablet, Desktop) in One Line */}
        <div className="flex items-center gap-1 ml-auto shrink-0 flex-nowrap">
          <span
            data-testid="active-device-mode-badge"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-tight bg-black/25 text-amber-300 border border-amber-300/30 shadow-2xs truncate"
            title={lang === 'ur' ? activeConfig.descriptionUr : activeConfig.descriptionEn}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="truncate">
              {lang === 'ur' ? activeConfig.activeBadgeUr : activeConfig.activeBadgeEn}
            </span>
          </span>

          <div
            data-testid="device-mode-switcher-group"
            className={`flex items-center flex-nowrap rounded-xl p-0.5 border border-white/20 shadow-inner gap-0.5 shrink-0 ${
              isNight ? 'bg-slate-800/95' : 'bg-[#03543F]/95'
            }`}
            role="group"
            aria-label="Responsive View Mode Switcher"
          >
            {modeButtons.map((btn) => {
              const isSelected = activeMode === btn.id;
              const IconComp = btn.Icon;
              const tooltipText = isSelected
                ? lang === 'ur'
                  ? btn.activeLabelUr
                  : btn.activeLabelEn
                : lang === 'ur'
                ? `${btn.labelUr} ویو پر سوئچ کریں`
                : `Switch to ${btn.labelEn} View`;

              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => onChangeDeviceMode(btn.id)}
                  data-testid={`device-mode-btn-${btn.id}`}
                  data-mode={btn.id}
                  data-active={isSelected ? 'true' : 'false'}
                  aria-pressed={isSelected}
                  aria-label={tooltipText}
                  title={tooltipText}
                  className={`relative w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-amber-400 text-slate-950 shadow-xs ring-1 ring-white/90'
                      : 'text-white/80 hover:text-white hover:bg-white/15 active:scale-95'
                  }`}
                >
                  <IconComp size={12} strokeWidth={2.5} />
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-emerald-950"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="header-exit-app-btn"
            onClick={() => (onRequestExit ? onRequestExit() : requestAppExitDialog())}
            aria-label={lang === 'ur' ? 'ایپ سے باہر نکلیں' : 'Exit Application'}
            title={lang === 'ur' ? 'ایپ بند کریں' : 'Exit GPS Chambai'}
            className="w-7 h-7 rounded-xl bg-rose-600/85 hover:bg-rose-500 text-white flex items-center justify-center transition-all active:scale-95 shrink-0 border border-white/25 cursor-pointer shadow-2xs"
          >
            <LogOut size={13} strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </header>
  );
};
