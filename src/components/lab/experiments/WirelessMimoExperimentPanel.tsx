import { useMemo } from 'react';
import { runWirelessMimoSimulation } from '../../../simulation-engine/experiments/wirelessMimoEngine';
import type { WirelessMimoExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';
import { ParameterSlider } from '../../ui/ParameterSlider';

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
  const sim = useMemo(() => runWirelessMimoSimulation(params), [params]);

  const handleBandSwitch = (bandGhz: 3.5 | 28) => {
    onChange({
      ...params,
      carrierBandGhz: bandGhz,
      bandwidthMhz: bandGhz === 28 ? 200 : 100,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div>
            <h2 className="moged-card-title text-cyan-300">
              5G Massive MIMO &amp; OFDM Controls
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Aim a multi-antenna beam toward a phone and test how Orthogonal Frequency-Division Multiplexing (OFDM) handles echoes.
            </p>
          </div>

          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">5G Frequency Band</div>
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
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-[14px] font-medium cursor-pointer transition-colors ${
                    params.carrierBandGhz === b.val
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">
              Linear Antenna Elements (ULA Size N)
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {([4, 8, 16, 32, 64] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChange({ ...params, antennaCount: cnt })}
                  className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] font-semibold cursor-pointer transition-colors ${
                    params.antennaCount === cnt
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
            <p className="moged-support text-slate-400">
              More antennas in a Uniform Linear Array (ULA) create a narrower, stronger beam.
            </p>
          </div>

          <ParameterSlider
            label="Beam Aim Angle (θ_steer)"
            value={params.steeringAngleDeg}
            displayValue={`${params.steeringAngleDeg}°`}
            unit="°"
            min={-60}
            max={60}
            step={1}
            defaultValue={15}
            description="Direction where the base station focuses its radio beam."
            higherEffect="Rotates the beam toward positive angles on the right."
            lowerEffect="Rotates the beam toward negative angles on the left."
            onChange={(v) => onChange({ ...params, steeringAngleDeg: v })}
          />

          <ParameterSlider
            label="Phone / User Angle (θ_user)"
            value={params.userAngleDeg}
            displayValue={`${params.userAngleDeg}°`}
            unit="°"
            min={-60}
            max={60}
            step={1}
            defaultValue={15}
            description="Actual physical angle of the user's phone relative to the tower."
            higherEffect="Moves the user away from the beam if steering angle is not updated."
            lowerEffect="Moves the user toward negative angles; match θ_steer to maximize gain."
            onChange={(v) => onChange({ ...params, userAngleDeg: v })}
          />

          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Subcarrier Modulation Format</div>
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
                  className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] font-medium cursor-pointer transition-colors ${
                    params.modulation === m.id
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <ParameterSlider
            label="Multipath Delay Spread (τ_rms)"
            value={params.delaySpreadNs}
            displayValue={`${params.delaySpreadNs} ns`}
            unit="ns"
            min={20}
            max={400}
            step={10}
            defaultValue={120}
            description="Time gap between direct waves and echoes bouncing off buildings."
            higherEffect="Creates deeper dips across frequency subcarriers (selective fading)."
            lowerEffect="Makes the channel flatter and more uniform across subcarriers."
            onChange={(v) => onChange({ ...params, delaySpreadNs: v })}
          />

          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-3">
            <div>
              <label htmlFor="mimo-eq" className="moged-control font-medium text-slate-200 cursor-pointer">
                1-Tap Subcarrier Equalizer
              </label>
              <p className="mt-1 moged-support text-slate-400">
                Corrects each OFDM frequency bin Y[k] by dividing out the estimated echo channel H[k].
              </p>
            </div>
            <input
              id="mimo-eq"
              type="checkbox"
              checked={params.ofdmEqualizationEnabled}
              onChange={(e) =>
                onChange({ ...params, ofdmEqualizationEnabled: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-cyan-400 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <div className="space-y-2">
                <div className="moged-control font-medium text-slate-200">Channel Bandwidth</div>
                <div className="grid grid-cols-3 gap-2">
                  {([100, 200, 400] as const).map((bw) => (
                    <button
                      key={bw}
                      type="button"
                      onClick={() => onChange({ ...params, bandwidthMhz: bw })}
                      className={`min-h-[40px] rounded-lg border py-1.5 font-mono text-[14px] cursor-pointer transition-colors ${
                        params.bandwidthMhz === bw
                          ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {bw} MHz
                    </button>
                  ))}
                </div>
              </div>

              <ParameterSlider
                label="Base Single-Antenna SNR"
                value={params.channelSnrDb}
                displayValue={`${params.channelSnrDb} dB`}
                unit="dB"
                min={2}
                max={30}
                step={1}
                defaultValue={14}
                description="Channel Signal-to-Noise Ratio before adding multi-antenna beamforming gain."
                higherEffect="Reduces constellation scatter and enables reliable 64-QAM."
                lowerEffect="Increases noise errors unless a large antenna array compensates."
                onChange={(v) => onChange({ ...params, channelSnrDb: v })}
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
                Beamforming Gain &amp; 5G Link Results
              </h2>
              <p className="mt-0.5 moged-support text-slate-400">
                Directional signal boost, pointing accuracy, and estimated data speed.
              </p>
            </div>
            <span className="font-mono text-[14px] text-cyan-300">
              {params.carrierBandGhz} GHz · {params.antennaCount}-Antenna Array · {params.bandwidthMhz} MHz
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard
              label="Array Beam Gain"
              value={`${sim.beamGainDb >= 0 ? '+' : ''}${sim.beamGainDb.toFixed(1)} dB`}
              accent={sim.beamGainDb >= 0 ? 'text-emerald-300' : 'text-rose-400'}
            />
            <MetricCard
              label="Aiming Error"
              value={`${sim.pointingErrorDeg}°`}
              accent={sim.pointingErrorDeg <= 6 ? 'text-cyan-300' : 'text-amber-300'}
            />
            <MetricCard
              label="Effective SNR"
              value={`${sim.effectiveSnrDb.toFixed(1)} dB`}
              accent="text-cyan-300"
            />
            <MetricCard
              label="Error Vector (EVM)"
              value={`${sim.evmPct.toFixed(1)}%`}
              accent={sim.evmPct < 15 ? 'text-emerald-300' : 'text-amber-300'}
            />
            <MetricCard
              label="Measured BER"
              value={sim.measuredBer === 0 ? '0.00e+0' : sim.measuredBer.toExponential(2)}
              accent={sim.measuredBer < 0.01 ? 'text-emerald-300' : 'text-rose-400'}
            />
            <MetricCard
              label="Estimated Speed"
              value={`${sim.throughputMbps.toFixed(0)} Mbps`}
              accent="text-white"
            />
          </div>
        </section>

        <MultiTraceSvgPlot
          title="Antenna Array Beam Pattern (Signal Gain vs. Angle)"
          subtitle={`Beam aimed at ${params.steeringAngleDeg}° · Phone located at ${params.userAngleDeg}° (λ/2 element spacing)`}
          series={[
            {
              label: 'Array Gain (dB)',
              color: '#22d3ee',
              values: sim.arrayFactorPattern.map((p) => p.gainDb),
            },
          ]}
          yUnit="dB"
          minY={-35}
          maxY={2}
          xLeftLabel="-90°"
          xMidLabel="0° Straight Ahead"
          xRightLabel="+90°"
          ariaLabel="Massive MIMO ULA antenna beam pattern"
          observationNote="Switch between 4 and 64 antennas to see how adding more antennas focuses energy into a sharper main beam."
        />

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Multipath Frequency Channel |H(k)| Across Subcarriers"
              subtitle={`Flat-fading span (coherence bandwidth) ≈ ${sim.coherenceBandwidthMhz.toFixed(1)} MHz across 64 subcarriers`}
              series={[
                {
                  label: 'Subcarrier Gain |H(k)|',
                  color: '#fbbf24',
                  values: sim.ofdmSubcarriers.map((s) => s.channelGainDb),
                },
              ]}
              yUnit="dB"
              minY={-25}
              maxY={6}
              xLeftLabel="Subcarrier 0"
              xMidLabel="Subcarrier 32"
              xRightLabel="Subcarrier 63"
              ariaLabel="OFDM multipath subcarrier channel response"
              observationNote="Increase delay spread to create deeper notches where building echoes cancel out specific frequencies."
            />
          </div>

          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title={`${params.modulation.toUpperCase()} OFDM Constellation`}
              subtitle={
                params.ofdmEqualizationEnabled
                  ? 'Cyan: equalized symbols · Gray: raw distorted symbols'
                  : 'Equalizer OFF: multipath phase shifts spin and blur symbols'
              }
              points={sim.rxConstellation}
              secondaryPoints={
                params.ofdmEqualizationEnabled ? sim.rawUnequalizedConstellation : undefined
              }
              ariaLabel="OFDM QAM constellation"
              observationNote="Notice how turning on the 1-tap equalizer snaps rotated gray dots back onto clean cyan grid points."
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
      <div className="text-[14px] text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-lg font-bold tabular-nums whitespace-nowrap ${accent}`}>{value}</div>
    </div>
  );
}
