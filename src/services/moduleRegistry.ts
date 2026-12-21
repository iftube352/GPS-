/**
 * Dynamic Registry of ALL Existing Application Modules & Submodules
 * Automatically reflects every actual screen in src/App.tsx plus any user-created custom modules.
 */

import { ActiveScreen, AppCustomizationSettings } from '../types';
import { StorageService } from './storage';

export type ModuleCategoryTag =
  | 'Dashboard'
  | 'Students & Academic'
  | 'Staff & Admin'
  | 'Finance & PTC'
  | 'Media & Library'
  | 'Other Submodules'
  | 'System & Tools'
  | 'Custom Modules';

export interface AppModuleDescriptor {
  id: ActiveScreen;
  en: string;
  ur: string;
  description: string;
  category: ModuleCategoryTag;
  parentId?: ActiveScreen;
  submoduleIds?: ActiveScreen[];
  isCustom?: boolean;
}

export const CORE_APP_MODULES: AppModuleDescriptor[] = [
  {
    id: 'home',
    en: 'Home Dashboard',
    ur: 'ہوم ڈیش بورڈ',
    description: 'Main application home screen and module cards',
    category: 'Dashboard',
  },
  {
    id: 'admission',
    en: 'Students Records',
    ur: 'طلبہ ریکارڈ',
    description: 'New Admission, Students Record, Monthly New Admission, Daily Enrollment & Uploading',
    category: 'Students & Academic',
    submoduleIds: [
      'admission_new_admission',
      'admission_students_record',
      'admission_monthly_new',
      'admission_daily_enrollment',
      'admission_uploading',
    ],
  },
  {
    id: 'admission_new_admission',
    en: 'New Admission',
    ur: 'نیا داخلہ',
    description: '18-field official student admission form & QR profile creation',
    category: 'Students & Academic',
    parentId: 'admission',
  },
  {
    id: 'admission_students_record',
    en: 'Students Record',
    ur: 'طلبہ ریکارڈ',
    description: 'Student admission register, QR profiles & ID cards',
    category: 'Students & Academic',
    parentId: 'admission',
  },
  {
    id: 'admission_monthly_new',
    en: 'Monthly New Admission',
    ur: 'ماہانہ نیا داخلہ',
    description: 'Editable class-wise monthly admission sheet & A4 export',
    category: 'Students & Academic',
    parentId: 'admission',
  },
  {
    id: 'admission_daily_enrollment',
    en: 'Daily Enrollment',
    ur: 'روزانہ اندراج',
    description: 'Daily enrollment entry (F/G/P/D), date, gender & class',
    category: 'Students & Academic',
    parentId: 'admission',
  },
  {
    id: 'admission_uploading',
    en: 'Uploading',
    ur: 'اپلوڈنگ',
    description: 'Sample Excel/CSV download to Phone Storage & bulk student upload',
    category: 'Students & Academic',
    parentId: 'admission',
  },
  {
    id: 'admission_camera',
    en: 'Camera',
    ur: 'کیمرہ',
    description: 'Full-screen Samsung-style Photo, Video, Auto Scan & Auto-Focus QR/Barcode camera',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'classes',
    en: 'Classes',
    ur: 'کلاسز',
    description: 'Class, Certificate Issue, Struck Off, Lesson Plans & Student Diary',
    category: 'Students & Academic',
    submoduleIds: [
      'class_module_main',
      'other_certificate',
      'other_struck_off',
      'other_lesson_plans',
      'other_daily_diary',
    ],
  },
  {
    id: 'class_module_main',
    en: 'Class',
    ur: 'کلاس',
    description: 'KG/Kachi to Class 5 student records, photos & reports',
    category: 'Students & Academic',
    parentId: 'classes',
  },
  {
    id: 'teacher_attendance',
    en: 'Teacher Attendance',
    ur: 'اساتذہ حاضری',
    description: 'Daily teacher & staff attendance register & reports',
    category: 'Students & Academic',
    parentId: 'other_attendance',
  },
  {
    id: 'student_attendance',
    en: 'Students Attendance',
    ur: 'طلباء حاضری',
    description: 'Daily student roll call & monthly register (P/A/L)',
    category: 'Students & Academic',
    parentId: 'other_attendance',
  },
  {
    id: 'qr_attendance',
    en: 'QR Attendance',
    ur: 'کیو آر حاضری',
    description: 'Student ID QR scanning & instant attendance capture',
    category: 'Students & Academic',
    parentId: 'other_attendance',
  },
  {
    id: 'board_attendance',
    en: 'Board Attendance',
    ur: 'بورڈ حاضری',
    description: 'Urdu daily attendance white board (Auto & Manual Edit)',
    category: 'Students & Academic',
    parentId: 'other_attendance',
  },
  {
    id: 'other_attendance',
    en: 'Daily Attendance',
    ur: 'روزانہ حاضری',
    description: 'Teacher, Students, QR & Board Attendance',
    category: 'Students & Academic',
    submoduleIds: ['teacher_attendance', 'student_attendance', 'qr_attendance', 'board_attendance'],
  },
  {
    id: 'other_qr_scanner',
    en: 'QR Attendance Scanner',
    ur: 'کیو آر حاضری سکینر',
    description: 'Student ID QR scanning & attendance capture',
    category: 'Students & Academic',
    parentId: 'other_attendance',
  },
  {
    id: 'staff',
    en: 'Staff Data',
    ur: 'اسٹاف ڈیٹا',
    description: 'Teacher profiles, documents, HIRS CV & certificates',
    category: 'Staff & Admin',
  },
  {
    id: 'office_data_hub',
    en: 'Office Data',
    ur: 'آفس ڈیٹا',
    description: 'SSR, PTC Funds and Office Data',
    category: 'Staff & Admin',
    submoduleIds: ['ssr', 'ptc_fund', 'other_office_data'],
  },
  {
    id: 'ptc_fund',
    en: 'PTC Funds',
    ur: 'پی ٹی سی فنڈز',
    description: 'Master fund allocation, distributions, ledger & recycle bin',
    category: 'Finance & PTC',
    parentId: 'office_data_hub',
  },
  {
    id: 'gallery',
    en: 'Gallery',
    ur: 'گیلری',
    description: 'Images, Stickers & Files, Videos, Camera, Display Theme & Dashboard',
    category: 'Media & Library',
    submoduleIds: ['gallery_images', 'gallery_stickers', 'videos', 'admission_camera', 'other_display_theme', 'other_dashboard_wallpaper'],
  },
  {
    id: 'gallery_images',
    en: 'Images',
    ur: 'تصاویر',
    description: 'School photo albums and event media',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'gallery_stickers',
    en: 'Stickers & Files',
    ur: 'اسٹیکرز اور فائلیں',
    description: 'Custom colored folders for PNG, JPG, GIF stickers, borders, signatures & files',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'videos',
    en: 'Videos',
    ur: 'ویڈیوز',
    description: 'Classroom, activity & educational videos',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'books',
    en: 'Books & Guides',
    ur: 'کتابیں اور گائیڈز',
    description: 'Textbooks, teacher guides & book demand library',
    category: 'Media & Library',
    submoduleIds: ['guides', 'other_books_demand'],
  },
  {
    id: 'guides',
    en: 'Teacher Guides',
    ur: 'ٹیچر گائیڈز',
    description: 'Curriculum guides & teacher reference manuals',
    category: 'Media & Library',
    parentId: 'books',
  },
  {
    id: 'other_books_demand',
    en: 'Book Demand',
    ur: 'کتابوں کی ڈیمانڈ',
    description: 'Class-wise textbook demand & stock register',
    category: 'Media & Library',
    parentId: 'books',
  },
  {
    id: 'ssr',
    en: 'SSR',
    ur: 'سکول سیلف رپورٹنگ',
    description: '16-page editable school self-reporting register',
    category: 'Staff & Admin',
    parentId: 'office_data_hub',
  },
  {
    id: 'other_ai',
    en: 'AI Teaching Suite',
    ur: 'مصنوعی ذہانت (AI)',
    description: 'Worksheet, lesson plan & quiz generator',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_office_data',
    en: 'Office Data and Other',
    ur: 'آفس ریکارڈ اور آرڈرز',
    description: 'Official notifications, orders & performas',
    category: 'Staff & Admin',
    parentId: 'office_data_hub',
  },
  {
    id: 'other_certificate',
    en: 'Certificate Issue',
    ur: 'سرٹیفکیٹ اجراء',
    description: 'Official School Leaving Certificate (SLC) generator',
    category: 'Students & Academic',
    parentId: 'classes',
  },
  {
    id: 'other_struck_off',
    en: 'Struck Off',
    ur: 'خارج شدہ طلباء',
    description: 'Struck-off & re-admission student register',
    category: 'Students & Academic',
    parentId: 'classes',
  },
  {
    id: 'exam_hub',
    en: 'Exam',
    ur: 'امتحانات',
    description: '1st Semester Exam, 2nd Semester Exam, Time Table, Report Card, Award List & Exam Timetable',
    category: 'Students & Academic',
    submoduleIds: [
      'other_exam_1',
      'other_exam_2',
      'other_timetable',
      'other_results',
      'other_award_list',
      'other_exam_timetable',
    ],
  },
  {
    id: 'other_timetable',
    en: 'Time Table',
    ur: 'ٹائم ٹیبل',
    description: 'Weekly periods, classes & teacher schedule',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_results',
    en: 'Report Card',
    ur: 'رپورٹ کارڈ',
    description: '1st & 2nd term report cards and merit lists',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_award_list',
    en: 'Award List',
    ur: 'ایوارڈ لسٹ',
    description: 'Class-wise marks award list, pass/fail, positions & PDF/JPG',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_exam_timetable',
    en: 'Exam Timetable',
    ur: 'امتحانی ٹائم ٹیبل',
    description: '8x10 examination date sheet with per-class books & exports',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_exam_1',
    en: '1st Semester Exam',
    ur: 'فرسٹ سمسٹر امتحانات',
    description: '1st semester examination papers & schedules',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_exam_2',
    en: '2nd Semester Exam',
    ur: 'سیکنڈ سمسٹر امتحانات',
    description: '2nd semester examination papers & schedules',
    category: 'Students & Academic',
    parentId: 'exam_hub',
  },
  {
    id: 'other_lesson_plans',
    en: 'Lesson Plans',
    ur: 'اسباق کی منصوبہ بندی',
    description: 'DCTE teacher lesson planning records',
    category: 'Students & Academic',
    parentId: 'classes',
  },
  {
    id: 'other_daily_diary',
    en: 'Student Diary',
    ur: 'طلبہ کی روزمرہ ڈائری',
    description: 'Daily classwork, homework & parent notices',
    category: 'Students & Academic',
    parentId: 'classes',
  },
  {
    id: 'other_backup',
    en: 'Backup & Restore',
    ur: 'بیک اپ اور بحالی',
    description: 'Unified backup archive, export & database restore',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_list_grid',
    en: 'List Grid',
    ur: 'لسٹ اور گرڈ',
    description: 'Manage List and Grid display layout preferences',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_display_theme',
    en: 'Display Theme',
    ur: 'ڈسپلے تھیم',
    description: 'Home Screen Background, Card Designs (6 Finishes), Dashboard Module & Theme Studio',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'other_dashboard_wallpaper',
    en: 'Dashboard',
    ur: 'ڈیش بورڈ',
    description: 'Dashboard Designs (11 Templates), Card Filters & Independent Dashboard Background',
    category: 'Media & Library',
    parentId: 'gallery',
  },
  {
    id: 'other_font',
    en: 'Font',
    ur: 'فونٹ',
    description: 'Unified Font Manager for Urdu, English, Pashto & Arabic',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_export',
    en: 'Export',
    ur: 'ایکسپورٹ',
    description: 'Export school database, backups, files & printable documents',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_create',
    en: 'Create',
    ur: 'نیا ماڈیول بنائیں',
    description: 'Create new custom modules and workspace cards',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_move',
    en: 'Move',
    ur: 'منتقل کریں',
    description: 'Move and reorganize modules across Home and containers',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other_delete',
    en: 'Delete',
    ur: 'حذف اور بحال کریں',
    description: 'Recoverable module deletion and restoration manager',
    category: 'Other Submodules',
    parentId: 'other',
  },
  {
    id: 'other',
    en: 'Other Module Dashboard',
    ur: 'دیگر ماڈیولز',
    description: 'Independent Cardbox system modules',
    category: 'Other Submodules',
    submoduleIds: [
      'other_list_grid',
      'other_font',
      'other_export',
      'other_create',
      'other_move',
      'other_delete',
    ],
  },
  {
    id: 'font_manager',
    en: 'Font Manager',
    ur: 'فونٹ مینیجر',
    description: 'My Fonts library, global & module typography studio',
    category: 'System & Tools',
    parentId: 'other',
  },
  {
    id: 'search',
    en: 'Global Search',
    ur: 'گلوبل سرچ',
    description: 'Cross-module search for students, staff & records',
    category: 'System & Tools',
  },
  {
    id: 'notifications',
    en: 'Notifications',
    ur: 'اطلاعات',
    description: 'School alerts, notices & WhatsApp notifications',
    category: 'System & Tools',
  },
  {
    id: 'profile',
    en: 'Profile & Settings',
    ur: 'پروفائل اور ترتیبات',
    description: 'School profile, WhatsApp alerts, themes & settings',
    category: 'System & Tools',
  },
  {
    id: 'contact',
    en: 'Contact',
    ur: 'رابطہ',
    description: 'Official school contact details, phone, email & social links',
    category: 'System & Tools',
  },
  {
    id: 'about',
    en: 'About',
    ur: 'تعارف',
    description: 'Complete EMIS school census, history & institutional profile',
    category: 'System & Tools',
  },
];

export function getAllDiscoveredAppModules(
  customization?: AppCustomizationSettings
): AppModuleDescriptor[] {
  const custom = customization || StorageService.getCustomization();
  const baseMap = new Map<string, AppModuleDescriptor>();

  for (const mod of CORE_APP_MODULES) {
    baseMap.set(mod.id, {
      ...mod,
      submoduleIds: mod.submoduleIds ? [...mod.submoduleIds] : undefined,
    });
  }

  // Append any user-created custom modules and wire them to parent modules if nested
  const customMods = custom.customModules || [];
  for (const cm of customMods) {
    const parentId =
      cm.parentLocation && cm.parentLocation !== 'home'
        ? (cm.parentLocation as ActiveScreen)
        : undefined;
    baseMap.set(cm.id, {
      id: cm.id,
      en: cm.en || cm.id,
      ur: cm.ur || cm.en || cm.id,
      description: cm.desc || 'User-created custom module',
      category: 'Custom Modules',
      parentId,
      isCustom: true,
    });
    if (parentId && baseMap.has(parentId)) {
      const parent = baseMap.get(parentId)!;
      const children = new Set<ActiveScreen>(parent.submoduleIds || []);
      children.add(cm.id);
      parent.submoduleIds = Array.from(children);
    }
  }

  // Also reflect any moduleLocationMap overrides so parent->submodule inheritance stays accurate
  const locMap = custom.moduleLocationMap || {};
  for (const [modId, targetLoc] of Object.entries(locMap)) {
    if (targetLoc && targetLoc !== 'home' && baseMap.has(targetLoc) && baseMap.has(modId)) {
      const parent = baseMap.get(targetLoc)!;
      if (parent.id !== modId) {
        const children = new Set<ActiveScreen>(parent.submoduleIds || []);
        children.add(modId as ActiveScreen);
        parent.submoduleIds = Array.from(children);
      }
    }
  }

  return Array.from(baseMap.values());
}

export function getSubmoduleIdsForModule(
  moduleId: string,
  customization?: AppCustomizationSettings
): ActiveScreen[] {
  const all = getAllDiscoveredAppModules(customization);
  const target = all.find((m) => m.id === moduleId);
  if (!target) return [];
  const direct = new Set<ActiveScreen>(target.submoduleIds || []);
  for (const m of all) {
    if (m.parentId === moduleId) {
      direct.add(m.id);
    }
  }
  direct.delete(moduleId as ActiveScreen);
  return Array.from(direct);
}
