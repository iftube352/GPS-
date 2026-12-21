import JSZip from 'jszip';
import { StorageService } from './storage';
import {
  MODULE_FOLDER_TREE,
  StorageFolderService,
  UNIFIED_ROOT_FOLDER,
  mapClassIdToFolderName,
} from './storageFolderService';
import {
  isRunningInsideAndroidApk,
  normalizeDownloadGpsChambaiPath,
  saveStringToNativeAndroidPhoneStorage,
} from './printAndFileService';
import { CustomFontService } from './customFontService';
import { getAllDiscoveredAppModules } from './moduleRegistry';
import { DateFormatter } from '../utils/dateFormatter';
import { loadAwardListState } from './awardListService';

export interface SyncAllProgress {
  percent: number;
  currentFolder: string;
  foldersDone: number;
  totalFolders: number;
  filesWritten: number;
  message: string;
}

export interface SyncAllResult {
  ok: boolean;
  mode: 'android_phone_storage' | 'web_zip_package';
  rootPath: string;
  foldersCreated: number;
  filesExported: number;
  errors: string[];
  zipFileName?: string;
}

interface ModuleExportFile {
  folder: string; // relative to GPS Chambai Kohat/, e.g. "Students Records"
  fileName: string;
  mimeType: string;
  content: string;
  moduleName: string;
}

function sanitizeSegment(name: string): string {
  return (name || 'Module')
    .replace(/[\r\n/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, ' ')
    .trim() || 'Module';
}

function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return `\ufeff${lines.join('\r\n')}`;
}

function safeJson(data: unknown): string {
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return JSON.stringify({ error: 'Unable to serialize module snapshot' }, null, 2);
  }
}

/**
 * Builds the complete list of per-module folders & real data export files
 * for every module in GPS Chambai Kohat (all 35 canonical module folders +
 * per-class Report Cards folders + any custom user-created modules).
 */
async function collectAllModuleExportFiles(): Promise<{
  folders: string[];
  files: ModuleExportFile[];
}> {
  const today = DateFormatter.todayFormatted();
  const timestamp = new Date().toISOString();
  const files: ModuleExportFile[] = [];
  const folderSet = new Set<string>();

  const registerFile = (
    folder: string,
    fileName: string,
    content: string,
    mimeType: string,
    moduleName: string
  ) => {
    const cleanFolder = folder
      .split('/')
      .map((s) => sanitizeSegment(s))
      .filter(Boolean)
      .join('/');
    folderSet.add(cleanFolder);
    files.push({
      folder: cleanFolder,
      fileName: sanitizeSegment(fileName),
      content,
      mimeType,
      moduleName,
    });
  };

  // Core data snapshots
  const students = StorageService.getStudents();
  const staff = StorageService.getStaff();
  const classes = StorageService.getClasses();
  const attendance = StorageService.getAttendance();
  const teacherAttendance = StorageService.getTeacherAttendance();
  const results = StorageService.getResults();
  const examPapers = StorageService.getExamPapers();
  const books = StorageService.getBooks();
  const booksDemand = StorageService.getBooksDemand();
  const gallery = StorageService.getGallery();
  const videos = StorageService.getVideos();
  const ptcInfo = StorageService.getPtcInfo();
  const ptcMembers = StorageService.getPtcMembers();
  const ptcTransactions = StorageService.getPtcTransactions();
  const ptcFund = StorageService.getPtcCategorizedFund();
  const officeDocs = StorageService.getOfficeDocs();
  const certificates = StorageService.getCertificates();
  const struckOff = StorageService.getStruckOffRecords();
  const diaries = StorageService.getDailyDiaries();
  const timetable = StorageService.getTimetable();
  const lessonPlans = StorageService.getLessonPlans();
  const dailyEnrolment = StorageService.getDailyEnrollmentRecords();
  const monthlyEnrolment = StorageService.getMonthlyEnrolment();
  const awardSnapshots = StorageService.getAwardListSnapshots();
  const activeAward = loadAwardListState();
  const settings = StorageService.getSettings();
  const customization = StorageService.getCustomization();
  const signatures = StorageService.getSignaturesAndStamp();
  const schoolAbout = StorageService.getSchoolAbout();
  const notifications = StorageService.getNotifications();
  const customFonts = CustomFontService.getImportedFonts();

  let fullDbJson = '{}';
  try {
    fullDbJson = StorageService.exportDatabaseJSON();
  } catch {
    fullDbJson = safeJson({ students, staff, classes, settings });
  }

  let storedIndex: Array<{ id: string; folderPath: string; fileName: string; mimeType: string; sizeBytes: number; moduleName: string }> = [];
  try {
    const allStored = await StorageFolderService.getAllFiles();
    storedIndex = allStored.map((f) => ({
      id: f.id,
      folderPath: f.folderPath,
      fileName: f.fileName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes || f.fileSize || 0,
      moduleName: f.moduleName || 'General',
    }));
  } catch {
    storedIndex = [];
  }

  // Ensure every canonical module folder has its own real data export
  const metaHeader = (moduleName: string, recordCount: number) => ({
    app: 'GPS Chambai Kohat',
    module: moduleName,
    exportedAt: timestamp,
    exportDate: today,
    recordCount,
  });

  // 1. Students Records
  registerFile(
    'Students Records',
    `Students_Records_${today}.json`,
    safeJson({ ...metaHeader('Students Records', students.length), students, struckOff, certificates }),
    'application/json',
    'Students Records'
  );
  registerFile(
    'Students Records',
    `Students_Records_${today}.csv`,
    buildCsv(
      ['Roll No', 'Admission No', 'Name', 'Father Name', 'Class', 'DOB', 'Phone', 'Status'],
      students.map((s) => [
        s.rollNo || '',
        s.admissionNo || '',
        s.name || '',
        s.fatherName || '',
        mapClassIdToFolderName(s.classId || ''),
        s.dob || '',
        s.fatherMobile || s.mobileNo || s.contactNo || '',
        s.status || 'active',
      ])
    ),
    'text/csv',
    'Students Records'
  );

  // 2. Admission
  registerFile(
    'Admission',
    `Admission_Register_${today}.json`,
    safeJson({ ...metaHeader('Admission', students.length), classes, dailyEnrolment, monthlyEnrolment, students }),
    'application/json',
    'Admission'
  );
  registerFile(
    'Admission',
    `Admission_Register_${today}.csv`,
    buildCsv(
      ['Admission No', 'Student Name', 'Father Name', 'Class', 'Admission Date', 'B-Form / CNIC', 'Contact'],
      students.map((s) => [
        s.admissionNo || '',
        s.name || '',
        s.fatherName || '',
        mapClassIdToFolderName(s.classId || ''),
        s.admissionDate || '',
        s.bFormNo || '',
        s.fatherMobile || s.mobileNo || s.contactNo || '',
      ])
    ),
    'text/csv',
    'Admission'
  );

  // 3. Students
  registerFile(
    'Students',
    `Students_Profiles_${today}.json`,
    safeJson({ ...metaHeader('Students', students.length), classes, students }),
    'application/json',
    'Students'
  );

  // 4. Report Cards (+ per-class subfolders)
  registerFile(
    'Report Cards',
    `All_Classes_Report_Cards_Data_${today}.json`,
    safeJson({ ...metaHeader('Report Cards', results.length), results }),
    'application/json',
    'Report Cards'
  );
  const classBuckets = ['Class KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5'];
  for (const clsName of classBuckets) {
    const clsResults = results.filter((r) => mapClassIdToFolderName(r.classId || '') === clsName);
    registerFile(
      `Report Cards/${clsName}`,
      `${clsName.replace(/\s+/g, '_')}_Results_${today}.json`,
      safeJson({ ...metaHeader(`Report Cards - ${clsName}`, clsResults.length), className: clsName, results: clsResults }),
      'application/json',
      'Report Cards'
    );
  }

  // 5. Award Lists
  registerFile(
    'Award Lists',
    `Award_Lists_${today}.json`,
    safeJson({ ...metaHeader('Award Lists', awardSnapshots.length + 1), activeAward, snapshots: awardSnapshots }),
    'application/json',
    'Award Lists'
  );
  registerFile(
    'Award Lists',
    `Award_Lists_Summary_${today}.csv`,
    buildCsv(
      ['Roll No', 'Student Name', 'Father Name', 'Class', 'Term', 'Obtained', 'Total', '%', 'Grade', 'Position'],
      results.map((r) => [
        r.rollNo || '',
        r.studentName || '',
        r.fatherName || '',
        mapClassIdToFolderName(r.classId || ''),
        r.examTerm || '',
        r.obtainedMarks ?? 0,
        r.totalMarks ?? 0,
        `${r.percentage ?? 0}%`,
        r.grade || '',
        r.positionInClass || '',
      ])
    ),
    'text/csv',
    'Award Lists'
  );

  // 6. Certificates
  registerFile(
    'Certificates',
    `Certificates_Issued_${today}.json`,
    safeJson({ ...metaHeader('Certificates', certificates.length), certificates }),
    'application/json',
    'Certificates'
  );

  // 7. Examination
  registerFile(
    'Examination',
    `Semester_Exam_Papers_${today}.json`,
    safeJson({ ...metaHeader('Examination', examPapers.length), examPapers, resultsCount: results.length }),
    'application/json',
    'Examination'
  );

  // 8. Timetables
  registerFile(
    'Timetables',
    `Timetables_${today}.json`,
    safeJson({ ...metaHeader('Timetables', timetable.length), timetable }),
    'application/json',
    'Timetables'
  );

  // 9. Attendance
  registerFile(
    'Attendance',
    `Attendance_Data_${today}.json`,
    safeJson({
      ...metaHeader('Attendance', attendance.length + teacherAttendance.length),
      studentAttendance: attendance,
      teacherAttendance,
    }),
    'application/json',
    'Attendance'
  );

  // 10. School Diary
  registerFile(
    'School Diary',
    `School_Diary_${today}.json`,
    safeJson({ ...metaHeader('School Diary', diaries.length), diaries }),
    'application/json',
    'School Diary'
  );

  // 11. Staff Data
  registerFile(
    'Staff Data',
    `Staff_Directory_${today}.json`,
    safeJson({ ...metaHeader('Staff Data', staff.length), staff }),
    'application/json',
    'Staff Data'
  );
  registerFile(
    'Staff Data',
    `Staff_Directory_${today}.csv`,
    buildCsv(
      ['Name', 'Designation', 'BPS', 'CNIC', 'Phone', 'Qualification', 'Personal No'],
      staff.map((m) => [
        m.name || '',
        m.designation || '',
        m.bps || '',
        m.cnic || '',
        m.phone || m.contactNo || '',
        m.qualification || '',
        m.personalNo || '',
      ])
    ),
    'text/csv',
    'Staff Data'
  );

  // 12. Office Data
  registerFile(
    'Office Data',
    `Office_Documents_${today}.json`,
    safeJson({ ...metaHeader('Office Data', officeDocs.length), officeDocs, schoolAbout }),
    'application/json',
    'Office Data'
  );

  // 13. Books & Guides
  registerFile(
    'Books',
    `Books_And_Demand_${today}.json`,
    safeJson({ ...metaHeader('Books', books.length), books, booksDemand }),
    'application/json',
    'Books'
  );
  registerFile(
    'Guides',
    `Guides_Index_${today}.json`,
    safeJson({ ...metaHeader('Guides', books.filter((b) => String(b.type || '').toLowerCase().includes('guide')).length), books }),
    'application/json',
    'Guides'
  );

  // 14. PTC Fund
  registerFile(
    'PTC Fund',
    `PTC_Fund_Ledger_${today}.json`,
    safeJson({ ...metaHeader('PTC Fund', ptcTransactions.length), ptcInfo, ptcMembers, ptcTransactions, ptcFund }),
    'application/json',
    'PTC Fund'
  );
  registerFile(
    'PTC Fund',
    `PTC_Fund_Transactions_${today}.csv`,
    buildCsv(
      ['Date', 'Type', 'Category', 'Description', 'Amount'],
      ptcTransactions.map((t) => [t.date || '', t.type || '', t.category || '', t.title || t.productName || t.remarks || '', t.amount ?? 0])
    ),
    'text/csv',
    'PTC Fund'
  );

  // 15. Gallery & Videos
  registerFile(
    'Gallery',
    `Gallery_Index_${today}.json`,
    safeJson({ ...metaHeader('Gallery', gallery.length), gallery }),
    'application/json',
    'Gallery'
  );
  registerFile(
    'Videos',
    `Videos_Index_${today}.json`,
    safeJson({ ...metaHeader('Videos', videos.length), videos }),
    'application/json',
    'Videos'
  );

  // 16. SSR
  registerFile(
    'SSR',
    `SSR_Enrolment_Snapshot_${today}.json`,
    safeJson({ ...metaHeader('SSR', dailyEnrolment.length + monthlyEnrolment.length), dailyEnrolment, monthlyEnrolment, classes }),
    'application/json',
    'SSR'
  );

  // 17. AI Teaching Suite & Lesson Plans
  registerFile(
    'AI Teaching Suite',
    `Lesson_Plans_${today}.json`,
    safeJson({ ...metaHeader('AI Teaching Suite', lessonPlans.length), lessonPlans }),
    'application/json',
    'AI Teaching Suite'
  );

  // 18. Fonts, Themes & Customize
  registerFile(
    'Fonts',
    `Fonts_Library_Index_${today}.json`,
    safeJson({ ...metaHeader('Fonts', customFonts.length), customFonts: customFonts.map((f) => ({ id: f.id, displayName: f.displayName, format: f.format, supportsUrdu: Boolean(f.supportsUrdu) })) }),
    'application/json',
    'Fonts'
  );
  registerFile(
    'Themes & Backgrounds',
    `Theme_Settings_${today}.json`,
    safeJson({ ...metaHeader('Themes & Backgrounds', 1), customization }),
    'application/json',
    'Themes & Backgrounds'
  );
  registerFile(
    'Customize',
    `App_Customization_${today}.json`,
    safeJson({ ...metaHeader('Customize', 1), customization, settings }),
    'application/json',
    'Customize'
  );

  // 19. Signatures & Stamps, School Logos, ID Cards
  registerFile(
    'Signatures & Stamps',
    `Signatures_And_Stamps_Meta_${today}.json`,
    safeJson({ ...metaHeader('Signatures & Stamps', 1), hasSignature1: Boolean(signatures?.signature1Url), hasSignature2: Boolean(signatures?.signature2Url), hasOfficialStamp: Boolean(signatures?.officialStampUrl) }),
    'application/json',
    'Signatures & Stamps'
  );
  registerFile(
    'School Logos',
    `School_Logo_Info_${today}.json`,
    safeJson({ ...metaHeader('School Logos', 1), schoolName: settings.schoolNameEn || 'GPS Chambai Kohat', hasOfficialLogo: true }),
    'application/json',
    'School Logos'
  );
  registerFile(
    'ID Cards',
    `ID_Cards_Student_List_${today}.json`,
    safeJson({ ...metaHeader('ID Cards', students.length), students: students.map((s) => ({ id: s.id, name: s.name, fatherName: s.fatherName, rollNo: s.rollNo, classId: s.classId })) }),
    'application/json',
    'ID Cards'
  );

  // 20. Backup, Backups, Storage, Export, Import, Restore, My Scan, Reports, Other, Other Files
  registerFile(
    'Backup',
    `Full_Database_Snapshot_${today}.json`,
    fullDbJson,
    'application/json',
    'Backup'
  );
  registerFile(
    'Backups',
    `Backups_Manifest_${today}.json`,
    safeJson({ ...metaHeader('Backups', 1), stats: StorageService.getDatabaseStats() }),
    'application/json',
    'Backups'
  );
  registerFile(
    'Storage',
    `Storage_Explorer_Index_${today}.json`,
    safeJson({ ...metaHeader('Storage', storedIndex.length), totalStoredFiles: storedIndex.length, files: storedIndex }),
    'application/json',
    'Storage'
  );
  registerFile(
    'My Scan',
    `My_Scan_Index_${today}.json`,
    safeJson({ ...metaHeader('My Scan', storedIndex.filter((f) => f.moduleName === 'My Scan').length), items: storedIndex.filter((f) => f.moduleName === 'My Scan') }),
    'application/json',
    'My Scan'
  );
  registerFile(
    'Reports',
    `School_Reports_Summary_${today}.json`,
    safeJson({ ...metaHeader('Reports', 1), stats: StorageService.getDatabaseStats(), notificationsCount: notifications.length }),
    'application/json',
    'Reports'
  );
  registerFile(
    'Export',
    `Export_Directory_Manifest_${today}.json`,
    safeJson({ ...metaHeader('Export', MODULE_FOLDER_TREE.length), folders: MODULE_FOLDER_TREE.map((m) => m.moduleFolder) }),
    'application/json',
    'Export'
  );
  registerFile(
    'Import',
    `Import_Ready_Info_${today}.json`,
    safeJson({ ...metaHeader('Import', 0), note: 'Place imported CSV/JSON/PDF/Font files here.' }),
    'application/json',
    'Import'
  );
  registerFile(
    'Restore',
    `Restore_Ready_Info_${today}.json`,
    safeJson({ ...metaHeader('Restore', 0), note: 'Place GPS_Chambai_Full_Backup_*.zip files here for restore.' }),
    'application/json',
    'Restore'
  );
  registerFile(
    'Other',
    `Notifications_And_Misc_${today}.json`,
    safeJson({ ...metaHeader('Other', notifications.length), notifications }),
    'application/json',
    'Other'
  );
  registerFile(
    'Other Files',
    `Other_Files_Index_${today}.json`,
    safeJson({ ...metaHeader('Other Files', storedIndex.length), files: storedIndex.filter((f) => f.folderPath.includes('Other')) }),
    'application/json',
    'Other Files'
  );

  // 21. Guarantee EVERY node in MODULE_FOLDER_TREE + EVERY custom discovered module has a folder!
  for (const node of MODULE_FOLDER_TREE) {
    if (!folderSet.has(node.moduleFolder)) {
      registerFile(
        node.moduleFolder,
        `${sanitizeSegment(node.moduleFolder).replace(/\s+/g, '_')}_Info_${today}.json`,
        safeJson(metaHeader(node.labelEn, 0)),
        'application/json',
        node.labelEn
      );
    }
  }

  try {
    const discovered = getAllDiscoveredAppModules();
    for (const mod of discovered) {
      if (mod.isCustom) {
        const modName = mod.en || mod.id;
        const modFolder = `Custom Modules/${sanitizeSegment(modName)}`;
        registerFile(
          modFolder,
          `${sanitizeSegment(modName).replace(/\s+/g, '_')}_Data_${today}.json`,
          safeJson({ ...metaHeader(modName, 1), id: mod.id, labelUr: mod.ur }),
          'application/json',
          modName
        );
      }
    }
  } catch {
    // custom module discovery optional
  }

  return {
    folders: Array.from(folderSet).sort((a, b) => a.localeCompare(b)),
    files,
  };
}

/**
 * Syncs ALL application module folders & real data directly into Phone Storage
 * under Download/GPS Chambai Kohat/<Module Folder>/ on Android APK,
 * or packages the exact complete directory tree into a verified ZIP on Web/Desktop.
 */
export async function syncAllModulesToPhoneStorage(
  onProgress?: (progress: SyncAllProgress) => void
): Promise<SyncAllResult> {
  const emit = (p: SyncAllProgress) => {
    try {
      onProgress?.(p);
    } catch {
      // ignore listener errors
    }
  };

  emit({
    percent: 5,
    currentFolder: 'Scanning all modules...',
    foldersDone: 0,
    totalFolders: MODULE_FOLDER_TREE.length,
    filesWritten: 0,
    message: 'Collecting all modules data...',
  });

  const { folders, files } = await collectAllModuleExportFiles();
  const totalFolders = folders.length;
  const totalFiles = files.length;
  const errors: string[] = [];
  let filesWritten = 0;

  if (isRunningInsideAndroidApk()) {
    const seenFolders = new Set<string>();
    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      const downloadFolder = normalizeDownloadGpsChambaiPath(`${UNIFIED_ROOT_FOLDER}/${item.folder}`);
      const pct = Math.min(96, Math.round(10 + ((i + 1) / Math.max(1, totalFiles)) * 86));

      emit({
        percent: pct,
        currentFolder: item.folder,
        foldersDone: seenFolders.size,
        totalFolders,
        filesWritten,
        message: `Saving ${item.folder}/${item.fileName}`,
      });

      const res = saveStringToNativeAndroidPhoneStorage(
        item.fileName,
        item.content,
        item.mimeType,
        downloadFolder
      );
      if (res.handled) {
        filesWritten += 1;
        seenFolders.add(item.folder);
      } else {
        errors.push(`${item.folder}/${item.fileName}`);
      }

      // Also record in IndexedDB Explorer index so in-app File Manager stays verified
      StorageFolderService.saveFileToFolder({
        folderPath: `${UNIFIED_ROOT_FOLDER}/${item.folder}`,
        fileName: item.fileName,
        dataUrlOrContent: item.content,
        mimeType: item.mimeType,
        moduleName: item.moduleName,
        overwrite: true,
      }).catch(() => {});

      // Yield briefly to keep UI progress bar responsive
      if (i % 3 === 0) {
        await new Promise((r) => setTimeout(r, 12));
      }
    }

    window.dispatchEvent(new CustomEvent('gps-storage-updated'));
    emit({
      percent: 100,
      currentFolder: 'Download/GPS Chambai Kohat/',
      foldersDone: seenFolders.size,
      totalFolders,
      filesWritten,
      message: `Synced ${seenFolders.size} folders (${filesWritten} files) to Download/GPS Chambai Kohat/`,
    });

    return {
      ok: filesWritten > 0,
      mode: 'android_phone_storage',
      rootPath: 'Download/GPS Chambai Kohat/',
      foldersCreated: seenFolders.size,
      filesExported: filesWritten,
      errors,
    };
  }

  // Web / Desktop browser fallback: build verified full folder-tree ZIP & trigger direct download
  const zip = new JSZip();
  for (let i = 0; i < files.length; i++) {
    const item = files[i];
    zip.file(`${UNIFIED_ROOT_FOLDER}/${item.folder}/${item.fileName}`, item.content);
    StorageFolderService.saveFileToFolder({
      folderPath: `${UNIFIED_ROOT_FOLDER}/${item.folder}`,
      fileName: item.fileName,
      dataUrlOrContent: item.content,
      mimeType: item.mimeType,
      moduleName: item.moduleName,
      overwrite: true,
    }).catch(() => {});
    filesWritten += 1;
    if (i % 5 === 0) {
      const pct = Math.min(82, Math.round(10 + ((i + 1) / Math.max(1, totalFiles)) * 72));
      emit({
        percent: pct,
        currentFolder: item.folder,
        foldersDone: Math.min(totalFolders, Math.round((pct / 82) * totalFolders)),
        totalFolders,
        filesWritten,
        message: `Packing ${item.folder}/${item.fileName}`,
      });
      await new Promise((r) => setTimeout(r, 5));
    }
  }

  emit({
    percent: 90,
    currentFolder: 'GPS Chambai Kohat/',
    foldersDone: totalFolders,
    totalFolders,
    filesWritten,
    message: 'Finalizing All-Modules ZIP archive...',
  });

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const zipFileName = `GPS_Chambai_All_Modules_Sync_${DateFormatter.todayFormatted()}.zip`;
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = zipFileName;
  link.rel = 'noopener';
  link.dataset.universalBypass = 'true';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      link.remove();
    } catch {
      // ignore
    }
  }, 2000);
  setTimeout(() => URL.revokeObjectURL(url), 60000);

  window.dispatchEvent(new CustomEvent('gps-storage-updated'));
  emit({
    percent: 100,
    currentFolder: 'Download/GPS Chambai Kohat/',
    foldersDone: totalFolders,
    totalFolders,
    filesWritten,
    message: `Created ${totalFolders} folders (${filesWritten} files) in ${zipFileName}`,
  });

  return {
    ok: true,
    mode: 'web_zip_package',
    rootPath: `Download/GPS Chambai Kohat/ (${zipFileName})`,
    foldersCreated: totalFolders,
    filesExported: filesWritten,
    errors,
    zipFileName,
  };
}
