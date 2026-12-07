import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { runSatelliteLinkSimulation } from '../../../simulation-engine/experiments/satelliteLinkEngine';
import type {
  SatelliteBand,
  SatelliteExperimentParams,
  SatelliteModulation,
} from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';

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
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 shadow-2xs dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 dark:shadow-none lg:hidden cursor-pointer"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <span className="truncate">Adjust Link ({params.band.toUpperCase()} · {params.modulation.toUpperCase()})</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-[15px] shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none`}>
          <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            Satellite Link Configuration
          </h2>

          {/* Band Selector */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">Frequency Band</div>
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
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    params.band === b.id
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Modulation Selector */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">Modulation Mode</div>
            <div className="grid grid-cols-2 gap-2">
              {MODULATION_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs sm:text-sm font-medium cursor-pointer ${
                    params.modulation === m.id
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {selectedModInfo && (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[13px] leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300">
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
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3">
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
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 space-y-3.5 sm:space-y-4 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
              Spacecraft-to-Ground Link Budget &amp; Quality
            </h2>
            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">
              {params.band.toUpperCase()} · {params.carrierFreqGHz.toFixed(2)} GHz · {params.modulation.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard label="Free-Space Path Loss" value={`${sim.fsplDb.toFixed(1)} dB`} accent="text-amber-700 dark:text-amber-300" />
            <MetricCard label="EIRP" value={`${sim.eirpDbw.toFixed(1)} dBW`} />
            <MetricCard label="Rx Power" value={`${sim.receivedPowerDbw.toFixed(1)} dBW`} />
            <MetricCard label="Pre-Det SNR" value={`${sim.preDetectionSnrDb.toFixed(1)} dB`} accent="text-cyan-700 dark:text-cyan-300" />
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
        </section>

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
