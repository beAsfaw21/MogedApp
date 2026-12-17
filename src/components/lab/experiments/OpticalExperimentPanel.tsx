import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { useSimulationPlayback } from '../../../hooks/useSimulationPlayback';
import { runOpticalFiberSimulation } from '../../../simulation-engine/experiments/opticalFiberEngine';
import type { OpticalExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';
import { SimulationPlaybackBar } from '../SimulationPlaybackBar';

interface OpticalExperimentPanelProps {
  params: OpticalExperimentParams;
  onChange: (next: OpticalExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function OpticalExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: OpticalExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runOpticalFiberSimulation(params), [params]);

  const pulseCount = sim.pulseBroadeningTrace.length;
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, pulseCount),
    stepsPerSecond: 24,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeIdx = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const activeSample =
    activeIdx !== null && pulseCount > 0
      ? sim.pulseBroadeningTrace[Math.min(pulseCount - 1, activeIdx)]
      : undefined;
  const activeConstIdx =
    activeIdx !== null && sim.rxConstellation.length > 0 && pulseCount > 0
      ? Math.round((activeIdx / Math.max(1, pulseCount - 1)) * (sim.rxConstellation.length - 1))
      : null;
  const probeTimePs =
    activeIdx !== null && pulseCount > 1
      ? -32 + (activeIdx / (pulseCount - 1)) * 64
      : 0;

  const handleWavelengthSwitch = (wl: 1550 | 1310) => {
    onChange({
      ...params,
      wavelengthNm: wl,
      attenuationDbPerKm: wl === 1550 ? 0.2 : 0.35,
      dispersionPsPerNmKm: wl === 1550 ? 17 : 1,
    });
  };

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="ml-btn-secondary w-full !justify-between text-left text-[var(--ml-accent-text)] lg:hidden"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="truncate">Adjust Controls ({params.wavelengthNm} nm · {params.fiberLengthKm} km)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block ml-card rounded-2xl border p-4 sm:p-5 space-y-4 text-[15px]`}>
          <h2 className="ml-h3 text-[var(--ml-accent-text)]">
            Optical Fiber Span &amp; Dispersion Controls
          </h2>

          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Laser Wavelength Window</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { wl: 1550, label: '1550 nm (C-Band)' },
                  { wl: 1310, label: '1310 nm (O-Band)' },
                ] as const
              ).map((w) => (
                <button
                  key={w.wl}
                  type="button"
                  onClick={() => handleWavelengthSwitch(w.wl)}
                  data-active={params.wavelengthNm === w.wl}
                  className="ml-chip w-full !min-h-[42px] text-xs sm:text-sm"
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Analog Optical Modulation</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'analog-fm', label: 'Analog FM (Phase)' },
                  { id: 'analog-am', label: 'Analog AM (Envelope)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  data-active={params.modulation === m.id}
                  className="ml-chip w-full !min-h-[42px] text-xs sm:text-sm"
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <OpticalSlider
            id="opt-len"
            label="Fiber Span Length (L)"
            value={params.fiberLengthKm}
            min={10}
            max={160}
            step={5}
            unit="km"
            onChange={(v) => onChange({ ...params, fiberLengthKm: v })}
          />

          <OpticalSlider
            id="opt-bw"
            label="Optical Modulation BW (B)"
            value={params.modulationBwGhz}
            min={10}
            max={80}
            step={5}
            unit="GHz"
            onChange={(v) => onChange({ ...params, modulationBwGhz: v })}
          />

          <div className="ml-panel flex items-center justify-between rounded-xl border px-3.5 py-3">
            <label htmlFor="opt-cdc-toggle" className="text-[15px] font-medium text-[var(--ml-text-secondary)] cursor-pointer">
              Chromatic Dispersion Equalizer
            </label>
            <input
              id="opt-cdc-toggle"
              type="checkbox"
              checked={params.cdCompensationEnabled}
              onChange={(e) =>
                onChange({ ...params, cdCompensationEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[var(--ml-border)] pt-3">
              <OpticalSlider
                id="opt-launch"
                label="Tx Optical Launch Power"
                value={params.launchPowerDbm ?? 0}
                min={-6}
                max={8}
                step={0.5}
                unit="dBm"
                onChange={(v) => onChange({ ...params, launchPowerDbm: v })}
              />
              <OpticalSlider
                id="opt-atten"
                label="Fiber Attenuation (α)"
                value={params.attenuationDbPerKm}
                min={0.16}
                max={0.45}
                step={0.01}
                unit="dB/km"
                onChange={(v) => onChange({ ...params, attenuationDbPerKm: v })}
              />
              <OpticalSlider
                id="opt-disp"
                label="Dispersion Parameter (D)"
                value={params.dispersionPsPerNmKm}
                min={0}
                max={20}
                step={1}
                unit="ps/nm·km"
                onChange={(v) => onChange({ ...params, dispersionPsPerNmKm: v })}
              />
              <OpticalSlider
                id="opt-edfa"
                label="EDFA Noise Figure"
                value={params.edfaNoiseFigureDb}
                min={3.5}
                max={8.5}
                step={0.5}
                unit="dB"
                onChange={(v) => onChange({ ...params, edfaNoiseFigureDb: v })}
              />
              <OpticalSlider
                id="opt-lw"
                label="Laser Linewidth (Phase Noise)"
                value={params.laserLinewidthKhz}
                min={0}
                max={500}
                step={25}
                unit="kHz"
                onChange={(v) => onChange({ ...params, laserLinewidthKhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        {sim.nonlinearPenaltyWarning && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>{sim.nonlinearPenaltyWarning}</span>
          </div>
        )}

        <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ml-h3">
              Optical Link OSNR, Chromatic Dispersion &amp; SNR Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
              λ = {params.wavelengthNm} nm · Launch {sim.launchPowerDbm >= 0 ? '+' : ''}{sim.launchPowerDbm.toFixed(1)} dBm · {sim.modulationBwGhz} GHz BW
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <OpticalMetric label="OSNR (0.1 nm)" value={`${sim.osnrDb.toFixed(1)} dB`} accent="text-[var(--ml-accent-text)]" />
            <OpticalMetric label="Rx Optical Power" value={`${sim.receivedOpticalPowerDbm.toFixed(1)} dBm`} />
            <OpticalMetric label="Span Loss" value={`${sim.totalAttenuationDb.toFixed(1)} dB`} />
            <OpticalMetric label="Accum. CD" value={`${sim.chromaticDispersionPsPerNm.toFixed(0)} ps/nm`} accent="text-amber-700 dark:text-amber-300" />
            <OpticalMetric label="Pulse Broaden" value={`${sim.pulseBroadeningFactor.toFixed(2)}×`} />
            <OpticalMetric label="Envelope EVM" value={`${sim.evmPct.toFixed(1)}%`} />
            <OpticalMetric
              label="Demod Output SNR"
              value={`${sim.outputSnrDb.toFixed(1)} dB`}
              accent={sim.outputSnrDb >= 15 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
          </div>
        </section>

        <SimulationPlaybackBar
          dynamicLabel="Pulse Sweep"
          staticLabel="Static View"
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(2)}
          onStepForward={() => playback.stepForward(2)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={pulseCount}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Optical pulse time probe position"
          progressPct={
            pulseCount > 1 ? (playback.cursorIndex / (pulseCount - 1)) * 100 : 0
          }
          stageLabel={`Tx Laser (${params.modulation === 'analog-fm' ? 'FM' : 'AM'}) → ${params.fiberLengthKm} km Fiber (${sim.chromaticDispersionPsPerNm.toFixed(0)} ps/nm CD) → ${params.cdCompensationEnabled ? 'CD Equalizer' : 'Uncompensated Rx'}`}
          readoutText={
            activeSample
              ? `t = ${probeTimePs >= 0 ? '+' : ''}${probeTimePs.toFixed(1)} ps · Tx = ${activeSample.txPulse.toFixed(2)} · Dispersed = ${activeSample.dispersedPulse.toFixed(2)} · Eq = ${activeSample.equalizedPulse.toFixed(2)}`
              : 'Static chromatic dispersion pulse profile'
          }
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Complex Optical Envelope I/Q"
              subtitle={
                params.cdCompensationEnabled
                  ? 'Gray: raw dispersed · Cyan: after CD equalizer'
                  : 'Equalizer OFF: quadratic phase dispersion distorts optical envelope'
              }
              points={sim.rxConstellation}
              secondaryPoints={params.cdCompensationEnabled ? sim.rawDispersedConstellation : undefined}
              activePointIndex={activeConstIdx}
              ariaLabel="Optical complex envelope I/Q trajectory"
            />
          </div>

          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Chromatic Dispersion Pulse Broadening vs. Recovery"
              subtitle="Normalized optical envelope before and after chromatic dispersion"
              series={[
                { label: 'Tx Optical Pulse', color: palette.tracePrimary, values: sim.pulseBroadeningTrace.map((p) => p.txPulse) },
                { label: 'Dispersed Output', color: palette.traceDemod, values: sim.pulseBroadeningTrace.map((p) => p.dispersedPulse) },
                { label: 'Equalized Envelope', color: palette.traceMessage, values: sim.pulseBroadeningTrace.map((p) => p.equalizedPulse) },
              ]}
              minY={0}
              maxY={1.1}
              xLeftLabel="-32 ps"
              xMidLabel="0 ps"
              xRightLabel="+32 ps"
              activeIndex={activeIdx}
              ariaLabel="Optical dispersion pulse broadening"
            />
          </div>
        </div>

        <MultiTraceSvgPlot
          title="Transmitted vs. Amplified Received Optical Spectrum (dB)"
          subtitle="Baseband optical spectral envelope centered on carrier wavelength"
          series={[
            { label: 'Tx Laser Envelope', color: palette.tracePrimary, values: sim.spectrumComparison.map((p) => p.txDb) },
            { label: 'Rx + EDFA ASE Floor', color: palette.traceDemod, values: sim.spectrumComparison.map((p) => p.rxDb) },
          ]}
          minY={-45}
          maxY={5}
          xLeftLabel={`-${Math.round(params.modulationBwGhz * 1.4)} GHz`}
          xMidLabel={`${params.wavelengthNm} nm`}
          xRightLabel={`+${Math.round(params.modulationBwGhz * 1.4)} GHz`}
          ariaLabel="Optical fiber spectrum comparison"
        />
      </div>
    </div>
  );
}

function OpticalSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium text-[var(--ml-text-secondary)]">
          {label}
        </label>
        <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums shrink-0">
          {step < 1 ? value.toFixed(2) : value} {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="moged-slider w-full"
      />
    </div>
  );
}

function OpticalMetric({
  label,
  value,
  accent = 'text-[var(--ml-text-primary)]',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="ml-metric-tile">
      <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">{label}</div>
      <div className={`mt-1 truncate font-mono text-base sm:text-xl font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
