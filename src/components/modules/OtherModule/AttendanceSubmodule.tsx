import React, { useState, useEffect } from 'react';
import { Printer, CheckCircle2, Users, GraduationCap, Download, Eye, QrCode, ArrowLeft } from 'lucide-react';
import { TeacherAttendanceStatus } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  printHtmlDocument,
  executeIframePrint,
  buildOfficialPrintHtml,
  exportAndSaveRealPdf,
} from '../../../services/printAndFileService';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { DateFormatter } from '../../../utils/dateFormatter';

// QR Scanner submodule integrated for unified Daily Attendance
import { QrScannerSubmodule } from './QrScannerSubmodule';

// Teacher Attendance Components (Images 008, 009, 010, 011)
import { TeacherAttendanceHomeView } from './TeacherAttendanceHomeView';
import { TeacherStaffDirectoryView } from './TeacherStaffDirectoryView';
import { TeacherAttendanceMarkView } from './TeacherAttendanceMarkView';
import { TeacherSideDrawer } from './TeacherSideDrawer';
import { TeacherAttendanceReportsModal } from './TeacherAttendanceReportsModal';
import { StudentsAttendanceModule } from './StudentsAttendanceModule';

interface SubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
}

type AttendanceActiveTab = 'teachers' | 'students' | 'qr_scanner';
type TeacherScreen = 'home' | 'staff' | 'mark';
type StudentViewSubmode = 'daily' | 'monthly_register';

export const ATTENDANCE_LAUNCH_INTENT_KEY = 'gps_attendance_launch_intent_v1';

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface AttendanceLaunchIntent {
  tab?: AttendanceActiveTab;
  studentSubmode?: StudentViewSubmode;
  studentFilter?: 'ALL' | 'P' | 'A' | 'L';
  classId?: string;
  teacherScreen?: TeacherScreen;
  teacherDate?: string;
  teacherFilter?: TeacherAttendanceStatus | 'ALL';
  studentDate?: string;
}

function consumeAttendanceLaunchIntent(): AttendanceLaunchIntent | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    return JSON.parse(raw) as AttendanceLaunchIntent;
  } catch {
    return null;
  }
}

export const AttendanceSubmodule: React.FC<SubmoduleProps> = ({ onBack, lang }) => {
  const [initialIntent] = useState<AttendanceLaunchIntent | null>(() =>
    consumeAttendanceLaunchIntent()
  );
  const [activeTab, setActiveTab] = useState<AttendanceActiveTab>(
    initialIntent?.tab || 'teachers'
  );

  // Teacher Attendance Sub-views
  const [teacherScreen, setTeacherScreen] = useState<TeacherScreen>(
    initialIntent?.teacherScreen || 'home'
  );
  const [selectedMarkDate, setSelectedMarkDate] = useState<string>(
    initialIntent?.teacherDate || '2026-11-03'
  );
  const [teacherMarkFilter, setTeacherMarkFilter] = useState<TeacherAttendanceStatus | 'ALL'>(
    initialIntent?.teacherFilter || 'ALL'
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isReportsOpen, setIsReportsOpen] = useState(false);

  useEffect(() => {
    const applyLaunchIntent = () => {
      const nextIntent = consumeAttendanceLaunchIntent();
      if (!nextIntent) return;
      if (nextIntent.tab) setActiveTab(nextIntent.tab);
      if (nextIntent.teacherScreen) setTeacherScreen(nextIntent.teacherScreen);
      if (nextIntent.teacherDate) setSelectedMarkDate(nextIntent.teacherDate);
      if (nextIntent.teacherFilter) setTeacherMarkFilter(nextIntent.teacherFilter);
    };
    window.addEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    return () => {
      window.removeEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    };
  }, []);

  // Handle drawer item navigation
  const handleDrawerNavigate = (
    item: 'home' | 'staff' | 'reports' | 'profile' | 'sync' | 'credits' | 'signout'
  ) => {
    if (item === 'home') {
      setTeacherScreen('home');
    } else if (item === 'staff') {
      setTeacherScreen('staff');
    } else if (item === 'reports') {
      setIsReportsOpen(true);
    } else if (item === 'signout') {
      onBack();
    }
  };

  useModuleBottomActions(
    activeTab === 'teachers' ? 'attendance' : '',
    [
      {
        id: 'back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={15} />,
        variant: 'neutral',
        onClick: onBack,
      },
      {
        id: 'print_attendance',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'primary',
        onClick: () => {
          const staffList = StorageService.getOfficialTeachers();
          const allRecs = StorageService.getTeacherAttendance();
          const todayRec = allRecs[0] || StorageService.getTeacherAttendanceByDate('2026-11-03');
          const rows = staffList
            .map((s, idx) => {
              const st = todayRec.statusMap?.[s.id] || 'Present';
              return `<tr><td style="text-align:center;">${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.designation}</td><td>${s.cnic}</td><td><strong>${st}</strong></td><td style="width:100px;border-bottom:1px dotted #94a3b8;"></td></tr>`;
            })
            .join('');
          const bodyHtml = `<table><thead><tr><th>#</th><th>Staff Name</th><th>Designation</th><th>CNIC</th><th>Status</th><th>Sign</th></tr></thead><tbody>${rows}</tbody></table>`;
          const title = `Teacher Attendance - ${DateFormatter.format(todayRec.date)}`;
          const fullHtml = buildOfficialPrintHtml(title, bodyHtml, 'portrait', true);
          executeIframePrint(fullHtml);
          printHtmlDocument(title, bodyHtml, 'portrait', true, 'Staff Attendance/Monthly Reports');
        },
      },
      {
        id: 'pdf_attendance',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'info',
        onClick: async () => {
          const staffList = StorageService.getOfficialTeachers();
          const allRecs = StorageService.getTeacherAttendance();
          const todayRec = allRecs[0] || StorageService.getTeacherAttendanceByDate('2026-11-03');
          const rows = staffList
            .map((s, idx) => {
              const st = todayRec.statusMap?.[s.id] || 'Present';
              return `<tr><td style="text-align:center;">${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.designation}</td><td>${s.cnic}</td><td><strong>${st}</strong></td><td style="width:100px;border-bottom:1px dotted #94a3b8;"></td></tr>`;
            })
            .join('');
          const bodyHtml = `<table><thead><tr><th>#</th><th>Staff Name</th><th>Designation</th><th>CNIC</th><th>Status</th><th>Sign</th></tr></thead><tbody>${rows}</tbody></table>`;
          const title = `Teacher Attendance Register (${DateFormatter.format(todayRec.date)})`;
          await exportAndSaveRealPdf(
            title,
            bodyHtml,
            `Teacher_Attendance_${todayRec.date}.pdf`,
            'portrait',
            'Staff Attendance/Monthly Reports'
          );
        },
      },
      {
        id: 'reports_attendance',
        label: 'Reports',
        labelUr: 'رپورٹس',
        icon: <Eye size={15} />,
        variant: 'secondary',
        onClick: () => setIsReportsOpen(true),
      },
    ],
    [activeTab, lang]
  );

  return (
    <div className="relative min-h-full flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      {/* Top Main Mode Switcher Tab Bar */}
      <div className="bg-white px-4 py-2.5 border-b border-slate-200/80 shrink-0 gps-module-header shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {/* Teacher vs Student vs QR Scanner Toggle */}
          <div className="gps-btn-toolbar bg-slate-100 p-1 rounded-2xl">
            <button
              onClick={() => setActiveTab('teachers')}
              className={`gps-btn gps-btn-sm border-transparent ${
                activeTab === 'teachers'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users size={16} />
              <span>{lang === 'ur' ? 'اساتذہ حاضری' : 'Teacher Attendance'}</span>
            </button>

            <button
              onClick={() => setActiveTab('students')}
              className={`gps-btn gps-btn-sm border-transparent ${
                activeTab === 'students'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap size={16} />
              <span>{lang === 'ur' ? 'طلباء حاضری' : 'Student Attendance'}</span>
            </button>

            <button
              onClick={() => setActiveTab('qr_scanner')}
              className={`gps-btn gps-btn-sm border-transparent ${
                activeTab === 'qr_scanner'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode size={16} />
              <span>{lang === 'ur' ? 'کیو آر اسکینر' : 'QR Scanner'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'teachers' && (
          <>
            {/* View 1: Home (Image 008) */}
            {teacherScreen === 'home' && (
              <TeacherAttendanceHomeView
                onOpenDrawer={() => setIsDrawerOpen(true)}
                onNavigateToStaff={() => setTeacherScreen('staff')}
                onNavigateToMark={(targetDate) => {
                  setTeacherMarkFilter('ALL');
                  setSelectedMarkDate(targetDate);
                  setTeacherScreen('mark');
                }}
                onOpenReports={() => setIsReportsOpen(true)}
                onSwitchToStudentAttendance={() => setActiveTab('students')}
                lang={lang}
              />
            )}

            {/* View 2: Staff Directory (Image 009) */}
            {teacherScreen === 'staff' && (
              <TeacherStaffDirectoryView
                onBack={() => setTeacherScreen('home')}
                lang={lang}
              />
            )}

            {/* View 3: Mark / Review Attendance (Image 010) */}
            {teacherScreen === 'mark' && (
              <TeacherAttendanceMarkView
                date={selectedMarkDate}
                initialFilter={teacherMarkFilter}
                onBack={() => setTeacherScreen('home')}
                lang={lang}
              />
            )}

            {/* Side Drawer (Image 011) */}
            <TeacherSideDrawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              activeItem={teacherScreen === 'staff' ? 'staff' : 'home'}
              onNavigate={handleDrawerNavigate}
              lang={lang}
            />

            {/* Reports & PDF Save Modal */}
            <TeacherAttendanceReportsModal
              isOpen={isReportsOpen}
              onClose={() => setIsReportsOpen(false)}
              lang={lang}
            />
          </>
        )}

        {activeTab === 'students' && (
          <div className="p-3.5 pb-14 animate-fade-in">
            <StudentsAttendanceModule
              onBack={() => setActiveTab('teachers')}
              lang={lang}
              embeddedInDailyTab
            />
          </div>
        )}

        {/* QR Scanner Mode */}
        {activeTab === 'qr_scanner' && (
          <div className="flex-1 overflow-y-auto">
            <QrScannerSubmodule onBack={() => setActiveTab('teachers')} lang={lang} />
          </div>
        )}
      </div>
    </div>
  );
};
