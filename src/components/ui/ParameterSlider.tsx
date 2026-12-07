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
    <div className="ml-card min-w-0 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
        <label htmlFor={sliderId} className="font-medium text-[#17243a] dark:text-slate-100">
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
                className="w-22 rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-2.5 py-1 text-right font-mono text-[15px] text-[#066d78] tabular-nums focus:border-[#087f8c] focus:outline-none dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#47d3d5] dark:focus:border-[#35c6c8]"
              />
              {unit && <span className="font-mono text-sm text-[#52647b] dark:text-[#8793a3]">{unit}</span>}
            </div>
          ) : (
            <span className="font-mono font-semibold text-[#066d78] tabular-nums dark:text-[#47d3d5]">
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

      <div className="mt-2 flex items-center justify-between font-mono text-xs text-[#52647b] tabular-nums dark:text-slate-400">
        <span>Min: {min}{unit ? ` ${unit}` : ''}</span>
        {defaultValue !== undefined && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            className="text-[#344763] hover:text-[#066d78] dark:text-[#b5bfcc] dark:hover:text-[#47d3d5] cursor-pointer"
          >
            Def: {defaultValue}{unit ? ` ${unit}` : ''}
          </button>
        )}
        <span>Max: {max}{unit ? ` ${unit}` : ''}</span>
      </div>

      {hint && <p className="mt-2 text-sm leading-relaxed text-[#52647b] dark:text-slate-300">{hint}</p>}
    </div>
  );
}
