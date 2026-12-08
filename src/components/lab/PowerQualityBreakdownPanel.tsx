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
      <div className="ml-panel rounded-2xl border p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="ml-kicker mb-1.5">Angle Modulation Analysis</div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--ml-text-primary)]">
              Test Methods Under Identical Conditions (FM vs. PM Mathematical Comparison)
            </h3>
            <p className="mt-1.5 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
              Both FM and PM are evaluated on the exact same baseband message{' '}
              <span className="font-mono text-[var(--ml-accent-text)]">{ic.waveform}</span>, message amplitude{' '}
              <span className="font-mono text-[var(--ml-text-primary)]">Am = {ic.messageAmpV.toFixed(2)} V</span>, message
              frequency <span className="font-mono text-[var(--ml-text-primary)]">fm = {ic.messageFreqHz.toFixed(0)} Hz</span>,
              carrier amplitude <span className="font-mono text-[var(--ml-text-primary)]">Ac = {ic.carrierAmpV.toFixed(2)} V</span>,
              carrier frequency <span className="font-mono text-[var(--ml-text-primary)]">fc = {ic.carrierFreqHz.toFixed(0)} Hz</span>,
              and load <span className="font-mono text-[var(--ml-text-primary)]">R = {ic.loadResistanceOhm.toFixed(1)} Ω</span>.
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
          <span className="rounded-md bg-[var(--ml-accent-soft)] px-2.5 py-1 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
            Active trace: {activeMode.toUpperCase()}
          </span>
        </div>

        {/* Explicit FM & PM Signal Equations Side-by-Side */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div
            className={`rounded-xl border p-4 ${
              activeMode === 'fm'
                ? 'border-[#087f8c]/50 bg-[#e3f4f6] dark:border-[#35c6c8]/45 dark:bg-[#35c6c8]/6'
                : 'ml-card'
            }`}
          >
            <div className="flex items-center justify-between text-sm font-semibold text-[var(--ml-accent-text)]">
              <span>Frequency Modulation (FM) Signal Equation</span>
              <span className="font-mono">β_FM = {ic.fm.beta.toFixed(2)} rad</span>
            </div>
            <div className="ml-plot mt-2.5 min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945] dark:bg-[#0d1219]">
              <MathFormula
                latex={String.raw`s_{\text{FM}}(t) = A_c \cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau\right)`}
                displayMode
              />
            </div>
            <p className="mt-2.5 text-sm text-[var(--ml-text-body)]">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-[var(--ml-text-primary)]" />: phase becomes{' '}
              <MathFormula latex="\beta_{\text{FM}}\sin(2\pi f_m t)" className="text-[var(--ml-accent-text)]" /> with{' '}
              <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m = k_f A_m / f_m" className="text-[var(--ml-accent-text)]" />.
            </p>
          </div>

          <div
            className={`rounded-xl border p-4 ${
              activeMode === 'pm'
                ? 'border-[#5556b8]/50 bg-[#ececfb] dark:border-[#9185f6]/45 dark:bg-[#9185f6]/8'
                : 'ml-card'
            }`}
          >
            <div className="flex items-center justify-between text-sm font-semibold text-[#4647a3] dark:text-[#a59bf8]">
              <span>Phase Modulation (PM) Signal Equation</span>
              <span className="font-mono">β_PM = Δφ = {ic.pm.beta.toFixed(2)} rad</span>
            </div>
            <div className="ml-plot mt-2.5 min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945] dark:bg-[#0d1219]">
              <MathFormula
                latex={String.raw`s_{\text{PM}}(t) = A_c \cos\!\left(2\pi f_c t + k_p\,m(t)\right)`}
                displayMode
              />
            </div>
            <p className="mt-2.5 text-sm text-[var(--ml-text-body)]">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-[var(--ml-text-primary)]" />: phase becomes{' '}
              <MathFormula latex="\Delta\phi_{\text{PM}}\cos(2\pi f_m t)" className="text-[#4647a3] dark:text-violet-200" /> with{' '}
              <MathFormula latex="\beta_{\text{PM}} = \Delta\phi_{\text{PM}} = k_p A_m" className="text-[#4647a3] dark:text-violet-200" />.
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
            className="ml-card rounded-2xl border p-4 sm:p-6"
          >
            {/* 1. Measurement Name (acts as expandable header on mobile < md) */}
            <button
              type="button"
              onClick={() => toggleBreakdown(item.id)}
              aria-expanded={isMobileOpen}
              className="flex md:hidden min-h-[44px] w-full items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="min-w-0">
                <h4 className="font-display text-base font-bold text-[var(--ml-text-primary)] leading-snug">
                  {idx + 1}. {item.measurementName}
                </h4>
                <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {activeMode.toUpperCase()} Active: {item.activeResultText}
                </div>
              </div>
              {isMobileOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
              )}
            </button>

            <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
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
                  <div className="text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">FM Equation</div>
                  <div className="ml-plot mt-1.5 rounded-lg border px-3 py-2.5 min-w-0 dark:border-[#303945] dark:bg-[#0d1219]">
                    <MathFormula latex={item.fmEquationLatex} displayMode />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-[#4647a3] dark:text-[#a59bf8]">PM Equation</div>
                  <div className="ml-plot mt-1.5 rounded-lg border px-3 py-2.5 min-w-0 dark:border-[#303945] dark:bg-[#0d1219]">
                    <MathFormula latex={item.pmEquationLatex} displayMode />
                  </div>
                </div>
              </div>

              {/* 3. Variable Definitions & 4. Live Values Used */}
              <div className="mt-4 grid gap-4 border-t border-[var(--ml-border-subtle)] pt-4 md:grid-cols-2">
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Parameters Compared
                  </div>
                  <ul className="mt-2 divide-y divide-[var(--ml-border-subtle)] text-xs sm:text-sm text-[var(--ml-text-body)]">
                    {item.variables.map((v) => (
                      <li key={v.symbol} className="py-1.5 first:pt-0 last:pb-0">
                        <MathFormula latex={v.symbol} className="text-[var(--ml-accent-text)]" /> — {v.meaning} ({v.unit})
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Identical Physical Inputs
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:text-sm">
                    {item.liveValuesUsed.map((lv) => (
                      <div key={lv.label} className="ml-metric-tile !p-2.5 min-w-0">
                        <span className="block truncate text-[11px] font-medium text-[var(--ml-text-muted)]">{lv.label}</span>
                        <span className="font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">{lv.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Side-by-Side Step-by-Step Numerical Substitution */}
              <div className="mt-4 grid gap-3.5 md:grid-cols-2">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
                    FM Step-by-Step Calculation
                  </div>
                  <div className="ml-plot mt-1.5 rounded-lg border px-3 py-2.5 min-w-0 dark:border-[#303945] dark:bg-[#0d1219]">
                    <MathFormula latex={item.fmSubstitutionLatex} displayMode />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-medium text-[#4647a3] dark:text-[#a59bf8]">
                    PM Step-by-Step Calculation
                  </div>
                  <div className="ml-plot mt-1.5 rounded-lg border px-3 py-2.5 min-w-0 dark:border-[#303945] dark:bg-[#0d1219]">
                    <MathFormula latex={item.pmSubstitutionLatex} displayMode />
                  </div>
                </div>
              </div>

              {/* 6. Side-by-Side Final Results */}
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                    activeMode === 'fm'
                      ? 'border-[#087f8c]/50 bg-[#e3f4f6] text-[#17243a] dark:border-[#35c6c8]/50 dark:bg-[#35c6c8]/10 dark:text-white'
                      : 'ml-panel text-[var(--ml-text-body)]'
                  }`}
                >
                  <span className="font-semibold text-[var(--ml-accent-text)]">FM Calculated Value: </span>
                  <span className="font-mono tabular-nums">{item.fmResultText}</span>
                </div>
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                    activeMode === 'pm'
                      ? 'border-[#5556b8]/50 bg-[#ececfb] text-[#17243a] dark:border-[#9185f6]/50 dark:bg-[#9185f6]/10 dark:text-white'
                      : 'ml-panel text-[var(--ml-text-body)]'
                  }`}
                >
                  <span className="font-semibold text-[#4647a3] dark:text-[#a59bf8]">PM Calculated Value: </span>
                  <span className="font-mono tabular-nums">{item.pmResultText}</span>
                </div>
              </div>

              {/* 7. Physical Meaning */}
              <div className="ml-callout-accent mt-4 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                <span className="font-semibold text-[var(--ml-accent-text)]">Physical &amp; Mathematical Meaning: </span>
                {item.beginnerExplanation}
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {/* Parameter Relationships & Side-by-Side Comparison Table */}
      <div className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div>
          <h4 className="font-display text-lg font-bold text-[var(--ml-text-primary)]">
            Side-by-Side FM vs. PM Summary Table (Identical Conditions)
          </h4>
          <p className="mt-1 text-sm text-[var(--ml-text-muted)]">
            Direct parameter-by-parameter comparison computed from the live simulation inputs above.
          </p>

          <div className="mt-3.5 overflow-x-auto rounded-xl border border-[var(--ml-border)]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#e4edf8] text-[#17243a] dark:bg-[#171c24] dark:text-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Parameter / Metric</th>
                  <th className="px-4 py-3 font-semibold text-right text-[var(--ml-accent-text)]">FM</th>
                  <th className="px-4 py-3 font-semibold text-right text-[#4647a3] dark:text-[#a59bf8]">PM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ml-border)] bg-white font-mono tabular-nums dark:divide-[#303945] dark:bg-[#1c222b]">
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Carrier Amplitude (Ac) &amp; Frequency (fc)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Message Amplitude (Am) &amp; Frequency (fm)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Modulator Sensitivity (kf vs. kp)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-accent-text)]">{ic.fm.kfHzPerV.toFixed(1)} Hz/V</td>
                  <td className="px-4 py-2.5 text-right text-[#4647a3] dark:text-violet-200">{ic.pm.kpRadPerV.toFixed(2)} rad/V</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Modulation Index (β_FM vs. β_PM = Δφ)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-accent-text)]">{ic.fm.beta.toFixed(2)} rad</td>
                  <td className="px-4 py-2.5 text-right text-[#4647a3] dark:text-violet-200">{ic.pm.beta.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Peak Frequency Deviation (Δf)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-accent-text)]">{ic.fm.peakFreqDevHz.toFixed(1)} Hz</td>
                  <td className="px-4 py-2.5 text-right text-[#4647a3] dark:text-violet-200">{ic.pm.peakFreqDevHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Peak Phase Deviation (Δφ)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{ic.fm.peakPhaseDevRad.toFixed(2)} rad</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{ic.pm.peakPhaseDevRad.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Instantaneous Frequency Range [fc − Δf, fc + Δf]</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    [{ic.fm.minInstFreqHz.toFixed(0)}, {ic.fm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">
                    [{ic.pm.minInstFreqHz.toFixed(0)}, {ic.pm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Average Transmitted Power (P_avg)</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{ic.fm.avgPowerW.toFixed(4)} W</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{ic.pm.avgPowerW.toFixed(4)} W</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Carson Occupied Bandwidth (BT)</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{ic.fm.carsonBandwidthHz.toFixed(1)} Hz</td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{ic.pm.carsonBandwidthHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-sans text-amber-800 dark:text-amber-200">
                    If fm doubles ({(ic.messageFreqHz * 2).toFixed(0)} Hz) at fixed kf, kp
                  </td>
                  <td className="px-4 py-2.5 text-right text-[var(--ml-accent-text)]">
                    Δf = {ic.fm.doubleFmDeltaFHz.toFixed(1)} Hz · β = {ic.fm.doubleFmBeta.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[#4647a3] dark:text-violet-200">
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
          className="ml-card flex md:hidden min-h-[44px] w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm font-semibold text-[var(--ml-accent-text)] cursor-pointer"
        >
          <span>Parameter Relationships &amp; Physical Contrast</span>
          {showRelationshipsMobile ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        <div className={`${showRelationshipsMobile ? 'grid' : 'hidden md:grid'} gap-4 md:grid-cols-2`}>
          <div className="ml-card rounded-xl border p-4 sm:p-5">
            <h5 className="text-base font-semibold text-[var(--ml-accent-text)]">
              Core Parameter Relationships
            </h5>
            <ul className="mt-2.5 space-y-2 text-[15px] leading-relaxed text-[var(--ml-text-body)]">
              <li>
                <span className="font-semibold text-[var(--ml-text-primary)]">FM Deviation &amp; Index:</span>{' '}
                <MathFormula latex="\Delta f_{\text{FM}} = k_f A_m" className="text-[var(--ml-accent-text)]" /> depends only on
                message amplitude, while{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m" className="text-[var(--ml-accent-text)]" />{' '}
                decreases inversely with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-[var(--ml-text-primary)]">PM Phase &amp; Index:</span>{' '}
                <MathFormula latex="\beta_{\text{PM}} = \Delta\phi = k_p A_m" className="text-[#4647a3] dark:text-violet-200" />{' '}
                depends only on amplitude, while{' '}
                <MathFormula latex="\Delta f_{\text{PM}} = \Delta\phi \cdot f_m" className="text-[#4647a3] dark:text-violet-200" />{' '}
                grows linearly with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-[var(--ml-text-primary)]">Message Frequency (fm):</span> Doubling{' '}
                <MathFormula latex="f_m" /> at fixed hardware gains (<MathFormula latex="k_f, k_p" />) halves{' '}
                <MathFormula latex="\beta_{\text{FM}}" /> (constant <MathFormula latex="\Delta f_{\text{FM}}" />)
                but doubles <MathFormula latex="\Delta f_{\text{PM}}" /> (constant <MathFormula latex="\Delta\phi" />).
              </li>
              <li>
                <span className="font-semibold text-[var(--ml-text-primary)]">Carrier Frequency (fc):</span> Sets the spectral
                center <MathFormula latex="f_i(t) = f_c + \dots" /> without changing{' '}
                <MathFormula latex="\Delta f" />, <MathFormula latex="\Delta\phi" />,{' '}
                <MathFormula latex="\beta" />, or <MathFormula latex="P_{\text{avg}}" />.
              </li>
            </ul>
          </div>

          <div className="ml-card rounded-xl border p-5">
            <h5 className="text-base font-semibold text-amber-700 dark:text-amber-300">
              Comparison &amp; Contrast: Physical and Mathematical Meaning
            </h5>
            <div className="mt-2.5 space-y-2.5 text-[15px] leading-relaxed text-[var(--ml-text-body)]">
              <p>
                <span className="font-semibold text-[var(--ml-text-primary)]">Similarities:</span> Both FM and PM maintain a strictly
                constant carrier envelope <MathFormula latex="A_c" /> and average power{' '}
                <MathFormula latex="A_c^2/(2R)" />. When a single sinusoidal tone modulates them under matched{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta\phi_{\text{PM}}" />, they exhibit the exact same
                peak frequency swing (<MathFormula latex="\Delta f = \beta f_m" />), the same peak phase swing,
                and the same Carson bandwidth <MathFormula latex="B_T = 2(\beta+1)f_m" />.
              </p>
              <p>
                <span className="font-semibold text-[var(--ml-text-primary)]">Key Differences:</span> Physically, FM integrates{' '}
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
