import React from 'react';
import { Briefcase, Check, Clock, Minus, X } from 'lucide-react';
import { DashboardDesignStyleId, TeacherAttendanceStatus } from '../../types';
import {
  TeacherPointerSticker,
  TeachersPairSticker,
} from './DashboardStickerIcons';

interface AttendanceRingGaugeProps {
  percent: number;
  primaryText: string;
  subText: string;
  size?: number;
  segmented?: boolean;
  activeColor?: string;
  trackColor?: string;
  percentOnlyCenter?: boolean;
  isDarkTheme?: boolean;
}

/**
 * Exact v1.6.2 circular attendance ring gauge for Today Teachers Attendance.
 */
const AttendanceRingGauge: React.FC<AttendanceRingGaugeProps> = ({
  percent,
  primaryText,
  subText,
  size = 64,
  segmented = false,
  activeColor = '#16A34A',
  trackColor = '#E2E8F0',
  percentOnlyCenter = false,
  isDarkTheme = false,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const stroke = size <= 50 ? 5.5 : 6.5;
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const resolvedTrack = isDarkTheme
    ? trackColor === '#DCFCE7'
      ? 'rgba(16, 185, 129, 0.24)'
      : 'rgba(148, 163, 184, 0.22)'
    : trackColor;

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={resolvedTrack}
          strokeWidth={stroke}
        />
        {clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={activeColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={segmented ? `${c * 0.21} ${c * 0.04}` : c}
            strokeDashoffset={segmented ? 0 : offset}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-0.5">
        {percentOnlyCenter ? (
          <span
            style={{ color: isDarkTheme ? '#6EE7B7' : '#047857' }}
            className={`${
              size <= 50 ? 'text-[10.5px]' : 'text-[12.5px]'
            } font-black tabular-nums leading-none`}
          >
            {Math.round(clamped)}%
          </span>
        ) : (
          <>
            <span
              style={{ color: isDarkTheme ? '#F8FAFC' : '#0F172A' }}
              className={`${
                size <= 52 ? 'text-[9.5px] sm:text-[11px]' : 'text-[12px] sm:text-[13px]'
              } font-black tabular-nums leading-none`}
            >
              {primaryText}
            </span>
            <span
              style={{ color: isDarkTheme ? '#94A3B8' : '#64748B' }}
              className={`${
                size <= 52 ? 'text-[6.2px] sm:text-[7.5px]' : 'text-[7.5px] sm:text-[8.5px]'
              } font-bold mt-0.5 leading-tight`}
            >
              {subText}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

interface TodayTeachersAttendanceCardProps {
  present: number;
  absent: number;
  leave: number;
  onduty: number;
  total: number;
  presentPct: number;
  onOpenAll: () => void;
  onOpenStatus: (status: TeacherAttendanceStatus) => void;
  cardSurfaceStyle?: React.CSSProperties;
  dark?: boolean;
  styleId: DashboardDesignStyleId;
  isDesktop?: boolean;
  isTablet?: boolean;
}

/**
 * Restored v1.6.2 Today Teachers Attendance Card design sized identically
 * to sit compactly side-by-side (1 row, 2 equal-height cards) with
 * TodayStudentsAttendanceTableCard across all 11 Dashboard templates.
 */
export const TodayTeachersAttendanceCard: React.FC<
  TodayTeachersAttendanceCardProps
> = ({
  present,
  absent,
  leave,
  onduty,
  total,
  presentPct,
  onOpenAll,
  onOpenStatus,
  cardSurfaceStyle,
  dark = false,
  styleId,
  isDesktop = false,
  isTablet = false,
}) => {
  const safeTotal = Math.max(0, total);
  const hCls = dark
    ? 'text-slate-50 drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]'
    : 'text-slate-900';
  const subCls = dark ? 'text-slate-300' : 'text-slate-600';
  const subTextCls = dark ? 'text-slate-200' : 'text-slate-800';

  const isDesign08 = styleId === 'design_08';
  const isDesign10 = styleId === 'design_10';
  const isCompact2x2Grid =
    styleId === 'design_02' ||
    styleId === 'design_03' ||
    styleId === 'design_05' ||
    styleId === 'design_09' ||
    styleId === 'design_11';

  const ringSize = isDesktop ? 72 : isTablet ? 60 : 48;

  // =========================================================================
  // 1) DESIGN 08 — v1.6.2 glossy 4-column status gradient cards
  // =========================================================================
  if (isDesign08) {
    const pills = [
      {
        id: 'present',
        label: 'Present',
        val: present,
        bg: 'linear-gradient(180deg, #34D399 0%, #059669 100%)',
        status: 'Present' as TeacherAttendanceStatus,
        icon: <Check size={10} className="text-emerald-700" />,
      },
      {
        id: 'absent',
        label: 'Absent',
        val: absent,
        bg: 'linear-gradient(180deg, #FB7185 0%, #DC2626 100%)',
        status: 'Absent' as TeacherAttendanceStatus,
        icon: <X size={10} className="text-rose-700" />,
      },
      {
        id: 'leave',
        label: 'Leave',
        val: leave,
        bg: 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)',
        status: 'Leave' as TeacherAttendanceStatus,
        icon: <Minus size={10} className="text-amber-700" />,
      },
      {
        id: 'onduty',
        label: 'Onduty',
        val: onduty,
        bg: 'linear-gradient(180deg, #60A5FA 0%, #2563EB 100%)',
        status: 'On-Duty' as TeacherAttendanceStatus,
        icon: <Briefcase size={10} className="text-blue-700" />,
      },
    ];

    return (
      <div
        role="button"
        tabIndex={0}
        data-testid="dashboard-card-teachers_attendance"
        onClick={onOpenAll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenAll();
          }
        }}
        style={cardSurfaceStyle}
        className="h-full min-w-0 rounded-[14px] sm:rounded-[18px] p-2 sm:p-2.5 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAll();
          }}
          className="flex items-center gap-1.5 mb-2 text-left cursor-pointer"
        >
          <TeachersPairSticker size={22} className="shrink-0" />
          <h2
            className={`text-[10px] min-[380px]:text-[11px] sm:text-[12.5px] font-black ${hCls} leading-tight`}
          >
            Today Teachers
            <br />
            Attendance
          </h2>
        </button>

        <div className="grid grid-cols-4 gap-0.5 sm:gap-1 flex-1 items-stretch">
          {pills.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onOpenStatus(item.status);
              }}
              style={{ background: item.bg }}
              className="min-w-0 rounded-[8px] sm:rounded-[10px] py-1.5 px-0.5 flex flex-col items-center justify-between text-white shadow-sm min-h-[72px] sm:min-h-[82px] cursor-pointer active:scale-95 transition-transform"
            >
              <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-white/85 flex items-center justify-center shrink-0">
                {item.icon}
              </span>
              <span className="text-[6px] min-[380px]:text-[6.8px] sm:text-[7.5px] font-bold opacity-95 mt-0.5 leading-none truncate max-w-full">
                {item.label}
              </span>
              <span
                data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                className="text-[11.5px] sm:text-[13px] font-black tabular-nums leading-none"
              >
                {item.val}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2) DESIGN 10 — v1.6.2 clean ring + ratio + status chips
  // =========================================================================
  if (isDesign10) {
    return (
      <div
        role="button"
        tabIndex={0}
        data-testid="dashboard-card-teachers_attendance"
        onClick={onOpenAll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenAll();
          }
        }}
        style={cardSurfaceStyle}
        className="h-full min-w-0 rounded-[14px] sm:rounded-[16px] p-2 sm:p-2.5 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenAll();
          }}
          className={`text-left text-[10px] min-[380px]:text-[11px] sm:text-[12px] font-black ${hCls} leading-tight mb-1.5 cursor-pointer`}
        >
          Teachers Attendance
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 my-auto">
          <AttendanceRingGauge
            percent={presentPct}
            primaryText={`${present}/${safeTotal}`}
            subText=""
            size={isDesktop ? 56 : 46}
            activeColor="#10B981"
            percentOnlyCenter
            isDarkTheme={dark}
          />
          <div className="min-w-0">
            <div
              className={`text-[12.5px] sm:text-[15px] font-black ${
                dark ? 'text-emerald-400' : 'text-emerald-700'
              } tabular-nums leading-tight`}
            >
              {present} / {safeTotal}{' '}
              <span
                className={`block sm:inline text-[8.5px] sm:text-[10px] font-bold ${
                  dark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                Present
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 mt-2 flex-wrap">
          <button
            type="button"
            data-testid="dashboard-seg-teachers_attendance-absent"
            onClick={(e) => {
              e.stopPropagation();
              onOpenStatus('Absent');
            }}
            className={`px-1.5 py-0.5 rounded text-[7px] sm:text-[8px] font-bold tabular-nums cursor-pointer ${
              dark
                ? 'bg-rose-950/60 text-rose-300'
                : 'bg-rose-50 text-rose-700'
            }`}
          >
            Absent:{' '}
            <span data-testid="dashboard-val-teachers_attendance-absent">
              {absent}
            </span>
          </button>
          <button
            type="button"
            data-testid="dashboard-seg-teachers_attendance-leave"
            onClick={(e) => {
              e.stopPropagation();
              onOpenStatus('Leave');
            }}
            className={`px-1.5 py-0.5 rounded text-[7px] sm:text-[8px] font-bold tabular-nums cursor-pointer ${
              dark
                ? 'bg-amber-950/60 text-amber-300'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            Leave:{' '}
            <span data-testid="dashboard-val-teachers_attendance-leave">
              {leave}
            </span>
          </button>
          <button
            type="button"
            data-testid="dashboard-seg-teachers_attendance-onduty"
            onClick={(e) => {
              e.stopPropagation();
              onOpenStatus('On-Duty');
            }}
            className={`px-1.5 py-0.5 rounded text-[7px] sm:text-[8px] font-bold tabular-nums cursor-pointer ${
              dark
                ? 'bg-slate-800 text-slate-300'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            On Duty:{' '}
            <span data-testid="dashboard-val-teachers_attendance-onduty">
              {onduty}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3) COMPACT 2x2 GRID (Designs 02, 03, 05, 09, 11) — v1.6.2 segmented ring
  // =========================================================================
  if (isCompact2x2Grid) {
    const isSegmented = styleId !== 'design_02';
    const isDesign03 = styleId === 'design_03';
    const isDesign09 = styleId === 'design_09';
    const isDesign05 = styleId === 'design_05';
    const isDesign11 = styleId === 'design_11';

    return (
      <div
        role="button"
        tabIndex={0}
        data-testid="dashboard-card-teachers_attendance"
        onClick={onOpenAll}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenAll();
          }
        }}
        style={cardSurfaceStyle}
        className="h-full min-w-0 rounded-[14px] sm:rounded-[18px] p-2 sm:p-2.5 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
      >
        <div className="flex items-start justify-between gap-1 mb-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenAll();
            }}
            className="flex items-center gap-1 sm:gap-1.5 text-left cursor-pointer min-w-0"
          >
            <TeachersPairSticker size={isDesktop ? 22 : 19} className="shrink-0" />
            <div className="min-w-0">
              <h2
                className={`text-[9.5px] min-[380px]:text-[10.5px] sm:text-[12px] font-black ${hCls} leading-tight`}
              >
                Teachers Attendance
              </h2>
              <p className={`text-[8px] sm:text-[9.5px] font-bold ${subCls} leading-tight`}>
                (Today)
              </p>
            </div>
          </button>
          <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_#10B981] shrink-0 mt-0.5" />
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 my-auto min-w-0">
          <AttendanceRingGauge
            percent={presentPct}
            primaryText={`${present} / ${safeTotal}`}
            subText={`${presentPct}% Present`}
            size={ringSize}
            segmented={isSegmented}
            activeColor="#16A34A"
            trackColor="#DCFCE7"
            isDarkTheme={dark}
          />

          {isDesign05 ? (
            <div className="flex-1 grid grid-cols-2 gap-1 min-w-0">
              {[
                {
                  id: 'present',
                  label: 'Present',
                  val: present,
                  bg: dark ? 'rgba(16,185,129,0.2)' : '#ECFDF5',
                  border: dark ? 'rgba(52,211,153,0.45)' : '#6EE7B7',
                  dot: '#16A34A',
                  status: 'Present' as TeacherAttendanceStatus,
                  icon: <Check size={7.5} className="text-white" />,
                },
                {
                  id: 'absent',
                  label: 'Absent',
                  val: absent,
                  bg: dark ? 'rgba(239,68,68,0.2)' : '#FEF2F2',
                  border: dark ? 'rgba(248,113,113,0.45)' : '#FCA5A5',
                  dot: '#DC2626',
                  status: 'Absent' as TeacherAttendanceStatus,
                  icon: <X size={8} className="text-white" />,
                },
                {
                  id: 'leave',
                  label: 'Leave',
                  val: leave,
                  bg: dark ? 'rgba(245,158,11,0.2)' : '#FFFBEB',
                  border: dark ? 'rgba(251,191,36,0.45)' : '#FCD34D',
                  dot: '#D97706',
                  status: 'Leave' as TeacherAttendanceStatus,
                  icon: <Briefcase size={7.5} className="text-white" />,
                },
                {
                  id: 'onduty',
                  label: 'On Duty',
                  val: onduty,
                  bg: dark ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
                  border: dark ? 'rgba(96,165,250,0.45)' : '#93C5FD',
                  dot: '#2563EB',
                  status: 'On-Duty' as TeacherAttendanceStatus,
                  icon: <Clock size={7.5} className="text-white" />,
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenStatus(item.status);
                  }}
                  style={{ backgroundColor: item.bg, borderColor: item.border }}
                  className="rounded-lg border px-0.5 sm:px-1 py-1 flex flex-col items-center justify-center cursor-pointer min-w-0"
                >
                  <div className="flex items-center gap-0.5">
                    <span
                      style={{ backgroundColor: item.dot }}
                      className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full flex items-center justify-center shrink-0"
                    >
                      {item.icon}
                    </span>
                    <span
                      data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                      className={`text-[9.5px] sm:text-[10.5px] font-black ${hCls} tabular-nums leading-none`}
                    >
                      {item.val}
                    </span>
                  </div>
                  <span
                    className={`text-[6.2px] sm:text-[7px] font-bold ${
                      dark ? 'text-slate-300' : 'text-slate-600'
                    } truncate max-w-full mt-0.5`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-1 min-w-0">
              {[
                {
                  id: 'present',
                  label: 'Present:',
                  val: present,
                  dot: '#16A34A',
                  bg: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(16,185,129,0.18)'
                    : isDesign11
                    ? '#DCFCE7'
                    : '#ECFDF5',
                  border: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(52,211,153,0.4)'
                    : isDesign03
                    ? '#4ADE80'
                    : '#D1FAE5',
                  status: 'Present' as TeacherAttendanceStatus,
                },
                {
                  id: 'absent',
                  label: 'Absent:',
                  val: absent,
                  dot: '#DC2626',
                  bg: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(239,68,68,0.18)'
                    : isDesign11
                    ? '#FEE2E2'
                    : '#FEF2F2',
                  border: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(248,113,113,0.4)'
                    : isDesign03
                    ? '#F87171'
                    : '#FECACA',
                  status: 'Absent' as TeacherAttendanceStatus,
                },
                {
                  id: 'leave',
                  label: 'Leave:',
                  val: leave,
                  dot: '#D97706',
                  bg: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(245,158,11,0.18)'
                    : isDesign11
                    ? '#FEF3C7'
                    : '#FFFBEB',
                  border: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(251,191,36,0.4)'
                    : isDesign03
                    ? '#FBBF24'
                    : '#FDE68A',
                  status: 'Leave' as TeacherAttendanceStatus,
                },
                {
                  id: 'onduty',
                  label: 'On Duty:',
                  val: onduty,
                  dot: '#2563EB',
                  bg: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(59,130,246,0.18)'
                    : isDesign11
                    ? '#DBEAFE'
                    : '#EFF6FF',
                  border: isDesign09
                    ? 'transparent'
                    : dark
                    ? 'rgba(96,165,250,0.4)'
                    : isDesign03
                    ? '#60A5FA'
                    : '#BFDBFE',
                  status: 'On-Duty' as TeacherAttendanceStatus,
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenStatus(item.status);
                  }}
                  style={{ backgroundColor: item.bg, borderColor: item.border }}
                  className={`rounded-full px-1 sm:px-1.5 py-[2.5px] sm:py-0.5 flex items-center justify-between gap-0.5 sm:gap-1 text-left cursor-pointer min-w-0 ${
                    isDesign09 ? '' : 'border'
                  }`}
                >
                  <span className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                    <span
                      style={{ backgroundColor: item.dot }}
                      className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                    />
                    <span
                      className={`text-[7px] min-[380px]:text-[7.5px] sm:text-[8.5px] font-bold ${subTextCls} truncate`}
                    >
                      {item.label}
                    </span>
                  </span>
                  <span
                    data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                    className={`text-[8.5px] sm:text-[9.5px] font-black ${hCls} tabular-nums shrink-0 leading-none`}
                  >
                    {item.val}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 4) STACKED VERTICAL (Designs 01, 04, 06, 07) — v1.6.2 ring + bars / tiles / pills
  // =========================================================================
  const isDesign04 = styleId === 'design_04';
  const isPastelTileAttendance =
    styleId === 'design_06' || styleId === 'design_07';

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="dashboard-card-teachers_attendance"
      onClick={onOpenAll}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenAll();
        }
      }}
      style={cardSurfaceStyle}
      className="h-full min-w-0 rounded-[14px] sm:rounded-[18px] p-2 sm:p-2.5 flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenAll();
        }}
        className="flex items-center gap-1 sm:gap-1.5 mb-1.5 text-left cursor-pointer min-w-0"
      >
        {styleId === 'design_01' ? (
          <TeacherPointerSticker size={isDesktop ? 22 : 19} className="shrink-0" />
        ) : (
          <TeachersPairSticker size={isDesktop ? 20 : 18} className="shrink-0" />
        )}
        <h2
          className={`text-[9.5px] min-[380px]:text-[10.5px] sm:text-[12px] font-black ${hCls} leading-tight`}
        >
          {styleId === 'design_01'
            ? 'Teachers Attendance'
            : 'Teachers Attendance (Today)'}
        </h2>
      </button>

      <div className="flex items-center gap-1 sm:gap-1.5 my-auto min-w-0">
        <AttendanceRingGauge
          percent={presentPct}
          primaryText={`${present} / ${safeTotal}`}
          subText={`${presentPct}% Present`}
          size={ringSize}
          activeColor="#16A34A"
          trackColor="#DCFCE7"
          isDarkTheme={dark}
        />

        {isDesign04 ? (
          <div className="flex-1 grid grid-cols-2 gap-x-1 gap-y-2 min-w-0">
            {[
              {
                id: 'present',
                label: 'Present',
                val: present,
                bar: '#16A34A',
                status: 'Present' as TeacherAttendanceStatus,
              },
              {
                id: 'absent',
                label: 'Absent',
                val: absent,
                bar: '#DC2626',
                status: 'Absent' as TeacherAttendanceStatus,
              },
              {
                id: 'leave',
                label: 'Leave',
                val: leave,
                bar: '#D97706',
                status: 'Leave' as TeacherAttendanceStatus,
              },
              {
                id: 'onduty',
                label: 'On Duty',
                val: onduty,
                bar: '#2563EB',
                status: 'On-Duty' as TeacherAttendanceStatus,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStatus(item.status);
                }}
                className="flex items-center gap-1 text-left cursor-pointer min-w-0"
              >
                <span
                  style={{ backgroundColor: item.bar }}
                  className="w-1 sm:w-1.5 h-6 rounded-full shrink-0"
                />
                <div className="min-w-0">
                  <div className={`text-[6.8px] sm:text-[7.5px] font-bold ${subCls} truncate`}>
                    {item.label}
                  </div>
                  <div
                    data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                    className={`text-[10.5px] sm:text-[11px] font-black ${hCls} tabular-nums leading-none`}
                  >
                    {item.val}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : isPastelTileAttendance ? (
          <div className="flex-1 grid grid-cols-2 gap-1 min-w-0">
            {[
              {
                id: 'present',
                label: 'Present',
                val: present,
                bg: dark ? 'rgba(16,185,129,0.2)' : '#ECFDF5',
                border: dark ? 'rgba(52,211,153,0.45)' : '#6EE7B7',
                badge: '#16A34A',
                status: 'Present' as TeacherAttendanceStatus,
                icon: <Check size={7.5} className="text-white" />,
              },
              {
                id: 'absent',
                label: 'Absent',
                val: absent,
                bg: dark ? 'rgba(239,68,68,0.2)' : '#FEF2F2',
                border: dark ? 'rgba(248,113,113,0.45)' : '#FCA5A5',
                badge: '#DC2626',
                status: 'Absent' as TeacherAttendanceStatus,
                icon: <X size={7.5} className="text-white" />,
              },
              {
                id: 'leave',
                label: 'Leave',
                val: leave,
                bg: dark ? 'rgba(245,158,11,0.2)' : '#FFFBEB',
                border: dark ? 'rgba(251,191,36,0.45)' : '#FCD34D',
                badge: '#D97706',
                status: 'Leave' as TeacherAttendanceStatus,
                icon: <Minus size={7.5} className="text-white" />,
              },
              {
                id: 'onduty',
                label: 'On Duty',
                val: onduty,
                bg: dark ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
                border: dark ? 'rgba(96,165,250,0.45)' : '#93C5FD',
                badge: '#2563EB',
                status: 'On-Duty' as TeacherAttendanceStatus,
                icon: <Briefcase size={7.5} className="text-white" />,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStatus(item.status);
                }}
                style={{ backgroundColor: item.bg, borderColor: item.border }}
                className="rounded-lg border px-0.5 sm:px-1 py-1 flex flex-col items-center justify-center cursor-pointer min-w-0"
              >
                <div className="flex items-center gap-0.5">
                  <span
                    style={{ backgroundColor: item.badge }}
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex items-center justify-center shrink-0"
                  >
                    {item.icon}
                  </span>
                  <span
                    data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                    className={`text-[9.5px] sm:text-[10px] font-black ${hCls} tabular-nums leading-none`}
                  >
                    {item.val}
                  </span>
                </div>
                <span
                  className={`text-[6.2px] sm:text-[7px] font-bold ${
                    dark ? 'text-slate-300' : 'text-slate-600'
                  } truncate max-w-full mt-0.5`}
                >
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-1 min-w-0">
            {[
              {
                id: 'present',
                label: 'Present:',
                val: present,
                bg: dark ? 'rgba(16,185,129,0.2)' : '#ECFDF5',
                badge: '#16A34A',
                status: 'Present' as TeacherAttendanceStatus,
                icon: <Check size={7.5} className="text-white" />,
              },
              {
                id: 'absent',
                label: 'Absent:',
                val: absent,
                bg: dark ? 'rgba(239,68,68,0.2)' : '#FEF2F2',
                badge: '#DC2626',
                status: 'Absent' as TeacherAttendanceStatus,
                icon: <X size={7.5} className="text-white" />,
              },
              {
                id: 'leave',
                label: 'Leave:',
                val: leave,
                bg: dark ? 'rgba(245,158,11,0.2)' : '#FFFBEB',
                badge: '#D97706',
                status: 'Leave' as TeacherAttendanceStatus,
                icon: <Minus size={7.5} className="text-white" />,
              },
              {
                id: 'onduty',
                label: 'On Duty:',
                val: onduty,
                bg: dark ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
                badge: '#2563EB',
                status: 'On-Duty' as TeacherAttendanceStatus,
                icon: <Briefcase size={7.5} className="text-white" />,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dashboard-seg-teachers_attendance-${item.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenStatus(item.status);
                }}
                style={{ backgroundColor: item.bg }}
                className="rounded-full px-1 sm:px-1.5 py-[2.5px] sm:py-0.5 flex items-center justify-between gap-0.5 sm:gap-1 text-left cursor-pointer min-w-0"
              >
                <span className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                  <span
                    style={{ backgroundColor: item.badge }}
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full flex items-center justify-center shrink-0"
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`text-[7px] sm:text-[8px] font-bold ${subTextCls} truncate`}
                  >
                    {item.label}
                  </span>
                </span>
                <span
                  data-testid={`dashboard-val-teachers_attendance-${item.id}`}
                  className={`text-[8.5px] sm:text-[9.5px] font-black ${hCls} tabular-nums shrink-0 leading-none`}
                >
                  {item.val}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
