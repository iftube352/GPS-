import React, { useEffect, useState } from 'react';
import {
  BOARD_ATTENDANCE_EVENT,
  computeBoardAttendanceRows,
} from '../../services/boardAttendanceService';
import { DashboardDesignStyleId } from '../../types';
import { getLocalTodayIso } from './OtherModule/AttendanceSubmodule';

interface TodayStudentsAttendanceTableCardProps {
  onClick: () => void;
  cardSurfaceStyle?: React.CSSProperties;
  compact?: boolean;
  dark?: boolean;
  styleId?: DashboardDesignStyleId;
  glassOpacityPercent?: number;
}

/**
 * Compact English reference Board System Design table card matching Today_Students_Attendance_9cacf42f.png,
 * rendered with transparent Natural glass surfaces (no solid white backgrounds) so the Dashboard wallpaper
 * shines cleanly through while preserving crisp class row colors and tabular readability.
 * Sits side-by-side (1 row, 2 equal-height cards) with TodayTeachersAttendanceCard across all 11 templates.
 */
export const TodayStudentsAttendanceTableCard: React.FC<
  TodayStudentsAttendanceTableCardProps
> = ({
  onClick,
  compact = true,
  dark = false,
  styleId,
  glassOpacityPercent = 36,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const refresh = () => setTick((t) => t + 1);
    const events = [
      'gps-students-updated',
      'gps-attendance-updated',
      BOARD_ATTENDANCE_EVENT,
      'storage',
    ];
    events.forEach((e) => window.addEventListener(e, refresh));
    return () => {
      events.forEach((e) => window.removeEventListener(e, refresh));
    };
  }, []);

  const todayIso = getLocalTodayIso();
  const { rows } = computeBoardAttendanceRows(todayIso);
  void tick;

  const totalRow = rows.find((r) => r.isTotal);
  const isDesign08 = styleId === 'design_08';
  const isDesign10 = styleId === 'design_10';

  // Authentic Transparent Natural Glass scaling (aligned with utils/glassCardStyle.ts natural_glass)
  const pct = Math.max(15, Math.min(75, glassOpacityPercent ?? 36));
  const scale = pct / 36;
  const alpha = (base: number) =>
    Number(Math.max(0.06, Math.min(0.46, base * scale)).toFixed(2));

  const naturalGlassOuterStyle: React.CSSProperties = dark
    ? {
        background: `linear-gradient(150deg, rgba(15, 35, 38, ${alpha(0.32)}) 0%, rgba(17, 24, 39, ${alpha(0.36)}) 65%, rgba(31, 41, 55, ${alpha(0.28)}) 100%)`,
        backdropFilter: 'blur(14px) saturate(135%)',
        WebkitBackdropFilter: 'blur(14px) saturate(135%)',
        border: isDesign08
          ? '1.25px solid rgba(52, 211, 153, 0.48)'
          : '1.25px solid rgba(153, 246, 228, 0.36)',
        boxShadow:
          '0 8px 22px rgba(0, 0, 0, 0.34), inset 0 1px 2px rgba(255, 255, 255, 0.16)',
      }
    : {
        background: `linear-gradient(150deg, rgba(255, 255, 255, ${alpha(0.24)}) 0%, rgba(240, 253, 250, ${alpha(0.18)}) 55%, rgba(254, 252, 232, ${alpha(0.16)}) 100%)`,
        backdropFilter: 'blur(13px) saturate(135%)',
        WebkitBackdropFilter: 'blur(13px) saturate(135%)',
        border: isDesign08
          ? '1.25px solid rgba(16, 185, 129, 0.45)'
          : '1.25px solid rgba(255, 255, 255, 0.72)',
        boxShadow:
          '0 8px 20px -4px rgba(13, 148, 136, 0.12), inset 0 1.5px 2px rgba(255, 255, 255, 0.78)',
      };

  const frameBorderColor = isDesign08
    ? dark
      ? 'rgba(52, 211, 153, 0.48)'
      : 'rgba(5, 150, 105, 0.45)'
    : dark
    ? 'rgba(203, 213, 225, 0.32)'
    : 'rgba(100, 116, 139, 0.36)';

  const headerBg = isDesign08
    ? 'rgba(15, 118, 110, 0.56)'
    : isDesign10
    ? 'rgba(30, 41, 59, 0.58)'
    : dark
    ? 'rgba(71, 85, 105, 0.52)'
    : 'rgba(100, 116, 139, 0.46)';

  const innerGlassBg = dark
    ? 'rgba(15, 23, 42, 0.18)'
    : 'rgba(255, 255, 255, 0.12)';

  const altRowGlassBg = dark
    ? 'rgba(255, 255, 255, 0.04)'
    : 'rgba(255, 255, 255, 0.12)';

  const totalRowGlassBg = dark
    ? 'rgba(15, 23, 42, 0.24)'
    : 'rgba(255, 255, 255, 0.20)';

  const numberTextColor = dark ? '#F8FAFC' : '#0F172A';
  const totalTextColor = dark ? '#FFFFFF' : '#000000';
  const titleColor = dark
    ? 'text-slate-50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
    : 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]';
  const totalBadgeColor = dark
    ? 'text-emerald-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]'
    : 'text-emerald-800';

  const getReadableClassColor = (hex: string, isDarkOrTotal?: boolean) => {
    const normalized = String(hex || '').toUpperCase();
    if (dark && (normalized === '#000000' || normalized === '#0F172A' || isDarkOrTotal)) {
      return '#F8FAFC';
    }
    if (!dark && normalized === '#FFC000') {
      return '#B45309'; // Richer amber contrast on transparent glass over bright wallpapers
    }
    if (!dark && normalized === '#00B0F0') {
      return '#0284C7';
    }
    if (!dark && normalized === '#00B050') {
      return '#047857';
    }
    if (dark && normalized === '#FF0000') {
      return '#FF6B6B';
    }
    if (dark && normalized === '#CC00CC') {
      return '#E879F9';
    }
    if (dark && normalized === '#FF2E8B') {
      return '#FB7185';
    }
    return hex;
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="dashboard-card-students_attendance"
      data-preserve-light="true"
      aria-label="Today Students Attendance - Open Daily Attendance"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={naturalGlassOuterStyle}
      className="h-full min-w-0 rounded-[14px] sm:rounded-[16px] p-1.5 sm:p-2 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
    >
      {/* Compact Board Heading (aligns horizontally with Today Teachers card) */}
      <div className="flex items-center justify-between gap-1 px-0.5 pb-1">
        <span
          className={`text-[8.5px] min-[390px]:text-[9.5px] sm:text-[11px] font-black leading-none truncate ${titleColor}`}
        >
          Today Students
        </span>
        <span
          className={`text-[7.5px] sm:text-[9px] font-extrabold tabular-nums leading-none shrink-0 ${totalBadgeColor}`}
        >
          {totalRow?.totalDisplay ?? 0}
        </span>
      </div>

      {/* Transparent Natural Glass Attendance Board Table */}
      <div
        style={{
          borderColor: frameBorderColor,
          backgroundColor: innerGlassBg,
          boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.22)',
        }}
        className="w-full flex-1 rounded-[9px] sm:rounded-[11px] overflow-hidden border-[1.25px] sm:border-[1.5px]"
      >
        <table className="w-full h-full border-collapse table-fixed" dir="ltr">
          <colgroup>
            <col style={{ width: '31%' }} />
            <col style={{ width: '21%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '17%' }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: headerBg }} className="text-white">
              {['Class', 'Total', 'Absent', 'Leave', 'Present'].map((h, i) => (
                <th
                  key={h}
                  style={{ borderColor: frameBorderColor }}
                  className={`${
                    compact
                      ? 'py-[3px] sm:py-1 px-[1px] sm:px-0.5 text-[6px] min-[380px]:text-[6.8px] sm:text-[8.5px] md:text-[10px]'
                      : 'py-1 px-0.5 text-[7px] sm:text-[9.5px]'
                  } font-black text-center tracking-tighter border-b whitespace-nowrap leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.45)] ${
                    i < 4 ? 'border-r' : ''
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => {
              const isLast = rIdx === rows.length - 1;
              const isTotal = Boolean(row.isTotal);
              const showBlankIfZero = Boolean(row.isNotAdm);
              const rowBg = isTotal
                ? totalRowGlassBg
                : rIdx % 2 === 1
                ? altRowGlassBg
                : 'transparent';
              const cellPad = compact
                ? 'py-[1.5px] sm:py-[2.5px] px-[1px] sm:px-0.5 text-[6.3px] min-[380px]:text-[7px] sm:text-[8.8px] md:text-[10px]'
                : 'py-[2px] sm:py-1 px-0.5 text-[7px] sm:text-[9.5px]';
              const numColor = isTotal ? totalTextColor : numberTextColor;
              const labelColor = getReadableClassColor(row.color, isTotal);
              const numShadow = dark
                ? '0 1px 2px rgba(0,0,0,0.65)'
                : '0 0.5px 1px rgba(255,255,255,0.65)';
              return (
                <tr key={row.key} style={{ backgroundColor: rowBg }}>
                  <td
                    style={{
                      color: labelColor,
                      borderColor: frameBorderColor,
                      textShadow: dark
                        ? '0 1px 2px rgba(0,0,0,0.75)'
                        : '0 0.5px 1px rgba(255,255,255,0.8)',
                    }}
                    className={`${cellPad} font-black text-center tracking-tight border-r whitespace-nowrap leading-[1.15] ${
                      !isLast ? 'border-b' : ''
                    }`}
                  >
                    {row.en}
                  </td>
                  <td
                    style={{
                      color: numColor,
                      borderColor: frameBorderColor,
                      textShadow: numShadow,
                    }}
                    className={`${cellPad} ${
                      isTotal ? 'font-black' : 'font-extrabold'
                    } text-center tabular-nums border-r whitespace-nowrap leading-[1.15] ${
                      !isLast ? 'border-b' : ''
                    }`}
                  >
                    {row.totalDisplay}
                  </td>
                  <td
                    data-testid={
                      isTotal ? 'dashboard-val-students_attendance-absent' : undefined
                    }
                    style={{
                      color: numColor,
                      borderColor: frameBorderColor,
                      textShadow: numShadow,
                    }}
                    className={`${cellPad} ${
                      isTotal ? 'font-black' : 'font-extrabold'
                    } text-center tabular-nums border-r whitespace-nowrap leading-[1.15] ${
                      !isLast ? 'border-b' : ''
                    }`}
                  >
                    {showBlankIfZero && row.absent === 0 ? '' : row.absent}
                  </td>
                  <td
                    data-testid={
                      isTotal ? 'dashboard-val-students_attendance-leave' : undefined
                    }
                    style={{
                      color: numColor,
                      borderColor: frameBorderColor,
                      textShadow: numShadow,
                    }}
                    className={`${cellPad} ${
                      isTotal ? 'font-black' : 'font-extrabold'
                    } text-center tabular-nums border-r whitespace-nowrap leading-[1.15] ${
                      !isLast ? 'border-b' : ''
                    }`}
                  >
                    {showBlankIfZero && row.leave === 0 ? '' : row.leave}
                  </td>
                  <td
                    data-testid={
                      isTotal ? 'dashboard-val-students_attendance-present' : undefined
                    }
                    style={{
                      color: numColor,
                      borderColor: frameBorderColor,
                      textShadow: numShadow,
                    }}
                    className={`${cellPad} ${
                      isTotal ? 'font-black' : 'font-extrabold'
                    } text-center tabular-nums whitespace-nowrap leading-[1.15] ${
                      !isLast ? 'border-b' : ''
                    }`}
                  >
                    {showBlankIfZero && row.present === 0 ? '' : row.present}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Hidden testid accessibility summary */}
      <span className="sr-only">
        Total {totalRow?.totalDisplay || 0}, Present {totalRow?.present || 0}, Absent{' '}
        {totalRow?.absent || 0}, Leave {totalRow?.leave || 0}
      </span>
    </div>
  );
};
