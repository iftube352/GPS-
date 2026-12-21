import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ActiveScreen, AppCustomizationSettings, DeviceFrameMode } from './types';
import { StorageService } from './services/storage';
import { StorageFolderService } from './services/storageFolderService';
import { CustomFontService } from './services/customFontService';
import { FontManager } from './services/fontManager';
import { ThemeService } from './services/themeService';
import { StickerVaultService } from './services/stickerVaultService';
import { Header } from './components/common/Header';
import { SideMenuDrawer } from './components/common/SideMenuDrawer';
import { PrintPreviewModal } from './components/common/PrintPreviewModal';
import { SyncAllFoldersButton } from './components/common/SyncAllFoldersButton';
import {
  BottomActionBarProvider,
  GlobalBottomActionBar,
} from './components/common/GlobalBottomActionBar';
import {
  DESKTOP_MODE,
  DeviceLayoutProvider,
  MOBILE_MODE,
  TABLET_MODE,
  useDeviceLayout,
} from './services/deviceLayoutManager';
import {
  DesktopSidebarNav,
  DeviceWorkspaceBar,
} from './components/common/DesktopSidebarNav';
import { PtcRecycleBinService } from './services/ptcRecycleBinService';
import { HomeScreen } from './components/modules/HomeScreen';
import { ClassModule } from './components/modules/ClassModule';
import { AdmissionModule } from './components/modules/AdmissionModule';
import { StaffDirectoryModule } from './components/modules/StaffDirectoryModule';
import { BooksAndGuidesModule } from './components/modules/BooksAndGuidesModule';
import { GalleryModule } from './components/modules/GalleryModule';
import { GalleryStickersModule } from './components/modules/GalleryStickersModule';
import { VideosModule } from './components/modules/VideosModule';
import { PtcFundModule } from './components/modules/PtcFundModule';
import { OtherDashboard } from './components/modules/OtherModule/OtherDashboard';
import { OtherListGridModule } from './components/modules/OtherModule/OtherListGridModule';
import { DisplayThemeModule } from './components/modules/OtherModule/DisplayThemeModule';
import { DashboardThemeModule } from './components/modules/OtherModule/DashboardThemeModule';
import { OtherExportModule } from './components/modules/OtherModule/OtherExportModule';
import { OtherCreateModule } from './components/modules/OtherModule/OtherCreateModule';
import { OtherMoveModule } from './components/modules/OtherModule/OtherMoveModule';
import { OtherDeleteModule } from './components/modules/OtherModule/OtherDeleteModule';
import { UnifiedAppBackdrop } from './components/common/UnifiedAppBackdrop';
import { QrScannerSubmodule } from './components/modules/OtherModule/QrScannerSubmodule';
import { DailyAttendanceDashboard } from './components/modules/OtherModule/DailyAttendanceDashboard';
import { BoardAttendanceModule } from './components/modules/OtherModule/BoardAttendanceModule';
import { StudentsRecordsDashboard } from './components/modules/StudentsRecordsDashboard';
import { UploadingModule } from './components/modules/UploadingModule';
import { CameraModule } from './components/modules/CameraModule';
import { PermanentHubDashboard } from './components/modules/PermanentHubDashboard';
import { DISTINCT_HOME_CARD_THEMES } from './services/homeCardThemeManager';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Camera,
  ClipboardList,
  Clock,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  LogOut,
  Palette,
  RotateCcw,
  Sparkles,
  UserMinus,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import {
  NavigationGuardService,
  UnsavedChangesGuard,
  executeNativeOrWebAppExit,
} from './services/navigationGuardService';
import { NewAdmissionModule } from './components/modules/NewAdmissionModule';
import { TeacherAttendanceModule } from './components/modules/OtherModule/TeacherAttendanceModule';
import { StudentsAttendanceModule } from './components/modules/OtherModule/StudentsAttendanceModule';
import { QrAttendanceModule } from './components/modules/OtherModule/QrAttendanceModule';
import { TimetableSubmodule } from './components/modules/OtherModule/TimetableSubmodule';
import { ResultsSubmodule } from './components/modules/OtherModule/ResultsSubmodule';
import { ExamAwardListView } from './components/modules/OtherModule/ExamAwardListView';
import { ExamTimetableView } from './components/modules/OtherModule/ExamTimetableView';
import { LessonPlansSubmodule } from './components/modules/OtherModule/LessonPlansSubmodule';
import { DailyDiarySubmodule } from './components/modules/OtherModule/DailyDiarySubmodule';
import { AiPortalSubmodule } from './components/modules/OtherModule/AiPortalSubmodule';
import { OfficeDataSubmodule } from './components/modules/OtherModule/OfficeDataSubmodule';
import { BackupRestoreSubmodule } from './components/modules/OtherModule/BackupRestoreSubmodule';
import { CertificateIssueSubmodule } from './components/modules/OtherModule/CertificateIssueSubmodule';
import { StruckOffSubmodule } from './components/modules/OtherModule/StruckOffSubmodule';
import { SemesterExamSubmodule } from './components/modules/OtherModule/SemesterExamSubmodule';
import { GlobalSearchModule } from './components/modules/GlobalSearchModule';
import { NotificationsModule } from './components/modules/NotificationsModule';
import { ProfileCustomizationModule } from './components/modules/ProfileCustomizationModule';
import { ContactModule } from './components/modules/ContactModule';
import { SchoolAboutSection } from './components/modules/SchoolAboutSection';
import { SsrModule } from './components/modules/SsrModule';
import { FontManagerModule } from './components/modules/FontManagerModule';
import { CustomUserModuleScreen } from './components/modules/CustomUserModuleScreen';
import {
  TypographyProvider,
  ModuleTypographyScope,
} from './components/common/TypographyProvider';
import {
  SubModulesHostBanner,
  CORE_SYSTEM_MODULES,
} from './components/common/ModuleManagerModal';
import { purgeLegacyApkCaches } from './data/apkBuildManifest';

function AppShellContent() {
  const [activeScreen, setActiveScreenState] = useState<ActiveScreen>('home');
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const {
    deviceMode,
    modeToken,
    config,
    environment,
    effectiveScale,
    isScaledToFit,
    setDeviceMode,
  } = useDeviceLayout();
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(
    () =>
      ThemeService.getThemeMode() === 'night' ||
      StorageService.getCustomization().themeMode === 'dark'
  );

  // Navigation history stack so Android Back Button / Back Gesture goes to previous menu instead of closing the app
  const historyStackRef = useRef<ActiveScreen[]>(['home']);
  const activeScreenRef = useRef<ActiveScreen>('home');
  activeScreenRef.current = activeScreen;
  const isHandlingPopStateRef = useRef(false);
  const mainViewportRef = useRef<HTMLElement | null>(null);
  const edgeSwipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [schoolProfile, setSchoolProfile] = useState(() =>
    StorageService.getResolvedSchoolProfile()
  );

  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const showExitConfirmRef = useRef(false);
  showExitConfirmRef.current = showExitConfirm;

  const [unsavedPrompt, setUnsavedPrompt] = useState<{
    guard: UnsavedChangesGuard;
    proceed: () => void;
  } | null>(null);
  const unsavedPromptRef = useRef<{
    guard: UnsavedChangesGuard;
    proceed: () => void;
  } | null>(null);
  unsavedPromptRef.current = unsavedPrompt;
  const [isSavingDirtyBeforeNav, setIsSavingDirtyBeforeNav] = useState(false);
  const [appClosedInBrowser, setAppClosedInBrowser] = useState(false);

  const executeScreenTransition = useCallback((nextScreen: ActiveScreen) => {
    if (nextScreen === 'home' && mainViewportRef.current) {
      mainViewportRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setActiveScreenState((prevScreen) => {
      if (prevScreen === nextScreen) return prevScreen;
      if (!isHandlingPopStateRef.current) {
        if (nextScreen === 'home') {
          historyStackRef.current = ['home'];
        } else {
          const stack = historyStackRef.current;
          if (stack[stack.length - 1] !== nextScreen) {
            stack.push(nextScreen);
          }
        }
        try {
          window.history.pushState({ gpsScreen: nextScreen }, '', window.location.pathname);
        } catch {
          // ignore iframe history errors
        }
      }
      return nextScreen;
    });
  }, []);

  const navigateTo = useCallback(
    (nextScreen: ActiveScreen) => {
      if (nextScreen === activeScreenRef.current) return;
      const dirtyGuard = NavigationGuardService.getActiveDirtyGuard();
      if (dirtyGuard) {
        setUnsavedPrompt({
          guard: dirtyGuard,
          proceed: () => executeScreenTransition(nextScreen),
        });
        return;
      }
      executeScreenTransition(nextScreen);
    },
    [executeScreenTransition]
  );

  const popHistoryAndGoBack = useCallback(() => {
    if (historyStackRef.current.length > 1) {
      historyStackRef.current.pop();
      // Skip duplicate consecutive entries if any
      while (
        historyStackRef.current.length > 1 &&
        historyStackRef.current[historyStackRef.current.length - 1] === activeScreenRef.current
      ) {
        historyStackRef.current.pop();
      }
      const previousScreen =
        historyStackRef.current[historyStackRef.current.length - 1] || 'home';
      if (previousScreen === 'home' && mainViewportRef.current) {
        mainViewportRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setActiveScreenState(previousScreen);
      return;
    }

    setActiveScreenState(() => {
      historyStackRef.current = ['home'];
      return 'home';
    });
  }, []);

  const handleGoBack = useCallback(() => {
    return NavigationGuardService.resolveBackPress({
      activeScreen: activeScreenRef.current,
      hasExitPromptOpen: showExitConfirmRef.current,
      closeExitPrompt: () => setShowExitConfirm(false),
      hasUnsavedPromptOpen: Boolean(unsavedPromptRef.current),
      closeUnsavedPrompt: () => setUnsavedPrompt(null),
      openUnsavedPrompt: (guard, proceed) => setUnsavedPrompt({ guard, proceed }),
      navigateBackScreen: popHistoryAndGoBack,
      openExitPrompt: () => setShowExitConfirm(true),
    });
  }, [popHistoryAndGoBack]);

  useEffect(() => {
    StorageService.init();
    // Requirement 2: Automatically initialize GPS Chambai internal storage folder hierarchy on launch
    StorageFolderService.initFolders();
    // Version 1.1.1 safe idempotent migration for PTC Fund Recycle Bin
    PtcRecycleBinService.runPtcRecycleBinMigration();
    // Initialize project My Fonts folder registry & restore persisted font preferences across app restarts
    FontManager.initProjectFonts();
    void CustomFontService.applyFontPreferencesToDocument();
    void StickerVaultService.initPersistentVault();
    void purgeLegacyApkCaches();
    // Initialize global Day/Night theme preference across app restarts
    const cleanupThemeListener = ThemeService.initTheme();

    const refreshCustomization = () => {
      const next = StorageService.getCustomization();
      setCustomization(next);
      setIsDarkTheme(
        ThemeService.getThemeMode() === 'night' || next.themeMode === 'dark'
      );
      setSchoolProfile(StorageService.getResolvedSchoolProfile());
      void CustomFontService.applyFontPreferencesToDocument(next.fontPreferences);
    };
    const refreshSchoolProfile = () => {
      setSchoolProfile(StorageService.getResolvedSchoolProfile());
    };
    const refreshTheme = () => {
      const next = StorageService.getCustomization();
      setIsDarkTheme(
        ThemeService.getThemeMode() === 'night' || next.themeMode === 'dark'
      );
    };
    const refreshFonts = () => {
      void CustomFontService.applyFontPreferencesToDocument();
    };
    const onRequestExit = () => {
      setShowExitConfirm(true);
    };
    window.addEventListener('gps-customization-updated', refreshCustomization);
    window.addEventListener('gps-school-about-updated', refreshSchoolProfile);
    window.addEventListener('gps-theme-changed', refreshTheme);
    window.addEventListener('gps-custom-fonts-updated', refreshFonts);
    window.addEventListener('gps-typography-updated', refreshFonts);
    window.addEventListener('gps-font-preferences-updated', refreshFonts);
    window.addEventListener('gps-request-app-exit', onRequestExit);

    // Expose global Android hardware/gesture Back handler called by MainActivity.onBackPressed()
    const win = window as unknown as {
      __gpsHandleAndroidBack?: () => string;
    };
    win.__gpsHandleAndroidBack = () => handleGoBack();

    try {
      window.history.replaceState({ gpsScreen: 'home', rootGuard: true }, '', window.location.pathname);
      window.history.pushState({ gpsScreen: 'home' }, '', window.location.pathname);
    } catch {
      // ignore
    }

    const onPopState = () => {
      isHandlingPopStateRef.current = true;
      handleGoBack();
      try {
        window.history.pushState(
          { gpsScreen: historyStackRef.current[historyStackRef.current.length - 1] || 'home' },
          '',
          window.location.pathname
        );
      } catch {
        // ignore
      }
      setTimeout(() => {
        isHandlingPopStateRef.current = false;
      }, 50);
    };

    window.addEventListener('popstate', onPopState);
    const fadeTimer = window.setTimeout(() => setSplashFading(true), 650);
    const hideTimer = window.setTimeout(() => setShowSplash(false), 950);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
      cleanupThemeListener();
      delete win.__gpsHandleAndroidBack;
      window.removeEventListener('gps-customization-updated', refreshCustomization);
      window.removeEventListener('gps-school-about-updated', refreshSchoolProfile);
      window.removeEventListener('gps-theme-changed', refreshTheme);
      window.removeEventListener('gps-custom-fonts-updated', refreshFonts);
      window.removeEventListener('gps-typography-updated', refreshFonts);
      window.removeEventListener('gps-font-preferences-updated', refreshFonts);
      window.removeEventListener('gps-request-app-exit', onRequestExit);
      window.removeEventListener('popstate', onPopState);
    };
  }, [handleGoBack]);

  const toggleLanguage = useCallback(() => {
    setLang((l) => (l === 'en' ? 'ur' : 'en'));
  }, []);

  const renderScreen = () => {
    if (activeScreen.startsWith('custom_mod_')) {
      return (
        <ModuleTypographyScope moduleId={activeScreen}>
          <CustomUserModuleScreen
            moduleId={activeScreen}
            lang={lang}
            onNavigate={navigateTo}
            onBack={handleGoBack}
          />
        </ModuleTypographyScope>
      );
    }

    const renderBaseScreen = () => {
      switch (activeScreen) {
        case 'home':
          return <HomeScreen onNavigate={navigateTo} lang={lang} deviceMode={deviceMode} />;
        case 'classes':
          return (
            <PermanentHubDashboard
              hubId="classes"
              titleEn="Classes"
              titleUr="کلاسز"
              subtitleEn="Class • Certificate Issue • Struck Off • Lesson Plans • Student Diary"
              subtitleUr="کلاس • سرٹیفکیٹ اجراء • خارج شدہ طلبہ • اسباق کی منصوبہ بندی • ڈائری"
              headerGradientFrom={DISTINCT_HOME_CARD_THEMES.classes.gradientFrom}
              headerGradientTo={DISTINCT_HOME_CARD_THEMES.classes.gradientTo}
              testId="classes-hub-dashboard"
              fallbackCards={[
                {
                  id: 'class_module_main',
                  customKey: 'class_module_main',
                  en: 'Class',
                  ur: 'کلاس',
                  desc: 'KG/Kachi to Class 5 Records, Photos & PDF',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.class_module_main.shadowColor,
                  Icon: Users,
                },
                {
                  id: 'other_certificate',
                  customKey: 'other_certificate',
                  en: 'Certificate Issue',
                  ur: 'سرٹیفکیٹ اجراء',
                  desc: 'Official School Leaving Certificate (EMIS 16454)',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_certificate.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_certificate.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_certificate.shadowColor,
                  Icon: FileCheck,
                },
                {
                  id: 'other_struck_off',
                  customKey: 'other_struck_off',
                  en: 'Struck Off',
                  ur: 'خارج شدہ طلباء',
                  desc: 'Active Re-Admission & Deactive Register',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_struck_off.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_struck_off.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_struck_off.shadowColor,
                  Icon: UserMinus,
                },
                {
                  id: 'other_lesson_plans',
                  customKey: 'other_lesson_plans',
                  en: 'Lesson Plans',
                  ur: 'اسباق کی منصوبہ بندی',
                  desc: 'DCTE Teacher Lesson Plans (Print/PDF/Doc)',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_lesson_plans.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_lesson_plans.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_lesson_plans.shadowColor,
                  Icon: BookOpen,
                },
                {
                  id: 'other_daily_diary',
                  customKey: 'other_daily_diary',
                  en: 'Student Diary',
                  ur: 'طلبہ کی روزمرہ ڈائری',
                  desc: 'Daily Classwork, Homework & Parent Alert',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_daily_diary.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_daily_diary.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_daily_diary.shadowColor,
                  Icon: BookOpen,
                },
              ]}
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'class_module_main':
          return <ClassModule lang={lang} onNavigate={navigateTo} />;
        case 'admission':
          return (
            <StudentsRecordsDashboard
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'admission_new_admission':
          return (
            <NewAdmissionModule
              lang={lang}
              onBack={handleGoBack}
              onNavigate={navigateTo}
            />
          );
        case 'admission_students_record':
          return (
            <AdmissionModule
              initialSection="students"
              standaloneMode
              onBack={handleGoBack}
              lang={lang}
              onNavigate={navigateTo}
            />
          );
        case 'admission_monthly_new':
          return (
            <AdmissionModule
              initialSection="monthly_new"
              standaloneMode
              onBack={handleGoBack}
              lang={lang}
              onNavigate={navigateTo}
            />
          );
        case 'admission_daily_enrollment':
          return (
            <AdmissionModule
              initialSection="daily_enrollment"
              standaloneMode
              onBack={handleGoBack}
              lang={lang}
              onNavigate={navigateTo}
            />
          );
        case 'admission_uploading':
          return (
            <UploadingModule
              lang={lang}
              onBack={handleGoBack}
              onNavigate={navigateTo}
            />
          );
        case 'admission_camera':
          return (
            <CameraModule
              lang={lang}
              onBack={handleGoBack}
              onNavigate={navigateTo}
            />
          );
        case 'exam_hub':
          return (
            <PermanentHubDashboard
              hubId="exam_hub"
              titleEn="Exam"
              titleUr="امتحانات"
              subtitleEn="1st Semester • 2nd Semester • Time Table • Result • Award List • Exam Timetable"
              subtitleUr="فرسٹ سمسٹر • سیکنڈ سمسٹر • ٹائم ٹیبل • نتائج • ایوارڈ لسٹ • امتحانی ٹائم ٹیبل"
              headerGradientFrom={DISTINCT_HOME_CARD_THEMES.exam_hub.gradientFrom}
              headerGradientTo={DISTINCT_HOME_CARD_THEMES.exam_hub.gradientTo}
              testId="exam-hub-dashboard"
              fallbackCards={[
                {
                  id: 'other_exam_1',
                  customKey: 'other_exam_1',
                  en: '1st Semester Exam',
                  ur: 'فرسٹ سمسٹر امتحانات',
                  desc: '1st Semester Examination Paper Generator',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_exam_1.shadowColor,
                  Icon: FileText,
                },
                {
                  id: 'other_exam_2',
                  customKey: 'other_exam_2',
                  en: '2nd Semester Exam',
                  ur: 'سیکنڈ سمسٹر امتحانات',
                  desc: '2nd Semester Examination Paper Generator',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_exam_2.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_exam_2.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_exam_2.shadowColor,
                  Icon: FileText,
                },
                {
                  id: 'other_timetable',
                  customKey: 'other_timetable',
                  en: 'Time Table',
                  ur: 'ٹائم ٹیبل',
                  desc: 'Day | 7 Periods | Teacher & Subject',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_timetable.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_timetable.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_timetable.shadowColor,
                  Icon: Clock,
                },
                {
                  id: 'other_results',
                  customKey: 'other_results',
                  en: 'Report Card',
                  ur: 'رپورٹ کارڈ',
                  desc: '1st & 2nd Report Card (DMC) JPG/Print',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_results.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_results.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_results.shadowColor,
                  Icon: Award,
                },
                {
                  id: 'other_award_list',
                  customKey: 'other_award_list',
                  en: 'Award List',
                  ur: 'ایوارڈ لسٹ',
                  desc: 'Class-wise Marks Sheet, Pass/Fail & Position Holders',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_award_list.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_award_list.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_award_list.shadowColor,
                  Icon: ClipboardList,
                },
                {
                  id: 'other_exam_timetable',
                  customKey: 'other_exam_timetable',
                  en: 'Exam Timetable',
                  ur: 'امتحانی ٹائم ٹیبل',
                  desc: 'Date Sheet Grid (KG to Class 5) Print/PDF/JPG',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_exam_timetable.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_exam_timetable.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_exam_timetable.shadowColor,
                  Icon: Calendar,
                },
              ]}
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'office_data_hub':
          return (
            <PermanentHubDashboard
              hubId="office_data_hub"
              titleEn="Office Data"
              titleUr="آفس ڈیٹا"
              subtitleEn="SSR • PTC Funds • Office Data"
              subtitleUr="ایس ایس آر • پی ٹی سی فنڈز • آفس ریکارڈ"
              headerGradientFrom={DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientFrom}
              headerGradientTo={DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientTo}
              testId="office-data-hub-dashboard"
              fallbackCards={[
                {
                  id: 'ssr',
                  customKey: 'ssr',
                  en: 'SSR',
                  ur: 'سکول سیلف رپورٹنگ',
                  desc: 'School Status & Self Reporting Register',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.ssr.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.ssr.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.ssr.shadowColor,
                  Icon: FileSpreadsheet,
                },
                {
                  id: 'ptc_fund',
                  customKey: 'ptc_fund',
                  en: 'PTC Funds',
                  ur: 'پی ٹی سی فنڈز',
                  desc: 'Capitation, Consumable & Financial Balance',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.ptc_fund.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.ptc_fund.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.ptc_fund.shadowColor,
                  Icon: Wallet,
                },
                {
                  id: 'other_office_data',
                  customKey: 'other_office_data',
                  en: 'Office Data and Other',
                  ur: 'آفس ریکارڈ اور آرڈرز',
                  desc: 'Notifications, Orders & Performas',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_office_data.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_office_data.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_office_data.shadowColor,
                  Icon: Briefcase,
                },
              ]}
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'staff':
          return <StaffDirectoryModule lang={lang} />;
        case 'books':
          return <BooksAndGuidesModule initialSection="books" lang={lang} />;
        case 'guides':
          return <BooksAndGuidesModule initialSection="guides" lang={lang} />;
        case 'gallery':
          return (
            <PermanentHubDashboard
              hubId="gallery"
              titleEn="Gallery"
              titleUr="گیلری"
              subtitleEn="Images • Stickers & Files • Videos • Camera • Display Theme"
              subtitleUr="تصاویر • اسٹیکرز اور فائلیں • ویڈیوز • کیمرہ • ڈسپلے تھیم"
              headerGradientFrom={DISTINCT_HOME_CARD_THEMES.gallery.gradientFrom}
              headerGradientTo={DISTINCT_HOME_CARD_THEMES.gallery.gradientTo}
              testId="gallery-hub-dashboard"
              fallbackCards={[
                {
                  id: 'gallery_images',
                  customKey: 'gallery_images',
                  en: 'Images',
                  ur: 'تصاویر',
                  desc: 'School Photo Albums & Event Pictures',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.gallery_images.shadowColor,
                  Icon: ImageIcon,
                },
                {
                  id: 'gallery_stickers',
                  customKey: 'gallery_stickers',
                  en: 'Stickers & Files',
                  ur: 'اسٹیکرز اور فائلیں',
                  desc: 'Custom Folders • PNG/JPG/GIF Stickers • Signatures • Borders • PDF/Docs',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.gallery_stickers.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.gallery_stickers.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.gallery_stickers.shadowColor,
                  Icon: Sparkles,
                },
                {
                  id: 'videos',
                  customKey: 'videos',
                  en: 'Videos',
                  ur: 'ویڈیوز',
                  desc: 'Classroom & Event Videos',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.videos.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.videos.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.videos.shadowColor,
                  Icon: Video,
                },
                {
                  id: 'admission_camera',
                  customKey: 'admission_camera',
                  en: 'Camera',
                  ur: 'کیمرہ',
                  desc: 'Photo • Video • Document/Book Scanner • OCR • PDF Studio • QR/Barcode',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_camera.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.admission_camera.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.admission_camera.shadowColor,
                  Icon: Camera,
                },
                {
                  id: 'other_display_theme',
                  customKey: 'other_display_theme',
                  en: 'Display Theme',
                  ur: 'ڈسپلے تھیم',
                  desc: 'Background Wallpaper, Card Finishes & Inline Customization Studio',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_display_theme.shadowColor,
                  Icon: Palette,
                },
                {
                  id: 'other_dashboard_wallpaper',
                  customKey: 'other_dashboard_wallpaper',
                  en: 'Dashboard',
                  ur: 'ڈیش بورڈ',
                  desc: '11 Templates, 7 Card Filters & Independent Dashboard Background',
                  gradientFrom: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.gradientFrom,
                  gradientTo: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.gradientTo,
                  shadowColor: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.shadowColor,
                  Icon: LayoutGrid,
                },
              ]}
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'gallery_images':
          return <GalleryModule lang={lang} />;
        case 'gallery_stickers':
          return <GalleryStickersModule lang={lang} onBack={handleGoBack} />;
        case 'videos':
          return <VideosModule lang={lang} />;
        case 'ptc_fund':
          return <PtcFundModule lang={lang} />;
        case 'search':
          return <GlobalSearchModule onNavigate={navigateTo} lang={lang} />;
        case 'notifications':
          return <NotificationsModule onNavigate={navigateTo} lang={lang} />;
        case 'profile':
          return <ProfileCustomizationModule lang={lang} onToggleLang={toggleLanguage} />;
        case 'contact':
          return <ContactModule lang={lang} onBack={handleGoBack} />;
        case 'about':
          return (
            <div className="p-3.5 pb-8 animate-fade-in">
              <SchoolAboutSection />
            </div>
          );
        case 'other':
          return (
            <OtherDashboard
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'other_list_grid':
          return <OtherListGridModule onBack={handleGoBack} lang={lang} />;
        case 'other_display_theme':
        case 'other_customize':
          return <DisplayThemeModule onBack={handleGoBack} lang={lang} />;
        case 'other_dashboard_wallpaper':
          return <DashboardThemeModule onBack={handleGoBack} lang={lang} />;
        case 'other_font':
        case 'font_manager':
          return (
            <FontManagerModule
              onBack={handleGoBack}
              onNavigate={navigateTo}
              lang={lang}
            />
          );
        case 'other_export':
          return (
            <OtherExportModule
              onBack={handleGoBack}
              lang={lang}
            />
          );
        case 'other_create':
          return (
            <OtherCreateModule
              onBack={handleGoBack}
              onNavigate={navigateTo}
              lang={lang}
            />
          );
        case 'other_move':
          return <OtherMoveModule onBack={handleGoBack} lang={lang} />;
        case 'other_delete':
          return <OtherDeleteModule onBack={handleGoBack} lang={lang} />;
        case 'other_files':
          return <OfficeDataSubmodule onBack={handleGoBack} lang={lang} initialTab="other_files" />;
        case 'other_certificate':
          return <CertificateIssueSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_struck_off':
          return <StruckOffSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_exam_1':
          return (
            <SemesterExamSubmodule
              semester="1st Semester Exam"
              onBack={handleGoBack}
              lang={lang}
            />
          );
        case 'other_exam_2':
          return (
            <SemesterExamSubmodule
              semester="2nd Semester Exam"
              onBack={handleGoBack}
              lang={lang}
            />
          );
        case 'other_qr_scanner':
        case 'qr_attendance':
          return <QrAttendanceModule onBack={handleGoBack} lang={lang} />;
        case 'teacher_attendance':
          return (
            <TeacherAttendanceModule
              onBack={handleGoBack}
              onNavigate={navigateTo}
              lang={lang}
            />
          );
        case 'student_attendance':
          return <StudentsAttendanceModule onBack={handleGoBack} lang={lang} />;
        case 'board_attendance':
          return <BoardAttendanceModule onBack={handleGoBack} lang={lang} />;
        case 'other_attendance':
          return (
            <DailyAttendanceDashboard
              onNavigate={navigateTo}
              onBackToHome={handleGoBack}
              lang={lang}
              deviceMode={deviceMode}
            />
          );
        case 'other_timetable':
          return <TimetableSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_results':
          return <ResultsSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_award_list':
          return <ExamAwardListView onBack={handleGoBack} lang={lang} />;
        case 'other_exam_timetable':
          return <ExamTimetableView onBack={handleGoBack} lang={lang} />;
        case 'other_books_demand':
        case 'books_demand':
          return <BooksAndGuidesModule initialSection="book_demand" lang={lang} />;
        case 'other_lesson_plans':
          return <LessonPlansSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_daily_diary':
          return <DailyDiarySubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_ai':
          return <AiPortalSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_office_data':
          return <OfficeDataSubmodule onBack={handleGoBack} lang={lang} />;
        case 'other_backup':
          return <BackupRestoreSubmodule onBack={handleGoBack} lang={lang} />;
        case 'ssr':
          return <SsrModule onBack={handleGoBack} lang={lang} />;
        case 'file_manager':
          return <OtherExportModule onBack={handleGoBack} lang={lang} />;
        default:
          return <HomeScreen onNavigate={navigateTo} lang={lang} deviceMode={deviceMode} />;
      }
    };

    const nonModuleContainerScreens: ActiveScreen[] = [
      'home',
      'other',
      'other_attendance',
      'admission',
      'admission_new_admission',
      'admission_students_record',
      'admission_monthly_new',
      'admission_daily_enrollment',
      'admission_uploading',
      'admission_camera',
      'teacher_attendance',
      'student_attendance',
      'qr_attendance',
      'board_attendance',
      'other_qr_scanner',
      'gallery',
      'gallery_images',
      'gallery_stickers',
      'videos',
      'exam_hub',
      'other_exam_1',
      'other_exam_2',
      'other_timetable',
      'other_results',
      'other_award_list',
      'other_exam_timetable',
      'classes',
      'class_module_main',
      'other_certificate',
      'other_struck_off',
      'other_lesson_plans',
      'other_daily_diary',
      'office_data_hub',
      'ssr',
      'ptc_fund',
      'other_office_data',
      'other_list_grid',
      'other_display_theme',
      'other_customize',
      'other_font',
      'other_export',
      'other_create',
      'other_move',
      'other_delete',
      'other_files',
      'other_dashboard_wallpaper',
      'search',
      'notifications',
      'profile',
      'contact',
      'about',
      'font_manager',
    ];

    if (nonModuleContainerScreens.includes(activeScreen)) {
      return (
        <ModuleTypographyScope moduleId={activeScreen}>
          {renderBaseScreen()}
        </ModuleTypographyScope>
      );
    }

    const normalizedParentId: ActiveScreen =
      activeScreen === 'guides' ||
      activeScreen === 'other_books_demand' ||
      activeScreen === 'books_demand'
        ? 'books'
        : activeScreen;
    const coreMeta = CORE_SYSTEM_MODULES.find((m) => m.id === normalizedParentId);
    const parentTitle = coreMeta ? coreMeta.en : activeScreen;

    return (
      <ModuleTypographyScope moduleId={activeScreen}>
        <div>
          <SubModulesHostBanner
            parentModuleId={normalizedParentId}
            parentTitle={parentTitle}
            lang={lang}
            onNavigate={navigateTo}
          />
          {renderBaseScreen()}
        </div>
      </ModuleTypographyScope>
    );
  };

  const isSmallScreenViewingWideMode =
    deviceMode !== MOBILE_MODE && environment.viewportWidth < config.targetMinWidthPx;

  const containerWidthClass =
    deviceMode === MOBILE_MODE
      ? 'max-w-[430px] h-[100dvh] md:h-[min(94dvh,780px)] md:my-2 md:rounded-[30px] md:border-[5px] md:border-slate-800 md:shadow-2xl'
      : deviceMode === TABLET_MODE
      ? isSmallScreenViewingWideMode
        ? 'w-[740px] max-w-none'
        : 'max-w-[960px] h-[100dvh] xl:h-[min(95dvh,860px)] xl:my-2 xl:rounded-[26px] xl:border-[4px] xl:border-slate-800 xl:shadow-2xl'
      : isSmallScreenViewingWideMode
      ? 'w-[1060px] max-w-none'
      : 'max-w-[1600px] h-[100dvh]';

  const unifiedBgActive =
    customization.dashboardWallpaperConfig?.applyBackgroundEverywhere !== false;

  const shellDynamicStyle: React.CSSProperties = {
    backgroundImage:
      !unifiedBgActive && customization.appWallpaperUrl
        ? `url(${customization.appWallpaperUrl})`
        : undefined,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };

  if (isSmallScreenViewingWideMode) {
    shellDynamicStyle.width = `${config.targetMinWidthPx}px`;
    if (isScaledToFit && effectiveScale < 1) {
      (shellDynamicStyle as Record<string, unknown>).zoom = effectiveScale;
      shellDynamicStyle.height = `${Math.round(environment.viewportHeight / effectiveScale)}px`;
    } else {
      shellDynamicStyle.minWidth = `${config.targetMinWidthPx}px`;
      shellDynamicStyle.height = '100dvh';
    }
  }

  return (
    <BottomActionBarProvider>
      <div
        data-testid="app-outer-viewport"
        data-active-mode={deviceMode}
        data-layout-token={modeToken}
        className={`min-h-[100dvh] bg-slate-900 flex flex-col ${
          isSmallScreenViewingWideMode && !isScaledToFit
            ? 'items-start justify-start overflow-x-auto'
            : 'items-center justify-center overflow-x-hidden'
        }`}
      >
        {/* Global Print Preview & PDF/Word Export Modal */}
        <PrintPreviewModal />

        {/* Mobile / Tablet / Desktop App Container */}
        <div
          data-app-shell="true"
          data-device-mode={deviceMode}
          data-layout-token={modeToken}
          onTouchStart={(e) => {
            if (sideMenuOpen) return;
            const t = e.touches[0];
            if (!t) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const isRtl = lang === 'ur';
            const distFromEdge = isRtl ? rect.right - t.clientX : t.clientX - rect.left;
            if (distFromEdge >= 0 && distFromEdge <= 32) {
              edgeSwipeStartRef.current = { x: t.clientX, y: t.clientY };
            } else {
              edgeSwipeStartRef.current = null;
            }
          }}
          onTouchEnd={(e) => {
            const start = edgeSwipeStartRef.current;
            edgeSwipeStartRef.current = null;
            if (!start || sideMenuOpen) return;
            const t = e.changedTouches[0];
            if (!t) return;
            const dx = t.clientX - start.x;
            const dy = Math.abs(t.clientY - start.y);
            if (dy > 70) return;
            const isRtl = lang === 'ur';
            if ((!isRtl && dx > 48) || (isRtl && dx < -48)) {
              setSideMenuOpen(true);
            }
          }}
          className={`w-full ${containerWidthClass} ${
            unifiedBgActive
              ? 'bg-transparent'
              : 'bg-slate-50 dark:bg-[#0B1120]'
          } text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden relative transition-all duration-300`}
          style={shellDynamicStyle}
        >
          {/* Universal App-Wide Background Wallpaper Layer */}
          <UnifiedAppBackdrop
            customization={customization}
            isDarkTheme={isDarkTheme}
          />

          {/* Global Navigation Side Menu Drawer */}
          <SideMenuDrawer
            isOpen={sideMenuOpen}
            onClose={() => setSideMenuOpen(false)}
            activeScreen={activeScreen}
            onNavigate={navigateTo}
            lang={lang}
          />

          {/* Launch Splash Screen -> smoothly reveals Opening Dashboard */}
          {showSplash && (
            <div
              onClick={() => setShowSplash(false)}
              className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#064E3B] via-[#065F46] to-[#047857] text-white px-6 text-center transition-opacity duration-300 cursor-pointer ${
                splashFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <img
                src={schoolProfile.logoUrl}
                alt={`${schoolProfile.schoolName} Logo`}
                className="w-24 h-24 rounded-full object-contain border-4 border-amber-300 shadow-2xl mb-4 bg-white/10"
              />
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {schoolProfile.primaryLine}
              </h1>
              <p className="text-base sm:text-lg font-bold text-emerald-100 mt-0.5">
                {schoolProfile.secondaryLine}
              </p>
              <p className="text-sm font-black text-amber-300 mt-1 tabular-nums">
                EMIS Code: {schoolProfile.emisCode}
              </p>
              <p className="text-[11px] font-semibold text-emerald-100/90 mt-3">
                {schoolProfile.department}
              </p>
            </div>
          )}

          {/* Top Navigation Bar with Side Menu Button, Global Day/Night Theme Switch & Device View Icons */}
          <div className="relative z-10 flex flex-col flex-1 min-h-0 overflow-hidden">
          <Header
            activeScreen={activeScreen}
            onNavigate={navigateTo}
            onBack={handleGoBack}
            onRequestExit={() => setShowExitConfirm(true)}
            onOpenSideMenu={() => setSideMenuOpen(true)}
            lang={lang}
            onToggleLang={toggleLanguage}
            deviceMode={deviceMode}
            onChangeDeviceMode={setDeviceMode}
          />

          {/* Tablet / Desktop Workspace Context & Scale Bar */}
          <DeviceWorkspaceBar activeScreen={activeScreen} lang={lang} />

          {/* Main Workspace Body — Includes Left Sidebar in DESKTOP_MODE */}
          <div className="flex-1 flex flex-row min-h-0 overflow-hidden">
            {deviceMode === DESKTOP_MODE && (
              <DesktopSidebarNav
                activeScreen={activeScreen}
                onNavigate={navigateTo}
                lang={lang}
              />
            )}

            <div className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              {/* Scrollable Screen Viewport */}
              <main
                ref={mainViewportRef}
                data-testid="app-main-viewport"
                data-device-mode={deviceMode}
                className="flex-1 no-scrollbar overflow-y-auto overflow-x-hidden pb-4"
              >
                {activeScreen !== 'home' && (
                  <div
                    data-testid="module-sync-all-bar"
                    className="flex items-center justify-between gap-2 px-3 py-1 bg-slate-900/5 dark:bg-slate-900/70 border-b border-slate-200/70 dark:border-slate-800/80"
                  >
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate">
                      {lang === 'ur'
                        ? 'فون سٹوریج: Download/GPS Chambai Kohat/'
                        : 'Phone Storage: Download/GPS Chambai Kohat/'}
                    </span>
                    <SyncAllFoldersButton lang={lang} compact />
                  </div>
                )}
                {renderScreen()}
              </main>

              {/* MODULE 03: Global Bottom Action Bar for All Modules */}
              <div className="shrink-0">
                <GlobalBottomActionBar
                  activeScreen={activeScreen}
                  lang={lang}
                  onGoBack={handleGoBack}
                  onNavigate={navigateTo}
                />
              </div>
            </div>
          </div>
          </div>

          {/* Unsaved Changes Guard Dialog (only shown when form is genuinely dirty) */}
          {unsavedPrompt && (
            <div
              data-testid="unsaved-changes-dialog"
              className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
            >
              <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-700 shrink-0">
                    <AlertTriangle size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {lang === 'ur' ? 'غیر محفوظ تبدیلیاں' : 'Unsaved Changes'}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {lang === 'ur'
                        ? 'اس فارم میں غیر محفوظ تبدیلیاں موجود ہیں۔ جانے سے پہلے محفوظ کریں، رد کریں، یا یہیں رہیں؟'
                        : `You have unsaved changes${unsavedPrompt.guard.label ? ` in ${unsavedPrompt.guard.label}` : ''}. Would you like to save before leaving?`}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid="unsaved-stay-btn"
                    disabled={isSavingDirtyBeforeNav}
                    onClick={() => setUnsavedPrompt(null)}
                    className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer"
                  >
                    {lang === 'ur' ? 'یہیں رہیں' : 'Stay'}
                  </button>
                  <button
                    type="button"
                    data-testid="unsaved-discard-btn"
                    disabled={isSavingDirtyBeforeNav}
                    onClick={() => {
                      const promptState = unsavedPrompt;
                      setUnsavedPrompt(null);
                      promptState.guard.onDiscard?.();
                      promptState.proceed();
                    }}
                    className="px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                  >
                    {lang === 'ur' ? 'رد کریں' : 'Discard'}
                  </button>
                  <button
                    type="button"
                    data-testid="unsaved-save-btn"
                    disabled={isSavingDirtyBeforeNav}
                    onClick={async () => {
                      const promptState = unsavedPrompt;
                      setIsSavingDirtyBeforeNav(true);
                      try {
                        const savedOk = await promptState.guard.onSave();
                        if (savedOk) {
                          setUnsavedPrompt(null);
                          promptState.proceed();
                        }
                      } finally {
                        setIsSavingDirtyBeforeNav(false);
                      }
                    }}
                    className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                  >
                    {isSavingDirtyBeforeNav
                      ? lang === 'ur'
                        ? 'محفوظ ہو رہا ہے...'
                        : 'Saving...'
                      : lang === 'ur'
                      ? 'محفوظ کریں'
                      : 'Save'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Exit Confirmation Dialog (triggered from Home Back or Separate Exit Button) */}
          {showExitConfirm && (
            <div
              data-testid="exit-confirmation-dialog"
              className="fixed inset-0 z-[270] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
            >
              <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-2xl bg-rose-100 text-rose-600 shrink-0">
                    <LogOut size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {lang === 'ur' ? 'جی پی ایس چمبئی بند کریں؟' : 'Exit GPS Chambai?'}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {lang === 'ur'
                        ? 'کیا آپ واقعی ایپلیکیشن بند کرنا چاہتے ہیں؟'
                        : 'Are you sure you want to close the application?'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid="exit-cancel-btn"
                    onClick={() => setShowExitConfirm(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-black cursor-pointer"
                  >
                    {lang === 'ur' ? 'منسوخ کریں' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    data-testid="exit-confirm-btn"
                    onClick={() => {
                      setShowExitConfirm(false);
                      const res = executeNativeOrWebAppExit();
                      if (res === 'web_closed') {
                        setAppClosedInBrowser(true);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>{lang === 'ur' ? 'باہر نکلیں' : 'Exit'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Clean Web Fallback Screen if Browser Prevents Tab Close on Exit */}
          {appClosedInBrowser && (
            <div
              data-testid="app-closed-screen"
              className="fixed inset-0 z-[280] flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center space-y-4"
            >
              <div className="w-16 h-16 rounded-2xl bg-emerald-600/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                <LogOut size={28} />
              </div>
              <h2 className="text-xl font-black">GPS Chambai Closed</h2>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                All your records are safely stored. You may close this browser window or reopen the application below.
              </p>
              <button
                type="button"
                onClick={() => setAppClosedInBrowser(false)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Reopen Application</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomActionBarProvider>
  );
}

export function App() {
  return (
    <DeviceLayoutProvider>
      <TypographyProvider>
        <AppShellContent />
      </TypographyProvider>
    </DeviceLayoutProvider>
  );
}

export default App;
