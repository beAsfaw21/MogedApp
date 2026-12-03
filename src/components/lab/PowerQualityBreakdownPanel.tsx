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

  return (
    <div className="space-y-5">
      {/* Header & Shared Identical Physical Conditions */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-white sm:text-lg">
              Test Methods Under Identical Conditions (FM vs. PM Mathematical Comparison)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Both FM and PM are evaluated on the exact same baseband message{' '}
              <span className="font-mono text-cyan-300">{ic.waveform}</span>, message amplitude{' '}
              <span className="font-mono text-slate-100">Am = {ic.messageAmpV.toFixed(2)} V</span>, message
              frequency <span className="font-mono text-slate-100">fm = {ic.messageFreqHz.toFixed(0)} Hz</span>,
              carrier amplitude <span className="font-mono text-slate-100">Ac = {ic.carrierAmpV.toFixed(2)} V</span>,
              carrier frequency <span className="font-mono text-slate-100">fc = {ic.carrierFreqHz.toFixed(0)} Hz</span>,
              and load <span className="font-mono text-slate-100">R = {ic.loadResistanceOhm.toFixed(1)} Ω</span>.
              {ic.areIndicesMatched && (
                <>
                  {' '}
                  Equivalent modulation conditions are locked so{' '}
                  <span className="font-mono text-emerald-300">
                    β_FM = Δφ_PM = {ic.fm.beta.toFixed(2)} rad
                  </span>
                  .
                </>
              )}
            </p>
          </div>
          <span className="rounded-md border border-slate-700 bg-[#0b1120] px-2.5 py-1 font-mono text-[11px] text-slate-300">
            Active trace: {activeMode.toUpperCase()}
          </span>
        </div>

        {/* Explicit FM & PM Signal Equations Side-by-Side */}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div
            className={`rounded-lg border p-3.5 ${
              activeMode === 'fm'
                ? 'border-cyan-500/45 bg-cyan-500/5'
                : 'border-slate-800 bg-[#0b1120]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
              <span>Frequency Modulation (FM) Signal Equation</span>
              <span className="font-mono text-[11px]">β_FM = {ic.fm.beta.toFixed(2)} rad</span>
            </div>
            <div className="mt-2 overflow-x-auto rounded bg-[#050811] px-3 py-2">
              <MathFormula
                latex={String.raw`s_{\text{FM}}(t) = A_c \cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau\right)`}
                displayMode
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-slate-200" />: phase becomes{' '}
              <MathFormula latex="\beta_{\text{FM}}\sin(2\pi f_m t)" className="text-cyan-200" /> with{' '}
              <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m = k_f A_m / f_m" className="text-cyan-200" />.
            </p>
          </div>

          <div
            className={`rounded-lg border p-3.5 ${
              activeMode === 'pm'
                ? 'border-violet-500/45 bg-violet-500/5'
                : 'border-slate-800 bg-[#0b1120]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-violet-300">
              <span>Phase Modulation (PM) Signal Equation</span>
              <span className="font-mono text-[11px]">β_PM = Δφ = {ic.pm.beta.toFixed(2)} rad</span>
            </div>
            <div className="mt-2 overflow-x-auto rounded bg-[#050811] px-3 py-2">
              <MathFormula
                latex={String.raw`s_{\text{PM}}(t) = A_c \cos\!\left(2\pi f_c t + k_p\,m(t)\right)`}
                displayMode
              />
            </div>
            <p className="mt-2 text-[11px] text-slate-400">
              For <MathFormula latex="m(t) = A_m\cos(2\pi f_m t)" className="text-slate-200" />: phase becomes{' '}
              <MathFormula latex="\Delta\phi_{\text{PM}}\cos(2\pi f_m t)" className="text-violet-200" /> with{' '}
              <MathFormula latex="\beta_{\text{PM}} = \Delta\phi_{\text{PM}} = k_p A_m" className="text-violet-200" />.
            </p>
          </div>
        </div>
      </div>

      {/* Step-by-Step Mathematical Calculations for Both FM & PM */}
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
                {activeMode.toUpperCase()} Active: {item.activeResultText}
              </span>
            </div>

            {/* 2. Side-by-Side FM & PM Equations */}
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <div className="text-[11px] font-medium text-cyan-300">FM Equation</div>
                <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                  <MathFormula latex={item.fmEquationLatex} displayMode />
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-violet-300">PM Equation</div>
                <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                  <MathFormula latex={item.pmEquationLatex} displayMode />
                </div>
              </div>
            </div>

            {/* 3. Variable Definitions & 4. Live Values Used */}
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
                <div className="text-[11px] font-semibold text-slate-300">Parameters Compared</div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                  {item.variables.map((v) => (
                    <li key={v.symbol}>
                      <MathFormula latex={v.symbol} className="text-cyan-300" /> — {v.meaning} ({v.unit})
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
                <div className="text-[11px] font-semibold text-slate-300">Identical Physical Inputs</div>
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

            {/* 5. Side-by-Side Step-by-Step Numerical Substitution */}
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <div className="text-[11px] font-medium text-cyan-300">
                  FM Step-by-Step Calculation
                </div>
                <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                  <MathFormula latex={item.fmSubstitutionLatex} displayMode />
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-violet-300">
                  PM Step-by-Step Calculation
                </div>
                <div className="mt-1 overflow-x-auto rounded bg-[#050811] px-3 py-2">
                  <MathFormula latex={item.pmSubstitutionLatex} displayMode />
                </div>
              </div>
            </div>

            {/* 6. Side-by-Side Final Results */}
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  activeMode === 'fm'
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                <span className="font-semibold text-cyan-300">FM Calculated Value: </span>
                <span className="font-mono tabular-nums">{item.fmResultText}</span>
              </div>
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  activeMode === 'pm'
                    ? 'border-violet-500/50 bg-violet-500/10 text-white'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                <span className="font-semibold text-violet-300">PM Calculated Value: </span>
                <span className="font-mono tabular-nums">{item.pmResultText}</span>
              </div>
            </div>

            {/* 7. Physical Meaning */}
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              <span className="font-semibold text-amber-300">Physical &amp; Mathematical Meaning: </span>
              {item.beginnerExplanation}
            </p>
          </article>
        ))}
      </div>

      {/* Parameter Relationships & Side-by-Side Comparison Table */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5 space-y-5">
        <div>
          <h4 className="font-display text-sm font-bold text-white sm:text-base">
            Side-by-Side FM vs. PM Summary Table (Identical Conditions)
          </h4>
          <p className="mt-1 text-xs text-slate-400">
            Direct parameter-by-parameter comparison computed from the live simulation inputs above.
          </p>

          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0b1120] text-slate-300">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Parameter / Metric</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right text-cyan-300">FM</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right text-violet-300">PM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-[#060913] font-mono tabular-nums">
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Carrier Amplitude (Ac) &amp; Frequency (fc)</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    {ic.carrierAmpV.toFixed(2)} V · {ic.carrierFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Message Amplitude (Am) &amp; Frequency (fm)</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    {ic.messageAmpV.toFixed(2)} V · {ic.messageFreqHz.toFixed(0)} Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Modulator Sensitivity (kf vs. kp)</td>
                  <td className="px-3.5 py-2 text-right text-cyan-200">{ic.fm.kfHzPerV.toFixed(1)} Hz/V</td>
                  <td className="px-3.5 py-2 text-right text-violet-200">{ic.pm.kpRadPerV.toFixed(2)} rad/V</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Modulation Index (β_FM vs. β_PM = Δφ)</td>
                  <td className="px-3.5 py-2 text-right text-cyan-200">{ic.fm.beta.toFixed(2)} rad</td>
                  <td className="px-3.5 py-2 text-right text-violet-200">{ic.pm.beta.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Peak Frequency Deviation (Δf)</td>
                  <td className="px-3.5 py-2 text-right text-cyan-200">{ic.fm.peakFreqDevHz.toFixed(1)} Hz</td>
                  <td className="px-3.5 py-2 text-right text-violet-200">{ic.pm.peakFreqDevHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Peak Phase Deviation (Δφ)</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">{ic.fm.peakPhaseDevRad.toFixed(2)} rad</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">{ic.pm.peakPhaseDevRad.toFixed(2)} rad</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Instantaneous Frequency Range [fc − Δf, fc + Δf]</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    [{ic.fm.minInstFreqHz.toFixed(0)}, {ic.fm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                  <td className="px-3.5 py-2 text-right text-slate-100">
                    [{ic.pm.minInstFreqHz.toFixed(0)}, {ic.pm.maxInstFreqHz.toFixed(0)}] Hz
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Average Transmitted Power (P_avg)</td>
                  <td className="px-3.5 py-2 text-right text-emerald-300">{ic.fm.avgPowerW.toFixed(4)} W</td>
                  <td className="px-3.5 py-2 text-right text-emerald-300">{ic.pm.avgPowerW.toFixed(4)} W</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-slate-300">Carson Occupied Bandwidth (BT)</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">{ic.fm.carsonBandwidthHz.toFixed(1)} Hz</td>
                  <td className="px-3.5 py-2 text-right text-slate-100">{ic.pm.carsonBandwidthHz.toFixed(1)} Hz</td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2 font-sans text-amber-200">
                    If fm doubles ({(ic.messageFreqHz * 2).toFixed(0)} Hz) at fixed kf, kp
                  </td>
                  <td className="px-3.5 py-2 text-right text-cyan-200">
                    Δf = {ic.fm.doubleFmDeltaFHz.toFixed(1)} Hz · β = {ic.fm.doubleFmBeta.toFixed(2)}
                  </td>
                  <td className="px-3.5 py-2 text-right text-violet-200">
                    Δf = {ic.pm.doubleFmDeltaFHz.toFixed(1)} Hz · Δφ = {ic.pm.doubleFmBeta.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Explicit Parameter Relationships & Comparison/Contrast */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            <h5 className="text-xs font-semibold text-cyan-300">
              Core Parameter Relationships
            </h5>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
              <li>
                <span className="font-semibold text-white">FM Deviation &amp; Index:</span>{' '}
                <MathFormula latex="\Delta f_{\text{FM}} = k_f A_m" className="text-cyan-200" /> depends only on
                message amplitude, while{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta f_{\text{FM}} / f_m" className="text-cyan-200" />{' '}
                decreases inversely with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-white">PM Phase &amp; Index:</span>{' '}
                <MathFormula latex="\beta_{\text{PM}} = \Delta\phi = k_p A_m" className="text-violet-200" />{' '}
                depends only on amplitude, while{' '}
                <MathFormula latex="\Delta f_{\text{PM}} = \Delta\phi \cdot f_m" className="text-violet-200" />{' '}
                grows linearly with <MathFormula latex="f_m" />.
              </li>
              <li>
                <span className="font-semibold text-white">Message Frequency (fm):</span> Doubling{' '}
                <MathFormula latex="f_m" /> at fixed hardware gains (<MathFormula latex="k_f, k_p" />) halves{' '}
                <MathFormula latex="\beta_{\text{FM}}" /> (constant <MathFormula latex="\Delta f_{\text{FM}}" />)
                but doubles <MathFormula latex="\Delta f_{\text{PM}}" /> (constant <MathFormula latex="\Delta\phi" />).
              </li>
              <li>
                <span className="font-semibold text-white">Carrier Frequency (fc):</span> Sets the spectral
                center <MathFormula latex="f_i(t) = f_c + \dots" /> without changing{' '}
                <MathFormula latex="\Delta f" />, <MathFormula latex="\Delta\phi" />,{' '}
                <MathFormula latex="\beta" />, or <MathFormula latex="P_{\text{avg}}" />.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4">
            <h5 className="text-xs font-semibold text-amber-300">
              Comparison &amp; Contrast: Physical and Mathematical Meaning
            </h5>
            <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-300">
              <p>
                <span className="font-semibold text-white">Similarities:</span> Both FM and PM maintain a strictly
                constant carrier envelope <MathFormula latex="A_c" /> and average power{' '}
                <MathFormula latex="A_c^2/(2R)" />. When a single sinusoidal tone modulates them under matched{' '}
                <MathFormula latex="\beta_{\text{FM}} = \Delta\phi_{\text{PM}}" />, they exhibit the exact same
                peak frequency swing (<MathFormula latex="\Delta f = \beta f_m" />), the same peak phase swing,
                and the same Carson bandwidth <MathFormula latex="B_T = 2(\beta+1)f_m" />.
              </p>
              <p>
                <span className="font-semibold text-white">Key Differences:</span> Physically, FM integrates{' '}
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
