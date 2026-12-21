import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Search,
  Printer,
  Edit3,
  Trash2,
  Award,
  Download,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Eye,
  UserPlus,
  X,
  CheckSquare,
  Square,
  AlertTriangle,
} from 'lucide-react';
import { Student, CertificateIssueRecord } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  OFFICIAL_SIX_CLASSES,
  getClassMetaByIdOrName,
  getClassHexColor,
} from '../../../utils/classColors';
import {
  printHtmlDocument,
  executeIframePrint,
  buildOfficialPrintHtml,
  exportAndSaveRealPdf,
  exportAndSaveWordDoc,
  exportVisualHtmlPagesToPdf,
} from '../../../services/printAndFileService';
import {
  OfficeA4TablePayload,
  OfficeDocxPageInput,
  exportA4TableBundle,
  exportMultiPageDocx,
} from '../../../services/officeExportService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { SignatureStampLongPressZone } from '../../common/SignatureStampLongPressZone';
import { StickerVaultService } from '../../../services/stickerVaultService';
import { DateFormatter } from '../../../utils/dateFormatter';
import { formatDateOfBirthInWordsEn } from '../../../services/studentAcademicService';
import { FormattedDateInput } from '../../common/FormattedDateInput';

interface SubmoduleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
}

interface ExtendedSlcFields {
  fileNo: string;
  admissionNo: string;
  studentName: string;
  fatherName: string;
  residentOf: string;
  dobDigits: string[];
  dobInWords: string;
  classAdmitted: string;
  attendanceFrom: string;
  attendanceTo: string;
  studyingInClass: string;
  promotedToClass: string;
  characterConduct: string;
  dateOfWithdrawal: string;
  preparedBy: string;
  issueDate: string;
  headTeacherName: string;
  certificateType: 'Original' | 'Duplicate';
  classStatus: 'Promoted' | 'Fail' | 'Migration' | 'Death';
}

function dateIsoTo8Digits(isoDate: string): string[] {
  const parts = (isoDate || '2018-03-15').split('-');
  if (parts.length === 3) {
    const [yyyy, mm, dd] = parts;
    const str = `${dd.padStart(2, '0')}${mm.padStart(2, '0')}${yyyy.padStart(4, '0')}`;
    return str.split('').slice(0, 8);
  }
  return ['1', '5', '0', '3', '2', '0', '1', '8'];
}

function dateIsoToWords(isoDate: string): string {
  const words = formatDateOfBirthInWordsEn(isoDate || '2018-03-15');
  const formatted = DateFormatter.format(isoDate || '2018-03-15');
  if (words && words !== '—') return `${formatted} (${words})`;
  return formatted;
}

function inferAcademicSession(isoDate: string): string {
  const yr = parseInt((isoDate || DateFormatter.todayIso()).slice(0, 4), 10);
  if (!Number.isNaN(yr)) return `${yr}-${yr + 1}`;
  return '2026-2027';
}

export const CertificateIssueSubmodule: React.FC<SubmoduleProps> = ({ onBack, lang }) => {
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [activeStudents, setActiveStudents] = useState<Student[]>([]);
  const [certificates, setCertificates] = useState<CertificateIssueRecord[]>([]);
  const [viewMode] = useViewMode('certificate_issue', 'list');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [activeSubView, setActiveSubView] = useState<'designer' | 'history'>('designer');

  // Batch Certificate Issue Queue State
  const [studentSearch, setStudentSearch] = useState('');
  const [loadedClassId, setLoadedClassId] = useState<string>('');
  const [batchStudents, setBatchStudents] = useState<Student[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchSession, setBatchSession] = useState<string>(() =>
    inferAcademicSession(DateFormatter.todayIso())
  );
  const [batchCertPrefix, setBatchCertPrefix] = useState<string>('SLC-');
  const [batchRemarks, setBatchRemarks] = useState<string>('Promoted & Left School');
  const [showAddExtraModal, setShowAddExtraModal] = useState(false);
  const [extraModalSearch, setExtraModalSearch] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [lastIssuedBatch, setLastIssuedBatch] = useState<CertificateIssueRecord[]>([]);

  // Register Filter State
  const [registerSearch, setRegisterSearch] = useState('');
  const [registerClassFilter, setRegisterClassFilter] = useState<string>('ALL');
  const [registerSessionFilter, setRegisterSessionFilter] = useState<string>('ALL');

  // Single Designer State
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [editingCert, setEditingCert] = useState<CertificateIssueRecord | null>(null);
  const [deletingCert, setDeletingCert] = useState<CertificateIssueRecord | null>(null);

  const [slc, setSlc] = useState<ExtendedSlcFields>({
    fileNo: 'GPS-16454/2026/01',
    admissionNo: '101',
    studentName: 'Muhammad Bilal',
    fatherName: 'Abdul Karim',
    residentOf: 'Chambai Kohat',
    dobDigits: ['1', '5', '0', '3', '2', '0', '1', '6'],
    dobInWords: '15-Mar-2016 (Fifteenth March Two Thousand Sixteen)',
    classAdmitted: 'KG / Kachi (ECE)',
    attendanceFrom: '2021-04-01',
    attendanceTo: DateFormatter.todayIso(),
    studyingInClass: 'Class 5',
    promotedToClass: '6th (Passed Primary)',
    characterConduct: 'Good & Satisfactory',
    dateOfWithdrawal: DateFormatter.todayIso(),
    preparedBy: 'Muhammad Irfan (SPST)',
    issueDate: DateFormatter.todayIso(),
    headTeacherName: 'Zar Khan Afridi (PSHT)',
    certificateType: 'Original',
    classStatus: 'Promoted',
  });

  const showToast = (msg: string) => {
    setErrorNotice(null);
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 5000);
  };

  const showError = (msg: string) => {
    setErrorNotice(msg);
    setTimeout(() => setErrorNotice(null), 5000);
  };

  const loadStudentIntoSlc = (st: Student, customCertNo?: string) => {
    setSelectedStudentId(st.id);
    const clsMeta = getClassMetaByIdOrName(st.classId);
    const digits = dateIsoTo8Digits(st.dob || '2016-03-15');
    const origClass =
      st.originalClassName || st.classHistory?.[0]?.className || 'KG / Kachi (ECE)';
    setSlc((prev) => ({
      ...prev,
      fileNo: customCertNo || prev.fileNo,
      admissionNo: st.admissionNo || '101',
      studentName: st.name,
      fatherName: st.fatherName,
      residentOf: st.permanentAddress || st.address || 'Chambai Kohat',
      dobDigits: digits,
      dobInWords: dateIsoToWords(st.dob || '2016-03-15'),
      classAdmitted: origClass,
      attendanceFrom: st.originalAdmissionDate || st.admissionDate || '2022-04-01',
      attendanceTo: prev.attendanceTo || DateFormatter.todayIso(),
      studyingInClass: clsMeta.displayName,
      promotedToClass:
        clsMeta.id === 'c-5' ? 'Class 6 (Middle)' : 'Next Higher Class',
    }));
  };

  const refresh = () => {
    const everyStudent = StorageService.getAllStudentsIncludingArchived();
    const active = StorageService.getActiveStudents();
    const certs = StorageService.getCertificates();
    setAllStudents(everyStudent);
    setActiveStudents(active);
    setCertificates(certs);

    setBatchStudents((prev) =>
      prev.filter((b) => active.some((a) => a.id === b.id))
    );
    setSelectedIds((prev) =>
      prev.filter((id) => active.some((a) => a.id === id))
    );

    if (active.length > 0 && !selectedStudentId) {
      loadStudentIntoSlc(active[0]);
    }
  };

  useEffect(() => {
    refresh();
    window.addEventListener('gps-students-updated', refresh);
    window.addEventListener('gps-certificates-updated', refresh);
    return () => {
      window.removeEventListener('gps-students-updated', refresh);
      window.removeEventListener('gps-certificates-updated', refresh);
    };
  }, []);

  // Tap any colored class card -> auto-loads all active enrolled students of that class
  const handleSelectClassColorCard = (classId: string) => {
    const clsMeta = getClassMetaByIdOrName(classId);
    const matching = activeStudents.filter(
      (s) => getClassMetaByIdOrName(s.classId).id === clsMeta.id
    );
    setLoadedClassId(clsMeta.id);
    setBatchStudents(matching);
    setSelectedIds(matching.map((s) => s.id));
    if (matching.length > 0) {
      loadStudentIntoSlc(matching[0]);
      showToast(
        `Loaded ${matching.length} active student(s) of ${clsMeta.displayName} into Certificate Queue.`
      );
    } else {
      showError(`No active students found in ${clsMeta.displayName}.`);
    }
  };

  // Live search matches across all active students
  const searchResults = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return [];
    return activeStudents
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          (s.admissionNo || '').toLowerCase().includes(q) ||
          getClassMetaByIdOrName(s.classId).displayName.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [activeStudents, studentSearch]);

  const handleAddStudentToBatch = (st: Student) => {
    setBatchStudents((prev) => {
      if (prev.some((x) => x.id === st.id)) return prev;
      return [...prev, st];
    });
    setSelectedIds((prev) => (prev.includes(st.id) ? prev : [...prev, st.id]));
    loadStudentIntoSlc(st);
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allBatchSelected =
    batchStudents.length > 0 && selectedIds.length === batchStudents.length;

  const toggleSelectAllBatch = () => {
    if (allBatchSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(batchStudents.map((s) => s.id));
    }
  };

  const handleRemoveSelectedFromBatch = () => {
    if (selectedIds.length === 0) return;
    const remSet = new Set(selectedIds);
    setBatchStudents((prev) => prev.filter((s) => !remSet.has(s.id)));
    setSelectedIds([]);
    showToast(`Removed ${remSet.size} student(s) from the preparation queue.`);
  };

  const buildFieldsForStudent = (st: Student, certNoOverride?: string): ExtendedSlcFields => {
    const clsMeta = getClassMetaByIdOrName(st.classId);
    const origClass =
      st.originalClassName || st.classHistory?.[0]?.className || 'KG / Kachi (ECE)';
    return {
      ...slc,
      fileNo: certNoOverride || slc.fileNo,
      admissionNo: st.admissionNo || '101',
      studentName: st.name,
      fatherName: st.fatherName,
      residentOf: st.permanentAddress || st.address || 'Chambai Kohat',
      dobDigits: dateIsoTo8Digits(st.dob || '2016-03-15'),
      dobInWords: dateIsoToWords(st.dob || '2016-03-15'),
      classAdmitted: origClass,
      attendanceFrom: st.originalAdmissionDate || st.admissionDate || '2022-04-01',
      attendanceTo: slc.attendanceTo || slc.issueDate,
      studyingInClass: clsMeta.displayName,
      promotedToClass:
        clsMeta.id === 'c-5' ? 'Class 6 (Middle)' : slc.promotedToClass || 'Next Higher Class',
    };
  };

  const buildImage015CertificateHtml = (fields: ExtendedSlcFields) => {
    const boxesHtml = fields.dobDigits
      .map(
        (d) =>
          `<span style="display:inline-block;width:24px;height:26px;line-height:24px;border:2px solid #14532d;text-align:center;font-weight:900;font-size:13px;margin-right:3px;background:#f0fdf4;color:#064e3b;">${
            d || '&nbsp;'
          }</span>`
      )
      .join('');

    return `
      <div data-standalone-doc="true" style="border:6px solid #15803d;padding:6px;background:#ffffff;max-width:780px;margin:0 auto;font-family:'Times New Roman','Jameel Noori Nastaleeq',Georgia,serif;color:#064e3b;page-break-after:always;">
        <div style="border:2px solid #14532d;padding:18px 22px;position:relative;">
          <div style="background:linear-gradient(180deg,#166534 0%,#14532d 100%);color:#ffffff;border-radius:10px;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;border:2px solid #052e16;">
            <img src="/assets/aistudio/20260903_200547_79893d25.png" alt="KPESED" style="width:68px;height:68px;border-radius:50%;object-fit:contain;display:block;flex-shrink:0;" />
            <div style="text-align:center;flex:1;padding:0 10px;">
              <div style="font-size:24px;font-weight:900;letter-spacing:0.4px;text-shadow:0 1px 2px rgba(0,0,0,0.4);">
                Govt Primary School Chambai Kohat
              </div>
              <div style="font-size:18px;font-weight:900;color:#fef08a;margin-top:2px;">
                EMIS Code. 16454
              </div>
              <div style="font-size:16px;font-weight:800;color:#dcfce7;margin-top:2px;">
                Circle . ( Jerma )
              </div>
            </div>
            <div style="width:68px;flex-shrink:0;"></div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;font-size:15px;font-weight:800;color:#14532d;">
            <div>
              Certificate / File No. <span style="display:inline-block;min-width:140px;border-bottom:2px solid #15803d;padding:0 6px;color:#0f172a;">${fields.fileNo}</span>
            </div>
            <div>
              Admission No. <span style="display:inline-block;min-width:140px;border-bottom:2px solid #15803d;padding:0 6px;color:#0f172a;">${fields.admissionNo}</span>
            </div>
          </div>

          <div style="text-align:center;margin:16px 0 20px;">
            <span style="display:inline-block;background:#14532d;color:#ffffff;font-size:19px;font-weight:900;padding:7px 28px;border-radius:10px;border:2px solid #052e16;letter-spacing:0.5px;">
              School Leaving Certificate (${fields.certificateType})
            </span>
          </div>

          <div style="font-size:15px;line-height:2.35;color:#14532d;font-weight:700;">
            <div>
              Certified that :
              <span style="display:inline-block;min-width:520px;border-bottom:2px solid #15803d;padding:0 10px;font-weight:900;color:#0f172a;">
                ${fields.studentName}
              </span>
            </div>

            <div>
              Son / Daughter of :
              <span style="display:inline-block;min-width:250px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${fields.fatherName}
              </span>
              &nbsp;&nbsp;Resident of
              <span style="display:inline-block;min-width:210px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${fields.residentOf}
              </span>
            </div>

            <div style="margin-top:4px;">
              Date of birth (in figures) &nbsp;&nbsp; ${boxesHtml}
            </div>

            <div>
              In words
              <span style="display:inline-block;min-width:560px;border-bottom:2px solid #15803d;padding:0 10px;font-weight:900;color:#0f172a;">
                ${fields.dobInWords}
              </span>
            </div>

            <div>
              Class in which admitted
              <span style="display:inline-block;min-width:110px;border-bottom:2px solid #15803d;padding:0 6px;font-weight:900;color:#0f172a;">
                ${fields.classAdmitted}
              </span>
              &nbsp;Period of attendance from
              <span style="display:inline-block;min-width:115px;border-bottom:2px solid #15803d;padding:0 6px;font-weight:900;color:#0f172a;">
                ${DateFormatter.format(fields.attendanceFrom, fields.attendanceFrom)}
              </span>
              &nbsp;To
              <span style="display:inline-block;min-width:115px;border-bottom:2px solid #15803d;padding:0 6px;font-weight:900;color:#0f172a;">
                ${DateFormatter.format(fields.attendanceTo, fields.attendanceTo)}
              </span>
            </div>

            <div>
              Now He / She is studying in class
              <span style="display:inline-block;min-width:150px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${fields.studyingInClass}
              </span>
              &nbsp;promoted to class
              <span style="display:inline-block;min-width:170px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${fields.promotedToClass}
              </span>
            </div>

            <div>
              During His / Her stay in this school His / Her Character &amp; Conduct remained
              <span style="display:inline-block;min-width:165px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${fields.characterConduct}
              </span>
            </div>

            <div>
              Date of withdrawal
              <span style="display:inline-block;min-width:240px;border-bottom:2px solid #15803d;padding:0 8px;font-weight:900;color:#0f172a;">
                ${DateFormatter.format(fields.dateOfWithdrawal, fields.dateOfWithdrawal)}
              </span>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:42px;padding-top:12px;font-size:15px;font-weight:900;color:#14532d;">
            <div style="text-align:center;">
              <div style="border-bottom:2px solid #15803d;min-width:180px;padding-bottom:4px;color:#0f172a;">
                ${fields.preparedBy}
              </div>
              <div style="margin-top:4px;">Prepared by</div>
            </div>

            <div style="text-align:center;">
              <div style="border-bottom:2px solid #15803d;min-width:140px;padding-bottom:4px;color:#0f172a;">
                ${DateFormatter.format(fields.issueDate, fields.issueDate)}
              </div>
              <div style="margin-top:4px;">Date</div>
            </div>

            <div style="text-align:center;position:relative;overflow:visible;">
              ${StickerVaultService.renderPlacedOverlaysHtml('slc_head_teacher')}
              <div style="border-bottom:2px solid #15803d;min-width:200px;padding-bottom:4px;color:#0f172a;">
                ${fields.headTeacherName}
              </div>
              <div style="margin-top:4px;">Head Teacher</div>
            </div>
          </div>
        </div>
      </div>
    `;
  };

  // Batch ISSUE CERTIFICATE Action (non-destructive archival -> status = 'CertificateIssued')
  const handleIssueBatchCertificates = () => {
    const selectedStudents = batchStudents.filter((s) => selectedIds.includes(s.id));
    if (selectedStudents.length === 0) {
      // Fallback: if queue empty but a single student is loaded in Designer
      const single = activeStudents.find((s) => s.id === selectedStudentId);
      if (!single) {
        showError('Select at least one student (via Class Card or Search) to issue a certificate.');
        return;
      }
      const created = StorageService.issueCertificatesBatch({
        students: [single],
        certificateType: slc.certificateType,
        classStatus: slc.classStatus,
        withdrawalDate: slc.dateOfWithdrawal,
        issueDate: slc.issueDate,
        session: batchSession || inferAcademicSession(slc.issueDate),
        remarks: batchRemarks || `Promoted to ${slc.promotedToClass} | Conduct: ${slc.characterConduct}`,
        certificateNumberPrefix: batchCertPrefix || 'SLC-',
      });
      setLastIssuedBatch(created);
      refresh();
      showToast(
        `Issued Certificate ${created[0]?.certificateNumber || ''} for ${single.name}. Status updated to CertificateIssued (attendance & marks preserved).`
      );
      return;
    }

    const created = StorageService.issueCertificatesBatch({
      students: selectedStudents,
      certificateType: slc.certificateType,
      classStatus: slc.classStatus,
      withdrawalDate: slc.dateOfWithdrawal,
      issueDate: slc.issueDate,
      session: batchSession || inferAcademicSession(slc.issueDate),
      remarks: batchRemarks || `Issued (${slc.classStatus}) | Conduct: ${slc.characterConduct}`,
      certificateNumberPrefix: batchCertPrefix || 'SLC-',
    });
    setLastIssuedBatch(created);
    setBatchStudents([]);
    setSelectedIds([]);
    refresh();
    showToast(
      `Issued ${created.length} School Leaving Certificate(s) successfully! Students moved cleanly to CertificateIssued while preserving all attendance & exam records.`
    );
  };

  const handleSaveSingleEditedCertificate = () => {
    if (!editingCert) {
      handleIssueBatchCertificates();
      return;
    }
    const st = allStudents.find((s) => s.id === editingCert.studentId);
    const clsMeta = getClassMetaByIdOrName(st?.classId || slc.studyingInClass || editingCert.classId);

    const updated: CertificateIssueRecord = {
      ...editingCert,
      studentName: slc.studentName,
      fatherName: slc.fatherName,
      admissionNo: slc.admissionNo,
      classId: clsMeta.id,
      className: slc.studyingInClass || clsMeta.displayName,
      certificateType: slc.certificateType,
      classStatus: slc.classStatus,
      withdrawalDate: slc.dateOfWithdrawal,
      issueDate: slc.issueDate,
      session: batchSession || editingCert.session || inferAcademicSession(slc.issueDate),
      remarks: `Promoted to: ${slc.promotedToClass} | Conduct: ${slc.characterConduct} | File No: ${slc.fileNo}`,
    };
    StorageService.updateCertificate(updated);
    refresh();
    setEditingCert(null);
    showToast(`Updated Certificate record for ${updated.studentName}.`);
  };

  const handlePreviewBatch = () => {
    const selectedStudents = batchStudents.filter((s) => selectedIds.includes(s.id));
    if (selectedStudents.length > 0) {
      const htmlPages = selectedStudents
        .map((st, idx) =>
          buildImage015CertificateHtml(
            buildFieldsForStudent(st, `${batchCertPrefix || 'SLC-'}PREVIEW-${idx + 1}`)
          )
        )
        .join('');
      printHtmlDocument(
        `School_Leaving_Certificates_Batch_${selectedStudents.length}`,
        htmlPages,
        'portrait',
        false,
        'GPS Chambai Kohat/Certificates/Issued'
      );
      return;
    }
    printHtmlDocument(
      `School_Leaving_Certificate_${slc.studentName}`,
      buildImage015CertificateHtml(slc),
      'portrait',
      false,
      'GPS Chambai Kohat/Certificates/Issued'
    );
  };

  const handleDirectPrintSlc = () => {
    const selectedStudents = batchStudents.filter((s) => selectedIds.includes(s.id));
    const body =
      selectedStudents.length > 0
        ? selectedStudents
            .map((st, idx) =>
              buildImage015CertificateHtml(
                buildFieldsForStudent(st, `${batchCertPrefix || 'SLC-'}PRINT-${idx + 1}`)
              )
            )
            .join('')
        : buildImage015CertificateHtml(slc);
    const fullHtml = buildOfficialPrintHtml(
      `School_Leaving_Certificate_${slc.studentName}`,
      body,
      'portrait',
      false
    );
    executeIframePrint(fullHtml, `SLC_${slc.studentName}`);
  };

  const handleSavePdfSlc = () => {
    const res = exportAndSaveRealPdf(
      `SLC_${slc.studentName}_${slc.admissionNo}`,
      buildImage015CertificateHtml(slc),
      {
        includeHeader: false,
        folderSubPath: 'Certificates/Issued',
        moduleSource: 'Certificate Issue Module',
      }
    );
    showToast(`Saved PDF (${res.filename}) to ${res.folderPath}`);
  };

  const handleExportWordSlc = () => {
    const res = exportAndSaveWordDoc(
      `SLC_${slc.studentName}_${slc.admissionNo}`,
      buildImage015CertificateHtml(slc),
      {
        includeHeader: false,
        folderSubPath: 'Certificates/Issued',
        moduleSource: 'Certificate Issue Module',
      }
    );
    showToast(`Saved Word DOC (${res.filename}) to ${res.folderPath}`);
  };

  // Batch PDF / DOCX export of newly issued certificates (or active batch queue)
  const handleExportBatchCertificates = async (format: 'pdf' | 'docx') => {
    const recordsToExport =
      lastIssuedBatch.length > 0
        ? lastIssuedBatch
        : certificates.slice(0, Math.max(1, batchStudents.length));
    if (recordsToExport.length === 0) {
      showError('No issued certificates available to export yet.');
      return;
    }
    setIsExporting(true);
    try {
      const todayStamp = DateFormatter.todayFormatted().replace(/[^A-Za-z0-9-]/g, '-');
      if (format === 'pdf') {
        const htmlPages = recordsToExport.map((cert) => {
          const st = allStudents.find((s) => s.id === cert.studentId);
          const fields: ExtendedSlcFields = {
            ...slc,
            fileNo: cert.certificateNumber || slc.fileNo,
            admissionNo: cert.admissionNo,
            studentName: cert.studentName,
            fatherName: cert.fatherName,
            residentOf: st?.permanentAddress || st?.address || 'Chambai Kohat',
            dobDigits: dateIsoTo8Digits(cert.dob || st?.dob || '2016-03-15'),
            dobInWords: dateIsoToWords(cert.dob || st?.dob || '2016-03-15'),
            classAdmitted: cert.originalAdmissionClass || st?.originalClassName || 'KG / Kachi (ECE)',
            attendanceFrom: cert.originalAdmissionDate || cert.admissionDate || '2022-04-01',
            attendanceTo: cert.withdrawalDate || cert.issueDate,
            studyingInClass: cert.className,
            certificateType: cert.certificateType,
            classStatus: cert.classStatus,
            dateOfWithdrawal: cert.withdrawalDate,
            issueDate: cert.issueDate,
          };
          return buildImage015CertificateHtml(fields);
        });
        const res = await exportVisualHtmlPagesToPdf(
          `School Leaving Certificates (${recordsToExport.length})`,
          htmlPages,
          {
            orientation: 'portrait',
            includeHeader: false,
            customFileName: `Issued_Certificates_Batch_${todayStamp}.pdf`,
            subFolder: 'GPS Chambai Kohat/Certificates/Issued',
            moduleName: 'Certificate Issue Batch PDF',
            overwrite: true,
          }
        );
        showToast(`Saved ${recordsToExport.length} certificate(s) PDF (${res.filename}) to ${res.folderPath}`);
      } else {
        const pages: OfficeDocxPageInput[] = recordsToExport.map((cert) => {
          const st = allStudents.find((s) => s.id === cert.studentId);
          return {
            title: `SCHOOL LEAVING CERTIFICATE (${cert.certificateType.toUpperCase()})`,
            subtitle: `Certificate No: ${cert.certificateNumber || cert.id}  |  Session: ${cert.session || batchSession}`,
            metaPairs: [
              { label: 'Student Name', value: cert.studentName },
              { label: "Father's Name", value: cert.fatherName },
              { label: 'Admission No', value: cert.admissionNo },
              { label: 'Date of Birth', value: DateFormatter.format(cert.dob || st?.dob || '', '—') },
              {
                label: 'Original Admission Class',
                value: cert.originalAdmissionClass || st?.originalClassName || 'KG / Kachi (ECE)',
              },
              { label: 'Last Enrolled Class', value: cert.className },
              {
                label: 'Original Admission Date',
                value: DateFormatter.format(cert.originalAdmissionDate || cert.admissionDate || '', '—'),
              },
              {
                label: 'Certificate Issue Date',
                value: DateFormatter.format(cert.issueDate, '—'),
              },
            ],
            columns: [
              { key: 'field', header: 'Certificate Particular', align: 'left', widthChars: 28 },
              { key: 'value', header: 'Official Detail', align: 'left', widthChars: 38 },
            ],
            rows: [
              { cells: ['Certificate Status', `${cert.classStatus} (${cert.certificateType})`] },
              { cells: ['Date of Withdrawal', DateFormatter.format(cert.withdrawalDate, '—')] },
              { cells: ['Residential Address', st?.permanentAddress || st?.address || 'Chambai Kohat'] },
              { cells: ['Remarks', cert.remarks || 'Good & Satisfactory'] },
            ],
            footerLeft: `Prepared By: ${slc.preparedBy}`,
            footerRight: `Head Teacher: ${slc.headTeacherName}`,
          };
        });
        const res = await exportMultiPageDocx({
          pages,
          orientation: 'portrait',
          fileNameBase: `Issued_Certificates_Batch_${todayStamp}`,
          subFolder: 'GPS Chambai Kohat/Certificates/Issued',
          moduleName: 'Certificate Issue Batch DOCX',
          overwrite: true,
        });
        showToast(`Saved multi-page Word DOCX (${res.filename}) to ${res.folderPath}`);
      }
    } catch (err) {
      console.error('Certificate batch export error:', err);
      showError('Could not complete certificate export. Please retry.');
    } finally {
      setIsExporting(false);
    }
  };

  // Register filtering & session options
  const availableSessions = useMemo(() => {
    const set = new Set<string>(['2025-2026', '2026-2027']);
    certificates.forEach((c) => {
      if (c.session) set.add(c.session);
      else if (c.issueDate) set.add(inferAcademicSession(c.issueDate));
    });
    return Array.from(set).sort();
  }, [certificates]);

  const filteredCertificates = useMemo(() => {
    const q = registerSearch.trim().toLowerCase();
    return certificates.filter((c) => {
      const clsId = getClassMetaByIdOrName(c.classId || c.className).id;
      if (registerClassFilter !== 'ALL' && clsId !== registerClassFilter) return false;
      const recSess = c.session || inferAcademicSession(c.issueDate);
      if (registerSessionFilter !== 'ALL' && recSess !== registerSessionFilter) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.fatherName.toLowerCase().includes(q) ||
        (c.admissionNo || '').toLowerCase().includes(q) ||
        (c.certificateNumber || '').toLowerCase().includes(q) ||
        (c.className || '').toLowerCase().includes(q)
      );
    });
  }, [certificates, registerSearch, registerClassFilter, registerSessionFilter]);

  const resolveCertOriginalFields = (cert: CertificateIssueRecord) => {
    const st = allStudents.find((s) => s.id === cert.studentId);
    const origClass =
      cert.originalAdmissionClass ||
      st?.originalClassName ||
      st?.classHistory?.[0]?.className ||
      cert.className;
    const origDate =
      cert.originalAdmissionDate ||
      st?.originalAdmissionDate ||
      cert.admissionDate ||
      st?.admissionDate ||
      '';
    const sessionStr = cert.session || inferAcademicSession(cert.issueDate);
    return {
      origClass,
      origDateFormatted: origDate ? DateFormatter.format(origDate) : '—',
      issueDateFormatted: DateFormatter.format(cert.issueDate),
      certNo: cert.certificateNumber || cert.id.slice(0, 12).toUpperCase(),
      sessionStr,
    };
  };

  const buildRegisterPayload = (): OfficeA4TablePayload => {
    const todayStamp = DateFormatter.todayFormatted();
    return {
      title: 'Certificate Issued Register (SLC)',
      subtitle: `GPS Chambai Kohat (EMIS 16454) · Generated: ${todayStamp}`,
      metaLines: [
        `Class Filter: ${
          registerClassFilter === 'ALL'
            ? 'All Classes'
            : getClassMetaByIdOrName(registerClassFilter).displayName
        }`,
        `Session: ${registerSessionFilter}`,
        `Total Issued: ${filteredCertificates.length}`,
      ],
      orientation: 'landscape',
      fileNameBase: `Certificate_Issued_Register_${todayStamp.replace(/[^A-Za-z0-9-]/g, '-')}`,
      subFolder: 'GPS Chambai Kohat/Certificates/Issued',
      moduleName: 'Certificate Issued Register',
      columns: [
        { key: 'sr', header: '#', align: 'center', widthChars: 5 },
        { key: 'certNo', header: 'Certificate No', align: 'center', widthChars: 14 },
        { key: 'name', header: 'Student Name', align: 'left', widthChars: 20 },
        { key: 'father', header: "Father's Name", align: 'left', widthChars: 20 },
        { key: 'adm', header: 'Adm No', align: 'center', widthChars: 10 },
        { key: 'origCls', header: 'Original Adm Class', align: 'center', widthChars: 17 },
        { key: 'lastCls', header: 'Last Enrolled Class', align: 'center', widthChars: 17 },
        { key: 'origDate', header: 'Original Adm Date', align: 'center', widthChars: 14 },
        { key: 'issueDate', header: 'Issue Date', align: 'center', widthChars: 14 },
        { key: 'session', header: 'Session', align: 'center', widthChars: 12 },
        { key: 'type', header: 'Type', align: 'center', widthChars: 11 },
      ],
      rows: filteredCertificates.map((cert, idx) => {
        const meta = resolveCertOriginalFields(cert);
        const clsHex = getClassHexColor(cert.classId || cert.className);
        return {
          cells: [
            idx + 1,
            meta.certNo,
            cert.studentName,
            cert.fatherName,
            cert.admissionNo,
            meta.origClass,
            cert.className,
            meta.origDateFormatted,
            meta.issueDateFormatted,
            meta.sessionStr,
            `${cert.certificateType} (${cert.classStatus})`,
          ],
          cellStyles: {
            6: {
              bgHex: clsHex,
              textHex: clsHex.toUpperCase() === '#FFC000' ? '#0F172A' : '#FFFFFF',
              bold: true,
            },
          },
        };
      }),
      footerNote: `Total Records: ${filteredCertificates.length} · Printed on ${todayStamp}`,
    };
  };

  const handleExportRegister = async (format: 'pdf' | 'xlsx' | 'docx') => {
    if (filteredCertificates.length === 0) {
      showError('No certificate records match the current filters.');
      return;
    }
    setIsExporting(true);
    try {
      const payload = buildRegisterPayload();
      const res = await exportA4TableBundle(format, payload);
      showToast(`Exported ${format.toUpperCase()} (${res.filename}) to ${res.folderPath}`);
    } catch (err) {
      console.error('Register export error:', err);
      showError(`Failed to export ${format.toUpperCase()} register.`);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintRegister = () => {
    const payload = buildRegisterPayload();
    const rowsHtml = payload.rows
      .map(
        (r) =>
          `<tr>${r.cells
            .map((cell) => `<td>${String(cell ?? '')}</td>`)
            .join('')}</tr>`
      )
      .join('');
    const html = `
      <table>
        <thead>
          <tr>${payload.columns.map((c) => `<th>${c.header}</th>`).join('')}</tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    printHtmlDocument(
      'Official Certificate Issued Register — GPS Chambai Kohat',
      html,
      'landscape',
      true,
      'GPS Chambai Kohat/Certificates/Issued'
    );
  };

  const extraAvailableStudents = useMemo(() => {
    const inQueue = new Set(batchStudents.map((b) => b.id));
    const q = extraModalSearch.trim().toLowerCase();
    return activeStudents.filter((s) => {
      if (inQueue.has(s.id)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        (s.admissionNo || '').toLowerCase().includes(q) ||
        getClassMetaByIdOrName(s.classId).displayName.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, batchStudents, extraModalSearch]);

  useModuleBottomActions(
    'other_certificate',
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
        id: 'slc_preview',
        label: 'Preview',
        labelUr: 'پریویو',
        icon: <Eye size={15} />,
        variant: 'warning',
        onClick: handlePreviewBatch,
      },
      {
        id: 'slc_print',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'primary',
        onClick: handleDirectPrintSlc,
      },
      {
        id: 'slc_pdf',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'danger',
        onClick: handleSavePdfSlc,
      },
      {
        id: 'slc_doc',
        label: 'Save DOC',
        labelUr: 'ورڈ',
        icon: <FileSpreadsheet size={15} />,
        variant: 'info',
        onClick: handleExportWordSlc,
        overflowOnly: true,
      },
    ],
    [slc.studentName, slc.admissionNo, lang, batchStudents, selectedIds]
  );

  return (
    <div className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-green-800 to-emerald-900 text-white rounded-3xl p-4 shadow-lg gps-module-header">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-black tracking-tight truncate">
              {lang === 'ur'
                ? 'سکول چھوڑنے کا سرٹیفکیٹ (SLC)'
                : 'School Leaving Certificate Issue & Register'}
            </h2>
            <p className="text-[11px] text-white/85 font-semibold">
              Class Auto-Load, Batch Issue &amp; Certificate Register ({certificates.length} Issued · {activeStudents.length} Active)
            </p>
          </div>
          {lastIssuedBatch.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportBatchCertificates('pdf')}
                className="px-3 py-1.5 rounded-xl bg-white text-emerald-900 text-xs font-black flex items-center gap-1.5 whitespace-nowrap shadow-xs hover:bg-emerald-50 cursor-pointer"
              >
                <Download size={14} />
                <span>Issued PDF ({lastIssuedBatch.length})</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportBatchCertificates('docx')}
                className="px-3 py-1.5 rounded-xl bg-amber-300 text-slate-900 text-xs font-black flex items-center gap-1.5 whitespace-nowrap shadow-xs hover:bg-amber-200 cursor-pointer"
              >
                <FileText size={14} />
                <span>Issued Word (.docx)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="bg-rose-50 border border-rose-200 text-rose-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <AlertTriangle size={16} className="text-rose-600 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="gps-btn-row bg-slate-200 p-1.5 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveSubView('designer')}
          className={`gps-btn gps-btn-sm border-transparent whitespace-nowrap ${
            activeSubView === 'designer'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'bg-transparent text-slate-700 hover:bg-white/60'
          }`}
        >
          1. Issue Certificate &amp; Designer
        </button>
        <button
          type="button"
          onClick={() => setActiveSubView('history')}
          className={`gps-btn gps-btn-sm border-transparent whitespace-nowrap ${
            activeSubView === 'history'
              ? 'bg-emerald-800 text-white shadow-xs'
              : 'bg-transparent text-slate-700 hover:bg-white/60'
          }`}
        >
          2. Certificate Issued Register ({certificates.length})
        </button>
      </div>

      {activeSubView === 'designer' && (
        <div className="space-y-4">
          {/* Colored Class Cards + Search Bar for Auto-Loading Students */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">
                  Step 1 · Select Class (Auto-Load Whole Class) or Search Any Student
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  Tap a class color card to load all active students, or add extra students manually without changing their class.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExtraModalSearch('');
                  setShowAddExtraModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus size={14} />
                <span>Add Extra Student</span>
              </button>
            </div>

            {/* 6 Official Colored Class Buttons — Single Line Compact */}
            <div className="gps-class-row">
              {OFFICIAL_SIX_CLASSES.map((cls) => {
                const count = activeStudents.filter(
                  (s) => getClassMetaByIdOrName(s.classId).id === cls.id
                ).length;
                const isActiveCard = loadedClassId === cls.id;
                const isYellow = cls.hex.toUpperCase() === '#FFC000';
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-preserve-dark-text={isYellow ? 'true' : undefined}
                    onClick={() => handleSelectClassColorCard(cls.id)}
                    style={{
                      backgroundColor: cls.hex,
                      color: isYellow ? '#0F172A' : '#FFFFFF',
                    }}
                    className={`rounded-lg px-2 py-1 min-h-[32px] flex items-center justify-center gap-1 transition-transform active:scale-95 cursor-pointer shadow-xs shrink-0 whitespace-nowrap ${
                      isActiveCard ? 'ring-2 ring-slate-900' : 'hover:brightness-105'
                    }`}
                  >
                    <span className="text-[10px] font-black">{cls.shortCode}</span>
                    <span className="text-[9px] font-bold opacity-95 tabular-nums bg-black/15 px-1 rounded">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Student Search Bar */}
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student by Name, Father's Name, Admission No, or Class..."
                className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {studentSearch && (
                <button
                  type="button"
                  onClick={() => setStudentSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {searchResults.length > 0 && (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                {searchResults.map((st) => {
                  const cls = getClassMetaByIdOrName(st.classId);
                  const alreadyIn = batchStudents.some((b) => b.id === st.id);
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          {st.name} <span className="font-semibold text-slate-500">S/O {st.fatherName}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          Adm #{st.admissionNo} · {cls.displayName} · Roll #{st.rollNo || '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            loadStudentIntoSlc(st);
                            setStudentSearch('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                        >
                          Preview SLC
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleAddStudentToBatch(st);
                            setStudentSearch('');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-black cursor-pointer whitespace-nowrap"
                        >
                          {alreadyIn ? 'Queued' : '+ Add to Issue'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Batch Queue Table */}
            {batchStudents.length > 0 && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-3 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleSelectAllBatch}
                      className="flex items-center gap-1.5 text-xs font-black text-slate-800 cursor-pointer whitespace-nowrap"
                    >
                      {allBatchSelected ? (
                        <CheckSquare size={16} className="text-emerald-700" />
                      ) : (
                        <Square size={16} className="text-slate-400" />
                      )}
                      <span>
                        Select All ({selectedIds.length}/{batchStudents.length})
                      </span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePreviewBatch}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-black flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Eye size={13} />
                      <span>Preview Selected</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.length === 0}
                      onClick={handleRemoveSelectedFromBatch}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-black flex items-center gap-1 whitespace-nowrap disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Remove Selected</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-black sticky top-0">
                      <tr>
                        <th className="p-2 w-9 text-center">Sel</th>
                        <th className="p-2">Adm #</th>
                        <th className="p-2">Student Name</th>
                        <th className="p-2">Father's Name</th>
                        <th className="p-2">Class</th>
                        <th className="p-2">Orig. Adm Date</th>
                        <th className="p-2 text-right">Preview</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {batchStudents.map((st) => {
                        const checked = selectedIds.includes(st.id);
                        const clsMeta = getClassMetaByIdOrName(st.classId);
                        return (
                          <tr
                            key={st.id}
                            className={checked ? 'bg-emerald-50/40' : 'bg-white'}
                          >
                            <td className="p-2 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelectId(st.id)}
                                aria-label={`Select ${st.name}`}
                                className="w-4 h-4 accent-emerald-700 cursor-pointer"
                              />
                            </td>
                            <td className="p-2 font-black tabular-nums text-slate-900">
                              {st.admissionNo}
                            </td>
                            <td className="p-2 font-black text-slate-900">{st.name}</td>
                            <td className="p-2 font-semibold text-slate-600">{st.fatherName}</td>
                            <td className="p-2 font-bold" style={{ color: clsMeta.hex }}>
                              {clsMeta.shortCode}
                            </td>
                            <td className="p-2 font-semibold text-slate-600 tabular-nums">
                              {DateFormatter.format(st.originalAdmissionDate || st.admissionDate)}
                            </td>
                            <td className="p-2 text-right">
                              <button
                                type="button"
                                onClick={() => loadStudentIntoSlc(st)}
                                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                              >
                                Load
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Batch Certificate Details + ISSUE CERTIFICATE CTA */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Certificate Type
                </label>
                <select
                  value={slc.certificateType}
                  onChange={(e) =>
                    setSlc({ ...slc, certificateType: e.target.value as 'Original' | 'Duplicate' })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="Original">Original</option>
                  <option value="Duplicate">Duplicate</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Class Status
                </label>
                <select
                  value={slc.classStatus}
                  onChange={(e) =>
                    setSlc({
                      ...slc,
                      classStatus: e.target.value as 'Promoted' | 'Fail' | 'Migration' | 'Death',
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                >
                  <option value="Promoted">Promoted</option>
                  <option value="Migration">Migration</option>
                  <option value="Fail">Fail</option>
                  <option value="Death">Death</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Session
                </label>
                <input
                  type="text"
                  value={batchSession}
                  onChange={(e) => setBatchSession(e.target.value)}
                  placeholder="2026-2027"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Cert No Prefix
                </label>
                <input
                  type="text"
                  value={batchCertPrefix}
                  onChange={(e) => setBatchCertPrefix(e.target.value)}
                  placeholder="SLC-"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Issue Date
                </label>
                <FormattedDateInput
                  value={slc.issueDate}
                  onChange={(val) => setSlc({ ...slc, issueDate: val })}
                  aria-label="Certificate Issue Date"
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                type="text"
                value={batchRemarks}
                onChange={(e) => setBatchRemarks(e.target.value)}
                placeholder="Official remarks (e.g., Passed Primary / Left on Parent Request)..."
                className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-slate-50"
              />
              <button
                type="button"
                onClick={editingCert ? handleSaveSingleEditedCertificate : handleIssueBatchCertificates}
                className="px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-2 shadow-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Award size={16} />
                <span>
                  {editingCert
                    ? `UPDATE CERTIFICATE (${editingCert.studentName})`
                    : selectedIds.length > 0
                    ? `ISSUE CERTIFICATE (${selectedIds.length})`
                    : 'ISSUE CERTIFICATE'}
                </span>
              </button>
            </div>
          </div>

          {/* Student Auto-Fill Bar for Single Interactive Designer */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                Active Designer Preview Student (Edit Any Certificate Line Below):
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => {
                  const st = activeStudents.find((s) => s.id === e.target.value);
                  if (st) loadStudentIntoSlc(st);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50"
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} S/O {s.fatherName} (Adm #{s.admissionNo} · {getClassMetaByIdOrName(s.classId).shortCode})
                  </option>
                ))}
              </select>
            </div>

            {editingCert && (
              <button
                type="button"
                onClick={() => setEditingCert(null)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* EXACT INTERACTIVE IMAGE 015.JPG SCHOOL LEAVING CERTIFICATE */}
          <div className="bg-white p-2 sm:p-4 rounded-2xl shadow-xl border-4 border-emerald-700 overflow-x-auto">
            <div className="border-2 border-emerald-900 p-3 sm:p-6 min-w-[660px] space-y-4 font-serif text-emerald-950">
              <div className="bg-gradient-to-b from-emerald-800 to-emerald-950 text-white rounded-xl p-3.5 border-2 border-emerald-950 flex items-center justify-between gap-4 shadow-md">
                <img
                  src="/assets/aistudio/20260903_200547_79893d25.png"
                  alt="KPESED"
                  className="w-16 h-16 rounded-full object-contain shrink-0"
                />
                <div className="text-center flex-1">
                  <h3 className="text-xl sm:text-2xl font-black tracking-wide text-white drop-shadow-xs">
                    Govt Primary School Chambai Kohat
                  </h3>
                  <p className="text-base sm:text-lg font-black text-amber-300 leading-tight mt-0.5">
                    EMIS Code. 16454
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-emerald-100 leading-tight">
                    Circle . ( Jerma )
                  </p>
                </div>
                <div className="w-16 shrink-0" aria-hidden="true" />
              </div>

              <div className="flex items-center justify-between gap-4 pt-1 text-sm font-black text-emerald-900">
                <div className="flex items-center gap-2">
                  <span>File No.</span>
                  <input
                    type="text"
                    value={slc.fileNo}
                    onChange={(e) => setSlc({ ...slc, fileNo: e.target.value })}
                    className="border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/40 focus:outline-none w-44"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span>Admission No.</span>
                  <input
                    type="text"
                    value={slc.admissionNo}
                    onChange={(e) => setSlc({ ...slc, admissionNo: e.target.value })}
                    className="border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/40 focus:outline-none w-40"
                  />
                </div>
              </div>

              <div className="text-center py-1">
                <span className="inline-block bg-emerald-900 text-white text-base sm:text-lg font-black px-7 py-1.5 rounded-xl border-2 border-emerald-950 shadow-sm">
                  School Leaving Certificate ({slc.certificateType})
                </span>
              </div>

              <div className="space-y-3 text-sm font-bold text-emerald-900">
                <div className="flex items-center gap-2">
                  <span className="shrink-0">Certified that :</span>
                  <input
                    type="text"
                    value={slc.studentName}
                    onChange={(e) => setSlc({ ...slc, studentName: e.target.value })}
                    className="flex-1 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">Son / Daughter of :</span>
                  <input
                    type="text"
                    value={slc.fatherName}
                    onChange={(e) => setSlc({ ...slc, fatherName: e.target.value })}
                    className="flex-1 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                  <span className="shrink-0">Resident of</span>
                  <input
                    type="text"
                    value={slc.residentOf}
                    onChange={(e) => setSlc({ ...slc, residentOf: e.target.value })}
                    className="w-52 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="shrink-0">Date of birth (in figures)</span>
                  <div className="flex items-center gap-1">
                    {slc.dobDigits.map((digit, i) => (
                      <input
                        key={i}
                        type="text"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => {
                          const next = [...slc.dobDigits];
                          next[i] = e.target.value;
                          setSlc({ ...slc, dobDigits: next });
                        }}
                        className="w-7 h-8 border-2 border-emerald-800 bg-emerald-50/50 text-center font-black text-slate-900 rounded-xs focus:outline-none"
                      />
                    ))}
                  </div>
                  <span className="text-[10px] text-emerald-700 font-sans">(DD-MM-YYYY)</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">In words</span>
                  <input
                    type="text"
                    value={slc.dobInWords}
                    onChange={(e) => setSlc({ ...slc, dobInWords: e.target.value })}
                    className="flex-1 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">Class in which admitted</span>
                  <input
                    type="text"
                    value={slc.classAdmitted}
                    onChange={(e) => setSlc({ ...slc, classAdmitted: e.target.value })}
                    className="w-32 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                  <span className="shrink-0">Period of attendance from</span>
                  <FormattedDateInput
                    value={slc.attendanceFrom}
                    onChange={(val) => setSlc({ ...slc, attendanceFrom: val })}
                    aria-label="Attendance From"
                    className="w-36 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30"
                  />
                  <span className="shrink-0">To</span>
                  <FormattedDateInput
                    value={slc.attendanceTo}
                    onChange={(val) => setSlc({ ...slc, attendanceTo: val })}
                    aria-label="Attendance To"
                    className="w-36 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">Now He / She is studying in class</span>
                  <input
                    type="text"
                    value={slc.studyingInClass}
                    onChange={(e) => setSlc({ ...slc, studyingInClass: e.target.value })}
                    className="w-36 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                  <span className="shrink-0">promoted to class</span>
                  <input
                    type="text"
                    value={slc.promotedToClass}
                    onChange={(e) => setSlc({ ...slc, promotedToClass: e.target.value })}
                    className="flex-1 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">
                    During His / Her stay in this school His / Her Character &amp; Conduct remained
                  </span>
                  <input
                    type="text"
                    value={slc.characterConduct}
                    onChange={(e) => setSlc({ ...slc, characterConduct: e.target.value })}
                    className="flex-1 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="shrink-0">Date of withdrawal</span>
                  <FormattedDateInput
                    value={slc.dateOfWithdrawal}
                    onChange={(val) => setSlc({ ...slc, dateOfWithdrawal: val })}
                    aria-label="Date of withdrawal"
                    className="w-44 border-b-2 border-emerald-700 px-2 py-0.5 font-black text-slate-900 bg-emerald-50/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-6 pt-8 items-end text-center text-sm font-black text-emerald-950">
                <div>
                  <input
                    type="text"
                    value={slc.preparedBy}
                    onChange={(e) => setSlc({ ...slc, preparedBy: e.target.value })}
                    className="w-full border-b-2 border-emerald-800 text-center font-black text-slate-900 pb-1 bg-transparent focus:outline-none"
                  />
                  <div className="mt-1">Prepared by</div>
                </div>
                <div>
                  <FormattedDateInput
                    value={slc.issueDate}
                    onChange={(val) => setSlc({ ...slc, issueDate: val })}
                    aria-label="Issue Date"
                    className="w-full border-b-2 border-emerald-800 text-center font-black text-slate-900 pb-1 bg-transparent justify-center"
                  />
                  <div className="mt-1">Date</div>
                </div>
                <SignatureStampLongPressZone
                  docKey="slc_head_teacher"
                  label="Certificate — Head Teacher Stamp & Sign"
                  className="pt-4"
                >
                  <input
                    type="text"
                    value={slc.headTeacherName}
                    onChange={(e) => setSlc({ ...slc, headTeacherName: e.target.value })}
                    className="w-full border-b-2 border-emerald-800 text-center font-black text-slate-900 pb-1 bg-transparent focus:outline-none"
                  />
                  <div className="mt-1">Head Teacher</div>
                </SignatureStampLongPressZone>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubView === 'history' && (
        <div className="space-y-3">
          {/* Register Toolbar: Search + Class Filter + Session Filter + Exports */}
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={registerSearch}
                  onChange={(e) => setRegisterSearch(e.target.value)}
                  placeholder="Search by Student Name, Father's Name, Admission No, or Certificate No..."
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <select
                value={registerClassFilter}
                onChange={(e) => setRegisterClassFilter(e.target.value)}
                aria-label="Filter by Class"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Classes</option>
                {OFFICIAL_SIX_CLASSES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>

              <select
                value={registerSessionFilter}
                onChange={(e) => setRegisterSessionFilter(e.target.value)}
                aria-label="Filter by Session"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="ALL">All Sessions</option>
                {availableSessions.map((sess) => (
                  <option key={sess} value={sess}>
                    {sess}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-600 tabular-nums">
                Showing {filteredCertificates.length} of {certificates.length} issued certificate(s)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('pdf')}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Download size={13} />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('xlsx')}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet size={13} />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleExportRegister('docx')}
                  className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <FileText size={13} />
                  <span>Word (.docx)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintRegister}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-black flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>

          {filteredCertificates.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
              <Award size={28} className="mx-auto text-slate-300" />
              <div className="text-sm font-black text-slate-800">
                No Certificate Records Found
              </div>
              <p className="text-xs text-slate-500 font-semibold">
                Select a class or search a student in tab 1 and click ISSUE CERTIFICATE to record certificates here.
              </p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-emerald-900 text-white font-black">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Cert No</th>
                    <th className="p-2.5">Student Name</th>
                    <th className="p-2.5">Father's Name</th>
                    <th className="p-2.5">Adm No</th>
                    <th className="p-2.5">Orig. Adm Class</th>
                    <th className="p-2.5">Last Enrolled Class</th>
                    <th className="p-2.5">Orig. Adm Date</th>
                    <th className="p-2.5">Issue Date</th>
                    <th className="p-2.5">Session</th>
                    <th className="p-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCertificates.map((cert, idx) => {
                    const meta = resolveCertOriginalFields(cert);
                    const clsColor = getClassHexColor(cert.classId || cert.className);
                    return (
                      <tr key={cert.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="p-2.5 font-black tabular-nums text-emerald-800">
                          {meta.certNo}
                        </td>
                        <td className="p-2.5 font-black text-slate-900">{cert.studentName}</td>
                        <td className="p-2.5 font-semibold text-slate-700">{cert.fatherName}</td>
                        <td className="p-2.5 font-black tabular-nums text-slate-800">
                          {cert.admissionNo}
                        </td>
                        <td className="p-2.5 font-semibold text-slate-700">{meta.origClass}</td>
                        <td className="p-2.5 font-black" style={{ color: clsColor }}>
                          {cert.className}
                        </td>
                        <td className="p-2.5 font-semibold tabular-nums text-slate-700">
                          {meta.origDateFormatted}
                        </td>
                        <td className="p-2.5 font-black tabular-nums text-slate-900">
                          {meta.issueDateFormatted}
                        </td>
                        <td className="p-2.5 font-bold tabular-nums text-slate-600">
                          {meta.sessionStr}
                        </td>
                        <td className="p-2.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const st = allStudents.find((s) => s.id === cert.studentId);
                                if (st) loadStudentIntoSlc(st, meta.certNo);
                                setSlc((prev) => ({
                                  ...prev,
                                  fileNo: meta.certNo,
                                  studentName: cert.studentName,
                                  fatherName: cert.fatherName,
                                  admissionNo: cert.admissionNo,
                                  classAdmitted: meta.origClass,
                                  studyingInClass: cert.className,
                                  dateOfWithdrawal: cert.withdrawalDate,
                                  issueDate: cert.issueDate,
                                  certificateType: cert.certificateType,
                                  classStatus: cert.classStatus,
                                }));
                                setEditingCert(cert);
                                setActiveSubView('designer');
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Print / Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingCert(cert)}
                              aria-label="Delete Certificate"
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredCertificates.map((cert) => {
                const clsColor = getClassHexColor(cert.classId || cert.className);
                const meta = resolveCertOriginalFields(cert);
                return (
                  <div
                    key={cert.id}
                    className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: clsColor }}
                        >
                          <Award size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-500 truncate">
                            {meta.certNo} · {cert.className} · {cert.certificateType} ({cert.classStatus})
                          </div>
                          <h4 className="text-sm font-black text-slate-900 truncate">
                            {cert.studentName}{' '}
                            <span className="text-xs font-semibold text-slate-500">
                              S/O {cert.fatherName}
                            </span>
                          </h4>
                        </div>
                      </div>

                      <div className="gps-icon-bar shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const st = allStudents.find((s) => s.id === cert.studentId);
                            if (st) loadStudentIntoSlc(st, meta.certNo);
                            setSlc((prev) => ({
                              ...prev,
                              fileNo: meta.certNo,
                              studentName: cert.studentName,
                              fatherName: cert.fatherName,
                              admissionNo: cert.admissionNo,
                              classAdmitted: meta.origClass,
                              studyingInClass: cert.className,
                              dateOfWithdrawal: cert.withdrawalDate,
                              issueDate: cert.issueDate,
                              certificateType: cert.certificateType,
                              classStatus: cert.classStatus,
                            }));
                            setEditingCert(cert);
                            setActiveSubView('designer');
                          }}
                          className="gps-btn gps-btn-sm bg-emerald-700 hover:bg-emerald-600 text-white border-emerald-700"
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCert(cert);
                            setActiveSubView('designer');
                          }}
                          className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                          aria-label="Edit Certificate"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingCert(cert)}
                          className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                          aria-label="Delete Certificate"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] bg-slate-50 rounded-xl p-2.5 border border-slate-100 tabular-nums">
                      <div>
                        <span className="text-slate-400 font-bold block">Adm No</span>
                        <span className="font-black text-slate-800">{cert.admissionNo}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">Orig. Adm Class</span>
                        <span className="font-black text-slate-800">{meta.origClass}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">Orig. Adm Date</span>
                        <span className="font-black text-slate-800">{meta.origDateFormatted}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">Last Class</span>
                        <span className="font-black text-slate-800">{cert.className}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">Issue Date</span>
                        <span className="font-black text-slate-800">{meta.issueDateFormatted}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold block">Session</span>
                        <span className="font-black text-slate-800">{meta.sessionStr}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Extra Student Modal (Does NOT alter student class enrollment) */}
      {showAddExtraModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-3.5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Add Extra Student to Certificate Queue
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  Adds any active student without altering their original class enrollment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddExtraModal(false)}
                aria-label="Close"
                className="gps-btn-icon bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={extraModalSearch}
                onChange={(e) => setExtraModalSearch(e.target.value)}
                placeholder="Search by Student Name, Father's Name, Adm No, or Class..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
              {extraAvailableStudents.length === 0 ? (
                <div className="p-6 text-center text-xs font-bold text-slate-500">
                  All matching active students are already in the queue.
                </div>
              ) : (
                extraAvailableStudents.slice(0, 60).map((st) => {
                  const clsMeta = getClassMetaByIdOrName(st.classId);
                  return (
                    <div
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 truncate">
                          {st.name} <span className="font-semibold text-slate-500">S/O {st.fatherName}</span>
                        </div>
                        <div className="text-[10.5px] font-semibold text-slate-500 tabular-nums">
                          Adm #{st.admissionNo} · {clsMeta.displayName} · Roll #{st.rollNo || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleAddStudentToBatch(st);
                          showToast(`Added ${st.name} (${clsMeta.shortCode}) to Certificate Queue.`);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus size={13} />
                        <span>Add</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingCert && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <h4 className="text-base font-black text-slate-900">Delete Certificate Record</h4>
            <p className="text-xs text-slate-600 font-semibold">
              Are you sure you want to delete the certificate record for{' '}
              <strong>{deletingCert.studentName}</strong>?
            </p>
            <div className="gps-btn-row">
              <button
                type="button"
                onClick={() => setDeletingCert(null)}
                className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  StorageService.deleteCertificate(deletingCert.id);
                  setDeletingCert(null);
                  refresh();
                }}
                className="gps-btn bg-rose-600 hover:bg-rose-500 text-white border-rose-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
