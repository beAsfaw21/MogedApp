import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  runFourierSeriesLab,
  type ComplexFourierCoefficient,
} from '../../simulation-engine/fourierSeries';
import type { WaveformType } from '../../types/simulation';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface FourierSeriesLabPanelProps {
  compactMobileMode?: boolean;
}

export function FourierSeriesLabPanel({
  compactMobileMode = false,
}: FourierSeriesLabPanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const [waveform, setWaveform] = useState<WaveformType>('square');
  const [amplitude, setAmplitude] = useState<number>(1.0);
  const [fundamentalFreqHz, setFundamentalFreqHz] = useState<number>(50);
  const [dutyCycle, setDutyCycle] = useState<number>(0.35);
  const [harmonicsCount, setHarmonicsCount] = useState<number>(7);
  const [hoveredN, setHoveredN] = useState<number | null>(null);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [mobileTableOpen, setMobileTableOpen] = useState<boolean>(false);

  const result = useMemo(
    () =>
      runFourierSeriesLab({
        waveform,
        amplitude,
        fundamentalFreqHz,
        dutyCycle,
        harmonicsCount,
      }),
    [waveform, amplitude, fundamentalFreqHz, dutyCycle, harmonicsCount]
  );

  const hoveredCoeff: ComplexFourierCoefficient | undefined = useMemo(() => {
    if (hoveredN === null) return undefined;
    return result.coefficients.find((c) => c.n === hoveredN);
  }, [hoveredN, result.coefficients]);

  // SVG Time-Domain Plot Geometry
  const timeW = 680;
  const timeH = 230;
  const tPadL = 54;
  const tPadR = 16;
  const tPadT = 18;
  const tPadB = 32;
  const tPlotW = timeW - tPadL - tPadR;
  const tPlotH = timeH - tPadT - tPadB;

  const yMax = useMemo(() => {
    let mx = Math.max(0.5, amplitude * 1.25);
    for (const s of result.samples) {
      if (Math.abs(s.original) * 1.15 > mx) mx = Math.abs(s.original) * 1.15;
      if (Math.abs(s.reconstructed) * 1.15 > mx) mx = Math.abs(s.reconstructed) * 1.15;
    }
    return mx;
  }, [result.samples, amplitude]);

  const maxTimeMs = result.samples[result.samples.length - 1]?.tMs ?? 40;
  const toTimeX = (tMs: number) => tPadL + (tMs / Math.max(1e-6, maxTimeMs)) * tPlotW;
  const toTimeY = (v: number) => tPadT + tPlotH / 2 - (v / yMax) * (tPlotH / 2);

  const origPath = useMemo(
    () =>
      result.samples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTimeX(s.tMs).toFixed(1)} ${toTimeY(s.original).toFixed(1)}`)
        .join(' '),
    [result.samples, maxTimeMs, yMax]
  );
  const reconPath = useMemo(
    () =>
      result.samples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTimeX(s.tMs).toFixed(1)} ${toTimeY(s.reconstructed).toFixed(1)}`)
        .join(' '),
    [result.samples, maxTimeMs, yMax]
  );

  // Two-Sided Spectrum Geometry
  const specW = 540;
  const specH = 220;
  const sPadL = 56;
  const sPadR = 18;
  const sPadT = 18;
  const sPadB = 34;
  const sPlotW = specW - sPadL - sPadR;
  const sPlotH = specH - sPadT - sPadB;
  const fSpan = Math.max(fundamentalFreqHz, harmonicsCount * fundamentalFreqHz);

  const maxMag = useMemo(() => {
    const m = Math.max(0.1, ...result.coefficients.map((c) => c.magnitude));
    return m * 1.15;
  }, [result.coefficients]);

  const toSpecX = (freqHz: number) =>
    sPadL + ((freqHz + fSpan) / (2 * fSpan)) * sPlotW;
  const toMagY = (mag: number) => sPadT + sPlotH - (mag / maxMag) * sPlotH;
  const toPhaseY = (deg: number) => sPadT + ((180 - deg) / 360) * sPlotH;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Complex Exponential Equations (hidden on mobile chapter Simulate tab to avoid duplicating Maths) */}
      {!compactMobileMode && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">
            Complex Exponential Fourier Series (Two-Sided Frequency Representation)
          </div>
          <div className="mt-2.5 min-w-0 rounded border border-slate-200 bg-white px-3 sm:px-4 py-2.5 sm:py-3 dark:border-slate-800/70 dark:bg-[#050811]">
            <MathFormula
              latex={String.raw`\begin{gathered} x(t)=\sum_{n=-\infty}^{\infty} c_n\,e^{j n \omega_0 t}, \qquad c_n = \frac{1}{T_0}\int_{0}^{T_0} x(t)\,e^{-j n \omega_0 t}\,dt \\[4pt] |c_n|=\sqrt{\operatorname{Re}\{c_n\}^2+\operatorname{Im}\{c_n\}^2}, \qquad \angle c_n=\operatorname{atan2}\!\left(\operatorname{Im}\{c_n\},\operatorname{Re}\{c_n\}\right) \end{gathered}`}
              displayMode
            />
          </div>
        </div>
      )}

      {/* Beginner Presets + Core Controls */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 space-y-3.5 dark:border-slate-800 dark:bg-[#070b16]">
        {compactMobileMode ? (
          <>
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
                <label htmlFor="fs-waveform-select" className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Signal Shape
                </label>
                <select
                  id="fs-waveform-select"
                  value={waveform}
                  onChange={(e) => setWaveform(e.target.value as WaveformType)}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                >
                  <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave (sharp edges)</option>
                  <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave (smoother slopes)</option>
                  <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Pure Sinusoid (1 frequency)</option>
                  <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Rectangular Pulse Train</option>
                </select>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  Sharper edges need more high-frequency harmonics to rebuild cleanly.
                </p>
              </div>

              <ParameterSlider
                label="Harmonics Added (N)"
                value={harmonicsCount}
                min={1}
                max={21}
                step={1}
                defaultValue={7}
                precision={0}
                hint="Increase N to sharpen corners and narrow Gibbs ringing; decrease N for a smoother wave."
                onChange={setHarmonicsCount}
              />
            </div>

            {mobileControlsOpen && (
              <div className="space-y-3 pt-1">
                <ParameterSlider
                  label="Fundamental Frequency (f₀)"
                  value={fundamentalFreqHz}
                  min={10}
                  max={200}
                  step={5}
                  defaultValue={50}
                  unit="Hz"
                  precision={0}
                  hint={`Higher f₀ packs more cycles per second (T₀ = ${result.periodMs.toFixed(1)} ms).`}
                  onChange={setFundamentalFreqHz}
                />
                <ParameterSlider
                  label="Amplitude (A)"
                  value={amplitude}
                  min={0.5}
                  max={5.0}
                  step={0.5}
                  defaultValue={1.0}
                  unit="V"
                  precision={1}
                  hint="Scales peak wave height without changing harmonic percentages."
                  onChange={setAmplitude}
                />
                {waveform === 'pulse' && (
                  <ParameterSlider
                    label="Pulse Duty Cycle (d)"
                    value={dutyCycle}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    defaultValue={0.35}
                    precision={2}
                    hint="Wider pulses concentrate power into fewer low harmonics."
                    onChange={setDutyCycle}
                  />
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
              className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
            >
              <span>Advanced settings (Frequency, Amplitude{waveform === 'pulse' ? ', Duty Cycle' : ''})</span>
              <span className="font-mono text-cyan-700 dark:text-cyan-400">{mobileControlsOpen ? 'Hide' : 'Show'}</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-left text-sm font-semibold text-cyan-700 sm:hidden dark:border-slate-800 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
            >
              <span className="truncate">
                Parameters: {waveform} · f₀={fundamentalFreqHz} Hz · N={harmonicsCount}
              </span>
              <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                {mobileControlsOpen ? 'Hide' : 'Tune'}
              </span>
            </button>

            <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2`}>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
            <label htmlFor="fs-waveform-select" className="block text-[15px] font-medium text-slate-800 dark:text-slate-200">
              Periodic Waveform
            </label>
            <select
              id="fs-waveform-select"
              value={waveform}
              onChange={(e) => setWaveform(e.target.value as WaveformType)}
              className="mt-2 min-h-[42px] w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
            >
              <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave (Odd Harmonics · 1/n)</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave (Odd Harmonics · 1/n²)</option>
              <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Pure Sinusoid (Two Conjugate Impulses ±f₀)</option>
              <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Periodic Rectangular Pulse Train</option>
            </select>
            <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
              Period T₀ = <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{result.periodMs.toFixed(2)} ms</span>
              {' · '}ω₀ = <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">{result.omega0RadPerSec.toFixed(1)} rad/s</span>
            </p>
          </div>

          <ParameterSlider
            label="Amplitude (A)"
            value={amplitude}
            min={0.5}
            max={5.0}
            step={0.5}
            defaultValue={1.0}
            unit="V"
            precision={1}
            onChange={setAmplitude}
          />

          <ParameterSlider
            label="Fundamental Frequency (f₀)"
            value={fundamentalFreqHz}
            min={10}
            max={200}
            step={5}
            defaultValue={50}
            unit="Hz"
            precision={0}
            showNumericInput
            hint={`Period T₀ = 1/f₀ = ${result.periodMs.toFixed(2)} ms`}
            onChange={setFundamentalFreqHz}
          />

          <ParameterSlider
            label="Harmonics Truncation (N)"
            value={harmonicsCount}
            min={1}
            max={21}
            step={1}
            defaultValue={7}
            precision={0}
            hint={`Includes harmonics n = −${harmonicsCount} to +${harmonicsCount}`}
            onChange={setHarmonicsCount}
          />

          {waveform === 'pulse' && (
            <div className="sm:col-span-2">
              <ParameterSlider
                label="Pulse Duty Cycle (d)"
                value={dutyCycle}
                min={0.1}
                max={0.9}
                step={0.05}
                defaultValue={0.35}
                precision={2}
                hint="Changing duty cycle shifts the sinc spectral envelope nulls at n·d = integer."
                onChange={setDutyCycle}
              />
            </div>
          )}
            </div>
          </>
        )}
      </div>

      {/* Time-Domain Reconstruction Overlay */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Time-Domain Reconstruction: Original x(t) vs. N-Harmonic Sum x_N(t)
            </h3>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Showing 2 full periods ({maxTimeMs.toFixed(1)} ms) summed across n = −{harmonicsCount} … +{harmonicsCount}.
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span className="h-0.5 w-4 bg-slate-500 dark:bg-slate-400" aria-hidden="true" /> Original x(t)
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300">
              <span className="h-0.5 w-4 bg-cyan-600 dark:bg-cyan-400" aria-hidden="true" /> Reconstructed x_N(t)
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${timeW} ${timeH}`}
          className="mt-3 h-48 sm:h-72 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
          role="img"
          aria-label="Original versus reconstructed Fourier series time-domain waveform"
        >
          {[-1, -0.5, 0, 0.5, 1].map((frac) => {
            const val = frac * yMax;
            const y = toTimeY(val);
            return (
              <g key={frac}>
                <line
                  x1={tPadL}
                  y1={y}
                  x2={tPadL + tPlotW}
                  y2={y}
                  stroke={frac === 0 ? palette.axis : palette.grid}
                />
                <text
                  x={tPadL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill={palette.tick}
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {val.toFixed(1)}V
                </text>
              </g>
            );
          })}
          {[0, 0.5, 1, 1.5, 2].map((p) => {
            const tMs = (p / 2) * maxTimeMs;
            const x = toTimeX(tMs);
            return (
              <g key={p}>
                <line x1={x} y1={tPadT} x2={x} y2={tPadT + tPlotH} stroke={palette.grid} />
                <text
                  x={x}
                  y={timeH - 9}
                  textAnchor={p === 0 ? 'start' : p === 2 ? 'end' : 'middle'}
                  fill={palette.tick}
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {tMs.toFixed(1)} ms
                </text>
              </g>
            );
          })}
          <path
            d={origPath}
            fill="none"
            stroke={isLight ? 'rgba(71, 85, 105, 0.65)' : 'rgba(148,163,184,0.65)'}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <path d={reconPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.1" />
        </svg>
      </div>

      {/* TWO SEPARATE TWO-SIDED SPECTRA: Magnitude |c_n| AND Phase <c_n vs Frequency (Hz) */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* (A) Two-Sided Magnitude Spectrum |c_n| */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Two-Sided Magnitude Spectrum |c_n| vs. Frequency (Hz)
            </h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-cyan-700 dark:text-cyan-300 tabular-nums">
              [−{fSpan} Hz, +{fSpan} Hz]
            </span>
          </div>
          <p className="mt-1 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Shows both negative (−nf₀) and positive (+nf₀) complex exponential amplitudes. Hover any line to inspect c_n.
          </p>

          <svg
            viewBox={`0 0 ${specW} ${specH}`}
            className="mt-3 h-48 sm:h-64 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Two-sided Fourier series magnitude spectrum in Hertz"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const mag = f * maxMag;
              const y = toMagY(mag);
              return (
                <g key={f}>
                  <line x1={sPadL} y1={y} x2={sPadL + sPlotW} y2={y} stroke={palette.grid} />
                  <text
                    x={sPadL - 6}
                    y={y + 4}
                    textAnchor="end"
                    fill={palette.tick}
                    fontSize="12"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {mag.toFixed(2)}
                  </text>
                </g>
              );
            })}
            <line
              x1={toSpecX(0)}
              y1={sPadT}
              x2={toSpecX(0)}
              y2={sPadT + sPlotH}
              stroke={palette.axis}
              strokeDasharray="3 3"
            />
            {[-fSpan, -Math.round(fSpan / 2), 0, Math.round(fSpan / 2), fSpan].map((fHz, idx) => (
              <text
                key={`${fHz}-${idx}`}
                x={toSpecX(fHz)}
                y={specH - 9}
                textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                fill={palette.tick}
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
              >
                {fHz} Hz
              </text>
            ))}
            {result.coefficients.map((c) => {
              const x = toSpecX(c.freqHz);
              const base = toMagY(0);
              const top = toMagY(c.magnitude);
              const active = hoveredN === c.n;
              if (c.isZero) {
                return (
                  <rect
                    key={c.n}
                    x={x - 6}
                    y={sPadT}
                    width={12}
                    height={sPlotH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredN(c.n)}
                    onMouseLeave={() => setHoveredN(null)}
                  />
                );
              }
              return (
                <g
                  key={c.n}
                  onMouseEnter={() => setHoveredN(c.n)}
                  onMouseLeave={() => setHoveredN(null)}
                  className="cursor-pointer"
                >
                  <rect x={x - 7} y={sPadT} width={14} height={sPlotH} fill="transparent" />
                  <line
                    x1={x}
                    y1={base}
                    x2={x}
                    y2={top}
                    stroke={active ? palette.traceDemod : palette.tracePrimary}
                    strokeWidth={active ? 3 : 2}
                  />
                  <circle
                    cx={x}
                    cy={top}
                    r={active ? 4.5 : 3.2}
                    fill={active ? palette.traceDemod : palette.tracePrimary}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* (B) Two-Sided Phase Spectrum ∠c_n */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Two-Sided Phase Spectrum ∠c_n (Degrees) vs. Frequency (Hz)
            </h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-amber-700 dark:text-amber-300">
              Near-zero |c_n| &lt; 10⁻⁶ masked
            </span>
          </div>
          <p className="mt-1 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Odd conjugate symmetry: ∠c_(−n) = −∠c_n. Near-zero harmonics are suppressed to avoid numerical noise.
          </p>

          <svg
            viewBox={`0 0 ${specW} ${specH}`}
            className="mt-3 h-48 sm:h-64 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Two-sided Fourier series phase spectrum in degrees versus Hertz"
          >
            {[-180, -90, 0, 90, 180].map((deg) => {
              const y = toPhaseY(deg);
              return (
                <g key={deg}>
                  <line
                    x1={sPadL}
                    y1={y}
                    x2={sPadL + sPlotW}
                    y2={y}
                    stroke={deg === 0 ? palette.axis : palette.grid}
                  />
                  <text
                    x={sPadL - 6}
                    y={y + 4}
                    textAnchor="end"
                    fill={palette.tick}
                    fontSize="12"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {deg}°
                  </text>
                </g>
              );
            })}
            <line
              x1={toSpecX(0)}
              y1={sPadT}
              x2={toSpecX(0)}
              y2={sPadT + sPlotH}
              stroke={palette.axis}
              strokeDasharray="3 3"
            />
            {[-fSpan, -Math.round(fSpan / 2), 0, Math.round(fSpan / 2), fSpan].map((fHz, idx) => (
              <text
                key={`${fHz}-${idx}`}
                x={toSpecX(fHz)}
                y={specH - 9}
                textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                fill={palette.tick}
                fontSize="12"
                fontFamily="IBM Plex Mono, monospace"
              >
                {fHz} Hz
              </text>
            ))}
            {result.coefficients.map((c) => {
              const x = toSpecX(c.freqHz);
              if (c.isZero || c.phaseDeg === null) {
                return (
                  <rect
                    key={c.n}
                    x={x - 6}
                    y={sPadT}
                    width={12}
                    height={sPlotH}
                    fill="transparent"
                    onMouseEnter={() => setHoveredN(c.n)}
                    onMouseLeave={() => setHoveredN(null)}
                  />
                );
              }
              const y0 = toPhaseY(0);
              const yP = toPhaseY(c.phaseDeg);
              const active = hoveredN === c.n;
              return (
                <g
                  key={c.n}
                  onMouseEnter={() => setHoveredN(c.n)}
                  onMouseLeave={() => setHoveredN(null)}
                  className="cursor-pointer"
                >
                  <rect x={x - 7} y={sPadT} width={14} height={sPlotH} fill="transparent" />
                  <line
                    x1={x}
                    y1={y0}
                    x2={x}
                    y2={yP}
                    stroke={active ? palette.tracePrimary : palette.traceEnvelope}
                    strokeWidth={active ? 3 : 2}
                  />
                  <circle
                    cx={x}
                    cy={yP}
                    r={active ? 4.5 : 3.2}
                    fill={active ? palette.tracePrimary : palette.traceEnvelope}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Hovered Harmonic Inspector + Parseval Power Readouts */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 lg:grid-cols-4 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="min-w-0 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Hovered Harmonic</div>
          <div className="mt-1 font-mono text-sm font-semibold text-amber-700 dark:text-amber-300 tabular-nums break-words">
            {hoveredCoeff
              ? `n = ${hoveredCoeff.n} (${hoveredCoeff.freqHz} Hz) · |c|=${hoveredCoeff.magnitude.toFixed(4)} · ∠=${
                  hoveredCoeff.phaseDeg !== null ? `${hoveredCoeff.phaseDeg.toFixed(1)}°` : 'Suppressed'
                }`
              : 'Hover spectrum stem or table row'}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Signal Power</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {result.totalPowerW.toFixed(4)} W
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Parseval Captured Power</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {result.powerCapturedPct.toFixed(2)}% ({result.reconstructedPowerW.toFixed(4)} W)
          </div>
        </div>
        <div className="min-w-0 col-span-2 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">RMS Approximation Error</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
            {result.rmsErrorV.toFixed(4)} V
          </div>
        </div>
      </div>

      {/* Complex Fourier Coefficient Table */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            Complex Exponential Coefficient Table (c_n = Re{'{c_n}'} + j·Im{'{c_n}'})
          </h3>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-slate-600 dark:text-slate-400 sm:inline">
              Showing active harmonics (n = −{Math.min(harmonicsCount, 9)} to +{Math.min(harmonicsCount, 9)})
            </span>
            <button
              type="button"
              onClick={() => setMobileTableOpen((v) => !v)}
              aria-expanded={mobileTableOpen}
              className="min-h-[40px] rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-700 md:hidden dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
            >
              {mobileTableOpen ? 'Hide Table' : 'Show Coefficient Table'}
            </button>
          </div>
        </div>
        <div className={`${mobileTableOpen ? 'block' : 'hidden'} md:block mt-3 max-h-72 overflow-auto rounded border border-slate-200 dark:border-slate-800`}>
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 text-slate-800 dark:bg-[#0b1120] dark:text-slate-200">
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="px-3.5 py-2.5 font-semibold">Harmonic (n)</th>
                <th className="px-3.5 py-2.5 font-semibold">Freq (Hz)</th>
                <th className="px-3.5 py-2.5 font-semibold">Real Re{'{c_n}'}</th>
                <th className="px-3.5 py-2.5 font-semibold">Imag Im{'{c_n}'}</th>
                <th className="px-3.5 py-2.5 font-semibold">Magnitude |c_n|</th>
                <th className="px-3.5 py-2.5 font-semibold">Phase ∠c_n</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white font-mono tabular-nums dark:divide-slate-800/70 dark:bg-[#090f1d]">
              {result.coefficients
                .filter((c) => Math.abs(c.n) <= 9)
                .map((c) => (
                  <tr
                    key={c.n}
                    onMouseEnter={() => setHoveredN(c.n)}
                    onMouseLeave={() => setHoveredN(null)}
                    className={`transition-colors ${
                      hoveredN === c.n
                        ? 'bg-cyan-50 text-slate-900 dark:bg-cyan-500/10 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    } ${c.isZero ? 'opacity-55' : ''}`}
                  >
                    <td className="px-3.5 py-2 font-semibold text-cyan-700 dark:text-cyan-300">n = {c.n}</td>
                    <td className="px-3.5 py-2">{c.freqHz} Hz</td>
                    <td className="px-3.5 py-2">{c.real.toFixed(4)}</td>
                    <td className="px-3.5 py-2">{c.imag.toFixed(4)}</td>
                    <td className="px-3.5 py-2 text-slate-900 dark:text-white">{c.magnitude.toFixed(4)}</td>
                    <td className="px-3.5 py-2 text-amber-700 dark:text-amber-300">
                      {c.isZero || c.phaseDeg === null ? '— (≈ 0)' : `${c.phaseDeg.toFixed(1)}°`}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
