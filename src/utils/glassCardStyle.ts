import React from 'react';
import { CardVisualFinishId } from '../types';

export function colorWithAlpha(color: string, alpha: number): string {
  const c = (color || '').trim();
  const clamped = Math.max(0, Math.min(1, alpha));

  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${clamped})`;
      }
    }
  }

  const rgbMatch = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return `rgba(${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}, ${clamped})`;
  }

  return `rgba(30, 41, 59, ${clamped})`;
}

export interface ModuleCardSurfaceParams {
  finish: CardVisualFinishId;
  fromCol: string;
  midCol?: string;
  toCol: string;
  solidCol: string;
  colorMode?: 'solid' | 'gradient2' | 'gradient3';
  gradientType?: 'linear' | 'radial';
  angle?: number;
  glassOpacityPercent?: number;
  defaultRadius: number;
  defaultShadow: string;
  borderWidth: number;
  customBorderColor?: string;
  customShadowColor: string;
  textColor: string;
  cardOpacity?: number;
}

export function buildModuleCardSurfaceStyle({
  finish,
  fromCol,
  midCol = '#10b981',
  toCol,
  solidCol,
  colorMode = 'solid',
  gradientType = 'linear',
  angle = 135,
  glassOpacityPercent = 36,
  defaultRadius,
  defaultShadow,
  borderWidth,
  customBorderColor,
  customShadowColor,
  textColor,
  cardOpacity = 1,
}: ModuleCardSurfaceParams): React.CSSProperties {
  const baseRadius = `${defaultRadius}px`;

  if (finish === 'original_solid') {
    let backgroundValue = `linear-gradient(${angle}deg, ${fromCol} 0%, ${toCol} 100%)`;
    if (colorMode === 'solid') {
      backgroundValue = solidCol;
    } else if (colorMode === 'gradient3') {
      backgroundValue =
        gradientType === 'radial'
          ? `radial-gradient(circle, ${fromCol} 0%, ${midCol} 50%, ${toCol} 100%)`
          : `linear-gradient(${angle}deg, ${fromCol} 0%, ${midCol} 50%, ${toCol} 100%)`;
    } else if (gradientType === 'radial') {
      backgroundValue = `radial-gradient(circle, ${fromCol} 0%, ${toCol} 100%)`;
    }
    return {
      background: backgroundValue,
      boxShadow: defaultShadow,
      borderRadius: baseRadius,
      borderWidth: `${borderWidth}px`,
      borderStyle: 'solid',
      borderColor: customBorderColor || 'rgba(255,255,255,0.28)',
      color: textColor,
      opacity: cardOpacity,
    };
  }

  // Normalized glass tint strength derived from user slider (15..75%)
  const t = Math.max(0.24, Math.min(0.84, (glassOpacityPercent ?? 36) / 100 + 0.14));

  switch (finish) {
    case 'minimalist_crystal': {
      const a1 = Math.max(0.32, Math.min(0.68, t * 0.82));
      const a2 = Math.max(0.22, Math.min(0.54, t * 0.62));
      return {
        background: `linear-gradient(145deg, rgba(255,255,255,${a1}) 0%, ${colorWithAlpha(
          fromCol,
          a2
        )} 55%, ${colorWithAlpha(toCol, a2 + 0.08)} 100%)`,
        backdropFilter: 'blur(18px) saturate(145%)',
        WebkitBackdropFilter: 'blur(18px) saturate(145%)',
        borderRadius: baseRadius,
        borderWidth: '1.25px',
        borderStyle: 'solid',
        borderColor: 'rgba(255, 255, 255, 0.78)',
        boxShadow:
          '0 10px 24px -6px rgba(15, 23, 42, 0.2), inset 0 1.5px 2px rgba(255,255,255,0.88), inset 0 -1px 2px rgba(255,255,255,0.32)',
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case 'vibrant_frosted': {
      const a1 = Math.max(0.62, Math.min(0.88, t + 0.24));
      const a2 = Math.max(0.56, Math.min(0.84, t + 0.18));
      return {
        background: `linear-gradient(${angle}deg, ${colorWithAlpha(
          fromCol,
          a1
        )} 0%, ${colorWithAlpha(toCol, a2)} 100%)`,
        backdropFilter: 'blur(14px) saturate(190%)',
        WebkitBackdropFilter: 'blur(14px) saturate(190%)',
        borderRadius: baseRadius,
        borderWidth: '1.5px',
        borderStyle: 'solid',
        borderColor: 'rgba(255, 255, 255, 0.72)',
        boxShadow: `0 12px 26px -4px ${colorWithAlpha(
          fromCol,
          0.42
        )}, inset 0 2px 3px rgba(255,255,255,0.68), inset 0 -2px 4px ${colorWithAlpha(
          toCol,
          0.45
        )}`,
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case 'metallic_edge': {
      const a1 = Math.max(0.5, Math.min(0.8, t + 0.12));
      const a2 = Math.max(0.56, Math.min(0.85, t + 0.18));
      return {
        background: `linear-gradient(145deg, rgba(148,163,184,${Math.min(
          0.55,
          a1 * 0.72
        )}) 0%, ${colorWithAlpha(fromCol, a1)} 38%, ${colorWithAlpha(
          toCol,
          a2
        )} 100%)`,
        backdropFilter: 'blur(12px) saturate(135%)',
        WebkitBackdropFilter: 'blur(12px) saturate(135%)',
        borderRadius: baseRadius,
        borderWidth: '2.5px',
        borderStyle: 'solid',
        borderColor: '#D4B46A',
        boxShadow:
          '0 10px 24px -4px rgba(15, 23, 42, 0.34), inset 0 0 0 1.5px rgba(226, 232, 240, 0.78), inset 0 2px 3px rgba(255,255,255,0.58)',
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case 'natural_glass': {
      const a1 = Math.max(0.38, Math.min(0.72, t * 0.92));
      const a2 = Math.max(0.42, Math.min(0.76, t));
      return {
        background: `linear-gradient(150deg, ${colorWithAlpha(
          fromCol,
          a1
        )} 0%, ${colorWithAlpha(toCol, a2)} 100%)`,
        backdropFilter: 'blur(14px) saturate(130%)',
        WebkitBackdropFilter: 'blur(14px) saturate(130%)',
        borderRadius: baseRadius,
        borderWidth: '1.25px',
        borderStyle: 'solid',
        borderColor: 'rgba(255, 255, 255, 0.65)',
        boxShadow: `0 8px 22px -6px ${customShadowColor}, inset 0 1.5px 2px rgba(255,255,255,0.62)`,
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case 'futuristic_glow': {
      const a1 = Math.max(0.48, Math.min(0.8, t + 0.08));
      const a2 = Math.max(0.58, Math.min(0.86, t + 0.16));
      return {
        background: `linear-gradient(135deg, ${colorWithAlpha(
          fromCol,
          a1
        )} 0%, rgba(15,23,42,0.52) 52%, ${colorWithAlpha(toCol, a2)} 100%)`,
        backdropFilter: 'blur(16px) saturate(185%)',
        WebkitBackdropFilter: 'blur(16px) saturate(185%)',
        borderRadius: baseRadius,
        borderWidth: '1.75px',
        borderStyle: 'solid',
        borderColor: colorWithAlpha(fromCol, 0.92),
        boxShadow: `0 0 18px -2px ${colorWithAlpha(
          fromCol,
          0.55
        )}, 0 10px 22px -6px rgba(15, 23, 42, 0.45), inset 0 1px 2px rgba(255,255,255,0.72)`,
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case 'eco_glass': {
      const a1 = Math.max(0.42, Math.min(0.76, t * 0.94));
      const a2 = Math.max(0.46, Math.min(0.8, t + 0.04));
      return {
        background: `linear-gradient(145deg, ${colorWithAlpha(
          '#DCFCE7',
          a1 * 0.72
        )} 0%, ${colorWithAlpha(fromCol, a1)} 48%, ${colorWithAlpha(toCol, a2)} 100%)`,
        backdropFilter: 'blur(14px) saturate(145%)',
        WebkitBackdropFilter: 'blur(14px) saturate(145%)',
        borderRadius: baseRadius,
        borderWidth: '1.5px',
        borderStyle: 'solid',
        borderColor: 'rgba(134, 239, 172, 0.78)',
        boxShadow:
          '0 10px 22px -5px rgba(22, 163, 74, 0.28), inset 0 1.5px 2px rgba(255,255,255,0.72)',
        color: textColor,
        opacity: cardOpacity,
      };
    }

    case '3d_glassmorphism':
    default: {
      const a1 = Math.max(0.46, Math.min(0.8, t + 0.06));
      const a2 = Math.max(0.54, Math.min(0.85, t + 0.14));
      return {
        background: `linear-gradient(145deg, ${colorWithAlpha(
          fromCol,
          a1
        )} 0%, ${colorWithAlpha(toCol, a2)} 100%)`,
        backdropFilter: 'blur(16px) saturate(165%)',
        WebkitBackdropFilter: 'blur(16px) saturate(165%)',
        borderRadius: baseRadius,
        borderWidth: `${Math.max(1.5, borderWidth)}px`,
        borderStyle: 'solid',
        borderColor: 'rgba(255, 255, 255, 0.62)',
        boxShadow: `0 12px 24px -5px ${customShadowColor}, 0 4px 10px -2px rgba(15, 23, 42, 0.24), inset 0 2px 3px rgba(255,255,255,0.72), inset 0 -2px 5px rgba(15,23,42,0.22)`,
        color: textColor,
        opacity: cardOpacity,
      };
    }
  }
}

export function getCardFinishOverlayStyle(
  finish: CardVisualFinishId
): React.CSSProperties | null {
  switch (finish) {
    case 'original_solid':
      return null;
    case 'metallic_edge':
      return {
        background:
          'linear-gradient(125deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 38%, rgba(212,180,106,0.12) 60%, rgba(255,255,255,0.18) 100%)',
      };
    case 'futuristic_glow':
      return {
        background:
          'radial-gradient(circle at 85% 18%, rgba(255,255,255,0.34) 0%, transparent 45%), linear-gradient(140deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.03) 48%, rgba(56,189,248,0.12) 100%)',
      };
    case 'minimalist_crystal':
      return {
        background:
          'linear-gradient(160deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.12) 45%, rgba(255,255,255,0.02) 100%)',
      };
    case 'eco_glass':
      return {
        background:
          'radial-gradient(circle at 12% 18%, rgba(167,243,208,0.38) 0%, transparent 48%), linear-gradient(145deg, rgba(255,255,255,0.32) 0%, rgba(16,185,129,0.08) 100%)',
      };
    default:
      return {
        background:
          'linear-gradient(135deg, rgba(255,255,255,0.38) 0%, rgba(255,255,255,0.08) 44%, rgba(255,255,255,0) 45%, rgba(255,255,255,0.12) 100%)',
      };
  }
}

/**
 * Generates background/glass/border surface styling for all DashboardModule cards
 * when one of the 7 filter buttons is selected. Adapts cleanly to Light & Dark modes
 * with genuine transparent glass so underlying wallpapers/backgrounds visibly show through.
 */
export function buildDashboardCardFilterSurfaceStyle(
  filter: Exclude<CardVisualFinishId, 'original_solid'>,
  isDarkTheme: boolean,
  glassOpacityPercent = 36
): React.CSSProperties {
  const pct = Math.max(15, Math.min(75, glassOpacityPercent ?? 36));
  const scale = pct / 36;
  const a = (base: number) =>
    Number(Math.max(0.08, Math.min(0.62, base * scale)).toFixed(2));

  switch (filter) {
    case '3d_glassmorphism':
      return isDarkTheme
        ? {
            background: `linear-gradient(145deg, rgba(15,23,42,${a(0.42)}) 0%, rgba(30,41,59,${a(0.34)}) 56%, rgba(6,78,59,${a(0.24)}) 100%)`,
            backdropFilter: 'blur(14px) saturate(165%)',
            WebkitBackdropFilter: 'blur(14px) saturate(165%)',
            border: '1.5px solid rgba(148, 163, 184, 0.45)',
            boxShadow:
              '0 12px 26px rgba(0,0,0,0.42), inset 0 1.5px 2px rgba(255,255,255,0.22), inset 0 -2px 5px rgba(0,0,0,0.35)',
          }
        : {
            background: `linear-gradient(145deg, rgba(255,255,255,${a(0.36)}) 0%, rgba(236,253,245,${a(0.26)}) 55%, rgba(224,242,254,${a(0.24)}) 100%)`,
            backdropFilter: 'blur(14px) saturate(165%)',
            WebkitBackdropFilter: 'blur(14px) saturate(165%)',
            border: '1.75px solid rgba(255,255,255,0.82)',
            boxShadow:
              '0 12px 24px -4px rgba(15,23,42,0.14), 0 4px 10px rgba(16,185,129,0.12), inset 0 2px 3px rgba(255,255,255,0.88), inset 0 -2px 5px rgba(148,163,184,0.16)',
          };

    case 'futuristic_glow':
      return isDarkTheme
        ? {
            background: `linear-gradient(135deg, rgba(15,23,42,${a(0.44)}) 0%, rgba(30,27,75,${a(0.36)}) 55%, rgba(8,51,68,${a(0.32)}) 100%)`,
            backdropFilter: 'blur(16px) saturate(185%)',
            WebkitBackdropFilter: 'blur(16px) saturate(185%)',
            border: '1.5px solid rgba(34, 211, 238, 0.65)',
            boxShadow:
              '0 0 18px rgba(34,211,238,0.28), 0 10px 24px rgba(0,0,0,0.42), inset 0 1px 2px rgba(165,243,252,0.28)',
          }
        : {
            background: `linear-gradient(135deg, rgba(236,254,255,${a(0.34)}) 0%, rgba(238,242,255,${a(0.28)}) 52%, rgba(250,232,255,${a(0.28)}) 100%)`,
            backdropFilter: 'blur(15px) saturate(185%)',
            WebkitBackdropFilter: 'blur(15px) saturate(185%)',
            border: '1.75px solid rgba(99, 102, 241, 0.55)',
            boxShadow:
              '0 0 18px rgba(56,189,248,0.26), 0 8px 20px rgba(79,70,229,0.14), inset 0 1.5px 2px rgba(255,255,255,0.86)',
          };

    case 'natural_glass':
      return isDarkTheme
        ? {
            background: `linear-gradient(150deg, rgba(15,35,38,${a(0.38)}) 0%, rgba(17,24,39,${a(0.42)}) 65%, rgba(31,41,55,${a(0.32)}) 100%)`,
            backdropFilter: 'blur(14px) saturate(135%)',
            WebkitBackdropFilter: 'blur(14px) saturate(135%)',
            border: '1.25px solid rgba(153, 246, 228, 0.36)',
            boxShadow: '0 8px 22px rgba(0,0,0,0.34), inset 0 1px 2px rgba(255,255,255,0.16)',
          }
        : {
            background: `linear-gradient(150deg, rgba(255,255,255,${a(0.28)}) 0%, rgba(240,253,250,${a(0.24)}) 55%, rgba(254,252,232,${a(0.22)}) 100%)`,
            backdropFilter: 'blur(13px) saturate(135%)',
            WebkitBackdropFilter: 'blur(13px) saturate(135%)',
            border: '1.25px solid rgba(255,255,255,0.78)',
            boxShadow:
              '0 8px 20px -4px rgba(13,148,136,0.12), inset 0 1.5px 2px rgba(255,255,255,0.84)',
          };

    case 'metallic_edge':
      return isDarkTheme
        ? {
            background: `linear-gradient(145deg, rgba(51,65,85,${a(0.42)}) 0%, rgba(15,23,42,${a(0.46)}) 55%, rgba(30,41,59,${a(0.38)}) 100%)`,
            backdropFilter: 'blur(12px) saturate(135%)',
            WebkitBackdropFilter: 'blur(12px) saturate(135%)',
            border: '2px solid #D4B46A',
            boxShadow:
              '0 10px 24px rgba(0,0,0,0.44), inset 0 0 0 1px rgba(226,232,240,0.24), inset 0 2px 3px rgba(255,255,255,0.18)',
          }
        : {
            background: `linear-gradient(145deg, rgba(248,250,252,${a(0.38)}) 0%, rgba(226,232,240,${a(0.28)}) 52%, rgba(254,243,199,${a(0.26)}) 100%)`,
            backdropFilter: 'blur(12px) saturate(135%)',
            WebkitBackdropFilter: 'blur(12px) saturate(135%)',
            border: '2px solid #D4B46A',
            boxShadow:
              '0 10px 22px rgba(15,23,42,0.15), inset 0 0 0 1.5px rgba(255,255,255,0.78)',
          };

    case 'vibrant_frosted':
      return isDarkTheme
        ? {
            background: `linear-gradient(135deg, rgba(88,28,135,${a(0.34)}) 0%, rgba(30,27,75,${a(0.42)}) 52%, rgba(131,24,67,${a(0.32)}) 100%)`,
            backdropFilter: 'blur(16px) saturate(190%)',
            WebkitBackdropFilter: 'blur(16px) saturate(190%)',
            border: '1.5px solid rgba(244, 114, 182, 0.58)',
            boxShadow:
              '0 12px 24px rgba(192,38,211,0.26), inset 0 1.5px 2px rgba(255,255,255,0.24)',
          }
        : {
            background: `linear-gradient(135deg, rgba(243,232,255,${a(0.36)}) 0%, rgba(252,231,243,${a(0.3)}) 52%, rgba(224,242,254,${a(0.32)}) 100%)`,
            backdropFilter: 'blur(16px) saturate(190%)',
            WebkitBackdropFilter: 'blur(16px) saturate(190%)',
            border: '1.5px solid rgba(217, 70, 239, 0.45)',
            boxShadow:
              '0 10px 22px rgba(192,38,211,0.16), inset 0 2px 3px rgba(255,255,255,0.84)',
          };

    case 'minimalist_crystal':
      return isDarkTheme
        ? {
            background: `linear-gradient(160deg, rgba(30,41,59,${a(0.32)}) 0%, rgba(15,23,42,${a(0.38)}) 100%)`,
            backdropFilter: 'blur(18px) saturate(145%)',
            WebkitBackdropFilter: 'blur(18px) saturate(145%)',
            border: '1.25px solid rgba(186, 230, 253, 0.46)',
            boxShadow:
              '0 8px 20px rgba(0,0,0,0.38), inset 0 1px 2px rgba(255,255,255,0.2)',
          }
        : {
            background: `linear-gradient(160deg, rgba(255,255,255,${a(0.24)}) 0%, rgba(224,242,254,${a(0.18)}) 100%)`,
            backdropFilter: 'blur(18px) saturate(150%)',
            WebkitBackdropFilter: 'blur(18px) saturate(150%)',
            border: '1.25px solid rgba(255,255,255,0.88)',
            boxShadow:
              '0 8px 20px -4px rgba(14,165,233,0.14), inset 0 1.5px 2px rgba(255,255,255,0.88)',
          };

    case 'eco_glass':
      return isDarkTheme
        ? {
            background: `linear-gradient(145deg, rgba(6,78,59,${a(0.36)}) 0%, rgba(15,35,28,${a(0.42)}) 58%, rgba(20,83,45,${a(0.32)}) 100%)`,
            backdropFilter: 'blur(16px) saturate(155%)',
            WebkitBackdropFilter: 'blur(16px) saturate(155%)',
            border: '1.5px solid rgba(74, 222, 128, 0.5)',
            boxShadow:
              '0 10px 24px rgba(0,0,0,0.4), inset 0 1.5px 2px rgba(167,243,208,0.24)',
          }
        : {
            background: `linear-gradient(145deg, rgba(240,253,244,${a(0.34)}) 0%, rgba(220,252,231,${a(0.26)}) 55%, rgba(209,250,229,${a(0.26)}) 100%)`,
            backdropFilter: 'blur(16px) saturate(150%)',
            WebkitBackdropFilter: 'blur(16px) saturate(150%)',
            border: '1.5px solid rgba(74, 222, 128, 0.62)',
            boxShadow:
              '0 10px 22px -4px rgba(22,163,74,0.16), inset 0 1.5px 2px rgba(255,255,255,0.85)',
          };
  }
}
