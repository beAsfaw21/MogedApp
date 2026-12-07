import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { useChartTheme } from '../../../context/ThemeContext';
import { runOpticalFiberSimulation } from '../../../simulation-engine/experiments/opticalFiberEngine';
import type { OpticalExperimentParams } from '../../../types/experiments';
import { IqScatterSvgPlot, MultiTraceSvgPlot } from '../ExperimentCharts';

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
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const palette = useChartTheme();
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
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="ml-card flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-left text-sm font-semibold text-[var(--ml-accent-text)] lg:hidden cursor-pointer"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="truncate">Adjust Controls ({params.wavelengthNm} nm · {params.fiberLengthKm} km)</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
            {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <section className={`${mobileControlsOpen ? 'block' : 'hidden'} lg:block ml-card rounded-xl border p-4 sm:p-5 space-y-4 text-[15px]`}>
          <h2 className="font-display text-base sm:text-lg font-semibold text-[var(--ml-accent-text)]">
            Optical Fiber Span &amp; Coherent DSP
          </h2>

          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Laser Wavelength Window</div>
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
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    params.wavelengthNm === w.wl
                      ? 'border-[#087f8c]/55 bg-[#e3f4f6] text-[#066974] dark:border-[#35c6c8]/65 dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                      : 'ml-panel text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)] dark:hover:border-[#3e4856]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-medium text-[var(--ml-text-secondary)]">Coherent I/Q Format</div>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'qpsk', label: 'DP-QPSK (2 b/sym)' },
                  { id: '16qam', label: '16-QAM (4 b/sym)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChange({ ...params, modulation: m.id })}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    params.modulation === m.id
                      ? 'border-[#087f8c]/55 bg-[#e3f4f6] text-[#066974] dark:border-[#35c6c8]/65 dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                      : 'ml-panel text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)] dark:hover:border-[#3e4856]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <OpticalSlider
            id="opt-len"
            label="Fiber Span Length (L)"
            value={params.fiberLengthKm}
            min={10}
            max={160}
            step={5}
            unit="km"
            onChange={(v) => onChange({ ...params, fiberLengthKm: v })}
          />

          <OpticalSlider
            id="opt-baud"
            label="Symbol Rate"
            value={params.symbolRateGbaud}
            min={32}
            max={128}
            step={8}
            unit="GBaud"
            onChange={(v) => onChange({ ...params, symbolRateGbaud: v })}
          />

          <div className="ml-panel flex items-center justify-between rounded-lg border px-3.5 py-3">
            <label htmlFor="opt-cdc-toggle" className="text-[15px] font-medium text-[var(--ml-text-secondary)] cursor-pointer">
              DSP Chromatic Dispersion Comp.
            </label>
            <input
              id="opt-cdc-toggle"
              type="checkbox"
              checked={params.cdCompensationEnabled}
              onChange={(e) =>
                onChange({ ...params, cdCompensationEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
            />
          </div>

          {isAdvancedMode && (
            <div className="space-y-4 border-t border-[#d8e1ed] dark:border-[#303945] pt-3">
              <OpticalSlider
                id="opt-atten"
                label="Fiber Attenuation (α)"
                value={params.attenuationDbPerKm}
                min={0.16}
                max={0.45}
                step={0.01}
                unit="dB/km"
                onChange={(v) => onChange({ ...params, attenuationDbPerKm: v })}
              />
              <OpticalSlider
                id="opt-disp"
                label="Dispersion Parameter (D)"
                value={params.dispersionPsPerNmKm}
                min={0}
                max={20}
                step={1}
                unit="ps/nm·km"
                onChange={(v) => onChange({ ...params, dispersionPsPerNmKm: v })}
              />
              <OpticalSlider
                id="opt-edfa"
                label="EDFA Noise Figure"
                value={params.edfaNoiseFigureDb}
                min={3.5}
                max={8.5}
                step={0.5}
                unit="dB"
                onChange={(v) => onChange({ ...params, edfaNoiseFigureDb: v })}
              />
              <OpticalSlider
                id="opt-lw"
                label="Laser Linewidth (Phase Noise)"
                value={params.laserLinewidthKhz}
                min={0}
                max={500}
                step={25}
                unit="kHz"
                onChange={(v) => onChange({ ...params, laserLinewidthKhz: v })}
              />
            </div>
          )}
        </section>
      </aside>

      <div className="min-w-0 lg:col-span-8 space-y-4 sm:space-y-5">
        <section className="ml-card rounded-xl border p-3.5 sm:p-6 space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--ml-text-primary)]">
              Optical Link OSNR, Chromatic Dispersion &amp; BER Telemetry
            </h2>
            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
              λ = {params.wavelengthNm} nm · {sim.bitRateGbps} Gbps (Single-Pol Educational Model)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <OpticalMetric label="OSNR (0.1 nm)" value={`${sim.osnrDb.toFixed(1)} dB`} accent="text-[var(--ml-accent-text)]" />
            <OpticalMetric label="Span Loss" value={`${sim.totalAttenuationDb.toFixed(1)} dB`} />
            <OpticalMetric label="Accum. CD" value={`${sim.chromaticDispersionPsPerNm.toFixed(0)} ps/nm`} accent="text-amber-700 dark:text-amber-300" />
            <OpticalMetric label="Pulse Broaden" value={`${sim.pulseBroadeningFactor.toFixed(2)}×`} />
            <OpticalMetric label="EVM" value={`${sim.evmPct.toFixed(1)}%`} />
            <OpticalMetric
              label="Measured BER"
              value={sim.measuredBer.toExponential(2)}
              accent={sim.measuredBer < 0.01 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-400'}
            />
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-12">
          <div className="min-w-0 md:col-span-5">
            <IqScatterSvgPlot
              title="Coherent Optical I/Q Constellation"
              subtitle={
                params.cdCompensationEnabled
                  ? 'Gray dots: raw dispersed · Cyan: after DSP CD equalizer'
                  : 'Dispersion compensation OFF: severe phase spin & ISI'
              }
              points={sim.rxConstellation}
              secondaryPoints={params.cdCompensationEnabled ? sim.rawDispersedConstellation : undefined}
              ariaLabel="Optical coherent I/Q constellation"
            />
          </div>

          <div className="min-w-0 md:col-span-7">
            <MultiTraceSvgPlot
              title="Chromatic Dispersion Pulse Broadening vs. DSP Recovery"
              subtitle="Normalized optical envelope before and after chromatic dispersion"
              series={[
                { label: 'Tx Optical Pulse', color: palette.tracePrimary, values: sim.pulseBroadeningTrace.map((p) => p.txPulse) },
                { label: 'Dispersed Output', color: palette.traceDemod, values: sim.pulseBroadeningTrace.map((p) => p.dispersedPulse) },
                { label: 'DSP Equalized', color: palette.traceMessage, values: sim.pulseBroadeningTrace.map((p) => p.equalizedPulse) },
              ]}
              minY={0}
              maxY={1.1}
              xLeftLabel="-32 ps"
              xMidLabel="0 ps"
              xRightLabel="+32 ps"
              ariaLabel="Optical dispersion pulse broadening"
            />
          </div>
        </div>

        <MultiTraceSvgPlot
          title="Transmitted vs. Amplified Received Optical Spectrum (dB)"
          subtitle="Baseband optical spectral envelope centered on carrier wavelength"
          series={[
            { label: 'Tx Laser Envelope', color: palette.tracePrimary, values: sim.spectrumComparison.map((p) => p.txDb) },
            { label: 'Rx + EDFA ASE Floor', color: palette.traceDemod, values: sim.spectrumComparison.map((p) => p.rxDb) },
          ]}
          minY={-45}
          maxY={5}
          xLeftLabel={`-${Math.round(params.symbolRateGbaud * 1.4)} GHz`}
          xMidLabel={`${params.wavelengthNm} nm`}
          xRightLabel={`+${Math.round(params.symbolRateGbaud * 1.4)} GHz`}
          ariaLabel="Optical fiber spectrum comparison"
        />
      </div>
    </div>
  );
}

function OpticalSlider({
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
        <label htmlFor={id} className="font-medium text-[var(--ml-text-secondary)]">
          {label}
        </label>
        <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
          {step < 1 ? value.toFixed(2) : value} {unit}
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

function OpticalMetric({
  label,
  value,
  accent = 'text-[var(--ml-text-primary)]',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="ml-panel min-w-0 rounded-lg border p-3 sm:p-3.5">
      <div className="truncate text-xs sm:text-[13px] font-medium text-[var(--ml-text-muted)]">{label}</div>
      <div className={`mt-1 truncate font-mono text-base sm:text-xl font-bold tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
