import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { ModulationSchemeLabPanel } from '../components/lab/ModulationSchemeLabPanel';
import { SignalChainAnimator } from '../components/lab/SignalChainAnimator';
import { SimulationPlaybackBar } from '../components/lab/SimulationPlaybackBar';
import { BroadcastExperimentPanel } from '../components/lab/experiments/BroadcastExperimentPanel';
import { OpticalExperimentPanel } from '../components/lab/experiments/OpticalExperimentPanel';
import { RadarExperimentPanel } from '../components/lab/experiments/RadarExperimentPanel';
import { SatelliteExperimentPanel } from '../components/lab/experiments/SatelliteExperimentPanel';
import { SdrExperimentPanel } from '../components/lab/experiments/SdrExperimentPanel';
import { WirelessMimoExperimentPanel } from '../components/lab/experiments/WirelessMimoExperimentPanel';
import { MathFormula } from '../components/ui/MathFormula';
import { IQPhasorPlot } from '../components/visualizations/IQPhasorPlot';
import { useSimulationPlayback } from '../hooks/useSimulationPlayback';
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
import { QuizModal } from '../components/quiz/QuizModal';
import { QuizTriggerCard } from '../components/quiz/QuizTriggerCard';
import {
  getQuizByExperimentId,
  loadQuizProgress,
} from '../content/quizzes/quizRegistry';
import type {
  QuizBestResult,
  QuizModule,
  QuizProgressMap,
  QuizStudyLink,
} from '../types/quiz';
import {
  handleRovingTabKeyDown,
  trapDialogFocusKeyDown,
} from '../utils/a11y';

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

type MobileLabMode = 'general' | 'scheme-analysis';
type PlotStageTab = 'oscilloscope' | 'chain' | 'spectrum' | 'iq';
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
  onNavigate,
}: MobileLabViewProps) {
  const palette = useChartTheme();
  const traceCatalog = useMemo(() => getTraceCatalog(palette), [palette]);
  const [activeQuiz, setActiveQuiz] = useState<QuizModule | null>(null);
  const [quizProgress, setQuizProgress] = useState<QuizProgressMap>(() => loadQuizProgress());

  const handleQuizResultSaved = (quizId: string, result: QuizBestResult) => {
    setQuizProgress((prev) => ({ ...prev, [quizId]: result }));
  };

  const handleNavigateFromQuiz = (link: QuizStudyLink) => {
    onNavigate?.('chapter-detail', {
      chapterId: link.chapterId,
      topicId: link.topicId,
      sectionId: link.sectionId,
    });
  };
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
  const [labMode, setLabMode] = useState<MobileLabMode>('general');

  useEffect(() => {
    if (externalPreset || activeExperimentId) {
      setLabMode('general');
    }
  }, [externalPreset, activeExperimentId]);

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
  const [justReset, setJustReset] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const allParamsBtnRef = useRef<HTMLButtonElement | null>(null);
  const sheetCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const sheetContainerRef = useRef<HTMLDivElement | null>(null);
  const wasSheetOpenRef = useRef(false);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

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
      next.txRx.localOscPhaseErrorEnabled = p.localOscPhaseErrorDeg !== 0;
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
    if (!controlsSheetOpen) {
      if (wasSheetOpenRef.current) {
        wasSheetOpenRef.current = false;
        window.requestAnimationFrame(() => allParamsBtnRef.current?.focus());
      }
      return;
    }

    wasSheetOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      sheetCloseBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setControlsSheetOpen(false);
        return;
      }
      trapDialogFocusKeyDown(e, sheetContainerRef.current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [controlsSheetOpen]);

  const effectiveConfig = useMemo(() => ensureAdequateSampling(config), [config]);
  const result = useMemo(() => runSimulation(effectiveConfig), [effectiveConfig]);

  const mobileWindowCount = Math.min(260, result.samples.length);
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, mobileWindowCount),
    stepsPerSecond: 44,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const activeSampleIndex = playback.mode === 'dynamic' ? playback.cursorIndex : null;
  const activeSample =
    activeSampleIndex !== null
      ? result.samples[Math.min(result.samples.length - 1, activeSampleIndex)]
      : undefined;
  const playbackReadout = activeSample
    ? `t=${(activeSample.t * 1000).toFixed(1)}ms · m=${activeSample.message.toFixed(2)}V · r=${activeSample.received.toFixed(2)}V`
    : 'Static full waveform view';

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

  const triggerResetFeedback = () => {
    setJustReset(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setJustReset(false);
      resetTimerRef.current = null;
    }, 1100);
  };

  const resetActiveExperimentToDefaults = () => {
    if (!activeExperimentId) return;
    setExperimentParamsById((prev) => ({
      ...prev,
      [activeExperimentId]: {
        ...APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId].defaultParams,
      },
    }));
    triggerResetFeedback();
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
            className="ml-btn-secondary !min-h-[44px] !px-3.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>General Lab</span>
          </button>

          <div className="flex items-center gap-1.5">
            {onBackToApplications && (
              <button
                type="button"
                onClick={onBackToApplications}
                className="ml-btn-secondary !min-h-[44px] !px-3.5 !text-[var(--ml-accent-text)]"
              >
                App Guides
              </button>
            )}
            <button
              type="button"
              onClick={resetActiveExperimentToDefaults}
              aria-label="Reset experiment defaults"
              className={`ml-btn-icon !h-11 !w-11 !rounded-xl ${
                justReset
                  ? '!border-emerald-500/55 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300'
                  : ''
              }`}
            >
              {justReset ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Horizontal Guided Lab Picker */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          role="group"
          aria-label="Guided application labs"
        >
          {ALL_EXPERIMENT_DEFINITIONS.map((exp) => {
            const active = exp.experimentId === activeExperimentId;
            return (
              <button
                key={exp.experimentId}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectExperiment?.(exp.experimentId)}
                data-active={active}
                className="ml-chip !min-h-[42px] !px-3.5 shrink-0"
              >
                {exp.domain}
              </button>
            );
          })}
        </div>

        {/* Compact Experiment Header */}
        <div className="ml-card rounded-2xl border p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <div className="ml-kicker">
                {activeExperiment.domain}
              </div>
              <h1 className="ml-h1 mt-1">
                {activeExperiment.experimentTitle}
              </h1>
            </div>

            <button
              type="button"
              aria-pressed={isAdvancedMode}
              onClick={() => setIsAdvancedMode((v) => !v)}
              data-active={isAdvancedMode}
              className="ml-chip !min-h-[42px] !px-3 shrink-0"
            >
              {isAdvancedMode ? 'Advanced' : 'Beginner'}
            </button>
          </div>
          <p className="ml-body">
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

        {(() => {
          const experimentQuiz = getQuizByExperimentId(activeExperimentId);
          return experimentQuiz ? (
            <QuizTriggerCard
              quiz={experimentQuiz}
              variant="experiment"
              bestResult={quizProgress[experimentQuiz.id]}
              onOpen={setActiveQuiz}
            />
          ) : null;
        })()}

        <QuizModal
          quiz={activeQuiz}
          onClose={() => setActiveQuiz(null)}
          onResultSaved={handleQuizResultSaved}
          onNavigateToStudyLink={handleNavigateFromQuiz}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {unknownExperimentId && (
        <div
          role="alert"
          className="ml-reveal rounded-2xl border border-amber-500/45 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 p-3.5 text-sm dark:text-amber-100 space-y-2"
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

      {/* Laboratory Mode Switcher */}
      <div
        className="ml-segmented !grid grid-cols-2 w-full"
        role="tablist"
        aria-label="Laboratory mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={labMode === 'general'}
          data-active={labMode === 'general'}
          onClick={() => setLabMode('general')}
          onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
          className="ml-segmented-tab !min-h-[42px] w-full truncate !px-2 !text-xs"
        >
          General Lab
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={labMode === 'scheme-analysis'}
          data-active={labMode === 'scheme-analysis'}
          onClick={() => setLabMode('scheme-analysis')}
          onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
          className="ml-segmented-tab !min-h-[42px] w-full truncate !px-2 !text-xs"
        >
          Scheme Analysis
        </button>
      </div>

      {labMode === 'scheme-analysis' ? (
        <ModulationSchemeLabPanel compactMobileMode />
      ) : (
        <>
      {/* Top Action & Guided Lab Launcher */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="ml-kicker">Interactive DSP Workbench</div>
          <h1 className="ml-h1 mt-0.5">
            Signal Engineering Lab
          </h1>
          <p className="ml-body-sm mt-1">
            {loadedFromApp ? `Preset: ${loadedFromApp}` : guide.title}
          </p>
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          {justReset ? 'Lab parameters reset to defaults.' : ''}
        </span>
        <button
          type="button"
          onClick={() => {
            applyPreset('am-linear');
            triggerResetFeedback();
          }}
          aria-label="Reset lab defaults"
          className={`ml-btn-secondary !min-h-[44px] !px-3 shrink-0 ${
            justReset
              ? '!border-emerald-500/55 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300'
              : ''
          }`}
        >
          {justReset ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset</span>
            </>
          )}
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
            aria-pressed={activePreset === p.id}
            onClick={() => applyPreset(p.id)}
            data-active={activePreset === p.id}
            className="ml-chip !min-h-[42px] !px-3.5 shrink-0"
          >
            {p.shortLabel}
          </button>
        ))}
      </div>

      {/* Guided Labs Quick Switcher */}
      {onSelectExperiment && (
        <label className="ml-card flex min-h-[46px] w-full items-center gap-2.5 rounded-xl border px-3.5 text-base text-[var(--ml-text-primary)] focus-within:ring-2 focus-within:ring-[var(--ml-accent)]">
          <Compass className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
          <select
            value=""
            aria-label="Launch guided application experiment"
            onChange={(e) => {
              if (e.target.value) {
                onSelectExperiment(e.target.value as ApplicationExperimentId);
              }
            }}
            className="w-full bg-transparent text-base font-medium text-[var(--ml-accent-text)] focus:outline-none cursor-pointer"
          >
            <option value="" disabled className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">
              Switch to Guided System Lab (6)...
            </option>
            {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
              <option
                key={exp.experimentId}
                value={exp.experimentId}
                className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]"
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
          className="ml-reveal flex items-start justify-between gap-2.5 rounded-xl border border-amber-500/45 bg-amber-50 text-amber-900 dark:bg-amber-500/10 p-3.5 text-sm leading-relaxed dark:text-amber-100"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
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

      {/* LIVE STAGE FIRST: Tabbed Plots & Dynamic Flow */}
      <section aria-label="Live signal plots" className="space-y-2.5">
        <SimulationPlaybackBar
          compact
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(4)}
          onStepForward={() => playback.stepForward(4)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={mobileWindowCount}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Timeline sample position"
          progressPct={
            mobileWindowCount > 1
              ? (playback.cursorIndex / (mobileWindowCount - 1)) * 100
              : 0
          }
          stageLabel={`${effectiveConfig.txRx.modulation.toUpperCase()} → ${effectiveConfig.txRx.demodulation}`}
          readoutText={playbackReadout}
        />

        <div
          className="ml-segmented !grid grid-cols-4 w-full"
          role="tablist"
          aria-label="Live plot view"
        >
          {(
            [
              { id: 'oscilloscope', label: 'Scope' },
              { id: 'chain', label: 'Tx→Rx' },
              { id: 'spectrum', label: 'Spectrum' },
              { id: 'iq', label: 'I/Q' },
            ] as const
          ).map((tab) => {
            const active = plotTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setPlotTab(tab.id)}
                onKeyDown={(e) => handleRovingTabKeyDown(e)}
                data-active={active}
                className="ml-segmented-tab !min-h-[42px] w-full !px-1 !text-xs min-[360px]:!text-[13px]"
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div key={plotTab} className="ml-tab-panel space-y-2.5">
        {plotTab === 'oscilloscope' && (
          <>
            <OscilloscopePlot
              samples={result.samples}
              visibleTraces={visibleTraces}
              windowCycles={260}
              heightClass="h-56"
              activeSampleIndex={activeSampleIndex}
              onSelectSampleIndex={playback.scrubToIndex}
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
                    className={`inline-flex items-center gap-1.5 min-h-[40px] rounded-lg border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'ml-card text-[var(--ml-text-body)]'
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

        {plotTab === 'chain' && (
          <SignalChainAnimator
            compact
            config={effectiveConfig}
            result={result}
            cursorIndex={playback.cursorIndex}
            isPlaying={playback.isPlaying && playback.mode === 'dynamic'}
            windowSamples={mobileWindowCount}
            onSelectSampleIndex={playback.scrubToIndex}
          />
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
            activeSampleIndex={activeSampleIndex}
          />
        )}
        </div>

        {/* Compact 4-Metric Telemetry Strip */}
        <div className="ml-card grid grid-cols-2 gap-2.5 rounded-2xl border p-3.5 text-sm">
          <div className="ml-metric-tile">
            <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Output SNR</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
              {Number.isFinite(result.measurements.outputSnrDb)
                ? `${result.measurements.outputSnrDb.toFixed(1)} dB`
                : 'Clean'}
            </div>
          </div>
          <div className="ml-metric-tile">
            <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Occupied BW</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
              {result.measurements.occupiedBandwidthHz.toFixed(0)} Hz
            </div>
          </div>
          <div className="ml-metric-tile">
            <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Mod Efficiency</div>
            <div className="mt-0.5 font-mono text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {(result.measurements.modulationEfficiencyPct ?? 100).toFixed(1)}%
            </div>
          </div>
          <div className="ml-metric-tile">
            <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Rx Signal Power</div>
            <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-secondary)] tabular-nums">
              {result.measurements.rxSignalPowerW.toFixed(4)} W
            </div>
          </div>
        </div>
      </section>

      {/* Essential Quick Controls */}
      <section className="ml-card rounded-2xl border p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5">
          <div>
            <div className="ml-kicker !text-[10.5px]">Live Controls</div>
            <h2 className="ml-h2 mt-0.5">
              Essential Controls
            </h2>
          </div>
          <button
            ref={allParamsBtnRef}
            type="button"
            onClick={() => setControlsSheetOpen(true)}
            className="ml-btn-primary min-h-[42px] rounded-xl px-3.5 py-2 text-sm shrink-0"
          >
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>All Parameters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="mobile-lab-mod"
              className="block text-sm font-medium text-[var(--ml-text-secondary)]"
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
              className="ml-select mt-1.5 w-full !text-base font-medium"
            >
              <option value="baseband" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Baseband</option>
              <option value="am" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Conventional AM</option>
              <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">DSB-SC</option>
              <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">SSB-USB</option>
              <option value="ssb-lsb" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">SSB-LSB</option>
              <option value="vsb" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">VSB</option>
              <option value="fm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">FM (Angle)</option>
              <option value="pm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">PM (Angle)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="mobile-lab-wave"
              className="block text-sm font-medium text-[var(--ml-text-secondary)]"
            >
              Waveform
            </label>
            <select
              id="mobile-lab-wave"
              value={config.source.waveform}
              onChange={(e) =>
                updateSource({ waveform: e.target.value as WaveformType })
              }
              className="ml-select mt-1.5 w-full !text-base font-medium"
            >
              <option value="sine" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Sine Wave</option>
              <option value="square" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Square Wave</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Triangle Wave</option>
              <option value="pulse" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Pulse Train</option>
            </select>
          </div>
        </div>

        {/* Context-aware primary parameter slider */}
        {config.txRx.modulation === 'am' && (
          <div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <label htmlFor="mobile-lab-mu" className="font-medium text-[var(--ml-text-secondary)]">
                AM Modulation Index (μ)
              </label>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                  config.txRx.amModulationIndex > 1
                    ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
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
            <div className="flex items-center justify-between gap-2 text-sm">
              <label htmlFor="mobile-lab-beta" className="font-medium text-[var(--ml-text-secondary)]">
                FM Modulation Index (β)
              </label>
              <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
            <div className="flex items-center justify-between gap-2 text-sm">
              <label htmlFor="mobile-lab-pm" className="font-medium text-[var(--ml-text-secondary)]">
                PM Phase Deviation (rad)
              </label>
              <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
          <div className="flex items-center justify-between gap-2 text-sm">
            <label className="inline-flex min-h-[44px] items-center gap-2.5 font-medium text-[var(--ml-text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={config.channel.awgnEnabled}
                onChange={(e) =>
                  updateChannel({ awgnEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8]"
              />
              <span>Channel AWGN Noise</span>
            </label>
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
      <div className="ml-card min-w-0 rounded-2xl border p-4">
        <button
          type="button"
          onClick={() => setFormulaOpen((v) => !v)}
          aria-expanded={formulaOpen}
          className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
        >
          <div className="min-w-0 pr-2">
            <div className="text-base font-semibold text-[var(--ml-accent-text)]">
              {activeFormula.label}
            </div>
            <div className="ml-label">
              Equation &amp; Preset Notes
            </div>
          </div>
          {formulaOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
          )}
        </button>
        {formulaOpen && (
          <div className="ml-reveal mt-3 space-y-3 border-t border-[var(--ml-border-subtle)] pt-3">
            <div className="ml-plot min-w-0 rounded-xl border px-3 py-2.5">
              <MathFormula latex={activeFormula.latex} displayMode />
            </div>
            <p className="ml-callout-accent ml-body-sm">
              {guide.description}
            </p>
          </div>
        )}
      </div>

      {/* Expandable Bottom Sheet for All Secondary Parameters */}
      {controlsSheetOpen && (
        <div
          ref={sheetContainerRef}
          className="fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="All simulation parameters"
        >
          <button
            type="button"
            aria-label="Close parameters drawer"
            onClick={() => setControlsSheetOpen(false)}
            className="ml-overlay-backdrop absolute inset-0 bg-[#17243a]/45 dark:bg-black/70 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="ml-card ml-sheet-enter relative z-10 max-h-[82vh] overflow-y-auto rounded-t-3xl border-t border-[var(--ml-border-strong)] text-[var(--ml-text-primary)] px-4 pt-3 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-2xl space-y-4">
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--ml-border-strong)]" aria-hidden="true" />

            <div className="flex items-center justify-between border-b border-[var(--ml-border)] pb-3">
              <h2 className="ml-h2">
                Simulation Parameters
              </h2>
              <button
                ref={sheetCloseBtnRef}
                type="button"
                onClick={() => setControlsSheetOpen(false)}
                aria-label="Close"
                className="ml-btn-icon !h-11 !w-11 !rounded-xl"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              className="ml-segmented !grid grid-cols-3 w-full"
              role="tablist"
              aria-label="Parameter categories"
            >
              {(
                [
                  { id: 'source', label: 'Source' },
                  { id: 'txrx', label: 'Tx & Rx' },
                  { id: 'channel', label: 'Channel' },
                ] as const
              ).map((tab) => {
                const active = sheetTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSheetTab(tab.id)}
                    onKeyDown={(e) => handleRovingTabKeyDown(e)}
                    data-active={active}
                    className="ml-segmented-tab !min-h-[42px] w-full"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {sheetTab === 'source' && (
              <div className="ml-panel ml-tab-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5 text-sm">
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sheet-fm-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Message Frequency (fm)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {config.source.frequencyHz} Hz
                    </span>
                  </div>
                  <input
                    id="sheet-fm-slider"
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
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sheet-am-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Message Amplitude (Am)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {config.source.amplitude.toFixed(1)} V
                    </span>
                  </div>
                  <input
                    id="sheet-am-slider"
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
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sheet-harmonics-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Fourier Harmonics (N)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {config.source.harmonicsCount}
                    </span>
                  </div>
                  <input
                    id="sheet-harmonics-slider"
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
              <div className="ml-panel ml-tab-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5 text-sm">
                <div className="py-3">
                  <label htmlFor="sheet-demod-select" className="block font-medium text-[var(--ml-text-secondary)]">
                    Demodulator Architecture
                  </label>
                  <select
                    id="sheet-demod-select"
                    value={config.txRx.demodulation}
                    onChange={(e) =>
                      updateTxRx({
                        demodulation: e.target.value as DemodulationScheme,
                      })
                    }
                    className="ml-select mt-1.5 w-full !text-base"
                  >
                    <option value="none" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Direct / LPF (Baseband)</option>
                    <option value="envelope" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Envelope Detector</option>
                    <option value="coherent" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Coherent LO Multiplier</option>
                    <option value="quadrature-fm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Quadrature FM Discriminator</option>
                    <option value="phase-pm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Unwrapped Phase Discriminator</option>
                  </select>
                </div>

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sheet-fc-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Carrier Frequency (fc)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {config.txRx.carrierFrequencyHz} Hz
                    </span>
                  </div>
                  <input
                    id="sheet-fc-slider"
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

                <div className="py-3 space-y-2.5">
                  <label className="flex min-h-[38px] items-center justify-between gap-2 font-medium text-[var(--ml-text-secondary)] cursor-pointer">
                    <span>LO Phase Error Toggle (Δφ)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.txRx.localOscPhaseErrorEnabled)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateTxRx({
                          localOscPhaseErrorEnabled: checked,
                          localOscPhaseErrorDeg:
                            checked && config.txRx.localOscPhaseErrorDeg === 0
                              ? 45
                              : config.txRx.localOscPhaseErrorDeg,
                        });
                      }}
                      className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8]"
                    />
                  </label>
                  {config.txRx.localOscPhaseErrorEnabled && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="sheet-lo-phase-slider" className="text-xs text-[var(--ml-text-muted)]">
                          Phase Offset (Δφ)
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          {config.txRx.localOscPhaseErrorDeg}°
                        </span>
                      </div>
                      <input
                        id="sheet-lo-phase-slider"
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={config.txRx.localOscPhaseErrorDeg}
                        onChange={(e) =>
                          updateTxRx({
                            localOscPhaseErrorDeg: Number(e.target.value),
                          })
                        }
                        className="moged-slider w-full"
                      />
                    </>
                  )}
                </div>

                <div className="py-3 space-y-2.5">
                  <label className="flex min-h-[38px] items-center justify-between gap-2 font-medium text-[var(--ml-text-secondary)] cursor-pointer">
                    <span>LO Frequency Error Toggle (Δf)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.txRx.localOscFreqErrorEnabled)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateTxRx({
                          localOscFreqErrorEnabled: checked,
                          localOscFreqErrorHz:
                            checked && (config.txRx.localOscFreqErrorHz ?? 0) === 0
                              ? 12
                              : (config.txRx.localOscFreqErrorHz ?? 0),
                        });
                      }}
                      className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8]"
                    />
                  </label>
                  {config.txRx.localOscFreqErrorEnabled && (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="sheet-lo-freq-slider" className="text-xs text-[var(--ml-text-muted)]">
                          Frequency Offset (Δf)
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          {config.txRx.localOscFreqErrorHz ?? 0} Hz
                        </span>
                      </div>
                      <input
                        id="sheet-lo-freq-slider"
                        type="range"
                        min={-60}
                        max={60}
                        step={2}
                        value={config.txRx.localOscFreqErrorHz ?? 0}
                        onChange={(e) =>
                          updateTxRx({
                            localOscFreqErrorHz: Number(e.target.value),
                          })
                        }
                        className="moged-slider w-full"
                      />
                    </>
                  )}
                  {config.txRx.demodulation === 'envelope' &&
                    (config.txRx.localOscPhaseErrorEnabled || config.txRx.localOscFreqErrorEnabled) && (
                      <p className="text-xs text-[var(--ml-text-muted)]">
                        Noncoherent envelope detection ignores LO phase/frequency mismatch.
                      </p>
                    )}
                </div>
              </div>
            )}

            {sheetTab === 'channel' && (
              <div className="ml-panel ml-tab-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5 text-sm">
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sheet-atten-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Path Attenuation
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {config.channel.attenuationDb} dB
                    </span>
                  </div>
                  <input
                    id="sheet-atten-slider"
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={config.channel.attenuationDb}
                    onChange={(e) =>
                      updateChannel({ attenuationDb: Number(e.target.value) })
                    }
                    className="moged-slider mt-2 w-full"
                  />
                  <p className="mt-1.5 text-xs text-[var(--ml-text-muted)]">
                    Attenuates r(t) before demodulation; equal signal &amp; noise attenuation preserves SNR.
                  </p>
                </div>

                <label
                  htmlFor="sheet-multipath-checkbox"
                  className="flex min-h-[48px] items-center justify-between py-2 font-medium text-[var(--ml-text-primary)] cursor-pointer"
                >
                  <span>Multipath Echo Fading</span>
                  <input
                    id="sheet-multipath-checkbox"
                    type="checkbox"
                    checked={config.channel.multipathEnabled}
                    onChange={(e) =>
                      updateChannel({ multipathEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8]"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              onClick={() => setControlsSheetOpen(false)}
              className="ml-btn-primary min-h-[48px] w-full rounded-xl px-4 text-base font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
