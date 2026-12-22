import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  User,
  Image as ImageIcon,
  Users,
  Briefcase,
  Wallet,
  Building2,
  Phone,
  Info,
  Home,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { ActiveScreen, AppCustomizationSettings } from '../../types';
import { StorageService } from '../../services/storage';
import { AppThemeMode, ThemeService } from '../../services/themeService';
import { useOverlayBackHandler } from '../../services/navigationGuardService';

interface SideMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  lang: 'en' | 'ur';
}

export interface SideMenuNavItem {
  id: 'profile' | 'gallery' | 'admission' | 'staff' | 'ptc_fund' | 'office_data_hub' | 'contact' | 'about';
  labelEn: string;
  labelUr: string;
  subEn: string;
  subUr: string;
  accent: string;
  Icon: React.FC<{ size?: number; strokeWidth?: number }>;
  isActiveMatch: (screen: ActiveScreen) => boolean;
}

export const SIDE_MENU_PRIMARY_ITEMS: SideMenuNavItem[] = [
  {
    id: 'profile',
    labelEn: 'Profile',
    labelUr: 'پروفائل',
    subEn: 'School Identity & Settings',
    subUr: 'اسکول شناخت اور ترتیبات',
    accent: '#8B5CF6',
    Icon: User,
    isActiveMatch: (s) => s === 'profile',
  },
  {
    id: 'gallery',
    labelEn: 'Gallery',
    labelUr: 'گیلری',
    subEn: 'Images, Videos & Camera',
    subUr: 'تصاویر، ویڈیوز اور کیمرہ',
    accent: '#DB2777',
    Icon: ImageIcon,
    isActiveMatch: (s) => s === 'gallery' || s === 'gallery_images' || s === 'videos' || s === 'admission_camera',
  },
  {
    id: 'admission',
    labelEn: 'Student',
    labelUr: 'طلبہ',
    subEn: 'Admissions & Student Records',
    subUr: 'داخلے اور طلبہ کا ریکارڈ',
    accent: '#16A34A',
    Icon: Users,
    isActiveMatch: (s) => s === 'admission' || s.startsWith('admission_') || s === 'classes' || s === 'class_module_main',
  },
  {
    id: 'staff',
    labelEn: 'Staff',
    labelUr: 'اسٹاف',
    subEn: 'Teachers & Staff Directory',
    subUr: 'اساتذہ اور عملہ کی تفصیلات',
    accent: '#2563EB',
    Icon: Briefcase,
    isActiveMatch: (s) => s === 'staff' || s === 'teacher_attendance',
  },
  {
    id: 'ptc_fund',
    labelEn: 'Funds',
    labelUr: 'فنڈز',
    subEn: 'PTC Funds & Ledger',
    subUr: 'پی ٹی سی فنڈز اور کھاتہ',
    accent: '#0D9488',
    Icon: Wallet,
    isActiveMatch: (s) => s === 'ptc_fund',
  },
  {
    id: 'office_data_hub',
    labelEn: 'Office',
    labelUr: 'آفس',
    subEn: 'SSR, PTC Funds & Office Data',
    subUr: 'ایس ایس آر، پی ٹی سی فنڈز اور آفس ڈیٹا',
    accent: '#D97706',
    Icon: Building2,
    isActiveMatch: (s) =>
      s === 'office_data_hub' ||
      s === 'ssr' ||
      s === 'other_office_data',
  },
  {
    id: 'contact',
    labelEn: 'Contact',
    labelUr: 'رابطہ',
    subEn: 'Phone, Email & Social Links',
    subUr: 'فون، ای میل اور سوشل لنکس',
    accent: '#0284C7',
    Icon: Phone,
    isActiveMatch: (s) => s === 'contact',
  },
  {
    id: 'about',
    labelEn: 'About',
    labelUr: 'تعارف',
    subEn: 'School Profile & EMIS Census',
    subUr: 'اسکول پروفائل اور ایم آئی ایس ڈیٹا',
    accent: '#059669',
    Icon: Info,
    isActiveMatch: (s) => s === 'about',
  },
];

export const SideMenuDrawer: React.FC<SideMenuDrawerProps> = ({
  isOpen,
  onClose,
  activeScreen,
  onNavigate,
  lang,
}) => {
  const [schoolProfile, setSchoolProfile] = useState(() =>
    StorageService.getResolvedSchoolProfile()
  );
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [themeMode, setThemeMode] = useState<AppThemeMode>(() => ThemeService.getThemeMode());
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isRtl = lang === 'ur';

  useOverlayBackHandler(isOpen, onClose, 'side_menu_drawer');

  useEffect(() => {
    const refresh = () => {
      setSchoolProfile(StorageService.getResolvedSchoolProfile());
      setCustomization(StorageService.getCustomization());
      setThemeMode(ThemeService.getThemeMode());
    };
    window.addEventListener('gps-school-about-updated', refresh);
    window.addEventListener('gps-customization-updated', refresh);
    window.addEventListener('gps-theme-changed', refresh);
    return () => {
      window.removeEventListener('gps-school-about-updated', refresh);
      window.removeEventListener('gps-customization-updated', refresh);
      window.removeEventListener('gps-theme-changed', refresh);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDark = themeMode === 'night' || customization.themeMode === 'dark';
  const headerAccent = customization.headerBgColor || '#046C4E';

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) {
      touchStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = Math.abs(t.clientY - start.y);
    if (dy > 70) return;
    if (!isRtl && dx < -48) {
      onClose();
    } else if (isRtl && dx > 48) {
      onClose();
    }
  };

  const handleSelectScreen = (screen: ActiveScreen) => {
    onClose();
    onNavigate(screen);
  };

  const ArrowIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      data-testid="side-menu-backdrop"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
      className="fixed inset-0 z-[220] bg-slate-950/60 backdrop-blur-xs flex transition-opacity duration-200"
      style={{ justifyContent: isRtl ? 'flex-end' : 'flex-start' }}
    >
      <aside
        data-testid="side-menu-drawer"
        aria-label="Global Navigation Side Menu"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className={`w-[82%] max-w-[320px] h-full flex flex-col shadow-2xl overflow-hidden transition-transform duration-200 ${
          isDark
            ? 'bg-slate-950/95 text-slate-100 border-slate-800'
            : 'bg-white/95 text-slate-900 border-slate-200'
        } ${isRtl ? 'border-l' : 'border-r'}`}
        style={{
          backdropFilter: 'blur(18px) saturate(140%)',
          WebkitBackdropFilter: 'blur(18px) saturate(140%)',
        }}
      >
        {/* Synchronized School Header */}
        <div
          className="p-4 text-white relative shrink-0"
          style={{
            background: isDark
              ? `linear-gradient(135deg, #090D16 0%, ${headerAccent} 145%)`
              : `linear-gradient(135deg, ${headerAccent} 0%, #065F46 100%)`,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={schoolProfile.logoUrl}
                alt={schoolProfile.schoolName}
                data-testid="side-menu-school-logo"
                className="w-12 h-12 rounded-2xl object-contain bg-white/95 p-1 border-2 border-amber-300 shadow-md shrink-0"
              />
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/25 border border-amber-300/35 text-amber-200 text-[10px] font-black">
                  EMIS: {schoolProfile.emisCode}
                </div>
                <h2
                  data-testid="side-menu-school-name"
                  className="text-sm font-black tracking-tight text-white leading-snug mt-1 line-clamp-2"
                >
                  {schoolProfile.schoolFullTitle}
                </h2>
              </div>
            </div>
            <button
              type="button"
              data-testid="side-menu-close-btn"
              onClick={onClose}
              aria-label={isRtl ? 'مینیو بند کریں' : 'Close Side Menu'}
              className="w-8 h-8 rounded-xl bg-black/25 hover:bg-black/40 text-white flex items-center justify-center shrink-0 border border-white/20 cursor-pointer"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
          <p
            data-testid="side-menu-school-address"
            className="text-[11px] font-semibold text-emerald-100/90 mt-2 truncate"
          >
            {schoolProfile.schoolAddress}
          </p>
        </div>

        {/* Exact 8 Primary Menu Items in Exact Order */}
        <nav
          data-testid="side-menu-nav-list"
          aria-label="Primary School Navigation"
          className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-1.5"
        >
          {SIDE_MENU_PRIMARY_ITEMS.map((item, idx) => {
            const IconComp = item.Icon;
            const active = item.isActiveMatch(activeScreen);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`side-menu-item-${item.id}`}
                data-active={active ? 'true' : 'false'}
                onClick={() => handleSelectScreen(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all cursor-pointer text-start ${
                  active
                    ? isDark
                      ? 'bg-emerald-600/90 text-white shadow-md ring-1 ring-emerald-400/50'
                      : 'bg-emerald-600 text-white shadow-md ring-1 ring-emerald-500/40'
                    : isDark
                    ? 'hover:bg-slate-800/80 text-slate-200'
                    : 'hover:bg-slate-100 text-slate-800'
                }`}
              >
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs"
                  style={{
                    backgroundColor: active ? 'rgba(255,255,255,0.22)' : item.accent,
                  }}
                >
                  <IconComp size={18} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`text-[13.5px] font-black leading-tight ${isRtl ? 'font-urdu' : ''}`}>
                    {idx + 1}. {isRtl ? item.labelUr : item.labelEn}
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold truncate mt-0.5 ${
                      active
                        ? 'text-emerald-50/90'
                        : isDark
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {isRtl ? item.subUr : item.subEn}
                  </div>
                </div>
                <ArrowIcon
                  size={15}
                  className={`shrink-0 ${
                    active ? 'text-white' : isDark ? 'text-slate-500' : 'text-slate-400'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Footer Home Quick Action & App Version */}
        <div
          className={`p-3 border-t flex items-center justify-between gap-2 shrink-0 ${
            isDark ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/90'
          }`}
        >
          <button
            type="button"
            data-testid="side-menu-home-btn"
            onClick={() => handleSelectScreen('home')}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeScreen === 'home'
                ? 'bg-emerald-600 text-white'
                : isDark
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                : 'bg-white hover:bg-slate-200 text-slate-800 border border-slate-200'
            }`}
          >
            <Home size={14} />
            <span>{isRtl ? 'ہوم ڈیش بورڈ' : 'Home Dashboard'}</span>
          </button>
          <span
            className={`text-[10px] font-black px-2 py-1 rounded-lg ${
              isDark ? 'bg-slate-800 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            v1.6.5
          </span>
        </div>
      </aside>
    </div>
  );
};
