import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { runRadarPulseDopplerSimulation } from '../../../simulation-engine/experiments/radarPulseDopplerEngine';
import type { RadarExperimentParams } from '../../../types/experiments';
import { MultiTraceSvgPlot } from '../ExperimentCharts';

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

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 shadow-2xs dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 dark:shadow-none lg:hidden cursor-pointer"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span className="truncate">Adjust Radar (R={params.targetRangeKm}km · v={params.targetVelocityMps}m/s)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-[15px] shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none`}>
          <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            Radar Waveform &amp; Target Controls
          </h2>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-800 dark:bg-[#070b16]">
            <label htmlFor="radar-comp-toggle" className="text-[15px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
              LFM Chirp Pulse Compression
            </label>
            <input
              id="radar-comp-toggle"
              type="checkbox"
              checked={params.pulseCompressionEnabled}
              onChange={(e) =>
                onChange({ ...params, pulseCompressionEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
            />
          </div>

          <RadarSlider
            id="radar-range"
            label="Target Range (R)"
            value={params.targetRangeKm}
            min={3}
            max={40}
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
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3">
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
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              Range Resolution, Pulse Compression &amp; Doppler Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">
              BT = {sim.timeBandwidthProduct.toFixed(0)} · Gain +{sim.compressionGainDb.toFixed(1)} dB
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RadarMetric label="Detected Range" value={`${sim.estimatedRangeKm.toFixed(1)} km`} accent="text-cyan-700 dark:text-cyan-300" />
            <RadarMetric label="Range Resolution" value={`${sim.effectiveRangeResM.toFixed(1)} m`} accent="text-emerald-700 dark:text-emerald-300" />
            <RadarMetric label="Uncomp. Res." value={`${sim.uncompressedRangeResM.toFixed(0)} m`} />
            <RadarMetric label="Doppler Shift (fd)" value={`${(sim.dopplerShiftHz / 1000).toFixed(2)} kHz`} accent="text-amber-700 dark:text-amber-300" />
            <RadarMetric label="Max Unambig. R" value={`${sim.unambiguousRangeKm.toFixed(1)} km`} />
            <RadarMetric label="Peak/Sidelobe" value={`${sim.peakToSidelobeDb.toFixed(1)} dB`} />
          </div>
        </section>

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
            ariaLabel="Radar chirp waveform"
          />

          <MultiTraceSvgPlot
            title="Coherent Pulse-Doppler Velocity Spectrum (dB)"
            subtitle={`Estimated Velocity: ${sim.estimatedVelocityMps.toFixed(0)} m/s`}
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
      <div className="flex justify-between text-[15px]">
        <label htmlFor={id} className="font-medium text-slate-800 dark:text-slate-200">
          {label}
        </label>
        <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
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
  accent = 'text-slate-900 dark:text-white',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:p-3.5 dark:border-slate-800 dark:bg-[#070b16]">
      <div className="truncate text-xs sm:text-[13px] font-medium text-slate-600 dark:text-slate-400">{label}</div>
      <div className={`mt-1 truncate font-mono text-base sm:text-xl font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
