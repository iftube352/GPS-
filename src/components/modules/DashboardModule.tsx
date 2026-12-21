import React, { useState, useEffect, useCallback } from 'react';
import {
  Info,
  Star,
  Calendar,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  DashboardCardFinishId,
  DashboardDesignStyleId,
  DashboardWallpaperConfig,
  DeviceFrameMode,
  TeacherAttendanceStatus,
} from '../../types';
import { DESKTOP_MODE, TABLET_MODE } from '../../services/deviceLayoutManager';
import { StorageService } from '../../services/storage';
import { ThemeService } from '../../services/themeService';
import {
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  normalizeDashboardDesignStyleId,
  resolveDashboardDesignTheme,
  resolveDashboardPreset,
  resolveTemplateCardFilter,
} from '../../data/dashboardWallpaperPresets';
import { buildDashboardCardFilterSurfaceStyle } from '../../utils/glassCardStyle';
import {
  ATTENDANCE_LAUNCH_INTENT_KEY,
  getLocalTodayIso,
} from './OtherModule/AttendanceSubmodule';
import { CLASS_LAUNCH_INTENT_KEY } from './ClassModule';
import { DAILY_ENROLLMENT_LAUNCH_FILTER_KEY } from './DailyEnrollmentModule';
import { MONTHLY_NEW_ADMISSION_FOCUS_CLASS_KEY } from './MonthlyNewAdmissionModule';
import { getClassMetaByIdOrName } from '../../utils/classColors';
import { computeTodayStudentsCounts } from '../../services/attendanceRegisterService';
import { BOARD_ATTENDANCE_EVENT } from '../../services/boardAttendanceService';
import { TodayStudentsAttendanceTableCard } from './TodayStudentsAttendanceTableCard';
import { TodayTeachersAttendanceCard } from './TodayTeachersAttendanceCard';
import { DateFormatter } from '../../utils/dateFormatter';
import {
  BanknoteSticker,
  BooksDeskSticker,
  ClassBadgeIcon,
  ClassBlackboardSticker,
  EnrollmentTrendSticker,
  GoldStarSticker,
  GreenWalletSticker,
  LeatherCashWalletSticker,
  MiniCalendarTapIcon,
  PersonPlusSparkleSticker,
  PersonStarSticker,
  PtcMetricBoxIcon,
  StudentFaceAvatar,
  TapHandSticker,
} from './DashboardStickerIcons';

interface DashboardSectionProps {
  lang?: 'en' | 'ur';
  deviceMode?: DeviceFrameMode;
  logoUrl?: string;
  isDarkTheme?: boolean;
  onNavigate?: (screen: ActiveScreen) => void;
  overrideDashboardStyle?: DashboardDesignStyleId;
  overrideCardFilter?: DashboardCardFinishId | 'none';
  previewMode?: boolean;
}

type ClassKey = 'kg' | '1st' | '2nd' | '3rd' | '4th' | '5th';

interface MonthlyClassEntry {
  total: number;
  f: number;
  g: number;
  p: number;
  d: number;
}

interface LiveAttendanceStats {
  teacherTargetDate: string;
  teachers: {
    present: number;
    absent: number;
    leave: number;
    onduty: number;
    total: number;
  };
  students: {
    present: number;
    absent: number;
    leave: number;
    totalActive: number;
  };
  classWise: Record<ClassKey, number>;
  newAdmissionMonth: Record<ClassKey, MonthlyClassEntry>;
  dailyEnrollment: {
    f: number;
    g: number;
    p: number;
    d: number;
  };
  ptc: {
    received: number;
    withdrawn: number;
    available: number;
  };
  lifecycle: {
    totalActive: number;
    totalStruckOff: number;
    currentStruckOff: number;
    totalReAdmitted: number;
    totalCertificateIssued: number;
    netDropout: number;
  };
}

const SCHOOL_BUILDING_ORIGINAL_SRC = '/assets/aistudio/20261206_194956_1e8120b0.png';

const CLASS_META_ITEMS: {
  key: ClassKey;
  label: string;
  color: string;
  softBg: string;
  softBorder: string;
  gradient: string;
}[] = [
  {
    key: 'kg',
    label: 'KG',
    color: '#10B981',
    softBg: '#ECFDF5',
    softBorder: '#6EE7B7',
    gradient: 'linear-gradient(135deg, #22C55E 0%, #059669 100%)',
  },
  {
    key: '1st',
    label: '1st',
    color: '#2563EB',
    softBg: '#EFF6FF',
    softBorder: '#93C5FD',
    gradient: 'linear-gradient(135deg, #38BDF8 0%, #2563EB 100%)',
  },
  {
    key: '2nd',
    label: '2nd',
    color: '#D97706',
    softBg: '#FFFBEB',
    softBorder: '#FCD34D',
    gradient: 'linear-gradient(135deg, #FBBF24 0%, #D97706 100%)',
  },
  {
    key: '3rd',
    label: '3rd',
    color: '#DB2777',
    softBg: '#FDF2F8',
    softBorder: '#F9A8D4',
    gradient: 'linear-gradient(135deg, #F472B6 0%, #DB2777 100%)',
  },
  {
    key: '4th',
    label: '4th',
    color: '#7C3AED',
    softBg: '#F5F3FF',
    softBorder: '#C4B5FD',
    gradient: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
  },
  {
    key: '5th',
    label: '5th',
    color: '#DC2626',
    softBg: '#FEF2F2',
    softBorder: '#FCA5A5',
    gradient: 'linear-gradient(135deg, #F87171 0%, #DC2626 100%)',
  },
];

function formatCompactRupees(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return safe.toLocaleString('en-US');
}

function formatFullRupees(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-US')}`;
}

function computeLiveAttendanceStats(): LiveAttendanceStats {
  const todayIso = getLocalTodayIso();

  // 1. Teachers Attendance
  const staffList = StorageService.getOfficialTeachers();
  const allTeacherRecs = StorageService.getTeacherAttendance();
  const teacherTargetDate =
    allTeacherRecs.find((r) => r.date === todayIso)?.date ||
    allTeacherRecs[0]?.date ||
    todayIso;
  const teacherRec = StorageService.getTeacherAttendanceByDate(teacherTargetDate);

  let tPresent = 0;
  let tAbsent = 0;
  let tLeave = 0;
  let tOnduty = 0;

  staffList.forEach((s) => {
    const st = teacherRec.statusMap?.[s.id] || 'Present';
    if (st === 'Present' || st === 'Late') tPresent++;
    else if (st === 'Absent') tAbsent++;
    else if (st === 'Leave') tLeave++;
    else if (st === 'On-Duty') tOnduty++;
  });

  // 2. Students Attendance
  const activeStudents = StorageService.getActiveStudents();
  const allStudentAtt = StorageService.getAttendance();
  const {
    present: sPresent,
    absent: sAbsent,
    leave: sLeave,
  } = computeTodayStudentsCounts(activeStudents, allStudentAtt, todayIso);

  // 3. Class-wise Students
  const classWise: Record<ClassKey, number> = {
    kg: 0,
    '1st': 0,
    '2nd': 0,
    '3rd': 0,
    '4th': 0,
    '5th': 0,
  };
  activeStudents.forEach((st) => {
    const metaId = getClassMetaByIdOrName(st.classId).id;
    if (metaId === 'c-kachi') classWise.kg++;
    else if (metaId === 'c-1') classWise['1st']++;
    else if (metaId === 'c-2') classWise['2nd']++;
    else if (metaId === 'c-3') classWise['3rd']++;
    else if (metaId === 'c-4') classWise['4th']++;
    else if (metaId === 'c-5') classWise['5th']++;
  });

  // 4. Monthly New Admission per class + F/G/P/D breakdown
  const emptyEntry = (): MonthlyClassEntry => ({ total: 0, f: 0, g: 0, p: 0, d: 0 });
  const newAdmissionMonth: Record<ClassKey, MonthlyClassEntry> = {
    kg: emptyEntry(),
    '1st': emptyEntry(),
    '2nd': emptyEntry(),
    '3rd': emptyEntry(),
    '4th': emptyEntry(),
    '5th': emptyEntry(),
  };

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const sheet = StorageService.getMonthlyNewAdmissionSheet(monthKey);

  const metaToKey = (metaId: string): ClassKey | null => {
    if (metaId === 'c-kachi') return 'kg';
    if (metaId === 'c-1') return '1st';
    if (metaId === 'c-2') return '2nd';
    if (metaId === 'c-3') return '3rd';
    if (metaId === 'c-4') return '4th';
    if (metaId === 'c-5') return '5th';
    return null;
  };

  if (sheet.classBlocks && sheet.classBlocks.length > 0) {
    const mIdx = Math.max(0, Math.min(11, sheet.activeMonthIndex ?? 8));
    sheet.classBlocks.forEach((blk) => {
      const lbl = blk.classLabel.toUpperCase().trim();
      const metaId =
        lbl === 'N' || lbl === 'PREP' || lbl.includes('KG') || lbl.includes('KACHI')
          ? 'c-kachi'
          : getClassMetaByIdOrName(blk.classId || blk.classLabel).id;
      const key = metaToKey(metaId);
      if (!key) return;
      blk.categories.forEach((cat) => {
        const num = parseFloat(String(cat.monthValues[mIdx] ?? '').trim());
        const val = Number.isFinite(num) ? Math.max(0, num) : 0;
        const cid = cat.id.toLowerCase();
        if (cid.endsWith('-f')) newAdmissionMonth[key].f += val;
        else if (cid.endsWith('-g')) newAdmissionMonth[key].g += val;
        else if (cid.endsWith('-p')) newAdmissionMonth[key].p += val;
        else if (cid.endsWith('-d')) newAdmissionMonth[key].d += val;
        newAdmissionMonth[key].total += val;
      });
    });
  } else if (sheet.rows && sheet.rows.length > 0) {
    sheet.rows.forEach((r) => {
      const key = metaToKey(getClassMetaByIdOrName(r.classId || r.className).id);
      if (!key) return;
      const f = Number(r.freshF) || 0;
      const g = Number(r.govtG) || 0;
      const p = Number(r.privateP) || 0;
      const d = Number(r.dropoutD) || 0;
      const tot = Number(r.newAdmissionTotal) || f + g + p + d;
      newAdmissionMonth[key] = { f, g, p, d, total: tot };
    });
  }

  // 5. Daily New Enrollment
  const dailyEnroll = StorageService.getDailyEnrollmentCategoryTotals();

  // 6. PTC Fund Live Balances
  const ptcBalances = StorageService.getPtcBalances();

  // 7. Student Lifecycle & Dropout Stats
  const lifecycle = StorageService.getStudentLifecycleStats();

  return {
    teacherTargetDate,
    teachers: {
      present: tPresent,
      absent: tAbsent,
      leave: tLeave,
      onduty: tOnduty,
      total: Math.max(staffList.length, tPresent + tAbsent + tLeave + tOnduty),
    },
    students: {
      present: sPresent,
      absent: sAbsent,
      leave: sLeave,
      totalActive: activeStudents.length,
    },
    classWise,
    newAdmissionMonth,
    dailyEnrollment: {
      f: dailyEnroll.f,
      g: dailyEnroll.g,
      p: dailyEnroll.p,
      d: dailyEnroll.d,
    },
    ptc: {
      received: ptcBalances.totalReceived,
      withdrawn: ptcBalances.withdrawn,
      available: ptcBalances.available,
    },
    lifecycle: {
      totalActive: lifecycle.totalActive,
      totalStruckOff: lifecycle.totalStruckOff,
      currentStruckOff: lifecycle.currentStruckOff,
      totalReAdmitted: lifecycle.totalReAdmitted,
      totalCertificateIssued: lifecycle.totalCertificateIssued,
      netDropout: lifecycle.netDropout,
    },
  };
}


/** Scenic Backdrop Helper kept exported for UnifiedAppBackdrop */
export const ThemeBackdropScene: React.FC<{
  sceneType?: 'campus_blur' | 'courtyard_assembly' | 'veranda_blur' | 'none';
}> = () => null;

export const DashboardSection: React.FC<DashboardSectionProps> = ({
  deviceMode = 'mobile',
  logoUrl,
  isDarkTheme = false,
  onNavigate,
  overrideDashboardStyle,
  overrideCardFilter,
  previewMode = false,
}) => {
  const [logoError, setLogoError] = useState(false);
  const [buildingImgError, setBuildingImgError] = useState(false);
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [darkThemeState, setDarkThemeState] = useState<boolean>(
    () =>
      Boolean(isDarkTheme) ||
      ThemeService.getThemeMode() === 'night' ||
      StorageService.getCustomization().themeMode === 'dark'
  );
  const [schoolProfile, setSchoolProfile] = useState(() =>
    StorageService.getResolvedSchoolProfile()
  );
  const [liveStats, setLiveStats] = useState<LiveAttendanceStats>(() =>
    computeLiveAttendanceStats()
  );

  const refreshStats = useCallback(() => {
    setLiveStats(computeLiveAttendanceStats());
  }, []);

  useEffect(() => {
    setDarkThemeState(
      Boolean(isDarkTheme) ||
        ThemeService.getThemeMode() === 'night' ||
        customization.themeMode === 'dark'
    );
  }, [isDarkTheme, customization.themeMode]);

  useEffect(() => {
    refreshStats();
    const refreshCustomization = () => {
      const next = StorageService.getCustomization();
      setCustomization(next);
      setSchoolProfile(StorageService.getResolvedSchoolProfile());
      setLogoError(false);
      setDarkThemeState(
        Boolean(isDarkTheme) ||
          ThemeService.getThemeMode() === 'night' ||
          next.themeMode === 'dark'
      );
    };
    const refreshSchoolAbout = () => {
      setSchoolProfile(StorageService.getResolvedSchoolProfile());
      setLogoError(false);
    };
    const refreshTheme = () => {
      const next = StorageService.getCustomization();
      setDarkThemeState(
        Boolean(isDarkTheme) ||
          ThemeService.getThemeMode() === 'night' ||
          next.themeMode === 'dark'
      );
    };
    const events = [
      'gps-teacher-attendance-updated',
      'gps-attendance-updated',
      BOARD_ATTENDANCE_EVENT,
      'gps-staff-updated',
      'gps-students-updated',
      'gps-ptc-updated',
      'gps-monthly-admission-updated',
      'gps-daily-enrollment-updated',
      'gps-results-updated',
      'gps-struck-off-updated',
      'gps-certificates-updated',
      'storage',
    ];
    events.forEach((ev) => window.addEventListener(ev, refreshStats));
    window.addEventListener('gps-customization-updated', refreshCustomization);
    window.addEventListener('gps-school-about-updated', refreshSchoolAbout);
    window.addEventListener('gps-theme-changed', refreshTheme);
    window.addEventListener('storage', refreshCustomization);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, refreshStats));
      window.removeEventListener('gps-customization-updated', refreshCustomization);
      window.removeEventListener('gps-school-about-updated', refreshSchoolAbout);
      window.removeEventListener('gps-theme-changed', refreshTheme);
      window.removeEventListener('storage', refreshCustomization);
    };
  }, [isDarkTheme, refreshStats]);

  const openTeacherAttendance = (filter?: TeacherAttendanceStatus) => {
    if (previewMode) return;
    try {
      sessionStorage.setItem(
        ATTENDANCE_LAUNCH_INTENT_KEY,
        JSON.stringify({
          tab: 'teachers',
          teacherScreen: filter ? 'mark' : 'home',
          teacherDate: liveStats.teacherTargetDate,
          teacherFilter: filter || 'ALL',
        })
      );
      window.dispatchEvent(new Event('gps-attendance-launch-intent'));
    } catch {
      // ignore
    }
    onNavigate?.('teacher_attendance');
  };

  const openDailyAttendanceHub = () => {
    if (previewMode) return;
    onNavigate?.('other_attendance');
  };

  const openStudentAttendance = (statusFilter?: 'P' | 'A' | 'L') => {
    if (previewMode) return;
    const todayIso = getLocalTodayIso();
    let targetClassId = 'c-kachi';

    if (statusFilter) {
      const todayRecs = StorageService.getAttendance().filter((a) => a.date === todayIso);
      const matchingClassRec = todayRecs.find((rec) => {
        if (rec.records) {
          return Object.values(rec.records).some((v) => v === statusFilter);
        }
        return false;
      });
      if (matchingClassRec?.classId) {
        targetClassId = getClassMetaByIdOrName(matchingClassRec.classId).id;
      }
    }

    try {
      sessionStorage.setItem(
        ATTENDANCE_LAUNCH_INTENT_KEY,
        JSON.stringify({
          tab: 'students',
          studentSubmode: 'daily',
          studentDate: todayIso,
          studentFilter: statusFilter || 'ALL',
          classId: targetClassId,
        })
      );
      window.dispatchEvent(new Event('gps-attendance-launch-intent'));
    } catch {
      // ignore
    }
    onNavigate?.('student_attendance');
  };

  const openClassModule = (segId?: string) => {
    if (previewMode) return;
    const segToClassId: Record<string, string> = {
      kg: 'c-kachi',
      '1st': 'c-1',
      '2nd': 'c-2',
      '3rd': 'c-3',
      '4th': 'c-4',
      '5th': 'c-5',
    };
    const mappedClassId = segId ? segToClassId[segId] || null : null;
    try {
      sessionStorage.setItem(
        CLASS_LAUNCH_INTENT_KEY,
        JSON.stringify({ classId: mappedClassId, tab: 'students' })
      );
      window.dispatchEvent(new Event('gps-class-launch-intent'));
    } catch {
      // ignore
    }
    onNavigate?.('class_module_main');
  };

  const openMonthlyNewAdmissionModule = (segId?: string) => {
    if (previewMode) return;
    const segToClassId: Record<string, string> = {
      kg: 'c-kachi',
      '1st': 'c-1',
      '2nd': 'c-2',
      '3rd': 'c-3',
      '4th': 'c-4',
      '5th': 'c-5',
    };
    const mappedClassId = segId ? segToClassId[segId] : undefined;
    if (mappedClassId) {
      try {
        sessionStorage.setItem(
          MONTHLY_NEW_ADMISSION_FOCUS_CLASS_KEY,
          JSON.stringify({ classId: mappedClassId })
        );
        window.dispatchEvent(new Event('gps-monthly-admission-focus'));
      } catch {
        // ignore
      }
    }
    onNavigate?.('admission_monthly_new');
  };

  const openDailyEnrollmentModule = (segId?: string) => {
    if (previewMode) return;
    const segToCat: Record<string, 'F' | 'G' | 'P' | 'D'> = {
      f: 'F',
      g: 'G',
      p: 'P',
      d: 'D',
    };
    if (segId && segToCat[segId]) {
      try {
        sessionStorage.setItem(
          DAILY_ENROLLMENT_LAUNCH_FILTER_KEY,
          JSON.stringify({ category: segToCat[segId] })
        );
      } catch {
        // ignore
      }
    }
    onNavigate?.('admission_daily_enrollment');
  };

  const openManualClickerAttendance = (clsBtnId: string) => {
    if (previewMode) return;
    const btnToClassId: Record<string, string> = {
      kg: 'c-kachi',
      '1st': 'c-1',
      '2nd': 'c-2',
      '3rd': 'c-3',
      '4th': 'c-4',
      '5th': 'c-5',
    };
    const mappedClassId = btnToClassId[clsBtnId.toLowerCase()] || 'c-kachi';
    try {
      sessionStorage.setItem(
        ATTENDANCE_LAUNCH_INTENT_KEY,
        JSON.stringify({
          tab: 'students',
          studentSubmode: 'daily',
          studentDate: getLocalTodayIso(),
          studentFilter: 'ALL',
          classId: mappedClassId,
        })
      );
      window.dispatchEvent(new Event('gps-attendance-launch-intent'));
    } catch {
      // ignore
    }
    onNavigate?.('student_attendance');
  };

  const resolvedLogoSrc = logoUrl || schoolProfile.logoUrl || '/assets/aistudio/20260903_200547_79893d25.png';
  const wpConfig: DashboardWallpaperConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };
  const styleId: DashboardDesignStyleId = overrideDashboardStyle
    ? normalizeDashboardDesignStyleId(overrideDashboardStyle)
    : normalizeDashboardDesignStyleId(wpConfig.designStyleId);

  const dark = darkThemeState;
  const activeCardFilter: DashboardCardFinishId | 'none' =
    overrideCardFilter !== undefined
      ? overrideCardFilter
      : resolveTemplateCardFilter(wpConfig, styleId);
  const isGlassFilterActive = activeCardFilter !== 'none';

  const designTheme = resolveDashboardDesignTheme(styleId);
  const customWallpaperUrl = wpConfig.url || customization.dashboardWallpaperUrl || '';
  const activePreset = resolveDashboardPreset(wpConfig.presetId, styleId);
  const unifiedBgActive = !previewMode && wpConfig.applyBackgroundEverywhere !== false;
  const isDesktop = deviceMode === DESKTOP_MODE;
  const isTablet = deviceMode === TABLET_MODE;

  // Derived metrics
  const tTotal = Math.max(1, liveStats.teachers.total);
  const tPresentPct = Math.round((liveStats.teachers.present / tTotal) * 100);

  // Highlighted class in Monthly New Admission (highest count row for designs 04 & 07)
  const topMonthlyClassKey: ClassKey = (
    CLASS_META_ITEMS.slice().sort(
      (a, b) =>
        liveStats.newAdmissionMonth[b.key].total -
        liveStats.newAdmissionMonth[a.key].total
    )[0]?.key || '1st'
  );

  // Live local time & date strings for Designs 06 & 07 banner badges
  const nowDateObj = new Date();
  const shortDateStr = DateFormatter.todayFormatted(nowDateObj);
  const weekdayEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
    nowDateObj.getDay()
  ];
  const longDateStr = `${weekdayEn}, ${shortDateStr}`;
  const shortTimeStr = nowDateObj.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Design groupings matching exact uploaded reference images
  const isCompact2x2Grid =
    styleId === 'design_02' ||
    styleId === 'design_03' ||
    styleId === 'design_05' ||
    styleId === 'design_09' ||
    styleId === 'design_11';
  const isStackedVertical =
    styleId === 'design_01' ||
    styleId === 'design_04' ||
    styleId === 'design_06' ||
    styleId === 'design_07';
  const isDesign08 = styleId === 'design_08';
  const isDesign10 = styleId === 'design_10';

  // Default Natural Glass surface matching TodayStudentsAttendanceTableCard across all 11 templates
  const glassPct = Math.max(15, Math.min(75, wpConfig.cardGlassOpacity ?? 36));
  const glassScale = glassPct / 36;
  const gAlpha = (base: number) =>
    Number(Math.max(0.06, Math.min(0.46, base * glassScale)).toFixed(2));

  const cardSurfaceStyle: React.CSSProperties =
    activeCardFilter !== 'none'
      ? buildDashboardCardFilterSurfaceStyle(
          activeCardFilter,
          dark,
          wpConfig.cardGlassOpacity ?? 36
        )
      : dark
      ? {
          background: `linear-gradient(150deg, rgba(15, 35, 38, ${gAlpha(0.32)}) 0%, rgba(17, 24, 39, ${gAlpha(0.36)}) 65%, rgba(31, 41, 55, ${gAlpha(0.28)}) 100%)`,
          backdropFilter: 'blur(14px) saturate(135%)',
          WebkitBackdropFilter: 'blur(14px) saturate(135%)',
          border: isDesign08
            ? '1.25px solid rgba(52, 211, 153, 0.48)'
            : '1.25px solid rgba(153, 246, 228, 0.36)',
          boxShadow:
            '0 8px 22px rgba(0, 0, 0, 0.34), inset 0 1px 2px rgba(255, 255, 255, 0.16)',
        }
      : {
          background: `linear-gradient(150deg, rgba(255, 255, 255, ${gAlpha(0.24)}) 0%, rgba(240, 253, 250, ${gAlpha(0.18)}) 55%, rgba(254, 252, 232, ${gAlpha(0.16)}) 100%)`,
          backdropFilter: 'blur(13px) saturate(135%)',
          WebkitBackdropFilter: 'blur(13px) saturate(135%)',
          border: isDesign08
            ? '1.25px solid rgba(16, 185, 129, 0.45)'
            : '1.25px solid rgba(255, 255, 255, 0.72)',
          boxShadow:
            '0 8px 20px -4px rgba(13, 148, 136, 0.12), inset 0 1.5px 2px rgba(255, 255, 255, 0.78)',
        };

  // High-contrast Dark & Light typography helpers (sharp even inside translucent glass)
  const hCls = dark ? 'text-slate-50 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]' : 'text-slate-900';
  const subCls = dark ? 'text-slate-300' : 'text-slate-600';
  const subTextCls = dark ? 'text-slate-200' : 'text-slate-800';
  const linkCls = dark ? 'text-emerald-300' : 'text-emerald-700';

  const heroTitleColor = dark
    ? styleId === 'design_01' || styleId === 'design_04' || styleId === 'design_11'
      ? '#6EE7B7'
      : '#F8FAFC'
    : styleId === 'design_01' || styleId === 'design_04' || styleId === 'design_11'
    ? '#0A5E2A'
    : '#0F172A';

  const heroTextShadow = dark
    ? '0 2px 8px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)'
    : styleId === 'design_11'
    ? '0 -1.5px 0 #FFFFFF, 1.5px -1.5px 0 #FFFFFF, 1.5px 0 0 #FFFFFF, 1.5px 1.5px 0 #FFFFFF, 0 1.5px 0 #FFFFFF, -1.5px 1.5px 0 #FFFFFF, -1.5px 0 0 #FFFFFF, -1.5px -1.5px 0 #FFFFFF, 0 2px 6px rgba(0,0,0,0.22)'
    : '0 1px 0 rgba(255,255,255,0.92), 0 2px 8px rgba(255,255,255,0.85)';

  // =========================================================================
  // RENDER TOP SCHOOL BUILDING HERO BANNER (Tailored to Design 01..11)
  // =========================================================================
  const renderHeroBanner = () => (
    <div
      data-testid="dashboard-hero-glass-card"
      className="relative w-full overflow-hidden rounded-[18px] min-h-[158px] sm:min-h-[186px] flex flex-col justify-between shadow-md"
      style={{
        border:
          styleId === 'design_03' || styleId === 'design_08' || styleId === 'design_06'
            ? '2px solid #D4B46A'
            : dark
            ? '1.5px solid rgba(148,163,184,0.35)'
            : '1.5px solid rgba(255,255,255,0.88)',
        boxShadow: dark
          ? '0 8px 24px rgba(0, 0, 0, 0.45)'
          : '0 6px 20px rgba(15, 23, 42, 0.14)',
      }}
    >
      {!buildingImgError && (
        <img
          src={SCHOOL_BUILDING_ORIGINAL_SRC}
          alt="Government Primary School Chambai Kohat Building"
          data-testid="dashboard-hero-building-img"
          referrerPolicy="no-referrer"
          onError={() => setBuildingImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
        />
      )}

      {/* Subtle atmospheric sheen for crisp title contrast in both Day and Night modes */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: dark
            ? 'linear-gradient(180deg, rgba(15,23,42,0.58) 0%, rgba(15,23,42,0.22) 48%, rgba(15,23,42,0.62) 100%)'
            : 'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.02) 48%, rgba(15,23,42,0.12) 100%)',
        }}
      />

      {/* Design 06 Single Top-Right Weather Pill */}
      {styleId === 'design_06' && (
        <div className="relative z-10 flex justify-end px-2.5 pt-2">
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-800/80 backdrop-blur-xs text-white text-[9.5px] font-bold shadow-xs border border-white/30">
            <span className="text-amber-300">☀</span>
            <span>Kohat • 24°C • {shortDateStr}</span>
          </div>
        </div>
      )}

      {/* Upper Crest + Title Lockup */}
      <div
        className={`relative z-10 flex items-center gap-2.5 sm:gap-4 px-3 ${
          styleId === 'design_06' ? 'pt-0.5' : 'pt-3'
        } pb-1 sm:px-5`}
      >
        {/* Left Official Circular Crest */}
        <div className="shrink-0">
          {!logoError ? (
            <div
              className={`w-[68px] h-[68px] sm:w-[86px] sm:h-[86px] rounded-full overflow-hidden shadow-lg bg-white/30 ${
                styleId === 'design_01'
                  ? 'ring-[2.5px] ring-amber-200'
                  : styleId === 'design_11'
                  ? 'ring-[3px] ring-emerald-700'
                  : 'ring-[2px] ring-amber-300/90'
              }`}
            >
              <img
                src={resolvedLogoSrc}
                alt="GPS Chambai Kohat Crest"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-cover scale-[1.03]"
              />
            </div>
          ) : (
            <div className="w-[68px] h-[68px] sm:w-[86px] sm:h-[86px] rounded-full bg-emerald-700 border-[3px] border-amber-400 flex items-center justify-center text-white font-black text-center text-xs shadow-md">
              GPS
              <br />
              16454
            </div>
          )}
        </div>

        {/* School Name, Subtitle & Gold EMIS Pill */}
        <div
          className={`min-w-0 flex-1 flex flex-col ${
            styleId === 'design_01' || styleId === 'design_04' || styleId === 'design_11'
              ? 'items-center text-center'
              : 'items-start text-left'
          }`}
          dir="ltr"
        >
          <h1
            className="font-black tracking-tight leading-[1.06] text-[17px] sm:text-[24px] md:text-[28px]"
            style={{
              color: heroTitleColor,
              textShadow: heroTextShadow,
            }}
          >
            {schoolProfile.primaryLine}
          </h1>
          <p
            className="font-extrabold tracking-tight leading-[1.1] text-[13.5px] sm:text-[18px] mt-0.5"
            style={{
              color: heroTitleColor,
              textShadow: heroTextShadow,
            }}
          >
            {schoolProfile.secondaryLine}
          </p>
          <div
            data-preserve-dark-text="true"
            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full shadow-xs border"
            style={{
              background:
                styleId === 'design_11'
                  ? 'linear-gradient(90deg, #FACC15 0%, #EAB308 100%)'
                  : styleId === 'design_04'
                  ? 'rgba(133, 96, 32, 0.85)'
                  : 'rgba(227, 198, 128, 0.94)',
              borderColor: 'rgba(255,255,255,0.65)',
            }}
          >
            <span className="text-[10px]">🔑</span>
            <span
              style={{ color: styleId === 'design_04' ? '#FEF3C7' : '#0F172A' }}
              className="font-black text-[10.5px] sm:text-[12.5px] tabular-nums"
            >
              EMIS Code: {schoolProfile.emisCode}
            </span>
          </div>
        </div>

        {/* Design 07 Stacked Triple Glass Weather/Time/Date Pills */}
        {styleId === 'design_07' && (
          <div className="hidden sm:flex flex-col items-end gap-1 shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-slate-900/55 backdrop-blur-xs text-white text-[9px] font-bold border border-white/30">
              ☀ Kohat • 24°C
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-900/55 backdrop-blur-xs text-white text-[9px] font-bold border border-white/30 tabular-nums">
              🕒 {shortTimeStr}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-900/55 backdrop-blur-xs text-white text-[9px] font-bold border border-white/30">
              📅 {longDateStr}
            </span>
          </div>
        )}
      </div>

      {/* Design 07 Mobile Weather/Time Bar */}
      {styleId === 'design_07' && (
        <div className="relative z-10 flex sm:hidden justify-end gap-1 px-2.5 pb-1 flex-wrap">
          <span className="px-1.5 py-0.5 rounded-full bg-slate-900/60 backdrop-blur-xs text-white text-[8px] font-bold border border-white/25">
            ☀ Kohat • 24°C
          </span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-900/60 backdrop-blur-xs text-white text-[8px] font-bold border border-white/25 tabular-nums">
            🕒 {shortTimeStr}
          </span>
          <span className="px-1.5 py-0.5 rounded-full bg-slate-900/60 backdrop-blur-xs text-white text-[8px] font-bold border border-white/25">
            📅 {shortDateStr}
          </span>
        </div>
      )}

      {/* Bottom KP Department Strip */}
      <div
        className="relative z-10 px-3 py-1.5 mt-1 border-t flex items-center justify-center gap-1.5"
        style={{
          borderColor: dark ? 'rgba(148,163,184,0.28)' : 'rgba(255,255,255,0.55)',
          background: dark
            ? 'linear-gradient(90deg, rgba(15,23,42,0.42) 0%, rgba(15,23,42,0.55) 50%, rgba(15,23,42,0.42) 100%)'
            : 'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.34) 50%, rgba(255,255,255,0.22) 100%)',
          backdropFilter: 'blur(10px) saturate(130%)',
          WebkitBackdropFilter: 'blur(10px) saturate(130%)',
        }}
        dir="ltr"
      >
        <span className="inline-flex items-center justify-center w-4 h-3 rounded-[2px] bg-emerald-700 text-white text-[8px] font-black shrink-0">
          ☪
        </span>
        <p
          style={{ color: dark ? '#F8FAFC' : '#0F172A' }}
          className="text-center font-extrabold tracking-tight text-[9.5px] sm:text-[11.5px] truncate"
        >
          Elementary &amp; Secondary Education Department, KP
        </p>
      </div>
    </div>
  );

  // =========================================================================
  // RENDER MANUAL ATTENDANCE CLICKER (Shared across all 11 with tailored chips)
  // =========================================================================
  const renderManualClicker = () => {
    const isCalendarChipStyle =
      isCompact2x2Grid || styleId === 'design_06' || styleId === 'design_07' || isDesign08;

    return (
      <div
        aria-label="Manual Attendance Clicker"
        data-testid="dashboard-card-manual_attendance_clicker"
        style={cardSurfaceStyle}
        className="rounded-[18px] p-3"
        dir="ltr"
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <TapHandSticker size={22} />
            <div className="min-w-0">
              <h2 className={`text-[13px] sm:text-[14px] font-black ${hCls} leading-tight truncate`}>
                Manual Attendance Clicker
              </h2>
              {!isDesign10 ? (
                <p className={`text-[10.5px] font-bold ${subCls} leading-tight`}>
                  All Class
                </p>
              ) : (
                <p className={`text-[10.5px] font-bold ${subCls} leading-tight`}>
                  All Class Attendance Action Clicker
                </p>
              )}
            </div>
          </div>
          {(styleId === 'design_01' || styleId === 'design_04') && (
            <button
              type="button"
              onClick={() => openStudentAttendance()}
              className={`text-[11px] font-bold ${linkCls} hover:underline shrink-0 cursor-pointer`}
            >
              All Class
            </button>
          )}
        </div>

        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {CLASS_META_ITEMS.map((cls) => {
            const tileBg = dark
              ? `${cls.color}${isGlassFilterActive ? '1E' : '24'}`
              : isGlassFilterActive
              ? 'rgba(255,255,255,0.34)'
              : cls.softBg;
            const tileBorder = dark ? `${cls.color}6E` : cls.softBorder;
            if (isDesign10) {
              return (
                <button
                  key={cls.key}
                  type="button"
                  data-testid={`manual-clicker-btn-${cls.label}`}
                  onClick={() => openManualClickerAttendance(cls.key)}
                  style={{
                    borderColor: tileBorder,
                    backgroundColor: tileBg,
                  }}
                  className="min-h-[68px] rounded-[12px] border-[1.5px] p-1 flex flex-col items-center justify-center gap-1 text-center hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                >
                  <ClassBadgeIcon clsKey={cls.key} color={cls.color} size={17} />
                  <span className={`text-[11.5px] font-black ${hCls} leading-none`}>
                    {cls.label}
                  </span>
                  <span className={`text-[7.5px] font-bold ${dark ? 'text-slate-300' : 'text-slate-600'} leading-tight`}>
                    Mark Attendance
                  </span>
                </button>
              );
            }

            if (isDesign08) {
              return (
                <button
                  key={cls.key}
                  type="button"
                  data-testid={`manual-clicker-btn-${cls.label}`}
                  onClick={() => openManualClickerAttendance(cls.key)}
                  style={{
                    borderColor: cls.color,
                    backgroundColor: tileBg,
                    boxShadow: dark
                      ? `0 0 10px ${cls.color}55`
                      : `0 0 10px ${cls.softBorder}, inset 0 0 0 1px rgba(255,255,255,0.9)`,
                  }}
                  className="min-h-[54px] rounded-[12px] border-[2px] px-1 py-1.5 flex flex-col items-center justify-center gap-1 hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
                >
                  <MiniCalendarTapIcon color={cls.color} size={16} />
                  <span className={`text-[11px] font-black ${hCls} leading-none`}>
                    {cls.label}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={cls.key}
                type="button"
                data-testid={`manual-clicker-btn-${cls.label}`}
                onClick={() => openManualClickerAttendance(cls.key)}
                style={{
                  borderColor: tileBorder,
                  backgroundColor: tileBg,
                }}
                className="min-h-[42px] rounded-[10px] border-[1.5px] px-1 py-1.5 flex items-center justify-center gap-1 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
              >
                {isCalendarChipStyle ? (
                  <MiniCalendarTapIcon color={cls.color} size={13} />
                ) : (
                  <ClassBadgeIcon clsKey={cls.key} color={cls.color} size={13} />
                )}
                <span className={`text-[11px] sm:text-[12px] font-black ${hCls} leading-none`}>
                  {cls.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  // =========================================================================
  // SHARED ROW 1: COMPACT SIDE-BY-SIDE ATTENDANCE BOARD CARDS (ALL 11 DESIGNS)
  // =========================================================================
  const renderAttendanceBoardRow = () => (
    <div
      className={
        isDesktop
          ? 'grid grid-cols-2 gap-3 items-stretch'
          : 'grid grid-cols-2 gap-1.5 sm:gap-2.5 items-stretch'
      }
    >
      <TodayTeachersAttendanceCard
        present={liveStats.teachers.present}
        absent={liveStats.teachers.absent}
        leave={liveStats.teachers.leave}
        onduty={liveStats.teachers.onduty}
        total={liveStats.teachers.total}
        presentPct={tPresentPct}
        onOpenAll={() => openTeacherAttendance()}
        onOpenStatus={(status) => openTeacherAttendance(status)}
        cardSurfaceStyle={cardSurfaceStyle}
        dark={dark}
        styleId={styleId}
        isDesktop={isDesktop}
        isTablet={isTablet}
      />

      <TodayStudentsAttendanceTableCard
        onClick={openDailyAttendanceHub}
        cardSurfaceStyle={cardSurfaceStyle}
        compact
        dark={dark}
        styleId={styleId}
        glassOpacityPercent={wpConfig.cardGlassOpacity ?? 36}
      />
    </div>
  );

  // =========================================================================
  // DESIGN 08 — 3D Emerald Aurora Pillars & Floating Tab Capsules
  // =========================================================================
  const renderDesign08Body = () => (
    <div className="flex flex-col gap-2.5" dir="ltr">
      {/* Row 1: Compact Side-by-Side Today Teachers & Students Board Cards */}
      {renderAttendanceBoardRow()}

      {/* Row 2: Class-wise Students (2x3 Capsules w/ top tab) + Monthly New Admission (3x2 mini) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          data-testid="dashboard-card-class_wise_students"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 flex flex-col justify-between"
        >
          <button
            type="button"
            onClick={() => onNavigate?.('admission')}
            className="flex items-center gap-1.5 mb-2.5 text-left cursor-pointer"
          >
            <BooksDeskSticker size={24} />
            <h2 className={`text-[11.5px] sm:text-[13px] font-black ${hCls} leading-tight`}>
              Class-wise
              <br />
              Students
            </h2>
          </button>

          <div className="grid grid-cols-3 gap-x-1 gap-y-2.5">
            {CLASS_META_ITEMS.map((cls) => (
              <button
                key={cls.key}
                type="button"
                data-testid={`dashboard-seg-class_wise_students-${cls.key}`}
                onClick={() => openClassModule(cls.key)}
                style={{ background: cls.gradient }}
                className="relative rounded-[9px] pt-2 pb-1 px-1 flex items-center justify-between text-white shadow-sm cursor-pointer active:scale-95 transition-transform"
              >
                <span
                  style={{ backgroundColor: cls.color }}
                  className="absolute -top-2 left-1 px-1.5 py-0.2 rounded-full border border-white/80 text-[7.5px] font-black text-white shadow-xs"
                >
                  {cls.label}
                </span>
                <StudentFaceAvatar clsKey={cls.key} size={18} />
                <span
                  data-testid={`dashboard-val-class_wise_students-${cls.key}`}
                  className="text-[11.5px] font-black tabular-nums"
                >
                  {liveStats.classWise[cls.key]}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div
          data-testid="dashboard-card-new_admission_month"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 flex flex-col justify-between"
        >
          <button
            type="button"
            onClick={() => openMonthlyNewAdmissionModule()}
            className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
          >
            <PersonPlusSparkleSticker size={24} />
            <h2 className={`text-[11px] sm:text-[12.5px] font-black ${hCls} leading-tight`}>
              Monthly New
              <br />
              Admission
            </h2>
          </button>

          <div className="grid grid-cols-3 gap-1">
            {CLASS_META_ITEMS.map((cls) => (
              <button
                key={cls.key}
                type="button"
                data-testid={`dashboard-seg-new_admission_month-${cls.key}`}
                onClick={() => openMonthlyNewAdmissionModule(cls.key)}
                className={`rounded-[8px] border px-1 py-1.5 flex items-center justify-between gap-0.5 hover:border-emerald-400 cursor-pointer ${
                  dark
                    ? isGlassFilterActive
                      ? 'border-slate-600/70 bg-slate-900/40'
                      : 'border-slate-700 bg-slate-800/80'
                    : isGlassFilterActive
                    ? 'border-white/65 bg-white/30'
                    : 'border-white/60 bg-white/24'
                }`}
              >
                <span
                  style={{
                    backgroundColor: dark ? `${cls.color}2A` : cls.softBg,
                    color: dark ? '#F8FAFC' : cls.color,
                  }}
                  className="px-1 py-0.5 rounded text-[8px] font-black"
                >
                  {cls.label}
                </span>
                <span
                  data-testid={`dashboard-val-new_admission_month-${cls.key}`}
                  className={`text-[11px] font-black ${hCls} tabular-nums`}
                >
                  {liveStats.newAdmissionMonth[cls.key].total}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Daily New Enrollment (4 tiles) + PTC Fund (3 Glossy Square Gradient Tiles) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div
          data-testid="dashboard-card-daily_new_enrollment"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 flex flex-col justify-between"
        >
          <button
            type="button"
            onClick={() => openDailyEnrollmentModule()}
            className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
          >
            <EnrollmentTrendSticker size={23} />
            <h2 className={`text-[11.5px] sm:text-[13px] font-black ${hCls} leading-tight`}>
              Daily New
              <br />
              Enrollment
            </h2>
          </button>

          <div className="grid grid-cols-4 gap-1">
            {[
              { id: 'f', label: 'F', val: liveStats.dailyEnrollment.f, featured: true },
              { id: 'g', label: 'G', val: liveStats.dailyEnrollment.g, featured: false },
              { id: 'p', label: 'P', val: liveStats.dailyEnrollment.p, featured: false },
              { id: 'd', label: 'D', val: liveStats.dailyEnrollment.d, featured: false },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dashboard-seg-daily_new_enrollment-${item.id}`}
                onClick={() => openDailyEnrollmentModule(item.id)}
                style={
                  item.featured
                    ? {
                        background: 'linear-gradient(180deg, #FDBA74 0%, #EA580C 100%)',
                        color: '#FFFFFF',
                      }
                    : dark
                    ? {
                        background: 'rgba(16, 185, 129, 0.16)',
                        border: '1px solid rgba(52, 211, 153, 0.4)',
                        color: '#F8FAFC',
                      }
                    : {
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        color: '#0F172A',
                      }
                }
                className="rounded-[9px] py-1.5 flex flex-col items-center justify-between min-h-[56px] shadow-xs cursor-pointer"
              >
                {item.featured ? (
                  <Star size={11} className="fill-yellow-200 text-yellow-200" />
                ) : (
                  <span className="h-[11px]" />
                )}
                <span className="text-[9px] font-black">{item.label}</span>
                <span
                  data-testid={`dashboard-val-daily_new_enrollment-${item.id}`}
                  className="text-[12px] font-black tabular-nums leading-none"
                >
                  {item.val}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div
          data-testid="dashboard-card-ptc_fund_info"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 flex flex-col justify-between"
        >
          <button
            type="button"
            onClick={() => !previewMode && onNavigate?.('ptc_fund')}
            className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
          >
            <LeatherCashWalletSticker size={23} />
            <h2 className={`text-[11.5px] sm:text-[13px] font-black ${hCls} leading-tight`}>
              PTC Fund
              <br />
              Information
            </h2>
          </button>

          <div className="grid grid-cols-3 gap-1">
            {[
              {
                id: 'received',
                label: 'RECEIVED',
                val: formatCompactRupees(liveStats.ptc.received),
                bg: 'linear-gradient(180deg, #F9A8D4 0%, #EC4899 100%)',
              },
              {
                id: 'withdraw',
                label: 'WITHDRAW',
                val: formatCompactRupees(liveStats.ptc.withdrawn),
                bg: 'linear-gradient(180deg, #60A5FA 0%, #2563EB 100%)',
              },
              {
                id: 'balance',
                label: 'AVAILABLE BALANCE',
                val: formatCompactRupees(liveStats.ptc.available),
                bg: 'linear-gradient(180deg, #C084FC 0%, #7C3AED 100%)',
              },
            ].map((tile) => (
              <button
                key={tile.id}
                type="button"
                data-testid={`dashboard-seg-ptc_fund_info-${tile.id}`}
                onClick={() => !previewMode && onNavigate?.('ptc_fund')}
                style={{ background: tile.bg }}
                className="rounded-[10px] py-1.5 px-0.5 flex flex-col items-center justify-between text-white shadow-sm min-h-[58px] cursor-pointer active:scale-95 transition-transform"
              >
                <PtcMetricBoxIcon
                  type={tile.id as 'received' | 'withdraw' | 'balance'}
                  color="#FFFFFF"
                  size={15}
                />
                <span className="text-[6px] font-black leading-[1.05] text-center uppercase px-0.5">
                  {tile.label}
                </span>
                <span
                  data-testid={`dashboard-val-ptc_fund_info-${tile.id}`}
                  className="text-[10.5px] font-black tabular-nums leading-none"
                >
                  {tile.val}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {renderManualClicker()}
    </div>
  );

  // =========================================================================
  // DESIGN 10 — Executive Dark Emerald-Gold Wallet & Progress Breakdown
  // =========================================================================
  const renderDesign10Body = () => {
    const maxClassPop = Math.max(
      1,
      ...Object.values(liveStats.classWise).map((v) => Number(v) || 0)
    );
    const hasCustomFilter = activeCardFilter !== 'none';

    return (
      <div className="flex flex-col gap-2.5" dir="ltr">
        {/* Section 1 */}
        <div>
          <p className={`text-[12px] font-black ${hCls} mb-1.5 px-0.5`}>
            Today&apos;s Attendance Overview
          </p>
          {renderAttendanceBoardRow()}
        </div>

        {/* Section 2: Class-Wise Students Breakdown */}
        <div>
          <p className={`text-[12px] font-black ${hCls} mb-1.5 px-0.5`}>
            Class-Wise Students Breakdown
          </p>
          <div
            data-testid="dashboard-card-class_wise_students"
            style={cardSurfaceStyle}
            className="rounded-[16px] p-2.5 grid grid-cols-6 gap-1.5"
          >
            {CLASS_META_ITEMS.map((cls) => {
              const cnt = liveStats.classWise[cls.key];
              const pct = Math.max(18, Math.round((cnt / maxClassPop) * 100));
              return (
                <button
                  key={cls.key}
                  type="button"
                  data-testid={`dashboard-seg-class_wise_students-${cls.key}`}
                  onClick={() => openClassModule(cls.key)}
                  style={{
                    borderColor: dark ? `${cls.color}66` : cls.softBorder,
                    backgroundColor: dark ? `${cls.color}22` : cls.softBg,
                  }}
                  className="rounded-[10px] border p-1.5 flex flex-col justify-between gap-1 cursor-pointer hover:brightness-105"
                >
                  <div className="flex items-center justify-between gap-0.5 w-full">
                    <span className={`text-[9.5px] font-bold ${subTextCls}`}>{cls.label}</span>
                    <span
                      data-testid={`dashboard-val-class_wise_students-${cls.key}`}
                      className={`text-[11px] font-black ${hCls} tabular-nums`}
                    >
                      {cnt}
                    </span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${dark ? 'bg-slate-800/70' : 'bg-white/35'}`}>
                    <div
                      style={{ width: `${pct}%`, backgroundColor: cls.color }}
                      className="h-full rounded-full"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: New Admissions & Daily Enrollment */}
        <div>
          <p className={`text-[12px] font-black ${hCls} mb-1.5 px-0.5`}>
            New Admissions &amp; Daily Enrollment
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div
              data-testid="dashboard-card-new_admission_month"
              style={cardSurfaceStyle}
              className="rounded-[16px] p-2.5 flex flex-col justify-between"
            >
              <button
                type="button"
                onClick={() => openMonthlyNewAdmissionModule()}
                className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
              >
                <PersonStarSticker size={17} />
                <h2 className={`text-[10.5px] font-black ${hCls} truncate`}>
                  Monthly New Admission
                </h2>
              </button>
              <div className="grid grid-cols-6 gap-1">
                {CLASS_META_ITEMS.map((cls) => (
                  <button
                    key={cls.key}
                    type="button"
                    data-testid={`dashboard-seg-new_admission_month-${cls.key}`}
                    onClick={() => openMonthlyNewAdmissionModule(cls.key)}
                    style={{
                      borderColor: dark ? `${cls.color}66` : cls.softBorder,
                      backgroundColor: dark ? `${cls.color}22` : cls.softBg,
                    }}
                    className="rounded-[8px] border py-1.5 px-0.5 flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className={`text-[8px] font-bold ${dark ? 'text-slate-300' : 'text-slate-600'}`}>{cls.label}</span>
                    <span
                      data-testid={`dashboard-val-new_admission_month-${cls.key}`}
                      className={`text-[11px] font-black ${hCls} tabular-nums`}
                    >
                      {liveStats.newAdmissionMonth[cls.key].total}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div
              data-testid="dashboard-card-daily_new_enrollment"
              style={cardSurfaceStyle}
              className="rounded-[16px] p-2.5 flex flex-col justify-between"
            >
              <button
                type="button"
                onClick={() => openDailyEnrollmentModule()}
                className="flex items-center justify-between gap-1 mb-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-1 min-w-0">
                  <Calendar size={13} className={dark ? 'text-amber-400 shrink-0' : 'text-amber-700 shrink-0'} />
                  <h2 className={`text-[10.5px] font-black ${hCls} truncate`}>
                    Daily New Enrollment
                  </h2>
                </div>
                <EnrollmentTrendSticker size={16} />
              </button>
              <div className="grid grid-cols-4 gap-1">
                {[
                  { id: 'f', label: 'Fresh', val: liveStats.dailyEnrollment.f, active: true },
                  { id: 'g', label: 'Govt', val: liveStats.dailyEnrollment.g, active: false },
                  { id: 'p', label: 'Private', val: liveStats.dailyEnrollment.p, active: false },
                  { id: 'd', label: 'Dropout', val: liveStats.dailyEnrollment.d, active: false },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`dashboard-seg-daily_new_enrollment-${c.id}`}
                    onClick={() => openDailyEnrollmentModule(c.id)}
                    className={`rounded-[8px] py-1.5 px-0.5 flex flex-col items-center justify-center border cursor-pointer ${
                      c.active
                        ? 'bg-amber-600 text-white border-amber-700'
                        : dark
                        ? 'bg-slate-800/85 text-slate-100 border-slate-700'
                        : 'bg-slate-50 text-slate-900 border-slate-200'
                    }`}
                  >
                    <span className="text-[7px] font-bold truncate max-w-full">{c.label}</span>
                    <span
                      data-testid={`dashboard-val-daily_new_enrollment-${c.id}`}
                      className="text-[11px] font-black tabular-nums"
                    >
                      {c.val}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Dark Emerald-Gold PTC School Fund Wallet */}
        <div>
          <p className={`text-[12px] font-black ${hCls} mb-1.5 px-0.5`}>
            PTC School Fund Wallet
          </p>
          <div
            data-testid="dashboard-card-ptc_fund_info"
            style={
              hasCustomFilter
                ? cardSurfaceStyle
                : {
                    background:
                      'linear-gradient(125deg, #0D4B3B 0%, #1F5B4C 50%, #907D3A 100%)',
                    boxShadow: '0 8px 22px rgba(6, 78, 59, 0.24)',
                  }
            }
            className={`rounded-[18px] p-3 ${hasCustomFilter ? hCls : 'text-white'}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <button
                type="button"
                onClick={() => !previewMode && onNavigate?.('ptc_fund')}
                className="flex items-center gap-2 text-left cursor-pointer"
              >
                <LeatherCashWalletSticker size={20} />
                <span className="text-[13px] font-black">PTC Fund Information</span>
              </button>
              <span
                data-preserve-dark-text="true"
                style={{ color: '#0F172A' }}
                className="px-2 py-0.5 rounded bg-amber-200/90 text-[9px] font-black"
              >
                PKR
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: 'received',
                  label: 'Received',
                  val: formatFullRupees(liveStats.ptc.received),
                  iconBg: '#F43F5E',
                },
                {
                  id: 'withdraw',
                  label: 'Withdrawn',
                  val: formatFullRupees(liveStats.ptc.withdrawn),
                  iconBg: '#3B82F6',
                },
                {
                  id: 'balance',
                  label: 'Available Balance',
                  val: formatFullRupees(liveStats.ptc.available),
                  iconBg: '#F59E0B',
                },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  data-testid={`dashboard-seg-ptc_fund_info-${b.id}`}
                  onClick={() => !previewMode && onNavigate?.('ptc_fund')}
                  className={`rounded-[12px] border p-2 flex items-center gap-1.5 text-left cursor-pointer ${
                    hasCustomFilter && !dark
                      ? 'bg-slate-900/5 border-slate-300/70 hover:bg-slate-900/10'
                      : 'bg-white/12 border-white/20 hover:bg-white/20'
                  }`}
                >
                  <span
                    style={{ backgroundColor: b.iconBg }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  >
                    <PtcMetricBoxIcon
                      type={b.id as 'received' | 'withdraw' | 'balance'}
                      color="#FFFFFF"
                      size={14}
                    />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-[8px] font-bold truncate ${
                        hasCustomFilter && !dark ? 'text-slate-600' : 'text-white/80'
                      }`}
                    >
                      {b.label}
                    </div>
                    <div
                      data-testid={`dashboard-val-ptc_fund_info-${b.id}`}
                      className="text-[10px] sm:text-[11px] font-black tabular-nums truncate"
                    >
                      {b.val}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Section 5 */}
        <div>
          <p className={`text-[12px] font-black ${hCls} mb-1.5 px-0.5`}>
            Manual Attendance Clicker
          </p>
          {renderManualClicker()}
        </div>
      </div>
    );
  };

  // =========================================================================
  // LAYOUT B: COMPACT 2x2 MID-GRID (Designs 02, 03, 05, 09, 11)
  // =========================================================================
  const renderCompact2x2Body = () => {
    return (
      <div className="flex flex-col gap-2.5" dir="ltr">
        {/* Row 1: Compact Side-by-Side Today Teachers & Students Board Cards */}
        {renderAttendanceBoardRow()}

        {/* Row 2: Class-wise Students + Monthly New Admission (2-col) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Class-wise Students */}
          <div
            data-testid="dashboard-card-class_wise_students"
            style={cardSurfaceStyle}
            className="rounded-[18px] p-2.5 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-1 mb-2">
              <button
                type="button"
                onClick={() => onNavigate?.('admission')}
                className="flex items-center gap-1.5 text-left cursor-pointer"
              >
                <ClassBlackboardSticker size={20} />
                <h2 className={`text-[11px] sm:text-[12px] font-black ${hCls} leading-tight`}>
                  Class-wise
                  <br />
                  Students
                </h2>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.('admission')}
                className={`text-[9px] font-bold ${dark ? 'text-amber-400' : 'text-amber-700'} hover:underline shrink-0`}
              >
                View All
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {CLASS_META_ITEMS.map((cls) => (
                <button
                  key={cls.key}
                  type="button"
                  data-testid={`dashboard-seg-class_wise_students-${cls.key}`}
                  onClick={() => openClassModule(cls.key)}
                  style={{
                    backgroundColor: dark ? `${cls.color}22` : cls.softBg,
                    borderColor: dark ? `${cls.color}66` : cls.softBorder,
                  }}
                  className="rounded-lg border px-1.5 py-1.5 flex items-center justify-between gap-1 cursor-pointer hover:brightness-105"
                >
                  <span className="flex items-center gap-1 min-w-0">
                    <ClassBadgeIcon clsKey={cls.key} color={cls.color} size={13} />
                    <span className={`text-[10px] font-bold ${dark ? 'text-slate-200' : 'text-slate-800'}`}>{cls.label}</span>
                  </span>
                  <span
                    data-testid={`dashboard-val-class_wise_students-${cls.key}`}
                    className={`text-[11.5px] font-black ${hCls} tabular-nums`}
                  >
                    {liveStats.classWise[cls.key]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Monthly New Admission */}
          <div
            data-testid="dashboard-card-new_admission_month"
            style={cardSurfaceStyle}
            className="rounded-[18px] p-2.5 flex flex-col justify-between"
          >
            <div className="flex items-start justify-between gap-1 mb-2">
              <button
                type="button"
                onClick={() => openMonthlyNewAdmissionModule()}
                className="flex items-center gap-1 text-left cursor-pointer min-w-0"
              >
                <PersonStarSticker size={19} />
                <h2 className={`text-[10.5px] sm:text-[12px] font-black ${hCls} leading-tight`}>
                  Monthly New
                  <br />
                  Admission
                </h2>
              </button>
              <span className="text-[8px] font-extrabold text-slate-400 shrink-0 mt-0.5">
                F • G • P • D
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1">
              {CLASS_META_ITEMS.map((cls) => {
                const m = liveStats.newAdmissionMonth[cls.key];
                return (
                  <button
                    key={cls.key}
                    type="button"
                    data-testid={`dashboard-seg-new_admission_month-${cls.key}`}
                    onClick={() => openMonthlyNewAdmissionModule(cls.key)}
                    className={`rounded-lg border p-1 text-left cursor-pointer hover:border-emerald-400 ${
                      dark
                        ? 'border-slate-700 bg-slate-800/75'
                        : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[9.5px] font-black ${hCls}`}>
                        {cls.label}:
                      </span>
                      <span
                        data-testid={`dashboard-val-new_admission_month-${cls.key}`}
                        className={`text-[10px] font-black ${hCls} tabular-nums`}
                      >
                        {m.total}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-0.5 mt-0.5 text-[7px] font-extrabold tabular-nums">
                      <span className={`rounded px-0.5 text-center ${dark ? 'bg-rose-950/70 text-rose-300' : 'text-rose-700 bg-rose-50'}`}>
                        F:{m.f}
                      </span>
                      <span className={`rounded px-0.5 text-center ${dark ? 'bg-emerald-950/70 text-emerald-300' : 'text-emerald-700 bg-emerald-50'}`}>
                        G:{m.g}
                      </span>
                      <span className={`rounded px-0.5 text-center ${dark ? 'bg-amber-950/70 text-amber-300' : 'text-amber-700 bg-amber-50'}`}>
                        P:{m.p}
                      </span>
                      <span className={`rounded px-0.5 text-center ${dark ? 'bg-sky-950/70 text-sky-300' : 'text-sky-700 bg-sky-50'}`}>
                        D:{m.d}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 3: Daily New Enrollment + PTC Fund Information (2-col) */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            data-testid="dashboard-card-daily_new_enrollment"
            style={cardSurfaceStyle}
            className="rounded-[18px] p-2.5 flex flex-col justify-between"
          >
            <button
              type="button"
              onClick={() => openDailyEnrollmentModule()}
              className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
            >
              <EnrollmentTrendSticker size={20} />
              <h2 className={`text-[11px] sm:text-[12px] font-black ${hCls} leading-tight`}>
                Daily New Enrollment
              </h2>
            </button>

            <div className="grid grid-cols-4 gap-1">
              {[
                {
                  id: 'f',
                  label: 'F',
                  val: liveStats.dailyEnrollment.f,
                  bg: dark ? 'rgba(239,68,68,0.22)' : '#FEE2E2',
                  border: dark ? 'rgba(248,113,113,0.45)' : '#FCA5A5',
                  text: dark ? '#FCA5A5' : '#DC2626',
                },
                {
                  id: 'g',
                  label: 'G',
                  val: liveStats.dailyEnrollment.g,
                  bg: dark ? 'rgba(34,197,94,0.22)' : '#DCFCE7',
                  border: dark ? 'rgba(74,222,128,0.45)' : '#86EFAC',
                  text: dark ? '#86EFAC' : '#15803D',
                },
                {
                  id: 'p',
                  label: 'P',
                  val: liveStats.dailyEnrollment.p,
                  bg: dark ? 'rgba(245,158,11,0.22)' : '#FEF3C7',
                  border: dark ? 'rgba(251,191,36,0.45)' : '#FCD34D',
                  text: dark ? '#FDE68A' : '#B45309',
                },
                {
                  id: 'd',
                  label: 'D',
                  val: liveStats.dailyEnrollment.d,
                  bg: dark ? 'rgba(14,165,233,0.22)' : '#E0F2FE',
                  border: dark ? 'rgba(56,189,248,0.45)' : '#7DD3FC',
                  text: dark ? '#7DD3FC' : '#0369A1',
                },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  data-testid={`dashboard-seg-daily_new_enrollment-${pill.id}`}
                  onClick={() => openDailyEnrollmentModule(pill.id)}
                  style={{
                    backgroundColor: pill.bg,
                    borderColor: pill.border,
                    color: pill.text,
                  }}
                  className="rounded-lg border py-2 px-0.5 text-center font-black text-[10px] sm:text-[11px] tabular-nums cursor-pointer"
                >
                  {pill.label}:{' '}
                  <span data-testid={`dashboard-val-daily_new_enrollment-${pill.id}`}>
                    {pill.val}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div
            data-testid="dashboard-card-ptc_fund_info"
            style={cardSurfaceStyle}
            className="rounded-[18px] p-2.5 flex flex-col justify-between"
          >
            <button
              type="button"
              onClick={() => !previewMode && onNavigate?.('ptc_fund')}
              className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
            >
              <GreenWalletSticker size={20} />
              <h2 className={`text-[11px] sm:text-[12px] font-black ${hCls} leading-tight`}>
                PTC Fund Information
              </h2>
            </button>

            <div className="grid grid-cols-3 gap-1">
              {[
                {
                  id: 'received',
                  label: 'Received',
                  val: `Rs. ${formatCompactRupees(liveStats.ptc.received)}`,
                  bg: dark ? 'rgba(236,72,153,0.18)' : '#FCE7F3',
                  iconColor: dark ? '#F472B6' : '#E11D48',
                },
                {
                  id: 'withdraw',
                  label: 'Withdrawn',
                  val: `Rs. ${formatCompactRupees(liveStats.ptc.withdrawn)}`,
                  bg: dark ? 'rgba(59,130,246,0.18)' : '#E0F2FE',
                  iconColor: dark ? '#60A5FA' : '#2563EB',
                },
                {
                  id: 'balance',
                  label: 'Available Balance',
                  val: `Rs. ${formatCompactRupees(liveStats.ptc.available)}`,
                  bg: dark
                    ? styleId === 'design_05'
                      ? 'rgba(16,185,129,0.2)'
                      : 'rgba(139,92,246,0.2)'
                    : styleId === 'design_05'
                    ? '#DCFCE7'
                    : '#EDE9FE',
                  iconColor: dark
                    ? styleId === 'design_05'
                      ? '#34D399'
                      : '#A78BFA'
                    : styleId === 'design_05'
                    ? '#16A34A'
                    : '#7C3AED',
                },
              ].map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  data-testid={`dashboard-seg-ptc_fund_info-${tile.id}`}
                  onClick={() => !previewMode && onNavigate?.('ptc_fund')}
                  style={{ backgroundColor: tile.bg }}
                  className="rounded-lg p-1 flex flex-col items-center justify-center text-center cursor-pointer"
                >
                  <PtcMetricBoxIcon
                    type={tile.id as 'received' | 'withdraw' | 'balance'}
                    color={tile.iconColor}
                    size={14}
                  />
                  <span className={`text-[6.5px] font-bold ${subTextCls} leading-tight mt-0.5 truncate max-w-full`}>
                    {tile.label}
                  </span>
                  <span
                    data-testid={`dashboard-val-ptc_fund_info-${tile.id}`}
                    className={`text-[8.5px] sm:text-[9.5px] font-black ${hCls} tabular-nums`}
                  >
                    {tile.val}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {renderManualClicker()}
      </div>
    );
  };

  // =========================================================================
  // LAYOUT A: FULL-WIDTH VERTICAL STACK (Designs 01, 04, 06, 07)
  // =========================================================================
  const renderStackedVerticalBody = () => {
    const isPastelTileAttendance = styleId === 'design_06' || styleId === 'design_07';
    const isHighlightRow = styleId === 'design_04' || styleId === 'design_07';
    const isGradientWallet = styleId === 'design_04';
    const isStarEnrollment = styleId === 'design_06' || styleId === 'design_07';
    const hasCustomFilter = activeCardFilter !== 'none';
    const useGradientWallet = isGradientWallet && !hasCustomFilter;

    return (
      <div className="flex flex-col gap-2.5" dir="ltr">
        {/* Row 1: Compact Side-by-Side Today Teachers & Students Board Cards */}
        {renderAttendanceBoardRow()}

        {/* Row 2: Class-wise Students (Full Width 6 Tiles) */}
        <div
          data-testid="dashboard-card-class_wise_students"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-3"
        >
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => onNavigate?.('admission')}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              <ClassBlackboardSticker size={20} />
              <h2 className={`text-[13px] sm:text-[14px] font-black ${hCls}`}>
                Class-wise Students
              </h2>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('admission')}
              className={`text-[11px] font-bold ${linkCls} hover:underline cursor-pointer`}
            >
              View All
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {CLASS_META_ITEMS.map((cls) => (
              <button
                key={cls.key}
                type="button"
                data-testid={`dashboard-seg-class_wise_students-${cls.key}`}
                onClick={() => openClassModule(cls.key)}
                style={{
                  borderColor: dark ? `${cls.color}66` : cls.softBorder,
                  backgroundColor: dark
                    ? `${cls.color}22`
                    : isGlassFilterActive
                    ? 'rgba(255,255,255,0.32)'
                    : 'rgba(255,255,255,0.24)',
                }}
                className="rounded-[12px] border px-1 py-1.5 flex items-center justify-center gap-1 hover:brightness-105 cursor-pointer"
              >
                <StudentFaceAvatar clsKey={cls.key} size={isPastelTileAttendance ? 22 : 24} />
                <div className="min-w-0 text-left">
                  <div
                    style={{ color: dark ? '#CBD5E1' : cls.color }}
                    className="text-[9px] font-extrabold leading-none"
                  >
                    {cls.label}
                  </div>
                  <div
                    data-testid={`dashboard-val-class_wise_students-${cls.key}`}
                    className={`text-[12px] sm:text-[13px] font-black ${hCls} tabular-nums leading-tight mt-0.5`}
                  >
                    {liveStats.classWise[cls.key]}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Row 3: Monthly New Admission (Full Width Table) */}
        <div
          data-testid="dashboard-card-new_admission_month"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-3"
        >
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => openMonthlyNewAdmissionModule()}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              <PersonStarSticker size={20} />
              <h2 className={`text-[13px] sm:text-[14px] font-black ${hCls}`}>
                Monthly New Admission
              </h2>
            </button>
            <button
              type="button"
              onClick={() => openMonthlyNewAdmissionModule()}
              aria-label="Monthly New Admission Info"
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <Info size={16} />
            </button>
          </div>

          {/* Legend Row */}
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {[
              { code: 'F', label: 'Fresh', bg: dark ? 'rgba(5,150,105,0.22)' : '#ECFDF5', badge: '#059669' },
              { code: 'G', label: 'Govt. Transfer', bg: dark ? 'rgba(37,99,235,0.22)' : '#EFF6FF', badge: '#2563EB' },
              { code: 'P', label: 'Private Transfer', bg: dark ? 'rgba(217,119,6,0.22)' : '#FFFBEB', badge: '#D97706' },
              { code: 'D', label: 'Dropout Return', bg: dark ? 'rgba(220,38,38,0.22)' : '#FEF2F2', badge: '#DC2626' },
            ].map((lg) => (
              <span
                key={lg.code}
                style={{ backgroundColor: lg.bg }}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-bold border ${
                  dark ? 'text-slate-200 border-slate-700' : 'text-slate-700 border-slate-200/70'
                }`}
              >
                <span
                  style={{ backgroundColor: lg.badge }}
                  className="w-3.5 h-3.5 rounded-full text-white text-[8px] font-black flex items-center justify-center"
                >
                  {lg.code}
                </span>
                <span>{lg.label}</span>
              </span>
            ))}
          </div>

          {/* 6 Class Rows */}
          <div className={`divide-y ${dark ? 'divide-slate-800' : 'divide-slate-200/70'}`}>
            {CLASS_META_ITEMS.map((cls) => {
              const m = liveStats.newAdmissionMonth[cls.key];
              const isRowHighlighted = isHighlightRow && cls.key === topMonthlyClassKey;
              return (
                <button
                  key={cls.key}
                  type="button"
                  data-testid={`dashboard-seg-new_admission_month-${cls.key}`}
                  onClick={() => openMonthlyNewAdmissionModule(cls.key)}
                  className={`w-full py-1.5 px-1.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isRowHighlighted
                      ? dark
                        ? 'rounded-xl border border-amber-400/70 bg-amber-950/45 my-0.5'
                        : 'rounded-xl border border-amber-400 bg-amber-50/90 my-0.5'
                      : dark
                      ? 'hover:bg-slate-800/60'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-[52px]">
                    {!isPastelTileAttendance && (
                      <ClassBadgeIcon clsKey={cls.key} color={cls.color} size={14} />
                    )}
                    <span className={`text-[11.5px] font-black ${hCls}`}>
                      {cls.label}
                    </span>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                      isRowHighlighted
                        ? dark
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'bg-amber-200/80 text-amber-950'
                        : dark
                        ? 'bg-slate-800 text-slate-200'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    Total{' '}
                    <span data-testid={`dashboard-val-new_admission_month-${cls.key}`}>
                      {m.total}
                    </span>
                  </span>

                  <div className="flex items-center gap-1.5 sm:gap-2 tabular-nums">
                    {[
                      { code: 'F', val: m.f, color: '#059669' },
                      { code: 'G', val: m.g, color: '#2563EB' },
                      { code: 'P', val: m.p, color: '#D97706' },
                      { code: 'D', val: m.d, color: '#DC2626' },
                    ].map((cat) => (
                      <span key={cat.code} className="inline-flex items-center gap-0.5">
                        <span
                          style={{ backgroundColor: cat.color }}
                          className="w-4 h-4 rounded-full text-white text-[8.5px] font-black flex items-center justify-center"
                        >
                          {cat.code}
                        </span>
                        <span className={`text-[10.5px] font-bold ${dark ? 'text-slate-200' : 'text-slate-800'}`}>{cat.val}</span>
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 4: Daily New Enrollment (Full Width) */}
        <div
          data-testid="dashboard-card-daily_new_enrollment"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={() => openDailyEnrollmentModule()}
            className="flex items-center gap-2 text-left cursor-pointer min-w-0"
          >
            {isStarEnrollment ? (
              <GoldStarSticker size={19} />
            ) : (
              <EnrollmentTrendSticker size={22} />
            )}
            <h2 className={`text-[12.5px] sm:text-[13.5px] font-black ${hCls} truncate`}>
              Daily New Enrollment
            </h2>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {[
              {
                id: 'f',
                label: isHighlightRow ? '★' : 'F:',
                val: liveStats.dailyEnrollment.f,
                bg: dark ? 'rgba(239,68,68,0.22)' : '#FEE2E2',
                border: dark ? 'rgba(248,113,113,0.45)' : '#FCA5A5',
                text: dark ? '#FCA5A5' : '#DC2626',
              },
              {
                id: 'g',
                label: 'G:',
                val: liveStats.dailyEnrollment.g,
                bg: dark ? 'rgba(34,197,94,0.22)' : '#DCFCE7',
                border: dark ? 'rgba(74,222,128,0.45)' : '#86EFAC',
                text: dark ? '#86EFAC' : '#15803D',
              },
              {
                id: 'p',
                label: 'P:',
                val: liveStats.dailyEnrollment.p,
                bg: dark ? 'rgba(245,158,11,0.22)' : '#FEF3C7',
                border: dark ? 'rgba(251,191,36,0.45)' : '#FCD34D',
                text: dark ? '#FDE68A' : '#B45309',
              },
              {
                id: 'd',
                label: 'D:',
                val: liveStats.dailyEnrollment.d,
                bg: dark ? 'rgba(14,165,233,0.22)' : '#E0F2FE',
                border: dark ? 'rgba(56,189,248,0.45)' : '#7DD3FC',
                text: dark ? '#7DD3FC' : '#0369A1',
              },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                data-testid={`dashboard-seg-daily_new_enrollment-${pill.id}`}
                onClick={() => openDailyEnrollmentModule(pill.id)}
                style={{
                  backgroundColor: pill.bg,
                  borderColor: pill.border,
                  color: pill.text,
                }}
                className="px-2 py-1 rounded-full border font-black text-[10.5px] tabular-nums cursor-pointer"
              >
                {pill.label}{' '}
                <span data-testid={`dashboard-val-daily_new_enrollment-${pill.id}`}>
                  {pill.val}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Row 5: PTC Fund Information (Full Width) */}
        <div
          data-testid="dashboard-card-ptc_fund_info"
          style={
            useGradientWallet
              ? {
                  background:
                    'linear-gradient(120deg, #0D9488 0%, #3B82F6 52%, #7C3AED 100%)',
                  boxShadow: '0 8px 22px rgba(59, 130, 246, 0.25)',
                }
              : cardSurfaceStyle
          }
          className="rounded-[18px] p-3 relative overflow-hidden"
        >
          {useGradientWallet && (
            <div className="pointer-events-none absolute right-3 top-2 text-white/15 font-black text-2xl select-none">
              $ € ₹
            </div>
          )}
          <button
            type="button"
            onClick={() => !previewMode && onNavigate?.('ptc_fund')}
            className="flex items-center gap-2 mb-2.5 text-left cursor-pointer relative z-10"
          >
            {isStarEnrollment ? (
              <BanknoteSticker size={20} />
            ) : (
              <GreenWalletSticker size={20} />
            )}
            <h2
              className={`text-[13px] sm:text-[14px] font-black ${
                useGradientWallet ? 'text-white' : hCls
              }`}
            >
              PTC Fund Information
            </h2>
          </button>

          <div className="grid grid-cols-3 gap-2 relative z-10">
            {[
              {
                id: 'received',
                label: 'Received',
                val: `Rs. ${formatCompactRupees(liveStats.ptc.received)}`,
                bg: useGradientWallet
                  ? 'rgba(255,255,255,0.9)'
                  : dark
                  ? 'rgba(37,99,235,0.2)'
                  : '#EFF6FF',
                border: useGradientWallet
                  ? '#FFFFFF'
                  : dark
                  ? 'rgba(96,165,250,0.45)'
                  : '#BFDBFE',
                iconBg: useGradientWallet ? '#EF4444' : '#2563EB',
              },
              {
                id: 'withdraw',
                label: 'Withdrawn',
                val: `Rs. ${formatCompactRupees(liveStats.ptc.withdrawn)}`,
                bg: useGradientWallet
                  ? 'rgba(255,255,255,0.9)'
                  : dark
                  ? 'rgba(239,68,68,0.2)'
                  : '#FEF2F2',
                border: useGradientWallet
                  ? '#FFFFFF'
                  : dark
                  ? 'rgba(248,113,113,0.45)'
                  : '#FECACA',
                iconBg: useGradientWallet ? '#3B82F6' : '#EF4444',
              },
              {
                id: 'balance',
                label: 'Available Balance',
                val: `Rs. ${formatCompactRupees(liveStats.ptc.available)}`,
                bg: useGradientWallet
                  ? 'rgba(255,255,255,0.9)'
                  : dark
                  ? 'rgba(16,185,129,0.2)'
                  : '#ECFDF5',
                border: useGradientWallet
                  ? '#FFFFFF'
                  : dark
                  ? 'rgba(52,211,153,0.45)'
                  : '#A7F3D0',
                iconBg: useGradientWallet ? '#7C3AED' : '#10B981',
              },
            ].map((tile) => (
              <button
                key={tile.id}
                type="button"
                data-preserve-dark-text={useGradientWallet ? 'true' : undefined}
                data-testid={`dashboard-seg-ptc_fund_info-${tile.id}`}
                onClick={() => !previewMode && onNavigate?.('ptc_fund')}
                style={{ backgroundColor: tile.bg, borderColor: tile.border }}
                className="rounded-[12px] border p-2 flex items-center gap-1.5 text-left cursor-pointer hover:brightness-105"
              >
                <span
                  style={{ backgroundColor: tile.iconBg }}
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-xs"
                >
                  <PtcMetricBoxIcon
                    type={tile.id as 'received' | 'withdraw' | 'balance'}
                    color="#FFFFFF"
                    size={15}
                  />
                </span>
                <div className="min-w-0">
                  <div
                    style={useGradientWallet ? { color: '#475569' } : undefined}
                    className={`text-[8.5px] font-bold truncate ${
                      useGradientWallet ? '' : dark ? 'text-slate-300' : 'text-slate-600'
                    }`}
                  >
                    {tile.label}
                  </div>
                  <div
                    style={useGradientWallet ? { color: '#0F172A' } : undefined}
                    data-testid={`dashboard-val-ptc_fund_info-${tile.id}`}
                    className={`text-[11px] sm:text-[12.5px] font-black tabular-nums truncate ${
                      useGradientWallet ? '' : hCls
                    }`}
                  >
                    {tile.val}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {renderManualClicker()}
      </div>
    );
  };

  return (
    <section
      data-testid="dashboard-section-root"
      data-design-style={styleId}
      aria-label="School Dashboard"
      style={
        unifiedBgActive
          ? undefined
          : {
              background:
                wpConfig.presetId === 'solid' && wpConfig.bgColor
                  ? wpConfig.bgColor
                  : dark && (!wpConfig.presetId || wpConfig.presetId === 'theme_default')
                  ? 'linear-gradient(180deg, #0B1120 0%, #0F172A 60%, #06281F 100%)'
                  : activePreset.cssBackground,
            }
      }
      className={
        unifiedBgActive
          ? 'relative w-full overflow-hidden rounded-[22px] p-2.5 sm:p-3.5 border border-white/55 dark:border-white/15 bg-white/10 dark:bg-slate-900/20 shadow-[0_10px_26px_rgba(15,23,42,0.1)]'
          : 'relative w-full overflow-hidden rounded-[22px] p-2.5 sm:p-3.5 border border-white/60 dark:border-slate-700/80 shadow-[0_10px_26px_rgba(15,23,42,0.12)]'
      }
    >
      {/* Internal background when previewing or when Background Everywhere is turned OFF */}
      {!unifiedBgActive && (
        <>
          {customWallpaperUrl && (
            <img
              src={customWallpaperUrl}
              alt=""
              data-testid="dashboard-background-wallpaper-img"
              style={{
                objectFit: wpConfig.fit || 'cover',
                filter: `blur(${wpConfig.blur ?? 0}px) brightness(${wpConfig.brightness ?? 100}%)`,
                opacity: (wpConfig.opacity ?? 100) / 100,
              }}
              className="absolute inset-0 w-full h-full pointer-events-none z-0"
            />
          )}
          <div
            style={{
              backgroundColor: dark ? '#020617' : wpConfig.overlayColor || '#0f172a',
              opacity: dark
                ? !wpConfig.presetId || wpConfig.presetId === 'theme_default'
                  ? 0.2
                  : Math.max(0.32, (wpConfig.overlayOpacity ?? 4) / 100)
                : (wpConfig.overlayOpacity ?? 4) / 100,
            }}
            className="absolute inset-0 pointer-events-none z-0"
          />
        </>
      )}

      {/* Subtle golden sparkles for Design 08 Aurora */}
      {isDesign08 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 opacity-60"
          style={{
            backgroundImage:
              'radial-gradient(2px 2px at 14% 12%, #FEF08A 90%, transparent 100%), radial-gradient(2px 2px at 84% 18%, #FDE047 90%, transparent 100%), radial-gradient(2px 2px at 42% 38%, #A7F3D0 90%, transparent 100%), radial-gradient(2px 2px at 78% 74%, #FEF08A 90%, transparent 100%)',
          }}
        />
      )}

      <div className="relative z-10 w-full flex flex-col gap-2.5 sm:gap-3">
        {renderHeroBanner()}
        {isDesign08 && renderDesign08Body()}
        {isDesign10 && renderDesign10Body()}
        {isCompact2x2Grid && renderCompact2x2Body()}
        {isStackedVertical && renderStackedVerticalBody()}

        {/* Synced Student Lifecycle, Struck-Off, Re-Admit & Certificate KPI Strip */}
        <div
          data-testid="dashboard-card-student_lifecycle"
          style={cardSurfaceStyle}
          className="rounded-[18px] p-2.5 sm:p-3"
          dir="ltr"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className={`text-[12.5px] sm:text-[13.5px] font-black ${hCls} truncate`}>
              Student Lifecycle &amp; Dropout Summary
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => !previewMode && onNavigate?.('other_struck_off')}
                className={`text-[10.5px] font-bold ${linkCls} hover:underline cursor-pointer whitespace-nowrap`}
              >
                Struck-Off &amp; Re-Admit
              </button>
              <span className={`text-[10px] ${subCls}`} aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => !previewMode && onNavigate?.('other_certificate')}
                className={`text-[10.5px] font-bold ${linkCls} hover:underline cursor-pointer whitespace-nowrap`}
              >
                Certificates
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 tabular-nums">
            {[
              {
                id: 'active',
                label: 'Active',
                val: liveStats.lifecycle.totalActive,
                color: dark ? '#6EE7B7' : '#047857',
                screen: 'admission_students_record' as ActiveScreen,
              },
              {
                id: 'struck_off',
                label: 'Struck-Off',
                val: liveStats.lifecycle.totalStruckOff,
                color: dark ? '#FCA5A5' : '#DC2626',
                screen: 'other_struck_off' as ActiveScreen,
              },
              {
                id: 're_admitted',
                label: 'Re-Admitted',
                val: liveStats.lifecycle.totalReAdmitted,
                color: dark ? '#93C5FD' : '#2563EB',
                screen: 'other_struck_off' as ActiveScreen,
              },
              {
                id: 'net_dropout',
                label: 'Net Dropout',
                val: liveStats.lifecycle.netDropout,
                color: dark ? '#FDE68A' : '#D97706',
                screen: 'other_struck_off' as ActiveScreen,
              },
              {
                id: 'certificates',
                label: 'Cert. Issued',
                val: liveStats.lifecycle.totalCertificateIssued,
                color: dark ? '#DDD6FE' : '#7C3AED',
                screen: 'other_certificate' as ActiveScreen,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dashboard-val-lifecycle-${item.id}`}
                onClick={() => !previewMode && onNavigate?.(item.screen)}
                className={`rounded-xl px-1.5 py-2 border text-center cursor-pointer transition-colors ${
                  dark
                    ? 'border-white/20 bg-slate-900/32 hover:bg-slate-800/45'
                    : 'border-white/65 bg-white/24 hover:bg-white/38'
                }`}
              >
                <div
                  style={{ color: item.color }}
                  className="text-[13px] sm:text-[15px] font-black leading-none"
                >
                  {item.val}
                </div>
                <div className={`text-[8.5px] sm:text-[9.5px] font-bold ${subCls} mt-1 truncate`}>
                  {item.label}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
