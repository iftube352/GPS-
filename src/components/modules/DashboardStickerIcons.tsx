import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

/** Teachers Pair Sticker (Male + Female Teacher — Design 01) */
export const TeachersPairSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Male teacher left */}
    <path d="M4 31c0-5 3.6-8.2 8.2-8.2s8.2 3.2 8.2 8.2H4Z" fill="#0F766E" />
    <path d="M10.2 22.8h4l-2 5.4-2-5.4Z" fill="#FFFFFF" />
    <circle cx="12.2" cy="14" r="5.2" fill="#F1C29B" />
    <path d="M7 13.5c0-3.3 2.3-5.6 5.3-5.6 2.9 0 5.1 2.2 5.1 5.4-1.6-1.4-3.7-2.1-6.2-2-1.8.1-3.1.8-4.2 2.2Z" fill="#5C3A21" />
    {/* Female teacher right */}
    <path d="M16.5 31c0-4.6 3.5-7.8 7.8-7.8s7.7 3.2 7.7 7.8H16.5Z" fill="#9D174D" />
    <path d="M22.2 23.2h4l-2 4.5-2-4.5Z" fill="#FDE68A" />
    <circle cx="24.2" cy="14.8" r="5" fill="#F5CBA7" />
    <path d="M18.6 15.2c0-3.8 2.4-6.4 5.6-6.4s5.6 2.6 5.6 6.4c-.7-1.6-1.8-2.6-3.1-3.2-1.4.8-3.4.9-5.2.3-1.2.6-2.2 1.6-2.9 2.9Z" fill="#3B2314" />
  </svg>
);

/** Teacher with Pointer Sticker (Designs 02, 03, 05, 08, 09, 11) */
export const TeacherPointerSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <path d="M6 31c0-5.4 4.2-8.8 9.5-8.8 5.2 0 9.5 3.4 9.5 8.8H6Z" fill="#065F46" />
    <path d="M13 22.2h5l-2.5 5.2-2.5-5.2Z" fill="#FFFFFF" />
    <path d="M14.7 23.5h1.6l-.8 4.4-.8-4.4Z" fill="#D97706" />
    <circle cx="15.5" cy="13.8" r="5.4" fill="#E8B892" />
    <path d="M10.1 13.4c0-3.4 2.4-5.7 5.5-5.7 3.1 0 5.3 2.3 5.3 5.5-1.5-1.5-3.7-2-6.1-1.9-1.8.1-3.3.8-4.7 2.1Z" fill="#291D16" />
    {/* Pointer wand */}
    <path d="M22.5 23.5L31.5 11.5" stroke="#B45309" strokeWidth="2.3" strokeLinecap="round" />
    <circle cx="31.7" cy="11.2" r="1.5" fill="#F59E0B" />
  </svg>
);

/** Student Mortarboard Cap Sticker (Designs 01–11) */
export const StudentCapSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Shoulders */}
    <path d="M7.5 31.5c0-4.6 4.7-7.7 10.5-7.7s10.5 3.1 10.5 7.7H7.5Z" fill="#14532D" />
    <path d="M14.5 24l3.5 3.5L21.5 24" fill="#DCFCE7" />
    {/* Face */}
    <circle cx="18" cy="17.5" r="5.4" fill="#EBBF99" />
    {/* Graduation Mortarboard Cap */}
    <polygon points="18,4 32,10.2 18,15.8 4,10.2" fill="#15803D" stroke="#064E3B" strokeWidth="1" />
    <path d="M11 13v3.8c0 1.4 3.1 2.7 7 2.7s7-1.3 7-2.7V13" fill="#166534" />
    <line x1="29.5" y1="11.2" x2="29.5" y2="19" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="29.5" cy="19.8" r="1.6" fill="#FBBF24" />
  </svg>
);

/** Blackboard + Teacher + Pupils Sticker (Class-wise Students) */
export const ClassBlackboardSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Board */}
    <rect x="8" y="4" width="23" height="14" rx="2.2" fill="#E6F4EA" stroke="#047857" strokeWidth="2" />
    <line x1="17" y1="9" x2="27" y2="9" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" />
    <line x1="17" y1="13" x2="25" y2="13" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" />
    {/* Standing Teacher */}
    <circle cx="10.5" cy="12" r="2.8" fill="#065F46" />
    <path d="M6.2 21.5c0-2.6 1.9-4.5 4.3-4.5s4.3 1.9 4.3 4.5H6.2Z" fill="#047857" />
    {/* 3 Pupils below */}
    <circle cx="10" cy="26.2" r="2.2" fill="#065F46" />
    <path d="M6.5 32.5c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5H6.5Z" fill="#065F46" />
    <circle cx="19" cy="26.2" r="2.2" fill="#065F46" />
    <path d="M15.5 32.5c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5h-7Z" fill="#065F46" />
    <circle cx="28" cy="26.2" r="2.2" fill="#065F46" />
    <path d="M24.5 32.5c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5h-7Z" fill="#065F46" />
  </svg>
);

/** Wooden Desk + Books Stack Sticker (Design 08 Class-wise Students) */
export const BooksDeskSticker: React.FC<IconProps> = ({ size = 26, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Desk legs */}
    <rect x="6" y="21" width="3" height="11" rx="1" fill="#78350F" />
    <rect x="27" y="21" width="3" height="11" rx="1" fill="#78350F" />
    {/* Desk top */}
    <rect x="3" y="18.5" width="30" height="4" rx="1.5" fill="#B45309" stroke="#78350F" strokeWidth="1" />
    {/* Books stacked on top */}
    <rect x="7" y="14" width="14" height="4.5" rx="1.2" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="0.9" />
    <rect x="9" y="9.8" width="13" height="4.2" rx="1.2" fill="#EF4444" stroke="#B91C1C" strokeWidth="0.9" />
    <rect x="11" y="5.8" width="11" height="4" rx="1.2" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
    {/* Standing book */}
    <rect x="23.5" y="7" width="5" height="11.5" rx="1" fill="#10B981" stroke="#047857" strokeWidth="0.9" />
  </svg>
);

/** Person + Gold Star Sticker (Monthly New Admission) */
export const PersonStarSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <circle cx="14.5" cy="12" r="5" fill="#047857" />
    <path d="M4.5 29.5c0-5 4.4-8.5 10-8.5s10 3.5 10 8.5h-20Z" fill="#065F46" />
    {/* Plus at top right */}
    <path d="M25 8v5M22.5 10.5h5" stroke="#047857" strokeWidth="2.2" strokeLinecap="round" />
    {/* Gold star badge */}
    <path
      d="M27.2 19.2l1.7 3.4 3.8.5-2.8 2.6.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.6 3.8-.5 1.7-3.4Z"
      fill="#F59E0B"
      stroke="#B45309"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
  </svg>
);

/** Person + Green Plus + Sparkle Sticker (Design 08 Monthly New Admission) */
export const PersonPlusSparkleSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <circle cx="14.5" cy="12" r="5.2" fill="#EBBF99" />
    <path d="M4.5 29.5c0-5 4.4-8.5 10-8.5s10 3.5 10 8.5h-20Z" fill="#059669" />
    {/* Sparkle star top right */}
    <path d="M26 5l1.2 3.2L30.4 9.4l-3.2 1.2L26 13.8l-1.2-3.2-3.2-1.2 3.2-1.2L26 5Z" fill="#FBBF24" />
    {/* Green plus circle */}
    <circle cx="26.5" cy="24.5" r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5" />
    <path d="M26.5 21.5v6M23.5 24.5h6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** Rising Bar Chart Trend Sticker (Daily New Enrollment) */
export const EnrollmentTrendSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <rect x="5" y="22" width="5" height="9" rx="1.2" fill="#047857" />
    <rect x="12.5" y="17.5" width="5" height="13.5" rx="1.2" fill="#10B981" />
    <rect x="20" y="13.5" width="5" height="17.5" rx="1.2" fill="#059669" />
    <rect x="27.5" y="10.5" width="5" height="20.5" rx="1.2" fill="#065F46" />
    {/* Upward orange-green trend arrow */}
    <path
      d="M5 17L13.5 11.5L19.5 13.8L30 5"
      stroke="#EA580C"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M25.5 4.8H30.5V9.8" stroke="#EA580C" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Gold 5-Point Star Sticker (Designs 06, 07 Daily New Enrollment) */
export const GoldStarSticker: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M14 2.5l3.3 6.8 7.5 1.1-5.4 5.3 1.3 7.5L14 19.6l-6.7 3.6 1.3-7.5-5.4-5.3 7.5-1.1L14 2.5Z"
      fill="#F59E0B"
      stroke="#D97706"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Green Wallet Sticker (PTC Fund Information) */
export const GreenWalletSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <rect x="5" y="9.5" width="25" height="19" rx="3.8" fill="#047857" />
    <path d="M8.5 9.5L23.5 5.5C25.2 5.1 26.8 6.2 27 7.9L27.2 9.5H8.5Z" fill="#10B981" />
    <rect x="21" y="15.5" width="10.5" height="7" rx="2.2" fill="#064E3B" stroke="#6EE7B7" strokeWidth="1" />
    <circle cx="24.5" cy="19" r="1.5" fill="#A7F3D0" />
  </svg>
);

/** Leather Cash Wallet Sticker (Design 08 PTC Fund) */
export const LeatherCashWalletSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    {/* Green banknotes sticking out */}
    <rect x="9" y="6" width="18" height="9" rx="1.6" fill="#22C55E" stroke="#15803D" strokeWidth="1" />
    <circle cx="18" cy="10" r="2.2" fill="#DCFCE7" />
    {/* Warm leather wallet */}
    <rect x="5" y="11.5" width="24" height="17.5" rx="3.5" fill="#D97706" stroke="#92400E" strokeWidth="1.2" />
    <rect x="20.5" y="17" width="10" height="6.5" rx="2" fill="#B45309" stroke="#FDE68A" strokeWidth="1" />
    <circle cx="23.8" cy="20.2" r="1.4" fill="#FEF3C7" />
  </svg>
);

/** Banknote Icon Sticker (Designs 06, 07 PTC Fund) */
export const BanknoteSticker: React.FC<IconProps> = ({ size = 22, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <rect x="2" y="7" width="24" height="14" rx="2.5" fill="#047857" />
    <rect x="4.5" y="9.5" width="19" height="9" rx="1.2" stroke="#6EE7B7" strokeWidth="1.1" />
    <circle cx="14" cy="14" r="3" fill="#A7F3D0" />
  </svg>
);

/** Tap Hand on Circle Sticker (Manual Attendance Clicker) */
export const TapHandSticker: React.FC<IconProps> = ({ size = 24, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <circle cx="16.5" cy="11.5" r="7" stroke="#10B981" strokeWidth="1.8" strokeOpacity="0.4" />
    <circle cx="16.5" cy="11.5" r="3.6" fill="#10B981" fillOpacity="0.25" />
    <path
      d="M15.2 12.2v10.5l-2.6-2.2c-.9-.7-2.2-.5-2.8.4-.5.8-.3 1.9.5 2.5l6.5 5.6c.7.6 1.6.9 2.5.9h5.3c2.1 0 3.9-1.7 4-3.8l.3-6.6c.1-1.3-.9-2.4-2.2-2.4h-.8c-.6 0-1.1.2-1.5.5v-.7c0-1.1-.9-2-2-2h-.7c-.5 0-1 .2-1.4.5v-.7c0-1.1-.9-2-2-2h-1.2v-1.5c0-1.1-.9-2-2-2s-1.9.9-1.9 2Z"
      fill="#059669"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Class Illustrated Student Avatar (KG..5th for Designs 01, 04, 06, 07, 08) */
export const StudentFaceAvatar: React.FC<{
  clsKey: 'kg' | '1st' | '2nd' | '3rd' | '4th' | '5th';
  size?: number;
}> = ({ clsKey, size = 34 }) => {
  const palette: Record<
    string,
    { bg: string; shirt: string; hair: string; skin: string; isGirl?: boolean }
  > = {
    kg: { bg: '#D1FAE5', shirt: '#10B981', hair: '#291D16', skin: '#F1C29B' },
    '1st': { bg: '#DBEAFE', shirt: '#2563EB', hair: '#1E293B', skin: '#EAB991' },
    '2nd': { bg: '#FEF3C7', shirt: '#D97706', hair: '#5C3A21', skin: '#F5CBA7', isGirl: true },
    '3rd': { bg: '#FCE7F3', shirt: '#DB2777', hair: '#3B2314', skin: '#F4C7A1', isGirl: true },
    '4th': { bg: '#EDE9FE', shirt: '#7C3AED', hair: '#1F1B24', skin: '#C68B61' },
    '5th': { bg: '#FEE2E2', shirt: '#DC2626', hair: '#3F281D', skin: '#EAC099' },
  };
  const p = palette[clsKey] || palette.kg;

  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="18" cy="18" r="17" fill={p.bg} />
      <path d="M6.5 32.5c1.6-5.2 6-8 11.5-8s9.9 2.8 11.5 8" fill={p.shirt} />
      <circle cx="18" cy="16.2" r="6.8" fill={p.skin} />
      {p.isGirl ? (
        <path
          d="M10.5 17.5c0-5 3.3-8.5 7.5-8.5s7.5 3.5 7.5 8.5c-1.2-2.2-3.8-3.4-7.5-3.4s-6.3 1.2-7.5 3.4Z"
          fill={p.hair}
        />
      ) : (
        <path
          d="M11.2 15.2c0-4 3-6.6 6.8-6.6s6.8 2.6 6.8 6.4c-1.6-1.8-4.1-2.5-6.9-2.4-2.7.1-4.9.9-6.7 2.6Z"
          fill={p.hair}
        />
      )}
      <circle cx="15.5" cy="16.8" r="1" fill="#1E293B" />
      <circle cx="20.5" cy="16.8" r="1" fill="#1E293B" />
      <path d="M15.8 19.6c1.2 1 3.2 1 4.4 0" stroke="#78350F" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
};

/** Small Class Category Glyph (used in Monthly New Admission rows & Clicker pills) */
export const ClassBadgeIcon: React.FC<{
  clsKey: 'kg' | '1st' | '2nd' | '3rd' | '4th' | '5th';
  color: string;
  size?: number;
}> = ({ clsKey, color, size = 15 }) => {
  if (clsKey === 'kg') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 17V9M10 9C6.5 9 4.5 6.5 4.5 3.5c3 0 5.5 2 5.5 5.5Zm0 0c3.5 0 5.5-2.5 5.5-5.5-3 0-5.5 2-5.5 5.5Z" fill={color} />
      </svg>
    );
  }
  if (clsKey === '2nd') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 3L18 7L10 11L2 7L10 3Z" fill={color} />
        <path d="M5.5 10v3.5c0 1.4 2 2.5 4.5 2.5s4.5-1.1 4.5-2.5V10" stroke={color} strokeWidth="1.6" />
      </svg>
    );
  }
  if (clsKey === '3rd') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="7" cy="7" r="2.6" fill={color} />
        <circle cx="13.2" cy="7.5" r="2.2" fill={color} fillOpacity="0.8" />
        <path d="M2.5 16c0-2.5 2-4.2 4.5-4.2s4.5 1.7 4.5 4.2H2.5Zm9.5 0c0-1.9 1.3-3.2 3-3.2s3 1.3 3 3.2h-6Z" fill={color} />
      </svg>
    );
  }
  if (clsKey === '4th' || clsKey === '5th') {
    return (
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="3" y="6.5" width="14" height="10" rx="2.5" fill={color} />
        <path d="M7.5 6.5V5a2.5 2.5 0 0 1 5 0v1.5" stroke={color} strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="7.2" cy="6.8" r="2.6" fill={color} />
      <circle cx="13.3" cy="7.4" r="2.2" fill={color} fillOpacity="0.82" />
      <path d="M2.5 16c0-2.6 2.1-4.3 4.7-4.3s4.7 1.7 4.7 4.3H2.5Zm9 0c.2-1.8 1.5-3.1 3.1-3.1 1.7 0 3 1.3 3 3.1h-6.1Z" fill={color} />
    </svg>
  );
};

/** Small Calendar + Tap Icon for Clicker Chips (Designs 02, 03, 05, 06, 07, 08, 09, 11) */
export const MiniCalendarTapIcon: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 15,
}) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
    <rect x="2.5" y="4" width="13.5" height="12.5" rx="2.2" stroke={color} strokeWidth="1.6" fill="#FFFFFF" fillOpacity="0.65" />
    <path d="M2.5 7.8h13.5M6.2 2.5v2.6M12.2 2.5v2.6" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="14.5" cy="14.5" r="3.2" fill={color} />
    <path d="M13.2 14.5l.9.9 1.7-1.7" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** PTC Fund Tile Icon (Received, Withdrawn, Balance) */
export const PtcMetricBoxIcon: React.FC<{
  type: 'received' | 'withdraw' | 'balance';
  color?: string;
  size?: number;
}> = ({ type, color = '#FFFFFF', size = 20 }) => {
  if (type === 'received') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 4v10m0 0l-4-4m4 4l4-4" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 16v2.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V16" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'withdraw') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M14 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H14" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M10 12h10m0 0l-3.5-3.5M20 12l-3.5 3.5" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="6" width="17" height="12.5" rx="2.5" stroke={color} strokeWidth="2" />
      <path d="M15 10.5h5.5v3.5H15a1.75 1.75 0 0 1 0-3.5Z" stroke={color} strokeWidth="1.7" />
      <circle cx="15.5" cy="12.25" r="0.9" fill={color} />
    </svg>
  );
};
