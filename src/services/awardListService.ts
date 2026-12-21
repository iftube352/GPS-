/**
 * Award List Service (Full Editable Document Engine — Version 1.4.1)
 * Pure TypeScript service (safe for both browser Vite bundle & Node/tsx verification)
 * Models the exact 12-column Award List reference sheet (/public/assets/aistudio/image_032.jpg)
 * with dynamic rows, dynamic columns, per-cell alignment/direction, automatic totals/pass-fail/
 * dense tie-ranked 1st/2nd/3rd position holders, signature/stamp overrides, and localStorage persistence.
 */

export type CellTextAlign = 'left' | 'center' | 'right';
export type CellTextDirection = 'ltr' | 'rtl';

export interface AwardListColumnDef {
  id: string;
  key: string;
  label: string;
  headerBg: string;
  headerTextColor: string;
  isRollNo?: boolean;
  isName?: boolean;
  isSubject?: boolean;
  isPercent?: boolean;
  isStatus?: boolean;
  isMaxMarks?: boolean;
  isObtained?: boolean;
  align: CellTextAlign;
  direction: CellTextDirection;
  widthPx: number;
  subjectMaxMarks?: number;
}

export interface AwardListRowRecord {
  id: string;
  rollNo: string;
  name: string;
  marks: Record<string, string>;
  obtainedOverride?: string;
  maxMarksOverride?: string;
  percentageOverride?: string;
  statusOverride?: string;
  cellAlignments?: Record<string, CellTextAlign>;
  cellDirections?: Record<string, CellTextDirection>;
}

export interface PositionSlotOverride {
  positionLabel?: string;
  studentName?: string;
  marks?: string;
}

export interface AwardListDocumentState {
  version: number;
  updatedAt: string;
  selectedClassId: string;
  rightTableMaxRows: number;
  // Header & Banner
  leftLogoUrl: string;
  rightLogoUrl: string;
  rightLogoCaption: string;
  schoolBannerTitle: string;
  subtitle: string;
  teacherLabel: string;
  teacherName: string;
  // Meta Row 1 & Row 2
  classLabel: string;
  className: string;
  studentsLabel: string;
  totalStudentsOverride: string;
  examLabel: string;
  examinationSession: string;
  termValue: string;
  termSuffix: string;
  totalMarksLabel: string;
  totalMaxMarks: number;
  passMarksLabel: string;
  passMarks: number;
  passingPercentage: number;
  enforceSubjectPass: boolean;
  subjectPassThresholdPct: number;
  // Columns & Students
  columns: AwardListColumnDef[];
  rows: AwardListRowRecord[];
  // Summary & Emblem Labels
  emblemAcronym: string;
  emblemSloganUrdu: string;
  emblemSchoolLine: string;
  inchargeLabelUrdu: string;
  inchargeNameUrdu: string;
  avgLabelUrdu: string;
  avgPctOverride: string;
  passStudentsLabelUrdu: string;
  passedOverride: string;
  failStudentsLabelUrdu: string;
  failedOverride: string;
  // Position Holder Table
  positionTitle: string;
  positionColLabel: string;
  studentColLabel: string;
  marksColLabel: string;
  positionOverrides: Record<'1st' | '2nd' | '3rd', PositionSlotOverride>;
  // Head Teacher Signature & Footer
  headTeacherTitle: string;
  headTeacherName: string;
  signSealLabel: string;
  designationLabel: string;
  footerAuthor: string;
  footerPhone: string;
  showSignature: boolean;
  showStamp: boolean;
  signatureDataUrl: string;
  stampDataUrl: string;
}

export interface ComputedAwardListRow {
  row: AwardListRowRecord;
  index: number;
  rollDisplay: string;
  obtainedTotal: number;
  maxMarks: number;
  percentage: number;
  percentageDisplay: string;
  passed: boolean;
  statusDisplay: string;
  rank: 1 | 2 | 3 | null;
  highlightBg: string | null;
  highlightText: string;
}

export interface PositionHolderEntry {
  key: '1st' | '2nd' | '3rd';
  rank: 1 | 2 | 3;
  positionLabel: string;
  studentName: string;
  marksDisplay: string;
  bgColor: string;
  textColor: string;
}

export interface ComputedAwardListSummary {
  computedRows: ComputedAwardListRow[];
  rightRows: ComputedAwardListRow[];
  leftRows: ComputedAwardListRow[];
  totalStudentsCount: number;
  totalStudentsDisplay: string;
  passedCount: number;
  passedDisplay: string;
  failedCount: number;
  failedDisplay: string;
  classAveragePct: number;
  classAverageDisplay: string;
  positionHolders: PositionHolderEntry[];
}

export const AWARD_LIST_STORAGE_KEY_V3 = 'gps_chambai_award_list_v3';
export const AWARD_LIST_LEGACY_KEY_V2 = 'gps_chambai_award_list_image032_v2';

export function createDefaultAwardListColumns(): AwardListColumnDef[] {
  return [
    {
      id: 'col_roll',
      key: 'rollNo',
      label: 'رول نمبر',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isRollNo: true,
      align: 'center',
      direction: 'rtl',
      widthPx: 36,
    },
    {
      id: 'col_name',
      key: 'name',
      label: 'نام',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isName: true,
      align: 'right',
      direction: 'rtl',
      widthPx: 94,
    },
    {
      id: 'col_english',
      key: 'english',
      label: 'انگریزی',
      headerBg: '#0070c0',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 38,
      subjectMaxMarks: 100,
    },
    {
      id: 'col_maths',
      key: 'maths',
      label: 'ریاضی',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 38,
      subjectMaxMarks: 100,
    },
    {
      id: 'col_urdu',
      key: 'urdu',
      label: 'اردو',
      headerBg: '#00b050',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 38,
      subjectMaxMarks: 100,
    },
    {
      id: 'col_el',
      key: 'el',
      label: 'EL',
      headerBg: '#0070c0',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 26,
      subjectMaxMarks: 38,
    },
    {
      id: 'col_ml',
      key: 'ml',
      label: 'ML',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 26,
      subjectMaxMarks: 38,
    },
    {
      id: 'col_ul',
      key: 'ul',
      label: 'UL',
      headerBg: '#00b050',
      headerTextColor: '#ffffff',
      isSubject: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 26,
      subjectMaxMarks: 38,
    },
    {
      id: 'col_percent',
      key: 'percent',
      label: '%',
      headerBg: '#00b050',
      headerTextColor: '#ffffff',
      isPercent: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 40,
    },
    {
      id: 'col_status',
      key: 'status',
      label: 'پاس/فیل',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isStatus: true,
      align: 'center',
      direction: 'rtl',
      widthPx: 42,
    },
    {
      id: 'col_max',
      key: 'maxMarks',
      label: 'ٹوٹل نمبر',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isMaxMarks: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 40,
    },
    {
      id: 'col_obtained',
      key: 'obtained',
      label: 'ٹوٹل نمبر',
      headerBg: '#e6005c',
      headerTextColor: '#ffffff',
      isObtained: true,
      align: 'center',
      direction: 'ltr',
      widthPx: 40,
    },
  ];
}

const DEFAULT_SAMPLE_STUDENTS: Array<{
  rollNo: string;
  name: string;
  english: string;
  maths: string;
  urdu: string;
  el: string;
  ml: string;
  ul: string;
}> = [
  { rollNo: '1', name: 'عثمان علی', english: '95', maths: '96', urdu: '92', el: '32', ml: '30', ul: '36' },
  { rollNo: '2', name: 'شایان خان', english: '86', maths: '92', urdu: '95', el: '30', ml: '32', ul: '30' },
  { rollNo: '3', name: 'حسین علی', english: '89', maths: '82', urdu: '75', el: '25', ml: '34', ul: '30' },
  { rollNo: '4', name: 'عمر فاروق', english: '92', maths: '90', urdu: '94', el: '25', ml: '30', ul: '20' },
  { rollNo: '5', name: 'سعد اللہ', english: '79', maths: '88', urdu: '82', el: '28', ml: '25', ul: '30' },
  { rollNo: '6', name: 'آفتاب احمد', english: '70', maths: '85', urdu: '82', el: '32', ml: '28', ul: '30' },
  { rollNo: '7', name: 'حسنین', english: '85', maths: '72', urdu: '78', el: '30', ml: '28', ul: '32' },
  { rollNo: '8', name: 'اویس خان', english: '80', maths: '88', urdu: '72', el: '28', ml: '30', ul: '25' },
  { rollNo: '9', name: 'طہٰ خان', english: '82', maths: '78', urdu: '80', el: '30', ml: '25', ul: '25' },
  { rollNo: '10', name: 'سلمان خان', english: '78', maths: '75', urdu: '82', el: '25', ml: '28', ul: '30' },
  { rollNo: '11', name: 'فیضان خان', english: '76', maths: '82', urdu: '85', el: '25', ml: '20', ul: '25' },
  { rollNo: '12', name: 'ذیشان خان', english: '79', maths: '82', urdu: '72', el: '25', ml: '25', ul: '28' },
  { rollNo: '13', name: 'ابوذر', english: '75', maths: '85', urdu: '69', el: '25', ml: '25', ul: '25' },
  { rollNo: '14', name: 'یاسر خان', english: '78', maths: '82', urdu: '68', el: '22', ml: '25', ul: '25' },
  { rollNo: '15', name: 'سبحان اللہ', english: '78', maths: '79', urdu: '70', el: '20', ml: '25', ul: '25' },
  { rollNo: '16', name: 'شہزاد علی', english: '76', maths: '82', urdu: '75', el: '20', ml: '22', ul: '20' },
  { rollNo: '17', name: 'عدنان خان', english: '72', maths: '70', urdu: '78', el: '20', ml: '25', ul: '25' },
  { rollNo: '18', name: 'ایان خان', english: '75', maths: '68', urdu: '70', el: '20', ml: '25', ul: '25' },
  { rollNo: '19', name: 'حذیفہ خان', english: '70', maths: '68', urdu: '72', el: '20', ml: '22', ul: '20' },
  { rollNo: '20', name: 'حبیب اللہ', english: '68', maths: '72', urdu: '65', el: '20', ml: '22', ul: '20' },
  { rollNo: '21', name: 'عاقب جاوید', english: '68', maths: '65', urdu: '62', el: '22', ml: '20', ul: '20' },
  { rollNo: '22', name: 'بلال احمد', english: '62', maths: '65', urdu: '60', el: '22', ml: '20', ul: '22' },
  { rollNo: '23', name: 'شکیل خان', english: '65', maths: '60', urdu: '58', el: '20', ml: '22', ul: '20' },
  { rollNo: '24', name: 'عمران خان', english: '55', maths: '62', urdu: '50', el: '20', ml: '18', ul: '18' },
  { rollNo: '25', name: 'جواد علی', english: '49', maths: '50', urdu: '48', el: '15', ml: '15', ul: '15' },
  { rollNo: '26', name: 'ساجد خان', english: '45', maths: '42', urdu: '42', el: '18', ml: '18', ul: '15' },
  { rollNo: '27', name: 'ساحل خان', english: '45', maths: '42', urdu: '40', el: '15', ml: '15', ul: '15' },
  { rollNo: '28', name: 'ثاقب خان', english: '38', maths: '40', urdu: '38', el: '14', ml: '12', ul: '12' },
  { rollNo: '29', name: 'عبداللہ', english: '32', maths: '28', urdu: '25', el: '12', ml: '10', ul: '10' },
  { rollNo: '30', name: 'کامران خان', english: '28', maths: '22', urdu: '20', el: '10', ml: '10', ul: '12' },
  { rollNo: '31', name: 'ارسلان خان', english: '24', maths: '20', urdu: '22', el: '10', ml: '10', ul: '10' },
  { rollNo: '32', name: 'معاذ خان', english: '20', maths: '18', urdu: '22', el: '10', ml: '10', ul: '10' },
  { rollNo: '33', name: 'حماد علی', english: '18', maths: '20', urdu: '18', el: '10', ml: '10', ul: '10' },
  { rollNo: '34', name: 'فہد خان', english: '15', maths: '16', urdu: '18', el: '8', ml: '8', ul: '8' },
  { rollNo: '35', name: 'زبیر خان', english: '12', maths: '14', urdu: '10', el: '8', ml: '8', ul: '8' },
  { rollNo: '36', name: 'معین خان', english: '10', maths: '12', urdu: '10', el: '5', ml: '5', ul: '6' },
  { rollNo: '37', name: 'انس خان', english: '8', maths: '10', urdu: '8', el: '5', ml: '5', ul: '5' },
  { rollNo: '38', name: 'وقاص خان', english: '5', maths: '6', urdu: '5', el: '5', ml: '5', ul: '5' },
];

export function createDefaultAwardListState(): AwardListDocumentState {
  return {
    version: 3,
    updatedAt: new Date().toISOString(),
    selectedClassId: 'KG (ECE)',
    rightTableMaxRows: 30,
    leftLogoUrl: '/assets/aistudio/image_031.svg',
    rightLogoUrl: '/assets/aistudio/20260903_200547_79893d25.png',
    rightLogoCaption: 'KPESE DEPARTMENT',
    schoolBannerTitle: 'G.P.S MIR BANDA JARMA KOHAT',
    subtitle: '( Award List )',
    teacherLabel: 'Name',
    teacherName: 'MUHAMMAD IRFAN',
    classLabel: 'Class',
    className: 'KG (ECE)',
    studentsLabel: 'Students',
    totalStudentsOverride: '',
    examLabel: 'Examination',
    examinationSession: '2022-23',
    termValue: 'Final',
    termSuffix: 'Term',
    totalMarksLabel: 'Total Marks',
    totalMaxMarks: 414,
    passMarksLabel: 'Pass Marks',
    passMarks: 130,
    passingPercentage: 31.4,
    enforceSubjectPass: false,
    subjectPassThresholdPct: 33,
    columns: createDefaultAwardListColumns(),
    rows: DEFAULT_SAMPLE_STUDENTS.map((s, idx) => ({
      id: `aw_row_${idx + 1}`,
      rollNo: s.rollNo,
      name: s.name,
      marks: {
        english: s.english,
        maths: s.maths,
        urdu: s.urdu,
        el: s.el,
        ml: s.ml,
        ul: s.ul,
      },
    })),
    emblemAcronym: 'GPSCK',
    emblemSloganUrdu: 'معیاری تعلیم۔۔۔ سب کیلئے!',
    emblemSchoolLine: 'Government Primary School Chambai Kohat 16454',
    inchargeLabelUrdu: 'کلاس انچارج',
    inchargeNameUrdu: 'محمد عرفان',
    avgLabelUrdu: 'اوسط',
    avgPctOverride: '',
    passStudentsLabelUrdu: 'پاس طلباء',
    passedOverride: '',
    failStudentsLabelUrdu: 'فیل طلباء',
    failedOverride: '',
    positionTitle: 'Position Holder Students',
    positionColLabel: 'Position',
    studentColLabel: 'Student Name',
    marksColLabel: 'Marks',
    positionOverrides: {
      '1st': {},
      '2nd': {},
      '3rd': {},
    },
    headTeacherTitle: 'Head Teacher G.P.S Chambai Kohat',
    headTeacherName: 'Zar Khan Afridi',
    signSealLabel: 'Sign and Seal',
    designationLabel: 'PSHT',
    footerAuthor: 'Made by M. Irfan',
    footerPhone: '0336 9053352',
    showSignature: true,
    showStamp: false,
    signatureDataUrl: '/assets/aistudio/image_021_491fb5ac.png',
    stampDataUrl: '/assets/aistudio/image_020_a379be76.png',
  };
}

export function parseMarkNumeric(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const s = String(val ?? '').trim();
  if (!s || s === '-' || /^a(bsent)?$/i.test(s) || /^n\/a$/i.test(s)) return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function computeAwardListSummary(state: AwardListDocumentState): ComputedAwardListSummary {
  const subjectCols = state.columns.filter((c) => c.isSubject);
  const globalMax = Number(state.totalMaxMarks) > 0 ? Number(state.totalMaxMarks) : 414;
  const passThresholdMarks = Number(state.passMarks) >= 0 ? Number(state.passMarks) : 130;

  const baseComputed = state.rows.map((row, index) => {
    const rawObtained =
      row.obtainedOverride !== undefined && row.obtainedOverride.trim() !== ''
        ? parseMarkNumeric(row.obtainedOverride)
        : subjectCols.reduce((sum, col) => sum + parseMarkNumeric(row.marks?.[col.key]), 0);

    const effectiveMax =
      row.maxMarksOverride !== undefined && row.maxMarksOverride.trim() !== ''
        ? Math.max(1, parseMarkNumeric(row.maxMarksOverride))
        : globalMax;

    const pctRaw =
      row.percentageOverride !== undefined && row.percentageOverride.trim() !== ''
        ? parseMarkNumeric(row.percentageOverride)
        : effectiveMax > 0
        ? (rawObtained / effectiveMax) * 100
        : 0;

    const pctRounded = Math.round(pctRaw * 100) / 100;
    const pctDisplay =
      row.percentageOverride !== undefined && row.percentageOverride.trim() !== ''
        ? row.percentageOverride.trim()
        : `${pctRounded.toFixed(2)}%`;

    let autoPassed = rawObtained >= passThresholdMarks;
    if (state.enforceSubjectPass && subjectCols.length > 0) {
      for (const col of subjectCols) {
        const subjMax = col.subjectMaxMarks || 100;
        const val = parseMarkNumeric(row.marks?.[col.key]);
        if ((val / subjMax) * 100 < state.subjectPassThresholdPct) {
          autoPassed = false;
          break;
        }
      }
    }

    let finalPassed = autoPassed;
    if (row.statusOverride && row.statusOverride.trim() !== '') {
      const ov = row.statusOverride.trim().toLowerCase();
      if (ov.includes('فیل') || ov.includes('fail')) finalPassed = false;
      else if (ov.includes('پاس') || ov.includes('pass')) finalPassed = true;
    }

    const statusDisplay =
      row.statusOverride && row.statusOverride.trim() !== ''
        ? row.statusOverride.trim()
        : finalPassed
        ? 'پاس'
        : 'فیل';

    return {
      row,
      index,
      rollDisplay: row.rollNo,
      obtainedTotal: Math.round(rawObtained * 100) / 100,
      maxMarks: effectiveMax,
      percentage: pctRounded,
      percentageDisplay: pctDisplay,
      passed: finalPassed,
      statusDisplay,
    };
  });

  // Dense ranking among passing students with non-zero marks
  const distinctScores = Array.from(
    new Set(
      baseComputed
        .filter((r) => r.passed && r.obtainedTotal > 0)
        .map((r) => r.obtainedTotal)
    )
  ).sort((a, b) => b - a);

  const scoreToRank = new Map<number, 1 | 2 | 3>();
  if (distinctScores[0] !== undefined) scoreToRank.set(distinctScores[0], 1);
  if (distinctScores[1] !== undefined) scoreToRank.set(distinctScores[1], 2);
  if (distinctScores[2] !== undefined) scoreToRank.set(distinctScores[2], 3);

  const computedRows: ComputedAwardListRow[] = baseComputed.map((item) => {
    const rank = item.passed ? scoreToRank.get(item.obtainedTotal) ?? null : null;
    let highlightBg: string | null = null;
    let highlightText = '#0f172a';
    if (rank === 1) {
      highlightBg = '#00E65C';
      highlightText = '#000000';
    } else if (rank === 2) {
      highlightBg = '#1EC8FF';
      highlightText = '#000000';
    } else if (rank === 3) {
      highlightBg = '#FF4DA6';
      highlightText = '#000000';
    } else if (!item.passed) {
      highlightBg = '#FFFF00';
      highlightText = '#000000';
    }

    return {
      ...item,
      rank,
      highlightBg,
      highlightText,
    };
  });

  const splitAt = Math.max(1, Math.min(state.rightTableMaxRows || 30, 45));
  const rightRows = computedRows.slice(0, splitAt);
  const leftRows = computedRows.slice(splitAt);

  const autoPassed = computedRows.filter((r) => r.passed).length;
  const autoFailed = computedRows.length - autoPassed;

  const passedCount =
    state.passedOverride.trim() !== ''
      ? Math.max(0, Math.round(parseMarkNumeric(state.passedOverride)))
      : autoPassed;
  const failedCount =
    state.failedOverride.trim() !== ''
      ? Math.max(0, Math.round(parseMarkNumeric(state.failedOverride)))
      : autoFailed;
  const totalStudentsCount =
    state.totalStudentsOverride.trim() !== ''
      ? Math.max(0, Math.round(parseMarkNumeric(state.totalStudentsOverride)))
      : computedRows.length;

  const passingRows = computedRows.filter((r) => r.passed);
  const autoAvgPct =
    passingRows.length > 0
      ? passingRows.reduce((sum, r) => sum + r.percentage, 0) / passingRows.length
      : computedRows.length > 0
      ? computedRows.reduce((sum, r) => sum + r.percentage, 0) / computedRows.length
      : 0;
  const classAveragePct =
    state.avgPctOverride.trim() !== ''
      ? parseMarkNumeric(state.avgPctOverride)
      : Math.round(autoAvgPct * 100) / 100;

  const classAverageDisplay =
    state.avgPctOverride.trim() !== ''
      ? state.avgPctOverride.trim()
      : `${classAveragePct.toFixed(2)}%`;

  const rankMeta: Array<{
    key: '1st' | '2nd' | '3rd';
    rank: 1 | 2 | 3;
    bgColor: string;
    textColor: string;
  }> = [
    { key: '1st', rank: 1, bgColor: '#00E65C', textColor: '#000000' },
    { key: '2nd', rank: 2, bgColor: '#1EC8FF', textColor: '#000000' },
    { key: '3rd', rank: 3, bgColor: '#FF4DA6', textColor: '#000000' },
  ];

  const positionHolders: PositionHolderEntry[] = rankMeta.map((meta) => {
    const matches = computedRows.filter((r) => r.rank === meta.rank);
    const ov = state.positionOverrides?.[meta.key] || {};
    const autoNames = matches.map((m) => m.row.name.trim()).filter(Boolean).join(' / ') || '—';
    const autoMarks =
      matches.length > 0 ? String(matches[0].obtainedTotal) : '0';
    return {
      key: meta.key,
      rank: meta.rank,
      positionLabel: ov.positionLabel?.trim() || meta.key,
      studentName: ov.studentName !== undefined ? ov.studentName : autoNames,
      marksDisplay: ov.marks !== undefined ? ov.marks : autoMarks,
      bgColor: meta.bgColor,
      textColor: meta.textColor,
    };
  });

  return {
    computedRows,
    rightRows,
    leftRows,
    totalStudentsCount,
    totalStudentsDisplay:
      state.totalStudentsOverride.trim() !== ''
        ? state.totalStudentsOverride.trim()
        : String(totalStudentsCount),
    passedCount,
    passedDisplay:
      state.passedOverride.trim() !== ''
        ? state.passedOverride.trim()
        : String(passedCount),
    failedCount,
    failedDisplay:
      state.failedOverride.trim() !== ''
        ? state.failedOverride.trim()
        : String(failedCount),
    classAveragePct,
    classAverageDisplay,
    positionHolders,
  };
}

export function addAwardListRow(
  state: AwardListDocumentState,
  partial?: Partial<AwardListRowRecord>
): AwardListDocumentState {
  const nextRoll = String(state.rows.length + 1);
  const defaultMarks: Record<string, string> = {};
  for (const col of state.columns) {
    if (col.isSubject) defaultMarks[col.key] = '0';
  }
  const newRow: AwardListRowRecord = {
    id: `aw_row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    rollNo: partial?.rollNo ?? nextRoll,
    name: partial?.name ?? 'نیا طالب علم',
    marks: { ...defaultMarks, ...(partial?.marks || {}) },
    ...partial,
  };
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    rows: [...state.rows, newRow],
  };
}

export function deleteAwardListRow(
  state: AwardListDocumentState,
  rowId: string
): AwardListDocumentState {
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    rows: state.rows.filter((r) => r.id !== rowId),
  };
}

export function addAwardListColumn(
  state: AwardListDocumentState,
  opts: {
    label: string;
    key?: string;
    headerBg?: string;
    isSubject?: boolean;
    insertAfterColId?: string;
    align?: CellTextAlign;
    direction?: CellTextDirection;
    subjectMaxMarks?: number;
  }
): AwardListDocumentState {
  const cleanKey =
    (opts.key || opts.label)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '') || `col_${Date.now()}`;
  const uniqueKey = state.columns.some((c) => c.key === cleanKey)
    ? `${cleanKey}_${Date.now().toString(36).slice(-4)}`
    : cleanKey;

  const newCol: AwardListColumnDef = {
    id: `col_${uniqueKey}`,
    key: uniqueKey,
    label: opts.label.trim() || 'New Column',
    headerBg: opts.headerBg || '#0070c0',
    headerTextColor: '#ffffff',
    isSubject: opts.isSubject !== false,
    align: opts.align || 'center',
    direction: opts.direction || (/[\u0600-\u06FF]/.test(opts.label) ? 'rtl' : 'ltr'),
    widthPx: 38,
    subjectMaxMarks: opts.subjectMaxMarks ?? 100,
  };

  let nextColumns: AwardListColumnDef[];
  if (opts.insertAfterColId) {
    const idx = state.columns.findIndex((c) => c.id === opts.insertAfterColId);
    if (idx >= 0) {
      nextColumns = [
        ...state.columns.slice(0, idx + 1),
        newCol,
        ...state.columns.slice(idx + 1),
      ];
    } else {
      nextColumns = [...state.columns, newCol];
    }
  } else {
    const pctIdx = state.columns.findIndex((c) => c.isPercent);
    if (pctIdx >= 0) {
      nextColumns = [
        ...state.columns.slice(0, pctIdx),
        newCol,
        ...state.columns.slice(pctIdx),
      ];
    } else {
      nextColumns = [...state.columns, newCol];
    }
  }

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    columns: nextColumns,
    rows: state.rows.map((r) => ({
      ...r,
      marks: { ...r.marks, [uniqueKey]: '' },
    })),
  };
}

export function deleteAwardListColumn(
  state: AwardListDocumentState,
  columnId: string
): AwardListDocumentState {
  if (state.columns.length <= 2) return state;
  const col = state.columns.find((c) => c.id === columnId);
  if (!col) return state;
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    columns: state.columns.filter((c) => c.id !== columnId),
    rows: state.rows.map((r) => {
      const nextMarks = { ...r.marks };
      delete nextMarks[col.key];
      return { ...r, marks: nextMarks };
    }),
  };
}

export function moveAwardListColumn(
  state: AwardListDocumentState,
  columnId: string,
  direction: 'left' | 'right'
): AwardListDocumentState {
  // In RTL table, visually moving 'right' means earlier index (-1), 'left' means later index (+1)
  const idx = state.columns.findIndex((c) => c.id === columnId);
  if (idx < 0) return state;
  const swapIdx = direction === 'right' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= state.columns.length) return state;
  const next = [...state.columns];
  const [moved] = next.splice(idx, 1);
  next.splice(swapIdx, 0, moved);
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    columns: next,
  };
}

export function loadAwardListState(): AwardListDocumentState {
  const defaults = createDefaultAwardListState();
  try {
    const rawV3 = localStorage.getItem(AWARD_LIST_STORAGE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<AwardListDocumentState>;
      return {
        ...defaults,
        ...parsed,
        columns:
          Array.isArray(parsed.columns) && parsed.columns.length > 0
            ? parsed.columns
            : defaults.columns,
        rows: Array.isArray(parsed.rows) ? parsed.rows : defaults.rows,
        positionOverrides: {
          '1st': { ...(parsed.positionOverrides?.['1st'] || {}) },
          '2nd': { ...(parsed.positionOverrides?.['2nd'] || {}) },
          '3rd': { ...(parsed.positionOverrides?.['3rd'] || {}) },
        },
      };
    }

    // Migrate legacy v2 if user had edits stored there
    const rawV2 = localStorage.getItem(AWARD_LIST_LEGACY_KEY_V2);
    if (rawV2) {
      const legacy = JSON.parse(rawV2) as Record<string, any>;
      const legacySubjects = Array.isArray(legacy.subjects) ? legacy.subjects : null;
      const legacyRows = Array.isArray(legacy.rows) ? legacy.rows : null;

      let cols = defaults.columns;
      if (legacySubjects && legacySubjects.length > 0) {
        const subjectDefs: AwardListColumnDef[] = legacySubjects.map((sub: any) => ({
          id: `col_${sub.key}`,
          key: String(sub.key),
          label: String(sub.label || sub.key),
          headerBg: String(sub.headerBg || '#0070c0'),
          headerTextColor: '#ffffff',
          isSubject: true,
          align: 'center',
          direction: /[\u0600-\u06FF]/.test(String(sub.label || '')) ? 'rtl' : 'ltr',
          widthPx: 34,
          subjectMaxMarks: Number(sub.maxMarks) || 100,
        }));
        cols = [
          defaults.columns[0],
          defaults.columns[1],
          ...subjectDefs,
          defaults.columns[8],
          defaults.columns[9],
          defaults.columns[10],
          defaults.columns[11],
        ];
      }

      const migrated: AwardListDocumentState = {
        ...defaults,
        selectedClassId: legacy.selectedClassId || defaults.selectedClassId,
        schoolBannerTitle: legacy.schoolBannerTitle || defaults.schoolBannerTitle,
        subtitle: legacy.subtitle || defaults.subtitle,
        teacherLabel: legacy.teacherLabel || defaults.teacherLabel,
        teacherName: legacy.teacherName || defaults.teacherName,
        classLabel: legacy.classLabel || defaults.classLabel,
        className: legacy.className || defaults.className,
        studentsLabel: legacy.studentsLabel || defaults.studentsLabel,
        examLabel: legacy.examLabel || defaults.examLabel,
        examinationSession: legacy.examinationSession || defaults.examinationSession,
        termValue: legacy.termValue || defaults.termValue,
        termSuffix: legacy.termSuffix || defaults.termSuffix,
        totalMarksLabel: legacy.totalMarksLabel || defaults.totalMarksLabel,
        totalMaxMarks: Number(legacy.totalMaxMarks) || defaults.totalMaxMarks,
        passMarksLabel: legacy.passMarksLabel || defaults.passMarksLabel,
        passMarks: Number(legacy.passMarks) || defaults.passMarks,
        emblemAcronym: legacy.emblemAcronym || defaults.emblemAcronym,
        emblemSloganUrdu: legacy.emblemSloganUrdu || defaults.emblemSloganUrdu,
        emblemSchoolLine: legacy.emblemSchoolLine || defaults.emblemSchoolLine,
        inchargeLabelUrdu: legacy.inchargeLabelUrdu || defaults.inchargeLabelUrdu,
        inchargeNameUrdu: legacy.inchargeNameUrdu || defaults.inchargeNameUrdu,
        avgLabelUrdu: legacy.avgLabelUrdu || defaults.avgLabelUrdu,
        passStudentsLabelUrdu: legacy.passStudentsLabelUrdu || defaults.passStudentsLabelUrdu,
        failStudentsLabelUrdu: legacy.failStudentsLabelUrdu || defaults.failStudentsLabelUrdu,
        positionTitle: legacy.positionTitle || defaults.positionTitle,
        headTeacherTitle: legacy.headTeacherTitle || defaults.headTeacherTitle,
        headTeacherName: legacy.headTeacherName || defaults.headTeacherName,
        signSealLabel: legacy.signSealLabel || defaults.signSealLabel,
        designationLabel: legacy.designationLabel || defaults.designationLabel,
        footerAuthor: legacy.footerAuthor || defaults.footerAuthor,
        footerPhone: legacy.footerPhone || defaults.footerPhone,
        showStamp: Boolean(legacy.showStamp),
        columns: cols,
        rows: legacyRows
          ? legacyRows.map((r: any, i: number) => ({
              id: String(r.id || `aw_mig_${i + 1}`),
              rollNo: String(r.rollNo ?? i + 1),
              name: String(r.name || ''),
              marks: { ...(r.marks || {}) },
              obtainedOverride: r.obtainedOverride,
              maxMarksOverride: r.maxMarksOverride,
              percentageOverride: r.percentageOverride,
              statusOverride: r.statusOverride,
            }))
          : defaults.rows,
      };
      saveAwardListState(migrated);
      return migrated;
    }
  } catch {
    // ignore corrupted JSON
  }
  return defaults;
}

export function saveAwardListState(state: AwardListDocumentState): void {
  try {
    const payload: AwardListDocumentState = {
      ...state,
      version: 3,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(AWARD_LIST_STORAGE_KEY_V3, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
