import QRCode from 'qrcode';
import { StaffMember } from '../types';
import { DateFormatter } from '../utils/dateFormatter';

export const TEACHER_QR_PREFIX = 'GPS-CHAMBAI-TID:';

export function getOfflineStaffAvatarDataUrl(
  name: string = 'Staff',
  accentHex: string = '#05583a'
): string {
  const cleanName = (name || 'S').trim();
  const parts = cleanName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : cleanName.slice(0, 2).toUpperCase() || 'ST';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
    <rect width="240" height="240" rx="120" fill="${accentHex}" />
    <circle cx="120" cy="120" r="108" fill="none" stroke="#e6df19" stroke-width="6" opacity="0.85" />
    <text x="120" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="78" font-weight="800" fill="#ffffff">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function resolveStaffAvatarSrc(staff?: Partial<StaffMember> | null, accentHex = '#05583a'): string {
  const url = (staff?.photoUrl || '').trim();
  if (url && !url.includes('unsplash.com')) {
    return url;
  }
  return getOfflineStaffAvatarDataUrl(staff?.name || 'Staff', accentHex);
}

/**
 * Deterministic, collision-free, privacy-safe Teacher QR payload.
 * Never embeds raw CNIC.
 */
export function buildTeacherQrPayload(
  staff: Pick<StaffMember, 'id' | 'personalNo'>
): string {
  const cleanId = String(staff.id || '').trim();
  const cleanPno = String(staff.personalNo || 'NA')
    .trim()
    .replace(/\|/g, '-');
  return `${TEACHER_QR_PREFIX}${cleanId}|${cleanPno || 'NA'}`;
}

export interface ParsedTeacherQrResult {
  valid: boolean;
  staff?: StaffMember;
  reason?: string;
}

/**
 * Parses and strictly validates a scanned QR string against registered school staff.
 * Rejects unknown codes, empty codes, or student QR codes.
 */
export function parseTeacherQrPayload(
  rawInput: string,
  staffList: StaffMember[]
): ParsedTeacherQrResult {
  const raw = (rawInput || '').trim();
  if (!raw) {
    return { valid: false, reason: 'Empty QR code payload.' };
  }

  if (raw.startsWith(TEACHER_QR_PREFIX)) {
    const body = raw.slice(TEACHER_QR_PREFIX.length).trim();
    const [idPart, pnoPart] = body.split('|').map((v) => v.trim());
    if (!idPart) {
      return { valid: false, reason: 'Malformed Teacher QR token (missing Teacher ID).' };
    }

    const byId = staffList.find((s) => s.id === idPart);
    if (!byId) {
      return {
        valid: false,
        reason: `Unknown Teacher QR: No registered staff found for ID "${idPart}".`,
      };
    }

    if (
      pnoPart &&
      pnoPart !== 'NA' &&
      byId.personalNo &&
      byId.personalNo.trim().toLowerCase() !== pnoPart.toLowerCase()
    ) {
      return {
        valid: false,
        reason: `QR verification mismatch for "${byId.name}" (Personal No does not match).`,
      };
    }

    return { valid: true, staff: byId };
  }

  // Fallback check if stored qrToken matches directly (still scoped strictly to Teacher ID tokens)
  const exactTokenMatch = staffList.find((s) => s.qrToken && s.qrToken === raw);
  if (exactTokenMatch) {
    return { valid: true, staff: exactTokenMatch };
  }

  return {
    valid: false,
    reason: `Unrecognized QR "${raw.slice(0, 40)}": Only official GPS Chambai Teacher ID QRs are accepted.`,
  };
}

/**
 * Generates QR code matching Teacher_ID_efbaf586.jpg with colored corner finder squares
 * (top-left blue, top-right green, bottom-left rose/red).
 */
export async function generateColoredTeacherQrDataUrlAsync(payload: string): Promise<string> {
  if (typeof document === 'undefined') {
    return '';
  }

  try {
    const qrData = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const count = qrData.modules.size;
    const scale = 8;
    const margin = 2;
    const sizePx = (count + margin * 2) * scale;

    const canvas = document.createElement('canvas');
    canvas.width = sizePx;
    canvas.height = sizePx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, sizePx, sizePx);

    const getFinderColor = (r: number, c: number): string => {
      if (r < 7 && c < 7) return '#0284c7'; // Top-left blue
      if (r < 7 && c >= count - 7) return '#16a34a'; // Top-right green
      if (r >= count - 7 && c < 7) return '#e11d48'; // Bottom-left red/rose
      return '#0f172a';
    };

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qrData.modules.get(r, c)) {
          ctx.fillStyle = getFinderColor(r, c);
          ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
    }

    return canvas.toDataURL('image/png');
  } catch {
    return await QRCode.toDataURL(payload, { width: 220, margin: 1 });
  }
}

/**
 * Crisp Code-128 style horizontal SVG barcode for Personal No / Verification footer.
 */
export function buildBarcodeSvg(value: string, width = 260, height = 34): string {
  const safeVal = (value || '00000000').trim();
  const bars: string[] = [];
  let x = 2;
  const totalUnitWidth = Math.max(180, width);
  const seedStr = safeVal + 'GPSCHAMBAI16454';
  let idx = 0;

  while (x < totalUnitWidth - 6) {
    const code = seedStr.charCodeAt(idx % seedStr.length) + idx * 7;
    const barW = (code % 3) + 1.5;
    const gapW = ((code >> 2) % 3) + 1.2;
    bars.push(`<rect x="${x.toFixed(1)}" y="0" width="${barW.toFixed(1)}" height="${height}" fill="#0f172a"/>`);
    x += barW + gapW;
    idx += 1;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalUnitWidth} ${height}" width="100%" height="${height}" preserveAspectRatio="none">${bars.join('')}</svg>`;
}

export function buildTeacherIdCardHtmlSync(
  staff: StaffMember,
  qrDataUrl: string,
  overrides?: Partial<StaffMember>
): string {
  const s: StaffMember = { ...staff, ...(overrides || {}) };
  const avatarSrc = resolveStaffAvatarSrc(s, '#05583a');
  const fullName = (s.name || 'TEACHER NAME').toUpperCase();
  const designationLine = `${(s.designation || 'PST').toUpperCase()} (BPS-${String(s.bps ?? 14).padStart(2, '0')})`;
  const personalNo = (s.personalNo || '00000000').trim();
  const fatherName = s.fatherName || '—';
  const cnic = s.cnic || '—';
  const dob = DateFormatter.format(s.dob);
  const apptDate = DateFormatter.format(s.joiningDate);
  const qualification = s.qualification || '—';
  const mobile = s.contactNo || s.phone || '—';
  const officePhone = s.officePhone || '0922-000000';
  const idMark = s.idMark || 'Nil';
  const bloodGroup = s.bloodGroup || '—';
  const address = s.address || 'Chambai, District Kohat';

  const frontBarcodeSvg = buildBarcodeSvg(personalNo, 230, 30);
  const backBarcodeSvg = buildBarcodeSvg(`${personalNo}|16454|${s.id}`, 340, 34);

  const chipSvg = `<svg viewBox="0 0 48 36" width="44" height="33" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="46" height="34" rx="6" fill="#eab308" stroke="#854d0e" stroke-width="1.5"/>
    <path d="M1 12 H16 M32 12 H47 M1 24 H16 M32 24 H47 M16 1 V35 M32 1 V35 M16 18 H32" stroke="#854d0e" stroke-width="1.2" fill="none"/>
  </svg>`;

  const pakFlagSvg = `<svg viewBox="0 0 32 22" width="28" height="19" xmlns="http://www.w3.org/2000/svg">
    <rect width="32" height="22" fill="#01411c" rx="2"/>
    <rect width="8" height="22" fill="#ffffff" rx="1"/>
    <circle cx="20.5" cy="11" r="5.5" fill="#ffffff"/>
    <circle cx="22" cy="10" r="4.5" fill="#01411c"/>
    <polygon points="22.8,7.5 23.4,9.2 25.1,9.2 23.7,10.2 24.2,11.8 22.8,10.8 21.4,11.8 21.9,10.2 20.5,9.2 22.2,9.2" fill="#ffffff"/>
  </svg>`;

  const watermarkCrest = `<img src="/assets/aistudio/Logo_2_ac795569.png" alt="" style="position:absolute;left:50%;top:54%;transform:translate(-50%,-50%);width:130px;height:130px;opacity:0.08;pointer-events:none;object-fit:contain;" />`;

  return `
  <div data-standalone-doc="true" style="max-width:440px;margin:0 auto;padding:8px;font-family:Arial,Helvetica,sans-serif;color:#0f172a;background:#ffffff;">
    <!-- FRONT SIDE: EXACT TEACHER_ID.JPG TOP CARD -->
    <div style="border:2px solid #05583a;border-radius:16px;overflow:hidden;background:#ffffff;box-shadow:0 4px 14px rgba(15,23,42,0.12);margin-bottom:14px;page-break-inside:avoid;break-inside:avoid;">
      <!-- Dark Green Top Header -->
      <div style="background:#05583a;background-image:radial-gradient(rgba(255,255,255,0.08) 1px,transparent 1px);background-size:10px 10px;padding:8px 12px;display:flex;align-items:center;gap:10px;color:#ffffff;">
        <div style="background:#ffffff;border-radius:6px;padding:3px;width:54px;height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;">
          <img src="/assets/aistudio/20260903_200547_79893d25.png" alt="KPESED" style="width:42px;height:42px;object-fit:contain;" />
          <div style="font-size:7px;font-weight:900;color:#05583a;letter-spacing:0.04em;margin-top:1px;">KPESED</div>
        </div>
        <div style="text-align:center;flex:1;line-height:1.2;">
          <div style="font-size:12px;font-weight:900;letter-spacing:0.02em;">GOVERNMENT OF KHYBER PAKHTUNKHWA</div>
          <div style="font-size:11px;font-weight:800;">ELEMENTARY &amp; SECONDARY EDUCATION</div>
          <div style="font-size:11px;font-weight:800;">DEPARTMENT</div>
        </div>
      </div>

      <!-- Bright Yellow Accent Stripe -->
      <div style="height:8px;background:#e6df19;width:100%;"></div>

      <!-- Center Body -->
      <div style="position:relative;padding:10px 14px 8px 14px;background:#ffffff;min-height:158px;">
        ${watermarkCrest}
        <div style="position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <!-- Left / Center Identity Info -->
          <div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;">
            <div style="display:flex;align-items:center;justify-content:flex-end;margin-bottom:2px;">
              ${pakFlagSvg}
            </div>
            <div style="text-align:center;padding:2px 4px 6px 4px;">
              <div style="font-size:18px;font-weight:900;color:#000000;letter-spacing:0.02em;line-height:1.15;word-break:break-word;">${fullName}</div>
              <div style="font-size:12.5px;font-weight:800;color:#111827;margin-top:2px;">${designationLine}</div>
            </div>

            <!-- EMV Chip + Personal # + Barcode Row -->
            <div style="display:flex;align-items:center;gap:10px;margin-top:4px;">
              <div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex-shrink:0;">
                ${chipSvg}
                <div style="width:26px;height:26px;border-radius:50%;border:1px solid #cbd5e1;background:#ffffff;"></div>
              </div>
              <div style="flex:1;min-width:0;">
                <div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-bottom:2px;">
                  <span>Personal # &nbsp;</span>
                  <strong style="font-size:13px;letter-spacing:0.03em;">${personalNo}</strong>
                </div>
                <div style="max-width:210px;">${frontBarcodeSvg}</div>
              </div>
            </div>
          </div>

          <!-- Right Rectangular Photo & District Education Officer -->
          <div style="width:94px;flex-shrink:0;text-align:center;">
            <div style="width:90px;height:106px;border:1.5px solid #94a3b8;background:#f8fafc;margin:0 auto;overflow:hidden;border-radius:3px;">
              <img src="${avatarSrc}" alt="${fullName}" style="width:100%;height:100%;object-fit:cover;display:block;" />
            </div>
            <div style="font-size:8.5px;font-weight:900;color:#1e1b4b;margin-top:4px;line-height:1.15;">
              District Education Officer
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Green Band -->
      <div style="background:#05583a;background-image:radial-gradient(rgba(255,255,255,0.08) 1px,transparent 1px);background-size:10px 10px;color:#ffffff;padding:7px 14px;display:flex;align-items:center;justify-content:space-between;">
        <div style="font-size:14px;font-weight:900;letter-spacing:0.04em;margin-left:22%;">SERVICE IDENTITY CARD</div>
        <div style="font-size:9px;font-weight:700;opacity:0.95;">Issuing Authority</div>
      </div>
    </div>

    <!-- BACK SIDE: EXACT TEACHER_ID.JPG BOTTOM CARD -->
    <div style="border:2px solid #05583a;border-radius:16px;overflow:hidden;background:#ffffff;box-shadow:0 4px 14px rgba(15,23,42,0.12);page-break-inside:avoid;break-inside:avoid;">
      <!-- Top Yellow Header Band -->
      <div style="height:18px;background:#e6df19;width:100%;"></div>

      <!-- Particulars + Colored Corner QR Code -->
      <div style="position:relative;padding:10px 14px 6px 14px;background:#ffffff;">
        ${watermarkCrest}
        <div style="position:relative;z-index:2;display:flex;gap:10px;align-items:flex-start;">
          <!-- Left Ruled Fields -->
          <div style="flex:1;min-width:0;font-size:10.5px;line-height:1.45;">
            ${[
              ["Father's Name:", fatherName],
              ['CNIC No:', cnic],
              ['Date of Birth:', dob],
              ['Date of Appt:', apptDate],
              ['Qualification:', qualification],
              ['Mobile #', mobile],
              ['Office #', officePhone],
              ['ID Mark :', idMark],
              ['B.Group:', bloodGroup],
              ['Address:', address],
            ]
              .map(
                ([lbl, val]) => `
              <div style="display:flex;align-items:baseline;border-bottom:1px solid #cbd5e1;padding:1.5px 0;">
                <span style="width:82px;font-weight:800;color:#0f172a;flex-shrink:0;">${lbl}</span>
                <span style="font-weight:700;color:#1e293b;word-break:break-word;">${val}</span>
              </div>`
              )
              .join('')}
          </div>

          <!-- Right Colored-Corner QR Code -->
          <div style="width:104px;flex-shrink:0;text-align:center;padding-top:14px;">
            <img src="${qrDataUrl}" alt="Teacher QR" style="width:98px;height:98px;display:block;margin:0 auto;border:1px solid #e2e8f0;border-radius:6px;padding:2px;background:#ffffff;" />
            <div style="font-size:7.5px;font-weight:800;color:#05583a;margin-top:3px;">SCAN FOR ATTENDANCE</div>
          </div>
        </div>
      </div>

      <!-- Verification Note & Bottom Full-Width Barcode -->
      <div style="padding:4px 14px 10px 14px;text-align:center;background:#ffffff;">
        <div style="font-size:9px;font-weight:800;color:#0f172a;margin-bottom:3px;">
          Note: For Information / Verification , Please Contact Distt. Edu. Office ,
        </div>
        <div>${backBarcodeSvg}</div>
      </div>
    </div>
  </div>`;
}

export async function buildTeacherIdCardHtmlAsync(
  staff: StaffMember,
  overrides?: Partial<StaffMember>
): Promise<{ html: string; qrPayload: string; qrDataUrl: string }> {
  const merged = { ...staff, ...(overrides || {}) };
  const qrPayload = merged.qrToken?.startsWith(TEACHER_QR_PREFIX)
    ? merged.qrToken
    : buildTeacherQrPayload(merged);
  const qrDataUrl = await generateColoredTeacherQrDataUrlAsync(qrPayload);
  const html = buildTeacherIdCardHtmlSync(merged, qrDataUrl);
  return { html, qrPayload, qrDataUrl };
}
