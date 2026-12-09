import { useEffect, useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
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
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

interface AngleModulationPanelProps {
  initialMode?: AngleMode;
  activeMode?: AngleMode;
  onModeChange?: (mode: AngleMode) => void;
  showIdenticalComparison?: boolean;
  compactMobileMode?: boolean;
}

export function AngleModulationPanel({
  initialMode = 'fm',
  activeMode: controlledMode,
  onModeChange,
  showIdenticalComparison = true,
  compactMobileMode = false,
}: AngleModulationPanelProps) {
  const palette = useChartTheme();
  const [cfg, setCfg] = useState<AngleLabConfig>(() => ({
    ...createDefaultAngleLabConfig(),
    activeMode: controlledMode ?? initialMode,
  }));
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

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, carrierWavePoints.length),
    stepsPerSecond: 30,
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const activeIdx = isDynamic
    ? Math.min(Math.max(0, carrierWavePoints.length - 1), playback.cursorIndex)
    : null;
  const activePoint = activeIdx !== null ? carrierWavePoints[activeIdx] : null;
  const handleSelectIdx = (idx: number) => {
    playback.pause();
    playback.setMode('dynamic');
    playback.pause();
    playback.setCursorIndex(idx);
  };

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
        <div className="ml-card rounded-2xl border p-4 space-y-3.5">
          <div className="ml-segmented grid w-full grid-cols-2">
            <button
              type="button"
              data-active={cfg.activeMode === 'fm'}
              onClick={() => handleModeSwitch('fm')}
              className={`ml-segmented-tab ${cfg.activeMode === 'fm' ? '!bg-[var(--ml-accent)] !text-[var(--ml-on-accent)] !border-transparent' : ''}`}
            >
              FM (Frequency)
            </button>
            <button
              type="button"
              data-active={cfg.activeMode === 'pm'}
              onClick={() => handleModeSwitch('pm')}
              className={`ml-segmented-tab ${cfg.activeMode === 'pm' ? '!bg-[var(--ml-indigo)] !text-white !border-transparent' : ''}`}
            >
              PM (Phase)
            </button>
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

          {mobileAdvancedOpen && (
            <div className="space-y-3 pt-1">
              <div className="ml-panel rounded-xl border p-3.5">
                <label htmlFor="angle-waveform-select" className="block text-sm font-medium text-[var(--ml-text-primary)]">
                  Message Waveform m(t)
                </label>
                <select
                  id="angle-waveform-select"
                  value={cfg.waveform}
                  onChange={(e) => setCfg((prev) => ({ ...prev, waveform: e.target.value as WaveformType }))}
                  className="ml-select mt-2 w-full"
                >
                  <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal Tone</option>
                  <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
                  <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
                  <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse Train</option>
                </select>
                <label className="mt-3 inline-flex min-h-[40px] items-center gap-2.5 text-sm text-[var(--ml-text-body)] cursor-pointer">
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
                    className="h-4 w-4 rounded border-[var(--ml-border-strong)] accent-[var(--ml-accent)]"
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

          <button
            type="button"
            onClick={() => setMobileAdvancedOpen((v) => !v)}
            aria-expanded={mobileAdvancedOpen}
            className="ml-btn-secondary !min-h-[42px] w-full !justify-between !rounded-lg text-xs"
          >
            <span>Advanced settings (Waveform, fc, Am, Ac)</span>
            <span className="font-mono text-[var(--ml-accent-text)]">{mobileAdvancedOpen ? 'Hide' : 'Show'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* FM vs PM Mode Selector + Active Signal Equation */}
          <div className="ml-panel rounded-2xl border p-4 sm:p-6 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="ml-h3 text-[var(--ml-accent-text)]">
                  Active Angle Modulation Mode Equation
                </div>
                <p className="ml-body-sm mt-1">
                  Switch between FM and PM to inspect the time-domain wave, phase deviation, and instantaneous frequency.
                </p>
              </div>
              <div className="ml-segmented max-w-full overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  data-active={cfg.activeMode === 'fm'}
                  onClick={() => handleModeSwitch('fm')}
                  className={`ml-segmented-tab ${cfg.activeMode === 'fm' ? '!bg-[var(--ml-accent)] !text-[var(--ml-on-accent)] !border-transparent' : ''}`}
                >
                  Frequency Modulation (FM)
                </button>
                <button
                  type="button"
                  data-active={cfg.activeMode === 'pm'}
                  onClick={() => handleModeSwitch('pm')}
                  className={`ml-segmented-tab ${cfg.activeMode === 'pm' ? '!bg-[var(--ml-indigo)] !text-white !border-transparent' : ''}`}
                >
                  Phase Modulation (PM)
                </button>
              </div>
            </div>

            <div className="ml-plot mt-4 overflow-x-auto rounded-xl border px-4 py-3">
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
          <div className="ml-card grid gap-4 rounded-2xl border p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="ml-panel rounded-xl border p-4">
              <label htmlFor="angle-waveform-select" className="block text-[15px] font-medium text-[var(--ml-text-primary)]">
                Message Waveform m(t)
              </label>
              <select
                id="angle-waveform-select"
                value={cfg.waveform}
                onChange={(e) => setCfg((prev) => ({ ...prev, waveform: e.target.value as WaveformType }))}
                className="ml-select mt-2.5 w-full"
              >
                <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal Tone</option>
                <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
                <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
                <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse Train</option>
              </select>
              <label className="mt-3.5 inline-flex items-center gap-2.5 text-sm text-[var(--ml-text-body)] cursor-pointer">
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
                  className="h-4 w-4 rounded border-[var(--ml-border-strong)] accent-[var(--ml-accent)]"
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

      {/* Angle Modulation Dynamic Playback Bar */}
      <SimulationPlaybackBar
        mode={playback.mode}
        onModeChange={playback.setMode}
        isPlaying={playback.isPlaying}
        onTogglePlay={playback.togglePlay}
        onRestart={playback.restart}
        onStepBackward={() => playback.stepBackward(3)}
        onStepForward={() => playback.stepForward(3)}
        speed={playback.speed}
        onSpeedChange={playback.setSpeed}
        totalSteps={Math.max(1, carrierWavePoints.length)}
        currentStep={playback.cursorIndex}
        onSeekStep={playback.scrubToIndex}
        seekLabel="Seek FM/PM angle modulation timeline"
        dynamicLabel="Angle Sweep"
        staticLabel="Static View"
        compact={compactMobileMode}
        progressPct={
          carrierWavePoints.length > 1
            ? (playback.cursorIndex / (carrierWavePoints.length - 1)) * 100
            : 0
        }
        stageLabel={
          activePoint
            ? `${cfg.activeMode.toUpperCase()} Sweep · t = ${activePoint.tMs.toFixed(2)} ms`
            : `Static ${cfg.activeMode.toUpperCase()} View`
        }
        readoutText={
          activePoint
            ? `θ_dev = ${activePoint.instPhaseRad >= 0 ? '+' : ''}${activePoint.instPhaseRad.toFixed(2)} rad · fᵢ = ${activePoint.instFreqHz.toFixed(0)} Hz`
            : `fc = ${cfg.carrierFreqHz} Hz`
        }
        description={
          activePoint
            ? cfg.activeMode === 'fm'
              ? 'Notice instantaneous frequency fᵢ(t) tracks m(t) directly while amplitude remains constant at Ac.'
              : 'Notice phase deviation θ_dev(t) mirrors m(t) while fᵢ(t) peaks where m(t) slopes steepest.'
            : 'Enable Angle Sweep to inspect instantaneous phase deviation and frequency oscillation together.'
        }
      />

      {/* Time-Domain Waveform & Recovered Signal */}
      <div className="space-y-4 sm:space-y-5">
        <div className="rounded-2xl border ml-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ml-h3">
              {cfg.activeMode === 'fm' ? 'FM' : 'PM'} Transmitted Wave s(t), Baseband m(t), and Demodulated m̂(t)
            </h3>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-text-body)] tabular-nums">
              Constant Envelope Ac = {cfg.carrierAmpV.toFixed(2)} V · fc = {cfg.carrierFreqHz} Hz
            </span>
          </div>
          <div className="mt-3 sm:mt-3.5">
            <OscilloscopePlot
              samples={result.activeResult.samples}
              visibleTraces={['transmitted', 'message', 'demodulated']}
              windowCycles={Math.min(480, Math.round(result.effectiveSampleRateHz * 0.035))}
              activeSampleIndex={activeIdx}
              onSelectSampleIndex={handleSelectIdx}
              heightClass="h-52 sm:h-76"
            />
          </div>
        </div>

        {/* Instantaneous Phase Deviation & Instantaneous Frequency Plots */}
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
          <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
            <h3 className="ml-h3">
              Instantaneous Phase Deviation θ_dev(t) (rad)
            </h3>
            <p className="ml-body-sm mt-1">
              {cfg.activeMode === 'fm'
                ? 'In FM, phase deviation follows the integral of m(t).'
                : 'In PM, phase deviation directly mirrors m(t).'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-3 h-44 sm:h-52 w-full rounded-xl border ml-plot" role="img" aria-label="Instantaneous phase deviation plot">
              <line x1={ipL} y1={toPhaseDevY(0)} x2={iw - ipR} y2={toPhaseDevY(0)} stroke={palette.axis} />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                +{maxAbsPhase.toFixed(1)}
              </text>
              <text x={ipL - 6} y={toPhaseDevY(0) + 4} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                0
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                -{maxAbsPhase.toFixed(1)}
              </text>
              <path
                d={(activeIdx !== null ? carrierWavePoints.slice(0, activeIdx + 1) : carrierWavePoints)
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toPhaseDevY(p.instPhaseRad).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke={palette.traceEnvelope}
                strokeWidth="2.2"
              />
              {activePoint && (
                <g>
                  <line
                    x1={toIX(activePoint.tMs)}
                    y1={ipT}
                    x2={toIX(activePoint.tMs)}
                    y2={ih - ipB}
                    stroke={palette.crosshair}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={toIX(activePoint.tMs)}
                    cy={toPhaseDevY(activePoint.instPhaseRad)}
                    r="4"
                    fill={palette.traceEnvelope}
                  />
                </g>
              )}
            </svg>
          </div>

          <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
            <h3 className="ml-h3">
              Instantaneous Frequency f_i(t) (Hz)
            </h3>
            <p className="ml-body-sm mt-1">
              {cfg.activeMode === 'fm'
                ? 'In FM, f_i(t) tracks m(t) directly around fc.'
                : 'In PM, f_i(t) responds to the slope dm(t)/dt.'}
            </p>
            <svg viewBox={`0 0 ${iw} ${ih}`} className="mt-3 h-44 sm:h-52 w-full rounded-xl border ml-plot" role="img" aria-label="Instantaneous frequency plot">
              <line x1={ipL} y1={toIfY(cfg.carrierFreqHz)} x2={iw - ipR} y2={toIfY(cfg.carrierFreqHz)} stroke={palette.axis} strokeDasharray="3 3" />
              <text x={ipL - 6} y={ipT + 10} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {maxIf.toFixed(0)}Hz
              </text>
              <text x={ipL - 6} y={toIfY(cfg.carrierFreqHz) + 4} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                fc
              </text>
              <text x={ipL - 6} y={ih - ipB} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
                {minIf.toFixed(0)}Hz
              </text>
              <path
                d={(activeIdx !== null ? carrierWavePoints.slice(0, activeIdx + 1) : carrierWavePoints)
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toIX(p.tMs).toFixed(1)} ${toIfY(p.instFreqHz).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke={palette.tracePrimary}
                strokeWidth="2.2"
              />
              {activePoint && (
                <g>
                  <line
                    x1={toIX(activePoint.tMs)}
                    y1={ipT}
                    x2={toIX(activePoint.tMs)}
                    y2={ih - ipB}
                    stroke={palette.crosshair}
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={toIX(activePoint.tMs)}
                    cy={toIfY(activePoint.instFreqHz)}
                    r="4"
                    fill={palette.tracePrimary}
                  />
                </g>
              )}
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
