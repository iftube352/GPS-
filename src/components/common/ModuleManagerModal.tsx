import React, { useState, useRef } from 'react';
import {
  PlusCircle,
  Trash2,
  FolderInput,
  X,
  RotateCcw,
  Upload,
  Check,
  ChevronRight,
  Layers,
  ArrowRight,
  Sparkles,
  FolderOpen,
  List,
  LayoutGrid,
  Palette,
} from 'lucide-react';
import {
  ActiveScreen,
  AppCustomizationSettings,
  CustomModuleDefinition,
} from '../../types';
import { StorageService } from '../../services/storage';
import {
  DISTINCT_HOME_CARD_THEMES,
  HomeCardThemeManager,
} from '../../services/homeCardThemeManager';
import {
  BUILT_IN_ICON_LIBRARY,
  MonoAdmissionsIcon,
  MonoQrAttendanceIcon,
  MonoStaffDataIcon,
  MonoGalleryIcon,
  MonoVideosIcon,
  MonoPdfEbookIcon,
  MonoOthersIcon,
  MonoStudentsIcon,
  MonoCertificateIcon,
  MonoStruckOffIcon,
  MonoTimetableIcon,
  MonoStudentCardIcon,
  MonoExamIcon,
  MonoBooksDemandsIcon,
  MonoLessonPlansIcon,
  MonoOfficeDataIcon,
  MonoSsrIcon,
  MonoAiIcon,
  RenderModuleIcon,
  MonoIconProps,
} from './MonochromeIcons';

export interface UnifiedModuleItem {
  id: ActiveScreen;
  customKey: string;
  en: string;
  ur: string;
  desc: string;
  gradientFrom: string;
  gradientTo: string;
  shadowColor: string;
  defaultLocation: 'home' | 'other' | string;
  currentLocation: 'home' | 'other' | string;
  isCustom?: boolean;
  isDeleted?: boolean;
  Icon: React.FC<MonoIconProps>;
}

export const CORE_SYSTEM_MODULES: Omit<
  UnifiedModuleItem,
  'currentLocation' | 'isDeleted'
>[] = [
  // Default Home Screen Modules (Reference Screenshot Order)
  {
    id: 'admission',
    customKey: 'admission',
    en: 'Students Records',
    ur: 'طلبہ ریکارڈ',
    desc: 'New Admission, Students Record, Monthly Admission & Daily Enrollment',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission.shadowColor,
    defaultLocation: 'home',
    Icon: MonoAdmissionsIcon,
  },
  {
    id: 'other_attendance',
    customKey: 'other_attendance',
    en: 'Daily Attendance',
    ur: 'روزانہ حاضری',
    desc: 'Teacher Attendance, Students Attendance & QR Attendance',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_attendance.shadowColor,
    defaultLocation: 'home',
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'staff',
    customKey: 'staff',
    en: 'Staff Data',
    ur: 'اسٹاف ڈیٹا',
    desc: 'Teachers, Documents & Certificates',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.staff.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.staff.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.staff.shadowColor,
    defaultLocation: 'home',
    Icon: MonoStaffDataIcon,
  },
  {
    id: 'classes',
    customKey: 'classes',
    en: 'Classes',
    ur: 'کلاسز',
    desc: 'Class, Certificate Issue, Struck Off, Lesson Plans & Student Diary',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.classes.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.classes.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.classes.shadowColor,
    defaultLocation: 'home',
    Icon: MonoStudentsIcon,
  },
  {
    id: 'other_ai',
    customKey: 'other_ai',
    en: 'AI Teaching Suite',
    ur: 'مصنوعی ذہانت (AI)',
    desc: 'Worksheet, Lesson & Quiz Generator',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_ai.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_ai.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_ai.shadowColor,
    defaultLocation: 'home',
    Icon: MonoAiIcon,
  },
  {
    id: 'gallery',
    customKey: 'gallery',
    en: 'Gallery',
    ur: 'گیلری',
    desc: 'Images, Classroom Videos & Camera',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.gallery.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.gallery.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.gallery.shadowColor,
    defaultLocation: 'home',
    Icon: MonoGalleryIcon,
  },
  {
    id: 'books',
    customKey: 'books',
    en: 'Books & Guides',
    ur: 'کتابیں اور گائیڈز',
    desc: 'Textbooks, Teacher Guides & Book Demand Library',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.books.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.books.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.books.shadowColor,
    defaultLocation: 'home',
    Icon: MonoPdfEbookIcon,
  },
  {
    id: 'exam_hub',
    customKey: 'exam_hub',
    en: 'Exam',
    ur: 'امتحانات',
    desc: '1st Semester Exam, 2nd Semester Exam, Time Table & Result',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.exam_hub.shadowColor,
    defaultLocation: 'home',
    Icon: MonoExamIcon,
  },
  {
    id: 'office_data_hub',
    customKey: 'office_data_hub',
    en: 'Office Data',
    ur: 'آفس ڈیٹا',
    desc: 'SSR, PTC Funds & Office Data and Orders',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.office_data_hub.shadowColor,
    defaultLocation: 'home',
    Icon: MonoOfficeDataIcon,
  },
  {
    id: 'other',
    customKey: 'other',
    en: 'Others',
    ur: 'دیگر',
    desc: 'Font Manager, Module Management & Tools',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other.shadowColor,
    defaultLocation: 'home',
    Icon: MonoOthersIcon,
  },
  {
    id: 'admission_new_admission',
    customKey: 'admission_new_admission',
    en: 'New Admission',
    ur: 'نیا داخلہ',
    desc: '18-Field Student Admission Form & Photo Capture',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_new_admission.shadowColor,
    defaultLocation: 'admission',
    Icon: MonoAdmissionsIcon,
  },
  {
    id: 'admission_students_record',
    customKey: 'admission_students_record',
    en: 'Students Record',
    ur: 'طلبہ ریکارڈ',
    desc: 'Class Roll Search, ID Cards & Certificates',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_students_record.shadowColor,
    defaultLocation: 'admission',
    Icon: MonoStudentsIcon,
  },
  {
    id: 'admission_monthly_new',
    customKey: 'admission_monthly_new',
    en: 'Monthly New Admission',
    ur: 'ماہانہ نیا داخلہ',
    desc: 'Session 2026-27 Monthly Register Table',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.shadowColor,
    defaultLocation: 'admission',
    Icon: MonoOfficeDataIcon,
  },
  {
    id: 'admission_daily_enrollment',
    customKey: 'admission_daily_enrollment',
    en: 'Daily Enrollment',
    ur: 'روزانہ داخلہ',
    desc: 'Daily Enrollment Entry & Gender Ledger',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.shadowColor,
    defaultLocation: 'admission',
    Icon: MonoBooksDemandsIcon,
  },
  {
    id: 'admission_uploading',
    customKey: 'admission_uploading',
    en: 'Uploading',
    ur: 'اپلوڈنگ',
    desc: 'Bulk Student Upload & Sample Excel/CSV to Phone Storage',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.admission_uploading.shadowColor,
    defaultLocation: 'admission',
    Icon: MonoAdmissionsIcon,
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
    defaultLocation: 'gallery',
    Icon: MonoGalleryIcon,
  },
  {
    id: 'teacher_attendance',
    customKey: 'teacher_attendance',
    en: 'Teacher Attendance',
    ur: 'اساتذہ حاضری',
    desc: 'Staff & Teacher Daily Attendance Register',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.teacher_attendance.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.teacher_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.teacher_attendance.shadowColor,
    defaultLocation: 'other_attendance',
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'student_attendance',
    customKey: 'student_attendance',
    en: 'Students Attendance',
    ur: 'طلباء حاضری',
    desc: 'Daily Class Roll Call & Monthly Attendance Register',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.student_attendance.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.student_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.student_attendance.shadowColor,
    defaultLocation: 'other_attendance',
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'qr_attendance',
    customKey: 'qr_attendance',
    en: 'QR Attendance',
    ur: 'کیو آر حاضری',
    desc: 'QR Camera ID Card Attendance Scanner',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.qr_attendance.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.qr_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.qr_attendance.shadowColor,
    defaultLocation: 'other_attendance',
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'board_attendance',
    customKey: 'board_attendance',
    en: 'Board Attendance',
    ur: 'بورڈ حاضری',
    desc: 'Urdu Daily Attendance White Board (Auto & Manual)',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.board_attendance.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.board_attendance.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.board_attendance.shadowColor,
    defaultLocation: 'other_attendance',
    Icon: MonoQrAttendanceIcon,
  },
  {
    id: 'gallery_images',
    customKey: 'gallery_images',
    en: 'Images',
    ur: 'تصاویر',
    desc: 'School Photo Albums & Event Pictures',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.gallery_images.shadowColor,
    defaultLocation: 'gallery',
    Icon: MonoGalleryIcon,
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
    defaultLocation: 'gallery',
    Icon: MonoGalleryIcon,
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
    defaultLocation: 'gallery',
    Icon: MonoVideosIcon,
  },
  {
    id: 'other_display_theme',
    customKey: 'other_display_theme',
    en: 'Display Theme',
    ur: 'ڈسپلے تھیم',
    desc: 'Home Screen Background, Card Designs, Dashboard Module & Customize',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_display_theme.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_display_theme.shadowColor,
    defaultLocation: 'gallery',
    Icon: Palette,
  },
  {
    id: 'other_dashboard_wallpaper',
    customKey: 'other_dashboard_wallpaper',
    en: 'Dashboard',
    ur: 'ڈیش بورڈ',
    desc: '11 Dashboard Designs, Filters & Dedicated Dashboard Background',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_dashboard_wallpaper.shadowColor,
    defaultLocation: 'gallery',
    Icon: LayoutGrid,
  },

  {
    id: 'class_module_main',
    customKey: 'class_module_main',
    en: 'Class',
    ur: 'کلاس',
    desc: 'KG/Kachi to Class 5 Records, Photos & PDF',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.class_module_main.shadowColor,
    defaultLocation: 'classes',
    Icon: MonoStudentsIcon,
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
    defaultLocation: 'office_data_hub',
    Icon: MonoCertificateIcon,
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
    defaultLocation: 'classes',
    Icon: MonoCertificateIcon,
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
    defaultLocation: 'classes',
    Icon: MonoStruckOffIcon,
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
    defaultLocation: 'exam_hub',
    Icon: MonoTimetableIcon,
  },
  {
    id: 'other_results',
    customKey: 'other_results',
    en: 'Report Card',
    ur: 'رپورٹ کارڈ',
    desc: 'Report Card & DMC Report Card JPG/Print',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_results.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_results.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_results.shadowColor,
    defaultLocation: 'exam_hub',
    Icon: MonoStudentCardIcon,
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
    defaultLocation: 'exam_hub',
    Icon: MonoExamIcon,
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
    defaultLocation: 'exam_hub',
    Icon: MonoTimetableIcon,
  },
  {
    id: 'other_exam_1',
    customKey: 'other_exam_1',
    en: '1st Semester Exam',
    ur: 'فرسٹ سمسٹر امتحانات',
    desc: '1st Semester Examination Paper Generator',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_exam_1.shadowColor,
    defaultLocation: 'exam_hub',
    Icon: MonoExamIcon,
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
    defaultLocation: 'exam_hub',
    Icon: MonoExamIcon,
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
    defaultLocation: 'classes',
    Icon: MonoLessonPlansIcon,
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
    defaultLocation: 'classes',
    Icon: MonoBooksDemandsIcon,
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
    defaultLocation: 'office_data_hub',
    Icon: MonoOfficeDataIcon,
  },
  {
    id: 'ssr',
    customKey: 'ssr',
    en: 'SSR',
    ur: 'سکول سیلف رپورٹنگ',
    desc: 'School Status & Self Reporting Register',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.ssr.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.ssr.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.ssr.shadowColor,
    defaultLocation: 'office_data_hub',
    Icon: MonoSsrIcon,
  },
  {
    id: 'other_backup',
    customKey: 'other_backup',
    en: 'Backup & Restore',
    ur: 'بیک اپ اور بحالی',
    desc: 'Full JSON Database Export & Restore',
    gradientFrom: DISTINCT_HOME_CARD_THEMES.other_backup.gradientFrom,
    gradientTo: DISTINCT_HOME_CARD_THEMES.other_backup.gradientTo,
    shadowColor: DISTINCT_HOME_CARD_THEMES.other_backup.shadowColor,
    defaultLocation: 'other',
    Icon: MonoBooksDemandsIcon,
  },
];

export const COLOR_GRADIENT_PRESETS = [
  { label: 'Emerald Green', from: '#059669', to: '#047857' },
  { label: 'Royal Blue', from: '#2563EB', to: '#1D4ED8' },
  { label: 'Vibrant Purple', from: '#9333EA', to: '#6B21A8' },
  { label: 'Crimson Rose', from: '#E11D48', to: '#BE123C' },
  { label: 'Sunset Orange', from: '#EA580C', to: '#C2410C' },
  { label: 'Ocean Cyan', from: '#0284C7', to: '#0369A1' },
  { label: 'Golden Amber', from: '#D97706', to: '#B45309' },
  { label: 'Teal Mint', from: '#0D9488', to: '#0F766E' },
  { label: 'Indigo Night', from: '#4F46E5', to: '#3730A3' },
  { label: 'Slate Charcoal', from: '#334155', to: '#0F172A' },
];

export const PERMANENT_HUB_SUBMODULE_PARENTS: Record<
  string,
  'admission' | 'other_attendance' | 'gallery' | 'exam_hub' | 'classes' | 'office_data_hub'
> = {
  admission_new_admission: 'admission',
  admission_students_record: 'admission',
  admission_monthly_new: 'admission',
  admission_daily_enrollment: 'admission',
  admission_uploading: 'admission',
  admission_camera: 'gallery',
  teacher_attendance: 'other_attendance',
  student_attendance: 'other_attendance',
  qr_attendance: 'other_attendance',
  board_attendance: 'other_attendance',
  other_qr_scanner: 'other_attendance',
  gallery_images: 'gallery',
  gallery_stickers: 'gallery',
  videos: 'gallery',
  other_display_theme: 'gallery',
  other_dashboard_wallpaper: 'gallery',
  other_exam_1: 'exam_hub',
  other_exam_2: 'exam_hub',
  other_timetable: 'exam_hub',
  other_results: 'exam_hub',
  other_award_list: 'exam_hub',
  other_exam_timetable: 'exam_hub',
  class_module_main: 'classes',
  other_certificate: 'classes',
  other_struck_off: 'classes',
  other_lesson_plans: 'classes',
  other_daily_diary: 'classes',
  ssr: 'office_data_hub',
  ptc_fund: 'office_data_hub',
  other_office_data: 'office_data_hub',
};

export const PERMANENT_NON_DELETABLE_MODULES = new Set<string>([
  'other',
  'admission',
  'other_attendance',
  'gallery',
  'exam_hub',
  'classes',
  'office_data_hub',
  ...Object.keys(PERMANENT_HUB_SUBMODULE_PARENTS),
]);

export const PERMANENT_LOCKED_FROM_MOVE = new Set<string>(
  Object.keys(PERMANENT_HUB_SUBMODULE_PARENTS)
);

export function resolveIconByKey(iconKey?: string): React.FC<MonoIconProps> {
  if (!iconKey) return MonoStudentsIcon;
  const found = BUILT_IN_ICON_LIBRARY.find((item) => item.id === iconKey);
  return found ? found.Icon : MonoStudentsIcon;
}

export function getAllUnifiedModules(
  customization: AppCustomizationSettings
): UnifiedModuleItem[] {
  const deletedSet = new Set(customization.deletedModuleIds || []);
  const locMap = customization.moduleLocationMap || {};
  const customMods = customization.customModules || [];

  const coreItems: UnifiedModuleItem[] = CORE_SYSTEM_MODULES.map((m) => ({
    ...m,
    currentLocation:
      PERMANENT_HUB_SUBMODULE_PARENTS[m.id] || locMap[m.id] || m.defaultLocation,
    isDeleted: PERMANENT_NON_DELETABLE_MODULES.has(m.id)
      ? false
      : deletedSet.has(m.id),
    isCustom: false,
  }));

  const customItems: UnifiedModuleItem[] = customMods.map((cm) => ({
    id: cm.id,
    customKey: cm.customKey || cm.id,
    en: cm.en,
    ur: cm.ur || cm.en,
    desc: cm.desc || 'Custom School Module & Records',
    gradientFrom: cm.gradientFrom || '#059669',
    gradientTo: cm.gradientTo || '#047857',
    shadowColor: cm.shadowColor || 'rgba(5, 150, 105, 0.28)',
    defaultLocation: cm.parentLocation || 'home',
    currentLocation: locMap[cm.id] || cm.parentLocation || 'home',
    isCustom: true,
    isDeleted: deletedSet.has(cm.id),
    Icon: resolveIconByKey(cm.iconKey),
  }));

  return [...coreItems, ...customItems];
}

export function getActiveModulesForLocation(
  customization: AppCustomizationSettings,
  locationId: 'home' | 'other' | string
): UnifiedModuleItem[] {
  const all = getAllUnifiedModules(customization).filter(
    (m) => !m.isDeleted && m.currentLocation === locationId
  );

  const orderList =
    locationId === 'home'
      ? customization.homeCardOrder || []
      : locationId === 'other'
      ? customization.otherCardOrder || []
      : [];

  if (orderList.length === 0) return all;

  const map = new Map(all.map((m) => [m.id, m]));
  const ordered: UnifiedModuleItem[] = [];
  orderList.forEach((id) => {
    const found = map.get(id as ActiveScreen);
    if (found) {
      ordered.push(found);
      map.delete(id as ActiveScreen);
    }
  });
  map.forEach((item) => ordered.push(item));
  return ordered;
}

export function saveModuleMove(
  customization: AppCustomizationSettings,
  moduleId: string,
  targetLocation: 'home' | 'other' | string
): AppCustomizationSettings {
  if (moduleId === targetLocation || PERMANENT_LOCKED_FROM_MOVE.has(moduleId)) {
    return customization;
  }

  const nextLocMap = {
    ...(customization.moduleLocationMap || {}),
    [moduleId]: targetLocation,
  };

  // Also update customModules parentLocation if it is a custom module
  const nextCustomModules = (customization.customModules || []).map((cm) =>
    cm.id === moduleId ? { ...cm, parentLocation: targetLocation } : cm
  );

  // Maintain order arrays cleanly
  let nextHomeOrder = (customization.homeCardOrder || []).filter((id) => id !== moduleId);
  let nextOtherOrder = (customization.otherCardOrder || []).filter((id) => id !== moduleId);

  if (targetLocation === 'home') {
    nextHomeOrder = [...nextHomeOrder, moduleId];
  } else if (targetLocation === 'other') {
    nextOtherOrder = [...nextOtherOrder, moduleId];
  }

  // Ensure it's not marked deleted if moved
  const nextDeleted = (customization.deletedModuleIds || []).filter((id) => id !== moduleId);

  const updated: AppCustomizationSettings = {
    ...customization,
    moduleLocationMap: nextLocMap,
    customModules: nextCustomModules,
    homeCardOrder: nextHomeOrder,
    otherCardOrder: nextOtherOrder,
    deletedModuleIds: nextDeleted,
  };

  StorageService.saveCustomization(updated);
  return updated;
}

export function saveModuleDeletion(
  customization: AppCustomizationSettings,
  moduleId: string,
  permanentIfCustom = false
): AppCustomizationSettings {
  if (PERMANENT_NON_DELETABLE_MODULES.has(moduleId)) {
    return customization;
  }
  const isCustom = (customization.customModules || []).some((cm) => cm.id === moduleId);
  let nextCustomModules = customization.customModules || [];
  let nextDeleted = [...(customization.deletedModuleIds || [])];

  if (isCustom && permanentIfCustom) {
    nextCustomModules = nextCustomModules.filter((cm) => cm.id !== moduleId);
    nextDeleted = nextDeleted.filter((id) => id !== moduleId);
  } else if (!nextDeleted.includes(moduleId)) {
    nextDeleted.push(moduleId);
  }

  const updated: AppCustomizationSettings = {
    ...customization,
    customModules: nextCustomModules,
    deletedModuleIds: nextDeleted,
  };

  StorageService.saveCustomization(updated);
  return updated;
}

export function restoreModuleDeletion(
  customization: AppCustomizationSettings,
  moduleId: string
): AppCustomizationSettings {
  const nextDeleted = (customization.deletedModuleIds || []).filter((id) => id !== moduleId);
  const updated: AppCustomizationSettings = {
    ...customization,
    deletedModuleIds: nextDeleted,
  };
  StorageService.saveCustomization(updated);
  return updated;
}

export function getLocationLabel(
  locationId: string,
  allModules: UnifiedModuleItem[],
  lang: 'en' | 'ur'
): string {
  if (locationId === 'home') {
    return lang === 'ur' ? 'ہوم اسکرین (Home Screen)' : 'Home Screen';
  }
  if (locationId === 'other') {
    return lang === 'ur' ? 'دیگر ریکارڈ (Others Module)' : 'Others Module';
  }
  if (locationId === 'other_attendance') {
    return lang === 'ur' ? 'روزانہ حاضری (Daily Attendance)' : 'Daily Attendance';
  }
  if (locationId === 'admission') {
    return lang === 'ur' ? 'طلبہ ریکارڈ (Students Records)' : 'Students Records';
  }
  if (locationId === 'gallery') {
    return lang === 'ur' ? 'گیلری (Gallery)' : 'Gallery';
  }
  if (locationId === 'exam_hub') {
    return lang === 'ur' ? 'امتحانات (Exam)' : 'Exam';
  }
  if (locationId === 'classes') {
    return lang === 'ur' ? 'کلاسز (Classes)' : 'Classes';
  }
  if (locationId === 'office_data_hub') {
    return lang === 'ur' ? 'آفس ڈیٹا (Office Data)' : 'Office Data';
  }
  const found = allModules.find((m) => m.id === locationId);
  if (found) {
    return lang === 'ur'
      ? `${found.ur} (${found.en}) کے اندر`
      : `Inside "${found.en}" Module`;
  }
  return locationId;
}

/* ============================================================================
 * 1. COMPACT 6-BUTTON SINGLE-ROW ACTION BAR IN OTHER MODULE (Prompt 07)
 *    All 6 buttons appear in ONE horizontal row with compact equal width/height
 *    and NO large rounded-square card containers:
 *    1. Phone Files (Gold/Yellow)
 *    2. List (Blue — label unchanged)
 *    3. Customize (Red — label unchanged)
 *    4. Create (Orange)
 *    5. Move (Purple — Move Module to Another Module)
 *    6. Delete (Sky Blue)
 * ============================================================================ */
interface ModuleActionButtonsBarProps {
  lang: 'en' | 'ur';
  isDeleteMode: boolean;
  onToggleDeleteMode: () => void;
  onOpenModal: (tab: 'create' | 'move' | 'delete', preselectedModuleId?: string) => void;
  deletedCount?: number;
  /** Relocated Home Screen controls unified inside Other */
  onOpenStorage?: () => void;
  onToggleList?: () => void;
  onOpenCustomize?: () => void;
  viewMode?: 'grid' | 'list';
}

const COMPACT_OTHER_BTN_CLASS =
  'w-full h-[50px] min-h-[50px] max-h-[50px] sm:h-[54px] sm:min-h-[54px] sm:max-h-[54px] rounded-[8px] px-1 py-1.5 flex flex-col items-center justify-center gap-1 text-center shadow-xs transition-all duration-150 active:scale-95 hover:brightness-105 overflow-hidden cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300';

export const ModuleActionButtonsBar: React.FC<ModuleActionButtonsBarProps> = ({
  lang,
  isDeleteMode,
  onToggleDeleteMode,
  onOpenModal,
  onOpenStorage,
  onToggleList,
  onOpenCustomize,
  viewMode = 'grid',
}) => {
  const showRelocatedHomeButtons = Boolean(
    onOpenStorage || onToggleList || onOpenCustomize
  );

  return (
    <div
      data-testid="other-unified-6-buttons"
      className={`grid gap-1.5 sm:gap-2 w-full auto-rows-fr ${
        showRelocatedHomeButtons
          ? 'grid-cols-5 max-[319px]:grid-cols-3'
          : 'grid-cols-3'
      }`}
    >
      {/* 1. LIST (BLUE — LABEL KEPT UNCHANGED) */}
      {showRelocatedHomeButtons && (
        <button
          type="button"
          data-testid="other-unified-btn-list"
          onClick={onToggleList}
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
            color: '#FFFFFF',
          }}
          className={COMPACT_OTHER_BTN_CLASS}
          title={lang === 'ur' ? 'لسٹ / گرڈ ویو' : 'List'}
        >
          {viewMode === 'grid' ? (
            <List size={15} className="shrink-0 text-white" />
          ) : (
            <LayoutGrid size={15} className="shrink-0 text-white" />
          )}
          <span
            className={`text-[9.5px] sm:text-[10.5px] font-extrabold leading-none tracking-[-0.01em] truncate max-w-full text-white ${
              lang === 'ur' ? 'font-urdu text-[11.5px] leading-[1.25]' : ''
            }`}
            dir={lang === 'ur' ? 'rtl' : 'ltr'}
            lang={lang === 'ur' ? 'ur' : 'en'}
          >
            {lang === 'ur' ? 'لسٹ' : 'List'}
          </span>
        </button>
      )}

      {/* 3. CUSTOMIZE (RED — LABEL KEPT UNCHANGED) */}
      {showRelocatedHomeButtons && (
        <button
          type="button"
          data-testid="other-unified-btn-customize"
          onClick={onOpenCustomize}
          style={{
            background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
            color: '#FFFFFF',
          }}
          className={COMPACT_OTHER_BTN_CLASS}
          title={lang === 'ur' ? 'کسٹمائز' : 'Customize'}
        >
          <Palette size={15} className="shrink-0 text-white" />
          <span
            className={`text-[9.5px] sm:text-[10.5px] font-extrabold leading-none tracking-[-0.01em] truncate max-w-full text-white ${
              lang === 'ur' ? 'font-urdu text-[11.5px] leading-[1.25]' : ''
            }`}
            dir={lang === 'ur' ? 'rtl' : 'ltr'}
            lang={lang === 'ur' ? 'ur' : 'en'}
          >
            {lang === 'ur' ? 'کسٹمائز' : 'Customize'}
          </span>
        </button>
      )}

      {/* 4. CREATE MODULE (GREEN) */}
      <button
        type="button"
        data-testid="other-mgmt-btn-create"
        data-btn-color="green"
        onClick={() => onOpenModal('create')}
        style={{
          background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)',
          color: '#FFFFFF',
        }}
        className={COMPACT_OTHER_BTN_CLASS}
        title={lang === 'ur' ? 'نیا ماڈیول بنائیں' : 'Create Module'}
      >
        <PlusCircle size={15} className="shrink-0 text-white" />
        <span
          className={`text-[9.5px] sm:text-[10.5px] font-extrabold leading-none tracking-[-0.01em] truncate max-w-full text-white ${
            lang === 'ur' ? 'font-urdu text-[11.5px] leading-[1.25]' : ''
          }`}
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          lang={lang === 'ur' ? 'ur' : 'en'}
        >
          {lang === 'ur' ? 'بنائیں' : 'Create'}
        </span>
      </button>

      {/* 5. DELETE MODULE (RED) */}
      <button
        type="button"
        data-testid="other-mgmt-btn-delete"
        data-btn-color="red"
        onClick={onToggleDeleteMode}
        style={
          isDeleteMode
            ? {
                background: 'linear-gradient(135deg, #991B1B 0%, #7F1D1D 100%)',
                color: '#FFFFFF',
              }
            : {
                background: 'linear-gradient(135deg, #E11D48 0%, #BE123C 100%)',
                color: '#FFFFFF',
              }
        }
        className={`${COMPACT_OTHER_BTN_CLASS} ${
          isDeleteMode ? 'ring-2 ring-amber-300' : ''
        }`}
        title={lang === 'ur' ? 'ماڈیول حذف کریں' : 'Delete Module'}
      >
        <Trash2 size={15} className="shrink-0 text-white" />
        <span
          className={`text-[9.5px] sm:text-[10.5px] font-extrabold leading-none tracking-[-0.01em] truncate max-w-full text-white ${
            lang === 'ur' ? 'font-urdu text-[11.5px] leading-[1.25]' : ''
          }`}
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          lang={lang === 'ur' ? 'ur' : 'en'}
        >
          {isDeleteMode
            ? lang === 'ur'
              ? 'مکمل'
              : 'Done'
            : lang === 'ur'
            ? 'حذف'
            : 'Delete'}
        </span>
      </button>

      {/* 6. MOVE TO ANOTHER MODULE (BLACK) */}
      <button
        type="button"
        data-testid="other-mgmt-btn-move"
        data-btn-color="black"
        onClick={() => onOpenModal('move')}
        style={{
          background: 'linear-gradient(135deg, #1E293B 0%, #090D16 100%)',
          color: '#FFFFFF',
        }}
        className={COMPACT_OTHER_BTN_CLASS}
        title={lang === 'ur' ? 'ماڈیول منتقل کریں' : 'Move to Another Module'}
      >
        <FolderInput size={15} className="shrink-0 text-white" />
        <span
          className={`text-[9.5px] sm:text-[10.5px] font-extrabold leading-none tracking-[-0.01em] truncate max-w-full text-white ${
            lang === 'ur' ? 'font-urdu text-[11.5px] leading-[1.25]' : ''
          }`}
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          lang={lang === 'ur' ? 'ur' : 'en'}
        >
          {lang === 'ur' ? 'منتقل' : 'Move'}
        </span>
      </button>
    </div>
  );
};

/* ============================================================================
 * 2. SUB-MODULES HOST BANNER (Renders inside ANY module that has child modules moved into it)
 * ============================================================================ */
interface SubModulesHostBannerProps {
  parentModuleId: ActiveScreen;
  parentTitle: string;
  lang: 'en' | 'ur';
  onNavigate: (screen: ActiveScreen) => void;
}

export const SubModulesHostBanner: React.FC<SubModulesHostBannerProps> = ({
  parentModuleId,
  parentTitle,
  lang,
  onNavigate,
}) => {
  const [customization, setCustomization] = useState<AppCustomizationSettings>(() =>
    StorageService.getCustomization()
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'create' | 'move' | 'delete'>('create');
  const [selectedForMove, setSelectedForMove] = useState<string | undefined>(undefined);

  React.useEffect(() => {
    const refresh = () => setCustomization(StorageService.getCustomization());
    window.addEventListener('gps-customization-updated', refresh);
    return () => window.removeEventListener('gps-customization-updated', refresh);
  }, []);

  const childModules = React.useMemo(
    () =>
      getActiveModulesForLocation(customization, parentModuleId).filter(
        (sub) => !(sub.id in PERMANENT_HUB_SUBMODULE_PARENTS)
      ),
    [customization, parentModuleId]
  );

  const handleDeleteSubModule = (modId: string) => {
    const updated = saveModuleDeletion(customization, modId, false);
    setCustomization(updated);
  };

  // Prompt 06: Do not show duplicate green Create Module / black Move Module controls inside individual modules.
  // Render this section ONLY when child sub-modules have been placed inside this parent module via Other.
  if (childModules.length === 0) {
    return null;
  }

  return (
    <div className="px-3.5 pt-2.5" data-testid="submodules-host-banner">
      <div className="bg-white rounded-2xl border border-emerald-200/90 shadow-xs p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <Layers size={15} />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-black text-slate-900 truncate">
                {lang === 'ur'
                  ? `${parentTitle} کے ذیلی ماڈیولز (${childModules.length})`
                  : `Modules Inside ${parentTitle} (${childModules.length})`}
              </h4>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
            {childModules.map((sub) => {
              const customName = customization.cardCustomNames?.[sub.customKey];
              const displayEn = customName?.en?.trim() || sub.en;
              const displayUr = customName?.ur?.trim() || sub.ur;
              const fromCol = customization.cardColors?.[sub.customKey] || sub.gradientFrom;
              const toCol =
                customization.cardGradientToColors?.[sub.customKey] || sub.gradientTo;

              return (
                <div
                  key={sub.id}
                  style={{
                    background: `linear-gradient(135deg, ${fromCol} 0%, ${toCol} 100%)`,
                  }}
                  className="relative rounded-2xl p-2.5 text-white shadow-sm flex flex-col justify-between min-h-[78px] overflow-hidden group"
                >
                  <div className="flex items-center justify-between gap-1.5 z-10">
                    <button
                      type="button"
                      onClick={() => onNavigate(sub.id)}
                      className="w-8 h-8 rounded-lg bg-white text-black flex items-center justify-center shadow-xs shrink-0"
                    >
                      <RenderModuleIcon
                        moduleKey={sub.customKey}
                        DefaultIcon={sub.Icon}
                        size={18}
                        className="text-black"
                      />
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedForMove(sub.id);
                          setModalTab('move');
                          setModalOpen(true);
                        }}
                        className="p-1 rounded-md bg-black/30 hover:bg-black/50 text-white"
                        title="Move to another module"
                      >
                        <FolderInput size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubModule(sub.id)}
                        className="p-1 rounded-md bg-rose-600/90 hover:bg-rose-700 text-white"
                        title="Delete Module"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onNavigate(sub.id)}
                    className="text-left mt-2 z-10 flex items-center justify-between gap-1 w-full"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">
                        {lang === 'ur' ? displayUr : displayEn}
                      </div>
                      <div className="text-[10px] opacity-85 truncate">{sub.desc}</div>
                    </div>
                    <ChevronRight size={14} className="shrink-0 opacity-90" />
                  </button>
                </div>
              );
            })}
          </div>
      </div>

      <ModuleManagerModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTab={modalTab}
        defaultTargetLocation={parentModuleId}
        preselectedModuleId={selectedForMove}
        lang={lang}
        customization={customization}
        onUpdated={(next) => setCustomization(next)}
      />
    </div>
  );
};

/* ============================================================================
 * 3. FULL CREATE / MOVE / DELETE MODULE MODAL
 * ============================================================================ */
interface ModuleManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: 'create' | 'move' | 'delete';
  defaultTargetLocation?: 'home' | 'other' | string;
  preselectedModuleId?: string;
  lang: 'en' | 'ur';
  customization: AppCustomizationSettings;
  onUpdated: (updated: AppCustomizationSettings) => void;
}

export const ModuleManagerModal: React.FC<ModuleManagerModalProps> = ({
  isOpen,
  onClose,
  initialTab,
  defaultTargetLocation = 'home',
  preselectedModuleId,
  lang,
  customization,
  onUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'move' | 'delete'>(initialTab);

  // Create Module State
  const [newEnName, setNewEnName] = useState('');
  const [newUrName, setNewUrName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newParentLoc, setNewParentLoc] = useState<string>(defaultTargetLocation);
  const [newGradFrom, setNewGradFrom] = useState(
    () =>
      HomeCardThemeManager.assignUniqueColorForNewModule(customization.customModules || [])
        .gradientFrom
  );
  const [newGradTo, setNewGradTo] = useState(
    () =>
      HomeCardThemeManager.assignUniqueColorForNewModule(customization.customModules || [])
        .gradientTo
  );
  const [newIconKey, setNewIconKey] = useState('students');
  const [customIconDataUrl, setCustomIconDataUrl] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const iconInputRef = useRef<HTMLInputElement | null>(null);

  // Move Module State
  const [moveSourceId, setMoveSourceId] = useState<string>(
    preselectedModuleId && !PERMANENT_LOCKED_FROM_MOVE.has(preselectedModuleId)
      ? preselectedModuleId
      : 'classes'
  );
  const [moveTargetLocation, setMoveTargetLocation] = useState<string>('home');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setNewParentLoc(defaultTargetLocation || 'home');
      if (preselectedModuleId && !PERMANENT_LOCKED_FROM_MOVE.has(preselectedModuleId)) {
        setMoveSourceId(preselectedModuleId);
      }
      const nextColor = HomeCardThemeManager.assignUniqueColorForNewModule(
        customization.customModules || []
      );
      setNewGradFrom(nextColor.gradientFrom);
      setNewGradTo(nextColor.gradientTo);
      setStatusMessage('');
    }
  }, [isOpen, initialTab, defaultTargetLocation, preselectedModuleId, customization.customModules]);

  if (!isOpen) return null;

  const allModules = getAllUnifiedModules(customization);
  const activeModules = allModules.filter((m) => !m.isDeleted);
  const deletedModules = allModules.filter((m) => m.isDeleted);

  // Available target locations: Home Screen, Others, and any active module (except the module being moved itself)
  const parentContainerOptions: { id: string; label: string }[] = [
    {
      id: 'home',
      label: lang === 'ur' ? 'ہوم اسکرین (Home Screen)' : 'Home Screen (Main Grid)',
    },
    {
      id: 'other',
      label:
        lang === 'ur'
          ? 'دیگر ماڈیول (Others Module)'
          : 'Others Module (Other Data)',
    },
    ...activeModules
      .filter((m) => m.id !== 'other')
      .map((m) => ({
        id: m.id,
        label:
          lang === 'ur'
            ? `ماڈیول کے اندر: ${m.ur} (${m.en})`
            : `Inside Module: ${m.en} (${m.ur})`,
      })),
  ];

  const handleIconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomIconDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateModuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEn = newEnName.trim();
    if (!cleanEn) return;

    const modId = `custom_mod_${Date.now()}` as ActiveScreen;
    const newMod: CustomModuleDefinition = {
      id: modId,
      customKey: modId,
      en: cleanEn,
      ur: newUrName.trim() || cleanEn,
      desc: newDesc.trim() || 'Custom Records, Files & Sub-Modules',
      gradientFrom: newGradFrom,
      gradientTo: newGradTo,
      shadowColor: 'rgba(15, 23, 42, 0.28)',
      iconKey: newIconKey,
      customIconDataUrl: customIconDataUrl || undefined,
      parentLocation: newParentLoc,
      records: [],
      createdAt: new Date().toISOString(),
    };

    const nextCustomMods = [...(customization.customModules || []), newMod];
    const nextLocMap = {
      ...(customization.moduleLocationMap || {}),
      [modId]: newParentLoc,
    };
    const nextCustomIcons = { ...(customization.customIcons || {}) };
    if (customIconDataUrl) {
      nextCustomIcons[modId] = customIconDataUrl;
    }

    let nextHomeOrder = [...(customization.homeCardOrder || [])];
    let nextOtherOrder = [...(customization.otherCardOrder || [])];
    if (newParentLoc === 'home') {
      nextHomeOrder.push(modId);
    } else if (newParentLoc === 'other') {
      nextOtherOrder.push(modId);
    }

    const updated: AppCustomizationSettings = {
      ...customization,
      customModules: nextCustomMods,
      moduleLocationMap: nextLocMap,
      customIcons: nextCustomIcons,
      homeCardOrder: nextHomeOrder,
      otherCardOrder: nextOtherOrder,
    };

    StorageService.saveCustomization(updated);
    onUpdated(updated);

    setNewEnName('');
    setNewUrName('');
    setNewDesc('');
    setCustomIconDataUrl('');
    setStatusMessage(
      lang === 'ur'
        ? `ماڈیول "${cleanEn}" کامیابی سے بنا دیا گیا ہے!`
        : `Module "${cleanEn}" created successfully!`
    );
  };

  const handleMoveModuleSubmit = () => {
    if (!moveSourceId || !moveTargetLocation || moveSourceId === moveTargetLocation) {
      return;
    }
    const sourceMod = allModules.find((m) => m.id === moveSourceId);
    const updated = saveModuleMove(customization, moveSourceId, moveTargetLocation);
    onUpdated(updated);
    const targetName = getLocationLabel(moveTargetLocation, allModules, lang);
    setStatusMessage(
      lang === 'ur'
        ? `"${sourceMod?.en || moveSourceId}" کو ${targetName} میں منتقل کر دیا گیا ہے!`
        : `Moved "${sourceMod?.en || moveSourceId}" to ${targetName}!`
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight">
                {lang === 'ur'
                  ? 'ماڈیول مینیجر (بنائیں، منتقل کریں، حذف کریں)'
                  : 'Module Manager (Create • Move • Delete)'}
              </h3>
              <p className="text-[11px] text-slate-300 font-semibold">
                Create new modules, move modules into other modules, or delete/restore
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="gps-btn-icon bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Mode Selector Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-2 bg-slate-100 border-b border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('create');
              setStatusMessage('');
            }}
            className={`gps-btn gps-btn-sm ${
              activeTab === 'create'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-transparent text-slate-700 hover:bg-white'
            }`}
          >
            <PlusCircle size={15} />
            <span className="truncate">{lang === 'ur' ? 'نیا ماڈیول' : 'Create Module'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('move');
              setStatusMessage('');
            }}
            className={`gps-btn gps-btn-sm ${
              activeTab === 'move'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-transparent text-slate-700 hover:bg-white'
            }`}
          >
            <FolderInput size={15} />
            <span className="truncate">{lang === 'ur' ? 'منتقل کریں' : 'Move Module'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('delete');
              setStatusMessage('');
            }}
            className={`gps-btn gps-btn-sm ${
              activeTab === 'delete'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-transparent text-slate-700 hover:bg-white'
            }`}
          >
            <Trash2 size={15} />
            <span className="truncate">{lang === 'ur' ? 'حذف / بحال' : 'Delete Module'}</span>
          </button>
        </div>

        {/* Status Toast Banner */}
        {statusMessage && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <Check size={14} className="text-emerald-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="text-[10px] font-black underline"
            >
              OK
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* ================= TAB 1: CREATE MODULE ================= */}
          {activeTab === 'create' && (
            <form onSubmit={handleCreateModuleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Module Name (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newEnName}
                    onChange={(e) => setNewEnName(e.target.value)}
                    placeholder="e.g. Sports & ECA, Library"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Module Name (Urdu / اردو نام)
                  </label>
                  <input
                    type="text"
                    value={newUrName}
                    onChange={(e) => setNewUrName(e.target.value)}
                    placeholder="مثلاً کھیل، لائبریری ریکارڈ"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Short Description / Subtitle
                </label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="e.g. Registers, Documents, Photos & Printable Records"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Where to Create / Place This Module
                </label>
                <select
                  value={newParentLoc}
                  onChange={(e) => setNewParentLoc(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {parentContainerOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Color Presets */}
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1.5">
                  Card Color Theme
                </label>
                <div className="grid grid-cols-5 gap-1.5 mb-2">
                  {COLOR_GRADIENT_PRESETS.map((preset) => {
                    const isSelected =
                      newGradFrom.toLowerCase() === preset.from.toLowerCase();
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setNewGradFrom(preset.from);
                          setNewGradTo(preset.to);
                        }}
                        style={{
                          background: `linear-gradient(135deg, ${preset.from} 0%, ${preset.to} 100%)`,
                        }}
                        className={`h-8 rounded-xl text-[9px] font-black text-white flex items-center justify-center shadow-2xs transition-transform ${
                          isSelected ? 'ring-2 ring-slate-950 scale-105' : 'opacity-90'
                        }`}
                      >
                        {isSelected ? <Check size={13} /> : preset.label.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
                    <input
                      type="color"
                      value={newGradFrom}
                      onChange={(e) => setNewGradFrom(e.target.value)}
                      className="w-7 h-7 rounded-lg cursor-pointer border-0"
                    />
                    <span className="text-[11px] font-bold text-slate-700">
                      Start: {newGradFrom}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-xl border border-slate-200">
                    <input
                      type="color"
                      value={newGradTo}
                      onChange={(e) => setNewGradTo(e.target.value)}
                      className="w-7 h-7 rounded-lg cursor-pointer border-0"
                    />
                    <span className="text-[11px] font-bold text-slate-700">
                      End: {newGradTo}
                    </span>
                  </div>
                </div>
              </div>

              {/* Icon Picker & Custom Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-black text-slate-700">
                    Select Module Icon
                  </label>
                  <input
                    ref={iconInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleIconFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => iconInputRef.current?.click()}
                    className="gps-btn gps-btn-sm bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
                  >
                    <Upload size={14} />
                    <span>Upload Custom Icon</span>
                  </button>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-28 overflow-y-auto p-1.5 bg-slate-50 rounded-2xl border border-slate-200">
                  {BUILT_IN_ICON_LIBRARY.slice(0, 16).map((item) => {
                    const IconComp = item.Icon;
                    const active = !customIconDataUrl && newIconKey === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCustomIconDataUrl('');
                          setNewIconKey(item.id);
                        }}
                        title={item.label}
                        className={`h-9 rounded-xl flex items-center justify-center transition-all ${
                          active
                            ? 'bg-slate-900 text-white shadow-xs scale-105'
                            : 'bg-white text-slate-800 hover:bg-slate-200/70 border border-slate-200/80'
                        }`}
                      >
                        <IconComp size={18} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="gps-btn gps-btn-lg gps-btn-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md"
              >
                <PlusCircle size={16} />
                <span>
                  {lang === 'ur'
                    ? 'نیا ماڈیول محفوظ کریں (Create Module Now)'
                    : 'CREATE MODULE NOW'}
                </span>
              </button>
            </form>
          )}

          {/* ================= TAB 2: MOVE MODULE IN ANOTHER MODULE ================= */}
          {activeTab === 'move' && (
            <div className="space-y-4">
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    1. Select Module to Move
                  </label>
                  <select
                    value={moveSourceId}
                    onChange={(e) => setMoveSourceId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {activeModules
                      .filter((m) => m.id !== 'other' && !PERMANENT_LOCKED_FROM_MOVE.has(m.id))
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.en} ({m.ur}) — Currently in:{' '}
                          {getLocationLabel(m.currentLocation, allModules, 'en')}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex justify-center">
                  <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
                    <ArrowRight size={16} className="rotate-90" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    2. Select Destination (Home Screen, Others, or Inside Another Module)
                  </label>
                  <select
                    value={moveTargetLocation}
                    onChange={(e) => setMoveTargetLocation(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {parentContainerOptions
                      .filter((opt) => opt.id !== moveSourceId)
                      .map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleMoveModuleSubmit}
                  className="gps-btn gps-btn-lg gps-btn-full bg-slate-900 hover:bg-slate-800 text-white shadow-md"
                >
                  <FolderInput size={16} className="text-amber-400" />
                  <span>
                    {lang === 'ur'
                      ? 'ماڈیول کو منتخب جگہ منتقل کریں (Move Module Now)'
                      : 'MOVE MODULE TO SELECTED DESTINATION'}
                  </span>
                </button>
              </div>

              {/* Quick Overview of All Modules & Their Current Locations */}
              <div className="space-y-2">
                <h4 className="text-xs font-black text-slate-800">
                  {lang === 'ur'
                    ? 'تمام ماڈیولز کی موجودہ جگہ (Quick Move List)'
                    : 'All Modules & Current Locations (Quick Move)'}
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {activeModules
                    .filter((m) => m.id !== 'other' && !PERMANENT_LOCKED_FROM_MOVE.has(m.id))
                    .map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {m.en}{' '}
                            <span
                              dir="rtl"
                              lang="ur"
                              className="font-urdu text-slate-600 font-semibold"
                              style={{
                                fontFamily:
                                  "var(--app-font-urdu, 'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Noto Sans Arabic', serif)",
                              }}
                            >
                              ({m.ur})
                            </span>
                          </div>
                          <div className="text-[10px] font-bold text-emerald-700 truncate">
                            Location: {getLocationLabel(m.currentLocation, allModules, lang)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {m.currentLocation !== 'home' && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = saveModuleMove(customization, m.id, 'home');
                                onUpdated(next);
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black"
                            >
                              To Home
                            </button>
                          )}
                          {m.currentLocation !== 'other' && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = saveModuleMove(customization, m.id, 'other');
                                onUpdated(next);
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-black"
                            >
                              To Others
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 3: DELETE / RESTORE MODULE ================= */}
          {activeTab === 'delete' && (
            <div className="space-y-4">
              {deletedModules.length > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 space-y-2">
                  <h4 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    <RotateCcw size={14} />
                    <span>
                      {lang === 'ur'
                        ? `حذف شدہ ماڈیولز (${deletedModules.length}) — بحال کریں`
                        : `Deleted Modules (${deletedModules.length}) — Click to Restore`}
                    </span>
                  </h4>
                  <div className="space-y-1.5">
                    {deletedModules.map((dm) => (
                      <div
                        key={dm.id}
                        className="p-2 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {dm.en} ({dm.ur})
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {getLocationLabel(dm.currentLocation, allModules, lang)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const next = restoreModuleDeletion(customization, dm.id);
                              onUpdated(next);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black flex items-center gap-1"
                          >
                            <RotateCcw size={11} />
                            <span>Restore</span>
                          </button>
                          {dm.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = saveModuleDeletion(customization, dm.id, true);
                                onUpdated(next);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-black"
                            >
                              Remove Forever
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-black text-slate-800">
                  {lang === 'ur'
                    ? 'فعال ماڈیولز — حذف کرنے کے لیے منتخب کریں'
                    : 'Active Modules — Click Delete to Remove'}
                </h4>
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {activeModules
                    .filter((m) => !PERMANENT_NON_DELETABLE_MODULES.has(m.id))
                    .map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 truncate">
                            {m.en}{' '}
                            <span
                              dir="rtl"
                              lang="ur"
                              className="font-urdu text-slate-600 font-semibold"
                              style={{
                                fontFamily:
                                  "var(--app-font-urdu, 'Jameel Noori Nastaleeq', 'Noto Nastaliq Urdu', 'Noto Sans Arabic', serif)",
                              }}
                            >
                              ({m.ur})
                            </span>
                            {m.isCustom && (
                              <span className="ml-1.5 text-[9px] font-black text-emerald-700">
                                · Custom
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            In: {getLocationLabel(m.currentLocation, allModules, lang)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const next = saveModuleDeletion(customization, m.id, false);
                            onUpdated(next);
                            setStatusMessage(
                              `Deleted "${m.en}". You can restore it anytime from Deleted Modules above.`
                            );
                          }}
                          className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white shrink-0"
                        >
                          <Trash2 size={14} />
                          <span>{lang === 'ur' ? 'حذف کریں' : 'Delete'}</span>
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
