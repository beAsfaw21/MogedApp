import { useId, useState } from 'react';
import { HelpCircle, RotateCcw } from 'lucide-react';

interface ParameterSliderProps {
  label: string;
  value: number;
  displayValue?: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  description?: string;
  higherEffect?: string;
  lowerEffect?: string;
  defaultValue?: number;
  accent?: 'cyan' | 'emerald' | 'amber';
  compact?: boolean;
}

const ACCENT_VALUE_CLASS: Record<NonNullable<ParameterSliderProps['accent']>, string> = {
  cyan: 'text-cyan-300',
  emerald: 'text-emerald-300',
  amber: 'text-amber-300',
};

export function ParameterSlider({
  label,
  value,
  displayValue,
  unit,
  min,
  max,
  step,
  onChange,
  description,
  higherEffect,
  lowerEffect,
  defaultValue,
  accent = 'cyan',
  compact = false,
}: ParameterSliderProps) {
  const inputId = useId();
  const [showHelp, setShowHelp] = useState(false);

  const hasEffectNotes = Boolean(higherEffect || lowerEffect);
  const formatted = displayValue ?? String(value);
  const isModifiedFromDefault =
    defaultValue !== undefined && Math.abs(value - defaultValue) > step * 0.25;

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3'}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={inputId}
              className="moged-control font-medium text-slate-200 leading-snug"
            >
              {label}
            </label>
            {unit && (
              <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[13px] text-slate-300">
                {unit}
              </span>
            )}
            {(hasEffectNotes || (compact && description)) && (
              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                aria-expanded={showHelp}
                aria-label={`Explain ${label}`}
                title={`Learn what ${label} changes`}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[13px] transition-colors ${
                  showHelp
                    ? 'bg-cyan-500/20 text-cyan-200'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-cyan-300'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Guide</span>
              </button>
            )}
          </div>
          {description && !compact && (
            <p className="mt-1 moged-support text-slate-400">{description}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isModifiedFromDefault && defaultValue !== undefined && (
            <button
              type="button"
              onClick={() => onChange(defaultValue)}
              title={`Reset to default (${defaultValue}${unit ? ` ${unit}` : ''})`}
              aria-label={`Reset ${label} to default`}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <span
            className={`font-mono text-[15px] font-semibold tabular-nums whitespace-nowrap ${ACCENT_VALUE_CLASS[accent]}`}
          >
            {formatted}
          </span>
        </div>
      </div>

      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="moged-slider w-full"
      />

      <div className="flex items-center justify-between text-[13px] font-mono text-slate-500 tabular-nums">
        <span>
          Min: {min}
          {unit ? ` ${unit}` : ''}
        </span>
        {defaultValue !== undefined && (
          <span className="text-slate-400">
            Default: {defaultValue}
            {unit ? ` ${unit}` : ''}
          </span>
        )}
        <span>
          Max: {max}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>

      {showHelp && (description || hasEffectNotes) && (
        <div className="rounded-md border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-[14px] leading-relaxed text-slate-300 space-y-1">
          {compact && description && <p>{description}</p>}
          {higherEffect && (
            <p>
              <span className="font-semibold text-emerald-300">Higher value:</span>{' '}
              {higherEffect}
            </p>
          )}
          {lowerEffect && (
            <p>
              <span className="font-semibold text-amber-300">Lower value:</span>{' '}
              {lowerEffect}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
