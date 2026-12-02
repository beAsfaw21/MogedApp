import { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
  OscilloscopePlot,
  TRACE_CATALOG,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import {
  createDefaultSimulationConfig,
  runSimulation,
} from '../../simulation-engine/engine';
import type {
  DemodulationScheme,
  ModulationScheme,
  SimulationConfig,
  WaveformType,
} from '../../types/simulation';

type LabPresetId =
  | 'am-linear'
  | 'am-overmod'
  | 'dsb-phase-err'
  | 'wbfm'
  | 'gibbs-square'
  | 'low-snr';

export function InteractiveLabView() {
  const [config, setConfig] = useState<SimulationConfig>(() =>
    createDefaultSimulationConfig()
  );
  const [visibleTraces, setVisibleTraces] = useState<TraceKey[]>([
    'transmitted',
    'envelope',
    'demodulated',
  ]);
  const [activePreset, setActivePreset] = useState<LabPresetId>('am-linear');

  const result = useMemo(() => runSimulation(config), [config]);

  const applyPreset = (id: LabPresetId) => {
    setActivePreset(id);
    const next = createDefaultSimulationConfig();
    if (id === 'am-linear') {
      next.txRx.modulation = 'am';
      next.txRx.amModulationIndex = 0.75;
      next.txRx.demodulation = 'envelope';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 22;
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
    } else if (id === 'am-overmod') {
      next.txRx.modulation = 'am';
      next.txRx.amModulationIndex = 1.45;
      next.txRx.demodulation = 'envelope';
      next.channel.awgnEnabled = false;
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
    } else if (id === 'dsb-phase-err') {
      next.txRx.modulation = 'dsb-sc';
      next.txRx.demodulation = 'coherent';
      next.txRx.localOscPhaseErrorDeg = 65;
      next.channel.awgnEnabled = false;
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
    } else if (id === 'wbfm') {
      next.txRx.modulation = 'fm';
      next.txRx.fmBeta = 3.5;
      next.txRx.demodulation = 'quadrature-fm';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 20;
      setVisibleTraces(['transmitted', 'message', 'demodulated']);
    } else if (id === 'gibbs-square') {
      next.source.waveform = 'square';
      next.source.frequencyHz = 32;
      next.source.harmonicsCount = 7;
      next.txRx.modulation = 'baseband';
      next.txRx.demodulation = 'none';
      next.channel.awgnEnabled = false;
      setVisibleTraces(['message', 'fourierApprox']);
    } else if (id === 'low-snr') {
      next.txRx.modulation = 'fm';
      next.txRx.fmBeta = 2.5;
      next.txRx.demodulation = 'quadrature-fm';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 6;
      setVisibleTraces(['received', 'message', 'demodulated']);
    }
    setConfig(next);
  };

  const toggleTrace = (key: TraceKey) => {
    setVisibleTraces((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const updateSource = (patch: Partial<SimulationConfig['source']>) => {
    setConfig((prev) => ({ ...prev, source: { ...prev.source, ...patch } }));
  };

  const updateTxRx = (patch: Partial<SimulationConfig['txRx']>) => {
    setConfig((prev) => ({ ...prev, txRx: { ...prev.txRx, ...patch } }));
  };

  const updateChannel = (patch: Partial<SimulationConfig['channel']>) => {
    setConfig((prev) => ({ ...prev, channel: { ...prev.channel, ...patch } }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Quick Experiment Presets */}
      <div className="border-b border-slate-800 pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Interactive Signal Engineering Laboratory
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Configure Source, Transmitter/Receiver, and Channel parameters to verify time, spectral, and I/Q behavior in real time.
            </p>
          </div>

          <button
            type="button"
            onClick={() => applyPreset('am-linear')}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer lg:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-900 p-1 w-fit max-w-full overflow-x-auto">
          {[
            { id: 'am-linear', label: 'AM Linear' },
            { id: 'am-overmod', label: 'AM Over-Mod' },
            { id: 'dsb-phase-err', label: 'LO Phase Error' },
            { id: 'wbfm', label: 'Wideband FM' },
            { id: 'gibbs-square', label: 'Fourier Gibbs' },
            { id: 'low-snr', label: 'Low-SNR AWGN' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id as LabPresetId)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePreset === p.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Zone Workbench */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Control Column: Sections 1, 2, 3 */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Section 1: Input / Source */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <h2 className="font-display text-sm font-semibold text-cyan-300">
              1. Input / Source
            </h2>
            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label htmlFor="lab-waveform" className="block font-medium text-slate-300">
                  Signal Type
                </label>
                <select
                  id="lab-waveform"
                  value={config.source.waveform}
                  onChange={(e) => updateSource({ waveform: e.target.value as WaveformType })}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-slate-100"
                >
                  <option value="sine">Sinusoidal</option>
                  <option value="square">Square Wave</option>
                  <option value="triangle">Triangle Wave</option>
                  <option value="pulse">Rectangular Pulse</option>
                </select>
              </div>

              <SliderControl
                id="lab-amp"
                label="Message Amplitude"
                value={config.source.amplitude}
                min={0.2}
                max={2.0}
                step={0.1}
                unit="V"
                onChange={(v) => updateSource({ amplitude: v })}
              />

              <SliderControl
                id="lab-freq"
                label="Message Frequency (fm)"
                value={config.source.frequencyHz}
                min={16}
                max={120}
                step={4}
                unit="Hz"
                onChange={(v) => updateSource({ frequencyHz: v })}
              />

              <SliderControl
                id="lab-phase"
                label="Initial Phase"
                value={config.source.phaseDeg}
                min={0}
                max={180}
                step={15}
                unit="deg"
                onChange={(v) => updateSource({ phaseDeg: v })}
              />

              {config.source.waveform === 'pulse' && (
                <SliderControl
                  id="lab-duty"
                  label="Pulse Duty Cycle"
                  value={config.source.dutyCycle}
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  unit=""
                  onChange={(v) => updateSource({ dutyCycle: v })}
                />
              )}

              <SliderControl
                id="lab-dc"
                label="DC Offset"
                value={config.source.dcOffset}
                min={-1.0}
                max={1.0}
                step={0.1}
                unit="V"
                onChange={(v) => updateSource({ dcOffset: v })}
              />

              <SliderControl
                id="lab-harmonics"
                label="Fourier Harmonics (N)"
                value={config.source.harmonicsCount}
                min={1}
                max={35}
                step={1}
                unit="terms"
                onChange={(v) => updateSource({ harmonicsCount: v })}
              />
            </div>
          </section>

          {/* Section 2: Transmitter & Receiver */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <h2 className="font-display text-sm font-semibold text-cyan-300">
              2. Transmitter &amp; Receiver
            </h2>
            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="lab-mod" className="block font-medium text-slate-300">
                    Modulation Scheme
                  </label>
                  <select
                    id="lab-mod"
                    value={config.txRx.modulation}
                    onChange={(e) => {
                      const mod = e.target.value as ModulationScheme;
                      const autoDemod: DemodulationScheme =
                        mod === 'baseband'
                          ? 'none'
                          : mod === 'am'
                          ? 'envelope'
                          : mod === 'dsb-sc'
                          ? 'coherent'
                          : 'quadrature-fm';
                      updateTxRx({ modulation: mod, demodulation: autoDemod });
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b16] px-2.5 py-2 text-slate-100"
                  >
                    <option value="baseband">Baseband</option>
                    <option value="am">Conventional AM</option>
                    <option value="dsb-sc">DSB-SC</option>
                    <option value="fm">FM (Angle)</option>
                    <option value="pm">PM (Phase)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="lab-demod" className="block font-medium text-slate-300">
                    Demodulator
                  </label>
                  <select
                    id="lab-demod"
                    value={config.txRx.demodulation}
                    onChange={(e) =>
                      updateTxRx({ demodulation: e.target.value as DemodulationScheme })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070b16] px-2.5 py-2 text-slate-100"
                  >
                    <option value="none">Direct / LPF</option>
                    <option value="envelope">Envelope Detector</option>
                    <option value="coherent">Coherent LO</option>
                    <option value="quadrature-fm">Quadrature FM</option>
                  </select>
                </div>
              </div>

              {config.txRx.modulation !== 'baseband' && (
                <>
                  <SliderControl
                    id="lab-fc"
                    label="Carrier Frequency (fc)"
                    value={config.txRx.carrierFrequencyHz}
                    min={256}
                    max={1280}
                    step={32}
                    unit="Hz"
                    onChange={(v) => updateTxRx({ carrierFrequencyHz: v })}
                  />

                  <SliderControl
                    id="lab-ac"
                    label="Carrier Amplitude (Ac)"
                    value={config.txRx.carrierAmplitude}
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    unit="V"
                    onChange={(v) => updateTxRx({ carrierAmplitude: v })}
                  />
                </>
              )}

              {config.txRx.modulation === 'am' && (
                <SliderControl
                  id="lab-mu"
                  label="AM Modulation Index (μ)"
                  value={config.txRx.amModulationIndex}
                  min={0.1}
                  max={1.8}
                  step={0.05}
                  unit=""
                  onChange={(v) => updateTxRx({ amModulationIndex: v })}
                />
              )}

              {config.txRx.modulation === 'fm' && (
                <SliderControl
                  id="lab-beta"
                  label="FM Modulation Index (β)"
                  value={config.txRx.fmBeta}
                  min={0.2}
                  max={6.0}
                  step={0.1}
                  unit=""
                  onChange={(v) => updateTxRx({ fmBeta: v })}
                />
              )}

              {config.txRx.modulation === 'pm' && (
                <SliderControl
                  id="lab-pm"
                  label="PM Phase Deviation (kp·Am)"
                  value={config.txRx.pmDeviationRad}
                  min={0.2}
                  max={4.0}
                  step={0.1}
                  unit="rad"
                  onChange={(v) => updateTxRx({ pmDeviationRad: v })}
                />
              )}

              {config.txRx.demodulation === 'coherent' && (
                <SliderControl
                  id="lab-lo-err"
                  label="LO Phase Sync Error"
                  value={config.txRx.localOscPhaseErrorDeg}
                  min={0}
                  max={90}
                  step={5}
                  unit="deg"
                  onChange={(v) => updateTxRx({ localOscPhaseErrorDeg: v })}
                />
              )}
            </div>
          </section>

          {/* Section 3: Channel */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <h2 className="font-display text-sm font-semibold text-cyan-300">
              3. Channel Impairments
            </h2>
            <div className="mt-4 space-y-4 text-xs">
              <SliderControl
                id="lab-atten"
                label="Path Attenuation"
                value={config.channel.attenuationDb}
                min={0}
                max={18}
                step={1}
                unit="dB"
                onChange={(v) => updateChannel({ attenuationDb: v })}
              />

              <div className="flex items-center justify-between pt-1">
                <label htmlFor="lab-awgn-toggle" className="font-medium text-slate-200">
                  Enable AWGN Noise
                </label>
                <input
                  id="lab-awgn-toggle"
                  type="checkbox"
                  checked={config.channel.awgnEnabled}
                  onChange={(e) => updateChannel({ awgnEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </div>

              {config.channel.awgnEnabled && (
                <SliderControl
                  id="lab-snr"
                  label="Target Channel SNR"
                  value={config.channel.snrDb}
                  min={-2}
                  max={32}
                  step={1}
                  unit="dB"
                  onChange={(v) => updateChannel({ snrDb: v })}
                />
              )}

              <div className="flex items-center justify-between pt-1">
                <label htmlFor="lab-lpf-toggle" className="font-medium text-slate-200">
                  Channel Bandlimit Filter
                </label>
                <input
                  id="lab-lpf-toggle"
                  type="checkbox"
                  checked={config.channel.lowPassFilterEnabled}
                  onChange={(e) => updateChannel({ lowPassFilterEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </div>

              {config.channel.lowPassFilterEnabled && (
                <SliderControl
                  id="lab-cutoff"
                  label="Filter Cutoff Frequency"
                  value={config.channel.cutoffFrequencyHz}
                  min={200}
                  max={3000}
                  step={100}
                  unit="Hz"
                  onChange={(v) => updateChannel({ cutoffFrequencyHz: v })}
                />
              )}

              <div className="flex items-center justify-between pt-1">
                <label htmlFor="lab-multipath-toggle" className="font-medium text-slate-200">
                  Multipath Echo
                </label>
                <input
                  id="lab-multipath-toggle"
                  type="checkbox"
                  checked={config.channel.multipathEnabled}
                  onChange={(e) => updateChannel({ multipathEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-500 cursor-pointer"
                />
              </div>

              {config.channel.multipathEnabled && (
                <SliderControl
                  id="lab-multipath-gain"
                  label="Echo Reflection Gain"
                  value={config.channel.multipathGain}
                  min={0.1}
                  max={0.8}
                  step={0.05}
                  unit=""
                  onChange={(v) => updateChannel({ multipathGain: v })}
                />
              )}
            </div>
          </section>
        </aside>

        {/* Section 4: Displays & Measurements */}
        <main className="space-y-6 lg:col-span-8">
          {/* Status Warnings (Explicit Text + Icon, Non-Hue-Only) */}
          {(result.measurements.isOverModulated || result.measurements.nyquistWarning) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              {result.measurements.isOverModulated && (
                <span>
                  Over-Modulation Detected (μ = {config.txRx.amModulationIndex.toFixed(2)} &gt; 1.0): Envelope reversal introduces diode detector distortion.
                </span>
              )}
              {result.measurements.nyquistWarning && (
                <span>
                  Aliasing Caution: Carrier sidebands approach Nyquist frequency ({config.sampleRateHz / 2} Hz).
                </span>
              )}
            </div>
          )}

          {/* Time-Domain Oscilloscope */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Time-Domain Oscilloscope
                </h2>
                <p className="text-xs text-slate-400">
                  Hover across waveform for calibrated voltage &amp; millisecond probe
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {TRACE_CATALOG.map((t) => {
                  const active = visibleTraces.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => toggleTrace(t.key)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-slate-600 bg-slate-800 text-white'
                          : 'border-slate-800 bg-[#070b16] text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: t.color }}
                        aria-hidden="true"
                      />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <OscilloscopePlot
              samples={result.samples}
              visibleTraces={visibleTraces}
              heightClass="h-72"
            />
          </section>

          {/* Frequency Domain + I/Q Diagrams */}
          <div className="grid gap-6 md:grid-cols-12">
            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 md:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">
                  Frequency Spectrum (FFT)
                </h2>
                <span className="font-mono text-xs text-cyan-400">
                  Carson BW: {result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                </span>
              </div>
              <SpectrumPlot
                spectrum={result.spectrum}
                carrierFreqHz={config.txRx.carrierFrequencyHz}
                carsonBandwidthHz={result.measurements.carsonBandwidthHz}
                heightClass="h-60"
              />
            </section>

            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 md:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">
                  I/Q Complex Envelope
                </h2>
                <span className="font-mono text-xs text-violet-300">z̃(t) = I + jQ</span>
              </div>
              <IQPhasorPlot trajectory={result.iqTrajectory} heightClass="h-60" />
            </section>
          </div>

          {/* Numerical Measurements Grid */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <h2 className="font-display text-base font-semibold text-white">
              Calibrated Signal &amp; Link Measurements
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <MetricBox label="Message Power" value={result.measurements.messagePowerW.toFixed(3)} unit="W" />
              <MetricBox label="Tx Signal Power" value={result.measurements.txPowerW.toFixed(3)} unit="W" />
              <MetricBox
                label="Noise Power"
                value={result.measurements.noisePowerW.toExponential(2)}
                unit="W"
              />
              <MetricBox
                label="Pre-Detection SNR"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.preDetectionSnrDb.toFixed(2)
                    : '∞ (Noiseless)'
                }
                unit={config.channel.awgnEnabled ? 'dB' : ''}
                accent="text-cyan-300"
              />
              <MetricBox
                label="Post-Detection SNR"
                value={result.measurements.postDetectionSnrDb.toFixed(2)}
                unit="dB"
                accent="text-emerald-400"
              />
              <MetricBox
                label="Carson Bandwidth"
                value={result.measurements.carsonBandwidthHz.toFixed(0)}
                unit="Hz"
              />
              <MetricBox
                label="Peak Tx Voltage"
                value={result.measurements.peakTxAmplitudeV.toFixed(3)}
                unit="V"
              />
              <MetricBox
                label="AM Efficiency (η)"
                value={result.measurements.modulationEfficiencyPct.toFixed(1)}
                unit="%"
              />
            </div>

            {config.txRx.modulation === 'fm' && (
              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="mb-2 text-xs font-medium text-slate-300">
                  FM Bessel Sideband Magnitudes |Ac·Jn(β)|
                </div>
                <div className="grid grid-cols-7 gap-2 text-center font-mono text-xs">
                  {result.besselSidebands.map((b) => (
                    <div
                      key={b.order}
                      className="rounded-md border border-slate-800 bg-[#070b16] p-2"
                    >
                      <div className="text-[10px] text-slate-400">J{b.order}(β)</div>
                      <div className="mt-1 font-semibold text-cyan-300 tabular-nums">
                        {b.amplitude.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: SliderControlProps) {
  const formatted = Number.isInteger(step) ? value.toFixed(0) : value.toFixed(2);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label htmlFor={id} className="font-medium text-slate-300">
          {label}
        </label>
        <span className="font-mono font-semibold text-cyan-300 tabular-nums">
          {formatted} {unit}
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

function MetricBox({
  label,
  value,
  unit,
  accent = 'text-white',
}: {
  label: string;
  value: string;
  unit: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-base font-semibold tabular-nums ${accent}`}>
        {value}
        {unit && <span className="ml-1 text-[11px] font-normal text-slate-400">{unit}</span>}
      </div>
    </div>
  );
}
