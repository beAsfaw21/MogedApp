import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import {
  createDefaultSchemeLabConfig,
  runModulationSchemeLab,
  SCHEME_CATALOG,
  SCHEME_ORDER,
  switchSchemeConfig,
  type LabMessageWaveform,
  type ModulationSchemeLabConfig,
  type ProbeNodeId,
  type SchemeDemodId,
  type SchemeId,
  type SchemeImplId,
} from '../../simulation-engine/modulationSchemeLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { ModulationSchemeCharts } from './ModulationSchemeCharts';
import { SchemeBlockDiagram } from './SchemeBlockDiagram';

export interface ModulationSchemeLabPanelProps {
  compactMobileMode?: boolean;
}

interface ScenarioPreset {
  label: string;
  apply: (prev: ModulationSchemeLabConfig) => Partial<ModulationSchemeLabConfig>;
}

const SCHEME_SCENARIOS: Record<SchemeId, ScenarioPreset[]> = {
  am: [
    {
      label: 'Under-Modulated (μ=0.50)',
      apply: (p) => ({
        amModIndex: 0.5,
        demodulator: 'envelope-detector',
        envelopeRcMs: 4.5,
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
    {
      label: '100% Modulation (μ=1.00)',
      apply: () => ({
        amModIndex: 1.0,
        demodulator: 'envelope-detector',
        envelopeRcMs: 3.0,
      }),
    },
    {
      label: 'Overmodulated + Envelope Fail (μ=1.50)',
      apply: () => ({
        amModIndex: 1.5,
        demodulator: 'envelope-detector',
        envelopeRcMs: 3.5,
      }),
    },
    {
      label: 'Overmodulated + Coherent Recovery',
      apply: (p) => ({
        amModIndex: 1.5,
        demodulator: 'coherent-detector',
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
  ],
  'dsb-sc': [
    {
      label: 'Balanced Modulator (Locked)',
      apply: (p) => ({
        implementation: 'balanced-modulator',
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
    {
      label: 'LO Phase Error (Δφ=60°)',
      apply: (p) => ({
        implementation: 'product-modulator',
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: (p.carrierPhaseDeg + 60) % 360,
      }),
    },
    {
      label: 'Quadrature Null (Δφ=90°)',
      apply: (p) => ({
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: (p.carrierPhaseDeg + 90) % 360,
      }),
    },
    {
      label: 'LO Frequency Offset (+16 Hz)',
      apply: (p) => ({
        loFreqHz: p.carrierFreqHz + 16,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
  ],
  ssb: [
    {
      label: 'Phasing USB (Locked)',
      apply: (p) => ({
        implementation: 'phasing-method',
        ssbSideband: 'usb',
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
    {
      label: 'Filter LSB (Sharp BPF)',
      apply: (p) => ({
        implementation: 'filter-method',
        ssbSideband: 'lsb',
        ssbFilterBwHz: 140,
        ssbFilterSharpness: 12,
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
    {
      label: 'Filter LSB (Wide Skirt Leakage)',
      apply: (p) => ({
        implementation: 'filter-method',
        ssbSideband: 'lsb',
        ssbFilterBwHz: 140,
        ssbFilterSharpness: 60,
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: p.carrierPhaseDeg,
      }),
    },
    {
      label: 'Hilbert Phase Distortion (Δφ=45°)',
      apply: (p) => ({
        implementation: 'phasing-method',
        messageWaveform: 'triangle',
        loFreqHz: p.carrierFreqHz,
        loPhaseDeg: (p.carrierPhaseDeg + 45) % 360,
      }),
    },
  ],
  nbfm: [
    {
      label: 'Armstrong NBFM (β=0.25)',
      apply: (p) => ({
        implementation: 'armstrong-indirect',
        demodulator: 'quadrature-discriminator',
        fmDeviationHz: Math.max(4, Math.round(0.25 * p.messageFreqHz)),
      }),
    },
    {
      label: 'Slope Detector (Direct VCO)',
      apply: (p) => ({
        implementation: 'direct-vco',
        demodulator: 'slope-detector',
        fmDeviationHz: Math.max(4, Math.round(0.3 * p.messageFreqHz)),
      }),
    },
    {
      label: 'Large β Armstrong Distortion',
      apply: (p) => ({
        implementation: 'armstrong-indirect',
        demodulator: 'quadrature-discriminator',
        fmDeviationHz: Math.max(24, Math.round(0.75 * p.messageFreqHz)),
      }),
    },
  ],
  wbfm: [
    {
      label: 'Armstrong ×8 (β=4.0)',
      apply: (p) => ({
        implementation: 'armstrong-multiplier',
        wbfmMultiplierN: 8,
        demodulator: 'limiter-discriminator',
        fmDeviationHz: Math.round(4.0 * p.messageFreqHz),
      }),
    },
    {
      label: 'PLL FM Demodulator (β=5.0)',
      apply: (p) => ({
        implementation: 'direct-vco-wideband',
        demodulator: 'pll-fm-demod',
        fmDeviationHz: Math.round(5.0 * p.messageFreqHz),
        pllLoopBwHz: 420,
      }),
    },
    {
      label: 'Narrow PLL Slew Limit',
      apply: (p) => ({
        implementation: 'direct-vco-wideband',
        demodulator: 'pll-fm-demod',
        fmDeviationHz: Math.round(5.0 * p.messageFreqHz),
        pllLoopBwHz: 90,
      }),
    },
  ],
  pm: [
    {
      label: 'Direct PM (Δθ=1.8 rad)',
      apply: (p) => ({
        implementation: 'direct-phase-mod',
        demodulator: 'phase-discriminator',
        pmSensitivityRadPerV: 1.8 / Math.max(0.2, p.messageAmpV),
        loFreqHz: p.carrierFreqHz,
      }),
    },
    {
      label: 'Diff + FM Equivalence',
      apply: (p) => ({
        implementation: 'differentiator-fm',
        demodulator: 'fm-integrator-demod',
        pmSensitivityRadPerV: 1.8 / Math.max(0.2, p.messageAmpV),
        loFreqHz: p.carrierFreqHz,
      }),
    },
  ],
};

export function ModulationSchemeLabPanel({
  compactMobileMode = false,
}: ModulationSchemeLabPanelProps) {
  const [config, setConfig] = useState<ModulationSchemeLabConfig>(() =>
    createDefaultSchemeLabConfig('am')
  );
  const [activeProbe, setActiveProbe] = useState<ProbeNodeId>('modulated');

  const schemeMeta = SCHEME_CATALOG[config.scheme];
  const result = useMemo(() => runModulationSchemeLab(config), [config]);

  const updateConfig = (patch: Partial<ModulationSchemeLabConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectScheme = (nextScheme: SchemeId) => {
    setConfig((prev) => switchSchemeConfig(prev, nextScheme));
  };

  // Keep AM physical coupling intuitive: changing Am or Ac keeps ka fixed unless user moves mu directly
  const impliedKa =
    (config.amModIndex * config.carrierAmpV) / Math.max(0.1, config.messageAmpV);

  const handleAmMessageAmpChange = (nextAm: number) => {
    if (config.scheme === 'am') {
      const nextMu = Math.min(2.0, Math.max(0.05, (impliedKa * nextAm) / config.carrierAmpV));
      updateConfig({ messageAmpV: nextAm, amModIndex: Number(nextMu.toFixed(2)) });
    } else {
      updateConfig({ messageAmpV: nextAm });
    }
  };

  const handleAmCarrierAmpChange = (nextAc: number) => {
    if (config.scheme === 'am') {
      const nextMu = Math.min(2.0, Math.max(0.05, (impliedKa * config.messageAmpV) / nextAc));
      updateConfig({ carrierAmpV: nextAc, amModIndex: Number(nextMu.toFixed(2)) });
    } else {
      updateConfig({ carrierAmpV: nextAc });
    }
  };

  const handleCarrierFreqChange = (nextFc: number) => {
    // Sync LO frequency automatically if it was previously locked to fc
    const wasLocked = Math.abs(config.loFreqHz - config.carrierFreqHz) < 1;
    updateConfig({
      carrierFreqHz: nextFc,
      ...(wasLocked ? { loFreqHz: nextFc } : {}),
    });
  };

  const isCoherentScheme =
    (config.scheme === 'am' && config.demodulator === 'coherent-detector') ||
    config.scheme === 'dsb-sc' ||
    config.scheme === 'ssb';

  const scenarios = SCHEME_SCENARIOS[config.scheme];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Scheme Selection & Implementation/Demodulator Architecture */}
      <div className="ml-card rounded-2xl border p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl">
            <h2 className="ml-h2">Modulation &amp; Demodulation Scheme Analysis</h2>
            <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)]">
              Select an analog modulation family, configure its modulator topology and demodulator architecture, and probe waveforms and spectra across every stage.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfig(createDefaultSchemeLabConfig(config.scheme))}
            className="ml-btn-secondary whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Reset Scheme</span>
          </button>
        </div>

        {/* 6 Modulation Schemes */}
        <div className="space-y-2">
          <div className="font-mono text-xs font-semibold text-[var(--ml-text-muted)]">
            1. Modulation Scheme
          </div>
          <div
            className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6"
            role="tablist"
            aria-label="Select analog modulation scheme"
          >
            {SCHEME_ORDER.map((id) => {
              const meta = SCHEME_CATALOG[id];
              const active = config.scheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectScheme(id)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer min-h-[44px] ${
                    active
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                      : 'ml-panel border-[var(--ml-border)] text-[var(--ml-text-primary)] hover:border-[var(--ml-border-strong)]'
                  }`}
                >
                  <div className="text-xs sm:text-sm whitespace-nowrap truncate">{meta.shortName}</div>
                </button>
              );
            })}
          </div>
          <p className="ml-body-sm text-[var(--ml-text-secondary)] pt-0.5">
            {schemeMeta.summary}
          </p>
        </div>

        {/* Scheme-Specific Modulation Implementation & Demodulation Technique */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-2.5">
            <div className="font-mono text-xs font-semibold text-[var(--ml-text-muted)]">
              2. Modulation Implementation ({schemeMeta.shortName})
            </div>
            <div className="space-y-2">
              {schemeMeta.implementations.map((impl) => {
                const selected = config.implementation === impl.id;
                return (
                  <button
                    key={impl.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateConfig({ implementation: impl.id as SchemeImplId })}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-border-strong)]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                      {impl.label}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--ml-text-muted)] leading-relaxed">
                      {impl.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-2.5">
            <div className="font-mono text-xs font-semibold text-[var(--ml-text-muted)]">
              3. Demodulation Technique ({schemeMeta.shortName})
            </div>
            <div className="space-y-2">
              {schemeMeta.demodulators.map((demod) => {
                const selected = config.demodulator === demod.id;
                return (
                  <button
                    key={demod.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateConfig({ demodulator: demod.id as SchemeDemodId })}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-border-strong)]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                      {demod.label}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--ml-text-muted)] leading-relaxed">
                      {demod.summary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Guided Regimes / Operating Scenarios for the Active Scheme */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="font-mono text-xs text-[var(--ml-text-muted)] mr-1">
            Quick Regimes:
          </span>
          {scenarios.map((sc) => (
            <button
              key={sc.label}
              type="button"
              onClick={() => updateConfig(sc.apply(config))}
              className="ml-btn-secondary !min-h-[34px] !px-3 !py-1 !text-xs whitespace-nowrap"
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Interactive Block Diagram */}
      <SchemeBlockDiagram
        config={config}
        nodes={result.blockDiagramNodes}
        probes={result.probes}
        activeProbe={activeProbe}
        onSelectProbe={setActiveProbe}
        compactMobileMode={compactMobileMode}
      />

      {/* 3. Main Two-Zone Workbench: Stage & Plots + Scheme-Specific Control Deck */}
      <div className="grid gap-5 xl:grid-cols-12 items-start">
        {/* Left / Top Zone: Plots + Diagnostic + Equations */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          <ModulationSchemeCharts
            config={config}
            result={result}
            activeProbe={activeProbe}
            onSelectProbe={setActiveProbe}
            compactMobileMode={compactMobileMode}
          />

          {/* Diagnostic Analysis Banner (Non-hue-only: explicit icon + label) */}
          <div
            role="status"
            className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-3 ${
              result.diagnosticTone === 'warning'
                ? 'border-amber-500/45 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100'
                : result.diagnosticTone === 'info'
                  ? 'border-[var(--ml-indigo)]/40 bg-[var(--ml-indigo-soft)] text-[var(--ml-text-primary)]'
                  : 'border-emerald-600/35 bg-emerald-50/75 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-100'
            }`}
          >
            {result.diagnosticTone === 'warning' ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            ) : result.diagnosticTone === 'info' ? (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ml-indigo-text)]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            )}
            <div className="space-y-1 min-w-0">
              <div className="font-display text-sm sm:text-base font-semibold">
                {result.diagnosticTitle}
              </div>
              <p className="text-xs sm:text-sm leading-relaxed opacity-90">
                {result.diagnosticDetail}
              </p>
            </div>
          </div>

          {/* Quantitative Metrics Grid */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
            <h3 className="ml-h3">System Performance &amp; Spectral Metrics</h3>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              <div className="ml-panel rounded-xl border p-3">
                <div className="text-xs text-[var(--ml-text-muted)]">RF Bandwidth</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ml-text-primary)]">
                  {result.metrics.bandwidthHz.toFixed(0)} Hz
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ml-text-muted)]">
                  {result.metrics.bandwidthStartHz.toFixed(0)}–{result.metrics.bandwidthEndHz.toFixed(0)} Hz
                </div>
              </div>

              <div className="ml-panel rounded-xl border p-3">
                <div className="text-xs text-[var(--ml-text-muted)]">Total Tx Power</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ml-text-primary)]">
                  {result.metrics.txPowerW.toFixed(2)} W
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ml-text-muted)]">
                  Eff: {result.metrics.powerEfficiencyPct.toFixed(1)}%
                </div>
              </div>

              <div className="ml-panel rounded-xl border p-3">
                <div className="text-xs text-[var(--ml-text-muted)]">
                  {config.scheme === 'ssb'
                    ? 'Sideband Suppression'
                    : config.scheme === 'dsb-sc'
                      ? 'Carrier Suppression'
                      : config.scheme === 'am'
                        ? 'Modulation Index μ'
                        : config.scheme === 'pm'
                          ? 'Peak Phase Dev Δθ'
                          : 'FM Index β'}
                </div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ml-text-primary)]">
                  {config.scheme === 'ssb'
                    ? `${result.metrics.unwantedSidebandSuppressionDb.toFixed(1)} dB`
                    : config.scheme === 'dsb-sc'
                      ? `${result.metrics.carrierSuppressionDb.toFixed(1)} dB`
                      : config.scheme === 'am'
                        ? `${config.amModIndex.toFixed(2)}`
                        : config.scheme === 'pm'
                          ? `${result.metrics.peakPhaseDevRad.toFixed(2)} rad`
                          : `${result.metrics.modulationIndexOrBeta.toFixed(2)}`}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ml-text-muted)]">
                  {config.scheme === 'am'
                    ? result.metrics.amRegime === 'under'
                      ? 'Under-modulated'
                      : result.metrics.amRegime === 'critical'
                        ? '100% Critical'
                        : 'Overmodulated'
                    : config.scheme === 'nbfm' || config.scheme === 'wbfm'
                      ? `Δf = ${result.metrics.peakFreqDevHz.toFixed(0)} Hz`
                      : config.scheme === 'pm'
                        ? `Δf_pk ≈ ${result.metrics.peakFreqDevHz.toFixed(0)} Hz`
                        : `Pc = ${result.metrics.carrierPowerW.toFixed(2)} W`}
                </div>
              </div>

              <div className="ml-panel rounded-xl border p-3">
                <div className="text-xs text-[var(--ml-text-muted)]">Recovery Fidelity</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ml-text-primary)]">
                  ρ = {result.metrics.recoveryCorrelation.toFixed(3)}
                </div>
                <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--ml-text-muted)]">
                  NRMSE: {result.metrics.recoveryNrmsePct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Active Governing Formula */}
            <div className="ml-plot rounded-xl border px-4 py-3 overflow-x-auto">
              <div className="text-xs font-mono text-[var(--ml-accent-text)] mb-1">
                {result.activeEquationLabel}
              </div>
              <MathFormula latex={result.activeEquationLatex} displayMode />
            </div>

            {/* Bessel Sideband Table for FM Modes */}
            {result.metrics.besselOrders && result.metrics.besselOrders.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-mono font-semibold text-[var(--ml-text-muted)]">
                  Bessel Spectral Sideband Components Jₙ(β = {result.metrics.modulationIndexOrBeta.toFixed(2)})
                </div>
                <div className="overflow-x-auto rounded-xl border border-[var(--ml-border)]">
                  <table className="w-full text-left font-mono text-xs tabular-nums">
                    <thead className="bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]">
                      <tr>
                        <th className="px-3 py-2">Order n</th>
                        <th className="px-3 py-2">Jₙ(β)</th>
                        <th className="px-3 py-2">Lower (fc − n·fm)</th>
                        <th className="px-3 py-2">Upper (fc + n·fm)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ml-border-subtle)] text-[var(--ml-text-primary)]">
                      {result.metrics.besselOrders.map((row) => (
                        <tr key={row.n}>
                          <td className="px-3 py-1.5 font-semibold">n = {row.n}</td>
                          <td className="px-3 py-1.5">{row.jn.toFixed(4)}</td>
                          <td className="px-3 py-1.5">{row.freqLowerHz.toFixed(0)} Hz</td>
                          <td className="px-3 py-1.5">{row.freqUpperHz.toFixed(0)} Hz</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right / Bottom Zone: Scheme-Specific Parameter Control Deck */}
        <div className="xl:col-span-4 space-y-4">
          {/* Message Signal Controls */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <h3 className="ml-h3">Message Signal m(t)</h3>
            <div>
              <label
                htmlFor="scheme-lab-waveform"
                className="block text-xs font-medium text-[var(--ml-text-secondary)]"
              >
                Message Waveform
              </label>
              <select
                id="scheme-lab-waveform"
                value={config.messageWaveform}
                onChange={(e) =>
                  updateConfig({ messageWaveform: e.target.value as LabMessageWaveform })
                }
                className="ml-select mt-1.5 w-full"
              >
                <option value="sine">Pure Sinusoid cos(2πfmt)</option>
                <option value="two-tone">Two-Tone (fm + 2fm)</option>
                <option value="triangle">Triangular Wave</option>
                <option value="square">Band-Limited Square Wave</option>
              </select>
            </div>

            <ParameterSlider
              label="Message Amplitude (Am)"
              value={config.messageAmpV}
              min={0.2}
              max={2.5}
              step={0.1}
              defaultValue={1.0}
              unit="V"
              precision={1}
              onChange={handleAmMessageAmpChange}
            />

            <ParameterSlider
              label="Message Frequency (fm)"
              value={config.messageFreqHz}
              min={20}
              max={100}
              step={4}
              defaultValue={40}
              unit="Hz"
              precision={0}
              onChange={(val) => updateConfig({ messageFreqHz: val })}
            />
          </div>

          {/* Carrier & Modulation Parameters */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <h3 className="ml-h3">Modulator &amp; Carrier Parameters</h3>

            <ParameterSlider
              label="Carrier Amplitude (Ac)"
              value={config.carrierAmpV}
              min={0.5}
              max={4.0}
              step={0.1}
              defaultValue={2.0}
              unit="V"
              precision={1}
              onChange={handleAmCarrierAmpChange}
            />

            <ParameterSlider
              label="Carrier Frequency (fc)"
              value={config.carrierFreqHz}
              min={400}
              max={2000}
              step={40}
              defaultValue={1000}
              unit="Hz"
              precision={0}
              onChange={handleCarrierFreqChange}
            />

            <ParameterSlider
              label="Initial Carrier Phase (φc)"
              value={config.carrierPhaseDeg}
              min={-180}
              max={180}
              step={15}
              defaultValue={0}
              unit="°"
              precision={0}
              onChange={(val) => updateConfig({ carrierPhaseDeg: val })}
            />

            {config.scheme === 'am' && (
              <>
                <ParameterSlider
                  label="AM Modulation Index (μ)"
                  value={config.amModIndex}
                  min={0.1}
                  max={2.0}
                  step={0.05}
                  defaultValue={0.65}
                  precision={2}
                  hint={`Implied sensitivity ka = ${impliedKa.toFixed(2)} V⁻¹ (μ = ka·Am/Ac)`}
                  onChange={(val) => updateConfig({ amModIndex: val })}
                />
              </>
            )}

            {config.scheme === 'ssb' && (
              <>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--ml-text-secondary)]">
                    Selected Sideband
                  </div>
                  <div className="ml-segmented !grid grid-cols-2 w-full">
                    {(
                      [
                        { id: 'usb', label: 'Upper (USB)' },
                        { id: 'lsb', label: 'Lower (LSB)' },
                      ] as const
                    ).map((sb) => (
                      <button
                        key={sb.id}
                        type="button"
                        aria-pressed={config.ssbSideband === sb.id}
                        data-active={config.ssbSideband === sb.id}
                        onClick={() => updateConfig({ ssbSideband: sb.id })}
                        className="ml-segmented-tab w-full"
                      >
                        {sb.label}
                      </button>
                    ))}
                  </div>
                </div>

                {config.implementation === 'filter-method' && (
                  <>
                    <ParameterSlider
                      label="Sideband BPF Bandwidth"
                      value={config.ssbFilterBwHz}
                      min={40}
                      max={320}
                      step={10}
                      defaultValue={140}
                      unit="Hz"
                      precision={0}
                      onChange={(val) => updateConfig({ ssbFilterBwHz: val })}
                    />
                    <ParameterSlider
                      label="BPF Transition Skirt Width"
                      value={config.ssbFilterSharpness}
                      min={8}
                      max={80}
                      step={4}
                      defaultValue={16}
                      unit="Hz"
                      precision={0}
                      hint="Wider transition skirt leaks residual unwanted sideband."
                      onChange={(val) => updateConfig({ ssbFilterSharpness: val })}
                    />
                  </>
                )}
              </>
            )}

            {config.scheme === 'nbfm' && (
              <ParameterSlider
                label="Peak Frequency Deviation (Δf)"
                value={config.fmDeviationHz}
                min={4}
                max={36}
                step={2}
                defaultValue={12}
                unit="Hz"
                precision={0}
                hint={`NBFM index β = Δf / fm = ${(config.fmDeviationHz / Math.max(1, config.messageFreqHz)).toFixed(2)}`}
                onChange={(val) => updateConfig({ fmDeviationHz: val })}
              />
            )}

            {config.scheme === 'wbfm' && (
              <>
                <ParameterSlider
                  label="Peak Frequency Deviation (Δf)"
                  value={config.fmDeviationHz}
                  min={40}
                  max={400}
                  step={10}
                  defaultValue={160}
                  unit="Hz"
                  precision={0}
                  hint={`WBFM index β = Δf / fm = ${(config.fmDeviationHz / Math.max(1, config.messageFreqHz)).toFixed(2)}`}
                  onChange={(val) => updateConfig({ fmDeviationHz: val })}
                />
                {config.implementation === 'armstrong-multiplier' && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[var(--ml-text-secondary)]">
                      Frequency Multiplier Factor (×N)
                    </div>
                    <div className="ml-segmented !grid grid-cols-4 w-full">
                      {([4, 8, 12, 16] as const).map((mult) => (
                        <button
                          key={mult}
                          type="button"
                          aria-pressed={config.wbfmMultiplierN === mult}
                          data-active={config.wbfmMultiplierN === mult}
                          onClick={() => updateConfig({ wbfmMultiplierN: mult })}
                          className="ml-segmented-tab w-full"
                        >
                          ×{mult}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {config.scheme === 'pm' && (
              <ParameterSlider
                label="Phase Sensitivity (kp)"
                value={config.pmSensitivityRadPerV}
                min={0.2}
                max={4.0}
                step={0.1}
                defaultValue={1.8}
                unit="rad/V"
                precision={1}
                hint={`Peak phase deviation Δθ = kp·Am = ${(config.pmSensitivityRadPerV * config.messageAmpV).toFixed(2)} rad`}
                onChange={(val) => updateConfig({ pmSensitivityRadPerV: val })}
              />
            )}
          </div>

          {/* Demodulator-Specific Controls */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <h3 className="ml-h3">Demodulator Parameters</h3>

            {config.scheme === 'am' && config.demodulator === 'envelope-detector' && (
              <ParameterSlider
                label="RC Time Constant (τ = RC)"
                value={config.envelopeRcMs}
                min={0.2}
                max={20.0}
                step={0.2}
                defaultValue={4.5}
                unit="ms"
                precision={1}
                hint={`Carrier period Tc = ${(1000 / config.carrierFreqHz).toFixed(2)} ms · Message period Tm = ${(1000 / config.messageFreqHz).toFixed(1)} ms`}
                onChange={(val) => updateConfig({ envelopeRcMs: val })}
              />
            )}

            {(isCoherentScheme ||
              (config.scheme === 'pm' && config.demodulator === 'phase-discriminator')) && (
              <>
                <ParameterSlider
                  label="Local Oscillator Frequency (f_LO)"
                  value={config.loFreqHz}
                  min={Math.max(200, config.carrierFreqHz - 60)}
                  max={config.carrierFreqHz + 60}
                  step={2}
                  defaultValue={config.carrierFreqHz}
                  unit="Hz"
                  precision={0}
                  hint={`Offset Δf = f_LO − fc = ${config.loFreqHz - config.carrierFreqHz} Hz`}
                  onChange={(val) => updateConfig({ loFreqHz: val })}
                />
                {isCoherentScheme && (
                  <ParameterSlider
                    label="Local Oscillator Phase (φ_LO)"
                    value={config.loPhaseDeg}
                    min={-180}
                    max={180}
                    step={5}
                    defaultValue={0}
                    unit="°"
                    precision={0}
                    hint={`Phase mismatch Δφ = ${(((config.loPhaseDeg - config.carrierPhaseDeg + 540) % 360) - 180).toFixed(0)}°`}
                    onChange={(val) => updateConfig({ loPhaseDeg: val })}
                  />
                )}
              </>
            )}

            {config.scheme === 'wbfm' && config.demodulator === 'pll-fm-demod' && (
              <ParameterSlider
                label="PLL Loop Bandwidth"
                value={config.pllLoopBwHz}
                min={60}
                max={700}
                step={20}
                defaultValue={320}
                unit="Hz"
                precision={0}
                hint="Controls how rapidly the PLL VCO tracks wideband frequency swings."
                onChange={(val) => updateConfig({ pllLoopBwHz: val })}
              />
            )}

            {!(config.scheme === 'am' && config.demodulator === 'envelope-detector') && (
              <>
                <ParameterSlider
                  label="Post-Detection LPF Cutoff"
                  value={config.lpfCutoffHz}
                  min={40}
                  max={500}
                  step={10}
                  defaultValue={180}
                  unit="Hz"
                  precision={0}
                  onChange={(val) => updateConfig({ lpfCutoffHz: val })}
                />

                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-[var(--ml-text-secondary)]">
                    Butterworth LPF Roll-Off Order
                  </div>
                  <div className="ml-segmented !grid grid-cols-3 w-full">
                    {([1, 2, 4] as const).map((ord) => (
                      <button
                        key={ord}
                        type="button"
                        aria-pressed={config.lpfOrder === ord}
                        data-active={config.lpfOrder === ord}
                        onClick={() => updateConfig({ lpfOrder: ord })}
                        className="ml-segmented-tab w-full"
                      >
                        {ord === 1 ? '1st Order' : ord === 2 ? '2nd Order' : '4th Order'}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
