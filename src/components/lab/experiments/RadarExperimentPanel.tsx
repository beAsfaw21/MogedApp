import { useMemo } from 'react';
import { runRadarPulseDopplerSimulation } from '../../../simulation-engine/experiments/radarPulseDopplerEngine';
import type { RadarExperimentParams } from '../../../types/experiments';
import { MultiTraceSvgPlot } from '../ExperimentCharts';
import { ParameterSlider } from '../../ui/ParameterSlider';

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
  const sim = useMemo(() => runRadarPulseDopplerSimulation(params), [params]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div>
            <h2 className="moged-card-title text-cyan-300">
              Radar Waveform &amp; Target Controls
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Adjust target distance, speed, and pulse settings to see how radar measures range and motion.
            </p>
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-3">
            <div>
              <label htmlFor="radar-comp-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                Chirp Pulse Compression (LFM)
              </label>
              <p className="mt-1 moged-support text-slate-400">
                Sweeps the frequency during each Linear Frequency Modulation (LFM) pulse so a matched filter can sharpen distance resolution.
              </p>
            </div>
            <input
              id="radar-comp-toggle"
              type="checkbox"
              checked={params.pulseCompressionEnabled}
              onChange={(e) =>
                onChange({ ...params, pulseCompressionEnabled: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-cyan-400 cursor-pointer"
            />
          </div>

          <ParameterSlider
            label="Target Distance (R)"
            value={params.targetRangeKm}
            displayValue={`${params.targetRangeKm.toFixed(1)} km`}
            unit="km"
            min={3}
            max={40}
            step={0.5}
            defaultValue={18}
            description="How far away the target is from the radar antenna."
            higherEffect="The reflected echo arrives later, moving the peak to the right."
            lowerEffect="The reflected echo returns sooner, moving the peak closer to 0 km."
            onChange={(v) => onChange({ ...params, targetRangeKm: v })}
          />

          <ParameterSlider
            label="Target Radial Speed (v)"
            value={params.targetVelocityMps}
            displayValue={`${params.targetVelocityMps} m/s`}
            unit="m/s"
            min={-300}
            max={300}
            step={10}
            defaultValue={120}
            description="Speed toward (negative) or away from (positive) the radar."
            higherEffect="Creates a larger Doppler frequency shift between pulses."
            lowerEffect="Produces a smaller or opposite-sign Doppler shift."
            onChange={(v) => onChange({ ...params, targetVelocityMps: v })}
          />

          <ParameterSlider
            label="Echo Signal-to-Noise Ratio (SNR)"
            value={params.snrDb}
            displayValue={`${params.snrDb} dB`}
            unit="dB"
            min={-12}
            max={24}
            step={1}
            defaultValue={4}
            description="Strength of the returning echo compared to background noise before filtering."
            higherEffect="Cleaner raw echo and easier target detection."
            lowerEffect="The raw echo hides inside noise, showing why pulse compression helps."
            onChange={(v) => onChange({ ...params, snrDb: v })}
          />

          {params.pulseCompressionEnabled && (
            <ParameterSlider
              label="Chirp Frequency Sweep Width (B)"
              value={params.chirpBandwidthMhz}
              displayValue={`${params.chirpBandwidthMhz} MHz`}
              unit="MHz"
              min={2}
              max={50}
              step={2}
              defaultValue={20}
              description="Total frequency range covered during one swept LFM pulse."
              higherEffect="Gives sharper range resolution and stronger compression gain."
              lowerEffect="Makes the compressed range peak wider and less precise."
              onChange={(v) => onChange({ ...params, chirpBandwidthMhz: v })}
            />
          )}

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <ParameterSlider
                label="Pulse Duration (τ)"
                value={params.pulseWidthUs}
                displayValue={`${params.pulseWidthUs} μs`}
                unit="μs"
                min={2}
                max={24}
                step={1}
                defaultValue={10}
                description="How long each transmitted radar pulse stays turned on."
                higherEffect="Sends more energy per pulse, improving SNR after matched filtering."
                lowerEffect="Reduces pulse energy and shortens the transmitted chirp."
                onChange={(v) => onChange({ ...params, pulseWidthUs: v })}
              />
              <ParameterSlider
                label="Pulse Repetition Frequency (PRF)"
                value={params.prfKhz}
                displayValue={`${params.prfKhz.toFixed(1)} kHz`}
                unit="kHz"
                min={2}
                max={15}
                step={0.5}
                defaultValue={5}
                description="How many radar pulses are sent every second."
                higherEffect="Tracks faster targets without aliasing, but shrinks maximum unambiguous range."
                lowerEffect="Extends unambiguous range, but lowers the maximum measurable speed."
                onChange={(v) => onChange({ ...params, prfKhz: v })}
              />
              <ParameterSlider
                label="Radio Carrier Frequency (fc)"
                value={params.carrierFreqGhz}
                displayValue={`${params.carrierFreqGhz.toFixed(1)} GHz`}
                unit="GHz"
                min={1.2}
                max={10.0}
                step={0.2}
                defaultValue={3.0}
                description="Center frequency of the transmitted radar signal."
                higherEffect="Produces a larger Doppler frequency shift for the same target speed."
                lowerEffect="Produces a smaller Doppler shift for the same speed."
                onChange={(v) => onChange({ ...params, carrierFreqGhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      <div className="min-w-0 lg:col-span-8 space-y-5">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="moged-subsection-title text-white">
                Range Resolution, Pulse Compression &amp; Doppler Results
              </h2>
              <p className="mt-0.5 moged-support text-slate-400">
                Measured distance, spatial sharpness, and speed from the simulated radar return.
              </p>
            </div>
            <span className="font-mono text-[14px] text-cyan-300">
              Time-Bandwidth BT = {sim.timeBandwidthProduct.toFixed(0)} · Gain +{sim.compressionGainDb.toFixed(1)} dB
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RadarMetric label="Detected Range" value={`${sim.estimatedRangeKm.toFixed(1)} km`} accent="text-cyan-300" />
            <RadarMetric label="Range Resolution" value={`${sim.effectiveRangeResM.toFixed(1)} m`} accent="text-emerald-300" />
            <RadarMetric label="Uncompressed Res." value={`${sim.uncompressedRangeResM.toFixed(0)} m`} />
            <RadarMetric label="Doppler Shift (fd)" value={`${(sim.dopplerShiftHz / 1000).toFixed(2)} kHz`} accent="text-amber-300" />
            <RadarMetric label="Max Clear Range" value={`${sim.unambiguousRangeKm.toFixed(1)} km`} />
            <RadarMetric label="Peak-to-Sidelobe" value={`${sim.peakToSidelobeDb.toFixed(1)} dB`} />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="Matched-Filter Range Profile vs. Raw Noisy Echo"
          subtitle="Pulse compression gathers spread-out chirp energy into a sharp spike at the target distance"
          series={[
            { label: 'Raw Echo Envelope |r(t)|', color: '#64748b', values: sim.rangeProfile.map((p) => p.echoEnv) },
            { label: 'Matched Filter Output |y(R)|', color: '#22d3ee', values: sim.rangeProfile.map((p) => p.compressedMag) },
          ]}
          minY={0}
          maxY={1.15}
          xLeftLabel="0 km"
          xMidLabel="25 km"
          xRightLabel="50 km"
          ariaLabel="Radar matched filter range profile"
          observationNote="Turn chirp compression off or lower SNR to -6 dB, then compare how well the cyan matched-filter peak stands out from the gray raw echo."
        />

        <div className="grid gap-5 md:grid-cols-2">
          <MultiTraceSvgPlot
            title={params.pulseCompressionEnabled ? 'Transmitted LFM Chirp Signal (I / Q)' : 'Unmodulated Rectangular Pulse'}
            subtitle={`Pulse duration τ = ${params.pulseWidthUs} μs`}
            series={[
              { label: 'In-Phase I(t)', color: '#22d3ee', values: sim.chirpWaveform.map((p) => p.txRe) },
              { label: 'Quadrature Q(t)', color: '#a78bfa', values: sim.chirpWaveform.map((p) => p.txIm) },
            ]}
            yUnit="V"
            xLeftLabel="0 μs"
            xRightLabel={`${params.pulseWidthUs} μs`}
            ariaLabel="Radar chirp waveform"
            observationNote="With LFM enabled, the waves pack closer together over time as frequency sweeps upward."
          />

          <MultiTraceSvgPlot
            title="Pulse-Doppler Velocity Spectrum"
            subtitle={`Estimated Target Speed: ${sim.estimatedVelocityMps.toFixed(0)} m/s`}
            series={[
              { label: 'Doppler Power (dB)', color: '#34d399', values: sim.dopplerSpectrum.map((p) => p.magDb) },
            ]}
            yUnit="dB"
            minY={-45}
            maxY={2}
            xLeftLabel="Moving Toward (-v)"
            xMidLabel="0 m/s (Still)"
            xRightLabel="Moving Away (+v)"
            ariaLabel="Radar Doppler spectrum"
            observationNote="Slide target radial speed from negative to positive and watch the green peak shift across 0 m/s."
          />
        </div>
      </div>
    </div>
  );
}

function RadarMetric({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
      <div className="text-[14px] text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-lg font-bold tabular-nums whitespace-nowrap ${accent}`}>{value}</div>
    </div>
  );
}
