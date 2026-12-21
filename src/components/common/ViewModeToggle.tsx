import React, { useState, useEffect, useCallback } from 'react';
import { LayoutGrid, List } from 'lucide-react';

export type DisplayViewMode = 'grid' | 'list';

const GLOBAL_VIEW_MODE_KEY = 'gps_chambai_global_view_mode';

export function getGlobalViewMode(fallback: DisplayViewMode = 'grid'): DisplayViewMode {
  try {
    const globalSaved = localStorage.getItem(GLOBAL_VIEW_MODE_KEY);
    if (globalSaved === 'grid' || globalSaved === 'list') {
      return globalSaved;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function setGlobalViewMode(next: DisplayViewMode): void {
  try {
    localStorage.setItem(GLOBAL_VIEW_MODE_KEY, next);
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('gps-view-mode-changed', {
          detail: { moduleKey: 'ALL', mode: next },
        })
      );
    }
  } catch {
    // ignore in non-DOM test runtimes
  }
}

/**
 * Global synchronized Grid/List View hook (MODULE 01).
 * Switching Grid/List in ANY screen immediately updates and persists across
 * Home, Other Dashboard, Students, Staff, Admission, Books, Certificates,
 * Reports, PTC Fund, and all other card-based modules.
 */
export function useViewMode(
  moduleKey: string,
  defaultMode: DisplayViewMode = 'grid'
): [DisplayViewMode, (mode: DisplayViewMode) => void] {
  const legacyStorageKey = `gps_chambai_view_mode_${moduleKey}`;

  const [mode, setModeState] = useState<DisplayViewMode>(() => {
    try {
      const globalSaved = localStorage.getItem(GLOBAL_VIEW_MODE_KEY);
      if (globalSaved === 'grid' || globalSaved === 'list') {
        return globalSaved;
      }
      const legacySaved = localStorage.getItem(legacyStorageKey);
      if (legacySaved === 'grid' || legacySaved === 'list') {
        return legacySaved;
      }
    } catch {
      // ignore
    }
    return defaultMode;
  });

  useEffect(() => {
    const onGlobalChange = (e: Event) => {
      const custom = e as CustomEvent<{ moduleKey: string; mode: DisplayViewMode }>;
      if (
        custom.detail?.mode &&
        (custom.detail.moduleKey === 'ALL' || custom.detail.moduleKey === moduleKey)
      ) {
        setModeState(custom.detail.mode);
      }
    };
    const onStorageSync = (e: StorageEvent) => {
      if (e.key === GLOBAL_VIEW_MODE_KEY && (e.newValue === 'grid' || e.newValue === 'list')) {
        setModeState(e.newValue);
      }
    };
    window.addEventListener('gps-view-mode-changed', onGlobalChange);
    window.addEventListener('storage', onStorageSync);
    return () => {
      window.removeEventListener('gps-view-mode-changed', onGlobalChange);
      window.removeEventListener('storage', onStorageSync);
    };
  }, [moduleKey]);

  const setMode = useCallback(
    (next: DisplayViewMode) => {
      setModeState(next);
      try {
        localStorage.setItem(GLOBAL_VIEW_MODE_KEY, next);
        localStorage.setItem(legacyStorageKey, next);
      } catch {
        // ignore
      }
      window.dispatchEvent(
        new CustomEvent('gps-view-mode-changed', {
          detail: { moduleKey: 'ALL', mode: next },
        })
      );
    },
    [legacyStorageKey]
  );

  return [mode, setMode];
}

interface ViewModeToggleProps {
  mode: DisplayViewMode;
  onChange: (mode: DisplayViewMode) => void;
  className?: string;
  compact?: boolean;
  lang?: 'en' | 'ur';
  dark?: boolean;
}

export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode,
  onChange,
  className = '',
  compact = false,
  lang = 'en',
  dark = false,
}) => {
  const containerTheme = dark
    ? 'bg-white/15 border-white/25 text-white'
    : 'bg-slate-200/90 border-slate-300/80 text-slate-700';

  const activeBtnTheme = dark
    ? 'bg-white text-slate-900 shadow-sm'
    : 'bg-white text-emerald-900 shadow-xs';

  const inactiveBtnTheme = dark
    ? 'text-white/85 hover:text-white hover:bg-white/10'
    : 'text-slate-600 hover:text-slate-900';

  return (
    <div
      className={`inline-flex items-center p-1 rounded-xl border shrink-0 min-h-[40px] ${containerTheme} ${className}`}
      role="group"
      aria-label="Global Grid and List View Toggle"
      data-view-mode={mode}
    >
      <button
        type="button"
        onClick={() => onChange('grid')}
        aria-pressed={mode === 'grid'}
        className={`flex items-center justify-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black transition-all whitespace-nowrap ${
          mode === 'grid' ? activeBtnTheme : inactiveBtnTheme
        }`}
        title={lang === 'ur' ? 'گرڈ ویو (Grid View)' : 'Grid View'}
      >
        <LayoutGrid size={14} className="shrink-0" />
        {!compact && <span>{lang === 'ur' ? 'گرڈ' : 'Grid'}</span>}
      </button>
      <button
        type="button"
        onClick={() => onChange('list')}
        aria-pressed={mode === 'list'}
        className={`flex items-center justify-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-black transition-all whitespace-nowrap ${
          mode === 'list' ? activeBtnTheme : inactiveBtnTheme
        }`}
        title={lang === 'ur' ? 'لسٹ ویو (List View)' : 'List View'}
      >
        <List size={14} className="shrink-0" />
        {!compact && <span>{lang === 'ur' ? 'لسٹ' : 'List'}</span>}
      </button>
    </div>
  );
};
