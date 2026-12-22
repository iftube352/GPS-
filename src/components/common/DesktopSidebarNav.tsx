import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  Search,
  Bell,
  Camera,
  User,
  Layers,
  UserPlus,
  Users,
  Briefcase,
  Calendar,
  CalendarCheck,
  Wallet,
  ClipboardCheck,
  ClipboardList,
  Award,
  FileText,
  FileCheck,
  UserMinus,
  Clock,
  BookOpen,
  BookMarked,
  Image as ImageIcon,
  Video,
  Sparkles,
  FolderOpen,
  Building2,
  Database,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Tablet,
  Smartphone,
  Maximize2,
  Minimize2,
  RotateCcw,
  Type,
  Upload,
  LogOut,
  Phone,
  Info,
  LayoutGrid,
  Palette,
} from 'lucide-react';
import { ActiveScreen } from '../../types';
import { StorageService } from '../../services/storage';
import { requestAppExitDialog } from '../../services/navigationGuardService';
import {
  DESKTOP_MODE,
  MOBILE_MODE,
  TABLET_MODE,
  useDeviceLayout,
} from '../../services/deviceLayoutManager';

interface DesktopSidebarNavProps {
  activeScreen: ActiveScreen;
  onNavigate: (screen: ActiveScreen) => void;
  lang: 'en' | 'ur';
}

interface SidebarNavItem {
  id: ActiveScreen;
  labelEn: string;
  labelUr: string;
  badge?: string;
  accentColor: string;
  icon: React.ReactNode;
}

interface SidebarNavCategory {
  id: string;
  titleEn: string;
  titleUr: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_NAV_CATEGORIES: SidebarNavCategory[] = [
  {
    id: 'primary',
    titleEn: 'Primary Workspace',
    titleUr: 'بنیادی ورک اسپیس',
    items: [
      {
        id: 'home',
        labelEn: 'Home Dashboard',
        labelUr: 'ہوم ڈیش بورڈ',
        accentColor: '#10B981',
        icon: <Home size={16} />,
      },
      {
        id: 'search',
        labelEn: 'Global Search',
        labelUr: 'تلاش کریں',
        accentColor: '#0EA5E9',
        icon: <Search size={16} />,
      },
      {
        id: 'other',
        labelEn: 'Other Modules',
        labelUr: 'دیگر ماڈیولز',
        accentColor: '#F59E0B',
        icon: <Layers size={16} />,
      },
      {
        id: 'notifications',
        labelEn: 'Notifications',
        labelUr: 'اطلاعات',
        accentColor: '#EC4899',
        icon: <Bell size={16} />,
      },
      {
        id: 'profile',
        labelEn: 'Profile & Settings',
        labelUr: 'پروفائل اور ترتیبات',
        accentColor: '#A855F7',
        icon: <User size={16} />,
      },
      {
        id: 'contact',
        labelEn: 'Contact',
        labelUr: 'رابطہ',
        accentColor: '#0284C7',
        icon: <Phone size={16} />,
      },
      {
        id: 'about',
        labelEn: 'About',
        labelUr: 'تعارف',
        accentColor: '#059669',
        icon: <Info size={16} />,
      },
    ],
  },
  {
    id: 'core_admin',
    titleEn: 'Core School Administration',
    titleUr: 'اسکول انتظامیہ اور ریکارڈ',
    items: [
      {
        id: 'admission',
        labelEn: 'Students Records',
        labelUr: 'طلبہ ریکارڈ',
        badge: '5 Sub',
        accentColor: '#16A34A',
        icon: <UserPlus size={16} />,
      },
      {
        id: 'admission_new_admission',
        labelEn: 'New Admission',
        labelUr: 'نیا داخلہ',
        accentColor: '#0EA5E9',
        icon: <UserPlus size={16} />,
      },
      {
        id: 'admission_students_record',
        labelEn: 'Students Record',
        labelUr: 'طلبہ ریکارڈ',
        badge: 'EMIS',
        accentColor: '#4F46E5',
        icon: <Users size={16} />,
      },
      {
        id: 'admission_monthly_new',
        labelEn: 'Monthly New Admission',
        labelUr: 'ماہانہ نیا داخلہ',
        badge: '2026-27',
        accentColor: '#15803D',
        icon: <FileText size={16} />,
      },
      {
        id: 'admission_daily_enrollment',
        labelEn: 'Daily Enrollment',
        labelUr: 'روزانہ داخلہ',
        accentColor: '#5C7C99',
        icon: <ClipboardCheck size={16} />,
      },
      {
        id: 'admission_uploading',
        labelEn: 'Uploading',
        labelUr: 'اپلوڈنگ',
        badge: 'Bulk',
        accentColor: '#C2410C',
        icon: <Upload size={16} />,
      },
      {
        id: 'classes',
        labelEn: 'Classes Hub',
        labelUr: 'کلاسز ہب',
        badge: '5 Sub',
        accentColor: '#0D9488',
        icon: <Users size={16} />,
      },
      {
        id: 'class_module_main',
        labelEn: 'Class Roster',
        labelUr: 'کلاس اور طلبہ',
        badge: 'K-5',
        accentColor: '#0284C7',
        icon: <Users size={16} />,
      },
      {
        id: 'staff',
        labelEn: 'Staff Directory',
        labelUr: 'اسٹاف ڈائریکٹری',
        accentColor: '#2563EB',
        icon: <Briefcase size={16} />,
      },
      {
        id: 'other_attendance',
        labelEn: 'Daily Attendance',
        labelUr: 'روزانہ حاضری',
        badge: '3 Sub',
        accentColor: '#047857',
        icon: <CalendarCheck size={16} />,
      },
      {
        id: 'teacher_attendance',
        labelEn: 'Teacher Attendance',
        labelUr: 'اساتذہ حاضری',
        accentColor: '#065F46',
        icon: <CalendarCheck size={16} />,
      },
      {
        id: 'student_attendance',
        labelEn: 'Students Attendance',
        labelUr: 'طلبہ حاضری',
        accentColor: '#059669',
        icon: <CalendarCheck size={16} />,
      },
      {
        id: 'qr_attendance',
        labelEn: 'QR Attendance',
        labelUr: 'کیو آر حاضری',
        badge: 'QR',
        accentColor: '#0D9488',
        icon: <CalendarCheck size={16} />,
      },
      {
        id: 'office_data_hub',
        labelEn: 'Office Data',
        labelUr: 'آفس ڈیٹا',
        badge: '3 Sub',
        accentColor: '#1E3A8A',
        icon: <Building2 size={16} />,
      },
      {
        id: 'ptc_fund',
        labelEn: 'PTC Funds',
        labelUr: 'پی ٹی سی فنڈز',
        badge: '12 Tools',
        accentColor: '#1D4ED8',
        icon: <Wallet size={16} />,
      },
      {
        id: 'ssr',
        labelEn: 'SSR 16-Page Performa',
        labelUr: 'ایس ایس آر پرفارما',
        accentColor: '#0F766E',
        icon: <ClipboardCheck size={16} />,
      },
    ],
  },
  {
    id: 'academics_exams',
    titleEn: 'Examinations, Results & Academics',
    titleUr: 'امتحانات، نتائج اور تعلیمی ریکارڈ',
    items: [
      {
        id: 'exam_hub',
        labelEn: 'Exam',
        labelUr: 'امتحانات',
        badge: '6 Sub',
        accentColor: '#EA580C',
        icon: <FileText size={16} />,
      },
      {
        id: 'other_award_list',
        labelEn: 'Award List',
        labelUr: 'ایوارڈ لسٹ',
        accentColor: '#0F766E',
        icon: <ClipboardList size={16} />,
      },
      {
        id: 'other_exam_timetable',
        labelEn: 'Exam Timetable',
        labelUr: 'امتحانی ٹائم ٹیبل',
        accentColor: '#6D28D9',
        icon: <Calendar size={16} />,
      },
      {
        id: 'other_results',
        labelEn: 'Report Card',
        labelUr: 'رپورٹ کارڈ',
        badge: 'DMC',
        accentColor: '#D97706',
        icon: <Award size={16} />,
      },
      {
        id: 'other_exam_1',
        labelEn: '1st Semester Exam',
        labelUr: 'فرسٹ سمسٹر امتحان',
        accentColor: '#0D9488',
        icon: <FileText size={16} />,
      },
      {
        id: 'other_exam_2',
        labelEn: '2nd Semester Exam',
        labelUr: 'سیکنڈ سمسٹر امتحان',
        accentColor: '#059669',
        icon: <FileText size={16} />,
      },
      {
        id: 'other_certificate',
        labelEn: 'Certificate Issue (SLC)',
        labelUr: 'سرٹیفکیٹ اجراء',
        accentColor: '#7C3AED',
        icon: <FileCheck size={16} />,
      },
      {
        id: 'other_struck_off',
        labelEn: 'Struck Off Register',
        labelUr: 'خارج شدہ طلبہ',
        accentColor: '#E11D48',
        icon: <UserMinus size={16} />,
      },
      {
        id: 'other_timetable',
        labelEn: 'Time Table',
        labelUr: 'ٹائم ٹیبل',
        accentColor: '#0284C7',
        icon: <Clock size={16} />,
      },
      {
        id: 'other_lesson_plans',
        labelEn: 'Teacher Lesson Plans',
        labelUr: 'اسباق کی منصوبہ بندی',
        accentColor: '#0891B2',
        icon: <BookMarked size={16} />,
      },
      {
        id: 'other_daily_diary',
        labelEn: 'Student Daily Diary',
        labelUr: 'طلبہ کی روزانہ ڈائری',
        accentColor: '#8B5CF6',
        icon: <BookOpen size={16} />,
      },
    ],
  },
  {
    id: 'library_media_system',
    titleEn: 'Library, Media, AI & Storage',
    titleUr: 'لائبریری، میڈیا، اے آئی اور اسٹوریج',
    items: [
      {
        id: 'books',
        labelEn: 'Books & Guides',
        labelUr: 'کتب اور گائیڈز',
        accentColor: '#2563EB',
        icon: <BookOpen size={16} />,
      },
      {
        id: 'gallery',
        labelEn: 'Gallery Hub',
        labelUr: 'گیلری ہب',
        badge: '5 Sub',
        accentColor: '#DB2777',
        icon: <ImageIcon size={16} />,
      },
      {
        id: 'gallery_images',
        labelEn: 'Images Gallery',
        labelUr: 'تصاویر گیلری',
        accentColor: '#C026D3',
        icon: <ImageIcon size={16} />,
      },
      {
        id: 'gallery_stickers',
        labelEn: 'Stickers & Files',
        labelUr: 'اسٹیکرز اور فائلیں',
        badge: 'Folders',
        accentColor: '#7C3AED',
        icon: <Sparkles size={16} />,
      },
      {
        id: 'videos',
        labelEn: 'Educational Videos',
        labelUr: 'تعلیمی ویڈیوز',
        accentColor: '#DC2626',
        icon: <Video size={16} />,
      },
      {
        id: 'admission_camera',
        labelEn: 'Camera',
        labelUr: 'کیمرہ',
        badge: 'Pro',
        accentColor: '#EC4899',
        icon: <Camera size={16} />,
      },
      {
        id: 'other_display_theme',
        labelEn: 'Display & Theme',
        labelUr: 'ڈسپلے تھیم',
        badge: 'Themes',
        accentColor: '#8B5CF6',
        icon: <Palette size={16} />,
      },
      {
        id: 'other_dashboard_wallpaper',
        labelEn: 'Dashboard',
        labelUr: 'ڈیش بورڈ',
        badge: '11',
        accentColor: '#A855F7',
        icon: <LayoutGrid size={16} />,
      },
      {
        id: 'other_ai',
        labelEn: 'AI Teaching Suite',
        labelUr: 'اے آئی ٹیچنگ سوئٹ',
        accentColor: '#6366F1',
        icon: <Sparkles size={16} />,
      },
      {
        id: 'font_manager',
        labelEn: 'Font Manager',
        labelUr: 'فونٹ مینیجر',
        badge: 'Fonts',
        accentColor: '#9333EA',
        icon: <Type size={16} />,
      },
      {
        id: 'other_export',
        labelEn: 'Export to Phone Storage',
        labelUr: 'فون اسٹوریج ایکسپورٹ',
        badge: 'Save',
        accentColor: '#059669',
        icon: <FolderOpen size={16} />,
      },
      {
        id: 'other_office_data',
        labelEn: 'Office Data & Reports',
        labelUr: 'آفس ڈیٹا اور رپورٹس',
        accentColor: '#475569',
        icon: <Building2 size={16} />,
      },
      {
        id: 'other_backup',
        labelEn: 'Backup & Restore',
        labelUr: 'بیک اپ اور بحالی',
        accentColor: '#1E293B',
        icon: <Database size={16} />,
      },
    ],
  },
];

export const DesktopSidebarNav: React.FC<DesktopSidebarNavProps> = ({
  activeScreen,
  onNavigate,
  lang,
}) => {
  const {
    deviceMode,
    config,
    environment,
    sidebarCollapsed,
    setSidebarCollapsed,
  } = useDeviceLayout();
  const [filterText, setFilterText] = useState('');
  const [schoolProfile, setSchoolProfile] = useState(() =>
    StorageService.getResolvedSchoolProfile()
  );

  useEffect(() => {
    const refresh = () => setSchoolProfile(StorageService.getResolvedSchoolProfile());
    window.addEventListener('gps-school-about-updated', refresh);
    window.addEventListener('gps-customization-updated', refresh);
    return () => {
      window.removeEventListener('gps-school-about-updated', refresh);
      window.removeEventListener('gps-customization-updated', refresh);
    };
  }, []);

  const filteredCategories = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return SIDEBAR_NAV_CATEGORIES;
    return SIDEBAR_NAV_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.labelEn.toLowerCase().includes(q) ||
          item.labelUr.includes(q) ||
          item.id.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [filterText]);

  if (deviceMode !== DESKTOP_MODE) {
    return null;
  }

  return (
    <aside
      data-testid="desktop-sidebar-nav"
      data-collapsed={sidebarCollapsed ? 'true' : 'false'}
      aria-label="Desktop Navigation Sidebar"
      className={`shrink-0 h-full bg-slate-900 text-slate-100 border-r border-slate-800 flex flex-col select-none transition-all duration-200 z-20 ${
        sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
      }`}
    >
      {/* Top Identity & Collapse Toggle */}
      <div className="p-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
        {!sidebarCollapsed && (
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 truncate">
                {config.activeBadgeEn}
              </span>
            </div>
            <div className="text-xs font-black text-white truncate mt-0.5">
              {schoolProfile.schoolName} • EMIS {schoolProfile.emisCode}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((prev) => !prev)}
          data-testid="desktop-sidebar-collapse-btn"
          title={sidebarCollapsed ? 'Expand Desktop Sidebar' : 'Collapse Desktop Sidebar'}
          aria-label={sidebarCollapsed ? 'Expand Desktop Sidebar' : 'Collapse Desktop Sidebar'}
          className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 border border-slate-700 cursor-pointer transition-colors"
        >
          {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      {/* Quick Module Filter Input (when expanded) */}
      {!sidebarCollapsed && (
        <div className="p-2 border-b border-slate-800/80">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={lang === 'ur' ? 'ماڈیول تلاش کریں...' : 'Jump to module...'}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-slate-800/90 border border-slate-700 text-[11px] font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Scrollable Module List */}
      <nav
        aria-label="Desktop Module Directory"
        className="flex-1 overflow-y-auto no-scrollbar p-2 space-y-3"
      >
        {filteredCategories.map((cat) => (
          <div key={cat.id} className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-slate-400">
                {lang === 'ur' ? cat.titleUr : cat.titleEn}
              </div>
            )}
            <div className="space-y-0.5">
              {cat.items.map((item) => {
                const isActive = activeScreen === item.id;
                const label = lang === 'ur' ? item.labelUr : item.labelEn;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    title={`${item.labelEn} (${item.labelUr})`}
                    data-testid={`desktop-nav-item-${item.id}`}
                    data-active={isActive ? 'true' : 'false'}
                    className={`w-full flex items-center gap-2.5 rounded-xl transition-all cursor-pointer ${
                      sidebarCollapsed ? 'justify-center p-2' : 'px-2.5 py-1.5 text-left'
                    } ${
                      isActive
                        ? 'bg-emerald-600 text-white font-black shadow-sm ring-1 ring-emerald-400/50'
                        : 'text-slate-300 hover:bg-slate-800/90 hover:text-white font-bold'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-white shadow-2xs"
                      style={{
                        backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : item.accentColor,
                      }}
                    >
                      {item.icon}
                    </span>
                    {!sidebarCollapsed && (
                      <>
                        <span
                          className={`text-[11.5px] truncate flex-1 ${
                            lang === 'ur' ? 'font-urdu' : ''
                          }`}
                        >
                          {label}
                        </span>
                        {item.badge && (
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-md shrink-0 ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-800 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Desktop Footer & Separate Exit Action */}
      <div className="p-2.5 border-t border-slate-800 bg-slate-950/70 text-[10px] text-slate-400 space-y-2">
        <button
          type="button"
          data-testid="sidebar-exit-app-btn"
          onClick={() => requestAppExitDialog()}
          title={lang === 'ur' ? 'ایپ بند کریں' : 'Exit GPS Chambai'}
          className={`w-full flex items-center gap-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40 font-black transition-colors cursor-pointer ${
            sidebarCollapsed ? 'justify-center p-2' : 'px-2.5 py-1.5 justify-center'
          }`}
        >
          <LogOut size={13} />
          {!sidebarCollapsed && <span>{lang === 'ur' ? 'ایپ بند کریں' : 'Exit Application'}</span>}
        </button>
        {!sidebarCollapsed && (
          <div className="space-y-0.5">
            <div className="flex items-center justify-between font-bold text-slate-300">
              <span>Mode: DESKTOP_MODE</span>
              <span className="text-emerald-400 font-black">v1.6.5</span>
            </div>
            <div className="flex items-center justify-between">
              <span>
                Screen: {environment.viewportWidth}×{environment.viewportHeight}px
              </span>
              <span className="uppercase">{environment.orientation}</span>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

interface DeviceWorkspaceBarProps {
  activeScreen: ActiveScreen;
  lang: 'en' | 'ur';
}

export const DeviceWorkspaceBar: React.FC<DeviceWorkspaceBarProps> = ({
  activeScreen,
  lang,
}) => {
  const {
    deviceMode,
    config,
    environment,
    isUserSelected,
    scaleFitOnSmallScreen,
    isScaledToFit,
    effectiveScale,
    setDeviceMode,
    setScaleFitOnSmallScreen,
    resetToAutoDetectedMode,
  } = useDeviceLayout();

  // Only show the expanded workspace bar in Tablet or Desktop mode, or when user manually overrides mode
  if (deviceMode === MOBILE_MODE && environment.detectedCategory === MOBILE_MODE) {
    return null;
  }

  const isSmallScreenViewingWideMode =
    deviceMode !== MOBILE_MODE && environment.viewportWidth < config.targetMinWidthPx;

  return (
    <div
      data-testid="device-workspace-status-bar"
      data-active-mode={deviceMode}
      className="px-3 py-1.5 bg-slate-900/95 text-slate-100 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0 z-20"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black">
          {deviceMode === DESKTOP_MODE ? (
            <Monitor size={12} />
          ) : deviceMode === TABLET_MODE ? (
            <Tablet size={12} />
          ) : (
            <Smartphone size={12} />
          )}
          <span>{lang === 'ur' ? config.activeBadgeUr : config.activeBadgeEn}</span>
        </span>

        <span className="text-slate-300 font-semibold hidden sm:inline">
          {lang === 'ur' ? config.descriptionUr : config.descriptionEn}
        </span>

        <span className="text-[10px] font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
          {environment.viewportWidth}×{environment.viewportHeight}px • {environment.pixelRatio}x •{' '}
          {environment.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap ml-auto">
        {isSmallScreenViewingWideMode && (
          <button
            type="button"
            onClick={() => setScaleFitOnSmallScreen(!scaleFitOnSmallScreen)}
            data-testid="toggle-small-screen-scale-btn"
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black flex items-center gap-1 border cursor-pointer transition-colors ${
              isScaledToFit
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
            title={
              isScaledToFit
                ? `Responsive Fit Active (${Math.round(effectiveScale * 100)}%). Click for 100% Scrollable View.`
                : '100% Scrollable View Active. Click to Auto-Fit to Phone Width.'
            }
          >
            {isScaledToFit ? <Maximize2 size={11} /> : <Minimize2 size={11} />}
            <span>
              {isScaledToFit
                ? `Scaled Fit (${Math.round(effectiveScale * 100)}%)`
                : '1:1 Scrollable'}
            </span>
          </button>
        )}

        {isUserSelected && deviceMode !== environment.detectedCategory && (
          <button
            type="button"
            onClick={resetToAutoDetectedMode}
            data-testid="reset-auto-device-mode-btn"
            className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            title={`Reset to Auto-Detected Device View (${environment.detectedCategory.toUpperCase()})`}
          >
            <RotateCcw size={10} />
            <span>Auto ({environment.detectedCategory})</span>
          </button>
        )}

        {activeScreen !== 'home' && deviceMode !== MOBILE_MODE && (
          <button
            type="button"
            onClick={() => setDeviceMode(MOBILE_MODE)}
            className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[10px] font-bold cursor-pointer"
          >
            Switch to Mobile
          </button>
        )}
      </div>
    </div>
  );
};
