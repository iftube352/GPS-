/**
 * Scanner Image Engine
 * Pure TypeScript + Canvas/ImageData vision utilities for:
 * - Sobel edge & 4-corner document quad detection
 * - Perspective bilinear warp + book spine 2-page split + curved-page dewarping
 * - Edge finger/margin cleanup
 * - 15 non-destructive document filters + brightness/contrast/sharpness
 * - Reversible local handwriting removal + explicit-consent Cloud AI enhancement
 */

export type ScanSubMode =
  | 'single'
  | 'batch'
  | 'document'
  | 'book'
  | 'certificate'
  | 'id_card'
  | 'passport_form'
  | 'receipt'
  | 'whiteboard'
  | 'ocr'
  | 'handwriting_erase'
  | 'tts_reader'
  | 'pdf_tools';

export type ScanFilterPresetId =
  | 'original'
  | 'magic_color'
  | 'magic_pro'
  | 'enhanced_color'
  | 'grayscale'
  | 'bw_ink'
  | 'bw_threshold'
  | 'clean_white'
  | 'shadow_reduction'
  | 'background_cleanup'
  | 'low_light'
  | 'super_crisp'
  | 'book_cream'
  | 'warm_tone'
  | 'cool_tone'
  | 'high_contrast'
  | 'soft_scan'
  | 'eco_ink'
  | 'night_board';

export interface ScanPoint {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
}

export interface ScanAdjustments {
  brightness: number; // -50..50
  exposure?: number; // -50..50
  contrast: number; // -50..50
  saturation: number; // -50..50
  sharpness: number; // 0..100
  noiseReduction: number; // 0..100
  intensity: number; // 0..100 filter blend intensity
  rotationDeg: 0 | 90 | 180 | 270;
  dewarpBookCurve: boolean;
  cleanFingerBorders: boolean;
}

export const DEFAULT_SCAN_ADJUSTMENTS: ScanAdjustments = {
  brightness: 0,
  exposure: 0,
  contrast: 12,
  saturation: 0,
  sharpness: 35,
  noiseReduction: 0,
  intensity: 100,
  rotationDeg: 0,
  dewarpBookCurve: false,
  cleanFingerBorders: false,
};

export const SCAN_FILTER_PRESETS: Array<{
  id: ScanFilterPresetId;
  label: string;
  labelUr: string;
  swatch: string;
}> = [
  { id: 'original', label: 'Original / Color', labelUr: 'اصل رنگ', swatch: '#64748b' },
  { id: 'magic_color', label: 'Auto Enhance', labelUr: 'آٹو انہانس', swatch: '#0284c7' },
  { id: 'clean_white', label: 'Document', labelUr: 'دستاویز', swatch: '#e2e8f0' },
  { id: 'bw_threshold', label: 'Black & White', labelUr: 'بلیک اینڈ وائٹ', swatch: '#0f172a' },
  { id: 'grayscale', label: 'Grayscale', labelUr: 'گرے اسکیل', swatch: '#475569' },
  { id: 'super_crisp', label: 'Clear Text', labelUr: 'واضح تحریر', swatch: '#2563eb' },
  { id: 'book_cream', label: 'Book', labelUr: 'کتاب', swatch: '#fef3c7' },
  { id: 'low_light', label: 'Low Light', labelUr: 'کم روشنی', swatch: '#f59e0b' },
  { id: 'high_contrast', label: 'High Contrast', labelUr: 'ہائی کنٹراسٹ', swatch: '#7c3aed' },
  { id: 'magic_pro', label: 'Magic Pro', labelUr: 'میجک پرو', swatch: '#059669' },
  { id: 'enhanced_color', label: 'Enhanced Color', labelUr: 'رنگین', swatch: '#0d9488' },
  { id: 'shadow_reduction', label: 'No Shadow', labelUr: 'سایہ صاف', swatch: '#cbd5e1' },
  { id: 'background_cleanup', label: 'BG Cleanup', labelUr: 'پس منظر صاف', swatch: '#f8fafc' },
  { id: 'bw_ink', label: 'B&W Ink', labelUr: 'سیاہ سفید انک', swatch: '#1e293b' },
  { id: 'warm_tone', label: 'Warm', labelUr: 'وارم', swatch: '#d97706' },
  { id: 'cool_tone', label: 'Cool', labelUr: 'کول', swatch: '#0891b2' },
  { id: 'soft_scan', label: 'Soft Scan', labelUr: 'نرم اسکین', swatch: '#94a3b8' },
  { id: 'eco_ink', label: 'Eco Print', labelUr: 'ایکو پرنٹ', swatch: '#16a34a' },
  { id: 'night_board', label: 'Whiteboard', labelUr: 'وائٹ بورڈ', swatch: '#1e293b' },
];

export const SCAN_SUBMODES: Array<{
  id: ScanSubMode;
  label: string;
  labelUr: string;
  hint: string;
}> = [
  { id: 'single', label: 'Single Page', labelUr: 'سنگل صفحہ', hint: 'Auto-crop single page to A4' },
  { id: 'document', label: 'Document', labelUr: 'دستاویز', hint: 'Crisp office letter & official form' },
  { id: 'book', label: 'Book (2-Page)', labelUr: 'کتاب دو صفحات', hint: 'Split left/right pages + dewarp spine' },
  { id: 'id_card', label: 'ID Card', labelUr: 'شناختی کارڈ', hint: 'Front & Back combine on single A4' },
  { id: 'certificate', label: 'Certificate', labelUr: 'سرٹیفکیٹ', hint: 'Preserve official crest, seal & fine borders' },
  { id: 'passport_form', label: 'Official Form', labelUr: 'فارم', hint: 'Precision grid alignment & border clean' },
  { id: 'receipt', label: 'Receipt', labelUr: 'رسید / واؤچر', hint: 'Crisp voucher, challan & thermal ink contrast' },
  { id: 'whiteboard', label: 'Whiteboard', labelUr: 'وائٹ بورڈ', hint: 'Glare-free classroom board capture' },
  { id: 'batch', label: 'Batch', labelUr: 'بیچ اسکین', hint: 'Capture multiple pages into 1 PDF' },
  { id: 'ocr', label: 'OCR Text', labelUr: 'ٹیکسٹ نکالیں', hint: 'Extract editable text from scan' },
  { id: 'handwriting_erase', label: 'Erase Writing', labelUr: 'تحریر صاف', hint: 'Reversible ink & pen stroke cleanup' },
  { id: 'tts_reader', label: 'Read Aloud', labelUr: 'پڑھ کر سنائیں', hint: 'OCR + Spoken audio playback' },
  { id: 'pdf_tools', label: 'PDF Studio', labelUr: 'پی ڈی ایف ٹولز', hint: 'Merge, split, compress & rotate PDF' },
];

export const DEFAULT_DOCUMENT_QUAD: ScanPoint[] = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

export interface ScanNormalizedRect {
  x: number; // left 0..1
  y: number; // top 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface ScanQuadDetectionOptions {
  roi?: ScanNormalizedRect;
  expectedAspect?: number;
}

/**
 * Validates that 4 normalized crop points form a valid, non-self-intersecting,
 * convex quadrilateral with meaningful area inside the source image.
 */
export function validateScanQuad(corners: ScanPoint[]): { valid: boolean; reason?: string } {
  if (!Array.isArray(corners) || corners.length !== 4) {
    return { valid: false, reason: 'Exactly 4 crop corners are required.' };
  }

  for (const pt of corners) {
    if (
      !pt ||
      !Number.isFinite(pt.x) ||
      !Number.isFinite(pt.y) ||
      pt.x < 0 ||
      pt.x > 1 ||
      pt.y < 0 ||
      pt.y > 1
    ) {
      return { valid: false, reason: 'One or more crop points are outside the image bounds.' };
    }
  }

  // Minimum edge lengths so points cannot collapse onto each other
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.06) {
      return {
        valid: false,
        reason: 'Crop corners are too close together. Please spread all 4 points around the document.',
      };
    }
  }

  // Strict convexity & non-self-intersection check using cross-product signs
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const p0 = corners[i];
    const p1 = corners[(i + 1) % 4];
    const p2 = corners[(i + 2) % 4];
    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p1.x;
    const dy2 = p2.y - p1.y;
    const cross = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(cross) < 1e-4) {
      return {
        valid: false,
        reason: 'Three crop points are nearly collinear. Adjust corners to form a 4-sided page.',
      };
    }
    const curSign = cross > 0 ? 1 : -1;
    if (sign === 0) {
      sign = curSign;
    } else if (curSign !== sign) {
      return {
        valid: false,
        reason: 'Crop lines cross or form an inward angle. Arrange TL, TR, BR, BL corners cleanly.',
      };
    }
  }

  // Shoelace area check
  const area =
    0.5 *
    Math.abs(
      corners[0].x * corners[1].y -
        corners[1].x * corners[0].y +
        (corners[1].x * corners[2].y - corners[2].x * corners[1].y) +
        (corners[2].x * corners[3].y - corners[3].x * corners[2].y) +
        (corners[3].x * corners[0].y - corners[0].x * corners[3].y)
    );
  if (area < 0.025) {
    return {
      valid: false,
      reason: 'Selected crop area is too small. Please expand the corners around the document.',
    };
  }

  return { valid: true };
}

interface LineFitResult {
  slope: number;
  intercept: number;
  inliers: number;
  total: number;
}

/**
 * Fits a robust 2D line (dep = slope * indep + intercept) via median slope & intercept,
 * rejecting outliers (fingers, shadows, or background clutter) outside +/- 4.2% tolerance.
 */
function fitRobustLine(pts: Array<{ indep: number; dep: number }>): LineFitResult | null {
  if (pts.length < 4) return null;
  const slopes: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].indep - pts[i].indep;
      if (Math.abs(dx) > 0.04) {
        const m = (pts[j].dep - pts[i].dep) / dx;
        if (Math.abs(m) < 0.65) {
          slopes.push(m);
        }
      }
    }
  }
  const slope =
    slopes.length > 0
      ? slopes.slice().sort((a, b) => a - b)[Math.floor(slopes.length / 2)]
      : 0;

  const intercepts = pts.map((p) => p.dep - slope * p.indep).sort((a, b) => a - b);
  const intercept = intercepts[Math.floor(intercepts.length / 2)];

  let inliers = 0;
  let sumIndep = 0;
  let sumDep = 0;
  const inlierPts: Array<{ indep: number; dep: number }> = [];
  for (const p of pts) {
    const pred = slope * p.indep + intercept;
    if (Math.abs(p.dep - pred) <= 0.042) {
      inliers++;
      sumIndep += p.indep;
      sumDep += p.dep;
      inlierPts.push(p);
    }
  }

  if (inlierPts.length >= 4) {
    const meanX = sumIndep / inlierPts.length;
    const meanY = sumDep / inlierPts.length;
    let num = 0;
    let den = 0;
    for (const p of inlierPts) {
      num += (p.indep - meanX) * (p.dep - meanY);
      den += (p.indep - meanX) * (p.indep - meanX);
    }
    if (den > 1e-5) {
      const refinedSlope = Math.max(-0.58, Math.min(0.58, num / den));
      const refinedIntercept = meanY - refinedSlope * meanX;
      return {
        slope: refinedSlope,
        intercept: refinedIntercept,
        inliers: inlierPts.length,
        total: pts.length,
      };
    }
  }

  return { slope, intercept, inliers, total: pts.length };
}

/**
 * Pure TypeScript perspective 4-corner document, book, ID card & passport detector.
 * Uses 3x3 Gaussian smoothing, outer-vs-center brightness polarity, directional boundary steps,
 * robust 4-line regression (supporting rotated pages), and convex corner intersection.
 */
export function detectDocumentQuadFromRgba(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options?: ScanQuadDetectionOptions
): { corners: ScanPoint[]; confidence: number } {
  const roi = options?.roi;
  const fallbackQuad: ScanPoint[] = roi
    ? [
        { x: roi.x + roi.width * 0.06, y: roi.y + roi.height * 0.06 },
        { x: roi.x + roi.width * 0.94, y: roi.y + roi.height * 0.06 },
        { x: roi.x + roi.width * 0.94, y: roi.y + roi.height * 0.94 },
        { x: roi.x + roi.width * 0.06, y: roi.y + roi.height * 0.94 },
      ]
    : DEFAULT_DOCUMENT_QUAD;

  if (width < 32 || height < 32 || rgba.length < width * height * 4) {
    return { corners: fallbackQuad, confidence: 0.15 };
  }

  // If ROI specified, run detection on cropped ROI grid and map coordinates back to full frame
  const roiX0 = roi ? Math.max(0, Math.floor(roi.x * width)) : 0;
  const roiY0 = roi ? Math.max(0, Math.floor(roi.y * height)) : 0;
  const roiW = roi ? Math.max(32, Math.min(width - roiX0, Math.round(roi.width * width))) : width;
  const roiH = roi ? Math.max(32, Math.min(height - roiY0, Math.round(roi.height * height))) : height;

  const totalPx = roiW * roiH;
  const rawLuma = new Float32Array(totalPx);
  let sumL = 0;
  for (let y = 0; y < roiH; y++) {
    const srcRow = (roiY0 + y) * width + roiX0;
    const dstRow = y * roiW;
    for (let x = 0; x < roiW; x++) {
      const idx = (srcRow + x) * 4;
      const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
      rawLuma[dstRow + x] = lum;
      sumL += lum;
    }
  }
  const meanL = sumL / totalPx;

  let varSum = 0;
  for (let i = 0; i < totalPx; i += 2) {
    const d = rawLuma[i] - meanL;
    varSum += d * d;
  }
  const stdL = Math.sqrt(varSum / Math.max(1, totalPx / 2));

  // Completely flat / covered lens / uniform wall => no page detected
  if (stdL < 10) {
    return { corners: fallbackQuad, confidence: 0.18 };
  }

  // 3x3 binomial Gaussian smoothing to suppress sensor noise, shadows & table grain
  const luma = new Float32Array(rawLuma);
  for (let y = 1; y < roiH - 1; y++) {
    const row = y * roiW;
    const prevRow = (y - 1) * roiW;
    const nextRow = (y + 1) * roiW;
    for (let x = 1; x < roiW - 1; x++) {
      luma[row + x] =
        (rawLuma[prevRow + x - 1] +
          2 * rawLuma[prevRow + x] +
          rawLuma[prevRow + x + 1] +
          2 * rawLuma[row + x - 1] +
          4 * rawLuma[row + x] +
          2 * rawLuma[row + x + 1] +
          rawLuma[nextRow + x - 1] +
          2 * rawLuma[nextRow + x] +
          rawLuma[nextRow + x + 1]) /
        16;
    }
  }

  // Outer frame ring luminance vs central core luminance establishes document polarity (+1 light doc, -1 dark card)
  let borderSum = 0;
  let borderCount = 0;
  let centerSum = 0;
  let centerCount = 0;
  const bMarginX = Math.max(2, Math.floor(roiW * 0.06));
  const bMarginY = Math.max(2, Math.floor(roiH * 0.06));
  const cMinX = Math.floor(roiW * 0.34);
  const cMaxX = Math.ceil(roiW * 0.66);
  const cMinY = Math.floor(roiH * 0.34);
  const cMaxY = Math.ceil(roiH * 0.66);
  for (let y = 0; y < roiH; y += 2) {
    for (let x = 0; x < roiW; x += 2) {
      const lum = luma[y * roiW + x];
      if (x < bMarginX || x >= roiW - bMarginX || y < bMarginY || y >= roiH - bMarginY) {
        borderSum += lum;
        borderCount++;
      } else if (x >= cMinX && x <= cMaxX && y >= cMinY && y <= cMaxY) {
        centerSum += lum;
        centerCount++;
      }
    }
  }
  const borderMean = borderSum / Math.max(1, borderCount);
  const centerMean = centerSum / Math.max(1, centerCount);
  const polarityDelta = centerMean - borderMean;
  const hasClearPolarity = Math.abs(polarityDelta) >= 12;
  const polaritySign = polarityDelta >= 0 ? 1 : -1;

  // Adaptive multi-pixel boundary step threshold (ignores fine interior text, locks onto document boundary)
  const stepGradThresh = Math.max(11, Math.min(42, stdL * 0.45));
  const sampleCount = 16;
  const win = Math.max(3, Math.round(Math.min(roiW, roiH) * 0.036));

  const topPts: Array<{ indep: number; dep: number }> = [];
  const bottomPts: Array<{ indep: number; dep: number }> = [];
  const leftPts: Array<{ indep: number; dep: number }> = [];
  const rightPts: Array<{ indep: number; dep: number }> = [];

  const avgVertWindow = (x: number, yStart: number, yEnd: number) => {
    let s = 0;
    let c = 0;
    const ys = Math.max(0, yStart);
    const ye = Math.min(roiH - 1, yEnd);
    for (let yy = ys; yy <= ye; yy++) {
      s += luma[yy * roiW + x];
      c++;
    }
    return c > 0 ? s / c : borderMean;
  };

  const avgHorizWindow = (y: number, xStart: number, xEnd: number) => {
    const rowOff = y * roiW;
    let s = 0;
    let c = 0;
    const xs = Math.max(0, xStart);
    const xe = Math.min(roiW - 1, xEnd);
    for (let xx = xs; xx <= xe; xx++) {
      s += luma[rowOff + xx];
      c++;
    }
    return c > 0 ? s / c : borderMean;
  };

  const scoreBoundaryTransition = (
    lumOut: number,
    lumIn: number,
    proxFactor: number
  ): number => {
    const signedDiff = lumIn - lumOut;
    const absDiff = Math.abs(signedDiff);
    if (absDiff < stepGradThresh) return 0;
    const polMatch =
      !hasClearPolarity || signedDiff * polaritySign > 0 ? 1.32 : 0.45;
    const paperBonus =
      Math.abs(lumIn - borderMean) > Math.abs(lumOut - borderMean) ? 1.25 : 0.85;
    return absDiff * proxFactor * polMatch * paperBonus;
  };

  // Scan top & bottom boundaries along 16 vertical rays
  const startY = win + 2;
  const endY = roiH - win - 3;
  const topLimitY = Math.floor(roiH * 0.56);
  const botLimitY = Math.floor(roiH * 0.44);
  for (let s = 0; s < sampleCount; s++) {
    const x = Math.round(roiW * (0.14 + (0.72 * s) / (sampleCount - 1)));
    let bestTopScore = 0;
    let bestTopY = -1;
    let bestBotScore = 0;
    let bestBotY = -1;

    for (let y = startY; y < topLimitY; y++) {
      const lumOut = avgVertWindow(x, y - win, y - 1);
      const lumIn = avgVertWindow(x, y + 1, y + win);
      const prox = 1 + 0.22 * (1 - y / topLimitY);
      const score = scoreBoundaryTransition(lumOut, lumIn, prox);
      if (score > bestTopScore) {
        bestTopScore = score;
        bestTopY = y;
      }
    }
    if (bestTopY >= 0) {
      topPts.push({ indep: x / roiW, dep: bestTopY / roiH });
    }

    for (let y = endY; y > botLimitY; y--) {
      const lumOut = avgVertWindow(x, y + 1, y + win);
      const lumIn = avgVertWindow(x, y - win, y - 1);
      const prox = 1 + 0.22 * ((y - botLimitY) / Math.max(1, endY - botLimitY));
      const score = scoreBoundaryTransition(lumOut, lumIn, prox);
      if (score > bestBotScore) {
        bestBotScore = score;
        bestBotY = y;
      }
    }
    if (bestBotY >= 0) {
      bottomPts.push({ indep: x / roiW, dep: bestBotY / roiH });
    }
  }

  // Scan left & right boundaries along 16 horizontal rays
  const startX = win + 2;
  const endX = roiW - win - 3;
  const leftLimitX = Math.floor(roiW * 0.56);
  const rightLimitX = Math.floor(roiW * 0.44);
  for (let s = 0; s < sampleCount; s++) {
    const y = Math.round(roiH * (0.14 + (0.72 * s) / (sampleCount - 1)));
    let bestLeftScore = 0;
    let bestLeftX = -1;
    let bestRightScore = 0;
    let bestRightX = -1;

    for (let x = startX; x < leftLimitX; x++) {
      const lumOut = avgHorizWindow(y, x - win, x - 1);
      const lumIn = avgHorizWindow(y, x + 1, x + win);
      const prox = 1 + 0.22 * (1 - x / leftLimitX);
      const score = scoreBoundaryTransition(lumOut, lumIn, prox);
      if (score > bestLeftScore) {
        bestLeftScore = score;
        bestLeftX = x;
      }
    }
    if (bestLeftX >= 0) {
      leftPts.push({ indep: y / roiH, dep: bestLeftX / roiW });
    }

    for (let x = endX; x > rightLimitX; x--) {
      const lumOut = avgHorizWindow(y, x + 1, x + win);
      const lumIn = avgHorizWindow(y, x - win, x - 1);
      const prox = 1 + 0.22 * ((x - rightLimitX) / Math.max(1, endX - rightLimitX));
      const score = scoreBoundaryTransition(lumOut, lumIn, prox);
      if (score > bestRightScore) {
        bestRightScore = score;
        bestRightX = x;
      }
    }
    if (bestRightX >= 0) {
      rightPts.push({ indep: y / roiH, dep: bestRightX / roiW });
    }
  }

  const lineT = fitRobustLine(topPts);
  const lineB = fitRobustLine(bottomPts);
  const lineL = fitRobustLine(leftPts);
  const lineR = fitRobustLine(rightPts);

  if (!lineT || !lineB || !lineL || !lineR) {
    return { corners: fallbackQuad, confidence: 0.25 };
  }

  // Straight-edge inlier support rejects noisy textures and unrelated table clutter
  const totalInliers = lineT.inliers + lineB.inliers + lineL.inliers + lineR.inliers;
  const inlierRatio = totalInliers / (sampleCount * 4);
  if (
    lineT.inliers < 7 ||
    lineB.inliers < 7 ||
    lineL.inliers < 7 ||
    lineR.inliers < 7 ||
    inlierRatio < 0.54
  ) {
    return { corners: fallbackQuad, confidence: 0.34 };
  }

  // Intersect y = mH*x + bH and x = mV*y + bV
  const intersect = (
    horiz: LineFitResult,
    vert: LineFitResult
  ): ScanPoint | null => {
    const denom = 1 - horiz.slope * vert.slope;
    if (Math.abs(denom) < 0.15) return null;
    const x = (vert.slope * horiz.intercept + vert.intercept) / denom;
    const y = horiz.slope * x + horiz.intercept;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < 0.015 || x > 0.985 || y < 0.015 || y > 0.985) return null;
    return { x, y };
  };

  const tl = intersect(lineT, lineL);
  const tr = intersect(lineT, lineR);
  const br = intersect(lineB, lineR);
  const bl = intersect(lineB, lineL);

  if (!tl || !tr || !br || !bl) {
    return { corners: fallbackQuad, confidence: 0.3 };
  }

  // Geometry validation: convex quadrilateral with plausible document proportions
  const topW = tr.x - tl.x;
  const botW = br.x - bl.x;
  const leftH = bl.y - tl.y;
  const rightH = br.y - tr.y;
  if (topW < 0.26 || botW < 0.26 || leftH < 0.24 || rightH < 0.24) {
    return { corners: fallbackQuad, confidence: 0.32 };
  }

  const localQuad = [tl, tr, br, bl];
  if (!validateScanQuad(localQuad).valid) {
    return { corners: fallbackQuad, confidence: 0.32 };
  }

  const area =
    0.5 *
    Math.abs(
      tl.x * tr.y -
        tr.x * tl.y +
        (tr.x * br.y - br.x * tr.y) +
        (br.x * bl.y - bl.x * br.y) +
        (bl.x * tl.y - tl.x * bl.y)
    );
  const minArea = roi ? 0.22 : 0.15;
  const maxArea = roi ? 0.93 : 0.88;
  if (area < minArea || area > maxArea) {
    return { corners: fallbackQuad, confidence: 0.35 };
  }

  // Reject random table edges near frame border when center-to-outer contrast is weak
  const minQx = Math.max(0, Math.floor(Math.min(tl.x, bl.x) * roiW) + 3);
  const maxQx = Math.min(roiW - 1, Math.ceil(Math.max(tr.x, br.x) * roiW) - 3);
  const minQy = Math.max(0, Math.floor(Math.min(tl.y, tr.y) * roiH) + 3);
  const maxQy = Math.min(roiH - 1, Math.ceil(Math.max(bl.y, br.y) * roiH) - 3);

  let innerSum = 0;
  let innerCount = 0;
  let outerSum = 0;
  let outerCount = 0;
  for (let y = 2; y < roiH - 2; y += 3) {
    for (let x = 2; x < roiW - 2; x += 3) {
      const lum = luma[y * roiW + x];
      if (x >= minQx && x <= maxQx && y >= minQy && y <= maxQy) {
        innerSum += lum;
        innerCount++;
      } else {
        outerSum += lum;
        outerCount++;
      }
    }
  }
  const innerMean = innerSum / Math.max(1, innerCount);
  const outerMean = outerSum / Math.max(1, outerCount);
  const sep = Math.abs(innerMean - outerMean);

  if (sep < 14 && inlierRatio < 0.74) {
    return { corners: fallbackQuad, confidence: 0.42 };
  }

  // Map ROI-relative normalized corners back into full video frame [0..1] coordinates
  const mappedCorners: ScanPoint[] = roi
    ? localQuad.map((p) => ({
        x: Math.min(0.99, Math.max(0.01, (roiX0 + p.x * roiW) / width)),
        y: Math.min(0.99, Math.max(0.01, (roiY0 + p.y * roiH) / height)),
      }))
    : localQuad;

  const sepBoost = Math.min(0.24, sep / 105);
  const confidence = Math.min(
    0.97,
    Math.max(0.64, 0.46 + inlierRatio * 0.34 + sepBoost)
  );

  return {
    corners: mappedCorners,
    confidence,
  };
}

/**
 * Convenience wrapper for ROI-scoped document detection (ID Card, Passport).
 */
export function detectDocumentQuadInRoi(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  roi: ScanNormalizedRect
): { corners: ScanPoint[]; confidence: number } {
  return detectDocumentQuadFromRgba(rgba, width, height, { roi });
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Applies bilinear perspective warp from 4 normalized corners into an output canvas,
 * then runs non-destructive document enhancement, optional book curve dewarp, and border cleanup.
 */
export async function renderEnhancedScanDataUrl(
  sourceDataUrl: string,
  corners: ScanPoint[],
  filterId: ScanFilterPresetId,
  adjustments: ScanAdjustments = DEFAULT_SCAN_ADJUSTMENTS,
  targetAspectRatio?: { width: number; height: number }
): Promise<string> {
  const img = await loadImageElement(sourceDataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return sourceDataUrl;
  srcCtx.drawImage(img, 0, 0, srcW, srcH);
  const srcImgData = srcCtx.getImageData(0, 0, srcW, srcH);
  const srcPx = srcImgData.data;

  // Map corners TL, TR, BR, BL to pixel coordinates
  const [tl, tr, br, bl] = corners.length === 4 ? corners : DEFAULT_DOCUMENT_QUAD;
  const pTL = { x: tl.x * srcW, y: tl.y * srcH };
  const pTR = { x: tr.x * srcW, y: tr.y * srcH };
  const pBR = { x: br.x * srcW, y: br.y * srcH };
  const pBL = { x: bl.x * srcW, y: bl.y * srcH };

  const estW = Math.max(
    Math.hypot(pTR.x - pTL.x, pTR.y - pTL.y),
    Math.hypot(pBR.x - pBL.x, pBR.y - pBL.y)
  );
  const estH = Math.max(
    Math.hypot(pBL.x - pTL.x, pBL.y - pTL.y),
    Math.hypot(pBR.x - pTR.x, pBR.y - pTR.y)
  );

  let outW = Math.min(1800, Math.max(600, Math.round(estW)));
  let outH = Math.min(2400, Math.max(600, Math.round(estH)));
  if (targetAspectRatio) {
    outW = targetAspectRatio.width;
    outH = targetAspectRatio.height;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return sourceDataUrl;

  const outImgData = outCtx.createImageData(outW, outH);
  const outPx = outImgData.data;

  const brightShift = adjustments.brightness * 2.1;
  const exposureGain = Math.pow(2, ((adjustments.exposure ?? 0) / 50) * 1.1);
  const contrastFactor = Math.pow((100 + adjustments.contrast) / 100, 1.35);
  const satScale = Math.max(0, 1 + (adjustments.saturation ?? 0) / 50);
  const filterBlend = Math.min(1, Math.max(0, (adjustments.intensity ?? 100) / 100));

  for (let y = 0; y < outH; y++) {
    const vRaw = y / Math.max(1, outH - 1);
    for (let x = 0; x < outW; x++) {
      const u = x / Math.max(1, outW - 1);
      // Optional book center spine dewarp flattening
      const curveLift = adjustments.dewarpBookCurve
        ? Math.sin(u * Math.PI) * 0.025 * (vRaw < 0.5 ? -1 : 1)
        : 0;
      const v = Math.min(1, Math.max(0, vRaw + curveLift));

      // Bilinear interpolation in source quad
      const topX = pTL.x + (pTR.x - pTL.x) * u;
      const topY = pTL.y + (pTR.y - pTL.y) * u;
      const botX = pBL.x + (pBR.x - pBL.x) * u;
      const botY = pBL.y + (pBR.y - pBL.y) * u;

      const sx = Math.min(srcW - 1, Math.max(0, Math.round(topX + (botX - topX) * v)));
      const sy = Math.min(srcH - 1, Math.max(0, Math.round(topY + (botY - topY) * v)));
      const sIdx = (sy * srcW + sx) * 4;
      const dIdx = (y * outW + x) * 4;

      const origR = srcPx[sIdx];
      const origG = srcPx[sIdx + 1];
      const origB = srcPx[sIdx + 2];
      let r = origR;
      let g = origG;
      let b = origB;

      // Finger & outer dark edge border cleanup
      if (adjustments.cleanFingerBorders) {
        const edgeDist = Math.min(u, 1 - u, vRaw, 1 - vRaw);
        const lumCheck = 0.299 * r + 0.587 * g + 0.114 * b;
        if (edgeDist < 0.032 && lumCheck < 150) {
          r = 255;
          g = 255;
          b = 255;
        }
      }

      // Apply filter preset
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      switch (filterId) {
        case 'grayscale':
          r = g = b = lum;
          break;
        case 'bw_ink': {
          const v2 = (lum - 128) * 1.85 + 135;
          const clamped = Math.min(255, Math.max(0, v2));
          r = g = b = clamped;
          break;
        }
        case 'bw_threshold': {
          const bin = lum > 142 ? 255 : 16;
          r = g = b = bin;
          break;
        }
        case 'clean_white':
        case 'night_board': {
          if (lum > 182) {
            r = g = b = 255;
          } else {
            r = Math.min(255, Math.max(0, (r - 128) * 1.32 + 134));
            g = Math.min(255, Math.max(0, (g - 128) * 1.32 + 134));
            b = Math.min(255, Math.max(0, (b - 128) * 1.32 + 134));
          }
          break;
        }
        case 'shadow_reduction': {
          // Adaptive lift on shadowed gray/mid paper areas while preserving crisp dark ink
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > 105 && chroma < 34) {
            const lift = Math.min(1.65, 245 / Math.max(90, lum));
            r = Math.min(255, r * lift);
            g = Math.min(255, g * lift);
            b = Math.min(255, b * lift);
          } else {
            r = Math.min(255, Math.max(0, (r - 120) * 1.2 + 124));
            g = Math.min(255, Math.max(0, (g - 120) * 1.2 + 124));
            b = Math.min(255, Math.max(0, (b - 120) * 1.2 + 124));
          }
          break;
        }
        case 'background_cleanup': {
          // Aggressively bleach low-chroma background paper shadows to crisp white
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > 152 && chroma < 42) {
            r = g = b = 255;
          } else {
            r = Math.min(255, Math.max(0, (r - 124) * 1.35 + 124));
            g = Math.min(255, Math.max(0, (g - 124) * 1.35 + 124));
            b = Math.min(255, Math.max(0, (b - 124) * 1.35 + 124));
          }
          break;
        }
        case 'low_light': {
          // Gamma lift (0.62) + mild shadow boost for dim classroom photos
          r = 255 * Math.pow(Math.max(0, r / 255), 0.62);
          g = 255 * Math.pow(Math.max(0, g / 255), 0.62);
          b = 255 * Math.pow(Math.max(0, b / 255), 0.62);
          break;
        }
        case 'enhanced_color': {
          const boostSat = 1.32;
          r = lum + (r - lum) * boostSat;
          g = lum + (g - lum) * boostSat;
          b = lum + (b - lum) * boostSat;
          if (lum > 205) {
            r = g = b = 255;
          }
          break;
        }
        case 'magic_color':
        case 'magic_pro': {
          const boost = filterId === 'magic_pro' ? 1.45 : 1.28;
          r = lum > 195 ? 255 : Math.min(255, Math.max(0, (r - 120) * boost + 128));
          g = lum > 195 ? 255 : Math.min(255, Math.max(0, (g - 120) * boost + 128));
          b = lum > 195 ? 255 : Math.min(255, Math.max(0, (b - 120) * boost + 128));
          break;
        }
        case 'super_crisp': {
          r = lum > 175 ? 255 : Math.max(0, r * 0.85);
          g = lum > 175 ? 255 : Math.max(0, g * 0.85);
          b = lum > 175 ? 255 : Math.max(0, b * 0.85);
          break;
        }
        case 'book_cream': {
          r = Math.min(255, lum * 1.04 + 14);
          g = Math.min(255, lum * 1.01 + 10);
          b = Math.min(255, lum * 0.94 + 2);
          break;
        }
        case 'warm_tone':
          r = Math.min(255, r * 1.1 + 8);
          b = Math.max(0, b * 0.9);
          break;
        case 'cool_tone':
          b = Math.min(255, b * 1.1 + 8);
          r = Math.max(0, r * 0.92);
          break;
        case 'high_contrast':
          r = Math.min(255, Math.max(0, (r - 128) * 1.6 + 128));
          g = Math.min(255, Math.max(0, (g - 128) * 1.6 + 128));
          b = Math.min(255, Math.max(0, (b - 128) * 1.6 + 128));
          break;
        case 'soft_scan':
          r = Math.min(255, r * 0.92 + 22);
          g = Math.min(255, g * 0.92 + 22);
          b = Math.min(255, b * 0.92 + 22);
          break;
        case 'eco_ink':
          r = Math.min(255, lum * 0.82 + 44);
          g = Math.min(255, lum * 0.86 + 40);
          b = Math.min(255, lum * 0.82 + 44);
          break;
        case 'original':
        default:
          break;
      }

      // Blend filter preset intensity (0..100%)
      if (filterId !== 'original' && filterBlend < 1) {
        r = origR + (r - origR) * filterBlend;
        g = origG + (g - origG) * filterBlend;
        b = origB + (b - origB) * filterBlend;
      }

      // Saturation adjustment (-50..50)
      if (satScale !== 1) {
        const curLum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = curLum + (r - curLum) * satScale;
        g = curLum + (g - curLum) * satScale;
        b = curLum + (b - curLum) * satScale;
      }

      // Exposure gain (-50..50 -> EV stop multiplier)
      if (exposureGain !== 1) {
        r *= exposureGain;
        g *= exposureGain;
        b *= exposureGain;
      }

      // Brightness & contrast pass
      if (filterId !== 'original' || brightShift !== 0 || adjustments.contrast !== 0) {
        r = (r - 128) * contrastFactor + 128 + brightShift;
        g = (g - 128) * contrastFactor + 128 + brightShift;
        b = (b - 128) * contrastFactor + 128 + brightShift;
      }

      outPx[dIdx] = Math.min(255, Math.max(0, r));
      outPx[dIdx + 1] = Math.min(255, Math.max(0, g));
      outPx[dIdx + 2] = Math.min(255, Math.max(0, b));
      outPx[dIdx + 3] = 255;
    }
  }

  // Optional 3x3 cross noise reduction pass
  const nr = Math.min(100, Math.max(0, adjustments.noiseReduction ?? 0));
  if (nr > 0 && outW > 4 && outH > 4) {
    const blendNr = (nr / 100) * 0.72;
    const copy = new Uint8ClampedArray(outPx);
    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const idx = (y * outW + x) * 4;
        const up = idx - outW * 4;
        const dn = idx + outW * 4;
        const lf = idx - 4;
        const rt = idx + 4;
        for (let ch = 0; ch < 3; ch++) {
          const avg = (copy[up + ch] + copy[dn + ch] + copy[lf + ch] + copy[rt + ch] + copy[idx + ch]) / 5;
          outPx[idx + ch] = Math.round(copy[idx + ch] * (1 - blendNr) + avg * blendNr);
        }
      }
    }
  }

  // Optional 3x3 unsharp-mask crispness pass
  const sharp = Math.min(100, Math.max(0, adjustments.sharpness ?? 0));
  if (sharp > 10 && outW > 4 && outH > 4) {
    const amount = (sharp / 100) * 0.65;
    const copy = new Uint8ClampedArray(outPx);
    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const idx = (y * outW + x) * 4;
        const up = idx - outW * 4;
        const dn = idx + outW * 4;
        const lf = idx - 4;
        const rt = idx + 4;
        for (let ch = 0; ch < 3; ch++) {
          const neighbors = (copy[up + ch] + copy[dn + ch] + copy[lf + ch] + copy[rt + ch]) * 0.25;
          const sharpened = copy[idx + ch] + (copy[idx + ch] - neighbors) * amount;
          outPx[idx + ch] = Math.min(255, Math.max(0, Math.round(sharpened)));
        }
      }
    }
  }

  outCtx.putImageData(outImgData, 0, 0);

  // Optional 90/180/270 rotation
  if (adjustments.rotationDeg !== 0) {
    const rotCanvas = document.createElement('canvas');
    const swap = adjustments.rotationDeg === 90 || adjustments.rotationDeg === 270;
    rotCanvas.width = swap ? outH : outW;
    rotCanvas.height = swap ? outW : outH;
    const rCtx = rotCanvas.getContext('2d');
    if (rCtx) {
      rCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
      rCtx.rotate((adjustments.rotationDeg * Math.PI) / 180);
      rCtx.drawImage(outCanvas, -outW / 2, -outH / 2);
      return rotCanvas.toDataURL('image/jpeg', 0.92);
    }
  }

  return outCanvas.toDataURL('image/jpeg', 0.92);
}

/**
 * Computes a deterministic short fingerprint for duplicate-capture guarding.
 */
export function computeImageFingerprint(dataUrl: string): string {
  const len = dataUrl.length;
  const head = dataUrl.slice(0, 64);
  const midStart = Math.max(0, Math.floor(len / 2) - 48);
  const mid = dataUrl.slice(midStart, midStart + 96);
  const tail = dataUrl.slice(Math.max(0, len - 64));
  const combined = `${len}:${head}:${mid}:${tail}`;
  let hash = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    hash ^= combined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${len}_${(hash >>> 0).toString(16)}`;
}

/**
 * Measures quad movement between consecutive video frames (0..1, 1 = completely steady).
 */
export function calculateQuadStability(
  prev: ScanPoint[] | null,
  next: ScanPoint[]
): number {
  if (!prev || prev.length !== 4 || next.length !== 4) return 0;
  let totalDist = 0;
  for (let i = 0; i < 4; i++) {
    totalDist += Math.hypot(prev[i].x - next[i].x, prev[i].y - next[i].y);
  }
  return Math.max(0, Math.min(1, 1 - totalDist * 6));
}

/**
 * Splits a two-page open book spread into [leftPageDataUrl, rightPageDataUrl] cleanly.
 */
export async function splitBookSpreadDataUrl(
  sourceDataUrl: string,
  spinePositionPct = 50
): Promise<[string, string]> {
  const img = await loadImageElement(sourceDataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const splitX = Math.round((w * Math.min(75, Math.max(25, spinePositionPct))) / 100);

  const makeHalf = (sx: number, sw: number) => {
    const c = document.createElement('canvas');
    c.width = Math.max(10, sw);
    c.height = h;
    const ctx = c.getContext('2d');
    ctx?.drawImage(img, sx, 0, sw, h, 0, 0, sw, h);
    return c.toDataURL('image/jpeg', 0.92);
  };

  return [makeHalf(0, splitX), makeHalf(splitX, w - splitX)];
}

/**
 * Combines Front & Back ID card photos onto a crisp single A4 printable sheet.
 */
export async function combineIdCardFrontBackToA4(
  frontDataUrl: string,
  backDataUrl: string
): Promise<string> {
  const [imgF, imgB] = await Promise.all([
    loadImageElement(frontDataUrl),
    loadImageElement(backDataUrl),
  ]);
  const c = document.createElement('canvas');
  c.width = 1240;
  c.height = 1754;
  const ctx = c.getContext('2d');
  if (!ctx) return frontDataUrl;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, c.width, c.height);

  const cardW = 860;
  const cardH = 540;
  const x = (c.width - cardW) / 2;

  ctx.drawImage(imgF, x, 240, cardW, cardH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, 240, cardW, cardH);

  ctx.drawImage(imgB, x, 920, cardW, cardH);
  ctx.strokeRect(x, 920, cardW, cardH);

  return c.toDataURL('image/jpeg', 0.92);
}

/**
 * Local reversible Handwriting / Colored Ink Eraser.
 * Preserves dark printed neutral typography while lightening colored pen ink (blue/red/green)
 * and faint pencil shading toward clean paper white.
 */
export async function removeHandwritingLocal(
  sourceDataUrl: string,
  strength: number = 70
): Promise<string> {
  const img = await loadImageElement(sourceDataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return sourceDataUrl;
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const px = imgData.data;
  const chromaThresh = Math.max(14, 52 - strength * 0.38);
  const faintPencilThresh = 115 + strength * 0.85;

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Detect colored ink (blue/purple/red/green pen) OR faint gray pencil while keeping crisp black printed text
    if (chroma > chromaThresh || (lum > faintPencilThresh && lum < 235)) {
      px[i] = 255;
      px[i + 1] = 255;
      px[i + 2] = 255;
    } else if (lum < 120 && chroma <= chromaThresh) {
      // Crisp dark printed ink boost
      px[i] = Math.max(0, r * 0.72);
      px[i + 1] = Math.max(0, g * 0.72);
      px[i + 2] = Math.max(0, b * 0.72);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/jpeg', 0.92);
}

/**
 * Optional Cloud AI Handwriting Cleanup (Explicit User Consent Only).
 */
export async function analyzeHandwritingCloudAi(
  imageDataUrl: string,
  instruction = 'Clean handwritten marks and transcribe printed question sheet accurately.'
): Promise<{ ok: boolean; cleanedText?: string; error?: string }> {
  try {
    const res = await fetch('/api/gemini/handwriting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl, instruction }),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Cloud AI enhancement failed.' };
    }
    return { ok: true, cleanedText: String(data.text || '') };
  } catch (err) {
    return {
      ok: false,
      error: `Cloud AI unavailable offline: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function resizeScanDataUrl(
  sourceDataUrl: string,
  scalePct: number
): Promise<string> {
  const clamped = Math.min(100, Math.max(25, scalePct));
  if (clamped === 100) return sourceDataUrl;
  const img = await loadImageElement(sourceDataUrl);
  const w = Math.max(120, Math.round((img.naturalWidth || img.width) * (clamped / 100)));
  const h = Math.max(120, Math.round((img.naturalHeight || img.height) * (clamped / 100)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return sourceDataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.92);
}
