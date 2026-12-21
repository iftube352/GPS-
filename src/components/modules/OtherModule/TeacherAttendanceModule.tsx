import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, Eye, Printer, QrCode } from 'lucide-react';
import { ActiveScreen, TeacherAttendanceStatus } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  buildOfficialPrintHtml,
  executeIframePrint,
  exportAndSaveRealPdf,
  printHtmlDocument,
} from '../../../services/printAndFileService';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { ATTENDANCE_LAUNCH_INTENT_KEY } from './AttendanceSubmodule';
import { TeacherAttendanceHomeView } from './TeacherAttendanceHomeView';
import { TeacherStaffDirectoryView } from './TeacherStaffDirectoryView';
import { TeacherAttendanceMarkView } from './TeacherAttendanceMarkView';
import { TeacherSideDrawer } from './TeacherSideDrawer';
import { TeacherAttendanceReportsModal } from './TeacherAttendanceReportsModal';
import { TeacherQrAttendanceModal } from './TeacherQrAttendanceModal';
import { DateFormatter } from '../../../utils/dateFormatter';

interface TeacherAttendanceModuleProps {
  onBack: () => void;
  onNavigate?: (screen: ActiveScreen) => void;
  lang: 'en' | 'ur';
}

type TeacherScreen = 'home' | 'staff' | 'mark';

function consumeTeacherIntent(): {
  teacherScreen?: TeacherScreen;
  teacherDate?: string;
  teacherFilter?: TeacherAttendanceStatus | 'ALL';
} | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.tab && parsed.tab !== 'teachers') return null;
    sessionStorage.removeItem(ATTENDANCE_LAUNCH_INTENT_KEY);
    return parsed;
  } catch {
    return null;
  }
}

export const TeacherAttendanceModule: React.FC<TeacherAttendanceModuleProps> = ({
  onBack,
  onNavigate,
  lang,
}) => {
  const [initialIntent] = useState(() => consumeTeacherIntent());
  const [teacherScreen, setTeacherScreen] = useState<TeacherScreen>(
    initialIntent?.teacherScreen || 'home'
  );
  const [selectedMarkDate, setSelectedMarkDate] = useState<string>(
    initialIntent?.teacherDate || DateFormatter.todayIso()
  );
  const [teacherMarkFilter, setTeacherMarkFilter] = useState<TeacherAttendanceStatus | 'ALL'>(
    initialIntent?.teacherFilter || 'ALL'
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isReportsOpen, setIsReportsOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);

  useEffect(() => {
    const applyLaunchIntent = () => {
      const nextIntent = consumeTeacherIntent();
      if (!nextIntent) return;
      if (nextIntent.teacherScreen) setTeacherScreen(nextIntent.teacherScreen);
      if (nextIntent.teacherDate) setSelectedMarkDate(nextIntent.teacherDate);
      if (nextIntent.teacherFilter) setTeacherMarkFilter(nextIntent.teacherFilter);
    };
    window.addEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    return () => {
      window.removeEventListener('gps-attendance-launch-intent', applyLaunchIntent);
    };
  }, []);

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
    'teacher_attendance',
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
        id: 'qr_scan_teacher',
        label: 'Scan QR',
        labelUr: 'کیو آر سکین',
        icon: <QrCode size={15} />,
        variant: 'primary',
        onClick: () => setIsQrScannerOpen(true),
      },
      {
        id: 'print_teacher_attendance',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'secondary',
        onClick: () => {
          const staffList = StorageService.getOfficialTeachers();
          const todayRec = StorageService.getTeacherAttendanceByDate(selectedMarkDate);
          const rows = staffList
            .map((s, idx) => {
              const st = todayRec.statusMap?.[s.id] || 'Present';
              return `<tr><td style="text-align:center;">${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.designation}</td><td>${s.cnic}</td><td><strong>${st}</strong></td><td style="width:100px;border-bottom:1px dotted #94a3b8;"></td></tr>`;
            })
            .join('');
          const bodyHtml = `<table><thead><tr><th>#</th><th>Staff Name</th><th>Designation</th><th>CNIC</th><th>Status</th><th>Sign</th></tr></thead><tbody>${rows}</tbody></table>`;
          const title = `Teacher Attendance - ${todayRec.date}`;
          const fullHtml = buildOfficialPrintHtml(title, bodyHtml, 'portrait', true);
          executeIframePrint(fullHtml);
          printHtmlDocument(title, bodyHtml, 'portrait', true, 'Staff Attendance/Monthly Reports');
        },
      },
      {
        id: 'pdf_teacher_attendance',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'info',
        onClick: async () => {
          const staffList = StorageService.getOfficialTeachers();
          const todayRec = StorageService.getTeacherAttendanceByDate(selectedMarkDate);
          const rows = staffList
            .map((s, idx) => {
              const st = todayRec.statusMap?.[s.id] || 'Present';
              return `<tr><td style="text-align:center;">${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.designation}</td><td>${s.cnic}</td><td><strong>${st}</strong></td><td style="width:100px;border-bottom:1px dotted #94a3b8;"></td></tr>`;
            })
            .join('');
          const bodyHtml = `<table><thead><tr><th>#</th><th>Staff Name</th><th>Designation</th><th>CNIC</th><th>Status</th><th>Sign</th></tr></thead><tbody>${rows}</tbody></table>`;
          const title = `Teacher Attendance Register (${todayRec.date})`;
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
        id: 'reports_teacher_attendance',
        label: 'Reports',
        labelUr: 'رپورٹس',
        icon: <Eye size={15} />,
        variant: 'secondary',
        onClick: () => setIsReportsOpen(true),
      },
    ],
    [teacherScreen, selectedMarkDate, lang]
  );

  return (
    <div className="relative min-h-full flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      <div className="flex-1 overflow-y-auto">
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
            onOpenQrScanner={() => setIsQrScannerOpen(true)}
            onSwitchToStudentAttendance={() => onNavigate?.('student_attendance')}
            lang={lang}
          />
        )}

        {teacherScreen === 'staff' && (
          <TeacherStaffDirectoryView
            onBack={() => setTeacherScreen('home')}
            lang={lang}
          />
        )}

        {teacherScreen === 'mark' && (
          <TeacherAttendanceMarkView
            date={selectedMarkDate}
            initialFilter={teacherMarkFilter}
            onBack={() => setTeacherScreen('home')}
            onOpenQrScanner={() => setIsQrScannerOpen(true)}
            lang={lang}
          />
        )}

        <TeacherSideDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          activeItem={teacherScreen === 'staff' ? 'staff' : 'home'}
          onNavigate={handleDrawerNavigate}
          lang={lang}
        />

        <TeacherAttendanceReportsModal
          isOpen={isReportsOpen}
          onClose={() => setIsReportsOpen(false)}
          lang={lang}
        />

        <TeacherQrAttendanceModal
          isOpen={isQrScannerOpen}
          targetDate={selectedMarkDate}
          onClose={() => setIsQrScannerOpen(false)}
          onAttendanceUpdated={() => {
            // Views refresh via gps-teacher-attendance-updated event
          }}
          lang={lang}
        />
      </div>
    </div>
  );
};
