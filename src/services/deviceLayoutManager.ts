import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DeviceFrameMode } from '../types';

export const MOBILE_MODE = 'mobile' as const;
export const TABLET_MODE = 'tablet' as const;
export const DESKTOP_MODE = 'desktop' as const;

export type DeviceLayoutMode =
  | typeof MOBILE_MODE
  | typeof TABLET_MODE
  | typeof DESKTOP_MODE;

export type DeviceModeToken = 'MOBILE_MODE' | 'TABLET_MODE' | 'DESKTOP_MODE';

export interface DeviceEnvironmentInfo {
  screenWidth: number;
  screenHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  pixelRatio: number;
  orientation: 'portrait' | 'landscape';
  detectedCategory: DeviceLayoutMode;
}

export interface DeviceLayoutConfig {
  mode: DeviceLayoutMode;
  modeToken: DeviceModeToken;
  labelEn: string;
  labelUr: string;
  activeBadgeEn: string;
  activeBadgeUr: string;
  descriptionEn: string;
  descriptionUr: string;
  homeGridCols: number;
  homeListCols: number;
  cardGridCols: number;
  statGridCols: number;
  formGridCols: number;
  showDesktopSidebar: boolean;
  targetMinWidthPx: number;
  maxShellWidthPx: number;
  contentPaddingPx: number;
}

interface StoredDeviceModeRecord {
  mode: DeviceLayoutMode;
  isUserSelected: boolean;
  scaleFitOnSmallScreen: boolean;
  sidebarCollapsed: boolean;
  updatedAt: string;
}

const STORAGE_KEY = 'gps_chambai_device_layout_mode_v1';

export function normalizeDeviceMode(
  raw?: DeviceFrameMode | string | null
): DeviceLayoutMode {
  if (raw === 'tablet' || raw === 'TABLET_MODE') return TABLET_MODE;
  if (raw === 'desktop' || raw === 'full' || raw === 'DESKTOP_MODE') return DESKTOP_MODE;
  return MOBILE_MODE;
}

export function detectDeviceEnvironment(): DeviceEnvironmentInfo {
  if (typeof window === 'undefined') {
    return {
      screenWidth: 390,
      screenHeight: 844,
      viewportWidth: 390,
      viewportHeight: 844,
      pixelRatio: 2,
      orientation: 'portrait',
      detectedCategory: MOBILE_MODE,
    };
  }

  const viewportWidth = Math.max(320, Math.round(window.innerWidth || 390));
  const viewportHeight = Math.max(320, Math.round(window.innerHeight || 844));
  const screenWidth = Math.max(
    viewportWidth,
    Math.round(window.screen?.width || viewportWidth)
  );
  const screenHeight = Math.max(
    viewportHeight,
    Math.round(window.screen?.height || viewportHeight)
  );
  const pixelRatio = Number((window.devicePixelRatio || 1).toFixed(2));
  const orientation: 'portrait' | 'landscape' =
    viewportWidth > viewportHeight ? 'landscape' : 'portrait';

  // Intelligent default detection based on available window / device width
  let detectedCategory: DeviceLayoutMode = MOBILE_MODE;
  if (viewportWidth >= 1024) {
    detectedCategory = DESKTOP_MODE;
  } else if (viewportWidth >= 640) {
    detectedCategory = TABLET_MODE;
  } else {
    detectedCategory = MOBILE_MODE;
  }

  return {
    screenWidth,
    screenHeight,
    viewportWidth,
    viewportHeight,
    pixelRatio,
    orientation,
    detectedCategory,
  };
}

export const DEVICE_LAYOUT_CONFIGS: Record<DeviceLayoutMode, DeviceLayoutConfig> = {
  mobile: {
    mode: MOBILE_MODE,
    modeToken: 'MOBILE_MODE',
    labelEn: 'Mobile',
    labelUr: 'موبائل',
    activeBadgeEn: 'Mobile: Active',
    activeBadgeUr: 'موبائل: فعال',
    descriptionEn: 'Smartphone single-column & compact card layout',
    descriptionUr: 'اسمارٹ فون سنگل کالم اور کومپیکٹ لے آؤٹ',
    homeGridCols: 2,
    homeListCols: 1,
    cardGridCols: 1,
    statGridCols: 2,
    formGridCols: 1,
    showDesktopSidebar: false,
    targetMinWidthPx: 360,
    maxShellWidthPx: 430,
    contentPaddingPx: 10,
  },
  tablet: {
    mode: TABLET_MODE,
    modeToken: 'TABLET_MODE',
    labelEn: 'Tablet',
    labelUr: 'ٹیبلٹ',
    activeBadgeEn: 'Tablet: Active',
    activeBadgeUr: 'ٹیبلٹ: فعال',
    descriptionEn: 'Tablet multi-column workspace, expanded cards & wider tables',
    descriptionUr: 'ٹیبلٹ ملٹی کالم لے آؤٹ، کشادہ کارڈز اور چوڑے ٹیبلز',
    homeGridCols: 3,
    homeListCols: 2,
    cardGridCols: 2,
    statGridCols: 4,
    formGridCols: 2,
    showDesktopSidebar: false,
    targetMinWidthPx: 740,
    maxShellWidthPx: 960,
    contentPaddingPx: 16,
  },
  desktop: {
    mode: DESKTOP_MODE,
    modeToken: 'DESKTOP_MODE',
    labelEn: 'Desktop',
    labelUr: 'ڈیسک ٹاپ',
    activeBadgeEn: 'Desktop: Active',
    activeBadgeUr: 'ڈیسک ٹاپ: فعال',
    descriptionEn: 'Desktop dashboard with left navigation sidebar & multi-column data grids',
    descriptionUr: 'ڈیسک ٹاپ ڈیش بورڈ، بائیں نیویگیشن سائیڈ بار اور ملٹی کالم گرڈز',
    homeGridCols: 4,
    homeListCols: 2,
    cardGridCols: 3,
    statGridCols: 5,
    formGridCols: 3,
    showDesktopSidebar: true,
    targetMinWidthPx: 1060,
    maxShellWidthPx: 1600,
    contentPaddingPx: 20,
  },
};

export const DeviceLayoutManager = {
  loadPersistedRecord(): StoredDeviceModeRecord {
    const env = detectDeviceEnvironment();
    if (typeof window === 'undefined') {
      return {
        mode: MOBILE_MODE,
        isUserSelected: false,
        scaleFitOnSmallScreen: true,
        sidebarCollapsed: false,
        updatedAt: new Date().toISOString(),
      };
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredDeviceModeRecord>;
        if (parsed && parsed.mode) {
          const normalized = normalizeDeviceMode(parsed.mode);
          if (parsed.isUserSelected) {
            return {
              mode: normalized,
              isUserSelected: true,
              scaleFitOnSmallScreen: parsed.scaleFitOnSmallScreen ?? true,
              sidebarCollapsed: parsed.sidebarCollapsed ?? false,
              updatedAt: parsed.updatedAt || new Date().toISOString(),
            };
          }
        }
      }
    } catch {
      // Fallback to intelligent hardware detection
    }

    return {
      mode: env.detectedCategory,
      isUserSelected: false,
      scaleFitOnSmallScreen: true,
      sidebarCollapsed: false,
      updatedAt: new Date().toISOString(),
    };
  },

  savePersistedRecord(record: StoredDeviceModeRecord): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore quota errors
    }
    this.applyModeToDocument(record.mode);
    window.dispatchEvent(
      new CustomEvent('gps-device-layout-changed', { detail: record })
    );
  },

  applyModeToDocument(mode: DeviceLayoutMode): void {
    if (typeof document === 'undefined') return;
    const cfg = DEVICE_LAYOUT_CONFIGS[mode];
    const root = document.documentElement;
    root.setAttribute('data-device-mode', mode);
    root.setAttribute('data-layout-token', cfg.modeToken);
    root.style.setProperty('--device-home-cols', String(cfg.homeGridCols));
    root.style.setProperty('--device-card-cols', String(cfg.cardGridCols));
    root.style.setProperty('--device-stat-cols', String(cfg.statGridCols));
    root.style.setProperty('--device-form-cols', String(cfg.formGridCols));
    root.style.setProperty('--device-content-padding', `${cfg.contentPaddingPx}px`);
  },

  getConfig(mode: DeviceLayoutMode): DeviceLayoutConfig {
    return DEVICE_LAYOUT_CONFIGS[normalizeDeviceMode(mode)];
  },
};

export interface DeviceLayoutContextValue {
  deviceMode: DeviceLayoutMode;
  modeToken: DeviceModeToken;
  config: DeviceLayoutConfig;
  environment: DeviceEnvironmentInfo;
  isUserSelected: boolean;
  scaleFitOnSmallScreen: boolean;
  sidebarCollapsed: boolean;
  effectiveScale: number;
  isScaledToFit: boolean;
  setDeviceMode: (mode: DeviceFrameMode) => void;
  setScaleFitOnSmallScreen: (fit: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
  resetToAutoDetectedMode: () => void;
}

const DeviceLayoutContext = createContext<DeviceLayoutContextValue | null>(null);

export const DeviceLayoutProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [record, setRecord] = useState<StoredDeviceModeRecord>(() =>
    DeviceLayoutManager.loadPersistedRecord()
  );
  const [environment, setEnvironment] = useState<DeviceEnvironmentInfo>(() =>
    detectDeviceEnvironment()
  );

  // Sync DOM attributes on mount and mode change
  useEffect(() => {
    DeviceLayoutManager.applyModeToDocument(record.mode);
  }, [record.mode]);

  // Listen to window resize and orientation changes for live screen detection
  useEffect(() => {
    const handleResize = () => {
      const nextEnv = detectDeviceEnvironment();
      setEnvironment(nextEnv);
      setRecord((prev) => {
        if (!prev.isUserSelected && prev.mode !== nextEnv.detectedCategory) {
          const updated: StoredDeviceModeRecord = {
            ...prev,
            mode: nextEnv.detectedCategory,
            updatedAt: new Date().toISOString(),
          };
          DeviceLayoutManager.applyModeToDocument(updated.mode);
          return updated;
        }
        return prev;
      });
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const setDeviceMode = useCallback((rawMode: DeviceFrameMode) => {
    const nextMode = normalizeDeviceMode(rawMode);
    setRecord((prev) => {
      const next: StoredDeviceModeRecord = {
        ...prev,
        mode: nextMode,
        isUserSelected: true,
        updatedAt: new Date().toISOString(),
      };
      DeviceLayoutManager.savePersistedRecord(next);
      return next;
    });
  }, []);

  const setScaleFitOnSmallScreen = useCallback((fit: boolean) => {
    setRecord((prev) => {
      const next: StoredDeviceModeRecord = {
        ...prev,
        scaleFitOnSmallScreen: fit,
        updatedAt: new Date().toISOString(),
      };
      DeviceLayoutManager.savePersistedRecord(next);
      return next;
    });
  }, []);

  const setSidebarCollapsed = useCallback(
    (collapsedOrUpdater: boolean | ((prev: boolean) => boolean)) => {
      setRecord((prev) => {
        const nextCollapsed =
          typeof collapsedOrUpdater === 'function'
            ? collapsedOrUpdater(prev.sidebarCollapsed)
            : collapsedOrUpdater;
        const next: StoredDeviceModeRecord = {
          ...prev,
          sidebarCollapsed: nextCollapsed,
          updatedAt: new Date().toISOString(),
        };
        DeviceLayoutManager.savePersistedRecord(next);
        return next;
      });
    },
    []
  );

  const resetToAutoDetectedMode = useCallback(() => {
    const env = detectDeviceEnvironment();
    setEnvironment(env);
    const next: StoredDeviceModeRecord = {
      mode: env.detectedCategory,
      isUserSelected: false,
      scaleFitOnSmallScreen: true,
      sidebarCollapsed: false,
      updatedAt: new Date().toISOString(),
    };
    setRecord(next);
    DeviceLayoutManager.savePersistedRecord(next);
  }, []);

  const config = DEVICE_LAYOUT_CONFIGS[record.mode];

  // When running on a physical screen narrower than the target mode's workspace width
  // (e.g., selecting Tablet or Desktop View on a phone), compute responsive fit scale
  const { effectiveScale, isScaledToFit } = useMemo(() => {
    if (record.mode === MOBILE_MODE) {
      return { effectiveScale: 1, isScaledToFit: false };
    }
    const targetW = config.targetMinWidthPx;
    if (environment.viewportWidth < targetW) {
      if (record.scaleFitOnSmallScreen) {
        const ratio = Number(
          Math.max(0.36, Math.min(1, environment.viewportWidth / targetW)).toFixed(4)
        );
        return { effectiveScale: ratio, isScaledToFit: ratio < 0.99 };
      }
      return { effectiveScale: 1, isScaledToFit: false };
    }
    return { effectiveScale: 1, isScaledToFit: false };
  }, [record.mode, record.scaleFitOnSmallScreen, config.targetMinWidthPx, environment.viewportWidth]);

  const contextValue = useMemo<DeviceLayoutContextValue>(
    () => ({
      deviceMode: record.mode,
      modeToken: config.modeToken,
      config,
      environment,
      isUserSelected: record.isUserSelected,
      scaleFitOnSmallScreen: record.scaleFitOnSmallScreen,
      sidebarCollapsed: record.sidebarCollapsed,
      effectiveScale,
      isScaledToFit,
      setDeviceMode,
      setScaleFitOnSmallScreen,
      setSidebarCollapsed,
      resetToAutoDetectedMode,
    }),
    [
      record.mode,
      record.isUserSelected,
      record.scaleFitOnSmallScreen,
      record.sidebarCollapsed,
      config,
      environment,
      effectiveScale,
      isScaledToFit,
      setDeviceMode,
      setScaleFitOnSmallScreen,
      setSidebarCollapsed,
      resetToAutoDetectedMode,
    ]
  );

  return React.createElement(
    DeviceLayoutContext.Provider,
    { value: contextValue },
    children
  );
};

export function useDeviceLayout(): DeviceLayoutContextValue {
  const ctx = useContext(DeviceLayoutContext);
  if (!ctx) {
    const env = detectDeviceEnvironment();
    const cfg = DEVICE_LAYOUT_CONFIGS[MOBILE_MODE];
    return {
      deviceMode: MOBILE_MODE,
      modeToken: 'MOBILE_MODE',
      config: cfg,
      environment: env,
      isUserSelected: false,
      scaleFitOnSmallScreen: true,
      sidebarCollapsed: false,
      effectiveScale: 1,
      isScaledToFit: false,
      setDeviceMode: () => {},
      setScaleFitOnSmallScreen: () => {},
      setSidebarCollapsed: () => {},
      resetToAutoDetectedMode: () => {},
    };
  }
  return ctx;
}
