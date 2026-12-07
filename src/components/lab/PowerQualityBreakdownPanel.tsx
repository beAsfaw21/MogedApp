import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type {
  AngleMode,
  IdenticalConditionsSummary,
  MetricCalculationBreakdown,
} from '../../simulation-engine/angleModulation';
import { MathFormula } from '../ui/MathFormula';

interface PowerQualityBreakdownPanelProps {
  activeMode: AngleMode;
  breakdowns: MetricCalculationBreakdown[];
  identicalConditions: IdenticalConditionsSummary;
}

/**
 * Renders the "Test Methods Under Identical Conditions" comparison section for Chapter 3 Part 1:
 * - Explicit FM & PM signal equations side-by-side
 * - Identical shared physical conditions
 * - Step-by-step FM & PM mathematical calculations (no SNR in Part 1)
 * - Relationship explanations (Delta f, Delta phi, beta, fm, fc)
 * - Side-by-side comparison table and concise physical/mathematical contrast
 */
export function PowerQualityBreakdownPanel({
  activeMode,
  breakdowns,
  identicalConditions,
}: PowerQualityBreakdownPanelProps) {
  const ic = identicalConditions;
  const [openBreakdownsMobile, setOpenBreakdownsMobile] = useState<Record<string, boolean>>({});
  const [showRelationshipsMobile, setShowRelationshipsMobile] = useState(false);

  const toggleBreakdown = (id: string) => {
    setOpenBreakdownsMobile((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header & Shared Identical Physical Conditions */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Test Methods Under Identical Conditions (FM vs. PM Mathematical Comparison)
            </h3>
            <p className="mt-1.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              Both FM and PM are evaluated on the exact same baseband message{' '}
              <span className="font-mono text-cyan-700 dark:text-cyan-300">{ic.waveform}</span>, message amplitude{' '}
              <span className="font-mono text-slate-900 dark:text-slate-100">Am = {ic.messageAmpV.toFixed(2)} V</span>, message
              frequency <span className="font-mono text-slate-900 dark:text-slate-100">fm = {ic.messageFreqHz.toFixed(0)} Hz</span>,
              carrier amplitude <span className="font-mono text-slate-900 dark:text-slate-100">Ac = {ic.carrierAmpV.toFixed(2)} V</span>,
              carrier frequency <span className="font-mono text-slate-900 dark:text-slate-100">fc = {ic.carrierFreqHz.toFixed(0)} Hz</span>,
              and load <span className="font-mono text-slate-900 dark:text-slate-100">R = {ic.loadResistanceOhm.toFixed(1)} Ω</span>.
              {ic.areIndicesMatched && (
                <>
                  {' '}
                  Equivalent modulation conditions are locked so{' '}
                  <span className="font-mono text-emerald-700 dark:text-emerald-300">
                    β_FM = Δφ_PM = {ic.fm.beta.toFixed(2)} rad
                  </span>
                  .
                </>
              )}
            </p>
          </div>
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs sm:text-sm text-slate-700 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-200">
            Active trace: {activeMode.toUpperCase()}
          </span>
        </div>

        {/* Explicit FM & PM Signal Equations Side-by-Side */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div
            className={`rounded-xl border p-4 ${
              activeMode === 'fm'
                ? 'border-cyan-600/50 bg-cyan-50/70 dark:border-cyan-500/45 dark:bg-cyan-500/5'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1120]'
            }`}
          >
            <div className="flex items-center justify-between text-sm font-semibold text-cyan-700 dark:text-cyan-300">
              <span>Frequency Modulation (FM) Signal Equation</span>
              <span className="font-mono">β_FM = {ic.fm.beta.toFixed(2)} rad</span>
            </div>
            <div className="mt-2.5 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/70 dark:bg-[#050811]">
              <MathFormula
                latex={String.raw`s_{\text{FM}}(t) = A_c \cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau\right)`}
                displayMode
              />
            </div>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-slate-900 dark:text-slate-100" />: phase becomes{' '}
              <MathFormula latex="\beta_{\text{FM}}\sin(2\pi f_m t)" className="text-cyan-700 dark:text-cyan-200" /> with{' '}
              <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m = k_f A_m / f_m" className="text-cyan-700 dark:text-cyan-200" />.
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              activeMode === 'pm'
                ? 'border-violet-600/50 bg-violet-50/70 dark:border-violet-500/45 dark:bg-violet-500/5'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1120]'
            }`}
          >
            <div className="flex items-center justify-between text-sm font-semibold text-violet-700 dark:text-violet-300">
              <span>Phase Modulation (PM) Signal Equation</span>
              <span className="font-mono">β_PM = Δφ = {ic.pm.beta.toFixed(2)} rad</span>
            </div>
            <div className="mt-2.5 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/70 dark:bg-[#050811]">
              <MathFormula
                latex={String.raw`s_{\text{PM}}(t) = A_c \cos\!\left(2\pi f_c t + k_p\,m(t)\right)`}
                displayMode
              />
            </div>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-slate-900 dark:text-slate-100" />: phase becomes{' '}
              <MathFormula latex="\Delta\phi_{\text{PM}}\cos(2\pi f_m t)" className="text-violet-700 dark:text-violet-200" /> with{' '}
              <MathFormula latex="\beta_{\text{PM}} = \Delta\phi_{\text{PM}} = k_p A_m" className="text-violet-700 dark:text-violet-200" />.
            </p>
          </div>
        </div>
      </div>

      {/* Step-by-Step Mathematical Calculations for Both FM & PM */}
      <div className="space-y-3 sm:space-y-4">
        {breakdowns.map((item, idx) => {
          const isMobileOpen = Boolean(openBreakdownsMobile[item.id]);
          return (
          <article
            key={item.id}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]"
          >
            {/* 1. Measurement Name (acts as expandable header on mobile < md) */}
            <button
              type="button"
              onClick={() => toggleBreakdown(item.id)}
              aria-expanded={isMobileOpen}
              className="flex md:hidden min-h-[44px] w-full items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <h4 className="font-display text-base font-bold text-slate-900 leading-snug dark:text-white">
                  {idx + 1}. {item.measurementName}
                </h4>
                <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {activeMode.toUpperCase()} Active: {item.activeResultText}
                </div>
              </div>
              {isMobileOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              )}
            </button>

            <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {idx + 1}. {item.measurementName}
              </h4>
              <span className="font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {activeMode.toUpperCase()} Active: {item.activeResultText}
              </span>
            </div>

            <div className={isMobileOpen ? 'mt-3.5 md:mt-0' : 'hidden md:block'}>
              {/* 2. Side-by-Side FM & PM Equations */}
              <div className="md:mt-3.5 grid gap-3.5 md:grid-cols-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-300">FM Equation</div>
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 min-w-0 dark:border-slate-800/70 dark:bg-[#050811]">
                    <MathFormula latex={item.fmEquationLatex} displayMode />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-violet-700 dark:text-violet-300">PM Equation</div>
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 min-w-0 dark:border-slate-800/70 dark:bg-[#050811]">
                    <MathFormula latex={item.pmEquationLatex} displayMode />
                  </div>
                </div>
              </div>

              {/* 3. Variable Definitions & 4. Live Values Used */}
              <div className="mt-3.5 grid gap-3.5 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
                  <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">Parameters Compared</div>
                  <ul className="mt-2 space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {item.variables.map((v) => (
                      <li key={v.symbol}>
                        <MathFormula latex={v.symbol} className="text-cyan-700 dark:text-cyan-300" /> — {v.meaning} ({v.unit})
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
                  <div className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">Identical Physical Inputs</div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:text-sm">
                    {item.liveValuesUsed.map((lv) => (
                      <div key={lv.label} className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 sm:px-3 py-2 min-w-0 dark:border-transparent dark:bg-[#070b16]">
                        <span className="text-slate-500 dark:text-slate-400">{lv.label}: </span>
                        <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">{lv.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Side-by-Side Step-by-Step Numerical Substitution */}
              <div className="mt-3.5 grid gap-3.5 md:grid-cols-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-300">
                    FM Step-by-Step Calculation
                  </div>
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 min-w-0 dark:border-slate-800/70 dark:bg-[#050811]">
                    <MathFormula latex={item.fmSubstitutionLatex} displayMode />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-violet-700 dark:text-violet-300">
                    PM Step-by-Step Calculation
                  </div>
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 min-w-0 dark:border-slate-800/70 dark:bg-[#050811]">
                    <MathFormula latex={item.pmSubstitutionLatex} displayMode />
                  </div>
                </div>
              </div>

              {/* 6. Side-by-Side Final Results */}
              <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                    activeMode === 'fm'
                      ? 'border-cyan-600/50 bg-cyan-50 text-slate-900 dark:border-cyan-500/50 dark:bg-cyan-500/10 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
                  }`}
                >
                  <span className="font-semibold text-cyan-700 dark:text-cyan-300">FM Calculated Value: </span>
                  <span className="font-mono tabular-nums">{item.fmResultText}</span>
                </div>
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                    activeMode === 'pm'
                      ? 'border-violet-600/50 bg-violet-50 text-slate-900 dark:border-violet-500/50 dark:bg-violet-500/10 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
                  }`}
                >
                  <span className="font-semibold text-violet-700 dark:text-violet-300">PM Calculated Value: </span>
                  <span className="font-mono tabular-nums">{item.pmResultText}</span>
                </div>
              </div>

              {/* 7. Physical Meaning */}
              <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                <span className="font-semibold text-amber-700 dark:text-amber-300">Physical &amp; Mathematical Meaning: </span>
                {item.beginnerExplanation}
              </p>
            </div>
          </article>
          );
        })}
      </div>

      {/* Parameter Relationships & Side-by-Side Comparison Table */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6 space-y-4 sm:space-y-5 dark:border-slate-800 dark:bg-[#070b16]">
        <div>
          <h4 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Side-by-Side FM vs. PM Summary Table (Identical Conditions)
          </h4>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Direct parameter-by-parameter comparison computed from the live simulation inputs above.
          </p>

          <div className="mt-3.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-100 text-slate-800 dark:bg-[#0b1120] dark:text-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Parameter / Metric</th>
                  <th className="px-4 py-3 font-semibold text-right text-cyan-700 dark:text-cyan-300">FM</th>
                  <th className="px-4 py-3 font-semibold text-right text-violet-700 dark:text-violet-300">PM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white font-mono tabular-nums dark:divide-slate-800/80 dark:bg-[#060913]">
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Carrier Amplitude (Ac) &amp; Frequency (fc)</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Message Amplitude (Am) &amp; Frequency (fm)</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Modulator Sensitivity (kf vs. kp)</td>
                  <td className="px-4 py-2.5 text-right text-cyan-700 dark:text-cyan-200">{ic.fm.kfHzPerV.toFixed(1)} Hz/V</td>
                  <td className="px-4 py-2.5 text-right text-violet-700 dark:text-violet-200">{ic.pm.kpRadPerV.toFixed(2)} rad/V</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Modulation Index (β_FM vs. β_PM = Δφ)</td>
                  <td className="px-4 py-2.5 text-right text-cyan-700 dark:text-cyan-200">{ic.fm.beta.toFixed(2)} rad</td>
                  <td className="px-4 py-2.5 text-right text-violet-700 dark:text-violet-200">{ic.pm.beta.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Peak Frequency Deviation (Δf)</td>
                  <td className="px-4 py-2.5 text-right text-cyan-700 dark:text-cyan-200">{ic.fm.peakFreqDevHz.toFixed(1)} Hz</td>
                  <td className="px-4 py-2.5 text-right text-violet-700 dark:text-violet-200">{ic.pm.peakFreqDevHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Peak Phase Deviation (Δφ)</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">{ic.fm.peakPhaseDevRad.toFixed(2)} rad</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">{ic.pm.peakPhaseDevRad.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Instantaneous Frequency Range [fc − Δf, fc + Δf]</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    [{ic.fm.minInstFreqHz.toFixed(0)}, {ic.fm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">
                    [{ic.pm.minInstFreqHz.toFixed(0)}, {ic.pm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Average Transmitted Power (P_avg)</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{ic.fm.avgPowerW.toFixed(4)} W</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{ic.pm.avgPowerW.toFixed(4)} W</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-slate-700 dark:text-slate-200">Carson Occupied Bandwidth (BT)</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">{ic.fm.carsonBandwidthHz.toFixed(1)} Hz</td>
                  <td className="px-4 py-2.5 text-right text-slate-900 dark:text-slate-100">{ic.pm.carsonBandwidthHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-amber-800 dark:text-amber-200">
                    If fm doubles ({(ic.messageFreqHz * 2).toFixed(0)} Hz) at fixed kf, kp
                  </td>
                  <td className="px-4 py-2.5 text-right text-cyan-700 dark:text-cyan-200">
                    Δf = {ic.fm.doubleFmDeltaFHz.toFixed(1)} Hz · β = {ic.fm.doubleFmBeta.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-violet-700 dark:text-violet-200">
                    Δf = {ic.pm.doubleFmDeltaFHz.toFixed(1)} Hz · Δφ = {ic.pm.doubleFmBeta.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Explicit Parameter Relationships & Comparison/Contrast */}
        <button
          type="button"
          onClick={() => setShowRelationshipsMobile((v) => !v)}
          aria-expanded={showRelationshipsMobile}
          className="flex md:hidden min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
        >
          <span>Parameter Relationships &amp; Physical Contrast</span>
          {showRelationshipsMobile ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        <div className={`${showRelationshipsMobile ? 'grid' : 'hidden md:grid'} gap-4 md:grid-cols-2`}>
          <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <h5 className="text-base font-semibold text-cyan-700 dark:text-cyan-300">
              Core Parameter Relationships
            </h5>
            <ul className="mt-2.5 space-y-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">FM Deviation &amp; Index:</span>{' '}
                <MathFormula latex="\Delta f_{\text{FM}} = k_f A_m" className="text-cyan-700 dark:text-cyan-200" /> depends only on
                message amplitude, while{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m" className="text-cyan-700 dark:text-cyan-200" />{' '}
                decreases inversely with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">PM Phase &amp; Index:</span>{' '}
                <MathFormula latex="\beta_{\text{PM}} = \Delta\phi = k_p A_m" className="text-violet-700 dark:text-violet-200" />{' '}
                depends only on amplitude, while{' '}
                <MathFormula latex="\Delta f_{\text{PM}} = \Delta\phi \cdot f_m" className="text-violet-700 dark:text-violet-200" />{' '}
                grows linearly with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">Message Frequency (fm):</span> Doubling{' '}
                <MathFormula latex="f_m" /> at fixed hardware gains (<MathFormula latex="k_f, k_p" />) halves{' '}
                <MathFormula latex="\beta_{\text{FM}}" /> (constant <MathFormula latex="\Delta f_{\text{FM}}" />)
                but doubles <MathFormula latex="\Delta f_{\text{PM}}" /> (constant <MathFormula latex="\Delta\phi" />).
              </li>
              <li>
                <span className="font-semibold text-slate-900 dark:text-white">Carrier Frequency (fc):</span> Sets the spectral
                center <MathFormula latex="f_i(t) = f_c + \dots" /> without changing{' '}
                <MathFormula latex="\Delta f" />, <MathFormula latex="\Delta\phi" />,{' '}
                <MathFormula latex="\beta" />, or <MathFormula latex="P_{\text{avg}}" />.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <h5 className="text-base font-semibold text-amber-700 dark:text-amber-300">
              Comparison &amp; Contrast: Physical and Mathematical Meaning
            </h5>
            <div className="mt-2.5 space-y-2.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Similarities:</span> Both FM and PM maintain a strictly
                constant carrier envelope <MathFormula latex="A_c" /> and average power{' '}
                <MathFormula latex="A_c^2/(2R)" />. When a single sinusoidal tone modulates them under matched{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta\phi_{\text{PM}}" />, they exhibit the exact same
                peak frequency swing (<MathFormula latex="\Delta f = \beta f_m" />), the same peak phase swing,
                and the same Carson bandwidth <MathFormula latex="B_T = 2(\beta+1)f_m" />.
              </p>
              <p>
                <span className="font-semibold text-slate-900 dark:text-white">Key Differences:</span> Physically, FM integrates{' '}
                <MathFormula latex="m(t)" /> to form phase so <MathFormula latex="f_i(t)" /> tracks{' '}
                <MathFormula latex="m(t)" /> directly (shifting a cosine message into a sine phase wave, a 90°
                quadrature offset relative to PM). Conversely, PM shifts phase directly with{' '}
                <MathFormula latex="m(t)" />, so <MathFormula latex="f_i(t)" /> tracks the slope{' '}
                <MathFormula latex="dm/dt" />—producing sharp frequency spikes on square/triangle edges and
                scaling <MathFormula latex="\Delta f_{\text{PM}}" /> proportionally to tone frequency{' '}
                <MathFormula latex="f_m" />.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
