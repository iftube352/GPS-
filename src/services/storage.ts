import {
  SchoolClass,
  Book,
  OldBookStockItem,
  KpOfficialSubjectRecord,
  VideoItem,
  Student,
  AttendanceRecord,
  ExamResult,
  LessonPlan,
  TimetableSlot,
  TimetableGridRow,
  DayOfWeekName,
  SchoolSettings,
  StaffMember,
  GalleryItem,
  PtcFundType,
  PtcTransaction,
  PtcBankDetails,
  PtcMember,
  PtcCouncilInfo,
  OfficeDocument,
  BooksDemandItem,
  KPTextbookSubject,
  BasicFacilities,
  DailyEnrolmentEntry,
  MonthlyEnrolmentRow,
  ClassEnrolmentBreakdown,
  MonthlyNewAdmissionClassRow,
  MonthlyNewAdmissionClassBlock,
  MonthlyNewAdmissionSheet,
  DailyEnrollmentFormMeta,
  DailyEnrollmentRecord,
  CertificateIssueRecord,
  StruckOffRecord,
  SemesterExamPaper,
  AppCustomizationSettings,
  HomeBottomButtonId,
  HomeBottomButtonConfig,
  AppNotificationItem,
  StudentDailyDiaryItem,
  TeacherAttendanceRecord,
  TeacherAttendanceStatus,
  TeacherAttendanceAuditEntry,
  TeacherAttendanceMethod,
  HirsCvData,
  SchoolAboutData,
  OfficialSignaturesAndStamp,
  WhatsAppSettings,
  PtcCategorizedFundData,
  StudentMonthlyAttendanceStats,
  PtcGrantRatesConfig,
  PtcGrantAllocationRecord,
  PtcGrantCalculationSummary,
  PtcGrantAllocationLineItem,
  StudentAdmissionHistoryEntry,
  SavedAwardListSnapshot,
  StudentLifecycleStats,
} from '../types';
import { CLASS_SUBJECT_MAPPING, OFFICIAL_SIX_CLASSES, getClassMetaByIdOrName, getSubjectsForClass } from '../utils/classColors';
import { runBooksGuidesPrompt05Migration } from './booksGuidesMigration';
import {
  buildStudentQrPayload,
  extractQrLookupCandidates,
  isStudentUnderAge,
  normalizeEnrolmentType,
} from '../utils/studentAgeAndFormat';
import { compressCustomizationImages } from '../utils/androidPhotoPicker';
import { DISTINCT_HOME_CARD_THEMES, HomeCardThemeManager } from './homeCardThemeManager';
import { DateFormatter } from '../utils/dateFormatter';

const STORAGE_KEYS = {
  CLASSES: 'gps_chambai_classes',
  BOOKS: 'gps_chambai_books',
  OLD_BOOKS: 'gps_chambai_old_books',
  KP_SUBJECTS: 'gps_chambai_kp_subjects',
  VIDEOS: 'gps_chambai_videos',
  STUDENTS: 'gps_chambai_students',
  ATTENDANCE: 'gps_chambai_attendance',
  RESULTS: 'gps_chambai_results',
  DAILY_DIARIES: 'gps_chambai_daily_diaries',
  LESSON_PLANS: 'gps_chambai_lesson_plans',
  TIMETABLE: 'gps_chambai_timetable',
  TIMETABLE_GRID: 'gps_chambai_timetable_grid',
  SETTINGS: 'gps_chambai_settings',
  LANGUAGE: 'gps_chambai_language',
  STAFF: 'gps_chambai_staff',
  GALLERY: 'gps_chambai_gallery',
  PTC_INFO: 'gps_chambai_ptc_info',
  PTC_MEMBERS: 'gps_chambai_ptc_members',
  PTC_TRANSACTIONS: 'gps_chambai_ptc_transactions',
  OFFICE_DOCS: 'gps_chambai_office_docs',
  BOOKS_DEMAND: 'gps_chambai_books_demand',
  BASIC_FACILITIES: 'gps_chambai_basic_facilities',
  DAILY_ENROLMENT: 'gps_chambai_daily_enrolment',
  MONTHLY_ENROLMENT: 'gps_chambai_monthly_enrolment',
  CLASS_ENROLMENT: 'gps_chambai_class_enrolment',
  MONTHLY_NEW_ADMISSION_SHEETS: 'gps_chambai_monthly_new_admission_sheets',
  DAILY_ENROLLMENT_RECORDS: 'gps_chambai_daily_enrollment_records',
  DAILY_ENROLLMENT_META: 'gps_chambai_daily_enrollment_meta',
  CERTIFICATES: 'gps_chambai_certificates',
  STRUCK_OFF: 'gps_chambai_struck_off',
  EXAM_PAPERS: 'gps_chambai_exam_papers',
  CUSTOMIZATION: 'gps_chambai_customization',
  NOTIFICATIONS: 'gps_chambai_notifications',
  TEACHER_ATTENDANCE: 'gps_chambai_teacher_attendance',
  TEACHER_ATTENDANCE_AUDIT: 'gps_chambai_teacher_attendance_audit',
  OFFICIAL_TEACHERS: 'gps_chambai_official_teachers',
  HIRS_CV: 'gps_chambai_hirs_cv',
  SCHOOL_ABOUT: 'gps_chambai_school_about',
  SIGNATURES_STAMP: 'gps_chambai_signatures_stamp',
  WHATSAPP_SETTINGS: 'gps_chambai_whatsapp_settings',
  PTC_CATEGORIZED_FUND: 'gps_chambai_ptc_categorized_fund',
  PTC_GRANT_RATES: 'gps_chambai_ptc_grant_rates',
  PTC_GRANT_ALLOCATIONS: 'gps_chambai_ptc_grant_allocations',
  ATTENDANCE_MONTHLY_STATS: 'gps_chambai_attendance_monthly_stats',
  USED_ADMISSION_NUMBERS: 'gps_chambai_used_admission_numbers',
  STUDENTS_BACKUP_P08: 'gps_chambai_students_backup_p08',
  AWARD_LIST_SNAPSHOTS: 'gps_chambai_award_list_snapshots',
};

export const DEFAULT_PTC_GRANT_RATES: PtcGrantRatesConfig = {
  consumablePerClass: 13000,
  prettyRepairPerClass: 16000,
  capitationPerStudent: 300,
};

export function isChowkidarStaff(member: Pick<StaffMember, 'designation' | 'staffCategory'> | null | undefined): boolean {
  if (!member) return false;
  const des = String(member.designation || '').toLowerCase();
  const cat = String(member.staffCategory || '').toLowerCase();
  return (
    cat === 'chowkidar' ||
    des.includes('chowkidar') ||
    des.includes('chokidar') ||
    des.includes('security guard') ||
    des.includes('watchman')
  );
}

export function isActiveEnrolledStudent(student: Pick<Student, 'status' | 'isArchived'> | null | undefined): boolean {
  if (!student) return false;
  if (student.isArchived) return false;
  const st = String(student.status || 'Active').toLowerCase().trim();
  if (!st || st === 'active' || st === 'enrolled' || st === 'present') return true;
  if (
    st.includes('archiv') ||
    st.includes('struck') ||
    st.includes('certificate') ||
    st.includes('transfer') ||
    st.includes('withdraw') ||
    st.includes('left') ||
    st.includes('inactive')
  ) {
    return false;
  }
  return true;
}

function safeDispatchEvent(name: string): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event(name));
    }
  } catch {
    // ignore in non-DOM test environments
  }
}

export const DEFAULT_SETTINGS: SchoolSettings = {
  schoolNameEn: 'Govt. Primary School Chambai Kohat',
  schoolNameUr: 'گورنمنٹ پرائمری سکول چمبئی کوہاٹ',
  subtitleEn: 'Elementary & Secondary Education Department, KP',
  subtitleUr: 'محکمہ ابتدائی و ثانوی تعلیم، خیبر پختونخوا',
  district: 'Kohat',
  province: 'Khyber Pakhtunkhwa',
  passingPercentage: 40,
  academicYear: '2026-2027',
  contactPhone: '+92 922 510000',
  headmasterName: 'Muhammad Ismail (Headmaster)',
};

export const DEFAULT_CUSTOMIZATION: AppCustomizationSettings = {
  appName: 'GPS Chambai',
  appSubtitle: 'Govt. Primary School Chambai Kohat · EMIS: 16454',
  schoolLogoUrl: '/assets/aistudio/20260903_200547_79893d25.png',
  teacherProfilePhotoUrl: '/assets/aistudio/Microsoft_Profile_78e13ce1.png',
  headerBgColor: '#065f46',
  headerCompact: true,
  homeWallpaperUrl: '',
  homeBgColor: '#F4F5F8',
  appWallpaperUrl: '',
  appBgColor: '#f1f5f9',
  cardBorderRadius: 16,
  cardSize: 'compact',
  cardSpacing: 12,
  homeViewMode: 'grid',
  iconSize: 22,
  themeMode: 'emerald',
  navBgColor: '#0f172a',
  navAutoHideEnabled: true,
  navAutoHideSeconds: 5,
  primaryAccentColor: '#059669',
  secondaryAccentColor: '#d97706',
  globalTextColor: '#0f172a',
  buttonBgColor: '#059669',
  cardBorderWidth: 1,
  cardShadow: 'md',
  dashboardColumns: 2,
  homeCardOrder: [
    'admission',
    'other_attendance',
    'staff',
    'classes',
    'other_ai',
    'gallery',
    'books',
    'exam_hub',
    'office_data_hub',
    'other',
  ],
  otherCardOrder: ['other_backup'],
  cardCustomNames: {},
  moduleLocationMap: {
    teacher_attendance: 'other_attendance',
    student_attendance: 'other_attendance',
    qr_attendance: 'other_attendance',
    board_attendance: 'other_attendance',
    admission_new_admission: 'admission',
    admission_students_record: 'admission',
    admission_monthly_new: 'admission',
    admission_daily_enrollment: 'admission',
    admission_uploading: 'admission',
    admission_camera: 'gallery',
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
  },
  cardGradientToColors: {
    admission: DISTINCT_HOME_CARD_THEMES.admission.gradientTo,
    admission_new_admission: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientTo,
    admission_students_record: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientTo,
    admission_monthly_new: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientTo,
    admission_daily_enrollment: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientTo,
    admission_uploading: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientTo,
    admission_camera: DISTINCT_HOME_CARD_THEMES.admission_camera.gradientTo,
    qr_scanner: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientTo,
    other_attendance: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientTo,
    teacher_attendance: DISTINCT_HOME_CARD_THEMES.teacher_attendance.gradientTo,
    student_attendance: DISTINCT_HOME_CARD_THEMES.student_attendance.gradientTo,
    qr_attendance: DISTINCT_HOME_CARD_THEMES.qr_attendance.gradientTo,
    staff: DISTINCT_HOME_CARD_THEMES.staff.gradientTo,
    ptc_fund: DISTINCT_HOME_CARD_THEMES.ptc_fund.gradientTo,
    books: DISTINCT_HOME_CARD_THEMES.books.gradientTo,
    gallery: DISTINCT_HOME_CARD_THEMES.gallery.gradientTo,
    gallery_images: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientTo,
    gallery_stickers: DISTINCT_HOME_CARD_THEMES.gallery_stickers.gradientTo,
    videos: DISTINCT_HOME_CARD_THEMES.videos.gradientTo,
    gallery_my_scan: DISTINCT_HOME_CARD_THEMES.gallery_my_scan.gradientTo,
    other_my_scan: DISTINCT_HOME_CARD_THEMES.other_my_scan.gradientTo,
    other_office_data: DISTINCT_HOME_CARD_THEMES.other_office_data.gradientTo,
    office_data_hub: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientTo,
    other_backup: DISTINCT_HOME_CARD_THEMES.other_backup.gradientTo,
    other_ai: DISTINCT_HOME_CARD_THEMES.other_ai.gradientTo,
    ssr: DISTINCT_HOME_CARD_THEMES.ssr.gradientTo,
    guides: '#0284C7',
    other: DISTINCT_HOME_CARD_THEMES.other.gradientTo,
    classes: DISTINCT_HOME_CARD_THEMES.classes.gradientTo,
    class_module_main: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientTo,
    exam_hub: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientTo,
    other_certificate: DISTINCT_HOME_CARD_THEMES.other_certificate.gradientTo,
    other_struck_off: DISTINCT_HOME_CARD_THEMES.other_struck_off.gradientTo,
    other_timetable: DISTINCT_HOME_CARD_THEMES.other_timetable.gradientTo,
    other_results: DISTINCT_HOME_CARD_THEMES.other_results.gradientTo,
    other_award_list: DISTINCT_HOME_CARD_THEMES.other_award_list.gradientTo,
    other_exam_timetable: DISTINCT_HOME_CARD_THEMES.other_exam_timetable.gradientTo,
    other_exam_1: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientTo,
    other_exam_2: DISTINCT_HOME_CARD_THEMES.other_exam_2.gradientTo,
    other_lesson_plans: DISTINCT_HOME_CARD_THEMES.other_lesson_plans.gradientTo,
    other_daily_diary: DISTINCT_HOME_CARD_THEMES.other_daily_diary.gradientTo,
    other_books_demand: '#C2410C',
    other_files: DISTINCT_HOME_CARD_THEMES.other_files.gradientTo,
    font_manager: DISTINCT_HOME_CARD_THEMES.font_manager.gradientTo,
  },
  cardBorderColors: {},
  cardTextColors: {},
  cardIconColors: {},
  cardBuiltInIcons: {},
  cardAdvancedConfigs: {},
  wallpaperConfig: {
    url: '',
    presetId: 'theme_default',
    bgColor: '',
    targetMode: 'home_screen',
    selectedCardKeys: [],
    blur: 0,
    brightness: 100,
    opacity: 100,
    fit: 'cover',
    overlayColor: '#0f172a',
    overlayOpacity: 20,
  },
  dashboardWallpaperUrl: '',
  dashboardWallpaperConfig: {
    url: '',
    presetId: 'theme_default',
    bgColor: '',
    designStyleId: 'design_01',
    homeCardDesign: 'original_solid',
    otherCardDesign: 'original_solid',
    applyBackgroundEverywhere: true,
    homeCards3dGlass: false,
    otherCards3dGlass: false,
    blur: 0,
    brightness: 100,
    opacity: 100,
    fit: 'cover',
    overlayColor: '#0f172a',
    overlayOpacity: 4,
    cardGlassOpacity: 36,
  },
  homeBottomButtonsOrder: ['storage', 'move_card', 'view_mode', 'customize'],
  homeBottomButtonsConfig: {
    storage: {
      id: 'storage',
      labelEn: 'GPS CHAMBAI STORAGE',
      labelUr: 'سٹوریج فولڈر',
      bgColor: '#F5B800',
      gradientTo: '#D98A00',
      useGradient: true,
      textColor: '#1E1400',
      iconName: 'FolderOpen',
      size: 'normal',
      borderRadius: 14,
      showLabel: true,
    },
    move_card: {
      id: 'move_card',
      labelEn: 'MOVE CARD',
      labelUr: 'کارڈ منتقل کریں',
      bgColor: '#15803D',
      gradientTo: '#116A33',
      useGradient: true,
      textColor: '#ffffff',
      iconName: 'Move',
      size: 'normal',
      borderRadius: 14,
      showLabel: true,
    },
    view_mode: {
      id: 'view_mode',
      labelEn: 'GRID / LIST VIEW',
      labelUr: 'گرڈ / لسٹ ویو',
      bgColor: '#2563EB',
      gradientTo: '#1D4ED8',
      useGradient: true,
      textColor: '#ffffff',
      iconName: 'LayoutGrid',
      size: 'normal',
      borderRadius: 14,
      showLabel: true,
    },
    customize: {
      id: 'customize',
      labelEn: 'CUSTOMIZE',
      labelUr: 'کسٹمائز کریں',
      bgColor: '#DC2626',
      gradientTo: '#B91C1C',
      useGradient: true,
      textColor: '#ffffff',
      iconName: 'Palette',
      size: 'normal',
      borderRadius: 14,
      showLabel: true,
    },
  },
  fileFormatIcons: {},
  fontPreferences: {},
  customThemes: [],
  cardColors: {
    admission: DISTINCT_HOME_CARD_THEMES.admission.gradientFrom,
    admission_new_admission: DISTINCT_HOME_CARD_THEMES.admission_new_admission.gradientFrom,
    admission_students_record: DISTINCT_HOME_CARD_THEMES.admission_students_record.gradientFrom,
    admission_monthly_new: DISTINCT_HOME_CARD_THEMES.admission_monthly_new.gradientFrom,
    admission_daily_enrollment: DISTINCT_HOME_CARD_THEMES.admission_daily_enrollment.gradientFrom,
    admission_uploading: DISTINCT_HOME_CARD_THEMES.admission_uploading.gradientFrom,
    admission_camera: DISTINCT_HOME_CARD_THEMES.admission_camera.gradientFrom,
    qr_scanner: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientFrom,
    other_attendance: DISTINCT_HOME_CARD_THEMES.other_attendance.gradientFrom,
    teacher_attendance: DISTINCT_HOME_CARD_THEMES.teacher_attendance.gradientFrom,
    student_attendance: DISTINCT_HOME_CARD_THEMES.student_attendance.gradientFrom,
    qr_attendance: DISTINCT_HOME_CARD_THEMES.qr_attendance.gradientFrom,
    staff: DISTINCT_HOME_CARD_THEMES.staff.gradientFrom,
    ptc_fund: DISTINCT_HOME_CARD_THEMES.ptc_fund.gradientFrom,
    books: DISTINCT_HOME_CARD_THEMES.books.gradientFrom,
    gallery: DISTINCT_HOME_CARD_THEMES.gallery.gradientFrom,
    gallery_images: DISTINCT_HOME_CARD_THEMES.gallery_images.gradientFrom,
    gallery_stickers: DISTINCT_HOME_CARD_THEMES.gallery_stickers.gradientFrom,
    videos: DISTINCT_HOME_CARD_THEMES.videos.gradientFrom,
    gallery_my_scan: DISTINCT_HOME_CARD_THEMES.gallery_my_scan.gradientFrom,
    other_my_scan: DISTINCT_HOME_CARD_THEMES.other_my_scan.gradientFrom,
    other_office_data: DISTINCT_HOME_CARD_THEMES.other_office_data.gradientFrom,
    office_data_hub: DISTINCT_HOME_CARD_THEMES.office_data_hub.gradientFrom,
    other_backup: DISTINCT_HOME_CARD_THEMES.other_backup.gradientFrom,
    other_ai: DISTINCT_HOME_CARD_THEMES.other_ai.gradientFrom,
    ssr: DISTINCT_HOME_CARD_THEMES.ssr.gradientFrom,
    guides: '#08B4F2',
    other: DISTINCT_HOME_CARD_THEMES.other.gradientFrom,
    classes: DISTINCT_HOME_CARD_THEMES.classes.gradientFrom,
    class_module_main: DISTINCT_HOME_CARD_THEMES.class_module_main.gradientFrom,
    exam_hub: DISTINCT_HOME_CARD_THEMES.exam_hub.gradientFrom,
    other_certificate: DISTINCT_HOME_CARD_THEMES.other_certificate.gradientFrom,
    other_struck_off: DISTINCT_HOME_CARD_THEMES.other_struck_off.gradientFrom,
    other_timetable: DISTINCT_HOME_CARD_THEMES.other_timetable.gradientFrom,
    other_results: DISTINCT_HOME_CARD_THEMES.other_results.gradientFrom,
    other_award_list: DISTINCT_HOME_CARD_THEMES.other_award_list.gradientFrom,
    other_exam_timetable: DISTINCT_HOME_CARD_THEMES.other_exam_timetable.gradientFrom,
    other_exam_1: DISTINCT_HOME_CARD_THEMES.other_exam_1.gradientFrom,
    other_exam_2: DISTINCT_HOME_CARD_THEMES.other_exam_2.gradientFrom,
    other_lesson_plans: DISTINCT_HOME_CARD_THEMES.other_lesson_plans.gradientFrom,
    other_daily_diary: DISTINCT_HOME_CARD_THEMES.other_daily_diary.gradientFrom,
    other_books_demand: '#EA580C',
    font_manager: DISTINCT_HOME_CARD_THEMES.font_manager.gradientFrom,
  },
  customIcons: {},
  aboutSocialLinks: {
    facebook: 'https://web.facebook.com/gpschambaikohat/',
    youtube: 'https://www.youtube.com/@GPSChambaiKohat',
    whatsapp: 'https://wa.me/923369053352',
    twitter: 'https://twitter.com/mirfan25389',
    website: 'https://iemis.kpese.gov.pk/ords/r/emis/human-resource-management-information-system-hrmis/login',
    email: 'm.irfan.25389@gmail.com',
  },
};

export const INITIAL_CLASSES: SchoolClass[] = [
  { id: 'c-kachi', name: 'KG / Kachi (ECE)', urduName: 'کچی (ابتدائی بچپن)', gradeLevel: 0, section: 'A', roomNumber: 'Room 1', hexColor: '#00B050', createdAt: '2026-01-10' },
  { id: 'c-1', name: 'Class 1', urduName: 'اول اعلی (جماعت اول)', gradeLevel: 1, section: 'A', roomNumber: 'Room 2', hexColor: '#00B0F0', createdAt: '2026-01-10' },
  { id: 'c-2', name: 'Class 2', urduName: 'جماعت دوئم', gradeLevel: 2, section: 'A', roomNumber: 'Room 3', hexColor: '#FFC000', createdAt: '2026-01-10' },
  { id: 'c-3', name: 'Class 3', urduName: 'جماعت سوئم', gradeLevel: 3, section: 'A', roomNumber: 'Room 4', hexColor: '#FF3399', createdAt: '2026-01-10' },
  { id: 'c-4', name: 'Class 4', urduName: 'جماعت چہارم', gradeLevel: 4, section: 'A', roomNumber: 'Room 5', hexColor: '#CC00CC', createdAt: '2026-01-10' },
  { id: 'c-5', name: 'Class 5', urduName: 'جماعت پنجم', gradeLevel: 5, section: 'A', roomNumber: 'Room 6', hexColor: '#FF0000', createdAt: '2026-01-10' },
];

export const INITIAL_BOOKS: Book[] = [
  {
    id: 'b-1',
    title: 'Urdu for Class 5 (اردو جماعت پنجم)',
    classId: 'c-5',
    subject: 'Urdu',
    description: 'National Curriculum Textbook published by Khyber Pakhtunkhwa Textbook Board Peshawar.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_Textbook_Urdu_Class_5.pdf',
    fileSize: '4.2 MB',
    dateAdded: '2026-02-15',
    type: 'book',
    bookCondition: 'New',
    quantity: 33,
  },
  {
    id: 'b-2',
    title: 'Mathematics Class 5 (ریاضی جماعت پنجم)',
    classId: 'c-5',
    subject: 'Mathematics',
    description: 'Numbers, fractions, geometry, and real-life mathematical reasoning for primary school learners.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_Textbook_Math_Class_5.pdf',
    fileSize: '5.8 MB',
    dateAdded: '2026-02-18',
    type: 'book',
    bookCondition: 'New',
    quantity: 33,
  },
  {
    id: 'b-3',
    title: 'General Science Class 4 (جنرل سائنس)',
    classId: 'c-4',
    subject: 'General Science',
    description: 'Living things, plants, environment, matter, and forces textbook in Urdu & English medium.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_Science_Class_4.pdf',
    fileSize: '6.1 MB',
    dateAdded: '2026-02-20',
    type: 'book',
    bookCondition: 'New',
    quantity: 34,
  },
  {
    id: 'b-4',
    title: 'English Class 3 (Easy English Reader)',
    classId: 'c-3',
    subject: 'English',
    description: 'Phonics, vocabulary, short dialogue reading, and fundamental primary sentence structures.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_English_Class_3.pdf',
    fileSize: '3.9 MB',
    dateAdded: '2026-02-22',
    type: 'book',
    bookCondition: 'New',
    quantity: 32,
  },
  {
    id: 'b-5',
    title: 'Islamiat Class 2 (اسلامیات جماعت دوم)',
    classId: 'c-2',
    subject: 'Islamiat',
    description: 'Basic Islamic beliefs, pillars, prayers, good morals, and respect for elders.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_Islamiat_Class_2.pdf',
    fileSize: '3.1 MB',
    dateAdded: '2026-02-25',
    type: 'book',
    bookCondition: 'New',
    quantity: 30,
  },
  {
    id: 'b-6',
    title: 'Pashto Class 1 (پشتو جماعت اول)',
    classId: 'c-1',
    subject: 'Pashto',
    description: 'Regional language alphabet, basic words, and reading exercises approved by KP Textbook Board.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_Pashto_Class_1.pdf',
    fileSize: '3.4 MB',
    dateAdded: '2026-02-26',
    type: 'book',
    bookCondition: 'New',
    quantity: 35,
  },
  {
    id: 'b-7',
    title: 'Kachi ECE English & Drawing Activity Book',
    classId: 'c-kachi',
    subject: 'English',
    description: 'Early Childhood Education colorful phonics and tracing textbook.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'KPK_ECE_English_Kachi.pdf',
    fileSize: '4.5 MB',
    dateAdded: '2026-02-27',
    type: 'book',
    bookCondition: 'New',
    quantity: 42,
  },
  {
    id: 'g-1',
    title: 'Teachers Guide for Primary Science (اساتذہ رہنما کتاب سائنس)',
    classId: 'c-5',
    subject: 'General Science',
    description: 'Single National Curriculum pedagogical teacher training guide with sample lesson activities and SLO matrix.',
    author: 'Directorate of Curriculum & Teacher Education (DCTE) Abbottabad',
    pdfFileName: 'Teacher_Guide_Science_KP.pdf',
    fileSize: '7.4 MB',
    dateAdded: '2026-01-28',
    type: 'guide',
  },
  {
    id: 'g-2',
    title: 'Early Childhood Education (ECE) Activity Guide',
    classId: 'c-kachi',
    subject: 'English',
    description: 'Montessori and play-based learning manual for ECE and Kachi class instructors in KP government schools.',
    author: 'Elementary & Secondary Education KP',
    pdfFileName: 'ECE_Activity_Handbook_KPK.pdf',
    fileSize: '5.2 MB',
    dateAdded: '2026-02-05',
    type: 'guide',
  },
  {
    id: 'g-3',
    title: 'Primary Urdu Grammar & Composition Guide',
    classId: 'c-4',
    subject: 'Urdu',
    description: 'Key guide for primary school teachers on teaching Urdu script, sentences, and vocabulary building.',
    author: 'KP Textbook Board Peshawar',
    pdfFileName: 'Urdu_Teacher_Resource_Class4.pdf',
    fileSize: '4.8 MB',
    dateAdded: '2026-02-12',
    type: 'guide',
  },
];

export const INITIAL_OLD_BOOKS: OldBookStockItem[] = [
  { id: 'ob-1', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'Urdu', availableQty: 18, conditionNote: 'Good reusable condition from previous session', updatedAt: '2026-04-01' },
  { id: 'ob-2', classId: 'c-1', className: 'Class 1', subject: 'English', availableQty: 15, conditionNote: 'Collected from promoted Class 1 students', updatedAt: '2026-04-01' },
  { id: 'ob-3', classId: 'c-2', className: 'Class 2', subject: 'Mathematics', availableQty: 14, conditionNote: 'Bound & repaired copies in school library', updatedAt: '2026-04-02' },
  { id: 'ob-4', classId: 'c-3', className: 'Class 3', subject: 'Islamiat', availableQty: 20, conditionNote: 'Clean old stock available for distribution', updatedAt: '2026-04-02' },
  { id: 'ob-5', classId: 'c-4', className: 'Class 4', subject: 'General Science', availableQty: 16, conditionNote: 'Available in Book Bank cabinet', updatedAt: '2026-04-03' },
  { id: 'ob-6', classId: 'c-5', className: 'Class 5', subject: 'Urdu', availableQty: 22, conditionNote: 'Returned by outgoing 5th class batch', updatedAt: '2026-04-03' },
];

export function generateInitialKpOfficialSubjects(): KpOfficialSubjectRecord[] {
  const list: KpOfficialSubjectRecord[] = [];
  OFFICIAL_SIX_CLASSES.forEach((cls) => {
    const subjects = CLASS_SUBJECT_MAPPING[cls.id] || [];
    subjects.forEach((sub, idx) => {
      list.push({
        id: `kps-${cls.id}-${idx + 1}`,
        classId: cls.id,
        className: cls.dropdownLabel,
        subject: sub,
        bookTitle: `${sub} — ${cls.dropdownLabel}`,
        addedAt: '2026-01-15',
      });
    });
  });
  return list;
}

export const INITIAL_VIDEOS: VideoItem[] = [
  {
    id: 'v-1',
    title: 'Class 5 Mathematics: Fractions & Decimals (کسور اور اعشاریہ)',
    youtubeUrl: 'https://www.youtube.com/watch?v=kYF_y_0Qc_A',
    youtubeId: 'kYF_y_0Qc_A',
    thumbnailUrl: 'https://img.youtube.com/vi/kYF_y_0Qc_A/hqdefault.jpg',
    classId: 'c-5',
    subject: 'Mathematics',
    description: 'Detailed explanation of proper and improper fractions with step-by-step visual examples for KP students.',
    dateAdded: '2026-02-01',
  },
  {
    id: 'v-2',
    title: 'Class 4 General Science: The Solar System & Planets',
    youtubeUrl: 'https://www.youtube.com/watch?v=libKVRa01L8',
    youtubeId: 'libKVRa01L8',
    thumbnailUrl: 'https://img.youtube.com/vi/libKVRa01L8/hqdefault.jpg',
    classId: 'c-4',
    subject: 'General Science',
    description: 'Animated primary school explanation of the sun, earth, moon, and our solar system planets.',
    dateAdded: '2026-02-04',
  },
  {
    id: 'v-3',
    title: 'Class 3 English: Phonics & Reading Short Sentences',
    youtubeUrl: 'https://www.youtube.com/watch?v=BELlZKpi1Zs',
    youtubeId: 'BELlZKpi1Zs',
    thumbnailUrl: 'https://img.youtube.com/vi/BELlZKpi1Zs/hqdefault.jpg',
    classId: 'c-3',
    subject: 'English',
    description: 'Interactive phonics sounds for primary grade children to develop accurate pronunciation.',
    dateAdded: '2026-02-08',
  },
  {
    id: 'v-4',
    title: 'Kachi & ECE: Urdu Haroof-e-Tahajji (حروفِ تہجی گیت)',
    youtubeUrl: 'https://www.youtube.com/watch?v=9_C8lYqFkCQ',
    youtubeId: '9_C8lYqFkCQ',
    thumbnailUrl: 'https://img.youtube.com/vi/9_C8lYqFkCQ/hqdefault.jpg',
    classId: 'c-kachi',
    subject: 'Urdu',
    description: 'Catchy and engaging animated Urdu alphabet song for early childhood learners.',
    dateAdded: '2026-02-11',
  },
];

export const INITIAL_STUDENTS: Student[] = [
  {
    id: 's-101',
    admissionNo: 'GPS-2026-001',
    rollNo: '01',
    admissionCategory: 'F',
    admissionDate: '2026-01-15',
    name: 'Muhammad Bilal Khan',
    fatherName: 'Tariq Khan',
    dob: '2016-04-12',
    gender: 'Male',
    mobileNo: '0301-8923412',
    bFormNo: '14301-2948291-3',
    classId: 'c-5',
    address: 'Village Chambai, Post Office Jangalkhel, Tehsil & District Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-15',
  },
  {
    id: 's-102',
    admissionNo: 'GPS-2026-002',
    rollNo: '02',
    admissionCategory: 'G',
    admissionDate: '2026-01-16',
    name: 'Fatima Bibi',
    fatherName: 'Gul Nawaz',
    dob: '2016-08-25',
    gender: 'Female',
    mobileNo: '0333-9128472',
    bFormNo: '14301-4829103-2',
    classId: 'c-5',
    address: 'Main Bazar Chambai, Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-16',
  },
  {
    id: 's-103',
    admissionNo: 'GPS-2026-003',
    rollNo: '01',
    admissionCategory: 'F',
    admissionDate: '2026-01-18',
    name: 'Hamza Afridi',
    fatherName: 'Niaz Muhammad',
    dob: '2017-02-14',
    gender: 'Male',
    mobileNo: '0345-9821345',
    bFormNo: '14301-7654321-1',
    classId: 'c-4',
    address: 'Chambai Bala, Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-18',
  },
  {
    id: 's-104',
    admissionNo: 'GPS-2026-004',
    rollNo: '01',
    admissionCategory: 'P',
    admissionDate: '2026-01-20',
    name: 'Ayesha Noor',
    fatherName: 'Farhad Ali',
    dob: '2018-05-19',
    gender: 'Female',
    mobileNo: '0312-7654321',
    bFormNo: '14301-1122334-4',
    classId: 'c-3',
    address: 'Near Jamia Masjid, Chambai, Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-20',
  },
  {
    id: 's-105',
    admissionNo: 'GPS-2026-005',
    rollNo: '01',
    admissionCategory: 'F',
    admissionDate: '2026-01-22',
    name: 'Zubair Ahmad',
    fatherName: 'Sher Alam',
    dob: '2019-11-03',
    gender: 'Male',
    mobileNo: '0300-5544332',
    bFormNo: '14301-9988776-5',
    classId: 'c-2',
    address: 'Chambai Payan, Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-22',
  },
  {
    id: 's-106',
    admissionNo: 'GPS-2026-006',
    rollNo: '01',
    admissionCategory: 'D',
    admissionDate: '2026-01-25',
    name: 'Usman Ali',
    fatherName: 'Asad Ullah',
    dob: '2020-03-10',
    gender: 'Male',
    mobileNo: '0321-4455667',
    bFormNo: '14301-5566778-9',
    classId: 'c-1',
    address: 'Dhok Chambai, Kohat',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-01-25',
  },
  {
    id: 's-107',
    admissionNo: 'GPS-2026-007',
    rollNo: '01',
    admissionCategory: 'F',
    admissionDate: '2026-02-01',
    name: 'Sana Gul',
    fatherName: 'Noor Rehman',
    dob: '2021-07-15',
    gender: 'Female',
    mobileNo: '0334-1122998',
    bFormNo: '14301-3344556-8',
    classId: 'c-kachi',
    address: 'Chambai Morr, Kohat Road',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400',
    status: 'Active',
    createdAt: '2026-02-01',
  },
];

export const INITIAL_RESULTS: ExamResult[] = [
  {
    id: 'res-1',
    studentId: 's-101',
    classId: 'c-5',
    examName: '1st Semester Examination 2026',
    examDate: '2026-02-28',
    subjectMarks: [
      { subject: 'Urdu', maxMarks: 100, obtainedMarks: 86 },
      { subject: 'English', maxMarks: 100, obtainedMarks: 78 },
      { subject: 'Mathematics', maxMarks: 100, obtainedMarks: 94 },
      { subject: 'General Science', maxMarks: 100, obtainedMarks: 88 },
      { subject: 'Islamiat', maxMarks: 100, obtainedMarks: 92 },
      { subject: 'Pashto', maxMarks: 100, obtainedMarks: 82 },
    ],
    totalMaxMarks: 600,
    totalObtainedMarks: 520,
    percentage: 86.67,
    grade: 'A+',
    isPassed: true,
    remarks: 'Outstanding academic performance. Excellent grasp of mathematics and science.',
  },
  {
    id: 'res-2',
    studentId: 's-102',
    classId: 'c-5',
    examName: '1st Semester Examination 2026',
    examDate: '2026-02-28',
    subjectMarks: [
      { subject: 'Urdu', maxMarks: 100, obtainedMarks: 90 },
      { subject: 'English', maxMarks: 100, obtainedMarks: 84 },
      { subject: 'Mathematics', maxMarks: 100, obtainedMarks: 80 },
      { subject: 'General Science', maxMarks: 100, obtainedMarks: 85 },
      { subject: 'Islamiat', maxMarks: 100, obtainedMarks: 95 },
      { subject: 'Pashto', maxMarks: 100, obtainedMarks: 89 },
    ],
    totalMaxMarks: 600,
    totalObtainedMarks: 523,
    percentage: 87.17,
    grade: 'A+',
    isPassed: true,
    remarks: 'First position in class. Highly disciplined student.',
  },
  {
    id: 'res-3',
    studentId: 's-103',
    classId: 'c-4',
    examName: '1st Semester Examination 2026',
    examDate: '2026-02-28',
    subjectMarks: [
      { subject: 'Urdu', maxMarks: 100, obtainedMarks: 74 },
      { subject: 'English', maxMarks: 100, obtainedMarks: 68 },
      { subject: 'Mathematics', maxMarks: 100, obtainedMarks: 72 },
      { subject: 'General Science', maxMarks: 100, obtainedMarks: 80 },
      { subject: 'Islamiat', maxMarks: 100, obtainedMarks: 85 },
    ],
    totalMaxMarks: 500,
    totalObtainedMarks: 379,
    percentage: 75.8,
    grade: 'A',
    isPassed: true,
    remarks: 'Good progress. Advised to focus more on English reading comprehension.',
  },
];

export const INITIAL_LESSON_PLANS: LessonPlan[] = [
  {
    id: 'lp-1',
    classId: 'c-5',
    subject: 'General Science',
    teacherName: 'Sir Rashid Khan',
    date: '2026-10-25',
    topic: 'Photosynthesis & Plant Structure',
    learningObjectives: 'Students will be able to identify key parts of a green leaf and summarize how sunlight, water, and carbon dioxide create food.',
    teachingMaterials: 'Real green plant leaves, chart with leaf cross-section, whiteboard markers, hand magnifying glass.',
    activities: '1. Warm-up questioning on why leaves are green (5 min). 2. Hands-on inspection of stomata with magnifier (15 min). 3. Board diagram synthesis and group explanation (15 min).',
    assessment: 'Short 3-question oral quiz and student diagram labeling on notebook.',
    homework: 'Collect 2 different leaves from home surroundings and sketch their veins in the notebook.',
    remarks: 'Students engaged actively with real leaf specimens. Good conceptual grasp.',
  },
  {
    id: 'lp-2',
    classId: 'c-4',
    subject: 'Mathematics',
    teacherName: 'Sir Tariq Mehmood',
    date: '2026-10-26',
    topic: 'Introduction to Common Fractions (کسور)',
    learningObjectives: 'Differentiate numerator from denominator; shade fractions (1/2, 1/4, 3/4) on geometric circular shapes.',
    teachingMaterials: 'Cardboard fraction circles, colored chalk, fraction strip foldables.',
    activities: 'Divide paper chapati into equal halves and quarters; students take turns coloring their fractions on the board.',
    assessment: 'Students solve 4 textbook practice problems individually.',
    homework: 'Exercise 3.1 Questions 1 to 5 from KP Textbook.',
    remarks: 'Visual paper folding helped slower learners grasp the fraction concept easily.',
  },
];

export const INITIAL_TIMETABLE: TimetableSlot[] = [
  { id: 'tt-1', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 1, startTime: '08:00', endTime: '08:40', subject: 'Urdu', teacherName: 'Muhammad Ismail', room: 'Room 6' },
  { id: 'tt-2', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 2, startTime: '08:40', endTime: '09:20', subject: 'Mathematics', teacherName: 'Rashid Khan', room: 'Room 6' },
  { id: 'tt-3', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 3, startTime: '09:20', endTime: '10:00', subject: 'General Science', teacherName: 'Rashid Khan', room: 'Room 6' },
  { id: 'tt-4', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 4, startTime: '10:00', endTime: '10:40', subject: 'English', teacherName: 'Tariq Mehmood', room: 'Room 6' },
  { id: 'tt-5', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 5, startTime: '11:00', endTime: '11:40', subject: 'Islamiat', teacherName: 'Qari Abdul Quddus', room: 'Room 6' },
  { id: 'tt-6', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 6, startTime: '11:40', endTime: '12:20', subject: 'Pashto', teacherName: 'Zahid Ullah', room: 'Room 6' },
  { id: 'tt-7', classId: 'c-5', dayOfWeek: 'Monday', periodNumber: 7, startTime: '12:20', endTime: '13:00', subject: 'Drawing / Nazra', teacherName: 'Qari Abdul Quddus', room: 'Room 6' },
];

const DAYS_WITH_URDU: { day: DayOfWeekName; dayUr: string }[] = [
  { day: 'Monday', dayUr: 'پیر' },
  { day: 'Tuesday', dayUr: 'منگل' },
  { day: 'Wednesday', dayUr: 'بدھ' },
  { day: 'Thursday', dayUr: 'جمعرات' },
  { day: 'Friday', dayUr: 'جمعہ' },
  { day: 'Saturday', dayUr: 'ہفتہ' },
  { day: 'Sunday', dayUr: 'اتوار' },
];

export function generateDefaultTimetableGridForClass(classId: string): TimetableGridRow[] {
  const subjects = CLASS_SUBJECT_MAPPING[classId] || ['English', 'Mathematics', 'Urdu', 'Pashto', 'Islamiat', 'General Science', 'Drawing'];
  return DAYS_WITH_URDU.map(({ day, dayUr }) => {
    if (day === 'Sunday') {
      const h = 'Weekly Holiday / اتوار تعطیل';
      return {
        day,
        dayUr,
        period1: h,
        period2: h,
        period3: h,
        period4: h,
        period5: h,
        period6: h,
        period7: h,
        periods: { 1: h, 2: h, 3: h, 4: h, 5: h, 6: h, 7: h },
      };
    }
    const p1 = `${subjects[0] || 'English'} (08:00-08:40)`;
    const p2 = `${subjects[1] || 'Mathematics'} (08:40-09:20)`;
    const p3 = `${subjects[2] || 'Urdu'} (09:20-10:00)`;
    const p4 = `${subjects[3] || 'Pashto'} (10:00-10:40)`;
    const p5 = `${subjects[4] || 'Islamiat'} (11:00-11:40)`;
    const p6 = `${subjects[5] || 'Drawing'} (11:40-12:20)`;
    const p7 = day === 'Friday' ? 'Jummah Prayer / جمعہ (12:20)' : `${subjects[6] || 'Nazra Quran'} (12:20-13:00)`;
    return {
      day,
      dayUr,
      period1: p1,
      period2: p2,
      period3: p3,
      period4: p4,
      period5: p5,
      period6: p6,
      period7: p7,
      periods: { 1: p1, 2: p2, 3: p3, 4: p4, 5: p5, 6: p6, 7: p7 },
    };
  });
}

export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  { id: 'att-1', studentId: 's-101', classId: 'c-5', date: '2026-10-28', status: 'Present' },
  { id: 'att-2', studentId: 's-102', classId: 'c-5', date: '2026-10-28', status: 'Present' },
  { id: 'att-3', studentId: 's-103', classId: 'c-4', date: '2026-10-28', status: 'Present' },
  { id: 'att-4', studentId: 's-104', classId: 'c-3', date: '2026-10-28', status: 'Late' },
  { id: 'att-5', studentId: 's-105', classId: 'c-2', date: '2026-10-28', status: 'Leave' },
  { id: 'att-6', studentId: 's-106', classId: 'c-1', date: '2026-10-28', status: 'Present' },
  { id: 'att-7', studentId: 's-107', classId: 'c-kachi', date: '2026-10-28', status: 'Present' },
];

export const INITIAL_STAFF: StaffMember[] = [
  {
    id: 'staff-1',
    name: 'Muhammad Ismail',
    urduName: 'محمد اسماعیل',
    designation: 'PSHT',
    department: 'Administration',
    staffCategory: 'Head Teacher',
    roleDescription: 'Overall school leadership, academic inspection, teacher supervision, and department coordination.',
    qualification: 'M.A Political Science, M.Ed (Gold Medalist)',
    personalNo: 'KP-104829',
    cnic: '14301-2849182-3',
    phone: '+92 333 9612345',
    email: 'm.ismail@gpschambai.edu.pk',
    assignedClasses: ['Class 5'],
    assignedSubjects: [],
    joiningDate: '2015-08-14',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=400',
    address: 'Chambai Bala, Kohat',
    emergencyContact: '+92 300 9812734',
  },
  {
    id: 'staff-2',
    name: 'Rashid Khan',
    urduName: 'راشد خان',
    designation: 'SPST',
    department: 'Primary Teaching',
    staffCategory: 'Focal Person',
    roleDescription: 'Class 4 Incharge, EMIS & IT Focal Person, and examination records controller.',
    qualification: 'B.Sc Physics & Mathematics, B.Ed',
    personalNo: 'KP-189204',
    cnic: '14301-4920193-1',
    phone: '+92 345 9876543',
    email: 'rashid.pst@gpschambai.edu.pk',
    assignedClasses: ['Class 4'],
    assignedSubjects: [],
    joiningDate: '2018-03-20',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=400',
    address: 'Near Old Bazar, Kohat',
    emergencyContact: '+92 332 5410982',
  },
  {
    id: 'staff-3',
    name: 'Tariq Mehmood',
    urduName: 'طارق محمود',
    designation: 'PST',
    department: 'Primary Teaching',
    staffCategory: 'Other',
    roleDescription: 'Class 3 Incharge, English & Urdu literacy coordinator, and co-curricular debate incharge.',
    qualification: 'M.A English Literature, B.Ed',
    personalNo: 'KP-201948',
    cnic: '14301-6102948-7',
    phone: '+92 300 5849201',
    email: 'tariq.m@gpschambai.edu.pk',
    assignedClasses: ['Class 3'],
    assignedSubjects: [],
    joiningDate: '2019-09-01',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=400',
    address: 'Chambai Payan, Kohat',
    emergencyContact: '+92 344 9128374',
  },
  {
    id: 'staff-4',
    name: 'Qari Abdul Quddus',
    urduName: 'قاری عبد القدوس',
    designation: 'PST',
    department: 'Religious & Arabic',
    staffCategory: 'Other',
    roleDescription: 'Class 2 Incharge, Nazra Quran with Tajweed, Islamiat curriculum, and morning assembly prayers.',
    qualification: 'Shahadat-ul-Almiya, M.A Islamiat',
    personalNo: 'KP-156382',
    cnic: '14301-3829104-5',
    phone: '+92 312 9402847',
    email: 'qari.quddus@gpschambai.edu.pk',
    assignedClasses: ['Class 2'],
    assignedSubjects: [],
    joiningDate: '2016-04-10',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=400',
    address: 'Mohallah Masjid Bilal, Chambai, Kohat',
    emergencyContact: '+92 301 8293019',
  },
  {
    id: 'staff-5',
    name: 'Zahid Ullah',
    urduName: 'زاہد اللہ',
    designation: 'PST',
    department: 'Physical Education',
    staffCategory: 'Other',
    roleDescription: 'Class 1 Incharge, Physical fitness, morning drill exercises, annual sports gala, and Boy Scouts.',
    qualification: 'B.P.Ed (Physical Education), B.Ed',
    personalNo: 'KP-228491',
    cnic: '14301-7294012-9',
    phone: '+92 334 8192039',
    email: 'zahid.pet@gpschambai.edu.pk',
    assignedClasses: ['Class 1'],
    assignedSubjects: [],
    joiningDate: '2021-02-15',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&q=80&w=400',
    address: 'KDA Sector 4, Kohat',
    emergencyContact: '+92 313 7482910',
  },
  {
    id: 'staff-6',
    name: 'Fazal Rabi',
    urduName: 'فضل ربی',
    designation: 'PST',
    department: 'Primary Teaching',
    staffCategory: 'Other',
    roleDescription: 'KG / Kachi (ECE) Incharge, early childhood Montessori activities, and admission records.',
    qualification: 'B.A, Diploma in ECE & Information Technology',
    personalNo: 'KP-294018',
    cnic: '14301-8392014-3',
    phone: '+92 321 9582910',
    email: 'fazal.rabi@gpschambai.edu.pk',
    assignedClasses: ['KG / Kachi (ECE)'],
    assignedSubjects: [],
    joiningDate: '2020-06-01',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&q=80&w=400',
    address: 'Bannu Road, Kohat',
    emergencyContact: '+92 346 8392019',
  },
  {
    id: 'staff-8',
    name: 'Akhtar Gul',
    urduName: 'اختر گل',
    designation: 'Chowkidar',
    department: 'Support & Security',
    staffCategory: 'Chowkidar',
    roleDescription: 'Main entrance security, student safety during morning arrival and departure, and campus perimeter watch.',
    qualification: 'Ex-Serviceman / Middle School Certificate',
    personalNo: 'KP-382910',
    cnic: '14301-0294821-5',
    phone: '+92 336 9482019',
    assignedClasses: [],
    assignedSubjects: [],
    joiningDate: '2016-01-05',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=400',
    address: 'Village Chambai, Kohat',
    emergencyContact: '+92 302 9182736',
  },
];

export const GPS_CHAMBAI_OFFICIAL_TEACHERS: StaffMember[] = [
  {
    id: 'staff-anar',
    name: 'Anar Khan',
    urduName: 'انار خان',
    designation: 'SENIOR PST • BPS-14',
    bps: 14,
    staffCategory: 'SPST',
    department: 'Primary Teaching',
    qualification: 'M.A, B.Ed',
    personalNo: 'KP-140116',
    cnic: '14301-0116094-3',
    phone: '0333-9123456',
    contactNo: '0333-9123456',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2016-03-15',
    address: 'Chambai Bala, Kohat',
  },
  {
    id: 'staff-jamil',
    name: 'Jamil Raza',
    urduName: 'جمیل رضا',
    designation: 'CHOWKIDAR • BPS-3',
    bps: 3,
    staffCategory: 'Chowkidar',
    department: 'Support & Security',
    qualification: 'Matric',
    personalNo: 'KP-143829',
    cnic: '14301-3829102-1',
    phone: '0334-8765432',
    contactNo: '0334-8765432',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2014-01-10',
    address: 'Chambai, Kohat',
  },
  {
    id: 'staff-mubashir',
    name: 'Mubashir Ahmad',
    urduName: 'مبشر احمد',
    designation: 'PST • BPS-12',
    bps: 12,
    staffCategory: 'PST',
    department: 'Primary Teaching',
    qualification: 'B.Sc, B.Ed',
    personalNo: 'KP-145296',
    cnic: '14301-5296199-9',
    phone: '0300-5849201',
    contactNo: '0300-5849201',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2019-09-01',
    address: 'Kohat City',
  },
  {
    id: 'staff-irfan',
    name: 'Muhammad Irfan',
    urduName: 'محمد عرفان',
    designation: 'SENIOR PST • BPS-14',
    bps: 14,
    staffCategory: 'SPST',
    department: 'Primary Teaching',
    qualification: 'M.Sc, M.Ed',
    personalNo: 'KP-149843',
    cnic: '14301-9843438-1',
    phone: '0345-9876543',
    contactNo: '0345-9876543',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2017-04-12',
    address: 'Chambai Payan, Kohat',
  },
  {
    id: 'staff-sadaqat',
    name: 'Sadaqat Khan',
    urduName: 'صداقت خان',
    designation: 'PST • BPS-12',
    bps: 12,
    staffCategory: 'PST',
    department: 'Primary Teaching',
    qualification: 'B.A, B.Ed',
    personalNo: 'KP-147649',
    cnic: '14301-7649201-5',
    phone: '0312-9402847',
    contactNo: '0312-9402847',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2020-02-18',
    address: 'KDA Kohat',
  },
  {
    id: 'staff-shemood',
    name: 'Shemood Ur Rehman',
    urduName: 'شمود الرحمن',
    designation: 'SENIOR PST • BPS-14',
    bps: 14,
    staffCategory: 'SPST',
    department: 'Primary Teaching',
    qualification: 'M.A English, B.Ed',
    personalNo: 'KP-148706',
    cnic: '14301-8706242-1',
    phone: '0336-9482019',
    contactNo: '0336-9482019',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2016-08-20',
    address: 'Kohat Cantonment',
  },
  {
    id: 'staff-zar',
    name: 'Zar Khan Afridi',
    urduName: 'زر خان آفریدی',
    designation: 'PSHT • BPS-15',
    bps: 15,
    staffCategory: 'Head Teacher',
    department: 'Administration',
    qualification: 'M.A, M.Ed',
    personalNo: 'KP-141950',
    cnic: '14301-1950634-9',
    phone: '0333-9612345',
    contactNo: '0333-9612345',
    gender: 'Male',
    status: 'Active',
    photoUrl: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&q=80&w=300',
    joiningDate: '2012-05-01',
    address: 'Chambai Bala, Kohat',
  },
];

export const INITIAL_TEACHER_ATTENDANCE: TeacherAttendanceRecord[] = [
  {
    id: 't-att-2026-11-03',
    date: '2026-11-03',
    dayName: 'Tuesday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'On-Duty',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
    notes: {
      'staff-shemood': 'Official meeting at DEO Male Office Kohat',
    },
  },
  {
    id: 't-att-2026-11-02',
    date: '2026-11-02',
    dayName: 'Monday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'On-Duty',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
    notes: {
      'staff-shemood': 'DEO Office Training Duty',
    },
  },
  {
    id: 't-att-2026-10-31',
    date: '2026-10-31',
    dayName: 'Saturday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
  {
    id: 't-att-2026-10-30',
    date: '2026-10-30',
    dayName: 'Friday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Leave',
    },
    notes: {
      'staff-jamil': 'Casual leave approved',
    },
  },
  {
    id: 't-att-2026-10-29',
    date: '2026-10-29',
    dayName: 'Thursday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Late',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
    notes: {
      'staff-mubashir': 'Late arrival 8:15 AM due to vehicle breakdown',
    },
  },
  {
    id: 't-att-2026-10-28',
    date: '2026-10-28',
    dayName: 'Wednesday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
  {
    id: 't-att-2026-10-27',
    date: '2026-10-27',
    dayName: 'Tuesday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'On-Duty',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
    notes: {
      'staff-irfan': 'EMIS data verification seminar',
    },
  },
  {
    id: 't-att-2026-10-26',
    date: '2026-10-26',
    dayName: 'Monday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
  {
    id: 't-att-2026-10-24',
    date: '2026-10-24',
    dayName: 'Saturday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Absent',
      'staff-jamil': 'Present',
    },
    notes: {
      'staff-sadaqat': 'Uninformed absence',
    },
  },
  {
    id: 't-att-2026-10-23',
    date: '2026-10-23',
    dayName: 'Friday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
  {
    id: 't-att-2026-10-22',
    date: '2026-10-22',
    dayName: 'Thursday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
  {
    id: 't-att-2026-10-21',
    date: '2026-10-21',
    dayName: 'Wednesday',
    isSynced: true,
    statusMap: {
      'staff-anar': 'Present',
      'staff-irfan': 'Present',
      'staff-shemood': 'Present',
      'staff-zar': 'Present',
      'staff-mubashir': 'Present',
      'staff-sadaqat': 'Present',
      'staff-jamil': 'Present',
    },
  },
];

export const INITIAL_GALLERY: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'Annual Prize Distribution Ceremony 2026',
    urduTitle: 'سالانہ تقریب تقسیم انعامات ۲۰۲۶',
    category: 'Achievements & Awards',
    date: '2026-03-24',
    year: '2026',
    imageUrl: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?auto=format&fit=crop&w=1000&q=80',
    mediaType: 'photo',
    description: 'High-achieving students awarded shields, merit certificates, and stationery gifts by DEO Male Kohat for outstanding board & annual exam results.',
    achievementHighlight: 'District Kohat Best Primary School Trophy 2026',
    photographerOrSource: 'School Media & Records Committee',
    tags: ['Annual Awards', 'Trophy', 'Merit Certificates', 'DEO Kohat'],
  },
  {
    id: 'gal-2',
    title: 'Pakistan Independence Day & Flag Hoisting Ceremony',
    urduTitle: 'جشنِ آزادی پاکستان و پرچم کشائی تقریب',
    category: 'Events & Celebrations',
    date: '2026-08-14',
    year: '2026',
    imageUrl: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1000&q=80',
    mediaType: 'photo',
    description: 'Solemn national flag hoisting, recitation of national anthem, patriotic tableau, and speeches highlighting Allama Iqbal and Quaid-e-Azam.',
    achievementHighlight: '1st Prize in Circle Kohat Primary Speech Competition',
    photographerOrSource: 'Sir Tariq Mehmood',
    tags: ['14 August', 'Flag Hoisting', 'National Day', 'Speech Contest'],
  },
  {
    id: 'gal-3',
    title: 'Model ECE Classroom & Activity Learning Center',
    urduTitle: 'ای سی ای ماڈل کلاس روم و ایکٹیویٹی سنٹر',
    category: 'Classrooms & Learning',
    date: '2026-01-18',
    year: '2026',
    imageUrl: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1000&q=80',
    mediaType: 'photo',
    description: 'Newly inaugurated Early Childhood Education (ECE) room equipped with colorful alphabet charts, phonics books, building blocks, and learning mats.',
    achievementHighlight: 'Certified Model ECE Center by KP Education Directorate',
    photographerOrSource: 'ECE Coordinator',
    tags: ['ECE', 'Kachi', 'Smart Learning', 'Montessori'],
  },
  {
    id: 'gal-4',
    title: 'District Kohat Primary Inter-School Sports Gala',
    urduTitle: 'ڈسٹرکٹ کوہاٹ پرائمری اسپورٹس مقابلہ جات',
    category: 'Sports & Activities',
    date: '2025-11-15',
    year: '2025',
    imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80',
    mediaType: 'photo',
    description: 'Students from GPS Chambai won gold in 100-meter sprint and tug-of-war championship among 14 primary schools across Kohat circle.',
    achievementHighlight: 'Gold Medal in 100m Sprint & Tug of War',
    photographerOrSource: 'Sir Zahid Ullah (PET)',
    tags: ['Sports Gala', 'Athletics', 'Gold Medal', 'Cricket'],
  },
  {
    id: 'gal-5',
    title: 'Green Chambai: Tree Plantation Campaign',
    urduTitle: 'سرسبز چمبئی: شجرکاری مہم و پودے لگانا',
    category: 'School Infrastructure',
    date: '2026-02-28',
    year: '2026',
    imageUrl: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
    mediaType: 'photo',
    description: 'Students and teachers planted 150 olive and pine saplings around the boundary wall to foster climate awareness and green surroundings.',
    achievementHighlight: '150 Trees Planted across School Campus',
    photographerOrSource: 'School Environment Club',
    tags: ['Tree Plantation', 'Green Kohat', 'Clean Campus', 'Environment'],
  },
];

export const INITIAL_PTC_INFO: PtcCouncilInfo = {
  isEstablished: true,
  dateOfEstablished: '2021-08-15',
  registrationAuthority: 'District Education Officer (Male), Kohat (Govt of KP)',
  bankDetails: {
    accountNo: '03410041289567',
    branchCode: '0341',
    branchName: 'National Bank of Pakistan (NBP), Kohat Main Branch',
    ibanNo: 'PK64NBPA0341004128956701',
  },
};

export const INITIAL_PTC_MEMBERS: PtcMember[] = [
  { id: 'ptc-m-1', name: 'Malik Noor Muhammad Khan', designation: 'Chairperson PTC / Village Elder', cnic: '14301-2894156-3', mobileNo: '0333-9614280', isChairperson: true, address: 'Village Chambai, Post Office Chambai, Tehsil & District Kohat', status: 'Active' },
  { id: 'ptc-m-2', name: 'Muhammad Ismail', designation: 'Headmaster / Member Secretary', cnic: '14301-4921045-1', mobileNo: '0345-9871234', isChairperson: false, address: 'Staff Quarters GPS Chambai, District Kohat', status: 'Active' },
  { id: 'ptc-m-3', name: 'Haji Gulzar Ahmad', designation: 'Parent Member (Father of Class 4 Student)', cnic: '14301-7104928-5', mobileNo: '0300-5821943', isChairperson: false, address: 'Main Mohallah, Village Chambai Kohat', status: 'Active' },
  { id: 'ptc-m-4', name: 'Sher Zaman Khattak', designation: 'Parent Member (Father of Class 2 Student)', cnic: '14301-1934857-7', mobileNo: '0312-9045123', isChairperson: false, address: 'Khattak Khel Mohallah, Village Chambai Kohat', status: 'Active' },
  { id: 'ptc-m-5', name: 'Farooq Shah', designation: 'Parent Member (Father of Class 5 Student)', cnic: '14301-6284019-9', mobileNo: '0334-8712095', isChairperson: false, address: 'Sadat Colony, Village Chambai Kohat', status: 'Active' },
  { id: 'ptc-m-6', name: 'Abdur Rehman', designation: 'Teacher Member (Senior Primary Teacher)', cnic: '14301-5182904-1', mobileNo: '0346-7788990', isChairperson: false, address: 'Civil Lines, Kohat City', status: 'Active' },
];

export const INITIAL_PTC_TRANSACTIONS: PtcTransaction[] = [
  { id: 'ptc-tx-1', fundType: 'Capitation Grant', type: 'Received', amount: 75000, date: '2026-01-15', productName: 'Annual Capitation Grant Installment (1st Quarter)', receiptNo: 'SAN-KP-2026-081', remarks: 'Official grant received from E&SE Department KP via NBP' },
  { id: 'ptc-tx-2', fundType: 'Capitation Grant', type: 'Expense', amount: 14200, date: '2026-02-05', productName: 'Student Notebooks, Pencils, Erasers & Free Stationery Distribution', receiptNo: 'REC-0412-CH', remarks: 'Purchased for needy students enrolled in GPS Chambai' },
  { id: 'ptc-tx-3', fundType: 'Capitation Grant', type: 'Expense', amount: 9500, date: '2026-02-28', productName: 'Printing of Mid-Term Examination Papers & Answer Sheets', receiptNo: 'REC-0488-CH', remarks: 'Mid-term assessment examination material for all classes' },
  { id: 'ptc-tx-4', fundType: 'Petty Repair Grant', type: 'Received', amount: 50000, date: '2026-01-20', productName: 'Annual Petty Repair Conditional Grant 2026', receiptNo: 'SAN-KP-2026-114', remarks: 'Disbursed by DEO Male Kohat for school infrastructure maintenance' },
  { id: 'ptc-tx-5', fundType: 'Petty Repair Grant', type: 'Expense', amount: 18500, date: '2026-02-10', productName: 'Repair of Class 2 & 4 Windows, Glass Panes & Door Latches', receiptNo: 'REC-0511-CH', remarks: 'Carpentry and glass repair work verified by PTC Committee' },
  { id: 'ptc-tx-6', fundType: 'Petty Repair Grant', type: 'Expense', amount: 8200, date: '2026-03-02', productName: 'Plumbing & Water Filter Tap Replacement in Veranda', receiptNo: 'REC-0567-CH', remarks: 'Sanitary fittings and pipe repairs for safe drinking water' },
  { id: 'ptc-tx-7', fundType: 'Classroom Consumable Grant', type: 'Received', amount: 35000, date: '2026-01-22', productName: 'Classroom Consumable & Teaching Learning Materials (TLM)', receiptNo: 'SAN-KP-2026-209', remarks: 'Allocated for daily classroom consumable teaching aids' },
  { id: 'ptc-tx-8', fundType: 'Classroom Consumable Grant', type: 'Expense', amount: 7800, date: '2026-02-14', productName: 'Whiteboard Markers, Chalk Boxes, Dustless Erasers & Chart Papers', receiptNo: 'REC-0622-CH', remarks: 'Stationery and writing supplies for teacher use in classrooms' },
  { id: 'ptc-tx-9', fundType: 'Classroom Consumable Grant', type: 'Expense', amount: 4300, date: '2026-03-05', productName: 'Hand Wash, Disinfectant, Dustbins & Classroom Cleaning Materials', receiptNo: 'REC-0679-CH', remarks: 'Hygiene and cleanliness materials for school health standards' },
];

export const INITIAL_OFFICE_DOCS: OfficeDocument[] = [
  { id: 'off-doc-1', title: 'KPK Free Textbook Distribution & Receiving Schedule 2026-27', urduTitle: 'خیبر پختونخوا مفت درسی کتب کی فراہمی و تقسیم شیڈول 2026-27', category: 'Notification', referenceNo: 'DEO/KHT/TXT/2026/894', date: '2026-03-20', issuingAuthority: 'Directorate of E&SE Khyber Pakhtunkhwa', fileFormat: 'PDF', fileName: 'Notification_Free_Textbooks_Distribution_KP_2026.pdf', fileSize: '1.4 MB', description: 'Official schedule and instructions for receiving free textbooks from Tehsil Kohat textbook depot.', uploadedAt: '2026-03-21T09:30:00Z', status: 'Active' },
  { id: 'off-doc-4', title: 'Office Order: Primary Annual Examination Duty Roster & Committees', urduTitle: 'دفتری حکم نامہ: سالانہ امتحانات نگرانی ڈیوٹی اور تصحیح کمیٹیاں', category: 'Order', referenceNo: 'GPS-CHB/ORD/2026/04', date: '2026-03-01', issuingAuthority: 'Headmaster GPS Chambai Kohat', fileFormat: 'Word', fileName: 'Exam_Supervision_Duty_Order_GPS_Chambai.docx', fileSize: '340 KB', description: 'Detailed allocation of examination rooms, paper invigilation, and marking committees for primary staff.', uploadedAt: '2026-03-02T08:00:00Z', status: 'Active' },
  { id: 'off-doc-7', title: 'Annual Primary School Census & Basic Facilities Performa (EMIS KP)', urduTitle: 'سالانہ پرائمری اسکول مردم شماری و بنیادی سہولیات پرفارما (ای ایم آئی ایس)', category: 'Performa', referenceNo: 'EMIS-KP/CENSUS/2026-P', date: '2026-01-15', issuingAuthority: 'Education Management Information System (EMIS) KP', fileFormat: 'Excel', fileName: 'Annual_Primary_School_Census_EMIS_GPS_Chambai.xlsx', fileSize: '520 KB', description: 'Comprehensive annual statistical performa covering enrollment, classrooms, drinking water, electricity, and teacher profiles.', uploadedAt: '2026-01-16T14:30:00Z', status: 'Active' },
];

export const INITIAL_BASIC_FACILITIES: BasicFacilities = {
  roomsCount: 6,
  toiletsCount: 3,
  hasWater: true,
  hasElectricity: true,
  hasSolarPlant: true,
  notes: '6 Classrooms with dual desks & fans; 3 Toilets with running tap water; 3.2 KW Hybrid Solar system with backup; Boundary wall intact.',
  lastUpdated: '2026-04-10',
};

export const KP_PRIMARY_SUBJECTS: KPTextbookSubject[] = [
  'Urdu',
  'English',
  'Mathematics',
  'Islamiat',
  'General Science',
  'General Knowledge',
  'Social Studies',
  'Pashto',
  'Nazra Quran',
  'Drawing',
];

export const INITIAL_BOOKS_DEMAND: BooksDemandItem[] = [
  // KG / Kachi
  { id: 'bd-kg-1', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'English', bookType: 'New', demanded: 42, received: 40, receivingDate: '2026-03-25', challanNo: 'KP-KHT-081', remarks: 'Shortage 2 copies' },
  { id: 'bd-kg-2', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'Mathematics', bookType: 'New', demanded: 42, received: 42, receivingDate: '2026-03-25', challanNo: 'KP-KHT-081', remarks: 'Complete' },
  { id: 'bd-kg-3', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'Urdu', bookType: 'New', demanded: 42, received: 42, receivingDate: '2026-03-25', challanNo: 'KP-KHT-081', remarks: 'Complete' },
  { id: 'bd-kg-4', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'Pashto', bookType: 'New', demanded: 42, received: 42, receivingDate: '2026-03-25', challanNo: 'KP-KHT-081', remarks: 'Complete' },
  { id: 'bd-kg-5', classId: 'c-kachi', className: 'KG / Kachi (ECE)', subject: 'Drawing', bookType: 'New', demanded: 42, received: 38, receivingDate: '2026-03-25', challanNo: 'KP-KHT-081', remarks: 'Shortage 4 copies' },

  // Class 1
  { id: 'bd-1-1', classId: 'c-1', className: 'Class 1', subject: 'English', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-2', classId: 'c-1', className: 'Class 1', subject: 'Mathematics', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-3', classId: 'c-1', className: 'Class 1', subject: 'Urdu', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-4', classId: 'c-1', className: 'Class 1', subject: 'Pashto', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-5', classId: 'c-1', className: 'Class 1', subject: 'General Knowledge', bookType: 'New', demanded: 35, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Shortage 2 copies' },
  { id: 'bd-1-6', classId: 'c-1', className: 'Class 1', subject: 'Islamiat', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-7', classId: 'c-1', className: 'Class 1', subject: 'Drawing', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Complete' },
  { id: 'bd-1-8', classId: 'c-1', className: 'Class 1', subject: 'Nazra Quran', bookType: 'New', demanded: 35, received: 35, receivingDate: '2026-03-25', challanNo: 'KP-KHT-082', remarks: 'Qaida supplied' },

  // Class 2
  { id: 'bd-2-1', classId: 'c-2', className: 'Class 2', subject: 'English', bookType: 'New', demanded: 30, received: 28, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Shortage 2 copies' },
  { id: 'bd-2-2', classId: 'c-2', className: 'Class 2', subject: 'Mathematics', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-3', classId: 'c-2', className: 'Class 2', subject: 'Urdu', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-4', classId: 'c-2', className: 'Class 2', subject: 'Pashto', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-5', classId: 'c-2', className: 'Class 2', subject: 'General Knowledge', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-6', classId: 'c-2', className: 'Class 2', subject: 'Islamiat', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-7', classId: 'c-2', className: 'Class 2', subject: 'Drawing', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Complete' },
  { id: 'bd-2-8', classId: 'c-2', className: 'Class 2', subject: 'Nazra Quran', bookType: 'New', demanded: 30, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-083', remarks: 'Amma Sipara' },

  // Class 3
  { id: 'bd-3-1', classId: 'c-3', className: 'Class 3', subject: 'English', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-2', classId: 'c-3', className: 'Class 3', subject: 'Mathematics', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-3', classId: 'c-3', className: 'Class 3', subject: 'Urdu', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-4', classId: 'c-3', className: 'Class 3', subject: 'Pashto', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-5', classId: 'c-3', className: 'Class 3', subject: 'General Knowledge', bookType: 'New', demanded: 32, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Shortage 2 copies' },
  { id: 'bd-3-6', classId: 'c-3', className: 'Class 3', subject: 'Islamiat', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-7', classId: 'c-3', className: 'Class 3', subject: 'Drawing', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },
  { id: 'bd-3-8', classId: 'c-3', className: 'Class 3', subject: 'Nazra Quran', bookType: 'New', demanded: 32, received: 32, receivingDate: '2026-03-25', challanNo: 'KP-KHT-084', remarks: 'Complete' },

  // Class 4
  { id: 'bd-4-1', classId: 'c-4', className: 'Class 4', subject: 'English', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-2', classId: 'c-4', className: 'Class 4', subject: 'Mathematics', bookType: 'New', demanded: 34, received: 31, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Shortage 3 copies' },
  { id: 'bd-4-3', classId: 'c-4', className: 'Class 4', subject: 'Urdu', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-4', classId: 'c-4', className: 'Class 4', subject: 'Pashto', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-5', classId: 'c-4', className: 'Class 4', subject: 'General Science', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-6', classId: 'c-4', className: 'Class 4', subject: 'Islamiat', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-7', classId: 'c-4', className: 'Class 4', subject: 'Drawing', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },
  { id: 'bd-4-8', classId: 'c-4', className: 'Class 4', subject: 'Nazra Quran', bookType: 'New', demanded: 34, received: 34, receivingDate: '2026-03-25', challanNo: 'KP-KHT-085', remarks: 'Complete' },

  // Class 5
  { id: 'bd-5-1', classId: 'c-5', className: 'Class 5', subject: 'English', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-2', classId: 'c-5', className: 'Class 5', subject: 'Mathematics', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-3', classId: 'c-5', className: 'Class 5', subject: 'Urdu', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-4', classId: 'c-5', className: 'Class 5', subject: 'Pashto', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-5', classId: 'c-5', className: 'Class 5', subject: 'General Science', bookType: 'New', demanded: 33, received: 30, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Shortage 3 copies' },
  { id: 'bd-5-6', classId: 'c-5', className: 'Class 5', subject: 'Islamiat', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-7', classId: 'c-5', className: 'Class 5', subject: 'Drawing', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
  { id: 'bd-5-8', classId: 'c-5', className: 'Class 5', subject: 'Nazra Quran', bookType: 'New', demanded: 33, received: 33, receivingDate: '2026-03-25', challanNo: 'KP-KHT-086', remarks: 'Complete' },
];

export const INITIAL_MONTHLY_ENROLMENT: MonthlyEnrolmentRow[] = [
  { monthIndex: 0, monthNameEn: 'April', monthNameUr: 'اپریل', totalEnrolment: 165, struckUp: 2, certificateIssued: 1, newAdmitted: 28, remarks: 'Spring enrollment campaign start' },
  { monthIndex: 1, monthNameEn: 'May', monthNameUr: 'مئی', totalEnrolment: 190, struckUp: 1, certificateIssued: 0, newAdmitted: 6, remarks: 'Admissions continued' },
  { monthIndex: 2, monthNameEn: 'June', monthNameUr: 'جون', totalEnrolment: 195, struckUp: 0, certificateIssued: 0, newAdmitted: 2, remarks: 'Summer break commencement' },
  { monthIndex: 3, monthNameEn: 'July', monthNameUr: 'جولائی', totalEnrolment: 197, struckUp: 0, certificateIssued: 0, newAdmitted: 0, remarks: 'Summer holidays' },
  { monthIndex: 4, monthNameEn: 'August', monthNameUr: 'اگست', totalEnrolment: 197, struckUp: 3, certificateIssued: 2, newAdmitted: 8, remarks: 'School reopening drive' },
  { monthIndex: 5, monthNameEn: 'September', monthNameUr: 'ستمبر', totalEnrolment: 200, struckUp: 2, certificateIssued: 1, newAdmitted: 5, remarks: 'Regular classes' },
  { monthIndex: 6, monthNameEn: 'October', monthNameUr: 'اکتوبر', totalEnrolment: 202, struckUp: 1, certificateIssued: 0, newAdmitted: 3, remarks: 'Mid-term preparation' },
  { monthIndex: 7, monthNameEn: 'November', monthNameUr: 'نومبر', totalEnrolment: 204, struckUp: 2, certificateIssued: 1, newAdmitted: 2, remarks: 'Winter uniforms distribution' },
  { monthIndex: 8, monthNameEn: 'December', monthNameUr: 'دسمبر', totalEnrolment: 203, struckUp: 0, certificateIssued: 0, newAdmitted: 1, remarks: 'Winter recess' },
  { monthIndex: 9, monthNameEn: 'January', monthNameUr: 'جنوری', totalEnrolment: 204, struckUp: 1, certificateIssued: 1, newAdmitted: 3, remarks: 'School reopening' },
  { monthIndex: 10, monthNameEn: 'February', monthNameUr: 'فروری', totalEnrolment: 205, struckUp: 0, certificateIssued: 0, newAdmitted: 2, remarks: 'Pre-exam assessment' },
  { monthIndex: 11, monthNameEn: 'March', monthNameUr: 'مارچ', totalEnrolment: 207, struckUp: 2, certificateIssued: 4, newAdmitted: 0, remarks: 'Final exams & 5th grade SLC' },
  { monthIndex: 12, monthNameEn: 'Annual Total', monthNameUr: 'سالانہ کل میزان', totalEnrolment: 207, struckUp: 14, certificateIssued: 10, newAdmitted: 60, remarks: '13-Row Official Register Summary' },
];

export const INITIAL_CLASS_ENROLMENT: ClassEnrolmentBreakdown[] = [
  { classId: 'c-kachi', className: 'KG / Kachi (ECE)', urduName: 'کچی', fresh: 38, govtSchool: 0, privateSchool: 4, dropout: 2, totalEnrolment: 40 },
  { classId: 'c-1', className: 'Class 1', urduName: 'اول', fresh: 22, govtSchool: 5, privateSchool: 8, dropout: 1, totalEnrolment: 34 },
  { classId: 'c-2', className: 'Class 2', urduName: 'دوم', fresh: 18, govtSchool: 6, privateSchool: 5, dropout: 2, totalEnrolment: 27 },
  { classId: 'c-3', className: 'Class 3', urduName: 'سوم', fresh: 20, govtSchool: 4, privateSchool: 6, dropout: 1, totalEnrolment: 29 },
  { classId: 'c-4', className: 'Class 4', urduName: 'چہارم', fresh: 21, govtSchool: 5, privateSchool: 7, dropout: 3, totalEnrolment: 30 },
  { classId: 'c-5', className: 'Class 5', urduName: 'پنجم', fresh: 25, govtSchool: 4, privateSchool: 4, dropout: 2, totalEnrolment: 31 },
];

export const INITIAL_DAILY_ENROLMENT: DailyEnrolmentEntry[] = [
  { id: 'den-1', date: '2026-04-12', classId: 'c-kachi', className: 'KG / Kachi (ECE)', dropoutCount: 0, govtSchoolCount: 0, privateSchoolCount: 1, freshCount: 5, totalEnrolment: 40, remarks: 'ECE Welcome day admissions', createdAt: '2026-04-12T10:00:00Z' },
  { id: 'den-2', date: '2026-04-14', classId: 'c-1', className: 'Class 1', dropoutCount: 0, govtSchoolCount: 2, privateSchoolCount: 1, freshCount: 3, totalEnrolment: 34, remarks: 'Transfers from neighboring village', createdAt: '2026-04-14T11:30:00Z' },
  { id: 'den-3', date: '2026-04-15', classId: 'c-4', className: 'Class 4', dropoutCount: 1, govtSchoolCount: 1, privateSchoolCount: 0, freshCount: 0, totalEnrolment: 30, remarks: 'One family migrated to Kohat Cantt', createdAt: '2026-04-15T09:15:00Z' },
];

export const INITIAL_CERTIFICATES: CertificateIssueRecord[] = [
  {
    id: 'cert-1',
    studentId: 's-101',
    studentName: 'Muhammad Bilal Khan',
    fatherName: 'Tariq Khan',
    admissionNo: 'GPS-2026-001',
    rollNo: '01',
    classId: 'c-5',
    className: 'Class 5',
    dob: '2016-04-12',
    admissionDate: '2026-01-15',
    certificateIssue: 'Yes',
    certificateType: 'Original',
    classStatus: 'Promoted',
    withdrawalDate: '2026-03-31',
    issueDate: '2026-04-02',
    remarks: 'Completed Primary Education with Grade A+. Exemplary moral character.',
    createdAt: '2026-04-02',
  },
];

export const INITIAL_STRUCK_OFF: StruckOffRecord[] = [
  {
    id: 'so-1',
    studentId: 's-106',
    studentName: 'Usman Ali',
    fatherName: 'Asad Ullah',
    admissionNo: 'GPS-2026-006',
    rollNo: '01',
    classId: 'c-1',
    className: 'Class 1',
    struckOffDate: '2026-09-15',
    remarks: 'Continuous unexcused absence for 15 days due to temporary family relocation.',
    isRestored: false,
    createdAt: '2026-09-15',
  },
];

export const INITIAL_EXAM_PAPERS: SemesterExamPaper[] = [
  {
    id: 'exam-1st-c5-eng',
    semester: '1st Semester',
    classId: 'c-5',
    className: 'Class 5',
    subject: 'English',
    studentNamePlaceholder: '',
    examDate: '2026-11-10',
    timeAllowed: '2 Hours',
    instructions: 'Attempt all questions neatly. Marks are indicated against each question.',
    languageMode: 'en',
    totalMarks: 50,
    updatedAt: '2026-11-01',
    questions: [
      { id: 'q1', questionNumber: 1, category: 'Words and Meanings', text: 'Write meanings of the following words in Urdu: (1) Honest (2) Homeland (3) Courage (4) Environment (5) Respect', marks: 10 },
      { id: 'q2', questionNumber: 2, category: 'Singular and Plural', text: 'Write the plural forms of: Tooth, Child, Leaf, City, Box', marks: 5 },
      { id: 'q3', questionNumber: 3, category: 'Antonyms', text: 'Write opposites (antonyms) of: Bright, Early, Brave, Clean, Heavy', marks: 5 },
      { id: 'q4', questionNumber: 4, category: 'Short Questions', text: 'Answer the following short questions:\n(a) Why do we celebrate Independence Day on 14th August?\n(b) How do trees help keep our village air clean?', marks: 10 },
      { id: 'q5', questionNumber: 5, category: 'Application Writing', text: 'Write an application to the Headmaster of GPS Chambai Kohat for two days sick leave.', marks: 10 },
      { id: 'q6', questionNumber: 6, category: 'Essay Writing', text: 'Write a short paragraph of 8 lines on "My Best Teacher" or "My School GPS Chambai".', marks: 10 },
    ],
  },
  {
    id: 'exam-2nd-c5-urdu',
    semester: '2nd Semester',
    classId: 'c-5',
    className: 'Class 5',
    subject: 'Urdu',
    studentNamePlaceholder: '',
    examDate: '2027-03-15',
    timeAllowed: '2 Hours',
    instructions: 'تمام سوالات حل کریں۔ خوشخطی کے خاص نمبر دیے جائیں گے۔',
    languageMode: 'ur',
    totalMarks: 50,
    updatedAt: '2026-11-01',
    questions: [
      { id: 'q2-1', questionNumber: 1, category: 'Words and Meanings', text: 'درج ذیل الفاظ کے معنی لکھیں: محنت، وطن، ایثار، ماحول، ادب', marks: 10 },
      { id: 'q2-2', questionNumber: 2, category: 'Singular and Plural', text: 'واحد کے جمع لکھیں: کتاب، مسجد، طالب علم، درخت، پھول', marks: 5 },
      { id: 'q2-3', questionNumber: 3, category: 'Masculine and Feminine', text: 'مذکر کے مونث لکھیں: استاد، والد، بادشاہ، شیر، بھائی', marks: 5 },
      { id: 'q2-4', questionNumber: 4, category: 'Short Questions', text: 'مختصر جوابات تحریر کریں: (الف) حمد کسے کہتے ہیں؟ (ب) صفائی نصف ایمان کیوں ہے؟', marks: 10 },
      { id: 'q2-5', questionNumber: 5, category: 'Story Writing', text: 'کہانی لکھیں: "اتفاق میں برکت ہے" یا "پیاسا کوا"', marks: 10 },
      { id: 'q2-6', questionNumber: 6, category: 'Essay Writing', text: 'مضمون لکھیں: "میرا پیارا وطن پاکستان"', marks: 10 },
    ],
  },
];

export const INITIAL_NOTIFICATIONS: AppNotificationItem[] = [
  {
    id: 'notif-1',
    title: 'QR Attendance Scanner Ready',
    message: 'Students can be marked Present instantly using the QR Scanner on the Home Screen.',
    category: 'attendance',
    date: '2026-11-02',
    isRead: false,
    targetScreen: 'qr_attendance',
  },
  {
    id: 'notif-2',
    title: 'KP Textbook Shortage Alert',
    message: '8 textbook copies are pending in consignment KP-KHT-081 to KP-KHT-086.',
    category: 'books',
    date: '2026-11-02',
    isRead: false,
    targetScreen: 'books',
  },
  {
    id: 'notif-3',
    title: 'PTC Available Balance Updated',
    message: 'Current PTC Available Balance is Rs. 97,500 across Capitation, Petty Repair, and Consumable grants.',
    category: 'finance',
    date: '2026-11-01',
    isRead: false,
    targetScreen: 'ptc_fund',
  },
  {
    id: 'notif-4',
    title: '1st & 2nd Semester Exam Generator',
    message: 'Exam papers for all 6 classes are ready for PDF, DOCX, and JPG export.',
    category: 'exam',
    date: '2026-11-01',
    isRead: true,
    targetScreen: 'other_exam_1',
  },
  {
    id: 'notif-5',
    title: 'Order Book: Annual School Inspection & Tree Plantation',
    message: 'All teaching staff to ensure updated daily diaries, attendance registers, and textbook records for District Education Officer inspection.',
    category: 'Order Book',
    date: '2026-11-03',
    isRead: false,
    targetScreen: 'notifications',
  },
  {
    id: 'notif-6',
    title: 'PTC Council Meeting Notice: Capitation & Repair Grants',
    message: 'General PTC council meeting on Saturday 10:00 AM at Staff Room. Discussion on Capitation Grant and petty school repairs.',
    category: 'PTC Meeting',
    date: '2026-11-03',
    isRead: false,
    targetScreen: 'ptc_fund',
  },
];

export const INITIAL_DAILY_DIARIES: StudentDailyDiaryItem[] = [
  {
    id: 'diary-1',
    classId: 'c-5',
    className: 'Class 5',
    date: '2026-11-03',
    subject: 'Mathematics',
    classworkActivity: 'تدریس باب نمبر 3: کسر کا بنیادی تصور اور ہم مخرج کسور کو جمع کرنا۔ بورڈ پر عملی مشق۔',
    homeworkTask: 'مشق نمبر 3.1 کے سوال نمبر 1 تا 6 کاپی پر حل کریں اور جدول یاد کریں۔',
    dueDate: '2026-11-04',
    teacherName: 'Muhammad Irfan',
    specialInstructions: 'والدین سے گزارش ہے کہ بچے کا ریاضی کا کام چیک فرما کر دستخط کریں۔',
    urgentNotice: false,
    parentNotified: true,
    createdAt: '2026-11-03T08:30:00.000Z',
  },
  {
    id: 'diary-2',
    classId: 'c-5',
    className: 'Class 5',
    date: '2026-11-03',
    subject: 'English',
    classworkActivity: 'Unit 4: Reading and comprehension of "Our Environment". Vocabulary explanation.',
    homeworkTask: 'Learn meanings of 5 new words and write 3 sentences using them in English notebook.',
    dueDate: '2026-11-04',
    teacherName: 'Sir Tariq Mehmood',
    specialInstructions: 'Bring Oxford Dictionary or KP Textbook tomorrow.',
    urgentNotice: false,
    parentNotified: true,
    createdAt: '2026-11-03T09:15:00.000Z',
  },
  {
    id: 'diary-3',
    classId: 'c-4',
    className: 'Class 4',
    date: '2026-11-03',
    subject: 'Urdu',
    classworkActivity: 'سبق نمبر 6 "ہمدردی": بلند خوانی اور اشعار کا مفہوم سمجھایا گیا۔ املاء کے مشکل الفاظ۔',
    homeworkTask: 'صفحہ 28 پر دیے گئے سوالات کے جوابات کاپی پر خوشخط لکھیں۔',
    dueDate: '2026-11-04',
    teacherName: 'Sir Rashid Khan',
    specialInstructions: 'اردو خوشخطی پر خصوصی توجہ دی جائے۔',
    urgentNotice: false,
    parentNotified: false,
    createdAt: '2026-11-03T10:00:00.000Z',
  },
  {
    id: 'diary-4',
    classId: 'c-3',
    className: 'Class 3',
    date: '2026-11-03',
    subject: 'General Knowledge',
    classworkActivity: 'باب نمبر 2: پودے اور ان کے حصے (جڑ، تنے، پتے، پھول)۔ چارٹ کے ذریعے وضاحت۔',
    homeworkTask: 'کاپی پر پودے کی تصویر بنائیں اور اہم حصوں کے نام تحریر کریں۔',
    dueDate: '2026-11-04',
    teacherName: 'Muhammad Irfan',
    specialInstructions: 'کل تمام طلبہ ڈرائنگ کے رنگ ہمراہ لائیں۔',
    urgentNotice: false,
    parentNotified: true,
    createdAt: '2026-11-03T10:45:00.000Z',
  },
  {
    id: 'diary-5',
    classId: 'c-1',
    className: 'Class 1',
    date: '2026-11-03',
    subject: 'Mathematics',
    classworkActivity: 'گنتی 1 تا 50 زبانی دہرائی اور تختہ تحریر پر عدد کی پہچان۔',
    homeworkTask: 'ہندسوں میں گنتی 20 تا 40 ایک صفحہ کاپی پر لکھیں۔',
    dueDate: '2026-11-04',
    teacherName: 'Sir Qari Abdul Quddus',
    specialInstructions: 'بچے کو روزانہ زبانی گنتی ضرور سنیں۔',
    urgentNotice: false,
    parentNotified: false,
    createdAt: '2026-11-03T11:30:00.000Z',
  },
];


// In-memory cache so active session state is never lost even if browser storage is constrained
const memoryStorageCache = new Map<string, string>();

/**
 * Reclaims localStorage space by removing redundant migration backups, duplicate tables,
 * and inline file metadata dataUrls (which live in IndexedDB).
 */
function reclaimLocalStorageSpace(targetKey?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    // 1. Remove temporary migration rollback snapshots & duplicate staff table
    localStorage.removeItem('gps_chambai_prompt05_backup_v108');
    localStorage.removeItem(STORAGE_KEYS.STUDENTS_BACKUP_P08);
    if (localStorage.getItem(STORAGE_KEYS.STAFF)) {
      localStorage.removeItem(STORAGE_KEYS.OFFICIAL_TEACHERS);
    }

    // 2. Strip inline dataUrl blobs from file metadata index (blobs are persisted in IndexedDB)
    const metaRaw = localStorage.getItem('gps_chambai_files_metadata_v2');
    if (metaRaw && metaRaw.length > 40000) {
      try {
        const parsed = JSON.parse(metaRaw);
        if (Array.isArray(parsed)) {
          const stripped = parsed.map((item) => {
            if (item && typeof item === 'object' && typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:')) {
              const { dataUrl: _unused, ...rest } = item;
              return rest;
            }
            return item;
          });
          localStorage.setItem('gps_chambai_files_metadata_v2', JSON.stringify(stripped));
        }
      } catch {
        // ignore
      }
    }

    // 3. Remove previous value of targetKey before writing new value so browser doesn't double-count quota
    if (targetKey) {
      localStorage.removeItem(targetKey);
    }
  } catch {
    // ignore
  }
}

/**
 * Synchronously strips only the heaviest raw base64 data URLs (>120KB) from a clone
 * as an emergency synchronous fallback when localStorage quota is exhausted, while
 * async Canvas compression shrinks and restores the compressed images in the background.
 */
function buildQuotaSafeCustomizationClone(rawValue: any): any {
  if (!rawValue || typeof rawValue !== 'object') return rawValue;
  const clone = JSON.parse(JSON.stringify(rawValue));
  const MAX_SYNC_DATA_URL_LEN = 120000;

  if (clone.wallpaperConfig?.customWallpaperUrl?.startsWith('data:') && clone.wallpaperConfig.customWallpaperUrl.length > MAX_SYNC_DATA_URL_LEN) {
    clone.wallpaperConfig.customWallpaperUrl = '';
  }
  if (clone.wallpaperConfig?.url?.startsWith('data:') && clone.wallpaperConfig.url.length > 350000) {
    clone.wallpaperConfig.url = '';
  }
  if (clone.homeWallpaperUrl?.startsWith('data:') && clone.homeWallpaperUrl.length > 350000) {
    clone.homeWallpaperUrl = '';
  }
  if (clone.dashboardWallpaperUrl?.startsWith('data:') && clone.dashboardWallpaperUrl.length > 350000) {
    clone.dashboardWallpaperUrl = '';
  }
  if (clone.dashboardWallpaperConfig?.url?.startsWith('data:') && clone.dashboardWallpaperConfig.url.length > 350000) {
    clone.dashboardWallpaperConfig.url = '';
  }
  if (clone.customIcons && typeof clone.customIcons === 'object') {
    for (const [k, v] of Object.entries(clone.customIcons)) {
      if (typeof v === 'string' && v.startsWith('data:') && v.length > MAX_SYNC_DATA_URL_LEN) {
        delete clone.customIcons[k];
      }
    }
  }
  if (clone.cardAdvancedConfigs && typeof clone.cardAdvancedConfigs === 'object') {
    for (const adv of Object.values(clone.cardAdvancedConfigs) as any[]) {
      if (adv && typeof adv.pictureUrl === 'string' && adv.pictureUrl.startsWith('data:') && adv.pictureUrl.length > MAX_SYNC_DATA_URL_LEN) {
        adv.pictureUrl = '';
      }
    }
  }
  if (clone.fileFormatIcons && typeof clone.fileFormatIcons === 'object') {
    for (const [k, v] of Object.entries(clone.fileFormatIcons)) {
      if (typeof v === 'string' && v.startsWith('data:') && v.length > MAX_SYNC_DATA_URL_LEN) {
        delete clone.fileFormatIcons[k];
      }
    }
  }
  return clone;
}

// Helper functions for reading and writing to LocalStorage
export function getStoredData<T>(key: string, defaultValue: T): T {
  try {
    const cached = memoryStorageCache.get(key);
    if (cached !== undefined) {
      return JSON.parse(cached) as T;
    }
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.warn(`Error reading localStorage key ${key}:`, error);
    return defaultValue;
  }
}

export function setStoredData<T>(key: string, value: T): void {
  let serialized = '';
  try {
    serialized = JSON.stringify(value);
    memoryStorageCache.set(key, serialized);
  } catch {
    return;
  }

  try {
    localStorage.setItem(key, serialized);
    return;
  } catch {
    // QuotaExceededError recovery Step 1: reclaim redundant backup & duplicate keys
    reclaimLocalStorageSpace(key);
    try {
      localStorage.setItem(key, serialized);
      return;
    } catch {
      // QuotaExceededError recovery Step 2: if saving customization, write lightweight clone synchronously
      // and kick off background Canvas WebP/JPEG compression for the full object
      if (key === STORAGE_KEYS.CUSTOMIZATION && value && typeof value === 'object') {
        try {
          const safeClone = buildQuotaSafeCustomizationClone(value);
          localStorage.setItem(key, JSON.stringify(safeClone));
        } catch {
          // Keep full state in memoryStorageCache while async compression runs
        }
        void compressCustomizationImages(value as Record<string, any>).then((compressed) => {
          try {
            const compStr = JSON.stringify(compressed);
            memoryStorageCache.set(key, compStr);
            localStorage.removeItem(key);
            localStorage.setItem(key, compStr);
          } catch {
            // Keep in memoryStorageCache
          }
        });
        return;
      }

      // If another key failed because customization in localStorage is huge, slim down customization in localStorage
      try {
        const existingCust = localStorage.getItem(STORAGE_KEYS.CUSTOMIZATION);
        if (existingCust && existingCust.length > 150000) {
          const parsedCust = JSON.parse(existingCust);
          localStorage.setItem(
            STORAGE_KEYS.CUSTOMIZATION,
            JSON.stringify(buildQuotaSafeCustomizationClone(parsedCust))
          );
          localStorage.setItem(key, serialized);
          void compressCustomizationImages(parsedCust).then((compressed) => {
            try {
              localStorage.setItem(STORAGE_KEYS.CUSTOMIZATION, JSON.stringify(compressed));
            } catch {
              // ignore
            }
          });
        }
      } catch {
        // Maintained safely in memoryStorageCache
      }
    }
  }
}

export const StorageService = {
  // Safe non-destructive initialization & migration
  initStorage() {
    // 1. Classes migration: ensure the 6 official classes with exact Image 004 HEX colors exist
    const existingClasses = getStoredData<SchoolClass[] | null>(STORAGE_KEYS.CLASSES, null);
    if (!existingClasses) {
      setStoredData(STORAGE_KEYS.CLASSES, INITIAL_CLASSES);
    } else {
      // Ensure all 6 official classes have exact hex colors & names while preserving any additional classes in Dynamic Class Registry
      const officialIds = new Set(INITIAL_CLASSES.map((c) => c.id));
      const updatedOfficial = INITIAL_CLASSES.map((initCls) => {
        const match = existingClasses.find((c) => c.id === initCls.id);
        return match
          ? { ...match, name: initCls.name, hexColor: initCls.hexColor, urduName: match.urduName || initCls.urduName }
          : initCls;
      });
      const customDynamicClasses = existingClasses.filter(
        (c) => !officialIds.has(c.id) && c.id !== 'c-nursery'
      );
      setStoredData(STORAGE_KEYS.CLASSES, [...updatedOfficial, ...customDynamicClasses]);
    }

    if (!localStorage.getItem(STORAGE_KEYS.BOOKS)) {
      setStoredData(STORAGE_KEYS.BOOKS, INITIAL_BOOKS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.OLD_BOOKS)) {
      setStoredData(STORAGE_KEYS.OLD_BOOKS, INITIAL_OLD_BOOKS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.KP_SUBJECTS)) {
      setStoredData(STORAGE_KEYS.KP_SUBJECTS, generateInitialKpOfficialSubjects());
    }
    if (!localStorage.getItem(STORAGE_KEYS.VIDEOS)) {
      setStoredData(STORAGE_KEYS.VIDEOS, INITIAL_VIDEOS);
    }

    // Migrate students safely to add rollNo, enrolmentType, and preserve pre-Prompt-08 backup snapshot
    const existingStudents = getStoredData<Student[] | null>(STORAGE_KEYS.STUDENTS, null);
    if (!existingStudents) {
      setStoredData(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
      setStoredData(
        STORAGE_KEYS.USED_ADMISSION_NUMBERS,
        INITIAL_STUDENTS.map((s) => s.admissionNo.trim().toUpperCase())
      );
    } else {
      // Free legacy duplicate student backup key so localStorage quota is preserved
      try {
        localStorage.removeItem(STORAGE_KEYS.STUDENTS_BACKUP_P08);
      } catch {
        // ignore
      }
      const migratedStudents = existingStudents.map((st, idx) => {
        const normalizedCat = normalizeEnrolmentType(st.enrolmentType || st.admissionCategory);
        const normalizedId = st.id || `s-mig-${idx + 1}`;
        return {
          ...st,
          id: normalizedId,
          classId: st.classId === 'c-nursery' ? 'c-kachi' : st.classId,
          rollNo: st.rollNo || String(idx + 1).padStart(2, '0'),
          admissionCategory: normalizedCat,
          enrolmentType: normalizedCat,
          fatherMobile: st.fatherMobile || st.contactNo || st.mobileNo || '',
          permanentAddress: st.permanentAddress || st.address || '',
          qrToken: buildStudentQrPayload({ id: normalizedId }),
          status: st.isArchived ? 'Archived' : st.status || 'Active',
        };
      });
      setStoredData(STORAGE_KEYS.STUDENTS, migratedStudents);
      const prevUsed = getStoredData<string[]>(STORAGE_KEYS.USED_ADMISSION_NUMBERS, []);
      const usedSet = new Set<string>(prevUsed.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean));
      migratedStudents.forEach((s) => {
        if (s.admissionNo) usedSet.add(s.admissionNo.trim().toUpperCase());
      });
      setStoredData(STORAGE_KEYS.USED_ADMISSION_NUMBERS, Array.from(usedSet));
    }

    if (!localStorage.getItem(STORAGE_KEYS.ATTENDANCE)) {
      setStoredData(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE);
    }
    if (!localStorage.getItem(STORAGE_KEYS.RESULTS)) {
      setStoredData(STORAGE_KEYS.RESULTS, INITIAL_RESULTS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.LESSON_PLANS)) {
      setStoredData(STORAGE_KEYS.LESSON_PLANS, INITIAL_LESSON_PLANS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.TIMETABLE)) {
      setStoredData(STORAGE_KEYS.TIMETABLE, INITIAL_TIMETABLE);
    }
    if (!localStorage.getItem(STORAGE_KEYS.TIMETABLE_GRID)) {
      const initialGrids: Record<string, TimetableGridRow[]> = {};
      OFFICIAL_SIX_CLASSES.forEach((c) => {
        initialGrids[c.id] = generateDefaultTimetableGridForClass(c.id);
      });
      setStoredData(STORAGE_KEYS.TIMETABLE_GRID, initialGrids);
    }
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      setStoredData(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.LANGUAGE)) {
      setStoredData(STORAGE_KEYS.LANGUAGE, 'en');
    }

    // Migrate & unify STAFF + OFFICIAL_TEACHERS into single centralized Staff Master Database
    const existingStaff = getStoredData<StaffMember[] | null>(STORAGE_KEYS.STAFF, null);
    const existingOfficial = getStoredData<StaffMember[] | null>(STORAGE_KEYS.OFFICIAL_TEACHERS, null);
    const seedList = existingStaff && existingStaff.length > 0 ? existingStaff : INITIAL_STAFF;
    const mergedMap = new Map<string, StaffMember>();

    const normalizeStaffMember = (member: StaffMember): StaffMember => {
      const chowkidar = isChowkidarStaff(member);
      let cat = member.staffCategory;
      if (chowkidar) {
        cat = 'Chowkidar';
      } else if (!cat) {
        const des = String(member.designation || '').toLowerCase();
        if (des.includes('head') || des.includes('psht') || des.includes('principal')) cat = 'Head Teacher';
        else if (des.includes('focal') || des.includes('spst')) cat = 'Focal Person';
        else cat = 'Other';
      }
      return {
        ...member,
        staffCategory: cat,
        classTeacherOf: chowkidar ? undefined : member.classTeacherOf,
        assignedClasses: chowkidar ? [] : member.assignedClasses || (member.classTeacherOf ? [member.classTeacherOf] : []),
        contactNo: member.contactNo || member.phone || '0333-0000000',
        phone: member.phone || member.contactNo || '0333-0000000',
        status: member.status || 'Active',
      };
    };

    seedList.forEach((m) => {
      const norm = normalizeStaffMember(m);
      const key = (norm.cnic || norm.personalNo || norm.id).toLowerCase().trim();
      mergedMap.set(key || norm.id, norm);
    });
    if (existingOfficial && existingOfficial.length > 0) {
      existingOfficial.forEach((m) => {
        const norm = normalizeStaffMember(m);
        const key = (norm.cnic || norm.personalNo || norm.id).toLowerCase().trim();
        if (!mergedMap.has(key || norm.id)) {
          mergedMap.set(key || norm.id, norm);
        }
      });
    }
    const unifiedStaff = Array.from(mergedMap.values());
    setStoredData(STORAGE_KEYS.STAFF, unifiedStaff);
    try {
      localStorage.removeItem(STORAGE_KEYS.OFFICIAL_TEACHERS);
    } catch {
      // ignore
    }

    if (!localStorage.getItem(STORAGE_KEYS.PTC_GRANT_RATES)) {
      setStoredData(STORAGE_KEYS.PTC_GRANT_RATES, DEFAULT_PTC_GRANT_RATES);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS)) {
      setStoredData(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, []);
    }

    if (!localStorage.getItem(STORAGE_KEYS.GALLERY)) {
      setStoredData(STORAGE_KEYS.GALLERY, INITIAL_GALLERY);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PTC_INFO)) {
      setStoredData(STORAGE_KEYS.PTC_INFO, INITIAL_PTC_INFO);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PTC_MEMBERS)) {
      setStoredData(STORAGE_KEYS.PTC_MEMBERS, INITIAL_PTC_MEMBERS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.PTC_TRANSACTIONS)) {
      setStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, INITIAL_PTC_TRANSACTIONS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.OFFICE_DOCS)) {
      setStoredData(STORAGE_KEYS.OFFICE_DOCS, INITIAL_OFFICE_DOCS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.BOOKS_DEMAND)) {
      setStoredData(STORAGE_KEYS.BOOKS_DEMAND, INITIAL_BOOKS_DEMAND);
    }
    if (!localStorage.getItem(STORAGE_KEYS.BASIC_FACILITIES)) {
      setStoredData(STORAGE_KEYS.BASIC_FACILITIES, INITIAL_BASIC_FACILITIES);
    }
    if (!localStorage.getItem(STORAGE_KEYS.DAILY_ENROLMENT)) {
      setStoredData(STORAGE_KEYS.DAILY_ENROLMENT, INITIAL_DAILY_ENROLMENT);
    }
    if (!localStorage.getItem(STORAGE_KEYS.MONTHLY_ENROLMENT)) {
      setStoredData(STORAGE_KEYS.MONTHLY_ENROLMENT, INITIAL_MONTHLY_ENROLMENT);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CLASS_ENROLMENT)) {
      setStoredData(STORAGE_KEYS.CLASS_ENROLMENT, INITIAL_CLASS_ENROLMENT);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CERTIFICATES)) {
      setStoredData(STORAGE_KEYS.CERTIFICATES, INITIAL_CERTIFICATES);
    }
    if (!localStorage.getItem(STORAGE_KEYS.STRUCK_OFF)) {
      setStoredData(STORAGE_KEYS.STRUCK_OFF, INITIAL_STRUCK_OFF);
    }
    if (!localStorage.getItem(STORAGE_KEYS.EXAM_PAPERS)) {
      setStoredData(STORAGE_KEYS.EXAM_PAPERS, INITIAL_EXAM_PAPERS);
    }
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMIZATION)) {
      setStoredData(STORAGE_KEYS.CUSTOMIZATION, DEFAULT_CUSTOMIZATION);
    }
    if (!localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS)) {
      setStoredData(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    }
    // Prompt 05: Safe non-destructive migration & verification merging Guides + Book Demand into Books & Guides
    runBooksGuidesPrompt05Migration();
    reclaimLocalStorageSpace();

    // Asynchronously compress any oversized base64 images stored in customization from previous sessions
    try {
      const rawCust = localStorage.getItem(STORAGE_KEYS.CUSTOMIZATION);
      if (rawCust && rawCust.length > 120000) {
        const parsedCust = JSON.parse(rawCust);
        void compressCustomizationImages(parsedCust).then((compressed) => {
          const compStr = JSON.stringify(compressed);
          if (compStr.length < rawCust.length) {
            memoryStorageCache.set(STORAGE_KEYS.CUSTOMIZATION, compStr);
            try {
              localStorage.setItem(STORAGE_KEYS.CUSTOMIZATION, compStr);
            } catch {
              // ignore
            }
          }
        });
      }
    } catch {
      // ignore
    }
  },

  // Classes CRUD
  getClasses(): SchoolClass[] {
    const raw = getStoredData(STORAGE_KEYS.CLASSES, INITIAL_CLASSES);
    return raw.filter((c) => c.id !== 'c-nursery');
  },
  saveClass(schoolClass: SchoolClass): void {
    const list = this.getClasses();
    const index = list.findIndex((c) => c.id === schoolClass.id);
    if (index >= 0) {
      list[index] = schoolClass;
    } else {
      list.push(schoolClass);
    }
    setStoredData(STORAGE_KEYS.CLASSES, list);
  },
  deleteClass(id: string): void {
    const list = this.getClasses().filter((c) => c.id !== id);
    setStoredData(STORAGE_KEYS.CLASSES, list);
  },

  // Books & Guides CRUD
  getBooks(): Book[] {
    const raw = getStoredData(STORAGE_KEYS.BOOKS, INITIAL_BOOKS);
    return raw.map((b) => ({
      ...b,
      className: b.className || b.classId,
      pages: b.pages || 96,
      fileUrl: b.fileUrl || b.pdfDataUrl || '',
    }));
  },
  saveBook(book: Book): void {
    const list = this.getBooks();
    // If file binary is safely stored in IndexedDB (storageFileId) and base64 exceeds 800KB,
    // trim duplicate oversized base64 copies from localStorage so save never hits QuotaExceededError
    const payloadSize = (book.fileUrl || book.pdfDataUrl || '').length;
    const bookToStore: Book =
      book.storageFileId && payloadSize > 800_000
        ? { ...book, fileUrl: undefined, pdfDataUrl: undefined }
        : {
            ...book,
            fileUrl: book.fileUrl || book.pdfDataUrl,
            pdfDataUrl: book.pdfDataUrl || book.fileUrl,
          };
    const index = list.findIndex((b) => b.id === book.id);
    if (index >= 0) {
      list[index] = bookToStore;
    } else {
      list.unshift(bookToStore);
    }
    setStoredData(STORAGE_KEYS.BOOKS, list);
  },
  deleteBook(id: string): void {
    const list = this.getBooks().filter((b) => b.id !== id);
    setStoredData(STORAGE_KEYS.BOOKS, list);
  },

  // Available Old Books CRUD
  getOldBooks(): OldBookStockItem[] {
    const raw = getStoredData(STORAGE_KEYS.OLD_BOOKS, INITIAL_OLD_BOOKS);
    return raw.map((b) => ({
      ...b,
      condition: (b.condition === 'Fair' || b.condition === 'Usable' ? b.condition : 'Good') as 'Good' | 'Fair' | 'Usable',
      conditionNote: b.conditionNote || b.condition || 'Good',
      remarks: b.remarks || b.conditionNote || 'Reusable stock',
      quantity: b.quantity ?? b.availableQty ?? 0,
      availableQty: b.availableQty ?? b.quantity ?? 0,
    }));
  },
  saveOldBook(item: OldBookStockItem): void {
    const list = this.getOldBooks();
    const index = list.findIndex((b) => b.id === item.id);
    if (index >= 0) {
      list[index] = item;
    } else {
      list.unshift(item);
    }
    setStoredData(STORAGE_KEYS.OLD_BOOKS, list);
  },
  deleteOldBook(id: string): void {
    const list = this.getOldBooks().filter((b) => b.id !== id);
    setStoredData(STORAGE_KEYS.OLD_BOOKS, list);
  },

  // KP Official Subjects CRUD
  getKpOfficialSubjects(): KpOfficialSubjectRecord[] {
    const raw = getStoredData(STORAGE_KEYS.KP_SUBJECTS, generateInitialKpOfficialSubjects());
    return raw.map((r) => ({
      ...r,
      classLabel: r.classLabel || r.className || 'Class 1',
      subjectLabel: r.subjectLabel || r.subject || 'Urdu',
      className: r.className || r.classLabel || 'Class 1',
      subject: r.subject || r.subjectLabel || 'Urdu',
    }));
  },
  saveKpOfficialSubject(record: KpOfficialSubjectRecord): void {
    const list = this.getKpOfficialSubjects();
    const index = list.findIndex((r) => r.id === record.id);
    if (index >= 0) {
      list[index] = record;
    } else {
      list.unshift(record);
    }
    setStoredData(STORAGE_KEYS.KP_SUBJECTS, list);
  },
  deleteKpOfficialSubject(id: string): void {
    const list = this.getKpOfficialSubjects().filter((r) => r.id !== id);
    setStoredData(STORAGE_KEYS.KP_SUBJECTS, list);
  },

  // Videos CRUD
  getVideos(): VideoItem[] {
    const raw = getStoredData(STORAGE_KEYS.VIDEOS, INITIAL_VIDEOS);
    return raw.map((v) => ({
      ...v,
      className: v.className || v.classId || 'Primary',
      duration: v.duration || '12:45',
      videoUrl: v.videoUrl || v.videoDataUrl || v.youtubeUrl || '',
    }));
  },
  saveVideo(video: VideoItem): void {
    const list = this.getVideos();
    const index = list.findIndex((v) => v.id === video.id);
    if (index >= 0) {
      list[index] = video;
    } else {
      list.unshift(video);
    }
    setStoredData(STORAGE_KEYS.VIDEOS, list);
  },
  deleteVideo(id: string): void {
    const list = this.getVideos().filter((v) => v.id !== id);
    setStoredData(STORAGE_KEYS.VIDEOS, list);
  },

  // Students & Admission Master Database CRUD (MODULE 02 — Centralized Single Source of Truth)
  getAllStudentsIncludingArchived(): Student[] {
    const raw = getStoredData(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    return raw.map((st, idx) => {
      const clsMeta = getClassMetaByIdOrName(st.classId);
      const normCat = normalizeEnrolmentType(st.enrolmentType || st.admissionCategory);
      const resolvedMobile = st.fatherMobile || st.contactNo || st.mobileNo || '';
      const resolvedPermanentAddr = st.permanentAddress ?? st.address ?? '';
      return {
        ...st,
        id: st.id || `s-auto-${idx + 1}`,
        rollNo: st.rollNo || String(idx + 1).padStart(2, '0'),
        admissionCategory: normCat,
        enrolmentType: normCat,
        className: st.className || clsMeta.displayName,
        fatherCnic: st.fatherCnic || '',
        fatherMobile: resolvedMobile,
        contactNo: resolvedMobile || '0333-0000000',
        mobileNo: resolvedMobile || '0333-0000000',
        permanentAddress: resolvedPermanentAddr,
        currentAddress: st.currentAddress || '',
        address: resolvedPermanentAddr || st.currentAddress || st.address || '',
        religion: st.religion || '',
        nation: st.nation || '',
        fatherJob: st.fatherJob || '',
        fatherSalary: st.fatherSalary || '',
        photoUrl: st.photoUrl || st.avatarUrl || '',
        avatarUrl: st.avatarUrl || st.photoUrl || '',
        status: st.isArchived ? 'Archived' : st.status || 'Active',
        isArchived: Boolean(st.isArchived || String(st.status || '').toLowerCase() === 'archived'),
        qrToken: buildStudentQrPayload({ id: st.id || `s-auto-${idx + 1}` }),
      };
    });
  },
  getStudents(): Student[] {
    return this.getAllStudentsIncludingArchived().filter((st) => !st.isArchived);
  },
  getArchivedStudents(): Student[] {
    return this.getAllStudentsIncludingArchived().filter((st) => Boolean(st.isArchived));
  },
  getActiveStudents(): Student[] {
    return this.getAllStudentsIncludingArchived().filter((st) => isActiveEnrolledStudent(st));
  },
  getStudentById(id: string): Student | undefined {
    return this.getAllStudentsIncludingArchived().find((st) => st.id === id);
  },
  getStudentsUnderAge(maxYears: number = 5, refDate: Date = new Date()): Student[] {
    return this.getActiveStudents().filter((st) => isStudentUnderAge(st.dob, maxYears, refDate));
  },
  resolveStudentByQrPayload(rawQr: string): Student | undefined {
    const candidates = extractQrLookupCandidates(rawQr).map((c) => c.toLowerCase());
    if (candidates.length === 0) return undefined;
    const activePool = this.getStudents();
    return activePool.find((s) => {
      const idLow = (s.id || '').toLowerCase();
      const admLow = (s.admissionNo || '').toLowerCase();
      const qrLow = (s.qrToken || '').toLowerCase();
      const legacyQr = `gpsc-qr-${admLow}`;
      return candidates.some(
        (cand) =>
          cand === idLow ||
          cand === admLow ||
          cand === qrLow ||
          cand === legacyQr
      );
    });
  },
  getUsedAdmissionNumbers(): string[] {
    const stored = getStoredData<string[]>(STORAGE_KEYS.USED_ADMISSION_NUMBERS, []);
    const allStudents = this.getAllStudentsIncludingArchived();
    const set = new Set<string>(
      stored.map((x) => String(x || '').trim().toUpperCase()).filter(Boolean)
    );
    allStudents.forEach((s) => {
      if (s.admissionNo) set.add(s.admissionNo.trim().toUpperCase());
    });
    return Array.from(set);
  },
  registerUsedAdmissionNumber(admissionNo: string): void {
    const clean = String(admissionNo || '').trim().toUpperCase();
    if (!clean) return;
    const set = new Set<string>(this.getUsedAdmissionNumbers());
    set.add(clean);
    setStoredData(STORAGE_KEYS.USED_ADMISSION_NUMBERS, Array.from(set));
  },
  isAdmissionNoTaken(admissionNo: string, excludeStudentId?: string): boolean {
    const target = String(admissionNo || '').trim().toUpperCase();
    if (!target) return false;
    const allStudents = this.getAllStudentsIncludingArchived();
    const matchedStudent = allStudents.find(
      (s) => (s.admissionNo || '').trim().toUpperCase() === target
    );
    if (matchedStudent) {
      return excludeStudentId ? matchedStudent.id !== excludeStudentId : true;
    }
    // Check historical/archived registry so deleted numbers are never reused
    const used = this.getUsedAdmissionNumbers();
    if (!used.includes(target)) return false;
    if (excludeStudentId) {
      const ownRecord = allStudents.find((s) => s.id === excludeStudentId);
      if (ownRecord && (ownRecord.admissionNo || '').trim().toUpperCase() === target) {
        return false;
      }
    }
    return true;
  },
  isValidFourDigitAdmissionNo(value: string): boolean {
    const clean = String(value || '').trim();
    if (!/^\d{4}$/.test(clean)) return false;
    const num = parseInt(clean, 10);
    return num >= 1 && num <= 9999;
  },
  getNextAvailableFourDigitAdmissionNo(excludeSessionId?: string): string {
    const seqRaw = localStorage.getItem('gps_chambai_adm_seq_next');
    let candidateNum = seqRaw ? parseInt(seqRaw, 10) : 3244;
    if (Number.isNaN(candidateNum) || candidateNum < 1) {
      candidateNum = 3244;
    }

    const usedSet = new Set<string>(
      this.getUsedAdmissionNumbers().map((x) => String(x || '').trim().toUpperCase())
    );
    this.getAllStudentsIncludingArchived().forEach((s) => {
      const adm = String(s.admissionNo || '').trim().toUpperCase();
      if (adm) usedSet.add(adm);
      if (/^\d{4}$/.test(adm)) {
        const val = parseInt(adm, 10);
        if (!Number.isNaN(val) && val >= candidateNum) {
          candidateNum = val + 1;
        }
      }
    });

    try {
      const locksRaw = localStorage.getItem('gps_chambai_adm_session_locks');
      const locks: Record<string, string> = locksRaw ? JSON.parse(locksRaw) : {};
      Object.entries(locks).forEach(([sess, lockedNo]) => {
        if (sess !== excludeSessionId && lockedNo) {
          usedSet.add(String(lockedNo).trim().toUpperCase());
        }
      });
    } catch {
      // ignore lock parse errors
    }

    while (candidateNum <= 9999) {
      const formatted = String(candidateNum).padStart(4, '0');
      if (!usedSet.has(formatted)) {
        return formatted;
      }
      candidateNum += 1;
    }
    return String(candidateNum);
  },
  reserveAdmissionNoForSession(sessionId: string): string {
    const nextVal = this.getNextAvailableFourDigitAdmissionNo(sessionId);
    try {
      const locksRaw = localStorage.getItem('gps_chambai_adm_session_locks');
      const locks: Record<string, string> = locksRaw ? JSON.parse(locksRaw) : {};
      locks[sessionId] = nextVal;
      localStorage.setItem('gps_chambai_adm_session_locks', JSON.stringify(locks));
    } catch {
      // ignore storage lock error
    }
    return nextVal;
  },
  releaseAdmissionNoSession(sessionId: string): void {
    if (!sessionId) return;
    try {
      const locksRaw = localStorage.getItem('gps_chambai_adm_session_locks');
      if (!locksRaw) return;
      const locks: Record<string, string> = JSON.parse(locksRaw);
      if (locks[sessionId]) {
        delete locks[sessionId];
        localStorage.setItem('gps_chambai_adm_session_locks', JSON.stringify(locks));
      }
    } catch {
      // ignore
    }
  },
  setAdmissionSequenceNextValue(nextNumber: number): {
    ok: boolean;
    nextValue?: string;
    error?: string;
  } {
    if (Number.isNaN(nextNumber) || nextNumber < 1 || nextNumber > 9999) {
      return { ok: false, error: 'Sequence number must be between 0001 and 9999.' };
    }
    const formatted = String(nextNumber).padStart(4, '0');
    localStorage.setItem('gps_chambai_adm_seq_next', String(nextNumber));
    const available = this.isAdmissionNoTaken(formatted)
      ? this.getNextAvailableFourDigitAdmissionNo()
      : formatted;
    localStorage.setItem('gps_chambai_adm_seq_next', String(parseInt(available, 10)));
    return { ok: true, nextValue: available };
  },
  recordConfirmedFourDigitAdmissionNo(admissionNo: string, sessionId?: string): void {
    const clean = String(admissionNo || '').trim();
    if (clean) {
      this.registerUsedAdmissionNumber(clean);
      if (/^\d{4}$/.test(clean)) {
        const val = parseInt(clean, 10);
        const seqRaw = localStorage.getItem('gps_chambai_adm_seq_next');
        const currentSeq = seqRaw ? parseInt(seqRaw, 10) : 3244;
        if (!Number.isNaN(val) && (Number.isNaN(currentSeq) || val >= currentSeq)) {
          localStorage.setItem('gps_chambai_adm_seq_next', String(val + 1));
        }
      }
    }
    if (sessionId) {
      this.releaseAdmissionNoSession(sessionId);
    }
  },
  validateAdmissionNoForSave(
    admissionNo: string,
    options?: { editingStudent?: Student | null; sessionId?: string }
  ): { valid: boolean; error?: string; suggestedNext?: string } {
    const clean = String(admissionNo || '').trim();
    if (!clean) {
      const suggested = this.getNextAvailableFourDigitAdmissionNo(options?.sessionId);
      return {
        valid: false,
        error: 'Admission Number is required.',
        suggestedNext: suggested,
      };
    }
    const existingStudent = options?.editingStudent;
    const isUnchangedExisting =
      existingStudent &&
      String(existingStudent.admissionNo || '').trim().toUpperCase() === clean.toUpperCase();

    if (!isUnchangedExisting && !this.isValidFourDigitAdmissionNo(clean)) {
      const suggested = this.getNextAvailableFourDigitAdmissionNo(options?.sessionId);
      return {
        valid: false,
        error: 'Admission Number must be a 4-digit number (e.g., 3244).',
        suggestedNext: suggested,
      };
    }

    if (this.isAdmissionNoTaken(clean, existingStudent?.id)) {
      const suggested = this.getNextAvailableFourDigitAdmissionNo(options?.sessionId);
      return {
        valid: false,
        error: `Admission Number "${clean}" is already assigned or historically used. Next available: ${suggested}.`,
        suggestedNext: suggested,
      };
    }

    return { valid: true };
  },
  isActiveRollNoTaken(classId: string, rollNo: string, excludeStudentId?: string): boolean {
    const normTarget = String(rollNo || '').trim().replace(/^0+(?=\d)/, '').toLowerCase();
    if (!normTarget) return false;
    const classActive = this.getActiveStudents().filter((s) => s.classId === classId);
    return classActive.some((s) => {
      if (excludeStudentId && s.id === excludeStudentId) return false;
      const normExisting = String(s.rollNo || '').trim().replace(/^0+(?=\d)/, '').toLowerCase();
      return normExisting === normTarget;
    });
  },
  saveStudent(student: Student): void {
    const list = this.getAllStudentsIncludingArchived();
    const index = list.findIndex((s) => s.id === student.id);
    const clsMeta = getClassMetaByIdOrName(student.classId);
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.split('T')[0];

    let classHistory = Array.isArray(student.classHistory) ? [...student.classHistory] : [];
    if (index >= 0) {
      const prev = list[index];
      if (!classHistory.length && Array.isArray(prev.classHistory)) {
        classHistory = [...prev.classHistory];
      }
      // Preserve historical class & roll number record when student moves/promotes to a different class
      if (prev.classId && student.classId && prev.classId !== student.classId) {
        const prevMeta = getClassMetaByIdOrName(prev.classId);
        if (classHistory.length === 0) {
          classHistory.push({
            classId: prev.classId,
            className: prev.className || prevMeta.displayName,
            rollNo: prev.rollNo,
            fromDate: prev.admissionDate || todayStr,
            toDate: todayStr,
            remarks: 'Previous class preserved automatically',
          });
        } else {
          const last = classHistory[classHistory.length - 1];
          if (!last.toDate) last.toDate = todayStr;
          if (!last.rollNo && prev.rollNo) last.rollNo = prev.rollNo;
        }
        classHistory.push({
          classId: student.classId,
          className: clsMeta.displayName,
          rollNo: student.rollNo,
          fromDate: todayStr,
          remarks: 'Updated class assignment',
        });
      }
    } else if (classHistory.length === 0) {
      classHistory.push({
        classId: student.classId,
        className: clsMeta.displayName,
        rollNo: student.rollNo,
        fromDate: student.admissionDate || todayStr,
        remarks: 'Initial admission',
      });
    }

    const normCat = normalizeEnrolmentType(student.enrolmentType || student.admissionCategory);
    const resolvedMobile = (student.fatherMobile || student.contactNo || student.mobileNo || '').trim();
    const resolvedPermAddr = (student.permanentAddress ?? student.address ?? '').trim();
    const resolvedCurrAddr = (student.currentAddress ?? '').trim();
    const resolvedId = student.id || `st-${Date.now()}`;
    const prevRec = index >= 0 ? list[index] : undefined;
    const resolvedAdmNo = String(student.admissionNo || '').trim() || this.generateNextAdmissionNo();
    const existingAdmHistory: StudentAdmissionHistoryEntry[] = Array.isArray(student.admissionHistory)
      ? [...student.admissionHistory]
      : Array.isArray(prevRec?.admissionHistory)
        ? [...prevRec.admissionHistory]
        : [];
    if (existingAdmHistory.length === 0) {
      existingAdmHistory.push({
        id: `admh-${resolvedId}-init`,
        admissionNo: prevRec?.originalAdmissionNo || resolvedAdmNo,
        admissionDate: prevRec?.originalAdmissionDate || student.admissionDate || todayStr,
        classId: prevRec?.originalClassId || student.classId,
        className: prevRec?.originalClassName || clsMeta.displayName,
        rollNo: prevRec?.rollNo || student.rollNo,
        type: 'initial',
        remarks: 'Initial Admission Record',
        recordedAt: prevRec?.createdAt || nowIso,
      });
    }

    const normalizedStudent: Student = {
      ...student,
      id: resolvedId,
      admissionNo: resolvedAdmNo,
      className: clsMeta.displayName,
      admissionCategory: normCat,
      enrolmentType: normCat,
      fatherMobile: resolvedMobile,
      contactNo: resolvedMobile || '0333-0000000',
      mobileNo: resolvedMobile || '0333-0000000',
      permanentAddress: resolvedPermAddr,
      currentAddress: resolvedCurrAddr,
      address: resolvedPermAddr || resolvedCurrAddr || '',
      religion: (student.religion || '').trim(),
      nation: (student.nation || '').trim(),
      fatherJob: (student.fatherJob || '').trim(),
      fatherSalary: (student.fatherSalary || '').trim(),
      photoUrl: student.photoUrl || student.avatarUrl || '',
      avatarUrl: student.avatarUrl || student.photoUrl || '',
      qrToken: buildStudentQrPayload({ id: resolvedId }),
      status: student.isArchived ? 'Archived' : student.status || 'Active',
      isArchived: Boolean(student.isArchived),
      classHistory,
      originalAdmissionNo: prevRec?.originalAdmissionNo || student.originalAdmissionNo || resolvedAdmNo,
      originalAdmissionDate: prevRec?.originalAdmissionDate || student.originalAdmissionDate || student.admissionDate || todayStr,
      originalClassId: prevRec?.originalClassId || student.originalClassId || student.classId,
      originalClassName: prevRec?.originalClassName || student.originalClassName || clsMeta.displayName,
      admissionHistory: existingAdmHistory,
      createdAt: student.createdAt || prevRec?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (index >= 0) {
      list[index] = normalizedStudent;
    } else {
      list.unshift(normalizedStudent);
    }
    setStoredData(STORAGE_KEYS.STUDENTS, list);
    this.registerUsedAdmissionNumber(normalizedStudent.admissionNo);

    // Cascade student profile updates across linked live modules WITHOUT altering historical exam marks/classes/rollNos
    try {
      // 1. Sync WhatsApp parent contact directory for this studentId
      const waSettings = this.getWhatsAppSettings();
      const parentPhone = normalizedStudent.parentWhatsApp || normalizedStudent.fatherMobile || normalizedStudent.contactNo || normalizedStudent.mobileNo || '';
      const existingParentIdx = waSettings.parents.findIndex((p) => p.studentId === normalizedStudent.id);
      if (existingParentIdx >= 0) {
        waSettings.parents[existingParentIdx] = {
          ...waSettings.parents[existingParentIdx],
          studentName: normalizedStudent.name,
          parentName: normalizedStudent.fatherName,
          className: clsMeta.displayName,
          phone: parentPhone || waSettings.parents[existingParentIdx].phone,
        };
      } else if (parentPhone) {
        waSettings.parents.push({
          id: `wp-${normalizedStudent.id}`,
          studentId: normalizedStudent.id,
          studentName: normalizedStudent.name,
          parentName: normalizedStudent.fatherName,
          className: clsMeta.displayName,
          phone: parentPhone,
        });
      }
      this.saveWhatsAppSettings(waSettings);

      // 2. Sync student name/father name on linked certificates (preserving historical dates/classes)
      const certs = this.getCertificates();
      let certsChanged = false;
      const updatedCerts = certs.map((c) => {
        if (c.studentId === normalizedStudent.id) {
          certsChanged = true;
          return {
            ...c,
            studentName: normalizedStudent.name,
            fatherName: normalizedStudent.fatherName,
            admissionNo: normalizedStudent.admissionNo,
          };
        }
        return c;
      });
      if (certsChanged) {
        setStoredData(STORAGE_KEYS.CERTIFICATES, updatedCerts);
      }

      // 3. Sync student name/father name on ExamResults while strictly preserving historical classId, rollNo & subject marks
      const rawResults = getStoredData<ExamResult[]>(STORAGE_KEYS.RESULTS, INITIAL_RESULTS);
      let resultsChanged = false;
      const syncedResults = rawResults.map((r) => {
        if (r.studentId === normalizedStudent.id) {
          resultsChanged = true;
          return {
            ...r,
            studentName: normalizedStudent.name,
            fatherName: normalizedStudent.fatherName,
            // Intentionally do NOT overwrite r.classId, r.rollNo, or r.subjects (preserves historical class exam record)
          };
        }
        return r;
      });
      if (resultsChanged) {
        setStoredData(STORAGE_KEYS.RESULTS, syncedResults);
        safeDispatchEvent('gps-results-updated');
      }

      // 4. Auto-sync admitted student into Daily Enrollment & Monthly New Admission (idempotent per student)
      if (!normalizedStudent.isArchived) {
        const admDateStr = (normalizedStudent.admissionDate || todayStr).slice(0, 10);
        const studentGender: 'Male' | 'Female' =
          normalizedStudent.gender === 'F' || normalizedStudent.gender === 'Female'
            ? 'Female'
            : 'Male';
        const dailyId = `der-adm-${normalizedStudent.id}`;
        const existingDaily = this.getDailyEnrollmentRecords();
        const dailyIdx = existingDaily.findIndex((r) => r.id === dailyId);

        if (index < 0 || dailyIdx >= 0) {
          const syncedDailyRec: DailyEnrollmentRecord = {
            id: dailyId,
            enrollmentDate: admDateStr,
            admissionNo: normalizedStudent.admissionNo,
            studentName: normalizedStudent.name,
            fatherName: normalizedStudent.fatherName,
            gender: studentGender,
            classId: clsMeta.id,
            className: clsMeta.displayName,
            category: normCat,
            freshCount: normCat === 'F' ? 1 : 0,
            govtCount: normCat === 'G' ? 1 : 0,
            privateCount: normCat === 'P' ? 1 : 0,
            dropoutCount: normCat === 'D' ? 1 : 0,
            previousSchool:
              dailyIdx >= 0
                ? existingDaily[dailyIdx].previousSchool || 'Direct Admission'
                : 'Direct Admission',
            remarks: `Auto-synced from Admission #${normalizedStudent.admissionNo}`,
            createdAt:
              dailyIdx >= 0
                ? existingDaily[dailyIdx].createdAt
                : normalizedStudent.createdAt || nowIso,
          };
          if (dailyIdx >= 0) {
            existingDaily[dailyIdx] = syncedDailyRec;
          } else {
            existingDaily.unshift(syncedDailyRec);
          }
          setStoredData(STORAGE_KEYS.DAILY_ENROLLMENT_RECORDS, existingDaily);
          if (index < 0) {
            try {
              localStorage.setItem('gps_chambai_daily_enrollment_active_date', admDateStr);
            } catch {
              // ignore
            }
          }
          safeDispatchEvent('gps-daily-enrollment-updated');
        }

        if (index < 0) {
          const SYNCED_IDS_KEY = 'gps_monthly_adm_synced_ids_v1';
          let syncedIds: string[] = [];
          try {
            const rawSynced = localStorage.getItem(SYNCED_IDS_KEY);
            syncedIds = rawSynced ? JSON.parse(rawSynced) : [];
          } catch {
            syncedIds = [];
          }

          if (!syncedIds.includes(normalizedStudent.id)) {
            const admMonthKey = /^\d{4}-\d{2}/.test(admDateStr)
              ? admDateStr.slice(0, 7)
              : todayStr.slice(0, 7);
            const sheet = this.getMonthlyNewAdmissionSheet(admMonthKey);
            const mNum = Number(admMonthKey.split('-')[1]) || new Date().getMonth() + 1;
            const colIdx = Math.max(0, Math.min(11, mNum >= 4 ? mNum - 4 : mNum + 8));

            let matchedBlkIdx = (sheet.classBlocks || []).findIndex((blk) => {
              if (clsMeta.id === 'c-kachi') {
                return blk.classLabel.toUpperCase().trim() === 'N' || blk.classId === 'c-kachi';
              }
              return (
                blk.classId === clsMeta.id ||
                getClassMetaByIdOrName(blk.classId || blk.classLabel).id === clsMeta.id
              );
            });
            if (matchedBlkIdx < 0 && sheet.classBlocks && sheet.classBlocks.length > 0) {
              matchedBlkIdx = 0;
            }

            const updatedBlocks = (sheet.classBlocks || []).map((blk, bIdx) => {
              if (bIdx !== matchedBlkIdx || blk.categories.length === 0) return blk;
              let targetCatIdx = blk.categories.findIndex((cat) => {
                const lower = cat.label.toLowerCase();
                if (normCat === 'F') return lower.includes('fresh');
                if (normCat === 'P') return lower.includes('private') || lower.includes('non-ese');
                if (normCat === 'G') return lower.includes('govt') || lower.includes('esed');
                return lower.includes('dropout') || lower.includes('re-admit');
              });
              if (targetCatIdx < 0) targetCatIdx = 0;
              return {
                ...blk,
                categories: blk.categories.map((cat, cIdx) => {
                  if (cIdx !== targetCatIdx) return cat;
                  const nextVals = [...cat.monthValues];
                  const curVal = parseFloat(String(nextVals[colIdx] ?? '').trim());
                  nextVals[colIdx] = String((Number.isFinite(curVal) ? Math.max(0, curVal) : 0) + 1);
                  return { ...cat, monthValues: nextVals };
                }),
              };
            });

            const updatedRows = (sheet.rows || []).map((row) => {
              if (row.classId !== clsMeta.id) return row;
              const freshF = row.freshF + (normCat === 'F' ? 1 : 0);
              const govtG = row.govtG + (normCat === 'G' ? 1 : 0);
              const privateP = row.privateP + (normCat === 'P' ? 1 : 0);
              const dropoutD = row.dropoutD + (normCat === 'D' ? 1 : 0);
              const newAdmissionTotal = row.newAdmissionTotal + 1;
              return {
                ...row,
                freshF,
                govtG,
                privateP,
                dropoutD,
                newAdmissionTotal,
                currentTotal: row.currentTotal + 1,
                boysCount: row.boysCount + (studentGender === 'Male' ? 1 : 0),
                girlsCount: row.girlsCount + (studentGender === 'Female' ? 1 : 0),
              };
            });

            this.saveMonthlyNewAdmissionSheet({
              ...sheet,
              activeMonthIndex: colIdx,
              classBlocks: updatedBlocks,
              rows: updatedRows,
            });
            try {
              localStorage.setItem(
                SYNCED_IDS_KEY,
                JSON.stringify([...syncedIds, normalizedStudent.id])
              );
            } catch {
              // ignore
            }
          }
        }
      }
    } catch {
      // ignore non-critical cascade errors
    }

    safeDispatchEvent('gps-students-updated');
  },
  saveStudents(students: Student[]): void {
    setStoredData(STORAGE_KEYS.STUDENTS, students);
    students.forEach((s) => {
      if (s.admissionNo) this.registerUsedAdmissionNumber(s.admissionNo);
    });
    safeDispatchEvent('gps-students-updated');
  },
  archiveStudent(id: string, reason: string = 'Archived via Admission Module'): boolean {
    const list = this.getAllStudentsIncludingArchived();
    const index = list.findIndex((s) => s.id === id);
    if (index < 0) return false;
    const target = list[index];
    this.registerUsedAdmissionNumber(target.admissionNo);
    const nowIso = new Date().toISOString();
    list[index] = {
      ...target,
      isArchived: true,
      status: 'Archived',
      archivedAt: nowIso,
      archiveReason: reason,
      updatedAt: nowIso,
    };
    setStoredData(STORAGE_KEYS.STUDENTS, list);
    safeDispatchEvent('gps-students-updated');
    return true;
  },
  deleteStudent(id: string): void {
    // Safe Archive / Soft-Delete: preserves academic history, certificates, exam results,
    // and registers the Admission Number permanently so it is never reused.
    this.archiveStudent(id, 'Deleted from Admission Module (Archived)');
  },
  generateNextAdmissionNo(): string {
    const year = new Date().getFullYear();
    const used = this.getUsedAdmissionNumbers();
    let maxSeq = 0;
    used.forEach((adm) => {
      const m = /(\d+)\s*$/.exec(adm);
      if (m) {
        const val = parseInt(m[1], 10);
        if (!Number.isNaN(val) && val > maxSeq) {
          maxSeq = val;
        }
      }
    });
    let nextSeq = maxSeq + 1;
    let candidate = `GPS-${year}-${String(nextSeq).padStart(3, '0')}`;
    const usedSet = new Set(used);
    while (usedSet.has(candidate.toUpperCase())) {
      nextSeq += 1;
      candidate = `GPS-${year}-${String(nextSeq).padStart(3, '0')}`;
    }
    return candidate;
  },
  generateNextRollNo(classId: string, excludeStudentId?: string): string {
    const classStudents = this.getActiveStudents().filter(
      (s) => s.classId === classId && (!excludeStudentId || s.id !== excludeStudentId)
    );
    let maxRoll = 0;
    const takenNums = new Set<number>();
    classStudents.forEach((s) => {
      const parsed = parseInt(String(s.rollNo || '').replace(/\D/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > 0) {
        takenNums.add(parsed);
        if (parsed > maxRoll) maxRoll = parsed;
      }
    });
    let next = maxRoll + 1;
    while (takenNums.has(next)) {
      next += 1;
    }
    return String(next).padStart(2, '0');
  },

  // Attendance CRUD
  getAttendance(): AttendanceRecord[] {
    const raw = getStoredData(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE);
    return raw.map((a) => ({
      ...a,
      records:
        a.records ||
        (a.studentId
          ? { [a.studentId]: a.status === 'Present' || a.status === 'Late' ? 'P' : a.status === 'Leave' ? 'L' : 'A' }
          : {}),
      sessions: a.sessions ? { ...a.sessions } : undefined,
    }));
  },
  saveAttendanceRecord(record: AttendanceRecord): void {
    const list = this.getAttendance();
    const nowIso = new Date().toISOString();
    const normalizeSingleStudent = Boolean(record.studentId && !record.records);

    if (normalizeSingleStudent && record.studentId) {
      // Merge into canonical class-date record so there are never duplicate entries per (studentId, classId, date)
      const code =
        record.status === 'Present' || record.status === 'Late'
          ? 'P'
          : record.status === 'Leave'
            ? 'L'
            : 'A';
      const filtered = list.filter(
        (a) => !(a.studentId === record.studentId && a.date === record.date && a.classId === record.classId)
      );
      const classIdx = filtered.findIndex(
        (a) => !a.studentId && a.classId === record.classId && a.date === record.date
      );
      if (classIdx >= 0) {
        const existing = filtered[classIdx];
        filtered[classIdx] = {
          ...existing,
          records: { ...(existing.records || {}), [record.studentId]: code },
          sessions: {
            ...(existing.sessions || {}),
            [record.studentId]: record.sessions?.[record.studentId] || {
              morning: code,
              afterBreak: code,
              updatedAt: nowIso,
            },
          },
          notes: record.notes || existing.notes,
          updatedAt: nowIso,
        };
      } else {
        filtered.push({
          id: `att-${record.classId}-${record.date}`,
          classId: record.classId,
          date: record.date,
          records: { [record.studentId]: code },
          sessions: {
            [record.studentId]: record.sessions?.[record.studentId] || {
              morning: code,
              afterBreak: code,
              updatedAt: nowIso,
            },
          },
          notes: record.notes,
          updatedAt: nowIso,
        });
      }
      setStoredData(STORAGE_KEYS.ATTENDANCE, filtered);
      safeDispatchEvent('gps-attendance-updated');
      return;
    }

    const index = list.findIndex(
      (a) =>
        (record.studentId && a.studentId === record.studentId && a.date === record.date && a.classId === record.classId) ||
        (!record.studentId && !a.studentId && a.classId === record.classId && a.date === record.date)
    );
    if (index >= 0) {
      const existing = list[index];
      list[index] = {
        ...existing,
        ...record,
        records: record.records ?? existing.records ?? {},
        sessions: record.sessions ?? existing.sessions,
        updatedAt: nowIso,
      };
    } else {
      list.push({
        ...record,
        updatedAt: nowIso,
      });
    }
    setStoredData(STORAGE_KEYS.ATTENDANCE, list);
    safeDispatchEvent('gps-attendance-updated');
  },
  saveBatchAttendance(records: AttendanceRecord[]): void {
    records.forEach((newRec) => {
      this.saveAttendanceRecord(newRec);
    });
  },

  // Exam Results CRUD
  getResults(): ExamResult[] {
    const raw = getStoredData(STORAGE_KEYS.RESULTS, INITIAL_RESULTS);
    const students = this.getAllStudentsIncludingArchived();
    return raw.map((r, idx) => {
      const st = students.find((s) => s.id === r.studentId);
      const rawSubs = r.subjects && r.subjects.length > 0 ? r.subjects : r.subjectMarks || [];
      const subjects = rawSubs.map((sm: any) => {
        const name = sm.subjectName || sm.subject || 'Subject';
        const tot = Number(sm.totalMarks ?? sm.maxMarks ?? sm.total ?? 100);
        const obt = Number(sm.obtainedMarks ?? sm.obtained ?? 0);
        return {
          subjectName: name,
          subject: name,
          totalMarks: tot,
          total: tot,
          obtainedMarks: obt,
          obtained: obt,
        };
      });
      const subjectMarks = subjects.map((s) => ({
        subject: s.subjectName,
        subjectName: s.subjectName,
        maxMarks: s.totalMarks,
        totalMarks: s.totalMarks,
        obtainedMarks: s.obtainedMarks,
      }));
      return {
        ...r,
        studentName: r.studentName || st?.name || 'Registered Student',
        fatherName: r.fatherName || st?.fatherName || '—',
        rollNo: r.rollNo || st?.rollNo || String(idx + 1).padStart(2, '0'),
        examTerm: r.examTerm || r.examName || '1st Semester',
        examName: r.examName || r.examTerm || '1st Semester',
        academicYear: r.academicYear || '2025-26',
        subjects,
        subjectMarks,
        totalMarks: r.totalMarks ?? r.totalMaxMarks ?? 500,
        totalMaxMarks: r.totalMaxMarks ?? r.totalMarks ?? 500,
        obtainedMarks: r.obtainedMarks ?? r.totalObtainedMarks ?? 0,
        totalObtainedMarks: r.totalObtainedMarks ?? r.obtainedMarks ?? 0,
        positionInClass: String(r.positionInClass || `${idx + 1}st`),
      };
    });
  },
  saveResult(result: ExamResult): void {
    const list = this.getResults();
    const index = list.findIndex((r) => r.id === result.id);
    if (index >= 0) {
      list[index] = result;
    } else {
      list.unshift(result);
    }
    setStoredData(STORAGE_KEYS.RESULTS, list);
    safeDispatchEvent('gps-results-updated');
  },
  deleteResult(id: string): void {
    const list = this.getResults().filter((r) => r.id !== id);
    setStoredData(STORAGE_KEYS.RESULTS, list);
    safeDispatchEvent('gps-results-updated');
  },

  // Lesson Plans CRUD
  getLessonPlans(): LessonPlan[] {
    const raw = getStoredData(STORAGE_KEYS.LESSON_PLANS, INITIAL_LESSON_PLANS);
    return raw.map((p, idx) => ({
      ...p,
      className: p.className || p.classId || 'Class 3',
      week: p.week || `Week ${idx + 1}`,
      slo: p.slo || p.learningObjectives || '',
      learningObjectives: p.learningObjectives || p.slo || '',
    }));
  },
  saveLessonPlan(plan: LessonPlan): void {
    const list = this.getLessonPlans();
    const index = list.findIndex((p) => p.id === plan.id);
    if (index >= 0) {
      list[index] = plan;
    } else {
      list.unshift(plan);
    }
    setStoredData(STORAGE_KEYS.LESSON_PLANS, list);
  },
  deleteLessonPlan(id: string): void {
    const list = this.getLessonPlans().filter((p) => p.id !== id);
    setStoredData(STORAGE_KEYS.LESSON_PLANS, list);
  },

  // Timetable Slots & 7-Period Matrix Grid CRUD
  getTimetable(): TimetableSlot[] {
    return getStoredData(STORAGE_KEYS.TIMETABLE, INITIAL_TIMETABLE);
  },
  saveTimetableSlot(slot: TimetableSlot): void {
    const list = this.getTimetable();
    const index = list.findIndex((s) => s.id === slot.id);
    if (index >= 0) {
      list[index] = slot;
    } else {
      list.push(slot);
    }
    setStoredData(STORAGE_KEYS.TIMETABLE, list);
  },
  deleteTimetableSlot(id: string): void {
    const list = this.getTimetable().filter((s) => s.id !== id);
    setStoredData(STORAGE_KEYS.TIMETABLE, list);
  },
  getTimetableGridForClass(classId: string): TimetableGridRow[] {
    const allGrids = getStoredData<Record<string, TimetableGridRow[]>>(STORAGE_KEYS.TIMETABLE_GRID, {});
    if (!allGrids[classId] || !Array.isArray(allGrids[classId]) || allGrids[classId].length < 7) {
      allGrids[classId] = generateDefaultTimetableGridForClass(classId);
      setStoredData(STORAGE_KEYS.TIMETABLE_GRID, allGrids);
    }
    return allGrids[classId].map((row) => {
      const p1 = row.period1 ?? row.periods?.[1] ?? 'Urdu';
      const p2 = row.period2 ?? row.periods?.[2] ?? 'English';
      const p3 = row.period3 ?? row.periods?.[3] ?? 'Mathematics';
      const p4 = row.period4 ?? row.periods?.[4] ?? 'General Science';
      const p5 = row.period5 ?? row.periods?.[5] ?? 'Islamiat';
      const p6 = row.period6 ?? row.periods?.[6] ?? 'Pashto';
      const p7 = row.period7 ?? row.periods?.[7] ?? 'Nazra Quran';
      return {
        ...row,
        period1: p1,
        period2: p2,
        period3: p3,
        period4: p4,
        period5: p5,
        period6: p6,
        period7: p7,
        periods: { 1: p1, 2: p2, 3: p3, 4: p4, 5: p5, 6: p6, 7: p7 },
      };
    });
  },
  saveTimetableGridForClass(classId: string, rows: TimetableGridRow[]): void {
    const allGrids = getStoredData<Record<string, TimetableGridRow[]>>(STORAGE_KEYS.TIMETABLE_GRID, {});
    allGrids[classId] = rows;
    setStoredData(STORAGE_KEYS.TIMETABLE_GRID, allGrids);
  },

  // Settings
  getSettings(): SchoolSettings {
    return getStoredData(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  },
  saveSettings(settings: SchoolSettings): void {
    setStoredData(STORAGE_KEYS.SETTINGS, settings);
  },

  // Staff Directory Master Database CRUD (MODULE 03 — Centralized Staff + Chowkidar Rule)
  isChowkidarStaff(member: Pick<StaffMember, 'designation' | 'staffCategory'> | null | undefined): boolean {
    return isChowkidarStaff(member);
  },
  getStaff(): StaffMember[] {
    const raw = getStoredData<StaffMember[]>(STORAGE_KEYS.STAFF, INITIAL_STAFF);
    return raw.map((s) => {
      const chowkidar = isChowkidarStaff(s);
      return {
        ...s,
        fatherName: s.fatherName || 'Haji Abdul Kareem',
        bps: Number(s.bps) || (s.designation === 'PSHT' ? 16 : s.designation === 'SPST' ? 15 : chowkidar ? 3 : 14),
        staffCategory: chowkidar ? 'Chowkidar' : s.staffCategory || 'Other',
        // Special Chowkidar Rule: Chowkidar must NEVER have a class assignment
        classTeacherOf: chowkidar ? undefined : (s.classTeacherOf || s.assignedClasses?.[0] || ''),
        assignedClasses: chowkidar ? [] : (s.assignedClasses || (s.classTeacherOf ? [s.classTeacherOf] : [])),
        contactNo: s.contactNo || s.phone || '0333-0000000',
        phone: s.phone || s.contactNo || '0333-0000000',
        photoUrl: s.photoUrl || '',
        status: s.status || 'Active',
      };
    });
  },
  getStaffById(id: string): StaffMember | undefined {
    return this.getStaff().find((s) => s.id === id);
  },
  // Teaching staff ONLY — strictly excludes Chowkidar from Teacher/Class Allocation lists
  getTeachingStaff(): StaffMember[] {
    return this.getStaff().filter(
      (s) => !isChowkidarStaff(s) && String(s.status || 'Active').toLowerCase() === 'active'
    );
  },
  saveStaff(member: StaffMember): void {
    const list = this.getStaff();
    const chowkidar = isChowkidarStaff(member);
    const normalized: StaffMember = {
      ...member,
      staffCategory: chowkidar ? 'Chowkidar' : member.staffCategory || 'Other',
      classTeacherOf: chowkidar ? undefined : member.classTeacherOf || undefined,
      assignedClasses: chowkidar ? [] : member.assignedClasses || (member.classTeacherOf ? [member.classTeacherOf] : []),
      contactNo: member.contactNo || member.phone || '0333-0000000',
      phone: member.phone || member.contactNo || '0333-0000000',
      status: member.status || 'Active',
    };
    const index = list.findIndex((s) => s.id === normalized.id);
    if (index >= 0) {
      list[index] = normalized;
    } else {
      list.unshift(normalized);
    }
    setStoredData(STORAGE_KEYS.STAFF, list);
    try {
      localStorage.removeItem(STORAGE_KEYS.OFFICIAL_TEACHERS);
    } catch {
      // ignore
    }
    safeDispatchEvent('gps-staff-updated');
  },
  deleteStaff(id: string): void {
    const list = this.getStaff().filter((s) => s.id !== id);
    setStoredData(STORAGE_KEYS.STAFF, list);
    try {
      localStorage.removeItem(STORAGE_KEYS.OFFICIAL_TEACHERS);
    } catch {
      // ignore
    }
    safeDispatchEvent('gps-staff-updated');
  },

  // Gallery CRUD
  getGallery(): GalleryItem[] {
    return getStoredData(STORAGE_KEYS.GALLERY, INITIAL_GALLERY);
  },
  saveGalleryItem(item: GalleryItem): void {
    const list = this.getGallery();
    const index = list.findIndex((g) => g.id === item.id);
    if (index >= 0) {
      list[index] = item;
    } else {
      list.unshift(item);
    }
    setStoredData(STORAGE_KEYS.GALLERY, list);
  },
  deleteGalleryItem(id: string): void {
    const list = this.getGallery().filter((g) => g.id !== id);
    setStoredData(STORAGE_KEYS.GALLERY, list);
  },

  // PTC Council & Fund
  getPtcInfo(): PtcCouncilInfo {
    return getStoredData(STORAGE_KEYS.PTC_INFO, INITIAL_PTC_INFO);
  },
  savePtcInfo(info: PtcCouncilInfo): void {
    setStoredData(STORAGE_KEYS.PTC_INFO, info);
  },
  savePtcBankDetails(bankDetails: PtcBankDetails): void {
    const current = this.getPtcInfo();
    current.bankDetails = bankDetails;
    this.savePtcInfo(current);
  },
  togglePtcEstablished(isEstablished?: boolean): boolean {
    const current = this.getPtcInfo();
    current.isEstablished = isEstablished !== undefined ? isEstablished : !current.isEstablished;
    this.savePtcInfo(current);
    return current.isEstablished;
  },

  // PTC Members
  getPtcMembers(): PtcMember[] {
    const raw = getStoredData(STORAGE_KEYS.PTC_MEMBERS, INITIAL_PTC_MEMBERS);
    return raw.map((m) => ({
      ...m,
      role: m.role || m.designation || 'Member',
      designation: m.designation || m.role || 'Member',
      contactNo: m.contactNo || m.mobileNo || '0333-0000000',
      mobileNo: m.mobileNo || m.contactNo || '0333-0000000',
    }));
  },
  savePtcMember(member: PtcMember): void {
    const list = this.getPtcMembers();
    const index = list.findIndex((m) => m.id === member.id);
    if (index >= 0) {
      list[index] = member;
    } else {
      list.push(member);
    }
    setStoredData(STORAGE_KEYS.PTC_MEMBERS, list);
  },
  saveAllPtcMembers(members: PtcMember[]): void {
    setStoredData(STORAGE_KEYS.PTC_MEMBERS, members);
  },
  deletePtcMember(id: string): void {
    const list = this.getPtcMembers().filter((m) => m.id !== id);
    setStoredData(STORAGE_KEYS.PTC_MEMBERS, list);
  },
  resetPtcMembersToDefault(): void {
    setStoredData(STORAGE_KEYS.PTC_MEMBERS, INITIAL_PTC_MEMBERS);
  },

  // PTC Fund Transactions
  getPtcTransactions(): PtcTransaction[] {
    const raw = getStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, INITIAL_PTC_TRANSACTIONS);
    return raw.map((tx) => ({
      ...tx,
      title: tx.title || tx.productName || tx.fundType || 'School Grant / Expense',
      productName: tx.productName || tx.title || tx.fundType || 'School Grant / Expense',
      voucherNo: tx.voucherNo || tx.receiptNo || 'V-01',
      receiptNo: tx.receiptNo || tx.voucherNo || 'V-01',
      category: tx.category || tx.fundType || 'Capitation Grant',
      approvedBy: tx.approvedBy || 'PTC Chairperson & Head Teacher',
    }));
  },
  savePtcTransaction(tx: PtcTransaction): void {
    const list = this.getPtcTransactions();
    const index = list.findIndex((item) => item.id === tx.id);
    if (index >= 0) {
      list[index] = tx;
    } else {
      list.unshift(tx);
    }
    setStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, list);
  },
  deletePtcTransaction(id: string): void {
    const list = this.getPtcTransactions().filter((item) => item.id !== id);
    setStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, list);
    safeDispatchEvent('gps-ptc-updated');
  },
  saveAllPtcTransactions(list: PtcTransaction[]): void {
    setStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, list);
    safeDispatchEvent('gps-ptc-updated');
  },
  getPtcBalances() {
    const txs = this.getPtcTransactions();
    let totalReceived = 0;
    let totalWithdrawn = 0;

    const breakdown: Record<PtcFundType, { received: number; withdrawn: number; available: number }> = {
      'Capitation Grant': { received: 0, withdrawn: 0, available: 0 },
      'Petty Repair Grant': { received: 0, withdrawn: 0, available: 0 },
      'Classroom Consumable Grant': { received: 0, withdrawn: 0, available: 0 },
    };

    txs.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const ft = (tx.fundType || 'Capitation Grant') as PtcFundType;
      if (tx.type === 'Received' || tx.type === 'Grant_Received') {
        totalReceived += amt;
        if (breakdown[ft]) {
          breakdown[ft].received += amt;
        }
      } else {
        totalWithdrawn += amt;
        if (breakdown[ft]) {
          breakdown[ft].withdrawn += amt;
        }
      }
    });

    (Object.keys(breakdown) as PtcFundType[]).forEach((fund) => {
      breakdown[fund].available = breakdown[fund].received - breakdown[fund].withdrawn;
    });

    const available = totalReceived - totalWithdrawn;

    return {
      available,
      withdrawn: totalWithdrawn,
      totalReceived,
      grantBreakdown: breakdown,
    };
  },

  // MODULE 07: Automatic PTC Fund Allocation System (Formula-driven, live DB counts, duplicate & shortfall protected)
  getPtcGrantRates(): PtcGrantRatesConfig {
    const stored = getStoredData<Partial<PtcGrantRatesConfig>>(STORAGE_KEYS.PTC_GRANT_RATES, {});
    return {
      consumablePerClass: Number(stored.consumablePerClass ?? DEFAULT_PTC_GRANT_RATES.consumablePerClass),
      prettyRepairPerClass: Number(stored.prettyRepairPerClass ?? DEFAULT_PTC_GRANT_RATES.prettyRepairPerClass),
      capitationPerStudent: Number(stored.capitationPerStudent ?? DEFAULT_PTC_GRANT_RATES.capitationPerStudent),
      updatedAt: stored.updatedAt,
    };
  },
  savePtcGrantRates(rates: PtcGrantRatesConfig): PtcGrantRatesConfig {
    const sanitized: PtcGrantRatesConfig = {
      consumablePerClass: Math.max(0, Number(rates.consumablePerClass) || 0),
      prettyRepairPerClass: Math.max(0, Number(rates.prettyRepairPerClass) || 0),
      capitationPerStudent: Math.max(0, Number(rates.capitationPerStudent) || 0),
      updatedAt: new Date().toISOString(),
    };
    setStoredData(STORAGE_KEYS.PTC_GRANT_RATES, sanitized);
    safeDispatchEvent('gps-ptc-updated');
    return sanitized;
  },
  getPtcGrantAllocations(): PtcGrantAllocationRecord[] {
    return getStoredData<PtcGrantAllocationRecord[]>(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, []);
  },
  savePtcGrantAllocation(record: PtcGrantAllocationRecord): void {
    const list = this.getPtcGrantAllocations();
    const idx = list.findIndex((a) => a.id === record.id);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.unshift(record);
    }
    setStoredData(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, list);
    safeDispatchEvent('gps-ptc-updated');
  },
  deletePtcGrantAllocation(id: string): void {
    const list = this.getPtcGrantAllocations().filter((a) => a.id !== id);
    setStoredData(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, list);
    safeDispatchEvent('gps-ptc-updated');
  },
  saveAllPtcGrantAllocations(list: PtcGrantAllocationRecord[]): void {
    setStoredData(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, list);
    safeDispatchEvent('gps-ptc-updated');
  },
  calculateAutomaticPtcGrants(options?: {
    financialPeriod?: string;
    availableFundOverride?: number;
    eligibleClassesOverride?: number;
    activeStudentsOverride?: number;
  }): PtcGrantCalculationSummary {
    const financialPeriod = options?.financialPeriod || this.getSettings().academicYear || '2026-2027';
    const rates = this.getPtcGrantRates();
    const eligibleClassesCount =
      options?.eligibleClassesOverride !== undefined
        ? Math.max(0, Math.floor(Number(options.eligibleClassesOverride) || 0))
        : this.getClasses().length;
    const activeStudentsCount =
      options?.activeStudentsOverride !== undefined
        ? Math.max(0, Math.floor(Number(options.activeStudentsOverride) || 0))
        : this.getActiveStudents().length;

    // Exact Government Grant Formulas:
    // 1. Classroom Consumable Grant = Eligible Classes × Rs. 13,000
    // 2. Pretty Repair Grant        = Eligible Classes × Rs. 16,000 (6 × 16,000 = 96,000)
    // 3. Capitation Grant           = Active Enrolled Students × Rs. 300
    const consumableGrantTotal = eligibleClassesCount * rates.consumablePerClass;
    const prettyRepairGrantTotal = eligibleClassesCount * rates.prettyRepairPerClass;
    const capitationGrantTotal = activeStudentsCount * rates.capitationPerStudent;
    const totalAllocatedGrants = consumableGrantTotal + prettyRepairGrantTotal + capitationGrantTotal;

    const existingApproved = this.getPtcGrantAllocations().find(
      (a) => a.financialPeriod === financialPeriod && a.status === 'Approved'
    );

    const categorized = this.getPtcCategorizedFund();
    const availablePtcFund =
      options?.availableFundOverride !== undefined
        ? Number(options.availableFundOverride) || 0
        : Number(categorized.allFund?.totalReceived || 0);

    const remainingPtcFundBalance = availablePtcFund - totalAllocatedGrants;
    const isInsufficientBalance = availablePtcFund < totalAllocatedGrants;
    const shortfallAmount = isInsufficientBalance ? totalAllocatedGrants - availablePtcFund : 0;

    const lineStatus: PtcGrantAllocationLineItem['status'] = existingApproved
      ? 'Allocated'
      : isInsufficientBalance
      ? 'Insufficient Balance'
      : 'Pending Allocation';

    const lineItems: PtcGrantAllocationLineItem[] = [
      {
        key: 'consumable',
        grantCategory: 'Classroom Consumable Grant',
        fundType: 'Classroom Consumable Grant',
        quantity: eligibleClassesCount,
        quantityUnit: 'Classes',
        rate: rates.consumablePerClass,
        calculationLabel: `${eligibleClassesCount} Classes × Rs. ${rates.consumablePerClass.toLocaleString()}`,
        totalAmount: consumableGrantTotal,
        status: lineStatus,
      },
      {
        key: 'pretty_repair',
        grantCategory: 'Pretty Repair Grant',
        fundType: 'Petty Repair Grant',
        quantity: eligibleClassesCount,
        quantityUnit: 'Classes',
        rate: rates.prettyRepairPerClass,
        calculationLabel: `${eligibleClassesCount} Classes × Rs. ${rates.prettyRepairPerClass.toLocaleString()}`,
        totalAmount: prettyRepairGrantTotal,
        status: lineStatus,
      },
      {
        key: 'capitation',
        grantCategory: 'Capitation Grant',
        fundType: 'Capitation Grant',
        quantity: activeStudentsCount,
        quantityUnit: 'Students',
        rate: rates.capitationPerStudent,
        calculationLabel: `${activeStudentsCount} Active Students × Rs. ${rates.capitationPerStudent.toLocaleString()}`,
        totalAmount: capitationGrantTotal,
        status: lineStatus,
      },
    ];

    return {
      financialPeriod,
      eligibleClassesCount,
      activeStudentsCount,
      rates,
      consumableGrantTotal,
      prettyRepairGrantTotal,
      capitationGrantTotal,
      totalAllocatedGrants,
      availablePtcFund,
      remainingPtcFundBalance,
      isInsufficientBalance,
      shortfallAmount,
      isAlreadyAllocatedForPeriod: Boolean(existingApproved),
      existingAllocationId: existingApproved?.id,
      lineItems,
    };
  },
  finalizeAutomaticPtcAllocation(options?: {
    financialPeriod?: string;
    availableFundOverride?: number;
    eligibleClassesOverride?: number;
    activeStudentsOverride?: number;
    remarks?: string;
  }): {
    success: boolean;
    error?: string;
    allocation?: PtcGrantAllocationRecord;
    summary: PtcGrantCalculationSummary;
  } {
    const summary = this.calculateAutomaticPtcGrants(options);

    // Financial Rule 1: Never deduct the same grant twice for the same financial period
    if (summary.isAlreadyAllocatedForPeriod) {
      return {
        success: false,
        error: `Grants for Financial Period "${summary.financialPeriod}" have already been allocated and deducted. Duplicate deduction blocked.`,
        summary,
      };
    }

    // Financial Rule 2: Warn and prevent silent negative balance if available PTC fund < total grants
    if (summary.isInsufficientBalance) {
      return {
        success: false,
        error: `Insufficient PTC Fund Balance! Available Rs. ${summary.availablePtcFund.toLocaleString()} is less than Total Allocated Grants Rs. ${summary.totalAllocatedGrants.toLocaleString()} (Shortfall: Rs. ${summary.shortfallAmount.toLocaleString()}).`,
        summary,
      };
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    const stamp = Date.now();
    const allocationId = `ptc-alloc-${stamp}`;
    const txIds: string[] = [];

    // Financial Rule 3: Create separate, auditable ledger transaction records per grant without deleting original receipts
    summary.lineItems.forEach((line, idx) => {
      const txId = `tx-auto-${stamp}-${idx + 1}`;
      txIds.push(txId);
      const tx: PtcTransaction = {
        id: txId,
        date: today,
        fundType: line.fundType,
        type: 'Grant_Received',
        category: line.grantCategory,
        title: `Auto Allocation (${summary.financialPeriod}): ${line.grantCategory} (${line.calculationLabel})`,
        productName: line.grantCategory,
        amount: line.totalAmount,
        voucherNo: `AUTO-${summary.financialPeriod}-${idx + 1}`,
        receiptNo: `AUTO-${summary.financialPeriod}-${idx + 1}`,
        remarks: `Automated PTC Allocation for ${summary.financialPeriod} — ${line.calculationLabel} = Rs. ${line.totalAmount.toLocaleString()}`,
        approvedBy: 'PTC Council & Head Teacher (Auto Allocation)',
      };
      this.savePtcTransaction(tx);
    });

    // Update categorized fund summary cleanly (preserving original totalReceived)
    const categorized = this.getPtcCategorizedFund();
    const updatedCategorized: PtcCategorizedFundData = {
      ...categorized,
      allFund: {
        ...categorized.allFund,
        totalReceived: summary.availablePtcFund,
        financialYear: summary.financialPeriod,
      },
      categories: {
        consumable: {
          allocated: summary.consumableGrantTotal,
          spent: categorized.categories.consumable.spent,
          balance: summary.consumableGrantTotal - categorized.categories.consumable.spent,
        },
        repair: {
          allocated: summary.prettyRepairGrantTotal,
          spent: categorized.categories.repair.spent,
          balance: summary.prettyRepairGrantTotal - categorized.categories.repair.spent,
        },
        capitation: {
          allocated: summary.capitationGrantTotal,
          spent: categorized.categories.capitation.spent,
          balance: summary.capitationGrantTotal - categorized.categories.capitation.spent,
        },
      },
    };
    this.savePtcCategorizedFund(updatedCategorized);

    const record: PtcGrantAllocationRecord = {
      id: allocationId,
      financialPeriod: summary.financialPeriod,
      allocatedDate: today,
      eligibleClassesCount: summary.eligibleClassesCount,
      activeStudentsCount: summary.activeStudentsCount,
      ratesSnapshot: { ...summary.rates },
      consumableGrantAmount: summary.consumableGrantTotal,
      prettyRepairGrantAmount: summary.prettyRepairGrantTotal,
      capitationGrantAmount: summary.capitationGrantTotal,
      totalAllocatedGrants: summary.totalAllocatedGrants,
      availableFundBefore: summary.availablePtcFund,
      remainingBalanceAfter: summary.remainingPtcFundBalance,
      status: 'Approved',
      transactionIds: txIds,
      remarks: options?.remarks || `Automated 3-grant allocation for ${summary.financialPeriod}`,
      createdAt: nowIso,
    };
    this.savePtcGrantAllocation(record);

    return {
      success: true,
      allocation: record,
      summary: this.calculateAutomaticPtcGrants({
        financialPeriod: summary.financialPeriod,
        availableFundOverride: summary.availablePtcFund,
        eligibleClassesOverride: summary.eligibleClassesCount,
        activeStudentsOverride: summary.activeStudentsCount,
      }),
    };
  },

  // Office Documents CRUD
  getOfficeDocs(): OfficeDocument[] {
    const raw = getStoredData(STORAGE_KEYS.OFFICE_DOCS, INITIAL_OFFICE_DOCS);
    return raw.map((d) => ({
      ...d,
      refNo: d.refNo || d.referenceNo || 'GPSC/2026/01',
      referenceNo: d.referenceNo || d.refNo || 'GPSC/2026/01',
      remarks: d.remarks || d.description || 'Official Dispatch Record',
      description: d.description || d.remarks || 'Official Dispatch Record',
    }));
  },
  saveOfficeDoc(doc: OfficeDocument): void {
    const list = this.getOfficeDocs();
    const index = list.findIndex((d) => d.id === doc.id);
    if (index >= 0) {
      list[index] = doc;
    } else {
      list.unshift(doc);
    }
    setStoredData(STORAGE_KEYS.OFFICE_DOCS, list);
  },
  deleteOfficeDoc(id: string): void {
    const list = this.getOfficeDocs().filter((d) => d.id !== id);
    setStoredData(STORAGE_KEYS.OFFICE_DOCS, list);
  },

  // Books Demand & Received CRUD
  getBooksDemand(): BooksDemandItem[] {
    const raw = getStoredData(STORAGE_KEYS.BOOKS_DEMAND, INITIAL_BOOKS_DEMAND);
    const cleaned = raw.filter((b) => {
      const isKachi =
        b.classId === 'c-kachi' ||
        (b.className || '').toLowerCase().includes('kachi') ||
        (b.className || '').toLowerCase().includes('kg');
      const subLower = (b.subject || '').toLowerCase();
      if (
        isKachi &&
        (subLower.includes('qaida') ||
          subLower.includes('nazra') ||
          subLower.includes('قاعدہ') ||
          subLower.includes('ناظرہ'))
      ) {
        return false;
      }
      return true;
    });

    return cleaned.map((b) => {
      const demandedQty = Number(b.demandedQty ?? b.demanded ?? 0);
      const receivedQty = Number(b.receivedQty ?? b.received ?? 0);
      const distributedQty = Number(b.distributedQty ?? receivedQty);
      const bookCategory: 'New' | 'Old' =
        b.bookCategory === 'Old' || b.bookType === 'Old' ? 'Old' : 'New';
      const normalizedSubject =
        b.subject === 'Drawing / Tajweed — ڈرائنگ / ناظرہ' ? 'Drawing — ڈرائنگ' : b.subject;
      return {
        ...b,
        subject: normalizedSubject,
        bookCategory,
        bookType: bookCategory,
        demanded: demandedQty,
        received: receivedQty,
        demandedQty,
        receivedQty,
        distributedQty,
        academicYear: b.academicYear || '2025-26',
      };
    });
  },
  saveBooksDemandItem(item: BooksDemandItem): void {
    const list = this.getBooksDemand();
    const index = list.findIndex((b) => b.id === item.id);
    if (index >= 0) {
      list[index] = item;
    } else {
      list.unshift(item);
    }
    setStoredData(STORAGE_KEYS.BOOKS_DEMAND, list);
  },
  deleteBooksDemandItem(id: string): void {
    const list = this.getBooksDemand().filter((b) => b.id !== id);
    setStoredData(STORAGE_KEYS.BOOKS_DEMAND, list);
  },
  batchSaveBooksDemand(items: BooksDemandItem[]): void {
    setStoredData(STORAGE_KEYS.BOOKS_DEMAND, items);
  },

  // Basic Facilities
  getBasicFacilities(): BasicFacilities {
    return getStoredData(STORAGE_KEYS.BASIC_FACILITIES, INITIAL_BASIC_FACILITIES);
  },
  saveBasicFacilities(facilities: BasicFacilities): void {
    setStoredData(STORAGE_KEYS.BASIC_FACILITIES, {
      ...facilities,
      lastUpdated: DateFormatter.todayIso(),
    });
  },

  // Daily Enrolment Entries
  getDailyEnrolment(): DailyEnrolmentEntry[] {
    return getStoredData(STORAGE_KEYS.DAILY_ENROLMENT, INITIAL_DAILY_ENROLMENT);
  },
  saveDailyEnrolmentEntry(entry: DailyEnrolmentEntry): void {
    const list = this.getDailyEnrolment();
    const index = list.findIndex((e) => e.id === entry.id);
    if (index >= 0) {
      list[index] = entry;
    } else {
      list.unshift(entry);
    }
    setStoredData(STORAGE_KEYS.DAILY_ENROLMENT, list);
    safeDispatchEvent('gps-daily-enrollment-updated');
  },
  deleteDailyEnrolmentEntry(id: string): void {
    const list = this.getDailyEnrolment().filter((e) => e.id !== id);
    setStoredData(STORAGE_KEYS.DAILY_ENROLMENT, list);
    safeDispatchEvent('gps-daily-enrollment-updated');
  },

  // Daily Enrollment Form Meta (Session Details + School Details for Reference Image 2)
  getDailyEnrollmentFormMeta(): DailyEnrollmentFormMeta {
    const settings = this.getSettings();
    const about = this.getSchoolAbout();
    const fallback: DailyEnrollmentFormMeta = {
      sessionYear: '2026-27',
      startDate: '19-JAN-2026',
      endDate: '31-DEC-2026',
      directorate: 'Directorate of Elementary & Secondary Education',
      district: about.district || settings.district || 'KOHAT',
      schoolGender: about.officeSchoolGender || 'MALE',
      schoolName: about.schoolName || 'GPS CHAMBAI',
    };
    return getStoredData<DailyEnrollmentFormMeta>(STORAGE_KEYS.DAILY_ENROLLMENT_META, fallback);
  },
  saveDailyEnrollmentFormMeta(meta: DailyEnrollmentFormMeta): void {
    setStoredData(STORAGE_KEYS.DAILY_ENROLLMENT_META, meta);
  },

  // Student-level Daily Enrollment Records (Date, Male/Female Gender, Class, F/G/P/D)
  getDailyEnrollmentRecords(): DailyEnrollmentRecord[] {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const fallback: DailyEnrollmentRecord[] = [
      {
        id: 'der-init-1',
        enrollmentDate: todayIso,
        admissionNo: 'GPS-2026-101',
        studentName: 'Daily Batch — KG / Kachi (Male)',
        fatherName: 'Session 2026-27',
        gender: 'Male',
        classId: 'c-kachi',
        className: 'KG / Kachi (ECE)',
        category: 'F',
        freshCount: 3,
        dropoutCount: 0,
        privateCount: 1,
        govtCount: 0,
        previousSchool: 'Fresh ECE Entry',
        remarks: 'New fresh & private school admissions',
        createdAt: `${todayIso}T08:30:00`,
      },
      {
        id: 'der-init-2',
        enrollmentDate: todayIso,
        admissionNo: 'GPS-2026-102',
        studentName: 'Daily Batch — Class 1 (Female)',
        fatherName: 'Session 2026-27',
        gender: 'Female',
        classId: 'c-1',
        className: 'Class 1',
        category: 'G',
        freshCount: 1,
        dropoutCount: 1,
        privateCount: 0,
        govtCount: 2,
        previousSchool: 'GGPS Sur Gul Kohat',
        remarks: 'SLC verified govt transfer & OOSC re-admit',
        createdAt: `${todayIso}T09:10:00`,
      },
    ];
    return getStoredData<DailyEnrollmentRecord[]>(STORAGE_KEYS.DAILY_ENROLLMENT_RECORDS, fallback);
  },
  syncDailyEnrollmentToMonthlySheet(monthKeys?: string[]): void {
    try {
      const SYNC_KEY = 'gps_chambai_daily_to_monthly_sync_v1';
      let prevSnapshot: Record<string, Record<string, number>> = {};
      try {
        const raw = localStorage.getItem(SYNC_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') prevSnapshot = parsed;
        }
      } catch {
        prevSnapshot = {};
      }

      const allRecords = this.getDailyEnrollmentRecords();
      const targetMonths = new Set<string>();
      (monthKeys || []).forEach((mk) => {
        if (/^\d{4}-\d{2}$/.test(mk)) targetMonths.add(mk);
      });
      if (targetMonths.size === 0) {
        allRecords.forEach((r) => {
          const mk = String(r.enrollmentDate || '').slice(0, 7);
          if (/^\d{4}-\d{2}$/.test(mk)) targetMonths.add(mk);
        });
        Object.keys(prevSnapshot).forEach((mk) => {
          if (/^\d{4}-\d{2}$/.test(mk)) targetMonths.add(mk);
        });
      }

      const allSheets = this.getMonthlyNewAdmissionSheets();
      let sheetsChanged = false;

      targetMonths.forEach((mk) => {
        const calendarMonth = Number(mk.slice(5, 7)) || 12;
        const mIdx = calendarMonth >= 4 ? calendarMonth - 4 : calendarMonth + 8; // APR=0 .. MAR=11
        if (mIdx < 0 || mIdx > 11) return;

        // Aggregate Daily Enrollment entries for this monthKey into (blockKey, catCode) totals
        const currMonthTotals: Record<string, number> = {};
        const monthRecords = allRecords.filter((r) =>
          String(r.enrollmentDate || '').startsWith(mk)
        );
        monthRecords.forEach((r) => {
          const metaId = getClassMetaByIdOrName(r.classId || r.className).id;
          let blkKey = 'blk-n';
          if (metaId === 'c-kachi') {
            const note = `${r.className || ''} ${r.remarks || ''}`.toLowerCase();
            blkKey = note.includes('prep') ? 'blk-prep' : 'blk-n';
          } else if (metaId === 'c-1') blkKey = 'blk-1st';
          else if (metaId === 'c-2') blkKey = 'blk-2nd';
          else if (metaId === 'c-3') blkKey = 'blk-3rd';
          else if (metaId === 'c-4') blkKey = 'blk-4th';
          else if (metaId === 'c-5') blkKey = 'blk-5th';

          const f = Math.max(0, Number(r.freshCount ?? (r.category === 'F' ? 1 : 0)) || 0);
          const p = Math.max(0, Number(r.privateCount ?? (r.category === 'P' ? 1 : 0)) || 0);
          const g = Math.max(0, Number(r.govtCount ?? (r.category === 'G' ? 1 : 0)) || 0);
          const d = Math.max(0, Number(r.dropoutCount ?? (r.category === 'D' ? 1 : 0)) || 0);

          if (f > 0) currMonthTotals[`${blkKey}|f`] = (currMonthTotals[`${blkKey}|f`] || 0) + f;
          if (p > 0) currMonthTotals[`${blkKey}|p`] = (currMonthTotals[`${blkKey}|p`] || 0) + p;
          if (g > 0) currMonthTotals[`${blkKey}|g`] = (currMonthTotals[`${blkKey}|g`] || 0) + g;
          if (d > 0) currMonthTotals[`${blkKey}|d`] = (currMonthTotals[`${blkKey}|d`] || 0) + d;
        });

        const prevMonthTotals = prevSnapshot[mk] || {};
        const allKeys = new Set([
          ...Object.keys(prevMonthTotals),
          ...Object.keys(currMonthTotals),
        ]);
        if (allKeys.size === 0) return;

        const sheet = this.getMonthlyNewAdmissionSheet(mk);
        let sheetDirty = false;
        const blocks = (sheet.classBlocks || []).map((blk) => ({
          ...blk,
          categories: blk.categories.map((cat) => ({
            ...cat,
            monthValues: [...cat.monthValues],
          })),
        }));

        allKeys.forEach((k) => {
          const [blkKey, code] = k.split('|');
          const prevVal = Number(prevMonthTotals[k]) || 0;
          const currVal = Number(currMonthTotals[k]) || 0;
          const delta = currVal - prevVal;
          if (delta === 0) return;

          const blk = blocks.find((b) => b.id === blkKey);
          if (!blk) return;

          let cat = blk.categories.find((c) => {
            const cid = c.id.toLowerCase();
            const lbl = c.label.toLowerCase();
            if (code === 'f') return cid.endsWith('-f') || lbl.includes('fresh');
            if (code === 'p') return cid.endsWith('-p') || lbl.includes('private') || lbl.includes('non-ese');
            if (code === 'g') return cid.endsWith('-g') || lbl.includes('govt') || lbl.includes('esed');
            return cid.endsWith('-d') || lbl.includes('dropout') || lbl.includes('re-admit');
          });

          if (!cat && currVal > 0) {
            const prefix = blkKey.replace(/^blk-/, '');
            const labelMap: Record<string, string> = {
              f: 'Fresh',
              p: 'Non-ESE Directorate (Private, F.G./GCS)',
              g: 'Govt (ESED Directorate)',
              d: 'Re-Admit After Dropout',
            };
            cat = {
              id: `${prefix}-${code}`,
              label: labelMap[code] || code.toUpperCase(),
              monthValues: Array(12).fill(''),
            };
            if (code === 'f') blk.categories.unshift(cat);
            else blk.categories.push(cat);
          }

          if (!cat) return;
          while (cat.monthValues.length < 12) cat.monthValues.push('');
          const existingNum = parseFloat(String(cat.monthValues[mIdx] ?? '').trim());
          const safeExisting = Number.isFinite(existingNum) ? existingNum : 0;
          const nextNum = Math.max(0, safeExisting + delta);
          cat.monthValues[mIdx] = nextNum > 0 ? String(nextNum) : '';
          sheetDirty = true;
        });

        if (sheetDirty) {
          // Also keep sheet.rows aligned for legacy readers
          const updatedRows = (sheet.rows || []).map((row) => {
            const rowMetaId = getClassMetaByIdOrName(row.classId || row.className).id;
            let f = 0;
            let p = 0;
            let g = 0;
            let d = 0;
            blocks.forEach((blk) => {
              const blkMetaId =
                blk.classLabel.toUpperCase().trim() === 'N' ||
                blk.classLabel.toUpperCase().trim() === 'PREP'
                  ? 'c-kachi'
                  : getClassMetaByIdOrName(blk.classId || blk.classLabel).id;
              if (blkMetaId !== rowMetaId) return;
              blk.categories.forEach((c) => {
                const n = parseFloat(String(c.monthValues[mIdx] ?? '').trim());
                const v = Number.isFinite(n) ? Math.max(0, n) : 0;
                const cid = c.id.toLowerCase();
                if (cid.endsWith('-f')) f += v;
                else if (cid.endsWith('-p')) p += v;
                else if (cid.endsWith('-g')) g += v;
                else if (cid.endsWith('-d')) d += v;
              });
            });
            const tot = f + p + g + d;
            return {
              ...row,
              freshF: f,
              privateP: p,
              govtG: g,
              dropoutD: d,
              newAdmissionTotal: tot,
              currentTotal: Math.max(0, (Number(row.previousEnrolment) || 0) + tot - (Number(row.struckOff) || 0) - (Number(row.slcIssued) || 0)),
            };
          });

          allSheets[mk] = {
            ...sheet,
            activeMonthIndex: mIdx,
            classBlocks: blocks,
            rows: updatedRows,
            updatedAt: new Date().toISOString(),
          };
          sheetsChanged = true;
        }

        prevSnapshot[mk] = currMonthTotals;
      });

      if (sheetsChanged) {
        setStoredData(STORAGE_KEYS.MONTHLY_NEW_ADMISSION_SHEETS, allSheets);
        safeDispatchEvent('gps-monthly-admission-updated');
      }
      try {
        localStorage.setItem(SYNC_KEY, JSON.stringify(prevSnapshot));
      } catch {
        // ignore quota errors
      }
    } catch {
      // keep Daily Enrollment save resilient
    }
  },
  saveDailyEnrollmentRecord(record: DailyEnrollmentRecord): void {
    const list = this.getDailyEnrollmentRecords();
    const idx = list.findIndex((r) => r.id === record.id);
    const affectedMonths: string[] = [];
    const newMk = String(record.enrollmentDate || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(newMk)) affectedMonths.push(newMk);
    if (idx >= 0) {
      const oldMk = String(list[idx].enrollmentDate || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(oldMk) && !affectedMonths.includes(oldMk)) {
        affectedMonths.push(oldMk);
      }
      list[idx] = record;
    } else {
      list.unshift(record);
    }
    setStoredData(STORAGE_KEYS.DAILY_ENROLLMENT_RECORDS, list);
    try {
      localStorage.setItem('gps_chambai_daily_enrollment_active_date', record.enrollmentDate);
    } catch {
      // ignore
    }
    this.syncDailyEnrollmentToMonthlySheet(affectedMonths);
    safeDispatchEvent('gps-daily-enrollment-updated');
  },
  deleteDailyEnrollmentRecord(id: string): void {
    const existing = this.getDailyEnrollmentRecords();
    const removed = existing.find((r) => r.id === id);
    const list = existing.filter((r) => r.id !== id);
    setStoredData(STORAGE_KEYS.DAILY_ENROLLMENT_RECORDS, list);
    const mk = String(removed?.enrollmentDate || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(mk)) {
      this.syncDailyEnrollmentToMonthlySheet([mk]);
    }
    safeDispatchEvent('gps-daily-enrollment-updated');
  },
  getDailyEnrollmentCategoryTotals(dateIso?: string): {
    f: number;
    g: number;
    p: number;
    d: number;
    total: number;
    targetDate: string;
  } {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const all = this.getDailyEnrollmentRecords();
    let preferredDate = dateIso;
    if (!preferredDate) {
      try {
        const storedDate = localStorage.getItem('gps_chambai_daily_enrollment_active_date');
        if (storedDate && all.some((r) => r.enrollmentDate === storedDate)) {
          preferredDate = storedDate;
        }
      } catch {
        // ignore
      }
    }
    const targetDate =
      preferredDate ||
      (all.some((r) => r.enrollmentDate === todayIso) ? todayIso : all[0]?.enrollmentDate || todayIso);
    const activeRows = all.filter((r) => r.enrollmentDate === targetDate);
    let f = 0;
    let g = 0;
    let p = 0;
    let d = 0;
    activeRows.forEach((r) => {
      const hasExplicitCounts =
        r.freshCount !== undefined ||
        r.govtCount !== undefined ||
        r.privateCount !== undefined ||
        r.dropoutCount !== undefined;
      if (hasExplicitCounts) {
        f += Math.max(0, Number(r.freshCount) || 0);
        g += Math.max(0, Number(r.govtCount) || 0);
        p += Math.max(0, Number(r.privateCount) || 0);
        d += Math.max(0, Number(r.dropoutCount) || 0);
      } else {
        if (r.category === 'F') f++;
        else if (r.category === 'G') g++;
        else if (r.category === 'P') p++;
        else if (r.category === 'D') d++;
      }
    });
    return {
      f,
      g,
      p,
      d,
      total: f + g + p + d,
      targetDate,
    };
  },

  // 13-row Monthly Enrolment Register
  getMonthlyEnrolment(): MonthlyEnrolmentRow[] {
    return getStoredData(STORAGE_KEYS.MONTHLY_ENROLMENT, INITIAL_MONTHLY_ENROLMENT);
  },
  saveMonthlyEnrolment(rows: MonthlyEnrolmentRow[]): void {
    setStoredData(STORAGE_KEYS.MONTHLY_ENROLMENT, rows);
    safeDispatchEvent('gps-monthly-admission-updated');
  },

  // Classwise Monthly New Admission Sheets (Reference Image 1 + Colored Class Cells + Dashboard Sync)
  buildDefaultMonthlyNewAdmissionSheet(monthKey: string): MonthlyNewAdmissionSheet {
    const students = this.getActiveStudents();
    const settings = this.getSettings();
    const [yStr, mStr] = monthKey.split('-');
    const calendarMonth = Number(mStr) || 12;
    const activeMonthIndex = calendarMonth >= 4 ? calendarMonth - 4 : calendarMonth + 8; // APR=0 .. MAR=11
    const dt = new Date(Number(yStr) || 2026, Math.max(0, calendarMonth - 1), 1);
    const monthLabel = isNaN(dt.getTime())
      ? monthKey
      : DateFormatter.formatMonthYear(Number(yStr) || 2026, calendarMonth);

    const monthColumns = ['APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC', 'JAN', 'FEB', 'MAR'];
    const emptyMonths = () => Array(12).fill('');
    const withValAtActive = (val: number): string[] => {
      const arr = emptyMonths();
      if (val > 0 && activeMonthIndex >= 0 && activeMonthIndex < 12) {
        arr[activeMonthIndex] = String(val);
      }
      return arr;
    };

    const makeCats4 = (fVal: number, pVal: number, gVal: number, dVal: number, prefix: string) => [
      { id: `${prefix}-f`, label: 'Fresh', monthValues: withValAtActive(fVal) },
      { id: `${prefix}-p`, label: 'Non-ESE Directorate (Private, F.G./GCS)', monthValues: withValAtActive(pVal) },
      { id: `${prefix}-g`, label: 'Govt (ESED Directorate)', monthValues: withValAtActive(gVal) },
      { id: `${prefix}-d`, label: 'Re-Admit After Dropout', monthValues: withValAtActive(dVal) },
    ];
    const makeCats3 = (pVal: number, gVal: number, dVal: number, prefix: string) => [
      { id: `${prefix}-p`, label: 'Non-ESE Directorate (Private, F.G./GCS)', monthValues: withValAtActive(pVal) },
      { id: `${prefix}-g`, label: 'Govt (ESED Directorate)', monthValues: withValAtActive(gVal) },
      { id: `${prefix}-d`, label: 'Re-Admit After Dropout', monthValues: withValAtActive(dVal) },
    ];

    const classBlocks: MonthlyNewAdmissionClassBlock[] = [
      {
        id: 'blk-n',
        classId: 'c-kachi',
        classLabel: 'N',
        hexColor: '#00B050',
        textHex: '#FFFFFF',
        categories: makeCats4(3, 1, 0, 0, 'n'),
      },
      {
        id: 'blk-prep',
        classId: 'c-kachi',
        classLabel: 'PREP',
        hexColor: '#00B050',
        textHex: '#FFFFFF',
        categories: makeCats4(2, 0, 0, 0, 'prep'),
      },
      {
        id: 'blk-1st',
        classId: 'c-1',
        classLabel: '1ST',
        hexColor: '#00B0F0',
        textHex: '#FFFFFF',
        categories: makeCats4(2, 1, 1, 0, '1st'),
      },
      {
        id: 'blk-2nd',
        classId: 'c-2',
        classLabel: '2ND',
        hexColor: '#FFC000',
        textHex: '#0F172A',
        categories: makeCats3(1, 1, 0, '2nd'),
      },
      {
        id: 'blk-3rd',
        classId: 'c-3',
        classLabel: '3RD',
        hexColor: '#FF3399',
        textHex: '#FFFFFF',
        categories: makeCats3(1, 1, 0, '3rd'),
      },
      {
        id: 'blk-4th',
        classId: 'c-4',
        classLabel: '4TH',
        hexColor: '#CC00CC',
        textHex: '#FFFFFF',
        categories: makeCats3(0, 1, 0, '4th'),
      },
      {
        id: 'blk-5th',
        classId: 'c-5',
        classLabel: '5TH',
        hexColor: '#FF0000',
        textHex: '#FFFFFF',
        categories: makeCats3(0, 1, 0, '5th'),
      },
    ];

    const classSeeds: Record<string, { prev: number; f: number; g: number; p: number; d: number; struck: number; slc: number }> = {
      'c-kachi': { prev: 34, f: 5, g: 0, p: 1, d: 0, struck: 0, slc: 0 },
      'c-1': { prev: 30, f: 2, g: 1, p: 1, d: 0, struck: 0, slc: 0 },
      'c-2': { prev: 25, f: 0, g: 1, p: 1, d: 0, struck: 0, slc: 0 },
      'c-3': { prev: 27, f: 0, g: 1, p: 1, d: 0, struck: 0, slc: 0 },
      'c-4': { prev: 29, f: 0, g: 1, p: 0, d: 0, struck: 0, slc: 0 },
      'c-5': { prev: 30, f: 0, g: 1, p: 0, d: 0, struck: 0, slc: 0 },
    };

    const rows: MonthlyNewAdmissionClassRow[] = OFFICIAL_SIX_CLASSES.map((cls) => {
      const classStudents = students.filter(
        (s) => s.classId === cls.id || getClassMetaByIdOrName(s.classId).id === cls.id
      );
      const monthAdmitted = classStudents.filter((s) =>
        (s.admissionDate || '').startsWith(monthKey)
      );
      const seed = classSeeds[cls.id] || {
        prev: classStudents.length,
        f: 0,
        g: 0,
        p: 0,
        d: 0,
        struck: 0,
        slc: 0,
      };
      const hasLiveMonthRecords = monthAdmitted.length > 0;
      const freshF = hasLiveMonthRecords
        ? monthAdmitted.filter((s) => normalizeEnrolmentType(s.enrolmentType || s.admissionCategory) === 'F').length
        : seed.f;
      const govtG = hasLiveMonthRecords
        ? monthAdmitted.filter((s) => normalizeEnrolmentType(s.enrolmentType || s.admissionCategory) === 'G').length
        : seed.g;
      const privateP = hasLiveMonthRecords
        ? monthAdmitted.filter((s) => normalizeEnrolmentType(s.enrolmentType || s.admissionCategory) === 'P').length
        : seed.p;
      const dropoutD = hasLiveMonthRecords
        ? monthAdmitted.filter((s) => normalizeEnrolmentType(s.enrolmentType || s.admissionCategory) === 'D').length
        : seed.d;
      const newAdm = freshF + govtG + privateP + dropoutD;
      const previousEnrolment =
        classStudents.length > 0 ? Math.max(0, classStudents.length - newAdm) : seed.prev;
      const boysCount = classStudents.filter((s) => s.gender !== 'F' && s.gender !== 'Female').length;
      const girlsCount = classStudents.filter((s) => s.gender === 'F' || s.gender === 'Female').length;
      const currentTotal = Math.max(0, previousEnrolment + newAdm - seed.struck - seed.slc);

      return {
        classId: cls.id,
        className: cls.displayName,
        urduName: cls.urduName,
        hexColor: cls.hex,
        previousEnrolment,
        freshF,
        govtG,
        privateP,
        dropoutD,
        newAdmissionTotal: newAdm,
        struckOff: seed.struck,
        slcIssued: seed.slc,
        currentTotal,
        boysCount: boysCount || Math.round(currentTotal * 0.65),
        girlsCount: girlsCount || Math.max(0, currentTotal - Math.round(currentTotal * 0.65)),
        remarks: '',
      };
    });

    return {
      monthKey,
      monthLabel,
      academicSession: settings.academicYear || '2026-27',
      schoolName: 'GPS CHAMBAI KOHAT',
      emisCode: '16454',
      inchargeName: 'Muhammad Irfan (SPST)',
      headmasterName: settings.headmasterName || 'Muhammad Ismail (Headmaster)',
      notes: 'All cells verified against official admission & withdrawal register.',
      headerTitle: 'NEW ADMISSION SESSION 2026-27',
      activeMonthIndex,
      monthColumns,
      classBlocks,
      registerEntryRow: emptyMonths(),
      dcmaVisitRow: emptyMonths(),
      rows,
      updatedAt: new Date().toISOString(),
    };
  },
  getMonthlyNewAdmissionSheets(): Record<string, MonthlyNewAdmissionSheet> {
    return getStoredData<Record<string, MonthlyNewAdmissionSheet>>(
      STORAGE_KEYS.MONTHLY_NEW_ADMISSION_SHEETS,
      {}
    );
  },
  getMonthlyNewAdmissionSheet(monthKey: string): MonthlyNewAdmissionSheet {
    const all = this.getMonthlyNewAdmissionSheets();
    const existing = all[monthKey];
    const defaults = this.buildDefaultMonthlyNewAdmissionSheet(monthKey);
    if (!existing) return defaults;
    return {
      ...defaults,
      ...existing,
      classBlocks:
        existing.classBlocks && existing.classBlocks.length > 0
          ? existing.classBlocks
          : defaults.classBlocks,
      monthColumns:
        existing.monthColumns && existing.monthColumns.length > 0
          ? existing.monthColumns
          : defaults.monthColumns,
      registerEntryRow:
        existing.registerEntryRow && existing.registerEntryRow.length > 0
          ? existing.registerEntryRow
          : defaults.registerEntryRow,
      dcmaVisitRow:
        existing.dcmaVisitRow && existing.dcmaVisitRow.length > 0
          ? existing.dcmaVisitRow
          : defaults.dcmaVisitRow,
    };
  },
  saveMonthlyNewAdmissionSheet(sheet: MonthlyNewAdmissionSheet): void {
    const all = this.getMonthlyNewAdmissionSheets();
    all[sheet.monthKey] = {
      ...sheet,
      updatedAt: new Date().toISOString(),
    };
    setStoredData(STORAGE_KEYS.MONTHLY_NEW_ADMISSION_SHEETS, all);
    safeDispatchEvent('gps-monthly-admission-updated');
  },
  getMonthlyNewAdmissionClassSummary(monthKey?: string): {
    kg: number;
    '1st': number;
    '2nd': number;
    '3rd': number;
    '4th': number;
    '5th': number;
    monthKey: string;
  } {
    const now = new Date();
    const resolvedKey =
      monthKey || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const sheet = this.getMonthlyNewAdmissionSheet(resolvedKey);
    const out = { kg: 0, '1st': 0, '2nd': 0, '3rd': 0, '4th': 0, '5th': 0, monthKey: resolvedKey };

    if (sheet.classBlocks && sheet.classBlocks.length > 0) {
      const mIdx = Math.max(0, Math.min(11, sheet.activeMonthIndex ?? 8));
      sheet.classBlocks.forEach((blk) => {
        const lbl = blk.classLabel.toUpperCase().trim();
        const metaId =
          lbl === 'N' || lbl === 'PREP' || lbl.includes('KG') || lbl.includes('KACHI')
            ? 'c-kachi'
            : getClassMetaByIdOrName(blk.classId || blk.classLabel).id;
        const sum = blk.categories.reduce((acc, cat) => {
          const rawVal = String(cat.monthValues[mIdx] ?? '').trim();
          const num = parseFloat(rawVal);
          return acc + (Number.isFinite(num) ? Math.max(0, num) : 0);
        }, 0);
        if (metaId === 'c-kachi') out.kg += sum;
        else if (metaId === 'c-1') out['1st'] += sum;
        else if (metaId === 'c-2') out['2nd'] += sum;
        else if (metaId === 'c-3') out['3rd'] += sum;
        else if (metaId === 'c-4') out['4th'] += sum;
        else if (metaId === 'c-5') out['5th'] += sum;
      });
      return out;
    }

    sheet.rows.forEach((r) => {
      const metaId = getClassMetaByIdOrName(r.classId || r.className).id;
      const val = Number(r.newAdmissionTotal) || 0;
      if (metaId === 'c-kachi') out.kg += val;
      else if (metaId === 'c-1') out['1st'] += val;
      else if (metaId === 'c-2') out['2nd'] += val;
      else if (metaId === 'c-3') out['3rd'] += val;
      else if (metaId === 'c-4') out['4th'] += val;
      else if (metaId === 'c-5') out['5th'] += val;
    });
    return out;
  },

  // Classwise Enrolment Breakdown
  getClassEnrolment(): ClassEnrolmentBreakdown[] {
    return getStoredData(STORAGE_KEYS.CLASS_ENROLMENT, INITIAL_CLASS_ENROLMENT);
  },
  saveClassEnrolment(list: ClassEnrolmentBreakdown[]): void {
    setStoredData(STORAGE_KEYS.CLASS_ENROLMENT, list);
    safeDispatchEvent('gps-daily-enrollment-updated');
  },

  // PART 12: Certificate Issue CRUD & Batch Archival
  getCertificates(): CertificateIssueRecord[] {
    const raw = getStoredData(STORAGE_KEYS.CERTIFICATES, INITIAL_CERTIFICATES);
    return raw.map((c) => ({
      ...c,
      certificateIssued: c.certificateIssued || c.certificateIssue || 'Yes',
      certificateIssue: c.certificateIssue || c.certificateIssued || 'Yes',
    }));
  },
  saveCertificate(cert: CertificateIssueRecord): void {
    const list = this.getCertificates();
    const index = list.findIndex((c) => c.id === cert.id);
    if (index >= 0) {
      list[index] = cert;
    } else {
      list.unshift(cert);
    }
    setStoredData(STORAGE_KEYS.CERTIFICATES, list);

    // Also update student status non-destructively (preserving all attendance, marks & history)
    if (cert.studentId) {
      const students = this.getAllStudentsIncludingArchived();
      const sIdx = students.findIndex((s) => s.id === cert.studentId);
      const issued = (cert.certificateIssued || cert.certificateIssue) === 'Yes';
      if (sIdx >= 0) {
        students[sIdx] = {
          ...students[sIdx],
          status: issued ? 'CertificateIssued' : 'Active',
          certificateNumber: cert.certificateNumber || students[sIdx].certificateNumber,
          certificateIssueDate: issued ? cert.issueDate : students[sIdx].certificateIssueDate,
          updatedAt: new Date().toISOString(),
        };
        setStoredData(STORAGE_KEYS.STUDENTS, students);
        safeDispatchEvent('gps-students-updated');
      }
    }
    safeDispatchEvent('gps-certificates-updated');
  },
  deleteCertificate(id: string): void {
    const list = this.getCertificates().filter((c) => c.id !== id);
    setStoredData(STORAGE_KEYS.CERTIFICATES, list);
    safeDispatchEvent('gps-certificates-updated');
  },

  generateNextCertificateNumber(): string {
    const certs = this.getCertificates();
    let maxNum = 1000;
    for (const c of certs) {
      const m = String(c.certificateNumber || '').match(/(\d+)$/);
      if (m) {
        const val = parseInt(m[1], 10);
        if (!Number.isNaN(val) && val > maxNum) maxNum = val;
      }
    }
    return `SLC-${maxNum + 1}`;
  },

  getNextRollNoForClass(classId: string): string {
    const clsMeta = getClassMetaByIdOrName(classId);
    const active = this.getActiveStudents().filter(
      (s) => s.classId === clsMeta.id || getClassMetaByIdOrName(s.classId).id === clsMeta.id
    );
    let maxRoll = 0;
    for (const st of active) {
      const num = parseInt(String(st.rollNo || '').replace(/\D/g, ''), 10);
      if (!Number.isNaN(num) && num > maxRoll) maxRoll = num;
    }
    return String(maxRoll + 1).padStart(2, '0');
  },

  issueCertificatesBatch(params: {
    students: Student[];
    certificateType: 'Original' | 'Duplicate';
    classStatus: 'Promoted' | 'Fail' | 'Migration' | 'Death';
    withdrawalDate: string;
    issueDate: string;
    session: string;
    remarks?: string;
    certificateNumberPrefix?: string;
  }): CertificateIssueRecord[] {
    if (!params.students || params.students.length === 0) return [];
    const certs = this.getCertificates();
    const allStudents = this.getAllStudentsIncludingArchived();
    const created: CertificateIssueRecord[] = [];
    const nowIso = new Date().toISOString();

    let nextSeq = 1000;
    for (const c of certs) {
      const m = String(c.certificateNumber || '').match(/(\d+)$/);
      if (m) {
        const val = parseInt(m[1], 10);
        if (!Number.isNaN(val) && val > nextSeq) nextSeq = val;
      }
    }

    for (const st of params.students) {
      nextSeq += 1;
      const certNo = `${params.certificateNumberPrefix || 'SLC-'}${nextSeq}`;
      const origClass = st.originalClassName || (st.classHistory?.[0]?.className) || st.className || 'KG';
      const origDate = st.originalAdmissionDate || st.admissionDate || '';
      const clsMeta = getClassMetaByIdOrName(st.classId);

      const certRec: CertificateIssueRecord = {
        id: `cert-${Date.now()}-${st.id}-${Math.random().toString(36).slice(2, 5)}`,
        studentId: st.id,
        studentName: st.name,
        fatherName: st.fatherName,
        admissionNo: st.admissionNo,
        rollNo: st.rollNo || '',
        classId: clsMeta.id,
        className: clsMeta.displayName,
        dob: st.dob,
        admissionDate: st.admissionDate,
        originalAdmissionClass: origClass,
        originalAdmissionDate: origDate,
        certificateNumber: certNo,
        session: params.session,
        certificateIssue: 'Yes',
        certificateIssued: 'Yes',
        certificateType: params.certificateType,
        classStatus: params.classStatus,
        withdrawalDate: params.withdrawalDate,
        issueDate: params.issueDate,
        remarks: params.remarks || `Issued (${params.classStatus})`,
        createdAt: nowIso,
      };
      certs.unshift(certRec);
      created.push(certRec);

      const sIdx = allStudents.findIndex((s) => s.id === st.id);
      if (sIdx >= 0) {
        const existingHist = Array.isArray(allStudents[sIdx].classHistory)
          ? [...allStudents[sIdx].classHistory!]
          : [];
        if (existingHist.length > 0 && !existingHist[existingHist.length - 1].toDate) {
          existingHist[existingHist.length - 1] = {
            ...existingHist[existingHist.length - 1],
            toDate: params.withdrawalDate || params.issueDate,
            remarks: `Certificate Issued (${certNo})`,
          };
        }
        allStudents[sIdx] = {
          ...allStudents[sIdx],
          status: 'CertificateIssued',
          originalAdmissionNo: allStudents[sIdx].originalAdmissionNo || allStudents[sIdx].admissionNo,
          originalAdmissionDate: origDate,
          originalClassId: allStudents[sIdx].originalClassId || allStudents[sIdx].classId,
          originalClassName: origClass,
          certificateNumber: certNo,
          certificateIssueDate: params.issueDate,
          classHistory: existingHist,
          updatedAt: nowIso,
        };
      }
    }

    setStoredData(STORAGE_KEYS.CERTIFICATES, certs);
    setStoredData(STORAGE_KEYS.STUDENTS, allStudents);
    safeDispatchEvent('gps-certificates-updated');
    safeDispatchEvent('gps-students-updated');
    return created;
  },

  // PART 13: Struck Off CRUD & Lifecycle (Maintains historical student records without deleting student)
  getStruckOffRecords(): StruckOffRecord[] {
    return getStoredData(STORAGE_KEYS.STRUCK_OFF, INITIAL_STRUCK_OFF).map((r) => ({
      ...r,
      reAdmitted: Boolean(r.reAdmitted || r.isRestored),
      isRestored: Boolean(r.isRestored || r.reAdmitted),
      previousClassId: r.previousClassId || r.classId,
      previousClassName: r.previousClassName || r.className,
    }));
  },
  saveStruckOffRecord(record: StruckOffRecord): void {
    const list = this.getStruckOffRecords();
    const index = list.findIndex((r) => r.id === record.id);
    if (index >= 0) {
      list[index] = record;
    } else {
      list.unshift(record);
    }
    setStoredData(STORAGE_KEYS.STRUCK_OFF, list);

    // Update student status non-destructively across ALL records
    if (record.studentId) {
      const students = this.getAllStudentsIncludingArchived();
      const sIdx = students.findIndex((s) => s.id === record.studentId);
      if (sIdx >= 0) {
        students[sIdx] = {
          ...students[sIdx],
          status: record.isRestored || record.reAdmitted ? 'Active' : 'StruckOff',
          struckOffDate: record.struckOffDate,
          struckOffReason: record.remarks,
          updatedAt: new Date().toISOString(),
        };
        setStoredData(STORAGE_KEYS.STUDENTS, students);
        safeDispatchEvent('gps-students-updated');
      }
    }
    safeDispatchEvent('gps-struck-off-updated');
  },
  deleteStruckOffRecord(id: string): void {
    const rec = this.getStruckOffRecords().find((r) => r.id === id);
    const list = this.getStruckOffRecords().filter((r) => r.id !== id);
    setStoredData(STORAGE_KEYS.STRUCK_OFF, list);
    if (rec?.studentId) {
      const students = this.getAllStudentsIncludingArchived();
      const sIdx = students.findIndex((s) => s.id === rec.studentId);
      if (sIdx >= 0) {
        students[sIdx] = { ...students[sIdx], status: 'Active', updatedAt: new Date().toISOString() };
        setStoredData(STORAGE_KEYS.STUDENTS, students);
        safeDispatchEvent('gps-students-updated');
      }
    }
    safeDispatchEvent('gps-struck-off-updated');
  },

  markStudentsStruckOffBatch(params: {
    students: Student[];
    struckOffDate: string;
    remarks: string;
    session?: string;
  }): StruckOffRecord[] {
    if (!params.students || params.students.length === 0) return [];
    const list = this.getStruckOffRecords();
    const allStudents = this.getAllStudentsIncludingArchived();
    const created: StruckOffRecord[] = [];
    const nowIso = new Date().toISOString();
    const sessionLabel =
      params.session ||
      `${(params.struckOffDate || nowIso.slice(0, 10)).slice(0, 4)}-${Number((params.struckOffDate || nowIso.slice(0, 10)).slice(0, 4)) + 1}`;

    for (const st of params.students) {
      const clsMeta = getClassMetaByIdOrName(st.classId);
      const rec: StruckOffRecord = {
        id: `so-${Date.now()}-${st.id}-${Math.random().toString(36).slice(2, 5)}`,
        studentId: st.id,
        studentName: st.name,
        fatherName: st.fatherName,
        admissionNo: st.admissionNo,
        rollNo: st.rollNo || '',
        classId: clsMeta.id,
        className: clsMeta.displayName,
        previousClassId: clsMeta.id,
        previousClassName: clsMeta.displayName,
        originalAdmissionDate: st.originalAdmissionDate || st.admissionDate,
        struckOffDate: params.struckOffDate,
        remarks: params.remarks || 'Long Absence / Struck-Off',
        session: sessionLabel,
        isRestored: false,
        reAdmitted: false,
        createdAt: nowIso,
      };
      list.unshift(rec);
      created.push(rec);

      const sIdx = allStudents.findIndex((s) => s.id === st.id);
      if (sIdx >= 0) {
        const cur = allStudents[sIdx];
        const existingHist = Array.isArray(cur.classHistory) ? [...cur.classHistory] : [];
        if (existingHist.length > 0 && !existingHist[existingHist.length - 1].toDate) {
          existingHist[existingHist.length - 1] = {
            ...existingHist[existingHist.length - 1],
            toDate: params.struckOffDate,
            remarks: `Struck-Off: ${rec.remarks}`,
          };
        }
        allStudents[sIdx] = {
          ...cur,
          status: 'StruckOff',
          isArchived: false,
          struckOffDate: params.struckOffDate,
          struckOffReason: rec.remarks,
          dropoutEventsCount: (cur.dropoutEventsCount || 0) + 1,
          originalAdmissionNo: cur.originalAdmissionNo || cur.admissionNo,
          originalAdmissionDate: cur.originalAdmissionDate || cur.admissionDate,
          originalClassId: cur.originalClassId || cur.classId,
          originalClassName: cur.originalClassName || clsMeta.displayName,
          classHistory: existingHist,
          updatedAt: nowIso,
        };
      }
    }

    setStoredData(STORAGE_KEYS.STRUCK_OFF, list);
    setStoredData(STORAGE_KEYS.STUDENTS, allStudents);
    safeDispatchEvent('gps-struck-off-updated');
    safeDispatchEvent('gps-students-updated');
    return created;
  },

  reAdmitStruckOffStudent(params: {
    struckOffRecordId: string;
    newClassId: string;
    reAdmissionDate: string;
    newRollNo?: string;
    newAdmissionNoOverride?: string;
    contactNo?: string;
    permanentAddress?: string;
    currentAddress?: string;
    remarks?: string;
  }): {
    ok: boolean;
    student?: Student;
    newAdmissionNo?: string;
    newRollNo?: string;
    error?: string;
  } {
    const struckList = this.getStruckOffRecords();
    const recIdx = struckList.findIndex((r) => r.id === params.struckOffRecordId);
    if (recIdx < 0) return { ok: false, error: 'Struck-Off record not found.' };
    const struckRec = struckList[recIdx];
    if (struckRec.reAdmitted || struckRec.isRestored) {
      return { ok: false, error: 'Student is already re-admitted for this record.' };
    }

    const allStudents = this.getAllStudentsIncludingArchived();
    const sIdx = allStudents.findIndex((s) => s.id === struckRec.studentId);
    if (sIdx < 0) return { ok: false, error: 'Linked student record not found.' };
    const prevStudent = allStudents[sIdx];

    // Assign guaranteed NEW unique Admission Number (never reuses any active or historical number)
    const oldAdmNo = prevStudent.admissionNo;
    this.registerUsedAdmissionNumber(oldAdmNo);
    let assignedAdmNo = (params.newAdmissionNoOverride || '').trim();
    if (!assignedAdmNo || this.isAdmissionNoTaken(assignedAdmNo)) {
      assignedAdmNo = this.getNextAvailableFourDigitAdmissionNo();
    }
    this.recordConfirmedFourDigitAdmissionNo(assignedAdmNo);

    const newClsMeta = getClassMetaByIdOrName(params.newClassId || prevStudent.classId);
    const assignedRollNo =
      (params.newRollNo || '').trim() || this.getNextRollNoForClass(newClsMeta.id);
    const nowIso = new Date().toISOString();
    const sessionLabel = `${(params.reAdmissionDate || nowIso.slice(0, 10)).slice(0, 4)}-${Number((params.reAdmissionDate || nowIso.slice(0, 10)).slice(0, 4)) + 1}`;

    const classHistory = Array.isArray(prevStudent.classHistory)
      ? [...prevStudent.classHistory]
      : [
          {
            classId: prevStudent.classId,
            className: prevStudent.className || struckRec.className,
            rollNo: prevStudent.rollNo,
            fromDate: prevStudent.admissionDate || nowIso.slice(0, 10),
            toDate: struckRec.struckOffDate,
            remarks: 'Previous class before Struck-Off',
          },
        ];

    classHistory.push({
      classId: newClsMeta.id,
      className: newClsMeta.displayName,
      rollNo: assignedRollNo,
      academicYear: sessionLabel,
      fromDate: params.reAdmissionDate,
      remarks: `Re-Admitted (New Adm# ${assignedAdmNo}, Prev Adm# ${oldAdmNo})`,
    });

    const admHistory: StudentAdmissionHistoryEntry[] = Array.isArray(prevStudent.admissionHistory)
      ? [...prevStudent.admissionHistory]
      : [
          {
            id: `admh-${prevStudent.id}-orig`,
            admissionNo: prevStudent.originalAdmissionNo || oldAdmNo,
            admissionDate: prevStudent.originalAdmissionDate || prevStudent.admissionDate,
            classId: prevStudent.originalClassId || prevStudent.classId,
            className: prevStudent.originalClassName || prevStudent.className || struckRec.className,
            rollNo: prevStudent.rollNo,
            type: 'initial',
            remarks: 'Original Admission',
            recordedAt: prevStudent.createdAt || nowIso,
          },
        ];

    admHistory.push({
      id: `admh-${prevStudent.id}-${Date.now()}`,
      admissionNo: assignedAdmNo,
      admissionDate: params.reAdmissionDate,
      classId: newClsMeta.id,
      className: newClsMeta.displayName,
      rollNo: assignedRollNo,
      type: 'readmission',
      previousAdmissionNo: oldAdmNo,
      previousClassId: struckRec.classId,
      previousClassName: struckRec.className,
      session: sessionLabel,
      remarks: params.remarks || `Re-admitted from Struck-Off (${struckRec.struckOffDate})`,
      recordedAt: nowIso,
    });

    const updatedPhone = (
      params.contactNo ??
      prevStudent.fatherMobile ??
      prevStudent.contactNo ??
      prevStudent.mobileNo ??
      ''
    ).trim();
    const updatedPermAddr = (
      params.permanentAddress ??
      prevStudent.permanentAddress ??
      prevStudent.address ??
      ''
    ).trim();
    const updatedCurrAddr = (params.currentAddress ?? prevStudent.currentAddress ?? '').trim();

    const updatedStudent: Student = {
      ...prevStudent,
      admissionNo: assignedAdmNo,
      rollNo: assignedRollNo,
      admissionDate: params.reAdmissionDate,
      admissionCategory: 'D',
      enrolmentType: 'D',
      classId: newClsMeta.id,
      className: newClsMeta.displayName,
      fatherMobile: updatedPhone || prevStudent.fatherMobile,
      contactNo: updatedPhone || prevStudent.contactNo,
      mobileNo: updatedPhone || prevStudent.mobileNo,
      permanentAddress: updatedPermAddr,
      currentAddress: updatedCurrAddr,
      address: updatedPermAddr || updatedCurrAddr || prevStudent.address || '',
      status: 'Active',
      isArchived: false,
      reAdmissionDate: params.reAdmissionDate,
      reAdmissionRemarks: params.remarks || `Re-Admitted on ${DateFormatter.format(params.reAdmissionDate)}`,
      originalAdmissionNo: prevStudent.originalAdmissionNo || oldAdmNo,
      originalAdmissionDate: prevStudent.originalAdmissionDate || prevStudent.admissionDate,
      originalClassId: prevStudent.originalClassId || prevStudent.classId,
      originalClassName: prevStudent.originalClassName || prevStudent.className || struckRec.className,
      classHistory,
      admissionHistory: admHistory,
      updatedAt: nowIso,
    };

    allStudents[sIdx] = updatedStudent;
    struckList[recIdx] = {
      ...struckRec,
      isRestored: true,
      reAdmitted: true,
      reAdmittedDate: params.reAdmissionDate,
      newAdmissionNo: assignedAdmNo,
      newClassId: newClsMeta.id,
      newClassName: newClsMeta.displayName,
    };

    setStoredData(STORAGE_KEYS.STUDENTS, allStudents);
    setStoredData(STORAGE_KEYS.STRUCK_OFF, struckList);
    safeDispatchEvent('gps-students-updated');
    safeDispatchEvent('gps-struck-off-updated');

    return {
      ok: true,
      student: updatedStudent,
      newAdmissionNo: assignedAdmNo,
      newRollNo: assignedRollNo,
    };
  },

  getStudentLifecycleStats(): StudentLifecycleStats {
    const allStudents = this.getAllStudentsIncludingArchived();
    const struckRecords = this.getStruckOffRecords();
    const certRecords = this.getCertificates();

    const activeStudents = allStudents.filter((s) => isActiveEnrolledStudent(s));
    const currentStruckOffStudents = allStudents.filter((s) =>
      String(s.status || '').toLowerCase().includes('struck')
    );
    const certIssuedStudents = allStudents.filter((s) =>
      String(s.status || '').toLowerCase().includes('certificate')
    );

    const uniqueReAdmittedIds = new Set(
      struckRecords.filter((r) => r.reAdmitted || r.isRestored).map((r) => r.studentId)
    );
    const uniqueStruckIds = new Set(struckRecords.map((r) => r.studentId));
    const totalStruckOff = Math.max(uniqueStruckIds.size, currentStruckOffStudents.length);
    const totalReAdmitted = uniqueReAdmittedIds.size;
    const totalCertificateIssued = Math.max(
      new Set(certRecords.map((c) => c.studentId)).size,
      certIssuedStudents.length
    );
    const currentStruckOff = Math.max(
      currentStruckOffStudents.length,
      struckRecords.filter((r) => !(r.reAdmitted || r.isRestored)).length
    );
    const netDropout = currentStruckOff;

    const classWise = OFFICIAL_SIX_CLASSES.map((cls) => {
      const clsActive = activeStudents.filter(
        (s) => getClassMetaByIdOrName(s.classId).id === cls.id
      ).length;
      const clsStruckRecs = struckRecords.filter(
        (r) => getClassMetaByIdOrName(r.previousClassId || r.classId).id === cls.id
      );
      const clsReAdmitted = new Set(
        clsStruckRecs.filter((r) => r.reAdmitted || r.isRestored).map((r) => r.studentId)
      ).size;
      const clsCerts = new Set(
        certRecords
          .filter((c) => getClassMetaByIdOrName(c.classId).id === cls.id)
          .map((c) => c.studentId)
      ).size;
      const clsCurrentStruck = clsStruckRecs.filter((r) => !(r.reAdmitted || r.isRestored)).length;
      return {
        classId: cls.id,
        className: cls.displayName,
        active: clsActive,
        struckOff: clsStruckRecs.length,
        reAdmitted: clsReAdmitted,
        certificateIssued: clsCerts,
        netDropout: clsCurrentStruck,
      };
    });

    const sessionMap = new Map<
      string,
      { struckOff: number; reAdmitted: number; certificateIssued: number; netDropout: number }
    >();
    const inferSession = (dateStr?: string, explicit?: string) => {
      if (explicit && explicit.trim()) return explicit.trim();
      const y = String(dateStr || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) return `${y}-${Number(y) + 1}`;
      return '2026-2027';
    };
    for (const r of struckRecords) {
      const sess = inferSession(r.struckOffDate, r.session);
      const cur = sessionMap.get(sess) || {
        struckOff: 0,
        reAdmitted: 0,
        certificateIssued: 0,
        netDropout: 0,
      };
      cur.struckOff += 1;
      if (r.reAdmitted || r.isRestored) cur.reAdmitted += 1;
      else cur.netDropout += 1;
      sessionMap.set(sess, cur);
    }
    for (const c of certRecords) {
      const sess = inferSession(c.issueDate, c.session);
      const cur = sessionMap.get(sess) || {
        struckOff: 0,
        reAdmitted: 0,
        certificateIssued: 0,
        netDropout: 0,
      };
      cur.certificateIssued += 1;
      sessionMap.set(sess, cur);
    }
    const sessionWise = Array.from(sessionMap.entries())
      .map(([session, counts]) => ({ session, ...counts }))
      .sort((a, b) => b.session.localeCompare(a.session));

    return {
      totalActive: activeStudents.length,
      totalStruckOff,
      currentStruckOff,
      totalReAdmitted,
      totalCertificateIssued,
      netDropout,
      totalDropoutEvents: struckRecords.length,
      classWise,
      sessionWise,
    };
  },

  // Award List Snapshot Store (used for Report Card "UPLOAD AWARD LIST" whole-class generation)
  getAwardListSnapshots(): SavedAwardListSnapshot[] {
    return getStoredData<SavedAwardListSnapshot[]>(STORAGE_KEYS.AWARD_LIST_SNAPSHOTS, []);
  },
  saveAwardListSnapshot(snapshot: SavedAwardListSnapshot): void {
    const list = this.getAwardListSnapshots();
    const clsId = getClassMetaByIdOrName(snapshot.classId || snapshot.className).id;
    const normalized: SavedAwardListSnapshot = {
      ...snapshot,
      classId: clsId,
      id: snapshot.id || `awd-${clsId}-${snapshot.semester}-${snapshot.session}`.replace(/\s+/g, '_'),
      updatedAt: new Date().toISOString(),
    };
    const idx = list.findIndex(
      (s) =>
        s.id === normalized.id ||
        (s.classId === clsId &&
          s.semester.toLowerCase() === normalized.semester.toLowerCase() &&
          s.session.toLowerCase() === normalized.session.toLowerCase())
    );
    if (idx >= 0) {
      list[idx] = normalized;
    } else {
      list.unshift(normalized);
    }
    setStoredData(STORAGE_KEYS.AWARD_LIST_SNAPSHOTS, list);
    safeDispatchEvent('gps-award-list-updated');
  },
  findAwardListSnapshot(params: {
    classId: string;
    semester?: string;
    session?: string;
  }): SavedAwardListSnapshot | undefined {
    const clsId = getClassMetaByIdOrName(params.classId).id;
    const list = this.getAwardListSnapshots();
    return (
      list.find(
        (s) =>
          s.classId === clsId &&
          (!params.semester || s.semester.toLowerCase() === params.semester.toLowerCase()) &&
          (!params.session || s.session.toLowerCase() === params.session.toLowerCase())
      ) ||
      list.find(
        (s) =>
          s.classId === clsId &&
          (!params.semester || s.semester.toLowerCase() === params.semester.toLowerCase())
      ) ||
      list.find((s) => s.classId === clsId)
    );
  },
  deleteAwardListSnapshot(id: string): void {
    const next = this.getAwardListSnapshots().filter((s) => s.id !== id);
    setStoredData(STORAGE_KEYS.AWARD_LIST_SNAPSHOTS, next);
    safeDispatchEvent('gps-award-list-updated');
  },
  importAwardListToResults(params: {
    classId: string;
    semester?: string;
    session?: string;
    snapshotId?: string;
  }): {
    ok: boolean;
    importedCount: number;
    updatedCount: number;
    classStudentsCount: number;
    results: ExamResult[];
    snapshotUsed?: SavedAwardListSnapshot;
    error?: string;
  } {
    const clsMeta = getClassMetaByIdOrName(params.classId);
    const clsId = clsMeta.id;
    const allSnapshots = this.getAwardListSnapshots();
    const snapshot =
      (params.snapshotId
        ? allSnapshots.find((s) => s.id === params.snapshotId && getClassMetaByIdOrName(s.classId).id === clsId)
        : undefined) ||
      this.findAwardListSnapshot({
        classId: clsId,
        semester: params.semester,
        session: params.session,
      });

    const activeClassStudents = this.getActiveStudents()
      .filter((s) => getClassMetaByIdOrName(s.classId).id === clsId)
      .sort(
        (a, b) =>
          Number(a.admissionNo || a.rollNo || 9999) -
          Number(b.admissionNo || b.rollNo || 9999)
      );

    if (!snapshot && activeClassStudents.length === 0) {
      return {
        ok: false,
        importedCount: 0,
        updatedCount: 0,
        classStudentsCount: 0,
        results: [],
        error: `No Award List snapshot or active enrolled students found for ${clsMeta.displayName}.`,
      };
    }

    const rawSem = (snapshot?.semester || params.semester || '1st Semester').trim();
    const examTerm: ExamResult['examTerm'] = /2nd/i.test(rawSem)
      ? '2nd Term'
      : /annual|final/i.test(rawSem)
      ? 'Annual'
      : '1st Term';
    const academicYear = (snapshot?.session || params.session || '2026-27').trim();

    const existingResults = this.getResults();
    const officialSubjects = getSubjectsForClass(clsMeta.kpSubjectDropdownLabel);
    const processedResults: ExamResult[] = [];
    let importedCount = 0;
    let updatedCount = 0;

    const targetStudents =
      activeClassStudents.length > 0
        ? activeClassStudents
        : (snapshot?.rows || []).map(
            (r, idx) =>
              ({
                id: r.studentId || `awd-st-${clsId}-${idx}`,
                name: r.studentName,
                fatherName: r.fatherName,
                admissionNo: r.admissionNo,
                rollNo: r.rollNo || r.admissionNo,
                classId: clsId,
                className: clsMeta.displayName,
                dob: '',
                bFormNo: '',
                admissionDate: DateFormatter.todayIso(),
                gender: 'Male',
                address: '',
                guardianName: r.fatherName,
                guardianContact: '',
                status: 'Active',
              } as Student)
          );

    targetStudents.forEach((st, idx) => {
      // Strictly match within the selected class by studentId first, then exact admissionNo
      const snapRow = snapshot?.rows.find(
        (row) =>
          row.studentId === st.id ||
          (st.admissionNo && row.admissionNo && row.admissionNo === st.admissionNo)
      );

      const subjectsList: Array<{
        subject: string;
        subjectName: string;
        total: number;
        totalMarks: number;
        obtained: number;
        obtainedMarks: number;
      }> =
        snapshot && snapshot.subjects.length > 0
          ? snapshot.subjects.map((subMeta) => {
              const obtained = Number(snapRow?.marks?.[subMeta.label] ?? 0);
              return {
                subject: subMeta.label,
                subjectName: subMeta.label,
                total: subMeta.maxMarks || 100,
                totalMarks: subMeta.maxMarks || 100,
                obtained: Number.isFinite(obtained) ? obtained : 0,
                obtainedMarks: Number.isFinite(obtained) ? obtained : 0,
              };
            })
          : officialSubjects.map((sub) => ({
              subject: sub.english,
              subjectName: sub.english,
              total: 100,
              totalMarks: 100,
              obtained: 0,
              obtainedMarks: 0,
            }));

      const totalMarks =
        snapRow?.totalMax ?? subjectsList.reduce((acc: number, s) => acc + Number(s.total || 100), 0);
      const obtainedMarks =
        snapRow?.totalObtained ?? subjectsList.reduce((acc: number, s) => acc + Number(s.obtained || 0), 0);
      const percentage =
        snapRow?.percentage ??
        (totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(1)) : 0);
      const grade: ExamResult['grade'] =
        (snapRow?.grade as ExamResult['grade']) ||
        (percentage >= 85
          ? 'A+'
          : percentage >= 75
          ? 'A'
          : percentage >= 65
          ? 'B'
          : percentage >= 50
          ? 'C'
          : percentage >= 33
          ? 'D'
          : 'F');

      const existingIdx = existingResults.findIndex(
        (r) =>
          r.studentId === st.id &&
          getClassMetaByIdOrName(r.classId).id === clsId &&
          (r.examTerm || '1st Term') === examTerm &&
          (r.academicYear || academicYear) === academicYear
      );

      const nextRecord: ExamResult = {
        id:
          existingIdx >= 0
            ? existingResults[existingIdx].id
            : `res-awd-${clsId}-${st.id}-${examTerm.replace(/\s+/g, '')}-${academicYear.replace(/[^a-z0-9]/gi, '')}`,
        studentId: st.id,
        studentName: st.name,
        fatherName: st.fatherName,
        rollNo: st.rollNo || st.admissionNo || String(idx + 1),
        classId: clsId,
        examTerm,
        examName: snapshot?.examTitle || `${rawSem} (${academicYear})`,
        examDate: snapshot?.date || DateFormatter.todayIso(),
        academicYear,
        subjects: subjectsList,
        subjectMarks: subjectsList.map((s) => ({
          subject: s.subject,
          subjectName: s.subject,
          maxMarks: s.total,
          totalMarks: s.total,
          obtainedMarks: s.obtained,
        })),
        totalMarks,
        totalMaxMarks: totalMarks,
        obtainedMarks,
        totalObtainedMarks: obtainedMarks,
        percentage,
        grade,
        isPassed: snapRow ? snapRow.passStatus !== 'Fail' : percentage >= 33,
        positionInClass: snapRow?.position || idx + 1,
        remarks:
          snapRow?.passStatus === 'Fail'
            ? `Needs Improvement (${percentage}%)`
            : `Grade ${grade} (${percentage}%) — Promoted`,
      };

      if (existingIdx >= 0) {
        existingResults[existingIdx] = nextRecord;
        updatedCount += 1;
      } else {
        existingResults.unshift(nextRecord);
        importedCount += 1;
      }
      processedResults.push(nextRecord);
    });

    setStoredData(STORAGE_KEYS.RESULTS, existingResults);
    safeDispatchEvent('gps-results-updated');

    return {
      ok: true,
      importedCount,
      updatedCount,
      classStudentsCount: targetStudents.length,
      results: processedResults,
      snapshotUsed: snapshot,
    };
  },

  // PART 17: Semester Exam Papers CRUD
  getExamPapers(): SemesterExamPaper[] {
    const raw = getStoredData(STORAGE_KEYS.EXAM_PAPERS, INITIAL_EXAM_PAPERS);
    return raw.map((p) => ({
      ...p,
      studentNameField: p.studentNameField || p.studentNamePlaceholder || '',
      studentNamePlaceholder: p.studentNamePlaceholder || p.studentNameField || '',
      isUrduRtl:
        p.isUrduRtl ??
        (p.languageMode === 'ur' ||
          p.subject.toLowerCase().includes('urdu') ||
          p.subject.toLowerCase().includes('islamiat') ||
          p.subject.toLowerCase().includes('pashto')),
      questions: (p.questions || []).map((q, idx) => ({
        ...q,
        questionNumber: q.questionNumber ?? idx + 1,
        questionText: q.questionText || q.text || '',
        text: q.text || q.questionText || '',
      })),
    }));
  },
  saveExamPaper(paper: SemesterExamPaper): void {
    const list = this.getExamPapers();
    const index = list.findIndex((p) => p.id === paper.id);
    if (index >= 0) {
      list[index] = paper;
    } else {
      list.unshift(paper);
    }
    setStoredData(STORAGE_KEYS.EXAM_PAPERS, list);
  },
  deleteExamPaper(id: string): void {
    const list = this.getExamPapers().filter((p) => p.id !== id);
    setStoredData(STORAGE_KEYS.EXAM_PAPERS, list);
  },

  // PART 20: Full Customization CRUD
  getCustomization(): AppCustomizationSettings {
    const stored = getStoredData<AppCustomizationSettings>(STORAGE_KEYS.CUSTOMIZATION, DEFAULT_CUSTOMIZATION);
    const mergedCustomization: AppCustomizationSettings = {
      ...DEFAULT_CUSTOMIZATION,
      ...stored,
      teacherProfilePhotoUrl: stored?.teacherProfilePhotoUrl || DEFAULT_CUSTOMIZATION.teacherProfilePhotoUrl || '/assets/aistudio/Microsoft_Profile_78e13ce1.png',
      cardSize:
        !stored?.cardSize || (stored.cardSize === 'normal' && stored.cardBorderRadius === 24)
          ? 'compact'
          : stored.cardSize,
      cardBorderRadius:
        !stored?.cardBorderRadius || stored.cardBorderRadius === 24
          ? 16
          : stored.cardBorderRadius,
      cardBorderWidth:
        stored?.cardBorderWidth === undefined || stored.cardBorderWidth === 1.5
          ? 1
          : stored.cardBorderWidth,
      cardSpacing: stored?.cardSpacing ?? DEFAULT_CUSTOMIZATION.cardSpacing ?? 12,
      dashboardColumns: 2,
      homeViewMode: stored?.homeViewMode || 'grid',
      iconSize: stored?.iconSize === 34 ? 22 : stored?.iconSize || 22,
      aboutPdfUrl: stored?.aboutPdfUrl || stored?.aboutPdfDataUrl || '',
      aboutPdfDataUrl: stored?.aboutPdfDataUrl || stored?.aboutPdfUrl || '',
      homeCardOrder: (() => {
        const mergedIntoBooksGuides = new Set(['guides', 'other_books_demand']);
        const savedOrder = stored?.homeCardOrder;
        const defaultOrder = DEFAULT_CUSTOMIZATION.homeCardOrder;
        if (!Array.isArray(savedOrder) || savedOrder.length === 0) {
          return defaultOrder;
        }
        // Seamlessly migrate legacy v1.0.7 (12-card) or v1.0.8 Prompt 01 (10-card) default order to unified order
        const isLegacy12Order =
          savedOrder.length === 12 &&
          savedOrder[0] === 'admission' &&
          savedOrder[3] === 'ptc_fund' &&
          savedOrder[7] === 'other_office_data';
        const isLegacy10Order =
          savedOrder.length === 10 &&
          savedOrder[0] === 'admission' &&
          savedOrder[9] === 'ssr';
        if (isLegacy12Order || isLegacy10Order) {
          return defaultOrder;
        }
        // Preserve custom user order while removing the 2 modules merged into Books & Guides (Prompt 05) without duplicates
        const seen = new Set<string>();
        const mergedOrder: string[] = [];
        for (const id of [...savedOrder, ...(defaultOrder || [])]) {
          if (mergedIntoBooksGuides.has(id)) continue;
          if (!seen.has(id)) {
            seen.add(id);
            mergedOrder.push(id);
          }
        }
        return mergedOrder;
      })(),
      otherCardOrder: (() => {
        const mergedIntoBooksGuides = new Set(['guides', 'other_books_demand']);
        const savedOther = stored?.otherCardOrder;
        if (!Array.isArray(savedOther)) return [];
        const isLegacyDefaultOther =
          savedOther.length === 8 &&
          savedOther[0] === 'classes' &&
          savedOther[7] === 'other_daily_diary';
        return isLegacyDefaultOther
          ? []
          : savedOther.filter((id) => !mergedIntoBooksGuides.has(id));
      })(),
      cardColors: (() => {
        const legacyCardColorDefaults: Record<string, string[]> = {
          admission: ['#9333ea', '#8b27e4', '#2563eb'],
          qr_scanner: ['#00c896', '#16b987', '#d97706'],
          other_attendance: ['#00c896', '#16b987', '#d97706'],
          staff: ['#1d4ed8', '#1f54da', '#0d9488'],
          ptc_fund: ['#2563eb'],
          books: ['#ef4444', '#f43234', '#ea580c'],
          gallery: ['#f59e0b', '#fa861b', '#e11d48'],
          videos: ['#0284c7', '#1b8ee2', '#7c3aed'],
          other_office_data: ['#4f46e5'],
          other_backup: ['#1e293b'],
          other_ai: ['#7c3aed', '#6e3ed0'],
          ssr: ['#0d9488', '#257d78'],
          guides: ['#00b0f0', '#ea580c'],
          other: ['#f43f5e', '#f73361'],
          classes: ['#00b050'],
          other_certificate: ['#7c3aed'],
          other_struck_off: ['#e11d48'],
          other_timetable: ['#0284c7'],
          other_results: ['#d97706'],
          other_exam_1: ['#0d9488'],
          other_exam_2: ['#059669'],
          other_lesson_plans: ['#0891b2'],
          other_daily_diary: ['#8b5cf6'],
        };
        const merged = {
          ...DEFAULT_CUSTOMIZATION.cardColors,
          ...(stored?.cardColors || {}),
        };
        for (const [k, legacyHexList] of Object.entries(legacyCardColorDefaults)) {
          const cur = (merged[k] || '').toLowerCase();
          if (legacyHexList.includes(cur)) {
            merged[k] = DEFAULT_CUSTOMIZATION.cardColors[k];
          }
        }
        return merged;
      })(),
      customIcons: {
        ...(stored?.customIcons || {}),
      },
      cardAdvancedConfigs: {
        ...(stored?.cardAdvancedConfigs || {}),
      },
      wallpaperConfig: {
        ...DEFAULT_CUSTOMIZATION.wallpaperConfig,
        ...(stored?.wallpaperConfig || {}),
      },
      dashboardWallpaperUrl: stored?.dashboardWallpaperUrl || '',
      dashboardWallpaperConfig: {
        ...DEFAULT_CUSTOMIZATION.dashboardWallpaperConfig,
        ...(stored?.dashboardWallpaperConfig || {}),
      },
      homeBottomButtonsOrder:
        stored?.homeBottomButtonsOrder && stored.homeBottomButtonsOrder.length === 4
          ? stored.homeBottomButtonsOrder
          : DEFAULT_CUSTOMIZATION.homeBottomButtonsOrder,
      homeBottomButtonsConfig: (() => {
        const defaults = DEFAULT_CUSTOMIZATION.homeBottomButtonsConfig!;
        const saved: Partial<Record<HomeBottomButtonId, HomeBottomButtonConfig>> =
          stored?.homeBottomButtonsConfig || {};
        const legacyColorMap: Record<
          HomeBottomButtonId,
          { bg: string; grad: string }
        > = {
          storage: { bg: '#047857', grad: '#065f46' },
          move_card: { bg: '#0f172a', grad: '#1e293b' },
          view_mode: { bg: '#1d4ed8', grad: '#1e40af' },
          customize: { bg: '#7c3aed', grad: '#5b21b6' },
        };
        const ids: HomeBottomButtonId[] = ['storage', 'move_card', 'view_mode', 'customize'];
        const merged = { ...defaults } as Record<HomeBottomButtonId, HomeBottomButtonConfig>;
        for (const id of ids) {
          const s = saved[id];
          if (!s) continue;
          const legacy = legacyColorMap[id];
          const isLegacyDefault =
            (s.bgColor || '').toLowerCase() === legacy.bg.toLowerCase() &&
            ((s.gradientTo || '').toLowerCase() === legacy.grad.toLowerCase() || !s.gradientTo);
          merged[id] = {
            ...defaults[id],
            ...s,
            ...(isLegacyDefault
              ? {
                  bgColor: defaults[id].bgColor,
                  gradientTo: defaults[id].gradientTo,
                  textColor: defaults[id].textColor,
                }
              : {}),
          };
        }
        return merged;
      })(),
      fileFormatIcons: {
        ...(stored?.fileFormatIcons || {}),
      },
      fontPreferences: {
        ...(DEFAULT_CUSTOMIZATION.fontPreferences || {}),
        ...(stored?.fontPreferences || {}),
      },
      aboutSocialLinks: {
        ...DEFAULT_CUSTOMIZATION.aboutSocialLinks,
        ...(stored?.aboutSocialLinks || {}),
      },
    };
    const { settings: distinctSettings, changed } =
      HomeCardThemeManager.ensureDistinctCardColors(mergedCustomization);

    let finalSettings = distinctSettings;
    let needsSave = changed;

    // One-time idempotent migration: move Backup & Restore (other_backup) from Home to Other
    const BACKUP_TO_OTHER_MIGRATION_KEY = 'gps_chambai_backup_moved_to_other_v1';
    try {
      const alreadyMigrated =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(BACKUP_TO_OTHER_MIGRATION_KEY) === '1';
      if (!alreadyMigrated) {
        const nextHomeOrder = (finalSettings.homeCardOrder || []).filter(
          (id) => id !== 'other_backup'
        );
        const existingOtherOrder = finalSettings.otherCardOrder || [];
        const nextOtherOrder = existingOtherOrder.includes('other_backup')
          ? existingOtherOrder
          : [...existingOtherOrder, 'other_backup'];
        finalSettings = {
          ...finalSettings,
          homeCardOrder: nextHomeOrder,
          otherCardOrder: nextOtherOrder,
          moduleLocationMap: {
            ...(finalSettings.moduleLocationMap || {}),
            other_backup: 'other',
          },
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(BACKUP_TO_OTHER_MIGRATION_KEY, '1');
        }
      }
    } catch {
      // Ignore storage errors
    }

    // Clean up any legacy 'dashboard' standalone module card from saved orders (Dashboard now sits directly at top of Home)
    if (
      (finalSettings.homeCardOrder || []).includes('dashboard') ||
      (finalSettings.otherCardOrder || []).includes('dashboard')
    ) {
      finalSettings = {
        ...finalSettings,
        homeCardOrder: (finalSettings.homeCardOrder || []).filter((id) => id !== 'dashboard'),
        otherCardOrder: (finalSettings.otherCardOrder || []).filter((id) => id !== 'dashboard'),
      };
      needsSave = true;
    }

    // One-time idempotent v1.3.1 migration:
    // 1. Consolidate the 3 attendance modules inside DailyAttendance ('other_attendance') on Home Screen
    // 2. Ensure the 4 Students Records modules live inside 'admission' (Students Records hub)
    const HUB_FOLDERS_MIGRATION_KEY = 'gps_chambai_hub_folders_v131';
    try {
      const migrationDone =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(HUB_FOLDERS_MIGRATION_KEY) === '1';
      if (!migrationDone) {
        const attendanceChildren = new Set(['teacher_attendance', 'student_attendance', 'qr_attendance', 'board_attendance', 'other_qr_scanner']);
        const admissionChildren = new Set([
          'admission_new_admission',
          'admission_students_record',
          'admission_monthly_new',
          'admission_daily_enrollment',
        ]);

        const collapseAttendanceInList = (arr: string[], injectIfMissing: boolean): string[] => {
          const out: string[] = [];
          const seen = new Set<string>();
          let insertedAttendanceHub = false;
          for (const id of arr) {
            if (admissionChildren.has(id)) continue;
            if (id === 'other_attendance' || attendanceChildren.has(id)) {
              if (!insertedAttendanceHub && !seen.has('other_attendance')) {
                seen.add('other_attendance');
                out.push('other_attendance');
                insertedAttendanceHub = true;
              }
              continue;
            }
            if (!seen.has(id)) {
              seen.add(id);
              out.push(id);
            }
          }
          if (injectIfMissing && !seen.has('other_attendance')) {
            const admIdx = out.indexOf('admission');
            if (admIdx >= 0) {
              out.splice(admIdx + 1, 0, 'other_attendance');
            } else {
              out.unshift('other_attendance');
            }
          }
          return out;
        };

        const hadInOther = (finalSettings.otherCardOrder || []).includes('other_attendance');
        const nextLocMap: Record<string, string> = {
          ...(finalSettings.moduleLocationMap || {}),
          teacher_attendance: 'other_attendance',
          student_attendance: 'other_attendance',
          qr_attendance: 'other_attendance',
          board_attendance: 'other_attendance',
          admission_new_admission: 'admission',
          admission_students_record: 'admission',
          admission_monthly_new: 'admission',
          admission_daily_enrollment: 'admission',
        };
        if (hadInOther) {
          nextLocMap.other_attendance = 'other';
        } else if (nextLocMap.other_attendance !== 'home') {
          nextLocMap.other_attendance = 'home';
        }

        // Clean any stale customName on admission that simply mirrored old English name "Admission"
        const nextCustomNames = { ...(finalSettings.cardCustomNames || {}) };
        if (nextCustomNames.admission?.en?.trim().toLowerCase() === 'admission') {
          delete nextCustomNames.admission;
        }

        finalSettings = {
          ...finalSettings,
          moduleLocationMap: nextLocMap,
          cardCustomNames: nextCustomNames,
          homeCardOrder: collapseAttendanceInList(finalSettings.homeCardOrder || [], !hadInOther),
          otherCardOrder: hadInOther
            ? collapseAttendanceInList(finalSettings.otherCardOrder || [], false)
            : (finalSettings.otherCardOrder || []).filter(
                (id) => !attendanceChildren.has(id) && !admissionChildren.has(id)
              ),
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(HUB_FOLDERS_MIGRATION_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    // One-time idempotent v1.3.3 hub consolidation migration:
    // Consolidate Students Records (5 modules), DailyAttendance (3 modules),
    // Gallery (Images + Videos), Exam Module (4 exam/result/timetable),
    // Classes (Class + 4 academic records), and Office Data Module (SSR + PTC Funds + Office Data)
    const HUB_FOLDERS_V133_KEY = 'gps_chambai_hub_folders_v133';
    try {
      const migrationDone133 =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(HUB_FOLDERS_V133_KEY) === '1';
      if (!migrationDone133) {
        const consolidatedChildren = new Set([
          'admission_new_admission',
          'admission_students_record',
          'admission_monthly_new',
          'admission_daily_enrollment',
          'admission_camera',
          'teacher_attendance',
          'student_attendance',
          'qr_attendance',
          'other_qr_scanner',
          'gallery_images',
          'videos',
          'other_exam_1',
          'other_exam_2',
          'other_timetable',
          'other_results',
          'class_module_main',
          'other_certificate',
          'other_struck_off',
          'other_lesson_plans',
          'other_daily_diary',
          'ssr',
          'ptc_fund',
          'other_office_data',
        ]);

        const nextHome: string[] = [];
        const seenHome = new Set<string>();
        for (const id of finalSettings.homeCardOrder || []) {
          if (consolidatedChildren.has(id)) continue;
          if (!seenHome.has(id)) {
            seenHome.add(id);
            nextHome.push(id);
          }
        }
        // Ensure all 6 permanent hubs appear cleanly on Home Screen unless moved explicitly to 'other'
        const otherSet = new Set(finalSettings.otherCardOrder || []);
        for (const hubId of ['admission', 'other_attendance', 'classes', 'exam_hub', 'office_data_hub', 'gallery']) {
          if (!seenHome.has(hubId) && !otherSet.has(hubId)) {
            seenHome.add(hubId);
            const admIdx = nextHome.indexOf('admission');
            if (hubId === 'other_attendance' && admIdx >= 0) {
              nextHome.splice(admIdx + 1, 0, hubId);
            } else {
              nextHome.push(hubId);
            }
          }
        }

        const nextOther = (finalSettings.otherCardOrder || []).filter(
          (id) => !consolidatedChildren.has(id)
        );

        const nextCustomNames = { ...(finalSettings.cardCustomNames || {}) };
        if (nextCustomNames.classes?.en?.trim().toLowerCase() === 'class') {
          delete nextCustomNames.classes;
        }
        if (nextCustomNames.admission?.en?.trim().toLowerCase() === 'admission') {
          delete nextCustomNames.admission;
        }

        finalSettings = {
          ...finalSettings,
          cardCustomNames: nextCustomNames,
          homeCardOrder: nextHome,
          otherCardOrder: nextOther,
          moduleLocationMap: {
            ...(finalSettings.moduleLocationMap || {}),
            admission_new_admission: 'admission',
            admission_students_record: 'admission',
            admission_monthly_new: 'admission',
            admission_daily_enrollment: 'admission',
            admission_camera: 'admission',
            teacher_attendance: 'other_attendance',
            student_attendance: 'other_attendance',
            qr_attendance: 'other_attendance',
            board_attendance: 'other_attendance',
            other_qr_scanner: 'other_attendance',
            gallery_images: 'gallery',
            videos: 'gallery',
            other_exam_1: 'exam_hub',
            other_exam_2: 'exam_hub',
            other_timetable: 'exam_hub',
            other_results: 'exam_hub',
            class_module_main: 'classes',
            other_certificate: 'classes',
            other_struck_off: 'classes',
            other_lesson_plans: 'classes',
            other_daily_diary: 'classes',
            ssr: 'office_data_hub',
            ptc_fund: 'office_data_hub',
            other_office_data: 'office_data_hub',
          },
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(HUB_FOLDERS_V133_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    // Enforce permanent lock of all 6 hubs & all 21 consolidated sub-modules
    const LOCKED_CHILD_LOCATION_MAP: Record<string, string> = {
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

    // One-time idempotent v1.3.4 migration:
    // Move Camera permanently to Gallery & refresh renamed hub titles (Exam, Office Data, Daily Attendance)
    const V134_MIGRATION_KEY = 'gps_chambai_v134_camera_gallery_renames';
    try {
      const done134 =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(V134_MIGRATION_KEY) === '1';
      if (!done134) {
        const nextCustomNames = { ...(finalSettings.cardCustomNames || {}) };
        if (nextCustomNames.exam_hub?.en?.trim().toLowerCase() === 'exam module') {
          delete nextCustomNames.exam_hub;
        }
        if (nextCustomNames.office_data_hub?.en?.trim().toLowerCase() === 'office data module') {
          delete nextCustomNames.office_data_hub;
        }
        if (nextCustomNames.other_attendance?.en?.trim().toLowerCase() === 'dailyattendance') {
          delete nextCustomNames.other_attendance;
        }
        finalSettings = {
          ...finalSettings,
          cardCustomNames: nextCustomNames,
          moduleLocationMap: {
            ...(finalSettings.moduleLocationMap || {}),
            admission_camera: 'gallery',
          },
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(V134_MIGRATION_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    // One-time idempotent v1.3.5 migration:
    // Restore original solid module colors (original_solid) on Home Screen & all Hub sub-modules
    const V135_SOLID_COLORS_MIGRATION_KEY = 'gps_chambai_v135_original_solid_colors';
    try {
      const done135 =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(V135_SOLID_COLORS_MIGRATION_KEY) === '1';
      if (!done135) {
        const nextCardColors: Record<string, string> = { ...(finalSettings.cardColors || {}) };
        const nextGradientTo: Record<string, string> = { ...(finalSettings.cardGradientToColors || {}) };
        for (const [modId, theme] of Object.entries(DISTINCT_HOME_CARD_THEMES)) {
          nextCardColors[modId] = theme.gradientFrom;
          nextGradientTo[modId] = theme.gradientTo;
        }
        finalSettings = {
          ...finalSettings,
          cardColors: nextCardColors as AppCustomizationSettings['cardColors'],
          cardGradientToColors: nextGradientTo,
          dashboardWallpaperConfig: {
            ...DEFAULT_CUSTOMIZATION.dashboardWallpaperConfig,
            ...(finalSettings.dashboardWallpaperConfig || {}),
            homeCardDesign: 'original_solid',
            otherCardDesign: 'original_solid',
            homeCards3dGlass: false,
            otherCards3dGlass: false,
          },
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(V135_SOLID_COLORS_MIGRATION_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    // One-time idempotent v1.3.9 migration:
    // Apply exact solid reference colors + exact 10-card Home Screen position order from reference screenshot
    const V139_SOLID_REFERENCE_KEY = 'gps_chambai_v139_solid_reference_layout_colors';
    try {
      const done139 =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(V139_SOLID_REFERENCE_KEY) === '1';
      if (!done139) {
        const nextCardColors: Record<string, string> = { ...(finalSettings.cardColors || {}) };
        const nextGradientTo: Record<string, string> = { ...(finalSettings.cardGradientToColors || {}) };
        const nextAdvConfigs: Record<string, Record<string, unknown>> = {
          ...((finalSettings.cardAdvancedConfigs || {}) as Record<string, Record<string, unknown>>),
        };
        for (const [modId, theme] of Object.entries(DISTINCT_HOME_CARD_THEMES)) {
          nextCardColors[modId] = theme.gradientFrom;
          nextGradientTo[modId] = theme.gradientTo;
          if (nextAdvConfigs[modId]) {
            const copy = { ...nextAdvConfigs[modId] };
            delete copy.gradientFrom;
            delete copy.gradientTo;
            delete copy.solidColor;
            delete copy.colorMode;
            nextAdvConfigs[modId] = copy;
          }
        }
        const refHomeIds = DEFAULT_CUSTOMIZATION.homeCardOrder || [];
        const refSet = new Set(refHomeIds);
        const existingHome = finalSettings.homeCardOrder || [];
        const customExtrasOnHome = existingHome.filter((id) => !refSet.has(id));
        const otherSet = new Set(finalSettings.otherCardOrder || []);
        const refVisibleOnHome = refHomeIds.filter((id) => !otherSet.has(id));
        const nextHomeOrder = [...refVisibleOnHome, ...customExtrasOnHome];

        finalSettings = {
          ...finalSettings,
          homeCardOrder: nextHomeOrder,
          cardColors: nextCardColors as AppCustomizationSettings['cardColors'],
          cardGradientToColors: nextGradientTo,
          cardAdvancedConfigs: nextAdvConfigs as AppCustomizationSettings['cardAdvancedConfigs'],
          dashboardWallpaperConfig: {
            ...DEFAULT_CUSTOMIZATION.dashboardWallpaperConfig,
            ...(finalSettings.dashboardWallpaperConfig || {}),
            homeCardDesign: 'original_solid',
            otherCardDesign: 'original_solid',
            homeCards3dGlass: false,
            otherCards3dGlass: false,
          },
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(V139_SOLID_REFERENCE_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    // One-time idempotent v1.4.7 migration: retire standalone My Scan now that scanning lives inside Gallery Camera -> SCAN
    const V147_RETIRE_MY_SCAN_KEY = 'gps_chambai_v147_retire_standalone_my_scan';
    try {
      const done147 =
        typeof localStorage !== 'undefined' &&
        localStorage.getItem(V147_RETIRE_MY_SCAN_KEY) === '1';
      if (!done147) {
        const nextLoc = { ...(finalSettings.moduleLocationMap || {}) };
        delete nextLoc.gallery_my_scan;
        delete nextLoc.other_my_scan;
        finalSettings = {
          ...finalSettings,
          moduleLocationMap: nextLoc,
        };
        needsSave = true;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(V147_RETIRE_MY_SCAN_KEY, '1');
        }
      }
    } catch {
      // ignore storage errors
    }

    const LOCKED_NON_DELETABLE_IDS = new Set([
      'other',
      'admission',
      'other_attendance',
      'gallery',
      'exam_hub',
      'classes',
      'office_data_hub',
      ...Object.keys(LOCKED_CHILD_LOCATION_MAP),
    ]);
    const LOCKED_CHILD_IDS = new Set(Object.keys(LOCKED_CHILD_LOCATION_MAP));
    const RETIRED_STANDALONE_IDS = new Set([
      'gallery_my_scan',
      'other_my_scan',
      'other_files',
      'monthly_attendance_2',
    ]);
    const cleanDeleted = (finalSettings.deletedModuleIds || []).filter(
      (id) => !LOCKED_NON_DELETABLE_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
    );
    const cleanHome = (finalSettings.homeCardOrder || []).filter(
      (id) => !LOCKED_CHILD_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
    );
    const cleanOther = (finalSettings.otherCardOrder || []).filter(
      (id) => !LOCKED_CHILD_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
    );
    const pinnedLocMap: Record<string, string> = {
      ...(finalSettings.moduleLocationMap || {}),
      ...LOCKED_CHILD_LOCATION_MAP,
    };
    delete pinnedLocMap.gallery_my_scan;
    delete pinnedLocMap.other_my_scan;
    delete pinnedLocMap.monthly_attendance_2;
    const hadLockedAnomaly =
      cleanDeleted.length !== (finalSettings.deletedModuleIds || []).length ||
      cleanHome.length !== (finalSettings.homeCardOrder || []).length ||
      cleanOther.length !== (finalSettings.otherCardOrder || []).length ||
      Boolean(finalSettings.moduleLocationMap?.gallery_my_scan) ||
      Boolean(finalSettings.moduleLocationMap?.other_my_scan) ||
      Boolean(finalSettings.moduleLocationMap?.monthly_attendance_2) ||
      Object.entries(LOCKED_CHILD_LOCATION_MAP).some(
        ([k, v]) => finalSettings.moduleLocationMap?.[k] !== v
      );
    if (hadLockedAnomaly) {
      finalSettings = {
        ...finalSettings,
        deletedModuleIds: cleanDeleted,
        homeCardOrder: cleanHome,
        otherCardOrder: cleanOther,
        moduleLocationMap: pinnedLocMap,
      };
      needsSave = true;
    }

    if (needsSave) {
      setStoredData(STORAGE_KEYS.CUSTOMIZATION, finalSettings);
    }
    return finalSettings;
  },
  saveCustomization(settings: AppCustomizationSettings): void {
    const LOCKED_CHILD_LOCATION_MAP: Record<string, string> = {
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
    const LOCKED_NON_DELETABLE_IDS = new Set([
      'other',
      'admission',
      'other_attendance',
      'gallery',
      'exam_hub',
      'classes',
      'office_data_hub',
      ...Object.keys(LOCKED_CHILD_LOCATION_MAP),
    ]);
    const LOCKED_CHILD_IDS = new Set(Object.keys(LOCKED_CHILD_LOCATION_MAP));
    const RETIRED_STANDALONE_IDS = new Set([
      'gallery_my_scan',
      'other_my_scan',
      'other_files',
      'monthly_attendance_2',
    ]);
    const nextLocMap: Record<string, string> = {
      ...(settings.moduleLocationMap || {}),
      ...LOCKED_CHILD_LOCATION_MAP,
    };
    delete nextLocMap.gallery_my_scan;
    delete nextLocMap.other_my_scan;
    delete nextLocMap.monthly_attendance_2;
    const normalizedSettings: AppCustomizationSettings = {
      ...settings,
      deletedModuleIds: (settings.deletedModuleIds || []).filter(
        (id) => !LOCKED_NON_DELETABLE_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
      ),
      homeCardOrder: (settings.homeCardOrder || []).filter(
        (id) => !LOCKED_CHILD_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
      ),
      otherCardOrder: (settings.otherCardOrder || []).filter(
        (id) => !LOCKED_CHILD_IDS.has(id) && !RETIRED_STANDALONE_IDS.has(id)
      ),
      moduleLocationMap: nextLocMap,
    };
    setStoredData(STORAGE_KEYS.CUSTOMIZATION, normalizedSettings);
    window.dispatchEvent(new Event('gps-customization-updated'));
    // Automatically compress any embedded base64 images > 35KB in background so localStorage stays compact
    try {
      const rawLen = JSON.stringify(normalizedSettings).length;
      if (rawLen > 100000) {
        void compressCustomizationImages(normalizedSettings).then((compressed) => {
          const compStr = JSON.stringify(compressed);
          if (compStr.length < rawLen) {
            memoryStorageCache.set(STORAGE_KEYS.CUSTOMIZATION, compStr);
            try {
              localStorage.setItem(STORAGE_KEYS.CUSTOMIZATION, compStr);
            } catch {
              // ignore
            }
          }
        });
      }
    } catch {
      // ignore
    }
  },
  resetCustomization(): AppCustomizationSettings {
    setStoredData(STORAGE_KEYS.CUSTOMIZATION, DEFAULT_CUSTOMIZATION);
    window.dispatchEvent(new Event('gps-customization-updated'));
    return DEFAULT_CUSTOMIZATION;
  },

  // Notifications CRUD
  getNotifications(): AppNotificationItem[] {
    const raw = getStoredData(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    return raw.map((n) => ({
      ...n,
      read: n.read ?? n.isRead ?? false,
      isRead: n.isRead ?? n.read ?? false,
    }));
  },
  saveNotification(item: AppNotificationItem): void {
    const list = this.getNotifications();
    const index = list.findIndex((n) => n.id === item.id);
    if (index >= 0) {
      list[index] = item;
    } else {
      list.unshift(item);
    }
    setStoredData(STORAGE_KEYS.NOTIFICATIONS, list);
    window.dispatchEvent(new Event('gps-notifications-updated'));
  },
  markAllNotificationsRead(): void {
    const list = this.getNotifications().map((n) => ({ ...n, isRead: true, read: true }));
    setStoredData(STORAGE_KEYS.NOTIFICATIONS, list);
    window.dispatchEvent(new Event('gps-notifications-updated'));
  },
  deleteNotification(id: string): void {
    const list = this.getNotifications().filter((n) => n.id !== id);
    setStoredData(STORAGE_KEYS.NOTIFICATIONS, list);
    window.dispatchEvent(new Event('gps-notifications-updated'));
  },
  deleteAllNotifications(): void {
    setStoredData(STORAGE_KEYS.NOTIFICATIONS, []);
    window.dispatchEvent(new Event('gps-notifications-updated'));
  },

  // Student Daily Diary CRUD (روزمرہ ڈائری)
  getDailyDiaries(): StudentDailyDiaryItem[] {
    return getStoredData(STORAGE_KEYS.DAILY_DIARIES, INITIAL_DAILY_DIARIES);
  },
  saveDailyDiary(diary: StudentDailyDiaryItem): void {
    const list = this.getDailyDiaries();
    const index = list.findIndex((d) => d.id === diary.id);
    if (index >= 0) {
      list[index] = diary;
    } else {
      list.unshift(diary);
    }
    setStoredData(STORAGE_KEYS.DAILY_DIARIES, list);
    window.dispatchEvent(new Event('gps-daily-diaries-updated'));
  },
  deleteDailyDiary(id: string): void {
    const list = this.getDailyDiaries().filter((d) => d.id !== id);
    setStoredData(STORAGE_KEYS.DAILY_DIARIES, list);
    window.dispatchEvent(new Event('gps-daily-diaries-updated'));
  },

  // Database Stats
  getDatabaseStats() {
    const classes = this.getClasses();
    const books = this.getBooks();
    const oldBooks = this.getOldBooks();
    const kpSubjects = this.getKpOfficialSubjects();
    const videos = this.getVideos();
    const students = this.getStudents();
    const attendance = this.getAttendance();
    const results = this.getResults();
    const lessonPlans = this.getLessonPlans();
    const timetable = this.getTimetable();
    const staff = this.getStaff();
    const gallery = this.getGallery();
    const ptcMembers = this.getPtcMembers();
    const ptcTransactions = this.getPtcTransactions();
    const officeDocs = this.getOfficeDocs();
    const booksDemand = this.getBooksDemand();
    const dailyEnrolment = this.getDailyEnrolment();
    const certificates = this.getCertificates();
    const struckOff = this.getStruckOffRecords();
    const examPapers = this.getExamPapers();

    const counts = {
      classes: classes.length,
      books: books.length,
      oldBooks: oldBooks.length,
      kpSubjects: kpSubjects.length,
      videos: videos.length,
      students: students.length,
      attendance: attendance.length,
      results: results.length,
      lessonPlans: lessonPlans.length,
      timetable: timetable.length,
      staff: staff.length,
      gallery: gallery.length,
      ptcMembers: ptcMembers.length,
      ptcTransactions: ptcTransactions.length,
      officeDocs: officeDocs.length,
      booksDemand: booksDemand.length,
      dailyEnrolment: dailyEnrolment.length,
      certificates: certificates.length,
      struckOff: struckOff.length,
      examPapers: examPapers.length,
    };

    const totalRecords = Object.values(counts).reduce((a, b) => a + b, 0);

    let storageSizeBytes = 0;
    try {
      for (const key of Object.values(STORAGE_KEYS)) {
        const item = localStorage.getItem(key);
        if (item) {
          storageSizeBytes += item.length * 2;
        }
      }
    } catch {
      storageSizeBytes = 102400;
    }

    return {
      totalRecords,
      storageSizeBytes,
      storageSizeKb: Math.max(1, Math.round(storageSizeBytes / 1024)),
      counts,
    };
  },

  // PART 4: Backup & Restore (Full Database Export & Validated Restore)
  exportDatabaseJSON(): string {
    const exportObject = {
      app: 'GPS Chambai',
      version: '2.0.0',
      exportDate: new Date().toISOString(),
      folderTarget: 'GPS Chambai',
      classes: this.getClasses(),
      books: this.getBooks(),
      oldBooks: this.getOldBooks(),
      kpSubjects: this.getKpOfficialSubjects(),
      videos: this.getVideos(),
      students: this.getAllStudentsIncludingArchived(),
      usedAdmissionNumbers: this.getUsedAdmissionNumbers(),
      attendance: this.getAttendance(),
      results: this.getResults(),
      lessonPlans: this.getLessonPlans(),
      timetable: this.getTimetable(),
      timetableGrid: getStoredData(STORAGE_KEYS.TIMETABLE_GRID, {}),
      staff: this.getStaff(),
      gallery: this.getGallery(),
      ptcInfo: this.getPtcInfo(),
      ptcMembers: this.getPtcMembers(),
      ptcTransactions: this.getPtcTransactions(),
      ptcCategorizedFund: this.getPtcCategorizedFund(),
      ptcGrantRates: this.getPtcGrantRates(),
      ptcGrantAllocations: this.getPtcGrantAllocations(),
      teacherAttendance: this.getTeacherAttendance(),
      teacherAttendanceAudit: this.getTeacherAttendanceAudit(),
      dailyDiaries: this.getDailyDiaries(),
      hirsCv: this.getHirsCv(),
      schoolAbout: this.getSchoolAbout(),
      whatsappSettings: this.getWhatsAppSettings(),
      officeDocs: this.getOfficeDocs(),
      booksDemand: this.getBooksDemand(),
      basicFacilities: this.getBasicFacilities(),
      dailyEnrolment: this.getDailyEnrolment(),
      dailyEnrollmentRecords: this.getDailyEnrollmentRecords(),
      monthlyEnrolment: this.getMonthlyEnrolment(),
      monthlyNewAdmissionSheets: this.getMonthlyNewAdmissionSheets(),
      classEnrolment: this.getClassEnrolment(),
      certificates: this.getCertificates(),
      struckOff: this.getStruckOffRecords(),
      examPapers: this.getExamPapers(),
      customization: this.getCustomization(),
      settings: this.getSettings(),
    };
    return JSON.stringify(exportObject, null, 2);
  },

  validateBackupJSON(jsonString: string): {
    valid: boolean;
    message: string;
    error?: string;
    summary?: Record<string, number>;
  } {
    try {
      const data = JSON.parse(jsonString);
      if (!data || typeof data !== 'object') {
        return { valid: false, message: 'Invalid JSON file format.', error: 'Invalid JSON file format.' };
      }
      const hasKnownCollection =
        Array.isArray(data.students) ||
        Array.isArray(data.staff) ||
        Array.isArray(data.books) ||
        Array.isArray(data.classes) ||
        Array.isArray(data.ptcTransactions);

      if (!hasKnownCollection) {
        const msg = 'Backup file does not contain recognized GPS Chambai school database tables.';
        return { valid: false, message: msg, error: msg };
      }

      const studentsCount = Array.isArray(data.students) ? data.students.length : 0;
      const staffCount = Array.isArray(data.staff) ? data.staff.length : 0;
      const booksCount = Array.isArray(data.books) ? data.books.length : 0;
      const transactionsCount = Array.isArray(data.ptcTransactions) ? data.ptcTransactions.length : 0;
      const resultsCount = Array.isArray(data.results) ? data.results.length : 0;
      const attendanceCount = Array.isArray(data.attendance) ? data.attendance.length : 0;
      const galleryCount = Array.isArray(data.gallery) ? data.gallery.length : 0;

      const totalRecords =
        studentsCount +
        staffCount +
        booksCount +
        transactionsCount +
        resultsCount +
        attendanceCount +
        galleryCount;

      return {
        valid: true,
        message: 'Backup file validated successfully.',
        summary: {
          Students: studentsCount,
          Staff: staffCount,
          Books: booksCount,
          Transactions: transactionsCount,
          Results: resultsCount,
          Attendance: attendanceCount,
          Total: totalRecords,
        },
      };
    } catch {
      const msg = 'Selected file is not a valid JSON backup.';
      return { valid: false, message: msg, error: msg };
    }
  },

  importDatabaseJSON(jsonString: string): boolean {
    try {
      const validation = this.validateBackupJSON(jsonString);
      if (!validation.valid) return false;

      const data = JSON.parse(jsonString);
      if (data.classes && Array.isArray(data.classes)) setStoredData(STORAGE_KEYS.CLASSES, data.classes);
      if (data.books && Array.isArray(data.books)) setStoredData(STORAGE_KEYS.BOOKS, data.books);
      if (data.oldBooks && Array.isArray(data.oldBooks)) setStoredData(STORAGE_KEYS.OLD_BOOKS, data.oldBooks);
      if (data.kpSubjects && Array.isArray(data.kpSubjects)) setStoredData(STORAGE_KEYS.KP_SUBJECTS, data.kpSubjects);
      if (data.videos && Array.isArray(data.videos)) setStoredData(STORAGE_KEYS.VIDEOS, data.videos);
      if (data.students && Array.isArray(data.students)) setStoredData(STORAGE_KEYS.STUDENTS, data.students);
      if (data.usedAdmissionNumbers && Array.isArray(data.usedAdmissionNumbers)) {
        setStoredData(STORAGE_KEYS.USED_ADMISSION_NUMBERS, data.usedAdmissionNumbers);
      }
      if (data.attendance && Array.isArray(data.attendance)) setStoredData(STORAGE_KEYS.ATTENDANCE, data.attendance);
      if (data.results && Array.isArray(data.results)) setStoredData(STORAGE_KEYS.RESULTS, data.results);
      if (data.lessonPlans && Array.isArray(data.lessonPlans)) setStoredData(STORAGE_KEYS.LESSON_PLANS, data.lessonPlans);
      if (data.timetable && Array.isArray(data.timetable)) setStoredData(STORAGE_KEYS.TIMETABLE, data.timetable);
      if (data.timetableGrid && typeof data.timetableGrid === 'object') setStoredData(STORAGE_KEYS.TIMETABLE_GRID, data.timetableGrid);
      if (data.staff && Array.isArray(data.staff)) {
        setStoredData(STORAGE_KEYS.STAFF, data.staff);
        setStoredData(STORAGE_KEYS.OFFICIAL_TEACHERS, data.staff);
      }
      if (data.gallery && Array.isArray(data.gallery)) setStoredData(STORAGE_KEYS.GALLERY, data.gallery);
      if (data.ptcInfo) setStoredData(STORAGE_KEYS.PTC_INFO, data.ptcInfo);
      if (data.ptcMembers && Array.isArray(data.ptcMembers)) setStoredData(STORAGE_KEYS.PTC_MEMBERS, data.ptcMembers);
      if (data.ptcTransactions && Array.isArray(data.ptcTransactions)) setStoredData(STORAGE_KEYS.PTC_TRANSACTIONS, data.ptcTransactions);
      if (data.ptcCategorizedFund) setStoredData(STORAGE_KEYS.PTC_CATEGORIZED_FUND, data.ptcCategorizedFund);
      if (data.ptcGrantRates) setStoredData(STORAGE_KEYS.PTC_GRANT_RATES, data.ptcGrantRates);
      if (data.ptcGrantAllocations && Array.isArray(data.ptcGrantAllocations)) setStoredData(STORAGE_KEYS.PTC_GRANT_ALLOCATIONS, data.ptcGrantAllocations);
      if (data.teacherAttendance && Array.isArray(data.teacherAttendance)) setStoredData(STORAGE_KEYS.TEACHER_ATTENDANCE, data.teacherAttendance);
      if (data.teacherAttendanceAudit && Array.isArray(data.teacherAttendanceAudit)) setStoredData(STORAGE_KEYS.TEACHER_ATTENDANCE_AUDIT, data.teacherAttendanceAudit);
      if (data.dailyDiaries && Array.isArray(data.dailyDiaries)) setStoredData(STORAGE_KEYS.DAILY_DIARIES, data.dailyDiaries);
      if (data.hirsCv) setStoredData(STORAGE_KEYS.HIRS_CV, data.hirsCv);
      if (data.schoolAbout) setStoredData(STORAGE_KEYS.SCHOOL_ABOUT, data.schoolAbout);
      if (data.whatsappSettings) setStoredData(STORAGE_KEYS.WHATSAPP_SETTINGS, data.whatsappSettings);
      if (data.officeDocs && Array.isArray(data.officeDocs)) setStoredData(STORAGE_KEYS.OFFICE_DOCS, data.officeDocs);
      if (data.booksDemand && Array.isArray(data.booksDemand)) setStoredData(STORAGE_KEYS.BOOKS_DEMAND, data.booksDemand);
      if (data.basicFacilities) setStoredData(STORAGE_KEYS.BASIC_FACILITIES, data.basicFacilities);
      if (data.dailyEnrolment && Array.isArray(data.dailyEnrolment)) setStoredData(STORAGE_KEYS.DAILY_ENROLMENT, data.dailyEnrolment);
      if (data.dailyEnrollmentRecords && Array.isArray(data.dailyEnrollmentRecords)) setStoredData(STORAGE_KEYS.DAILY_ENROLLMENT_RECORDS, data.dailyEnrollmentRecords);
      if (data.monthlyEnrolment && Array.isArray(data.monthlyEnrolment)) setStoredData(STORAGE_KEYS.MONTHLY_ENROLMENT, data.monthlyEnrolment);
      if (data.monthlyNewAdmissionSheets && typeof data.monthlyNewAdmissionSheets === 'object') setStoredData(STORAGE_KEYS.MONTHLY_NEW_ADMISSION_SHEETS, data.monthlyNewAdmissionSheets);
      if (data.classEnrolment && Array.isArray(data.classEnrolment)) setStoredData(STORAGE_KEYS.CLASS_ENROLMENT, data.classEnrolment);
      if (data.certificates && Array.isArray(data.certificates)) setStoredData(STORAGE_KEYS.CERTIFICATES, data.certificates);
      if (data.struckOff && Array.isArray(data.struckOff)) setStoredData(STORAGE_KEYS.STRUCK_OFF, data.struckOff);
      if (data.examPapers && Array.isArray(data.examPapers)) setStoredData(STORAGE_KEYS.EXAM_PAPERS, data.examPapers);
      if (data.customization) setStoredData(STORAGE_KEYS.CUSTOMIZATION, data.customization);
      if (data.settings) setStoredData(STORAGE_KEYS.SETTINGS, data.settings);
      safeDispatchEvent('gps-students-updated');
      safeDispatchEvent('gps-staff-updated');
      safeDispatchEvent('gps-ptc-updated');
      safeDispatchEvent('gps-daily-enrollment-updated');
      safeDispatchEvent('gps-monthly-admission-updated');
      return true;
    } catch (e) {
      console.error('Failed to parse database backup JSON:', e);
      return false;
    }
  },

  // Convenience & compatibility method aliases used across modules
  init(): void {
    this.initStorage();
  },
  resetCustomizationToDefault(): AppCustomizationSettings {
    return this.resetCustomization();
  },
  addStudent(student: Student): void {
    this.saveStudent(student);
  },
  updateStudent(student: Student): void {
    this.saveStudent(student);
  },
  addStaff(member: StaffMember): void {
    this.saveStaff(member);
  },
  updateStaff(member: StaffMember): void {
    this.saveStaff(member);
  },
  addBook(book: Book): void {
    this.saveBook(book);
  },
  updateBook(book: Book): void {
    this.saveBook(book);
  },
  addOldBook(item: OldBookStockItem): void {
    this.saveOldBook(item);
  },
  updateOldBook(item: OldBookStockItem): void {
    this.saveOldBook(item);
  },
  addKpOfficialSubject(record: KpOfficialSubjectRecord): void {
    this.saveKpOfficialSubject(record);
  },
  addGalleryItem(item: GalleryItem): void {
    this.saveGalleryItem(item);
  },
  addVideo(video: VideoItem): void {
    this.saveVideo(video);
  },
  getFinances(): PtcTransaction[] {
    return this.getPtcTransactions();
  },
  addFinance(tx: PtcTransaction): void {
    this.savePtcTransaction(tx);
  },
  deleteFinance(id: string): void {
    this.deletePtcTransaction(id);
  },
  addPtcMember(member: PtcMember): void {
    this.savePtcMember(member);
  },
  getBookDemands(): BooksDemandItem[] {
    return this.getBooksDemand();
  },
  addBookDemand(item: BooksDemandItem): void {
    this.saveBooksDemandItem(item);
  },
  updateBookDemand(item: BooksDemandItem): void {
    this.saveBooksDemandItem(item);
  },
  deleteBookDemand(id: string): void {
    this.deleteBooksDemandItem(id);
  },
  addCertificate(cert: CertificateIssueRecord): void {
    this.saveCertificate(cert);
  },
  updateCertificate(cert: CertificateIssueRecord): void {
    this.saveCertificate(cert);
  },
  addStruckOffRecord(record: StruckOffRecord): void {
    this.saveStruckOffRecord(record);
  },
  updateStruckOffRecord(record: StruckOffRecord): void {
    this.saveStruckOffRecord(record);
  },
  getTimetableGrid(classId = 'c-5'): TimetableGridRow[] {
    return this.getTimetableGridForClass(classId);
  },
  saveTimetableGrid(rows: TimetableGridRow[], classId = 'c-5'): void {
    this.saveTimetableGridForClass(classId, rows);
  },
  addResult(result: ExamResult): void {
    this.saveResult(result);
  },
  updateResult(result: ExamResult): void {
    this.saveResult(result);
  },
  addExamPaper(paper: SemesterExamPaper): void {
    this.saveExamPaper(paper);
  },
  updateExamPaper(paper: SemesterExamPaper): void {
    this.saveExamPaper(paper);
  },
  saveAttendance(record: AttendanceRecord): void {
    this.saveAttendanceRecord(record);
  },
  markAttendance(record: AttendanceRecord): void {
    this.saveAttendanceRecord(record);
  },
  saveAttendanceBatch(records: AttendanceRecord[]): void {
    this.saveBatchAttendance(records);
  },
  addLessonPlan(plan: LessonPlan): void {
    this.saveLessonPlan(plan);
  },
  updateLessonPlan(plan: LessonPlan): void {
    this.saveLessonPlan(plan);
  },
  addOfficeDoc(doc: OfficeDocument): void {
    this.saveOfficeDoc(doc);
  },
  addNotification(item: AppNotificationItem): void {
    this.saveNotification(item);
  },
  addDailyDiary(diary: StudentDailyDiaryItem): void {
    this.saveDailyDiary(diary);
  },
  updateDailyDiary(diary: StudentDailyDiaryItem): void {
    this.saveDailyDiary(diary);
  },
  exportDatabase(): string {
    return this.exportDatabaseJSON();
  },
  importDatabase(jsonString: string): boolean {
    return this.importDatabaseJSON(jsonString);
  },
  resetToDefaults(): void {
    this.initStorage();
  },

  // Teacher Daily Attendance (GPS Chambai - EMIS 16454) — Unified with Centralized Staff Master Database
  getOfficialTeachers(): StaffMember[] {
    return this.getStaff();
  },
  saveOfficialTeacher(member: StaffMember): void {
    this.saveStaff(member);
  },
  deleteOfficialTeacher(id: string): void {
    this.deleteStaff(id);
  },
  getTeacherAttendance(): TeacherAttendanceRecord[] {
    return getStoredData(STORAGE_KEYS.TEACHER_ATTENDANCE, INITIAL_TEACHER_ATTENDANCE);
  },
  getTeacherAttendanceByDate(date: string): TeacherAttendanceRecord {
    const list = this.getTeacherAttendance();
    const existing = list.find((r) => r.date === date);
    const allStaff = this.getStaff();
    if (existing) {
      // Ensure any newly added staff member is present in the status map automatically
      const syncedMap: Record<string, TeacherAttendanceStatus> = { ...existing.statusMap };
      allStaff.forEach((t) => {
        if (!syncedMap[t.id]) syncedMap[t.id] = 'Present';
      });
      return { ...existing, statusMap: syncedMap };
    }

    const d = new Date(date);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = isNaN(d.getTime()) ? 'Monday' : dayNames[d.getDay()];
    const defaultMap: Record<string, TeacherAttendanceStatus> = {};
    allStaff.forEach((t) => {
      defaultMap[t.id] = 'Present';
    });
    return {
      id: `t-att-${date}`,
      date,
      dayName,
      isSynced: true,
      statusMap: defaultMap,
      notes: {},
    };
  },
  saveTeacherAttendance(record: TeacherAttendanceRecord): void {
    const list = this.getTeacherAttendance();
    const idx = list.findIndex((r) => r.date === record.date);
    const updated = { ...record, updatedAt: new Date().toISOString() };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list.unshift(updated);
    }
    setStoredData(STORAGE_KEYS.TEACHER_ATTENDANCE, list);
    safeDispatchEvent('gps-teacher-attendance-updated');
  },
  getTeacherAttendanceAudit(): TeacherAttendanceAuditEntry[] {
    return getStoredData<TeacherAttendanceAuditEntry[]>(STORAGE_KEYS.TEACHER_ATTENDANCE_AUDIT, []);
  },
  appendTeacherAttendanceAudit(
    entry: Omit<TeacherAttendanceAuditEntry, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
  ): TeacherAttendanceAuditEntry {
    const list = this.getTeacherAttendanceAudit();
    const record: TeacherAttendanceAuditEntry = {
      id: entry.id || `ta-audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: entry.timestamp || new Date().toISOString(),
      date: entry.date,
      staffId: entry.staffId,
      staffName: entry.staffName,
      previousStatus: entry.previousStatus,
      newStatus: entry.newStatus,
      method: entry.method,
      note: entry.note,
      qrTokenUsed: entry.qrTokenUsed,
    };
    const next = [record, ...list].slice(0, 1500);
    setStoredData(STORAGE_KEYS.TEACHER_ATTENDANCE_AUDIT, next);
    safeDispatchEvent('gps-teacher-attendance-updated');
    return record;
  },
  recordTeacherManualOverride(
    date: string,
    staffId: string,
    staffName: string,
    previousStatus: TeacherAttendanceStatus,
    newStatus: TeacherAttendanceStatus,
    method: TeacherAttendanceMethod = 'manual_override',
    note?: string
  ): void {
    const rec = this.getTeacherAttendanceByDate(date);
    const updated: TeacherAttendanceRecord = {
      ...rec,
      statusMap: {
        ...(rec.statusMap || {}),
        [staffId]: newStatus,
      },
      isSynced: true,
    };
    this.saveTeacherAttendance(updated);
    if (previousStatus !== newStatus) {
      this.appendTeacherAttendanceAudit({
        date,
        staffId,
        staffName,
        previousStatus,
        newStatus,
        method,
        note: note || `Status changed from ${previousStatus} to ${newStatus}`,
      });
    }
  },
  recordTeacherQrAttendanceScan(
    staff: StaffMember,
    date: string,
    qrToken: string
  ): { alreadyScanned: boolean; timestamp: string; record: TeacherAttendanceRecord } {
    const rec = this.getTeacherAttendanceByDate(date);
    const existingTs = rec.qrTimestamps?.[staff.id];
    if (existingTs) {
      return {
        alreadyScanned: true,
        timestamp: existingTs,
        record: rec,
      };
    }

    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
    const prevStatus = rec.statusMap?.[staff.id] || 'Present';
    const updated: TeacherAttendanceRecord = {
      ...rec,
      statusMap: {
        ...(rec.statusMap || {}),
        [staff.id]: 'Present',
      },
      qrTimestamps: {
        ...(rec.qrTimestamps || {}),
        [staff.id]: nowTime,
      },
      timeIn: {
        ...(rec.timeIn || {}),
        [staff.id]: nowTime,
      },
      qrTokensUsed: {
        ...(rec.qrTokensUsed || {}),
        [staff.id]: qrToken,
      },
      isSynced: true,
    };
    this.saveTeacherAttendance(updated);
    this.appendTeacherAttendanceAudit({
      date,
      staffId: staff.id,
      staffName: staff.name,
      previousStatus: prevStatus,
      newStatus: 'Present',
      method: 'qr_scan',
      note: `QR check-in recorded at ${nowTime}`,
      qrTokenUsed: qrToken,
    });

    return {
      alreadyScanned: false,
      timestamp: nowTime,
      record: updated,
    };
  },

  // PART 1: HIRS CV
  getHirsCv(): HirsCvData {
    return getStoredData(STORAGE_KEYS.HIRS_CV, DEFAULT_HIRS_CV);
  },
  saveHirsCv(data: HirsCvData): void {
    setStoredData(STORAGE_KEYS.HIRS_CV, data);
  },

  // PART 1.5: School About
  getSchoolAbout(): SchoolAboutData {
    const stored = getStoredData<Partial<SchoolAboutData>>(STORAGE_KEYS.SCHOOL_ABOUT, {});
    const merged: SchoolAboutData = {
      ...DEFAULT_SCHOOL_ABOUT,
      ...stored,
    };
    // Fix legacy desktop-only web.facebook.com or incomplete iEMIS URLs so mobile links open properly
    if (
      !merged.facebookUrl ||
      merged.facebookUrl === 'https://web.facebook.com/gpschambaikohat' ||
      merged.facebookUrl === 'https://web.facebook.com/gpschambaikohat/'
    ) {
      merged.facebookUrl = DEFAULT_SCHOOL_ABOUT.facebookUrl;
    }
    if (
      !merged.iemisUrl ||
      merged.iemisUrl.includes('human-resource-management-system-hrmis')
    ) {
      merged.iemisUrl = DEFAULT_SCHOOL_ABOUT.iemisUrl;
    }
    return merged;
  },
  saveSchoolAbout(data: SchoolAboutData): void {
    setStoredData(STORAGE_KEYS.SCHOOL_ABOUT, data);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('gps-school-about-updated'));
    }
  },
  getResolvedSchoolProfile(): {
    schoolFullTitle: string;
    schoolName: string;
    primaryLine: string;
    secondaryLine: string;
    emisCode: string;
    schoolAddress: string;
    phoneNo: string;
    sosNo: string;
    email: string;
    department: string;
    logoUrl: string;
  } {
    const about = this.getSchoolAbout();
    const custom = this.getCustomization();
    const schoolFullTitle = (
      about.schoolFullTitle ||
      'GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT'
    ).trim();
    const schoolName = (about.schoolName || custom.appName || 'GPS CHAMBAI').trim();
    const emisCode = (about.emisCode || '16454').trim();
    const schoolAddress = (
      about.schoolAddress ||
      about.mohallaName ||
      'Village Chambai, Bannu Road, Kohat'
    ).trim();
    const logoUrl =
      custom.customLogoDataUrl ||
      custom.schoolLogoUrl ||
      '/assets/aistudio/20260903_200547_79893d25.png';
    const isDefaultChambai =
      schoolFullTitle.toUpperCase() === 'GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT';
    const primaryLine = isDefaultChambai ? 'Govt. Primary School' : schoolFullTitle;
    const secondaryLine = isDefaultChambai ? 'Chambai Kohat' : schoolName;
    return {
      schoolFullTitle,
      schoolName,
      primaryLine,
      secondaryLine,
      emisCode,
      schoolAddress,
      phoneNo: (about.phoneNo || '03369053352').trim(),
      sosNo: (about.sosNo || '03339654575').trim(),
      email: (about.email || 'gpschambaikohat@gmail.com').trim(),
      department: (
        about.department || 'Elementary & Secondary Education Department, KP'
      ).trim(),
      logoUrl,
    };
  },

  // PART 1.7: Official Signatures & Stamp
  getSignaturesAndStamp(): OfficialSignaturesAndStamp {
    return getStoredData(STORAGE_KEYS.SIGNATURES_STAMP, DEFAULT_OFFICIAL_SIGNATURES);
  },
  saveSignaturesAndStamp(data: OfficialSignaturesAndStamp): void {
    setStoredData(STORAGE_KEYS.SIGNATURES_STAMP, { ...data, lastUpdated: new Date().toISOString() });
  },

  // PART 2 & 3: WhatsApp Settings & Notifications
  getWhatsAppSettings(): WhatsAppSettings {
    return getStoredData(STORAGE_KEYS.WHATSAPP_SETTINGS, DEFAULT_WHATSAPP_SETTINGS);
  },
  saveWhatsAppSettings(data: WhatsAppSettings): void {
    setStoredData(STORAGE_KEYS.WHATSAPP_SETTINGS, data);
  },
  logWhatsAppNotification(log: Omit<import('../types').WhatsAppNotificationLog, 'id' | 'timestamp'>): void {
    const settings = this.getWhatsAppSettings();
    const newEntry: import('../types').WhatsAppNotificationLog = {
      ...log,
      id: `wlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    settings.logs.unshift(newEntry);
    if (settings.logs.length > 200) settings.logs = settings.logs.slice(0, 200);
    this.saveWhatsAppSettings(settings);
  },

  // PART 12: PTC Categorized Financial System
  getPtcCategorizedFund(): PtcCategorizedFundData {
    return getStoredData(STORAGE_KEYS.PTC_CATEGORIZED_FUND, DEFAULT_PTC_CATEGORIZED_FUND);
  },
  savePtcCategorizedFund(data: PtcCategorizedFundData): void {
    setStoredData(STORAGE_KEYS.PTC_CATEGORIZED_FUND, data);
  },

  // PART 18: Student Monthly Attendance Stats
  getAttendanceMonthlyStats(): StudentMonthlyAttendanceStats {
    return getStoredData(STORAGE_KEYS.ATTENDANCE_MONTHLY_STATS, DEFAULT_STUDENT_ATTENDANCE_MONTHLY_STATS);
  },
  saveAttendanceMonthlyStats(data: StudentMonthlyAttendanceStats): void {
    setStoredData(STORAGE_KEYS.ATTENDANCE_MONTHLY_STATS, data);
  },
};

export const DEFAULT_HIRS_CV: HirsCvData = {
  calligraphyTitle: 'Hello , I am..',
  fullName: 'MUHAMMAD IRFAN',
  designation: 'SPST (BPS - 14)',
  bps: '14',
  portraitUrl: '/assets/aistudio/Microsoft_Profile_78e13ce1.png',
  fatherName: 'SAID WAZIR KHAN',
  cnic: '14301-9843438-1',
  personalNo: '00800702',
  gender: 'MALE',
  domicile: 'KOHAT',
  station: 'GPS CHAMBAI KOHAT',
  designationLong: 'SPST ( BPS - 14 )',
  lastPostDate: '17 - MAR - 2022',
  covidVaccination: 'YES',
  mobile1: '0336 9053 352',
  mobile2: '+92 336 9053 352',
  email: 'm.irfan.25389@gmail.com',
  socialHandle: '@mirfan25389',
  dob: '25 MAR 1989',
  dateOfEntry: '21 MAR 2016',
  mobileBasic: '0336-9053352',
  maritalStatus: 'MARRIED',
  bloodGroup: 'A+',
  motherTongue: 'PASHTO',
  passportNo: 'FE1984382',
  unionCouncil: 'SUR GUL',
  religion: 'ISLAM',
  domicileBasic: 'KOHAT',
  initialRecruitment: '19 MAR 2016',
  permanentAddress: 'Village Chambai Tehsil and District Kohat',
  educationQualifications: [
    { id: 'edu-1', collegeUniversity: 'BISE KOHAT', academic: 'SSC (Sci)', totalMarks: 900, obtainedMarks: 579, percentage: '64.33%', regularPrivate: 'REGULAR', sessionYear: '2008' },
    { id: 'edu-2', collegeUniversity: 'BISE KOHAT', academic: 'HSSC (FA)', totalMarks: 1100, obtainedMarks: 537, percentage: '48.82%', regularPrivate: 'REGULAR', sessionYear: '2010' },
    { id: 'edu-3', collegeUniversity: 'KUST KOHAT', academic: 'B.A', totalMarks: 550, obtainedMarks: 267, percentage: '48.55%', regularPrivate: 'REGULAR', sessionYear: '2012' },
    { id: 'edu-4', collegeUniversity: 'AIOU ISLAMABAD', academic: 'MSc Pak Study', totalMarks: 2000, obtainedMarks: 1226, percentage: '61.33', regularPrivate: 'PRIVATE', sessionYear: '2020' },
    { id: 'edu-5', collegeUniversity: 'AIOU ISLAMABAD', academic: 'PTC', totalMarks: 900, obtainedMarks: 600, percentage: '66.67', regularPrivate: 'PRIVATE', sessionYear: '2012' },
    { id: 'edu-6', collegeUniversity: 'AIOU ISLAMABAD', academic: 'B.Ed', totalMarks: 900, obtainedMarks: 605, percentage: '67.22', regularPrivate: 'PRIVATE', sessionYear: '2014' },
  ],
  postingTransfers: [
    { id: 'post-1', officeSchool: 'GPS CHAMBAI (16454)', designation: 'SPST (BPS-14)', fromDate: '17-MAR-2022', toDate: '', status: 'WORKING', placementType: 'PROMOTION', postingType: 'Internal', notification: 'Endst No. 2111-17' },
    { id: 'post-2', officeSchool: 'GPS CHAMBAI (16454)', designation: 'PST (BPS-12)', fromDate: '07-JUL-2021', toDate: '16-MAR-2022', status: 'INACTIVE', placementType: 'TRANSFER', postingType: 'Internal', notification: 'Endst No. 3474-8' },
  ],
  bpsJobTypes: [
    { id: 'bps-1', bps: 'BPS 14', fromDate: '17-MAR-2022', toDate: '', status: 'WORKING', remarks: 'Well', notification: '2111-17', jobType: 'Regular' },
    { id: 'bps-2', bps: 'Regular', fromDate: '21-MAR-2016', toDate: '09-MAR 2018', status: 'INACTIVE', remarks: 'Appointment PST', notification: 'Endst No, 2069-2226', jobType: 'Regular' },
  ],
  cadreTeaching: 'Teaching',
  cadreDesignation: 'SPST',
  cadreBps: 'BPS-14',
  cadreFromDate: '17-MAR 2022',
  cadreToDate: '',
  cadreStates: 'WORKING',
  cadreSeniorityNo: '721',
  accountTitle: 'Current Account',
  bankName: 'MEEZAN BANK LIMITED.',
  bankCode: '2701',
  accountNo: '0102095164',
  iban: 'PK56 MEZN 0027 0101 0209 5164',
  bankAddress: 'Jinnah Plaza Kohat',
  bankStatus: 'ACTIVE',
};

export const DEFAULT_SCHOOL_ABOUT: SchoolAboutData = {
  schoolFullTitle: 'GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT',
  schoolName: 'GPS CHAMBAI',
  emisCode: '16454',
  approvalStatus: 'Approved',
  ddoCode: 'KT6088',
  schoolLevel: 'PRIMARY',
  circleName: '1 JARMA / 2 JARMA',
  na: '35',
  pk: '91',
  xPoint: '33.5139',
  yPoint: '71.4165',
  updatedBy: '16454',
  dateTime: '06 AUG 2026 10:46 AM',
  department: 'Elementary and Secondary Education Department (E&SED) Khyber Pakhtunkhwa',
  directorate: 'Directorate of Elementary & Secondary Education Khyber Pakhtunkhwa',
  subOffice: 'District Education Office (Male)',
  type: 'SCHOOL',
  officeSchoolGender: 'MALE',
  ownership: 'Government Mutated',
  country: 'PAKISTAN',
  province: 'KHYBER PAKHTUNKHWA',
  division: 'KOHAT',
  district: 'KOHAT',
  tehsil: 'KOHAT',
  unionCouncil: 'SUR GUL',
  instructionMedium: 'ENGLISH',
  urbanRural: 'RURAL',
  weatherZone: 'SUMMER',
  phoneNo: '03369053352',
  sosNo: '03339654575',
  faxNo: '-',
  email: 'gpschambaikohat@gmail.com',
  villageName: 'Village Chambai Kohat',
  mohallaName: 'Village Chambai Bannu Road Kohat',
  postOffice: 'BISE Kohat',
  schoolAddress: 'Village Chambai, Bannu Road, Union Council Sur Gul, Tehsil & District Kohat',
  contactInformation:
    'Office of the Head Teacher (PSHT), Government Primary School Chambai Kohat (EMIS: 16454 • DDO Code: KT6088), Circle Jarma, District Kohat.',
  schoolIntroduction:
    'Government Primary School (GPS) Chambai Kohat (EMIS Code: 16454, DDO Code: KT6088) is an officially approved public-sector primary institution operating under the Elementary & Secondary Education Department (E&SED), Government of Khyber Pakhtunkhwa. Located in Village Chambai along Bannu Road in Union Council Sur Gul (Circle 1 Jarma / 2 Jarma), the school provides quality English-medium primary education from Kachi / KG (ECE) through Class 5th.',
  schoolHistory:
    'Established to serve the educational needs of children in Village Chambai and surrounding rural communities of Tehsil & District Kohat, GPS Chambai has grown into a model primary institution in Jarma Circle. Under dedicated leadership and qualified teaching faculty (PSHT, SPST, and PST cadres), the school continuously modernizes both classroom instruction and digital school record management.',
  schoolVision:
    'To nurture every child of Chambai Kohat into a confident, morally upright, and academically capable learner through accessible, inclusive, and high-standard primary education.',
  schoolMission:
    'To deliver conceptual English, Urdu, Mathematics, General Science, and Islamic Studies instruction in a safe, child-friendly environment while partnering closely with parents through the Parent-Teacher Council (PTC) and modern digital communication.',
  schoolFacilities:
    '• Well-ventilated classrooms for KG (ECE) to Class 5th\n• Early Childhood Education (ECE) learning corner & teaching aids\n• Solar power backup and electricity facility\n• Clean drinking water & student washroom facilities\n• Secure boundary wall and open courtyard for morning assembly & physical activities\n• Complete digital school management, attendance, and examination system',
  educationalActivities:
    '• Daily Morning Assembly with Quranic Recitation, Naat, National Anthem & Moral Talks\n• Structured Lesson Planning aligned with KP E&SED SLOs (Student Learning Outcomes)\n• Weekly Bazm-e-Adab, Urdu/English Handwriting, Reading & Mental Math Drills\n• Bi-Annual 1st & 2nd Semester Examinations and Annual Award Lists\n• Active Parent-Teacher Council (PTC) meetings and real-time parent attendance alerts',
  schoolAchievements:
    '• Consistent 90%+ to 100% pass ratio in annual & cluster primary examinations\n• Full compliance with KP E&SED iEMIS / HRMIS reporting and SSR quality standards\n• Successful implementation of Digital Student Admission, DMC Report Cards, and Automated Attendance Tracking\n• High community trust and sustained annual student enrollment growth across KG to 5th classes',
  facebookUrl: 'https://www.facebook.com/gpschambaikohat/',
  facebookLabel: 'GPS Chambai Kohat Official Facebook',
  youtubeUrl: 'https://www.youtube.com/@GPSChambaiKohat',
  youtubeLabel: 'GPS Chambai Kohat YouTube Channel',
  whatsappUrl: 'https://wa.me/923369053352',
  whatsappLabel: 'WhatsApp Contact (+92 336 9053352)',
  iemisUrl:
    'https://iemis.kpese.gov.pk/ords/r/emis/human-resource-management-information-system-hrmis/login',
  iemisLabel: 'iEMIS KP E&SE Department HRMIS Portal',
};

export const DEFAULT_OFFICIAL_SIGNATURES: OfficialSignaturesAndStamp = {
  signature1Url: '/assets/aistudio/image_019_11ad539e.png',
  signature2Url: '/assets/aistudio/image_020_a379be76.png',
  officialStampUrl: '/assets/aistudio/image_021_491fb5ac.png',
};

export const DEFAULT_WHATSAPP_SETTINGS: WhatsAppSettings = {
  autoNotifyOnIn: true,
  autoNotifyOnOut: true,
  enableSmsFallback: true,
  parents: [
    { id: 'wp-1', studentId: 's-1', studentName: 'Muhammad Rehan', className: 'Class 5', parentName: 'Said Wazir Khan', phone: '03369053352' },
    { id: 'wp-2', studentId: 's-2', studentName: 'Amir Khan', className: 'Class 4', parentName: 'Anar Khan', phone: '03339654575' },
    { id: 'wp-3', studentId: 's-3', studentName: 'Fahad Aziz', className: 'Class 3', parentName: 'Aziz-ur-Rehman', phone: '03329876543' },
  ],
  templates: {
    studentIn: 'Assalam-o-Alaikum! Your child {studentName} ({className}) safely ARRIVED at Govt. Primary School Chambai Kohat on {date} at {time}. [Status: IN]',
    studentOut: 'Assalam-o-Alaikum! Your child {studentName} ({className}) has DEPARTED from Govt. Primary School Chambai Kohat on {date} at {time}. [Status: OUT]',
    general: 'Official Notice from GPS Chambai Kohat: Dear Parent of {studentName}, please be informed that school will observe regular timings tomorrow.',
  },
  logs: [
    {
      id: 'log-1',
      studentId: 's-1',
      studentName: 'Muhammad Rehan',
      className: 'Class 5',
      type: 'IN',
      timestamp: new Date().toISOString(),
      date: DateFormatter.todayIso(),
      time: '07:55 AM',
      status: 'Delivered',
      phone: '03369053352',
      message: 'Assalam-o-Alaikum! Your child Muhammad Rehan (Class 5) safely ARRIVED at GPS Chambai Kohat. [Status: IN]',
      channel: 'WhatsApp',
    },
  ],
};

export const DEFAULT_PTC_CATEGORIZED_FUND: PtcCategorizedFundData = {
  allFund: {
    totalReceived: 250000,
    financialYear: '2026-2027',
    receiptDate: '2026-07-15',
    description: 'Government Annual PTC Council Grant received via District Education Office Kohat',
  },
  categories: {
    capitation: { allocated: 100000, spent: 34500, balance: 65500 },
    consumable: { allocated: 75000, spent: 21800, balance: 53200 },
    repair: { allocated: 75000, spent: 39500, balance: 35500 },
  },
  transactions: [
    {
      id: 'tx-1',
      category: 'capitation',
      type: 'expense',
      date: '2026-08-10',
      description: 'Procurement of Student Learning Materials & Notebooks',
      amount: 14500,
      createdAt: '2026-08-10T10:00:00Z',
    },
    {
      id: 'tx-2',
      category: 'consumable',
      type: 'expense',
      date: '2026-08-18',
      description: 'Classroom Whiteboard Markers, Dusting Cloth & Office Stationery',
      amount: 6800,
      createdAt: '2026-08-18T11:30:00Z',
    },
    {
      id: 'tx-3',
      category: 'repair',
      type: 'expense',
      date: '2026-09-05',
      description: 'Minor Repair of Classroom Desks, Door Locks & Electric Switchboards',
      amount: 18500,
      createdAt: '2026-09-05T09:15:00Z',
    },
  ],
};

export const DEFAULT_STUDENT_ATTENDANCE_MONTHLY_STATS: StudentMonthlyAttendanceStats = {
  studentsBeginningMonth: 185,
  studentsEndMonth: 188,
  totalAttendanceDuringMonth: 3820,
  dailyAverageAttendance: 173,
  schoolTimingDuringMonth: '08:00 AM - 01:30 PM',
  totalSchoolTimingsStartSession: '1240 Hours',
};

