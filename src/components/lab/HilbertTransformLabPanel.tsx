import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  runHilbertTransformLab,
  type HilbertWaveformChoice,
} from '../../simulation-engine/hilbertLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface HilbertTransformLabPanelProps {
  compactMobileMode?: boolean;
}

export function HilbertTransformLabPanel({
  compactMobileMode = false,
}: HilbertTransformLabPanelProps = {}) {
  const palette = useChartTheme();
  const [waveform, setWaveform] = useState<HilbertWaveformChoice>('sine');
  const [amplitude, setAmplitude] = useState<number>(1.0);
  const [frequencyHz, setFrequencyHz] = useState<number>(48);
  const [pulseWidthMs, setPulseWidthMs] = useState<number>(20);
  const [showEnvelope, setShowEnvelope] = useState<boolean>(true);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [mobileNotesOpen, setMobileNotesOpen] = useState<boolean>(false);

  const result = useMemo(
    () =>
      runHilbertTransformLab({
        waveform,
        amplitude,
        frequencyHz,
        pulseWidthMs,
      }),
    [waveform, amplitude, frequencyHz, pulseWidthMs]
  );

  // Time-domain geometry
  const tw = 680;
  const th = 235;
  const tpL = 56;
  const tpR = 16;
  const tpT = 18;
  const tpB = 32;
  const tpW = tw - tpL - tpR;
  const tpH = th - tpT - tpB;

  const tMin = result.timeSamples[0]?.tMs ?? 0;
  const tMax = result.timeSamples[result.timeSamples.length - 1]?.tMs ?? 50;
  const yMax = useMemo(() => {
    let mx = Math.max(0.5, amplitude * 1.25);
    for (const p of result.timeSamples) {
      if (Math.abs(p.original) * 1.15 > mx) mx = Math.abs(p.original) * 1.15;
      if (Math.abs(p.hilbert) * 1.15 > mx) mx = Math.abs(p.hilbert) * 1.15;
      if (showEnvelope && Math.abs(p.envelope) * 1.15 > mx) mx = Math.abs(p.envelope) * 1.15;
    }
    return Math.min(amplitude * 3.2, mx);
  }, [result.timeSamples, amplitude, showEnvelope]);

  const toTX = (tMs: number) => tpL + ((tMs - tMin) / Math.max(1e-6, tMax - tMin)) * tpW;
  const toTY = (v: number) => {
    const clamped = Math.max(-yMax, Math.min(yMax, v));
    return tpT + tpH / 2 - (clamped / yMax) * (tpH / 2);
  };

  const origTimePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTY(p.original).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, tMin, tMax, yMax]
  );
  const hilbTimePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTY(p.hilbert).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, tMin, tMax, yMax]
  );
  const envTimePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTY(p.envelope).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, tMin, tMax, yMax]
  );

  // Two-sided Frequency Spectrum geometry
  const fw = 540;
  const fh = 218;
  const fpL = 56;
  const fpR = 16;
  const fpT = 18;
  const fpB = 32;
  const fpW = fw - fpL - fpR;
  const fpH = fh - fpT - fpB;
  const fSpan = result.maxFreqDisplayHz;

  const maxSpecMag = useMemo(() => {
    const m = Math.max(0.05, ...result.spectrum.map((s) => Math.max(s.origMag, s.hilbertMag)));
    return m * 1.15;
  }, [result.spectrum]);

  const toFX = (f: number) => fpL + ((f + fSpan) / (2 * fSpan)) * fpW;
  const toFMagY = (m: number) => fpT + fpH - (m / maxSpecMag) * fpH;
  const toFPhaseY = (deg: number) => fpT + ((180 - deg) / 360) * fpH;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Hilbert Equation (hidden on mobile Simulate to avoid duplicating Maths) */}
      {!compactMobileMode && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">
            Hilbert Transform Transfer Function (−90° Positive Frequencies, +90° Negative Frequencies)
          </div>
          <div className="mt-2.5 min-w-0 rounded border border-slate-200 bg-white px-3 sm:px-4 py-2.5 sm:py-3 dark:border-slate-800/70 dark:bg-[#050811]">
            <MathFormula
              latex={String.raw`\hat{X}(f) = -j\,\operatorname{sgn}(f)\,X(f) = \begin{cases} |X(f)|\,e^{j(\angle X(f) - 90^\circ)}, & f > 0 \\ 0, & f = 0 \\ |X(f)|\,e^{j(\angle X(f) + 90^\circ)}, & f < 0 \end{cases}`}
              displayMode
            />
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 space-y-3.5 dark:border-slate-800 dark:bg-[#070b16]">
        {compactMobileMode ? (
          <>
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
                <label htmlFor="hilbert-waveform-select" className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Input Signal
                </label>
                <select
                  id="hilbert-waveform-select"
                  value={waveform}
                  onChange={(e) => setWaveform(e.target.value as HilbertWaveformChoice)}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                >
                  <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Cosine Wave (shifts 90° to Sine)</option>
                  <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
                  <option value="single-rect-pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Single Rectangular Pulse</option>
                  <option value="periodic-square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Periodic Square Wave</option>
                </select>
              </div>

              {waveform === 'single-rect-pulse' ? (
                <ParameterSlider
                  label="Pulse Width (τ)"
                  value={pulseWidthMs}
                  min={8}
                  max={60}
                  step={4}
                  defaultValue={20}
                  unit="ms"
                  precision={0}
                  hint="Wider pulse widens the flat plateau before edge spikes."
                  onChange={setPulseWidthMs}
                />
              ) : (
                <ParameterSlider
                  label="Signal Frequency (f₀)"
                  value={frequencyHz}
                  min={16}
                  max={128}
                  step={8}
                  defaultValue={48}
                  unit="Hz"
                  precision={0}
                  hint="Increase f₀ to compress cycles; both x(t) and its 90°-shifted Hilbert wave speed up."
                  onChange={setFrequencyHz}
                />
              )}
            </div>

            {mobileControlsOpen && (
              <div className="space-y-3 pt-1">
                <ParameterSlider
                  label="Amplitude (A)"
                  value={amplitude}
                  min={0.5}
                  max={4.0}
                  step={0.5}
                  defaultValue={1.0}
                  unit="V"
                  precision={1}
                  onChange={setAmplitude}
                />
                <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEnvelope}
                    onChange={(e) => setShowEnvelope(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-cyan-700 dark:border-slate-700 dark:accent-cyan-400"
                  />
                  <span>Show Analytic Envelope |z(t)|</span>
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
              className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
            >
              <span>Advanced settings (Amplitude, Envelope overlay)</span>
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
                Parameters: {waveform} · A={amplitude.toFixed(1)}V · {waveform === 'single-rect-pulse' ? `τ=${pulseWidthMs}ms` : `f₀=${frequencyHz}Hz`}
              </span>
              <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                {mobileControlsOpen ? 'Hide' : 'Tune'}
              </span>
            </button>

            <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
            <label htmlFor="hilbert-waveform-select" className="block text-[15px] font-medium text-slate-800 dark:text-slate-200">
              Input Waveform (4 Canonical Test Cases)
            </label>
            <select
              id="hilbert-waveform-select"
              value={waveform}
              onChange={(e) => setWaveform(e.target.value as HilbertWaveformChoice)}
              className="mt-2 min-h-[42px] w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
            >
              <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">1. Sinusoidal cos(2πf₀t)</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">2. Triangle Wave (Periodic)</option>
              <option value="single-rect-pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">3. Single Rectangular Pulse</option>
              <option value="periodic-square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">4. Periodic Square Wave</option>
            </select>
            <label className="mt-3.5 inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={showEnvelope}
                onChange={(e) => setShowEnvelope(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-cyan-700 dark:border-slate-700 dark:accent-cyan-400"
              />
              <span>Overlay Envelope |z(t)| = √(x² + x̂²)</span>
            </label>
          </div>

          <ParameterSlider
            label="Amplitude (A)"
            value={amplitude}
            min={0.5}
            max={4.0}
            step={0.5}
            defaultValue={1.0}
            unit="V"
            precision={1}
            onChange={setAmplitude}
          />

          {waveform === 'single-rect-pulse' ? (
            <ParameterSlider
              label="Single Pulse Width (τ)"
              value={pulseWidthMs}
              min={8}
              max={60}
              step={4}
              defaultValue={20}
              unit="ms"
              precision={0}
              hint="Non-periodic pulse centered in the observation window."
              onChange={setPulseWidthMs}
            />
          ) : (
            <ParameterSlider
              label="Periodic Frequency (f₀)"
              value={frequencyHz}
              min={16}
              max={128}
              step={8}
              defaultValue={48}
              unit="Hz"
              precision={0}
              hint="Multiples of 4 Hz align cleanly with the FFT frequency grid."
              onChange={setFrequencyHz}
            />
          )}
            </div>
          </>
        )}
      </div>

      {/* Time-Domain Overlay */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            Time-Domain Comparison: Original x(t) vs. Hilbert Transform x̂(t)
          </h3>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
              <span className="h-0.5 w-4 bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" /> Original x(t)
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-700 dark:text-cyan-300">
              <span className="h-0.5 w-4 bg-cyan-600 dark:bg-cyan-400" aria-hidden="true" /> Hilbert x̂(t)
            </span>
            {showEnvelope && (
              <span className="inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300">
                <span className="h-0.5 w-4 border-t border-dashed border-violet-600 dark:border-violet-400" aria-hidden="true" /> Envelope |z(t)|
              </span>
            )}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${tw} ${th}`}
          className="mt-3 h-48 sm:h-72 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
          role="img"
          aria-label="Time-domain comparison of original signal and its Hilbert transform"
        >
          {[-1, -0.5, 0, 0.5, 1].map((frac) => {
            const val = frac * yMax;
            const y = toTY(val);
            return (
              <g key={frac}>
                <line
                  x1={tpL}
                  y1={y}
                  x2={tw - tpR}
                  y2={y}
                  stroke={frac === 0 ? palette.axis : palette.grid}
                />
                <text x={tpL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                  {val.toFixed(1)}V
                </text>
              </g>
            );
          })}
          {[tMin, (tMin + tMax) / 2, tMax].map((t, idx) => (
            <text
              key={`${t}-${idx}`}
              x={toTX(t)}
              y={th - 9}
              textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
              fill={palette.tick}
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              {t.toFixed(1)} ms
            </text>
          ))}
          <path d={origTimePath} fill="none" stroke={palette.traceMessage} strokeWidth="1.9" />
          <path d={hilbTimePath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.0" />
          {showEnvelope && (
            <path d={envTimePath} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.5" strokeDasharray="5 3" />
          )}
        </svg>
      </div>

      {/* Frequency-Domain Comparison: Two-Sided Magnitude & Phase */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Two-Sided Magnitude: |X(f)| vs. |X̂(f)|
            </h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-cyan-700 dark:text-cyan-300 tabular-nums">
              df = {(result.sampleRateHz / result.fftSize).toFixed(0)} Hz
            </span>
          </div>
          <p className="mt-1 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            All non-DC frequency magnitudes stay identical (|X̂(f)| = |X(f)|), while DC (f = 0 Hz) is zeroed.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            className="mt-3 h-48 sm:h-64 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Original versus Hilbert transformed two-sided magnitude spectrum"
          >
            <line x1={fpL} y1={toFMagY(0)} x2={fw - fpR} y2={toFMagY(0)} stroke={palette.axis} />
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            <text x={fpL - 6} y={fpT + 10} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
              {maxSpecMag.toFixed(2)}
            </text>
            <text x={fpL - 6} y={toFMagY(0)} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
              0
            </text>
            {[-fSpan, 0, fSpan].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            <path
              d={result.spectrum.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toFX(s.freqHz).toFixed(1)} ${toFMagY(s.origMag).toFixed(1)}`).join(' ')}
              fill="none"
              stroke={palette.traceMessage}
              strokeWidth="2.4"
              opacity="0.7"
            />
            <path
              d={result.spectrum.map((s, i) => `${i === 0 ? 'M' : 'L'} ${toFX(s.freqHz).toFixed(1)} ${toFMagY(s.hilbertMag).toFixed(1)}`).join(' ')}
              fill="none"
              stroke={palette.tracePrimary}
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
          </svg>
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Two-Sided Phase: ∠X(f) vs. ∠X̂(f)
            </h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-amber-700 dark:text-amber-300">−90° (f&gt;0) / +90° (f&lt;0)</span>
          </div>
          <p className="mt-1 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Green dots = Original ∠X(f); Cyan dots = Hilbert ∠X̂(f) shifted by ∓90°.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            className="mt-3 h-48 sm:h-64 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Original versus Hilbert transformed two-sided phase spectrum"
          >
            {[-180, -90, 0, 90, 180].map((deg) => (
              <g key={deg}>
                <line x1={fpL} y1={toFPhaseY(deg)} x2={fw - fpR} y2={toFPhaseY(deg)} stroke={deg === 0 ? palette.axis : palette.grid} />
                <text x={fpL - 6} y={toFPhaseY(deg) + 4} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                  {deg}°
                </text>
              </g>
            ))}
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            {[-fSpan, 0, fSpan].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            {result.spectrum.map((s) => (
              <g key={s.freqHz}>
                {s.origPhaseDeg !== null && (
                  <circle cx={toFX(s.freqHz)} cy={toFPhaseY(s.origPhaseDeg)} r="2.8" fill={palette.traceMessage} />
                )}
                {s.hilbertPhaseDeg !== null && (
                  <circle cx={toFX(s.freqHz)} cy={toFPhaseY(s.hilbertPhaseDeg)} r="2.3" fill={palette.tracePrimary} />
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Physical Behavior & Finite-Window FFT Limitation Explanation */}
      <div>
        <button
          type="button"
          onClick={() => setMobileNotesOpen((v) => !v)}
          aria-expanded={mobileNotesOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 md:hidden dark:border-slate-800 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
        >
          <span>Waveform Behavior &amp; Finite-Window FFT Notes</span>
          <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
            {mobileNotesOpen ? 'Hide' : 'Show'}
          </span>
        </button>

        <div className={`${mobileNotesOpen ? 'mt-3 grid' : 'hidden'} gap-4 md:grid md:grid-cols-2`}>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">
              Why Does the Waveform Change Shape?
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {result.waveformBehaviorSummary}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Finite-Window FFT &amp; Discontinuity Ringing
            </div>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
              {result.numericalLimitationNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
