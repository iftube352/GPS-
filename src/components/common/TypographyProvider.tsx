import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { AppTypographyState } from '../../types';
import { FontLoader, FontManager, FontRegistry, RegisteredFont } from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';

interface TypographyContextValue {
  typography: AppTypographyState;
  allFonts: RegisteredFont[];
  refreshTypography: () => void;
}

const TypographyContext = createContext<TypographyContextValue>({
  typography: FontManager.getTypographyState(),
  allFonts: [],
  refreshTypography: () => {},
});

export const useTypography = () => useContext(TypographyContext);

/**
 * TypographyProvider — Initializes My Fonts + user-uploaded fonts, applies global
 * CSS variables on boot and on any typography update, and exposes live typography state
 * to all nested React components.
 */
export const TypographyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [typography, setTypography] = useState<AppTypographyState>(() =>
    FontManager.getTypographyState()
  );
  const [allFonts, setAllFonts] = useState<RegisteredFont[]>(() =>
    CustomFontService.getAllAvailableFonts()
  );

  const syncAndApply = useCallback(() => {
    const nextState = FontManager.getTypographyState();
    const fonts = CustomFontService.getAllAvailableFonts();
    setTypography(nextState);
    setAllFonts(fonts);

    // Register all My Fonts @font-face rules
    FontLoader.registerAllProjectFontFaces(FontRegistry.getProjectFonts());

    // Eagerly ensure all actively referenced global & module fonts are loaded
    const referencedIds = new Set<string>();
    Object.values(nextState.global).forEach((slot) => {
      if (slot?.fontId) referencedIds.add(slot.fontId);
    });
    Object.values(nextState.modules).forEach((mod) => {
      if (!mod?.enabled) return;
      [
        mod.fontId,
        mod.urduFontId,
        mod.englishFontId,
        mod.headingFontId,
        mod.bodyFontId,
        mod.buttonFontId,
      ].forEach((id) => {
        if (id) referencedIds.add(id);
      });
    });

    referencedIds.forEach((id) => {
      void CustomFontService.ensureFontLoaded(id);
    });

    FontManager.applyGlobalTypographyToDocument(
      nextState,
      fonts,
      CustomFontService.getFontPreferences()
    );
  }, []);

  useEffect(() => {
    FontManager.initProjectFonts();
    syncAndApply();

    const onUpdate = () => syncAndApply();
    window.addEventListener('gps-typography-updated', onUpdate);
    window.addEventListener('gps-custom-fonts-updated', onUpdate);
    window.addEventListener('gps-customization-updated', onUpdate);
    return () => {
      window.removeEventListener('gps-typography-updated', onUpdate);
      window.removeEventListener('gps-custom-fonts-updated', onUpdate);
      window.removeEventListener('gps-customization-updated', onUpdate);
    };
  }, [syncAndApply]);

  const value = useMemo(
    () => ({
      typography,
      allFonts,
      refreshTypography: syncAndApply,
    }),
    [typography, allFonts, syncAndApply]
  );

  return <TypographyContext.Provider value={value}>{children}</TypographyContext.Provider>;
};

/**
 * ModuleTypographyScope — Wraps the active module container with isolated CSS custom
 * properties and scoped attributes so module-specific typography NEVER leaks into
 * other modules or overrides icons/code/math fonts.
 */
export const ModuleTypographyScope: React.FC<{
  moduleId: string;
  children: React.ReactNode;
}> = ({ moduleId, children }) => {
  const { typography, allFonts } = useTypography();

  const scoped = useMemo(
    () => FontManager.buildModuleScopedStyle(moduleId, typography, allFonts),
    [moduleId, typography, allFonts]
  );

  useEffect(() => {
    if (!scoped.enabled || scoped.activeFontIds.length === 0) return;
    scoped.activeFontIds.forEach((id) => {
      void CustomFontService.ensureFontLoaded(id);
    });
  }, [scoped.enabled, scoped.activeFontIds]);

  const modCfg = typography.modules[moduleId];
  const hasDirection = Boolean(
    scoped.enabled && modCfg?.direction && modCfg.direction !== 'inherit'
  );

  return (
    <div
      data-typography-module={moduleId}
      data-mod-typography-enabled={scoped.enabled ? 'true' : 'false'}
      data-mod-has-heading-size={scoped.enabled && modCfg?.headingSize ? 'true' : 'false'}
      data-mod-has-body-size={scoped.enabled && modCfg?.bodySize ? 'true' : 'false'}
      data-mod-has-button-size={scoped.enabled && modCfg?.buttonSize ? 'true' : 'false'}
      data-mod-has-color={scoped.enabled && modCfg?.textColor ? 'true' : 'false'}
      data-mod-has-align={
        scoped.enabled && modCfg?.textAlign && modCfg.textAlign !== 'inherit' ? 'true' : 'false'
      }
      data-mod-has-weight={
        scoped.enabled && (modCfg?.bold || modCfg?.fontWeight) ? 'true' : 'false'
      }
      data-mod-has-italic={scoped.enabled && modCfg?.italic ? 'true' : 'false'}
      data-mod-has-underline={scoped.enabled && modCfg?.underline ? 'true' : 'false'}
      dir={hasDirection ? (modCfg?.direction as 'ltr' | 'rtl') : undefined}
      style={scoped.enabled ? (scoped.style as React.CSSProperties) : undefined}
      className="gps-module-typography-scope min-h-full"
    >
      {children}
    </div>
  );
};
