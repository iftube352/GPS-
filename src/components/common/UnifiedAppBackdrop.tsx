import React from 'react';
import { AppCustomizationSettings, DashboardDesignStyleId, DashboardWallpaperConfig } from '../../types';
import {
  DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
  normalizeDashboardDesignStyleId,
  resolveDashboardDesignTheme,
  resolveDashboardPreset,
} from '../../data/dashboardWallpaperPresets';
import { ThemeBackdropScene } from '../modules/DashboardModule';

interface UnifiedAppBackdropProps {
  customization: AppCustomizationSettings;
  isDarkTheme?: boolean;
}

/**
 * Full-app unified wallpaper & scene layer behind Dashboard, Home Screen, Other Module,
 * and every inner module screen when "Same Background Everywhere" is active.
 */
export const UnifiedAppBackdrop: React.FC<UnifiedAppBackdropProps> = ({
  customization,
  isDarkTheme = false,
}) => {
  const wpConfig: DashboardWallpaperConfig = {
    ...DEFAULT_DASHBOARD_WALLPAPER_CONFIG,
    ...(customization.dashboardWallpaperConfig || {}),
  };

  if (wpConfig.applyBackgroundEverywhere === false) {
    return null;
  }

  const styleId: DashboardDesignStyleId = normalizeDashboardDesignStyleId(
    wpConfig.designStyleId
  );
  const designTheme = resolveDashboardDesignTheme(styleId);
  const activePreset = resolveDashboardPreset(wpConfig.presetId, styleId);
  const customWallpaperUrl =
    wpConfig.url ||
    customization.dashboardWallpaperUrl ||
    customization.homeWallpaperUrl ||
    customization.appWallpaperUrl ||
    '';

  const useThemeDefaultScene =
    !customWallpaperUrl && (!wpConfig.presetId || wpConfig.presetId === 'theme_default');

  const darkDefaultBackground =
    'radial-gradient(circle at 20% 15%, rgba(16, 185, 129, 0.22) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(56, 189, 248, 0.16) 0%, transparent 48%), linear-gradient(180deg, #070B14 0%, #0F172A 55%, #07221B 100%)';

  return (
    <div
      data-testid="unified-app-backdrop"
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        background:
          isDarkTheme && useThemeDefaultScene
            ? darkDefaultBackground
            : activePreset.cssBackground,
      }}
    >
      {useThemeDefaultScene && <ThemeBackdropScene sceneType={designTheme.sceneType} />}

      {customWallpaperUrl && (
        <img
          src={customWallpaperUrl}
          alt=""
          style={{
            objectFit: wpConfig.fit || 'cover',
            filter: `blur(${wpConfig.blur ?? 0}px) brightness(${wpConfig.brightness ?? 100}%)`,
            opacity: (wpConfig.opacity ?? 100) / 100,
          }}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      )}

      {/* Subtle tint scrim ensuring crisp legibility in Day & Night modes */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundColor: isDarkTheme ? '#020617' : wpConfig.overlayColor || '#0f172a',
          opacity: isDarkTheme
            ? useThemeDefaultScene
              ? 0.22
              : Math.max(0.32, (wpConfig.overlayOpacity ?? 4) / 100)
            : (wpConfig.overlayOpacity ?? 4) / 100,
        }}
      />
    </div>
  );
};
