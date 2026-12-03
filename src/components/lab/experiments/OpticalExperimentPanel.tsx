import { useMemo } from 'react';
import { runOpticalFiberSimulation } from '../../../simulation-engine/experiments/opticalFiberEngine';
import type { OpticalExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';
import { ParameterSlider } from '../../ui/ParameterSlider';

interface OpticalExperimentPanelProps {
  params: OpticalExperimentParams;
  onChange: (next: OpticalExperimentParams) => void;
  isAdvancedMode: boolean;
}

export function OpticalExperimentPanel({
  params,
  onChange,
  isAdvancedMode,
}: OpticalExperimentPanelProps) {
  const sim = useMemo(() => runOpticalFiberSimulation(params), [params]);

  const handleWavelengthSwitch = (wl: 1550 | 1310) => {
    onChange({
      ...params,
      wavelengthNm: wl,
      attenuationDbPerKm: wl === 1550 ? 0.2 : 0.35,
      dispersionPsPerNmKm: wl === 1550 ? 17 : 1,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4">
          <div>
            <h2 className="moged-card-title text-cyan-300">
              Optical Fiber Link &amp; DSP Controls
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Change fiber distance, laser wavelength, and Digital Signal Processing (DSP) recovery to inspect light-pulse spreading and noise.
            </p>
          </div>

          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Laser Wavelength Window</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { wl: 1550, label: '1550 nm (C-Band)' },
                  { wl: 1310, label: '1310 nm (O-Band)' },
                ] as const
              ).map((w) => (
                <button
                  key={w.wl}
                  type="button"
                  onClick={() => handleWavelengthSwitch(w.wl)}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-[14px] font-medium cursor-pointer transition-colors ${
                    params.wavelengthNm === w.wl
                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <p className="moged-support text-slate-400">
              1550 nm has lower light loss over long distances, while 1310 nm has very little color spreading (dispersion).
            </p>
          </div>

          <div className="space-y-2">
            <div className="moged-control font-medium text-slate-200">Coherent I/Q Modulation</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'qpsk', label: 'QPSK (2 bits/sym)' },
                  { id: '16qam', label: '16-QAM (4 bits/sym)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-[14px] font-medium cursor-pointer transition-colors ${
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
            label="Fiber Span Length (L)"
            value={params.fiberLengthKm}
            displayValue={`${params.fiberLengthKm} km`}
            unit="km"
            min={10}
            max={160}
            step={5}
            defaultValue={80}
            description="Total length of glass fiber cable between the transmitter and receiver."
            higherEffect="Increases total signal loss, amplifier noise, and pulse spreading."
            lowerEffect="Keeps optical pulses sharper with higher signal-to-noise quality."
            onChange={(v) => onChange({ ...params, fiberLengthKm: v })}
          />

          <ParameterSlider
            label="Symbol Rate"
            value={params.symbolRateGbaud}
            displayValue={`${params.symbolRateGbaud} GBaud`}
            unit="GBaud"
            min={32}
            max={128}
            step={8}
            defaultValue={64}
            description="How many billion light symbols are transmitted per second."
            higherEffect="Boosts data rate, but shorter symbols are much more sensitive to pulse spreading."
            lowerEffect="Makes pulses wider in time so dispersion causes less overlap."
            onChange={(v) => onChange({ ...params, symbolRateGbaud: v })}
          />

          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-3">
            <div>
              <label htmlFor="opt-cdc-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                DSP Chromatic Dispersion Recovery
              </label>
              <p className="mt-1 moged-support text-slate-400">
                Applies an inverse digital filter in the receiver to undo light-pulse spreading caused by glass fiber.
              </p>
            </div>
            <input
              id="opt-cdc-toggle"
              type="checkbox"
              checked={params.cdCompensationEnabled}
              onChange={(e) =>
                onChange({ ...params, cdCompensationEnabled: e.target.checked })
              }
              className="mt-1 h-5 w-5 shrink-0 accent-cyan-400 cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-slate-800 pt-4">
              <ParameterSlider
                label="Fiber Loss (α)"
                value={params.attenuationDbPerKm}
                displayValue={`${params.attenuationDbPerKm.toFixed(2)} dB/km`}
                unit="dB/km"
                min={0.16}
                max={0.45}
                step={0.01}
                defaultValue={0.2}
                description="How much optical power is lost per kilometer of fiber."
                higherEffect="Lowers the Optical Signal-to-Noise Ratio (OSNR) and increases bit errors."
                lowerEffect="Preserves stronger signal power at the receiver."
                onChange={(v) => onChange({ ...params, attenuationDbPerKm: v })}
              />
              <ParameterSlider
                label="Dispersion Parameter (D)"
                value={params.dispersionPsPerNmKm}
                displayValue={`${params.dispersionPsPerNmKm} ps/nm·km`}
                unit="ps/nm·km"
                min={0}
                max={20}
                step={1}
                defaultValue={17}
                description="Measures how strongly different light wavelengths travel at slightly different speeds."
                higherEffect="Broadens light pulses faster over distance, increasing Inter-Symbol Interference (ISI)."
                lowerEffect="Keeps pulses tight even without digital compensation."
                onChange={(v) => onChange({ ...params, dispersionPsPerNmKm: v })}
              />
              <ParameterSlider
                label="Optical Amplifier (EDFA) Noise Figure"
                value={params.edfaNoiseFigureDb}
                displayValue={`${params.edfaNoiseFigureDb.toFixed(1)} dB`}
                unit="dB"
                min={3.5}
                max={8.5}
                step={0.5}
                defaultValue={5.0}
                description="Extra spontaneous light noise added by the Erbium-Doped Fiber Amplifier (EDFA)."
                higherEffect="Raises the noise floor and scatters I/Q constellation points."
                lowerEffect="Delivers a cleaner amplified signal and lower bit error rate."
                onChange={(v) => onChange({ ...params, edfaNoiseFigureDb: v })}
              />
              <ParameterSlider
                label="Laser Phase Noise (Linewidth)"
                value={params.laserLinewidthKhz}
                displayValue={`${params.laserLinewidthKhz} kHz`}
                unit="kHz"
                min={0}
                max={500}
                step={25}
                defaultValue={100}
                description="Small random frequency wobble in the transmitter laser."
                higherEffect="Spins constellation dots in a circle around the origin."
                lowerEffect="Keeps phase tightly locked on each ideal symbol."
                onChange={(v) => onChange({ ...params, laserLinewidthKhz: v })}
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
                Optical Link Quality, Pulse Spreading &amp; Error Results
              </h2>
              <p className="mt-0.5 moged-support text-slate-400">
                Real-time Optical Signal-to-Noise Ratio (OSNR), Error Vector Magnitude (EVM), and Bit Error Rate (BER).
              </p>
            </div>
            <span className="font-mono text-[14px] text-cyan-300">
              λ = {params.wavelengthNm} nm · {sim.bitRateGbps} Gbps (Single-Polarization Model)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <OpticalMetric label="Optical SNR (0.1 nm)" value={`${sim.osnrDb.toFixed(1)} dB`} accent="text-cyan-300" />
            <OpticalMetric label="Total Fiber Loss" value={`${sim.totalAttenuationDb.toFixed(1)} dB`} />
            <OpticalMetric label="Total Dispersion" value={`${sim.chromaticDispersionPsPerNm.toFixed(0)} ps/nm`} accent="text-amber-300" />
            <OpticalMetric label="Pulse Broadening" value={`${sim.pulseBroadeningFactor.toFixed(2)}×`} />
            <OpticalMetric label="Error Vector (EVM)" value={`${sim.evmPct.toFixed(1)}%`} />
            <OpticalMetric
              label="Measured Bit Errors (BER)"
              value={sim.measuredBer.toExponential(2)}
              accent={sim.measuredBer < 0.01 ? 'text-emerald-300' : 'text-rose-400'}
            />
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Coherent Optical I/Q Constellation"
              subtitle={
                params.cdCompensationEnabled
                  ? 'Gray dots: before recovery · Cyan: after DSP dispersion filter'
                  : 'DSP recovery OFF: phase rotation and pulse overlap smear the symbols'
              }
              points={sim.rxConstellation}
              secondaryPoints={params.cdCompensationEnabled ? sim.rawDispersedConstellation : undefined}
              ariaLabel="Optical coherent I/Q constellation"
              observationNote="Compare 16-QAM vs QPSK at 80 km: tighter dot clusters mean fewer bit errors."
            />
          </div>

          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Pulse Spreading vs. Digital Recovery"
              subtitle="Light pulse shape before fiber transmission, after spreading, and after DSP cleanup"
              series={[
                { label: 'Sent Light Pulse', color: '#22d3ee', values: sim.pulseBroadeningTrace.map((p) => p.txPulse) },
                { label: 'Spread Output', color: '#fbbf24', values: sim.pulseBroadeningTrace.map((p) => p.dispersedPulse) },
                { label: 'DSP Equalized', color: '#34d399', values: sim.pulseBroadeningTrace.map((p) => p.equalizedPulse) },
              ]}
              minY={0}
              maxY={1.1}
              xLeftLabel="-32 ps"
              xMidLabel="0 ps"
              xRightLabel="+32 ps"
              ariaLabel="Optical dispersion pulse broadening"
              observationNote="At 1550 nm, the amber pulse widens and overlaps neighbors until the green DSP filter restores its sharp shape."
            />
          </div>
        </div>

        <MultiTraceSvgPlot
          title="Transmitted vs. Amplified Received Optical Spectrum"
          subtitle="Baseband optical power around the laser wavelength showing amplifier noise floor"
          series={[
            { label: 'Transmitted Laser', color: '#22d3ee', values: sim.spectrumComparison.map((p) => p.txDb) },
            { label: 'Received + Amplifier Noise', color: '#fbbf24', values: sim.spectrumComparison.map((p) => p.rxDb) },
          ]}
          yUnit="dB"
          minY={-45}
          maxY={5}
          xLeftLabel={`-${Math.round(params.symbolRateGbaud * 1.4)} GHz`}
          xMidLabel={`${params.wavelengthNm} nm`}
          xRightLabel={`+${Math.round(params.symbolRateGbaud * 1.4)} GHz`}
          ariaLabel="Optical fiber spectrum comparison"
          observationNote="Increasing fiber length raises the amber amplifier noise floor relative to the cyan signal peak."
        />
      </div>
    </div>
  );
}

function OpticalMetric({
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
