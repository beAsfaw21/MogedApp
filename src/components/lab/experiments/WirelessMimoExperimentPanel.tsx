import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { useSimulationPlayback } from '../../../hooks/useSimulationPlayback';
import { runWirelessMimoSimulation } from '../../../simulation-engine/experiments/wirelessMimoEngine';
import type { WirelessMimoExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';
import { SimulationPlaybackBar } from '../SimulationPlaybackBar';

interface WirelessMimoExperimentPanelProps {
  params: WirelessMimoExperimentParams;
  onChange: (next: WirelessMimoExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function WirelessMimoExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: WirelessMimoExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runWirelessMimoSimulation(params), [params]);

  const beamCount = sim.arrayFactorPattern.length;
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, beamCount),
    stepsPerSecond: 26,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeBeamIdx = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const ratio =
    activeBeamIdx !== null && beamCount > 1 ? activeBeamIdx / (beamCount - 1) : 0;
  const activeFreqIdx =
    activeBeamIdx !== null && sim.channelFrequencyResponse.length > 0
      ? Math.round(ratio * (sim.channelFrequencyResponse.length - 1))
      : null;
  const activeConstIdx =
    activeBeamIdx !== null && sim.rxPhasorTrajectory.length > 0
      ? Math.round(ratio * (sim.rxPhasorTrajectory.length - 1))
      : null;
  const scanDeg = -90 + ratio * 180;
  const beamPoint =
    activeBeamIdx !== null && beamCount > 0
      ? sim.arrayFactorPattern[Math.min(beamCount - 1, activeBeamIdx)]
      : undefined;
  const freqPoint =
    activeFreqIdx !== null && sim.channelFrequencyResponse.length > 0
      ? sim.channelFrequencyResponse[Math.min(sim.channelFrequencyResponse.length - 1, activeFreqIdx)]
      : undefined;

  const handleBandSwitch = (bandGhz: 3.5 | 28) => {
    onChange({
      ...params,
      carrierBandGhz: bandGhz,
      bandwidthMhz: bandGhz === 28 ? 200 : 100,
    });
  };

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
            <span className="truncate">Adjust MIMO ({params.carrierBandGhz} GHz · {params.antennaCount}T · {params.modulation.toUpperCase()})</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block ml-card rounded-2xl border p-4 sm:p-5 space-y-4 text-[15px]`}>
          <h2 className="ml-h3 text-[var(--ml-accent-text)]">
            Phased-Array Beamforming &amp; Multipath Controls
          </h2>

          {/* Carrier Band */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Operating Band</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { val: 3.5, label: '3.5 GHz (C-Band)' },
                  { val: 28, label: '28 GHz (mmWave)' },
                ] as const
              ).map((b) => (
                <button
                  key={b.val}
                  type="button"
                  onClick={() => handleBandSwitch(b.val)}
                  data-active={params.carrierBandGhz === b.val}
                  className="ml-chip w-full !min-h-[42px] text-xs sm:text-sm"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Antenna Elements */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">ULA Antenna Elements (N)</div>
            <div className="grid grid-cols-3 min-[360px]:grid-cols-5 gap-1.5">
              {([4, 8, 16, 32, 64] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChange({ ...params, antennaCount: cnt })}
                  data-active={params.antennaCount === cnt}
                  className="ml-chip w-full !min-h-[40px] !px-1 font-mono text-xs sm:text-sm"
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Steering vs User Angle */}
          <SliderRow
            id="mimo-steer"
            label="Beam Steering Angle (θ_steer)"
            value={params.steeringAngleDeg}
            min={-60}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => onChange({ ...params, steeringAngleDeg: v })}
          />

          <SliderRow
            id="mimo-user"
            label="Mobile Receiver Angle (θ_user)"
            value={params.userAngleDeg}
            min={-60}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => onChange({ ...params, userAngleDeg: v })}
          />

          {/* Analog Carrier Modulation */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Analog Carrier Modulation</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'fm', label: 'FM (Const-Env)' },
                  { id: 'am', label: 'AM (Envelope)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  data-active={params.modulation === m.id}
                  className="ml-chip w-full !min-h-[40px] !px-2 font-mono text-xs sm:text-sm"
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            id="mimo-delay"
            label="Multipath Delay Spread (τ_rms)"
            value={params.delaySpreadNs}
            min={20}
            max={400}
            step={10}
            unit="ns"
            onChange={(v) => onChange({ ...params, delaySpreadNs: v })}
          />

          <div className="flex items-start justify-between gap-3 border-t border-[var(--ml-border)] pt-3.5">
            <div>
              <label htmlFor="mimo-eq" className="font-medium text-[var(--ml-text-secondary)]">
                Multipath Channel Equalization
              </label>
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--ml-text-muted)]">
                Applies inverse frequency response H⁻¹(f) to undo amplitude ripples and phase shifts.
              </p>
            </div>
            <input
              id="mimo-eq"
              type="checkbox"
              checked={params.channelEqualizerEnabled}
              onChange={(e) =>
                onChange({ ...params, channelEqualizerEnabled: e.target.checked })
              }
              className="mt-1 h-4 w-4 shrink-0 accent-[var(--ml-accent)] cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[var(--ml-border)] pt-3.5">
              <div className="space-y-2">
                <div className="font-medium text-[var(--ml-text-secondary)]">Propagation Condition</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'los', label: 'LOS Clear' },
                      { id: 'nlos-blocked', label: 'NLOS Wall' },
                      { id: 'rain-fade', label: 'Rain Fade' },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onChange({ ...params, channelCondition: c.id })}
                      data-active={(params.channelCondition ?? 'los') === c.id}
                      className="ml-chip w-full !min-h-[40px] !px-1.5 text-xs"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                id="mimo-dist"
                label="User Range (d)"
                value={params.userDistanceM ?? 120}
                min={25}
                max={600}
                step={25}
                unit="m"
                onChange={(v) => onChange({ ...params, userDistanceM: v })}
              />

              <div className="space-y-2">
                <div className="font-medium text-[var(--ml-text-secondary)]">Channel Bandwidth</div>
                <div className="grid grid-cols-3 gap-2">
                  {([100, 200, 400] as const).map((bw) => (
                    <button
                      key={bw}
                      type="button"
                      onClick={() => onChange({ ...params, bandwidthMhz: bw })}
                      data-active={params.bandwidthMhz === bw}
                      className="ml-chip w-full !min-h-[40px] !px-2 font-mono text-xs sm:text-sm"
                    >
                      {bw} MHz
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                id="mimo-snr"
                label="Base Reference SNR (100 m)"
                value={params.channelSnrDb}
                min={2}
                max={30}
                step={1}
                unit="dB"
                onChange={(v) => onChange({ ...params, channelSnrDb: v })}
              />
            </div>
          )}
        </section>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ml-h3">
              Beamforming Gain &amp; Multipath Channel Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
              {params.carrierBandGhz} GHz · {params.antennaCount}T ULA · {params.bandwidthMhz} MHz
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <MetricCard
              label="Array Beam Gain"
              value={`${sim.beamGainDb >= 0 ? '+' : ''}${sim.beamGainDb.toFixed(1)} dB`}
              accent={sim.beamGainDb >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}
            />
            <MetricCard
              label="Pointing Error"
              value={`${sim.pointingErrorDeg}°`}
              accent={sim.pointingErrorDeg <= 6 ? 'text-[var(--ml-accent-text)]' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard label="FSPL + Blockage" value={`${(sim.fsplDb + sim.excessAttenuationDb).toFixed(1)} dB`} />
            <MetricCard
              label="Effective RF SNR"
              value={`${sim.effectiveSnrDb.toFixed(1)} dB`}
              accent="text-[var(--ml-accent-text)]"
            />
            <MetricCard
              label="Demod Output SNR"
              value={`${sim.outputSnrDb.toFixed(1)} dB`}
              accent={sim.outputSnrDb >= 15 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard
              label="Distortion EVM"
              value={`${sim.distortionPct.toFixed(1)}%`}
              accent={sim.distortionPct < 20 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard
              label="Coherence BW"
              value={`${sim.coherenceBandwidthMhz.toFixed(1)} MHz`}
            />
            <MetricCard
              label="Shannon Capacity"
              value={`${sim.channelCapacityMbps.toFixed(0)} Mbps`}
              accent="text-[var(--ml-text-primary)]"
            />
          </div>
          <p className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-surface-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
            <span className="font-mono font-semibold text-[var(--ml-accent-text)]">Shannon Upper Bound: {sim.shannonBoundBpsHz.toFixed(2)} bps/Hz</span>{' '}
            · Single-stream coherent ULA beamforming model (captures 10·log10(N) array gain, continuous-wave FM/AM propagation, and LTI multipath channel equalization).
          </p>
        </section>

        <SimulationPlaybackBar
          dynamicLabel="Beam Scan"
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
          totalSteps={beamCount}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Beam scan angle position"
          progressPct={
            beamCount > 1 ? (playback.cursorIndex / (beamCount - 1)) * 100 : 0
          }
          stageLabel={`${params.antennaCount}T Phased Array Steered ${params.steeringAngleDeg}° → Multipath Channel → ${params.channelEqualizerEnabled ? 'Equalized' : 'Raw'} ${params.modulation.toUpperCase()} Rx`}
          readoutText={
            beamPoint && freqPoint
              ? `Scan θ = ${scanDeg.toFixed(0)}° (Gain ${beamPoint.gainDb.toFixed(1)} dB) · Freq bin k=${freqPoint.binIdx} (|H| = ${freqPoint.channelGainDb.toFixed(1)} dB)`
              : 'Static beam pattern & multipath frequency response'
          }
        />

        <MultiTraceSvgPlot
          title="ULA Phased-Array Angular Beam Pattern (dB)"
          subtitle={`Steering at ${params.steeringAngleDeg}° · User at ${params.userAngleDeg}° (Half-wavelength λ/2 array factor)`}
          series={[
            {
              label: 'Normalized Array Gain (dB)',
              color: palette.tracePrimary,
              values: sim.arrayFactorPattern.map((p) => p.gainDb),
            },
          ]}
          minY={-35}
          maxY={2}
          xLeftLabel="-90°"
          xMidLabel="0° Boresight"
          xRightLabel="+90°"
          activeIndex={activeBeamIdx}
          ariaLabel="Phased-array MIMO ULA antenna beam pattern"
        />

        <div className="grid gap-5 md:grid-cols-12 lg:grid-cols-1 xl:grid-cols-12">
          <div className="min-w-0 md:col-span-7 lg:col-span-1 xl:col-span-7">
            <MultiTraceSvgPlot
              title="Multipath Frequency-Selective Channel |H(f)| (dB)"
              subtitle={`Coherence BW ≈ ${sim.coherenceBandwidthMhz.toFixed(1)} MHz vs. ${params.bandwidthMhz} MHz channel span`}
              series={[
                {
                  label: 'Channel Transfer Gain |H(f)|',
                  color: palette.traceDemod,
                  values: sim.channelFrequencyResponse.map((s) => s.channelGainDb),
                },
              ]}
              minY={-25}
              maxY={6}
              xLeftLabel="Band Edge −"
              xMidLabel="Center fc"
              xRightLabel="Band Edge +"
              activeIndex={activeFreqIdx}
              ariaLabel="Multipath channel frequency response"
            />
          </div>

          <div className="min-w-0 md:col-span-5 lg:col-span-1 xl:col-span-5">
            <IqScatterSvgPlot
              title={`${params.modulation.toUpperCase()} Complex Envelope I/Q`}
              subtitle={
                params.channelEqualizerEnabled
                  ? 'Cyan: LTI equalized envelope · Gray: raw multipath distorted'
                  : 'Equalizer OFF: multipath echoes distort complex envelope'
              }
              points={sim.rxPhasorTrajectory}
              secondaryPoints={
                params.channelEqualizerEnabled ? sim.rawUnequalizedTrajectory : undefined
              }
              activePointIndex={activeConstIdx}
              ariaLabel="Analog complex envelope I/Q trajectory"
            />
          </div>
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
