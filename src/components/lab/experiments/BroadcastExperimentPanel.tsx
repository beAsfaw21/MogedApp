import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Radio, Sliders } from 'lucide-react';
import { runBroadcastRadioSimulation } from '../../../simulation-engine/experiments/broadcastRadioEngine';
import type { BroadcastExperimentParams } from '../../../types/experiments';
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
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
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
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
      {/* Left Controls */}
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 shadow-2xs dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 dark:shadow-none lg:hidden cursor-pointer"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span className="truncate">Adjust Controls ({params.mode.toUpperCase()} · SNR {params.snrDb} dB)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div className={`${mobileControlsOpen ? 'block' : 'hidden'} space-y-4 lg:block`}>
          <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-[15px] shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300">
              AM / FM Broadcast Transmitter
            </h2>

          {/* Mode Toggle */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">Broadcast Standard</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleModeSwitch('am')}
                className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer ${
                  params.mode === 'am'
                    ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                AM Broadcast (MW)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('fm')}
                className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold cursor-pointer ${
                  params.mode === 'fm'
                    ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                }`}
              >
                FM Broadcast (VHF)
              </button>
            </div>
          </div>

          {params.mode === 'am' ? (
            <>
              <SliderRow
                id="bcast-am-freq"
                label="AM Station Carrier"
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

          <div className="flex items-start justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-3.5">
            <div>
              <label htmlFor="bcast-mp" className="font-medium text-slate-800 dark:text-slate-200">
                Urban Multipath Echoes
              </label>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                Adds delayed ground/building reflection to test envelope vs. FM immunity.
              </p>
            </div>
            <input
              id="bcast-mp"
              type="checkbox"
              checked={params.multipathEnabled}
              onChange={(e) => onChange({ ...params, multipathEnabled: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3">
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
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-sm shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Side-by-Side {sim.comparisonCounterpart.mode.toUpperCase()} Comparison
            </h3>
            <Radio className="h-4 w-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          </div>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">
            At the exact same {params.snrDb} dB channel SNR:
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#070b16]">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {sim.comparisonCounterpart.mode.toUpperCase()} Post-Det SNR
              </div>
              <div className="mt-1 font-mono text-base font-bold text-cyan-700 dark:text-cyan-300">
                {sim.comparisonCounterpart.postDetectionSnrDb.toFixed(1)} dB
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#070b16]">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {sim.comparisonCounterpart.mode.toUpperCase()} Channel BW
              </div>
              <div className="mt-1 font-mono text-base font-bold text-slate-800 dark:text-slate-200">
                {sim.comparisonCounterpart.occupiedBandwidthKhz.toFixed(0)} kHz
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleModeSwitch(sim.comparisonCounterpart.mode)}
            className="min-h-[42px] w-full rounded-lg border border-cyan-600/40 bg-cyan-50 py-2 text-sm font-semibold text-cyan-800 hover:bg-cyan-700 hover:text-white dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500 dark:hover:text-slate-950 cursor-pointer"
          >
            Switch to {sim.comparisonCounterpart.mode.toUpperCase()} Broadcast
          </button>
          </section>
        </div>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        {res.measurements.isOverModulated && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              AM Over-Modulation (μ = {params.amModulationIndex.toFixed(2)} &gt; 1.0): Carrier envelope inverts phase, causing severe diode envelope distortion (SINAD {res.measurements.outputSinadDb.toFixed(1)} dB).
            </span>
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              Station Link Performance &amp; Power Budget
            </h2>
            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">{sim.stationLabel}</span>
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
              accent={res.measurements.outputSinadDb >= 14 ? 'text-cyan-700 dark:text-cyan-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard label="Occupied BW" value={`${sim.occupiedBandwidthKhz.toFixed(0)} kHz`} />
            <MetricCard
              label="Power Eff. η"
              value={`${res.measurements.modulationEfficiencyPct.toFixed(1)}%`}
              accent="text-cyan-700 dark:text-cyan-300"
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
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 space-y-3 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Modulated RF, Envelope &amp; Demodulated Audio Oscilloscope
            </h3>
            <span className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400">
              {params.mode === 'am'
                ? 'Cyan: Modulated s(t) · Violet: Detected Envelope · Green: Recovered Audio'
                : 'Blue: Message m(t) · Cyan: Constant-Envelope FM · Green: Demodulated Audio'}
            </span>
          </div>
          <OscilloscopePlot
            samples={res.samples}
            visibleTraces={visibleTraces}
            windowCycles={320}
            heightClass="h-52 sm:h-80"
          />
        </section>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-12">
          <section className="min-w-0 md:col-span-7 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 space-y-2.5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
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

          <section className="min-w-0 md:col-span-5 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 space-y-2.5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Complex Envelope I/Q Phasor
            </h3>
            <IQPhasorPlot trajectory={res.iqTrajectory} heightClass="h-48 sm:h-72" />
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
      <div className="flex justify-between text-[15px]">
        <label htmlFor={id} className="font-medium text-slate-800 dark:text-slate-200">
          {label}
        </label>
        <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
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
