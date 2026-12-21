import React, { useEffect, useState } from 'react';
import { Bold, RotateCcw } from 'lucide-react';
import { FontManager, RegisteredFont } from '../../services/fontManager';

export interface FontStyleToolbarProps {
  /** Whether bold is currently applied */
  isBold: boolean;
  /** Toggle bold on/off */
  onToggleBold: (nextBold: boolean) => void;
  /** Current font size in points (pt) */
  fontSizePt: number;
  /** Whether fontSizePt is a custom value (not default/auto) */
  hasCustomSize?: boolean;
  /** Callback when font size changes (in pt) */
  onChangeFontSizePt: (nextPt: number) => void;
  /** Optional reset size callback */
  onResetSize?: () => void;
  /** Minimum allowed size in pt (default 8) */
  minPt?: number;
  /** Maximum allowed size in pt (default 36) */
  maxPt?: number;
  /** Step increment/decrement in pt (default 1) */
  stepPt?: number;
  /** Optional active font to detect whether a dedicated bold variant file exists */
  selectedFont?: RegisteredFont | null;
  /** Optional list of all fonts to search for a matching bold variant file */
  allFonts?: RegisteredFont[];
  /** Label shown above or beside the controls */
  label?: string;
  /** Compact mode for inline bars */
  compact?: boolean;
  /** Optional test ID prefix */
  testIdPrefix?: string;
}

export const FontStyleToolbar: React.FC<FontStyleToolbarProps> = ({
  isBold,
  onToggleBold,
  fontSizePt,
  hasCustomSize = true,
  onChangeFontSizePt,
  onResetSize,
  minPt = 8,
  maxPt = 36,
  stepPt = 1,
  selectedFont,
  allFonts = [],
  label,
  compact = false,
  testIdPrefix = 'font-style-toolbar',
}) => {
  const [inputValue, setInputValue] = useState<string>(String(fontSizePt));

  useEffect(() => {
    setInputValue(String(fontSizePt));
  }, [fontSizePt]);

  const boldVariantFont =
    isBold && selectedFont && allFonts.length > 0
      ? FontManager.findBoldVariantFont(selectedFont, allFonts)
      : undefined;

  const clampPt = (val: number) => {
    if (!Number.isFinite(val)) return fontSizePt;
    const rounded = Math.round(val * 2) / 2;
    return Math.max(minPt, Math.min(maxPt, rounded));
  };

  const handleDecrease = () => {
    const next = clampPt(fontSizePt - stepPt);
    onChangeFontSizePt(next);
  };

  const handleIncrease = () => {
    const next = clampPt(fontSizePt + stepPt);
    onChangeFontSizePt(next);
  };

  const commitManualInput = (raw: string) => {
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) {
      setInputValue(String(fontSizePt));
      return;
    }
    const clamped = clampPt(parsed);
    setInputValue(String(clamped));
    onChangeFontSizePt(clamped);
  };

  const canDecrease = fontSizePt > minPt;
  const canIncrease = fontSizePt < maxPt;

  return (
    <div
      data-testid={testIdPrefix}
      className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/70 ${
        compact ? 'px-2.5 py-1.5' : 'p-2.5'
      } space-y-1.5`}
    >
      {label && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {label}
          </span>
          {isBold && (
            <span
              data-testid={`${testIdPrefix}-bold-badge`}
              className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300"
            >
              {boldVariantFont
                ? `Bold File: ${boldVariantFont.displayName}`
                : 'Bold Active (Weight 700)'}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {/* Functional Bold (B) Button with Active/Inactive Visual State */}
        <button
          type="button"
          data-testid={`${testIdPrefix}-bold-btn`}
          aria-pressed={isBold}
          onClick={() => onToggleBold(!isBold)}
          title={
            isBold
              ? 'Bold is ON — Click to turn Bold OFF'
              : 'Bold is OFF — Click to make text Bold'
          }
          className={`inline-flex items-center justify-center gap-1 rounded-xl border font-black transition-all select-none cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
          } ${
            isBold
              ? 'bg-slate-900 dark:bg-emerald-600 border-slate-900 dark:border-emerald-500 text-white shadow-sm ring-2 ring-emerald-500/40'
              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-700'
          }`}
        >
          <Bold size={14} strokeWidth={3} />
          <span>B</span>
          {!compact && (
            <span
              className={`text-[9px] uppercase px-1.5 py-0.5 rounded ${
                isBold
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {isBold ? 'ON' : 'OFF'}
            </span>
          )}
        </button>

        {/* Functional Font Size Stepper: A−  [ 12 ] pt  A+ */}
        <div
          className="inline-flex items-center rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 overflow-hidden shadow-2xs"
          role="group"
          aria-label="Font size in points"
        >
          <button
            type="button"
            data-testid={`${testIdPrefix}-size-dec-btn`}
            disabled={!canDecrease}
            onClick={handleDecrease}
            title={`Decrease font size (${minPt}–${maxPt} pt)`}
            className={`font-black transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
            } text-slate-800 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border-r border-slate-200 dark:border-slate-700`}
          >
            A−
          </button>

          <div className="inline-flex items-center px-1.5 gap-0.5 bg-slate-50/70 dark:bg-slate-800/60">
            <input
              type="number"
              inputMode="decimal"
              min={minPt}
              max={maxPt}
              step={stepPt}
              value={inputValue}
              data-testid={`${testIdPrefix}-size-input`}
              aria-label="Font size in points"
              onChange={(e) => {
                setInputValue(e.target.value);
                const parsed = parseFloat(e.target.value);
                if (Number.isFinite(parsed) && parsed >= minPt && parsed <= maxPt) {
                  onChangeFontSizePt(clampPt(parsed));
                }
              }}
              onBlur={(e) => commitManualInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className={`w-12 text-center bg-transparent font-black text-slate-900 dark:text-white focus:outline-none ${
                compact ? 'text-xs py-1' : 'text-xs py-1.5'
              }`}
            />
            <span className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 pr-1 select-none">
              pt
            </span>
          </div>

          <button
            type="button"
            data-testid={`${testIdPrefix}-size-inc-btn`}
            disabled={!canIncrease}
            onClick={handleIncrease}
            title={`Increase font size (${minPt}–${maxPt} pt)`}
            className={`font-black transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
            } text-slate-800 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border-l border-slate-200 dark:border-slate-700`}
          >
            A+
          </button>
        </div>

        {/* Limits hint + optional Reset */}
        {!compact && (
          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            ({minPt}–{maxPt} pt)
          </span>
        )}

        {hasCustomSize && onResetSize && (
          <button
            type="button"
            onClick={onResetSize}
            title="Reset font size to default"
            className="px-2 py-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-700 hover:bg-rose-100 hover:text-rose-700 text-slate-700 dark:text-slate-200 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw size={11} />
            <span>Auto</span>
          </button>
        )}
      </div>
    </div>
  );
};
