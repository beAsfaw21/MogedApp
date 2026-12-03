import { useMemo } from 'react';
import { AlertTriangle, Radio } from 'lucide-react';
import { runBroadcastRadioSimulation } from '../../../simulation-engine/experiments/broadcastRadioEngine';
import type { BroadcastExperimentParams } from '../../../types/experiments';
import { ParameterSlider } from '../../ui/ParameterSlider';
import { IQPhasorPlot } from '../../visualizations/IQPhasorPlot';
import { OscilloscopePlot, type TraceKey } from '../../visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../visualizations/SpectrumPlot';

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
  const sim = useMemo(() => runBroadcastRadioSimulation(params), [params]);
  const res = sim.activeResult;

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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Controls */}
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <h2 className="moged-card-title text-cyan-300">
            AM / FM Broadcast Transmitter
          </h2>

          {/* Mode Toggle */}
          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Broadcast Radio Band</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('am')}
                className={`min-h-[42px] rounded-lg border px-3 py-2 text-[15px] font-semibold cursor-pointer ${
                  params.mode === 'am'
                    ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                }`}
              >
                AM (Medium Wave)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('fm')}
                className={`min-h-[42px] rounded-lg border px-3 py-2 text-[15px] font-semibold cursor-pointer ${
                  params.mode === 'fm'
                    ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                }`}
              >
                FM (VHF Radio)
              </button>
            </div>
          </div>

          {params.mode === 'am' ? (
            <>
              <ParameterSlider
                label="AM Station Carrier"
                value={params.amStationKhz}
                displayValue={`${params.amStationKhz} kHz`}
                min={540}
                max={1700}
                step={10}
                unit="kHz"
                defaultValue={1010}
                description="Dial frequency of the AM broadcast station in the medium-wave band."
                higherEffect="Tunes to higher-frequency channels on the AM dial."
                lowerEffect="Tunes to lower-frequency channels near 540 kHz."
                onChange={(v) => onChange({ ...params, amStationKhz: v })}
              />
              <ParameterSlider
                label="AM Modulation Index (μ)"
                value={params.amModulationIndex}
                displayValue={params.amModulationIndex.toFixed(2)}
                min={0.2}
                max={1.4}
                step={0.05}
                unit="ratio"
                defaultValue={0.8}
                description="Controls how deeply audio changes carrier amplitude. Keep μ ≤ 1.0 for clean sound."
                higherEffect="Puts more power into useful audio sidebands, but μ > 1.0 flips the wave and causes harsh distortion."
                lowerEffect="Prevents distortion, though more power stays wasted in the carrier wave."
                onChange={(v) => onChange({ ...params, amModulationIndex: v })}
              />
            </>
          ) : (
            <>
              <ParameterSlider
                label="FM Station Dial"
                value={params.fmStationMhz}
                displayValue={`${params.fmStationMhz.toFixed(1)} MHz`}
                min={88.1}
                max={107.9}
                step={0.2}
                unit="MHz"
                defaultValue={98.5}
                description="VHF channel frequency for the commercial FM radio station."
                onChange={(v) => onChange({ ...params, fmStationMhz: Number(v.toFixed(1)) })}
              />
              <ParameterSlider
                label="Peak Frequency Deviation (Δf)"
                value={params.fmDeviationKhz}
                displayValue={`${params.fmDeviationKhz} kHz`}
                min={15}
                max={75}
                step={5}
                unit="kHz"
                defaultValue={75}
                description="Maximum frequency swing away from the center dial frequency."
                higherEffect="Expands bandwidth via Carson's rule and boosts audio quality against noise."
                lowerEffect="Saves spectrum space, making the signal act closer to narrowband FM."
                onChange={(v) => onChange({ ...params, fmDeviationKhz: v })}
              />
            </>
          )}

          <ParameterSlider
            label="Channel Signal-to-Noise Ratio (SNR)"
            value={params.snrDb}
            displayValue={`${params.snrDb} dB`}
            min={4}
            max={32}
            step={1}
            unit="dB"
            defaultValue={22}
            description="Ratio of received radio signal power to background static noise."
            higherEffect="Gives clearer audio and lower background hiss."
            lowerEffect="Increases static; below ~10 dB FM hits sudden click-noise threshold."
            onChange={(v) => onChange({ ...params, snrDb: v })}
          />

          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
            <div>
              <label htmlFor="bcast-mp" className="moged-control font-medium text-slate-200 cursor-pointer">
                City Building Echoes (Multipath)
              </label>
              <p className="mt-1 moged-support text-slate-400">
                Adds delayed reflections off buildings so you can compare how well AM vs. FM handles echoes.
              </p>
            </div>
            <input
              id="bcast-mp"
              type="checkbox"
              checked={params.multipathEnabled}
              onChange={(e) => onChange({ ...params, multipathEnabled: e.target.checked })}
              className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <ParameterSlider
                label="Audio Test Tone (DSP Scaled)"
                value={params.messageFreqHz}
                displayValue={`${params.messageFreqHz} Hz`}
                min={24}
                max={96}
                step={4}
                unit="Hz"
                defaultValue={40}
                description="Pitch of the baseband audio test tone."
                onChange={(v) => onChange({ ...params, messageFreqHz: v })}
              />
              {params.mode === 'am' && (
                <ParameterSlider
                  label="AM Channel Spacing"
                  value={params.channelBandwidthKhz}
                  displayValue={`${params.channelBandwidthKhz} kHz`}
                  min={8}
                  max={15}
                  step={1}
                  unit="kHz"
                  defaultValue={10}
                  description="Allocated RF width for each medium-wave AM channel."
                  onChange={(v) => onChange({ ...params, channelBandwidthKhz: v })}
                />
              )}
            </div>
          )}
        </section>

        {/* Direct Equal-SNR Counterpart Comparison Card */}
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="moged-card-title text-white">
              Compare with {sim.comparisonCounterpart.mode.toUpperCase()}
            </h3>
            <Radio className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="moged-support text-slate-400">
            At the exact same {params.snrDb} dB channel noise level:
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
              <div className="moged-support text-slate-400">
                {sim.comparisonCounterpart.mode.toUpperCase()} Output SNR
              </div>
              <div className="mt-1 font-mono text-base font-bold text-cyan-300">
                {sim.comparisonCounterpart.postDetectionSnrDb.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
              <div className="moged-support text-slate-400">
                {sim.comparisonCounterpart.mode.toUpperCase()} Channel Width
              </div>
              <div className="mt-1 font-mono text-base font-bold text-slate-200">
                {sim.comparisonCounterpart.occupiedBandwidthKhz.toFixed(0)} kHz
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleModeSwitch(sim.comparisonCounterpart.mode)}
            className="min-h-[42px] w-full rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-[15px] font-semibold text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 cursor-pointer transition-colors"
          >
            Switch to {sim.comparisonCounterpart.mode.toUpperCase()} Broadcast
          </button>
        </section>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-5">
        {res.measurements.isOverModulated && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="moged-body">
              <strong>Over-Modulation Warning (μ = {params.amModulationIndex.toFixed(2)} &gt; 1.0):</strong> The wave envelope dips past zero and flips upside down, distorting the recovered audio (SINAD quality: {res.measurements.outputSinadDb.toFixed(1)} dB).
            </span>
          </div>
        )}

        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="moged-card-title text-white">
              Station Link Quality &amp; Power Budget
            </h2>
            <span className="font-mono moged-support text-cyan-300">{sim.stationLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard label="RF Channel SNR (Pre-Det)" value={`${res.measurements.preDetectionSnrDb.toFixed(1)} dB`} />
            <MetricCard
              label="Recovered Audio SNR"
              value={`${res.measurements.postDetectionSnrDb.toFixed(1)} dB`}
              accent="text-emerald-300"
            />
            <MetricCard
              label="Audio Quality (SINAD)"
              value={`${res.measurements.outputSinadDb.toFixed(1)} dB`}
              accent={res.measurements.outputSinadDb >= 14 ? 'text-cyan-300' : 'text-amber-300'}
            />
            <MetricCard label="Channel Bandwidth" value={`${sim.occupiedBandwidthKhz.toFixed(0)} kHz`} />
            <MetricCard
              label="Power Efficiency (η)"
              value={`${res.measurements.modulationEfficiencyPct.toFixed(1)}%`}
              accent="text-cyan-300"
            />
            <MetricCard
              label={params.mode === 'am' ? 'Carrier Power' : 'FM Index (β)'}
              value={
                params.mode === 'am'
                  ? `${res.measurements.carrierPowerW.toFixed(2)} W`
                  : sim.fmBetaMapped.toFixed(2)
              }
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="moged-card-title text-white">
              Transmitted Radio Wave &amp; Recovered Audio
            </h3>
            <span className="moged-support text-slate-300">
              {params.mode === 'am'
                ? 'Cyan: Modulated wave · Violet: Envelope · Amber: Recovered audio'
                : 'Green: Original audio · Cyan: Constant-height FM wave · Amber: Recovered audio'}
            </span>
          </div>
          <OscilloscopePlot
            samples={res.samples}
            visibleTraces={visibleTraces}
            windowCycles={320}
            heightClass="h-64"
            observationNote={
              params.mode === 'am'
                ? 'Watch the dashed violet envelope match the audio wave smoothly—unless μ goes above 1.0.'
                : 'Notice the cyan FM wave keeps the same peak height everywhere while squeezing and stretching horizontally.'
            }
          />
        </section>

        <div className="grid gap-5 md:grid-cols-12">
          <section className="min-w-0 md:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-2.5">
            <h3 className="moged-card-title text-white">
              Radio Spectrum (Carrier &amp; Sidebands)
            </h3>
            <SpectrumPlot
              spectrum={res.spectrum}
              carrierFreqHz={params.mode === 'am' ? 640 : 704}
              carsonBandwidthHz={res.measurements.carsonBandwidthHz}
              bandwidthStartHz={res.measurements.bandwidthStartHz}
              bandwidthEndHz={res.measurements.bandwidthEndHz}
              maxDisplayFreqHz={1600}
              heightClass="h-56"
              observationNote="AM has one carrier peak and two sidebands; FM creates a wider family of sidebands."
            />
          </section>

          <section className="min-w-0 md:col-span-5 rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-2.5">
            <h3 className="moged-card-title text-white">
              I/Q Signal Map
            </h3>
            <IQPhasorPlot trajectory={res.iqTrajectory} heightClass="h-56" />
          </section>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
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
      <div className="moged-support text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-lg font-bold tabular-nums whitespace-nowrap ${accent}`}>{value}</div>
    </div>
  );
}
