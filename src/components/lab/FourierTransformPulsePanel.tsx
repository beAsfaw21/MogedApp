import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  runFourierTransformPulseLab,
  type SinglePulseType,
} from '../../simulation-engine/fourierTransformPulse';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface FourierTransformPulsePanelProps {
  compactMobileMode?: boolean;
}

export function FourierTransformPulsePanel({
  compactMobileMode = false,
}: FourierTransformPulsePanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const [pulseType, setPulseType] = useState<SinglePulseType>('rect');
  const [amplitude, setAmplitude] = useState<number>(2.0);
  const [widthMs, setWidthMs] = useState<number>(4.0);
  const [shiftMs, setShiftMs] = useState<number>(0.0);
  const [maxFreqHz, setMaxFreqHz] = useState<number>(1000);
  const [resolutionPoints, setResolutionPoints] = useState<number>(321);
  const [hoverFreqHz, setHoverFreqHz] = useState<number | null>(null);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);

  const result = useMemo(
    () =>
      runFourierTransformPulseLab({
        pulseType,
        amplitude,
        widthMs,
        shiftMs,
        maxFreqHz,
        resolutionPoints,
      }),
    [pulseType, amplitude, widthMs, shiftMs, maxFreqHz, resolutionPoints]
  );

  const hoveredPoint = useMemo(() => {
    if (hoverFreqHz === null || result.spectrum.length === 0) return null;
    return result.spectrum.reduce((best, curr) =>
      Math.abs(curr.freqHz - hoverFreqHz) < Math.abs(best.freqHz - hoverFreqHz) ? curr : best
    );
  }, [hoverFreqHz, result.spectrum]);

  // 1. Time Pulse Geometry
  const tw = 640;
  const th = 190;
  const tpL = 54;
  const tpR = 16;
  const tpT = 18;
  const tpB = 30;
  const tMin = result.timeSamples[0]?.tMs ?? -20;
  const tMax = result.timeSamples[result.timeSamples.length - 1]?.tMs ?? 20;
  const toTX = (tMs: number) => tpL + ((tMs - tMin) / Math.max(1e-6, tMax - tMin)) * (tw - tpL - tpR);
  const toTY = (v: number) => tpT + (th - tpT - tpB) - (v / (amplitude * 1.2)) * (th - tpT - tpB);
  const pulsePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTY(p.amplitudeV).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, amplitude, tMin, tMax]
  );

  // Frequency Spectra Geometry
  const fw = 520;
  const fh = 198;
  const fpL = 62;
  const fpR = 16;
  const fpT = 18;
  const fpB = 30;
  const fpW = fw - fpL - fpR;
  const fpH = fh - fpT - fpB;

  const peakMag = Math.max(1e-6, result.dcValue * 1.12);
  const toFX = (f: number) => fpL + ((f + maxFreqHz) / (2 * maxFreqHz)) * fpW;
  const toSignedY = (val: number) => fpT + fpH / 2 - (val / peakMag) * (fpH / 2);
  const toMagY = (mag: number) => fpT + fpH - (mag / peakMag) * fpH;
  const toPhaseY = (deg: number) => fpT + ((180 - deg) / 360) * fpH;

  const rePath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toSignedY(p.real).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxFreqHz, peakMag]
  );
  const imPath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toSignedY(p.imag).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxFreqHz, peakMag]
  );
  const magPath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toMagY(p.magnitude).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxFreqHz, peakMag]
  );

  const handleSpecHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * fw;
    const f = -maxFreqHz + ((xSvg - fpL) / fpW) * (2 * maxFreqHz);
    setHoverFreqHz(Math.max(-maxFreqHz, Math.min(maxFreqHz, f)));
  };

  const hoverLineStroke = isLight ? 'rgba(217, 119, 6, 0.75)' : 'rgba(251,191,36,0.6)';
  const nullMarkerStroke = isLight ? 'rgba(5, 150, 105, 0.48)' : 'rgba(52,211,153,0.4)';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Continuous Fourier Transform Pulse Equation (hidden on mobile Simulate to avoid formula duplication) */}
      {!compactMobileMode && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">
            Non-Periodic Single Pulse Continuous Fourier Transform (Continuous Spectrum Density)
          </div>
          <div className="mt-2.5 min-w-0 rounded border border-slate-200 bg-white px-3 sm:px-4 py-2.5 sm:py-3 dark:border-slate-800/70 dark:bg-[#050811]">
            <MathFormula
              latex={
                pulseType === 'rect'
                  ? String.raw`\begin{gathered} X(f) = \int_{-\infty}^{\infty} x(t)\,e^{-j2\pi f t}\,dt = A\tau\,\operatorname{sinc}(f\tau)\,e^{-j2\pi f t_0} \\[4pt] \text{First Spectral Null: } f_{\text{null}} = \frac{1}{\tau} \end{gathered}`
                  : String.raw`\begin{gathered} X(f) = \int_{-\infty}^{\infty} x(t)\,e^{-j2\pi f t}\,dt = \frac{A\tau}{2}\,\operatorname{sinc}^2\!\left(\frac{f\tau}{2}\right)e^{-j2\pi f t_0} \\[4pt] \text{First Spectral Null: } f_{\text{null}} = \frac{2}{\tau} \end{gathered}`
              }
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
                <label htmlFor="cft-pulse-type" className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Pulse Shape
                </label>
                <select
                  id="cft-pulse-type"
                  value={pulseType}
                  onChange={(e) => setPulseType(e.target.value as SinglePulseType)}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                >
                  <option value="rect" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Rectangular Pulse</option>
                  <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangular Pulse</option>
                </select>
              </div>

              <ParameterSlider
                label="Pulse Width (τ)"
                value={widthMs}
                min={1.0}
                max={12.0}
                step={0.5}
                defaultValue={4.0}
                unit="ms"
                precision={1}
                hint="Narrowing τ widens the frequency lobe; widening τ compresses bandwidth."
                onChange={setWidthMs}
              />
            </div>

            {mobileControlsOpen && (
              <div className="space-y-3 pt-1">
                <ParameterSlider
                  label="Time Shift (t₀)"
                  value={shiftMs}
                  min={-6.0}
                  max={6.0}
                  step={0.5}
                  defaultValue={0.0}
                  unit="ms"
                  precision={1}
                  hint="Shifts phase slope without changing magnitude |X(f)|."
                  onChange={setShiftMs}
                />
                <ParameterSlider
                  label="Pulse Amplitude (A)"
                  value={amplitude}
                  min={0.5}
                  max={5.0}
                  step={0.5}
                  defaultValue={2.0}
                  unit="V"
                  precision={1}
                  onChange={setAmplitude}
                />
                <ParameterSlider
                  label="Frequency Span (±f_max)"
                  value={maxFreqHz}
                  min={400}
                  max={2500}
                  step={100}
                  defaultValue={1000}
                  unit="Hz"
                  precision={0}
                  onChange={setMaxFreqHz}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
              className="flex min-h-[44px] w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
            >
              <span>Advanced settings (Time Shift, Amplitude, Span)</span>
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
                Parameters: {pulseType} · A={amplitude.toFixed(1)}V · τ={widthMs.toFixed(1)}ms · t₀={shiftMs.toFixed(1)}ms
              </span>
              <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
                {mobileControlsOpen ? 'Hide' : 'Tune'}
              </span>
            </button>

            <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
            <label htmlFor="cft-pulse-type" className="block text-[15px] font-medium text-slate-800 dark:text-slate-200">
              Single Non-Periodic Pulse Shape
            </label>
            <select
              id="cft-pulse-type"
              value={pulseType}
              onChange={(e) => setPulseType(e.target.value as SinglePulseType)}
              className="mt-2 min-h-[42px] w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
            >
              <option value="rect" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Rectangular Pulse Π((t−t₀)/τ)</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangular Pulse Λ((t−t₀)/τ)</option>
            </select>
            <p className="mt-2.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              Non-periodic energy signal: spectrum is continuous across all frequencies (no discrete c_n lines).
            </p>
          </div>

          <ParameterSlider
            label="Pulse Amplitude (A)"
            value={amplitude}
            min={0.5}
            max={5.0}
            step={0.5}
            defaultValue={2.0}
            unit="V"
            precision={1}
            onChange={setAmplitude}
          />

          <ParameterSlider
            label="Pulse Width (τ)"
            value={widthMs}
            min={1.0}
            max={12.0}
            step={0.5}
            defaultValue={4.0}
            unit="ms"
            precision={1}
            hint="Wider pulse τ compresses main lobe (f_null shrinks) — time-bandwidth reciprocity."
            onChange={setWidthMs}
          />

          <ParameterSlider
            label="Time Shift (t₀)"
            value={shiftMs}
            min={-6.0}
            max={6.0}
            step={0.5}
            defaultValue={0.0}
            unit="ms"
            precision={1}
            hint="Shifts Re{X(f)}, Im{X(f)}, and Phase ∠X(f) without changing Magnitude |X(f)|."
            onChange={setShiftMs}
          />

          <ParameterSlider
            label="Frequency Span (±f_max)"
            value={maxFreqHz}
            min={400}
            max={2500}
            step={100}
            defaultValue={1000}
            unit="Hz"
            precision={0}
            onChange={setMaxFreqHz}
          />

          <ParameterSlider
            label="Curve Resolution"
            value={resolutionPoints}
            min={121}
            max={601}
            step={40}
            defaultValue={321}
            unit="pts"
            precision={0}
            onChange={setResolutionPoints}
          />
            </div>
          </>
        )}
      </div>

      {/* 5 Required Visualizations */}
      {/* 1. Original Single Pulse x(t) */}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            1. Original Non-Periodic Time Pulse x(t)
          </h3>
          <span className="font-mono text-sm text-cyan-700 dark:text-cyan-300 tabular-nums">
            τ = {widthMs.toFixed(1)} ms · t₀ = {shiftMs.toFixed(1)} ms
          </span>
        </div>
        <svg
          viewBox={`0 0 ${tw} ${th}`}
          className="mt-3 h-44 sm:h-56 w-full rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
          role="img"
          aria-label="Single non-periodic pulse in the time domain"
        >
          {[0, 0.5, 1].map((frac) => {
            const v = frac * amplitude;
            const y = toTY(v);
            return (
              <g key={frac}>
                <line x1={tpL} y1={y} x2={tw - tpR} y2={y} stroke={palette.grid} />
                <text x={tpL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                  {v.toFixed(1)}V
                </text>
              </g>
            );
          })}
          <line x1={toTX(0)} y1={tpT} x2={toTX(0)} y2={th - tpB} stroke={palette.axis} strokeDasharray="3 3" />
          {[tMin, tMin / 2, 0, tMax / 2, tMax].map((t, idx) => (
            <text
              key={`${t}-${idx}`}
              x={toTX(t)}
              y={th - 9}
              textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
              fill={palette.tick}
              fontSize="11.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {t.toFixed(1)} ms
            </text>
          ))}
          <path d={pulsePath} fill="none" stroke={palette.traceMessage} strokeWidth="2.2" />
        </svg>
      </div>

      {/* 2 & 3. Real Part Re{X(f)} and Imaginary Part Im{X(f)} */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">2. Real Part Re{'{X(f)}'}</h3>
          <p className="mt-0.5 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Even function of frequency; equals X(f) directly when time shift t₀ = 0.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Real part of Continuous Fourier Transform"
          >
            <line x1={fpL} y1={toSignedY(0)} x2={fw - fpR} y2={toSignedY(0)} stroke={palette.axis} />
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            <text x={fpL - 6} y={fpT + 10} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              +{(peakMag * 1000).toFixed(1)}m
            </text>
            <text x={fpL - 6} y={toSignedY(0) + 4} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              0
            </text>
            <text x={fpL - 6} y={fh - fpB} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              -{(peakMag * 1000).toFixed(1)}m
            </text>
            {[-maxFreqHz, 0, maxFreqHz].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            <path d={rePath} fill="none" stroke={palette.tracePrimary} strokeWidth="2" />
            {hoveredPoint && (
              <line x1={toFX(hoveredPoint.freqHz)} y1={fpT} x2={toFX(hoveredPoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} />
            )}
          </svg>
        </div>

        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">3. Imaginary Part Im{'{X(f)}'}</h3>
          <p className="mt-0.5 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Zero when pulse is centered (t₀ = 0); oscillates with sin(2πft₀) as pulse shifts in time.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Imaginary part of Continuous Fourier Transform"
          >
            <line x1={fpL} y1={toSignedY(0)} x2={fw - fpR} y2={toSignedY(0)} stroke={palette.axis} />
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            <text x={fpL - 6} y={fpT + 10} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              +{(peakMag * 1000).toFixed(1)}m
            </text>
            <text x={fpL - 6} y={toSignedY(0) + 4} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              0
            </text>
            <text x={fpL - 6} y={fh - fpB} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              -{(peakMag * 1000).toFixed(1)}m
            </text>
            {[-maxFreqHz, 0, maxFreqHz].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            <path d={imPath} fill="none" stroke={palette.traceFourier} strokeWidth="2" />
            {hoveredPoint && (
              <line x1={toFX(hoveredPoint.freqHz)} y1={fpT} x2={toFX(hoveredPoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} />
            )}
          </svg>
        </div>

        {/* 4. Magnitude |X(f)| */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">4. Magnitude Spectrum |X(f)|</h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-emerald-700 dark:text-emerald-300 tabular-nums">
              1st Null ±{result.firstNullHz.toFixed(0)} Hz
            </span>
          </div>
          <p className="mt-0.5 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Time-shift invariant! Notice |X(f)| stays unchanged when t₀ changes, but widens when τ narrows.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Continuous Fourier Transform magnitude spectrum"
          >
            <line x1={fpL} y1={toMagY(0)} x2={fw - fpR} y2={toMagY(0)} stroke={palette.axis} />
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            {result.firstNullHz <= maxFreqHz && (
              <>
                <line x1={toFX(result.firstNullHz)} y1={fpT} x2={toFX(result.firstNullHz)} y2={fh - fpB} stroke={nullMarkerStroke} strokeDasharray="3 3" />
                <line x1={toFX(-result.firstNullHz)} y1={fpT} x2={toFX(-result.firstNullHz)} y2={fh - fpB} stroke={nullMarkerStroke} strokeDasharray="3 3" />
              </>
            )}
            <text x={fpL - 6} y={fpT + 10} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              {(peakMag * 1000).toFixed(1)}m
            </text>
            <text x={fpL - 6} y={toMagY(0)} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
              0
            </text>
            {[-maxFreqHz, 0, maxFreqHz].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            <path d={magPath} fill="none" stroke={palette.traceMessage} strokeWidth="2.1" />
            {hoveredPoint && (
              <line x1={toFX(hoveredPoint.freqHz)} y1={fpT} x2={toFX(hoveredPoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} />
            )}
          </svg>
        </div>

        {/* 5. Phase ∠X(f) */}
        <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">5. Phase Spectrum ∠X(f)</h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-amber-700 dark:text-amber-300">Null-masked</span>
          </div>
          <p className="mt-0.5 text-[13px] sm:text-sm text-slate-600 dark:text-slate-400">
            Jumps by 180° at sinc zero-crossings; tilts linearly with −2πft₀ when pulse is shifted.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded border border-slate-200 bg-[#f8fafd] dark:border-slate-800 dark:bg-[#060913]"
            role="img"
            aria-label="Continuous Fourier Transform phase spectrum"
          >
            {[-180, 0, 180].map((deg) => (
              <g key={deg}>
                <line x1={fpL} y1={toPhaseY(deg)} x2={fw - fpR} y2={toPhaseY(deg)} stroke={deg === 0 ? palette.axis : palette.grid} />
                <text x={fpL - 6} y={toPhaseY(deg) + 4} textAnchor="end" fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                  {deg}°
                </text>
              </g>
            ))}
            <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke={palette.axis} strokeDasharray="3 3" />
            {[-maxFreqHz, 0, maxFreqHz].map((f, idx) => (
              <text key={f} x={toFX(f)} y={fh - 9} textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
                {f} Hz
              </text>
            ))}
            {result.spectrum.map((pt) =>
              pt.phaseDeg !== null ? (
                <circle
                  key={pt.freqHz}
                  cx={toFX(pt.freqHz)}
                  cy={toPhaseY(pt.phaseDeg)}
                  r="1.9"
                  fill={palette.traceEnvelope}
                />
              ) : null
            )}
            {hoveredPoint && (
              <line x1={toFX(hoveredPoint.freqHz)} y1={fpT} x2={toFX(hoveredPoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} />
            )}
          </svg>
        </div>
      </div>

      {/* Live Readouts & Width-Bandwidth Reciprocity */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:p-5 lg:grid-cols-4 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">DC Spectral Peak X(0)</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {(result.dcValue * 1000).toFixed(2)} mV·s
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">First Null Bandwidth</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
            ±{result.firstNullHz.toFixed(1)} Hz
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Pulse Energy (Parseval)</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {(result.totalEnergyJ * 1000).toFixed(2)} mJ
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Hovered Spectrum Sample</div>
          <div className="mt-1 font-mono text-sm font-semibold text-amber-700 dark:text-amber-300 tabular-nums break-words">
            {hoveredPoint
              ? `${hoveredPoint.freqHz.toFixed(0)} Hz · |X|=${(hoveredPoint.magnitude * 1000).toFixed(2)}m · ∠=${
                  hoveredPoint.phaseDeg !== null ? `${hoveredPoint.phaseDeg.toFixed(0)}°` : 'Null'
                }`
              : 'Hover any spectrum plot'}
          </div>
        </div>
      </div>
    </div>
  );
}
