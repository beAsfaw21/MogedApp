import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { useSimulationPlayback } from '../../../hooks/useSimulationPlayback';
import { runSatelliteLinkSimulation } from '../../../simulation-engine/experiments/satelliteLinkEngine';
import type {
  SatelliteBand,
  SatelliteExperimentParams,
  SatelliteModulation,
} from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';
import { SimulationPlaybackBar } from '../SimulationPlaybackBar';

interface SatelliteExperimentPanelProps {
  params: SatelliteExperimentParams;
  onChange: (next: SatelliteExperimentParams) => void;
  isAdvancedMode: boolean;
}

const MODULATION_OPTIONS: Array<{
  id: SatelliteModulation;
  label: string;
  rationale: string;
}> = [
  {
    id: 'fm',
    label: 'Wideband FM',
    rationale: 'Constant envelope for saturated TWTAs + wideband SNR processing gain.',
  },
  {
    id: 'pm',
    label: 'Phase Modulation (PM)',
    rationale: 'Standard deep-space residual-carrier / phase telemetry modulation.',
  },
  {
    id: 'bpsk',
    label: 'BPSK (Digital)',
    rationale: 'Maximum digital noise immunity at very low link Eb/N0.',
  },
  {
    id: 'qpsk',
    label: 'QPSK (Digital)',
    rationale: 'Doubles spectral efficiency vs. BPSK while maintaining constant envelope.',
  },
];

export function SatelliteExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: SatelliteExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runSatelliteLinkSimulation(params), [params]);

  const previewCount = sim.waveformPreview.length;
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, previewCount),
    stepsPerSecond: 26,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeIdx = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const activePt =
    activeIdx !== null && previewCount > 0
      ? sim.waveformPreview[Math.min(previewCount - 1, activeIdx)]
      : undefined;
  const activeConstIdx =
    activeIdx !== null && sim.iqConstellation.length > 0 && previewCount > 0
      ? Math.round((activeIdx / Math.max(1, previewCount - 1)) * (sim.iqConstellation.length - 1))
      : null;

  const handleBandSwitch = (band: SatelliteBand) => {
    onChange({
      ...params,
      band,
      carrierFreqGHz: band === 's-band' ? 2.25 : 26.5,
    });
  };

  const selectedModInfo = MODULATION_OPTIONS.find((m) => m.id === params.modulation);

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
            <span className="truncate">Adjust Link ({params.band.toUpperCase()} · {params.modulation.toUpperCase()})</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block ml-card rounded-2xl border p-4 sm:p-5 space-y-4 text-[15px]`}>
          <h2 className="ml-h3 text-[var(--ml-accent-text)]">
            Satellite Link Configuration
          </h2>

          {/* Band Selector */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Frequency Band</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 's-band', label: 'S-Band (2.25 GHz)' },
                  { id: 'ka-band', label: 'Ka-Band (26.5 GHz)' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleBandSwitch(b.id)}
                  data-active={params.band === b.id}
                  className="ml-chip w-full !min-h-[42px] text-xs sm:text-sm"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Modulation Selector */}
          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Modulation Mode</div>
            <div className="grid grid-cols-2 gap-2">
              {MODULATION_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  data-active={params.modulation === m.id}
                  className="ml-chip w-full !min-h-[42px] !justify-start text-left text-xs sm:text-sm"
                >
                  {m.label}
                </button>
              ))}
            </div>
            {selectedModInfo && (
              <p className="ml-panel rounded-xl border p-3 text-[13px] leading-relaxed text-[var(--ml-text-body)]">
                {selectedModInfo.rationale}
              </p>
            )}
          </div>

          {/* Slant Range */}
          <SliderRow
            id="sat-range"
            label="Slant Range (Orbit Distance)"
            value={params.slantRangeKm}
            min={500}
            max={36000}
            step={250}
            unit="km"
            onChange={(v) => onChange({ ...params, slantRangeKm: v })}
          />

          {/* Tx Power */}
          <SliderRow
            id="sat-txpower"
            label="Spacecraft Tx Power"
            value={params.txPowerDbw}
            min={0}
            max={32}
            step={1}
            unit="dBW"
            onChange={(v) => onChange({ ...params, txPowerDbw: v })}
          />

          {/* Rx Dish Gain */}
          <SliderRow
            id="sat-rxgain"
            label="Ground Dish Gain (Rx)"
            value={params.rxAntennaGainDbi}
            min={16}
            max={58}
            step={1}
            unit="dBi"
            onChange={(v) => onChange({ ...params, rxAntennaGainDbi: v })}
          />

          {(params.modulation === 'fm' || params.modulation === 'pm') && (
            <SliderRow
              id="sat-beta"
              label="Angle Modulation Index (β)"
              value={params.fmBeta}
              min={0.6}
              max={5.0}
              step={0.2}
              unit=""
              onChange={(v) => onChange({ ...params, fmBeta: v })}
            />
          )}

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[var(--ml-border)] pt-3">
              <SliderRow
                id="sat-rate"
                label="Telemetry Bit Rate (Rb)"
                value={params.dataRateKbps ?? 64}
                min={8}
                max={2048}
                step={8}
                unit="kbps"
                onChange={(v) => onChange({ ...params, dataRateKbps: v })}
              />
              <SliderRow
                id="sat-vel"
                label="Line-of-Sight Radial Velocity"
                value={params.radialVelocityKms ?? 3.2}
                min={-8}
                max={8}
                step={0.2}
                unit="km/s"
                onChange={(v) => onChange({ ...params, radialVelocityKms: v })}
              />
              <SliderRow
                id="sat-fc"
                label="Exact Carrier Frequency"
                value={params.carrierFreqGHz}
                min={params.band === 's-band' ? 2.0 : 26.0}
                max={params.band === 's-band' ? 2.5 : 32.0}
                step={0.05}
                unit="GHz"
                onChange={(v) => onChange({ ...params, carrierFreqGHz: v })}
              />
              <SliderRow
                id="sat-tnoise"
                label="Cryogenic Rx Noise Temp (Tsys)"
                value={params.noiseTempK}
                min={20}
                max={290}
                step={5}
                unit="K"
                onChange={(v) => onChange({ ...params, noiseTempK: v })}
              />
              <SliderRow
                id="sat-bw"
                label="Channel Bandwidth"
                value={params.channelBandwidthKhz}
                min={20}
                max={500}
                step={10}
                unit="kHz"
                onChange={(v) => onChange({ ...params, channelBandwidthKhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      {/* Right Displays & Link Budget Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        {/* Link Budget Summary Grid */}
        <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ml-h3">
              Spacecraft-to-Ground Link Budget &amp; Quality
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
              {params.band.toUpperCase()} · {params.carrierFreqGHz.toFixed(2)} GHz · {params.modulation.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <MetricCard label="Free-Space Path Loss" value={`${sim.fsplDb.toFixed(1)} dB`} accent="text-amber-700 dark:text-amber-300" />
            <MetricCard label="EIRP" value={`${sim.eirpDbw.toFixed(1)} dBW`} />
            <MetricCard label="Rx Power" value={`${sim.receivedPowerDbw.toFixed(1)} dBW`} />
            <MetricCard label="C / N0" value={`${sim.cn0DbHz.toFixed(1)} dB-Hz`} />
            <MetricCard label={`Eb / N0 (${sim.dataRateKbps}k)`} value={`${sim.ebNoDb.toFixed(1)} dB`} accent="text-[var(--ml-accent-text)]" />
            <MetricCard label="Pre-Det SNR" value={`${sim.preDetectionSnrDb.toFixed(1)} dB`} />
            <MetricCard
              label={sim.digitalBer !== null ? 'Uncoded BER' : 'Post-Det SNR'}
              value={
                sim.digitalBer !== null
                  ? sim.digitalBer.toExponential(2)
                  : `${sim.postDetectionSnrDb.toFixed(1)} dB`
              }
              accent="text-emerald-700 dark:text-emerald-300"
            />
            <MetricCard
              label="Link Margin"
              value={`${sim.linkMarginDb >= 0 ? '+' : ''}${sim.linkMarginDb.toFixed(1)} dB`}
              accent={sim.linkMarginDb >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl border border-[var(--ml-border)] bg-[var(--ml-surface-soft)] px-3.5 py-2.5 font-mono text-xs text-[var(--ml-text-secondary)]">
            <span>N0 = {sim.noiseSpectralDensityDbwHz.toFixed(1)} dBW/Hz</span>
            <span>One-Way Delay = {sim.propagationDelayMs.toFixed(1)} ms</span>
            <span>Doppler Shift = {sim.dopplerShiftKhz >= 0 ? '+' : ''}{sim.dopplerShiftKhz.toFixed(1)} kHz</span>
          </div>
        </section>

        <SimulationPlaybackBar
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(2)}
          onStepForward={() => playback.stepForward(2)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={previewCount}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Telemetry frame sample position"
          progressPct={
            previewCount > 1 ? (playback.cursorIndex / (previewCount - 1)) * 100 : 0
          }
          stageLabel={`Spacecraft Tx (${params.modulation.toUpperCase()}) → ${sim.fsplDb.toFixed(1)} dB Free-Space Path Loss → Cryo Ground Rx`}
          readoutText={
            activePt
              ? `t = ${(activeIdx! / Math.max(1, previewCount - 1) * 31).toFixed(1)} ms · Tx = ${activePt.tx.toFixed(2)} · Rx = ${activePt.rx.toFixed(2)} · Out = ${activePt.recovered.toFixed(2)}`
              : 'Static full telemetry frame — switch to Dynamic Flow to track signal through space loss'
          }
        />

        {/* Waveforms */}
        <MultiTraceSvgPlot
          title="Transmitted vs. Noisy Received & Recovered Telemetry Signal"
          subtitle="Scaled DSP passband waveform driven directly by the computed Pre-Detection SNR"
          series={[
            { label: 'Rx r(t) + Thermal Noise', color: palette.mode === 'light' ? '#64748b' : '#94a3b8', values: sim.waveformPreview.map((p) => p.rx) },
            { label: 'Tx s(t)', color: palette.tracePrimary, values: sim.waveformPreview.map((p) => p.tx) },
            { label: 'Recovered Output', color: palette.traceMessage, values: sim.waveformPreview.map((p) => p.recovered) },
          ]}
          xLeftLabel="0 ms"
          xRightLabel="31 ms"
          activeIndex={activeIdx}
          ariaLabel="Satellite telemetry waveforms"
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="RF Carrier & Sideband Spectrum (dB)"
              subtitle={`Occupied Channel BW ~ ${sim.occupiedBandwidthKhz.toFixed(0)} kHz · C/N0 = ${sim.cn0DbHz.toFixed(1)} dB-Hz`}
              series={[
                { label: 'Tx Spectrum', color: palette.tracePrimary, values: sim.spectrumPreview.map((b) => b.txDb) },
                { label: 'Rx + Noise', color: palette.traceDemod, values: sim.spectrumPreview.map((b) => b.rxDb) },
              ]}
              minY={-65}
              maxY={5}
              xLeftLabel="0 Hz"
              xMidLabel="640 Hz (fc)"
              xRightLabel="1600 Hz"
              ariaLabel="Satellite RF spectrum"
            />
          </div>

          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Complex Baseband I/Q"
              subtitle={
                params.modulation === 'fm' || params.modulation === 'pm'
                  ? 'Constant-envelope circle protects saturated TWTA'
                  : 'Coherent antipodal/quadrature constellation points'
              }
              points={sim.iqConstellation}
              activePointIndex={activeConstIdx}
              ariaLabel="Satellite I/Q plot"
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
