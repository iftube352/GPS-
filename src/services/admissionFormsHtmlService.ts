import { Student } from '../types';
import { getClassHexColor, getClassMetaByIdOrName } from '../utils/classColors';
import {
  formatAgeYearsOnly,
  getAdmissionClassDisplayName,
  normalizeEnrolmentType,
} from '../utils/studentAgeAndFormat';
import {
  StudentAttendanceSummary,
  StudentExaminationSummary,
  extract13DigitBoxes,
  formatDateDDMMYYYY,
  formatDateOfBirthInWordsEn,
  formatDateOfBirthInWordsUr,
} from './studentAcademicService';
import {
  OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH,
  getAdmFormStudentPlaceholderSvgHtml,
  getStudentProfileGraduatePlaceholderSvgHtml,
} from '../components/common/StudentFormPhotoControls';

// Cache preloaded data URL and class-colored variants for the original BLUE school logo
// (/assets/aistudio/20260903_200806_592cee2e.png) so ADM FORM, STUDENT PROFILE,
// Print Preview, PDF Export, and JPG Export always render the exact original logo
// adapted to the student's assigned class color without altering the asset file on disk.
let cachedOfficialSchoolLogoDataUrl: string | null = null;
const cachedClassColoredLogoMap: Record<string, string> = {};
const logoAdaptationListeners = new Set<() => void>();

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean, 16);
  if (Number.isNaN(num) || clean.length !== 6) return [0, 56, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function generateClassColoredLogoFromImage(img: HTMLImageElement, targetHex: string): string {
  const normHex = targetHex.toUpperCase();
  if (cachedClassColoredLogoMap[normHex]) {
    return cachedClassColoredLogoMap[normHex];
  }
  try {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const imageData = ctx.getImageData(0, 0, size, size);
    const data = imageData.data;
    const [tr, tg, tb] = hexToRgbTuple(normHex);

    // The original BLUE logo consists of royal blue (#002BFF) and white (#FFFFFF) with anti-aliased edges.
    // For each pixel, measure how much "blue ink" vs "white background" it contains and blend smoothly
    // between the student's assigned class color (tr, tg, tb) and white (255, 255, 255).
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // In the original blue-and-white logo, white pixels have high R & G (~255),
      // while blue logo elements have low R & G (~0-45) and high B.
      const minRG = Math.min(r, g);
      const whiteness = minRG / 255; // 1.0 = pure white, 0.0 = pure logo ink
      const inkWeight = 1 - whiteness;

      if (inkWeight > 0.03) {
        data[i] = Math.round(255 * whiteness + tr * inkWeight);
        data[i + 1] = Math.round(255 * whiteness + tg * inkWeight);
        data[i + 2] = Math.round(255 * whiteness + tb * inkWeight);
      }
    }

    ctx.putImageData(imageData, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    cachedClassColoredLogoMap[normHex] = dataUrl;
    return dataUrl;
  } catch {
    return cachedOfficialSchoolLogoDataUrl || OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH;
  }
}

export function subscribeSchoolLogoReady(listener: () => void): () => void {
  logoAdaptationListeners.add(listener);
  return () => {
    logoAdaptationListeners.delete(listener);
  };
}

let logoPreloadStarted = false;

export function preloadOfficialSchoolLogoDataUrl(): void {
  if (logoPreloadStarted || typeof window === 'undefined') return;
  logoPreloadStarted = true;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 512, 512);
        cachedOfficialSchoolLogoDataUrl = canvas.toDataURL('image/png');
      }
      // Pre-generate all 6 official class color variants of the BLUE school logo
      ['#00B050', '#00B0F0', '#FFC000', '#FF3399', '#CC00CC', '#FF0000', '#475569'].forEach(
        (hex) => {
          generateClassColoredLogoFromImage(img, hex);
        }
      );
      logoAdaptationListeners.forEach((cb) => cb());
    } catch {
      // ignore canvas fallback errors
    }
  };
  img.src = OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH;
}

// Kick off preload immediately in browser context
if (typeof window !== 'undefined') {
  preloadOfficialSchoolLogoDataUrl();
}

export function getOfficialSchoolLogoSrc(classHex?: string): string {
  if (classHex) {
    const norm = classHex.toUpperCase();
    if (cachedClassColoredLogoMap[norm]) {
      return cachedClassColoredLogoMap[norm];
    }
  }
  return cachedOfficialSchoolLogoDataUrl || OFFICIAL_ORIGINAL_SCHOOL_LOGO_PATH;
}

export const DEFAULT_ADM_FORM_LABELS_EN: Record<string, string> = {
  schoolTitle: 'GOVT. PRIMARY SCHOOL',
  schoolSubTitle: 'CHAMBAI KOHAT',
  formTitle: 'ADMISSION FORM',
  admissionNo: 'Admission No.',
  studentId: 'Student ID',
  studentName: 'Student Name',
  fatherName: "Father's Name",
  dobFigures: 'Date of Birth (Figures)',
  dobWords: '(In Words)',
  age: 'Age',
  bFormNo: 'Form "B" No.',
  male: 'Boy',
  female: 'Girl',
  fatherCnic: "Father's CNIC No.",
  mobileNo: 'Mobile No.',
  fatherJob: 'Father / Guardian Occupation',
  fatherSalary: 'Father / Guardian Income',
  religion: 'Religion',
  nation: 'Nation / Tribe',
  permanentAddress: 'Permanent Address',
  currentAddress: 'Current Address',
  declarationTitle: 'Declaration by Parent / Guardian',
  declarationBody:
    'I solemnly declare that the particulars entered above regarding my child are true and correct. I undertake to abide by all rules and regulations of the school and extend full cooperation in my child’s education. In case my son/daughter violates school discipline, the school administration shall have full authority to take disciplinary action and I shall accept every decision in the best interest of the institution.',
  parentSignature: 'Parent / Guardian Signature',
  enrFresh: 'Fresh Admission',
  enrGovt: 'From Govt. School',
  enrPrivate: 'From Private School',
  enrReadmission: 'Re-admission',
  admissionDate: 'Admission Date',
  classLabel: 'Class',
  rollNo: 'Roll No.',
  admissionFee: 'Admission Fee',
  headSignature: 'Head Teacher Signature',
  inchargeSignature: 'Incharge Signature',
  footerDesigner: 'Design by Muhammad Irfan   Mobile # 0336 9053352',
};

export const DEFAULT_ADM_FORM_LABELS_UR: Record<string, string> = {
  schoolTitle: 'گورنمنٹ پرائمری سکول',
  schoolSubTitle: 'چمبئی کوہاٹ',
  formTitle: 'داخلہ فارم',
  admissionNo: 'داخلہ نمبر',
  studentId: 'طالب علم آئی ڈی',
  studentName: 'نام طالب علم',
  fatherName: 'ولدیت',
  dobFigures: 'تاریخ پیدائش (ہندسوں میں)',
  dobWords: '(لفظوں میں)',
  age: 'عمر',
  bFormNo: 'فارم "ب" نمبر',
  male: 'لڑکا',
  female: 'لڑکی',
  fatherCnic: 'والد کا شناختی کارڈ نمبر',
  mobileNo: 'موبائل نمبر',
  fatherJob: 'والد/سرپرست کا پیشہ',
  fatherSalary: 'والد/سرپرست کی آمدنی',
  religion: 'مذہب',
  nation: 'قوم',
  permanentAddress: 'مستقل پتہ',
  currentAddress: 'موجودہ پتہ',
  declarationTitle: 'اقرار نامہ والدین/سرپرست',
  declarationBody:
    'جو کوائف بچے کے متعلق درج ہیں وہ درست ہیں۔ اور میں ادارہ کے تمام اصول و ضوابط کی پابندی کرنے اور بچے کی تعلیم کے سلسلے میں بھرپور تعاون کرونگا/کرونگی۔ اگر میرا لڑکا/لڑکی ادارہ کے قواعد و ضوابط کی خلاف ورزی کا مرتکب ہو تو انتظامیہ ادارہ کو اس کے خلاف تادیبی کاروائی کرنے کا مکمل حق حاصل ہوگا۔ اور میں ادارہ ہذا کے مفاد میں ہر فیصلہ قبول کرونگا/کرونگی۔',
  parentSignature: 'دستخط والدین / سرپرست',
  enrFresh: 'فریش داخلہ',
  enrGovt: 'گورنمنٹ سکول سے',
  enrPrivate: 'پرائیویٹ سکول سے',
  enrReadmission: 'دوبارہ داخلہ',
  admissionDate: 'تاریخ داخلہ',
  classLabel: 'جماعت',
  rollNo: 'رول نمبر',
  admissionFee: 'داخلہ فیس',
  headSignature: 'دستخط رئیس مدرسہ',
  inchargeSignature: 'دستخط انچارج',
  footerDesigner: 'Design by Muhammad Irfan   Mobile # 0336 9053352',
};

function esc(value?: string | number | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getReadableTextOnBanner(hex: string): string {
  return hex.toUpperCase() === '#FFC000' ? '#0F172A' : '#FFFFFF';
}

/**
 * Renders 13 contiguous connected digit boxes matching ADM_FORM_0fcddd05.pdf
 * (Form "B" No. & Father CNIC No. on ADM FORM have joined borders).
 */
function renderContiguous13BoxesHtml(raw: string | undefined, borderColor: string): string {
  const digits = extract13DigitBoxes(raw);
  const cells = digits
    .map((d, idx) => {
      const borderLeft = idx === 0 ? `border-left:1.5px solid ${borderColor};` : 'border-left:none;';
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:21px;height:25px;border-top:1.5px solid ${borderColor};border-bottom:1.5px solid ${borderColor};border-right:1.5px solid ${borderColor};${borderLeft}font-family:'Courier New',monospace;font-size:12.5px;font-weight:900;color:#0F172A;background:#FFFFFF;">${esc(d)}</span>`;
    })
    .join('');
  return `<span style="display:inline-flex;align-items:center;direction:ltr;">${cells}</span>`;
}

/**
 * Renders 13 digit boxes grouped 5 - 7 - 1 matching STUDENT_PROFILE_f1e2fcfe.pdf
 * (5 contiguous boxes, small gap, 7 contiguous boxes, small gap, 1 box).
 */
function renderGrouped571BoxesHtml(raw: string | undefined, borderColor: string): string {
  const digits = extract13DigitBoxes(raw);
  const renderSegment = (slice: string[]) =>
    slice
      .map((d, idx) => {
        const borderLeft = idx === 0 ? `border-left:1.5px solid ${borderColor};` : 'border-left:none;';
        return `<span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:20px;border-top:1.5px solid ${borderColor};border-bottom:1.5px solid ${borderColor};border-right:1.5px solid ${borderColor};${borderLeft}font-family:'Courier New',monospace;font-size:11px;font-weight:900;color:#0F172A;background:#FFFFFF;">${esc(d)}</span>`;
      })
      .join('');
  return `<span style="display:inline-flex;align-items:center;direction:ltr;gap:5px;">
    <span style="display:inline-flex;">${renderSegment(digits.slice(0, 5))}</span>
    <span style="display:inline-flex;">${renderSegment(digits.slice(5, 12))}</span>
    <span style="display:inline-flex;">${renderSegment(digits.slice(12, 13))}</span>
  </span>`;
}

function renderCheckboxHtml(checked: boolean, borderColor: string): string {
  return `<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:24px;border:1.8px solid ${borderColor};border-radius:4px;background:${checked ? `${borderColor}14` : '#FFFFFF'};color:${borderColor};font-size:16px;font-weight:900;line-height:1;flex-shrink:0;">${checked ? '✓' : ''}</span>`;
}

/**
 * Generates standalone A4 HTML for the official ADM FORM matching ADM_FORM_0fcddd05.pdf
 * using the exact original uploaded school logo (/assets/aistudio/20260903_200806_592cee2e.png)
 * and dynamic class-based color theme.
 */
export function renderOfficialAdmFormHtml(
  student: Student,
  formLang: 'en' | 'ur' = 'ur'
): string {
  const isUr = formLang === 'ur';
  const classHex = getClassHexColor(student.classId);
  const bannerText = getReadableTextOnBanner(classHex);
  const clsMeta = getClassMetaByIdOrName(student.classId);
  const classDisplay = isUr
    ? clsMeta.urduName
    : getAdmissionClassDisplayName(student.classId || student.className);

  const customLabels = isUr
    ? { ...DEFAULT_ADM_FORM_LABELS_UR, ...(student.admFormData?.customLabelsUr || {}) }
    : { ...DEFAULT_ADM_FORM_LABELS_EN, ...(student.admFormData?.customLabelsEn || {}) };

  const u = student.urduData || {};
  const studentNameVal = isUr ? u.nameUr || student.name : student.name;
  const fatherNameVal = isUr ? u.fatherNameUr || student.fatherName : student.fatherName;
  const religionVal = isUr ? u.religionUr || student.religion || '' : student.religion || '';
  const nationVal = isUr ? u.nationUr || student.nation || '' : student.nation || '';
  const fatherJobVal = isUr ? u.fatherJobUr || student.fatherJob || '' : student.fatherJob || '';
  const permAddrVal = isUr
    ? u.permanentAddressUr || student.permanentAddress || student.address || ''
    : student.permanentAddress || student.address || '';
  const currAddrVal = isUr
    ? u.currentAddressUr || student.currentAddress || ''
    : student.currentAddress || '';

  const dobFigures = formatDateDDMMYYYY(student.dob);
  const dobWords = isUr
    ? student.admFormData?.dobInWordsUr || formatDateOfBirthInWordsUr(student.dob)
    : student.admFormData?.dobInWordsEn || formatDateOfBirthInWordsEn(student.dob);
  const ageLabel = formatAgeYearsOnly(student.dob);

  const isFemale = student.gender === 'F' || student.gender === 'Female';
  const isMale = !isFemale;
  const enrCode = normalizeEnrolmentType(student.enrolmentType || student.admissionCategory);
  const photo = (student.photoUrl || student.avatarUrl || '').trim();
  const logoSrc = getOfficialSchoolLogoSrc(classHex);

  const declarationText = isUr
    ? student.admFormData?.declarationUr || customLabels.declarationBody
    : student.admFormData?.declarationEn || customLabels.declarationBody;

  const fontStyle = isUr
    ? "font-family:'Jameel Noori Nastaleeq','Noto Nastaliq Urdu','Plus Jakarta Sans',serif;direction:rtl;"
    : "font-family:'Plus Jakarta Sans',Arial,sans-serif;direction:ltr;";

  const mobileVal = student.fatherMobile || student.contactNo || student.mobileNo || '';
  const salaryVal = student.fatherSalary ? `PKR ${student.fatherSalary}` : '';
  const feeVal = student.admFormData?.admissionFee || '';

  return `
    <div data-standalone-doc="true" style="width:760px;margin:0 auto;padding:6px;background:#FFFFFF;${fontStyle}">
      <!-- Outer Thick & Inner Thin Double Rounded Border in Student's Current Class Color (matching ADM_FORM_0fcddd05.pdf) -->
      <div style="border:5px solid ${classHex};border-radius:26px;padding:4px;background:#FFFFFF;">
        <div style="border:1.5px solid ${classHex};border-radius:20px;padding:18px 24px 12px 24px;background:#FFFFFF;">

          <!-- Top Official Header Row (Always LTR: Original School Logo Left, Titles Center, Student Photo Frame Right) -->
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:14px;direction:ltr;margin-bottom:4px;">
            <!-- Left Column: Original Uploaded Official School Logo + Admission No directly below logo -->
            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:10px;width:230px;flex-shrink:0;">
              <div style="width:118px;height:118px;display:flex;align-items:center;justify-content:center;">
                <img
                  src="${esc(logoSrc)}"
                  alt="Govt. Primary School Chambai Kohat Official Logo"
                  style="width:118px;height:118px;object-fit:contain;display:block;"
                />
              </div>
              <!-- Admission No directly under the school logo on the left side (exact PDF position) -->
              <div style="display:flex;align-items:baseline;gap:8px;width:100%;direction:${isUr ? 'rtl' : 'ltr'};">
                <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.admissionNo)}</span>
                <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:900;font-size:14px;font-family:'Courier New',monospace;text-align:center;direction:ltr;">
                  ${esc(student.admissionNo)}
                </span>
              </div>
            </div>

            <!-- Center Column: School Name, Subtitle & Rounded Pill Form Title -->
            <div style="flex:1;text-align:center;padding-top:4px;">
              <div style="font-size:${isUr ? '34px' : '22px'};font-weight:900;color:${classHex};line-height:${isUr ? '1.3' : '1.15'};">
                ${esc(customLabels.schoolTitle)}
              </div>
              <div style="font-size:${isUr ? '25px' : '15.5px'};font-weight:800;color:${classHex};margin-top:2px;line-height:${isUr ? '1.35' : '1.2'};">
                ${esc(customLabels.schoolSubTitle)}
              </div>
              <div style="display:inline-block;margin-top:10px;padding:${isUr ? '4px 44px 6px 44px' : '6px 32px'};border-radius:13px;background:${classHex};color:${bannerText};font-size:${isUr ? '25px' : '16px'};font-weight:900;">
                ${esc(customLabels.formTitle)}
              </div>
            </div>

            <!-- Right Column: Rectangular Student Photograph Frame matching ADM_FORM_0fcddd05.pdf -->
            <div style="width:116px;height:136px;border:2px solid ${classHex};border-radius:2px;overflow:hidden;background:#FFFFFF;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
              ${
                photo
                  ? `<img src="${esc(photo)}" alt="${esc(student.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
                  : getAdmFormStudentPlaceholderSvgHtml()
              }
            </div>
          </div>

          <!-- Row 2: Student Name + Father Name -->
          <div style="display:flex;align-items:baseline;gap:18px;margin-bottom:12px;margin-top:6px;">
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.studentName)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:800;font-size:${isUr ? '18px' : '13px'};">
                ${esc(studentNameVal)}
              </span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.fatherName)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:800;font-size:${isUr ? '18px' : '13px'};">
                ${esc(fatherNameVal)}
              </span>
            </div>
          </div>

          <!-- Row 3: DOB (Figures) + DOB (Words) + Age -->
          <div style="display:flex;align-items:baseline;gap:12px;margin-bottom:12px;">
            <div style="display:flex;align-items:baseline;gap:6px;width:245px;flex-shrink:0;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.dobFigures)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:800;font-size:12.5px;font-family:'Courier New',monospace;direction:ltr;text-align:center;">
                ${esc(dobFigures)}
              </span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:6px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.dobWords)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:700;font-size:${isUr ? '16px' : '11.5px'};">
                ${esc(dobWords)}
              </span>
            </div>
            <div style="display:flex;align-items:baseline;gap:6px;width:112px;flex-shrink:0;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.age)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 4px 2px 4px;color:#0F172A;font-weight:800;font-size:12px;text-align:center;font-family:'Plus Jakarta Sans',sans-serif;direction:ltr;">
                ${esc(ageLabel)}
              </span>
            </div>
          </div>

          <!-- Row 4: Form "B" No (13 Contiguous Connected Boxes) + Gender Checkboxes (لڑکا / لڑکی) -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;min-width:${isUr ? '138px' : '115px'};">${esc(customLabels.bFormNo)}</span>
              ${renderContiguous13BoxesHtml(student.bFormNo, classHex)}
            </div>
            <div style="display:flex;align-items:center;gap:22px;">
              <div style="display:inline-flex;align-items:center;gap:8px;">
                <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.male)}</span>
                ${renderCheckboxHtml(isMale, classHex)}
              </div>
              <div style="display:inline-flex;align-items:center;gap:8px;">
                <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.female)}</span>
                ${renderCheckboxHtml(isFemale, classHex)}
              </div>
            </div>
          </div>

          <!-- Row 5: Father CNIC (13 Contiguous Connected Boxes aligned with Form B) + Mobile No -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;min-width:${isUr ? '138px' : '115px'};">${esc(customLabels.fatherCnic)}</span>
              ${renderContiguous13BoxesHtml(student.fatherCnic, classHex)}
            </div>
            <div style="flex:1;min-width:190px;display:flex;align-items:baseline;gap:6px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.mobileNo)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:800;font-size:12.5px;font-family:'Courier New',monospace;direction:ltr;text-align:center;">
                ${esc(mobileVal)}
              </span>
            </div>
          </div>

          <!-- Row 6: Father Job + Father Salary -->
          <div style="display:flex;align-items:baseline;gap:18px;margin-bottom:12px;">
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.fatherJob)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:${isUr ? '17px' : '12.5px'};">
                ${esc(fatherJobVal)}
              </span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.fatherSalary)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:12.5px;direction:ltr;text-align:center;">
                ${esc(salaryVal)}
              </span>
            </div>
          </div>

          <!-- Row 7: Religion + Nation -->
          <div style="display:flex;align-items:baseline;gap:18px;margin-bottom:12px;">
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.religion)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:${isUr ? '17px' : '12.5px'};">
                ${esc(religionVal)}
              </span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.nation)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:${isUr ? '17px' : '12.5px'};">
                ${esc(nationVal)}
              </span>
            </div>
          </div>

          <!-- Row 8: Permanent Address -->
          <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:12px;">
            <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.permanentAddress)}</span>
            <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:${isUr ? '17px' : '12.5px'};">
              ${esc(permAddrVal)}
            </span>
          </div>

          <!-- Row 9: Current Address -->
          <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:14px;">
            <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};white-space:nowrap;">${esc(customLabels.currentAddress)}</span>
            <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 8px 2px 8px;color:#0F172A;font-weight:700;font-size:${isUr ? '17px' : '12.5px'};">
              ${esc(currAddrVal)}
            </span>
          </div>

          <!-- Declaration Box (اقرار نامہ والدین/سرپرست — Rounded Rectangle matching ADM_FORM_0fcddd05.pdf) -->
          <div style="border:2px solid ${classHex};border-radius:16px;padding:12px 18px 14px 18px;margin-bottom:14px;background:#FFFFFF;">
            <div style="text-align:center;color:${classHex};font-weight:900;font-size:${isUr ? '23px' : '15px'};margin-bottom:6px;">
              ${esc(customLabels.declarationTitle)}
            </div>
            <p style="margin:0 0 18px 0;color:${classHex};font-size:${isUr ? '17.5px' : '12px'};line-height:${isUr ? '2.05' : '1.6'};font-weight:700;text-align:${isUr ? 'right' : 'left'};">
              ${esc(declarationText)}
            </p>
            <div style="display:flex;justify-content:flex-end;align-items:baseline;gap:10px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '17.5px' : '12px'};">${esc(customLabels.parentSignature)}</span>
              <span style="display:inline-block;width:220px;border-bottom:1.8px solid ${classHex};"></span>
            </div>
          </div>

          <!-- Exact Four Enrollment Type Checkboxes in ADM_FORM_0fcddd05.pdf Right-to-Left Order:
               1. فریش داخلہ (F)  2. گورنمنٹ سکول سے (G)  3. پرائیویٹ سکول سے (P)  4. دوبارہ داخلہ (D) -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 2px;margin-bottom:14px;">
            <div style="display:inline-flex;align-items:center;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.enrFresh)}</span>
              ${renderCheckboxHtml(enrCode === 'F', classHex)}
            </div>
            <div style="display:inline-flex;align-items:center;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.enrGovt)}</span>
              ${renderCheckboxHtml(enrCode === 'G', classHex)}
            </div>
            <div style="display:inline-flex;align-items:center;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.enrPrivate)}</span>
              ${renderCheckboxHtml(enrCode === 'P', classHex)}
            </div>
            <div style="display:inline-flex;align-items:center;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};">${esc(customLabels.enrReadmission)}</span>
              ${renderCheckboxHtml(enrCode === 'D', classHex)}
            </div>
          </div>

          <!-- Bottom Admission Row: تاریخ داخلہ (Admission Date) | جماعت (Class) | داخلہ فیس (Admission Fee) -->
          <div style="display:flex;align-items:baseline;gap:16px;margin-bottom:46px;">
            <div style="flex:1.15;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.admissionDate)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:800;font-size:12.5px;font-family:'Courier New',monospace;direction:ltr;text-align:center;">
                ${esc(formatDateDDMMYYYY(student.admissionDate))}
              </span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.classLabel)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:900;font-size:${isUr ? '17.5px' : '13px'};text-align:center;">
                ${esc(classDisplay)}${student.rollNo ? ` (#${esc(student.rollNo)})` : ''}
              </span>
            </div>
            <div style="flex:0.9;display:flex;align-items:baseline;gap:8px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.admissionFee)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};padding:0 6px 2px 6px;color:#0F172A;font-weight:800;font-size:12.5px;text-align:center;">
                ${esc(feeVal)}
              </span>
            </div>
          </div>

          <!-- Official Signature Lines matching ADM_FORM_0fcddd05.pdf -->
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:60px;margin-bottom:14px;">
            <div style="flex:1;display:flex;align-items:baseline;gap:10px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.headSignature)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};"></span>
            </div>
            <div style="flex:1;display:flex;align-items:baseline;gap:10px;">
              <span style="color:${classHex};font-weight:800;font-size:${isUr ? '18px' : '12.5px'};white-space:nowrap;">${esc(customLabels.inchargeSignature)}</span>
              <span style="flex:1;border-bottom:1.8px solid ${classHex};"></span>
            </div>
          </div>

          <!-- Bottom-left designer credit line matching ADM_FORM_0fcddd05.pdf -->
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:${classHex};padding-top:4px;font-family:'Plus Jakarta Sans',Arial,sans-serif;direction:ltr;">
            <span style="font-weight:700;">${esc(customLabels.footerDesigner || DEFAULT_ADM_FORM_LABELS_UR.footerDesigner)}</span>
            <span style="font-size:9px;color:#64748B;">Student ID: ${esc(student.id)}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Inline SVG icons for STUDENT PROFILE matching STUDENT_PROFILE_f1e2fcfe.pdf
 */
export function getStudentProfileFieldIconSvg(
  icon: 'student' | 'father' | 'calendar' | 'cap' | 'phone',
  color: string
): string {
  switch (icon) {
    case 'student':
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L3 6.5L12 11L21 6.5L12 2ZM6 10.2V14C6 16.8 8.7 19 12 19C15.3 19 18 16.8 18 14V10.2L12 13.2L6 10.2ZM4 22C4 19.5 7.5 18 12 18C16.5 18 20 19.5 20 22H4Z"/></svg>`;
    case 'father':
      return `<svg width="19" height="19" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="7.5" r="4.2"/><path d="M4.5 21C4.5 16.8 7.8 14 12 14C16.2 14 19.5 16.8 19.5 21H4.5Z"/></svg>`;
    case 'calendar':
      return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="16" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><circle cx="8" cy="14" r="1" fill="${color}"/><circle cx="12" cy="14" r="1" fill="${color}"/><circle cx="16" cy="14" r="1" fill="${color}"/><circle cx="8" cy="17.5" r="1" fill="${color}"/><circle cx="12" cy="17.5" r="1" fill="${color}"/></svg>`;
    case 'cap':
      return `<svg width="22" height="18" viewBox="0 0 26 20" fill="${color}" xmlns="http://www.w3.org/2000/svg"><polygon points="13,2 25,8 13,14 1,8"/><path d="M6 11.5V16C6 17.8 9.1 19.2 13 19.2C16.9 19.2 20 17.8 20 16V11.5L13 15L6 11.5Z"/><line x1="23" y1="9" x2="23" y2="16.5" stroke="${color}" stroke-width="2"/></svg>`;
    case 'phone':
      return `<svg width="19" height="19" viewBox="0 0 24 24" fill="${color}" xmlns="http://www.w3.org/2000/svg"><path d="M6.6 10.8C8.1 13.6 10.4 15.9 13.2 17.4L15.4 15.2C15.7 14.9 16.1 14.8 16.4 15C17.5 15.4 18.7 15.6 20 15.6C20.6 15.6 21 16 21 16.6V20C21 20.6 20.6 21 20 21C10.6 21 3 13.4 3 4C3 3.4 3.4 3 4 3H7.5C8.1 3 8.5 3.4 8.5 4C8.5 5.2 8.7 6.4 9.1 7.6C9.2 7.9 9.1 8.3 8.8 8.6L6.6 10.8Z"/><path d="M15 4.5C17.5 4.8 19.2 6.5 19.5 9" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/><path d="M15 7.5C16.3 7.7 17.3 8.7 17.5 10" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
}

/**
 * Inline SVG for top-right IMPLEMENTATION SUPPORT UNIT • KPESED circular emblem
 * matching STUDENT_PROFILE_f1e2fcfe.pdf
 */
export function buildIsuKpesedEmblemSvgHtml(accentHex: string, size = 78): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Implementation Support Unit KPESED Emblem">
    <defs>
      <path id="isu_top_arc" d="M 15,60 A 45,45 0 1,1 105,60" />
      <path id="isu_bot_arc" d="M 19,73 A 44,44 0 0,0 101,73" />
    </defs>
    <circle cx="60" cy="60" r="57" fill="#FFFFFF" stroke="${accentHex}" stroke-width="2.5" />
    <circle cx="60" cy="60" r="52" fill="none" stroke="${accentHex}" stroke-width="1" />
    <circle cx="60" cy="60" r="35" fill="none" stroke="${accentHex}" stroke-width="1.8" />
    <text fill="${accentHex}" font-size="6.8" font-weight="900" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.45">
      <textPath href="#isu_top_arc" startOffset="50%" text-anchor="middle">
        IMPLEMENTATION SUPPORT UNIT • KPESED
      </textPath>
    </text>
    <text fill="${accentHex}" font-size="5.3" font-weight="800" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.25">
      <textPath href="#isu_bot_arc" startOffset="50%" text-anchor="middle">
        DEPARTMENT OF ELEMENTARY &amp; SECONDARY EDUCATION
      </textPath>
    </text>
    <!-- Mountain Peak & Book Crest inside center -->
    <path d="M 38,67 L 53,45 L 61,56 L 68,48 L 82,67 Z" fill="${accentHex}" opacity="0.9" />
    <path d="M 41,72 Q 50,68 60,73 Q 70,68 79,72 L 77,78 Q 68,74 60,79 Q 52,74 43,78 Z" fill="none" stroke="${accentHex}" stroke-width="1.8" />
  </svg>`;
}

/**
 * Wraps content in a double-bordered rounded box matching STUDENT_PROFILE_f1e2fcfe.pdf
 */
function renderDoubleBorderBoxHtml(
  innerHtml: string,
  classHex: string,
  outerStyle = '',
  innerStyle = ''
): string {
  return `<div style="border:1.8px solid ${classHex};border-radius:10px;padding:2px;background:#FFFFFF;${outerStyle}">
    <div style="border:1px solid ${classHex};border-radius:7px;padding:6px 10px;background:#FFFFFF;${innerStyle}">
      ${innerHtml}
    </div>
  </div>`;
}

/**
 * Generates standalone A4 HTML for the official STUDENT PROFILE matching STUDENT_PROFILE_f1e2fcfe.pdf
 * with the original uploaded school logo, double-bordered rounded boxes, right-side icons,
 * 5-7-1 grouped CNIC boxes, Student Progress Report (Subject | 1st Term | 2nd Term | 3rd Term),
 * and Attendance Report (Days of School, Days Attended, Days Absent + Overall Grade).
 */
export function renderOfficialStudentProfileHtml(
  student: Student,
  formLang: 'en' | 'ur',
  attendance: StudentAttendanceSummary,
  exams: StudentExaminationSummary
): string {
  const isUr = formLang === 'ur';
  const classHex = getClassHexColor(student.classId);
  const bannerText = getReadableTextOnBanner(classHex);
  const clsMeta = getClassMetaByIdOrName(student.classId);
  const classDisplay = isUr
    ? clsMeta.urduName
    : getAdmissionClassDisplayName(student.classId || student.className);
  const photo = (student.photoUrl || student.avatarUrl || '').trim();
  const logoSrc = getOfficialSchoolLogoSrc(classHex);

  const p = student.profileData || {};
  const u = student.urduData || {};
  const displayName = isUr ? u.nameUr || student.name : student.name;
  const displayFather = isUr ? u.fatherNameUr || student.fatherName : student.fatherName;
  const displayJob = isUr ? u.fatherJobUr || student.fatherJob || '' : student.fatherJob || '';
  const displayMotherTongue = isUr
    ? u.motherTongueUr || p.motherTongue || ''
    : p.motherTongue || '';
  const displayMobile = student.fatherMobile || student.contactNo || student.mobileNo || '';

  // Build subject rows starting with the exact 3 rows from STUDENT_PROFILE_f1e2fcfe.pdf:
  // English, Maths, Urdu — plus any additional recorded subjects from Semester 1 / Semester 2
  const canonicalPdfSubjects: Array<{ label: string; aliases: string[] }> = [
    { label: 'English', aliases: ['english', 'انگریزی'] },
    { label: 'Maths', aliases: ['maths', 'math', 'mathematics', 'ریاضی'] },
    { label: 'Urdu', aliases: ['urdu', 'اردو'] },
  ];

  const findTermMark = (
    semesterSubjects: Array<{ subjectName: string; obtainedMarks: number; totalMarks: number }> | undefined,
    aliases: string[]
  ) => {
    if (!semesterSubjects) return null;
    return (
      semesterSubjects.find((s) =>
        aliases.some(
          (a) =>
            s.subjectName.toLowerCase() === a.toLowerCase() ||
            s.subjectName.toLowerCase().includes(a.toLowerCase())
        )
      ) || null
    );
  };

  const matchedSubjectNames = new Set<string>();
  const rowsToRender: Array<{
    label: string;
    term1: string;
    term2: string;
    term3: string;
  }> = [];

  for (const item of canonicalPdfSubjects) {
    const s1 = findTermMark(exams.semester1?.subjects, item.aliases);
    const s2 = findTermMark(exams.semester2?.subjects, item.aliases);
    if (s1) matchedSubjectNames.add(s1.subjectName.toLowerCase());
    if (s2) matchedSubjectNames.add(s2.subjectName.toLowerCase());
    const customTerm3 = p.thirdTermMarks?.[item.label] || '';
    const autoCombined =
      s1 && s2
        ? `${s1.obtainedMarks + s2.obtainedMarks} / ${s1.totalMarks + s2.totalMarks}`
        : '';

    rowsToRender.push({
      label: item.label,
      term1: s1 ? `${s1.obtainedMarks} / ${s1.totalMarks}` : '',
      term2: s2 ? `${s2.obtainedMarks} / ${s2.totalMarks}` : '',
      term3: customTerm3 || autoCombined,
    });
  }

  // Append any additional subjects recorded in Semester 1 or Semester 2 beyond English/Maths/Urdu
  const extraSubjectNames = new Set<string>();
  exams.semester1?.subjects.forEach((s) => {
    if (!matchedSubjectNames.has(s.subjectName.toLowerCase())) {
      extraSubjectNames.add(s.subjectName);
    }
  });
  exams.semester2?.subjects.forEach((s) => {
    if (!matchedSubjectNames.has(s.subjectName.toLowerCase())) {
      extraSubjectNames.add(s.subjectName);
    }
  });

  Array.from(extraSubjectNames).forEach((subName) => {
    const s1 = exams.semester1?.subjects.find(
      (s) => s.subjectName.toLowerCase() === subName.toLowerCase()
    );
    const s2 = exams.semester2?.subjects.find(
      (s) => s.subjectName.toLowerCase() === subName.toLowerCase()
    );
    const customTerm3 = p.thirdTermMarks?.[subName] || '';
    const autoCombined =
      s1 && s2
        ? `${s1.obtainedMarks + s2.obtainedMarks} / ${s1.totalMarks + s2.totalMarks}`
        : '';
    rowsToRender.push({
      label: subName,
      term1: s1 ? `${s1.obtainedMarks} / ${s1.totalMarks}` : '',
      term2: s2 ? `${s2.obtainedMarks} / ${s2.totalMarks}` : '',
      term3: customTerm3 || autoCombined,
    });
  });

  const progressRowsHtml = rowsToRender
    .map(
      (row) => `
      <div style="display:grid;grid-template-columns:1.05fr 1fr 1fr 1fr;gap:8px;margin-bottom:7px;">
        ${renderDoubleBorderBoxHtml(
          `<div style="font-size:15px;font-weight:900;color:${classHex};text-align:left;">${esc(row.label)}</div>`,
          classHex,
          '',
          'padding:7px 12px;display:flex;align-items:center;'
        )}
        ${renderDoubleBorderBoxHtml(
          `<div style="font-size:13.5px;font-weight:900;color:#0F172A;text-align:center;font-family:'Courier New',monospace;min-height:19px;">${esc(row.term1)}</div>`,
          classHex,
          '',
          'padding:7px 10px;display:flex;align-items:center;justify-content:center;'
        )}
        ${renderDoubleBorderBoxHtml(
          `<div style="font-size:13.5px;font-weight:900;color:#0F172A;text-align:center;font-family:'Courier New',monospace;min-height:19px;">${esc(row.term2)}</div>`,
          classHex,
          '',
          'padding:7px 10px;display:flex;align-items:center;justify-content:center;'
        )}
        ${renderDoubleBorderBoxHtml(
          `<div style="font-size:13.5px;font-weight:900;color:#0F172A;text-align:center;font-family:'Courier New',monospace;min-height:19px;">${esc(row.term3)}</div>`,
          classHex,
          '',
          'padding:7px 10px;display:flex;align-items:center;justify-content:center;'
        )}
      </div>
    `
    )
    .join('');

  return `
    <div data-standalone-doc="true" style="width:760px;margin:0 auto;padding:6px;background:#FFFFFF;font-family:'Plus Jakarta Sans','Jameel Noori Nastaleeq','Noto Nastaliq Urdu',Arial,sans-serif;color:#0F172A;">
      <!-- Outer Thick & Inner Thin Double Rounded Border matching STUDENT_PROFILE_f1e2fcfe.pdf -->
      <div style="border:5px solid ${classHex};border-radius:26px;padding:4px;background:#FFFFFF;">
        <div style="border:1.5px solid ${classHex};border-radius:20px;padding:16px 20px 14px 20px;background:#FFFFFF;">

          <!-- Top Header Row: Original Uploaded School Logo (Left, opposite side of photo) + Solid Rounded Student Profile Banner -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;">
            <div style="width:80px;height:80px;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
              <img
                src="${esc(logoSrc)}"
                alt="Govt. Primary School Chambai Kohat Official Logo"
                style="width:78px;height:78px;object-fit:contain;display:block;"
              />
            </div>
            <div style="flex:1;background:${classHex};color:${bannerText};border-radius:14px;padding:13px 18px;text-align:center;">
              <div style="font-size:32px;font-weight:900;letter-spacing:0.01em;line-height:1.1;">
                Student Profile
              </div>
            </div>
          </div>

          <!-- Upper Section: Rows 1–4 on Left + Graduate Student Photo Box on Right (matching STUDENT_PROFILE_f1e2fcfe.pdf) -->
          <div style="display:flex;gap:8px;align-items:stretch;margin-bottom:7px;">
            <div style="flex:1;display:flex;flex-direction:column;gap:7px;">
              <!-- Row 1: Name. _______________ + graduate icon -->
              ${renderDoubleBorderBoxHtml(
                `<div style="display:flex;align-items:center;gap:8px;">
                  <span style="color:${classHex};font-weight:800;font-size:13px;white-space:nowrap;">Name.</span>
                  <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 6px 1px 6px;color:#0F172A;font-weight:900;font-size:14px;">${esc(displayName)}</span>
                  <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('student', classHex)}</span>
                </div>`,
                classHex,
                '',
                'padding:6px 10px;'
              )}

              <!-- Row 2: Father's Name. _______________ + father icon -->
              ${renderDoubleBorderBoxHtml(
                `<div style="display:flex;align-items:center;gap:8px;">
                  <span style="color:${classHex};font-weight:800;font-size:13px;white-space:nowrap;">Father's Name.</span>
                  <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 6px 1px 6px;color:#0F172A;font-weight:800;font-size:13.5px;">${esc(displayFather)}</span>
                  <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('father', classHex)}</span>
                </div>`,
                classHex,
                '',
                'padding:6px 10px;'
              )}

              <!-- Row 3: DoB. ___________ + calendar icon | Class. ___________ + mortarboard cap icon -->
              <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:8px;">
                ${renderDoubleBorderBoxHtml(
                  `<div style="display:flex;align-items:center;gap:6px;">
                    <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">DoB.</span>
                    <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 4px 1px 4px;color:#0F172A;font-weight:800;font-size:12.5px;font-family:'Courier New',monospace;text-align:center;">${esc(formatDateDDMMYYYY(student.dob))}</span>
                    <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('calendar', classHex)}</span>
                  </div>`,
                  classHex,
                  '',
                  'padding:6px 9px;'
                )}
                ${renderDoubleBorderBoxHtml(
                  `<div style="display:flex;align-items:center;gap:6px;">
                    <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Class.</span>
                    <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 4px 1px 4px;color:#0F172A;font-weight:900;font-size:12.5px;text-align:center;">${esc(classDisplay)}</span>
                    <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('cap', classHex)}</span>
                  </div>`,
                  classHex,
                  '',
                  'padding:6px 9px;'
                )}
              </div>

              <!-- Row 4: Adm No. ___________ | Adm Date. ___________ + calendar icon -->
              <div style="display:grid;grid-template-columns:0.9fr 1.1fr;gap:8px;">
                ${renderDoubleBorderBoxHtml(
                  `<div style="display:flex;align-items:center;gap:6px;">
                    <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Adm No.</span>
                    <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 4px 1px 4px;color:#0F172A;font-weight:900;font-size:13px;font-family:'Courier New',monospace;text-align:center;">${esc(student.admissionNo)}</span>
                  </div>`,
                  classHex,
                  '',
                  'padding:6px 9px;'
                )}
                ${renderDoubleBorderBoxHtml(
                  `<div style="display:flex;align-items:center;gap:6px;">
                    <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Adm Date.</span>
                    <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 4px 1px 4px;color:#0F172A;font-weight:800;font-size:12px;font-family:'Courier New',monospace;text-align:center;">${esc(formatDateDDMMYYYY(student.admissionDate))}</span>
                    <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('calendar', classHex)}</span>
                  </div>`,
                  classHex,
                  '',
                  'padding:6px 9px;'
                )}
              </div>
            </div>

            <!-- Right: Double-Bordered Student Photo Frame matching STUDENT_PROFILE_f1e2fcfe.pdf -->
            ${renderDoubleBorderBoxHtml(
              photo
                ? `<img src="${esc(photo)}" alt="${esc(student.name)}" style="width:100%;height:100%;object-fit:cover;display:block;border-radius:4px;" />`
                : getStudentProfileGraduatePlaceholderSvgHtml(classHex),
              classHex,
              'width:170px;flex-shrink:0;display:flex;',
              'padding:4px;width:100%;height:178px;display:flex;align-items:center;justify-content:center;overflow:hidden;'
            )}
          </div>

          <!-- Row 5: Mother Tongue. _______________ | Father Profession. _______________ -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:7px;">
            ${renderDoubleBorderBoxHtml(
              `<div style="display:flex;align-items:center;gap:6px;">
                <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Mother Tongue.</span>
                <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 6px 1px 6px;color:#0F172A;font-weight:800;font-size:13px;">${esc(displayMotherTongue)}</span>
              </div>`,
              classHex,
              '',
              'padding:6px 10px;'
            )}
            ${renderDoubleBorderBoxHtml(
              `<div style="display:flex;align-items:center;gap:6px;">
                <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Father Profession.</span>
                <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 6px 1px 6px;color:#0F172A;font-weight:800;font-size:13px;">${esc(displayJob)}</span>
              </div>`,
              classHex,
              '',
              'padding:6px 10px;'
            )}
          </div>

          <!-- Row 6: Father CNIC No. (5 - 7 - 1 Grouped 13 Boxes) | Mobile #. _______________ + phone icon -->
          <div style="display:grid;grid-template-columns:1.28fr 0.72fr;gap:8px;margin-bottom:10px;">
            ${renderDoubleBorderBoxHtml(
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="color:${classHex};font-weight:800;font-size:12px;white-space:nowrap;">Father CNIC No.</span>
                ${renderGrouped571BoxesHtml(student.fatherCnic, classHex)}
              </div>`,
              classHex,
              '',
              'padding:5px 8px;'
            )}
            ${renderDoubleBorderBoxHtml(
              `<div style="display:flex;align-items:center;gap:6px;">
                <span style="color:${classHex};font-weight:800;font-size:12.5px;white-space:nowrap;">Mobile #.</span>
                <span style="flex:1;border-bottom:1.5px solid ${classHex};padding:0 4px 1px 4px;color:#0F172A;font-weight:800;font-size:12.5px;font-family:'Courier New',monospace;text-align:center;">${esc(displayMobile)}</span>
                <span style="flex-shrink:0;display:inline-flex;">${getStudentProfileFieldIconSvg('phone', classHex)}</span>
              </div>`,
              classHex,
              '',
              'padding:6px 9px;'
            )}
          </div>

          <!-- Outer Double-Bordered Lower Container Enclosing Student Progress Report & Attendance Report (matching STUDENT_PROFILE_f1e2fcfe.pdf) -->
          <div style="border:2px solid ${classHex};border-radius:16px;padding:3px;background:#FFFFFF;">
            <div style="border:1px solid ${classHex};border-radius:13px;padding:10px 10px 10px 10px;background:#FFFFFF;">

              <!-- STUDENT PROGRESS REPORT BANNER -->
              <div style="background:${classHex};color:${bannerText};border-radius:11px;padding:7px 14px;text-align:center;font-size:24px;font-weight:900;margin-bottom:9px;letter-spacing:0.01em;">
                Student Progress Report
              </div>

              <!-- 4 Solid Rounded Header Pills: Subject | 1st Term | 2nd Term | 3rd Term -->
              <div style="display:grid;grid-template-columns:1.05fr 1fr 1fr 1fr;gap:8px;margin-bottom:7px;">
                <div style="background:${classHex};color:${bannerText};border-radius:9px;padding:7px 10px;text-align:center;font-size:15.5px;font-weight:900;">Subject</div>
                <div style="background:${classHex};color:${bannerText};border-radius:9px;padding:7px 10px;text-align:center;font-size:15.5px;font-weight:900;">1st Term</div>
                <div style="background:${classHex};color:${bannerText};border-radius:9px;padding:7px 10px;text-align:center;font-size:15.5px;font-weight:900;">2nd Term</div>
                <div style="background:${classHex};color:${bannerText};border-radius:9px;padding:7px 10px;text-align:center;font-size:15.5px;font-weight:900;">3rd Term</div>
              </div>

              <!-- Subject Rows (English, Maths, Urdu + any additional subjects) -->
              ${progressRowsHtml}

              <!-- ATTENDANCE REPORT BANNER -->
              <div style="background:${classHex};color:${bannerText};border-radius:11px;padding:7px 14px;text-align:center;font-size:24px;font-weight:900;margin:10px 0 9px 0;letter-spacing:0.01em;">
                Attendance Report
              </div>

              <!-- Bottom 2-Column Split: Attendance Rows (Left) + Overall Grade Box (Right) -->
              <div style="display:grid;grid-template-columns:1.28fr 0.72fr;gap:8px;align-items:stretch;">
                <!-- Left Column: Days of School, Days Attended, Days Absent -->
                <div style="display:flex;flex-direction:column;gap:7px;">
                  <div style="display:grid;grid-template-columns:1.35fr 0.85fr;gap:8px;flex:1;">
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:15.5px;font-weight:900;color:${classHex};">Days of School</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;'
                    )}
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:16px;font-weight:900;color:#0F172A;font-family:'Courier New',monospace;text-align:center;">${attendance.hasRecords ? attendance.totalSchoolDays : ''}</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;justify-content:center;'
                    )}
                  </div>

                  <div style="display:grid;grid-template-columns:1.35fr 0.85fr;gap:8px;flex:1;">
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:15.5px;font-weight:900;color:${classHex};">Days Attended</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;'
                    )}
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:16px;font-weight:900;color:#0F172A;font-family:'Courier New',monospace;text-align:center;">${attendance.hasRecords ? attendance.presentDays : ''}</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;justify-content:center;'
                    )}
                  </div>

                  <div style="display:grid;grid-template-columns:1.35fr 0.85fr;gap:8px;flex:1;">
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:15.5px;font-weight:900;color:${classHex};">Days Absent</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;'
                    )}
                    ${renderDoubleBorderBoxHtml(
                      `<div style="font-size:16px;font-weight:900;color:#0F172A;font-family:'Courier New',monospace;text-align:center;">${attendance.hasRecords ? attendance.absentDays : ''}</div>`,
                      classHex,
                      '',
                      'padding:10px 12px;height:100%;display:flex;align-items:center;justify-content:center;'
                    )}
                  </div>
                </div>

                <!-- Right Column: Overall Grade Double-Bordered Card with Position | Percentage Table & Grading Legend -->
                ${renderDoubleBorderBoxHtml(
                  `<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;">
                    <div style="text-align:center;font-size:18px;font-weight:900;color:${classHex};margin-bottom:4px;">
                      Overall Grade
                    </div>
                    <table style="width:100%;border-collapse:collapse;margin-bottom:6px;">
                      <thead>
                        <tr>
                          <th style="border:1.5px solid ${classHex};padding:3px 6px;font-size:12px;font-weight:900;color:${classHex};text-align:center;width:50%;">Position</th>
                          <th style="border:1.5px solid ${classHex};padding:3px 6px;font-size:12px;font-weight:900;color:${classHex};text-align:center;width:50%;">Percentage</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td style="border:1.5px solid ${classHex};padding:12px 6px;font-size:14px;font-weight:900;color:#0F172A;text-align:center;height:44px;">
                            ${esc(exams.overallPerformance ? `${exams.overallPerformance.positionLabel} (${exams.overallPerformance.grade})` : '')}
                          </td>
                          <td style="border:1.5px solid ${classHex};padding:12px 6px;font-size:14px;font-weight:900;color:#0F172A;text-align:center;font-family:'Courier New',monospace;height:44px;">
                            ${esc(exams.overallPerformance ? `${exams.overallPerformance.percentage}%` : '')}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <div style="font-size:10px;font-weight:800;color:${classHex};line-height:1.45;text-align:center;font-family:'Courier New',monospace;">
                      A+ 91 - 100 &nbsp; A 81 - 90 &nbsp; B 71 - 80<br/>
                      C &nbsp;61 - 70 &nbsp;&nbsp; D 51 - 60 &nbsp; E 41 - 50
                    </div>
                  </div>`,
                  classHex,
                  'display:flex;',
                  'padding:8px 10px;width:100%;'
                )}
              </div>

            </div>
          </div>

        </div>
      </div>
    </div>
  `;
}
