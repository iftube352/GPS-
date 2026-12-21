import React from 'react';
import { RegisteredFont } from '../../services/fontManager';
import { CustomFontService } from '../../services/customFontService';

export interface ModuleFontSelectorProps {
  label: string;
  labelUr?: string;
  value?: string;
  fonts: RegisteredFont[];
  defaultLabel?: string;
  preferUrduFirst?: boolean;
  onChange: (fontId: string | undefined) => void;
  testId?: string;
}

/**
 * ModuleFontSelector — Reusable grouped font dropdown sourcing all actual fonts
 * from My Fonts (Urdu/RTL & English/Display) + User Imported fonts, with eager loading.
 */
export const ModuleFontSelector: React.FC<ModuleFontSelectorProps> = ({
  label,
  labelUr,
  value,
  fonts,
  defaultLabel = 'Default (Inherit Global)',
  preferUrduFirst = false,
  onChange,
  testId,
}) => {
  const myFontsUrdu = fonts.filter((f) => f.source === 'my_fonts_folder' && f.supportsUrdu);
  const myFontsOther = fonts.filter((f) => f.source === 'my_fonts_folder' && !f.supportsUrdu);
  const importedFonts = fonts.filter((f) => f.source === 'user_uploaded');

  const handleSelect = (raw: string) => {
    const nextId = raw || undefined;
    if (nextId) {
      void CustomFontService.ensureFontLoaded(nextId);
    }
    onChange(nextId);
  };

  const renderGroup = (title: string, items: RegisteredFont[]) => {
    if (items.length === 0) return null;
    return (
      <optgroup label={title}>
        {items.map((f) => (
          <option key={f.id} value={f.id}>
            {f.displayName} — {f.originalFileName} (.{f.format.toUpperCase()})
          </option>
        ))}
      </optgroup>
    );
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-black text-slate-700 dark:text-slate-200 truncate">
          {label}
        </label>
        {labelUr && (
          <span
            dir="rtl"
            lang="ur"
            className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 font-urdu shrink-0"
          >
            {labelUr}
          </span>
        )}
      </div>
      <select
        data-testid={testId}
        value={value || ''}
        onChange={(e) => handleSelect(e.target.value)}
        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
      >
        <option value="">{defaultLabel}</option>
        {preferUrduFirst ? (
          <>
            {renderGroup(`My Fonts — Urdu & RTL (${myFontsUrdu.length})`, myFontsUrdu)}
            {renderGroup(`My Fonts — English & Display (${myFontsOther.length})`, myFontsOther)}
            {renderGroup(`Imported Custom Fonts (${importedFonts.length})`, importedFonts)}
          </>
        ) : (
          <>
            {renderGroup(`My Fonts — English & Display (${myFontsOther.length})`, myFontsOther)}
            {renderGroup(`My Fonts — Urdu & RTL (${myFontsUrdu.length})`, myFontsUrdu)}
            {renderGroup(`Imported Custom Fonts (${importedFonts.length})`, importedFonts)}
          </>
        )}
      </select>
    </div>
  );
};
