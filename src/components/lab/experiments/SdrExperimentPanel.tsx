import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { runSdrPlatformSimulation } from '../../../simulation-engine/experiments/sdrPlatformEngine';
import type { SdrExperimentParams } from '../../../types/experiments';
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
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runSdrPlatformSimulation(params), [params]);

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
            <span className="truncate">Adjust SDR ({params.modulation.toUpperCase()} · {params.adcBits}-bit ADC)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-[15px] shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none`}>
          <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            SDR Front-End &amp; DSP Pipeline
          </h2>

          {/* Modulation Mode */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">RF Waveform Mode</div>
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
                  className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-[13px] font-medium cursor-pointer ${
                    params.modulation === m.id
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* ADC Resolution */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">ADC Quantization Resolution</div>
            <div className="grid grid-cols-5 gap-1.5">
              {([4, 6, 8, 12, 16] as const).map((bits) => (
                <button
                  key={bits}
                  type="button"
                  onClick={() => onChange({ ...params, adcBits: bits })}
                  className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-sm font-semibold cursor-pointer ${
                    params.adcBits === bits
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {bits}b
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            id="sdr-tune"
            label="LO Tuning Frequency"
            value={params.tuningFreqMhz}
            min={70}
            max={6000}
            step={5}
            unit="MHz"
            onChange={(v) => onChange({ ...params, tuningFreqMhz: v })}
          />

          <SliderRow
            id="sdr-lpf"
            label="FIR LPF Cutoff Ratio (fc / fs)"
            value={params.lpfCutoffRatio}
            min={0.1}
            max={0.45}
            step={0.02}
            unit=""
            onChange={(v) => onChange({ ...params, lpfCutoffRatio: v })}
          />

          <SliderRow
            id="sdr-gain-imb"
            label="I/Q Gain Imbalance"
            value={params.iqGainImbalancePct}
            min={0}
            max={25}
            step={1}
            unit="%"
            onChange={(v) => onChange({ ...params, iqGainImbalancePct: v })}
          />

          <SliderRow
            id="sdr-phase-imb"
            label="I/Q Phase Imbalance"
            value={params.iqPhaseImbalanceDeg}
            min={0}
            max={25}
            step={1}
            unit="°"
            onChange={(v) => onChange({ ...params, iqPhaseImbalanceDeg: v })}
          />

          <div className="flex items-start justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-3.5">
            <div>
              <label htmlFor="sdr-hilb" className="font-medium text-slate-800 dark:text-slate-200">
                Hilbert Analytic Conversion
              </label>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                Uses analytic z(t) = r(t) + j·H&#123;r(t)&#125; to suppress negative-frequency image.
              </p>
            </div>
            <input
              id="sdr-hilb"
              type="checkbox"
              checked={params.hilbertEnabled}
              onChange={(e) => onChange({ ...params, hilbertEnabled: e.target.checked })}
              className="mt-1 h-4 w-4 shrink-0 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3.5">
              <div className="space-y-2">
                <div className="font-medium text-slate-800 dark:text-slate-200">DSP Sample Rate</div>
                <div className="grid grid-cols-3 gap-2">
                  {([4096, 8192, 16384] as const).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => onChange({ ...params, sampleRateKsps: fs })}
                      className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-[13px] cursor-pointer ${
                        params.sampleRateKsps === fs
                          ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {(fs / 1024).toFixed(0)}k sps
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                id="sdr-snr"
                label="RF Front-End SNR"
                value={params.snrDb}
                min={6}
                max={34}
                step={1}
                unit="dB"
                onChange={(v) => onChange({ ...params, snrDb: v })}
              />
            </div>
          )}
        </section>
      </aside>

      {/* Right Displays & Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              ADC Quantization, I/Q Balance &amp; Demodulator Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">
              LO {params.tuningFreqMhz} MHz · {params.adcBits}-bit ADC · {params.modulation.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-5">
            <MetricCard label="Ideal SQNR" value={`${sim.theoreticalSqnrDb.toFixed(1)} dB`} />
            <MetricCard
              label="Measured SQNR"
              value={`${sim.measuredSqnrDb.toFixed(1)} dB`}
              accent="text-cyan-700 dark:text-cyan-300"
            />
            <MetricCard
              label="Image Rejection"
              value={`${sim.imageRejectionRatioDb.toFixed(1)} dB`}
              accent={sim.imageRejectionRatioDb >= 30 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard
              label="LPF Cutoff"
              value={`${sim.lpfCutoffHz.toFixed(0)} Hz`}
            />
            <MetricCard
              label="Output SINAD"
              value={`${sim.outputSinadDb.toFixed(1)} dB`}
              accent={sim.outputSinadDb >= 15 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="Complex Baseband Two-Sided Spectrum (dB)"
          subtitle="I/Q gain or phase imbalance creates an unwanted mirror spur at −f_m opposite the desired tone"
          series={[
            {
              label: 'DDC Baseband FFT (dB)',
              color: palette.tracePrimary,
              values: sim.spectrumDb.map((s) => s.ddcDb),
            },
          ]}
          minY={-70}
          maxY={5}
          xLeftLabel={`-${Math.round(params.sampleRateKsps / 2)} Hz`}
          xMidLabel="0 Hz (DC)"
          xRightLabel={`+${Math.round(params.sampleRateKsps / 2)} Hz`}
          ariaLabel="SDR complex baseband spectrum"
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7 space-y-5">
            <MultiTraceSvgPlot
              title="33-Tap Hann-Windowed Sinc FIR Filter |H(f)|"
              subtitle={`Passband cutoff fc = ${sim.lpfCutoffHz.toFixed(0)} Hz suppresses out-of-band images & quantization noise`}
              series={[
                {
                  label: 'FIR Magnitude |H(f)| (dB)',
                  color: palette.traceMessage,
                  values: sim.filterResponseDb.map((f) => f.magDb),
                },
              ]}
              minY={-60}
              maxY={4}
              xLeftLabel="0 Hz"
              xRightLabel={`${Math.round(params.sampleRateKsps / 2)} Hz`}
              heightClass="h-40"
              ariaLabel="SDR digital FIR low-pass filter frequency response"
            />

            <MultiTraceSvgPlot
              title="Recovered Baseband vs. Reference Message"
              subtitle="Time-domain output after ADC quantization, DDC, FIR LPF, and demodulation"
              series={[
                { label: 'Reference m(t)', color: palette.mode === 'light' ? '#64748b' : '#94a3b8', values: sim.iqSamples.map((s) => s.original) },
                { label: 'Recovered Output', color: palette.tracePrimary, values: sim.iqSamples.map((s) => s.recovered) },
              ]}
              xLeftLabel="0 ms"
              xRightLabel={`${((160 / params.sampleRateKsps) * 1000).toFixed(1)} ms`}
              heightClass="h-40"
              ariaLabel="SDR recovered baseband signal"
            />
          </div>

          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Baseband I/Q Diagram"
              subtitle="Gain/phase mismatch skews circular trajectory into an ellipse"
              points={sim.iqConstellation}
              ariaLabel="SDR I/Q trajectory"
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
