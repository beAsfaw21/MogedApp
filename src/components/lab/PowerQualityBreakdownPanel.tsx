import type { AngleMode, MetricCalculationBreakdown } from '../../simulation-engine/angleModulation';
import { MathFormula } from '../ui/MathFormula';

interface PowerQualityBreakdownPanelProps {
  activeMode: AngleMode;
  breakdowns: MetricCalculationBreakdown[];
}

/**
 * Renders the "Test Methods Under Identical Conditions" breakdown cards, ensuring every
 * metric displays all 7 required items:
 * 1) Measurement Name, 2) Equation, 3) Variable Definitions, 4) Live Values Used,
 * 5) Step-by-Step Substitution, 6) Final Result (with FM vs PM comparison), 7) Beginner Explanation.
 */
export function PowerQualityBreakdownPanel({
  activeMode,
  breakdowns,
}: PowerQualityBreakdownPanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              Test Methods Under Identical Conditions (FM vs. PM Step-by-Step Calculations)
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Both FM and PM receive the exact same message waveform m(t), amplitude Am, carrier frequency fc, load R, sampling grid (fs, N), and channel noise. Active mode equations correspond strictly to {activeMode.toUpperCase()}.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {breakdowns.map((item, idx) => (
          <article
            key={item.id}
            className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5"
          >
            {/* 1. Measurement Name */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-white sm:text-base">
                {idx + 1}. {item.measurementName}
              </h4>
              <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                {activeMode.toUpperCase()} Result: {item.activeResultText}
              </span>
            </div>

            {/* 2. Equation */}
            <div className="mt-3">
              <div className="text-[11px] font-medium text-slate-400">Formula</div>
              <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                <MathFormula latex={item.equationLatex} displayMode />
              </div>
            </div>

            {/* 3. Variable Definitions & 4. Live Values Used */}
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
                <div className="text-[11px] font-semibold text-slate-300">Variable Definitions</div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                  {item.variables.map((v) => (
                    <li key={v.symbol}>
                      <MathFormula latex={v.symbol} className="text-cyan-300" /> — {v.meaning} ({v.unit})
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
                <div className="text-[11px] font-semibold text-slate-300">Live Simulation Values Used</div>
                <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs">
                  {item.liveValuesUsed.map((lv) => (
                    <div key={lv.label} className="rounded bg-[#070b16] px-2.5 py-1.5">
                      <span className="text-slate-400">{lv.label}: </span>
                      <span className="font-mono text-slate-100 tabular-nums">{lv.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 5. Step-by-Step Substitution */}
            <div className="mt-3">
              <div className="text-[11px] font-medium text-slate-400">Step-by-Step Numerical Substitution</div>
              <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                <MathFormula latex={item.substitutionLatex} displayMode />
              </div>
            </div>

            {/* 6. Final Results (FM vs PM under identical conditions) */}
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  activeMode === 'fm'
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                <span className="font-semibold text-cyan-300">FM Result: </span>
                <span className="font-mono tabular-nums">{item.fmResultText}</span>
              </div>
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  activeMode === 'pm'
                    ? 'border-violet-500/50 bg-violet-500/10 text-white'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                <span className="font-semibold text-violet-300">PM Result: </span>
                <span className="font-mono tabular-nums">{item.pmResultText}</span>
              </div>
            </div>

            {/* 7. Beginner-Friendly Explanation */}
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              <span className="font-semibold text-amber-300">Why this matters: </span>
              {item.beginnerExplanation}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
