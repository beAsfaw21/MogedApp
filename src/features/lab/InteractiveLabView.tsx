import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ExperimentContextHeader } from '../../components/lab/ExperimentContextHeader';
import { BroadcastExperimentPanel } from '../../components/lab/experiments/BroadcastExperimentPanel';
import { OpticalExperimentPanel } from '../../components/lab/experiments/OpticalExperimentPanel';
import { RadarExperimentPanel } from '../../components/lab/experiments/RadarExperimentPanel';
import { SatelliteExperimentPanel } from '../../components/lab/experiments/SatelliteExperimentPanel';
import { SdrExperimentPanel } from '../../components/lab/experiments/SdrExperimentPanel';
import { WirelessMimoExperimentPanel } from '../../components/lab/experiments/WirelessMimoExperimentPanel';
import type { AppNavigateFn } from '../../utils/navigation';
import {
  navigateToLesson,
  navigateToResourceItem,
} from '../../utils/navigation';
import { MathFormula } from '../../components/ui/MathFormula';
import { ParameterSlider } from '../../components/ui/ParameterSlider';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import {
  OscilloscopePlot,
  TRACE_CATALOG,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import {
  ALL_EXPERIMENT_DEFINITIONS,
  APPLICATION_EXPERIMENT_REGISTRY,
} from '../../content/experiments/experimentRegistry';
import {
  getFormulaById,
  getResourceLabConfigById,
} from '../../content/resources';
import {
  createDefaultSimulationConfig,
  runSimulation,
} from '../../simulation-engine/engine';
import type {
  EngineeringApplication,
  GeneralSignalLabPresetId,
  ResourceLabLaunchConfig,
  SignalLabLaunchConfig,
} from '../../types/curriculum';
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
  preset: NonNullable<EngineeringApplication['labPreset']>;
}

interface InteractiveLabViewProps {
  externalPreset?: ExternalLabPresetPayload | null;
  activeExperimentId?: ApplicationExperimentId | null;
  unknownExperimentId?: string | null;
  experimentLaunchNonce?: number;
  initialPresetId?: GeneralSignalLabPresetId;
  launchedResourceId?: string | null;
  resourceLaunchNonce?: number;
  onSelectExperiment?: (id: ApplicationExperimentId) => void;
  onExitExperiment?: () => void;
  onBackToApplications?: () => void;
  onDismissUnknownExperiment?: () => void;
  onNavigate?: AppNavigateFn;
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

type ControlTab = 'source' | 'txrx' | 'channel' | 'all';
type TimeWindowOption = 130 | 320 | 640;
type SpectrumSpanOption = 'auto' | 600 | 1600 | 3200;

interface GuideMetadata {
  title: string;
  description: string;
}

const PRESET_GUIDES: Record<Exclude<LabPresetId, 'custom'>, GuideMetadata> = {
  'am-linear': {
    title: 'Clean AM Radio Signal (μ = 0.75)',
    description:
      'The outer signal outline smoothly follows your message without crossing zero. Look at the Carrier vs. Sideband power below to see why standard AM puts most energy into the carrier wave instead of the message.',
  },
  'am-overmod': {
    title: 'Over-Modulated AM Distortion (μ = 1.45)',
    description:
      'When modulation index μ goes above 1.0, the signal outline flips past zero and turns upside down. Even with zero noise, a simple envelope detector produces distorted sound.',
  },
  'ssb-usb': {
    title: 'Single-Sideband Upper Band (50% Less Bandwidth)',
    description:
      'A 90° phase shift (Hilbert transform) removes both the carrier wave and the lower sideband. Only one upper frequency band remains, saving half the spectrum.',
  },
  'dsb-phase-err': {
    title: 'Receiver Phase Mismatch Error (65° Offset)',
    description:
      'Suppressed-carrier AM needs the receiver oscillator to stay synced with the transmitter. When the phase angle is off by 65°, the recovered signal drops to cos(65°) ≈ 42% strength.',
  },
  wbfm: {
    title: 'Wideband FM & Sideband Spread (β = 3.5)',
    description:
      'Notice the signal height stays flat (a circle on the I/Q diagram) while the message hides in changing frequency. Multiple sidebands fill the shaded Carson bandwidth window.',
  },
  'pm-phase': {
    title: 'Phase Modulation & Phase Recovery (Δθ = 1.8 rad)',
    description:
      'Carrier phase angle shifts directly with message height m(t). An unwrapped phase detector reads those angle shifts cleanly to recover the message.',
  },
  'gibbs-square': {
    title: 'Building a Square Wave from Sine Waves (Gibbs Effect, N = 7)',
    description:
      'Adding 7 sine harmonics approximates a square wave, but notice the ~9% overshoot spikes near every sharp vertical jump.',
  },
  'low-snr': {
    title: 'Noise Resistance in Wideband FM (6 dB Channel SNR)',
    description:
      'Even when heavy white noise covers the received radio wave r(t), wideband FM spreads the signal over more bandwidth so the recovered audio stays much cleaner.',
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
    return 'Baseband signals do not use a high-frequency carrier—switch the receiver to Direct Low-Pass Filter.';
  }
  if (mod === 'am' && (demod === 'quadrature-fm' || demod === 'phase-pm' || demod === 'none')) {
    return 'Standard AM stores information in signal height (amplitude)—use an Envelope Detector or Coherent Sync receiver.';
  }
  if ((mod === 'dsb-sc' || mod === 'ssb-usb' || mod === 'ssb-lsb') && demod !== 'coherent') {
    return `${mod.toUpperCase()} removes the carrier wave and flips phase at zero crossings—switch to Coherent Sync (Local Oscillator) to recover it cleanly.`;
  }
  if (mod === 'fm' && demod !== 'quadrature-fm') {
    return 'FM stores information in changing frequency, not height—use Quadrature FM detection for clean recovery.';
  }
  if (mod === 'pm' && demod !== 'phase-pm') {
    return 'PM stores information directly in carrier phase angle—use the Phase Detector (PM) for accurate recovery.';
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

function buildPresetSetup(
  id: Exclude<LabPresetId, 'custom'>,
  patch?: SignalLabLaunchConfig['configPatch']
): {
  config: SimulationConfig;
  traces: TraceKey[];
  tab: ControlTab;
} {
  const next = createDefaultSimulationConfig();
  let traces: TraceKey[] = ['transmitted', 'envelope', 'demodulated'];
  let tab: ControlTab = 'txrx';

  if (id === 'am-linear') {
    next.txRx.modulation = 'am';
    next.txRx.amModulationIndex = 0.75;
    next.txRx.demodulation = 'envelope';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 22;
    traces = ['transmitted', 'envelope', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'am-overmod') {
    next.txRx.modulation = 'am';
    next.txRx.amModulationIndex = 1.45;
    next.txRx.demodulation = 'envelope';
    next.channel.awgnEnabled = false;
    traces = ['transmitted', 'envelope', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'ssb-usb') {
    next.source.frequencyHz = 64;
    next.txRx.modulation = 'ssb-usb';
    next.txRx.demodulation = 'coherent';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 24;
    traces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'dsb-phase-err') {
    next.txRx.modulation = 'dsb-sc';
    next.txRx.demodulation = 'coherent';
    next.txRx.localOscPhaseErrorDeg = 65;
    next.channel.awgnEnabled = false;
    traces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'wbfm') {
    next.txRx.modulation = 'fm';
    next.txRx.fmBeta = 3.5;
    next.txRx.demodulation = 'quadrature-fm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 20;
    traces = ['transmitted', 'message', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'pm-phase') {
    next.txRx.modulation = 'pm';
    next.txRx.pmDeviationRad = 1.8;
    next.txRx.demodulation = 'phase-pm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 22;
    traces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'gibbs-square') {
    next.source.waveform = 'square';
    next.source.frequencyHz = 32;
    next.source.harmonicsCount = 7;
    next.txRx.modulation = 'baseband';
    next.txRx.demodulation = 'none';
    next.channel.awgnEnabled = false;
    traces = ['message', 'fourierApprox'];
    tab = 'source';
  } else if (id === 'low-snr') {
    next.txRx.modulation = 'fm';
    next.txRx.fmBeta = 2.5;
    next.txRx.demodulation = 'quadrature-fm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 6;
    traces = ['received', 'message', 'demodulated'];
    tab = 'channel';
  }

  if (patch?.source) next.source = { ...next.source, ...patch.source };
  if (patch?.txRx) next.txRx = { ...next.txRx, ...patch.txRx };
  if (patch?.channel) next.channel = { ...next.channel, ...patch.channel };

  return { config: next, traces, tab };
}

function createInitialExperimentParams(
  launchedResourceId?: string | null
): ExperimentParamsById {
  const base: ExperimentParamsById = {
    'satellite-telemetry': { ...APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams },
    'pulse-doppler-radar': { ...APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams },
    'optical-fiber': { ...APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams },
    'massive-mimo': { ...APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams },
    'radio-broadcasting': { ...APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams },
    sdr: { ...APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams },
  };
  const resource = getResourceLabConfigById(launchedResourceId ?? undefined);
  if (resource?.labLaunch.mode === 'experiment') {
    const launch = resource.labLaunch;
    switch (launch.experimentId) {
      case 'satellite-telemetry':
        base['satellite-telemetry'] = {
          ...base['satellite-telemetry'],
          ...launch.experimentParamsOverride,
        };
        break;
      case 'pulse-doppler-radar':
        base['pulse-doppler-radar'] = {
          ...base['pulse-doppler-radar'],
          ...launch.experimentParamsOverride,
        };
        break;
      case 'optical-fiber':
        base['optical-fiber'] = {
          ...base['optical-fiber'],
          ...launch.experimentParamsOverride,
        };
        break;
      case 'massive-mimo':
        base['massive-mimo'] = {
          ...base['massive-mimo'],
          ...launch.experimentParamsOverride,
        };
        break;
      case 'radio-broadcasting':
        base['radio-broadcasting'] = {
          ...base['radio-broadcasting'],
          ...launch.experimentParamsOverride,
        };
        break;
      case 'sdr':
        base.sdr = {
          ...base.sdr,
          ...launch.experimentParamsOverride,
        };
        break;
    }
  }
  return base;
}

export function InteractiveLabView({
  externalPreset,
  activeExperimentId = null,
  unknownExperimentId = null,
  experimentLaunchNonce = 0,
  initialPresetId,
  launchedResourceId = null,
  resourceLaunchNonce = 0,
  onSelectExperiment,
  onExitExperiment,
  onBackToApplications,
  onDismissUnknownExperiment,
  onNavigate,
}: InteractiveLabViewProps) {
  const resolvedResource = useMemo(
    () => getResourceLabConfigById(launchedResourceId ?? undefined),
    [launchedResourceId]
  );

  const [experimentParamsById, setExperimentParamsById] = useState<ExperimentParamsById>(
    () => createInitialExperimentParams(launchedResourceId)
  );
  const [isAdvancedMode, setIsAdvancedMode] = useState<boolean>(() =>
    Boolean(
      resolvedResource?.labLaunch.mode === 'experiment' &&
        resolvedResource.labLaunch.forceAdvancedMode
    )
  );

  useEffect(() => {
    if (!activeExperimentId) return;
    const matchingResource =
      resolvedResource?.labLaunch.mode === 'experiment' &&
      resolvedResource.labLaunch.experimentId === activeExperimentId
        ? resolvedResource.labLaunch
        : null;

    if (matchingResource) {
      setExperimentParamsById((prev) => ({
        ...prev,
        [activeExperimentId]: {
          ...APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId].defaultParams,
          ...matchingResource.experimentParamsOverride,
        },
      }));
      if (matchingResource.forceAdvancedMode) {
        setIsAdvancedMode(true);
      }
      return;
    }

    if (experimentLaunchNonce === 0) return;
    setExperimentParamsById((prev) => ({
      ...prev,
      [activeExperimentId]: {
        ...APPLICATION_EXPERIMENT_REGISTRY[activeExperimentId].defaultParams,
      },
    }));
  }, [activeExperimentId, experimentLaunchNonce, resourceLaunchNonce, resolvedResource]);

  const initialSignalSetup = useMemo(() => {
    if (resolvedResource?.labLaunch.mode === 'signal-lab') {
      const setup = buildPresetSetup(
        resolvedResource.labLaunch.presetId,
        resolvedResource.labLaunch.configPatch
      );
      return {
        preset: resolvedResource.labLaunch.presetId as LabPresetId,
        config: setup.config,
        traces: (resolvedResource.labLaunch.visibleTraces as TraceKey[] | undefined) ?? setup.traces,
        tab: resolvedResource.labLaunch.activeTab ?? setup.tab,
        guide: {
          title: `${resolvedResource.title} · Lab Model`,
          description: resolvedResource.labLaunch.summaryText,
        },
      };
    }
    if (initialPresetId) {
      const setup = buildPresetSetup(initialPresetId);
      return {
        preset: initialPresetId as LabPresetId,
        config: setup.config,
        traces: setup.traces,
        tab: setup.tab,
        guide: PRESET_GUIDES[initialPresetId],
      };
    }
    return {
      preset: 'am-linear' as LabPresetId,
      config: createDefaultSimulationConfig(),
      traces: ['transmitted', 'envelope', 'demodulated'] as TraceKey[],
      tab: 'txrx' as ControlTab,
      guide: PRESET_GUIDES['am-linear'],
    };
  }, []);

  const [config, setConfig] = useState<SimulationConfig>(() => initialSignalSetup.config);
  const [visibleTraces, setVisibleTraces] = useState<TraceKey[]>(() => initialSignalSetup.traces);
  const [activePreset, setActivePreset] = useState<LabPresetId>(() => initialSignalSetup.preset);
  const [activeTab, setActiveTab] = useState<ControlTab>(() => initialSignalSetup.tab);
  const [timeWindow, setTimeWindow] = useState<TimeWindowOption>(320);
  const [spectrumSpan, setSpectrumSpan] = useState<SpectrumSpanOption>('auto');
  const [guide, setGuide] = useState<GuideMetadata>(() => initialSignalSetup.guide);
  const [loadedFromApp, setLoadedFromApp] = useState<string | null>(null);

  useEffect(() => {
    if (activeExperimentId) return;
    if (resolvedResource?.labLaunch.mode === 'signal-lab') {
      const launch = resolvedResource.labLaunch;
      const setup = buildPresetSetup(launch.presetId, launch.configPatch);
      setConfig(setup.config);
      setActivePreset(launch.presetId);
      setVisibleTraces((launch.visibleTraces as TraceKey[] | undefined) ?? setup.traces);
      setActiveTab(launch.activeTab ?? setup.tab);
      setLoadedFromApp(null);
      setGuide({
        title: `${resolvedResource.title} · Calibrated Model`,
        description: launch.summaryText,
      });
      return;
    }
    if (initialPresetId && resourceLaunchNonce > 0) {
      const setup = buildPresetSetup(initialPresetId);
      setConfig(setup.config);
      setActivePreset(initialPresetId);
      setVisibleTraces(setup.traces);
      setActiveTab(setup.tab);
      setGuide(PRESET_GUIDES[initialPresetId]);
    }
  }, [activeExperimentId, resolvedResource, resourceLaunchNonce, initialPresetId]);

  useEffect(() => {
    if (!externalPreset) return;
    const p = externalPreset.preset;
    const next = createDefaultSimulationConfig();
    next.source.waveform = p.waveform;
    next.source.frequencyHz = p.frequencyHz;
    if (p.dutyCycle !== undefined) next.source.dutyCycle = p.dutyCycle;
    next.txRx.modulation = p.modulation;
    next.txRx.demodulation = p.demodulation;
    if (p.amModulationIndex !== undefined) next.txRx.amModulationIndex = p.amModulationIndex;
    if (p.fmBeta !== undefined) next.txRx.fmBeta = p.fmBeta;
    if (p.pmDeviationRad !== undefined) next.txRx.pmDeviationRad = p.pmDeviationRad;
    if (p.carrierFrequencyHz !== undefined) next.txRx.carrierFrequencyHz = p.carrierFrequencyHz;
    if (p.attenuationDb !== undefined) next.channel.attenuationDb = p.attenuationDb;
    next.channel.awgnEnabled = p.awgnEnabled;
    next.channel.snrDb = p.snrDb;
    next.channel.multipathEnabled = Boolean(p.multipathEnabled);

    setConfig(next);
    setActivePreset('custom');
    setLoadedFromApp(externalPreset.sourceAppTitle);
    setGuide({ title: p.title, description: p.guide });
    setActiveTab('txrx');

    if (p.modulation === 'baseband') {
      setVisibleTraces(['message', 'received', 'fourierApprox']);
    } else if (p.modulation === 'am') {
      setVisibleTraces(['transmitted', 'envelope', 'demodulated']);
    } else {
      setVisibleTraces(['message', 'demodulated', 'transmitted']);
    }
  }, [externalPreset]);

  const result = useMemo(() => runSimulation(config), [config]);

  const applyPreset = (id: Exclude<LabPresetId, 'custom'>) => {
    setActivePreset(id);
    setLoadedFromApp(null);
    setGuide(PRESET_GUIDES[id]);
    const setup = buildPresetSetup(id);
    setVisibleTraces(setup.traces);
    setActiveTab(setup.tab);
    setConfig(setup.config);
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
    if (config.txRx.modulation === 'baseband') {
      return Math.max(600, Math.min(2400, config.source.frequencyHz * 12));
    }
    const targetEnd = Math.max(
      result.measurements.bandwidthEndHz,
      config.txRx.carrierFrequencyHz + 320
    );
    return Math.min(4000, Math.max(1200, Math.ceil((targetEnd + 240) / 200) * 200));
  }, [
    spectrumSpan,
    config.txRx.modulation,
    config.txRx.carrierFrequencyHz,
    config.source.frequencyHz,
    result.measurements.bandwidthEndHz,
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
    const activeResourceLaunch =
      resolvedResource?.labLaunch.mode === 'experiment' &&
      resolvedResource.labLaunch.experimentId === activeExperimentId
        ? resolvedResource
        : null;
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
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

        {activeResourceLaunch && (
          <ResourceCalibratedModelBanner
            resourceId={activeResourceLaunch.id}
            resourceTitle={activeResourceLaunch.title}
            chapterId={activeResourceLaunch.chapterId}
            topicId={activeResourceLaunch.topicId}
            sectionId={activeResourceLaunch.sectionId}
            labLaunch={activeResourceLaunch.labLaunch}
            onNavigate={onNavigate}
          />
        )}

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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Unknown / Invalid Experiment Fallback Banner */}
      {unknownExperimentId && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 text-amber-100 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <div>
                <div className="text-base font-semibold text-amber-200">
                  Could not find experiment &ldquo;{unknownExperimentId}&rdquo;
                </div>
                <p className="mt-1 moged-body text-slate-200">
                  We opened the General Signal Laboratory instead. You can choose any engineering experiment below or go back to Applications.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onBackToApplications && (
                <button
                  type="button"
                  onClick={onBackToApplications}
                  className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-[15px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Back to Applications
                </button>
              )}
              {onDismissUnknownExperiment && (
                <button
                  type="button"
                  onClick={onDismissUnknownExperiment}
                  className="min-h-[40px] rounded-lg border border-amber-500/40 px-3.5 py-2 text-[15px] font-medium text-amber-200 hover:bg-amber-500/20 cursor-pointer"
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
                className="min-h-[38px] rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[15px] font-medium text-cyan-300 hover:border-cyan-500/60 cursor-pointer"
              >
                {exp.experimentTitle}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header & Experiment Presets */}
      <div className="border-b border-slate-800 pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="moged-page-title text-white headline-balance">
              Interactive Signal Engineering Laboratory
            </h1>
            <p className="mt-1.5 moged-page-subtitle text-slate-300">
              Change signal, transmitter, channel, and receiver settings to watch waveforms, frequency spectra, and signal quality respond live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {onSelectExperiment && (
              <label className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-[#0b1120] px-3.5 py-2 text-[15px] text-slate-200">
                <Compass className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <select
                  value=""
                  aria-label="Open application-specific experiment"
                  onChange={(e) => {
                    if (e.target.value) {
                      onSelectExperiment(e.target.value as ApplicationExperimentId);
                    }
                  }}
                  className="bg-transparent text-[15px] font-medium text-cyan-300 focus:outline-none cursor-pointer"
                >
                  <option value="" disabled className="bg-[#0b1120]">
                    Open Real-World Experiment...
                  </option>
                  {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
                    <option key={exp.experimentId} value={exp.experimentId} className="bg-[#0b1120]">
                      {exp.experimentTitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => applyPreset('am-linear')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-[15px] font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Presets Bar */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-900 p-1.5 w-fit max-w-full">
          {(
            [
              { id: 'am-linear', label: 'Clean AM' },
              { id: 'am-overmod', label: 'AM Over-Mod' },
              { id: 'ssb-usb', label: 'SSB-USB (Half BW)' },
              { id: 'dsb-phase-err', label: 'Phase Sync Error' },
              { id: 'wbfm', label: 'Wideband FM' },
              { id: 'pm-phase', label: 'Phase Mod (PM)' },
              { id: 'gibbs-square', label: 'Fourier Gibbs' },
              { id: 'low-snr', label: 'Noisy Channel' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`min-h-[38px] rounded-md px-3 py-1.5 text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePreset === p.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Interactive 4-Stage Signal Chain Flow */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('source')}
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
              activeTab === 'source'
                ? 'border-cyan-500/60 bg-cyan-500/10'
                : 'border-slate-800 bg-[#0b1120] hover:border-slate-700'
            }`}
          >
            <div>
              <div className="text-[14px] font-semibold text-cyan-300">1. Message Source m(t)</div>
              <div className="mt-0.5 font-mono text-[14px] text-slate-200">
                {config.source.waveform} · {config.source.frequencyHz} Hz · {config.source.amplitude.toFixed(1)} V
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('txrx')}
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-cyan-500/60 bg-cyan-500/10'
                : 'border-slate-800 bg-[#0b1120] hover:border-slate-700'
            }`}
          >
            <div>
              <div className="text-[14px] font-semibold text-cyan-300">2. Transmitter s(t)</div>
              <div className="mt-0.5 font-mono text-[14px] text-slate-200">
                {config.txRx.modulation.toUpperCase()}
                {config.txRx.modulation !== 'baseband' ? ` · fc = ${config.txRx.carrierFrequencyHz} Hz` : ' · Direct'}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('channel')}
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
              activeTab === 'channel'
                ? 'border-cyan-500/60 bg-cyan-500/10'
                : 'border-slate-800 bg-[#0b1120] hover:border-slate-700'
            }`}
          >
            <div>
              <div className="text-[14px] font-semibold text-cyan-300">3. Channel &amp; Noise</div>
              <div className="mt-0.5 font-mono text-[14px] text-slate-200">
                {config.channel.awgnEnabled ? `Noise SNR ${config.channel.snrDb} dB` : 'Clean (No Noise)'} · Loss {config.channel.attenuationDb} dB
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('txrx')}
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-cyan-500/60 bg-cyan-500/10'
                : 'border-slate-800 bg-[#0b1120] hover:border-slate-700'
            }`}
          >
            <div>
              <div className="text-[14px] font-semibold text-cyan-300">4. Receiver Output</div>
              <div className="mt-0.5 font-mono text-[14px] text-slate-200">
                {config.txRx.demodulation} · {config.txRx.receiverAgcEnabled ? 'Auto Gain On' : 'Auto Gain Off'}
              </div>
            </div>
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                demodMismatch ? 'text-amber-400' : 'text-emerald-400'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Active Experiment Guide + Live Math Card */}
        <div className="mt-4 grid gap-4 rounded-xl border border-slate-800 bg-[#0b1120] p-4 sm:p-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span className="moged-card-title text-white">
                {guide.title}
              </span>
              {loadedFromApp && (
                <span className="font-mono moged-support text-cyan-300">
                  · Loaded from {loadedFromApp}
                </span>
              )}
            </div>
            <p className="mt-1.5 moged-body text-slate-300">
              {guide.description}
            </p>
          </div>

          <div className="moged-math-box lg:col-span-5">
            <div className="moged-support font-medium text-slate-400">
              Active Equation · {activeFormula.label}
            </div>
            <div className="mt-1.5 text-cyan-200">
              <MathFormula latex={activeFormula.latex} displayMode variant="display" />
            </div>
          </div>
        </div>

        {resolvedResource?.labLaunch.mode === 'signal-lab' && (
          <div className="mt-4">
            <ResourceCalibratedModelBanner
              resourceId={resolvedResource.id}
              resourceTitle={resolvedResource.title}
              chapterId={resolvedResource.chapterId}
              topicId={resolvedResource.topicId}
              sectionId={resolvedResource.sectionId}
              labLaunch={resolvedResource.labLaunch}
              onNavigate={onNavigate}
            />
          </div>
        )}
      </div>

      {/* Main Two-Zone Workbench */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Control Deck */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Control Deck Stage Selector Tabs */}
          <div className="flex items-center justify-between gap-1 rounded-lg bg-slate-900 p-1">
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
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] flex-1 rounded-md px-2.5 py-1.5 text-[15px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Section 1: Input / Source */}
          {showSourceControls && (
            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
              <h2 className="moged-card-title text-cyan-300">
                1. Message Source Settings
              </h2>
              <p className="mt-1 moged-support text-slate-400">
                Choose the baseband message signal you want to send.
              </p>
              <div className="mt-4 space-y-4">
                <div>
                  <label htmlFor="lab-waveform" className="block moged-control font-medium text-slate-200">
                    Waveform Shape
                  </label>
                  <select
                    id="lab-waveform"
                    value={config.source.waveform}
                    onChange={(e) => updateSource({ waveform: e.target.value as WaveformType })}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-[15px] text-slate-100"
                  >
                    <option value="sine">Sine Wave (Single Tone)</option>
                    <option value="square">Square Wave (Sharp Jumps)</option>
                    <option value="triangle">Triangle Wave (Linear Ramps)</option>
                    <option value="pulse">Rectangular Pulse (On / Off)</option>
                  </select>
                </div>

                <ParameterSlider
                  label="Message Amplitude (Am)"
                  value={config.source.amplitude}
                  displayValue={`${config.source.amplitude.toFixed(2)} V`}
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  unit="V"
                  defaultValue={1.0}
                  description="Peak height of the original baseband message wave."
                  higherEffect="Increases message power and boosts signal strength relative to noise."
                  lowerEffect="Makes the signal weaker and lowers AM modulation depth."
                  onChange={(v) => updateSource({ amplitude: v })}
                />

                <ParameterSlider
                  label="Message Frequency (fm)"
                  value={config.source.frequencyHz}
                  displayValue={`${config.source.frequencyHz} Hz`}
                  min={16}
                  max={120}
                  step={4}
                  unit="Hz"
                  defaultValue={40}
                  description="How fast the original message waveform repeats each second."
                  higherEffect="Spreads sidebands further apart and increases required signal bandwidth."
                  lowerEffect="Produces slower waves and narrower sideband spacing."
                  onChange={(v) => updateSource({ frequencyHz: v })}
                />

                <ParameterSlider
                  label="Starting Phase Shift"
                  value={config.source.phaseDeg}
                  displayValue={`${config.source.phaseDeg}°`}
                  min={0}
                  max={180}
                  step={15}
                  unit="deg"
                  defaultValue={0}
                  compact
                  description="Shifts the starting horizontal position of the message wave in degrees."
                  onChange={(v) => updateSource({ phaseDeg: v })}
                />

                {config.source.waveform === 'pulse' && (
                  <ParameterSlider
                    label="Pulse Duty Cycle"
                    value={config.source.dutyCycle}
                    displayValue={`${Math.round(config.source.dutyCycle * 100)}%`}
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    unit="ratio"
                    defaultValue={0.5}
                    description="Fraction of each cycle where the rectangular pulse stays high."
                    higherEffect="Widens the time pulse and narrows the frequency main lobe."
                    lowerEffect="Makes pulses narrower in time and spreads frequency energy wider."
                    onChange={(v) => updateSource({ dutyCycle: v })}
                  />
                )}

                <ParameterSlider
                  label="DC Offset (Constant Bias)"
                  value={config.source.dcOffset}
                  displayValue={`${config.source.dcOffset.toFixed(1)} V`}
                  min={-1.0}
                  max={1.0}
                  step={0.1}
                  unit="V"
                  defaultValue={0}
                  compact
                  description="Shifts the entire waveform up or down by a steady DC voltage."
                  onChange={(v) => updateSource({ dcOffset: v })}
                />

                <ParameterSlider
                  label="Fourier Sine Harmonics (N)"
                  value={config.source.harmonicsCount}
                  displayValue={`${config.source.harmonicsCount} terms`}
                  min={1}
                  max={35}
                  step={1}
                  unit="terms"
                  defaultValue={9}
                  description="Number of sine waves added together to build square, triangle, or pulse shapes."
                  higherEffect="Makes sharp corners cleaner and pushes Gibbs ringing closer to the edge."
                  lowerEffect="Produces smoother, rounder edges with fewer high-frequency components."
                  onChange={(v) => updateSource({ harmonicsCount: v })}
                />
              </div>
            </section>
          )}

          {/* Section 2: Transmitter & Receiver */}
          {showTxRxControls && (
            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
              <h2 className="moged-card-title text-cyan-300">
                2. Transmitter &amp; Receiver
              </h2>
              <p className="mt-1 moged-support text-slate-400">
                Choose how the message rides on a carrier wave and how the receiver recovers it.
              </p>
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <div>
                    <label htmlFor="lab-mod" className="block moged-control font-medium text-slate-200">
                      Modulation Type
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
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-[15px] text-slate-100"
                    >
                      <option value="baseband">Baseband (No Carrier)</option>
                      <option value="am">Conventional AM</option>
                      <option value="dsb-sc">DSB-SC (Suppressed Carrier)</option>
                      <option value="ssb-usb">SSB-USB (Upper Sideband)</option>
                      <option value="ssb-lsb">SSB-LSB (Lower Sideband)</option>
                      <option value="fm">FM (Frequency Mod)</option>
                      <option value="pm">PM (Phase Mod)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-demod" className="block moged-control font-medium text-slate-200">
                      Receiver Detector
                    </label>
                    <select
                      id="lab-demod"
                      value={config.txRx.demodulation}
                      onChange={(e) =>
                        updateTxRx({ demodulation: e.target.value as DemodulationScheme })
                      }
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-[15px] text-slate-100"
                    >
                      <option value="none">Direct Low-Pass Filter</option>
                      <option value="envelope">Envelope Detector</option>
                      <option value="coherent">Coherent Sync (LO)</option>
                      <option value="quadrature-fm">Quadrature FM Detector</option>
                      <option value="phase-pm">Phase Detector (PM)</option>
                    </select>
                  </div>
                </div>

                {config.txRx.modulation !== 'baseband' && (
                  <>
                    <ParameterSlider
                      label="Carrier Frequency (fc)"
                      value={config.txRx.carrierFrequencyHz}
                      displayValue={`${config.txRx.carrierFrequencyHz} Hz`}
                      min={256}
                      max={1280}
                      step={32}
                      unit="Hz"
                      defaultValue={640}
                      description="Center frequency of the high-speed radio carrier wave."
                      higherEffect="Shifts the signal spectrum higher in frequency, away from 0 Hz."
                      lowerEffect="Moves the spectrum closer to baseband; too low can overlap with message frequencies."
                      onChange={(v) => updateTxRx({ carrierFrequencyHz: v })}
                    />

                    <ParameterSlider
                      label="Carrier Amplitude (Ac)"
                      value={config.txRx.carrierAmplitude}
                      displayValue={`${config.txRx.carrierAmplitude.toFixed(1)} V`}
                      min={0.4}
                      max={2.0}
                      step={0.1}
                      unit="V"
                      defaultValue={1.0}
                      compact
                      description="Peak voltage strength of the transmitted carrier wave."
                      higherEffect="Increases transmitted RF power without changing bandwidth."
                      lowerEffect="Reduces transmitted signal power relative to channel noise."
                      onChange={(v) => updateTxRx({ carrierAmplitude: v })}
                    />
                  </>
                )}

                {config.txRx.modulation === 'am' && (
                  <ParameterSlider
                    label="AM Modulation Index (μ)"
                    value={config.txRx.amModulationIndex}
                    displayValue={config.txRx.amModulationIndex.toFixed(2)}
                    min={0.1}
                    max={1.8}
                    step={0.05}
                    unit="ratio"
                    defaultValue={0.75}
                    description="Controls how strongly the message changes the AM wave height. Keep μ ≤ 1.0 for clean envelope detection."
                    higherEffect="Boosts useful sideband power efficiency, but going above 1.0 flips the envelope and causes severe distortion."
                    lowerEffect="Produces a safe envelope, but wastes more transmitter power in the unmodulated carrier."
                    onChange={(v) => updateTxRx({ amModulationIndex: v })}
                  />
                )}

                {config.txRx.modulation === 'fm' && (
                  <ParameterSlider
                    label="FM Modulation Index (β)"
                    value={config.txRx.fmBeta}
                    displayValue={config.txRx.fmBeta.toFixed(1)}
                    min={0.2}
                    max={6.0}
                    step={0.1}
                    unit="rad"
                    defaultValue={2.5}
                    description="Sets how far the FM frequency swings (β = Δf / fm)."
                    higherEffect="Uses wider spectrum bandwidth, but strongly improves noise immunity above threshold."
                    lowerEffect="Keeps signal bandwidth narrow (Narrowband FM), with less noise-reduction gain."
                    onChange={(v) => updateTxRx({ fmBeta: v })}
                  />
                )}

                {config.txRx.modulation === 'pm' && (
                  <ParameterSlider
                    label="Peak Phase Deviation (Δθ)"
                    value={config.txRx.pmDeviationRad}
                    displayValue={`${config.txRx.pmDeviationRad.toFixed(1)} rad`}
                    min={0.2}
                    max={4.0}
                    step={0.1}
                    unit="rad"
                    defaultValue={1.8}
                    description="Maximum carrier phase shift caused by the message signal."
                    higherEffect="Creates larger phase swings and spreads frequency sidebands wider."
                    lowerEffect="Narrows the occupied spectrum and reduces phase swing."
                    onChange={(v) => updateTxRx({ pmDeviationRad: v })}
                  />
                )}

                {config.txRx.demodulation === 'coherent' && (
                  <ParameterSlider
                    label="Local Oscillator Phase Error (Δφ)"
                    value={config.txRx.localOscPhaseErrorDeg}
                    displayValue={`${config.txRx.localOscPhaseErrorDeg}°`}
                    min={0}
                    max={90}
                    step={5}
                    unit="deg"
                    defaultValue={0}
                    description="Phase angle mismatch between the transmitter carrier and receiver reference clock."
                    higherEffect="Weakens the recovered DSB-SC signal by cos(Δφ)—reaching complete zero output at 90°."
                    lowerEffect="Restores full signal strength; 0° gives perfect synchronized recovery."
                    onChange={(v) => updateTxRx({ localOscPhaseErrorDeg: v })}
                  />
                )}

                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
                  <div>
                    <label htmlFor="lab-agc-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                      Automatic Gain Control (AGC)
                    </label>
                    <p className="mt-1 moged-support text-slate-400">
                      Automatically rescales weak received signals back to normal volume after path loss.
                    </p>
                  </div>
                  <input
                    id="lab-agc-toggle"
                    type="checkbox"
                    checked={config.txRx.receiverAgcEnabled}
                    onChange={(e) => updateTxRx({ receiverAgcEnabled: e.target.checked })}
                    className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Section 3: Channel */}
          {showChannelControls && (
            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
              <h2 className="moged-card-title text-cyan-300">
                3. Channel Conditions
              </h2>
              <p className="mt-1 moged-support text-slate-400">
                Simulate real-world distance loss, random thermal noise, filtering, and echoes.
              </p>
              <div className="mt-4 space-y-4">
                <ParameterSlider
                  label="Signal Path Loss (Attenuation)"
                  value={config.channel.attenuationDb}
                  displayValue={`${config.channel.attenuationDb} dB`}
                  min={0}
                  max={18}
                  step={1}
                  unit="dB"
                  defaultValue={0}
                  description="Signal strength lost while traveling through air, cables, or distance."
                  higherEffect="Shrinks the received waveform amplitude r(t) before it enters the receiver."
                  lowerEffect="Delivers stronger received signal power to the detector."
                  onChange={(v) => updateChannel({ attenuationDb: v })}
                />

                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
                  <div>
                    <label htmlFor="lab-awgn-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                      Add Thermal Noise (AWGN)
                    </label>
                    <p className="mt-1 moged-support text-slate-400">
                      Adds flat random electronic noise across all frequencies.
                    </p>
                  </div>
                  <input
                    id="lab-awgn-toggle"
                    type="checkbox"
                    checked={config.channel.awgnEnabled}
                    onChange={(e) => updateChannel({ awgnEnabled: e.target.checked })}
                    className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
                  />
                </div>

                {config.channel.awgnEnabled && (
                  <ParameterSlider
                    label="Channel Signal-to-Noise Ratio (SNR)"
                    value={config.channel.snrDb}
                    displayValue={`${config.channel.snrDb} dB`}
                    min={-2}
                    max={32}
                    step={1}
                    unit="dB"
                    defaultValue={22}
                    description="Compares signal power against background noise power in decibels."
                    higherEffect="Produces a cleaner signal and higher recovered audio/data quality."
                    lowerEffect="Raises the blue noise floor; below ~10 dB FM hits sudden click-noise threshold."
                    onChange={(v) => updateChannel({ snrDb: v })}
                  />
                )}

                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
                  <div>
                    <label htmlFor="lab-lpf-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                      Channel Bandwidth Limit Filter
                    </label>
                    <p className="mt-1 moged-support text-slate-400">
                      Cuts off frequencies above the filter limit to test bandlimiting distortion.
                    </p>
                  </div>
                  <input
                    id="lab-lpf-toggle"
                    type="checkbox"
                    checked={config.channel.lowPassFilterEnabled}
                    onChange={(e) => updateChannel({ lowPassFilterEnabled: e.target.checked })}
                    className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
                  />
                </div>

                {config.channel.lowPassFilterEnabled && (
                  <ParameterSlider
                    label="Filter Cutoff Frequency"
                    value={config.channel.cutoffFrequencyHz}
                    displayValue={`${config.channel.cutoffFrequencyHz} Hz`}
                    min={200}
                    max={3000}
                    step={100}
                    unit="Hz"
                    defaultValue={1200}
                    description="Highest frequency allowed to pass through the channel without blocking."
                    higherEffect="Lets wide sidebands pass freely with minimal distortion."
                    lowerEffect="Cuts off outer sidebands, blurring sharp signal edges."
                    onChange={(v) => updateChannel({ cutoffFrequencyHz: v })}
                  />
                )}

                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#070b16] p-3">
                  <div>
                    <label htmlFor="lab-multipath-toggle" className="moged-control font-medium text-slate-200 cursor-pointer">
                      Multipath Echo Reflections
                    </label>
                    <p className="mt-1 moged-support text-slate-400">
                      Simulates signals bouncing off buildings or terrain and arriving slightly late.
                    </p>
                  </div>
                  <input
                    id="lab-multipath-toggle"
                    type="checkbox"
                    checked={config.channel.multipathEnabled}
                    onChange={(e) => updateChannel({ multipathEnabled: e.target.checked })}
                    className="mt-1 h-5 w-5 shrink-0 accent-cyan-500 cursor-pointer"
                  />
                </div>

                {config.channel.multipathEnabled && (
                  <ParameterSlider
                    label="Echo Reflection Strength"
                    value={config.channel.multipathGain}
                    displayValue={config.channel.multipathGain.toFixed(2)}
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    unit="gain"
                    defaultValue={0.35}
                    description="Strength of the delayed reflected copy relative to the main direct path."
                    higherEffect="Creates deeper frequency notches and stronger waveform interference."
                    lowerEffect="Reduces echo ripples so the main signal path dominates."
                    onChange={(v) => updateChannel({ multipathGain: v })}
                  />
                )}
              </div>
            </section>
          )}
        </aside>

        {/* Right Displays & Calibrated Telemetry */}
        <main className="space-y-6 lg:col-span-8">
          {/* Actionable Receiver Compatibility Notice */}
          {demodMismatch && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3.5 text-cyan-100">
              <div className="flex items-start gap-2.5">
                <Info className="mt-1 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
                <span className="moged-body">{demodMismatch}</span>
              </div>
              <button
                type="button"
                onClick={() => updateTxRx({ demodulation: optimalDemod })}
                className="min-h-[40px] rounded-lg bg-cyan-500 px-3.5 py-2 text-[15px] font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Recommended Receiver
              </button>
            </div>
          )}

          {/* Physics / Over-Modulation / Nyquist Warnings */}
          {(result.measurements.isOverModulated ||
            result.measurements.nyquistWarning ||
            lowCarrierRatioWarning) && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3.5 text-amber-100">
              {result.measurements.isOverModulated && (
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="moged-body">
                    <strong>Over-Modulation Warning (μ = {config.txRx.amModulationIndex.toFixed(2)} &gt; 1.0):</strong> The AM wave crosses zero and flips upside down, causing heavy distortion in envelope detection (Output quality SINAD: {result.measurements.outputSinadDb.toFixed(1)} dB).
                  </span>
                </div>
              )}
              {result.measurements.nyquistWarning && (
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="moged-body">
                    <strong>Sampling Aliasing Warning:</strong> Sidebands reach {result.measurements.bandwidthEndHz.toFixed(0)} Hz near the half-sample Nyquist limit ({config.sampleRateHz / 2} Hz). Lower carrier frequency or β to avoid folding.
                  </span>
                </div>
              )}
              {lowCarrierRatioWarning && (
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
                  <span className="moged-body">
                    <strong>Carrier Too Close to Message:</strong> Carrier ({config.txRx.carrierFrequencyHz} Hz) is near message frequency ({config.source.frequencyHz} Hz), so sidebands may overlap baseband.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Time-Domain Oscilloscope */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="moged-card-title text-white">
                  Time-Domain Oscilloscope (Voltage vs. Time)
                </h2>
                <p className="mt-0.5 moged-support text-slate-400">
                  Move your cursor across the graph to read exact voltages at any millisecond.
                </p>
              </div>

              {/* Time Window Zoom */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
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
                    onClick={() => setTimeWindow(w.val)}
                    className={`min-h-[34px] rounded-md px-3 py-1 font-mono text-[14px] transition-colors cursor-pointer ${
                      timeWindow === w.val
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-2">
              {TRACE_CATALOG.map((t) => {
                const active = visibleTraces.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => toggleTrace(t.key)}
                    className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-slate-500 bg-slate-800 text-white'
                        : 'border-slate-800 bg-[#070b16] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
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
              heightClass="h-72"
              observationNote="Compare the green Original Message m(t) with the amber Recovered Output to spot noise, delay, or phase distortion."
            />
          </section>

          {/* Frequency Domain + I/Q Diagrams */}
          <div className="grid gap-6 md:grid-cols-12">
            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 md:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="moged-card-title text-white">
                    Frequency Spectrum (FFT)
                  </h2>
                  <div className="mt-0.5 font-mono moged-support text-cyan-300">
                    Active Band: {result.measurements.bandwidthStartHz.toFixed(0)}–{result.measurements.bandwidthEndHz.toFixed(0)} Hz (Width {result.measurements.carsonBandwidthHz.toFixed(0)} Hz)
                  </div>
                </div>

                {/* Spectrum Frequency Span Selector */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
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
                      onClick={() => setSpectrumSpan(sp.val)}
                      className={`min-h-[32px] rounded-md px-2.5 py-1 font-mono text-[13px] transition-colors cursor-pointer ${
                        spectrumSpan === sp.val
                          ? 'bg-cyan-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white'
                      }`}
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
                heightClass="h-64"
                observationNote="Cyan peaks show transmitted carrier & sidebands. Shaded region marks occupied bandwidth; blue line shows received noise floor."
              />
            </section>

            <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 md:col-span-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="moged-card-title text-white">
                  I/Q Signal Map
                </h2>
                <span className="font-mono moged-support text-violet-300">z̃(t) = I + jQ</span>
              </div>
              <IQPhasorPlot
                trajectory={result.iqTrajectory}
                heightClass="h-64"
                observationNote="FM/PM trace a steady circle (constant amplitude), while AM moves inward and outward along the I-axis."
              />
            </section>
          </div>

          {/* Numerical Measurements Grid */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-5">
            <h2 className="moged-card-title text-white">
              Live Signal &amp; Link Measurements
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Key numbers comparing signal power, bandwidth, and recovered output quality.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <MetricBox
                label="RF Channel SNR (Pre-Det)"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.preDetectionSnrDb.toFixed(2)
                    : '∞'
                }
                unit={config.channel.awgnEnabled ? 'dB' : 'Noiseless'}
                accent="text-cyan-300"
              />
              <MetricBox
                label="Recovered SNR (Post-Det)"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.postDetectionSnrDb.toFixed(2)
                    : '∞'
                }
                unit={config.channel.awgnEnabled ? 'dB' : 'Noiseless'}
                accent="text-emerald-400"
              />
              <MetricBox
                label="Output Quality (SINAD)"
                value={result.measurements.outputSinadDb.toFixed(1)}
                unit="dB"
                accent={
                  result.measurements.outputSinadDb < 12
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }
              />
              <MetricBox
                label="Occupied Bandwidth"
                value={result.measurements.carsonBandwidthHz.toFixed(0)}
                unit="Hz"
              />
              <MetricBox
                label="Message Power"
                value={result.measurements.messagePowerW.toFixed(3)}
                unit="W"
              />
              <MetricBox
                label="Transmitted Power"
                value={result.measurements.txPowerW.toFixed(3)}
                unit="W"
              />
              <MetricBox
                label="Noise Power"
                value={result.measurements.noisePowerW.toExponential(2)}
                unit="W"
              />
              <MetricBox
                label="Strongest Tx Peak"
                value={result.measurements.dominantTxFreqHz.toFixed(0)}
                unit="Hz"
              />
            </div>

            {/* AM Carrier vs Sideband Power Breakdown */}
            {config.txRx.modulation === 'am' && (
              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="moged-control font-medium text-slate-200">
                    AM Power Split: Carrier Wave vs. Useful Sidebands
                  </span>
                  <span className="font-mono moged-control font-semibold text-cyan-300">
                    Power Efficiency η = {result.measurements.modulationEfficiencyPct.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3 font-mono">
                  <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                    <div className="moged-support text-slate-400">Carrier Power (Pc)</div>
                    <div className="mt-1 text-base font-semibold text-slate-200 tabular-nums">
                      {result.measurements.carrierPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                    <div className="moged-support text-slate-400">Sideband Power (Psb)</div>
                    <div className="mt-1 text-base font-semibold text-cyan-300 tabular-nums">
                      {result.measurements.sidebandPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                    <div className="moged-support text-slate-400">Peak Tx Voltage</div>
                    <div className="mt-1 text-base font-semibold text-white tabular-nums">
                      {result.measurements.peakTxAmplitudeV.toFixed(3)} V
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-cyan-400 transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(2, result.measurements.modulationEfficiencyPct))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* FM Bessel Sidebands */}
            {config.txRx.modulation === 'fm' && (
              <div className="mt-5 border-t border-slate-800 pt-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="moged-control font-medium text-slate-200">
                    FM Sideband Strengths |Ac · Jn(β)|
                  </span>
                  <span className="font-mono moged-support text-slate-400">
                    Carrier Power Pc: {result.measurements.carrierPowerW.toFixed(3)} W
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center font-mono sm:grid-cols-7">
                  {result.besselSidebands.map((b) => {
                    const pct = Math.min(
                      100,
                      (b.amplitude / Math.max(0.1, config.txRx.carrierAmplitude)) * 100
                    );
                    return (
                      <div
                        key={b.order}
                        className="rounded-lg border border-slate-800 bg-[#070b16] p-2.5"
                      >
                        <div className="moged-support text-slate-400">J{b.order}(β)</div>
                        <div className="mt-1 text-base font-semibold text-cyan-300 tabular-nums">
                          {b.amplitude.toFixed(2)}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                          <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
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
              <div className="mt-5 grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-3 font-mono">
                <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                  <div className="moged-support text-slate-400">Active Sideband</div>
                  <div className="mt-1 text-base font-semibold text-cyan-300">
                    {config.txRx.modulation === 'ssb-usb'
                      ? `Upper [fc, fc + fm]`
                      : `Lower [fc − fm, fc]`}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                  <div className="moged-support text-slate-400">Used Frequency Band</div>
                  <div className="mt-1 text-base font-semibold text-white">
                    {result.measurements.bandwidthStartHz.toFixed(0)} –{' '}
                    {result.measurements.bandwidthEndHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2.5">
                  <div className="moged-support text-slate-400">Bandwidth vs. AM / DSB</div>
                  <div className="mt-1 text-base font-semibold text-emerald-400">
                    50% Saved (B = fm)
                  </div>
                </div>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}

function MetricBox({
  label,
  value,
  unit,
  accent = 'text-white',
}: {
  label: string;
  value: string;
  unit: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
      <div className="moged-support text-slate-400">{label}</div>
      <div className={`mt-1 font-mono text-lg font-semibold tabular-nums ${accent}`}>
        {value}
        {unit && <span className="ml-1.5 text-[14px] font-normal text-slate-400">{unit}</span>}
      </div>
    </div>
  );
}

function ResourceCalibratedModelBanner({
  resourceId,
  resourceTitle,
  chapterId,
  topicId,
  sectionId,
  labLaunch,
  onNavigate,
}: {
  resourceId: string;
  resourceTitle: string;
  chapterId: string;
  topicId?: string;
  sectionId: string;
  labLaunch: ResourceLabLaunchConfig;
  onNavigate?: AppNavigateFn;
}) {
  const isFormula = Boolean(getFormulaById(resourceId));
  return (
    <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/[0.06] p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-cyan-500/20 px-2.5 py-0.5 font-mono text-[13px] font-semibold text-cyan-200">
              Loaded from Resources
            </span>
            <span className="text-base font-semibold text-white">{resourceTitle}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="font-mono moged-support text-cyan-300">
              {labLaunch.calibratedModelLabel}
            </span>
          </div>
          <p className="moged-body text-slate-300">{labLaunch.summaryText}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {labLaunch.parameterBadges.map((b) => (
              <span
                key={b.label}
                className="rounded border border-slate-700 bg-[#070b16] px-2.5 py-1 font-mono text-[14px] text-slate-200"
              >
                <span className="text-slate-400">{b.label}:</span> {b.value}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-stretch gap-3 lg:items-end shrink-0">
          <div className="moged-math-box text-cyan-200">
            <MathFormula latex={labLaunch.equationLatex} />
          </div>
          {onNavigate && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  navigateToLesson(onNavigate, {
                    chapterId,
                    topicId,
                    sectionId,
                  })
                }
                className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0b1120] px-3.5 py-2 text-[15px] font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer"
              >
                Open Lesson Section
              </button>
              <button
                type="button"
                onClick={() =>
                  navigateToResourceItem(
                    onNavigate,
                    isFormula
                      ? { resourceTab: 'explorer', formulaId: resourceId }
                      : { resourceTab: 'glossary', glossaryId: resourceId }
                  )
                }
                className="min-h-[40px] rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-[15px] font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
              >
                Back to Resources
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

