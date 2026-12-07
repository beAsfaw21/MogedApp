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
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
        <label htmlFor={sliderId} className="font-medium text-slate-900 dark:text-slate-100">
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
                className="w-22 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-right font-mono text-[15px] text-cyan-700 tabular-nums focus:border-cyan-600 focus:outline-none dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 dark:focus:border-cyan-500"
              />
              {unit && <span className="font-mono text-sm text-slate-500 dark:text-slate-400">{unit}</span>}
            </div>
          ) : (
            <span className="font-mono font-semibold text-cyan-700 tabular-nums dark:text-cyan-300">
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

      <div className="mt-2 flex items-center justify-between font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
        <span>Min: {min}{unit ? ` ${unit}` : ''}</span>
        {defaultValue !== undefined && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            className="text-slate-600 hover:text-cyan-700 dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
          >
            Def: {defaultValue}{unit ? ` ${unit}` : ''}
          </button>
        )}
        <span>Max: {max}{unit ? ` ${unit}` : ''}</span>
      </div>

      {hint && <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{hint}</p>}
    </div>
  );
}
