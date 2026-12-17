import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Radio,
  RefreshCw,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  createDefaultSuperhetConfig,
  runSuperhetReceiverLab,
  SUPERHET_PRESETS,
  type SuperhetBlockId,
  type SuperhetConfig,
  type SuperhetDetectorType,
  type SuperhetFilterTopology,
  type SuperhetLoSide,
  type SuperhetModulation,
} from '../../simulation-engine/superhetReceiverLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface SuperhetReceiverLabPanelProps {
  compactMobileMode?: boolean;
}

const WAVEFORM_NODE_OPTIONS: Array<{ id: SuperhetBlockId; label: string }> = [
  { id: 'antenna-rf', label: 'RF In' },
  { id: 'rf-preselector', label: 'Preselector' },
  { id: 'local-oscillator', label: 'LO' },
  { id: 'mixer', label: 'Mixer Out' },
  { id: 'if-filter', label: 'IF Filter' },
  { id: 'baseband-output', label: 'Demodulated' },
];

export function SuperhetReceiverLabPanel({
  compactMobileMode = false,
}: SuperhetReceiverLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<SuperhetConfig>(() => createDefaultSuperhetConfig());
  const [selectedNode, setSelectedNode] = useState<SuperhetBlockId>('mixer');
  const [controlTab, setControlTab] = useState<'tuning' | 'filters'>('tuning');
  const [showRfInSpec, setShowRfInSpec] = useState(true);
  const [showPreselectSpec, setShowPreselectSpec] = useState(true);
  const [showMixerSpec, setShowMixerSpec] = useState(true);
  const [showIfSpec, setShowIfSpec] = useState(true);

  const result = useMemo(() => runSuperhetReceiverLab(config), [config]);

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, result.basebandSamples.length),
    stepsPerSecond: 60,
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const cursorIdx =
    playback.mode === 'dynamic'
      ? Math.min(result.basebandSamples.length - 1, playback.cursorIndex)
      : null;

  const updateConfig = (updater: (prev: SuperhetConfig) => SuperhetConfig) => {
    setConfig((prev) => ({
      ...updater(prev),
      presetId: 'manual-custom',
    }));
  };

  const applyPreset = (presetId: string) => {
    const found = SUPERHET_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const base = createDefaultSuperhetConfig();
    const merged: SuperhetConfig = {
      ...base,
      ...found.patch,
      presetId: found.id,
    };
    setConfig(merged);
    if (presetId === 'image-experiment') {
      setSelectedNode('rf-preselector');
      setControlTab('filters');
    } else {
      setSelectedNode('mixer');
      setControlTab('tuning');
    }
  };

  const div = result.rfFreqDivisor;
  const unit = result.rfFreqAxisLabel;
  const stage = result.stages[selectedNode];

  const statusInfo = !result.isTunedToStation
    ? {
        label: `MISTUNED (${result.tuningErrorKhz > 0 ? '+' : ''}${(result.tuningErrorKhz / div).toFixed(2)} ${unit})`,
        Icon: AlertTriangle,
        cls: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
      }
    : result.imageLeakageRatio > 0.35
      ? {
          label: 'IMAGE INTERFERENCE PRESENT',
          Icon: AlertTriangle,
          cls: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        }
      : {
          label: 'TUNED & SELECTIVE',
          Icon: CheckCircle2,
          cls: 'border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        };

  // Spectrum SVG geometry
  const specW = 860;
  const specH = 260;
  const padL = 52;
  const padR = 18;
  const padT = 22;
  const padB = 34;
  const plotW = specW - padL - padR;
  const plotH = specH - padT - padB;

  const specPoints = result.spectrum;
  const maxFreqKhz = specPoints.length > 0 ? specPoints[specPoints.length - 1].freqKhz : 3000;
  const minDb = -130;
  const maxDb = 0;

  const freqToX = (fKhz: number) =>
    padL + (Math.max(0, Math.min(maxFreqKhz, fKhz)) / maxFreqKhz) * plotW;
  const dbToY = (db: number) =>
    padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

  const buildSpecPath = (pick: (p: (typeof specPoints)[number]) => number) =>
    specPoints
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${freqToX(p.freqKhz).toFixed(1)} ${dbToY(pick(p)).toFixed(1)}`
      )
      .join(' ');

  // Time-domain selected node waveform SVG
  const waveW = 420;
  const waveH = 190;
  const wPadL = 42;
  const wPadR = 12;
  const wPadT = 18;
  const wPadB = 26;
  const wPlotW = waveW - wPadL - wPadR;
  const wPlotH = waveH - wPadT - wPadB;

  const pickNodeSignal = (s: (typeof result.timeSamples)[number]): number => {
    switch (selectedNode) {
      case 'antenna-rf':
        return s.rfInput;
      case 'rf-preselector':
      case 'rf-amplifier':
        return s.rfFiltered;
      case 'local-oscillator':
        return s.loSignal;
      case 'mixer':
        return s.mixerOutput;
      case 'if-filter':
        return s.ifFiltered;
      case 'if-amplifier':
      case 'agc-loop':
        return s.agcOutput;
      case 'detector':
      case 'baseband-output':
        return s.recoveredMessage;
    }
  };

  const nodeSeries = result.timeSamples.slice(0, 260).map(pickNodeSignal);
  const nodeMaxAbs = Math.max(0.25, ...nodeSeries.map((v) => Math.abs(v))) * 1.12;
  const nodePath = nodeSeries
    .map((v, i) => {
      const x = wPadL + (i / Math.max(1, nodeSeries.length - 1)) * wPlotW;
      const y = wPadT + ((nodeMaxAbs - v) / (2 * nodeMaxAbs)) * wPlotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  // Baseband Original vs Recovered SVG
  const bbSamples = result.basebandSamples;
  const bbMaxAbs = Math.max(
    1.25,
    ...bbSamples.map((s) => Math.max(Math.abs(s.original), Math.abs(s.recovered)))
  );
  const bbX = (i: number) => wPadL + (i / Math.max(1, bbSamples.length - 1)) * wPlotW;
  const bbY = (v: number) => wPadT + ((bbMaxAbs - v) / (2 * bbMaxAbs)) * wPlotH;
  const origBbPath = bbSamples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${bbX(i).toFixed(1)} ${bbY(s.original).toFixed(1)}`)
    .join(' ');
  const recBbPath = bbSamples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${bbX(i).toFixed(1)} ${bbY(s.recovered).toFixed(1)}`)
    .join(' ');

  const isMhz = config.desiredRfKhz >= 5000;
  const rfMinSlider = isMhz ? 80000 : 500;
  const rfMaxSlider = isMhz ? 120000 : 1800;
  const rfStepSlider = isMhz ? 100 : 5;
  const ifMinSlider = isMhz ? 4000 : 200;
  const ifMaxSlider = isMhz ? 25000 : 900;
  const ifStepSlider = isMhz ? 100 : 5;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* Header & Presets */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <h3 className="ml-h3">
                Superheterodyne Frequency Conversion &amp; Selectivity Simulator
              </h3>
            </div>
            <p className="ml-body-sm mt-1">
              Explore RF preselection, high/low-side LO mixing (f_in ± f_LO), image-frequency interference (f_RF ± 2·f_IF), and fixed IF filtering.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono font-semibold tabular-nums ${statusInfo.cls}`}
            >
              <statusInfo.Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {statusInfo.label}
            </span>
            <button
              type="button"
              onClick={() => setConfig(createDefaultSuperhetConfig())}
              className="ml-btn-secondary !min-h-[34px] !px-2.5 !text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Live Frequency Plan Summary */}
        <div className="ml-plot flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-mono tabular-nums text-[var(--ml-text-body)]">
          <span>
            <strong className="text-[var(--ml-text-primary)]">f_RF:</strong>{' '}
            {(config.desiredRfKhz / div).toFixed(2)} {unit}
          </span>
          <span>
            <strong className="text-[var(--ml-accent-text)]">f_LO:</strong>{' '}
            {(result.effectiveLoKhz / div).toFixed(2)} {unit} ({config.loSide})
          </span>
          <span>
            <strong className="text-[var(--ml-text-primary)]">f_IF:</strong>{' '}
            {(config.ifFreqKhz / div).toFixed(3)} {unit}
          </span>
          <span>
            <strong className="text-rose-600 dark:text-rose-400">f_image:</strong>{' '}
            {(result.imageFreqKhz / div).toFixed(2)} {unit}
          </span>
        </div>

        {/* Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {SUPERHET_PRESETS.map((preset) => {
            const active = config.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]/70'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--ml-text-primary)]">
                    {preset.title}
                  </span>
                  <span className="text-[11px] font-mono font-medium text-[var(--ml-accent-text)]">
                    {preset.badge}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ml-text-muted)] mt-1 line-clamp-2">
                  {preset.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workspace: Controls (Tuning & Filters/Image) + Charts */}
      <div className={`grid gap-4 ${compactMobileMode ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
        {/* Controls Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-4'} ml-card rounded-2xl border p-4 space-y-3.5`}>
          <div className="ml-segmented grid w-full grid-cols-2">
            {(
              [
                { id: 'tuning', label: 'Tuning & LO Mixing' },
                { id: 'filters', label: 'Filters & Image' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-active={controlTab === t.id}
                onClick={() => setControlTab(t.id)}
                className="ml-segmented-tab !text-xs"
              >
                {t.label}
              </button>
            ))}
          </div>

          {controlTab === 'tuning' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--ml-text-body)]">
                    Station RF (kHz)
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    step={isMhz ? 100 : 10}
                    value={Math.round(config.desiredRfKhz)}
                    onChange={(e) => {
                      const v = Math.max(100, Number(e.target.value) || 1000);
                      updateConfig((p) => ({ ...p, desiredRfKhz: v }));
                    }}
                    className="ml-select mt-1 w-full font-mono text-xs tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--ml-text-body)]">
                    IF Center (kHz)
                  </span>
                  <input
                    type="number"
                    min={50}
                    max={100000}
                    step={5}
                    value={Math.round(config.ifFreqKhz)}
                    onChange={(e) => {
                      const v = Math.max(50, Number(e.target.value) || 455);
                      updateConfig((p) => ({ ...p, ifFreqKhz: v }));
                    }}
                    className="ml-select mt-1 w-full font-mono text-xs tabular-nums"
                  />
                </label>
              </div>

              <ParameterSlider
                label="Receiver Dial Tuning (f_tuned)"
                value={config.tunedRfKhz}
                min={rfMinSlider}
                max={rfMaxSlider}
                step={rfStepSlider}
                unit={` kHz (${(config.tunedRfKhz / div).toFixed(2)} ${unit})`}
                onChange={(v) => updateConfig((p) => ({ ...p, tunedRfKhz: v }))}
              />

              <ParameterSlider
                label="Intermediate Frequency (f_IF)"
                value={config.ifFreqKhz}
                min={ifMinSlider}
                max={ifMaxSlider}
                step={ifStepSlider}
                unit={` kHz (${(config.ifFreqKhz / div).toFixed(2)} ${unit})`}
                onChange={(v) => updateConfig((p) => ({ ...p, ifFreqKhz: v }))}
              />

              {/* High-side vs Low-side LO */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--ml-text-body)]">
                  LO Injection Side
                </div>
                <div className="ml-segmented grid w-full grid-cols-2">
                  {(['high-side', 'low-side'] as SuperhetLoSide[]).map((side) => (
                    <button
                      key={side}
                      type="button"
                      data-active={config.loSide === side}
                      onClick={() => updateConfig((p) => ({ ...p, loSide: side }))}
                      className="ml-segmented-tab !text-[11px]"
                    >
                      {side === 'high-side' ? 'High-Side (f_RF + f_IF)' : 'Low-Side (|f_RF − f_IF|)'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between text-xs text-[var(--ml-text-body)] pt-1 cursor-pointer">
                <span>Manual LO Override</span>
                <input
                  type="checkbox"
                  checked={config.manualLoOverride}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      manualLoOverride: e.target.checked,
                      manualLoFreqKhz: result.effectiveLoKhz,
                    }))
                  }
                  className="h-4 w-4 rounded border-[var(--ml-border-strong)] accent-[var(--ml-accent)]"
                />
              </label>
              {config.manualLoOverride && (
                <ParameterSlider
                  label="Manual LO Frequency"
                  value={config.manualLoFreqKhz}
                  min={Math.max(100, result.effectiveLoKhz * 0.5)}
                  max={result.effectiveLoKhz * 1.5}
                  step={isMhz ? 50 : 2}
                  unit=" kHz"
                  onChange={(v) => updateConfig((p) => ({ ...p, manualLoFreqKhz: v }))}
                />
              )}

              {/* Modulation & Detector */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="block">
                  <span className="text-xs font-medium text-[var(--ml-text-body)]">
                    Modulation
                  </span>
                  <select
                    value={config.modulation}
                    onChange={(e) => {
                      const mod = e.target.value as SuperhetModulation;
                      const det: SuperhetDetectorType =
                        mod === 'fm' ? 'fm-discriminator' : mod === 'am' ? 'envelope' : 'coherent';
                      updateConfig((p) => ({
                        ...p,
                        modulation: mod,
                        detectorType: det,
                        modulationIndex: mod === 'fm' ? 3.0 : 0.75,
                      }));
                    }}
                    className="ml-select mt-1 w-full !text-xs"
                  >
                    <option value="am">AM (DSB-LC)</option>
                    <option value="dsb-sc">DSB-SC</option>
                    <option value="ssb">SSB-USB</option>
                    <option value="fm">FM</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-[var(--ml-text-body)]">
                    Detector
                  </span>
                  <select
                    value={config.detectorType}
                    onChange={(e) =>
                      updateConfig((p) => ({
                        ...p,
                        detectorType: e.target.value as SuperhetDetectorType,
                      }))
                    }
                    className="ml-select mt-1 w-full !text-xs"
                  >
                    <option value="envelope">Envelope Detector</option>
                    <option value="coherent">Coherent Product</option>
                    <option value="fm-discriminator">FM Discriminator</option>
                  </select>
                </label>
              </div>

              <ParameterSlider
                label="Desired Station Level"
                value={config.desiredPowerDbm}
                min={-110}
                max={-20}
                step={1}
                unit=" dBm"
                onChange={(v) => updateConfig((p) => ({ ...p, desiredPowerDbm: v }))}
              />
            </div>
          )}

          {controlTab === 'filters' && (
            <div className="space-y-3">
              {/* Image Interferer Section */}
              <div className="ml-panel rounded-xl border p-3 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer">
                  <span>
                    Image Frequency Interferer ({(result.imageFreqKhz / div).toFixed(2)} {unit})
                  </span>
                  <input
                    type="checkbox"
                    checked={config.imageEnabled}
                    onChange={(e) => updateConfig((p) => ({ ...p, imageEnabled: e.target.checked }))}
                    className="h-4 w-4 accent-rose-600"
                  />
                </label>
                {config.imageEnabled && (
                  <ParameterSlider
                    label="Image Interferer Level"
                    value={config.imagePowerDbm}
                    min={-100}
                    max={-20}
                    step={1}
                    unit=" dBm"
                    onChange={(v) => updateConfig((p) => ({ ...p, imagePowerDbm: v }))}
                  />
                )}
              </div>

              {/* Adjacent Station */}
              <div className="ml-panel rounded-xl border p-3 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-[var(--ml-text-primary)] cursor-pointer">
                  <span>Adjacent-Channel Station</span>
                  <input
                    type="checkbox"
                    checked={config.adjacentEnabled}
                    onChange={(e) =>
                      updateConfig((p) => ({ ...p, adjacentEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--ml-accent)]"
                  />
                </label>
                {config.adjacentEnabled && (
                  <>
                    <ParameterSlider
                      label="Adjacent Offset (Δf)"
                      value={config.adjacentOffsetKhz}
                      min={isMhz ? 100 : 5}
                      max={isMhz ? 1500 : 120}
                      step={isMhz ? 50 : 5}
                      unit=" kHz"
                      onChange={(v) => updateConfig((p) => ({ ...p, adjacentOffsetKhz: v }))}
                    />
                    <ParameterSlider
                      label="Adjacent Level"
                      value={config.adjacentPowerDbm}
                      min={-100}
                      max={-20}
                      step={1}
                      unit=" dBm"
                      onChange={(v) => updateConfig((p) => ({ ...p, adjacentPowerDbm: v }))}
                    />
                  </>
                )}
              </div>

              {/* RF Preselector Filter */}
              <div className="ml-panel rounded-xl border p-3 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-[var(--ml-text-primary)] cursor-pointer">
                  <span>RF Preselector Filter</span>
                  <input
                    type="checkbox"
                    checked={config.rfPreselectorEnabled}
                    onChange={(e) =>
                      updateConfig((p) => ({ ...p, rfPreselectorEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--ml-accent)]"
                  />
                </label>
                {config.rfPreselectorEnabled && (
                  <>
                    <div className="ml-segmented grid w-full grid-cols-3">
                      {(['butterworth', 'chebyshev', 'idealized'] as SuperhetFilterTopology[]).map(
                        (top) => (
                          <button
                            key={top}
                            type="button"
                            data-active={config.rfFilterTopology === top}
                            onClick={() => updateConfig((p) => ({ ...p, rfFilterTopology: top }))}
                            className="ml-segmented-tab !py-1 !text-[11px] capitalize"
                          >
                            {top}
                          </button>
                        )
                      )}
                    </div>
                    <ParameterSlider
                      label="RF Preselector Order"
                      value={config.rfFilterOrder}
                      min={1}
                      max={8}
                      step={1}
                      onChange={(v) => updateConfig((p) => ({ ...p, rfFilterOrder: v }))}
                    />
                    <ParameterSlider
                      label="RF Preselector BW"
                      value={config.rfFilterBwKhz}
                      min={isMhz ? 500 : 20}
                      max={isMhz ? 12000 : 1200}
                      step={isMhz ? 250 : 10}
                      unit=" kHz"
                      onChange={(v) => updateConfig((p) => ({ ...p, rfFilterBwKhz: v }))}
                    />
                  </>
                )}
              </div>

              {/* IF Bandpass Filter */}
              <div className="ml-panel rounded-xl border p-3 space-y-2">
                <div className="text-xs font-semibold text-[var(--ml-text-primary)]">
                  IF Bandpass Filter (Fixed @ {(config.ifFreqKhz / div).toFixed(2)} {unit})
                </div>
                <div className="ml-segmented grid w-full grid-cols-3">
                  {(['butterworth', 'chebyshev', 'idealized'] as SuperhetFilterTopology[]).map(
                    (top) => (
                      <button
                        key={top}
                        type="button"
                        data-active={config.ifFilterTopology === top}
                        onClick={() => updateConfig((p) => ({ ...p, ifFilterTopology: top }))}
                        className="ml-segmented-tab !py-1 !text-[11px] capitalize"
                      >
                        {top}
                      </button>
                    )
                  )}
                </div>
                <ParameterSlider
                  label="IF Filter Order"
                  value={config.ifFilterOrder}
                  min={2}
                  max={8}
                  step={1}
                  onChange={(v) => updateConfig((p) => ({ ...p, ifFilterOrder: v }))}
                />
                <ParameterSlider
                  label="IF Passband Bandwidth"
                  value={config.ifFilterBwKhz}
                  min={isMhz ? 50 : 4}
                  max={isMhz ? 800 : 60}
                  step={isMhz ? 25 : 2}
                  unit=" kHz"
                  onChange={(v) => updateConfig((p) => ({ ...p, ifFilterBwKhz: v }))}
                />
              </div>
            </div>
          )}

          {/* Core Superhet Equations */}
          <div className="ml-plot rounded-xl border p-3 space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--ml-accent-text)]">
              Mixer &amp; Image Identity
            </div>
            <MathFormula
              latex="f_{\text{image}} = f_{\text{RF}} \pm 2f_{\text{IF}}, \quad |f_{\text{in}} - f_{\text{LO}}| = f_{\text{IF}}"
              displayMode={false}
            />
          </div>
        </div>

        {/* Charts Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-8'} space-y-4`}>
          {/* 1. Multi-Node RF/IF Spectrum Evolution */}
          <div className="ml-panel rounded-2xl border p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ml-text-primary)]">
                  <Activity className="w-3.5 h-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
                  RF-to-IF Spectrum Evolution (dBm vs Frequency [{unit}])
                </div>
                <p className="text-[11px] text-[var(--ml-text-muted)]">
                  Observe how the RF preselector suppresses f_image before the mixer produces sum &amp; difference IF products.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 text-[11px] text-[var(--ml-text-body)]">
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showRfInSpec}
                    onChange={(e) => setShowRfInSpec(e.target.checked)}
                  />
                  RF In
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPreselectSpec}
                    onChange={(e) => setShowPreselectSpec(e.target.checked)}
                  />
                  Post-Preselector
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showMixerSpec}
                    onChange={(e) => setShowMixerSpec(e.target.checked)}
                  />
                  Mixer Out
                </label>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showIfSpec}
                    onChange={(e) => setShowIfSpec(e.target.checked)}
                  />
                  IF Filtered
                </label>
              </div>
            </div>

            <div className="ml-plot rounded-xl border p-2">
              <svg viewBox={`0 0 ${specW} ${specH}`} className="w-full h-auto overflow-visible">
                {[-120, -90, -60, -30, 0].map((db) => (
                  <g key={db}>
                    <line
                      x1={padL}
                      x2={specW - padR}
                      y1={dbToY(db)}
                      y2={dbToY(db)}
                      stroke={chart.grid}
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 6}
                      y={dbToY(db) + 3}
                      textAnchor="end"
                      fontSize={10}
                      fill={chart.tick}
                      className="font-mono tabular-nums"
                    >
                      {db}
                    </text>
                  </g>
                ))}

                {[
                  { f: config.ifFreqKhz, label: 'f_IF', color: chart.traceDemod },
                  { f: config.desiredRfKhz, label: 'f_RF', color: chart.tracePrimary },
                  { f: result.effectiveLoKhz, label: 'f_LO', color: chart.carrierMarker },
                  ...(config.imageEnabled
                    ? [{ f: result.imageFreqKhz, label: 'f_img', color: '#e11d48' }]
                    : []),
                  { f: result.sumProductKhz, label: 'f_RF+f_LO', color: chart.traceSecondary },
                ].map((m) => {
                  if (m.f > maxFreqKhz) return null;
                  const x = freqToX(m.f);
                  return (
                    <g key={m.label}>
                      <line
                        x1={x}
                        x2={x}
                        y1={padT}
                        y2={specH - padB}
                        stroke={m.color}
                        strokeWidth={1}
                        strokeDasharray="4 3"
                        opacity={0.7}
                      />
                      <text
                        x={x}
                        y={padT - 5}
                        textAnchor="middle"
                        fontSize={9}
                        fill={m.color}
                        className="font-mono font-semibold"
                      >
                        {m.label}
                      </text>
                    </g>
                  );
                })}

                {config.rfPreselectorEnabled && (
                  <path
                    d={buildSpecPath((p) => p.rfPreselectorMagDb)}
                    fill="none"
                    stroke={chart.bwShadeStroke}
                    strokeWidth={1.25}
                    strokeDasharray="5 3"
                    opacity={0.75}
                  />
                )}

                {showRfInSpec && (
                  <path
                    d={buildSpecPath((p) => p.rfInputDbm)}
                    fill="none"
                    stroke={chart.traceSecondary}
                    strokeWidth={1.3}
                    opacity={0.65}
                  />
                )}
                {showPreselectSpec && (
                  <path
                    d={buildSpecPath((p) => p.rfFilteredDbm)}
                    fill="none"
                    stroke={chart.tracePrimary}
                    strokeWidth={1.6}
                  />
                )}
                {showMixerSpec && (
                  <path
                    d={buildSpecPath((p) => p.mixerOutDbm)}
                    fill="none"
                    stroke={chart.carrierMarker}
                    strokeWidth={1.5}
                    opacity={0.85}
                  />
                )}
                {showIfSpec && (
                  <path
                    d={buildSpecPath((p) => p.ifFilteredDbm)}
                    fill="none"
                    stroke={chart.traceDemod}
                    strokeWidth={2.0}
                  />
                )}

                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const fVal = (frac * maxFreqKhz) / div;
                  const x = padL + frac * plotW;
                  return (
                    <text
                      key={frac}
                      x={x}
                      y={specH - 10}
                      textAnchor="middle"
                      fontSize={10}
                      fill={chart.tick}
                      className="font-mono tabular-nums"
                    >
                      {fVal.toFixed(isMhz ? 1 : 0)} {unit}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* 2. Synchronized Time-Domain Stage Waveform & Baseband Recovery */}
          <div className="ml-panel rounded-2xl border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ml-text-primary)]">
                <Crosshair className="w-3.5 h-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
                Time-Domain Waveforms &amp; Baseband Recovery
              </div>
              <SimulationPlaybackBar
                mode={playback.mode}
                onModeChange={playback.setMode}
                isPlaying={playback.isPlaying}
                onTogglePlay={playback.togglePlay}
                onRestart={playback.restart}
                onStepBackward={() => playback.stepBackward(4)}
                onStepForward={() => playback.stepForward(4)}
                speed={playback.speed}
                onSpeedChange={playback.setSpeed}
                compact
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Left: Selected Stage Waveform */}
              <div className="ml-plot rounded-xl border p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-[var(--ml-text-primary)]">
                    Probe: {stage.title}
                  </span>
                  <select
                    aria-label="Select receiver waveform stage"
                    value={selectedNode}
                    onChange={(e) => setSelectedNode(e.target.value as SuperhetBlockId)}
                    className="ml-select !py-1 !px-2 !text-[11px]"
                  >
                    {WAVEFORM_NODE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <svg viewBox={`0 0 ${waveW} ${waveH}`} className="w-full h-auto">
                  <line
                    x1={wPadL}
                    x2={waveW - wPadR}
                    y1={wPadT + wPlotH / 2}
                    y2={wPadT + wPlotH / 2}
                    stroke={chart.grid}
                    strokeDasharray="3 3"
                  />
                  <path d={nodePath} fill="none" stroke={chart.tracePrimary} strokeWidth={1.6} />
                  <text x={wPadL} y={waveH - 6} fontSize={9} fill={chart.tick} className="font-mono">
                    0 ms
                  </text>
                  <text
                    x={waveW - wPadR}
                    y={waveH - 6}
                    textAnchor="end"
                    fontSize={9}
                    fill={chart.tick}
                    className="font-mono"
                  >
                    {(result.timeSamples[259]?.tMs ?? 0.4).toFixed(2)} ms
                  </text>
                </svg>
              </div>

              {/* Right: Original Message vs Recovered Output */}
              <div className="ml-plot rounded-xl border p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ml-text-primary)]">
                    Original m(t) vs Recovered m̂(t)
                  </span>
                  <span className="font-mono tabular-nums text-[var(--ml-accent-text)]">
                    r = {result.messageCorrelation.toFixed(3)}
                  </span>
                </div>
                <svg viewBox={`0 0 ${waveW} ${waveH}`} className="w-full h-auto">
                  <line
                    x1={wPadL}
                    x2={waveW - wPadR}
                    y1={bbY(0)}
                    y2={bbY(0)}
                    stroke={chart.grid}
                    strokeDasharray="3 3"
                  />
                  <path
                    d={origBbPath}
                    fill="none"
                    stroke={chart.traceMessage}
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <path d={recBbPath} fill="none" stroke={chart.traceDemod} strokeWidth={1.9} />
                  {cursorIdx !== null && (
                    <line
                      x1={bbX(cursorIdx)}
                      x2={bbX(cursorIdx)}
                      y1={wPadT}
                      y2={waveH - wPadB}
                      stroke={chart.carrierMarker}
                      strokeWidth={1.25}
                    />
                  )}
                  <text x={wPadL} y={waveH - 6} fontSize={9} fill={chart.tick} className="font-mono">
                    0 ms
                  </text>
                  <text
                    x={waveW - wPadR}
                    y={waveH - 6}
                    textAnchor="end"
                    fontSize={9}
                    fill={chart.tick}
                    className="font-mono"
                  >
                    {(bbSamples[bbSamples.length - 1]?.tMs ?? 4).toFixed(1)} ms
                  </text>
                </svg>
              </div>
            </div>
          </div>

          {/* 3. Key Receiver Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              {
                label: 'LO Tuning Ratio (Hi/Lo)',
                value: `${result.loTuningRatioHigh.toFixed(2)}:1 / ${result.loTuningRatioLow.toFixed(2)}:1`,
                sub: `${config.loSide === 'high-side' ? 'High-side' : 'Low-side'} LO`,
              },
              {
                label: 'Image Rejection (IRR)',
                value: `${result.totalImageRejectionRatioDb.toFixed(1)} dB`,
                sub: `Preselector ${result.imagePreselectorRejectionDb.toFixed(1)} dB`,
              },
              {
                label: 'Adjacent Rejection',
                value: `${result.adjacentTotalRejectionDb.toFixed(1)} dB`,
                sub: `Δf = ${config.adjacentOffsetKhz} kHz`,
              },
              {
                label: 'Output SNR',
                value: `${result.outputSnrDb.toFixed(1)} dB`,
                sub: `f_IF = ${(config.ifFreqKhz / div).toFixed(2)} ${unit}`,
              },
            ].map((card) => (
              <div key={card.label} className="ml-metric-tile">
                <div className="text-[10px] font-mono uppercase text-[var(--ml-text-muted)]">
                  {card.label}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                  {card.value}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-[var(--ml-text-muted)]">
                  {card.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
