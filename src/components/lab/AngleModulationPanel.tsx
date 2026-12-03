import { useEffect, useMemo, useState } from 'react';
import {
  createDefaultAngleLabConfig,
  runAngleModulationLab,
  type AngleLabConfig,
  type AngleMode,
} from '../../simulation-engine/angleModulation';
import type { WaveformType } from '../../types/simulation';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { OscilloscopePlot } from '../visualizations/OscilloscopePlot';
import { PowerQualityBreakdownPanel } from './PowerQualityBreakdownPanel';

interface AngleModulationPanelProps {
  initialMode?: AngleMode;
  activeMode?: AngleMode;
  onModeChange?: (mode: AngleMode) => void;
  showIdenticalComparison?: boolean;
}

export function AngleModulationPanel({
  initialMode = 'fm',
  activeMode: controlledMode,
  onModeChange,
  showIdenticalComparison = true,
}: AngleModulationPanelProps) {
  const [cfg, setCfg] = useState<AngleLabConfig>(() => ({
    ...createDefaultAngleLabConfig(),
    activeMode: controlledMode ?? initialMode,
  }));
  const [fftViewMode, setFftViewMode] = useState<'two-sided' | 'single-sided'>('two-sided');

  useEffect(() => {
    if (controlledMode && controlledMode !== cfg.activeMode) {
      setCfg((prev) => ({ ...prev, activeMode: controlledMode }));
    }
  }, [controlledMode]);

  const handleModeSwitch = (mode: AngleMode) => {
    setCfg((prev) => ({ ...prev, activeMode: mode }));
    onModeChange?.(mode);
  };

  const result = useMemo(() => runAngleModulationLab(cfg), [cfg]);

  // Carrier unmodulated reference wave for side-by-side comparison
  const carrierWavePoints = useMemo(() => {
    const slice = result.activeResult.samples.slice(0, 140);
    return slice.map((s) => ({
      tMs: s.t * 1000,
      carrier: cfg.carrierAmpV * Math.cos(2 * Math.PI * cfg.carrierFreqHz * s.t),
      modulated: s.transmitted,
      instFreqHz: s.instFreqHz ?? cfg.carrierFreqHz,
      instPhaseRad: s.instPhaseRad ?? 0,
    }));
  }, [result.activeResult.samples, cfg.carrierAmpV, cfg.carrierFreqHz]);

  // Frequency display range centered cleanly around +/- fc
  const bw = result.activeResult.measurements.carsonBandwidthHz;
  const specSpanHz = Math.min(
    result.nyquistLimitHz,
    Math.max(1200, Math.ceil((cfg.carrierFreqHz + bw * 0.9) / 200) * 200)
  );

  // Instantaneous Phase & Frequency SVG Geometry
  const iw = 520;
  const ih = 180;
  const ipL = 52;
  const ipR = 16;
  const ipT = 16;
  const ipB = 26;
  const ipW = iw - ipL - ipR;
  const ipH = ih - ipT - ipB;
  const tEndMs = carrierWavePoints[carrierWavePoints.length - 1]?.tMs ?? 10;
  const toIX = (tMs: number) => ipL + (tMs / Math.max(1e-6, tEndMs)) * ipW;

  const minIf = Math.min(...carrierWavePoints.map((p) => p.instFreqHz), cfg.carrierFreqHz - 60);
  const maxIf = Math.max(...carrierWavePoints.map((p) => p.instFreqHz), cfg.carrierFreqHz + 60);
  const ifSpan = Math.max(20, (maxIf - minIf) * 0.6);
  const ifMid = (maxIf + minIf) / 2;
  const toIfY = (f: number) => ipT + ipH / 2 - ((f - ifMid) / ifSpan) * (ipH / 2);

  const maxAbsPhase = Math.max(
    1,
    ...carrierWavePoints.map((p) => Math.abs(p.instPhaseRad))
  ) * 1.15;
  const toPhaseDevY = (rad: number) => ipT + ipH / 2 - (rad / maxAbsPhase) * (ipH / 2);

  // Verified FFT Spectrum SVG Geometry
  const fw = 540;
  const fh = 195;
  const fpL = 48;
  const fpR = 16;
  const fpT = 16;
  const fpB = 26;
  const fpW = fw - fpL - fpR;
  const fpH = fh - fpT - fpB;

  const fftPoints = useMemo(() => {
    if (fftViewMode === 'two-sided') {
      return result.activeTwoSidedFft.freqs
        .map((f, i) => ({
          freqHz: f,
          magLinear: result.activeTwoSidedFft.magLinear[i],
          magDb: result.activeTwoSidedFft.magDb[i],
          phaseDeg: result.activeTwoSidedFft.phaseDeg[i],
        }))
        .filter((p) => Math.abs(p.freqHz) <= specSpanHz);
    }
    return result.activeSingleSidedFft.filter((p) => p.freqHz <= specSpanHz);
  }, [fftViewMode, result, specSpanHz]);

  const fMinPlot = fftViewMode === 'two-sided' ? -specSpanHz : 0;
  const toFX = (f: number) => fpL + ((f - fMinPlot) / Math.max(1, specSpanHz - fMinPlot)) * fpW;
  const toFDbY = (db: number) => {
    const c = Math.max(-70, Math.min(5, db));
    return fpT + ((5 - c) / 75) * fpH;
  };
  const toFPhaseY = (deg: number) => fpT + ((180 - deg) / 360) * fpH;

  return (
    <div className="space-y-6">
      {/* FM vs PM Mode Selector + Strictly Exclusive Active Equation */}
      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-cyan-300">
              Active Angle Modulation Mode Equation
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Only the currently selected modulation equation is shown below.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1120] p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('fm')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                cfg.activeMode === 'fm'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Frequency Modulation (FM)
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('pm')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                cfg.activeMode === 'pm'
                  ? 'bg-violet-500 text-white font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Phase Modulation (PM)
            </button>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto rounded bg-[#050811] px-4 py-3">
          {cfg.activeMode === 'fm' ? (
            <MathFormula
              latex={String.raw`\begin{gathered} s_{\text{FM}}(t) = A_c\cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau\right) \\[4pt] f_i(t) = f_c + k_f\,m(t), \qquad \beta = \frac{\Delta f}{f_m} \end{gathered}`}
              displayMode
            />
          ) : (
            <MathFormula
              latex={String.raw`\begin{gathered} s_{\text{PM}}(t) = A_c\cos\!\left(2\pi f_c t + k_p\,m(t)\right) \\[4pt] \theta_{\text{dev}}(t) = k_p\,m(t), \qquad f_i(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt} \end{gathered}`}
              displayMode
            />
          )}
        </div>
      </div>

      {/* Interactive Controls with Manual Carrier Frequency (fc) */}
      <div className="grid gap-4 rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3">
          <label htmlFor="angle-waveform-select" className="block text-xs font-medium text-slate-200">
            Message Waveform m(t)
          </label>
          <select
            id="angle-waveform-select"
            value={cfg.waveform}
            onChange={(e) => setCfg((prev) => ({ ...prev, waveform: e.target.value as WaveformType }))}
            className="mt-2 w-full rounded-md border border-slate-700 bg-[#070b16] px-3 py-2 text-xs text-slate-100"
          >
            <option value="sine">Sinusoidal Tone</option>
            <option value="triangle">Triangle Wave</option>
            <option value="square">Square Wave</option>
            <option value="pulse">Rectangular Pulse Train</option>
          </select>
          <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.awgnEnabled}
              onChange={(e) => setCfg((prev) => ({ ...prev, awgnEnabled: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-700 accent-cyan-400"
            />
            <span>Enable Channel AWGN</span>
          </label>
        </div>

        <ParameterSlider
          label="Manual Carrier Frequency (fc)"
          value={cfg.carrierFreqHz}
          min={280}
          max={2400}
          step={40}
          defaultValue={640}
          unit="Hz"
          precision={0}
          showNumericInput
          hint="Shifts ±fc spectrum cleanly; fs auto-scales above Nyquist."
          onChange={(v) => setCfg((prev) => ({ ...prev, carrierFreqHz: v }))}
        />

        <ParameterSlider
          label="Message Frequency (fm)"
          value={cfg.messageFreqHz}
          min={16}
          max={120}
          step={8}
          defaultValue={40}
          unit="Hz"
          precision={0}
          onChange={(v) => setCfg((prev) => ({ ...prev, messageFreqHz: v }))}
        />

        <ParameterSlider
          label="Message Amplitude (Am)"
          value={cfg.messageAmpV}
          min={0.5}
          max={3.0}
          step={0.25}
          defaultValue={1.0}
          unit="V"
          precision={2}
          onChange={(v) => setCfg((prev) => ({ ...prev, messageAmpV: v }))}
        />

        {cfg.activeMode === 'fm' ? (
          <ParameterSlider
            label="FM Modulation Index (β)"
            value={cfg.fmBeta}
            min={0.3}
            max={6.0}
            step={0.1}
            defaultValue={2.5}
            precision={1}
            hint={`Peak deviation Δf = β·fm = ${(cfg.fmBeta * cfg.messageFreqHz).toFixed(0)} Hz`}
            onChange={(v) => setCfg((prev) => ({ ...prev, fmBeta: v }))}
          />
        ) : (
          <ParameterSlider
            label="PM Peak Phase Deviation (Δθ)"
            value={cfg.pmDeviationRad}
            min={0.3}
            max={6.0}
            step={0.1}
            defaultValue={2.5}
            unit="rad"
            precision={1}
            hint="Directly scales carrier phase shift kp·m(t)."
            onChange={(v) => setCfg((prev) => ({ ...prev, pmDeviationRad: v }))}
          />
        )}

        <ParameterSlider
          label="Channel SNR"
          value={cfg.channelSnrDb}
          min={2}
          max={30}
          step={1}
          defaultValue={18}
          unit="dB"
          precision={0}
          onChange={(v) => setCfg((prev) => ({ ...prev, channelSnrDb: v }))}
        />
      </div>

      {/* Time-Domain Waveform & Recovered Signal */}
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              {cfg.activeMode === 'fm' ? 'FM' : 'PM'} Transmitted Wave s(t), Baseband m(t), and Demodulated m̂(t)
            </h3>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              Constant Envelope Ac = {cfg.carrierAmpV.toFixed(1)} V · fc = {cfg.carrierFreqHz} Hz
            </span>
          </div>
          <div className="mt-3">
            <OscilloscopePlot
              samples={result.activeResult.samples}
              visibleTraces={['transmitted', 'message', 'demodulated']}
              windowCycles={Math.min(480, Math.round(result.effectiveSampleRateHz * 0.035))}
              heightClass="h-60"
            />
          </div>
        </div>

        {/* Instantaneous Phase Deviation & Instantaneous Frequency Plots */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
            <h3 className="text-xs font-semibold text-white">
              Instantaneous Phase Deviation θ_dev(t) (rad)
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {cfg.activeMode === 'fm'
                ? 'In FM, phase deviation follows the integral of m(t).'
                : 'In PM, phase deviation directly mirrors m(t).'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-2 h-44 w-full rounded border border-slate-800 bg-[#060913]" role="img" aria-label="Instantaneous phase deviation plot">
              <line x1={ipL} y1={toPhaseDevY(0)} x2={iw - ipR} y2={toPhaseDevY(0)} stroke="rgba(148,163,184,0.25)" />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                +{maxAbsPhase.toFixed(1)}
              </text>
              <text x={ipL - 6} y={toPhaseDevY(0) + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                0
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                -{maxAbsPhase.toFixed(1)}
              </text>
              <path
                d={carrierWavePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toPhaseDevY(p.instPhaseRad).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="#a78bfa"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
            <h3 className="text-xs font-semibold text-white">
              Instantaneous Frequency f_i(t) (Hz)
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {cfg.activeMode === 'fm'
                ? 'In FM, f_i(t) tracks m(t) directly around fc.'
                : 'In PM, f_i(t) responds to the slope dm(t)/dt.'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-2 h-44 w-full rounded border border-slate-800 bg-[#060913]" role="img" aria-label="Instantaneous frequency plot">
              <line x1={ipL} y1={toIfY(cfg.carrierFreqHz)} x2={iw - ipR} y2={toIfY(cfg.carrierFreqHz)} stroke="rgba(148,163,184,0.25)" strokeDasharray="3 3" />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {maxIf.toFixed(0)}Hz
              </text>
              <text x={ipL - 6} y={toIfY(cfg.carrierFreqHz) + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                fc
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {minIf.toFixed(0)}Hz
              </text>
              <path
                d={carrierWavePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toIfY(p.instFreqHz).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Verified FFT Frequency-Domain Panel (Magnitude & Phase + Sampling/Nyquist/Hann Verification) */}
      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Verified FFT Spectrum (Magnitude &amp; Phase)
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
              fs = {result.effectiveSampleRateHz} Hz · Nyquist = {result.nyquistLimitHz} Hz · N = {result.effectiveSampleCount} · Δf = {result.freqResolutionHz.toFixed(1)} Hz · Window: {cfg.useHannWindow ? 'Hann (coherent gain 0.5×)' : 'Rectangular'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer mr-2">
              <input
                type="checkbox"
                checked={cfg.useHannWindow}
                onChange={(e) => setCfg((prev) => ({ ...prev, useHannWindow: e.target.checked }))}
                className="h-3.5 w-3.5 rounded border-slate-700 accent-cyan-400"
              />
              <span>Hann Window</span>
            </label>
            <div className="flex rounded-md border border-slate-800 bg-[#0b1120] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFftViewMode('two-sided')}
                className={`rounded px-2.5 py-1 cursor-pointer ${
                  fftViewMode === 'two-sided' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-300'
                }`}
              >
                Two-Sided (±f)
              </button>
              <button
                type="button"
                onClick={() => setFftViewMode('single-sided')}
                className={`rounded px-2.5 py-1 cursor-pointer ${
                  fftViewMode === 'single-sided' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-300'
                }`}
              >
                Single-Sided (+f)
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="text-xs font-medium text-cyan-300">
              Magnitude Spectrum (dBV vs. Hz)
            </div>
            <svg viewBox={`0 0 ${fw} ${fh}`} className="mt-2 h-48 w-full rounded border border-slate-800 bg-[#060913]" role="img" aria-label="Angle modulation FFT magnitude spectrum">
              {[-60, -40, -20, 0].map((db) => (
                <g key={db}>
                  <line x1={fpL} y1={toFDbY(db)} x2={fw - fpR} y2={toFDbY(db)} stroke="rgba(148,163,184,0.12)" />
                  <text x={fpL - 6} y={toFDbY(db) + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {db}
                  </text>
                </g>
              ))}
              {fftViewMode === 'two-sided' && (
                <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke="rgba(148,163,184,0.25)" strokeDasharray="3 3" />
              )}
              <text x={toFX(fMinPlot)} y={fh - 8} textAnchor="start" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {fMinPlot} Hz
              </text>
              {fftViewMode === 'two-sided' && (
                <text x={toFX(0)} y={fh - 8} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                  0 Hz
                </text>
              )}
              <text x={toFX(specSpanHz)} y={fh - 8} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {specSpanHz} Hz
              </text>
              <path
                d={fftPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toFDbY(p.magDb).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="#06b6d4"
                strokeWidth="1.75"
              />
            </svg>
          </div>

          <div>
            <div className="text-xs font-medium text-violet-300">
              Phase Spectrum ∠S(f) (Degrees, masked below −40 dB peak)
            </div>
            <svg viewBox={`0 0 ${fw} ${fh}`} className="mt-2 h-48 w-full rounded border border-slate-800 bg-[#060913]" role="img" aria-label="Angle modulation FFT phase spectrum">
              {[-180, -90, 0, 90, 180].map((deg) => (
                <g key={deg}>
                  <line x1={fpL} y1={toFPhaseY(deg)} x2={fw - fpR} y2={toFPhaseY(deg)} stroke={deg === 0 ? 'rgba(148,163,184,0.25)' : 'rgba(148,163,184,0.1)'} />
                  <text x={fpL - 6} y={toFPhaseY(deg) + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {deg}°
                  </text>
                </g>
              ))}
              {fftViewMode === 'two-sided' && (
                <line x1={toFX(0)} y1={fpT} x2={toFX(0)} y2={fh - fpB} stroke="rgba(148,163,184,0.25)" strokeDasharray="3 3" />
              )}
              <text x={toFX(fMinPlot)} y={fh - 8} textAnchor="start" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {fMinPlot} Hz
              </text>
              <text x={toFX(specSpanHz)} y={fh - 8} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {specSpanHz} Hz
              </text>
              {fftPoints.map((p) =>
                p.phaseDeg !== null ? (
                  <circle
                    key={p.freqHz}
                    cx={toFX(p.freqHz)}
                    cy={toFPhaseY(p.phaseDeg)}
                    r="2"
                    fill="#a78bfa"
                  />
                ) : null
              )}
            </svg>
          </div>
        </div>

        <p className="text-[11px] text-slate-400">
          Spectral Leakage Note: Applying a Hann window tapers finite-record discontinuities to suppress sidelobe leakage across sideband bins, preserving accurate ±fc and sideband amplitudes with Δf = {result.freqResolutionHz.toFixed(1)} Hz bin spacing.
        </p>
      </div>

      {/* Test Methods Under Identical Conditions (All 5 Metrics x 7 Required Items) */}
      {showIdenticalComparison && (
        <PowerQualityBreakdownPanel
          activeMode={cfg.activeMode}
          breakdowns={result.breakdowns}
        />
      )}
    </div>
  );
}
