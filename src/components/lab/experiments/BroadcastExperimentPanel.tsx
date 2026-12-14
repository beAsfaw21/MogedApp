import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Radio, Sliders } from 'lucide-react';
import { useSimulationPlayback } from '../../../hooks/useSimulationPlayback';
import { runBroadcastRadioSimulation } from '../../../simulation-engine/experiments/broadcastRadioEngine';
import type { BroadcastExperimentParams } from '../../../types/experiments';
import { IQPhasorPlot } from '../../visualizations/IQPhasorPlot';
import { OscilloscopePlot, type TraceKey } from '../../visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../visualizations/SpectrumPlot';
import { SimulationPlaybackBar } from '../SimulationPlaybackBar';

interface BroadcastExperimentPanelProps {
  params: BroadcastExperimentParams;
  onChange: (next: BroadcastExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function BroadcastExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: BroadcastExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const sim = useMemo(() => runBroadcastRadioSimulation(params), [params]);
  const res = sim.activeResult;

  const windowCount = Math.min(320, res.samples.length);
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, windowCount),
    stepsPerSecond: 48,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeSampleIndex = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const activeSample =
    activeSampleIndex !== null
      ? res.samples[Math.min(res.samples.length - 1, activeSampleIndex)]
      : undefined;

  const handleModeSwitch = (mode: 'am' | 'fm') => {
    onChange({
      ...params,
      mode,
      channelBandwidthKhz: mode === 'am' ? 10 : 200,
    });
  };

  const visibleTraces: TraceKey[] =
    params.mode === 'am'
      ? ['transmitted', 'envelope', 'demodulated']
      : ['message', 'transmitted', 'demodulated'];

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
      {/* Left Controls */}
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="ml-btn-secondary w-full !justify-between text-left text-[var(--ml-accent-text)] lg:hidden"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="truncate">Adjust Controls ({params.mode.toUpperCase()} · SNR {params.snrDb} dB)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div className={`${mobileControlsOpen ? 'block' : 'hidden'} space-y-4 lg:block`}>
          <section className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4 text-[15px]">
            <h2 className="ml-h3 text-[var(--ml-accent-text)]">
              AM / FM Broadcast Transmitter
            </h2>

          {/* Mode Toggle */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Broadcast Standard</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('am')}
                data-active={params.mode === 'am'}
                className="ml-chip w-full !min-h-[42px]"
              >
                AM Broadcast (MW)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('fm')}
                data-active={params.mode === 'fm'}
                className="ml-chip w-full !min-h-[42px]"
              >
                FM Broadcast (VHF)
              </button>
            </div>
          </div>

          {params.mode === 'am' ? (
            <>
              <div className="space-y-2">
                <div className="font-medium text-[var(--ml-text-secondary)]">AM Service Standard</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'mw-broadcast', label: 'MW Broadcast (540–1700 kHz)' },
                      { id: 'vhf-aviation', label: 'Aviation VHF (118–137 MHz)' },
                    ] as const
                  ).map((svc) => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...params,
                          amService: svc.id,
                          channelBandwidthKhz: svc.id === 'vhf-aviation' ? 8.33 : 10,
                        })
                      }
                      data-active={(params.amService ?? 'mw-broadcast') === svc.id}
                      className="ml-chip w-full !min-h-[42px] text-xs"
                    >
                      {svc.label}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                id="bcast-am-freq"
                label={(params.amService ?? 'mw-broadcast') === 'vhf-aviation' ? 'MW Dial / VHF Channel Map' : 'AM Station Carrier'}
                value={params.amStationKhz}
                min={540}
                max={1700}
                step={10}
                unit="kHz"
                onChange={(v) => onChange({ ...params, amStationKhz: v })}
              />
              <SliderRow
                id="bcast-mu"
                label="AM Modulation Index (μ)"
                value={params.amModulationIndex}
                min={0.2}
                max={1.4}
                step={0.05}
                unit=""
                onChange={(v) => onChange({ ...params, amModulationIndex: v })}
              />
            </>
          ) : (
            <>
              <SliderRow
                id="bcast-fm-freq"
                label="FM Station Dial"
                value={params.fmStationMhz}
                min={88.1}
                max={107.9}
                step={0.2}
                unit="MHz"
                onChange={(v) => onChange({ ...params, fmStationMhz: Number(v.toFixed(1)) })}
              />
              <SliderRow
                id="bcast-dev"
                label="Peak Frequency Deviation (Δf)"
                value={params.fmDeviationKhz}
                min={15}
                max={75}
                step={5}
                unit="kHz"
                onChange={(v) => onChange({ ...params, fmDeviationKhz: v })}
              />
            </>
          )}

          <SliderRow
            id="bcast-snr"
            label="Atmospheric / Channel SNR"
            value={params.snrDb}
            min={4}
            max={32}
            step={1}
            unit="dB"
            onChange={(v) => onChange({ ...params, snrDb: v })}
          />

          <div className="flex items-start justify-between gap-3 border-t border-[var(--ml-border)] pt-3.5">
            <div>
              <label htmlFor="bcast-mp" className="font-medium text-[var(--ml-text-primary)]">
                Urban Multipath Echoes
              </label>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--ml-text-body)]">
                Adds delayed ground/building reflection to test envelope vs. FM immunity.
              </p>
            </div>
            <input
              id="bcast-mp"
              type="checkbox"
              checked={params.multipathEnabled}
              onChange={(e) => onChange({ ...params, multipathEnabled: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--ml-accent)] cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[var(--ml-border)] pt-3">
              <SliderRow
                id="bcast-msg"
                label="Audio Program Tone (Scaled DSP)"
                value={params.messageFreqHz}
                min={24}
                max={96}
                step={4}
                unit="Hz"
                onChange={(v) => onChange({ ...params, messageFreqHz: v })}
              />
              {params.mode === 'am' && (
                <SliderRow
                  id="bcast-bw"
                  label="Channel Allocation"
                  value={params.channelBandwidthKhz}
                  min={8}
                  max={15}
                  step={1}
                  unit="kHz"
                  onChange={(v) => onChange({ ...params, channelBandwidthKhz: v })}
                />
              )}
            </div>
          )}
        </section>

        {/* Direct Equal-SNR Counterpart Comparison Card */}
        <section className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h3 className="ml-h3">
              Side-by-Side {sim.comparisonCounterpart.mode.toUpperCase()} Comparison
            </h3>
            <Radio className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          </div>
          <p className="text-[13px] text-[var(--ml-text-muted)]">
            At the exact same {params.snrDb} dB channel SNR:
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="ml-metric-tile">
              <div className="text-xs text-[var(--ml-text-muted)]">
                {sim.comparisonCounterpart.mode.toUpperCase()} Post-Det SNR
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[var(--ml-accent-text)]">
                {sim.comparisonCounterpart.postDetectionSnrDb.toFixed(1)} dB
              </div>
            </div>
            <div className="ml-metric-tile">
              <div className="text-xs text-[var(--ml-text-muted)]">
                {sim.comparisonCounterpart.mode.toUpperCase()} Channel BW
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[var(--ml-text-secondary)]">
                {sim.comparisonCounterpart.occupiedBandwidthKhz.toFixed(0)} kHz
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleModeSwitch(sim.comparisonCounterpart.mode)}
            className="ml-btn-secondary w-full"
          >
            Switch to {sim.comparisonCounterpart.mode.toUpperCase()} Broadcast
          </button>
          </section>
        </div>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        {res.measurements.isOverModulated && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              AM Over-Modulation (μ = {params.amModulationIndex.toFixed(2)} &gt; 1.0): Carrier envelope inverts phase, causing severe diode envelope distortion (SINAD {res.measurements.outputSinadDb.toFixed(1)} dB).
            </span>
          </div>
        )}

        <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ml-h3">
              Station Link Performance &amp; Power Budget
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">{sim.stationLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard label="Pre-Det SNR" value={`${res.measurements.preDetectionSnrDb.toFixed(1)} dB`} />
            <MetricCard
              label="Post-Det SNR"
              value={`${res.measurements.postDetectionSnrDb.toFixed(1)} dB`}
              accent="text-emerald-700 dark:text-emerald-300"
            />
            <MetricCard
              label="Output SINAD"
              value={`${res.measurements.outputSinadDb.toFixed(1)} dB`}
              accent={res.measurements.outputSinadDb >= 14 ? 'text-[var(--ml-accent-text)]' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard label="Occupied BW" value={`${sim.occupiedBandwidthKhz.toFixed(2).replace(/\.00$/, '')} kHz`} />
            <MetricCard
              label="Power Eff. η"
              value={`${res.measurements.modulationEfficiencyPct.toFixed(1)}%`}
              accent="text-[var(--ml-accent-text)]"
            />
            <MetricCard
              label={params.mode === 'am' ? 'Carrier Power' : 'Carson β'}
              value={
                params.mode === 'am'
                  ? `${res.measurements.carrierPowerW.toFixed(2)} W`
                  : sim.fmBetaMapped.toFixed(2)
              }
            />
          </div>
          <p className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-surface-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
            {sim.aviationSafetyNote}
          </p>
        </section>

        <section className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="ml-h3">
              Modulated RF, Envelope &amp; Demodulated Audio Oscilloscope
            </h3>
            <span className="text-xs sm:text-[13px] text-[var(--ml-text-muted)]">
              {params.mode === 'am'
                ? 'Teal/Cyan: Modulated s(t) · Violet: Detected Envelope · Green: Recovered Audio'
                : 'Indigo: Message m(t) · Teal/Cyan: Constant-Envelope FM · Green: Demodulated Audio'}
            </span>
          </div>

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
            totalSteps={windowCount}
            currentStep={playback.cursorIndex}
            onSeekStep={playback.scrubToIndex}
            seekLabel="Broadcast waveform timeline position"
            progressPct={
              windowCount > 1 ? (playback.cursorIndex / (windowCount - 1)) * 100 : 0
            }
            stageLabel={
              params.mode === 'am'
                ? `Studio Audio → AM (${params.amStationKhz} kHz) → Channel → Envelope Detector`
                : `Studio Audio → VHF FM (${params.fmStationMhz} MHz) → Limiter/Discriminator`
            }
            readoutText={
              activeSample
                ? `t = ${(activeSample.t * 1000).toFixed(2)} ms · Tx = ${activeSample.transmitted.toFixed(2)} V · Out = ${activeSample.demodulated.toFixed(2)} V`
                : 'Static complete broadcast waveform view'
            }
          />

          <OscilloscopePlot
            samples={res.samples}
            visibleTraces={visibleTraces}
            windowCycles={320}
            heightClass="h-52 sm:h-80"
            activeSampleIndex={activeSampleIndex}
            onSelectSampleIndex={playback.scrubToIndex}
          />
        </section>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-12">
          <section className="ml-card min-w-0 md:col-span-7 rounded-2xl border p-4 sm:p-5 space-y-2.5">
            <h3 className="ml-h3">
              RF Spectrum (Carrier &amp; Sidebands)
            </h3>
            <SpectrumPlot
              spectrum={res.spectrum}
              carrierFreqHz={params.mode === 'am' ? 640 : 704}
              carsonBandwidthHz={res.measurements.carsonBandwidthHz}
              bandwidthStartHz={res.measurements.bandwidthStartHz}
              bandwidthEndHz={res.measurements.bandwidthEndHz}
              maxDisplayFreqHz={1600}
              heightClass="h-48 sm:h-72"
            />
          </section>

          <section className="ml-card min-w-0 md:col-span-5 rounded-2xl border p-4 sm:p-5 space-y-2.5">
            <h3 className="ml-h3">
              Complex Envelope I/Q Phasor
            </h3>
            <IQPhasorPlot
              trajectory={res.iqTrajectory}
              heightClass="h-48 sm:h-72"
              activeSampleIndex={activeSampleIndex}
            />
          </section>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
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
          {Number.isInteger(step) ? value : value.toFixed(2)} {unit}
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

function MetricCard({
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
