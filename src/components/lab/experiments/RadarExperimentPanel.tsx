import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { useSimulationPlayback } from '../../../hooks/useSimulationPlayback';
import { runRadarPulseDopplerSimulation } from '../../../simulation-engine/experiments/radarPulseDopplerEngine';
import type { RadarExperimentParams } from '../../../types/experiments';
import { MultiTraceSvgPlot } from '../ExperimentCharts';
import { SimulationPlaybackBar } from '../SimulationPlaybackBar';

interface RadarExperimentPanelProps {
  params: RadarExperimentParams;
  onChange: (next: RadarExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function RadarExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: RadarExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runRadarPulseDopplerSimulation(params), [params]);

  const rangeCount = sim.rangeProfile.length;
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, rangeCount),
    stepsPerSecond: 26,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeRangeIdx = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const activeRangeSample =
    activeRangeIdx !== null && rangeCount > 0
      ? sim.rangeProfile[Math.min(rangeCount - 1, activeRangeIdx)]
      : undefined;
  const activeChirpIdx =
    activeRangeIdx !== null && sim.chirpWaveform.length > 0 && rangeCount > 0
      ? Math.round((activeRangeIdx / Math.max(1, rangeCount - 1)) * (sim.chirpWaveform.length - 1))
      : null;
  const scannedRangeKm =
    activeRangeIdx !== null && rangeCount > 1
      ? (activeRangeIdx / (rangeCount - 1)) * 50
      : 0;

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
            <span className="truncate">Adjust Radar (R={params.targetRangeKm}km · v={params.targetVelocityMps}m/s)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block ml-card rounded-2xl border p-4 sm:p-5 space-y-4 text-[15px]`}>
          <h2 className="ml-h3 text-[var(--ml-accent-text)]">
            Radar Waveform &amp; Target Controls
          </h2>

          <div className="ml-panel flex items-center justify-between rounded-xl border px-3.5 py-3">
            <label htmlFor="radar-comp-toggle" className="text-[15px] font-medium text-[var(--ml-text-secondary)] cursor-pointer">
              LFM Chirp Pulse Compression
            </label>
            <input
              id="radar-comp-toggle"
              type="checkbox"
              checked={params.pulseCompressionEnabled}
              onChange={(e) =>
                onChange({ ...params, pulseCompressionEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
            />
          </div>

          <RadarSlider
            id="radar-range"
            label="Target Range (R)"
            value={params.targetRangeKm}
            min={3}
            max={45}
            step={0.5}
            unit="km"
            onChange={(v) => onChange({ ...params, targetRangeKm: v })}
          />

          <RadarSlider
            id="radar-velocity"
            label="Target Radial Velocity (v)"
            value={params.targetVelocityMps}
            min={-300}
            max={300}
            step={10}
            unit="m/s"
            onChange={(v) => onChange({ ...params, targetVelocityMps: v })}
          />

          <RadarSlider
            id="radar-snr"
            label="Echo Pre-Filter SNR"
            value={params.snrDb}
            min={-12}
            max={24}
            step={1}
            unit="dB"
            onChange={(v) => onChange({ ...params, snrDb: v })}
          />

          {params.pulseCompressionEnabled && (
            <RadarSlider
              id="radar-bw"
              label="LFM Chirp Bandwidth (B)"
              value={params.chirpBandwidthMhz}
              min={2}
              max={50}
              step={2}
              unit="MHz"
              onChange={(v) => onChange({ ...params, chirpBandwidthMhz: v })}
            />
          )}

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[var(--ml-border)] pt-3">
              <div className="space-y-2">
                <div className="font-medium text-[var(--ml-text-secondary)]">Phased-Array Elements (N)</div>
                <div className="grid grid-cols-3 gap-2">
                  {([8, 16, 32] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChange({ ...params, arrayElementCount: n })}
                      data-active={(params.arrayElementCount ?? 16) === n}
                      className="ml-chip w-full !min-h-[40px] font-mono text-xs sm:text-sm"
                    >
                      {n} Elem
                    </button>
                  ))}
                </div>
              </div>

              <RadarSlider
                id="radar-steer"
                label="Electronic Beam Steering (θ0)"
                value={params.steeringAngleDeg ?? 15}
                min={-60}
                max={60}
                step={2}
                unit="°"
                onChange={(v) => onChange({ ...params, steeringAngleDeg: v })}
              />

              <RadarSlider
                id="radar-spacing"
                label="Element Spacing (d / λ)"
                value={params.elementSpacingLambda ?? 0.5}
                min={0.4}
                max={1.2}
                step={0.05}
                unit="λ"
                onChange={(v) => onChange({ ...params, elementSpacingLambda: v })}
              />

              <div className="ml-panel flex items-center justify-between rounded-xl border px-3.5 py-3">
                <label htmlFor="radar-clutter-toggle" className="text-sm font-medium text-[var(--ml-text-secondary)] cursor-pointer">
                  Stationary Ground Clutter (0 m/s)
                </label>
                <input
                  id="radar-clutter-toggle"
                  type="checkbox"
                  checked={params.clutterEnabled ?? true}
                  onChange={(e) =>
                    onChange({ ...params, clutterEnabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
                />
              </div>

              <RadarSlider
                id="radar-tau"
                label="Pulse Width (τ)"
                value={params.pulseWidthUs}
                min={2}
                max={24}
                step={1}
                unit="μs"
                onChange={(v) => onChange({ ...params, pulseWidthUs: v })}
              />
              <RadarSlider
                id="radar-prf"
                label="Pulse Repetition Freq (PRF)"
                value={params.prfKhz}
                min={2}
                max={15}
                step={0.5}
                unit="kHz"
                onChange={(v) => onChange({ ...params, prfKhz: v })}
              />
              <RadarSlider
                id="radar-fc"
                label="RF Carrier Frequency"
                value={params.carrierFreqGhz}
                min={1.2}
                max={10.0}
                step={0.2}
                unit="GHz"
                onChange={(v) => onChange({ ...params, carrierFreqGhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        {(sim.hasGratingLobe || sim.isRangeAmbiguous || sim.isVelocityAmbiguous) && (
          <div className="space-y-2">
            {sim.hasGratingLobe && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>
                  Spatial Grating Lobe Alert: Element spacing {(params.elementSpacingLambda ?? 0.5).toFixed(2)}λ steered to {params.steeringAngleDeg ?? 15}° creates an aliased mainbeam replica near {sim.gratingLobeAngleDeg}°. Reduce spacing to ≤ 0.50λ.
                </span>
              </div>
            )}
            {(sim.isRangeAmbiguous || sim.isVelocityAmbiguous) && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>
                  PRF Range–Doppler Dilemma:
                  {sim.isRangeAmbiguous
                    ? ` Target (${params.targetRangeKm} km) > R_unamb (${sim.unambiguousRangeKm.toFixed(1)} km), folding echo to ${sim.apparentRangeKm.toFixed(1)} km.`
                    : ''}
                  {sim.isVelocityAmbiguous
                    ? ` |v| (${Math.abs(params.targetVelocityMps)} m/s) > v_unamb (±${sim.unambiguousVelocityMps.toFixed(1)} m/s), causing Doppler aliasing.`
                    : ''}
                </span>
              </div>
            )}
          </div>
        )}

        <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ml-h3">
              Phased-Array, Pulse Compression &amp; Doppler Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
              BT = {sim.timeBandwidthProduct.toFixed(0)} · Gain +{sim.compressionGainDb.toFixed(1)} dB
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <RadarMetric label="Detected Range" value={`${sim.estimatedRangeKm.toFixed(1)} km`} accent="text-[var(--ml-accent-text)]" />
            <RadarMetric label="Range Resolution" value={`${sim.effectiveRangeResM.toFixed(1)} m`} accent="text-emerald-700 dark:text-emerald-300" />
            <RadarMetric label="Uncomp. Res." value={`${sim.uncompressedRangeResM.toFixed(0)} m`} />
            <RadarMetric label="Doppler Shift (fd)" value={`${(sim.dopplerShiftHz / 1000).toFixed(2)} kHz`} accent="text-amber-700 dark:text-amber-300" />
            <RadarMetric label="Max Unambig. R" value={`${sim.unambiguousRangeKm.toFixed(1)} km`} />
            <RadarMetric label="Max Unambig. ±v" value={`±${sim.unambiguousVelocityMps.toFixed(1)} m/s`} />
            <RadarMetric label="Array HPBW" value={`${sim.beamwidthDeg.toFixed(1)}°`} />
            <RadarMetric label="Peak/Sidelobe" value={`${sim.peakToSidelobeDb.toFixed(1)} dB`} />
          </div>
        </section>

        <SimulationPlaybackBar
          dynamicLabel="Range Sweep"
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
          totalSteps={rangeCount}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Range gate sweep position"
          progressPct={
            rangeCount > 1 ? (playback.cursorIndex / (rangeCount - 1)) * 100 : 0
          }
          stageLabel={
            params.pulseCompressionEnabled
              ? `LFM Chirp Tx → Target Echo Delay (R = ${sim.estimatedRangeKm.toFixed(1)} km) → Matched Filter Compression`
              : `Rectangular Pulse Tx → Raw Target Echo (Uncompressed)`
          }
          readoutText={
            activeRangeSample
              ? `Gate R = ${scannedRangeKm.toFixed(1)} km · Raw |r| = ${activeRangeSample.echoEnv.toFixed(2)} · Compressed |y| = ${activeRangeSample.compressedMag.toFixed(2)}`
              : 'Static matched-filter range profile'
          }
        />

        {/* Matched Filter Range Profile */}
        <MultiTraceSvgPlot
          title="Matched-Filter Range Profile vs. Raw Noisy Echo Envelope"
          subtitle="Pulse compression concentrates dispersed chirp energy into a sharp spike at the true target range"
          series={[
            { label: 'Raw Echo Envelope |r(t)|', color: palette.mode === 'light' ? '#64748b' : '#94a3b8', values: sim.rangeProfile.map((p) => p.echoEnv) },
            { label: 'Matched Filter Output |y(R)|', color: palette.tracePrimary, values: sim.rangeProfile.map((p) => p.compressedMag) },
          ]}
          minY={0}
          maxY={1.15}
          xLeftLabel="0 km"
          xMidLabel="25 km"
          xRightLabel="50 km"
          activeIndex={activeRangeIdx}
          ariaLabel="Radar matched filter range profile"
        />

        <div className="grid gap-5 md:grid-cols-2">
          <MultiTraceSvgPlot
            title={params.pulseCompressionEnabled ? 'Transmitted LFM Chirp Waveform (I/Q)' : 'Unmodulated Rectangular Pulse'}
            subtitle={`Pulse Width τ = ${params.pulseWidthUs} μs`}
            series={[
              { label: 'Tx Real I(t)', color: palette.tracePrimary, values: sim.chirpWaveform.map((p) => p.txRe) },
              { label: 'Tx Quad Q(t)', color: palette.traceEnvelope, values: sim.chirpWaveform.map((p) => p.txIm) },
            ]}
            xLeftLabel="0 μs"
            xRightLabel={`${params.pulseWidthUs} μs`}
            activeIndex={activeChirpIdx}
            ariaLabel="Radar chirp waveform"
          />

          <MultiTraceSvgPlot
            title="Coherent Pulse-Doppler Velocity Spectrum (dB)"
            subtitle={`Moving Peak: ${sim.estimatedVelocityMps.toFixed(0)} m/s${sim.clutterEnabled ? ' · 0 m/s Stationary Clutter Active' : ' · Clutter Off'}`}
            series={[
              { label: 'Doppler Magnitude (dB)', color: palette.traceMessage, values: sim.dopplerSpectrum.map((p) => p.magDb) },
            ]}
            minY={-45}
            maxY={2}
            xLeftLabel="Inbound (-v)"
            xMidLabel="0 m/s (Clutter)"
            xRightLabel="Outbound (+v)"
            ariaLabel="Radar Doppler spectrum"
          />
        </div>

        <MultiTraceSvgPlot
          title="Phased-Array ULA Electronic Beam Pattern (dB)"
          subtitle={`${params.arrayElementCount ?? 16}-element ULA · d/λ = ${(params.elementSpacingLambda ?? 0.5).toFixed(2)} · Steered to ${params.steeringAngleDeg ?? 15}° (HPBW ${sim.beamwidthDeg.toFixed(1)}°)`}
          series={[
            { label: 'Array Factor Gain (dB)', color: palette.tracePrimary, values: sim.beamPattern.map((p) => p.gainDb) },
          ]}
          minY={-40}
          maxY={2}
          xLeftLabel="-90°"
          xMidLabel="0° Boresight"
          xRightLabel="+90°"
          ariaLabel="Radar phased array beam pattern"
        />
      </div>
    </div>
  );
}

function RadarSlider({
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
          {Number.isInteger(step) ? value : value.toFixed(1)} {unit}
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

function RadarMetric({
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
