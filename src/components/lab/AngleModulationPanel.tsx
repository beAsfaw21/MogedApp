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
  compactMobileMode?: boolean;
  onOpenMaths?: () => void;
}

export function AngleModulationPanel({
  initialMode = 'fm',
  activeMode: controlledMode,
  onModeChange,
  showIdenticalComparison = true,
  compactMobileMode = false,
  onOpenMaths,
}: AngleModulationPanelProps) {
  const [cfg, setCfg] = useState<AngleLabConfig>(() => ({
    ...createDefaultAngleLabConfig(),
    activeMode: controlledMode ?? initialMode,
  }));
  const [presetTier, setPresetTier] = useState<'basic' | 'intermediate' | 'custom'>('basic');
  const [mobileAdvancedOpen, setMobileAdvancedOpen] = useState<boolean>(false);

  useEffect(() => {
    if (controlledMode && controlledMode !== cfg.activeMode) {
      setCfg((prev) => ({ ...prev, activeMode: controlledMode }));
    }
  }, [controlledMode]);

  const handleModeSwitch = (mode: AngleMode) => {
    setCfg((prev) => ({ ...prev, activeMode: mode }));
    onModeChange?.(mode);
  };

  const applyPreset = (tier: 'basic' | 'intermediate' | 'custom') => {
    setPresetTier(tier);
    if (tier === 'basic') {
      setCfg((prev) => ({
        ...prev,
        waveform: 'sine',
        messageFreqHz: 40,
        carrierFreqHz: 640,
        messageAmpV: 1.0,
        carrierAmpV: 1.0,
        fmBeta: 1.5,
        pmDeviationRad: 1.5,
        lockIdenticalModulation: true,
      }));
      setMobileAdvancedOpen(false);
    } else if (tier === 'intermediate') {
      setCfg((prev) => ({
        ...prev,
        waveform: 'triangle',
        messageFreqHz: 64,
        carrierFreqHz: 640,
        messageAmpV: 1.0,
        carrierAmpV: 1.0,
        fmBeta: 4.0,
        pmDeviationRad: 4.0,
        lockIdenticalModulation: true,
      }));
      setMobileAdvancedOpen(false);
    } else {
      setMobileAdvancedOpen(true);
    }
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

  const modulationIndexSlider =
    cfg.activeMode === 'fm' || cfg.lockIdenticalModulation ? (
      <ParameterSlider
        label={
          compactMobileMode
            ? cfg.activeMode === 'fm'
              ? 'FM Modulation Index (β)'
              : 'PM Phase Swing (Δφ)'
            : cfg.lockIdenticalModulation
              ? 'Matched Modulation Index (β_FM = Δφ_PM)'
              : 'FM Modulation Index (β_FM)'
        }
        value={cfg.fmBeta}
        min={0.3}
        max={6.0}
        step={0.1}
        defaultValue={2.5}
        unit="rad"
        precision={1}
        hint={`Peak frequency swing Δf = ${(cfg.fmBeta * cfg.messageFreqHz).toFixed(0)} Hz`}
        onChange={(v) =>
          setCfg((prev) => ({
            ...prev,
            fmBeta: v,
            pmDeviationRad: prev.lockIdenticalModulation ? v : prev.pmDeviationRad,
          }))
        }
      />
    ) : (
      <ParameterSlider
        label="PM Peak Phase Deviation (Δφ = β_PM)"
        value={cfg.pmDeviationRad}
        min={0.3}
        max={6.0}
        step={0.1}
        defaultValue={2.5}
        unit="rad"
        precision={1}
        hint={`Sine-tone Δf_PM = Δφ·fm = ${(cfg.pmDeviationRad * cfg.messageFreqHz).toFixed(0)} Hz`}
        onChange={(v) => setCfg((prev) => ({ ...prev, pmDeviationRad: v }))}
      />
    );

  return (
    <div className="space-y-4 sm:space-y-6">
      {compactMobileMode ? (
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Mode &amp; Presets</span>
            {onOpenMaths && (
              <button
                type="button"
                onClick={onOpenMaths}
                className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                See {cfg.activeMode.toUpperCase()} equations in Maths →
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('fm')}
              className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                cfg.activeMode === 'fm' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              FM (Frequency)
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('pm')}
              className={`min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                cfg.activeMode === 'pm' ? 'bg-violet-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              PM (Phase)
            </button>
          </div>

          <div
            className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1"
            role="group"
            aria-label="Simulation preset level"
          >
            {(['basic', 'intermediate', 'custom'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => applyPreset(tier)}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  presetTier === tier ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {modulationIndexSlider}
            <ParameterSlider
              label="Message Frequency (fm)"
              value={cfg.messageFreqHz}
              min={16}
              max={120}
              step={8}
              defaultValue={40}
              unit="Hz"
              precision={0}
              hint="Higher fm speeds up message swings; in PM it also increases peak frequency shift."
              onChange={(v) => setCfg((prev) => ({ ...prev, messageFreqHz: v }))}
            />
          </div>

          {(presetTier === 'custom' || mobileAdvancedOpen) && (
            <div className="space-y-3 pt-1">
              <div className="rounded-xl border border-slate-800/90 bg-[#0b1120] p-3.5">
                <label htmlFor="angle-waveform-select" className="block text-sm font-medium text-slate-100">
                  Message Waveform m(t)
                </label>
                <select
                  id="angle-waveform-select"
                  value={cfg.waveform}
                  onChange={(e) => setCfg((prev) => ({ ...prev, waveform: e.target.value as WaveformType }))}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-sm text-slate-100"
                >
                  <option value="sine">Sinusoidal Tone</option>
                  <option value="triangle">Triangle Wave</option>
                  <option value="square">Square Wave</option>
                  <option value="pulse">Rectangular Pulse Train</option>
                </select>
                <label className="mt-3 inline-flex min-h-[40px] items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.lockIdenticalModulation}
                    onChange={(e) =>
                      setCfg((prev) => ({
                        ...prev,
                        lockIdenticalModulation: e.target.checked,
                        pmDeviationRad: e.target.checked ? prev.fmBeta : prev.pmDeviationRad,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-700 accent-cyan-400"
                  />
                  <span>Match β_FM = Δφ_PM for fair FM vs PM comparison</span>
                </label>
              </div>

              <ParameterSlider
                label="Carrier Frequency (fc)"
                value={cfg.carrierFreqHz}
                min={280}
                max={2400}
                step={40}
                defaultValue={640}
                unit="Hz"
                precision={0}
                hint="Shifts carrier center frequency fc without altering Δf or β."
                onChange={(v) => setCfg((prev) => ({ ...prev, carrierFreqHz: v }))}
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

              <ParameterSlider
                label="Carrier Amplitude (Ac)"
                value={cfg.carrierAmpV}
                min={0.5}
                max={3.0}
                step={0.25}
                defaultValue={1.0}
                unit="V"
                precision={2}
                onChange={(v) => setCfg((prev) => ({ ...prev, carrierAmpV: v }))}
              />
            </div>
          )}

          {presetTier !== 'custom' && (
            <button
              type="button"
              onClick={() => setMobileAdvancedOpen((v) => !v)}
              aria-expanded={mobileAdvancedOpen}
              className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 text-xs font-semibold text-slate-300 hover:text-cyan-300 cursor-pointer"
            >
              <span>Advanced settings (Waveform, fc, Am, Ac)</span>
              <span className="font-mono text-cyan-400">{mobileAdvancedOpen ? 'Hide' : 'Show'}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* FM vs PM Mode Selector + Active Signal Equation */}
          <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm sm:text-base font-semibold text-cyan-300">
                  Active Angle Modulation Mode Equation
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-300">
                  Switch between FM and PM to inspect the time-domain wave, phase deviation, and instantaneous frequency.
                </p>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full rounded-xl border border-slate-800 bg-[#0b1120] p-1">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('fm')}
                  className={`min-h-[38px] rounded-lg px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                  className={`min-h-[38px] rounded-lg px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    cfg.activeMode === 'pm'
                      ? 'bg-violet-500 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Phase Modulation (PM)
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg bg-[#050811] px-4 py-3">
              {cfg.activeMode === 'fm' ? (
                <MathFormula
                  latex={String.raw`\begin{gathered} s_{\text{FM}}(t) = A_c\cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau\right) \\[4pt] f_i(t) = f_c + k_f\,m(t), \qquad \beta_{\text{FM}} = \frac{\Delta f_{\text{FM}}}{f_m} \end{gathered}`}
                  displayMode
                />
              ) : (
                <MathFormula
                  latex={String.raw`\begin{gathered} s_{\text{PM}}(t) = A_c\cos\!\left(2\pi f_c t + k_p\,m(t)\right) \\[4pt] \theta_{\text{dev}}(t) = k_p\,m(t), \qquad f_i(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt}, \qquad \beta_{\text{PM}} = \Delta\phi = k_p A_m \end{gathered}`}
                  displayMode
                />
              )}
            </div>
          </div>

          {/* Interactive Controls (Shared Identical Physical Conditions) */}
          <div className="grid gap-4 rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800/90 bg-[#0b1120] p-4">
              <label htmlFor="angle-waveform-select" className="block text-[15px] font-medium text-slate-100">
                Message Waveform m(t)
              </label>
              <select
                id="angle-waveform-select"
                value={cfg.waveform}
                onChange={(e) => setCfg((prev) => ({ ...prev, waveform: e.target.value as WaveformType }))}
                className="mt-2.5 w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-sm text-slate-100"
              >
                <option value="sine">Sinusoidal Tone</option>
                <option value="triangle">Triangle Wave</option>
                <option value="square">Square Wave</option>
                <option value="pulse">Rectangular Pulse Train</option>
              </select>
              <label className="mt-3.5 inline-flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.lockIdenticalModulation}
                  onChange={(e) =>
                    setCfg((prev) => ({
                      ...prev,
                      lockIdenticalModulation: e.target.checked,
                      pmDeviationRad: e.target.checked ? prev.fmBeta : prev.pmDeviationRad,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-700 accent-cyan-400"
                />
                <span>Match β_FM = Δφ_PM under identical conditions</span>
              </label>
            </div>

            <ParameterSlider
              label="Carrier Frequency (fc)"
              value={cfg.carrierFreqHz}
              min={280}
              max={2400}
              step={40}
              defaultValue={640}
              unit="Hz"
              precision={0}
              showNumericInput
              hint="Shifts carrier center frequency fc without altering Δf or β."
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

            <ParameterSlider
              label="Carrier Amplitude (Ac)"
              value={cfg.carrierAmpV}
              min={0.5}
              max={3.0}
              step={0.25}
              defaultValue={1.0}
              unit="V"
              precision={2}
              onChange={(v) => setCfg((prev) => ({ ...prev, carrierAmpV: v }))}
            />

            {modulationIndexSlider}
          </div>
        </>
      )}

      {/* Time-Domain Waveform & Recovered Signal */}
      <div className="space-y-4 sm:space-y-5">
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-lg font-semibold text-white">
              {cfg.activeMode === 'fm' ? 'FM' : 'PM'} Transmitted Wave s(t), Baseband m(t), and Demodulated m̂(t)
            </h3>
            <span className="font-mono text-xs sm:text-sm text-slate-300 tabular-nums">
              Constant Envelope Ac = {cfg.carrierAmpV.toFixed(2)} V · fc = {cfg.carrierFreqHz} Hz
            </span>
          </div>
          <div className="mt-3 sm:mt-3.5">
            <OscilloscopePlot
              samples={result.activeResult.samples}
              visibleTraces={['transmitted', 'message', 'demodulated']}
              windowCycles={Math.min(480, Math.round(result.effectiveSampleRateHz * 0.035))}
              heightClass="h-52 sm:h-76"
            />
          </div>
        </div>

        {/* Instantaneous Phase Deviation & Instantaneous Frequency Plots */}
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5">
            <h3 className="text-sm sm:text-base font-semibold text-white">
              Instantaneous Phase Deviation θ_dev(t) (rad)
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {cfg.activeMode === 'fm'
                ? 'In FM, phase deviation follows the integral of m(t).'
                : 'In PM, phase deviation directly mirrors m(t).'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-3 h-44 sm:h-52 w-full rounded-lg border border-slate-800 bg-[#060913]" role="img" aria-label="Instantaneous phase deviation plot">
              <line x1={ipL} y1={toPhaseDevY(0)} x2={iw - ipR} y2={toPhaseDevY(0)} stroke="rgba(148,163,184,0.25)" />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                +{maxAbsPhase.toFixed(1)}
              </text>
              <text x={ipL - 6} y={toPhaseDevY(0) + 4} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                0
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                -{maxAbsPhase.toFixed(1)}
              </text>
              <path
                d={carrierWavePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toPhaseDevY(p.instPhaseRad).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="#a78bfa"
                strokeWidth="2.2"
              />
            </svg>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5">
            <h3 className="text-sm sm:text-base font-semibold text-white">
              Instantaneous Frequency f_i(t) (Hz)
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">
              {cfg.activeMode === 'fm'
                ? 'In FM, f_i(t) tracks m(t) directly around fc.'
                : 'In PM, f_i(t) responds to the slope dm(t)/dt.'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-3 h-44 sm:h-52 w-full rounded-lg border border-slate-800 bg-[#060913]" role="img" aria-label="Instantaneous frequency plot">
              <line x1={ipL} y1={toIfY(cfg.carrierFreqHz)} x2={iw - ipR} y2={toIfY(cfg.carrierFreqHz)} stroke="rgba(148,163,184,0.25)" strokeDasharray="3 3" />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {maxIf.toFixed(0)}Hz
              </text>
              <text x={ipL - 6} y={toIfY(cfg.carrierFreqHz) + 4} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                fc
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {minIf.toFixed(0)}Hz
              </text>
              <path
                d={carrierWavePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toIfY(p.instFreqHz).toFixed(1)}`).join(' ')}
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.2"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Test Methods Under Identical Conditions (No Verified FFT Spectrum, No SNR in Part 1) */}
      {showIdenticalComparison && (
        <PowerQualityBreakdownPanel
          activeMode={cfg.activeMode}
          breakdowns={result.breakdowns}
          identicalConditions={result.identicalConditions}
        />
      )}
    </div>
  );
}
