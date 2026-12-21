import { StorageService } from './storage';

export type AppThemeMode = 'day' | 'night';

const THEME_STORAGE_KEY = 'gps_chambai_theme_mode_v1';
const LAST_DAY_CUSTOMIZATION_MODE_KEY = 'gps_chambai_last_day_preset_v1';

function hasDom(): boolean {
  return typeof document !== 'undefined' && typeof document.documentElement !== 'undefined';
}

function getSystemPreferredTheme(): AppThemeMode {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
    }
  } catch {
    // ignore matchMedia errors in non-browser environments
  }
  return 'day';
}

export const ThemeService = {
  STORAGE_KEY: THEME_STORAGE_KEY,

  /** Returns whether the user has explicitly chosen Day or Night mode. */
  hasExplicitPreference(): boolean {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'day' || saved === 'night';
    } catch {
      return false;
    }
  },

  /** Reads persisted Day/Night mode, falling back to saved customization or OS preference. */
  getThemeMode(): AppThemeMode {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'day' || saved === 'night') {
        return saved;
      }
    } catch {
      // ignore storage read errors
    }

    try {
      const custom = StorageService.getCustomization();
      if (custom.themeMode === 'dark') {
        return 'night';
      }
      if (
        custom.themeMode === 'light' ||
        custom.themeMode === 'emerald' ||
        custom.themeMode === 'royal'
      ) {
        return 'day';
      }
    } catch {
      // ignore
    }

    return getSystemPreferredTheme();
  },

  /** Applies Day/Night tokens, Tailwind dark class, data-theme attribute, and meta theme-color. */
  applyThemeToDocument(mode: AppThemeMode): void {
    if (!hasDom()) return;
    const isNight = mode === 'night';
    const root = document.documentElement;
    root.classList.toggle('dark', isNight);
    root.setAttribute('data-theme', mode);
    root.style.colorScheme = isNight ? 'dark' : 'light';

    try {
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', isNight ? '#090D16' : '#046C4E');
      }
    } catch {
      // ignore
    }
  },

  /** Sets explicit Day/Night preference, syncs customization storage, and broadcasts globally. */
  setThemeMode(mode: AppThemeMode, options?: { syncCustomization?: boolean }): AppThemeMode {
    const syncCustomization = options?.syncCustomization !== false;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }

    this.applyThemeToDocument(mode);

    if (syncCustomization) {
      try {
        const current = StorageService.getCustomization();
        if (mode === 'night') {
          if (current.themeMode && current.themeMode !== 'dark') {
            try {
              localStorage.setItem(LAST_DAY_CUSTOMIZATION_MODE_KEY, current.themeMode);
            } catch {
              // ignore
            }
          }
          if (current.themeMode !== 'dark') {
            StorageService.saveCustomization({
              ...current,
              themeMode: 'dark',
            });
          }
        } else {
          let restorePreset: 'emerald' | 'light' | 'royal' | 'custom' = 'emerald';
          try {
            const lastDay = localStorage.getItem(LAST_DAY_CUSTOMIZATION_MODE_KEY);
            if (
              lastDay === 'emerald' ||
              lastDay === 'light' ||
              lastDay === 'royal' ||
              lastDay === 'custom'
            ) {
              restorePreset = lastDay;
            }
          } catch {
            // ignore
          }
          if (current.themeMode === 'dark') {
            StorageService.saveCustomization({
              ...current,
              themeMode: restorePreset,
              headerBgColor:
                current.headerBgColor === '#090d16' ? '#046C4E' : current.headerBgColor,
              homeBgColor: current.homeBgColor === '#0f172a' ? '#F4F5F8' : current.homeBgColor,
            });
          }
        }
      } catch {
        // ignore customization sync errors
      }
    }

    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gps-theme-changed', { detail: { mode } }));
      }
    } catch {
      // ignore
    }

    return mode;
  },

  /** Toggles between Day and Night mode globally. */
  toggleThemeMode(): AppThemeMode {
    const current = this.getThemeMode();
    return this.setThemeMode(current === 'night' ? 'day' : 'night');
  },

  /** Syncs ThemeService when user picks a theme preset inside Customize/Profile settings. */
  syncFromCustomization(themeMode?: string): AppThemeMode {
    const next: AppThemeMode = themeMode === 'dark' ? 'night' : 'day';
    return this.setThemeMode(next, { syncCustomization: false });
  },

  /** Initializes global theme on mount and attaches optional OS preference listener if unset. */
  initTheme(): () => void {
    const initialMode = this.getThemeMode();
    this.applyThemeToDocument(initialMode);

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {};
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (e: MediaQueryListEvent) => {
      // Never override explicit user preference
      if (!this.hasExplicitPreference()) {
        const mode: AppThemeMode = e.matches ? 'night' : 'day';
        this.applyThemeToDocument(mode);
        window.dispatchEvent(new CustomEvent('gps-theme-changed', { detail: { mode } }));
      }
    };

    try {
      mediaQuery.addEventListener('change', onSystemChange);
      return () => mediaQuery.removeEventListener('change', onSystemChange);
    } catch {
      return () => {};
    }
  },
};
