import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit3,
  FileText,
  Image as ImageIcon,
  Printer,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { AttendanceRecord, Student } from '../../../types';
import { StorageService } from '../../../services/storage';
import {
  BOARD_ATTENDANCE_EVENT,
  BOARD_CLASS_ROWS,
  BoardAttendanceDateState,
  ComputedBoardRow,
  ManualRowOverride,
  buildAutoManualSeed,
  computeBoardAttendanceRows,
  getBoardAttendanceState,
  saveBoardAttendanceState,
} from '../../../services/boardAttendanceService';
import {
  executeIframePrint,
  exportSingleReportCardPdfAsync,
  saveFileToGpsChambaiFolderAsync,
} from '../../../services/printAndFileService';
import { DateFormatter } from '../../../utils/dateFormatter';
import { getLocalTodayIso } from './AttendanceSubmodule';

const OFFICIAL_CREST_SRC = '/assets/aistudio/Logo_2_ac795569.png';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function renderMonochromeCrestCanvas(img: HTMLImageElement, size = 360): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, size, size);
  try {
    const imageData = ctx.getImageData(0, 0, size, size);
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      // Convert green ring/book to neutral dark charcoal #4E5154 and yellow disk/text to crisp white #FFFFFF
      const r = d[i];
      const w = Math.max(0, Math.min(1, (r - 35) / 185));
      const v = Math.round(78 + w * (255 - 78));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(imageData, 0, 0);
  } catch {
    // tainted canvas fallback
  }
  return c;
}

function drawCurvedArchText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): void {
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((a, b) => a + b, 0);
  const span = Math.min(endAngle - startAngle, totalWidth / radius + 0.04);
  const centerAngle = (startAngle + endAngle) / 2;
  let angle = centerAngle - span / 2;

  ctx.save();
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < chars.length; i++) {
    const charArc = (widths[i] / Math.max(1, totalWidth)) * span;
    const mid = angle + charArc / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    angle += charArc;
  }
  ctx.restore();
}

async function generateUrduWhiteBoardJpgDataUrl(params: {
  rows: ComputedBoardRow[];
  dateDisplay: string;
  blankMode: boolean;
  headSignUrl?: string;
}): Promise<string> {
  const { rows, dateDisplay, blankMode, headSignUrl } = params;
  const W = 1200;
  const H = 2130;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Outer arched-top board outline matching White_Board_1f722fe0.png
  const bx = 34;
  const rightX = W - 34;
  const archTopY = 34;
  const archR = (rightX - bx) / 2;
  const archCenterX = W / 2;
  const archCenterY = archTopY + archR;
  const bottomY = H - 40;
  const bottomCornerR = 96;

  ctx.beginPath();
  ctx.moveTo(bx, archCenterY);
  ctx.arc(archCenterX, archCenterY, archR, Math.PI, 0, false);
  ctx.lineTo(rightX, bottomY - bottomCornerR);
  ctx.quadraticCurveTo(rightX, bottomY, rightX - bottomCornerR, bottomY);
  ctx.lineTo(bx + bottomCornerR, bottomY);
  ctx.quadraticCurveTo(bx, bottomY, bx, bottomY - bottomCornerR);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#000000';
  ctx.stroke();

  // Curved English School Name along the top arch
  ctx.font = 'bold 54px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  drawCurvedArchText(
    ctx,
    'Government Primary School Chambai Kohat',
    archCenterX,
    archCenterY,
    archR - 80,
    Math.PI * 1.03,
    Math.PI * 1.97
  );

  // Centered monochrome official school crest
  const logoImg = await loadImageSafe(OFFICIAL_CREST_SRC);
  if (logoImg) {
    const monoLogo = renderMonochromeCrestCanvas(logoImg, 360);
    const lSize = 270;
    ctx.drawImage(monoLogo, archCenterX - lSize / 2, 228, lSize, lSize);
  }

  // Solid black rounded pill banner: روزانہ حاضری بورڈ
  const pillW = 635;
  const pillH = 132;
  const pillX = archCenterX - pillW / 2;
  const pillY = 556;
  ctx.fillStyle = '#000000';
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px "Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText('روزانہ حاضری بورڈ', archCenterX, pillY + pillH / 2 + 4);
  ctx.direction = 'ltr';

  // Rounded gray-header RTL table (right-to-left: جماعت | ٹوٹل | غیر حاضر | رخصت | حاضر)
  const tx = 96;
  const ty = 768;
  const tw = W - 192;
  const rowH = 113;
  const th = rowH * 9;
  const colWidths = [tw * 0.2, tw * 0.2, tw * 0.2, tw * 0.2, tw * 0.2];
  const headersLtrOrder = ['حاضر', 'رخصت', 'غیر حاضر', 'ٹوٹل', 'جماعت'];

  ctx.save();
  drawRoundedRectPath(ctx, tx, ty, tw, th, 32);
  ctx.clip();

  ctx.fillStyle = '#A6A6A6';
  ctx.fillRect(tx, ty, tw, rowH);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(tx, ty + rowH, tw, rowH * 8);

  ctx.strokeStyle = '#9E9E9E';
  ctx.lineWidth = 4.5;
  for (let r = 1; r <= 8; r++) {
    ctx.beginPath();
    ctx.moveTo(tx, ty + r * rowH);
    ctx.lineTo(tx + tw, ty + r * rowH);
    ctx.stroke();
  }
  let cx = tx;
  for (let c = 0; c < colWidths.length - 1; c++) {
    cx += colWidths[c];
    ctx.beginPath();
    ctx.moveTo(cx, ty);
    ctx.lineTo(cx, ty + th);
    ctx.stroke();
  }

  // Header labels
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px "Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  cx = tx;
  for (let c = 0; c < headersLtrOrder.length; c++) {
    ctx.fillText(headersLtrOrder[c], cx + colWidths[c] / 2, ty + rowH / 2 + 4);
    cx += colWidths[c];
  }
  ctx.direction = 'ltr';

  // Data rows
  rows.forEach((row, idx) => {
    const ry = ty + (idx + 1) * rowH + rowH / 2 + 4;
    const labelCenterX = tx + tw - colWidths[4] / 2;
    ctx.fillStyle = row.color;
    ctx.direction = 'rtl';
    ctx.font = 'bold 44px "Jameel Noori Nastaleeq", "Noto Nastaliq Urdu", serif';
    ctx.fillText(row.ur, labelCenterX, ry);
    ctx.direction = 'ltr';

    if (!blankMode) {
      const valsLtr = [
        row.isNotAdm && row.present === 0 ? '' : String(row.present),
        row.isNotAdm && row.leave === 0 ? '' : String(row.leave),
        row.isNotAdm && row.absent === 0 ? '' : String(row.absent),
        row.totalDisplay,
      ];
      ctx.fillStyle = row.isTotal ? '#000000' : '#0F172A';
      ctx.font = row.isTotal
        ? 'bold 42px "Plus Jakarta Sans", Arial, sans-serif'
        : 'bold 38px "Plus Jakarta Sans", Arial, sans-serif';
      let vx = tx;
      valsLtr.forEach((valStr, vi) => {
        if (valStr) {
          ctx.fillText(valStr, vx + colWidths[vi] / 2, ry - 2);
        }
        vx += colWidths[vi];
      });
    }
  });

  ctx.restore();

  // Outer rounded table border
  ctx.strokeStyle = '#9E9E9E';
  ctx.lineWidth = 6;
  drawRoundedRectPath(ctx, tx, ty, tw, th, 32);
  ctx.stroke();

  // Bottom signature lines: Date (left) & Sign PSHT (right)
  const lineY = 1978;
  const lineW = 212;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 5;

  ctx.beginPath();
  ctx.moveTo(124, lineY);
  ctx.lineTo(124 + lineW, lineY);
  ctx.stroke();
  if (!blankMode && dateDisplay) {
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 28px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dateDisplay, 124 + lineW / 2, lineY - 24);
  }
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Date', 124 + lineW / 2, lineY + 42);

  const signLeftX = W - 124 - lineW;
  ctx.beginPath();
  ctx.moveTo(signLeftX, lineY);
  ctx.lineTo(signLeftX + lineW, lineY);
  ctx.stroke();
  if (!blankMode && headSignUrl) {
    const signImg = await loadImageSafe(headSignUrl);
    if (signImg) {
      const sh = 68;
      const sw = Math.min(
        lineW - 12,
        (signImg.naturalWidth / Math.max(1, signImg.naturalHeight)) * sh
      );
      ctx.drawImage(signImg, signLeftX + (lineW - sw) / 2, lineY - sh - 6, sw, sh);
    }
  }
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sign PSHT', signLeftX + lineW / 2, lineY + 42);

  return canvas.toDataURL('image/jpeg', 0.94);
}

interface BoardAttendanceModuleProps {
  lang?: 'en' | 'ur';
  onBack?: () => void;
}

export const BoardAttendanceModule: React.FC<BoardAttendanceModuleProps> = ({ onBack }) => {
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayIso());
  const [blankMode, setBlankMode] = useState<boolean>(false);
  const [students, setStudents] = useState<Student[]>(() => StorageService.getActiveStudents());
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() =>
    StorageService.getAttendance()
  );
  const [boardState, setBoardState] = useState<BoardAttendanceDateState>(() =>
    getBoardAttendanceState(getLocalTodayIso())
  );
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((p) => (p === msg ? null : p)), 3800);
  };

  useEffect(() => {
    const refreshLive = () => {
      setStudents(StorageService.getActiveStudents());
      setAttendance(StorageService.getAttendance());
      setBoardState(getBoardAttendanceState(selectedDate));
    };
    window.addEventListener('gps-students-updated', refreshLive);
    window.addEventListener('gps-attendance-updated', refreshLive);
    window.addEventListener(BOARD_ATTENDANCE_EVENT, refreshLive);
    return () => {
      window.removeEventListener('gps-students-updated', refreshLive);
      window.removeEventListener('gps-attendance-updated', refreshLive);
      window.removeEventListener(BOARD_ATTENDANCE_EVENT, refreshLive);
    };
  }, [selectedDate]);

  useEffect(() => {
    setBoardState(getBoardAttendanceState(selectedDate));
  }, [selectedDate]);

  const { rows: boardRows } = useMemo(
    () => computeBoardAttendanceRows(selectedDate, students, attendance, boardState),
    [selectedDate, students, attendance, boardState]
  );

  const dateDisplay = DateFormatter.format(selectedDate);
  const headSignUrl = useMemo(() => {
    try {
      const sigs = StorageService.getSignaturesAndStamp();
      return sigs?.signature1Url || '';
    } catch {
      return '';
    }
  }, []);

  const persistState = (next: BoardAttendanceDateState) => {
    setBoardState(next);
    saveBoardAttendanceState(selectedDate, next);
  };

  const handleSwitchMode = (mode: 'auto' | 'manual') => {
    if (mode === 'manual') {
      const seeded =
        Object.keys(boardState.manualRows).length > 0
          ? boardState.manualRows
          : buildAutoManualSeed(students, attendance, selectedDate);
      persistState({ ...boardState, mode: 'manual', manualRows: seeded });
      showNotice('دستی ایڈٹ موڈ آن — تمام خانے خود ایڈٹ کریں');
    } else {
      persistState({ ...boardState, mode: 'auto' });
      showNotice('آٹومیٹک سسٹم آن — ڈیٹا طلباء و حاضری ریکارڈ سے منسلک ہے');
    }
  };

  const handleResetManualToAuto = () => {
    const freshSeed = buildAutoManualSeed(students, attendance, selectedDate);
    persistState({
      mode: 'manual',
      notAdm: { totalText: '', absent: '', leave: '', present: '' },
      manualRows: freshSeed,
    });
    showNotice('تمام خانے تازہ آٹو ریکارڈ سے دوبارہ لوڈ کر دیئے گئے');
  };

  const updateCell = (
    rowKey: string,
    field: keyof ManualRowOverride,
    val: string,
    isNotAdm: boolean
  ) => {
    if (isNotAdm) {
      persistState({
        ...boardState,
        notAdm: { ...boardState.notAdm, [field]: val },
      });
      return;
    }
    const base =
      boardState.manualRows[rowKey] ||
      buildAutoManualSeed(students, attendance, selectedDate)[rowKey] || {
        totalText: '',
        absent: '',
        leave: '',
        present: '',
      };
    persistState({
      ...boardState,
      mode: 'manual',
      manualRows: {
        ...boardState.manualRows,
        [rowKey]: { ...base, [field]: val },
      },
    });
  };

  const handlePrint = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await generateUrduWhiteBoardJpgDataUrl({
        rows: boardRows,
        dateDisplay,
        blankMode,
        headSignUrl,
      });
      const printHtml = `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>روزانہ حاضری بورڈ</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  html, body { margin: 0; padding: 0; background: #fff; text-align: center; }
  img { max-width: 100%; max-height: 280mm; width: auto; height: auto; display: inline-block; }
</style></head><body><img src="${dataUrl}" alt="روزانہ حاضری بورڈ" /></body></html>`;
      executeIframePrint(printHtml);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSavePdf = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await generateUrduWhiteBoardJpgDataUrl({
        rows: boardRows,
        dateDisplay,
        blankMode,
        headSignUrl,
      });
      const suffix = blankMode ? '_Blank' : `_${selectedDate}`;
      const saved = await exportSingleReportCardPdfAsync(
        `Rozana_Hazri_Board${suffix}`,
        dataUrl,
        {
          customFileName: `Rozana_Hazri_Board${suffix}.pdf`,
          subFolder: 'GPS Chambai Kohat/Attendance/Attendance Reports',
          moduleName: 'Board Attendance',
          overwrite: true,
          cornerRadiusMm: 6,
        }
      );
      showNotice(`PDF محفوظ ہوگئی: ${saved.folderPath}`);
    } catch (err) {
      showNotice(`PDF محفوظ نہیں ہوسکی: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveJpg = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await generateUrduWhiteBoardJpgDataUrl({
        rows: boardRows,
        dateDisplay,
        blankMode,
        headSignUrl,
      });
      const suffix = blankMode ? '_Blank' : `_${selectedDate}`;
      const saved = await saveFileToGpsChambaiFolderAsync(
        `Rozana_Hazri_Board${suffix}.jpg`,
        dataUrl,
        'image/jpeg',
        'GPS Chambai Kohat/Attendance/Attendance Reports',
        'Board Attendance',
        true
      );
      showNotice(`JPG محفوظ ہوگئی: ${saved.folderPath}`);
    } catch (err) {
      showNotice(`JPG محفوظ نہیں ہوسکی: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsExporting(false);
    }
  };

  const getManualValue = (row: ComputedBoardRow, field: keyof ManualRowOverride): string => {
    if (row.isNotAdm) return boardState.notAdm[field] ?? '';
    const existing = boardState.manualRows[row.key];
    if (existing) return existing[field] ?? '';
    if (field === 'totalText') return row.totalDisplay;
    return String(row[field]);
  };

  // Validate BOARD_CLASS_ROWS kept in sync
  void BOARD_CLASS_ROWS;

  return (
    <div
      data-testid="board-attendance-module"
      dir="rtl"
      lang="ur"
      className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 pb-24"
    >
      {/* Top Urdu Navigation Header */}
      <div className="bg-slate-900 text-white px-3 py-3 shadow-md sticky top-0 z-20">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="واپس جائیں"
                className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ArrowLeft size={18} className="rotate-180" />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="font-urdu text-lg sm:text-xl font-bold leading-snug truncate">
                روزانہ حاضری بورڈ
              </h1>
              <p className="font-urdu text-[11px] text-slate-300 leading-tight truncate">
                {boardState.mode === 'auto'
                  ? `آٹومیٹک سسٹم • ${dateDisplay}`
                  : `دستی ایڈٹ موڈ • ${dateDisplay}`}
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-white/15 text-white text-[11px] font-bold shrink-0">
            <Calendar size={13} />
            <input
              type="date"
              dir="ltr"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || getLocalTodayIso())}
              className="bg-transparent outline-none text-[11px] font-bold w-[104px] text-white"
            />
          </label>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-3 py-3 space-y-3">
        {/* Auto / Manual System Mode Bar & Export Controls (100% Urdu) */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-2.5 shadow-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Mode Switcher: آٹومیٹک سسٹم | دستی ایڈٹ */}
            <div className="inline-flex rounded-xl border border-slate-300 overflow-hidden bg-slate-50">
              <button
                type="button"
                data-testid="board-mode-auto-btn"
                onClick={() => handleSwitchMode('auto')}
                className={`font-urdu inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                  boardState.mode === 'auto'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RefreshCw size={12} />
                <span>آٹومیٹک سسٹم</span>
              </button>
              <button
                type="button"
                data-testid="board-mode-manual-btn"
                onClick={() => handleSwitchMode('manual')}
                className={`font-urdu inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                  boardState.mode === 'manual'
                    ? 'bg-black text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Edit3 size={12} />
                <span>دستی ایڈٹ</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {boardState.mode === 'manual' && (
                <button
                  type="button"
                  onClick={handleResetManualToAuto}
                  className="font-urdu inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>آٹو سے ری سیٹ</span>
                </button>
              )}
              <button
                type="button"
                data-testid="board-blank-toggle-btn"
                onClick={() => setBlankMode((b) => !b)}
                className={`font-urdu inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  blankMode
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>{blankMode ? 'بھرا ہوا بورڈ' : 'خالی شیٹ'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={handlePrint}
                className="font-urdu inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Printer size={13} />
                <span>پرنٹ</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleSavePdf}
                className="font-urdu inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <FileText size={13} />
                <span>PDF محفوظ کریں</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleSaveJpg}
                className="font-urdu inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <ImageIcon size={13} />
                <span>JPG محفوظ کریں</span>
              </button>
            </div>
            {boardState.mode === 'manual' && (
              <span className="font-urdu text-[11px] font-bold text-slate-600">
                ٹوٹل خانے میں میل+فیمیل ایسے لکھیں: <b dir="ltr">44+3</b>
              </span>
            )}
          </div>

          {notice && (
            <div className="font-urdu text-[11.5px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
              <Download size={13} className="shrink-0" />
              <span>{notice}</span>
            </div>
          )}
        </div>

        {/* Exact White_Board_1f722fe0.png Arched Urdu White Board Preview */}
        <div className="flex justify-center py-2">
          <div
            data-testid="urdu-attendance-whiteboard"
            className="w-full max-w-[430px] bg-white border-[2.5px] border-black shadow-lg relative px-5 pb-6 pt-3 flex flex-col items-center"
            style={{
              borderTopLeftRadius: '999px',
              borderTopRightRadius: '999px',
              borderBottomLeftRadius: '32px',
              borderBottomRightRadius: '32px',
            }}
          >
            {/* Curved English School Name + Centered Monochrome Crest inside the arch */}
            <div className="relative w-full aspect-[360/175] mb-1">
              <svg
                viewBox="0 0 360 175"
                className="w-full h-full pointer-events-none select-none"
                aria-hidden="true"
              >
                <defs>
                  <path id="gpsBoardModuleArchPath" d="M 16,170 A 164,154 0 0,1 344,170" />
                </defs>
                <text
                  fill="#000000"
                  fontSize="17.5"
                  fontWeight="800"
                  fontFamily="'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif"
                >
                  <textPath
                    href="#gpsBoardModuleArchPath"
                    startOffset="50%"
                    textAnchor="middle"
                  >
                    Government Primary School Chambai Kohat
                  </textPath>
                </text>
              </svg>

              <div className="absolute left-1/2 -translate-x-1/2 bottom-[6%] w-[28%] aspect-square flex items-center justify-center">
                <img
                  src={OFFICIAL_CREST_SRC}
                  alt="Govt. Primary School Chambai Kohat Crest"
                  className="w-full h-full object-contain"
                  style={{ filter: 'grayscale(100%) brightness(1.16) contrast(1.4)' }}
                />
              </div>
            </div>

            {/* Black Pill Title Banner: روزانہ حاضری بورڈ */}
            <div
              dir="rtl"
              lang="ur"
              className="font-urdu bg-black text-white rounded-full px-8 py-1.5 text-[23px] sm:text-[26px] font-bold leading-[1.6] mb-4 shadow-sm"
            >
              روزانہ حاضری بورڈ
            </div>

            {/* Rounded Gray-Header RTL Table */}
            <div className="w-full rounded-[14px] overflow-hidden border-[2px] border-[#9E9E9E] mb-7">
              <table className="w-full border-collapse table-fixed" dir="rtl">
                <thead>
                  <tr className="bg-[#A6A6A6] text-white">
                    {['جماعت', 'ٹوٹل', 'غیر حاضر', 'رخصت', 'حاضر'].map((h, i) => (
                      <th
                        key={h}
                        className={`font-urdu py-1.5 px-1 text-[14.5px] sm:text-[16px] font-bold leading-[1.5] text-center border-b-[2px] border-b-[#9E9E9E] ${
                          i < 4 ? 'border-l-[2px] border-l-[#9E9E9E]' : ''
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {boardRows.map((row, rIdx) => {
                    const isLast = rIdx === boardRows.length - 1;
                    const editable =
                      !blankMode &&
                      !row.isTotal &&
                      (row.isNotAdm || boardState.mode === 'manual');
                    const fields: Array<keyof ManualRowOverride> = [
                      'totalText',
                      'absent',
                      'leave',
                      'present',
                    ];

                    return (
                      <tr key={row.key} className="bg-white">
                        <td
                          style={{ color: row.color }}
                          className={`font-urdu py-1.5 px-1 text-center font-bold text-[14.5px] sm:text-[16px] leading-[1.55] border-l-[2px] border-l-[#9E9E9E] ${
                            !isLast ? 'border-b-[2px] border-b-[#9E9E9E]' : ''
                          }`}
                        >
                          {row.ur}
                        </td>

                        {fields.map((field, cIdx) => {
                          const displayVal = blankMode
                            ? ''
                            : field === 'totalText'
                            ? row.totalDisplay
                            : row.isNotAdm &&
                              row[field as 'absent' | 'leave' | 'present'] === 0
                            ? ''
                            : String(row[field as 'absent' | 'leave' | 'present']);

                          return (
                            <td
                              key={field}
                              dir="ltr"
                              className={`py-1 px-0.5 text-center font-extrabold text-[13px] sm:text-[14px] tabular-nums text-slate-900 ${
                                cIdx < 3 ? 'border-l-[2px] border-l-[#9E9E9E]' : ''
                              } ${!isLast ? 'border-b-[2px] border-b-[#9E9E9E]' : ''} ${
                                row.isTotal ? 'font-black text-black' : ''
                              }`}
                            >
                              {editable ? (
                                <input
                                  type="text"
                                  dir="ltr"
                                  inputMode={field === 'totalText' ? 'text' : 'numeric'}
                                  value={getManualValue(row, field)}
                                  placeholder={row.isNotAdm ? '' : '0'}
                                  onChange={(e) =>
                                    updateCell(
                                      row.key,
                                      field,
                                      e.target.value,
                                      Boolean(row.isNotAdm)
                                    )
                                  }
                                  aria-label={`${row.ur} ${field}`}
                                  className="w-full text-center bg-transparent focus:bg-amber-50 outline-none rounded font-extrabold text-[13px] text-slate-900"
                                />
                              ) : (
                                <span>{displayVal}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Signature Lines: Date (left) & Sign PSHT (right) */}
            <div className="w-full flex items-end justify-between px-2 pt-2" dir="ltr">
              <div className="w-24 flex flex-col items-center">
                <span className="text-[10.5px] font-bold text-slate-800 h-4 flex items-center">
                  {!blankMode ? dateDisplay : ''}
                </span>
                <div className="w-full border-t-[2px] border-black" />
                <span className="text-[11.5px] font-black text-black mt-1">Date</span>
              </div>

              <div className="w-24 flex flex-col items-center">
                <div className="h-7 flex items-end justify-center">
                  {!blankMode && headSignUrl && (
                    <img
                      src={headSignUrl}
                      alt="PSHT Signature"
                      className="max-h-6 max-w-[82px] object-contain"
                    />
                  )}
                </div>
                <div className="w-full border-t-[2px] border-black" />
                <span className="text-[11.5px] font-black text-black mt-1">Sign PSHT</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
