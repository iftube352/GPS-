import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Printer,
  Image as ImageIcon,
  Award,
  Trash2,
  X,
  Download,
  CheckCircle2,
  Share2,
  FileText,
  FileSpreadsheet,
  Eye,
  UserPlus,
  UploadCloud,
  CheckSquare,
  Square,
} from 'lucide-react';
import { ExamResult, SavedAwardListSnapshot, Student } from '../../../types';
import { StorageService } from '../../../services/storage';
import { StorageFolderService } from '../../../services/storageFolderService';
import { DateFormatter } from '../../../utils/dateFormatter';
import {
  OFFICIAL_SIX_CLASSES,
  getClassHexColor,
  getClassMetaByIdOrName,
  getSubjectsForClass,
} from '../../../utils/classColors';
import {
  OFFICIAL_LOGO_2_PATH,
  loadOfficialLogoImageAsync,
  loadClassTintedLogoDataUrlAsync,
  getCachedClassTintedLogoDataUrl,
  printHtmlDocument,
  executeIframePrint,
  buildOfficialPrintHtml,
  buildSecondDmcReportCardHtml,
  buildFirstReportCardHtml,
  exportAndSaveWordDoc,
  exportReportCardsFourPerA4Pdf,
  exportSingleReportCardPdfAsync,
  generateReportCardJpgDataUrlAsync,
  generateSecondDmcReportCardJpgDataUrl,
  generateSecondDmcReportCardJpgDataUrlAsync,
  generatePdfBlobFromImageDataUrl,
  saveFileToGpsChambaiFolder,
  shareDocumentOrFile,
  numberToWordsEn,
} from '../../../services/printAndFileService';
import {
  exportImagesZipBundle,
  exportMultiPageDocx,
  exportMultiSheetXlsx,
  OfficeDocxPageInput,
  OfficeXlsxSheetInput,
} from '../../../services/officeExportService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';

interface SubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
}

interface SecondDmcEditableState {
  studentName: string;
  fatherName: string;
  className: string;
  session: string;
  termLabel: string;
  rollNo: string;
  remarksText: string;
  subjects: {
    subject: string;
    total: number;
    obtained: number;
  }[];
}

const DEFAULT_NINE_DMC_SUBJECTS = [
  { subject: 'English', total: 100, obtained: 88 },
  { subject: 'Urdu', total: 100, obtained: 91 },
  { subject: 'Mathematics', total: 100, obtained: 94 },
  { subject: 'General Science', total: 100, obtained: 86 },
  { subject: 'Social Studies', total: 100, obtained: 89 },
  { subject: 'Islamiat', total: 100, obtained: 95 },
  { subject: 'Pashto', total: 100, obtained: 90 },
  { subject: 'Nazira Quran / Qirat', total: 100, obtained: 98 },
  { subject: 'Drawing', total: 100, obtained: 92 },
];

export const ResultsSubmodule: React.FC<SubmoduleProps> = ({ onBack, lang }) => {
  const [results, setResults] = useState<ExamResult[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [activeCardTab, setActiveCardTab] = useState<'first_card' | 'second_dmc'>('first_card');
  const [dmcLoadedClassId, setDmcLoadedClassId] = useState<string>('ALL');
  const [autoLoadTerm, setAutoLoadTerm] = useState<'1st Term' | '2nd Term' | 'Annual'>('1st Term');
  const [viewMode] = useViewMode('results_module', 'grid');

  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);
  const [jpgPreviewDataUrl, setJpgPreviewDataUrl] = useState<string | null>(null);
  const [jpgPreviewTitle, setJpgPreviewTitle] = useState<string>('Report Card');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Second Report Card (DMC - Image 017.jpg) Editable State
  const [dmcState, setDmcState] = useState<SecondDmcEditableState>({
    studentName: 'Muhammad Bilal',
    fatherName: 'Abdul Karim',
    className: '5th',
    session: '2025 - 2026',
    termLabel: 'Annual Exam',
    rollNo: '101',
    remarksText: 'Excellent Performance. Promoted to Next Higher Class.',
    subjects: DEFAULT_NINE_DMC_SUBJECTS,
  });

  // Upload Award List & Bulk Export State
  const [awardSnapshots, setAwardSnapshots] = useState<SavedAwardListSnapshot[]>([]);
  const [showUploadAwardModal, setShowUploadAwardModal] = useState(false);
  const [importClassId, setImportClassId] = useState<string>('c-5');
  const [importSemester, setImportSemester] = useState<'1st Semester' | '2nd Semester' | 'Annual'>('1st Semester');
  const [importSession, setImportSession] = useState<string>('2026-27');
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('');

  const [selectedResultIds, setSelectedResultIds] = useState<Set<string>>(new Set());
  const [showBulkExportModal, setShowBulkExportModal] = useState(false);
  const [bulkExportFormat, setBulkExportFormat] = useState<'pdf' | 'jpg' | 'xlsx' | 'docx'>('pdf');
  const [bulkExportScope, setBulkExportScope] = useState<'all' | 'selected'>('all');
  const [bulkExportStyle, setBulkExportStyle] = useState<'report_card' | 'dmc'>('report_card');
  const [isBulkExporting, setIsBulkExporting] = useState(false);
  const [bulkOverwriteConfirm, setBulkOverwriteConfirm] = useState<{
    fileName: string;
    folderPath: string;
  } | null>(null);

  // Add Result Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [examTerm, setExamTerm] = useState<ExamResult['examTerm']>('Annual');
  const [subjectMarks, setSubjectMarks] = useState<
    { subject: string; total: number; obtained: number }[]
  >([]);

  const showToast = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 4500);
  };

  const refresh = () => {
    const res = StorageService.getResults();
    const sts = StorageService.getActiveStudents();
    const snaps = StorageService.getAwardListSnapshots();
    setResults(res);
    setStudents(sts);
    setAwardSnapshots(snaps);
    if (sts.length > 0 && (!selectedStudentId || !sts.some((s) => s.id === selectedStudentId))) {
      setSelectedStudentId(sts[0].id);
    }
  };

  const [tintedLogoMap, setTintedLogoMap] = useState<Record<string, string>>({});

  useEffect(() => {
    refresh();
    let active = true;
    void loadOfficialLogoImageAsync(OFFICIAL_LOGO_2_PATH).then(async () => {
      const entries: Record<string, string> = {};
      await Promise.all(
        OFFICIAL_SIX_CLASSES.map(async (cls) => {
          const [paperUrl, bannerUrl] = await Promise.all([
            loadClassTintedLogoDataUrlAsync(cls.hex, cls.secondaryHex, 'paper'),
            loadClassTintedLogoDataUrlAsync(cls.hex, cls.secondaryHex, 'banner'),
          ]);
          entries[`${cls.hex}_paper`] = paperUrl;
          entries[`${cls.hex}_banner`] = bannerUrl;
        })
      );
      if (active) setTintedLogoMap(entries);
    });
    window.addEventListener('gps-students-updated', refresh);
    window.addEventListener('gps-results-updated', refresh);
    window.addEventListener('gps-award-list-updated', refresh);
    return () => {
      active = false;
      window.removeEventListener('gps-students-updated', refresh);
      window.removeEventListener('gps-results-updated', refresh);
      window.removeEventListener('gps-award-list-updated', refresh);
    };
  }, []);

  useEffect(() => {
    const st = students.find((s) => s.id === selectedStudentId);
    if (!st) return;
    const clsMeta = getClassMetaByIdOrName(st.classId);
    const officialSubjects = getSubjectsForClass(clsMeta.kpSubjectDropdownLabel);
    setSubjectMarks(
      officialSubjects.map((sub) => ({
        subject: sub.english,
        total: 100,
        obtained: 85,
      }))
    );
  }, [selectedStudentId, students]);

  const filteredResults = useMemo(
    () => results.filter((r) => classFilter === 'ALL' || getClassMetaByIdOrName(r.classId).id === classFilter),
    [results, classFilter]
  );

  const toggleSelectResult = (id: string) => {
    setSelectedResultIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filteredResults.length > 0 && filteredResults.every((r) => selectedResultIds.has(r.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedResultIds(new Set());
    } else {
      setSelectedResultIds(new Set(filteredResults.map((r) => r.id)));
    }
  };

  const handleConfirmUploadAwardList = () => {
    const res = StorageService.importAwardListToResults({
      classId: importClassId,
      semester: importSemester,
      session: importSession,
      snapshotId: selectedSnapshotId || undefined,
    });
    if (!res.ok) {
      showToast(res.error || 'Could not import Award List.');
      return;
    }
    const clsMeta = getClassMetaByIdOrName(importClassId);
    setClassFilter(clsMeta.id);
    setDmcLoadedClassId(clsMeta.id);
    setSelectedResultIds(new Set(res.results.map((r) => r.id)));
    refresh();
    if (activeCardTab === 'second_dmc' && res.results[0]) {
      loadResultIntoSecondDmc(res.results[0]);
    }
    setShowUploadAwardModal(false);
    showToast(
      `Award List uploaded for ${clsMeta.displayName}: ${res.classStudentsCount} Report Cards ready (${res.importedCount} new, ${res.updatedCount} updated).`
    );
  };

  const getTargetBulkResults = (scope: 'all' | 'selected' = bulkExportScope): ExamResult[] => {
    if (scope === 'selected' && selectedResultIds.size > 0) {
      return filteredResults.filter((r) => selectedResultIds.has(r.id));
    }
    return filteredResults;
  };

  const getReportCardTargetFolder = (targetResults: ExamResult[]): string => {
    const distinctClassIds = Array.from(
      new Set(targetResults.map((r) => getClassMetaByIdOrName(r.classId).id))
    );
    const activeCls =
      classFilter !== 'ALL'
        ? getClassMetaByIdOrName(classFilter)
        : distinctClassIds.length === 1
        ? getClassMetaByIdOrName(distinctClassIds[0])
        : null;
    return activeCls
      ? `GPS Chambai Kohat/Report Cards/${activeCls.displayName}`
      : 'GPS Chambai Kohat/Report Cards/All Classes';
  };

  const buildReportCardHtmlForBulkStyle = (
    res: ExamResult,
    style: 'report_card' | 'dmc'
  ): string => {
    const clsMeta = getClassMetaByIdOrName(res.classId);
    if (style === 'dmc') {
      return buildSecondDmcReportCardHtml({
        studentName: res.studentName,
        fatherName: res.fatherName,
        className: clsMeta.shortCode,
        classHex: clsMeta.hex,
        academicYear: res.academicYear || '2026-27',
        examTerm: res.examTerm || '1st Semester',
        rollNo: res.rollNo || '01',
        remarks: res.remarks || `Grade ${res.grade} - Promoted`,
        dated: res.examDate || DateFormatter.todayIso(),
        subjects: res.subjects,
        totalMarks: res.totalMarks,
        obtainedMarks: res.obtainedMarks,
        percentage: res.percentage,
        grade: res.grade,
      });
    }
    return getFirstReportCardHtmlForResult(res);
  };

  const handleBulkPreviewOrPrint = (scope: 'all' | 'selected') => {
    const targetResults = getTargetBulkResults(scope);
    if (targetResults.length === 0) {
      showToast('Select at least one Report Card to print or preview.');
      return;
    }
    const style = activeCardTab === 'second_dmc' ? 'dmc' : bulkExportStyle;
    const pagesHtml = targetResults
      .map(
        (res, idx) =>
          `<div style="${idx > 0 ? 'page-break-before:always;' : ''}">${buildReportCardHtmlForBulkStyle(
            res,
            style
          )}</div>`
      )
      .join('\n');
    const clsMeta =
      classFilter !== 'ALL' ? getClassMetaByIdOrName(classFilter).displayName : 'Selected_Classes';
    printHtmlDocument(
      `Report_Cards_${clsMeta}_${targetResults.length}_Students`,
      pagesHtml,
      'portrait',
      false,
      getReportCardTargetFolder(targetResults)
    );
  };

  const executeBulkReportCardExport = async (
    fmt: 'pdf' | 'jpg' | 'xlsx' | 'docx',
    scope: 'all' | 'selected',
    style: 'report_card' | 'dmc',
    overwriteConfirmed = false,
    useTimestampSuffix = false
  ) => {
    const targetResults = getTargetBulkResults(scope);
    if (targetResults.length === 0) {
      showToast('No student Report Cards found for export.');
      return;
    }
    const targetFolder = getReportCardTargetFolder(targetResults);
    const clsSlug =
      classFilter !== 'ALL'
        ? getClassMetaByIdOrName(classFilter).shortCode.replace(/[^a-z0-9]+/gi, '_')
        : 'All_Classes';
    const styleTag = style === 'dmc' ? 'DMC_ReportCards' : 'ReportCards';
    const suffix = useTimestampSuffix ? `_${Date.now().toString().slice(-5)}` : '';
    const fileNameBase = `GPS_Chambai_${clsSlug}_${styleTag}_${targetResults.length}Students${suffix}`;
    const primaryExt = fmt === 'jpg' ? '.zip' : `.${fmt}`;
    const primaryFileName = `${fileNameBase}${primaryExt}`;

    if (!overwriteConfirmed && !useTimestampSuffix) {
      const exists = await StorageFolderService.checkFileExistsInFolder(
        targetFolder,
        primaryFileName
      );
      if (exists) {
        setBulkOverwriteConfirm({ fileName: primaryFileName, folderPath: targetFolder });
        return;
      }
    }

    setBulkOverwriteConfirm(null);
    setIsBulkExporting(true);
    try {
      if (fmt === 'pdf') {
        const imgUrls: string[] = [];
        for (const res of targetResults) {
          const clsMeta = getClassMetaByIdOrName(res.classId);
          const payload = {
            studentName: res.studentName,
            fatherName: res.fatherName,
            rollNo: res.rollNo,
            className: style === 'dmc' ? clsMeta.shortCode : clsMeta.displayName,
            classHex: clsMeta.hex,
            examTerm: res.examTerm,
            academicYear: res.academicYear,
            dated: res.examDate || DateFormatter.todayIso(),
            subjects: res.subjects,
            totalMarks: res.totalMarks,
            obtainedMarks: res.obtainedMarks,
            percentage: res.percentage,
            grade: res.grade,
            positionInClass: res.positionInClass,
            remarks: res.remarks,
          };
          const url =
            style === 'dmc'
              ? await generateSecondDmcReportCardJpgDataUrlAsync(payload)
              : await generateReportCardJpgDataUrlAsync(payload);
          if (url) imgUrls.push(url);
        }
        const savedFourUp = await exportReportCardsFourPerA4Pdf(`Report Cards (${clsSlug})`, imgUrls, {
          customFileName: primaryFileName,
          subFolder: targetFolder,
          moduleName: 'Report Cards 2x2 A6-per-A4 PDF',
          overwrite: true,
        });
        const a4PageCount = Math.max(1, Math.ceil(imgUrls.length / 4));
        showToast(
          `Saved ${a4PageCount}-page A4 PDF (${imgUrls.length} A6 rounded cards, 4/page) to ${savedFourUp.folderPath}`
        );
      } else if (fmt === 'jpg') {
        const entries: Array<{ fileName: string; dataUrlOrBlob: string }> = [];
        for (const res of targetResults) {
          const clsMeta = getClassMetaByIdOrName(res.classId);
          const payload = {
            studentName: res.studentName,
            fatherName: res.fatherName,
            rollNo: res.rollNo,
            className: style === 'dmc' ? clsMeta.shortCode : clsMeta.displayName,
            classHex: clsMeta.hex,
            examTerm: res.examTerm,
            academicYear: res.academicYear,
            dated: res.examDate || DateFormatter.todayIso(),
            subjects: res.subjects,
            totalMarks: res.totalMarks,
            obtainedMarks: res.obtainedMarks,
            percentage: res.percentage,
            grade: res.grade,
            positionInClass: res.positionInClass,
            remarks: res.remarks,
          };
          const url =
            style === 'dmc'
              ? await generateSecondDmcReportCardJpgDataUrlAsync(payload)
              : await generateReportCardJpgDataUrlAsync(payload);
          const stFile = `${res.rollNo || '00'}_${(res.studentName || 'Student').replace(/[^a-zA-Z0-9]+/g, '_')}_${styleTag}.jpg`;
          saveFileToGpsChambaiFolder(stFile, url, 'image/jpeg', targetFolder, 'Report Cards Bulk JPG', true);
          entries.push({ fileName: stFile, dataUrlOrBlob: url });
        }
        await exportImagesZipBundle({
          entries,
          zipFileName: primaryFileName,
          subFolder: targetFolder,
          moduleName: 'Report Cards JPG ZIP',
          overwrite: true,
        });
        showToast(
          `Exported ${entries.length} student JPGs + ZIP (${primaryFileName}) to ${targetFolder}`
        );
      } else if (fmt === 'xlsx') {
        const summarySheet: OfficeXlsxSheetInput = {
          sheetName: 'Class Summary',
          title: `CLASS REPORT CARDS SUMMARY — ${clsSlug.replace(/_/g, ' ')}`,
          subtitle: `${style === 'dmc' ? 'DMC Report Card' : 'Official Report Card'} · Date: ${DateFormatter.todayFormatted()}`,
          columns: [
            { key: 'sno', header: 'S.No', align: 'center', widthChars: 7 },
            { key: 'roll', header: 'Roll #', align: 'center', widthChars: 10 },
            { key: 'name', header: 'Student Name', align: 'left', widthChars: 22 },
            { key: 'father', header: 'Father Name', align: 'left', widthChars: 20 },
            { key: 'class', header: 'Class', align: 'center', widthChars: 12 },
            { key: 'obt', header: 'Obtained', align: 'center', widthChars: 12 },
            { key: 'tot', header: 'Total', align: 'center', widthChars: 11 },
            { key: 'pct', header: '%', align: 'center', widthChars: 10 },
            { key: 'grade', header: 'Grade', align: 'center', widthChars: 9 },
            { key: 'pos', header: 'Position', align: 'center', widthChars: 10 },
          ],
          rows: targetResults.map((r, idx) => ({
            cells: [
              idx + 1,
              r.rollNo || '',
              r.studentName || '',
              r.fatherName || '',
              getClassMetaByIdOrName(r.classId).shortCode,
              r.obtainedMarks ?? 0,
              r.totalMarks ?? 0,
              `${r.percentage ?? 0}%`,
              r.grade || '',
              r.positionInClass || '—',
            ],
          })),
          orientation: 'landscape',
        };

        const studentSheets: OfficeXlsxSheetInput[] = targetResults.map((r, idx) => {
          const clsMeta = getClassMetaByIdOrName(r.classId);
          return {
            sheetName: `${idx + 1} ${r.studentName || 'Student'}`,
            title: `${style === 'dmc' ? 'DETAILED MARKS CERTIFICATE (DMC)' : 'OFFICIAL REPORT CARD'} — ${r.studentName || 'Student'}`,
            subtitle: `Father: ${r.fatherName || ''} | Class: ${clsMeta.displayName} | Roll #: ${r.rollNo || ''}`,
            metaLines: [
              `Examination: ${r.examTerm || ''}`,
              `Session: ${r.academicYear || '2026-27'}`,
              `Date: ${DateFormatter.format(r.examDate || DateFormatter.todayIso())}`,
            ],
            columns: [
              { key: 'sno', header: 'S.No', align: 'center', widthChars: 8 },
              { key: 'sub', header: 'Subject', align: 'left', widthChars: 24 },
              { key: 'max', header: 'Total Marks', align: 'center', widthChars: 14 },
              { key: 'obt', header: 'Obtained', align: 'center', widthChars: 14 },
              { key: 'words', header: 'In Words / %', align: 'left', widthChars: 26 },
            ],
            rows: [
              ...(r.subjects || []).map((sub, sIdx) => ({
                cells: [
                  sIdx + 1,
                  sub.subject,
                  sub.total,
                  sub.obtained,
                  style === 'dmc'
                    ? numberToWordsEn(sub.obtained)
                    : `${sub.total > 0 ? Math.round((sub.obtained / sub.total) * 100) : 0}%`,
                ],
              })),
              {
                cells: [
                  '',
                  'GRAND TOTAL',
                  r.totalMarks ?? 0,
                  r.obtainedMarks ?? 0,
                  `${r.percentage ?? 0}% (${r.grade || ''}) · Pos: ${r.positionInClass || '—'}`,
                ],
                isTotalRow: true,
              },
            ],
            footerNote: `Remarks: ${r.remarks || `Grade ${r.grade}`} | Headmaster Stamp & Sign: GPS Chambai Kohat`,
            orientation: 'portrait',
          };
        });

        await exportMultiSheetXlsx({
          sheets: [summarySheet, ...studentSheets],
          fileNameBase,
          subFolder: targetFolder,
          moduleName: 'Report Cards Multi-Sheet Excel',
          overwrite: true,
        });
        showToast(
          `Saved ${studentSheets.length + 1}-sheet Excel (${primaryFileName}) to ${targetFolder}`
        );
      } else {
        const pages: OfficeDocxPageInput[] = targetResults.map((r) => {
          const clsMeta = getClassMetaByIdOrName(r.classId);
          return {
            title:
              style === 'dmc'
                ? 'DETAILED MARKS CERTIFICATE (DMC)'
                : 'OFFICIAL STUDENT REPORT CARD',
            subtitle: `${r.examTerm} · Session ${r.academicYear || '2026-27'}`,
            metaPairs: [
              { label: 'Student Name', value: r.studentName || '' },
              { label: 'Roll Number', value: r.rollNo || '—' },
              { label: "Father's Name", value: r.fatherName || '' },
              { label: 'Class', value: clsMeta.displayName },
              { label: 'Position in Class', value: String(r.positionInClass || '—') },
              { label: 'Issue Date', value: DateFormatter.format(r.examDate || DateFormatter.todayIso()) },
            ],
            columns: [
              { key: 'sno', header: 'S.No', align: 'center', widthChars: 7 },
              { key: 'sub', header: 'Subject', align: 'left', widthChars: 24 },
              { key: 'max', header: 'Total Marks', align: 'center', widthChars: 13 },
              { key: 'obt', header: 'Obtained', align: 'center', widthChars: 13 },
              { key: 'words', header: style === 'dmc' ? 'In Words' : 'Percentage', align: 'left', widthChars: 24 },
            ],
            rows: [
              ...(r.subjects || []).map((sub, sIdx) => ({
                cells: [
                  sIdx + 1,
                  sub.subject,
                  sub.total,
                  sub.obtained,
                  style === 'dmc'
                    ? numberToWordsEn(sub.obtained)
                    : `${sub.total > 0 ? Math.round((sub.obtained / sub.total) * 100) : 0}%`,
                ],
              })),
              {
                cells: [
                  '',
                  'GRAND TOTAL',
                  r.totalMarks ?? 0,
                  r.obtainedMarks ?? 0,
                  `${r.percentage ?? 0}% · Grade ${r.grade || ''}`,
                ],
                isTotalRow: true,
              },
            ],
            summaryLines: [
              `Result Status: ${r.isPassed === false ? 'NEEDS IMPROVEMENT' : 'PASSED / PROMOTED'} · Overall Grade: ${r.grade}`,
              `Remarks: ${r.remarks || `Grade ${r.grade} (${r.percentage}%)`}`,
            ],
            footerLeft: 'Class Teacher Signature: ________________',
            footerRight: 'Head Teacher / PSHT Stamp & Sign (GPS Chambai)',
          };
        });

        await exportMultiPageDocx({
          pages,
          orientation: 'portrait',
          fileNameBase,
          subFolder: targetFolder,
          moduleName: 'Report Cards Multi-Page Word',
          overwrite: true,
        });
        showToast(
          `Saved ${pages.length}-page Word document (${primaryFileName}) to ${targetFolder}`
        );
      }
      setShowBulkExportModal(false);
    } catch (err) {
      console.error('Bulk Report Card export failed:', err);
      const detail = err instanceof Error ? err.message : String(err);
      showToast(`Failed to export Report Cards as ${fmt.toUpperCase()}: ${detail}`);
    } finally {
      setIsBulkExporting(false);
    }
  };

  // Load any student or result into the Second Report Card (DMC - Image 017)
  const loadResultIntoSecondDmc = (res: ExamResult) => {
    const clsMeta = getClassMetaByIdOrName(res.classId);
    const resSubjects = res.subjects || [];
    const mergedSubjects = DEFAULT_NINE_DMC_SUBJECTS.map((defSub, idx) => {
      const match =
        resSubjects.find(
          (s) => s.subject.toLowerCase() === defSub.subject.toLowerCase()
        ) || resSubjects[idx];
      return {
        subject: defSub.subject,
        total: match ? Number(match.total || 100) : 100,
        obtained: match ? Number(match.obtained || 85) : 85,
      };
    });

    setDmcState({
      studentName: res.studentName || '',
      fatherName: res.fatherName || '',
      className: clsMeta.shortCode,
      session: res.academicYear || '2025 - 2026',
      termLabel: `${res.examTerm} Exam`,
      rollNo: res.rollNo || '1',
      remarksText: `Grade ${res.grade} (${res.percentage}%) — Promoted`,
      subjects: mergedSubjects,
    });
    setActiveCardTab('second_dmc');
  };

  // First Report Card Handlers (Consistent across Print Preview, Direct Print, Save PDF, Save DOC, Save JPG)
  const getFirstReportCardHtmlForResult = (res: ExamResult) => {
    const clsMeta = getClassMetaByIdOrName(res.classId);
    return buildFirstReportCardHtml({
      studentName: res.studentName,
      fatherName: res.fatherName,
      rollNo: res.rollNo,
      className: clsMeta.displayName,
      classHex: clsMeta.hex,
      examTerm: res.examTerm,
      academicYear: res.academicYear,
      subjects: res.subjects,
      totalMarks: res.totalMarks,
      obtainedMarks: res.obtainedMarks,
      percentage: res.percentage,
      grade: res.grade,
      positionInClass: res.positionInClass,
    });
  };

  const handlePrintFirstReportCard = (res: ExamResult) => {
    printHtmlDocument(
      `First Report Card - ${res.studentName} (${res.examTerm})`,
      getFirstReportCardHtmlForResult(res),
      'portrait',
      false,
      'GPS Chambai/Certificates/PDF Result'
    );
  };

  const handleDirectPrintFirstReportCard = (res: ExamResult) => {
    const fullHtml = buildOfficialPrintHtml(
      `First Report Card - ${res.studentName} (${res.examTerm})`,
      getFirstReportCardHtmlForResult(res),
      'portrait',
      false
    );
    executeIframePrint(fullHtml, `First_Report_Card_${res.studentName}`);
  };

  const handleSaveFirstReportCardDoc = (res: ExamResult) => {
    const saved = exportAndSaveWordDoc(
      `First_ReportCard_${res.studentName}_${res.examTerm}`,
      getFirstReportCardHtmlForResult(res),
      {
        includeHeader: false,
        folderSubPath: 'Certificates/PDF Result',
        moduleSource: 'Report Card Module',
      }
    );
    showToast(`Saved First Report Card DOC (${saved.filename}) to ${saved.folderPath}`);
  };

  const handleSaveFirstReportCardJpg = async (res: ExamResult) => {
    const clsMeta = getClassMetaByIdOrName(res.classId);
    const dataUrl = await generateReportCardJpgDataUrlAsync({
      studentName: res.studentName,
      fatherName: res.fatherName,
      rollNo: res.rollNo,
      className: clsMeta.displayName,
      classHex: clsMeta.hex,
      examTerm: res.examTerm,
      academicYear: res.academicYear,
      subjects: res.subjects,
      totalMarks: res.totalMarks,
      obtainedMarks: res.obtainedMarks,
      percentage: res.percentage,
      grade: res.grade,
      positionInClass: res.positionInClass,
    });

    setSelectedResult(res);
    setJpgPreviewTitle(`First Report Card — ${res.studentName}`);
    setJpgPreviewDataUrl(dataUrl);

    const safeFile = `First_ReportCard_${(res.studentName || 'Student').replace(/[^a-zA-Z0-9]/g, '_')}_${res.examTerm}.jpg`;
    const saved = saveFileToGpsChambaiFolder(safeFile, dataUrl, 'image/jpeg', {
      folderSubPath: `GPS Chambai Kohat/Report Cards/${clsMeta.displayName}`,
      moduleSource: 'Report Card Module',
    });
    showToast(`Saved First Report Card JPG to ${saved.folderPath}`);
  };

  const handleSaveFirstReportCardPdf = async (res: ExamResult) => {
    try {
      const clsMeta = getClassMetaByIdOrName(res.classId);
      const dataUrl = await generateReportCardJpgDataUrlAsync({
        studentName: res.studentName,
        fatherName: res.fatherName,
        rollNo: res.rollNo,
        className: clsMeta.displayName,
        classHex: clsMeta.hex,
        examTerm: res.examTerm,
        academicYear: res.academicYear,
        subjects: res.subjects,
        totalMarks: res.totalMarks,
        obtainedMarks: res.obtainedMarks,
        percentage: res.percentage,
        grade: res.grade,
        positionInClass: res.positionInClass,
      });
      const safeFile = `First_ReportCard_${(res.studentName || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_')}_${(res.examTerm || 'Exam').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      const saved = await exportSingleReportCardPdfAsync(
        `First_ReportCard_${res.studentName}_${res.examTerm}`,
        dataUrl,
        {
          customFileName: safeFile,
          subFolder: `GPS Chambai Kohat/Report Cards/${clsMeta.displayName}`,
          moduleName: 'Report Card Module',
          overwrite: true,
        }
      );
      showToast(`Saved First Report Card PDF (${saved.filename}) to ${saved.folderPath}`);
    } catch (err) {
      console.error('First Report Card PDF export failed:', err);
      const detail = err instanceof Error ? err.message : String(err);
      showToast(`PDF Export failed: ${detail}`);
    }
  };

  // Second Report Card (DMC - Image 017.jpg with Image 031 Crest Logo) Handlers
  const getSecondDmcInputPayload = () => {
    const totMax = dmcState.subjects.reduce((acc, s) => acc + Number(s.total || 0), 0);
    const totObt = dmcState.subjects.reduce((acc, s) => acc + Number(s.obtained || 0), 0);
    const pct = totMax > 0 ? Math.round((totObt / totMax) * 100) : 0;
    const clsMeta = getClassMetaByIdOrName(dmcState.className || dmcLoadedClassId);
    return {
      studentName: dmcState.studentName,
      fatherName: dmcState.fatherName,
      className: dmcState.className,
      classHex: clsMeta.hex,
      academicYear: dmcState.session,
      session: dmcState.session,
      examTerm: dmcState.termLabel,
      termLabel: dmcState.termLabel,
      rollNo: dmcState.rollNo,
      remarks: dmcState.remarksText,
      remarksText: dmcState.remarksText,
      subjects: dmcState.subjects,
      totalMarks: totMax,
      obtainedMarks: totObt,
      percentage: pct,
    };
  };

  const generateCurrentSecondDmcJpgAsync = async () => {
    return generateSecondDmcReportCardJpgDataUrlAsync(getSecondDmcInputPayload());
  };

  const handleSaveSecondDmcJpg = async () => {
    const dataUrl = await generateCurrentSecondDmcJpgAsync();
    setJpgPreviewTitle(`Second Report Card (DMC) — ${dmcState.studentName}`);
    setJpgPreviewDataUrl(dataUrl);
    const safeFile = `Second_DMC_${dmcState.studentName.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`;
    const dmcClsMeta = getClassMetaByIdOrName(dmcState.className || dmcLoadedClassId);
    const saved = saveFileToGpsChambaiFolder(safeFile, dataUrl, 'image/jpeg', {
      folderSubPath: `GPS Chambai Kohat/Report Cards/${dmcClsMeta.displayName}`,
      moduleSource: 'Report Card Module (DMC)',
    });
    showToast(`Saved Second Report Card (DMC) JPG to ${saved.folderPath}`);
  };

  const handleSaveSecondDmcPdf = async () => {
    try {
      const payload = getSecondDmcInputPayload();
      const clsMeta = getClassMetaByIdOrName(payload.className || payload.classHex);
      const dataUrl = await generateSecondDmcReportCardJpgDataUrlAsync(payload);
      const safeFile = `Second_DMC_${(dmcState.studentName || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      const saved = await exportSingleReportCardPdfAsync(
        `Second_DMC_${dmcState.studentName}`,
        dataUrl,
        {
          customFileName: safeFile,
          subFolder: `GPS Chambai Kohat/Report Cards/${clsMeta.displayName}`,
          moduleName: 'Report Card Module (DMC)',
          overwrite: true,
        }
      );
      showToast(`Saved Second Report Card (DMC) PDF (${saved.filename}) to ${saved.folderPath}`);
    } catch (err) {
      console.error('DMC PDF export failed:', err);
      const detail = err instanceof Error ? err.message : String(err);
      showToast(`DMC PDF Export failed: ${detail}`);
    }
  };

  const handleSaveSecondDmcDoc = () => {
    const saved = exportAndSaveWordDoc(
      `Second_DMC_${dmcState.studentName}`,
      buildSecondDmcReportCardHtml(getSecondDmcInputPayload()),
      {
        includeHeader: false,
        folderSubPath: 'Certificates/PDF Result',
        moduleSource: 'Report Card Module (DMC)',
      }
    );
    showToast(`Saved Second Report Card (DMC) DOC (${saved.filename}) to ${saved.folderPath}`);
  };

  const handlePrintSecondDmc = () => {
    printHtmlDocument(
      `Detailed_Marks_Certificate_${dmcState.studentName}`,
      buildSecondDmcReportCardHtml(getSecondDmcInputPayload()),
      'portrait',
      false,
      'GPS Chambai/Certificates/PDF Result'
    );
  };

  const handleDirectPrintSecondDmc = () => {
    const fullHtml = buildOfficialPrintHtml(
      `Detailed_Marks_Certificate_${dmcState.studentName}`,
      buildSecondDmcReportCardHtml(getSecondDmcInputPayload()),
      'portrait',
      false
    );
    executeIframePrint(fullHtml, `Second_DMC_${dmcState.studentName}`);
  };

  const handleShareSecondDmc = async () => {
    const dataUrl =
      (await generateCurrentSecondDmcJpgAsync()) ||
      generateSecondDmcReportCardJpgDataUrl(getSecondDmcInputPayload());
    const pdfBlob = generatePdfBlobFromImageDataUrl(dataUrl, false);
    const safeFile = `Second_DMC_${dmcState.studentName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    await shareDocumentOrFile({
      title: `Detailed Marks Certificate (DMC) — ${dmcState.studentName}`,
      text: `DMC Report Card for ${dmcState.studentName} S/O ${dmcState.fatherName} (${dmcState.className}) — GPS Chambai Kohat (EMIS: 16454)`,
      fileBlob: pdfBlob,
      filename: safeFile,
      mimeType: 'application/pdf',
    });
    showToast('Shared DMC Report Card!');
  };

  const handleCreateResult = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === selectedStudentId);
    if (!st) return;

    const totalMarks = subjectMarks.reduce((acc, s) => acc + Number(s.total || 100), 0);
    const obtainedMarks = subjectMarks.reduce((acc, s) => acc + Number(s.obtained || 0), 0);
    const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(1)) : 0;
    const grade: ExamResult['grade'] =
      percentage >= 85
        ? 'A+'
        : percentage >= 75
        ? 'A'
        : percentage >= 65
        ? 'B'
        : percentage >= 50
        ? 'C'
        : 'F';

    const newResult: ExamResult = {
      id: `res-${Date.now()}`,
      studentId: st.id,
      studentName: st.name,
      fatherName: st.fatherName,
      rollNo: st.rollNo || st.admissionNo,
      classId: st.classId,
      examTerm,
      academicYear: '2025-26',
      subjects: subjectMarks,
      totalMarks,
      obtainedMarks,
      percentage,
      grade,
      positionInClass: 1,
    };

    StorageService.addResult(newResult);
    refresh();
    setShowAddModal(false);
    showToast(`Added Exam Result for ${st.name}!`);
  };

  const handleAutoLoadClassIntoReportCards = (classId: string, loadIntoDmc: boolean = false) => {
    const clsMeta = getClassMetaByIdOrName(classId);
    const classStudents = StorageService.getActiveStudents()
      .filter((s) => s.classId === classId)
      .sort(
        (a, b) =>
          Number(a.admissionNo || a.rollNo || 9999) -
          Number(b.admissionNo || b.rollNo || 9999)
      );

    if (classStudents.length === 0) {
      setClassFilter(classId);
      if (loadIntoDmc) setDmcLoadedClassId(classId);
      showToast(`No active enrolled students found in ${clsMeta.displayName}. Use Add Extra Student to add manually.`);
      return;
    }

    const existingResults = StorageService.getResults();
    const officialSubjects = getSubjectsForClass(clsMeta.kpSubjectDropdownLabel);
    let addedCount = 0;

    classStudents.forEach((st, idx) => {
      const alreadyExists = existingResults.some(
        (r) =>
          r.studentId === st.id &&
          r.classId === classId &&
          (r.examTerm || '1st Term') === autoLoadTerm
      );
      if (alreadyExists) return;

      const subs = officialSubjects.map((sub) => ({
        subject: sub.english,
        total: 100,
        obtained: 0,
      }));
      const totalMarks = subs.reduce((acc, s) => acc + s.total, 0);
      const newRes: ExamResult = {
        id: `res-${classId}-${st.id}-${Date.now()}-${idx}`,
        studentId: st.id,
        studentName: st.name,
        fatherName: st.fatherName,
        rollNo: st.rollNo || st.admissionNo || String(idx + 1),
        classId: st.classId,
        examTerm: autoLoadTerm,
        academicYear: '2026-27',
        subjects: subs,
        totalMarks,
        obtainedMarks: 0,
        percentage: 0,
        grade: 'F',
        positionInClass: idx + 1,
      };
      StorageService.addResult(newRes);
      addedCount += 1;
    });

    setClassFilter(classId);
    refresh();
    if (loadIntoDmc) {
      setDmcLoadedClassId(classId);
      const refreshedResults = StorageService.getResults();
      const firstStudent = classStudents[0];
      const firstMatch = refreshedResults.find(
        (r) => r.studentId === firstStudent.id && r.classId === classId
      );
      if (firstMatch) {
        loadResultIntoSecondDmc(firstMatch);
      } else {
        setDmcState((prev) => ({
          ...prev,
          studentName: firstStudent.name,
          fatherName: firstStudent.fatherName,
          className: clsMeta.shortCode,
          rollNo: firstStudent.rollNo || firstStudent.admissionNo || '1',
        }));
      }
    }
    showToast(
      addedCount > 0
        ? `Added ${addedCount} students of ${clsMeta.displayName} into ${loadIntoDmc ? 'DMC Report Cards' : 'Report Cards'} (${autoLoadTerm})!`
        : `Loaded all ${classStudents.length} students of ${clsMeta.displayName} (${autoLoadTerm}).`
    );
  };

  const dmcGrandTotal = dmcState.subjects.reduce((acc, s) => acc + Number(s.total || 0), 0);
  const dmcGrandObtained = dmcState.subjects.reduce((acc, s) => acc + Number(s.obtained || 0), 0);
  const dmcClassMeta = getClassMetaByIdOrName(
    dmcState.className || (dmcLoadedClassId !== 'ALL' ? dmcLoadedClassId : 'c-5')
  );
  const dmcClassColor = dmcClassMeta.hex;
  const dmcSecondary = dmcClassMeta.secondaryHex || dmcClassColor;
  const isDmcYellow = dmcClassColor.toUpperCase() === '#FFC000';
  const dmcOnColorText = isDmcYellow ? '#0F172A' : '#FFFFFF';
  const dmcDarkAccent = isDmcYellow ? '#92400E' : dmcSecondary;
  const dmcLoadedStudents =
    dmcLoadedClassId === 'ALL'
      ? students
      : students.filter((s) => s.classId === dmcLoadedClassId);

  useModuleBottomActions(
    'other_results',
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
        id: 'upload_award_list',
        label: 'Upload Award List',
        labelUr: 'ایوارڈ لسٹ امپورٹ',
        icon: <UploadCloud size={15} />,
        variant: 'primary',
        onClick: () => setShowUploadAwardModal(true),
      },
      {
        id: 'bulk_export_cards',
        label: 'Bulk Export',
        labelUr: 'بلک ایکسپورٹ',
        icon: <Download size={15} />,
        variant: 'success',
        onClick: () => {
          setBulkExportStyle(activeCardTab === 'second_dmc' ? 'dmc' : 'report_card');
          setBulkOverwriteConfirm(null);
          setShowBulkExportModal(true);
        },
      },
      {
        id: 'add_result',
        label: 'Add Result',
        labelUr: 'نیا نتیجہ',
        icon: <Plus size={15} />,
        variant: 'warning',
        onClick: () => setShowAddModal(true),
      },
    ],
    [activeCardTab, results.length, lang]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-600 to-orange-700 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight truncate">
              {lang === 'ur' ? 'رپورٹ کارڈ' : 'Report Card'}
            </h2>
            <p className="text-[11px] text-white/90 font-semibold">
              1. Report Card • 2. DMC Report Card ({results.length} Records)
            </p>
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Prominent UPLOAD AWARD LIST + Bulk Actions Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-emerald-200 dark:border-emerald-800/60 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="upload-award-list-btn"
            onClick={() => setShowUploadAwardModal(true)}
            className="gps-btn gps-btn-sm bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white border-emerald-700 shadow-sm"
          >
            <UploadCloud size={16} />
            <span>UPLOAD AWARD LIST</span>
          </button>

          <button
            type="button"
            data-testid="report-card-select-all-btn"
            onClick={toggleSelectAllFiltered}
            className="gps-btn gps-btn-sm bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700"
          >
            {allFilteredSelected ? <CheckSquare size={15} className="text-emerald-600" /> : <Square size={15} />}
            <span>{allFilteredSelected ? 'Deselect All' : `Select All (${filteredResults.length})`}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleBulkPreviewOrPrint(selectedResultIds.size > 0 ? 'selected' : 'all')}
            className="gps-btn gps-btn-sm bg-slate-900 text-white border-slate-900"
          >
            <Eye size={14} />
            <span>Preview</span>
          </button>
          <button
            type="button"
            onClick={() => handleBulkPreviewOrPrint('all')}
            className="gps-btn gps-btn-sm bg-slate-700 text-white border-slate-700"
          >
            <Printer size={14} />
            <span>Print All ({filteredResults.length})</span>
          </button>
          <button
            type="button"
            disabled={selectedResultIds.size === 0}
            onClick={() => handleBulkPreviewOrPrint('selected')}
            className="gps-btn gps-btn-sm bg-indigo-600 text-white border-indigo-600 disabled:opacity-50"
          >
            <Printer size={14} />
            <span>Print Selected ({selectedResultIds.size})</span>
          </button>
          <button
            type="button"
            data-testid="report-card-pdf-4up-btn"
            disabled={isBulkExporting}
            onClick={() => {
              const style = activeCardTab === 'second_dmc' ? 'dmc' : 'report_card';
              const scope = selectedResultIds.size > 0 ? 'selected' : 'all';
              void executeBulkReportCardExport('pdf', scope, style, true, false);
            }}
            className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600 disabled:opacity-60"
            title="Export 4 rounded A6 Report Cards per A4 page with cutting guides"
          >
            <FileText size={14} />
            <span>{isBulkExporting ? 'Exporting...' : 'PDF Export (4/A4)'}</span>
          </button>
          <button
            type="button"
            data-testid="report-card-export-all-btn"
            onClick={() => {
              setBulkExportScope('all');
              setBulkExportStyle(activeCardTab === 'second_dmc' ? 'dmc' : 'report_card');
              setBulkOverwriteConfirm(null);
              setShowBulkExportModal(true);
            }}
            className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
          >
            <Download size={14} />
            <span>Export All</span>
          </button>
          <button
            type="button"
            data-testid="report-card-export-selected-btn"
            disabled={selectedResultIds.size === 0}
            onClick={() => {
              setBulkExportScope('selected');
              setBulkExportStyle(activeCardTab === 'second_dmc' ? 'dmc' : 'report_card');
              setBulkOverwriteConfirm(null);
              setShowBulkExportModal(true);
            }}
            className="gps-btn gps-btn-sm bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-500 disabled:opacity-50"
          >
            <Download size={14} />
            <span>Export Selected ({selectedResultIds.size})</span>
          </button>
        </div>
      </div>

      {/* Result Switcher: 1. Report Card | 2. DMC Report Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl">
        <button
          type="button"
          data-testid="result-tab-report-card"
          onClick={() => setActiveCardTab('first_card')}
          className={`gps-btn gps-btn-sm gps-btn-full border-transparent ${
            activeCardTab === 'first_card'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-700'
          }`}
        >
          1. Report Card
        </button>
        <button
          type="button"
          data-testid="result-tab-dmc-report-card"
          onClick={() => setActiveCardTab('second_dmc')}
          className={`gps-btn gps-btn-sm gps-btn-full border-transparent ${
            activeCardTab === 'second_dmc'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-700'
          }`}
        >
          2. DMC Report Card
        </button>
      </div>

      {/* TAB A: SECOND REPORT CARD (DMC - EXACT IMAGE 017.JPG DESIGNER & LIVE EXPORT) */}
      {activeCardTab === 'second_dmc' && (
        <div className="space-y-4">
          {/* Auto-Load Whole Class Into DMC Report Cards + Add Extra Student */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  Auto-Load Whole Class Into Report Cards ({lang === 'ur' ? 'کلاس منتخب کریں — تمام طلبہ خودبخود ایڈ ہوں گے' : 'Tap any Class Color'})
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Adds all enrolled students of the chosen class automatically, or add extra students manually.
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Exam term for DMC class auto-load"
                  value={autoLoadTerm}
                  onChange={(e) =>
                    setAutoLoadTerm(e.target.value as '1st Term' | '2nd Term' | 'Annual')
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="1st Term">1st Semester</option>
                  <option value="2nd Term">2nd Semester</option>
                  <option value="Annual">Annual</option>
                </select>
                <button
                  type="button"
                  data-testid="dmc-add-extra-student-btn"
                  onClick={() => setShowAddModal(true)}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                >
                  <UserPlus size={15} />
                  <span>Add Extra Student</span>
                </button>
              </div>
            </div>

            <div className="gps-class-row">
              {OFFICIAL_SIX_CLASSES.map((cls) => {
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                const classStudentCount = students.filter((s) => s.classId === cls.id).length;
                const isSelected = dmcLoadedClassId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-testid={`dmc-autoload-${cls.id}`}
                    data-preserve-dark-text={isYellow ? 'true' : undefined}
                    onClick={() => handleAutoLoadClassIntoReportCards(cls.id, true)}
                    style={{
                      backgroundColor: cls.hex,
                      color: isYellow ? '#0F172A' : '#FFFFFF',
                      borderColor: isSelected ? '#0F172A' : cls.hex,
                    }}
                    className={`px-2 py-1 min-h-[32px] rounded-lg text-[10px] font-black border flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white' : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span>{cls.shortCode}</span>
                    <span className="text-[9px] opacity-90 font-bold bg-black/15 px-1 rounded">
                      {classStudentCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {dmcLoadedClassId !== 'ALL' && dmcLoadedStudents.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="text-[11px] font-black text-slate-600 dark:text-slate-300">
                  Loaded Class Students ({dmcLoadedStudents.length}) — Tap any student to load into DMC:
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {dmcLoadedStudents.map((st) => {
                    const activeMatch =
                      dmcState.studentName === st.name && dmcState.fatherName === st.fatherName;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          const existingRes = results.find((r) => r.studentId === st.id);
                          if (existingRes) {
                            loadResultIntoSecondDmc(existingRes);
                          } else {
                            const clsMeta = getClassMetaByIdOrName(st.classId);
                            setDmcState((prev) => ({
                              ...prev,
                              studentName: st.name,
                              fatherName: st.fatherName,
                              className: clsMeta.shortCode,
                              rollNo: st.rollNo || st.admissionNo || '1',
                            }));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                          activeMatch
                            ? 'bg-emerald-700 text-white border-emerald-800'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        {st.name} (Adm #{st.admissionNo})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Student Quick Loader & Export Actions */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                Load Student Into DMC (Or Edit Any Field Directly Below):
              </label>
              <select
                onChange={(e) => {
                  const st = students.find((s) => s.id === e.target.value);
                  if (st) {
                    const existingRes = results.find((r) => r.studentId === st.id);
                    if (existingRes) {
                      loadResultIntoSecondDmc(existingRes);
                    } else {
                      const clsMeta = getClassMetaByIdOrName(st.classId);
                      setDmcState((prev) => ({
                        ...prev,
                        studentName: st.name,
                        fatherName: st.fatherName,
                        className: clsMeta.shortCode,
                        rollNo: st.rollNo || st.admissionNo,
                      }));
                    }
                  }
                }}
                defaultValue=""
                className="w-full px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 text-xs font-bold bg-slate-50"
              >
                <option value="" disabled>
                  -- Select Admitted Student to Auto-Fill DMC ({students.length} Active) --
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} S/O {s.fatherName} ({getClassMetaByIdOrName(s.classId).displayName} • Adm #{s.admissionNo})
                  </option>
                ))}
              </select>
            </div>

            <div className="gps-btn-grid w-full sm:w-auto sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={handlePrintSecondDmc}
                className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900 shadow-sm"
              >
                <Eye size={16} />
                <span>Print Preview</span>
              </button>
              <button
                type="button"
                onClick={handleDirectPrintSecondDmc}
                className="gps-btn gps-btn-sm bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700 shadow-sm"
              >
                <Printer size={16} />
                <span>Direct Print</span>
              </button>
              <button
                type="button"
                onClick={handleSaveSecondDmcPdf}
                className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600 shadow-sm"
              >
                <FileText size={16} />
                <span>Save PDF</span>
              </button>
              <button
                type="button"
                onClick={handleSaveSecondDmcDoc}
                className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-500 text-white border-blue-600 shadow-sm"
              >
                <FileSpreadsheet size={16} />
                <span>Save DOC</span>
              </button>
              <button
                type="button"
                onClick={handleSaveSecondDmcJpg}
                className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white border-purple-600 shadow-sm"
              >
                <ImageIcon size={16} />
                <span>Save JPG</span>
              </button>
              <button
                type="button"
                onClick={handleShareSecondDmc}
                className="gps-btn gps-btn-sm bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-400 shadow-sm"
              >
                <Share2 size={16} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* INTERACTIVE DETAILED MARKS CERTIFICATE (DMC) — SINGLE THICK ROUNDED CLASS-COLORED BORDER */}
          <div
            data-preserve-light="true"
            style={{ borderColor: dmcSecondary }}
            className="bg-[#FAF8F2] p-4 sm:p-6 rounded-3xl shadow-xl border-[5px] overflow-x-auto"
          >
            <div className="min-w-[700px] space-y-4 font-serif text-slate-900">
              {/* Top Official Header Banner with Slightly Smaller Class-Colored Reference Logo */}
              <div
                style={{ borderColor: dmcClassColor }}
                className="flex items-center justify-between gap-4 border-b-2 pb-4"
              >
                {/* Main Left Class-Colored Reference Logo PNG */}
                <img
                  src={
                    tintedLogoMap[`${dmcClassColor}_paper`] ||
                    getCachedClassTintedLogoDataUrl(dmcClassColor, dmcSecondary, 'paper') ||
                    OFFICIAL_LOGO_2_PATH
                  }
                  alt="Govt. Primary School Chambai Kohat Logo"
                  className="w-24 h-24 object-contain shrink-0"
                />

                {/* Center Titles */}
                <div className="text-center flex-1 space-y-1 pr-2 sm:pr-6">
                  <h3
                    style={{ color: dmcDarkAccent }}
                    className="text-base sm:text-lg font-black uppercase tracking-tight"
                  >
                    ELEMENTARY &amp; SECONDARY EDUCATION DEPARTMENT KHYBER PAKHTUNKHWA
                  </h3>
                  <div
                    data-preserve-dark-text={isDmcYellow ? 'true' : undefined}
                    style={{ backgroundColor: dmcClassColor, color: dmcOnColorText }}
                    className="inline-block px-5 py-1 rounded-md text-xs font-black uppercase tracking-wider"
                  >
                    GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT
                  </div>
                  <div className="pt-1">
                    <span
                      data-preserve-dark-text={isDmcYellow ? 'true' : undefined}
                      style={{
                        background: `linear-gradient(90deg, ${dmcSecondary}, ${dmcClassColor})`,
                        color: dmcOnColorText,
                      }}
                      className="inline-block px-6 py-1 rounded-full text-sm font-black uppercase shadow-xs"
                    >
                      DETAILED MARKS CERTIFICATE
                    </span>
                  </div>
                </div>
              </div>

              {/* Editable Student Info Fields matching Image 017.jpg */}
              <div className="grid grid-cols-12 gap-3 text-xs sm:text-sm font-bold pt-1">
                <div className="col-span-5 flex items-center gap-1.5">
                  <span className="shrink-0 font-black">Name:</span>
                  <input
                    type="text"
                    value={dmcState.studentName}
                    onChange={(e) => setDmcState({ ...dmcState, studentName: e.target.value })}
                    className="w-full border-b-2 border-slate-800 bg-white/70 px-2 py-0.5 font-black text-slate-950 focus:outline-none"
                  />
                </div>
                <div className="col-span-5 flex items-center gap-1.5">
                  <span className="shrink-0 font-black">Father&apos;s Name:</span>
                  <input
                    type="text"
                    value={dmcState.fatherName}
                    onChange={(e) => setDmcState({ ...dmcState, fatherName: e.target.value })}
                    className="w-full border-b-2 border-slate-800 bg-white/70 px-2 py-0.5 font-black text-slate-950 focus:outline-none"
                  />
                </div>
                <div className="col-span-2 flex items-center gap-1.5">
                  <span className="shrink-0 font-black">Class:</span>
                  <input
                    type="text"
                    value={dmcState.className}
                    onChange={(e) => setDmcState({ ...dmcState, className: e.target.value })}
                    className="w-full border-b-2 border-slate-800 bg-white/70 px-2 py-0.5 font-black text-slate-950 text-center focus:outline-none"
                  />
                </div>

                <div className="col-span-4 flex items-center gap-1.5">
                  <span className="shrink-0 font-black">Session:</span>
                  <input
                    type="text"
                    value={dmcState.session}
                    onChange={(e) => setDmcState({ ...dmcState, session: e.target.value })}
                    className="w-full border-b-2 border-slate-800 bg-white/70 px-2 py-0.5 font-black text-slate-950 focus:outline-none"
                  />
                </div>
                <div className="col-span-5 flex items-center justify-center gap-2">
                  {['1st Term', '2nd Term', 'Annual Exam'].map((termOpt) => {
                    const isActive = dmcState.termLabel === termOpt;
                    return (
                      <button
                        key={termOpt}
                        type="button"
                        onClick={() => setDmcState({ ...dmcState, termLabel: termOpt })}
                        data-preserve-dark-text={isActive && isDmcYellow ? 'true' : undefined}
                        style={
                          isActive
                            ? {
                                backgroundColor: dmcClassColor,
                                color: dmcOnColorText,
                                borderColor: dmcSecondary,
                              }
                            : undefined
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                          isActive ? '' : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {termOpt}
                      </button>
                    );
                  })}
                </div>
                <div className="col-span-3 flex items-center gap-1.5">
                  <span className="shrink-0 font-black">Roll No.</span>
                  <input
                    type="text"
                    value={dmcState.rollNo}
                    onChange={(e) => setDmcState({ ...dmcState, rollNo: e.target.value })}
                    className="w-full border-2 border-slate-900 rounded-md bg-white px-2 py-0.5 font-black text-center text-slate-950 focus:outline-none"
                  />
                </div>
              </div>

              {/* 9-Subject Marks Table — Class Colored */}
              <table
                style={{ borderColor: dmcSecondary }}
                className="w-full border-collapse border-2 text-xs sm:text-sm bg-white"
              >
                <thead>
                  <tr
                    data-preserve-dark-text={isDmcYellow ? 'true' : undefined}
                    style={{ backgroundColor: dmcClassColor, color: dmcOnColorText }}
                    className="font-black"
                  >
                    <th style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-2 text-center w-14">S.No</th>
                    <th style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-3 text-left">SUBJECTS</th>
                    <th style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-2 text-center w-28">
                      TOTAL MARKS
                    </th>
                    <th style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-2 text-center w-32">
                      MARKS OBTAINED
                    </th>
                    <th style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-3 text-left">IN WORDS</th>
                  </tr>
                </thead>
                <tbody>
                  {dmcState.subjects.map((sub, idx) => (
                    <tr
                      key={idx}
                      style={{ backgroundColor: idx % 2 === 1 ? `${dmcClassColor}0D` : '#FFFFFF' }}
                    >
                      <td className="border border-slate-800 py-1.5 px-2 text-center font-black">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="border border-slate-800 py-1 px-2">
                        <input
                          type="text"
                          value={sub.subject}
                          onChange={(e) => {
                            const next = [...dmcState.subjects];
                            next[idx] = { ...next[idx], subject: e.target.value };
                            setDmcState({ ...dmcState, subjects: next });
                          }}
                          style={{ color: dmcDarkAccent }}
                          className="w-full font-black bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="border border-slate-800 py-1 px-2 text-center">
                        <input
                          type="number"
                          value={sub.total}
                          onChange={(e) => {
                            const next = [...dmcState.subjects];
                            next[idx] = { ...next[idx], total: Number(e.target.value) || 0 };
                            setDmcState({ ...dmcState, subjects: next });
                          }}
                          className="w-20 text-center font-black text-slate-900 bg-slate-50 rounded border border-slate-300 py-0.5"
                        />
                      </td>
                      <td className="border border-slate-800 py-1 px-2 text-center">
                        <input
                          type="number"
                          value={sub.obtained}
                          onChange={(e) => {
                            const next = [...dmcState.subjects];
                            next[idx] = { ...next[idx], obtained: Number(e.target.value) || 0 };
                            setDmcState({ ...dmcState, subjects: next });
                          }}
                          style={{
                            color: dmcDarkAccent,
                            backgroundColor: `${dmcClassColor}14`,
                            borderColor: `${dmcClassColor}66`,
                          }}
                          className="w-20 text-center font-black rounded border py-0.5"
                        />
                      </td>
                      <td className="border border-slate-800 py-1.5 px-3 font-bold text-slate-700">
                        {numberToWordsEn(sub.obtained)}
                      </td>
                    </tr>
                  ))}
                  {/* Total Row */}
                  <tr
                    style={{ backgroundColor: `${dmcClassColor}22`, color: '#0F172A' }}
                    className="font-black"
                  >
                    <td colSpan={2} style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-3 text-center">
                      TOTAL
                    </td>
                    <td style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-2 text-center">
                      {dmcGrandTotal}
                    </td>
                    <td style={{ borderColor: dmcSecondary, color: dmcDarkAccent }} className="border-2 py-2 px-2 text-center">
                      {dmcGrandObtained}
                    </td>
                    <td style={{ borderColor: dmcSecondary }} className="border-2 py-2 px-3">
                      {numberToWordsEn(dmcGrandObtained)} (
                      {dmcGrandTotal > 0
                        ? ((dmcGrandObtained / dmcGrandTotal) * 100).toFixed(1)
                        : '0'}
                      %)
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Remarks & Signatures matching Image 017.jpg */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2 text-sm font-black">
                  <span>Remarks :</span>
                  <input
                    type="text"
                    value={dmcState.remarksText}
                    onChange={(e) => setDmcState({ ...dmcState, remarksText: e.target.value })}
                    className="flex-1 border-b-2 border-slate-900 bg-white/70 px-2 py-0.5 font-black text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex items-end justify-between pt-8 text-sm font-black text-slate-900 gap-4">
                  <SignatureStampLongPressZone
                    docKey="dmc_controller_exam"
                    label="Controller of Exam Stamp & Sign"
                    className="text-center pt-4"
                  >
                    <div className="border-b-2 border-slate-900 w-52 pb-1 text-slate-800">
                      Muhammad Irfan (PST)
                    </div>
                    <div className="mt-1">Controller of Exam Signature</div>
                  </SignatureStampLongPressZone>
                  <SignatureStampLongPressZone
                    docKey="dmc_head_teacher"
                    label="Head Teacher Stamp & Sign (DMC)"
                    className="text-center pt-4"
                  >
                    <div className="border-b-2 border-slate-900 w-52 pb-1 text-slate-800">
                      Zar Khan Afridi (PSHT)
                    </div>
                    <div className="mt-1">Head Teacher Signature</div>
                  </SignatureStampLongPressZone>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB B: FIRST REPORT CARD & SAVED RESULTS LIST */}
      {activeCardTab === 'first_card' && (
        <div className="space-y-3">
          {/* Quick Class Auto-Load Bar + Add Extra Student */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-black text-slate-900 dark:text-white">
                  Auto-Load Whole Class Into Report Cards ({lang === 'ur' ? 'کلاس منتخب کریں — تمام طلبہ خودبخود ایڈ ہوں گے' : 'Tap any Class Color'})
                </div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Adds all enrolled students of the chosen class automatically, or add extra students manually.
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Exam term for class auto-load"
                  value={autoLoadTerm}
                  onChange={(e) =>
                    setAutoLoadTerm(e.target.value as '1st Term' | '2nd Term' | 'Annual')
                  }
                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="1st Term">1st Semester</option>
                  <option value="2nd Term">2nd Semester</option>
                  <option value="Annual">Annual</option>
                </select>
                <button
                  type="button"
                  data-testid="report-card-add-extra-student-btn"
                  onClick={() => setShowAddModal(true)}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                >
                  <UserPlus size={15} />
                  <span>Add Extra Student</span>
                </button>
              </div>
            </div>

            <div className="gps-class-row">
              {OFFICIAL_SIX_CLASSES.map((cls) => {
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                const classStudentCount = students.filter((s) => s.classId === cls.id).length;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-testid={`report-card-autoload-${cls.id}`}
                    data-preserve-dark-text={isYellow ? 'true' : undefined}
                    onClick={() => handleAutoLoadClassIntoReportCards(cls.id)}
                    style={{
                      backgroundColor: cls.hex,
                      color: isYellow ? '#0F172A' : '#FFFFFF',
                      borderColor: classFilter === cls.id ? '#0F172A' : cls.hex,
                    }}
                    className={`px-2 py-1 min-h-[32px] rounded-lg text-[10px] font-black border flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      classFilter === cls.id ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white' : 'opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span>{cls.shortCode}</span>
                    <span className="text-[9px] opacity-90 font-bold bg-black/15 px-1 rounded">
                      {classStudentCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Headmaster Stamp & Sign Pad (5-Second Long Press for all Printed/Exported Report Cards) */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-emerald-200 dark:border-emerald-800/50 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-black text-emerald-900 dark:text-emerald-300">
                Headmaster Stamp &amp; Signature (Report Cards Print / PDF / JPG)
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Press &amp; hold 5 seconds on the signature box to add Stamp, hold 5s again to add Signature. Drag or pinch to resize.
              </div>
            </div>
            <SignatureStampLongPressZone
              docKey="first_report_card_headmaster"
              label="Headmaster Stamp & Sign (Report Card)"
              className="min-w-[230px] pt-8 pb-2 px-4 rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/40 text-center"
            >
              <div className="border-t-2 border-slate-800 pt-1 text-xs font-black text-slate-900">
                Headmaster Stamp &amp; Sign
              </div>
            </SignatureStampLongPressZone>
          </div>

          {/* Class Filter */}
          <div className="gps-class-row">
            <button
              onClick={() => setClassFilter('ALL')}
              className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                classFilter === 'ALL'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              All ({results.length})
            </button>
            {OFFICIAL_SIX_CLASSES.map((cls) => {
              const isYellow = cls.hex.toUpperCase() === '#FFC000';
              return (
                <button
                  key={cls.id}
                  onClick={() => setClassFilter(cls.id)}
                  data-preserve-dark-text={classFilter === cls.id && isYellow ? 'true' : undefined}
                  style={
                    classFilter === cls.id
                      ? {
                          backgroundColor: cls.hex,
                          color: isYellow ? '#0F172A' : '#FFFFFF',
                          borderColor: cls.hex,
                        }
                      : undefined
                  }
                  className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-black border cursor-pointer shrink-0 ${
                    classFilter === cls.id
                      ? 'shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cls.shortCode}
                </button>
              );
            })}
          </div>

          {/* Results Cards */}
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3'
                : 'space-y-3'
            }
          >
            {filteredResults.map((res) => {
              const clsMeta = getClassMetaByIdOrName(res.classId);
              const clsColor = getClassHexColor(res.classId);
              const clsSecondary = clsMeta.secondaryHex || clsColor;
              const isClsYellow = clsColor.toUpperCase() === '#FFC000';
              const onClsText = isClsYellow ? '#0F172A' : '#FFFFFF';
              const clsDarkAccent = isClsYellow ? '#92400E' : clsSecondary;
              const badgeBg = isClsYellow ? '#0F172A' : '#FBBF24';
              const badgeText = isClsYellow ? '#FFC000' : '#0F172A';
              return (
                <div
                  key={res.id}
                  data-preserve-light="true"
                  style={{ borderColor: clsColor }}
                  className="bg-white rounded-3xl p-4 border-2 shadow-xs space-y-3"
                >
                  {/* Official First Result Card Top Header — Matches Class Color */}
                  <div
                    data-preserve-dark-text={isClsYellow ? 'true' : undefined}
                    style={{
                      background: `linear-gradient(135deg, ${clsSecondary}, ${clsColor})`,
                      color: onClsText,
                    }}
                    className="rounded-2xl p-4 text-center space-y-2 shadow-xs"
                  >
                    <div className="flex justify-center">
                      <img
                        src={
                          tintedLogoMap[`${clsColor}_banner`] ||
                          getCachedClassTintedLogoDataUrl(clsColor, clsSecondary, 'banner') ||
                          OFFICIAL_LOGO_2_PATH
                        }
                        alt="Govt. Primary School Chambai Kohat Logo"
                        className="w-20 h-20 object-contain shrink-0"
                      />
                    </div>
                    <div className="text-sm sm:text-base font-black tracking-wide uppercase">
                      GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT
                    </div>
                    <div
                      style={{
                        color: isClsYellow ? '#1E293B' : 'rgba(255,255,255,0.92)',
                      }}
                      className="text-[11px] font-bold"
                    >
                      Elementary &amp; Secondary Education Department, Khyber Pakhtunkhwa • EMIS: 16454
                    </div>
                    <div
                      style={{ backgroundColor: badgeBg, color: badgeText }}
                      className="w-full font-black text-xs sm:text-sm py-2 px-4 rounded-xl flex items-center justify-center text-center tracking-wider uppercase shadow-xs"
                    >
                      <span className="w-full text-center">
                        OFFICIAL RESULT REPORT CARD ({res.academicYear || '2025-26'})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        aria-label={`Select report card for ${res.studentName}`}
                        checked={selectedResultIds.has(res.id)}
                        onChange={() => toggleSelectResult(res.id)}
                        style={{ accentColor: clsColor }}
                        className="w-4 h-4 cursor-pointer shrink-0"
                      />
                      <div
                        data-preserve-dark-text={isClsYellow ? 'true' : undefined}
                        className="w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-black shrink-0"
                        style={{ backgroundColor: clsColor, color: onClsText }}
                      >
                        <Award size={18} />
                        <span className="text-[9px]">{res.grade}</span>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            data-preserve-dark-text={isClsYellow ? 'true' : undefined}
                            className="text-[10px] font-black px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: clsColor, color: onClsText }}
                          >
                            {clsMeta.displayName}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            Roll #{res.rollNo} • {res.examTerm} ({res.academicYear || '2025-26'})
                          </span>
                        </div>
                        <h3 className="text-base font-black text-slate-900 mt-0.5">
                          {res.studentName}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            S/O {res.fatherName}
                          </span>
                        </h3>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        StorageService.deleteResult(res.id);
                        refresh();
                      }}
                      className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                      aria-label="Delete Result"
                      title="Delete Result"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {/* Subject Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(res.subjects || []).map((sub, i) => (
                      <div
                        key={i}
                        style={{
                          backgroundColor: `${clsColor}0D`,
                          borderColor: `${clsColor}44`,
                        }}
                        className="p-2 rounded-xl border flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-slate-700 truncate">{sub.subject}</span>
                        <span style={{ color: clsDarkAccent }} className="font-black">
                          {sub.obtained}/{sub.total}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Totals + First & Second Report Card Actions */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-black text-slate-800">
                      Total: <span style={{ color: clsDarkAccent }}>{res.obtainedMarks}</span> /{' '}
                      {res.totalMarks} ({res.percentage}%) • Pos #{res.positionInClass}
                    </div>

                    <div className="gps-btn-grid w-full sm:w-auto sm:flex sm:flex-wrap sm:items-center">
                      <button
                        onClick={() => handlePrintFirstReportCard(res)}
                        className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
                      >
                        <Eye size={16} />
                        <span>Print Preview</span>
                      </button>

                      <button
                        onClick={() => handleDirectPrintFirstReportCard(res)}
                        className="gps-btn gps-btn-sm bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700"
                      >
                        <Printer size={16} />
                        <span>Direct Print</span>
                      </button>

                      <button
                        onClick={() => handleSaveFirstReportCardPdf(res)}
                        className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
                      >
                        <Download size={16} />
                        <span>Save PDF</span>
                      </button>

                      <button
                        onClick={() => handleSaveFirstReportCardDoc(res)}
                        className="gps-btn gps-btn-sm bg-blue-600 hover:bg-blue-500 text-white border-blue-600"
                      >
                        <FileSpreadsheet size={16} />
                        <span>Save DOC</span>
                      </button>

                      <button
                        onClick={() => handleSaveFirstReportCardJpg(res)}
                        className="gps-btn gps-btn-sm bg-purple-600 hover:bg-purple-500 text-white border-purple-600"
                      >
                        <ImageIcon size={16} />
                        <span>Save JPG</span>
                      </button>

                      <button
                        onClick={() => loadResultIntoSecondDmc(res)}
                        className="gps-btn gps-btn-sm bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-500"
                      >
                        <Award size={16} />
                        <span>Open 2nd DMC Card</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* JPG Preview Modal */}
      {jpgPreviewDataUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]">
            <div className="bg-slate-900 text-white px-4 py-3 gps-module-header">
              <div className="min-w-0">
                <h4 className="text-sm font-black truncate">{jpgPreviewTitle}</h4>
                <p className="text-[10px] text-emerald-300 font-semibold">
                  Saved inside GPS Chambai/Certificates/PDF Result
                </p>
              </div>
              <button
                onClick={() => {
                  setJpgPreviewDataUrl(null);
                  setSelectedResult(null);
                }}
                className="gps-btn-icon bg-white/10 hover:bg-white/20 text-white border-white/15"
                aria-label="Close Preview"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto bg-slate-100 flex-1 flex items-center justify-center">
              <img
                src={jpgPreviewDataUrl}
                alt="Report Card JPG"
                className="max-w-full h-auto rounded-xl shadow-lg border border-slate-300"
              />
            </div>

            <div className="p-3 bg-white border-t border-slate-200 gps-module-header">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 size={15} />
                <span>High-Res Report Card Ready</span>
              </div>
              <div className="gps-btn-toolbar">
                <button
                  onClick={() => {
                    const pdfBlob = generatePdfBlobFromImageDataUrl(jpgPreviewDataUrl, false);
                    saveFileToGpsChambaiFolder(
                      `${jpgPreviewTitle.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
                      pdfBlob,
                      'application/pdf',
                      { folderSubPath: 'Certificates/PDF Result' }
                    );
                  }}
                  className="gps-btn gps-btn-sm bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
                >
                  <FileText size={16} />
                  <span>Download PDF</span>
                </button>
                <button
                  onClick={() => {
                    saveFileToGpsChambaiFolder(
                      `${jpgPreviewTitle.replace(/[^a-zA-Z0-9]/g, '_')}.jpg`,
                      jpgPreviewDataUrl,
                      'image/jpeg',
                      { folderSubPath: 'Certificates/PDF Result' }
                    );
                  }}
                  className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
                >
                  <Download size={16} />
                  <span>Download JPG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Result Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateResult}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">Add Student Exam Result</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
                aria-label="Close"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Select Student
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({getClassMetaByIdOrName(s.classId).displayName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Exam Term
              </label>
              <select
                value={examTerm}
                onChange={(e) => setExamTerm(e.target.value as ExamResult['examTerm'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                <option value="1st Term">1st Semester / Term</option>
                <option value="2nd Term">2nd Semester / Term</option>
                <option value="Annual">Annual Examination</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black text-slate-700">
                Subject Marks (Obtained out of 100)
              </div>
              {subjectMarks.map((sm, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 flex-1">{sm.subject}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={sm.obtained}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSubjectMarks((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, obtained: val } : item))
                      );
                    }}
                    className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-black text-center"
                  />
                </div>
              ))}
            </div>

            <div className="gps-btn-row pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="gps-btn bg-amber-600 hover:bg-amber-500 text-white border-amber-600"
              >
                Save Result
              </button>
            </div>
          </form>
        </div>
      )}

      {/* UPLOAD AWARD LIST Modal */}
      {showUploadAwardModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Upload Award List into Report Cards
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                  Strictly matches enrolled students of the chosen class by studentId — never mixes classes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadAwardModal(false)}
                className="gps-btn-icon bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Close Upload Award List Modal"
              >
                <X size={16} />
              </button>
            </div>

            {awardSnapshots.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-black uppercase text-slate-600 dark:text-slate-300">
                  Saved Award List Snapshots ({awardSnapshots.length}):
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {awardSnapshots.map((snap) => {
                    const isPicked = selectedSnapshotId === snap.id;
                    return (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => {
                          setSelectedSnapshotId(snap.id);
                          setImportClassId(snap.classId);
                          setImportSession(snap.session);
                          if (/2nd/i.test(snap.semester)) setImportSemester('2nd Semester');
                          else if (/annual/i.test(snap.semester)) setImportSemester('Annual');
                          else setImportSemester('1st Semester');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-2xl border-2 flex items-center justify-between gap-2 transition-colors ${
                          isPicked
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-600 text-emerald-950 dark:text-emerald-100'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-black">
                            {snap.className} · {snap.semester} ({snap.session})
                          </div>
                          <div className="text-[10px] font-semibold opacity-80">
                            {snap.rows.length} Students · Date: {DateFormatter.format(snap.date)}
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black">
                          Select
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Class
                </label>
                <select
                  value={importClassId}
                  onChange={(e) => {
                    setSelectedSnapshotId('');
                    setImportClassId(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  {OFFICIAL_SIX_CLASSES.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.displayName} ({students.filter((s) => s.classId === cls.id).length})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Examination
                </label>
                <select
                  value={importSemester}
                  onChange={(e) =>
                    setImportSemester(e.target.value as '1st Semester' | '2nd Semester' | 'Annual')
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                >
                  <option value="1st Semester">1st Semester</option>
                  <option value="2nd Semester">2nd Semester</option>
                  <option value="Annual">Annual</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Session
                </label>
                <input
                  type="text"
                  value={importSession}
                  onChange={(e) => setImportSession(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-black text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 text-xs font-bold text-slate-700 dark:text-slate-200">
              Active students in {getClassMetaByIdOrName(importClassId).displayName}:{' '}
              <span className="font-black text-emerald-700 dark:text-emerald-300">
                {students.filter((s) => getClassMetaByIdOrName(s.classId).id === importClassId).length}
              </span>{' '}
              · All enrolled students will receive an updated Report Card &amp; DMC automatically.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowUploadAwardModal(false)}
                className="gps-btn gps-btn-sm bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-upload-award-list-btn"
                onClick={handleConfirmUploadAwardList}
                className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600"
              >
                <UploadCloud size={15} />
                <span>Generate Whole Class Report Cards</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Report Card Export Modal (PDF, JPG+ZIP, Multi-Sheet Excel, Multi-Page Word) */}
      {showBulkExportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Bulk Export Report Cards
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Target: Downloads/{getReportCardTargetFolder(getTargetBulkResults(bulkExportScope))}/
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBulkOverwriteConfirm(null);
                  setShowBulkExportModal(false);
                }}
                className="gps-btn-icon bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                aria-label="Close Bulk Export Modal"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase text-slate-500">Card Template</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBulkExportStyle('report_card')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border ${
                      bulkExportStyle === 'report_card'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Report Card
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkExportStyle('dmc')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border ${
                      bulkExportStyle === 'dmc'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    2nd DMC Card
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] font-black uppercase text-slate-500">Students Scope</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBulkExportScope('all')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border ${
                      bulkExportScope === 'all'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    All ({filteredResults.length})
                  </button>
                  <button
                    type="button"
                    disabled={selectedResultIds.size === 0}
                    onClick={() => setBulkExportScope('selected')}
                    className={`py-2 px-2 rounded-xl text-xs font-black border disabled:opacity-50 ${
                      bulkExportScope === 'selected'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Selected ({selectedResultIds.size})
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase text-slate-600 dark:text-slate-300">
                Select Export Format
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'pdf' as const, label: 'PDF', sub: '4 A6 / A4 Page', color: 'bg-rose-600 text-white' },
                  { id: 'jpg' as const, label: 'JPG + ZIP', sub: 'Per-Student', color: 'bg-purple-600 text-white' },
                  { id: 'xlsx' as const, label: 'EXCEL', sub: 'Multi-Sheet', color: 'bg-emerald-600 text-white' },
                  { id: 'docx' as const, label: 'WORD', sub: 'Multi-Page', color: 'bg-blue-600 text-white' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`bulk-rc-format-${opt.id}`}
                    onClick={() => {
                      setBulkOverwriteConfirm(null);
                      setBulkExportFormat(opt.id);
                    }}
                    className={`p-2.5 rounded-2xl border-2 text-left transition-all ${
                      bulkExportFormat === opt.id
                        ? `${opt.color} border-slate-900 dark:border-white shadow-sm`
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-black">{opt.label}</div>
                    <div className="text-[10px] opacity-90 font-semibold">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {bulkOverwriteConfirm && (
              <div className="bg-amber-50 dark:bg-amber-950/50 border-2 border-amber-400 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                  File already exists: {bulkOverwriteConfirm.fileName}
                </div>
                <div className="text-[11px] text-amber-800 dark:text-amber-300">
                  Folder: {bulkOverwriteConfirm.folderPath}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBulkExporting}
                    onClick={() =>
                      void executeBulkReportCardExport(bulkExportFormat, bulkExportScope, bulkExportStyle, true, false)
                    }
                    className="gps-btn gps-btn-sm bg-amber-600 text-white border-amber-600"
                  >
                    Overwrite Existing
                  </button>
                  <button
                    type="button"
                    disabled={isBulkExporting}
                    onClick={() =>
                      void executeBulkReportCardExport(bulkExportFormat, bulkExportScope, bulkExportStyle, true, true)
                    }
                    className="gps-btn gps-btn-sm bg-emerald-600 text-white border-emerald-600"
                  >
                    Save Timestamped Copy
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleBulkPreviewOrPrint(bulkExportScope)}
                className="gps-btn gps-btn-sm bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white border-slate-300 dark:border-slate-700"
              >
                <Eye size={14} />
                <span>Preview</span>
              </button>
              <button
                type="button"
                disabled={isBulkExporting}
                data-testid="confirm-bulk-rc-export-btn"
                onClick={() =>
                  void executeBulkReportCardExport(bulkExportFormat, bulkExportScope, bulkExportStyle, false, false)
                }
                className="gps-btn gps-btn-sm bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 disabled:opacity-60"
              >
                <Download size={14} />
                <span>
                  {isBulkExporting
                    ? 'Exporting...'
                    : `Export ${bulkExportFormat.toUpperCase()} (${getTargetBulkResults(bulkExportScope).length} Students)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
