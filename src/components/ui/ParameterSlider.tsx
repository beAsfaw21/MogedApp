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
    <div className="min-w-0 rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <label htmlFor={sliderId} className="font-medium text-slate-200">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {showNumericInput ? (
            <div className="flex items-center gap-1">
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
                className="w-20 rounded border border-slate-700 bg-[#070b16] px-2 py-0.5 text-right font-mono text-xs text-cyan-300 tabular-nums focus:border-cyan-500 focus:outline-none"
              />
              {unit && <span className="font-mono text-[11px] text-slate-400">{unit}</span>}
            </div>
          ) : (
            <span className="font-mono font-medium text-cyan-300 tabular-nums">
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
        className="moged-slider mt-2.5 w-full"
      />

      <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500 tabular-nums">
        <span>Min: {min}{unit ? ` ${unit}` : ''}</span>
        {defaultValue !== undefined && (
          <button
            type="button"
            onClick={() => onChange(defaultValue)}
            className="text-slate-400 hover:text-cyan-300 cursor-pointer"
          >
            Def: {defaultValue}{unit ? ` ${unit}` : ''}
          </button>
        )}
        <span>Max: {max}{unit ? ` ${unit}` : ''}</span>
      </div>

      {hint && <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{hint}</p>}
    </div>
  );
}
