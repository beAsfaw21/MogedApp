import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { runWirelessMimoSimulation } from '../../../simulation-engine/experiments/wirelessMimoEngine';
import type { WirelessMimoExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';

interface WirelessMimoExperimentPanelProps {
  params: WirelessMimoExperimentParams;
  onChange: (next: WirelessMimoExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function WirelessMimoExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: WirelessMimoExperimentPanelProps) {
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
  const sim = useMemo(() => runWirelessMimoSimulation(params), [params]);

  const handleBandSwitch = (bandGhz: 3.5 | 28) => {
    onChange({
      ...params,
      carrierBandGhz: bandGhz,
      bandwidthMhz: bandGhz === 28 ? 200 : 100,
    });
  };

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
            <span className="truncate">Adjust MIMO ({params.carrierBandGhz} GHz · {params.antennaCount}T · {params.modulation.toUpperCase()})</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 text-[15px] shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none`}>
          <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            5G Massive MIMO &amp; OFDM Controls
          </h2>

          {/* Carrier Band */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">Operating Band</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { val: 3.5, label: '3.5 GHz (Sub-6)' },
                  { val: 28, label: '28 GHz (mmWave)' },
                ] as const
              ).map((b) => (
                <button
                  key={b.val}
                  type="button"
                  onClick={() => handleBandSwitch(b.val)}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    params.carrierBandGhz === b.val
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Antenna Elements */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">ULA Antenna Elements (N)</div>
            <div className="grid grid-cols-5 gap-1.5">
              {([4, 8, 16, 32, 64] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChange({ ...params, antennaCount: cnt })}
                  className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-sm font-semibold cursor-pointer ${
                    params.antennaCount === cnt
                      ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Steering vs User Angle */}
          <SliderRow
            id="mimo-steer"
            label="Beam Steering Angle (θ_steer)"
            value={params.steeringAngleDeg}
            min={-60}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => onChange({ ...params, steeringAngleDeg: v })}
          />

          <SliderRow
            id="mimo-user"
            label="User Equipment Angle (θ_user)"
            value={params.userAngleDeg}
            min={-60}
            max={60}
            step={1}
            unit="°"
            onChange={(v) => onChange({ ...params, userAngleDeg: v })}
          />

          {/* Modulation Order */}
          <div className="space-y-2">
            <div className="font-medium text-slate-800 dark:text-slate-200">OFDM Subcarrier Modulation</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'qpsk', label: 'QPSK' },
                  { id: '16qam', label: '16-QAM' },
                  { id: '64qam', label: '64-QAM' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-sm font-medium cursor-pointer ${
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

          <SliderRow
            id="mimo-delay"
            label="Multipath Delay Spread (τ_rms)"
            value={params.delaySpreadNs}
            min={20}
            max={400}
            step={10}
            unit="ns"
            onChange={(v) => onChange({ ...params, delaySpreadNs: v })}
          />

          <div className="flex items-start justify-between gap-3 border-t border-slate-200 dark:border-slate-800 pt-3.5">
            <div>
              <label htmlFor="mimo-eq" className="font-medium text-slate-800 dark:text-slate-200">
                1-Tap OFDM Subcarrier Equalization
              </label>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
                Divides each subcarrier Y[k] by estimated multipath channel H[k].
              </p>
            </div>
            <input
              id="mimo-eq"
              type="checkbox"
              checked={params.ofdmEqualizationEnabled}
              onChange={(e) =>
                onChange({ ...params, ofdmEqualizationEnabled: e.target.checked })
              }
              className="mt-1 h-4 w-4 shrink-0 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-3.5">
              <div className="space-y-2">
                <div className="font-medium text-slate-800 dark:text-slate-200">Channel Bandwidth</div>
                <div className="grid grid-cols-3 gap-2">
                  {([100, 200, 400] as const).map((bw) => (
                    <button
                      key={bw}
                      type="button"
                      onClick={() => onChange({ ...params, bandwidthMhz: bw })}
                      className={`min-h-[40px] rounded-lg border py-2 font-mono text-xs sm:text-sm cursor-pointer ${
                        params.bandwidthMhz === bw
                          ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {bw} MHz
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                id="mimo-snr"
                label="Base Omni Channel SNR"
                value={params.channelSnrDb}
                min={2}
                max={30}
                step={1}
                unit="dB"
                onChange={(v) => onChange({ ...params, channelSnrDb: v })}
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
              Beamforming Gain &amp; OFDM Link Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">
              {params.carrierBandGhz} GHz · {params.antennaCount}T ULA · {params.bandwidthMhz} MHz
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard
              label="Array Beam Gain"
              value={`${sim.beamGainDb >= 0 ? '+' : ''}${sim.beamGainDb.toFixed(1)} dB`}
              accent={sim.beamGainDb >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}
            />
            <MetricCard
              label="Pointing Error"
              value={`${sim.pointingErrorDeg}°`}
              accent={sim.pointingErrorDeg <= 6 ? 'text-cyan-700 dark:text-cyan-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard
              label="Effective SNR"
              value={`${sim.effectiveSnrDb.toFixed(1)} dB`}
              accent="text-cyan-700 dark:text-cyan-300"
            />
            <MetricCard
              label="EVM"
              value={`${sim.evmPct.toFixed(1)}%`}
              accent={sim.evmPct < 15 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
            />
            <MetricCard
              label="Measured BER"
              value={sim.measuredBer === 0 ? '0.00e+0' : sim.measuredBer.toExponential(2)}
              accent={sim.measuredBer < 0.01 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}
            />
            <MetricCard
              label="Est. Throughput"
              value={`${sim.throughputMbps.toFixed(0)} Mbps`}
              accent="text-slate-900 dark:text-white"
            />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="ULA Phased-Array Angular Beam Pattern (dB)"
          subtitle={`Steering at ${params.steeringAngleDeg}° · User at ${params.userAngleDeg}° (Half-wavelength λ/2 array factor)`}
          series={[
            {
              label: 'Normalized Array Gain (dB)',
              color: palette.tracePrimary,
              values: sim.arrayFactorPattern.map((p) => p.gainDb),
            },
          ]}
          minY={-35}
          maxY={2}
          xLeftLabel="-90°"
          xMidLabel="0° Boresight"
          xRightLabel="+90°"
          ariaLabel="Massive MIMO ULA antenna beam pattern"
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Multipath Frequency-Selective Channel |H(k)| (dB)"
              subtitle={`Coherence BW ≈ ${sim.coherenceBandwidthMhz.toFixed(1)} MHz across 64 OFDM subcarriers`}
              series={[
                {
                  label: 'Subcarrier Channel Gain |H(k)|',
                  color: palette.traceDemod,
                  values: sim.ofdmSubcarriers.map((s) => s.channelGainDb),
                },
              ]}
              minY={-25}
              maxY={6}
              xLeftLabel="Subcarrier 0"
              xMidLabel="Subcarrier 32"
              xRightLabel="Subcarrier 63"
              ariaLabel="OFDM multipath subcarrier channel response"
            />
          </div>

          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title={`${params.modulation.toUpperCase()} OFDM Constellation`}
              subtitle={
                params.ofdmEqualizationEnabled
                  ? 'Cyan: 1-tap equalized · Gray: unequalized H[k]·X[k]'
                  : 'Equalizer OFF: multipath phase rotation smears constellation'
              }
              points={sim.rxConstellation}
              secondaryPoints={
                params.ofdmEqualizationEnabled ? sim.rawUnequalizedConstellation : undefined
              }
              ariaLabel="OFDM QAM constellation"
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
