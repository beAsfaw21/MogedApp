import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { ExperimentContextHeader } from '../../components/lab/ExperimentContextHeader';
import { ModulationSchemeLabPanel } from '../../components/lab/ModulationSchemeLabPanel';
import { SignalChainAnimator } from '../../components/lab/SignalChainAnimator';
import { SimulationPlaybackBar } from '../../components/lab/SimulationPlaybackBar';
import { BroadcastExperimentPanel } from '../../components/lab/experiments/BroadcastExperimentPanel';
import { OpticalExperimentPanel } from '../../components/lab/experiments/OpticalExperimentPanel';
import { RadarExperimentPanel } from '../../components/lab/experiments/RadarExperimentPanel';
import { SatelliteExperimentPanel } from '../../components/lab/experiments/SatelliteExperimentPanel';
import { SdrExperimentPanel } from '../../components/lab/experiments/SdrExperimentPanel';
import { WirelessMimoExperimentPanel } from '../../components/lab/experiments/WirelessMimoExperimentPanel';
import type { AppRoute } from '../../components/layout/Navbar';
import { MathFormula } from '../../components/ui/MathFormula';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  OscilloscopePlot,
  getTraceCatalog,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import { useChartTheme } from '../../context/ThemeContext';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import {
  ALL_EXPERIMENT_DEFINITIONS,
  APPLICATION_EXPERIMENT_REGISTRY,
} from '../../content/experiments/experimentRegistry';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import { QuizModal } from '../../components/quiz/QuizModal';
import { QuizTriggerCard } from '../../components/quiz/QuizTriggerCard';
import {
  getQuizByExperimentId,
  loadQuizProgress,
} from '../../content/quizzes/quizRegistry';
import type { EngineeringApplication } from '../../types/curriculum';
import type {
  QuizBestResult,
  QuizModule,
  QuizProgressMap,
  QuizStudyLink,
} from '../../types/quiz';
import type {
  ApplicationExperimentId,
  ExperimentParamsById,
} from '../../types/experiments';
import type {
  DemodulationScheme,
  ModulationScheme,
  SimulationConfig,
  WaveformType,
} from '../../types/simulation';

export interface ExternalLabPresetPayload {
  nonce: number;
  sourceAppTitle: string;
  preset: NonNullable<EngineeringApplication['labPreset']> & {
    localOscPhaseErrorDeg?: number;
    harmonicsCount?: number;
    initialTab?: ControlTab;
  };
}

interface InteractiveLabViewProps {
  externalPreset?: ExternalLabPresetPayload | null;
  activeExperimentId?: ApplicationExperimentId | null;
  experimentParamOverrides?: Record<string, unknown> | null;
  unknownExperimentId?: string | null;
  experimentLaunchNonce?: number;
  onSelectExperiment?: (id: ApplicationExperimentId) => void;
  onExitExperiment?: () => void;
  onBackToApplications?: () => void;
  onDismissUnknownExperiment?: () => void;
  onNavigate?: (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; sectionId?: string }
  ) => void;
}

type LabPresetId =
  | 'am-linear'
  | 'am-overmod'
  | 'ssb-usb'
  | 'dsb-phase-err'
  | 'wbfm'
  | 'pm-phase'
  | 'gibbs-square'
  | 'low-snr'
  | 'custom';

type LabWorkspaceMode = 'general' | 'scheme-analysis';
type ControlTab = 'source' | 'txrx' | 'channel' | 'all';
type TimeWindowOption = 130 | 320 | 640;
type SpectrumSpanOption = 'auto' | 600 | 1600 | 3200;

interface GuideMetadata {
  title: string;
  description: string;
}

const PRESET_GUIDES: Record<Exclude<LabPresetId, 'custom'>, GuideMetadata> = {
  'am-linear': {
    title: 'Conventional Linear AM (μ = 0.75)',
    description:
      'Envelope |z(t)| cleanly tracks m(t) without zero-crossing reversal. Inspect Carrier vs. Sideband power below to see why AM efficiency stays below 33.3%.',
  },
  'am-overmod': {
    title: 'AM Over-Modulation Distortion (μ = 1.45)',
    description:
      'When μ > 1.0, 1 + μ·m(t)/Am drops below zero and reverses carrier phase. Notice Output SNR collapsing even without channel noise.',
  },
  'ssb-usb': {
    title: 'Hilbert-Phasing SSB-USB (50% Bandwidth Saving)',
    description:
      'Using the 90° Hilbert transform cancels the carrier and lower sideband, leaving only [fc, fc + fm] on the FFT spectrum with 100% power efficiency.',
  },
  'dsb-phase-err': {
    title: 'DSB-SC Coherent LO Phase Error (Δφ = 65°)',
    description:
      'Suppressed-carrier DSB-SC requires phase synchronization. A 65° local oscillator offset attenuates demodulated output by cos(65°) ≈ 0.42.',
  },
  wbfm: {
    title: 'Wideband FM & Bessel Sidebands (β = 3.5)',
    description:
      'Observe constant-envelope amplitude on the I/Q circle alongside multiple Bessel sideband pairs filling the Carson Bandwidth window.',
  },
  'pm-phase': {
    title: 'Phase Modulation & Unwrapped Discriminator',
    description:
      'Phase deviation Δθ = 1.8 rad shifts carrier angle directly proportional to m(t); unwrapped phase demodulation tracks baseband transitions accurately.',
  },
  'gibbs-square': {
    title: 'Fourier Partial Sum & Gibbs Phenomenon (N = 7)',
    description:
      'Compare the ideal square wave against its 7-harmonic Fourier series synthesis—notice the ~9% ringing overshoot near sharp discontinuities.',
  },
  'low-snr': {
    title: 'Low-SNR AWGN Processing Gain (FM vs. 6 dB Channel)',
    description:
      'Despite heavy additive noise in Rx r(t), wideband FM quadrature discrimination yields significantly higher Post-Detection SNR than the channel.',
  },
};

function getRecommendedDemodulator(mod: ModulationScheme): DemodulationScheme {
  switch (mod) {
    case 'baseband':
      return 'none';
    case 'am':
      return 'envelope';
    case 'dsb-sc':
    case 'ssb-usb':
    case 'ssb-lsb':
    case 'vsb':
      return 'coherent';
    case 'fm':
      return 'quadrature-fm';
    case 'pm':
      return 'phase-pm';
  }
}

function getDemodMismatchReason(
  mod: ModulationScheme,
  demod: DemodulationScheme
): string | null {
  if (mod === 'baseband' && demod !== 'none') {
    return 'Baseband signals have no RF carrier—use Direct / LPF instead of a carrier demodulator.';
  }
  if (mod === 'am' && (demod === 'quadrature-fm' || demod === 'phase-pm' || demod === 'none')) {
    return 'Conventional AM carries information in signal amplitude—use Envelope Detector or Coherent LO.';
  }
  if ((mod === 'dsb-sc' || mod === 'ssb-usb' || mod === 'ssb-lsb' || mod === 'vsb') && demod !== 'coherent') {
    return `${mod.toUpperCase()} suppresses the carrier and requires synchronous recovery—use Coherent LO for faithful demodulation.`;
  }
  if (mod === 'fm' && demod !== 'quadrature-fm') {
    return 'FM encodes message amplitude in instantaneous frequency—Envelope and Coherent detectors cannot recover FM linearly; use Quadrature FM.';
  }
  if (mod === 'pm' && demod !== 'phase-pm') {
    return 'PM encodes message directly in carrier phase—use Phase Discriminator (PM) for distortion-free demodulation.';
  }
  return null;
}

function getActiveModulationLatex(mod: ModulationScheme): { label: string; latex: string } {
  switch (mod) {
    case 'baseband':
      return {
        label: 'Fourier Series Synthesis',
        latex: String.raw`m_N(t) = a_0 + \sum_{k=1}^{N}\big[a_k\cos(k\omega_0 t)+b_k\sin(k\omega_0 t)\big]`,
      };
    case 'am':
      return {
        label: 'Conventional AM Signal',
        latex: String.raw`s_{\text{AM}}(t)=A_c\left[1+\mu\,\frac{m(t)}{A_m}\right]\cos(\omega_c t), \quad \eta=\frac{P_{\text{sb}}}{P_t}`,
      };
    case 'dsb-sc':
      return {
        label: 'DSB-SC & Coherent Recovery',
        latex: String.raw`s_{\text{DSB}}(t)=A_c\,\frac{m(t)}{A_m}\cos(\omega_c t), \quad \hat{m}(t)\propto\cos(\Delta\phi)\,m(t)`,
      };
    case 'ssb-usb':
      return {
        label: 'Hilbert Upper Sideband (USB)',
        latex: String.raw`s_{\text{USB}}(t)=A_c\big[m_n(t)\cos(\omega_c t)-\hat{m}_n(t)\sin(\omega_c t)\big]`,
      };
    case 'ssb-lsb':
      return {
        label: 'Hilbert Lower Sideband (LSB)',
        latex: String.raw`s_{\text{LSB}}(t)=A_c\big[m_n(t)\cos(\omega_c t)+\hat{m}_n(t)\sin(\omega_c t)\big]`,
      };
    case 'vsb':
      return {
        label: 'Vestigial Sideband (VSB)',
        latex: String.raw`H_{\text{VSB}}(f_c + f) + H_{\text{VSB}}(f_c - f) = 1 \;(|f| \le f_v), \quad B = W + f_v`,
      };
    case 'fm':
      return {
        label: 'Frequency Modulation & Carson BW',
        latex: String.raw`s_{\text{FM}}(t)=A_c\cos\!\left(\omega_c t+\beta\sin(\omega_m t)\right),\quad B_T\approx 2(\beta+1)f_m`,
      };
    case 'pm':
      return {
        label: 'Phase Modulation',
        latex: String.raw`s_{\text{PM}}(t)=A_c\cos\!\left(\omega_c t+k_p m(t)\right),\quad B_{\text{PM}}\approx 2(\Delta\theta+1)f_m`,
      };
  }
}

function createInitialExperimentParams(): ExperimentParamsById {
  return {
    'satellite-telemetry': { ...APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams },
    'pulse-doppler-radar': { ...APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams },
    'optical-fiber': { ...APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams },
    'massive-mimo': { ...APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams },
    'radio-broadcasting': { ...APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams },
    sdr: { ...APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams },
  };
}

export function InteractiveLabView({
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
}: InteractiveLabViewProps) {
  const chartTheme = useChartTheme();
  const traceCatalog = useMemo(() => getTraceCatalog(chartTheme), [chartTheme]);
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
  const [labMode, setLabMode] = useState<LabWorkspaceMode>('general');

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
  const [activeTab, setActiveTab] = useState<ControlTab>('txrx');
  const [timeWindow, setTimeWindow] = useState<TimeWindowOption>(320);
  const [spectrumSpan, setSpectrumSpan] = useState<SpectrumSpanOption>('auto');
  const [guide, setGuide] = useState<GuideMetadata>(PRESET_GUIDES['am-linear']);
  const [loadedFromApp, setLoadedFromApp] = useState<string | null>(null);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);
  const [justReset, setJustReset] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const [draftFcText, setDraftFcText] = useState<string>(() =>
    String(config.txRx.carrierFrequencyHz)
  );

  useEffect(() => {
    setDraftFcText(String(config.txRx.carrierFrequencyHz));
  }, [config.txRx.carrierFrequencyHz]);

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
    setActiveTab(p.initialTab ?? 'txrx');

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

  const effectiveConfig = useMemo(() => ensureAdequateSampling(config), [config]);
  const result = useMemo(() => runSimulation(effectiveConfig), [effectiveConfig]);

  const windowSampleCount = Math.min(timeWindow, result.samples.length);
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, windowSampleCount),
    stepsPerSecond: Math.max(18, Math.round(windowSampleCount / 5)),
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
    ? `t = ${(activeSample.t * 1000).toFixed(2)} ms · m(t) = ${activeSample.message.toFixed(2)} V · s(t) = ${activeSample.transmitted.toFixed(2)} V · r(t) = ${activeSample.received.toFixed(2)} V · m̂(t) = ${activeSample.demodulated.toFixed(2)} V`
    : 'Static complete waveform view — switch to Dynamic Flow to inspect propagation sample by sample';

  const applyPreset = (id: Exclude<LabPresetId, 'custom'>) => {
    setActivePreset(id);
    setLoadedFromApp(null);
    setGuide(PRESET_GUIDES[id]);
    const next = createDefaultSimulationConfig();

    if (id === 'am-linear') {
      next.txRx.modulation = 'am';
      next.txRx.amModulationIndex = 0.75;
      next.txRx.demodulation = 'envelope';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 22;
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
      setActiveTab('txrx');
    } else if (id === 'am-overmod') {
      next.txRx.modulation = 'am';
      next.txRx.amModulationIndex = 1.45;
      next.txRx.demodulation = 'envelope';
      next.channel.awgnEnabled = false;
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
      setActiveTab('txrx');
    } else if (id === 'ssb-usb') {
      next.source.frequencyHz = 64;
      next.txRx.modulation = 'ssb-usb';
      next.txRx.demodulation = 'coherent';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 24;
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
      setActiveTab('txrx');
    } else if (id === 'dsb-phase-err') {
      next.txRx.modulation = 'dsb-sc';
      next.txRx.demodulation = 'coherent';
      next.txRx.localOscPhaseErrorEnabled = true;
      next.txRx.localOscPhaseErrorDeg = 65;
      next.channel.awgnEnabled = false;
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
      setActiveTab('txrx');
    } else if (id === 'wbfm') {
      next.txRx.modulation = 'fm';
      next.txRx.fmBeta = 3.5;
      next.txRx.demodulation = 'quadrature-fm';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 20;
      setVisibleTraces(['transmitted', 'message', 'demodulated']);
      setActiveTab('txrx');
    } else if (id === 'pm-phase') {
      next.txRx.modulation = 'pm';
      next.txRx.pmDeviationRad = 1.8;
      next.txRx.demodulation = 'phase-pm';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 22;
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
      setActiveTab('txrx');
    } else if (id === 'gibbs-square') {
      next.source.waveform = 'square';
      next.source.frequencyHz = 32;
      next.source.harmonicsCount = 7;
      next.txRx.modulation = 'baseband';
      next.txRx.demodulation = 'none';
      next.channel.awgnEnabled = false;
      setVisibleTraces(['message', 'fourierApprox']);
      setActiveTab('source');
    } else if (id === 'low-snr') {
      next.txRx.modulation = 'fm';
      next.txRx.fmBeta = 2.5;
      next.txRx.demodulation = 'quadrature-fm';
      next.channel.awgnEnabled = true;
      next.channel.snrDb = 6;
      setVisibleTraces(['received', 'message', 'demodulated']);
      setActiveTab('channel');
    }

    setConfig(next);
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
    setConfig((prev) => ({ ...prev, source: { ...prev.source, ...patch } }));
  };

  const updateTxRx = (patch: Partial<SimulationConfig['txRx']>) => {
    setConfig((prev) => ({ ...prev, txRx: { ...prev.txRx, ...patch } }));
  };

  const updateChannel = (patch: Partial<SimulationConfig['channel']>) => {
    setConfig((prev) => ({ ...prev, channel: { ...prev.channel, ...patch } }));
  };

  const demodMismatch = getDemodMismatchReason(
    config.txRx.modulation,
    config.txRx.demodulation
  );
  const optimalDemod = getRecommendedDemodulator(config.txRx.modulation);
  const lowCarrierRatioWarning =
    config.txRx.modulation !== 'baseband' &&
    config.txRx.carrierFrequencyHz <= config.source.frequencyHz * 2;

  const activeFormula = getActiveModulationLatex(config.txRx.modulation);

  const computedMaxDisplayFreqHz = useMemo(() => {
    if (spectrumSpan !== 'auto') return spectrumSpan;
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
    spectrumSpan,
    effectiveConfig.txRx.modulation,
    effectiveConfig.txRx.carrierFrequencyHz,
    effectiveConfig.source.frequencyHz,
    result.measurements.bandwidthEndHz,
    result.measurements.nyquistLimitHz,
  ]);

  const showSourceControls = activeTab === 'source' || activeTab === 'all';
  const showTxRxControls = activeTab === 'txrx' || activeTab === 'all';
  const showChannelControls = activeTab === 'channel' || activeTab === 'all';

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

  if (activeExperimentId) {
    const activeExperiment = APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId];
    const experimentQuiz = getQuizByExperimentId(activeExperimentId);
    return (
      <div className="moged-container py-4 sm:py-10 space-y-4 sm:space-y-6">
        <ExperimentContextHeader
          experiment={activeExperiment}
          isAdvancedMode={isAdvancedMode}
          onToggleAdvancedMode={setIsAdvancedMode}
          onResetToDefaults={resetActiveExperimentToDefaults}
          onSwitchExperiment={(nextId) => onSelectExperiment?.(nextId)}
          onBackToApplications={() => onBackToApplications?.()}
          onExitToGeneralLab={() => onExitExperiment?.()}
          onNavigate={(route, opts) => onNavigate?.(route, opts)}
        />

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

        {experimentQuiz && (
          <QuizTriggerCard
            quiz={experimentQuiz}
            variant="experiment"
            bestResult={quizProgress[experimentQuiz.id]}
            onOpen={setActiveQuiz}
          />
        )}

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
    <div className="moged-container py-4 sm:py-10">
      {/* Unknown / Invalid Experiment Fallback Banner */}
      {unknownExperimentId && (
        <div
          role="alert"
          className="ml-reveal mb-6 rounded-xl border border-amber-600/40 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div>
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Requested experiment &ldquo;{unknownExperimentId}&rdquo; was not found
                </div>
                <p className="mt-1 text-[#344763] dark:text-slate-300 leading-relaxed">
                  Loaded the General Signal Engineering Laboratory instead. Select any domain-specific application experiment below or return to Applications.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onBackToApplications && (
                <button
                  type="button"
                  onClick={onBackToApplications}
                  className="ml-card min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-[#c2cfe0] px-3.5 py-2 text-sm font-medium text-[#243652] hover:border-[#087f8c]/50 dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8] dark:hover:border-[#35c6c8]/55 cursor-pointer"
                >
                  Back to Applications
                </button>
              )}
              {onDismissUnknownExperiment && (
                <button
                  type="button"
                  onClick={onDismissUnknownExperiment}
                  className="min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-amber-600/40 px-3.5 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-500/40 dark:text-amber-200 dark:hover:bg-amber-500/20 cursor-pointer"
                >
                  Dismiss
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
              <button
                key={exp.experimentId}
                type="button"
                onClick={() => onSelectExperiment?.(exp.experimentId)}
                className="ml-card min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-[#c2cfe0] px-3 py-2 text-sm font-medium text-[#066d78] hover:border-[#087f8c]/60 dark:border-[#3e4856] dark:text-[#47d3d5] dark:hover:border-[#35c6c8]/60 cursor-pointer"
              >
                {exp.experimentTitle}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Laboratory Mode Switcher */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ml-border)] pb-4">
        <div
          className="ml-segmented"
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
            className="ml-segmented-tab whitespace-nowrap"
          >
            General Laboratory
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={labMode === 'scheme-analysis'}
            data-active={labMode === 'scheme-analysis'}
            onClick={() => setLabMode('scheme-analysis')}
            onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
            className="ml-segmented-tab whitespace-nowrap"
          >
            Modulation/Demodulation Scheme Analysis
          </button>
        </div>
        <div className="text-xs font-mono text-[var(--ml-text-muted)]">
          {labMode === 'general'
            ? 'Full Tx/Channel/Rx DSP workbench & application experiments'
            : 'Analog communication schemes · Interactive block diagrams & node probes'}
        </div>
      </div>

      {labMode === 'scheme-analysis' ? (
        <ModulationSchemeLabPanel />
      ) : (
        <>
      {/* Header & Experiment Presets */}
      <div className="border-b border-[var(--ml-border)] pb-5 sm:pb-7">
        <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="ml-h1">
              Interactive Signal Engineering Laboratory
            </h1>
            <p className="ml-body mt-1.5 sm:mt-2 max-w-3xl text-[var(--ml-text-muted)]">
              Explore time, FFT spectral, and I/Q phasor behavior step by step across Source, Transmitter, Channel, and Receiver.
            </p>
          </div>

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 lg:w-auto">
            {onSelectExperiment && (
              <label className="ml-select inline-flex w-full max-w-full min-w-0 items-center gap-2 sm:w-auto focus-within:border-[var(--ml-accent)] focus-within:ring-2 focus-within:ring-[var(--ml-accent)]">
                <Compass className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
                <select
                  value=""
                  aria-label="Open application-specific experiment"
                  onChange={(e) => {
                    if (e.target.value) {
                      onSelectExperiment(e.target.value as ApplicationExperimentId);
                    }
                  }}
                  className="w-full min-w-0 flex-1 truncate bg-transparent font-medium text-[var(--ml-accent-text)] focus:outline-none cursor-pointer sm:w-auto"
                >
                  <option value="" disabled className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                    Launch Application Experiment...
                  </option>
                  {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
                    <option key={exp.experimentId} value={exp.experimentId} className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                      {exp.experimentTitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                applyPreset('am-linear');
                setJustReset(true);
                if (resetTimerRef.current !== null) {
                  window.clearTimeout(resetTimerRef.current);
                }
                resetTimerRef.current = window.setTimeout(() => {
                  setJustReset(false);
                  resetTimerRef.current = null;
                }, 1200);
              }}
              className={`ml-btn-secondary whitespace-nowrap shrink-0 ${
                justReset
                  ? '!border-emerald-500/55 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300'
                  : ''
              }`}
            >
              {justReset ? (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Defaults Restored</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Reset Defaults</span>
                </>
              )}
            </button>
            <span role="status" aria-live="polite" className="sr-only">
              {justReset ? 'Laboratory parameters reset to defaults.' : ''}
            </span>
          </div>
        </div>

        {/* Presets Bar */}
        <div className="mt-4 sm:mt-5 space-y-2">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            Signal Presets
          </div>
          <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0" role="group" aria-label="Signal presets">
            {(
              [
                { id: 'am-linear', label: 'AM Linear' },
                { id: 'am-overmod', label: 'AM Over-Mod' },
                { id: 'ssb-usb', label: 'SSB-USB (Hilbert)' },
                { id: 'dsb-phase-err', label: 'LO Phase Error' },
                { id: 'wbfm', label: 'Wideband FM' },
                { id: 'pm-phase', label: 'PM Phase' },
                { id: 'gibbs-square', label: 'Fourier Gibbs' },
                { id: 'low-snr', label: 'Low-SNR AWGN' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={activePreset === p.id}
                data-active={activePreset === p.id}
                onClick={() => applyPreset(p.id)}
                className="ml-chip shrink-0"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive 4-Stage Signal Chain Flow */}
        <div className="mt-3.5 sm:mt-5 flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('source');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:px-4 text-left transition-all cursor-pointer ${
              activeTab === 'source'
                ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/25'
                : 'ml-card ml-card-interactive'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                01 · Source m(t)
              </div>
              <div className="mt-1 truncate font-mono text-xs sm:text-sm font-medium text-[var(--ml-text-primary)]">
                {config.source.waveform} · {config.source.frequencyHz} Hz · {config.source.amplitude.toFixed(1)} V
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('txrx');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:px-4 text-left transition-all cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/25'
                : 'ml-card ml-card-interactive'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                02 · Tx Modulator s(t)
              </div>
              <div className="mt-1 truncate font-mono text-xs sm:text-sm font-medium text-[var(--ml-text-primary)]">
                {config.txRx.modulation.toUpperCase()}
                {config.txRx.modulation !== 'baseband' ? ` · fc=${config.txRx.carrierFrequencyHz} Hz` : ' · Direct'}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('channel');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:px-4 text-left transition-all cursor-pointer ${
              activeTab === 'channel'
                ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/25'
                : 'ml-card ml-card-interactive'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                03 · Physical Channel
              </div>
              <div className="mt-1 truncate font-mono text-xs sm:text-sm font-medium text-[var(--ml-text-primary)]">
                {config.channel.awgnEnabled ? `AWGN ${config.channel.snrDb} dB` : 'Noiseless'} · Atten {config.channel.attenuationDb} dB
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('txrx');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-3 sm:px-4 text-left transition-all cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/25'
                : 'ml-card ml-card-interactive'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                04 · Rx Demodulator
              </div>
              <div className="mt-1 truncate font-mono text-xs sm:text-sm font-medium text-[var(--ml-text-primary)]">
                {config.txRx.demodulation} · {config.txRx.receiverAgcEnabled ? 'AGC On' : 'AGC Off'}
              </div>
            </div>
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                demodMismatch ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Active Experiment Guide + Live Math Card */}
        <div className="ml-feature-band mt-3.5 sm:mt-5 rounded-2xl border p-4 sm:p-6">
          <button
            type="button"
            onClick={() => setMobileGuideOpen((v) => !v)}
            aria-expanded={mobileGuideOpen}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left lg:hidden cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
              <span className="truncate font-display text-base font-semibold text-[var(--ml-text-primary)]">
                {guide.title}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[var(--ml-accent-text)]">
              <span>{mobileGuideOpen ? 'Hide' : 'Guide & Math'}</span>
              {mobileGuideOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </span>
          </button>

          <div className={`${mobileGuideOpen ? 'ml-reveal mt-3 grid' : 'hidden'} gap-4 lg:grid lg:grid-cols-12 lg:items-center`}>
            <div className="min-w-0 lg:col-span-7">
              <div className="hidden lg:flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
                <span className="ml-h3">
                  {guide.title}
                </span>
                {loadedFromApp && (
                  <span className="font-mono text-xs sm:text-[13px] text-[var(--ml-accent-text)]">
                    · Loaded from {loadedFromApp}
                  </span>
                )}
              </div>
              <p className="ml-body-sm lg:mt-2">
                {guide.description}
              </p>
            </div>

            <div className="ml-plot min-w-0 rounded-xl border px-3.5 sm:px-4 py-2.5 sm:py-3 lg:col-span-5">
              <div className="ml-label font-medium">
                Active Model · {activeFormula.label}
              </div>
              <div className="mt-1.5 overflow-x-auto text-sm sm:text-base text-[var(--ml-accent-text)]">
                <MathFormula latex={activeFormula.latex} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Workbench */}
      <div className="mt-4 sm:mt-6 grid gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Left Compact Control Deck */}
        <aside className="min-w-0 space-y-4 lg:col-span-4">
          <button
            type="button"
            onClick={() => setMobileControlsOpen((v) => !v)}
            aria-expanded={mobileControlsOpen}
            className="ml-card flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#c2cfe0] px-4 py-2.5 text-left text-sm font-semibold text-[#066d78] dark:border-[#3e4856] dark:text-[#47d3d5] lg:hidden cursor-pointer"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Sliders className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
              <span className="truncate">
                Adjust Parameters ({config.txRx.modulation.toUpperCase()} · {config.source.waveform})
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-[#52647b] dark:text-slate-300">
              <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
              {mobileControlsOpen ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </span>
          </button>

          <div className={`${mobileControlsOpen ? 'ml-reveal block' : 'hidden'} space-y-4 lg:block`}>
            {/* Control Deck Stage Selector Tabs */}
            <div
              className="ml-segmented flex w-full max-w-full flex-nowrap overflow-x-auto no-scrollbar"
              role="tablist"
              aria-label="Laboratory control deck stages"
            >
              {(
                [
                  { id: 'source', label: '1. Source' },
                  { id: 'txrx', label: '2. Tx & Rx' },
                  { id: 'channel', label: '3. Channel' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  data-active={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
                  className="ml-segmented-tab flex-1 !px-2 lg:!px-1.5 xl:!px-2.5 lg:!text-[11.5px] xl:!text-[13px] whitespace-nowrap"
                >
                  {tab.label}
                </button>
              ))}
            </div>

          {/* Section 1: Input / Source */}
          {showSourceControls && (
            <section className="ml-card ml-tab-panel rounded-2xl border p-4 sm:p-5">
              <h2 className="ml-h3 text-[var(--ml-accent-text)]">
                1. Input / Source Parameters
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <div>
                  <label htmlFor="lab-waveform" className="block font-medium text-[var(--ml-text-secondary)]">
                    Signal Type
                  </label>
                  <select
                    id="lab-waveform"
                    value={config.source.waveform}
                    onChange={(e) => updateSource({ waveform: e.target.value as WaveformType })}
                    className="ml-select mt-1.5 w-full"
                  >
                    <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal</option>
                    <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
                    <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
                    <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse</option>
                  </select>
                </div>

                <SliderControl
                  id="lab-amp"
                  label="Message Amplitude (Am)"
                  value={config.source.amplitude}
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  unit="V"
                  onChange={(v) => updateSource({ amplitude: v })}
                />

                <SliderControl
                  id="lab-freq"
                  label="Message Frequency (fm)"
                  value={config.source.frequencyHz}
                  min={16}
                  max={120}
                  step={4}
                  unit="Hz"
                  onChange={(v) => updateSource({ frequencyHz: v })}
                />

                <SliderControl
                  id="lab-phase"
                  label="Initial Phase"
                  value={config.source.phaseDeg}
                  min={0}
                  max={180}
                  step={15}
                  unit="deg"
                  onChange={(v) => updateSource({ phaseDeg: v })}
                />

                {config.source.waveform === 'pulse' && (
                  <SliderControl
                    id="lab-duty"
                    label="Pulse Duty Cycle"
                    value={config.source.dutyCycle}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    unit=""
                    onChange={(v) => updateSource({ dutyCycle: v })}
                  />
                )}

                <SliderControl
                  id="lab-dc"
                  label="DC Offset"
                  value={config.source.dcOffset}
                  min={-1.0}
                  max={1.0}
                  step={0.1}
                  unit="V"
                  onChange={(v) => updateSource({ dcOffset: v })}
                />

                <SliderControl
                  id="lab-harmonics"
                  label="Fourier Harmonics (N)"
                  value={config.source.harmonicsCount}
                  min={1}
                  max={35}
                  step={1}
                  unit="terms"
                  onChange={(v) => updateSource({ harmonicsCount: v })}
                />
              </div>
            </section>
          )}

          {/* Section 2: Transmitter & Receiver */}
          {showTxRxControls && (
            <section className="ml-card ml-tab-panel rounded-2xl border p-4 sm:p-5">
              <h2 className="ml-h3 text-[var(--ml-accent-text)]">
                2. Transmitter &amp; Receiver
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2 min-w-0">
                  <div className="min-w-0">
                    <label htmlFor="lab-mod" className="block font-medium text-[var(--ml-text-secondary)]">
                      Modulation Scheme
                    </label>
                    <select
                      id="lab-mod"
                      value={config.txRx.modulation}
                      onChange={(e) => {
                        const mod = e.target.value as ModulationScheme;
                        updateTxRx({
                          modulation: mod,
                          demodulation: getRecommendedDemodulator(mod),
                        });
                      }}
                      className="ml-select mt-1.5 w-full"
                    >
                      <option value="baseband" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Baseband</option>
                      <option value="am" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Conventional AM</option>
                      <option value="dsb-sc" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">DSB-SC</option>
                      <option value="ssb-usb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">SSB-USB (Upper)</option>
                      <option value="ssb-lsb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">SSB-LSB (Lower)</option>
                      <option value="vsb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">VSB (Vestigial Sideband)</option>
                      <option value="fm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">FM (Frequency)</option>
                      <option value="pm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">PM (Phase)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-demod" className="block font-medium text-[var(--ml-text-secondary)]">
                      Demodulator
                    </label>
                    <select
                      id="lab-demod"
                      value={config.txRx.demodulation}
                      onChange={(e) =>
                        updateTxRx({ demodulation: e.target.value as DemodulationScheme })
                      }
                      className="ml-select mt-1.5 w-full"
                    >
                      <option value="none" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Direct / LPF</option>
                      <option value="envelope" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Envelope Detector</option>
                      <option value="coherent" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Coherent LO</option>
                      <option value="quadrature-fm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Quadrature FM</option>
                      <option value="phase-pm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Phase Discriminator (PM)</option>
                    </select>
                  </div>
                </div>

                {config.txRx.modulation !== 'baseband' && (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="lab-fc" className="font-medium text-[var(--ml-text-secondary)]">
                          Carrier Frequency (fc)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="lab-fc-number"
                            aria-label="Carrier Frequency (fc) in Hz"
                            type="number"
                            min={200}
                            max={2400}
                            step={20}
                            value={draftFcText}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setDraftFcText(raw);
                              if (raw === '' || raw === '-' || raw.endsWith('.')) return;
                              const v = Number(raw);
                              if (Number.isFinite(v) && v >= 200 && v <= 2400) {
                                updateTxRx({ carrierFrequencyHz: v });
                              }
                            }}
                            onBlur={() => {
                              const parsed = Number(draftFcText);
                              if (!Number.isFinite(parsed) || draftFcText.trim() === '') {
                                setDraftFcText(String(config.txRx.carrierFrequencyHz));
                                return;
                              }
                              const clamped = Math.min(2400, Math.max(200, parsed));
                              setDraftFcText(String(clamped));
                              if (clamped !== config.txRx.carrierFrequencyHz) {
                                updateTxRx({ carrierFrequencyHz: clamped });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              } else if (e.key === 'Escape') {
                                setDraftFcText(String(config.txRx.carrierFrequencyHz));
                                e.currentTarget.blur();
                              }
                            }}
                            className="ml-input !min-h-[38px] w-24 !px-2.5 !py-1 text-right font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums"
                          />
                          <span className="font-mono text-xs text-[var(--ml-text-muted)]">Hz</span>
                        </div>
                      </div>
                      <input
                        id="lab-fc"
                        type="range"
                        min={200}
                        max={2400}
                        step={20}
                        value={config.txRx.carrierFrequencyHz}
                        onChange={(e) => updateTxRx({ carrierFrequencyHz: Number(e.target.value) })}
                        className="moged-slider w-full"
                      />
                    </div>

                    <SliderControl
                      id="lab-ac"
                      label="Carrier Amplitude (Ac)"
                      value={config.txRx.carrierAmplitude}
                      min={0.4}
                      max={2.0}
                      step={0.1}
                      unit="V"
                      onChange={(v) => updateTxRx({ carrierAmplitude: v })}
                    />
                  </>
                )}

                {config.txRx.modulation === 'am' && (
                  <SliderControl
                    id="lab-mu"
                    label="AM Modulation Index (μ)"
                    value={config.txRx.amModulationIndex}
                    min={0.1}
                    max={1.8}
                    step={0.05}
                    unit=""
                    onChange={(v) => updateTxRx({ amModulationIndex: v })}
                  />
                )}

                {config.txRx.modulation === 'fm' && (
                  <SliderControl
                    id="lab-beta"
                    label="FM Modulation Index (β)"
                    value={config.txRx.fmBeta}
                    min={0.2}
                    max={6.0}
                    step={0.1}
                    unit=""
                    onChange={(v) => updateTxRx({ fmBeta: v })}
                  />
                )}

                {config.txRx.modulation === 'pm' && (
                  <SliderControl
                    id="lab-pm"
                    label="PM Phase Deviation (kp·Am)"
                    value={config.txRx.pmDeviationRad}
                    min={0.2}
                    max={4.0}
                    step={0.1}
                    unit="rad"
                    onChange={(v) => updateTxRx({ pmDeviationRad: v })}
                  />
                )}

                {(config.txRx.modulation === 'am' ||
                  config.txRx.modulation === 'dsb-sc' ||
                  config.txRx.modulation === 'ssb-usb' ||
                  config.txRx.modulation === 'ssb-lsb' ||
                  config.txRx.modulation === 'vsb' ||
                  config.txRx.demodulation === 'coherent') && (
                  <div className="space-y-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-3.5">
                    <label
                      htmlFor="lab-lo-phase-toggle"
                      className="flex min-h-[38px] items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="font-medium text-[#243652] dark:text-slate-200">
                        LO Phase Error Toggle (Δφ)
                      </span>
                      <input
                        id="lab-lo-phase-toggle"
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
                        className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                      />
                    </label>
                    {config.txRx.localOscPhaseErrorEnabled && (
                      <SliderControl
                        id="lab-lo-err"
                        label="LO Phase Sync Error (Δφ)"
                        value={config.txRx.localOscPhaseErrorDeg}
                        min={-180}
                        max={180}
                        step={5}
                        unit="deg"
                        onChange={(v) => updateTxRx({ localOscPhaseErrorDeg: v })}
                      />
                    )}

                    <label
                      htmlFor="lab-lo-freq-toggle"
                      className="flex min-h-[38px] items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="font-medium text-[#243652] dark:text-slate-200">
                        LO Frequency Error Toggle (Δf)
                      </span>
                      <input
                        id="lab-lo-freq-toggle"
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
                        className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                      />
                    </label>
                    {config.txRx.localOscFreqErrorEnabled && (
                      <SliderControl
                        id="lab-lo-freq-err"
                        label="LO Frequency Offset (Δf)"
                        value={config.txRx.localOscFreqErrorHz ?? 0}
                        min={-60}
                        max={60}
                        step={2}
                        unit="Hz"
                        onChange={(v) => updateTxRx({ localOscFreqErrorHz: v })}
                      />
                    )}

                    {config.txRx.demodulation === 'envelope' &&
                      (config.txRx.localOscPhaseErrorEnabled ||
                        config.txRx.localOscFreqErrorEnabled) && (
                        <p className="text-xs leading-relaxed text-[var(--ml-text-muted)]">
                          Envelope detection is noncoherent and physically unaffected by LO phase or frequency offset.
                        </p>
                      )}
                  </div>
                )}

                <label
                  htmlFor="lab-agc-toggle"
                  className="flex min-h-[44px] items-start justify-between gap-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-3.5 cursor-pointer"
                >
                  <div>
                    <span className="block font-medium text-[#243652] dark:text-slate-200">
                      Receiver Automatic Gain Control (AGC)
                    </span>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--ml-text-muted)]">
                      Compensates path loss so demodulated scale matches source amplitude.
                    </p>
                  </div>
                  <input
                    id="lab-agc-toggle"
                    type="checkbox"
                    checked={config.txRx.receiverAgcEnabled}
                    onChange={(e) => updateTxRx({ receiverAgcEnabled: e.target.checked })}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                  />
                </label>
              </div>
            </section>
          )}

          {/* Section 3: Channel */}
          {showChannelControls && (
            <section className="ml-card ml-tab-panel rounded-2xl border p-4 sm:p-5">
              <h2 className="ml-h3 text-[var(--ml-accent-text)]">
                3. Channel Impairments
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <div>
                  <SliderControl
                    id="lab-atten"
                    label="Path Attenuation"
                    value={config.channel.attenuationDb}
                    min={0}
                    max={24}
                    step={1}
                    unit="dB"
                    onChange={(v) => updateChannel({ attenuationDb: v })}
                  />
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ml-text-muted)]">
                    Attenuates r(t) before demodulation; signal and channel noise scale equally so SNR stays invariant.
                  </p>
                </div>

                <label
                  htmlFor="lab-awgn-toggle"
                  className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="font-medium text-[#243652] dark:text-slate-200">
                    Enable AWGN Noise
                  </span>
                  <input
                    id="lab-awgn-toggle"
                    type="checkbox"
                    checked={config.channel.awgnEnabled}
                    onChange={(e) => updateChannel({ awgnEnabled: e.target.checked })}
                    className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                  />
                </label>

                {config.channel.awgnEnabled && (
                  <SliderControl
                    id="lab-snr"
                    label="Target Channel SNR"
                    value={config.channel.snrDb}
                    min={-2}
                    max={32}
                    step={1}
                    unit="dB"
                    onChange={(v) => updateChannel({ snrDb: v })}
                  />
                )}

                <label
                  htmlFor="lab-lpf-toggle"
                  className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="font-medium text-[#243652] dark:text-slate-200">
                    Channel Bandlimit Filter
                  </span>
                  <input
                    id="lab-lpf-toggle"
                    type="checkbox"
                    checked={config.channel.lowPassFilterEnabled}
                    onChange={(e) => updateChannel({ lowPassFilterEnabled: e.target.checked })}
                    className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                  />
                </label>

                {config.channel.lowPassFilterEnabled && (
                  <SliderControl
                    id="lab-cutoff"
                    label="Filter Cutoff Frequency"
                    value={config.channel.cutoffFrequencyHz}
                    min={200}
                    max={3000}
                    step={100}
                    unit="Hz"
                    onChange={(v) => updateChannel({ cutoffFrequencyHz: v })}
                  />
                )}

                <label
                  htmlFor="lab-multipath-toggle"
                  className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="font-medium text-[#243652] dark:text-slate-200">
                    Multipath Echo
                  </span>
                  <input
                    id="lab-multipath-toggle"
                    type="checkbox"
                    checked={config.channel.multipathEnabled}
                    onChange={(e) => updateChannel({ multipathEnabled: e.target.checked })}
                    className="h-4 w-4 accent-[#087f8c] dark:accent-[#35c6c8] cursor-pointer"
                  />
                </label>

                {config.channel.multipathEnabled && (
                  <SliderControl
                    id="lab-multipath-gain"
                    label="Echo Reflection Gain"
                    value={config.channel.multipathGain}
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    unit=""
                    onChange={(v) => updateChannel({ multipathGain: v })}
                  />
                )}
              </div>
            </section>
          )}
          </div>
        </aside>

        {/* Right Displays & Calibrated Telemetry */}
        <div className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-8">
          {/* Actionable Receiver Compatibility Notice */}
          {demodMismatch && (
            <div
              role="status"
              aria-live="polite"
              className="ml-reveal flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#087f8c]/45 bg-[#e3f4f6] px-4 py-3.5 text-sm text-[#17243a] dark:border-[#35c6c8]/45 dark:bg-[#35c6c8]/10 dark:text-[#f1f4f8]"
            >
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                <span>{demodMismatch}</span>
              </div>
              <button
                type="button"
                onClick={() => updateTxRx({ demodulation: optimalDemod })}
                className="ml-btn-primary min-h-[44px] sm:min-h-[40px] rounded-lg px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Match Optimal Receiver
              </button>
            </div>
          )}

          {/* Physics / Over-Modulation / Nyquist Warnings */}
          {(result.measurements.isOverModulated ||
            result.measurements.nyquistWarning ||
            lowCarrierRatioWarning) && (
            <div
              role="alert"
              className="ml-reveal flex flex-col gap-2 rounded-xl border border-amber-600/40 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
            >
              {result.measurements.isOverModulated && (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    Over-Modulation Detected (μ = {config.txRx.amModulationIndex.toFixed(2)} &gt; 1.0): Envelope reversal introduces diode detector distortion (Output SNR: {result.measurements.outputSnrDb.toFixed(1)} dB).
                  </span>
                </div>
              )}
              {result.measurements.nyquistWarning && (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    Aliasing Caution: Carrier sidebands extend to {result.measurements.bandwidthEndHz.toFixed(0)} Hz near Nyquist ({effectiveConfig.sampleRateHz / 2} Hz).
                  </span>
                </div>
              )}
              {lowCarrierRatioWarning && (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    Low Carrier-to-Message Ratio (fc = {config.txRx.carrierFrequencyHz} Hz vs. fm = {config.source.frequencyHz} Hz): Sidebands overlap near baseband.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Live End-to-End Signal Propagation (Tx -> Channel -> Rx) */}
          <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="ml-h3">
                  Live End-to-End Signal Chain (Tx → Channel → Rx)
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                  Follow computed samples from baseband source m(t) through modulation, channel impairments, and demodulation. Click any waveform to pause and inspect that instant.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--ml-accent-text)]">
                {effectiveConfig.txRx.modulation.toUpperCase()} → {effectiveConfig.txRx.demodulation}
              </span>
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
              totalSteps={windowSampleCount}
              currentStep={playback.cursorIndex}
              onSeekStep={playback.scrubToIndex}
              seekLabel="Timeline sample position"
              progressPct={
                windowSampleCount > 1
                  ? (playback.cursorIndex / (windowSampleCount - 1)) * 100
                  : 0
              }
              stageLabel={
                effectiveConfig.txRx.modulation === 'baseband'
                  ? 'Baseband Fourier Synthesis → Channel → Receiver Filter'
                  : `Source m(t) → ${effectiveConfig.txRx.modulation.toUpperCase()} Tx → Channel (${effectiveConfig.channel.awgnEnabled ? `${effectiveConfig.channel.snrDb} dB AWGN` : 'Clean'}) → ${effectiveConfig.txRx.demodulation} Rx`
              }
              readoutText={playbackReadout}
            />

            <SignalChainAnimator
              config={effectiveConfig}
              result={result}
              cursorIndex={playback.cursorIndex}
              isPlaying={playback.isPlaying && playback.mode === 'dynamic'}
              windowSamples={windowSampleCount}
              onSelectSampleIndex={playback.scrubToIndex}
            />
          </section>

          {/* Time-Domain Oscilloscope */}
          <section className="ml-card rounded-2xl border p-4 sm:p-6">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <h2 className="ml-h3">
                  Time-Domain Oscilloscope
                </h2>
                <p className="ml-label mt-0.5 hidden sm:block">
                  Hover or click waveform for calibrated voltage &amp; millisecond probe
                </p>
              </div>

              {/* Time Window Zoom */}
              <div className="ml-segmented max-w-full flex-nowrap overflow-x-auto no-scrollbar" role="group" aria-label="Time window duration">
                {(
                  [
                    { val: 130, label: '16 ms' },
                    { val: 320, label: '39 ms' },
                    { val: 640, label: '78 ms' },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.val}
                    type="button"
                    aria-pressed={timeWindow === w.val}
                    data-active={timeWindow === w.val}
                    onClick={() => setTimeWindow(w.val)}
                    className="ml-segmented-tab !min-h-[36px] font-mono text-xs"
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3.5 flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0" role="group" aria-label="Visible oscilloscope traces">
              {traceCatalog.map((t) => {
                const active = visibleTraces.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTrace(t.key)}
                    className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs sm:text-[13px] font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[var(--ml-accent)]/55 bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)] shadow-2xs'
                        : 'ml-panel text-[var(--ml-text-muted)] hover:border-[var(--ml-border-strong)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-2 w-3 rounded-[2px]"
                      style={{ backgroundColor: t.color }}
                      aria-hidden="true"
                    />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <OscilloscopePlot
              samples={result.samples}
              visibleTraces={visibleTraces}
              windowCycles={timeWindow}
              heightClass="h-56 sm:h-84"
              activeSampleIndex={activeSampleIndex}
              onSelectSampleIndex={playback.scrubToIndex}
            />
          </section>

          {/* Frequency Domain + I/Q Diagrams */}
          <div className="grid gap-4 sm:gap-6 md:grid-cols-12 lg:grid-cols-1 xl:grid-cols-12">
            <section className="ml-card min-w-0 rounded-2xl border p-4 sm:p-6 md:col-span-7 lg:col-span-1 xl:col-span-7">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="ml-h3">
                    Frequency Spectrum (FFT)
                  </h2>
                  <div className="mt-0.5 font-mono text-xs sm:text-[13px] text-[var(--ml-accent-text)]">
                    Band: {result.measurements.bandwidthStartHz.toFixed(0)}–{result.measurements.bandwidthEndHz.toFixed(0)} Hz (BW {result.measurements.carsonBandwidthHz.toFixed(0)} Hz)
                  </div>
                </div>

                {/* Spectrum Frequency Span Selector */}
                <div className="ml-segmented max-w-full flex-nowrap overflow-x-auto no-scrollbar" role="group" aria-label="Spectrum frequency display span">
                  {(
                    [
                      { val: 'auto', label: 'Auto' },
                      { val: 600, label: '600 Hz' },
                      { val: 1600, label: '1.6 kHz' },
                      { val: 3200, label: '3.2 kHz' },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={String(sp.val)}
                      type="button"
                      aria-pressed={spectrumSpan === sp.val}
                      data-active={spectrumSpan === sp.val}
                      onClick={() => setSpectrumSpan(sp.val)}
                      className="ml-segmented-tab !min-h-[36px] !px-2.5 font-mono text-xs"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              <SpectrumPlot
                spectrum={result.spectrum}
                carrierFreqHz={
                  config.txRx.modulation === 'baseband'
                    ? 0
                    : config.txRx.carrierFrequencyHz
                }
                carsonBandwidthHz={result.measurements.carsonBandwidthHz}
                bandwidthStartHz={result.measurements.bandwidthStartHz}
                bandwidthEndHz={result.measurements.bandwidthEndHz}
                maxDisplayFreqHz={computedMaxDisplayFreqHz}
                heightClass="h-52 sm:h-76"
              />
            </section>

            <section className="ml-card min-w-0 rounded-2xl border p-4 sm:p-6 md:col-span-5 lg:col-span-1 xl:col-span-5">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="ml-h3">
                  I/Q Complex Envelope
                </h2>
                <span className="font-mono text-xs sm:text-sm text-[var(--ml-indigo-text)]">z̃(t) = I + jQ</span>
              </div>
              <IQPhasorPlot
                trajectory={result.iqTrajectory}
                heightClass="h-52 sm:h-76"
                activeSampleIndex={activeSampleIndex}
              />
            </section>
          </div>

          {/* Numerical Measurements Grid */}
          <section className="ml-card rounded-2xl border p-4 sm:p-6">
            <h2 className="ml-h3">
              Calibrated Signal &amp; Link Measurements
            </h2>
            <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-2.5 sm:gap-4 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              <MetricBox
                label="Pre-Detection SNR"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.preDetectionSnrDb.toFixed(2)
                    : '∞'
                }
                unit={config.channel.awgnEnabled ? 'dB' : 'Noiseless'}
                accent="text-[#066d78] dark:text-[#47d3d5]"
              />
              <MetricBox
                label="Post-Detection SNR"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.postDetectionSnrDb.toFixed(2)
                    : '∞'
                }
                unit={config.channel.awgnEnabled ? 'dB' : 'Noiseless'}
                accent="text-emerald-700 dark:text-emerald-400"
              />
              <MetricBox
                label="Output SNR"
                value={result.measurements.outputSnrDb.toFixed(1)}
                unit="dB"
                accent={
                  result.measurements.outputSnrDb < 12
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }
              />
              <MetricBox
                label="Theoretical BW"
                value={result.measurements.carsonBandwidthHz.toFixed(0)}
                unit="Hz"
              />
              <MetricBox
                label="Message Power"
                value={result.measurements.messagePowerW.toFixed(3)}
                unit="W"
              />
              <MetricBox
                label="Tx Signal Power"
                value={result.measurements.txPowerW.toFixed(3)}
                unit="W"
              />
              <MetricBox
                label="Rx Signal Power"
                value={result.measurements.rxSignalPowerW.toFixed(4)}
                unit="W"
              />
              <MetricBox
                label="Noise Power"
                value={result.measurements.noisePowerW.toExponential(2)}
                unit="W"
              />
              <MetricBox
                label="Dominant Tx Peak"
                value={result.measurements.dominantTxFreqHz.toFixed(0)}
                unit="Hz"
              />
            </div>

            {/* AM Carrier vs Sideband Power Breakdown */}
            {config.txRx.modulation === 'am' && (
              <div className="mt-5 border-t border-[#d8e1ed] dark:border-[#303945] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[#243652] dark:text-slate-200">
                    AM Power Budget: Carrier vs. Useful Sidebands
                  </span>
                  <span className="font-mono text-[#066d78] dark:text-[#47d3d5]">
                    Efficiency η = {result.measurements.modulationEfficiencyPct.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div className="ml-panel rounded-lg border px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Carrier Power (Pc)</div>
                    <div className="mt-1 text-base font-semibold text-[#17243a] dark:text-slate-200 tabular-nums">
                      {result.measurements.carrierPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="ml-panel rounded-lg border px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Sideband Power (Psb)</div>
                    <div className="mt-1 text-base font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                      {result.measurements.sidebandPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="ml-panel rounded-lg border px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Peak Tx Voltage</div>
                    <div className="mt-1 text-base font-semibold text-[#17243a] dark:text-white tabular-nums">
                      {result.measurements.peakTxAmplitudeV.toFixed(3)} V
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#d8e1ed] dark:bg-[#232b35]">
                  <div
                    className="h-full bg-[#087f8c] dark:bg-[#35c6c8] transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(2, result.measurements.modulationEfficiencyPct))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* FM Bessel Sidebands */}
            {config.txRx.modulation === 'fm' && (
              <div className="mt-5 border-t border-[#d8e1ed] dark:border-[#303945] pt-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[#243652] dark:text-slate-200">
                    FM Bessel Sideband Magnitudes |Ac·Jn(β)|
                  </span>
                  <span className="font-mono text-[#52647b] dark:text-[#8793a3]">
                    Carrier Pc: {result.measurements.carrierPowerW.toFixed(3)} W
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center font-mono text-xs sm:grid-cols-4 xl:grid-cols-7">
                  {result.besselSidebands.map((b) => {
                    const pct = Math.min(
                      100,
                      (b.amplitude / Math.max(0.1, config.txRx.carrierAmplitude)) * 100
                    );
                    return (
                      <div
                        key={b.order}
                        className="ml-panel rounded-lg border p-2.5"
                      >
                        <div className="text-xs text-[#52647b] dark:text-[#8793a3]">J{b.order}(β)</div>
                        <div className="mt-1 text-sm font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                          {b.amplitude.toFixed(2)}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-[#d8e1ed] dark:bg-[#232b35]">
                          <div className="h-full bg-[#087f8c] dark:bg-[#35c6c8]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SSB Spectral Summary */}
            {(config.txRx.modulation === 'ssb-usb' ||
              config.txRx.modulation === 'ssb-lsb') && (
              <div className="mt-5 grid gap-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-4 sm:grid-cols-3 font-mono text-sm">
                <div className="ml-panel rounded-lg border px-3.5 py-2.5">
                  <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Active Sideband</div>
                  <div className="mt-1 font-semibold text-[#066d78] dark:text-[#47d3d5]">
                    {config.txRx.modulation === 'ssb-usb'
                      ? `USB [fc, fc + fm]`
                      : `LSB [fc − fm, fc]`}
                  </div>
                </div>
                <div className="ml-panel rounded-lg border px-3.5 py-2.5">
                  <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Occupied Spectral Band</div>
                  <div className="mt-1 font-semibold text-[#17243a] dark:text-white">
                    {result.measurements.bandwidthStartHz.toFixed(0)} –{' '}
                    {result.measurements.bandwidthEndHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="ml-panel rounded-lg border px-3.5 py-2.5">
                  <div className="text-xs text-[#52647b] dark:text-[#8793a3]">Bandwidth vs. AM/DSB</div>
                  <div className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    50% Saved (B = fm)
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  );
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: SliderControlProps) {
  const formatted = Number.isInteger(step) ? value.toFixed(0) : value.toFixed(2);
  return (
    <div className="pt-1">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium text-[var(--ml-text-secondary)]">
          {label}
        </label>
        <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums">
          {formatted} {unit}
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

function MetricBox({
  label,
  value,
  unit,
  accent = 'text-[var(--ml-text-primary)]',
}: {
  label: string;
  value: string;
  unit: string;
  accent?: string;
}) {
  return (
    <div className="ml-metric-tile">
      <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
        {label}
      </div>
      <div className={`mt-1.5 truncate font-mono text-lg sm:text-xl font-bold tabular-nums ${accent}`}>
        {value}
        {unit && <span className="ml-1 text-xs font-medium text-[var(--ml-text-muted)]">{unit}</span>}
      </div>
    </div>
  );
}
