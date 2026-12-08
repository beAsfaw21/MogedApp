import { useId } from 'react';
import { RotateCcw } from 'lucide-react';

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
  variant?: 'card' | 'compact';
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
  variant = 'card',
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

  const isDefault = defaultValue !== undefined && Math.abs(value - defaultValue) < 1e-6;

  const containerClass =
    variant === 'compact'
      ? 'min-w-0 py-3.5 first:pt-0 last:pb-0 border-b border-[var(--ml-border-subtle)] last:border-b-0'
      : 'ml-panel min-w-0 rounded-xl border p-3.5 sm:p-4 transition-colors hover:border-[var(--ml-border-strong)]';

  return (
    <div className={containerClass}>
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
                className="ml-input !min-h-[36px] w-24 !px-2.5 !py-1 text-right font-mono text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums"
              />
              {unit && <span className="font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">{unit}</span>}
            </div>
          ) : (
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums">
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

      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px] sm:text-xs text-[var(--ml-text-muted)] tabular-nums">
        <span>{min}{unit ? ` ${unit}` : ''}</span>
        {defaultValue !== undefined && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            disabled={isDefault}
            aria-label={`Reset ${label} to default ${defaultValue}${unit ? ` ${unit}` : ''}`}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 transition-colors cursor-pointer ${
              isDefault
                ? 'border-transparent text-[var(--ml-text-muted)] opacity-60 cursor-default'
                : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)]'
            } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]`}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>Def: {defaultValue}{unit ? ` ${unit}` : ''}</span>
          </button>
        )}
        <span>{max}{unit ? ` ${unit}` : ''}</span>
      </div>

      {hint && <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-[var(--ml-text-muted)]">{hint}</p>}
    </div>
  );
}
