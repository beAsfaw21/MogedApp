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

const MAIN_CHAIN_BLOCKS: Array<{
  id: SuperhetBlockId;
  shortTitle: string;
  role: string;
}> = [
  { id: 'antenna-rf', shortTitle: '1. Antenna / RF', role: 'Multi-station' },
  { id: 'rf-preselector', shortTitle: '2. RF Preselector', role: 'Image reject' },
  { id: 'rf-amplifier', shortTitle: '3. RF LNA', role: 'Low-NF gain' },
  { id: 'mixer', shortTitle: '4. Mixer', role: 'f_in ± f_LO' },
  { id: 'if-filter', shortTitle: '5. IF Filter', role: 'Selectivity' },
  { id: 'if-amplifier', shortTitle: '6. IF Amp', role: 'AGC gain' },
  { id: 'detector', shortTitle: '7. Detector', role: 'Demodulate' },
  { id: 'baseband-output', shortTitle: '8. Baseband Out', role: 'Audio m̂(t)' },
];

export function SuperhetReceiverLabPanel({
  compactMobileMode = false,
}: SuperhetReceiverLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<SuperhetConfig>(() => createDefaultSuperhetConfig());
  const [selectedBlock, setSelectedBlock] = useState<SuperhetBlockId>('mixer');
  const [controlTab, setControlTab] = useState<'tuning' | 'filters' | 'stages'>('tuning');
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
      setSelectedBlock('rf-preselector');
      setControlTab('filters');
    } else if (presetId === 'agc-fading') {
      setSelectedBlock('agc-loop');
      setControlTab('stages');
    }
  };

  const div = result.rfFreqDivisor;
  const unit = result.rfFreqAxisLabel;
  const stage = result.stages[selectedBlock];

  // Tune status badge (icon + text, never hue alone)
  const statusInfo = !result.isTunedToStation
    ? {
        label: `MISTUNED (${result.tuningErrorKhz > 0 ? '+' : ''}${(result.tuningErrorKhz / div).toFixed(2)} ${unit})`,
        Icon: AlertTriangle,
        cls: 'border-amber-600/40 bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300',
      }
    : result.imageLeakageRatio > 0.35
      ? {
          label: 'IMAGE INTERFERENCE PRESENT',
          Icon: AlertTriangle,
          cls: 'border-rose-600/40 bg-rose-50/70 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300',
        }
      : {
          label: 'TUNED & SELECTIVE',
          Icon: CheckCircle2,
          cls: 'border-emerald-600/35 bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300',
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

  const freqToX = (fKhz: number) => padL + (Math.max(0, Math.min(maxFreqKhz, fKhz)) / maxFreqKhz) * plotW;
  const dbToY = (db: number) =>
    padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

  const buildSpecPath = (pick: (p: (typeof specPoints)[number]) => number) =>
    specPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${freqToX(p.freqKhz).toFixed(1)} ${dbToY(pick(p)).toFixed(1)}`)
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
    switch (selectedBlock) {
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
    <div className="space-y-4">
      {/* Header & Presets */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Superheterodyne Receiver Design & Analysis Simulator
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Inspect RF preselection, LO mixing (f_in ± f_LO), image-frequency vulnerability (f_RF ± 2·f_IF), IF selectivity, AGC, and cascaded Friis Noise Figure.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold tabular-nums ${statusInfo.cls}`}>
              <statusInfo.Icon className="w-3.5 h-3.5" />
              {statusInfo.label}
            </span>
            <button
              type="button"
              onClick={() => setConfig(createDefaultSuperhetConfig())}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Presets & Experiments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {SUPERHET_PRESETS.map((preset) => {
            const active = config.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  active
                    ? 'border-sky-600 bg-sky-50/80 dark:border-sky-500 dark:bg-sky-950/35'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                    {preset.title}
                  </span>
                  <span className="text-[10px] font-medium text-sky-700 dark:text-sky-300">
                    {preset.badge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  {preset.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Clickable Block Diagram */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Interactive Receiver Architecture (Click any stage to inspect signal & parameters)
          </div>
          <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            f_RF={(config.desiredRfKhz / div).toFixed(2)} {unit} · f_LO={(result.effectiveLoKhz / div).toFixed(2)} {unit} · f_IF={(config.ifFreqKhz / div).toFixed(3)} {unit} · f_img={(result.imageFreqKhz / div).toFixed(2)} {unit}
          </div>
        </div>

        {/* Main Forward Signal Chain */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {MAIN_CHAIN_BLOCKS.map((blk) => {
            const active = selectedBlock === blk.id;
            const metrics = result.stages[blk.id];
            return (
              <button
                key={blk.id}
                type="button"
                onClick={() => setSelectedBlock(blk.id)}
                className={`text-left rounded-lg border p-2 transition-colors ${
                  active
                    ? 'border-sky-600 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/45'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {blk.shortTitle}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {blk.role}
                </div>
                <div className="mt-1 text-[10px] font-mono tabular-nums text-sky-700 dark:text-sky-300">
                  {metrics.gainDb >= 0 ? `+${metrics.gainDb.toFixed(1)}` : metrics.gainDb.toFixed(1)} dB
                </div>
              </button>
            );
          })}
        </div>

        {/* Auxiliary Feedback & Injection Blocks: LO & AGC */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(['local-oscillator', 'agc-loop'] as SuperhetBlockId[]).map((auxId) => {
            const active = selectedBlock === auxId;
            const metrics = result.stages[auxId];
            return (
              <button
                key={auxId}
                type="button"
                onClick={() => setSelectedBlock(auxId)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-amber-600 bg-amber-50/85 dark:border-amber-400 dark:bg-amber-950/35'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/35 hover:border-slate-400'
                }`}
              >
                <div>
                  <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                    {metrics.title}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {metrics.subtitle}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums text-amber-700 dark:text-amber-300">
                  {auxId === 'local-oscillator'
                    ? `${(result.effectiveLoKhz / div).toFixed(3)} ${unit}`
                    : result.agcActive
                      ? `-${result.agcAttenuationDb.toFixed(1)} dB`
                      : config.agcEnabled
                        ? '0.0 dB (Standby)'
                        : 'Bypassed'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Inspector Bar */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-2xl">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Stage Inspector: {stage.title} — <span className="font-normal text-slate-600 dark:text-slate-300">{stage.subtitle}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{stage.summaryNote}</p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-right font-mono text-xs tabular-nums">
            <div>
              <div className="text-[10px] text-slate-500">Center</div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {(stage.centerFreqKhz / div).toFixed(2)} {unit}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Gain / NF</div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {stage.gainDb >= 0 ? `+${stage.gainDb.toFixed(1)}` : stage.gainDb.toFixed(1)} / {stage.noiseFigureDb.toFixed(1)} dB
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Out Power</div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {stage.outputPowerDbm.toFixed(1)} dBm
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace: Controls + Charts */}
      <div className={`grid gap-4 ${compactMobileMode ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
        {/* Controls Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-4'} rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3`}>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'tuning', label: 'Tuning & RF' },
              { id: 'filters', label: 'Filters & Image' },
              { id: 'stages', label: 'Stages & AGC' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setControlTab(t.id as typeof controlTab)}
                className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                  controlTab === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {controlTab === 'tuning' && (
            <div className="space-y-3">
              {/* Manual RF / IF entry */}
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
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
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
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
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono tabular-nums"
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
                <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  LO Injection Side
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['high-side', 'low-side'] as SuperhetLoSide[]).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, loSide: side }))}
                      className={`rounded border py-1.5 px-2 text-[11px] font-medium ${
                        config.loSide === side
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {side === 'high-side' ? 'High-Side (f_RF + f_IF)' : 'Low-Side (|f_RF − f_IF|)'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 pt-1">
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
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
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
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
                  >
                    <option value="am">AM (DSB-LC)</option>
                    <option value="dsb-sc">DSB-SC</option>
                    <option value="ssb">SSB-USB</option>
                    <option value="fm">FM</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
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
                    className="mt-1 w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs"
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
              <div className="rounded-lg border border-rose-300/60 dark:border-rose-700/60 bg-rose-50/40 dark:bg-rose-950/20 p-2.5 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-rose-900 dark:text-rose-200">
                  <span>Image Frequency Interferer ({(result.imageFreqKhz / div).toFixed(2)} {unit})</span>
                  <input
                    type="checkbox"
                    checked={config.imageEnabled}
                    onChange={(e) => updateConfig((p) => ({ ...p, imageEnabled: e.target.checked }))}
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
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <span>Adjacent-Channel Station</span>
                  <input
                    type="checkbox"
                    checked={config.adjacentEnabled}
                    onChange={(e) =>
                      updateConfig((p) => ({ ...p, adjacentEnabled: e.target.checked }))
                    }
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
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <span>RF Preselector Filter</span>
                  <input
                    type="checkbox"
                    checked={config.rfPreselectorEnabled}
                    onChange={(e) =>
                      updateConfig((p) => ({ ...p, rfPreselectorEnabled: e.target.checked }))
                    }
                  />
                </label>
                {config.rfPreselectorEnabled && (
                  <>
                    <div className="grid grid-cols-3 gap-1">
                      {(['butterworth', 'chebyshev', 'idealized'] as SuperhetFilterTopology[]).map(
                        (top) => (
                          <button
                            key={top}
                            type="button"
                            onClick={() => updateConfig((p) => ({ ...p, rfFilterTopology: top }))}
                            className={`rounded border py-1 text-[10px] font-medium capitalize ${
                              config.rfFilterTopology === top
                                ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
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
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  IF Bandpass Filter (Fixed @ {(config.ifFreqKhz / div).toFixed(2)} {unit})
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['butterworth', 'chebyshev', 'idealized'] as SuperhetFilterTopology[]).map(
                    (top) => (
                      <button
                        key={top}
                        type="button"
                        onClick={() => updateConfig((p) => ({ ...p, ifFilterTopology: top }))}
                        className={`rounded border py-1 text-[10px] font-medium capitalize ${
                          config.ifFilterTopology === top
                            ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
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

          {controlTab === 'stages' && (
            <div className="space-y-3">
              <ParameterSlider
                label="RF LNA Gain"
                value={config.rfAmpGainDb}
                min={0}
                max={30}
                step={0.5}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, rfAmpGainDb: v }))}
              />
              <ParameterSlider
                label="RF LNA Noise Figure"
                value={config.rfAmpNfDb}
                min={0.5}
                max={12}
                step={0.2}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, rfAmpNfDb: v }))}
              />
              <ParameterSlider
                label="Mixer Conversion Loss"
                value={config.mixerLossDb}
                min={3}
                max={12}
                step={0.5}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, mixerLossDb: v }))}
              />
              <ParameterSlider
                label="IF Amplifier Max Gain"
                value={config.ifAmpMaxGainDb}
                min={20}
                max={75}
                step={1}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, ifAmpMaxGainDb: v }))}
              />
              <ParameterSlider
                label="IF Amplifier Noise Figure"
                value={config.ifAmpNfDb}
                min={1}
                max={14}
                step={0.5}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, ifAmpNfDb: v }))}
              />
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <span>Automatic Gain Control (AGC)</span>
                  <input
                    type="checkbox"
                    checked={config.agcEnabled}
                    onChange={(e) => updateConfig((p) => ({ ...p, agcEnabled: e.target.checked }))}
                  />
                </label>
                {config.agcEnabled && (
                  <ParameterSlider
                    label="AGC Target Output Level"
                    value={config.agcTargetDbm}
                    min={-25}
                    max={2}
                    step={1}
                    unit=" dBm"
                    onChange={(v) => updateConfig((p) => ({ ...p, agcTargetDbm: v }))}
                  />
                )}
              </div>
              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>Thermal Channel Noise ({config.noiseTempK} K)</span>
                <input
                  type="checkbox"
                  checked={config.channelNoiseEnabled}
                  onChange={(e) =>
                    updateConfig((p) => ({ ...p, channelNoiseEnabled: e.target.checked }))
                  }
                />
              </label>
            </div>
          )}

          {/* Core Superhet Equations */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5 space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Mixer & Image Identity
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
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Activity className="w-3.5 h-3.5 text-sky-600" />
                  RF-to-IF Spectrum Evolution (dBm vs Frequency [{unit}])
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Watch how the RF preselector suppresses f_image before the mixer produces sum & difference IF products.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={showRfInSpec} onChange={(e) => setShowRfInSpec(e.target.checked)} />
                  RF In
                </label>
                <label className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={showPreselectSpec} onChange={(e) => setShowPreselectSpec(e.target.checked)} />
                  Post-Preselector
                </label>
                <label className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={showMixerSpec} onChange={(e) => setShowMixerSpec(e.target.checked)} />
                  Mixer Out
                </label>
                <label className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                  <input type="checkbox" checked={showIfSpec} onChange={(e) => setShowIfSpec(e.target.checked)} />
                  IF Filtered
                </label>
              </div>
            </div>

            <svg viewBox={`0 0 ${specW} ${specH}`} className="w-full h-auto overflow-visible">
              {/* Grid lines */}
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

              {/* Key Frequency Markers */}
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

              {/* Filter passband envelopes */}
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

              {/* X axis labels */}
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

          {/* 2. Synchronized Time-Domain Node Plot & Baseband Recovery Plot */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Crosshair className="w-3.5 h-3.5 text-sky-600" />
                Time-Domain Stage Waveform & Baseband Recovery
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
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 p-2.5">
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  Stage Signal: {stage.title}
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
              <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 p-2.5">
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Original m(t) vs Recovered m̂(t)
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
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

          {/* 3. Cascaded System Performance Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {[
              {
                label: 'Cascaded NF',
                value: `${result.cascadedNfDb.toFixed(2)} dB`,
                sub: 'Friis formula',
              },
              {
                label: 'Total Gain',
                value: `${result.totalChainGainDb.toFixed(1)} dB`,
                sub: result.agcActive ? `AGC -${result.agcAttenuationDb.toFixed(1)} dB` : 'Nominal',
              },
              {
                label: 'Image Rejection (IRR)',
                value: `${result.totalImageRejectionRatioDb.toFixed(1)} dB`,
                sub: `Preselect ${result.imagePreselectorRejectionDb.toFixed(1)} dB`,
              },
              {
                label: 'Adjacent Rejection',
                value: `${result.adjacentTotalRejectionDb.toFixed(1)} dB`,
                sub: `Δf = ${config.adjacentOffsetKhz} kHz`,
              },
              {
                label: 'Dynamic Range (SFDR)',
                value: `${result.sfdrDb.toFixed(1)} dB`,
                sub: `IIP3 ${result.cascadedIip3Dbm.toFixed(1)} dBm`,
              },
              {
                label: 'Output SNR',
                value: `${result.outputSnrDb.toFixed(1)} dB`,
                sub: `LO ratio ${result.loTuningRatioHigh.toFixed(2)}:1 (Hi)`,
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-2.5"
              >
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </div>
                <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                  {card.value}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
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
