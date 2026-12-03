import { useMemo } from 'react';
import { runSdrPlatformSimulation } from '../../../simulation-engine/experiments/sdrPlatformEngine';
import type { SdrExperimentParams } from '../../../types/experiments';
import { ParameterSlider } from '../../ui/ParameterSlider';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';

interface SdrExperimentPanelProps {
  params: SdrExperimentParams;
  onChange: (next: SdrExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function SdrExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: SdrExperimentPanelProps) {
  const sim = useMemo(() => runSdrPlatformSimulation(params), [params]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Controls */}
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <h2 className="moged-card-title text-cyan-300">
            Software-Defined Radio (SDR) Controls
          </h2>

          {/* Modulation Mode */}
          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Incoming Radio Signal Type</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'ssb-usb', label: 'SSB-USB' },
                  { id: 'am', label: 'AM' },
                  { id: 'dsb-sc', label: 'DSB-SC' },
                  { id: 'fm', label: 'FM' },
                  { id: 'qpsk', label: 'QPSK' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] font-medium cursor-pointer ${
                    params.modulation === m.id
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* ADC Resolution */}
          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">
              ADC Bit Depth (Analog-to-Digital Converter)
            </div>
            <p className="moged-support text-slate-400">
              More bits give finer voltage steps and lower digital quantization noise.
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {([4, 6, 8, 12, 16] as const).map((bits) => (
                <button
                  key={bits}
                  type="button"
                  onClick={() => onChange({ ...params, adcBits: bits })}
                  className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] font-semibold cursor-pointer ${
                    params.adcBits === bits
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {bits}b
                </button>
              ))}
            </div>
          </div>

          <ParameterSlider
            label="Local Oscillator Tuning Frequency"
            value={params.tuningFreqMhz}
            displayValue={`${params.tuningFreqMhz} MHz`}
            min={70}
            max={6000}
            step={5}
            unit="MHz"
            defaultValue={915}
            description="Center frequency the SDR hardware tunes to receive."
            onChange={(v) => onChange({ ...params, tuningFreqMhz: v })}
          />

          <ParameterSlider
            label="Digital Low-Pass Filter Cutoff (fc / fs)"
            value={params.lpfCutoffRatio}
            displayValue={params.lpfCutoffRatio.toFixed(2)}
            min={0.1}
            max={0.45}
            step={0.02}
            unit="ratio"
            defaultValue={0.22}
            description="Sets how wide the digital FIR filter opens relative to the sample rate."
            higherEffect="Lets wider signals pass through, but admits more out-of-band noise."
            lowerEffect="Blocks nearby interference and quantization noise more tightly."
            onChange={(v) => onChange({ ...params, lpfCutoffRatio: v })}
          />

          <ParameterSlider
            label="I/Q Gain Imbalance"
            value={params.iqGainImbalancePct}
            displayValue={`${params.iqGainImbalancePct}%`}
            min={0}
            max={25}
            step={1}
            unit="%"
            defaultValue={0}
            description="Amplitude mismatch between the In-Phase (I) and Quadrature (Q) hardware paths."
            higherEffect="Creates a stronger unwanted mirror image peak at negative frequencies and lowers Image Rejection."
            lowerEffect="Balances both channels; 0% gives clean single-sided spectrum separation."
            onChange={(v) => onChange({ ...params, iqGainImbalancePct: v })}
          />

          <ParameterSlider
            label="I/Q Phase Error"
            value={params.iqPhaseImbalanceDeg}
            displayValue={`${params.iqPhaseImbalanceDeg}°`}
            min={0}
            max={25}
            step={1}
            unit="deg"
            defaultValue={0}
            description="Angle error away from an exact 90° separation between I and Q channels."
            higherEffect="Tilts the I/Q circle into an oval and leaks unwanted mirror spurs into the spectrum."
            lowerEffect="Keeps I and Q orthogonal (90° apart) for clean image rejection."
            onChange={(v) => onChange({ ...params, iqPhaseImbalanceDeg: v })}
          />

          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
            <div>
              <label htmlFor="sdr-hilb" className="moged-control font-medium text-slate-200 cursor-pointer">
                Hilbert Analytic Conversion
              </label>
              <p className="mt-1 moged-support text-slate-400">
                Pairs the signal with its 90° Hilbert shift z(t) = r(t) + j·H&#123;r(t)&#125; to cancel negative-frequency images.
              </p>
            </div>
            <input
              id="sdr-hilb"
              type="checkbox"
              checked={params.hilbertEnabled}
              onChange={(e) => onChange({ ...params, hilbertEnabled: e.target.checked })}
              className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <div className="space-y-2">
                <div className="moged-control font-medium text-slate-200">DSP Sample Rate (fs)</div>
                <div className="grid grid-cols-3 gap-2">
                  {([4096, 8192, 16384] as const).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => onChange({ ...params, sampleRateKsps: fs })}
                      className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] cursor-pointer ${
                        params.sampleRateKsps === fs
                          ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                          : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {(fs / 1024).toFixed(0)}k sps
                    </button>
                  ))}
                </div>
              </div>

              <ParameterSlider
                label="RF Front-End SNR"
                value={params.snrDb}
                displayValue={`${params.snrDb} dB`}
                min={6}
                max={34}
                step={1}
                unit="dB"
                defaultValue={24}
                description="Signal-to-noise ratio arriving at the SDR antenna input."
                onChange={(v) => onChange({ ...params, snrDb: v })}
              />
            </div>
          )}
        </section>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-5">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="moged-card-title text-white">
              ADC Quantization, I/Q Balance &amp; Demodulator Quality
            </h2>
            <span className="font-mono moged-support text-cyan-300">
              LO {params.tuningFreqMhz} MHz · {params.adcBits}-bit ADC · {params.modulation.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <MetricCard label="Ideal ADC SQNR" value={`${sim.theoreticalSqnrDb.toFixed(1)} dB`} />
            <MetricCard
              label="Measured SQNR"
              value={`${sim.measuredSqnrDb.toFixed(1)} dB`}
              accent="text-cyan-300"
            />
            <MetricCard
              label="Image Rejection"
              value={`${sim.imageRejectionRatioDb.toFixed(1)} dB`}
              accent={sim.imageRejectionRatioDb >= 30 ? 'text-emerald-300' : 'text-amber-300'}
            />
            <MetricCard
              label="LPF Cutoff"
              value={`${sim.lpfCutoffHz.toFixed(0)} Hz`}
            />
            <MetricCard
              label="Output Quality (SINAD)"
              value={`${sim.outputSinadDb.toFixed(1)} dB`}
              accent={sim.outputSinadDb >= 15 ? 'text-emerald-300' : 'text-amber-300'}
            />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="Two-Sided Baseband Spectrum (dB)"
          subtitle="Gain or phase mismatch creates an unwanted mirror spike on the negative frequency side (−fm)"
          series={[
            {
              label: 'Digital Down-Converter FFT (dB)',
              color: '#22d3ee',
              values: sim.spectrumDb.map((s) => s.ddcDb),
            },
          ]}
          yUnit="dB"
          minY={-70}
          maxY={5}
          xLeftLabel={`-${Math.round(params.sampleRateKsps / 2)} Hz`}
          xMidLabel="0 Hz (DC)"
          xRightLabel={`+${Math.round(params.sampleRateKsps / 2)} Hz`}
          ariaLabel="SDR complex baseband spectrum"
          observationNote="Keep I/Q mismatch near 0% and 0° to see the unwanted negative-frequency image stay tiny."
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7 space-y-5">
            <MultiTraceSvgPlot
              title="33-Tap Digital Low-Pass Filter |H(f)|"
              subtitle={`Cutoff at ${sim.lpfCutoffHz.toFixed(0)} Hz blocks unwanted images and quantization noise`}
              series={[
                {
                  label: 'Filter Gain |H(f)| (dB)',
                  color: '#34d399',
                  values: sim.filterResponseDb.map((f) => f.magDb),
                },
              ]}
              yUnit="dB"
              minY={-60}
              maxY={4}
              xLeftLabel="0 Hz"
              xRightLabel={`${Math.round(params.sampleRateKsps / 2)} Hz`}
              heightClass="h-44"
              ariaLabel="SDR digital FIR low-pass filter frequency response"
            />

            <MultiTraceSvgPlot
              title="Recovered Signal vs. Original Message"
              subtitle="Waveform after ADC digitizing, digital filtering, and demodulation"
              series={[
                { label: 'Original Message m(t)', color: '#64748b', values: sim.iqSamples.map((s) => s.original) },
                { label: 'Recovered Output', color: '#22d3ee', values: sim.iqSamples.map((s) => s.recovered) },
              ]}
              xLeftLabel="0 ms"
              xRightLabel={`${((160 / params.sampleRateKsps) * 1000).toFixed(1)} ms`}
              heightClass="h-44"
              ariaLabel="SDR recovered baseband signal"
            />
          </div>

          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Baseband I/Q Diagram"
              subtitle="Gain or phase mismatch stretches the circle into a tilted oval"
              points={sim.iqConstellation}
              ariaLabel="SDR I/Q trajectory"
              observationNote="Try 4-bit ADC to watch points scatter, then switch to 12-bit or 16-bit for clean alignment."
            />
          </div>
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
      <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
