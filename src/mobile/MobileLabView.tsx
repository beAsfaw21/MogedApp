import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Compass,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { BroadcastExperimentPanel } from '../components/lab/experiments/BroadcastExperimentPanel';
import { OpticalExperimentPanel } from '../components/lab/experiments/OpticalExperimentPanel';
import { RadarExperimentPanel } from '../components/lab/experiments/RadarExperimentPanel';
import { SatelliteExperimentPanel } from '../components/lab/experiments/SatelliteExperimentPanel';
import { SdrExperimentPanel } from '../components/lab/experiments/SdrExperimentPanel';
import { WirelessMimoExperimentPanel } from '../components/lab/experiments/WirelessMimoExperimentPanel';
import { MathFormula } from '../components/ui/MathFormula';
import { IQPhasorPlot } from '../components/visualizations/IQPhasorPlot';
import {
  getTraceCatalog,
  OscilloscopePlot,
  type TraceKey,
} from '../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../components/visualizations/SpectrumPlot';
import {
  ALL_EXPERIMENT_DEFINITIONS,
  APPLICATION_EXPERIMENT_REGISTRY,
} from '../content/experiments/experimentRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import { useChartTheme } from '../context/ThemeContext';
import type { ExternalLabPresetPayload } from '../features/lab/InteractiveLabView';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../simulation-engine/engine';
import {
  buildPresetSimulationState,
  createInitialExperimentParams,
  getActiveModulationLatex,
  getDemodMismatchReason,
  getRecommendedDemodulator,
  LAB_PRESET_LABELS,
  type GuideMetadata,
  type LabPresetId,
} from '../simulation-engine/labPresets';
import type {
  ApplicationExperimentId,
  ExperimentParamsById,
} from '../types/experiments';
import type {
  DemodulationScheme,
  ModulationScheme,
  SimulationConfig,
  WaveformType,
} from '../types/simulation';

interface MobileLabViewProps {
  externalPreset?: ExternalLabPresetPayload | null;
  activeExperimentId?: ApplicationExperimentId | null;
  experimentParamOverrides?: Record<string, unknown> | null;
  unknownExperimentId?: string | null;
  experimentLaunchNonce?: number;
  onSelectExperiment?: (id: ApplicationExperimentId) => void;
  onExitExperiment?: () => void;
  onBackToApplications?: () => void;
  onDismissUnknownExperiment?: () => void;
  onNavigate?: NavigateFn;
}

type PlotStageTab = 'oscilloscope' | 'spectrum' | 'iq';
type SheetTab = 'source' | 'txrx' | 'channel';

export function MobileLabView({
  externalPreset,
  activeExperimentId = null,
  experimentParamOverrides = null,
  unknownExperimentId = null,
  experimentLaunchNonce = 0,
  onSelectExperiment,
  onExitExperiment,
  onBackToApplications,
  onDismissUnknownExperiment,
}: MobileLabViewProps) {
  const palette = useChartTheme();
  const traceCatalog = useMemo(() => getTraceCatalog(palette), [palette]);
  const [experimentParamsById, setExperimentParamsById] = useState<ExperimentParamsById>(
    () => {
      const base = createInitialExperimentParams();
      if (activeExperimentId && experimentParamOverrides) {
        return {
          ...base,
          [activeExperimentId]: {
            ...base[activeExperimentId],
            ...experimentParamOverrides,
          },
        };
      }
      return base;
    }
  );
  const [isAdvancedMode, setIsAdvancedMode] = useState(false);

  useEffect(() => {
    if (!activeExperimentId) return;
    if (experimentLaunchNonce === 0 && !experimentParamOverrides) return;
    setExperimentParamsById((prev) => ({
      ...prev,
      [activeExperimentId]: {
        ...APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId].defaultParams,
        ...(experimentParamOverrides ?? {}),
      },
    }));
  }, [activeExperimentId, experimentLaunchNonce, experimentParamOverrides]);

  const [config, setConfig] = useState<SimulationConfig>(() =>
    createDefaultSimulationConfig()
  );
  const [visibleTraces, setVisibleTraces] = useState<TraceKey[]>([
    'transmitted',
    'envelope',
    'demodulated',
  ]);
  const [activePreset, setActivePreset] = useState<LabPresetId>('am-linear');
  const [plotTab, setPlotTab] = useState<PlotStageTab>('oscilloscope');
  const [guide, setGuide] = useState<GuideMetadata>(() => buildPresetSimulationState('am-linear').guide);
  const [loadedFromApp, setLoadedFromApp] = useState<string | null>(null);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [controlsSheetOpen, setControlsSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<SheetTab>('txrx');

  useEffect(() => {
    if (!externalPreset) return;
    const p = externalPreset.preset;
    const next = createDefaultSimulationConfig();
    next.source.waveform = p.waveform;
    next.source.frequencyHz = p.frequencyHz;
    if (p.dutyCycle !== undefined) next.source.dutyCycle = p.dutyCycle;
    if (p.harmonicsCount !== undefined) next.source.harmonicsCount = p.harmonicsCount;
    next.txRx.modulation = p.modulation;
    next.txRx.demodulation = p.demodulation;
    if (p.amModulationIndex !== undefined) next.txRx.amModulationIndex = p.amModulationIndex;
    if (p.fmBeta !== undefined) next.txRx.fmBeta = p.fmBeta;
    if (p.pmDeviationRad !== undefined) next.txRx.pmDeviationRad = p.pmDeviationRad;
    if (p.localOscPhaseErrorDeg !== undefined) {
      next.txRx.localOscPhaseErrorDeg = p.localOscPhaseErrorDeg;
    }
    if (p.carrierFrequencyHz !== undefined) next.txRx.carrierFrequencyHz = p.carrierFrequencyHz;
    if (p.attenuationDb !== undefined) next.channel.attenuationDb = p.attenuationDb;
    next.channel.awgnEnabled = p.awgnEnabled;
    next.channel.snrDb = p.snrDb;
    next.channel.multipathEnabled = Boolean(p.multipathEnabled);

    setConfig(next);
    setActivePreset('custom');
    setLoadedFromApp(externalPreset.sourceAppTitle);
    setGuide({ title: p.title, description: p.guide });
    setSheetTab(
      p.initialTab && p.initialTab !== 'all' ? p.initialTab : 'txrx'
    );

    if (p.modulation === 'baseband') {
      setVisibleTraces(['message', 'fourierApprox']);
    } else if (p.modulation === 'am') {
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
    } else if (p.awgnEnabled) {
      setVisibleTraces(['received', 'message', 'demodulated']);
    } else {
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
    }
  }, [externalPreset]);

  useEffect(() => {
    if (!controlsSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setControlsSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controlsSheetOpen]);

  const effectiveConfig = useMemo(() => ensureAdequateSampling(config), [config]);
  const result = useMemo(() => runSimulation(effectiveConfig), [effectiveConfig]);

  const applyPreset = (id: Exclude<LabPresetId, 'custom'>) => {
    const state = buildPresetSimulationState(id);
    setActivePreset(id);
    setLoadedFromApp(null);
    setGuide(state.guide);
    setConfig(state.config);
    setVisibleTraces(state.visibleTraces);
    if (state.tab !== 'all') setSheetTab(state.tab);
  };

  const toggleTrace = (key: TraceKey) => {
    setVisibleTraces((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((k) => k !== key)
          : prev
        : [...prev, key]
    );
  };

  const updateSource = (patch: Partial<SimulationConfig['source']>) => {
    setActivePreset('custom');
    setConfig((prev) => ({ ...prev, source: { ...prev.source, ...patch } }));
  };

  const updateTxRx = (patch: Partial<SimulationConfig['txRx']>) => {
    setActivePreset('custom');
    setConfig((prev) => ({ ...prev, txRx: { ...prev.txRx, ...patch } }));
  };

  const updateChannel = (patch: Partial<SimulationConfig['channel']>) => {
    setActivePreset('custom');
    setConfig((prev) => ({ ...prev, channel: { ...prev.channel, ...patch } }));
  };

  const computedMaxDisplayFreqHz = useMemo(() => {
    if (effectiveConfig.txRx.modulation === 'baseband') {
      return Math.max(600, Math.min(2400, effectiveConfig.source.frequencyHz * 12));
    }
    const targetEnd = Math.max(
      result.measurements.bandwidthEndHz,
      effectiveConfig.txRx.carrierFrequencyHz + 320
    );
    return Math.min(
      result.measurements.nyquistLimitHz ?? 4096,
      Math.max(1200, Math.ceil((targetEnd + 240) / 200) * 200)
    );
  }, [
    effectiveConfig.txRx.modulation,
    effectiveConfig.txRx.carrierFrequencyHz,
    effectiveConfig.source.frequencyHz,
    result.measurements.bandwidthEndHz,
    result.measurements.nyquistLimitHz,
  ]);

  const demodMismatch = getDemodMismatchReason(
    config.txRx.modulation,
    config.txRx.demodulation
  );
  const optimalDemod = getRecommendedDemodulator(config.txRx.modulation);
  const activeFormula = getActiveModulationLatex(config.txRx.modulation);

  const updateExperimentParams = <TId extends ApplicationExperimentId>(
    id: TId,
    next: ExperimentParamsById[TId]
  ) => {
    setExperimentParamsById((prev) => ({ ...prev, [id]: next }));
  };

  const resetActiveExperimentToDefaults = () => {
    if (!activeExperimentId) return;
    setExperimentParamsById((prev) => ({
      ...prev,
      [activeExperimentId]: {
        ...APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId].defaultParams,
      },
    }));
  };

  // Guided Application Experiment View
  if (activeExperimentId) {
    const activeExperiment = APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId];
    return (
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onExitExperiment?.()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white shadow-2xs text-slate-700 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3.5 text-sm font-semibold dark:text-slate-200 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>General Lab</span>
          </button>

          <div className="flex items-center gap-1.5">
            {onBackToApplications && (
              <button
                type="button"
                onClick={onBackToApplications}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white shadow-2xs text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3.5 text-sm font-semibold dark:text-cyan-300 cursor-pointer"
              >
                App Guides
              </button>
            )}
            <button
              type="button"
              onClick={resetActiveExperimentToDefaults}
              aria-label="Reset experiment defaults"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white shadow-2xs text-slate-600 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3 text-sm dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Horizontal Guided Lab Picker */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {ALL_EXPERIMENT_DEFINITIONS.map((exp) => {
            const active = exp.experimentId === activeExperimentId;
            return (
              <button
                key={exp.experimentId}
                type="button"
                onClick={() => onSelectExperiment?.(exp.experimentId)}
                className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
                }`}
              >
                {exp.domain}
              </button>
            );
          })}
        </div>

        {/* Compact Experiment Header */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <div className="font-mono text-sm text-cyan-700 dark:text-cyan-400">
                {activeExperiment.domain}
              </div>
              <h1 className="mt-1 font-display text-[26px] font-bold text-slate-900 dark:text-white leading-[1.18]">
                {activeExperiment.experimentTitle}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setIsAdvancedMode((v) => !v)}
              className={`min-h-[42px] rounded-xl border px-3 py-1.5 text-sm font-semibold shrink-0 cursor-pointer ${
                isAdvancedMode
                  ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500 dark:bg-cyan-500/15 dark:text-cyan-300'
                  : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-300'
              }`}
            >
              {isAdvancedMode ? 'Advanced' : 'Beginner'}
            </button>
          </div>
          <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            {activeExperiment.beginnerOverview}
          </p>
        </div>

        {activeExperimentId === 'satellite-telemetry' && (
          <SatelliteExperimentPanel
            params={experimentParamsById['satellite-telemetry']}
            onChange={(next) => updateExperimentParams('satellite-telemetry', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
        {activeExperimentId === 'pulse-doppler-radar' && (
          <RadarExperimentPanel
            params={experimentParamsById['pulse-doppler-radar']}
            onChange={(next) => updateExperimentParams('pulse-doppler-radar', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
        {activeExperimentId === 'optical-fiber' && (
          <OpticalExperimentPanel
            params={experimentParamsById['optical-fiber']}
            onChange={(next) => updateExperimentParams('optical-fiber', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
        {activeExperimentId === 'massive-mimo' && (
          <WirelessMimoExperimentPanel
            params={experimentParamsById['massive-mimo']}
            onChange={(next) => updateExperimentParams('massive-mimo', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
        {activeExperimentId === 'radio-broadcasting' && (
          <BroadcastExperimentPanel
            params={experimentParamsById['radio-broadcasting']}
            onChange={(next) => updateExperimentParams('radio-broadcasting', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
        {activeExperimentId === 'sdr' && (
          <SdrExperimentPanel
            params={experimentParamsById.sdr}
            onChange={(next) => updateExperimentParams('sdr', next)}
            isAdvancedMode={isAdvancedMode}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {unknownExperimentId && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/45 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 p-3.5 text-sm dark:text-amber-100 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <span>
              Experiment &ldquo;{unknownExperimentId}&rdquo; not found. Loaded General Signal Lab.
            </span>
            {onDismissUnknownExperiment && (
              <button
                type="button"
                onClick={onDismissUnknownExperiment}
                className="min-h-[40px] shrink-0 rounded-lg border border-amber-500/40 px-3 text-sm font-semibold cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Action & Guided Lab Launcher */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[26px] font-bold leading-[1.18] tracking-tight text-slate-900 dark:text-white">
            Signal Engineering Lab
          </h1>
          <p className="mt-1 text-sm leading-snug text-slate-600 dark:text-slate-300">
            {loadedFromApp ? `Preset: ${loadedFromApp}` : guide.title}
          </p>
        </div>

        <button
          type="button"
          onClick={() => applyPreset('am-linear')}
          aria-label="Reset lab defaults"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white shadow-2xs text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3 text-sm font-semibold dark:text-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Horizontal Presets Strip */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="group"
        aria-label="Signal lab presets"
      >
        {LAB_PRESET_LABELS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className={`min-h-[42px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activePreset === p.id
                ? 'border-cyan-700 bg-cyan-700 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
            }`}
          >
            {p.shortLabel}
          </button>
        ))}
      </div>

      {/* Guided Labs Quick Switcher */}
      {onSelectExperiment && (
        <label className="flex min-h-[46px] w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white shadow-2xs text-slate-800 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3.5 text-base dark:text-slate-200">
          <Compass className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
          <select
            value=""
            aria-label="Launch guided application experiment"
            onChange={(e) => {
              if (e.target.value) {
                onSelectExperiment(e.target.value as ApplicationExperimentId);
              }
            }}
            className="w-full bg-transparent text-base font-medium text-cyan-700 dark:text-cyan-300 focus:outline-none cursor-pointer"
          >
            <option value="" disabled className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
              Switch to Guided System Lab (6)...
            </option>
            {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
              <option
                key={exp.experimentId}
                value={exp.experimentId}
                className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100"
              >
                {exp.experimentTitle}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Demodulator Mismatch Alert */}
      {demodMismatch && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 rounded-xl border border-amber-500/45 bg-amber-50 text-amber-900 dark:bg-amber-500/10 p-3.5 text-sm leading-relaxed dark:text-amber-100"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{demodMismatch}</span>
          </div>
          <button
            type="button"
            onClick={() => updateTxRx({ demodulation: optimalDemod })}
            className="min-h-[40px] shrink-0 rounded-lg bg-amber-600 text-white dark:bg-amber-400 px-3 text-sm font-semibold dark:text-slate-950 cursor-pointer"
          >
            Fix
          </button>
        </div>
      )}

      {/* LIVE STAGE FIRST: Tabbed Plots */}
      <section aria-label="Live signal plots" className="space-y-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-1">
          {(
            [
              { id: 'oscilloscope', label: 'Oscilloscope' },
              { id: 'spectrum', label: 'Spectrum' },
              { id: 'iq', label: 'I/Q Phasor' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlotTab(tab.id)}
              className={`min-h-[42px] rounded-lg px-2 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                plotTab === tab.id
                  ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {plotTab === 'oscilloscope' && (
          <>
            <OscilloscopePlot
              samples={result.samples}
              visibleTraces={visibleTraces}
              windowCycles={260}
              heightClass="h-56"
            />
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {traceCatalog.map((tr) => {
                const active = visibleTraces.includes(tr.key);
                return (
                  <button
                    key={tr.key}
                    type="button"
                    onClick={() => toggleTrace(tr.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/60 dark:bg-cyan-500/15 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: tr.color }}
                      aria-hidden="true"
                    />
                    <span>{tr.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {plotTab === 'spectrum' && (
          <SpectrumPlot
            spectrum={result.spectrum}
            carrierFreqHz={effectiveConfig.txRx.carrierFrequencyHz}
            carsonBandwidthHz={result.measurements.carsonBandwidthHz}
            bandwidthStartHz={result.measurements.bandwidthStartHz}
            bandwidthEndHz={result.measurements.bandwidthEndHz}
            maxDisplayFreqHz={computedMaxDisplayFreqHz}
            heightClass="h-56"
          />
        )}

        {plotTab === 'iq' && (
          <IQPhasorPlot
            trajectory={result.iqTrajectory}
            heightClass="h-60"
          />
        )}

        {/* Compact 4-Metric Telemetry Strip */}
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-3.5 text-sm">
          <div>
            <div className="text-[13px] text-slate-500 dark:text-slate-400">Output SINAD</div>
            <div className="font-mono text-base font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {Number.isFinite(result.measurements.outputSinadDb)
                ? `${result.measurements.outputSinadDb.toFixed(1)} dB`
                : 'Clean'}
            </div>
          </div>
          <div>
            <div className="text-[13px] text-slate-500 dark:text-slate-400">Occupied BW</div>
            <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {result.measurements.occupiedBandwidthHz.toFixed(0)} Hz
            </div>
          </div>
          <div>
            <div className="text-[13px] text-slate-500 dark:text-slate-400">Mod Efficiency</div>
            <div className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {(result.measurements.modulationEfficiencyPct ?? 100).toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-[13px] text-slate-500 dark:text-slate-400">Peak Tx Amp</div>
            <div className="font-mono text-base font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {result.measurements.peakTxAmplitudeV.toFixed(2)} V
            </div>
          </div>
        </div>
      </section>

      {/* Essential Quick Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[19px] font-bold text-slate-900 dark:text-white">
            Essential Controls
          </h2>
          <button
            type="button"
            onClick={() => setControlsSheetOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-500 px-3.5 py-2 text-sm font-semibold dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>All Parameters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="mobile-lab-mod"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Modulation
            </label>
            <select
              id="mobile-lab-mod"
              value={config.txRx.modulation}
              onChange={(e) => {
                const mod = e.target.value as ModulationScheme;
                updateTxRx({
                  modulation: mod,
                  demodulation: getRecommendedDemodulator(mod),
                });
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#070b16] px-2.5 text-base font-medium dark:text-slate-100"
            >
              <option value="baseband" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Baseband</option>
              <option value="am" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Conventional AM</option>
              <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">DSB-SC</option>
              <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">SSB-USB</option>
              <option value="ssb-lsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">SSB-LSB</option>
              <option value="vsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">VSB</option>
              <option value="fm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">FM (Angle)</option>
              <option value="pm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">PM (Angle)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="mobile-lab-wave"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Waveform
            </label>
            <select
              id="mobile-lab-wave"
              value={config.source.waveform}
              onChange={(e) =>
                updateSource({ waveform: e.target.value as WaveformType })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#070b16] px-2.5 text-base font-medium dark:text-slate-100"
            >
              <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Sine Wave</option>
              <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
              <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Pulse Train</option>
            </select>
          </div>
        </div>

        {/* Context-aware primary parameter slider */}
        {config.txRx.modulation === 'am' && (
          <div>
            <div className="flex justify-between text-sm">
              <label htmlFor="mobile-lab-mu" className="text-slate-700 dark:text-slate-300">
                AM Modulation Index (μ)
              </label>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  config.txRx.amModulationIndex > 1
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-cyan-700 dark:text-cyan-300'
                }`}
              >
                {config.txRx.amModulationIndex.toFixed(2)}
              </span>
            </div>
            <input
              id="mobile-lab-mu"
              type="range"
              min={0.1}
              max={1.6}
              step={0.05}
              value={config.txRx.amModulationIndex}
              onChange={(e) =>
                updateTxRx({ amModulationIndex: Number(e.target.value) })
              }
              className="moged-slider mt-2 w-full"
            />
          </div>
        )}

        {config.txRx.modulation === 'fm' && (
          <div>
            <div className="flex justify-between text-sm">
              <label htmlFor="mobile-lab-beta" className="text-slate-700 dark:text-slate-300">
                FM Modulation Index (β)
              </label>
              <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                {config.txRx.fmBeta.toFixed(2)}
              </span>
            </div>
            <input
              id="mobile-lab-beta"
              type="range"
              min={0.2}
              max={6.0}
              step={0.1}
              value={config.txRx.fmBeta}
              onChange={(e) => updateTxRx({ fmBeta: Number(e.target.value) })}
              className="moged-slider mt-2 w-full"
            />
          </div>
        )}

        {config.txRx.modulation === 'pm' && (
          <div>
            <div className="flex justify-between text-sm">
              <label htmlFor="mobile-lab-pm" className="text-slate-700 dark:text-slate-300">
                PM Phase Deviation (rad)
              </label>
              <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                {config.txRx.pmDeviationRad.toFixed(2)} rad
              </span>
            </div>
            <input
              id="mobile-lab-pm"
              type="range"
              min={0.2}
              max={4.5}
              step={0.1}
              value={config.txRx.pmDeviationRad}
              onChange={(e) =>
                updateTxRx({ pmDeviationRad: Number(e.target.value) })
              }
              className="moged-slider mt-2 w-full"
            />
          </div>
        )}

        <div>
          <div className="flex items-center justify-between text-sm">
            <label className="inline-flex min-h-[44px] items-center gap-2.5 text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.channel.awgnEnabled}
                onChange={(e) =>
                  updateChannel({ awgnEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
              />
              <span>Channel AWGN Noise</span>
            </label>
            <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {config.channel.awgnEnabled
                ? `${config.channel.snrDb.toFixed(0)} dB`
                : 'Off'}
            </span>
          </div>
          {config.channel.awgnEnabled && (
            <input
              type="range"
              aria-label="Channel SNR in dB"
              min={0}
              max={35}
              step={1}
              value={config.channel.snrDb}
              onChange={(e) =>
                updateChannel({ snrDb: Number(e.target.value) })
              }
              className="moged-slider mt-2 w-full"
            />
          )}
        </div>
      </section>

      {/* Expandable Active Formula & Guide */}
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4">
        <button
          type="button"
          onClick={() => setFormulaOpen((v) => !v)}
          aria-expanded={formulaOpen}
          className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
        >
          <div className="min-w-0 pr-2">
            <div className="text-base font-semibold text-cyan-700 dark:text-cyan-300">
              {activeFormula.label}
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Equation &amp; Preset Notes
            </div>
          </div>
          {formulaOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          )}
        </button>
        {formulaOpen && (
          <div className="mt-3 space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
            <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800/80 dark:bg-[#050811] px-3 py-2.5">
              <MathFormula latex={activeFormula.latex} displayMode />
            </div>
            <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
              {guide.description}
            </p>
          </div>
        )}
      </div>

      {/* Expandable Bottom Sheet for All Secondary Parameters */}
      {controlsSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="All simulation parameters"
        >
          <button
            type="button"
            aria-label="Close parameters drawer"
            onClick={() => setControlsSheetOpen(false)}
            className="absolute inset-0 bg-slate-900/45 dark:bg-black/70 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-100 px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl space-y-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />

            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 className="font-display text-[20px] font-bold text-slate-900 dark:text-white">
                Simulation Parameters
              </h2>
              <button
                type="button"
                onClick={() => setControlsSheetOpen(false)}
                aria-label="Close"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#070b16] p-1">
              {(
                [
                  { id: 'source', label: 'Source' },
                  { id: 'txrx', label: 'Tx & Rx' },
                  { id: 'channel', label: 'Channel' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSheetTab(tab.id)}
                  className={`min-h-[42px] rounded-lg text-sm font-semibold cursor-pointer ${
                    sheetTab === tab.id
                      ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {sheetTab === 'source' && (
              <div className="space-y-4 text-sm">
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Message Frequency (fm)</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {config.source.frequencyHz} Hz
                    </span>
                  </div>
                  <input
                    type="range"
                    min={16}
                    max={128}
                    step={8}
                    value={config.source.frequencyHz}
                    onChange={(e) =>
                      updateSource({ frequencyHz: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Message Amplitude (Am)</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {config.source.amplitude.toFixed(1)} V
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={config.source.amplitude}
                    onChange={(e) =>
                      updateSource({ amplitude: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Fourier Harmonics (N)</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {config.source.harmonicsCount}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={35}
                    step={1}
                    value={config.source.harmonicsCount}
                    onChange={(e) =>
                      updateSource({ harmonicsCount: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </div>
            )}

            {sheetTab === 'txrx' && (
              <div className="space-y-4 text-sm">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-medium">
                    Demodulator Architecture
                  </label>
                  <select
                    value={config.txRx.demodulation}
                    onChange={(e) =>
                      updateTxRx({
                        demodulation: e.target.value as DemodulationScheme,
                      })
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#070b16] px-3 text-base dark:text-slate-100"
                  >
                    <option value="none" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Direct / LPF (Baseband)</option>
                    <option value="envelope" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Envelope Detector</option>
                    <option value="coherent" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Coherent LO Multiplier</option>
                    <option value="quadrature-fm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Quadrature FM Discriminator</option>
                    <option value="phase-pm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Unwrapped Phase Discriminator</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Carrier Frequency (fc)</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {config.txRx.carrierFrequencyHz} Hz
                    </span>
                  </div>
                  <input
                    type="range"
                    min={320}
                    max={1280}
                    step={64}
                    value={config.txRx.carrierFrequencyHz}
                    onChange={(e) =>
                      updateTxRx({ carrierFrequencyHz: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">LO Phase Sync Error (Δφ)</span>
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                      {config.txRx.localOscPhaseErrorDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={config.txRx.localOscPhaseErrorDeg}
                    onChange={(e) =>
                      updateTxRx({
                        localOscPhaseErrorDeg: Number(e.target.value),
                      })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </div>
            )}

            {sheetTab === 'channel' && (
              <div className="space-y-4 text-sm">
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-300">Path Attenuation</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {config.channel.attenuationDb} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={18}
                    step={1}
                    value={config.channel.attenuationDb}
                    onChange={(e) =>
                      updateChannel({ attenuationDb: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>

                <label className="flex min-h-[46px] items-center justify-between rounded-xl border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#070b16] px-3.5 dark:text-slate-200 cursor-pointer">
                  <span>Multipath Echo Fading</span>
                  <input
                    type="checkbox"
                    checked={config.channel.multipathEnabled}
                    onChange={(e) =>
                      updateChannel({ multipathEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={() => setControlsSheetOpen(false)}
              className="min-h-[48px] w-full rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-500 px-4 text-base font-semibold dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
