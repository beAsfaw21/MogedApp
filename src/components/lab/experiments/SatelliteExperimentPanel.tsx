import { useMemo } from 'react';
import { runSatelliteLinkSimulation } from '../../../simulation-engine/experiments/satelliteLinkEngine';
import type {
  SatelliteBand,
  SatelliteExperimentParams,
  SatelliteModulation,
} from '../../../types/experiments';
import { ParameterSlider } from '../../ui/ParameterSlider';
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
    rationale: 'Keeps wave height steady so spacecraft power amplifiers run efficiently, while trading wider spectrum for strong noise resistance.',
  },
  {
    id: 'pm',
    label: 'Phase Mod (PM)',
    rationale: 'Common deep-space telemetry format that carries data directly in carrier phase angles.',
  },
  {
    id: 'bpsk',
    label: 'BPSK (Digital)',
    rationale: 'Binary Phase Shift Keying sends 1 bit per symbol and survives very weak space signals.',
  },
  {
    id: 'qpsk',
    label: 'QPSK (Digital)',
    rationale: 'Quadrature Phase Shift Keying sends 2 bits per symbol, doubling speed while keeping constant wave height.',
  },
];

export function SatelliteExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: SatelliteExperimentPanelProps) {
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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Controls */}
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <h2 className="moged-card-title text-cyan-300">
            Satellite Link Settings
          </h2>

          {/* Band Selector */}
          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Radio Frequency Band</div>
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
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-[15px] font-medium cursor-pointer ${
                    params.band === b.id
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Modulation Selector */}
          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Modulation Type</div>
            <div className="grid grid-cols-2 gap-2">
              {MODULATION_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-[15px] font-medium cursor-pointer ${
                    params.modulation === m.id
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {selectedModInfo && (
              <p className="rounded-lg border border-slate-800 bg-[#070b16] p-3 moged-support text-slate-300">
                {selectedModInfo.rationale}
              </p>
            )}
          </div>

          <ParameterSlider
            label="Distance to Satellite (Slant Range)"
            value={params.slantRangeKm}
            displayValue={`${params.slantRangeKm.toLocaleString()} km`}
            min={500}
            max={36000}
            step={250}
            unit="km"
            defaultValue={1200}
            description="Straight-line distance from the spacecraft to the ground dish."
            higherEffect="Increases free-space path loss and shrinks received power and link margin."
            lowerEffect="Brings the satellite closer (Low Earth Orbit), raising received SNR."
            onChange={(v) => onChange({ ...params, slantRangeKm: v })}
          />

          <ParameterSlider
            label="Satellite Transmit Power"
            value={params.txPowerDbw}
            displayValue={`${params.txPowerDbw} dBW`}
            min={0}
            max={32}
            step={1}
            unit="dBW"
            defaultValue={12}
            description="RF output power sent by the spacecraft amplifier."
            higherEffect="Raises EIRP and gives the ground link a stronger safety margin."
            lowerEffect="Reduces received power; weak links may fall below noise threshold."
            onChange={(v) => onChange({ ...params, txPowerDbw: v })}
          />

          <ParameterSlider
            label="Ground Dish Antenna Gain"
            value={params.rxAntennaGainDbi}
            displayValue={`${params.rxAntennaGainDbi} dBi`}
            min={16}
            max={58}
            step={1}
            unit="dBi"
            defaultValue={34}
            description="Focus power of the ground-station parabolic dish."
            higherEffect="Collects more weak space signal energy and raises link margin."
            lowerEffect="Models a smaller dish with lower signal gain."
            onChange={(v) => onChange({ ...params, rxAntennaGainDbi: v })}
          />

          {(params.modulation === 'fm' || params.modulation === 'pm') && (
            <ParameterSlider
              label="Angle Modulation Index (β)"
              value={params.fmBeta}
              displayValue={params.fmBeta.toFixed(1)}
              min={0.6}
              max={5.0}
              step={0.2}
              unit="rad"
              defaultValue={2.8}
              description="Controls how far frequency or phase shifts with the message."
              higherEffect="Boosts recovered signal quality above threshold, while widening RF bandwidth."
              lowerEffect="Keeps channel bandwidth tighter."
              onChange={(v) => onChange({ ...params, fmBeta: v })}
            />
          )}

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <ParameterSlider
                label="Exact Carrier Frequency"
                value={params.carrierFreqGHz}
                displayValue={`${params.carrierFreqGHz.toFixed(2)} GHz`}
                min={params.band === 's-band' ? 2.0 : 26.0}
                max={params.band === 's-band' ? 2.5 : 32.0}
                step={0.05}
                unit="GHz"
                description="Fine carrier tuning within the active satellite band."
                onChange={(v) => onChange({ ...params, carrierFreqGHz: v })}
              />
              <ParameterSlider
                label="Receiver Noise Temperature (Tsys)"
                value={params.noiseTempK}
                displayValue={`${params.noiseTempK} K`}
                min={20}
                max={290}
                step={5}
                unit="K"
                defaultValue={110}
                description="Effective thermal noise level of the cooled ground receiver (N0 = kB·Tsys)."
                higherEffect="Adds more thermal noise floor, reducing pre-detection SNR."
                lowerEffect="Simulates cryogenic cooling, cutting receiver noise power."
                onChange={(v) => onChange({ ...params, noiseTempK: v })}
              />
              <ParameterSlider
                label="IF Channel Bandwidth"
                value={params.channelBandwidthKhz}
                displayValue={`${params.channelBandwidthKhz} kHz`}
                min={20}
                max={500}
                step={10}
                unit="kHz"
                defaultValue={180}
                description="Width of the receiver filter admitted before demodulation."
                onChange={(v) => onChange({ ...params, channelBandwidthKhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      {/* Right Displays & Link Budget Telemetry */}
      <div className="min-w-0 lg:col-span-8 space-y-5">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="moged-card-title text-white">
              Space-to-Ground Link Budget &amp; Signal Quality
            </h2>
            <span className="font-mono moged-support text-cyan-300">
              {params.band.toUpperCase()} · {params.carrierFreqGHz.toFixed(2)} GHz · {params.modulation.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard label="Free-Space Path Loss" value={`${sim.fsplDb.toFixed(1)} dB`} accent="text-amber-300" />
            <MetricCard label="Transmit EIRP" value={`${sim.eirpDbw.toFixed(1)} dBW`} />
            <MetricCard label="Received Power" value={`${sim.receivedPowerDbw.toFixed(1)} dBW`} />
            <MetricCard label="RF Channel SNR (Pre-Det)" value={`${sim.preDetectionSnrDb.toFixed(1)} dB`} accent="text-cyan-300" />
            <MetricCard
              label={sim.digitalBer !== null ? 'Bit Error Rate (BER)' : 'Recovered SNR (Post-Det)'}
              value={
                sim.digitalBer !== null
                  ? sim.digitalBer.toExponential(2)
                  : `${sim.postDetectionSnrDb.toFixed(1)} dB`
              }
              accent="text-emerald-300"
            />
            <MetricCard
              label="Safety Margin"
              value={`${sim.linkMarginDb >= 0 ? '+' : ''}${sim.linkMarginDb.toFixed(1)} dB`}
              accent={sim.linkMarginDb >= 0 ? 'text-emerald-400' : 'text-rose-400'}
            />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="Transmitted, Noisy Received & Recovered Telemetry Signals"
          subtitle="Live baseband and passband waves driven by the link budget SNR above"
          series={[
            { label: 'Noisy Received r(t)', color: '#94a3b8', values: sim.waveformPreview.map((p) => p.rx) },
            { label: 'Transmitted s(t)', color: '#22d3ee', values: sim.waveformPreview.map((p) => p.tx) },
            { label: 'Recovered Output', color: '#34d399', values: sim.waveformPreview.map((p) => p.recovered) },
          ]}
          yUnit="V"
          xLeftLabel="0 ms"
          xRightLabel="31 ms"
          ariaLabel="Satellite telemetry waveforms"
          observationNote="Push Slant Range toward geostationary orbit (36,000 km) to see Link Margin drop and noise cover r(t)."
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Radio Carrier & Sideband Spectrum (dB)"
              subtitle={`Channel Width ~ ${sim.occupiedBandwidthKhz.toFixed(0)} kHz · Carrier-to-Noise Density C/N0 = ${sim.cn0DbHz.toFixed(1)} dB-Hz`}
              series={[
                { label: 'Transmitted Spectrum', color: '#22d3ee', values: sim.spectrumPreview.map((b) => b.txDb) },
                { label: 'Received + Thermal Noise', color: '#fbbf24', values: sim.spectrumPreview.map((b) => b.rxDb) },
              ]}
              yUnit="dB"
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
              title="Baseband I/Q Signal Map"
              subtitle={
                params.modulation === 'fm' || params.modulation === 'pm'
                  ? 'Steady circle keeps satellite amplifiers efficient'
                  : 'Digital phase constellation points'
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
