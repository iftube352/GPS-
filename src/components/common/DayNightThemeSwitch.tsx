import React, { useEffect, useState } from 'react';
import { AppThemeMode, ThemeService } from '../../services/themeService';

interface DayNightThemeSwitchProps {
  lang?: 'en' | 'ur';
  className?: string;
}

/**
 * Global Day/Night Theme Switch (Original Tactile Sun/Moon Pill Switch Design)
 *
 * Tactile Sun (Daytime) <-> Moon (Nighttime) pill toggle switch controlling
 * the entire application's global Light/Dark theme state.
 */
export const DayNightThemeSwitch: React.FC<DayNightThemeSwitchProps> = ({
  lang = 'en',
  className = '',
}) => {
  const [mode, setMode] = useState<AppThemeMode>(() => ThemeService.getThemeMode());

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const custom = e as CustomEvent<{ mode?: AppThemeMode }>;
      if (custom.detail?.mode === 'day' || custom.detail?.mode === 'night') {
        setMode(custom.detail.mode);
      } else {
        setMode(ThemeService.getThemeMode());
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === ThemeService.STORAGE_KEY) {
        const next = ThemeService.getThemeMode();
        setMode(next);
        ThemeService.applyThemeToDocument(next);
      }
    };
    window.addEventListener('gps-theme-changed', onThemeChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('gps-theme-changed', onThemeChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const isNight = mode === 'night';

  const handleToggle = () => {
    const next = ThemeService.toggleThemeMode();
    setMode(next);
  };

  const accessibleLabel = isNight
    ? lang === 'ur'
      ? 'نائٹ موڈ فعال ہے — ڈے موڈ پر جائیں'
      : 'Night Mode active — Switch to Day Mode'
    : lang === 'ur'
    ? 'ڈے موڈ فعال ہے — نائٹ موڈ پر جائیں'
    : 'Day Mode active — Switch to Night Mode';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isNight}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      data-testid="global-day-night-switch"
      data-theme-mode={mode}
      onClick={handleToggle}
      className={`group relative inline-flex items-center w-[68px] h-[32px] p-[3px] rounded-full border cursor-pointer select-none overflow-hidden transition-[background,border-color,box-shadow] duration-300 ease-out motion-reduce:transition-none active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-emerald-900 shrink-0 ${
        isNight
          ? 'border-indigo-400/50 shadow-[inset_0_2px_6px_rgba(2,6,23,0.75),0_2px_8px_rgba(15,23,42,0.45)]'
          : 'border-sky-200/80 shadow-[inset_0_2px_5px_rgba(3,105,161,0.30),0_2px_8px_rgba(14,165,233,0.30)]'
      } ${className}`}
      style={{
        background: isNight
          ? 'linear-gradient(135deg, #0B1120 0%, #1E1B4B 55%, #312E81 100%)'
          : 'linear-gradient(135deg, #0EA5E9 0%, #38BDF8 55%, #7DD3FC 100%)',
      }}
    >
      {/* DAYTIME SKY CLOUDS (visible in Day Mode on right side) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${
          isNight ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <svg
          viewBox="0 0 68 32"
          fill="none"
          className="w-full h-full"
          aria-hidden="true"
        >
          {/* Soft sunlit clouds on the right */}
          <path
            d="M42 22.5a3.5 3.5 0 0 1 3.3-3.5 4.2 4.2 0 0 1 8.1-.5 3 3 0 0 1 2.9 4.0H42Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <circle cx="57" cy="11" r="2.2" fill="#FFFFFF" fillOpacity="0.65" />
          <circle cx="60.5" cy="12" r="1.7" fill="#FFFFFF" fillOpacity="0.55" />
          <circle cx="46" cy="10" r="1.5" fill="#E0F2FE" fillOpacity="0.7" />
        </svg>
      </span>

      {/* NIGHTTIME STARS (visible in Night Mode on left side) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${
          isNight ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <svg
          viewBox="0 0 68 32"
          fill="none"
          className="w-full h-full"
          aria-hidden="true"
        >
          {/* Crisp 4-point star + micro constellations on the left */}
          <path
            d="M14 8.5L15 11L17.5 12L15 13L14 15.5L13 13L10.5 12L13 11L14 8.5Z"
            fill="#FEF08A"
          />
          <circle cx="24" cy="9.5" r="1.2" fill="#E0E7FF" fillOpacity="0.95" />
          <circle cx="19.5" cy="21" r="1.35" fill="#FDE68A" fillOpacity="0.9" />
          <circle cx="28" cy="17.5" r="0.95" fill="#C7D2FE" fillOpacity="0.85" />
          <circle cx="9.5" cy="20.5" r="0.9" fill="#FFFFFF" fillOpacity="0.75" />
        </svg>
      </span>

      {/* SLIDING SUN / MOON THUMB */}
      <span
        aria-hidden="true"
        className={`relative z-10 flex items-center justify-center w-[24px] h-[24px] rounded-full will-change-transform transition-transform duration-300 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none ${
          isNight ? 'translate-x-[36px]' : 'translate-x-0'
        }`}
        style={{
          background: isNight
            ? 'linear-gradient(145deg, #F8FAFC 0%, #CBD5E1 60%, #94A3B8 100%)'
            : 'linear-gradient(145deg, #FEF08A 0%, #FACC15 55%, #F59E0B 100%)',
          boxShadow: isNight
            ? '0 0 8px rgba(226, 232, 240, 0.55), inset -2px -2px 4px rgba(71, 85, 105, 0.35)'
            : '0 0 10px rgba(250, 204, 21, 0.85), inset 0 1.5px 2px rgba(255, 255, 255, 0.75)',
        }}
      >
        {isNight ? (
          /* Luminous Crescent Moon craters & curve */
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M14.8 12.2A5.8 5.8 0 0 1 7.8 5.2a5.8 5.8 0 1 0 7 7Z"
              fill="#1E293B"
              fillOpacity="0.22"
            />
            <circle cx="7.5" cy="8.2" r="1.4" fill="#64748B" fillOpacity="0.45" />
            <circle cx="12.2" cy="12.8" r="1.7" fill="#64748B" fillOpacity="0.4" />
            <circle cx="11.6" cy="7.2" r="0.95" fill="#64748B" fillOpacity="0.35" />
          </svg>
        ) : (
          /* Warm Glowing Daytime Sun */
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="4.3" fill="#FFFFFF" fillOpacity="0.55" />
            <g stroke="#B45309" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.55">
              <line x1="10" y1="2.4" x2="10" y2="4.1" />
              <line x1="10" y1="15.9" x2="10" y2="17.6" />
              <line x1="2.4" y1="10" x2="4.1" y2="10" />
              <line x1="15.9" y1="10" x2="17.6" y2="10" />
              <line x1="4.6" y1="4.6" x2="5.8" y2="5.8" />
              <line x1="14.2" y1="14.2" x2="15.4" y2="15.4" />
              <line x1="15.4" y1="4.6" x2="14.2" y2="5.8" />
              <line x1="5.8" y1="14.2" x2="4.6" y2="15.4" />
            </g>
          </svg>
        )}
      </span>
    </button>
  );
};
