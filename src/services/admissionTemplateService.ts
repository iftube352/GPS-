import QRCode from 'qrcode';
import { Student } from '../types';
import { getClassHexColor } from '../utils/classColors';
import {
  buildStudentQrPayload,
  formatAgeDetailed,
  formatAgeYearsOnly,
  getAdmissionClassDisplayName,
  getEnrolmentTypeDisplayLabel,
  splitNameForTwoToneCard,
} from '../utils/studentAgeAndFormat';
import { DateFormatter } from '../utils/dateFormatter';

const TEMPLATE_REGISTRY_KEY = 'gps_chambai_admission_templates_v1';

/**
 * Canonical Student Record fields available for mapping into built-in or future uploaded PDF templates.
 */
export const ADMISSION_TEMPLATE_FIELD_KEYS = [
  'studentId',
  'admissionNo',
  'admissionDate',
  'name',
  'fatherName',
  'dob',
  'gender',
  'fatherCnic',
  'fatherMobile',
  'className',
  'enrolmentType',
  'enrolmentTypeLabel',
  'rollNo',
  'ageYears',
  'ageDetailed',
  'religion',
  'nation',
  'fatherJob',
  'fatherSalary',
  'permanentAddress',
  'currentAddress',
  'photoUrl',
  'qrPayload',
  'schoolName',
  'emisCode',
] as const;

export type AdmissionTemplateFieldKey = (typeof ADMISSION_TEMPLATE_FIELD_KEYS)[number];

export interface PdfFieldCoordinate {
  page: number;
  x: number;
  y: number;
  fontSize?: number;
  maxWidth?: number;
}

export interface AdmissionFormTemplateConfig {
  id: string;
  name: string;
  description: string;
  templateType: 'builtin_a4' | 'custom_pdf';
  isDefault?: boolean;
  pdfAssetDataUrl?: string;
  fieldMappings: Partial<Record<AdmissionTemplateFieldKey, PdfFieldCoordinate | string>>;
  createdAt: string;
}

export const DEFAULT_BUILTIN_ADMISSION_TEMPLATE: AdmissionFormTemplateConfig = {
  id: 'gps-chambai-default-a4',
  name: 'GPS Chambai Official A4 Admission Form',
  description: 'Clean A4 printable Admission Form & Class-Colored QR Student ID Card preview.',
  templateType: 'builtin_a4',
  isDefault: true,
  fieldMappings: {
    admissionNo: 'Adm No.',
    admissionDate: 'Adm Date',
    name: 'Name',
    fatherName: 'Father Name',
    dob: 'Date of Birth',
    gender: 'Gender',
    fatherCnic: 'Father CNIC No.',
    fatherMobile: 'F/Mobile No.',
    className: 'Class',
    enrolmentTypeLabel: 'Enrollment Type',
    rollNo: 'Roll No',
    ageYears: 'Age (Years)',
    ageDetailed: 'Detailed Age',
    religion: 'Religion',
    nation: 'Nation',
    fatherJob: 'Father Job',
    fatherSalary: 'Father Salary',
    permanentAddress: 'Permanent Address',
    currentAddress: 'Current Address',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function getRegisteredAdmissionTemplates(): AdmissionFormTemplateConfig[] {
  try {
    const raw = localStorage.getItem(TEMPLATE_REGISTRY_KEY);
    if (!raw) return [DEFAULT_BUILTIN_ADMISSION_TEMPLATE];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEFAULT_BUILTIN_ADMISSION_TEMPLATE];
    }
    const hasDefault = parsed.some((t: AdmissionFormTemplateConfig) => t.id === DEFAULT_BUILTIN_ADMISSION_TEMPLATE.id);
    return hasDefault ? parsed : [DEFAULT_BUILTIN_ADMISSION_TEMPLATE, ...parsed];
  } catch {
    return [DEFAULT_BUILTIN_ADMISSION_TEMPLATE];
  }
}

/**
 * Registers a future uploaded custom PDF admission template with field mappings
 * so AdmissionModule can switch templates without rebuilding form logic.
 */
export function registerCustomAdmissionTemplate(
  template: Omit<AdmissionFormTemplateConfig, 'createdAt'>
): AdmissionFormTemplateConfig[] {
  const existing = getRegisteredAdmissionTemplates().filter((t) => t.id !== template.id);
  const fullConfig: AdmissionFormTemplateConfig = {
    ...template,
    createdAt: new Date().toISOString(),
  };
  const updated = [...existing, fullConfig];
  try {
    localStorage.setItem(TEMPLATE_REGISTRY_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota issues in restricted environments
  }
  return updated;
}

/**
 * Maps a centralized Student Record to canonical template fields using live dynamic age calculation.
 */
export function buildAdmissionTemplateData(
  student: Student,
  refDate: Date = new Date()
): Record<AdmissionTemplateFieldKey, string> {
  const genderStr =
    student.gender === 'F' || student.gender === 'Female'
      ? 'F — Female'
      : student.gender === 'M' || student.gender === 'Male'
        ? 'M — Male'
        : '—';

  return {
    studentId: student.id,
    admissionNo: student.admissionNo || '—',
    admissionDate: DateFormatter.format(student.admissionDate),
    name: student.name || '—',
    fatherName: student.fatherName || '—',
    dob: DateFormatter.format(student.dob),
    gender: genderStr,
    fatherCnic: student.fatherCnic || '—',
    fatherMobile: student.fatherMobile || student.contactNo || student.mobileNo || '—',
    className: getAdmissionClassDisplayName(student.classId || student.className),
    enrolmentType: student.enrolmentType || student.admissionCategory || 'F',
    enrolmentTypeLabel: getEnrolmentTypeDisplayLabel(student.enrolmentType || student.admissionCategory),
    rollNo: student.rollNo || '—',
    ageYears: formatAgeYearsOnly(student.dob, refDate) || '—',
    ageDetailed: formatAgeDetailed(student.dob, refDate),
    religion: student.religion || '',
    nation: student.nation || '',
    fatherJob: student.fatherJob || '',
    fatherSalary: student.fatherSalary || '',
    permanentAddress: student.permanentAddress || student.address || '',
    currentAddress: student.currentAddress || '',
    photoUrl: student.photoUrl || student.avatarUrl || '',
    qrPayload: buildStudentQrPayload(student),
    schoolName: 'Govt. Primary School Chambai Kohat',
    emisCode: '16454',
  };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates an inline SVG circular school seal dynamically tinted in the student's current class color,
 * matching the official circular seal in the uploaded QR Student ID Card reference image.
 */
export function buildDynamicSchoolSealSvg(accentHex: string, sizePx: number = 66): string {
  const uid = `seal_${accentHex.replace(/[^a-zA-Z0-9]/g, '')}_${sizePx}`;
  return `
    <svg width="${sizePx}" height="${sizePx}" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Govt. Primary School Chambai Kohat Seal">
      <defs>
        <path id="${uid}_top" d="M 16,60 A 44,44 0 1,1 104,60" />
        <path id="${uid}_bot" d="M 24,78 A 40,40 0 0,0 96,78" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="${accentHex}" />
      <circle cx="60" cy="60" r="39" fill="#FFFFFF" />
      <text fill="#FFFFFF" font-size="10.2" font-weight="800" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.4">
        <textPath href="#${uid}_top" startOffset="50%" text-anchor="middle">Govt. Primary School Chambai</textPath>
      </text>
      <text fill="#FFFFFF" font-size="10.5" font-weight="900" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="2.2">
        <textPath href="#${uid}_bot" startOffset="50%" text-anchor="middle">KOHAT</textPath>
      </text>
      <!-- Open Book Emblem -->
      <g fill="none" stroke="${accentHex}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
        <path d="M 60,44 C 52,39 42,38 34,43 L 28,70 C 39,67 51,69 60,77 C 69,69 81,67 92,70 L 86,43 C 78,38 68,39 60,44 Z" fill="#FFFFFF" />
        <line x1="60" y1="44" x2="60" y2="77" />
        <path d="M 32,73 C 42,71 52,73 60,80 C 68,73 78,71 88,73" stroke-width="2" />
      </g>
      <text x="46" y="57" fill="${accentHex}" font-size="7" font-weight="700" text-anchor="middle" font-family="Noto Nastaliq Urdu, serif">تقویٰ</text>
      <text x="74" y="57" fill="${accentHex}" font-size="7" font-weight="700" text-anchor="middle" font-family="Noto Nastaliq Urdu, serif">علم</text>
    </svg>
  `;
}

/**
 * Generates an inline SVG circular KP ESED / ISU seal dynamically tinted in the student's class color,
 * matching the top-right official seal in the uploaded STUDENT_PROFILE reference document.
 */
export function buildDynamicKpesedSealSvg(accentHex: string, sizePx: number = 66): string {
  const uid = `kpesed_${accentHex.replace(/[^a-zA-Z0-9]/g, '')}_${sizePx}`;
  return `
    <svg width="${sizePx}" height="${sizePx}" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Elementary and Secondary Education Department KP Seal">
      <defs>
        <path id="${uid}_top" d="M 16,60 A 44,44 0 1,1 104,60" />
        <path id="${uid}_bot" d="M 18,74 A 42,42 0 0,0 102,74" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="#FFFFFF" stroke="${accentHex}" stroke-width="3.5" />
      <circle cx="60" cy="60" r="40" fill="${accentHex}" />
      <text fill="${accentHex}" font-size="7.2" font-weight="900" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.4">
        <textPath href="#${uid}_top" startOffset="50%" text-anchor="middle">ELEMENTARY &amp; SECONDARY</textPath>
      </text>
      <text fill="${accentHex}" font-size="7.2" font-weight="900" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.3">
        <textPath href="#${uid}_bot" startOffset="50%" text-anchor="middle">EDUCATION DEPT • KP</textPath>
      </text>
      <g fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M 60,46 C 53,42 45,41 38,45 L 34,64 C 43,62 52,63 60,69 C 68,63 77,62 86,64 L 82,45 C 75,41 67,42 60,46 Z" fill="#FFFFFF" stroke="${accentHex}" stroke-width="1.5" />
        <line x1="60" y1="46" x2="60" y2="69" stroke="${accentHex}" stroke-width="1.5" />
      </g>
      <text x="60" y="82" fill="#FFFFFF" font-size="9" font-weight="900" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.8">KPESED</text>
      <text x="60" y="92" fill="#FFFFFF" font-size="6.4" font-weight="700" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif">EMIS 16454</text>
    </svg>
  `;
}

export async function generateStudentQrDataUrl(student: Student): Promise<string> {
  const payload = buildStudentQrPayload(student);
  try {
    return await QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    });
  } catch {
    return '';
  }
}

/**
 * Generates printable HTML for the class-colored QR Student ID Card matching
 * the uploaded reference layout (QR_Student_ID_Card_b0cb690f.png).
 * Privacy rule: NEVER includes Father CNIC.
 */
export function renderStudentQrIdCardHtml(
  student: Student,
  qrDataUrl: string,
  refDate: Date = new Date()
): string {
  const classHex = getClassHexColor(student.classId);
  const classLabel = getAdmissionClassDisplayName(student.classId || student.className);
  const detailedAge = formatAgeDetailed(student.dob, refDate);
  const { firstPart, accentPart } = splitNameForTwoToneCard(student.name);
  const photo = student.photoUrl || student.avatarUrl || '';
  const sealSvg = buildDynamicSchoolSealSvg(classHex, 60);

  return `
    <div style="width:316px;margin:0 auto;background:#ffffff;border:1.5px solid #e2e8f0;border-radius:18px;overflow:hidden;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;position:relative;box-shadow:0 6px 20px rgba(15,23,42,0.08);">
      <!-- Top Header: Circular School Seal + Identity Card Title -->
      <div style="padding:12px 16px 10px 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#ffffff;">
        <div style="flex-shrink:0;line-height:0;">${sealSvg}</div>
        <div style="flex:1;text-align:left;padding-left:4px;">
          <div style="font-size:25px;font-weight:900;color:${classHex};line-height:1.05;letter-spacing:-0.02em;">Identity Card</div>
          <div style="font-size:9px;font-weight:800;color:#475569;margin-top:2px;letter-spacing:0.03em;">EMIS: 16454 • CLASS ${escapeHtml(classLabel)}</div>
        </div>
      </div>

      <!-- Horizontal Class-Colored Ribbon Band with Centered Overlapping Rounded-Square Photo -->
      <div style="position:relative;height:142px;display:flex;align-items:center;justify-content:center;background:#ffffff;">
        <div style="position:absolute;left:0;right:0;top:24px;height:78px;background:${classHex};"></div>
        <div style="position:relative;z-index:2;width:130px;height:130px;border-radius:18px;border:4px solid ${classHex};outline:2px solid #ffffff;background:#f8fafc;overflow:hidden;box-shadow:0 6px 14px rgba(15,23,42,0.22);display:flex;align-items:center;justify-content:center;">
          ${
            photo
              ? `<img src="${escapeHtml(photo)}" alt="${escapeHtml(student.name)}" style="width:100%;height:100%;object-fit:cover;" />`
              : `<div style="font-size:38px;font-weight:900;color:${classHex};">${escapeHtml((student.name || 'S').slice(0, 1).toUpperCase())}</div>`
          }
        </div>
      </div>

      <!-- Lower Card Body with Vertical Edge Accent Lines -->
      <div style="position:relative;padding:6px 22px 16px 22px;background:#ffffff;">
        <!-- Left Vertical Accent Line -->
        <div style="position:absolute;left:10px;top:0;bottom:34px;width:2px;background:${classHex};"></div>
        <div style="position:absolute;left:10px;bottom:14px;height:16px;width:2px;border-left:2px dashed ${classHex};"></div>
        <!-- Right Vertical Accent Line -->
        <div style="position:absolute;right:10px;top:4px;height:20px;width:2px;border-right:2px dashed ${classHex};"></div>
        <div style="position:absolute;right:10px;top:28px;bottom:10px;width:2px;background:${classHex};"></div>

        <!-- Two-Tone Bold Student Name -->
        <div style="text-align:center;margin-bottom:8px;line-height:1.15;">
          <span style="font-size:19px;font-weight:900;color:#0f172a;letter-spacing:0.01em;">${escapeHtml(firstPart)}</span>
          ${
            accentPart
              ? ` <span style="font-size:19px;font-weight:900;color:${classHex};letter-spacing:0.01em;">${escapeHtml(accentPart)}</span>`
              : ''
          }
        </div>

        <!-- Compact Structured Student Details (NO Father CNIC) -->
        <div style="border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;padding:7px 4px;margin-bottom:10px;font-size:10px;line-height:1.45;">
          <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
            <span style="color:#64748b;font-weight:700;">Father:</span>
            <span style="color:#0f172a;font-weight:800;text-align:right;">${escapeHtml(student.fatherName)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
            <span style="color:#64748b;font-weight:700;">Adm No.:</span>
            <span style="color:#0f172a;font-weight:800;font-family:monospace;">${escapeHtml(student.admissionNo)}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
            <span style="color:#64748b;font-weight:700;">Class / Roll:</span>
            <span style="font-weight:900;color:${classHex};">${escapeHtml(classLabel)} • Roll #${escapeHtml(student.rollNo || '01')}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;margin-bottom:2px;">
            <span style="color:#64748b;font-weight:700;">DOB:</span>
            <span style="color:#0f172a;font-weight:700;">${escapeHtml(DateFormatter.format(student.dob))}</span>
          </div>
          <div style="display:flex;justify-content:space-between;gap:6px;">
            <span style="color:#64748b;font-weight:700;">Age:</span>
            <span style="color:#0f172a;font-weight:800;">${escapeHtml(detailedAge)}</span>
          </div>
        </div>

        <!-- Centered Scannable QR Code (Permanent Student ID only) -->
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;">
          <div style="width:104px;height:104px;padding:4px;border:2px solid ${classHex};border-radius:10px;background:#ffffff;display:flex;align-items:center;justify-content:center;">
            ${
              qrDataUrl
                ? `<img src="${qrDataUrl}" alt="Student QR Code" style="width:100%;height:100%;object-fit:contain;" />`
                : `<div style="font-size:10px;color:#64748b;font-weight:800;">QR READY</div>`
            }
          </div>
          <div style="margin-top:4px;font-size:8.5px;font-weight:800;color:#64748b;letter-spacing:0.04em;">
            ID: ${escapeHtml(student.id)} • GPS CHAMBAI KOHAT
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Builds the clean A4 Portrait Official Admission Form Print Preview HTML
 * mapped from the centralized Student Record (with embedded QR Student ID Card preview).
 */
export function renderAdmissionFormPreviewHtml(
  student: Student,
  qrDataUrl: string,
  templateId?: string,
  refDate: Date = new Date()
): string {
  const data = buildAdmissionTemplateData(student, refDate);
  const classHex = getClassHexColor(student.classId);
  const qrCardHtml = renderStudentQrIdCardHtml(student, qrDataUrl, refDate);
  const templates = getRegisteredAdmissionTemplates();
  const activeTemplate =
    templates.find((t) => t.id === templateId) || DEFAULT_BUILTIN_ADMISSION_TEMPLATE;

  return `
    <div style="max-width:740px;margin:0 auto;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border:2px solid ${classHex};border-radius:14px;padding:12px 16px;margin-bottom:14px;background:#f8fafc;">
        <div>
          <div style="font-size:10px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.06em;">
            Student Admission Record • ${escapeHtml(activeTemplate.name)}
          </div>
          <div style="font-size:19px;font-weight:900;color:#0f172a;margin-top:2px;">
            ${escapeHtml(data.name)}
          </div>
          <div style="font-size:12px;font-weight:700;color:#334155;margin-top:2px;">
            Father Name: <strong>${escapeHtml(data.fatherName)}</strong> &nbsp;|&nbsp;
            Class: <strong style="color:${classHex};">${escapeHtml(data.className)}</strong> &nbsp;|&nbsp;
            Roll No: <strong>#${escapeHtml(data.rollNo)}</strong>
          </div>
        </div>
        <div style="width:80px;height:80px;border-radius:16px;overflow:hidden;border:3px solid ${classHex};background:#ffffff;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
          ${
            data.photoUrl
              ? `<img src="${escapeHtml(data.photoUrl)}" alt="${escapeHtml(data.name)}" style="width:100%;height:100%;object-fit:cover;" />`
              : `<span style="font-size:24px;font-weight:900;color:${classHex};">${escapeHtml(data.name.slice(0, 1))}</span>`
          }
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:11.5px;">
        <thead>
          <tr>
            <th colspan="4" style="background:${classHex};color:${classHex === '#FFC000' ? '#0f172a' : '#ffffff'};padding:7px 10px;text-align:left;font-size:12px;font-weight:900;border:1px solid ${classHex};">
              OFFICIAL STUDENT ADMISSION PARTICULARS (18 STANDARD FIELDS)
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th style="width:22%;background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">1. Adm No.</th>
            <td style="width:28%;border:1px solid #cbd5e1;padding:6px 8px;font-weight:800;font-family:monospace;">${escapeHtml(data.admissionNo)}</td>
            <th style="width:22%;background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">2. Adm Date</th>
            <td style="width:28%;border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapeHtml(data.admissionDate)}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">3. Name</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:800;">${escapeHtml(data.name)}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">4. Father Name</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapeHtml(data.fatherName)}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">5. Date of Birth</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapeHtml(data.dob)}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">6. Gender</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:700;">${escapeHtml(data.gender)}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">7. Father CNIC No.</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">${escapeHtml(data.fatherCnic)}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">8. F/Mobile No.</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-family:monospace;">${escapeHtml(data.fatherMobile)}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">9. Class</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:900;color:${classHex};">${escapeHtml(data.className)}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">10. Enrollment Type</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:800;">${escapeHtml(data.enrolmentTypeLabel)}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">11. Roll No</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:800;">${escapeHtml(data.rollNo)}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">12. Age</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;font-weight:800;">${escapeHtml(data.ageYears)} (${escapeHtml(data.ageDetailed)})</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">13. Religion</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.religion || '—')}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">14. Nation</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.nation || '—')}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">15. Father Job</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.fatherJob || '—')}</td>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">16. Father Salary</th>
            <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.fatherSalary || '—')}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">17. Permanent Address</th>
            <td colspan="3" style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.permanentAddress || '—')}</td>
          </tr>
          <tr>
            <th style="background:#f1f5f9;border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">18. Current Address</th>
            <td colspan="3" style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(data.currentAddress || '—')}</td>
          </tr>
        </tbody>
      </table>

      <!-- Embedded QR Student ID Card Preview -->
      <div style="page-break-inside:avoid;margin-top:10px;padding:12px;border:1px dashed #cbd5e1;border-radius:14px;background:#f8fafc;">
        <div style="text-align:center;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">
          Linked QR Student Identity Card Preview
        </div>
        ${qrCardHtml}
      </div>

      <!-- Signatures -->
      <div style="display:flex;justify-content:space-between;gap:24px;margin-top:28px;padding-top:8px;">
        <div style="flex:1;text-align:center;border-top:1.5px solid #334155;padding-top:6px;font-size:11px;font-weight:800;">
          Parent / Guardian Signature
        </div>
        <div style="flex:1;text-align:center;border-top:1.5px solid #334155;padding-top:6px;font-size:11px;font-weight:800;">
          Admission Incharge
        </div>
        <div style="flex:1;text-align:center;border-top:1.5px solid #334155;padding-top:6px;font-size:11px;font-weight:800;">
          Headmaster — GPS Chambai Kohat
        </div>
      </div>
    </div>
  `;
}

/**
 * Builds the filtered A4 Admission Register HTML (omitting private Father CNIC).
 */
export function renderAdmissionRegisterHtml(
  students: Student[],
  classFilterLabel: string,
  enrolmentFilterLabel: string,
  refDate: Date = new Date()
): string {
  const rows = students
    .map((st, idx) => {
      const clsHex = getClassHexColor(st.classId);
      const clsLabel = getAdmissionClassDisplayName(st.classId || st.className);
      const enrLabel = getEnrolmentTypeDisplayLabel(st.enrolmentType || st.admissionCategory);
      const detailedAge = formatAgeDetailed(st.dob, refDate);
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="font-family:monospace;font-weight:800;">${escapeHtml(st.admissionNo)}</td>
          <td style="text-align:center;font-weight:800;">${escapeHtml(st.rollNo || String(idx + 1))}</td>
          <td style="font-weight:800;">${escapeHtml(st.name)}</td>
          <td>${escapeHtml(st.fatherName)}</td>
          <td style="font-weight:900;color:${clsHex};">${escapeHtml(clsLabel)}</td>
          <td>${escapeHtml(enrLabel)}</td>
          <td>${escapeHtml(DateFormatter.format(st.dob))}</td>
          <td style="white-space:nowrap;">${escapeHtml(detailedAge)}</td>
          <td>${escapeHtml(st.fatherMobile || st.contactNo || st.mobileNo || '—')}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div style="font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0f172a;">
      <p style="font-size:11.5px;margin-bottom:10px;">
        <strong>Class Filter:</strong> ${escapeHtml(classFilterLabel)} &nbsp;|&nbsp;
        <strong>Enrolment Type:</strong> ${escapeHtml(enrolmentFilterLabel)} &nbsp;|&nbsp;
        <strong>Records:</strong> ${students.length}
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr>
            <th>#</th>
            <th>Adm No.</th>
            <th>Roll No</th>
            <th>Name</th>
            <th>Father Name</th>
            <th>Class</th>
            <th>Enrolment Type</th>
            <th>DOB</th>
            <th>Age</th>
            <th>F/Mobile No.</th>
          </tr>
        </thead>
        <tbody>
          ${
            rows ||
            '<tr><td colspan="10" style="text-align:center;padding:16px;color:#64748b;">No student records match the current filter.</td></tr>'
          }
        </tbody>
      </table>
    </div>
  `;
}
