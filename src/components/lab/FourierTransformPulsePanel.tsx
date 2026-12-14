import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import { computePulseProbeIntegrand } from '../../simulation-engine/dynamicVisualization';
import {
  runFourierTransformPulseLab,
  type SinglePulseType,
} from '../../simulation-engine/fourierTransformPulse';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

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

  const playback = useSimulationPlayback({
    totalSteps: result.spectrum.length,
    stepsPerSecond: 32,
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 24,
  });

  const isDynamic = playback.mode === 'dynamic';
  const progressiveSpectrum = useMemo(() => {
    if (!isDynamic || hoverFreqHz !== null) return result.spectrum;
    const end = Math.min(result.spectrum.length, playback.cursorIndex + 1);
    return result.spectrum.slice(0, Math.max(1, end));
  }, [isDynamic, hoverFreqHz, result.spectrum, playback.cursorIndex]);

  const activePoint = useMemo(() => {
    if (result.spectrum.length === 0) return null;
    if (hoverFreqHz !== null) {
      return result.spectrum.reduce((best, curr) =>
        Math.abs(curr.freqHz - hoverFreqHz) < Math.abs(best.freqHz - hoverFreqHz) ? curr : best
      );
    }
    if (isDynamic) {
      return result.spectrum[playback.cursorIndex] ?? null;
    }
    return null;
  }, [hoverFreqHz, isDynamic, playback.cursorIndex, result.spectrum]);

  const probeSnapshot = useMemo(
    () =>
      activePoint
        ? computePulseProbeIntegrand(
            { pulseType, amplitude, widthMs, shiftMs },
            result.timeSamples,
            activePoint.freqHz
          )
        : null,
    [activePoint, pulseType, amplitude, widthMs, shiftMs, result.timeSamples]
  );

  const jumpToFirstNull = () => {
    if (result.spectrum.length === 0) return;
    const targetF = Math.min(maxFreqHz, result.firstNullHz);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < result.spectrum.length; i++) {
      const d = Math.abs(result.spectrum[i].freqHz - targetF);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    playback.pause();
    playback.setMode('dynamic');
    playback.pause();
    playback.setCursorIndex(bestIdx);
  };

  // 1. Time Pulse Geometry
  const tw = 640;
  const th = 200;
  const tpL = 54;
  const tpR = 16;
  const tpT = 18;
  const tpB = 30;
  const tMin = result.timeSamples[0]?.tMs ?? -20;
  const tMax = result.timeSamples[result.timeSamples.length - 1]?.tMs ?? 20;
  const toTX = (tMs: number) => tpL + ((tMs - tMin) / Math.max(1e-6, tMax - tMin)) * (tw - tpL - tpR);
  const toTY = (v: number) => {
    if (probeSnapshot) {
      // Signed symmetric axis when plotting x(t) * cos(2*pi*f*t)
      const plotH = th - tpT - tpB;
      return tpT + plotH / 2 - (v / (amplitude * 1.15)) * (plotH / 2);
    }
    return tpT + (th - tpT - tpB) - (v / (amplitude * 1.2)) * (th - tpT - tpB);
  };

  const pulsePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTY(p.amplitudeV).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, amplitude, tMin, tMax, probeSnapshot]
  );

  const integrandAreaPath = useMemo(() => {
    if (!probeSnapshot || probeSnapshot.samples.length === 0) return '';
    const zeroY = toTY(0).toFixed(1);
    const pts = probeSnapshot.samples
      .map((s) => `${toTX(s.tMs).toFixed(1)} ${toTY(s.inPhaseIntegrand).toFixed(1)}`)
      .join(' L ');
    const firstX = toTX(probeSnapshot.samples[0].tMs).toFixed(1);
    const lastX = toTX(probeSnapshot.samples[probeSnapshot.samples.length - 1].tMs).toFixed(1);
    return `M ${firstX} ${zeroY} L ${pts} L ${lastX} ${zeroY} Z`;
  }, [probeSnapshot, amplitude, tMin, tMax]);

  const integrandPath = useMemo(() => {
    if (!probeSnapshot) return '';
    return probeSnapshot.samples
      .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTX(s.tMs).toFixed(1)} ${toTY(s.inPhaseIntegrand).toFixed(1)}`)
      .join(' ');
  }, [probeSnapshot, amplitude, tMin, tMax]);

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
      progressiveSpectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toSignedY(p.real).toFixed(1)}`)
        .join(' '),
    [progressiveSpectrum, maxFreqHz, peakMag]
  );
  const imPath = useMemo(
    () =>
      progressiveSpectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toSignedY(p.imag).toFixed(1)}`)
        .join(' '),
    [progressiveSpectrum, maxFreqHz, peakMag]
  );
  const magPath = useMemo(
    () =>
      progressiveSpectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toMagY(p.magnitude).toFixed(1)}`)
        .join(' '),
    [progressiveSpectrum, maxFreqHz, peakMag]
  );

  const handleSpecHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * fw;
    const f = -maxFreqHz + ((xSvg - fpL) / fpW) * (2 * maxFreqHz);
    setHoverFreqHz(Math.max(-maxFreqHz, Math.min(maxFreqHz, f)));
  };

  const hoverLineStroke = isLight ? 'rgba(217, 119, 6, 0.8)' : 'rgba(251,191,36,0.75)';
  const nullMarkerStroke = isLight ? 'rgba(5, 150, 105, 0.48)' : 'rgba(52,211,153,0.4)';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Continuous Fourier Transform Pulse Equation (hidden on mobile Simulate to avoid formula duplication) */}
      {!compactMobileMode && (
        <div className="ml-panel rounded-2xl border p-4 sm:p-5">
          <div className="text-sm font-semibold text-[var(--ml-accent-text)]">
            Non-Periodic Single Pulse Continuous Fourier Transform (Continuous Spectrum Density)
          </div>
          <div className="ml-plot mt-2.5 min-w-0 rounded-xl border px-3 sm:px-4 py-2.5 sm:py-3">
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
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
        {compactMobileMode ? (
          <>
            <div className="space-y-3">
              <div className="ml-panel rounded-xl border p-3.5">
                <label htmlFor="cft-pulse-type" className="block text-sm font-medium text-[var(--ml-text-primary)]">
                  Pulse Shape
                </label>
                <select
                  id="cft-pulse-type"
                  value={pulseType}
                  onChange={(e) => setPulseType(e.target.value as SinglePulseType)}
                  className="ml-select mt-2 w-full"
                >
                  <option value="rect" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse</option>
                  <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangular Pulse</option>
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
              className="ml-btn-secondary w-full !justify-between !rounded-lg text-xs"
            >
              <span>Advanced settings (Time Shift, Amplitude, Span)</span>
              <span className="font-mono text-[var(--ml-accent-text)]">{mobileControlsOpen ? 'Hide' : 'Show'}</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              aria-expanded={mobileControlsOpen}
              className="ml-btn-secondary w-full !justify-between sm:hidden"
            >
              <span className="truncate text-[var(--ml-accent-text)]">
                Parameters: {pulseType} · A={amplitude.toFixed(1)}V · τ={widthMs.toFixed(1)}ms · t₀={shiftMs.toFixed(1)}ms
              </span>
              <span className="shrink-0 font-mono text-xs text-[var(--ml-text-muted)]">
                {mobileControlsOpen ? 'Hide' : 'Tune'}
              </span>
            </button>

            <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div className="ml-panel rounded-xl border p-4">
            <label htmlFor="cft-pulse-type" className="block text-[15px] font-medium text-[var(--ml-text-secondary)]">
              Single Non-Periodic Pulse Shape
            </label>
            <select
              id="cft-pulse-type"
              value={pulseType}
              onChange={(e) => setPulseType(e.target.value as SinglePulseType)}
              className="ml-select mt-2 w-full"
            >
              <option value="rect" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse Π((t−t₀)/τ)</option>
              <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangular Pulse Λ((t−t₀)/τ)</option>
            </select>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--ml-text-muted)]">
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

      {/* Frequency-Probe Playback Bar */}
      <div className="space-y-2.5">
        <SimulationPlaybackBar
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(4)}
          onStepForward={() => playback.stepForward(4)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={result.spectrum.length}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Sweep probe frequency f across spectrum"
          dynamicLabel="Probe Sweep"
          staticLabel="Static View"
          compact={compactMobileMode}
          progressPct={
            result.spectrum.length > 1
              ? (playback.cursorIndex / (result.spectrum.length - 1)) * 100
              : 0
          }
          stageLabel={
            probeSnapshot
              ? `Probing f = ${probeSnapshot.freqHz.toFixed(0)} Hz`
              : 'Static Continuous Transform View'
          }
          readoutText={
            probeSnapshot
              ? `|X(f)| = ${(probeSnapshot.magnitude * 1000).toFixed(2)} mV·s · ∠ = ${
                  probeSnapshot.phaseDeg !== null ? `${probeSnapshot.phaseDeg.toFixed(0)}°` : 'Null'
                }`
              : `1st Null ±${result.firstNullHz.toFixed(0)} Hz`
          }
          description={
            probeSnapshot
              ? probeSnapshot.isNearNull
                ? `At f ≈ ±${result.firstNullHz.toFixed(0)} Hz, positive and negative lobes of x(t)cos(2πft) inside the pulse cancel out completely — producing a spectral null!`
                : `Shaded curve inside x(t) plots x(t)·cos(2π·${probeSnapshot.freqHz.toFixed(0)}t). Its net signed area sets Re{X(f)}, while time shift t₀ = ${shiftMs.toFixed(1)} ms rotates the phase by −2πft₀.`
              : 'Enable Probe Sweep to sweep f across the continuous spectrum and visualize the Fourier integral integrand inside the pulse.'
          }
        />

        {isDynamic && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={jumpToFirstNull}
              className="ml-chip cursor-pointer text-xs font-mono text-emerald-700 dark:text-emerald-300"
            >
              Inspect 1st Spectral Null (f = {result.firstNullHz.toFixed(0)} Hz)
            </button>
          </div>
        )}
      </div>

      {/* 5 Required Visualizations */}
      {/* 1. Original Single Pulse x(t) + Live Fourier Integrand */}
      <div className="rounded-2xl border ml-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="ml-h3">
              1. Non-Periodic Time Pulse x(t) {probeSnapshot ? '& Live Probe Integrand x(t)cos(2πft)' : ''}
            </h3>
            {probeSnapshot && (
              <p className="ml-body-sm mt-0.5 text-[var(--ml-text-muted)]">
                Net area under the shaded probe integrand equals Re{'{X(f)}'} at f = {probeSnapshot.freqHz.toFixed(0)} Hz.
              </p>
            )}
          </div>
          <span className="font-mono text-sm text-[var(--ml-accent-text)] tabular-nums">
            τ = {widthMs.toFixed(1)} ms · t₀ = {shiftMs.toFixed(1)} ms
          </span>
        </div>
        <svg
          viewBox={`0 0 ${tw} ${th}`}
          className="mt-3 h-44 sm:h-56 w-full rounded-xl border ml-plot"
          role="img"
          aria-label="Single non-periodic pulse and Fourier probe integrand in the time domain"
        >
          {(probeSnapshot ? [-1, -0.5, 0, 0.5, 1] : [0, 0.5, 1]).map((frac) => {
            const v = frac * amplitude;
            const y = toTY(v);
            return (
              <g key={frac}>
                <line
                  x1={tpL}
                  y1={y}
                  x2={tw - tpR}
                  y2={y}
                  stroke={frac === 0 ? palette.axis : palette.grid}
                />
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
          {integrandAreaPath && (
            <path
              d={integrandAreaPath}
              fill={probeSnapshot?.isNearNull ? palette.traceDemod : palette.tracePrimary}
              fillOpacity="0.22"
            />
          )}
          {integrandPath && (
            <path
              d={integrandPath}
              fill="none"
              stroke={probeSnapshot?.isNearNull ? palette.traceDemod : palette.tracePrimary}
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
          )}
          <path d={pulsePath} fill="none" stroke={palette.traceMessage} strokeWidth="2.2" />
        </svg>
      </div>

      {/* 2 & 3. Real Part Re{X(f)} and Imaginary Part Im{X(f)} */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
          <h3 className="ml-h3">2. Real Part Re{'{X(f)}'}</h3>
          <p className="ml-body-sm mt-0.5 text-[var(--ml-text-muted)]">
            Even function of frequency; equals X(f) directly when time shift t₀ = 0.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded-xl border ml-plot"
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
            {activePoint && (
              <>
                <line x1={toFX(activePoint.freqHz)} y1={fpT} x2={toFX(activePoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} strokeWidth="1.5" />
                <circle cx={toFX(activePoint.freqHz)} cy={toSignedY(activePoint.real)} r="4" fill={palette.traceDemod} />
              </>
            )}
          </svg>
        </div>

        <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
          <h3 className="ml-h3">3. Imaginary Part Im{'{X(f)}'}</h3>
          <p className="ml-body-sm mt-0.5 text-[var(--ml-text-muted)]">
            Zero when pulse is centered (t₀ = 0); oscillates with sin(2πft₀) as pulse shifts in time.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded-xl border ml-plot"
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
            {activePoint && (
              <>
                <line x1={toFX(activePoint.freqHz)} y1={fpT} x2={toFX(activePoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} strokeWidth="1.5" />
                <circle cx={toFX(activePoint.freqHz)} cy={toSignedY(activePoint.imag)} r="4" fill={palette.traceDemod} />
              </>
            )}
          </svg>
        </div>

        {/* 4. Magnitude |X(f)| */}
        <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ml-h3 min-w-0">4. Magnitude Spectrum |X(f)|</h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-emerald-700 dark:text-emerald-300 tabular-nums">
              1st Null ±{result.firstNullHz.toFixed(0)} Hz
            </span>
          </div>
          <p className="ml-body-sm mt-0.5 text-[var(--ml-text-muted)]">
            Time-shift invariant! Notice |X(f)| stays unchanged when t₀ changes, but widens when τ narrows.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded-xl border ml-plot"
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
            {activePoint && (
              <>
                <line x1={toFX(activePoint.freqHz)} y1={fpT} x2={toFX(activePoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} strokeWidth="1.5" />
                <circle cx={toFX(activePoint.freqHz)} cy={toMagY(activePoint.magnitude)} r="4" fill={palette.traceDemod} />
              </>
            )}
          </svg>
        </div>

        {/* 5. Phase ∠X(f) */}
        <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ml-h3 min-w-0">5. Phase Spectrum ∠X(f)</h3>
            <span className="shrink-0 font-mono text-xs sm:text-[13px] text-amber-700 dark:text-amber-300">Null-masked</span>
          </div>
          <p className="ml-body-sm mt-0.5 text-[var(--ml-text-muted)]">
            Jumps by 180° at sinc zero-crossings; tilts linearly with −2πft₀ when pulse is shifted.
          </p>
          <svg
            viewBox={`0 0 ${fw} ${fh}`}
            onMouseMove={handleSpecHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="mt-3 h-44 sm:h-56 w-full cursor-crosshair rounded-xl border ml-plot"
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
            {progressiveSpectrum.map((pt) =>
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
            {activePoint && (
              <>
                <line x1={toFX(activePoint.freqHz)} y1={fpT} x2={toFX(activePoint.freqHz)} y2={fh - fpB} stroke={hoverLineStroke} strokeWidth="1.5" />
                {activePoint.phaseDeg !== null && (
                  <circle cx={toFX(activePoint.freqHz)} cy={toPhaseY(activePoint.phaseDeg)} r="4" fill={palette.traceDemod} />
                )}
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Live Readouts & Width-Bandwidth Reciprocity */}
      <div className="ml-card grid grid-cols-2 gap-3 sm:gap-4 rounded-2xl border p-4 sm:p-5 lg:grid-cols-4">
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">DC Spectral Peak X(0)</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {(result.dcValue * 1000).toFixed(2)} mV·s
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">First Null Bandwidth</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            ±{result.firstNullHz.toFixed(1)} Hz
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Pulse Energy (Parseval)</div>
          <div className="mt-1 font-mono text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {(result.totalEnergyJ * 1000).toFixed(2)} mJ
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {hoverFreqHz !== null ? 'Hovered Sample' : 'Active Probe Sample'}
          </div>
          <div className="mt-1 font-mono text-sm font-semibold text-amber-700 dark:text-amber-300 tabular-nums break-words">
            {activePoint
              ? `${activePoint.freqHz.toFixed(0)} Hz · |X|=${(activePoint.magnitude * 1000).toFixed(2)}m · ∠=${
                  activePoint.phaseDeg !== null ? `${activePoint.phaseDeg.toFixed(0)}°` : 'Null'
                }`
              : 'Enable Probe Sweep or hover'}
          </div>
        </div>
      </div>
    </div>
  );
}
