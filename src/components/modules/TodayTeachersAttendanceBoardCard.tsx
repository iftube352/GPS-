import React from 'react';
import { DashboardDesignStyleId, TeacherAttendanceStatus } from '../../types';
import { DateFormatter } from '../../utils/dateFormatter';

interface TodayTeachersAttendanceBoardCardProps {
  present: number;
  absent: number;
  leave: number;
  onduty: number;
  total: number;
  presentPct: number;
  dateIso: string;
  onOpenAll: () => void;
  onOpenStatus: (status: TeacherAttendanceStatus) => void;
  cardSurfaceStyle?: React.CSSProperties;
  dark?: boolean;
  styleId?: DashboardDesignStyleId;
}

/**
 * Compact Board System Design card for Today Teachers Attendance.
 * Pairs side-by-side (1 row, 2 equal cards) with TodayStudentsAttendanceTableCard
 * across all 11 Dashboard templates & designs.
 */
export const TodayTeachersAttendanceBoardCard: React.FC<
  TodayTeachersAttendanceBoardCardProps
> = ({
  present,
  absent,
  leave,
  onduty,
  total,
  presentPct,
  dateIso,
  onOpenAll,
  onOpenStatus,
  cardSurfaceStyle,
  dark = false,
  styleId,
}) => {
  const safeTotal = Math.max(0, total);
  const clampedPct = Math.max(0, Math.min(100, Math.round(presentPct)));
  const isDesign08 = styleId === 'design_08';
  const frameBorderColor = isDesign08
    ? '#059669'
    : dark
    ? '#64748B'
    : '#9E9E9E';
  const headerBg = isDesign08
    ? '#0F766E'
    : styleId === 'design_10'
    ? '#1E293B'
    : '#A6A6A6';
  const titleColor = dark ? 'text-slate-100' : 'text-slate-900';

  const statusRows: {
    id: string;
    label: string;
    value: number;
    color: string;
    status: TeacherAttendanceStatus;
  }[] = [
    {
      id: 'present',
      label: 'Present',
      value: present,
      color: '#00B050',
      status: 'Present',
    },
    {
      id: 'absent',
      label: 'Absent',
      value: absent,
      color: '#FF0000',
      status: 'Absent',
    },
    {
      id: 'leave',
      label: 'Leave',
      value: leave,
      color: '#D97706',
      status: 'Leave',
    },
    {
      id: 'onduty',
      label: 'On Duty',
      value: onduty,
      color: '#00B0F0',
      status: 'On-Duty',
    },
  ];

  const displayDate = (() => {
    try {
      return DateFormatter.format(dateIso);
    } catch {
      return dateIso;
    }
  })();

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="dashboard-card-teachers_attendance"
      aria-label="Today Teachers Attendance Board"
      onClick={onOpenAll}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenAll();
        }
      }}
      style={cardSurfaceStyle}
      className="h-full min-w-0 rounded-[14px] sm:rounded-[16px] p-1.5 sm:p-2 bg-white shadow-sm border border-slate-200 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
    >
      {/* Compact Board Heading */}
      <div className="flex items-center justify-between gap-1 px-0.5 pb-1">
        <span
          className={`text-[8.5px] min-[390px]:text-[9.5px] sm:text-[11px] font-black leading-none truncate ${titleColor}`}
        >
          Today Teachers
        </span>
        <span
          className={`text-[7.5px] sm:text-[9px] font-extrabold tabular-nums leading-none shrink-0 ${
            dark ? 'text-emerald-300' : 'text-emerald-700'
          }`}
        >
          {clampedPct}%
        </span>
      </div>

      {/* White Dry-Erase Attendance Board Table */}
      <div
        data-preserve-light="true"
        style={{ borderColor: frameBorderColor }}
        className="w-full flex-1 flex flex-col justify-between rounded-[9px] sm:rounded-[11px] overflow-hidden border-[1.5px] sm:border-[2px] bg-white text-slate-900"
      >
        <table className="w-full border-collapse table-fixed" dir="ltr">
          <colgroup>
            <col style={{ width: '62%' }} />
            <col style={{ width: '38%' }} />
          </colgroup>
          <thead>
            <tr style={{ backgroundColor: headerBg }} className="text-white">
              <th
                style={{ borderColor: frameBorderColor }}
                className="py-[3px] sm:py-1 px-1 text-[7px] min-[390px]:text-[7.8px] sm:text-[9.5px] md:text-[10.5px] font-black text-center border-b-[1.5px] border-r-[1.5px] whitespace-nowrap"
              >
                Status
              </th>
              <th
                style={{ borderColor: frameBorderColor }}
                className="py-[3px] sm:py-1 px-1 text-[7px] min-[390px]:text-[7.8px] sm:text-[9.5px] md:text-[10.5px] font-black text-center border-b-[1.5px] whitespace-nowrap"
              >
                Count
              </th>
            </tr>
          </thead>
          <tbody>
            {statusRows.map((row) => (
              <tr
                key={row.id}
                data-testid={`dashboard-seg-teachers_attendance-${row.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStatus(row.status);
                }}
                className="bg-white hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <td
                  style={{ color: row.color, borderColor: frameBorderColor }}
                  className="py-[2.5px] sm:py-[3.5px] px-1 text-[7.5px] min-[390px]:text-[8.2px] sm:text-[10px] md:text-[11px] font-black text-center border-r-[1.5px] border-b-[1.5px] whitespace-nowrap leading-tight"
                >
                  {row.label}
                </td>
                <td
                  data-testid={`dashboard-val-teachers_attendance-${row.id}`}
                  style={{ borderColor: frameBorderColor }}
                  className="py-[2.5px] sm:py-[3.5px] px-1 text-[7.5px] min-[390px]:text-[8.2px] sm:text-[10px] md:text-[11px] font-extrabold text-center tabular-nums text-slate-900 border-b-[1.5px] whitespace-nowrap leading-tight"
                >
                  {row.value}
                </td>
              </tr>
            ))}

            {/* Total Staff Row */}
            <tr className="bg-white">
              <td
                style={{ color: '#000000', borderColor: frameBorderColor }}
                className="py-[2.5px] sm:py-[3.5px] px-1 text-[7.5px] min-[390px]:text-[8.2px] sm:text-[10px] md:text-[11px] font-black text-center border-r-[1.5px] border-b-[1.5px] whitespace-nowrap leading-tight"
              >
                Total
              </td>
              <td
                style={{ borderColor: frameBorderColor }}
                className="py-[2.5px] sm:py-[3.5px] px-1 text-[7.5px] min-[390px]:text-[8.2px] sm:text-[10px] md:text-[11px] font-black text-center tabular-nums text-black border-b-[1.5px] whitespace-nowrap leading-tight"
              >
                {safeTotal}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Compact Board Attendance Rate & Date Footer (balances height with 8-row Students Board) */}
        <div className="px-1.5 py-1 sm:py-1.5 bg-slate-50/90 flex flex-col gap-0.5">
          <div className="w-full h-[5px] sm:h-[6px] rounded-full bg-slate-200 overflow-hidden">
            <div
              style={{
                width: `${clampedPct}%`,
                backgroundColor: isDesign08 ? '#059669' : '#00B050',
              }}
              className="h-full rounded-full transition-all"
            />
          </div>
          <div className="flex items-center justify-between gap-1 text-[6.5px] min-[390px]:text-[7px] sm:text-[8.5px] font-bold text-slate-600 leading-none">
            <span className="truncate">Staff Board</span>
            <span className="tabular-nums shrink-0">{displayDate}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
