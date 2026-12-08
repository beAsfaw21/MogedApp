import { useId } from 'react';

interface ParameterSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue?: number;
  unit?: string;
  hint?: string;
  showNumericInput?: boolean;
  precision?: number;
  onChange: (value: number) => void;
}

export function ParameterSlider({
  label,
  value,
  min,
  max,
  step,
  defaultValue,
  unit = '',
  hint,
  showNumericInput = false,
  precision = 2,
  onChange,
}: ParameterSliderProps) {
  const sliderId = useId();
  const numId = useId();

  const formattedVal = Number.isInteger(step) && precision === 0
    ? value.toFixed(0)
    : Number.isInteger(value) && step >= 1
      ? value.toFixed(0)
      : value.toFixed(precision);

  const handleNumericChange = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.min(max, Math.max(min, parsed));
    onChange(clamped);
  };

  return (
    <div className="ml-card min-w-0 rounded-xl border p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-[15px]">
        <label htmlFor={sliderId} className="font-medium text-[var(--ml-text-primary)]">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {showNumericInput ? (
            <div className="flex items-center gap-1.5">
              <label htmlFor={numId} className="sr-only">
                {label} numeric value
              </label>
              <input
                id={numId}
                type="number"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => handleNumericChange(e.target.value)}
                className="ml-input !min-h-[38px] w-24 !px-2.5 !py-1 text-right font-mono text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums"
              />
              {unit && <span className="font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">{unit}</span>}
            </div>
          ) : (
            <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
              {formattedVal}{unit ? ` ${unit}` : ''}
            </span>
          )}
        </div>
      </div>

      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="moged-slider mt-3 w-full"
      />

      <div className="mt-2 flex items-center justify-between font-mono text-xs text-[var(--ml-text-muted)] tabular-nums">
        <span>Min: {min}{unit ? ` ${unit}` : ''}</span>
        {defaultValue !== undefined && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            className="rounded px-1.5 py-0.5 text-[var(--ml-text-body)] transition-colors hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-accent-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] cursor-pointer"
          >
            Def: {defaultValue}{unit ? ` ${unit}` : ''}
          </button>
        )}
        <span>Max: {max}{unit ? ` ${unit}` : ''}</span>
      </div>

      {hint && <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ml-text-muted)]">{hint}</p>}
    </div>
  );
}
