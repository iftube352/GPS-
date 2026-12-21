import React, { useId } from 'react';

export interface ReferenceIconProps {
  size?: number;
  className?: string;
}

/**
 * Premium 3D glossy claymorphic / sculptural vector icons for GPS Chambai Kohat v1.0.8.
 * Faithfully reproduces the 3D depth, perspective, specular highlights, beveled extrusions,
 * soft contact shadows, and rich color palettes of the reference image
 * (/assets/aistudio/20261125_121136_9f483b26.png) across all Home Screen and movable modules.
 * Uses React useId() for collision-free SVG defs across multiple instances.
 */
function useSvgPrefix(tag: string): string {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return `${tag}_${raw}`;
}

/* ============================================================================
 * 1. ADMISSION — 3D Admission Form Sheet + Golden Check + Glossy 3D Purple Pencil + Stars
 * ============================================================================ */
export const RefAdmissionIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('adm');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_paperFace`} x1="12" y1="8" x2="46" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#F8FAFF" />
          <stop offset="100%" stopColor="#DDE4F4" />
        </linearGradient>
        <linearGradient id={`${p}_paperEdge`} x1="14" y1="50" x2="48" y2="57" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={`${p}_goldBox`} x1="18" y1="15" x2="29" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={`${p}_pencilBody`} x1="38" y1="18" x2="54" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E879F9" />
          <stop offset="35%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={`${p}_eraser`} x1="40" y1="14" x2="50" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBCFE8" />
          <stop offset="55%" stopColor="#F472B6" />
          <stop offset="100%" stopColor="#DB2777" />
        </linearGradient>
        <linearGradient id={`${p}_ferrule`} x1="40" y1="20" x2="50" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={`${p}_wood`} x1="41" y1="42" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="65%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={`${p}_star`} x1="4" y1="20" x2="14" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#2E1065" floodOpacity="0.34" />
        </filter>
        <filter id={`${p}_pShadow`} x="-20%" y="-20%" width="145%" height="145%">
          <feDropShadow dx="-1.5" dy="2.5" stdDeviation="1.8" floodColor="#1E1B4B" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* Ambient contact shadow */}
      <ellipse cx="31" cy="57.5" rx="18" ry="3.2" fill="#2E1065" opacity="0.22" />

      {/* Floating 3D golden stars & sparkles */}
      <path d="M9.5 22l1.8 3.6 3.9.6-2.8 2.7.7 3.9-3.6-1.9-3.5 1.9.7-3.9-2.8-2.7 3.9-.6L9.5 22z" fill={`url(#${p}_star)`} />
      <path d="M51 7.5l1.4 2.8 3.1.4-2.3 2.2.5 3.1L51 14.5 48.3 16l.5-3.1-2.3-2.2 3.1-.4L51 7.5z" fill="#FDE047" />
      <circle cx="10.5" cy="41.5" r="2.1" fill="#FEF08A" opacity="0.95" />
      <circle cx="15" cy="14" r="1.2" fill="#FFFFFF" opacity="0.85" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Back 3D extruded sheet thickness */}
        <rect x="14" y="12.5" width="33" height="44" rx="6" fill={`url(#${p}_paperEdge)`} />
        {/* Main glossy white form sheet */}
        <rect x="13" y="9.5" width="33" height="44.5" rx="6" fill={`url(#${p}_paperFace)`} stroke="#FFFFFF" strokeWidth="1" />
        {/* Specular top-left sheet sheen */}
        <path d="M18 11.2h23a3.5 3.5 0 0 1 3.5 3.5v2.2C36 14 24 13.5 14.5 16v-1.3a3.5 3.5 0 0 1 3.5-3.5z" fill="#FFFFFF" opacity="0.7" />

        {/* 3D Golden Checkbox with gloss */}
        <rect x="18" y="16" width="10" height="10" rx="2.8" fill="#B45309" transform="translate(0.5 1)" opacity="0.35" />
        <rect x="18" y="15.5" width="10" height="10" rx="2.8" fill={`url(#${p}_goldBox)`} />
        <path d="M19.5 17.2h7" stroke="#FEF9C3" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
        <path d="M20.4 20.6l1.9 2 3.6-3.9" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

        {/* Embossed form lines */}
        <rect x="30.5" y="17" width="11.5" height="2.6" rx="1.3" fill="#94A3B8" />
        <rect x="30.5" y="21.8" width="8.5" height="2.3" rx="1.15" fill="#CBD5E1" />
        <rect x="18" y="29" width="23.5" height="2.6" rx="1.3" fill="#94A3B8" />
        <rect x="18" y="34.5" width="20.5" height="2.6" rx="1.3" fill="#94A3B8" />
        <rect x="18" y="40" width="16.5" height="2.6" rx="1.3" fill="#94A3B8" />

        {/* Signature line */}
        <path d="M27.5 48c1.7-3.2 3.4-3.1 4.6 0 1 2.3 2.5 1.1 3.6-.7.8-1.3 2.2-.4 3.4-.5" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Glossy 3D Diagonal Purple Pencil casting shadow over document */}
      <g filter={`url(#${p}_pShadow)`} transform="rotate(33 45.5 34)">
        <rect x="40.5" y="15.5" width="9.5" height="26.5" rx="2.2" fill={`url(#${p}_pencilBody)`} />
        {/* Cylindrical specular highlight along pencil shaft */}
        <rect x="42.2" y="21" width="2.2" height="20" rx="1.1" fill="#F5D0FE" opacity="0.65" />
        <rect x="47.5" y="21" width="1.6" height="20" rx="0.8" fill="#4C1D95" opacity="0.45" />
        {/* Pink 3D Eraser */}
        <rect x="40.5" y="14" width="9.5" height="6" rx="2.8" fill={`url(#${p}_eraser)`} />
        <rect x="42.3" y="15.2" width="2.6" height="3.2" rx="1.3" fill="#FCE7F3" opacity="0.7" />
        {/* Metallic silver ferrule */}
        <rect x="40.3" y="19.5" width="9.9" height="3.4" rx="0.8" fill={`url(#${p}_ferrule)`} />
        <line x1="40.5" y1="21.2" x2="50" y2="21.2" stroke="#64748B" strokeWidth="0.6" />
        {/* Sharpened wood tip + graphite point */}
        <polygon points="40.5,41.8 50,41.8 45.25,51" fill={`url(#${p}_wood)`} />
        <polygon points="43.5,47.5 47,47.5 45.25,51" fill="#1E293B" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 2. DAILY ATTENDANCE — 3D Glossy Wall Calendar + 4 Metallic Rings + Plush 3D Green Check
 * ============================================================================ */
export const RefDailyAttendanceIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('att');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_head`} x1="10" y1="11" x2="48" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={`${p}_body`} x1="10" y1="22" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`${p}_ring`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <radialGradient id={`${p}_check`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="42%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#15803D" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#064E3B" floodOpacity="0.34" />
        </filter>
        <filter id={`${p}_badgeShadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#052E16" floodOpacity="0.38" />
        </filter>
      </defs>

      <ellipse cx="30" cy="57" rx="20" ry="3.2" fill="#064E3B" opacity="0.22" />

      <g filter={`url(#${p}_shadow)`}>
        {/* 3D Calendar Base Extrusion */}
        <rect x="9.5" y="16" width="39" height="38" rx="8" fill="#94A3B8" />
        {/* Main 3D White Calendar Body */}
        <rect x="9.5" y="13.5" width="39" height="38" rx="8" fill={`url(#${p}_body)`} stroke="#FFFFFF" strokeWidth="1" />
        {/* Glossy Red Top Bar */}
        <path d="M9.5 21.5a8 8 0 0 1 8-8h23a8 8 0 0 1 8 8v4.5h-39v-4.5z" fill={`url(#${p}_head)`} />
        {/* Specular shine on red header */}
        <path d="M15 15.2h28a4 4 0 0 1 3.8 2.6c-9 1.5-22 1.5-35.6 0A4 4 0 0 1 15 15.2z" fill="#FECDD3" opacity="0.45" />

        {/* 4 Sculpted 3D Binding Rings with recessed holes */}
        {[15.5, 23.5, 31.5, 39.5].map((rx) => (
          <g key={rx}>
            <circle cx={rx + 2.1} cy="19.5" r="2.7" fill="#7F1D1D" opacity="0.7" />
            <rect x={rx} y="8.5" width="4.2" height="11.5" rx="2.1" fill={`url(#${p}_ring)`} stroke="#64748B" strokeWidth="0.6" />
            <rect x={rx + 0.9} y="9.8" width="1.2" height="7" rx="0.6" fill="#FFFFFF" opacity="0.85" />
          </g>
        ))}

        {/* Raised 3D Date Tiles Grid */}
        {[0, 1, 2].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const isGreen = (r === 0 && c === 3) || (r === 1 && c === 1);
            const tx = 14.5 + c * 7.8;
            const ty = 29.5 + r * 6.8;
            return (
              <g key={`${r}-${c}`}>
                <rect x={tx} y={ty + 0.8} width="5.6" height="4.8" rx="1.4" fill={isGreen ? '#15803D' : '#64748B'} opacity="0.45" />
                <rect x={tx} y={ty} width="5.6" height="4.8" rx="1.4" fill={isGreen ? '#22C55E' : '#94A3B8'} />
                <rect x={tx + 0.7} y={ty + 0.6} width="4.2" height="1.2" rx="0.6" fill="#FFFFFF" opacity={isGreen ? 0.55 : 0.35} />
              </g>
            );
          })
        )}
      </g>

      {/* Plush 3D Glossy Green Checkmark Sphere */}
      <g filter={`url(#${p}_badgeShadow)`}>
        <circle cx="46.5" cy="45" r="11.5" fill="#FFFFFF" />
        <circle cx="46.5" cy="45" r="9.8" fill={`url(#${p}_check)`} />
        <ellipse cx="43.2" cy="39.8" rx="4.2" ry="2.2" transform="rotate(-24 43.2 39.8)" fill="#FFFFFF" opacity="0.48" />
        <path d="M41.5 45.2l3.3 3.4 6.7-6.9" stroke="#FFFFFF" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 3. STAFF DATA — Three Sculpted 3D Claymorphic Educators with Specular Lighting
 * ============================================================================ */
export const RefStaffDataIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('stf');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${p}_skin`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFEDD5" />
          <stop offset="55%" stopColor="#FDBA74" />
          <stop offset="100%" stopColor="#EA9A5A" />
        </radialGradient>
        <linearGradient id={`${p}_suitCenter`} x1="18" y1="36" x2="46" y2="57" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="45%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${p}_suitLeft`} x1="6" y1="34" x2="26" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={`${p}_suitRight`} x1="38" y1="34" x2="58" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="45%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={`${p}_tie`} x1="32" y1="38" x2="32" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="50%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#1E3A8A" floodOpacity="0.38" />
        </filter>
      </defs>

      <ellipse cx="32" cy="57.5" rx="23" ry="3.2" fill="#172554" opacity="0.25" />

      {/* Subtle golden crest stars above lead educator */}
      <circle cx="32" cy="7.5" r="1.4" fill="#FDE047" />
      <circle cx="27" cy="9.5" r="1" fill="#FEF08A" opacity="0.85" />
      <circle cx="37" cy="9.5" r="1" fill="#FEF08A" opacity="0.85" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Left Female Educator (Depth Layer) */}
        <path d="M10.5 23.5c0-4.5 2.8-7.5 6.8-7.5s6.8 3 6.8 7.5v5.5c0 2-1.5 3-3 3h-7.6c-1.5 0-3-1-3-3v-5.5z" fill="#1E293B" />
        <circle cx="17.3" cy="25.2" r="5.5" fill={`url(#${p}_skin)`} />
        <path d="M7 46.5c0-6.5 4.3-11 10.2-11s10.2 4.5 10.2 11v2.8c0 1.5-1.2 2.7-2.7 2.7H9.7C8.2 52 7 50.8 7 49.3v-2.8z" fill={`url(#${p}_suitLeft)`} />
        <path d="M11 39.5c2.2-1.6 5.2-2.2 8-1.6" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />

        {/* Right Male Educator (Depth Layer) */}
        <circle cx="46.7" cy="23.5" r="6.5" fill="#0F172A" />
        <circle cx="46.7" cy="25.5" r="5.4" fill={`url(#${p}_skin)`} />
        <path d="M36.6 46.5c0-6.5 4.3-11 10.1-11s10.3 4.5 10.3 11v2.8c0 1.5-1.2 2.7-2.7 2.7H39.3c-1.5 0-2.7-1.2-2.7-2.7v-2.8z" fill={`url(#${p}_suitRight)`} />
        <path d="M42.5 36.2L46.7 41l4.2-4.8" fill="#FFFFFF" opacity="0.9" />

        {/* Center Foreground Lead Educator */}
        <circle cx="32" cy="20.5" r="8.6" fill="#0F172A" />
        <path d="M25.5 16.5c2.5-2.6 7-3.2 11-1.2" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        <circle cx="32" cy="23.4" r="7.3" fill={`url(#${p}_skin)`} />
        {/* Specular brow glow */}
        <ellipse cx="29.6" cy="20.4" rx="2.4" ry="1.3" transform="rotate(-18 29.6 20.4)" fill="#FFF7ED" opacity="0.6" />

        {/* Center 3D Suit Shoulders */}
        <path d="M17.5 50.5c0-8.4 6.2-14.2 14.5-14.2s14.5 5.8 14.5 14.2v3c0 1.9-1.5 3.5-3.5 3.5H21c-2 0-3.5-1.6-3.5-3.5v-3z" fill={`url(#${p}_suitCenter)`} />
        {/* Suit sheen */}
        <path d="M21 43c2.5-3.2 5.6-4.8 9-5" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
        {/* Crisp White Shirt Collar */}
        <polygon points="26.5,36.4 37.5,36.4 32,45.2" fill="#FFFFFF" />
        <polygon points="26.5,36.4 30.2,43 24.5,41.5" fill="#DBEAFE" />
        <polygon points="37.5,36.4 33.8,43 39.5,41.5" fill="#DBEAFE" />
        {/* 3D Red Tie */}
        <polygon points="30.2,39.4 33.8,39.4 34.8,52.8 32,55.8 29.2,52.8" fill={`url(#${p}_tie)`} />
        <circle cx="32" cy="39.5" r="2.1" fill="#DC2626" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 4. GALLERY — 3D Beveled Wood Landscape Frame + Plump 3D Purple DSLR Camera
 * ============================================================================ */
export const RefGalleryIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('gal');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_wood`} x1="8" y1="13" x2="48" y2="47" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="45%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${p}_sky`} x1="12" y1="17" x2="44" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#E0F2FE" />
        </linearGradient>
        <linearGradient id={`${p}_cam`} x1="30" y1="33" x2="58" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="45%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
        <radialGradient id={`${p}_lens`} cx="35%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="40%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
        <linearGradient id={`${p}_chrome`} x1="36" y1="38" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#7C2D12" floodOpacity="0.35" />
        </filter>
        <filter id={`${p}_camShadow`} x="-20%" y="-20%" width="145%" height="145%">
          <feDropShadow dx="-1" dy="2.5" stdDeviation="2" floodColor="#2E1065" floodOpacity="0.42" />
        </filter>
      </defs>

      <ellipse cx="32" cy="57.5" rx="21" ry="3" fill="#7C2D12" opacity="0.22" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Hanging Cord & Brass Pin */}
        <path d="M19.5 15l9-7.5 9 7.5" stroke="#92400E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="28.5" cy="7.5" r="2.6" fill="#FDE047" stroke="#B45309" strokeWidth="1" />

        {/* 3D Wood Frame Extrusion */}
        <rect x="7.5" y="15.5" width="41" height="33" rx="5.5" fill="#78350F" />
        <rect x="7.5" y="13.5" width="41" height="32.5" rx="5.5" fill={`url(#${p}_wood)`} stroke="#FEF3C7" strokeWidth="1" />
        {/* Inner Recessed Canvas */}
        <rect x="11.5" y="17.5" width="33" height="24.5" rx="2.5" fill={`url(#${p}_sky)`} />
        {/* Glowing 3D Sun */}
        <circle cx="36.5" cy="23.5" r="4" fill="#FDE047" />
        <circle cx="35.3" cy="22.3" r="1.4" fill="#FEF9C3" />
        {/* Layered Emerald Peaks */}
        <path d="M11.5 42l9.5-13 7.5 9 6-6.5 10 10.5H11.5z" fill="#10B981" />
        <path d="M23.5 42l9-10 12 10H23.5z" fill="#047857" />
        {/* Glass reflection streak across painting */}
        <path d="M13 19l11 0-11 12z" fill="#FFFFFF" opacity="0.24" />
      </g>

      {/* Plump 3D Glossy Purple Camera Overlapping Bottom-Right */}
      <g filter={`url(#${p}_camShadow)`}>
        {/* Shutter Button & Viewfinder Prism */}
        <rect x="33.5" y="33.2" width="4.2" height="2.6" rx="1.2" fill="#E2E8F0" />
        <path d="M37.5 35.5l2.6-4.2h9l2.6 4.2h-14.2z" fill="#6D28D9" stroke="#C4B5FD" strokeWidth="0.7" />
        {/* Camera 3D Extruded Body */}
        <rect x="30.5" y="37" width="27.5" height="19.5" rx="5.5" fill="#2E1065" />
        <rect x="30.5" y="35" width="27.5" height="19.5" rx="5.5" fill={`url(#${p}_cam)`} stroke="#DDD6FE" strokeWidth="0.8" />
        {/* Top Body Gloss */}
        <path d="M35 36.8h18.5" stroke="#EDE9FE" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
        {/* Flash LED */}
        <circle cx="53.5" cy="39.5" r="1.8" fill="#FEF08A" />
        {/* Multi-Ring 3D Chrome & Sapphire Glass Lens */}
        <circle cx="44.2" cy="45" r="7.4" fill="#1E1B4B" opacity="0.55" transform="translate(0 1)" />
        <circle cx="44.2" cy="44.8" r="7.2" fill={`url(#${p}_chrome)`} />
        <circle cx="44.2" cy="44.8" r="5.3" fill={`url(#${p}_lens)`} />
        <circle cx="42.4" cy="42.8" r="1.8" fill="#BAE6FD" opacity="0.9" />
        <circle cx="46.2" cy="46.8" r="0.9" fill="#FFFFFF" opacity="0.8" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 5. VIDEOS — 3D Glossy Violet Cinema Camera + Metallic Reels + Film Strip + Play Button
 * ============================================================================ */
export const RefVideosIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('vid');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_body`} x1="8" y1="25" x2="46" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="45%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <linearGradient id={`${p}_reel`} x1="12" y1="12" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="50%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id={`${p}_cone`} x1="42" y1="28" x2="58" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="55%" stopColor="#3730A3" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#0C4A6E" floodOpacity="0.36" />
        </filter>
      </defs>

      <ellipse cx="32" cy="57" rx="22" ry="3.2" fill="#0C4A6E" opacity="0.24" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Fluttering 3D Celluloid Film Strip behind right reel */}
        <g transform="rotate(-15 39 17)">
          <rect x="26" y="9.5" width="26" height="15" rx="2.5" fill="#1E293B" stroke="#94A3B8" strokeWidth="0.9" />
          <rect x="29" y="12.5" width="4.5" height="9" rx="1" fill="#BAE6FD" />
          <rect x="36.5" y="12.5" width="4.5" height="9" rx="1" fill="#7DD3FC" />
          <rect x="44" y="12.5" width="4.5" height="9" rx="1" fill="#E0F2FE" />
        </g>

        {/* Twin 3D Metallic Top Film Reels */}
        <g>
          <circle cx="19" cy="21" r="8.6" fill={`url(#${p}_reel)`} stroke="#E2E8F0" strokeWidth="1.5" />
          <circle cx="19" cy="21" r="2.8" fill="#F8FAFC" />
          <circle cx="15" cy="18.2" r="1.4" fill="#CBD5E1" opacity="0.7" />
          <circle cx="23" cy="18.2" r="1.4" fill="#CBD5E1" opacity="0.7" />
          <circle cx="19" cy="25.2" r="1.4" fill="#CBD5E1" opacity="0.7" />
        </g>
        <g>
          <circle cx="34.5" cy="21.5" r="7.8" fill={`url(#${p}_reel)`} stroke="#E2E8F0" strokeWidth="1.5" />
          <circle cx="34.5" cy="21.5" r="2.5" fill="#F8FAFC" />
          <circle cx="31.2" cy="19" r="1.3" fill="#CBD5E1" opacity="0.7" />
          <circle cx="37.8" cy="19" r="1.3" fill="#CBD5E1" opacity="0.7" />
        </g>

        {/* 3D Tapered Camera Lens Cone */}
        <polygon points="43,34.5 57.5,27 57.5,53 43,45.5" fill={`url(#${p}_cone)`} />
        <ellipse cx="57" cy="40" rx="2.8" ry="13" fill="#818CF8" stroke="#E0E7FF" strokeWidth="1" />
        <ellipse cx="56.4" cy="36.5" rx="1.1" ry="4.2" fill="#FFFFFF" opacity="0.55" />

        {/* Chunky 3D Extruded Violet Camera Body */}
        <rect x="7.5" y="29" width="38" height="26.5" rx="6.5" fill="#3B0764" />
        <rect x="7.5" y="26.5" width="38" height="26.5" rx="6.5" fill={`url(#${p}_body)`} stroke="#DDD6FE" strokeWidth="0.9" />
        {/* Top edge specular gloss */}
        <path d="M13 28.5h27" stroke="#EDE9FE" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />

        {/* Recessed Screen + Glossy White Play Triangle */}
        <rect x="13" y="32" width="27" height="16.5" rx="3.5" fill="#2E1065" opacity="0.68" stroke="#A78BFA" strokeWidth="0.7" />
        <polygon points="22.8,35.2 34.5,40.2 22.8,45.4" fill="#FFFFFF" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 6. BOOKS & GUIDES — 3D Isometric Glossy Stacked Hardcover Textbooks (Red, Green, Purple)
 * ============================================================================ */
export const RefBooksGuidesIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('bk');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_redTop`} x1="12" y1="9" x2="54" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={`${p}_grnTop`} x1="10" y1="22" x2="54" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="45%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>
        <linearGradient id={`${p}_purTop`} x1="9" y1="34" x2="53" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D8B4FE" />
          <stop offset="45%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#581C87" />
        </linearGradient>
        <linearGradient id={`${p}_pages`} x1="30" y1="20" x2="55" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#7F1D1D" floodOpacity="0.36" />
        </filter>
      </defs>

      <ellipse cx="32" cy="58.5" rx="22" ry="3.2" fill="#450A0A" opacity="0.25" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Bottom 3D Purple Hardcover Book with Gold Ribs */}
        <path d="M9 42.5l24.5-8.5 21 8.5-24.5 10.5-21-10.5z" fill={`url(#${p}_purTop)`} />
        <path d="M9 42.5v9.5l21 10.5V53L9 42.5z" fill="#581C87" />
        <path d="M30 53v9.5l24.5-10.5v-9.5L30 53z" fill={`url(#${p}_pages)`} />
        <path d="M31 56l22.5-9.5" stroke="#CBD5E1" strokeWidth="1" />
        <path d="M30 60l24.5-10.5" stroke="#6B21A8" strokeWidth="2.6" strokeLinecap="round" />
        {/* Gold Spine Accent Ribs */}
        <path d="M14.5 47.2v6M21.5 50.8v6" stroke="#FACC15" strokeWidth="2.1" strokeLinecap="round" />

        {/* Middle 3D Emerald Green Hardcover Book */}
        <path d="M10.5 30l24.5-8.5 21 8.5-24.5 10.5L10.5 30z" fill={`url(#${p}_grnTop)`} />
        <path d="M10.5 30v9.5l21 10.5v-9.5L10.5 30z" fill="#15803D" />
        <path d="M31.5 40.5V50L56 39.5V30L31.5 40.5z" fill={`url(#${p}_pages)`} />
        <path d="M32.5 43.5L55 34" stroke="#CBD5E1" strokeWidth="1" />
        <path d="M31.5 47.5L56 37" stroke="#16A34A" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M16 34.8v5.5" stroke="#86EFAC" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />

        {/* Top 3D Coral-Red Hardcover Book */}
        <path d="M11.5 17.5L36 9l21 8.5L32.5 28 11.5 17.5z" fill={`url(#${p}_redTop)`} stroke="#FEE2E2" strokeWidth="0.6" />
        <path d="M11.5 17.5V27l21 10.5V28l-21-10.5z" fill="#B91C1C" />
        <path d="M32.5 28v9.5L57 27v-9.5L32.5 28z" fill="#FFFFFF" />
        <path d="M33.5 31L56 21.5" stroke="#CBD5E1" strokeWidth="1" />
        <path d="M32.5 35L57 24.5" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" />
        {/* Glossy Cover Sheen */}
        <path d="M19 16.8l16.5-5.6" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 7. GUIDES — 3D Isometric Royal-Blue Guidebook + Emerald Ribbon + Floating 3D Compass Needle
 * ============================================================================ */
export const RefGuidesCompassIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('gd');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_cover`} x1="9" y1="24" x2="55" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="42%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${p}_redL`} x1="25" y1="6" x2="33" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F87171" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>
        <linearGradient id={`${p}_redR`} x1="33" y1="6" x2="42" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="100%" stopColor="#EF4444" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#0369A1" floodOpacity="0.36" />
        </filter>
        <filter id={`${p}_needleShadow`} x="-25%" y="-15%" width="150%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2" floodColor="#1E3A8A" floodOpacity="0.35" />
        </filter>
      </defs>

      <ellipse cx="32" cy="58.5" rx="22" ry="3.2" fill="#0C4A6E" opacity="0.22" />

      <g filter={`url(#${p}_shadow)`}>
        {/* 3D Blue Hardcover Guidebook */}
        <path d="M8.5 36.5L34 25l22 12.5-25.5 13-22-14z" fill={`url(#${p}_cover)`} stroke="#DBEAFE" strokeWidth="0.7" />
        <path d="M8.5 36.5v10.5l22 13.5V50.5l-22-14z" fill="#1E40AF" />
        <path d="M30.5 50.5v10l25.5-12.5V37.5L30.5 50.5z" fill="#F8FAFC" />
        <path d="M31.5 54l23.5-11.5" stroke="#CBD5E1" strokeWidth="1" />
        <path d="M30.5 57.8L56 45.3" stroke="#1E3A8A" strokeWidth="2.5" strokeLinecap="round" />

        {/* Glossy Emerald Bookmark Ribbon */}
        <path d="M21 47.2v12.5l3.3-2.6 3.3 2.6v-8.8L21 47.2z" fill="#10B981" stroke="#A7F3D0" strokeWidth="0.6" />

        {/* Soft Cast Shadow of Floating Compass on Book Cover */}
        <ellipse cx="33" cy="39.5" rx="8.5" ry="2.8" fill="#1E3A8A" opacity="0.35" />
      </g>

      {/* Floating 3D Faceted Diamond Compass Needle */}
      <g filter={`url(#${p}_needleShadow)`}>
        <polygon points="33,5 24,23.5 33,23.5" fill={`url(#${p}_redL)`} />
        <polygon points="33,5 42,23.5 33,23.5" fill={`url(#${p}_redR)`} />
        <polygon points="33,42 24,23.5 33,23.5" fill="#CBD5E1" />
        <polygon points="33,42 42,23.5 33,23.5" fill="#FFFFFF" />
        <circle cx="33" cy="23.5" r="2.8" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.8" />
        <circle cx="32.2" cy="22.7" r="0.9" fill="#FFFFFF" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 8. OTHER — Premium 3D Artist's Color Palette Icon (Prompt 07 Reference Image)
 * ============================================================================ */
export const OTHER_3D_COLOR_PALETTE_ICON_SRC =
  '/assets/aistudio/color-palette-3d-icon-png-download-8529892_e23db9c8.png';

export const RefOthersColorPaletteIcon: React.FC<ReferenceIconProps> = ({
  size = 56,
  className = '',
}) => (
  <img
    src={OTHER_3D_COLOR_PALETTE_ICON_SRC}
    alt=""
    aria-hidden="true"
    width={size}
    height={size}
    draggable={false}
    data-testid="other-3d-color-palette-icon"
    className={`object-contain select-none pointer-events-none drop-shadow-[0_4px_6px_rgba(15,23,42,0.32)] ${className}`}
    style={{ width: size, height: size }}
  />
);

export const RefOthersPuzzleIcon: React.FC<ReferenceIconProps> = RefOthersColorPaletteIcon;

/* ============================================================================
 * 9. AI TEACHING SUITE — Glowing 3D Sculpted Brain + Lightbulb + CPU + AI Badge + Magic Wand
 * ============================================================================ */
export const RefAiTeachingIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ai');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${p}_brain`} cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FDF4FF" />
          <stop offset="42%" stopColor="#E879F9" />
          <stop offset="80%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#581C87" />
        </radialGradient>
        <radialGradient id={`${p}_bulb`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEFCE8" />
          <stop offset="55%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="124%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#2E1065" floodOpacity="0.4" />
        </filter>
      </defs>

      {/* Soft magical halo behind brain */}
      <circle cx="32" cy="32" r="19" fill="#F0ABFC" opacity="0.22" />

      <g filter={`url(#${p}_shadow)`}>
        {/* 3D Sculpted Left & Right Brain Hemispheres */}
        <path
          d="M31.2 17.5c-5-2.3-11 0-12 5-3.6 1.3-5.2 5.2-4 9-1.6 3.5 0 8 3.9 9.5 1.1 4.2 5.8 6.8 10.4 5.4.8.3 1.3.4 1.7.4V17.5z"
          fill={`url(#${p}_brain)`}
          stroke="#FAE8FF"
          strokeWidth="0.7"
        />
        <path
          d="M32.8 17.5c5-2.3 11 0 12 5 3.6 1.3 5.2 5.2 4 9 1.6 3.5 0 8-3.9 9.5-1.1 4.2-5.8 6.8-10.4 5.4-.8.3-1.3.4-1.7.4V17.5z"
          fill={`url(#${p}_brain)`}
          stroke="#FAE8FF"
          strokeWidth="0.7"
        />
        {/* Specular Brain Folds */}
        <path
          d="M23.5 24.5c2.2 0 3.8 1.5 3.8 3.5M20.5 33.5c2.8-.6 4.8 1.1 5.4 3.4M23 41c1.8.8 3.5.4 4.8-.8M40.5 24.5c-2.2 0-3.8 1.5-3.8 3.5M43.5 33.5c-2.8-.6-4.8 1.1-5.4 3.4M41 41c-1.8.8-3.5.4-4.8-.8"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.82"
        />

        {/* Top-Left 3D Glowing Lightbulb */}
        <circle cx="12.5" cy="14" r="5" fill={`url(#${p}_bulb)`} />
        <ellipse cx="11" cy="12" rx="1.6" ry="1" fill="#FFFFFF" opacity="0.8" />
        <rect x="10.4" y="18.8" width="4.2" height="2.8" rx="1" fill="#94A3B8" />

        {/* Top-Right 3D CPU Microchip with Gold Pins */}
        <rect x="46" y="8.5" width="11" height="11" rx="2.2" fill="#334155" stroke="#FACC15" strokeWidth="1.3" />
        <rect x="49.2" y="11.7" width="4.6" height="4.6" rx="1" fill="#FDE047" />
        <path d="M48.5 6.5v2M51.5 6.5v2M54.5 6.5v2M48.5 19.5v2M51.5 19.5v2M54.5 19.5v2" stroke="#FDE047" strokeWidth="1.1" strokeLinecap="round" />

        {/* Bottom-Left 3D Gold-Trimmed AI Badge */}
        <rect x="5.5" y="42" width="14.5" height="11" rx="2.8" fill="#1E1B4B" stroke="#FACC15" strokeWidth="1.3" />
        <text x="12.75" y="50" textAnchor="middle" fill="#FEF08A" fontSize="7" fontWeight="900" fontFamily="sans-serif">
          AI
        </text>

        {/* Bottom-Right 3D Magic Wand with Sparkle Burst */}
        <path d="M39 38.5l16.5 16.5" stroke="#1E1B4B" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M39 38.5l16.5 16.5" stroke="#6366F1" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <path d="M38.5 38l4.5 4.5" stroke="#FDE047" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M34.5 30.5l1.3 3 3 1.3-3 1.3-1.3 3-1.3-3-3-1.3 3-1.3 1.3-3z" fill="#FEF08A" />
        <circle cx="45" cy="33" r="1.4" fill="#FDE047" />
        <circle cx="29" cy="49.5" r="1.5" fill="#FDE047" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 10. SSR (SELF REPORTING) — 3D Metallic Clipboard + Green Checklist + Plush Coral-Red 3D Check
 * ============================================================================ */
export const RefSsrClipboardIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ssr');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_board`} x1="11" y1="10" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="45%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`${p}_clip`} x1="20" y1="7" x2="38" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="45%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <radialGradient id={`${p}_redBadge`} cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="45%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#B91C1C" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#134E4A" floodOpacity="0.36" />
        </filter>
        <filter id={`${p}_badgeShadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#7F1D1D" floodOpacity="0.4" />
        </filter>
      </defs>

      <ellipse cx="30" cy="57.5" rx="19" ry="3.2" fill="#0F766E" opacity="0.24" />

      <g filter={`url(#${p}_shadow)`}>
        {/* 3D Extruded Clipboard Board */}
        <rect x="11.5" y="13.5" width="35" height="44" rx="6.5" fill="#1E293B" />
        <rect x="11.5" y="11" width="35" height="44" rx="6.5" fill={`url(#${p}_board)`} stroke="#E2E8F0" strokeWidth="0.9" />
        {/* Crisp White Checklist Page */}
        <rect x="15.5" y="16.5" width="27" height="34.5" rx="3.5" fill="#FFFFFF" />
        {/* Sculpted Metallic Top Clip */}
        <rect x="21" y="7.5" width="16" height="8.5" rx="3.2" fill={`url(#${p}_clip)`} stroke="#E2E8F0" strokeWidth="1" />
        <circle cx="29" cy="11.2" r="1.5" fill="#475569" />

        {/* 3 Green Checkmarks + Embossed Rows */}
        {[23.5, 32.5, 41.5].map((y) => (
          <g key={y}>
            <path d={`M18.8 ${y}l2 2.2 3.8-4.2`} stroke="#22C55E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="27" y={y - 1.6} width="12.5" height="3" rx="1.5" fill="#94A3B8" />
          </g>
        ))}
      </g>

      {/* Plush 3D Glossy Coral-Red Checkmark Sphere */}
      <g filter={`url(#${p}_badgeShadow)`}>
        <circle cx="46.5" cy="45" r="10.8" fill="#FFFFFF" />
        <circle cx="46.5" cy="45" r="9.2" fill={`url(#${p}_redBadge)`} />
        <ellipse cx="43.5" cy="40.2" rx="3.8" ry="2" transform="rotate(-24 43.5 40.2)" fill="#FFFFFF" opacity="0.45" />
        <path d="M42 45.2l3 3.1 6-6.2" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 11. CLASS / STUDENT DATA — 3D Graduation Cap + Glossy Student Profile Card
 * ============================================================================ */
export const RefStudentDataIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('cls');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_card`} x1="10" y1="22" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D1FAE5" />
        </linearGradient>
        <linearGradient id={`${p}_cap`} x1="14" y1="7" x2="50" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="55%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <radialGradient id={`${p}_skin`} cx="38%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFEDD5" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#064E3B" floodOpacity="0.35" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="10" y="24" width="44" height="32" rx="7" fill="#047857" />
        <rect x="10" y="21.5" width="44" height="32" rx="7" fill={`url(#${p}_card)`} stroke="#FFFFFF" strokeWidth="1" />
        {/* Student Avatar */}
        <circle cx="22.5" cy="34.5" r="5.5" fill={`url(#${p}_skin)`} />
        <path d="M14.5 47.5c0-4.2 3.5-7 8-7s8 2.8 8 7v1.5h-16v-1.5z" fill="#10B981" />
        {/* Profile Lines */}
        <rect x="33" y="31" width="15" height="3" rx="1.5" fill="#0F766E" />
        <rect x="33" y="37" width="12" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="33" y="42.5" width="14" height="2.6" rx="1.3" fill="#94A3B8" />
        {/* Floating 3D Graduation Cap */}
        <polygon points="32,6 54,15 32,24 10,15" fill={`url(#${p}_cap)`} stroke="#94A3B8" strokeWidth="0.8" />
        <path d="M21 19.5v6.5c0 2.5 5 4.2 11 4.2s11-1.7 11-4.2v-6.5" fill="#1E293B" />
        <path d="M49 17v9" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="49" cy="27" r="2.3" fill="#FDE047" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 12. PTC FUND — 3D Glossy Finance Wallet + Gleaming Stacked Gold Coins
 * ============================================================================ */
export const RefPtcFundIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ptc');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_wallet`} x1="8" y1="20" x2="50" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="45%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${p}_gold`} x1="34" y1="10" x2="56" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#1E3A8A" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        {/* Crisp Green Banknote peeking out of wallet */}
        <rect x="14" y="13" width="28" height="15" rx="3" fill="#22C55E" transform="rotate(-8 28 20)" stroke="#BBF7D0" strokeWidth="1" />
        {/* 3D Wallet Extrusion */}
        <rect x="8" y="23" width="42" height="32" rx="7.5" fill="#172554" />
        <rect x="8" y="20.5" width="42" height="32" rx="7.5" fill={`url(#${p}_wallet)`} stroke="#BFDBFE" strokeWidth="0.9" />
        <path d="M14 23h28" stroke="#DBEAFE" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        {/* Wallet Clasp */}
        <rect x="35" y="31.5" width="16.5" height="10.5" rx="4" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1" />
        <circle cx="40.5" cy="36.8" r="2.4" fill="#FDE047" />
        {/* 3D Gold Coin Stack */}
        <ellipse cx="48" cy="49" rx="9" ry="4" fill="#B45309" />
        <ellipse cx="48" cy="46.5" rx="9" ry="4" fill={`url(#${p}_gold)`} />
        <ellipse cx="48" cy="42.5" rx="9" ry="4" fill="#B45309" />
        <ellipse cx="48" cy="40" rx="9" ry="4" fill={`url(#${p}_gold)`} stroke="#FEF9C3" strokeWidth="0.7" />
        <text x="48" y="42" textAnchor="middle" fill="#78350F" fontSize="6" fontWeight="900" fontFamily="sans-serif">
          Rs
        </text>
      </g>
    </svg>
  );
};

/* ============================================================================
 * 13. CERTIFICATES — 3D Glossy Diploma Parchment + Crimson & Gold Wax Seal
 * ============================================================================ */
export const RefCertificateIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('crt');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_paper`} x1="8" y1="12" x2="54" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <radialGradient id={`${p}_seal`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#4C1D95" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="8" y="15" width="46" height="35" rx="6" fill="#B45309" />
        <rect x="8" y="12.5" width="46" height="35" rx="6" fill={`url(#${p}_paper)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <rect x="12" y="16.5" width="38" height="27" rx="3" stroke="#D97706" strokeWidth="1.2" strokeDasharray="3 2" />
        <rect x="16" y="22" width="24" height="3" rx="1.5" fill="#92400E" />
        <rect x="16" y="28" width="18" height="2.6" rx="1.3" fill="#B45309" opacity="0.7" />
        <rect x="16" y="33.5" width="14" height="2.4" rx="1.2" fill="#D97706" opacity="0.6" />
        {/* Fluttering Red Ribbons */}
        <polygon points="41,40 46,40 44,58 41,54 38,58" fill="#DC2626" />
        <polygon points="46,40 51,40 53,58 49,54 46,58" fill="#EF4444" />
        {/* 3D Gold Wax Seal */}
        <circle cx="46" cy="40" r="9.2" fill={`url(#${p}_seal)`} stroke="#FEF9C3" strokeWidth="1.4" />
        <circle cx="46" cy="40" r="5.8" fill="#DC2626" />
        <path d="M46 36.2l1.2 2.4 2.6.4-1.9 1.8.4 2.6L46 42.1l-2.3 1.3.4-2.6-1.9-1.8 2.6-.4L46 36.2z" fill="#FEF08A" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 14. RESULTS / REPORT CARDS — 3D Glossy A+ Result Sheet + Golden Star Medal
 * ============================================================================ */
export const RefResultsIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('res');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_sheet`} x1="12" y1="8" x2="46" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <radialGradient id={`${p}_medal`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#78350F" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="11" y="12" width="35" height="45" rx="6" fill="#94A3B8" />
        <rect x="11" y="9.5" width="35" height="45" rx="6" fill={`url(#${p}_sheet)`} stroke="#FFFFFF" strokeWidth="1" />
        <rect x="15.5" y="14.5" width="26" height="8" rx="2.5" fill="#F59E0B" />
        <rect x="17.5" y="16" width="22" height="2.4" rx="1.2" fill="#FEF3C7" opacity="0.65" />
        <rect x="20" y="19.6" width="13" height="1.6" rx="0.8" fill="#FFFFFF" opacity="0.85" />
        {/* 3D Bar Chart */}
        <rect x="16.5" y="38" width="5" height="11" rx="1.5" fill="#3B82F6" />
        <rect x="24" y="32" width="5" height="17" rx="1.5" fill="#10B981" />
        <rect x="31.5" y="27" width="5" height="22" rx="1.5" fill="#F59E0B" />
        {/* 3D Gold Award Badge */}
        <circle cx="47" cy="43" r="10.5" fill="#FFFFFF" />
        <circle cx="47" cy="43" r="9" fill={`url(#${p}_medal)`} />
        <path d="M47 37.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L47 45.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L47 37.5z" fill="#FFFFFF" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 14B. REPORT CARD — New 3D Glossy Emerald Folio, A+ Report Sheet & Gold Seal
 * ============================================================================ */
export const RefReportCardIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('rpc');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_cover`} x1="6" y1="10" x2="48" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#065F46" />
        </linearGradient>
        <linearGradient id={`${p}_paper`} x1="14" y1="6" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>
        <linearGradient id={`${p}_header`} x1="16" y1="12" x2="44" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient id={`${p}_ribbon`} x1="40" y1="44" x2="54" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
        <radialGradient id={`${p}_seal`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="42%" stopColor="#FACC15" />
          <stop offset="85%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#92400E" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#064E3B" floodOpacity="0.34" />
        </filter>
        <filter id={`${p}_seal_shadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.8" floodColor="#78350F" floodOpacity="0.4" />
        </filter>
      </defs>

      <g filter={`url(#${p}_shadow)`}>
        {/* Back 3D tilted emerald hardcover folder */}
        <g transform="rotate(-7 28 34)">
          <rect x="8" y="10" width="36" height="45" rx="6.5" fill="#064E3B" />
          <rect x="8" y="8" width="36" height="45" rx="6.5" fill={`url(#${p}_cover)`} stroke="#6EE7B7" strokeWidth="1" />
          {/* Spine accent */}
          <rect x="11.5" y="11" width="3" height="39" rx="1.5" fill="#A7F3D0" fillOpacity="0.45" />
        </g>

        {/* Front 3D report card sheet */}
        <rect x="16" y="10" width="34" height="44" rx="6" fill="#94A3B8" />
        <rect x="16" y="7.5" width="34" height="44" rx="6" fill={`url(#${p}_paper)`} stroke="#FFFFFF" strokeWidth="1.2" />

        {/* Glossy header ribbon */}
        <rect x="20" y="12" width="26" height="9.5" rx="3" fill={`url(#${p}_header)`} />
        <rect x="20" y="12" width="26" height="4.2" rx="2.1" fill="#FFFFFF" fillOpacity="0.22" />
        <text
          x="33"
          y="19.1"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="7.4"
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.4"
        >
          A+
        </text>

        {/* Grade rows with colorful 3D pill progress bars */}
        <circle cx="22.5" cy="27.5" r="1.8" fill="#10B981" />
        <rect x="26.5" y="25.8" width="18" height="3.4" rx="1.7" fill="#E2E8F0" />
        <rect x="26.5" y="25.8" width="15" height="3.4" rx="1.7" fill="#10B981" />

        <circle cx="22.5" cy="34.2" r="1.8" fill="#3B82F6" />
        <rect x="26.5" y="32.5" width="18" height="3.4" rx="1.7" fill="#E2E8F0" />
        <rect x="26.5" y="32.5" width="12.5" height="3.4" rx="1.7" fill="#3B82F6" />

        <circle cx="22.5" cy="40.9" r="1.8" fill="#F59E0B" />
        <rect x="26.5" y="39.2" width="18" height="3.4" rx="1.7" fill="#E2E8F0" />
        <rect x="26.5" y="39.2" width="10.5" height="3.4" rx="1.7" fill="#F59E0B" />

        {/* Subtle signature line */}
        <rect x="20.5" y="45.8" width="13.5" height="2" rx="1" fill="#94A3B8" />
        <rect x="20.5" y="45.8" width="7" height="2" rx="1" fill="#64748B" />
      </g>

      {/* Raised 3D golden rosette seal & swallowtail ribbons */}
      <g filter={`url(#${p}_seal_shadow)`}>
        <path d="M43.5 46L41 59l4.2-2.6L48 59.5l.6-12.5z" fill={`url(#${p}_ribbon)`} />
        <path d="M49.5 46L51.5 59.2l4-2.8 3.2 2.4-2.6-12.8z" fill="#E11D48" />
        <circle cx="48" cy="42.5" r="10.2" fill="#FFFFFF" />
        <circle cx="48" cy="42.5" r="8.6" fill={`url(#${p}_seal)`} stroke="#FEF08A" strokeWidth="0.9" />
        <path
          d="M48 36.8l1.65 3.35 3.7.54-2.67 2.6.63 3.68L48 45.22l-3.31 1.75.63-3.68-2.67-2.6 3.7-.54L48 36.8z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 15. EXAMINATIONS (1st & 2nd Semester) — 3D Exam Paper + Teal Glossy Pen
 * ============================================================================ */
export const RefExamPaperIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('exm');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_paper`} x1="10" y1="8" x2="46" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CCFBF1" />
        </linearGradient>
        <linearGradient id={`${p}_pen`} x1="40" y1="16" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="50%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#115E59" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#134E4A" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="11" y="12" width="35" height="45" rx="6" fill="#0F766E" />
        <rect x="11" y="9.5" width="35" height="45" rx="6" fill={`url(#${p}_paper)`} stroke="#FFFFFF" strokeWidth="1" />
        <rect x="16" y="15" width="18" height="6.5" rx="2.2" fill="#0D9488" />
        <rect x="18" y="16.5" width="14" height="1.8" rx="0.9" fill="#CCFBF1" opacity="0.72" />
        <rect x="18" y="19.1" width="9" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.82" />
        <rect x="16" y="26" width="24" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="16" y="32" width="20" height="2.6" rx="1.3" fill="#94A3B8" />
        <rect x="16" y="38" width="22" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="16" y="44" width="14" height="2.6" rx="1.3" fill="#94A3B8" />
        {/* 3D Teal Pen */}
        <g transform="rotate(28 47 34)">
          <rect x="43" y="15" width="8.5" height="27" rx="3" fill={`url(#${p}_pen)`} />
          <rect x="44.8" y="17.5" width="1.8" height="20" rx="0.9" fill="#CCFBF1" opacity="0.65" />
          <polygon points="43,42 51.5,42 47.25,51" fill="#FDE68A" />
          <polygon points="45.8,48 48.7,48 47.25,51" fill="#0F172A" />
        </g>
      </g>
    </svg>
  );
};

/* ============================================================================
 * 15B. 2ND SEMESTER EXAM — 3D Emerald Final Exam Booklet + Royal Blue Pen + Gold Seal
 * ============================================================================ */
export const RefExamPaper2Icon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('exm2');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_paper`} x1="10" y1="8" x2="46" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#D1FAE5" />
        </linearGradient>
        <linearGradient id={`${p}_pen`} x1="38" y1="14" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <radialGradient id={`${p}_seal`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#064E3B" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        {/* Back booklet sheet for 3D stack depth */}
        <rect x="8.5" y="13.5" width="35" height="44" rx="6" fill="#047857" />
        <rect x="11" y="10" width="35" height="44" rx="6" fill={`url(#${p}_paper)`} stroke="#FFFFFF" strokeWidth="1" />
        {/* 2ND Term Emerald Header Badge (clean icon, zero text) */}
        <rect x="15.5" y="15" width="22" height="7" rx="2.4" fill="#059669" />
        <rect x="17.8" y="16.6" width="17.4" height="1.8" rx="0.9" fill="#D1FAE5" opacity="0.72" />
        <rect x="17.8" y="19.3" width="11.5" height="1.4" rx="0.7" fill="#FFFFFF" opacity="0.82" />
        <rect x="16" y="26.5" width="23" height="2.6" rx="1.3" fill="#047857" opacity="0.7" />
        <rect x="16" y="32" width="19" height="2.6" rx="1.3" fill="#64748B" />
        <rect x="16" y="37.5" width="21" height="2.6" rx="1.3" fill="#94A3B8" />
        {/* Gold Final Term Star Seal */}
        <circle cx="21" cy="46" r="5.5" fill={`url(#${p}_seal)`} stroke="#FFFFFF" strokeWidth="1" />
        <path d="M21 42.8l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3.9-1.9z" fill="#FFFFFF" />
        {/* Sculpted 3D Royal Blue Pen */}
        <g transform="rotate(26 48 34)">
          <rect x="44" y="14" width="8.5" height="27" rx="3" fill={`url(#${p}_pen)`} />
          <rect x="45.8" y="16.5" width="1.8" height="20" rx="0.9" fill="#DBEAFE" opacity="0.7" />
          <polygon points="44,41 52.5,41 48.25,50" fill="#FDE68A" />
          <polygon points="46.8,47 49.7,47 48.25,50" fill="#0F172A" />
        </g>
      </g>
    </svg>
  );
};

/* ============================================================================
 * 16. TIMETABLE — 3D Schedule Grid + Floating 3D Glossy Wall Clock
 * ============================================================================ */
export const RefTimetableIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('tt');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${p}_clock`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#0C4A6E" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="9" y="14" width="38" height="40" rx="7" fill="#0369A1" />
        <rect x="9" y="11.5" width="38" height="40" rx="7" fill="#FFFFFF" />
        <path d="M9 18.5a7 7 0 0 1 7-7h24a7 7 0 0 1 7 7v4H9v-4z" fill="#0284C7" />
        {[0, 1, 2].map((r) => (
          <g key={r}>
            <rect x="14" y={27 + r * 7.5} width="10" height="4.5" rx="1.4" fill="#38BDF8" />
            <rect x="27" y={27 + r * 7.5} width="15" height="4.5" rx="1.4" fill="#CBD5E1" />
          </g>
        ))}
        {/* Floating 3D Clock */}
        <circle cx="46" cy="44" r="12" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="46" cy="44" r="9.2" fill={`url(#${p}_clock)`} />
        <path d="M46 38.5v5.5l4 2.2" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="46" cy="44" r="1.5" fill="#EF4444" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 17. LESSON PLANS — 3D Glossy Classroom Board + Idea Spark
 * ============================================================================ */
export const RefLessonPlansIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('lp');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_board`} x1="10" y1="12" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#155E75" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="8" y="15" width="48" height="35" rx="6" fill="#92400E" />
        <rect x="8" y="12.5" width="48" height="35" rx="6" fill="#D97706" stroke="#FEF3C7" strokeWidth="1" />
        <rect x="12" y="16.5" width="40" height="27" rx="3" fill={`url(#${p}_board)`} />
        <rect x="16" y="22" width="22" height="2.8" rx="1.4" fill="#FFFFFF" opacity="0.92" />
        <rect x="16" y="28" width="28" height="2.6" rx="1.3" fill="#CCFBF1" opacity="0.82" />
        <rect x="16" y="34" width="18" height="2.6" rx="1.3" fill="#CCFBF1" opacity="0.82" />
        <circle cx="46" cy="46" r="8.5" fill="#FDE047" stroke="#FFFFFF" strokeWidth="1.8" />
        <path d="M46 41.2l1.2 2.6 2.8.4-2 2 .5 2.8L46 47.7l-2.5 1.3.5-2.8-2-2 2.8-.4L46 41.2z" fill="#B45309" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 18. DAILY DIARY — 3D Glossy Spiral Homework Notebook
 * ============================================================================ */
export const RefDailyDiaryIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('dry');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_cover`} x1="14" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="45%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#4C1D95" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="14" y="12.5" width="37" height="44" rx="6" fill="#4C1D95" />
        <rect x="14" y="10" width="37" height="44" rx="6" fill={`url(#${p}_cover)`} stroke="#EDE9FE" strokeWidth="1" />
        {[17, 25, 33, 41, 49].map((ry) => (
          <rect key={ry} x="9.5" y={ry} width="8" height="3.2" rx="1.6" fill="#E2E8F0" stroke="#64748B" strokeWidth="0.6" />
        ))}
        <rect x="22" y="18" width="22" height="12" rx="3" fill="#FFFFFF" />
        <rect x="25" y="21.5" width="16" height="2.4" rx="1.2" fill="#7C3AED" />
        <rect x="25" y="25.5" width="11" height="2" rx="1" fill="#A78BFA" />
        <path d="M40 50v9l3-2.2 3 2.2v-9h-6z" fill="#FACC15" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 19. OFFICE DATA / STRUCK OFF / BOOK DEMAND / BACKUP / GENERIC 3D MODULE
 * ============================================================================ */
export const RefOfficeDataIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('off');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_case`} x1="10" y1="18" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="50%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#1E1B4B" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <path d="M23 19v-4a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4" stroke="#E0E7FF" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="8" y="21.5" width="48" height="34" rx="7" fill="#1E1B4B" />
        <rect x="8" y="19" width="48" height="34" rx="7" fill={`url(#${p}_case)`} stroke="#C7D2FE" strokeWidth="0.9" />
        <path d="M8 31h48v4H8z" fill="#312E81" opacity="0.45" />
        <rect x="27" y="29" width="10" height="8" rx="2.5" fill="#FACC15" stroke="#FEF9C3" strokeWidth="0.8" />
      </g>
    </svg>
  );
};

export const RefStruckOffIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('str');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_folder`} x1="10" y1="14" x2="54" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="50%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#881337" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <path d="M8 20a5 5 0 0 1 5-5h12l4 5h22a5 5 0 0 1 5 5v24a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V20z" fill={`url(#${p}_folder)`} stroke="#FFE4E6" strokeWidth="0.9" />
        <circle cx="46" cy="44" r="10.5" fill="#FFFFFF" />
        <circle cx="46" cy="44" r="8.6" fill="#E11D48" />
        <path d="M42.5 40.5l7 7M49.5 40.5l-7 7" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const RefBackupCloudIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('bkp');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_cloud`} x1="12" y1="14" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#0F172A" floodOpacity="0.4" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <path
          d="M20 46h26a10 10 0 0 0 1.8-19.8A13.5 13.5 0 0 0 22 22.8 10.5 10.5 0 0 0 20 46z"
          fill={`url(#${p}_cloud)`}
          stroke="#FFFFFF"
          strokeWidth="1"
        />
        <circle cx="33" cy="36" r="8.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.6" />
        <path d="M33 31.5v9M29.5 35l3.5-3.5 3.5 3.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * 19B. BOOK DEMAND & RECEIVED — 3D Supply Parcel Box + Stacked Books + Check Badge
 * ============================================================================ */
export const RefBooksDemandIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('bkd');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_box`} x1="8" y1="22" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDBA74" />
          <stop offset="48%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>
        <linearGradient id={`${p}_flap`} x1="8" y1="18" x2="54" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFEDD5" />
          <stop offset="100%" stopColor="#FB923C" />
        </linearGradient>
        <radialGradient id={`${p}_check`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </radialGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#7C2D12" floodOpacity="0.38" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        {/* Peeking Textbooks inside Supply Box */}
        <rect x="14" y="10" width="14" height="22" rx="2.5" fill="#2563EB" stroke="#BFDBFE" strokeWidth="0.8" transform="rotate(-7 21 21)" />
        <rect x="26" y="8.5" width="14" height="24" rx="2.5" fill="#16A34A" stroke="#BBF7D0" strokeWidth="0.8" />
        <rect x="37" y="11" width="13" height="21" rx="2.5" fill="#DC2626" stroke="#FECACA" strokeWidth="0.8" transform="rotate(7 43 21)" />
        {/* 3D Supply Parcel Body */}
        <rect x="9" y="26.5" width="44" height="29" rx="6" fill="#7C2D12" />
        <rect x="9" y="24" width="44" height="29" rx="6" fill={`url(#${p}_box)`} stroke="#FFEDD5" strokeWidth="0.9" />
        {/* Open Box Rim / Flap Highlight */}
        <path d="M9 28a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v4H9v-4z" fill={`url(#${p}_flap)`} />
        <rect x="23" y="34" width="16" height="4.5" rx="2" fill="#FFF7ED" opacity="0.88" />
        {/* Received Emerald 3D Checkmark Seal */}
        <circle cx="48" cy="46" r="10.5" fill="#FFFFFF" />
        <circle cx="48" cy="46" r="8.8" fill={`url(#${p}_check)`} />
        <path d="M43.8 46.2l2.8 2.9 5.5-5.7" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

export const RefDefault3DModuleIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('def');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_cube`} x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-8%" y="-8%" width="118%" height="122%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.6" floodColor="#1E293B" floodOpacity="0.36" />
        </filter>
      </defs>
      <g filter={`url(#${p}_shadow)`}>
        <rect x="11" y="13.5" width="42" height="42" rx="11" fill="#78350F" />
        <rect x="11" y="11" width="42" height="42" rx="11" fill={`url(#${p}_cube)`} stroke="#FEF9C3" strokeWidth="1.1" />
        <path d="M32 20l3.4 7 7.6 1.1-5.5 5.3 1.3 7.6L32 37.4 25.2 41l1.3-7.6-5.5-5.3 7.6-1.1L32 20z" fill="#FFFFFF" />
      </g>
    </svg>
  );
};

export const RefOtherStorageIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ostor');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_back`} x1="8" y1="12" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={`${p}_paper`} x1="14" y1="15" x2="48" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FEF3C7" />
        </linearGradient>
        <linearGradient id={`${p}_front`} x1="8" y1="20" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`${p}_badge`} x1="23" y1="31" x2="41" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#451A03" floodOpacity="0.34" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="21" ry="3.6" fill="#451A03" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <path
          d="M8 18C8 14.7 10.7 12 14 12H25.2L30.5 17H50C53.3 17 56 19.7 56 23V48C56 51.3 53.3 54 50 54H14C10.7 54 8 51.3 8 48V18Z"
          fill={`url(#${p}_back)`}
        />
        <rect x="13" y="15.5" width="38" height="24" rx="5" fill={`url(#${p}_paper)`} stroke="#FFFFFF" strokeWidth="1" />
        <rect x="18" y="20" width="19" height="3.2" rx="1.6" fill="#D97706" opacity="0.85" />
        <rect x="18" y="25.5" width="27" height="2.8" rx="1.4" fill="#F59E0B" opacity="0.65" />
        {/* 3D Extruded Bottom Rim */}
        <path
          d="M8 27C8 24.2 10.2 22 13 22H51C53.8 22 56 24.2 56 27V48.5C56 51.8 53.3 54.5 50 54.5H14C10.7 54.5 8 51.8 8 48.5V27Z"
          fill="#92400E"
        />
        {/* Main Glossy Front Folder Flap */}
        <path
          d="M8 25.5C8 22.7 10.2 20.5 13 20.5H51C53.8 20.5 56 22.7 56 25.5V46.5C56 49.8 53.3 52.5 50 52.5H14C10.7 52.5 8 49.8 8 46.5V25.5Z"
          fill={`url(#${p}_front)`}
          stroke="#FEF9C3"
          strokeWidth="1.1"
        />
        {/* Specular Highlight */}
        <path d="M12 22.5H52" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        {/* Clasp Latch */}
        <rect x="23" y="32" width="18" height="11" rx="3.5" fill="#92400E" opacity="0.35" transform="translate(0 1)" />
        <rect x="23" y="31.5" width="18" height="11" rx="3.5" fill={`url(#${p}_badge)`} stroke="#FFFFFF" strokeWidth="0.9" />
        <circle cx="32" cy="37" r="2.7" fill="#B45309" />
      </g>
    </svg>
  );
};

export const RefOtherListGridIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('olgrid');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_card`} x1="9" y1="8" x2="55" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#BFDBFE" />
        </linearGradient>
        <linearGradient id={`${p}_t1`} x1="15" y1="14" x2="30" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id={`${p}_t2`} x1="34" y1="14" x2="49" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={`${p}_bar`} x1="15" y1="31" x2="49" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1E40AF" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#172554" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.5" fill="#172554" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="9" y="11" width="46" height="43" rx="12" fill="#1E3A8A" />
        <rect x="9" y="8" width="46" height="43" rx="12" fill={`url(#${p}_card)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <path d="M16 10.2H48" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
        {/* 3D Grid Squares */}
        <rect x="15" y="15" width="15" height="13" rx="4" fill="#1E3A8A" opacity="0.3" />
        <rect x="15" y="14" width="15" height="13" rx="4" fill={`url(#${p}_t1)`} />
        <path d="M17.5 16H27.5" stroke="#BFDBFE" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <rect x="34" y="15" width="15" height="13" rx="4" fill="#0369A1" opacity="0.3" />
        <rect x="34" y="14" width="15" height="13" rx="4" fill={`url(#${p}_t2)`} />
        <path d="M36.5 16H46.5" stroke="#E0F2FE" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        {/* 3D List Rows */}
        <rect x="15" y="31" width="34" height="6.5" rx="3.25" fill={`url(#${p}_bar)`} />
        <circle cx="19.5" cy="34.2" r="2" fill="#FDE047" />
        <rect x="24" y="33.2" width="20" height="2" rx="1" fill="#DBEAFE" opacity="0.85" />
        <rect x="15" y="40" width="34" height="6.5" rx="3.25" fill={`url(#${p}_t2)`} />
        <circle cx="19.5" cy="43.2" r="2" fill="#86EFAC" />
        <rect x="24" y="42.2" width="17" height="2" rx="1" fill="#E0F2FE" opacity="0.85" />
      </g>
    </svg>
  );
};

export const RefOtherCustomizeIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ocust');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_pal`} x1="8" y1="8" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#FAF5FF" />
          <stop offset="100%" stopColor="#DDD6FE" />
        </linearGradient>
        <linearGradient id={`${p}_brush`} x1="36" y1="16" x2="55" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#3B0764" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="31" cy="56.5" rx="20" ry="3.5" fill="#3B0764" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <path
          d="M31 11C17.2 11 6 21.1 6 33.8C6 46.5 17.2 55 29 55C33.2 55 36.2 52 36.2 48.2C36.2 46.2 35.4 44.7 35.4 43C35.4 40.8 37.1 39.2 39.4 39.2H44C50.6 39.2 56 34 56 27.4C56 17.8 44.8 11 31 11Z"
          fill="#581C87"
        />
        <path
          d="M31 8.5C17.2 8.5 6 18.6 6 31.3C6 44 17.2 52.5 29 52.5C33.2 52.5 36.2 49.5 36.2 45.7C36.2 43.7 35.4 42.2 35.4 40.5C35.4 38.3 37.1 36.7 39.4 36.7H44C50.6 36.7 56 31.5 56 24.9C56 15.3 44.8 8.5 31 8.5Z"
          fill={`url(#${p}_pal)`}
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
        {/* 3D Paint Blobs with Specular Dots */}
        <circle cx="17" cy="24" r="4.4" fill="#EF4444" />
        <circle cx="15.7" cy="22.6" r="1.3" fill="#FCA5A5" />
        <circle cx="26" cy="16" r="4.4" fill="#F59E0B" />
        <circle cx="24.7" cy="14.6" r="1.3" fill="#FEF08A" />
        <circle cx="38" cy="16" r="4.4" fill="#10B981" />
        <circle cx="36.7" cy="14.6" r="1.3" fill="#A7F3D0" />
        <circle cx="46" cy="24" r="4.4" fill="#3B82F6" />
        <circle cx="44.7" cy="22.6" r="1.3" fill="#BFDBFE" />
        <circle cx="19" cy="36" r="4.4" fill="#9333EA" />
        <circle cx="17.7" cy="34.6" r="1.3" fill="#E9D5FF" />
        {/* 3D Thumb Hole */}
        <ellipse cx="29" cy="43.5" rx="4.2" ry="3.2" fill="#DDD6FE" stroke="#8B5CF6" strokeWidth="1" />
      </g>
      {/* Floating 3D Brush Accent */}
      <g transform="rotate(28 48 42)">
        <rect x="45.5" y="29" width="5" height="22" rx="2.5" fill={`url(#${p}_brush)`} />
        <rect x="45.5" y="25" width="5" height="5" rx="1" fill="#E2E8F0" />
        <path d="M45.5 25C45.5 21 48 18 48 18C48 18 50.5 21 50.5 25H45.5Z" fill="#EC4899" />
      </g>
    </svg>
  );
};

export const RefOtherFontIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ofont');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_tileA`} x1="8" y1="10" x2="38" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#F0F9FF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
        <linearGradient id={`${p}_tileB`} x1="28" y1="20" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#075985" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#0C4A6E" floodOpacity="0.36" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="21" ry="3.5" fill="#0C4A6E" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        {/* Back White 3D "A" Tile */}
        <rect x="8" y="12.5" width="31" height="35" rx="9" fill="#0369A1" />
        <rect x="8" y="10" width="31" height="34" rx="9" fill={`url(#${p}_tileA)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <path d="M13 12.2H34" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
        <path d="M23.5 17L16 36H20.2L21.7 32H26.3L27.8 36H32L24.5 17H23.5ZM22.7 28.5L24 23L25.3 28.5H22.7Z" fill="#0369A1" />
        {/* Front 3D Glossy Blue "اردو" Tile */}
        <rect x="28" y="23.5" width="28" height="29" rx="9" fill="#082F49" />
        <rect x="28" y="21" width="28" height="28.5" rx="9" fill={`url(#${p}_tileB)`} stroke="#FFFFFF" strokeWidth="1.5" />
        <path d="M33 23.3H51" stroke="#E0F2FE" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
        <text x="42" y="40.5" textAnchor="middle" fill="#FFFFFF" fontSize="15.5" fontWeight="900" fontFamily="serif">
          اردو
        </text>
      </g>
    </svg>
  );
};

export const RefOtherExportIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('oexp');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_tray`} x1="10" y1="30" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
        <linearGradient id={`${p}_arrow`} x1="22" y1="10" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#0C4A6E" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.5" fill="#0C4A6E" opacity="0.22" />
      <path d="M51 12L52.2 15L55.2 16.2L52.2 17.4L51 20.4L49.8 17.4L46.8 16.2L49.8 15Z" fill="#FDE047" />
      <g filter={`url(#${p}_shadow)`}>
        {/* 3D Extruded Tray */}
        <rect x="10" y="34" width="44" height="20" rx="8" fill="#0369A1" />
        <rect x="10" y="31" width="44" height="20" rx="8" fill={`url(#${p}_tray)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <rect x="18" y="38" width="28" height="4" rx="2" fill="#0284C7" opacity="0.25" />
        {/* 3D Outward Export Arrow */}
        <path
          d="M32 10.5L45 23.5H37.5V39.5C37.5 41.2 36.1 42.5 34.5 42.5H29.5C27.9 42.5 26.5 41.2 26.5 39.5V23.5H19L32 10.5Z"
          fill="#92400E"
          transform="translate(0 2)"
          opacity="0.35"
        />
        <path
          d="M32 9L45 22H37.5V38C37.5 39.7 36.1 41 34.5 41H29.5C27.9 41 26.5 39.7 26.5 38V22H19L32 9Z"
          fill={`url(#${p}_arrow)`}
          stroke="#FEF9C3"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};

export const RefOtherCreateIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('ocr8');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_card`} x1="10" y1="10" x2="46" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#ECFDF5" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </linearGradient>
        <linearGradient id={`${p}_plus`} x1="33" y1="27" x2="55" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="55%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#064E3B" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.5" fill="#064E3B" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="10" y="13" width="36" height="36" rx="11" fill="#065F46" />
        <rect x="10" y="10" width="36" height="35" rx="11" fill={`url(#${p}_card)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <rect x="16" y="17" width="16" height="9" rx="3.5" fill="#10B981" />
        <rect x="16" y="30" width="21" height="4" rx="2" fill="#059669" opacity="0.7" />
        {/* 3D Plus Sphere */}
        <circle cx="44" cy="40.5" r="13" fill="#064E3B" />
        <circle cx="44" cy="38" r="13" fill={`url(#${p}_plus)`} stroke="#FFFFFF" strokeWidth="2" />
        <path d="M44 31.5V44.5M37.5 38H50.5" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const RefOtherMoveIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('omove');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_src`} x1="8" y1="9" x2="31" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#FCD34D" />
        </linearGradient>
        <linearGradient id={`${p}_dst`} x1="31" y1="26" x2="56" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="55%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#1E1B4B" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="21" ry="3.5" fill="#1E1B4B" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="8" y="11.5" width="23" height="20.5" rx="7" fill="#B45309" />
        <rect x="8" y="9" width="23" height="20" rx="7" fill={`url(#${p}_src)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <rect x="13" y="14.5" width="13" height="3.8" rx="1.9" fill="#D97706" />
        <rect x="31" y="28.5" width="25" height="22.5" rx="8" fill="#1E1B4B" />
        <rect x="31" y="26" width="25" height="22" rx="8" fill={`url(#${p}_dst)`} stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="37" y="32" width="13" height="3.8" rx="1.9" fill="#FFFFFF" opacity="0.9" />
        <rect x="37" y="38.5" width="9" height="3" rx="1.5" fill="#C7D2FE" opacity="0.8" />
        <path d="M20.5 34.5C20.5 40.5 24.8 43 32 43" stroke="#FDE047" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M29 38.8L34.5 43L29 47.2" stroke="#FDE047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

export const RefOtherDeleteIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('odel');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_bin`} x1="17" y1="19" x2="47" y2="53" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FFE4E6" />
          <stop offset="100%" stopColor="#FDA4AF" />
        </linearGradient>
        <linearGradient id={`${p}_lid`} x1="13" y1="12" x2="51" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="55%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#9F1239" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#881337" floodOpacity="0.36" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="19" ry="3.5" fill="#881337" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <path d="M17 21.5H47L44.2 51.5C43.9 53.9 41.9 55.5 39.4 55.5H24.6C22.1 55.5 20.1 53.9 19.8 51.5L17 21.5Z" fill="#881337" />
        <path d="M17 19H47L44.2 49C43.9 51.4 41.9 53 39.4 53H24.6C22.1 53 20.1 51.4 19.8 49L17 19Z" fill={`url(#${p}_bin)`} stroke="#FFFFFF" strokeWidth="1.2" />
        <rect x="23.5" y="25" width="3.6" height="20" rx="1.8" fill="#E11D48" />
        <rect x="30.2" y="25" width="3.6" height="20" rx="1.8" fill="#E11D48" />
        <rect x="36.9" y="25" width="3.6" height="20" rx="1.8" fill="#E11D48" />
        <rect x="13" y="12.5" width="38" height="6.5" rx="3.25" fill={`url(#${p}_lid)`} stroke="#FFFFFF" strokeWidth="1.1" />
        <path d="M17 14.5H47" stroke="#FECDD3" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
        <rect x="25" y="8" width="14" height="5" rx="2.5" fill="#BE123C" stroke="#FECDD3" strokeWidth="0.8" />
      </g>
    </svg>
  );
};

export const RefOtherWallpaperIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('owall');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_frame`} x1="8" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#F5D0FE" />
          <stop offset="100%" stopColor="#E879F9" />
        </linearGradient>
        <linearGradient id={`${p}_sky`} x1="14" y1="16" x2="50" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#C026D3" />
        </linearGradient>
        <linearGradient id={`${p}_hill1`} x1="14" y1="30" x2="40" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={`${p}_hill2`} x1="28" y1="28" x2="50" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#701A75" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.4" fill="#701A75" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="9" y="13.5" width="46" height="39" rx="10" fill="#86198F" />
        <rect x="9" y="11" width="46" height="39" rx="10" fill={`url(#${p}_frame)`} stroke="#FFFFFF" strokeWidth="1.4" />
        <rect x="13.5" y="15.5" width="37" height="30" rx="6.5" fill={`url(#${p}_sky)`} />
        <circle cx="22.5" cy="23.5" r="4.2" fill="#FEF08A" />
        <path d="M13.5 39.5L24 29.5L34 38.5L39.5 34L50.5 43V45.5H13.5V39.5Z" fill={`url(#${p}_hill1)`} />
        <path d="M26 45.5L38 31.5L50.5 42V45.5H26Z" fill={`url(#${p}_hill2)`} opacity="0.9" />
        <path d="M16 17.5H48" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        <path d="M49 8L50.6 11.4L54 13L50.6 14.6L49 18L47.4 14.6L44 13L47.4 11.4L49 8Z" fill="#FEF08A" />
      </g>
    </svg>
  );
};

export const RefStudentAttendanceIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('stdat');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_board`} x1="12" y1="12" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#CCFBF1" />
          <stop offset="100%" stopColor="#5EEAD4" />
        </linearGradient>
        <linearGradient id={`${p}_badge`} x1="34" y1="32" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#134E4A" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.4" fill="#134E4A" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="11" y="13" width="38" height="40" rx="9" fill="#0F766E" />
        <rect x="11" y="10.5" width="38" height="40" rx="9" fill={`url(#${p}_board)`} stroke="#FFFFFF" strokeWidth="1.4" />
        <rect x="11" y="10.5" width="38" height="10.5" rx="9" fill="#14B8A6" />
        <circle cx="23" cy="28" r="4.5" fill="#0F766E" />
        <path d="M16.5 39C16.5 35.6 19.4 33.5 23 33.5C26.6 33.5 29.5 35.6 29.5 39" fill="#0F766E" />
        <rect x="33" y="25" width="11" height="3.2" rx="1.6" fill="#0D9488" />
        <rect x="33" y="31" width="9" height="3.2" rx="1.6" fill="#0D9488" opacity="0.7" />
        <circle cx="45" cy="43.5" r="10.5" fill="#064E3B" />
        <circle cx="45" cy="41.5" r="10.5" fill={`url(#${p}_badge)`} stroke="#FFFFFF" strokeWidth="1.8" />
        <path d="M40.5 41.5L43.5 44.5L50 38" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * BOARD ATTENDANCE — Custom 3D Claymorphic Whiteboard Icon (transparent PNG)
 * ============================================================================ */
export const BOARD_ATTENDANCE_3D_WHITEBOARD_ICON_SRC =
  '/assets/icons/board_attendance_3d_icon.png';

export const RefBoardAttendanceWhiteboardIcon: React.FC<ReferenceIconProps> = ({
  size = 56,
  className = '',
}) => (
  <img
    src={BOARD_ATTENDANCE_3D_WHITEBOARD_ICON_SRC}
    alt=""
    aria-hidden="true"
    width={size}
    height={size}
    draggable={false}
    data-testid="board-attendance-3d-whiteboard-icon"
    className={`object-contain select-none pointer-events-none drop-shadow-[0_4px_6px_rgba(15,23,42,0.34)] ${className}`}
    style={{ width: size, height: size }}
  />
);

export const RefQrAttendanceScannerIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('qrat');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_tile`} x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#0C4A6E" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.4" fill="#0C4A6E" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="12" y="13" width="40" height="40" rx="11" fill="#075985" />
        <rect x="12" y="10" width="40" height="40" rx="11" fill={`url(#${p}_tile)`} stroke="#FFFFFF" strokeWidth="1.4" />
        <rect x="18" y="16" width="10" height="10" rx="2.2" stroke="#0369A1" strokeWidth="2.6" fill="#BAE6FD" />
        <rect x="21" y="19" width="4" height="4" rx="0.8" fill="#0369A1" />
        <rect x="36" y="16" width="10" height="10" rx="2.2" stroke="#0369A1" strokeWidth="2.6" fill="#BAE6FD" />
        <rect x="39" y="19" width="4" height="4" rx="0.8" fill="#0369A1" />
        <rect x="18" y="34" width="10" height="10" rx="2.2" stroke="#0369A1" strokeWidth="2.6" fill="#BAE6FD" />
        <rect x="21" y="37" width="4" height="4" rx="0.8" fill="#0369A1" />
        <rect x="36" y="34" width="4.2" height="4.2" rx="1" fill="#0369A1" />
        <rect x="42" y="34" width="4.2" height="4.2" rx="1" fill="#0369A1" />
        <rect x="36" y="40" width="10" height="4.2" rx="1" fill="#0369A1" />
        <rect x="14" y="29" width="36" height="3.2" rx="1.6" fill="#10B981" stroke="#FFFFFF" strokeWidth="0.6" />
      </g>
    </svg>
  );
};

export const RefCameraModuleIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('cam');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_body`} x1="8" y1="14" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#FCE7F3" />
          <stop offset="100%" stopColor="#F9A8D4" />
        </linearGradient>
        <linearGradient id={`${p}_lens`} x1="22" y1="24" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F472B6" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#701A75" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="21" ry="3.4" fill="#701A75" opacity="0.22" />
      <g filter={`url(#${p}_shadow)`}>
        <path d="M12 20C12 16.7 14.7 14 18 14H22.5L25.5 9.5H38.5L41.5 14H46C49.3 14 52 16.7 52 20V47C52 50.3 49.3 53 46 53H18C14.7 53 12 50.3 12 47V20Z" fill="#9D174D" />
        <path d="M12 18C12 14.7 14.7 12 18 12H22.5L25.5 7.5H38.5L41.5 12H46C49.3 12 52 14.7 52 18V45C52 48.3 49.3 51 46 51H18C14.7 51 12 48.3 12 45V18Z" fill={`url(#${p}_body)`} stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="12.5" fill="#4C1D95" />
        <circle cx="32" cy="32" r="10.2" fill={`url(#${p}_lens)`} stroke="#FFFFFF" strokeWidth="1.4" />
        <circle cx="32" cy="32" r="4.6" fill="#1E1B4B" />
        <circle cx="29" cy="29" r="2.2" fill="#FFFFFF" opacity="0.85" />
        <circle cx="44.5" cy="20" r="2.3" fill="#F59E0B" />
        <rect x="17" y="16" width="6" height="2.6" rx="1.3" fill="#EC4899" />
      </g>
    </svg>
  );
};

export const RefMyScanIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('myscan');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_sheet`} x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="70%" stopColor="#CCFBF1" />
          <stop offset="100%" stopColor="#99F6E4" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="122%" height="126%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#134E4A" floodOpacity="0.35" />
        </filter>
      </defs>
      <ellipse cx="32" cy="57" rx="20" ry="3.4" fill="#134E4A" opacity="0.24" />
      <g filter={`url(#${p}_shadow)`}>
        <rect x="14" y="13" width="36" height="42" rx="7" fill="#0F766E" />
        <rect x="14" y="10" width="36" height="42" rx="7" fill={`url(#${p}_sheet)`} stroke="#FFFFFF" strokeWidth="1.5" />
        <rect x="20" y="17" width="16" height="3.2" rx="1.6" fill="#0F766E" />
        <rect x="20" y="23" width="24" height="2.6" rx="1.3" fill="#14B8A6" />
        <rect x="20" y="28.5" width="20" height="2.6" rx="1.3" fill="#14B8A6" />
        <rect x="20" y="34" width="22" height="2.6" rx="1.3" fill="#0D9488" />
        <path d="M11 22V14C11 11.8 12.8 10 15 10H22" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M53 22V14C53 11.8 51.2 10 49 10H42" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M11 40V48C11 50.2 12.8 52 15 52H22" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M53 40V48C53 50.2 51.2 52 49 52H42" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="9" y="30" width="46" height="3.6" rx="1.8" fill="#10B981" stroke="#FFFFFF" strokeWidth="0.7" />
      </g>
    </svg>
  );
};

/* ============================================================================
 * GALLERY STICKERS & FILES — Modern One UI 8.5 3D Squircle Peeled Glossy Sticker Icon
 * Crisp layered squircle card with curled 3D peel corner, playful star badge,
 * and radiant specular highlights (high-contrast on both light & dark modes).
 * ============================================================================ */
export const RefGalleryStickersIcon: React.FC<ReferenceIconProps> = ({ size = 56, className = '' }) => {
  const p = useSvgPrefix('stk');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${p}_base`} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7ED" />
          <stop offset="35%" stopColor="#FCE7F3" />
          <stop offset="72%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#C4B5FD" />
        </linearGradient>
        <linearGradient id={`${p}_inner`} x1="14" y1="12" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="52%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${p}_peel`} x1="36" y1="36" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="60%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`${p}_star`} x1="21" y1="18" x2="41" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="55%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={`${p}_shadow`} x="-10%" y="-10%" width="124%" height="128%">
          <feDropShadow dx="0" dy="3.8" stdDeviation="2.6" floodColor="#4C1D95" floodOpacity="0.34" />
        </filter>
        <filter id={`${p}_peelShadow`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="-1.2" dy="-1.2" stdDeviation="1.6" floodColor="#1E1B4B" floodOpacity="0.28" />
        </filter>
      </defs>

      <ellipse cx="32" cy="57.2" rx="20" ry="3.4" fill="#3B0764" opacity="0.22" />

      <g filter={`url(#${p}_shadow)`}>
        {/* Subtle stacked sticker silhouette behind */}
        <rect x="8.5" y="13.5" width="38" height="38" rx="11.5" transform="rotate(-8 27 32)" fill="#7C3AED" opacity="0.48" />

        {/* Main 3D One UI 8.5 Squircle Sticker Body with cut bottom-right peel corner */}
        <path
          d="M23 9.5H41C48.8 9.5 53.5 14.2 53.5 22V35.5C53.5 37.3 52.6 39 51.2 40.3L40.3 51.2C39 52.6 37.3 53.5 35.5 53.5H23C15.2 53.5 10.5 48.8 10.5 41V22C10.5 14.2 15.2 9.5 23 9.5Z"
          fill={`url(#${p}_base)`}
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />

        {/* Vibrant multi-stop glossy sticker center */}
        <path
          d="M23.5 14H40.5C45.6 14 49 17.4 49 22.5V34.8L34.8 49H23.5C18.4 49 15 45.6 15 40.5V22.5C15 17.4 18.4 14 23.5 14Z"
          fill={`url(#${p}_inner)`}
        />

        {/* Top-left glass specular wave */}
        <path
          d="M16.5 22C16.5 17.8 19.6 15 24 15H40C44 15 46.8 17.2 47.4 20.6C38 18.2 26 20.2 16.5 26.8V22Z"
          fill="#FFFFFF"
          opacity="0.28"
        />

        {/* Raised 3D golden emblem star inside the sticker */}
        <path
          d="M31.5 19.2L34.7 25.5L41.6 26.6L36.6 31.5L37.8 38.4L31.5 35.1L25.2 38.4L26.4 31.5L21.4 26.6L28.3 25.5L31.5 19.2Z"
          fill={`url(#${p}_star)`}
          stroke="#FFFFFF"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />

        {/* Curled 3D peeled corner flap */}
        <g filter={`url(#${p}_peelShadow)`}>
          <path
            d="M35.5 53.5C36.7 53.3 37.9 52.7 39 51.6L51.6 39C52.7 37.9 53.3 36.7 53.5 35.5C47.8 36.4 42.6 36.2 39.2 39.6C35.8 43 36.1 48.2 35.5 53.5Z"
            fill={`url(#${p}_peel)`}
            stroke="#FFFFFF"
            strokeWidth="1"
          />
        </g>

        {/* Floating glossy sparkle accents */}
        <path d="M53.5 9.5L54.9 12.6L58 14L54.9 15.4L53.5 18.5L52.1 15.4L49 14L52.1 12.6L53.5 9.5Z" fill="#FDE047" />
        <circle cx="9.5" cy="14" r="2.3" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="0.9" />
      </g>
    </svg>
  );
};

export const HOME_REFERENCE_ICON_MAP: Record<string, React.FC<ReferenceIconProps>> = {
  // Primary 10 Reference Home Screen Modules (LOCKED — unchanged from Prompt 01)
  admission: RefAdmissionIcon,
  admission_new_admission: RefAdmissionIcon,
  admission_students_record: RefStudentDataIcon,
  admission_monthly_new: RefSsrClipboardIcon,
  admission_daily_enrollment: RefDailyDiaryIcon,
  admission_uploading: RefOtherExportIcon,
  admission_camera: RefCameraModuleIcon,
  qr_scanner: RefDailyAttendanceIcon,
  other_attendance: RefDailyAttendanceIcon,
  teacher_attendance: RefDailyAttendanceIcon,
  student_attendance: RefStudentAttendanceIcon,
  qr_attendance: RefQrAttendanceScannerIcon,
  board_attendance: RefBoardAttendanceWhiteboardIcon,
  staff: RefStaffDataIcon,
  gallery: RefGalleryIcon,
  gallery_images: RefGalleryIcon,
  gallery_stickers: RefGalleryStickersIcon,
  videos: RefVideosIcon,
  gallery_my_scan: RefMyScanIcon,
  books: RefBooksGuidesIcon,
  guides: RefGuidesCompassIcon,
  other: RefOthersPuzzleIcon,
  other_ai: RefAiTeachingIcon,
  ssr: RefSsrClipboardIcon,

  // Rebuilt Other Module Home-Style Cardbox Modules
  other_storage: RefOtherStorageIcon,
  other_list_grid: RefOtherListGridIcon,
  other_customize: RefOtherCustomizeIcon,
  other_display_theme: RefOtherCustomizeIcon,
  other_font: RefOtherFontIcon,
  other_export: RefOtherExportIcon,
  other_create: RefOtherCreateIcon,
  other_move: RefOtherMoveIcon,
  other_delete: RefOtherDeleteIcon,
  other_files: RefOtherStorageIcon,
  other_dashboard_wallpaper: RefOtherWallpaperIcon,
  font_manager: RefOtherFontIcon,
  file_manager: RefOtherStorageIcon,

  // Consolidated Hubs & Relocated System Modules (each with a unique 3D icon)
  classes: RefStudentDataIcon,
  class_module_main: RefStudentDataIcon,
  exam_hub: RefExamPaperIcon,
  office_data_hub: RefOfficeDataIcon,
  ptc_fund: RefPtcFundIcon,
  other_certificate: RefCertificateIcon,
  other_struck_off: RefStruckOffIcon,
  other_timetable: RefTimetableIcon,
  other_results: RefReportCardIcon,
  other_award_list: RefResultsIcon,
  other_exam_timetable: RefTimetableIcon,
  other_exam_1: RefExamPaperIcon,
  other_exam_2: RefExamPaper2Icon,
  other_lesson_plans: RefLessonPlansIcon,
  other_daily_diary: RefDailyDiaryIcon,
  other_books_demand: RefBooksDemandIcon,
  other_office_data: RefOfficeDataIcon,
  other_my_scan: RefMyScanIcon,
  other_backup: RefBackupCloudIcon,

  // Custom module 3D fallback
  default_3d: RefDefault3DModuleIcon,
};
