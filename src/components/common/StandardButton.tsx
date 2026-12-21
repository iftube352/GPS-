import React from 'react';

/**
 * GPS Chambai Kohat — Global Button Design System
 * Standardized variants covering all 8 required button roles:
 * 1. standard (Standard Action Button)
 * 2. primary (Primary Button)
 * 3. secondary (Secondary Button)
 * 4. danger (Danger Button)
 * 5. success (Success Button)
 * 6. icon (IconButton — square 40x40px, 12px radius, centered 16px glyph)
 * 7. toolbar (Compact Toolbar Button)
 * 8. fullWidth (Full-Width Fit-to-Container Button)
 */
export type StandardButtonVariant =
  | 'standard'
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'success'
  | 'toolbar'
  | 'dark'
  | 'warning'
  | 'ghost';

export type StandardButtonSize = 'sm' | 'md' | 'lg';

export interface StandardButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: StandardButtonVariant;
  size?: StandardButtonSize;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<StandardButtonVariant, string> = {
  standard: 'bg-white hover:bg-slate-50 text-slate-800 border-slate-300/90 shadow-2xs',
  primary: 'bg-blue-700 hover:bg-blue-600 text-white border-blue-700/80 shadow-sm',
  secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300/80',
  danger: 'bg-rose-600 hover:bg-rose-500 text-white border-rose-600/80 shadow-sm',
  success: 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600/80 shadow-sm',
  toolbar: 'bg-white/15 hover:bg-white/25 text-white border-white/20 backdrop-blur-xs',
  dark: 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900/80 shadow-sm',
  warning: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-500/40 shadow-sm',
  ghost: 'bg-white/15 hover:bg-white/25 text-white border-white/15',
};

const SIZE_CLASSES: Record<StandardButtonSize, string> = {
  sm: 'gps-btn gps-btn-sm',
  md: 'gps-btn',
  lg: 'gps-btn gps-btn-lg',
};

export const StandardButton: React.FC<StandardButtonProps> = ({
  variant = 'primary',
  size,
  fullWidth = false,
  icon,
  trailingIcon,
  children,
  className = '',
  type = 'button',
  ...rest
}) => {
  const effectiveSize: StandardButtonSize = size ?? (variant === 'toolbar' ? 'sm' : 'md');
  return (
    <button
      type={type}
      data-btn-variant={variant}
      className={`${SIZE_CLASSES[effectiveSize]} ${VARIANT_CLASSES[variant]} ${
        fullWidth ? 'gps-btn-full' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {icon && <span className="shrink-0 inline-flex items-center justify-center">{icon}</span>}
      {children !== undefined && children !== null && (
        <span className="min-w-0 leading-snug">{children}</span>
      )}
      {trailingIcon && (
        <span className="shrink-0 inline-flex items-center justify-center">{trailingIcon}</span>
      )}
    </button>
  );
};

export type IconButtonTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'purple'
  | 'dark'
  | 'glass';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: IconButtonTone;
  icon: React.ReactNode;
  label: string;
}

const ICON_TONE_CLASSES: Record<IconButtonTone, string> = {
  neutral: 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200/80',
  primary: 'bg-blue-600 hover:bg-blue-500 text-white border-blue-600/80 shadow-xs',
  success: 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-600/80 shadow-xs',
  danger: 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200/80',
  warning: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200/80',
  info: 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200/80',
  purple: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200/80',
  dark: 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700',
  glass: 'bg-white/15 hover:bg-white/25 text-white border-white/20 backdrop-blur-xs',
};

/**
 * Standardized Icon-Only Button (40px x 40px, 12px radius, centered 16px icon).
 */
export const IconButton: React.FC<IconButtonProps> = ({
  tone = 'neutral',
  icon,
  label,
  className = '',
  type = 'button',
  title,
  ...rest
}) => {
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      data-btn-variant="icon"
      className={`gps-btn-icon ${ICON_TONE_CLASSES[tone]} ${className}`.trim()}
      {...rest}
    >
      {icon}
    </button>
  );
};

interface ButtonContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  compact?: boolean;
}

/** Responsive equal-width grid for module action buttons. */
export const ButtonGrid: React.FC<ButtonContainerProps> = ({
  compact = false,
  className = '',
  children,
  ...rest
}) => (
  <div
    className={`${compact ? 'gps-btn-grid-compact' : 'gps-btn-grid'} ${className}`.trim()}
    {...rest}
  >
    {children}
  </div>
);

/** Responsive wrapping toolbar for module header/card actions (zero right-edge overflow). */
export const ButtonToolbar: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`gps-btn-toolbar ${className}`.trim()} {...rest}>
    {children}
  </div>
);

/** Equal-distribution footer/dialog button row (e.g. Cancel + Save). */
export const ActionRow: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <div className={`gps-btn-row ${className}`.trim()} {...rest}>
    {children}
  </div>
);
