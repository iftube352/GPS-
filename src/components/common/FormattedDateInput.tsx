import React, { useRef } from 'react';
import { Calendar } from 'lucide-react';
import { DateFormatter } from '../../utils/dateFormatter';

export interface FormattedDateInputProps {
  value: string;
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  title?: string;
  placeholder?: string;
  className?: string;
  iconSize?: number;
  hideIcon?: boolean;
  'aria-label'?: string;
  'data-testid'?: string;
}

/**
 * Date Picker wrapper that stores/emits canonical ISO-8601 `YYYY-MM-DD`
 * while always displaying the chosen date in mandatory `dd-MMM-yyyy`
 * (e.g., `25-Mar-2026`) regardless of Urdu, Pashto, or English interface mode.
 */
export const FormattedDateInput: React.FC<FormattedDateInputProps> = ({
  value,
  onChange,
  min,
  max,
  disabled = false,
  required = false,
  id,
  name,
  title,
  placeholder = 'dd-MMM-yyyy',
  className = '',
  iconSize = 14,
  hideIcon = false,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isoVal = DateFormatter.toIsoDate(value) || '';
  const displayText = isoVal ? DateFormatter.format(isoVal, placeholder) : placeholder;

  const openNativePicker = () => {
    if (disabled) return;
    const el = inputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el) return;
    try {
      if (typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        el.focus();
      }
    } catch {
      // Fallback: transparent <input type="date"> handles direct click natively
    }
  };

  return (
    <div
      dir="ltr"
      onClick={openNativePicker}
      className={`relative inline-flex items-center justify-between gap-1.5 select-none cursor-pointer ${
        disabled ? 'opacity-60 cursor-not-allowed' : ''
      } ${className}`}
      title={title || (isoVal ? `Selected: ${displayText}` : placeholder)}
    >
      <span
        className={`truncate font-mono-safe tabular-nums ${
          isoVal ? '' : 'opacity-60'
        }`}
      >
        {displayText}
      </span>
      {!hideIcon && (
        <Calendar
          size={iconSize}
          className="shrink-0 opacity-70 pointer-events-none"
          aria-hidden="true"
        />
      )}
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="date"
        value={isoVal}
        min={min}
        max={max}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel || placeholder}
        data-testid={dataTestId}
        data-formatted-date={displayText}
        onChange={(e) => {
          const nextIso = e.target.value;
          onChange(nextIso);
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed z-10"
      />
    </div>
  );
};

export default FormattedDateInput;
