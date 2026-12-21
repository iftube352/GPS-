import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Printer,
  FileText,
  Image as ImageIcon,
  Save,
  CheckCircle2,
  Edit3,
  Share2,
  Download,
  Eye,
  FileSpreadsheet,
  Type,
  RotateCcw,
  RefreshCw,
  Languages,
} from 'lucide-react';
import {
  SemesterExamPaper,
  ExamQuestionItem,
  ExamQuestionCategory,
  PaperLanguageCode,
  PaperLanguageFontConfig,
  PaperFontOverride,
  Student,
} from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  OFFICIAL_SIX_CLASSES,
  getSubjectsForClass,
  getClassHexColor,
  getClassMetaByIdOrName,
} from '../../../utils/classColors';
import {
  printHtmlDocument,
  executeIframePrint,
  exportAndSaveWordDoc,
  exportVisualHtmlToPdf,
  exportVisualHtmlToJpg,
  renderHtmlOrElementToVisualCanvas,
  canvasToPdfBlob,
  shareDocumentOrFile,
} from '../../../services/printAndFileService';
import { CustomFontService } from '../../../services/customFontService';
import { FontManager, RegisteredFont } from '../../../services/fontManager';
import { DateFormatter } from '../../../utils/dateFormatter';
import { FormattedDateInput } from '../../common/FormattedDateInput';
import {
  PAPER_LANGUAGE_ORDER,
  PAPER_LANGUAGES_META,
  PaperFontSettingsService,
  ResolvedPaperTypography,
} from '../../../services/paperFontSettingsService';
import { useViewMode } from '../../common/ViewModeToggle';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { useTypography } from '../../common/TypographyProvider';
import { FontStyleToolbar } from '../../common/FontStyleToolbar';
import { ModuleFontSelector } from '../../common/ModuleFontSelector';
import { PaperFontSettingsPanel } from './PaperFontSettingsPanel';

interface SemesterExamSubmoduleProps {
  semester?: '1st Semester Exam' | '2nd Semester Exam';
  onBack: () => void;
  lang: 'en' | 'ur';
}

type ExamModuleTab = '1st Semester Exam' | '2nd Semester Exam' | 'paper_font_settings';

const NINE_QUESTION_CATEGORIES: {
  category: ExamQuestionCategory;
  urdu: string;
}[] = [
  { category: 'Short Questions', urdu: 'مختصر سوالات' },
  { category: 'Detailed Questions', urdu: 'تفصیلی سوالات' },
  { category: 'Words and Meanings', urdu: 'الفاظ معنی' },
  { category: 'Singular and Plural', urdu: 'واحد جمع' },
  { category: 'Antonyms', urdu: 'الفاظ متضاد' },
  { category: 'Masculine and Feminine', urdu: 'مذکر مؤنث' },
  { category: 'Story Writing', urdu: 'کہانی نویسی' },
  { category: 'Application Writing', urdu: 'درخواست نویسی' },
  { category: 'Essay Writing', urdu: 'مضمون نویسی' },
];

function createTemplateQuestionsForLanguage(
  paperLang: PaperLanguageCode,
  subjectLabel: string,
  classLabel: string
): ExamQuestionItem[] {
  const ts = Date.now();
  if (paperLang === 'ur') {
    return [
      {
        id: `q-${ts}-1`,
        category: 'Short Questions',
        questionText: 'درج ذیل میں سے کسی پانچ مختصر سوالات کے جوابات تحریر کریں۔',
        marks: 20,
      },
      {
        id: `q-${ts}-2`,
        category: 'Words and Meanings',
        questionText: 'درج ذیل الفاظ کے معنی لکھیں اور جملوں میں استعمال کریں۔',
        marks: 15,
        options: ['(الف) علم روشنی ہے', '(ب) وقت کی پابندی', '(ج) صفائی نصف ایمان ہے', '(د) اساتذہ کا احترام'],
      },
      {
        id: `q-${ts}-3`,
        category: 'Singular and Plural',
        questionText: 'درج ذیل واحد الفاظ کے جمع لکھیں۔',
        marks: 10,
      },
      {
        id: `q-${ts}-4`,
        category: 'Application Writing',
        questionText: 'ہیڈ ماسٹر صاحب کے نام بیماری کی درخواست تحریر کریں۔',
        marks: 15,
      },
    ];
  }

  if (paperLang === 'ps') {
    return [
      {
        id: `q-${ts}-1`,
        category: 'Short Questions',
        questionText: 'له لاندې لنډو پوښتنو څخه د پنځو پوښتنو سم ځوابونه ولیکئ۔',
        marks: 20,
      },
      {
        id: `q-${ts}-2`,
        category: 'Words and Meanings',
        questionText: 'د لاندې کلمو معناګانې ولیکئ او په جملو کې یې وکاروئ۔',
        marks: 15,
        options: ['(الف) پوهه رڼا ده', '(ب) د وخت پابندي', '(ج) پاکوالی', '(د) د ښوونکو درناوی'],
      },
      {
        id: `q-${ts}-3`,
        category: 'Singular and Plural',
        questionText: 'د لاندې مفرد کلمو جمع ولیکئ۔',
        marks: 10,
      },
      {
        id: `q-${ts}-4`,
        category: 'Application Writing',
        questionText: 'د ښوونځي مشر (هیډ ماسټر) ته د ناروغۍ رخصتۍ غوښتنلیک ولیکئ۔',
        marks: 15,
      },
    ];
  }

  if (paperLang === 'ar') {
    return [
      {
        id: `q-${ts}-1`,
        category: 'Short Questions',
        questionText: 'أجب عن خمسة أسئلة قصيرة مما يلي بخط واضح ومرتب.',
        marks: 20,
      },
      {
        id: `q-${ts}-2`,
        category: 'Words and Meanings',
        questionText: 'اكتب معاني الكلمات التالية واستخدمها في جمل مفيدة.',
        marks: 15,
        options: ['(أ) طلب العلم', '(ب) المحافظة على الوقت', '(ج) احترام المعلم', '(د) النظافة والنظام'],
      },
      {
        id: `q-${ts}-3`,
        category: 'Singular and Plural',
        questionText: 'اكتب جمع الكلمات المفردة التالية بدقة.',
        marks: 10,
      },
      {
        id: `q-${ts}-4`,
        category: 'Essay Writing',
        questionText: 'اكتب خمس جمل مفيدة عن مدرستك وفضل العلم والأدب.',
        marks: 15,
      },
    ];
  }

  return [
    {
      id: `q-${ts}-1`,
      category: 'Short Questions',
      questionText: `Answer any five short questions from ${subjectLabel} (${classLabel}).`,
      marks: 20,
    },
    {
      id: `q-${ts}-2`,
      category: 'Words and Meanings',
      questionText: 'Choose the correct option and write meanings of the highlighted words.',
      marks: 15,
      options: ['(A) Punctuality', '(B) Cleanliness', '(C) Discipline', '(D) All of the above'],
    },
    {
      id: `q-${ts}-3`,
      category: 'Detailed Questions',
      questionText: 'Write a comprehensive answer to the following long question.',
      marks: 15,
    },
    {
      id: `q-${ts}-4`,
      category: 'Application Writing',
      questionText: 'Write an application to the Head Teacher for urgent piece of work.',
      marks: 10,
    },
  ];
}

function renderMixedLanguageSpans(
  rawText: string,
  primaryLang: PaperLanguageCode,
  resolvedByLang: Record<PaperLanguageCode, ResolvedPaperTypography>,
  baseSizePt: number
): React.ReactNode {
  const segments = PaperFontSettingsService.parseMixedLanguageSegments(rawText, primaryLang);
  if (segments.length === 0) return rawText;
  return segments.map((seg, idx) => {
    const segResolved = resolvedByLang[seg.lang] || resolvedByLang[primaryLang];
    const isDiffLang = seg.lang !== primaryLang || seg.isExplicitTag;
    if (!isDiffLang) {
      return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
    }
    return (
      <span
        key={idx}
        dir={seg.dir}
        lang={seg.lang}
        style={{
          unicodeBidi: 'isolate',
          fontFamily: segResolved.fontFamilyStack,
          fontWeight: segResolved.fontWeight,
          fontSize: `${baseSizePt}pt`,
          letterSpacing: seg.dir === 'rtl' ? '0px' : undefined,
        }}
      >
        {seg.text}
      </span>
    );
  });
}

/**
 * UNIFIED EXAMINATION MODULE + SEPARATE PAPER FONT SETTINGS
 * - Tabs:
 *   1. 1st Semester
 *   2. 2nd Semester
 *   3. Paper Font Settings (Independent per-language fonts for English, Urdu, Pashto & Arabic)
 * - 6 Required Paper Creation Buttons + High-Fidelity Export Consistency (Print, Preview, PDF, DOC, JPG, Share)
 */
export const SemesterExamSubmodule: React.FC<SemesterExamSubmoduleProps> = ({
  semester: initialSemester = '1st Semester Exam',
  onBack,
  lang,
}) => {
  const { allFonts } = useTypography();

  const [activeTab, setActiveTab] = useState<ExamModuleTab>(initialSemester);
  const [activeSemester, setActiveSemester] = useState<'1st Semester Exam' | '2nd Semester Exam'>(
    initialSemester
  );
  const [paperSettingsRev, setPaperSettingsRev] = useState(0);

  const [savedPapers, setSavedPapers] = useState<SemesterExamPaper[]>([]);
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [selectedClassLabel, setSelectedClassLabel] = useState<string>('Class 5 — پنجم');
  const [selectedSubjectLabel, setSelectedSubjectLabel] = useState<string>('Urdu — اردو');
  const [paperLanguage, setPaperLanguage] = useState<PaperLanguageCode>('ur');
  const [studentNameField, setStudentNameField] = useState<string>('');
  const [timeAllowed, setTimeAllowed] = useState<string>('2 Hours');
  const [instructions, setInstructions] = useState<string>(
    PAPER_LANGUAGES_META.ur.sampleInstructions
  );
  const [examDate, setExamDate] = useState<string>(() => DateFormatter.todayIso());

  // Immutable font snapshot for loaded existing papers + optional Tier-1 manual per-paper override
  const [appliedFontSnapshot, setAppliedFontSnapshot] = useState<
    PaperLanguageFontConfig | undefined
  >(undefined);
  const [paperFontOverride, setPaperFontOverride] = useState<PaperFontOverride | undefined>(
    undefined
  );

  const [viewMode] = useViewMode('examination_module', 'grid');

  const [questions, setQuestions] = useState<ExamQuestionItem[]>(() =>
    createTemplateQuestionsForLanguage('ur', 'Urdu — اردو', 'Class 5 — پنجم')
  );

  const [newCategory, setNewCategory] = useState<ExamQuestionCategory>('Short Questions');
  const [newQuestionText, setNewQuestionText] = useState<string>('');
  const [newQuestionOptionsText, setNewQuestionOptionsText] = useState<string>('');
  const [newQuestionMarks, setNewQuestionMarks] = useState<string>('10');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [activeStudents, setActiveStudents] = useState<Student[]>(() =>
    StorageService.getActiveStudents()
  );
  const editorSectionRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 4200);
  };

  // Listen for Paper Font Settings and live student admission updates
  useEffect(() => {
    const onSettingsUpdate = () => setPaperSettingsRev((r) => r + 1);
    const syncStudents = () => setActiveStudents(StorageService.getActiveStudents());
    window.addEventListener('gps-paper-font-settings-updated', onSettingsUpdate);
    window.addEventListener('gps-students-updated', syncStudents);
    return () => {
      window.removeEventListener('gps-paper-font-settings-updated', onSettingsUpdate);
      window.removeEventListener('gps-students-updated', syncStudents);
    };
  }, []);

  const classStudents = useMemo(() => {
    const selectedClsObj =
      OFFICIAL_SIX_CLASSES.find((c) => c.kpSubjectDropdownLabel === selectedClassLabel) ||
      getClassMetaByIdOrName(selectedClassLabel);
    return activeStudents.filter(
      (s) => getClassMetaByIdOrName(s.classId).id === selectedClsObj.id
    );
  }, [activeStudents, selectedClassLabel]);

  // Load saved papers for the active semester tab
  useEffect(() => {
    const all = StorageService.getExamPapers().filter((p) => p.semester === activeSemester);
    setSavedPapers(all);
    if (all.length > 0) {
      const first = all[0];
      loadPaperIntoEditor(first);
    } else {
      setEditingPaperId(null);
      setAppliedFontSnapshot(undefined);
      setPaperFontOverride(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSemester]);

  const loadPaperIntoEditor = (paper: SemesterExamPaper) => {
    setEditingPaperId(paper.id);
    const clsMeta = OFFICIAL_SIX_CLASSES.find((c) => c.id === paper.classId);
    if (clsMeta) setSelectedClassLabel(clsMeta.kpSubjectDropdownLabel);
    setSelectedSubjectLabel(paper.subject);
    setExamDate(paper.examDate);
    setStudentNameField(paper.studentNameField || '');
    setTimeAllowed(paper.timeAllowed || '2 Hours');
    const inferredLang = PaperFontSettingsService.inferPaperLanguage(paper);
    setPaperLanguage(inferredLang);
    setInstructions(
      paper.instructions || PAPER_LANGUAGES_META[inferredLang].sampleInstructions
    );
    setAppliedFontSnapshot(paper.appliedFontSnapshot);
    setPaperFontOverride(paper.paperFontOverride);
    setQuestions(paper.questions || []);
  };

  useEffect(() => {
    const mapped = getSubjectsForClass(selectedClassLabel);
    if (mapped.length > 0 && !mapped.some((b) => b.fullLabel === selectedSubjectLabel)) {
      setSelectedSubjectLabel(mapped[0].fullLabel);
    }
  }, [selectedClassLabel, selectedSubjectLabel]);

  // Resolve effective typography for the current paper + all 4 languages (for mixed-language isolation)
  const resolvedPrimary = useMemo(
    () =>
      PaperFontSettingsService.resolveEffectivePaperStyle({
        language: paperLanguage,
        snapshot: appliedFontSnapshot,
        override: paperFontOverride,
        allFonts,
      }),
    [paperLanguage, appliedFontSnapshot, paperFontOverride, allFonts, paperSettingsRev]
  );

  const resolvedByLang: Record<PaperLanguageCode, ResolvedPaperTypography> = useMemo(
    () => ({
      en:
        paperLanguage === 'en'
          ? resolvedPrimary
          : PaperFontSettingsService.resolveEffectivePaperStyle({ language: 'en', allFonts }),
      ur:
        paperLanguage === 'ur'
          ? resolvedPrimary
          : PaperFontSettingsService.resolveEffectivePaperStyle({ language: 'ur', allFonts }),
      ps:
        paperLanguage === 'ps'
          ? resolvedPrimary
          : PaperFontSettingsService.resolveEffectivePaperStyle({ language: 'ps', allFonts }),
      ar:
        paperLanguage === 'ar'
          ? resolvedPrimary
          : PaperFontSettingsService.resolveEffectivePaperStyle({ language: 'ar', allFonts }),
    }),
    [paperLanguage, resolvedPrimary, allFonts, paperSettingsRev]
  );

  // Ensure active paper font (and bold variant + mixed language fonts) are loaded in browser memory
  useEffect(() => {
    const ids = new Set<string>(resolvedPrimary.referencedFontIds);
    PAPER_LANGUAGE_ORDER.forEach((code) => {
      resolvedByLang[code].referencedFontIds.forEach((id) => ids.add(id));
    });
    ids.forEach((id) => {
      void CustomFontService.ensureFontLoaded(id);
    });
  }, [resolvedPrimary, resolvedByLang]);

  const langMeta = PAPER_LANGUAGES_META[paperLanguage];
  const cfg = resolvedPrimary.config;
  const isRtl = cfg.textDirection === 'rtl';
  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  const handleSelectPaperLanguage = (nextLang: PaperLanguageCode) => {
    setPaperLanguage(nextLang);
    // Clear old paper snapshot so the selected language's Paper Font Settings take effect immediately
    setAppliedFontSnapshot(undefined);
    setPaperFontOverride(undefined);
    const prevDefaults = Object.values(PAPER_LANGUAGES_META).map((m) => m.sampleInstructions);
    if (!instructions.trim() || prevDefaults.includes(instructions.trim())) {
      setInstructions(PAPER_LANGUAGES_META[nextLang].sampleInstructions);
    }
    showToast(
      `Switched paper language to ${PAPER_LANGUAGES_META[nextLang].label} (${PAPER_LANGUAGES_META[nextLang].nativeLabel}) using its Paper Font Settings.`
    );
  };

  const handleSubjectChange = (nextSubject: string) => {
    setSelectedSubjectLabel(nextSubject);
    const inferred = PaperFontSettingsService.inferPaperLanguage({ subject: nextSubject });
    if (inferred !== paperLanguage) {
      setPaperLanguage(inferred);
      setAppliedFontSnapshot(undefined);
      setPaperFontOverride(undefined);
      const prevDefaults = Object.values(PAPER_LANGUAGES_META).map((m) => m.sampleInstructions);
      if (!instructions.trim() || prevDefaults.includes(instructions.trim())) {
        setInstructions(PAPER_LANGUAGES_META[inferred].sampleInstructions);
      }
    }
  };

  const updatePaperOverride = (patch: Partial<PaperFontOverride>) => {
    if (patch.fontId) {
      void CustomFontService.ensureFontLoaded(patch.fontId);
    }
    setPaperFontOverride((prev) => ({ ...(prev || {}), ...patch }));
  };

  const handleScalePaperOverrideBasePt = (nextBasePt: number) => {
    const delta = nextBasePt - cfg.fontSizePt;
    const clamp = (v: number) => Math.max(8, Math.min(36, Math.round(v * 2) / 2));
    updatePaperOverride({
      fontSizePt: nextBasePt,
      headingFontSizePt: clamp(cfg.headingFontSizePt + delta),
      questionFontSizePt: clamp(cfg.questionFontSizePt + delta),
      optionsFontSizePt: clamp(cfg.optionsFontSizePt + delta),
      instructionsFontSizePt: clamp(cfg.instructionsFontSizePt + delta),
    });
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const parsedOptions = newQuestionOptionsText
      .split(/\n|\|/)
      .map((s) => s.trim())
      .filter(Boolean);
    const item: ExamQuestionItem = {
      id: `q-${Date.now()}`,
      category: newCategory,
      questionText: newQuestionText.trim(),
      options: parsedOptions.length > 0 ? parsedOptions : undefined,
      marks: Math.max(1, parseInt(newQuestionMarks, 10) || 5),
    };
    setQuestions((prev) => [...prev, item]);
    setNewQuestionText('');
    setNewQuestionOptionsText('');
    showToast('Added question to paper!');
  };

  const handleUpdateQuestionText = (id: string, text: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, questionText: text } : q))
    );
  };

  const handleUpdateQuestionOptions = (id: string, rawOpts: string) => {
    const opts = rawOpts
      .split(/\n|\|/)
      .map((s) => s.trim())
      .filter(Boolean);
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, options: opts.length > 0 ? opts : undefined } : q))
    );
  };

  const handleUpdateQuestionMarks = (id: string, marks: number) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, marks: Math.max(0, marks) } : q))
    );
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const buildCurrentPaperObject = (
    overrideOpts?: Partial<SemesterExamPaper>
  ): SemesterExamPaper => {
    const clsMeta =
      OFFICIAL_SIX_CLASSES.find((c) => c.kpSubjectDropdownLabel === selectedClassLabel) ||
      OFFICIAL_SIX_CLASSES[0];
    const effectiveLang = overrideOpts?.paperLanguage || paperLanguage;
    const effectiveSnapshot =
      overrideOpts?.appliedFontSnapshot !== undefined
        ? overrideOpts.appliedFontSnapshot
        : appliedFontSnapshot || PaperFontSettingsService.getForLanguage(effectiveLang);

    return {
      id:
        overrideOpts?.id ||
        editingPaperId ||
        `ep-${activeSemester.replace(/\s+/g, '')}-${clsMeta.id}-${Date.now()}`,
      semester: activeSemester,
      classId: clsMeta.id,
      className: clsMeta.displayName,
      subject: selectedSubjectLabel,
      studentNameField,
      examDate,
      timeAllowed,
      instructions,
      totalMarks,
      isUrduRtl: effectiveLang !== 'en',
      paperLanguage: effectiveLang,
      languageMode: effectiveLang === 'en' ? 'en' : 'ur',
      paperFontOverride,
      appliedFontSnapshot: effectiveSnapshot,
      questions,
      createdAt: DateFormatter.todayIso(),
      ...overrideOpts,
    };
  };

  const buildStandalonePaperHtmlAsync = async (paper: SemesterExamPaper): Promise<string> => {
    const referencedIds = PaperFontSettingsService.collectReferencedFontIdsForPaper(
      paper,
      allFonts
    );
    const embeddedFontCss = await CustomFontService.buildEmbeddedFontFaceCssForIds(
      referencedIds
    ).catch(() => '');
    return PaperFontSettingsService.buildExamPaperPrintableHtml(
      paper,
      allFonts,
      embeddedFontCss
    );
  };

  // Button 1: Create / Generate Paper (uses active paperLanguage & snapshots current Paper Font Settings)
  const handleCreateGeneratePaper = () => {
    const templateQuestions = createTemplateQuestionsForLanguage(
      paperLanguage,
      selectedSubjectLabel,
      selectedClassLabel
    );
    const freshSnapshot = PaperFontSettingsService.getForLanguage(paperLanguage);
    const freshInstructions = PAPER_LANGUAGES_META[paperLanguage].sampleInstructions;
    const newId = `ep-${activeSemester.replace(/\s+/g, '')}-${Date.now()}`;

    setQuestions(templateQuestions);
    setInstructions(freshInstructions);
    setAppliedFontSnapshot(freshSnapshot);
    setPaperFontOverride(undefined);
    setEditingPaperId(newId);

    const paper = buildCurrentPaperObject({
      id: newId,
      paperLanguage,
      instructions: freshInstructions,
      appliedFontSnapshot: freshSnapshot,
      paperFontOverride: undefined,
      questions: templateQuestions,
      totalMarks: templateQuestions.reduce((acc, q) => acc + q.marks, 0),
    });

    StorageService.addExamPaper(paper);
    setSavedPapers(
      StorageService.getExamPapers().filter((p) => p.semester === activeSemester)
    );
    showToast(
      `Generated & saved ${PAPER_LANGUAGES_META[paperLanguage].label} ${activeSemester} paper with Paper Font Settings!`
    );
  };

  // Button 2: Edit Paper
  const handleFocusEditPaper = () => {
    editorSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    showToast('Edit mode active: modify any question, options, marks, or paper font override below.');
  };

  // Button 3: Delete Current / Clear Paper
  const handleDeleteCurrentPaper = () => {
    setQuestions([]);
    setEditingPaperId(null);
    showToast('Cleared current paper questions. Click "1. Create Paper" to generate a new template.');
  };

  // Button 4: Export PDF & Doc (Matches Print Preview & Selected Paper Fonts 100%)
  const handleExportPdfAndDoc = async () => {
    setIsExporting(true);
    try {
      const paper = buildCurrentPaperObject();
      const html = await buildStandalonePaperHtmlAsync(paper);
      const title = `${paper.semester}_${paper.className}_${paper.subject.split(' ')[0]}_${paperLanguage.toUpperCase()}`;

      const pdfRes = await exportVisualHtmlToPdf(title, html, {
        orientation: 'portrait',
        includeHeader: false,
        subFolder: 'GPS Chambai/PDF & Print Records/Export PDF',
        moduleName: 'EXAMINATION Module',
      });

      const docRes = exportAndSaveWordDoc(title, html, {
        folderSubPath: 'PDF & Print Records/Export PDF',
        moduleSource: 'EXAMINATION Module',
      });

      showToast(
        `Saved PDF (${pdfRes.filename}) and Word DOC (${docRes.filename}) with ${langMeta.label} Paper Fonts!`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleSavePdfOnly = async () => {
    setIsExporting(true);
    try {
      const paper = buildCurrentPaperObject();
      const html = await buildStandalonePaperHtmlAsync(paper);
      const title = `${paper.semester}_${paper.className}_${paper.subject.split(' ')[0]}_${paperLanguage.toUpperCase()}`;
      const pdfRes = await exportVisualHtmlToPdf(title, html, {
        orientation: 'portrait',
        includeHeader: false,
        subFolder: 'GPS Chambai/PDF & Print Records/Export PDF',
        moduleName: 'EXAMINATION Module',
      });
      showToast(`Saved Examination Paper PDF (${pdfRes.filename}) to ${pdfRes.folderPath}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveDocOnly = async () => {
    setIsExporting(true);
    try {
      const paper = buildCurrentPaperObject();
      const html = await buildStandalonePaperHtmlAsync(paper);
      const title = `${paper.semester}_${paper.className}_${paper.subject.split(' ')[0]}_${paperLanguage.toUpperCase()}`;
      const docRes = exportAndSaveWordDoc(title, html, {
        folderSubPath: 'PDF & Print Records/Export PDF',
        moduleSource: 'EXAMINATION Module',
      });
      showToast(`Saved Examination Paper DOC (${docRes.filename}) to ${docRes.folderPath}`);
    } finally {
      setIsExporting(false);
    }
  };

  // Button 5: Print / Print Preview
  const handlePrintPreview = async () => {
    const paper = buildCurrentPaperObject();
    const html = await buildStandalonePaperHtmlAsync(paper);
    printHtmlDocument(
      `${paper.semester} - ${paper.className} - ${paper.subject}`,
      html,
      false,
      false
    );
  };

  const handleDirectPrintPaper = async () => {
    const paper = buildCurrentPaperObject();
    const html = await buildStandalonePaperHtmlAsync(paper);
    executeIframePrint(html, `${paper.semester}_${paper.subject}`);
  };

  // Button 6: Share Paper (Exact Visual PDF with Paper Fonts)
  const handleSharePaper = async () => {
    setIsExporting(true);
    try {
      const paper = buildCurrentPaperObject();
      const html = await buildStandalonePaperHtmlAsync(paper);
      const title = `${paper.semester} - ${paper.className} - ${paper.subject}`;
      const canvas = await renderHtmlOrElementToVisualCanvas(html, 'portrait');
      const pdfBlob = canvasToPdfBlob(canvas, 'portrait');
      const safeName = `${title.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      await shareDocumentOrFile({
        title,
        text: `${title} (${paper.totalMarks} Marks) — GPS Chambai Kohat (EMIS: 16454)`,
        fileBlob: pdfBlob,
        filename: safeName,
        mimeType: 'application/pdf',
      });
      showToast('Shared Examination Paper PDF with Paper Fonts!');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSavePaperToDb = () => {
    const snapshotToSave =
      appliedFontSnapshot || PaperFontSettingsService.getForLanguage(paperLanguage);
    const paper = buildCurrentPaperObject({
      appliedFontSnapshot: snapshotToSave,
    });
    setAppliedFontSnapshot(snapshotToSave);
    setEditingPaperId(paper.id);
    StorageService.addExamPaper(paper);
    setSavedPapers(
      StorageService.getExamPapers().filter((p) => p.semester === activeSemester)
    );
    showToast('Examination paper & typography snapshot saved to database!');
  };

  const handleExportJpg = async () => {
    setIsExporting(true);
    try {
      const paper = buildCurrentPaperObject();
      const html = await buildStandalonePaperHtmlAsync(paper);
      const safeName = `${paper.semester.replace(/\s+/g, '_')}_${paper.className.replace(
        /[^a-zA-Z0-9]/g,
        '_'
      )}_${paper.subject.split(' ')[0]}_${paperLanguage.toUpperCase()}.jpg`;
      const saved = await exportVisualHtmlToJpg(
        `${paper.semester} - ${paper.subject}`,
        html,
        {
          orientation: 'portrait',
          includeHeader: false,
          customFileName: safeName,
          subFolder: 'GPS Chambai/PDF & Print Records/Export PDF',
          moduleName: 'EXAMINATION Module',
        }
      );
      showToast(`High-Res Exam Paper JPG (${saved.filename}) saved with ${langMeta.label} Paper Fonts!`);
    } finally {
      setIsExporting(false);
    }
  };

  const clsMeta =
    OFFICIAL_SIX_CLASSES.find((c) => c.kpSubjectDropdownLabel === selectedClassLabel) ||
    OFFICIAL_SIX_CLASSES[0];

  useModuleBottomActions(
    'semester_exam',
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
        id: 'exam_paper_fonts',
        label: 'Paper Fonts',
        labelUr: 'پیپر فونٹس',
        icon: <Type size={15} />,
        variant: activeTab === 'paper_font_settings' ? 'primary' : 'secondary',
        active: activeTab === 'paper_font_settings',
        onClick: () =>
          setActiveTab((t) => (t === 'paper_font_settings' ? activeSemester : 'paper_font_settings')),
      },
      {
        id: 'exam_print_preview',
        label: 'Preview',
        labelUr: 'پریویو',
        icon: <Eye size={15} />,
        variant: 'warning',
        onClick: () => void handlePrintPreview(),
      },
      {
        id: 'exam_direct_print',
        label: 'Print',
        labelUr: 'پرنٹ',
        icon: <Printer size={15} />,
        variant: 'primary',
        onClick: () => void handleDirectPrintPaper(),
      },
      {
        id: 'exam_save_pdf',
        label: 'Save PDF',
        labelUr: 'پی ڈی ایف',
        icon: <Download size={15} />,
        variant: 'danger',
        onClick: () => void handleSavePdfOnly(),
      },
      {
        id: 'exam_save_doc',
        label: 'Save DOCX',
        labelUr: 'ورڈ',
        icon: <FileSpreadsheet size={15} />,
        variant: 'info',
        onClick: () => void handleSaveDocOnly(),
        overflowOnly: true,
      },
      {
        id: 'exam_save_db',
        label: 'Save Paper',
        labelUr: 'محفوظ',
        icon: <Save size={15} />,
        variant: 'success',
        onClick: handleSavePaperToDb,
        overflowOnly: true,
      },
      {
        id: 'exam_save_jpg',
        label: 'Export JPG',
        labelUr: 'تصویر',
        icon: <ImageIcon size={15} />,
        variant: 'secondary',
        onClick: () => void handleExportJpg(),
        overflowOnly: true,
      },
    ],
    [activeTab, activeSemester, selectedClassLabel, paperLanguage, lang, questions.length]
  );

  const activeOverrideFont: RegisteredFont | null = useMemo(() => {
    const id = paperFontOverride?.fontId || cfg.fontId;
    return id ? allFonts.find((f) => f.id === id) || null : null;
  }, [paperFontOverride?.fontId, cfg.fontId, allFonts]);

  return (
    <div data-testid="examination-module-screen" className="p-3.5 space-y-4 pb-8 animate-fade-in">
      {/* Top Bar: Unified EXAMINATION Module */}
      <div
        className="rounded-3xl p-4 text-white shadow-lg gps-module-header"
        style={{
          background:
            activeTab === 'paper_font_settings'
              ? 'linear-gradient(135deg, #1E293B 0%, #065F46 100%)'
              : activeSemester === '1st Semester Exam'
              ? 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)'
              : 'linear-gradient(135deg, #9333EA 0%, #6B21A8 100%)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 w-full">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-widest bg-black/20 px-2.5 py-0.5 rounded-full inline-block max-w-full truncate">
              Unified Examination Suite • EN / UR / PS / AR Paper Fonts
            </span>
            <h2 className="text-lg font-black tracking-tight mt-0.5 truncate">
              {lang === 'ur' ? 'امتحانات (EXAMINATION)' : 'EXAMINATION & PAPER GENERATOR'}
            </h2>
          </div>

          <button
            type="button"
            data-testid="open-paper-font-settings-btn"
            onClick={() =>
              setActiveTab((t) =>
                t === 'paper_font_settings' ? activeSemester : 'paper_font_settings'
              )
            }
            className={`px-3.5 py-2 rounded-2xl text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition-all ${
              activeTab === 'paper_font_settings'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
            }`}
          >
            <Type size={15} />
            <span>
              {activeTab === 'paper_font_settings'
                ? 'Back to Exam Paper'
                : 'Paper Font Settings'}
            </span>
          </button>
        </div>
      </div>

      {/* 3 MAIN TABS: 1st Semester | 2nd Semester | Paper Font Settings */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 bg-slate-200 dark:bg-slate-800 p-1.5 rounded-2xl">
        <button
          type="button"
          data-testid="exam-tab-1st"
          onClick={() => {
            setActiveSemester('1st Semester Exam');
            setActiveTab('1st Semester Exam');
          }}
          className={`gps-btn border-transparent ${
            activeTab === '1st Semester Exam'
              ? 'bg-teal-700 text-white shadow-md'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60'
          }`}
        >
          1. 1st Semester (پہلا سمسٹر)
        </button>
        <button
          type="button"
          data-testid="exam-tab-2nd"
          onClick={() => {
            setActiveSemester('2nd Semester Exam');
            setActiveTab('2nd Semester Exam');
          }}
          className={`gps-btn border-transparent ${
            activeTab === '2nd Semester Exam'
              ? 'bg-purple-700 text-white shadow-md'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60'
          }`}
        >
          2. 2nd Semester (دوسرا سمسٹر)
        </button>
        <button
          type="button"
          data-testid="exam-tab-paper-fonts"
          onClick={() => setActiveTab('paper_font_settings')}
          className={`gps-btn border-transparent flex items-center justify-center gap-1.5 ${
            activeTab === 'paper_font_settings'
              ? 'bg-slate-900 text-amber-300 shadow-md'
              : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-white/60'
          }`}
        >
          <Type size={15} />
          <span>Paper Font Settings</span>
        </button>
      </div>

      {statusBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* MODULE 2: SEPARATE PAPER FONT SETTINGS VIEW */}
      {activeTab === 'paper_font_settings' ? (
        <PaperFontSettingsPanel
          fonts={allFonts}
          initialLanguage={paperLanguage}
          onSettingsChanged={() => setPaperSettingsRev((r) => r + 1)}
          onBackToEditor={() => setActiveTab(activeSemester)}
          onToast={showToast}
        />
      ) : (
        <>
          {/* 6 REQUIRED PAPER CREATION ACTION BUTTONS */}
          <div className="bg-white rounded-3xl p-3.5 border-2 border-slate-900 shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                {activeSemester} • Paper Creation &amp; Export Controls
              </div>
              {isExporting && (
                <span className="text-[10px] font-black text-emerald-700 animate-pulse">
                  Embedding paper fonts &amp; rendering export...
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <button
                type="button"
                data-testid="exam-create-paper-btn"
                onClick={handleCreateGeneratePaper}
                className="gps-btn gps-btn-full bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600 shadow-sm"
              >
                <Plus size={16} />
                <span>1. Create Paper</span>
              </button>

              <button
                type="button"
                onClick={handleFocusEditPaper}
                className="gps-btn gps-btn-full bg-sky-600 hover:bg-sky-500 text-white border-sky-600 shadow-sm"
              >
                <Edit3 size={16} />
                <span>2. Edit Paper</span>
              </button>

              <button
                type="button"
                onClick={handleDeleteCurrentPaper}
                className="gps-btn gps-btn-full bg-rose-600 hover:bg-rose-500 text-white border-rose-600 shadow-sm"
              >
                <Trash2 size={16} />
                <span>3. Delete</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportPdfAndDoc()}
                className="gps-btn gps-btn-full bg-blue-700 hover:bg-blue-600 disabled:opacity-60 text-white border-blue-700 shadow-sm"
              >
                <Download size={16} />
                <span>4. Export PDF, Doc</span>
              </button>

              <button
                type="button"
                data-testid="exam-print-preview-btn"
                onClick={() => void handlePrintPreview()}
                className="gps-btn gps-btn-full bg-slate-900 hover:bg-slate-800 text-white border-slate-900 shadow-sm"
              >
                <Printer size={16} />
                <span>5. Print / Preview</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleSharePaper()}
                className="gps-btn gps-btn-full bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 border-amber-500 shadow-sm"
              >
                <Share2 size={16} />
                <span>6. Share</span>
              </button>
            </div>
          </div>

          {/* Exam Paper Header & 4-Language Selector */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3.5">
            <div className="gps-module-header border-b border-slate-100 pb-2.5 flex-wrap gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Official Paper Header &amp; Language ({activeSemester})
                </h3>
                <p className="text-sm font-black text-emerald-800">
                  GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT (EMIS: 16454)
                </p>
              </div>

              {/* 4-Language Paper Selector (EN / UR / PS / AR) */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Paper Language">
                <span className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1 mr-1">
                  <Languages size={12} />
                  Paper Language:
                </span>
                {PAPER_LANGUAGE_ORDER.map((code) => {
                  const m = PAPER_LANGUAGES_META[code];
                  const active = paperLanguage === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      data-testid={`exam-paper-lang-btn-${code}`}
                      onClick={() => handleSelectPaperLanguage(code)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-700 border-emerald-700 text-white shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      {m.label} {code !== 'en' ? `(${m.direction.toUpperCase()})` : '(LTR)'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  1. Select Class
                </label>
                <select
                  value={selectedClassLabel}
                  onChange={(e) => setSelectedClassLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {OFFICIAL_SIX_CLASSES.map((c) => (
                    <option key={c.id} value={c.kpSubjectDropdownLabel}>
                      {c.kpSubjectDropdownLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  2. Paper / Subject
                </label>
                <select
                  value={selectedSubjectLabel}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {getSubjectsForClass(selectedClassLabel).map((b) => (
                    <option key={b.id} value={b.fullLabel}>
                      {b.fullLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-[11px] font-black text-slate-700">
                    3. Student Name (Optional)
                  </label>
                  <span className="text-[10px] font-bold text-emerald-700">
                    Class Students: {classStudents.length}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <select
                    value=""
                    onChange={(e) => {
                      const st = classStudents.find((s) => s.id === e.target.value);
                      if (st) {
                        setStudentNameField(
                          `${st.name} S/O ${st.fatherName} (Roll #${st.rollNo || st.admissionNo})`
                        );
                      }
                    }}
                    aria-label="Fill from admitted class student"
                    className="w-full px-2.5 py-1.5 min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
                  >
                    <option value="">
                      -- Pick Admitted Student ({classStudents.length}) --
                    </option>
                    {classStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} S/O {st.fatherName} (Roll #{st.rollNo || st.admissionNo})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={studentNameField}
                    onChange={(e) => setStudentNameField(e.target.value)}
                    placeholder="Blank for printable line"
                    className="w-full px-3 py-2 min-h-[44px] rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  4. Date &amp; Time Allowed
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <FormattedDateInput
                    value={examDate}
                    onChange={(val) => setExamDate(val)}
                    aria-label="Exam Date"
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  />
                  <input
                    type="text"
                    value={timeAllowed}
                    onChange={(e) => setTimeAllowed(e.target.value)}
                    placeholder="2 Hours"
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            {/* Editable Instructions */}
            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                5. Paper Instructions ({langMeta.label} • {cfg.instructionsFontSizePt} pt)
              </label>
              <input
                type="text"
                dir={cfg.textDirection}
                lang={paperLanguage}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                style={{ fontFamily: resolvedPrimary.fontFamilyStack }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            {/* Per-Paper Quick Font Override Bar (Priority Tier 1) */}
            <div
              data-testid="exam-per-paper-font-bar"
              className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Type size={14} className="text-emerald-700" />
                  <span className="text-[11px] font-black text-slate-900">
                    Active Paper Font ({langMeta.label}):
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    {resolvedPrimary.selectedFontName}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-900 text-white">
                    {cfg.fontSizePt} pt • {cfg.isBold ? (resolvedPrimary.boldVariantUsed ? 'Bold File' : 'Bold') : 'Regular'}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900">
                    Source:{' '}
                    {resolvedPrimary.sourceTier === 'paper_override'
                      ? 'This Paper Override'
                      : resolvedPrimary.sourceTier === 'paper_snapshot'
                      ? 'Saved Paper Snapshot'
                      : resolvedPrimary.sourceTier === 'paper_language_setting'
                      ? `${langMeta.label} Paper Font Settings`
                      : resolvedPrimary.sourceTier === 'global_font_manager'
                      ? 'Global Font Manager'
                      : 'App Default'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {appliedFontSnapshot && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedFontSnapshot(undefined);
                        setPaperFontOverride(undefined);
                        showToast(`Applied latest ${langMeta.label} Paper Font Settings to this paper.`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw size={11} />
                      <span>Use Latest {langMeta.label} Settings</span>
                    </button>
                  )}
                  {paperFontOverride && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaperFontOverride(undefined);
                        showToast('Cleared per-paper override.');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      <span>Clear Override</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('paper_font_settings')}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[10px] font-black cursor-pointer"
                  >
                    Open Full Paper Font Settings →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                <div className="md:col-span-5">
                  <ModuleFontSelector
                    label={`Override Font for This Paper Only (${langMeta.label})`}
                    value={paperFontOverride?.fontId || ''}
                    fonts={allFonts}
                    defaultLabel={`Inherit ${langMeta.label} Paper Font (${resolvedPrimary.selectedFontName})`}
                    preferUrduFirst={paperLanguage !== 'en'}
                    testId="exam-per-paper-font-select"
                    onChange={(fontId) => updatePaperOverride({ fontId: fontId || undefined })}
                  />
                </div>
                <div className="md:col-span-7">
                  <FontStyleToolbar
                    label="Quick Per-Paper Bold & Font Size Override"
                    isBold={cfg.isBold}
                    onToggleBold={(isBold) => updatePaperOverride({ isBold })}
                    fontSizePt={cfg.fontSizePt}
                    onChangeFontSizePt={handleScalePaperOverrideBasePt}
                    selectedFont={activeOverrideFont}
                    allFonts={allFonts}
                    compact
                    testIdPrefix="exam-per-paper-toolbar"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Add Question Builder (Supports Mixed Language + Optional MCQ Options) */}
          <form
            onSubmit={handleAddQuestion}
            className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Add Question to Paper (9 Categories • Mixed Language Supported)
              </h3>
              <span
                className="text-xs font-black px-2.5 py-0.5 rounded-full text-white"
                style={{ backgroundColor: getClassHexColor(clsMeta.id) }}
              >
                Total Marks: {totalMarks}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Question Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ExamQuestionCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                >
                  {NINE_QUESTION_CATEGORIES.map((cat) => (
                    <option key={cat.category} value={cat.category}>
                      {cat.category} — ({cat.urdu})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-700 mb-1">
                  Marks for Question
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newQuestionMarks}
                  onChange={(e) => setNewQuestionMarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Question Text ({langMeta.label} • Inline English/Arabic/Urdu/Pashto auto-isolated, or use [ar]...[/ar] / [en]...[/en])
              </label>
              <textarea
                rows={2}
                dir={cfg.textDirection}
                lang={paperLanguage}
                value={newQuestionText}
                onChange={(e) => setNewQuestionText(e.target.value)}
                style={{
                  fontFamily: resolvedPrimary.fontFamilyStack,
                  lineHeight: cfg.lineSpacing,
                }}
                placeholder={langMeta.sampleQuestion}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-black text-slate-700 mb-1">
                Optional MCQ Options (separate with | or new lines — styled with Options {cfg.optionsFontSizePt} pt)
              </label>
              <input
                type="text"
                dir={cfg.textDirection}
                lang={paperLanguage}
                value={newQuestionOptionsText}
                onChange={(e) => setNewQuestionOptionsText(e.target.value)}
                placeholder={langMeta.sampleOptions.join(' | ')}
                style={{ fontFamily: resolvedPrimary.fontFamilyStack }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              />
            </div>

            <button
              type="submit"
              className="gps-btn gps-btn-full bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
            >
              <Plus size={16} />
              <span>Add Question to Examination Paper</span>
            </button>
          </form>

          {/* LIVE PRINTABLE EXAMINATION PAPER PREVIEW & EDITOR (Uses Exact Paper Language Font Settings) */}
          <div
            ref={editorSectionRef}
            data-testid="exam-live-paper-sheet"
            data-paper-font-controlled="true"
            data-paper-lang={paperLanguage}
            data-preserve-light="true"
            dir={cfg.textDirection}
            lang={paperLanguage}
            style={{
              fontFamily: resolvedPrimary.fontFamilyStack,
              fontSize: `${cfg.fontSizePt}pt`,
              fontWeight: resolvedPrimary.fontWeight,
              lineHeight: cfg.lineSpacing,
              textAlign: cfg.textAlign,
              letterSpacing: isRtl ? '0px' : undefined,
            }}
            className="bg-white rounded-3xl p-5 border-2 border-slate-900 shadow-md text-slate-950 space-y-4"
          >
            {/* School & Paper Title Header */}
            <div
              className="text-center border-b-2 border-slate-900 pb-3"
              style={{ marginBottom: `${cfg.paragraphSpacingPt}pt` }}
            >
              <div
                style={{
                  fontSize: `${Math.min(36, cfg.headingFontSizePt + 2)}pt`,
                  fontWeight: 800,
                  lineHeight: Math.max(1.35, cfg.lineSpacing * 0.9),
                }}
                className="text-emerald-950 tracking-tight"
              >
                {langMeta.labels.schoolHeader}
              </div>
              <div
                style={{
                  fontSize: `${cfg.headingFontSizePt}pt`,
                  fontWeight: 700,
                  lineHeight: Math.max(1.35, cfg.lineSpacing * 0.92),
                }}
                className="text-slate-900 mt-1"
              >
                {activeSemester} — {renderMixedLanguageSpans(selectedSubjectLabel, paperLanguage, resolvedByLang, cfg.headingFontSizePt)}
              </div>

              <div
                className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200 mt-2"
                style={{
                  fontSize: `${Math.max(9, cfg.fontSizePt - 1)}pt`,
                  textAlign: isRtl ? 'right' : 'left',
                }}
              >
                <div>
                  <strong>{langMeta.labels.studentName}:</strong>{' '}
                  {studentNameField || '_________________'}
                </div>
                <div>
                  <strong>{langMeta.labels.className}:</strong> {clsMeta.displayName}
                </div>
                <div>
                  <strong>{langMeta.labels.timeAllowed}:</strong> {timeAllowed}
                </div>
                <div>
                  <strong>{langMeta.labels.date}:</strong> {DateFormatter.format(examDate)} |{' '}
                  <strong>
                    {langMeta.labels.totalMarks}: {totalMarks}
                  </strong>
                </div>
              </div>
            </div>

            {/* Instructions Banner */}
            <div
              className="bg-emerald-50/70 border border-emerald-400 rounded-xl px-3.5 py-2 text-slate-900"
              style={{
                fontSize: `${cfg.instructionsFontSizePt}pt`,
                fontWeight: cfg.isBold ? resolvedPrimary.fontWeight : 600,
                lineHeight: cfg.lineSpacing,
                marginBottom: `${cfg.paragraphSpacingPt}pt`,
              }}
            >
              <strong>{langMeta.labels.instructions}:</strong>{' '}
              {renderMixedLanguageSpans(
                instructions,
                paperLanguage,
                resolvedByLang,
                cfg.instructionsFontSizePt
              )}
            </div>

            {/* Questions List (Both Rendered Preview + Inline Editable Controls) */}
            <div className="space-y-3">
              {questions.map((q, index) => (
                <div
                  key={q.id}
                  style={{ marginBottom: `${cfg.paragraphSpacingPt}pt` }}
                  className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      style={{
                        fontSize: `${cfg.questionFontSizePt}pt`,
                        fontWeight: 700,
                      }}
                      className="text-emerald-900"
                    >
                      {langMeta.labels.questionPrefix(index + 1)}:{' '}
                      <span
                        style={{ fontSize: `${Math.max(9, cfg.questionFontSizePt - 1.5)}pt` }}
                        className="text-slate-600"
                      >
                        [{q.category}]
                      </span>
                    </span>

                    <div className="gps-icon-bar" dir="ltr">
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 text-[11px] font-black font-sans">
                        <span>Marks:</span>
                        <input
                          type="number"
                          value={q.marks}
                          onChange={(e) =>
                            handleUpdateQuestionMarks(q.id, Number(e.target.value))
                          }
                          className="w-12 text-center font-black text-slate-900 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(index, -1)}
                        disabled={index === 0}
                        className="gps-btn-icon bg-white hover:bg-slate-100 text-slate-700 border-slate-200 disabled:opacity-40"
                        aria-label="Move Up"
                        title="Move Up"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(index, 1)}
                        disabled={index === questions.length - 1}
                        className="gps-btn-icon bg-white hover:bg-slate-100 text-slate-700 border-slate-200 disabled:opacity-40"
                        aria-label="Move Down"
                        title="Move Down"
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                        aria-label="Delete Question"
                        title="Delete Question"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Rendered Mixed-Language Question Preview */}
                  <div
                    style={{
                      fontSize: `${cfg.questionFontSizePt}pt`,
                      fontWeight: resolvedPrimary.fontWeight,
                      lineHeight: cfg.lineSpacing,
                      textAlign: cfg.textAlign,
                    }}
                    className="text-slate-950 whitespace-pre-line px-1"
                  >
                    {renderMixedLanguageSpans(
                      q.questionText || q.text || '',
                      paperLanguage,
                      resolvedByLang,
                      cfg.questionFontSizePt
                    )}
                  </div>

                  {/* Rendered MCQ Options Preview */}
                  {q.options && q.options.length > 0 && (
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 px-2 pt-1"
                      style={{
                        fontSize: `${cfg.optionsFontSizePt}pt`,
                        fontWeight: resolvedPrimary.fontWeight,
                        lineHeight: cfg.lineSpacing,
                      }}
                    >
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="text-slate-800">
                          {renderMixedLanguageSpans(
                            opt,
                            paperLanguage,
                            resolvedByLang,
                            cfg.optionsFontSizePt
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Question Text Editor */}
                  <textarea
                    rows={2}
                    dir={cfg.textDirection}
                    lang={paperLanguage}
                    value={q.questionText || ''}
                    onChange={(e) => handleUpdateQuestionText(q.id, e.target.value)}
                    style={{
                      fontFamily: resolvedPrimary.fontFamilyStack,
                      fontSize: `${Math.min(18, cfg.questionFontSizePt)}pt`,
                      fontWeight: resolvedPrimary.fontWeight,
                      lineHeight: cfg.lineSpacing,
                    }}
                    className="w-full p-2 rounded-xl bg-white border border-slate-200 text-slate-900"
                  />

                  {/* Inline MCQ Options Editor */}
                  <input
                    type="text"
                    dir={cfg.textDirection}
                    lang={paperLanguage}
                    value={(q.options || []).join(' | ')}
                    onChange={(e) => handleUpdateQuestionOptions(q.id, e.target.value)}
                    placeholder="Optional MCQ options separated by |"
                    style={{ fontFamily: resolvedPrimary.fontFamilyStack }}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-dashed border-slate-300 text-xs text-slate-700"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Saved Papers for Current Semester Tab (Preserves Saved Typography Snapshots) */}
          {savedPapers.length > 0 && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                Saved {activeSemester} Papers ({savedPapers.length})
              </h4>
              <div
                className={
                  viewMode === 'grid' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2'
                }
              >
                {savedPapers.map((p) => {
                  const pLang = PaperFontSettingsService.inferPaperLanguage(p);
                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        editingPaperId === p.id
                          ? 'bg-emerald-50/70 border-emerald-500'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">
                            {p.className} — {p.subject}
                          </span>
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-slate-900 text-white">
                            {PAPER_LANGUAGES_META[pLang].label}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">
                          {p.questions.length} Questions • Marks: {p.totalMarks} • {DateFormatter.format(p.examDate)}
                          {p.appliedFontSnapshot
                            ? ` • ${p.appliedFontSnapshot.fontSizePt}pt${
                                p.appliedFontSnapshot.isBold ? ' Bold' : ''
                              }`
                            : ''}
                        </div>
                      </div>
                      <div className="gps-icon-bar shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            loadPaperIntoEditor(p);
                            showToast(`Loaded "${p.subject}" with its preserved typography.`);
                          }}
                          className="gps-btn gps-btn-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
                        >
                          <FileText size={15} />
                          <span>Load</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            StorageService.deleteExamPaper(p.id);
                            setSavedPapers(
                              StorageService.getExamPapers().filter(
                                (x) => x.semester === activeSemester
                              )
                            );
                          }}
                          className="gps-btn-icon bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200"
                          aria-label="Delete Saved Paper"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
