import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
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
import { BroadcastExperimentPanel } from '../../components/lab/experiments/BroadcastExperimentPanel';
import { OpticalExperimentPanel } from '../../components/lab/experiments/OpticalExperimentPanel';
import { RadarExperimentPanel } from '../../components/lab/experiments/RadarExperimentPanel';
import { SatelliteExperimentPanel } from '../../components/lab/experiments/SatelliteExperimentPanel';
import { SdrExperimentPanel } from '../../components/lab/experiments/SdrExperimentPanel';
import { WirelessMimoExperimentPanel } from '../../components/lab/experiments/WirelessMimoExperimentPanel';
import type { AppRoute } from '../../components/layout/Navbar';
import { MathFormula } from '../../components/ui/MathFormula';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import {
  OscilloscopePlot,
  getTraceCatalog,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import { useChartTheme } from '../../context/ThemeContext';
import {
  ALL_EXPERIMENT_DEFINITIONS,
  APPLICATION_EXPERIMENT_REGISTRY,
} from '../../content/experiments/experimentRegistry';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import type { EngineeringApplication } from '../../types/curriculum';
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
  onNavigate?: (route: AppRoute, options?: { chapterId?: string }) => void;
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
    title: 'Conventional Linear AM (μ = 0.75)',
    description:
      'Envelope |z(t)| cleanly tracks m(t) without zero-crossing reversal. Inspect Carrier vs. Sideband power below to see why AM efficiency stays below 33.3%.',
  },
  'am-overmod': {
    title: 'AM Over-Modulation Distortion (μ = 1.45)',
    description:
      'When μ > 1.0, 1 + μ·m(t)/Am drops below zero and reverses carrier phase. Notice Output SINAD collapsing even without channel noise.',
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
  const [activeTab, setActiveTab] = useState<ControlTab>('txrx');
  const [timeWindow, setTimeWindow] = useState<TimeWindowOption>(320);
  const [spectrumSpan, setSpectrumSpan] = useState<SpectrumSpanOption>('auto');
  const [guide, setGuide] = useState<GuideMetadata>(PRESET_GUIDES['am-linear']);
  const [loadedFromApp, setLoadedFromApp] = useState<string | null>(null);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [mobileGuideOpen, setMobileGuideOpen] = useState(false);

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
      </div>
    );
  }

  return (
    <div className="moged-container py-4 sm:py-10">
      {/* Unknown / Invalid Experiment Fallback Banner */}
      {unknownExperimentId && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-600/40 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div>
                <div className="font-semibold text-amber-900 dark:text-amber-200">
                  Requested experiment &ldquo;{unknownExperimentId}&rdquo; was not found
                </div>
                <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                  Loaded the General Signal Engineering Laboratory instead. Select any domain-specific application experiment below or return to Applications.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onBackToApplications && (
                <button
                  type="button"
                  onClick={onBackToApplications}
                  className="min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:border-cyan-600/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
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
                className="min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-cyan-700 hover:border-cyan-600/60 dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 dark:hover:border-cyan-500/60 cursor-pointer"
              >
                {exp.experimentTitle}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header & Experiment Presets */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 sm:pb-6">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-[24px] font-bold leading-tight text-slate-900 dark:text-white sm:text-[38px] lg:text-[42px]">
              Interactive Signal Engineering Laboratory
            </h1>
            <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[18px]">
              Explore time, FFT spectral, and I/Q phasor behavior step by step across Source, Transmitter, Channel, and Receiver.
            </p>
          </div>

          <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 lg:w-auto">
            {onSelectExperiment && (
              <label className="inline-flex min-h-[44px] w-full max-w-full min-w-0 items-center gap-2 rounded-lg border border-slate-300 bg-white shadow-2xs dark:shadow-none px-3.5 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-200 sm:w-auto">
                <Compass className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                <select
                  value=""
                  aria-label="Open application-specific experiment"
                  onChange={(e) => {
                    if (e.target.value) {
                      onSelectExperiment(e.target.value as ApplicationExperimentId);
                    }
                  }}
                  className="w-full min-w-0 flex-1 truncate bg-transparent font-medium text-cyan-700 dark:text-cyan-300 focus:outline-none cursor-pointer sm:w-auto"
                >
                  <option value="" disabled className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
                    Launch Application Experiment...
                  </option>
                  {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
                    <option key={exp.experimentId} value={exp.experimentId} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
                      {exp.experimentTitle}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => applyPreset('am-linear')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Presets Bar */}
        <div className="mt-4 sm:mt-5 flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1.5 sm:flex-wrap sm:w-fit">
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
              onClick={() => applyPreset(p.id)}
              className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePreset === p.id
                  ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Interactive 4-Stage Signal Chain Flow */}
        <div className="mt-3.5 sm:mt-5 flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 no-scrollbar sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('source');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-left transition-colors cursor-pointer ${
              activeTab === 'source'
                ? 'border-cyan-600/60 bg-cyan-50 dark:border-cyan-500/60 dark:bg-cyan-500/10'
                : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] dark:hover:border-slate-700'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="text-xs sm:text-[13px] font-semibold text-cyan-700 dark:text-cyan-400">1. Source m(t)</div>
              <div className="mt-0.5 sm:mt-1 truncate font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                {config.source.waveform} · {config.source.frequencyHz} Hz · {config.source.amplitude.toFixed(1)} V
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-500 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('txrx');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-left transition-colors cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-cyan-600/60 bg-cyan-50 dark:border-cyan-500/60 dark:bg-cyan-500/10'
                : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] dark:hover:border-slate-700'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="text-xs sm:text-[13px] font-semibold text-cyan-700 dark:text-cyan-400">2. Tx Modulator s(t)</div>
              <div className="mt-0.5 sm:mt-1 truncate font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                {config.txRx.modulation.toUpperCase()}
                {config.txRx.modulation !== 'baseband' ? ` · fc=${config.txRx.carrierFrequencyHz} Hz` : ' · Direct'}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('channel');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-left transition-colors cursor-pointer ${
              activeTab === 'channel'
                ? 'border-cyan-600/60 bg-cyan-50 dark:border-cyan-500/60 dark:bg-cyan-500/10'
                : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] dark:hover:border-slate-700'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="text-xs sm:text-[13px] font-semibold text-cyan-700 dark:text-cyan-400">3. Physical Channel</div>
              <div className="mt-0.5 sm:mt-1 truncate font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                {config.channel.awgnEnabled ? `AWGN ${config.channel.snrDb} dB` : 'Noiseless'} · Atten {config.channel.attenuationDb} dB
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('txrx');
              setMobileControlsOpen(true);
            }}
            className={`min-w-[72%] shrink-0 snap-start sm:min-w-0 flex items-center justify-between rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3.5 text-left transition-colors cursor-pointer ${
              activeTab === 'txrx'
                ? 'border-cyan-600/60 bg-cyan-50 dark:border-cyan-500/60 dark:bg-cyan-500/10'
                : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] dark:hover:border-slate-700'
            }`}
          >
            <div className="min-w-0 pr-2">
              <div className="text-xs sm:text-[13px] font-semibold text-cyan-700 dark:text-cyan-400">4. Rx Demodulator</div>
              <div className="mt-0.5 sm:mt-1 truncate font-mono text-xs sm:text-sm text-slate-700 dark:text-slate-200">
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
        <div className="mt-3.5 sm:mt-5 rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3.5 sm:p-5">
          <button
            type="button"
            onClick={() => setMobileGuideOpen((v) => !v)}
            aria-expanded={mobileGuideOpen}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left lg:hidden cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
              <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                {guide.title}
              </span>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-cyan-700 dark:text-cyan-300">
              <span>{mobileGuideOpen ? 'Hide' : 'Guide & Math'}</span>
              {mobileGuideOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>

          <div className={`${mobileGuideOpen ? 'mt-3 grid' : 'hidden'} gap-4 lg:grid lg:grid-cols-12 lg:items-center`}>
            <div className="min-w-0 lg:col-span-7">
              <div className="hidden lg:flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                <span className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  {guide.title}
                </span>
                {loadedFromApp && (
                  <span className="font-mono text-xs sm:text-[13px] text-cyan-700 dark:text-cyan-300">
                    · Loaded from {loadedFromApp}
                  </span>
                )}
              </div>
              <p className="lg:mt-2 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                {guide.description}
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 sm:px-4 py-2.5 sm:py-3 lg:col-span-5">
              <div className="text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400">
                Active Model · {activeFormula.label}
              </div>
              <div className="mt-1.5 overflow-x-auto text-sm sm:text-base text-cyan-900 dark:text-cyan-200">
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
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white shadow-2xs dark:shadow-none px-4 py-2.5 text-left text-sm font-semibold text-cyan-700 dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-300 lg:hidden cursor-pointer"
          >
            <span className="inline-flex min-w-0 items-center gap-2">
              <Sliders className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              <span className="truncate">
                Adjust Parameters ({config.txRx.modulation.toUpperCase()} · {config.source.waveform})
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-slate-600 dark:text-slate-300">
              <span>{mobileControlsOpen ? 'Hide' : 'Controls'}</span>
              {mobileControlsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>

          <div className={`${mobileControlsOpen ? 'block' : 'hidden'} space-y-4 lg:block`}>
            {/* Control Deck Stage Selector Tabs */}
            <div className="flex max-w-full flex-nowrap items-center justify-between gap-1 overflow-x-auto no-scrollbar rounded-xl border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1.5">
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
                  className={`min-h-[44px] sm:min-h-[40px] flex-1 rounded-lg px-2.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

          {/* Section 1: Input / Source */}
          {showSourceControls && (
            <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-800 dark:text-cyan-300">
                1. Input / Source Parameters
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <div>
                  <label htmlFor="lab-waveform" className="block font-medium text-slate-700 dark:text-slate-200">
                    Signal Type
                  </label>
                  <select
                    id="lab-waveform"
                    value={config.source.waveform}
                    onChange={(e) => updateSource({ waveform: e.target.value as WaveformType })}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                  >
                    <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Sinusoidal</option>
                    <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave</option>
                    <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
                    <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Rectangular Pulse</option>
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
            <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-800 dark:text-cyan-300">
                2. Transmitter &amp; Receiver
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lab-mod" className="block font-medium text-slate-700 dark:text-slate-200">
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
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                    >
                      <option value="baseband" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Baseband</option>
                      <option value="am" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Conventional AM</option>
                      <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">DSB-SC</option>
                      <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">SSB-USB (Upper)</option>
                      <option value="ssb-lsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">SSB-LSB (Lower)</option>
                      <option value="vsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">VSB (Vestigial Sideband)</option>
                      <option value="fm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">FM (Frequency)</option>
                      <option value="pm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">PM (Phase)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-demod" className="block font-medium text-slate-700 dark:text-slate-200">
                      Demodulator
                    </label>
                    <select
                      id="lab-demod"
                      value={config.txRx.demodulation}
                      onChange={(e) =>
                        updateTxRx({ demodulation: e.target.value as DemodulationScheme })
                      }
                      className="mt-1.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                    >
                      <option value="none" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Direct / LPF</option>
                      <option value="envelope" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Envelope Detector</option>
                      <option value="coherent" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Coherent LO</option>
                      <option value="quadrature-fm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Quadrature FM</option>
                      <option value="phase-pm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Phase Discriminator (PM)</option>
                    </select>
                  </div>
                </div>

                {config.txRx.modulation !== 'baseband' && (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="lab-fc" className="font-medium text-slate-700 dark:text-slate-200">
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
                            value={config.txRx.carrierFrequencyHz}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v)) {
                                updateTxRx({ carrierFrequencyHz: Math.min(2400, Math.max(200, v)) });
                              }
                            }}
                            className="w-24 rounded border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-sm text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 tabular-nums"
                          />
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">Hz</span>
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

                {config.txRx.demodulation === 'coherent' && (
                  <SliderControl
                    id="lab-lo-err"
                    label="LO Phase Sync Error (Δφ)"
                    value={config.txRx.localOscPhaseErrorDeg}
                    min={0}
                    max={90}
                    step={5}
                    unit="deg"
                    onChange={(v) => updateTxRx({ localOscPhaseErrorDeg: v })}
                  />
                )}

                <div className="flex items-start justify-between gap-3 border-t border-slate-200 dark:border-slate-800/80 pt-3.5">
                  <div>
                    <label htmlFor="lab-agc-toggle" className="font-medium text-slate-700 dark:text-slate-200">
                      Receiver Automatic Gain Control (AGC)
                    </label>
                    <p className="mt-1 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Compensates path loss so demodulated scale matches source amplitude.
                    </p>
                  </div>
                  <input
                    id="lab-agc-toggle"
                    type="checkbox"
                    checked={config.txRx.receiverAgcEnabled}
                    onChange={(e) => updateTxRx({ receiverAgcEnabled: e.target.checked })}
                    className="mt-1 h-4 w-4 shrink-0 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Section 3: Channel */}
          {showChannelControls && (
            <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-cyan-800 dark:text-cyan-300">
                3. Channel Impairments
              </h2>
              <div className="mt-4 space-y-4 text-[15px]">
                <SliderControl
                  id="lab-atten"
                  label="Path Attenuation"
                  value={config.channel.attenuationDb}
                  min={0}
                  max={18}
                  step={1}
                  unit="dB"
                  onChange={(v) => updateChannel({ attenuationDb: v })}
                />

                <div className="flex items-center justify-between pt-1">
                  <label htmlFor="lab-awgn-toggle" className="font-medium text-slate-700 dark:text-slate-200">
                    Enable AWGN Noise
                  </label>
                  <input
                    id="lab-awgn-toggle"
                    type="checkbox"
                    checked={config.channel.awgnEnabled}
                    onChange={(e) => updateChannel({ awgnEnabled: e.target.checked })}
                    className="h-4 w-4 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                  />
                </div>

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

                <div className="flex items-center justify-between pt-1">
                  <label htmlFor="lab-lpf-toggle" className="font-medium text-slate-700 dark:text-slate-200">
                    Channel Bandlimit Filter
                  </label>
                  <input
                    id="lab-lpf-toggle"
                    type="checkbox"
                    checked={config.channel.lowPassFilterEnabled}
                    onChange={(e) => updateChannel({ lowPassFilterEnabled: e.target.checked })}
                    className="h-4 w-4 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                  />
                </div>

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

                <div className="flex items-center justify-between pt-1">
                  <label htmlFor="lab-multipath-toggle" className="font-medium text-slate-700 dark:text-slate-200">
                    Multipath Echo
                  </label>
                  <input
                    id="lab-multipath-toggle"
                    type="checkbox"
                    checked={config.channel.multipathEnabled}
                    onChange={(e) => updateChannel({ multipathEnabled: e.target.checked })}
                    className="h-4 w-4 accent-cyan-600 dark:accent-cyan-500 cursor-pointer"
                  />
                </div>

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
        <main className="min-w-0 space-y-4 sm:space-y-6 lg:col-span-8">
          {/* Actionable Receiver Compatibility Notice */}
          {demodMismatch && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-600/40 bg-cyan-50 px-4 py-3.5 text-sm text-cyan-900 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-100">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                <span>{demodMismatch}</span>
              </div>
              <button
                type="button"
                onClick={() => updateTxRx({ demodulation: optimalDemod })}
                className="min-h-[44px] sm:min-h-[40px] rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Match Optimal Receiver
              </button>
            </div>
          )}

          {/* Physics / Over-Modulation / Nyquist Warnings */}
          {(result.measurements.isOverModulated ||
            result.measurements.nyquistWarning ||
            lowCarrierRatioWarning) && (
            <div className="flex flex-col gap-2 rounded-xl border border-amber-600/40 bg-amber-50 px-4 py-3.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              {result.measurements.isOverModulated && (
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>
                    Over-Modulation Detected (μ = {config.txRx.amModulationIndex.toFixed(2)} &gt; 1.0): Envelope reversal introduces diode detector distortion (Output SINAD: {result.measurements.outputSinadDb.toFixed(1)} dB).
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

          {/* Time-Domain Oscilloscope */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3.5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white">
                  Time-Domain Oscilloscope
                </h2>
                <p className="mt-0.5 hidden sm:block text-sm text-slate-500 dark:text-slate-400">
                  Hover waveform for calibrated voltage &amp; millisecond probe
                </p>
              </div>

              {/* Time Window Zoom */}
              <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1">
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
                    className={`min-h-[44px] sm:min-h-[38px] whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 font-mono text-xs sm:text-[13px] transition-colors cursor-pointer ${
                      timeWindow === w.val
                        ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3 flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
              {traceCatalog.map((t) => {
                const active = visibleTraces.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => toggleTrace(t.key)}
                    className={`min-h-[44px] sm:min-h-[38px] rounded-md border px-3 py-1.5 text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-500 dark:hover:text-slate-300'
                    }`}
                  >
                    <span
                      className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full"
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
            />
          </section>

          {/* Frequency Domain + I/Q Diagrams */}
          <div className="grid gap-4 sm:gap-6 md:grid-cols-12">
            <section className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3.5 sm:p-6 md:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white">
                    Frequency Spectrum (FFT)
                  </h2>
                  <div className="mt-0.5 font-mono text-xs sm:text-[13px] text-cyan-700 dark:text-cyan-400">
                    Band: {result.measurements.bandwidthStartHz.toFixed(0)}–{result.measurements.bandwidthEndHz.toFixed(0)} Hz (BW {result.measurements.carsonBandwidthHz.toFixed(0)} Hz)
                  </div>
                </div>

                {/* Spectrum Frequency Span Selector */}
                <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1">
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
                      className={`min-h-[44px] sm:min-h-[38px] whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                        spectrumSpan === sp.val
                          ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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
                heightClass="h-52 sm:h-76"
              />
            </section>

            <section className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3.5 sm:p-6 md:col-span-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white">
                  I/Q Complex Envelope
                </h2>
                <span className="font-mono text-xs sm:text-sm text-violet-700 dark:text-violet-300">z̃(t) = I + jQ</span>
              </div>
              <IQPhasorPlot trajectory={result.iqTrajectory} heightClass="h-52 sm:h-76" />
            </section>
          </div>

          {/* Numerical Measurements Grid */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3.5 sm:p-6">
            <h2 className="font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white">
              Calibrated Signal &amp; Link Measurements
            </h2>
            <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-2.5 sm:gap-4 sm:grid-cols-4">
              <MetricBox
                label="Pre-Detection SNR"
                value={
                  config.channel.awgnEnabled
                    ? result.measurements.preDetectionSnrDb.toFixed(2)
                    : '∞'
                }
                unit={config.channel.awgnEnabled ? 'dB' : 'Noiseless'}
                accent="text-cyan-700 dark:text-cyan-300"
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
                label="Output SINAD"
                value={result.measurements.outputSinadDb.toFixed(1)}
                unit="dB"
                accent={
                  result.measurements.outputSinadDb < 12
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
              <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    AM Power Budget: Carrier vs. Useful Sidebands
                  </span>
                  <span className="font-mono text-cyan-700 dark:text-cyan-300">
                    Efficiency η = {result.measurements.modulationEfficiencyPct.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Carrier Power (Pc)</div>
                    <div className="mt-1 text-base font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      {result.measurements.carrierPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Sideband Power (Psb)</div>
                    <div className="mt-1 text-base font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {result.measurements.sidebandPowerW.toFixed(3)} W
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5 font-mono text-sm">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Peak Tx Voltage</div>
                    <div className="mt-1 text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                      {result.measurements.peakTxAmplitudeV.toFixed(3)} V
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full bg-cyan-600 dark:bg-cyan-400 transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(2, result.measurements.modulationEfficiencyPct))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* FM Bessel Sidebands */}
            {config.txRx.modulation === 'fm' && (
              <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="mb-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    FM Bessel Sideband Magnitudes |Ac·Jn(β)|
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Carrier Pc: {result.measurements.carrierPowerW.toFixed(3)} W
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 text-center font-mono text-xs sm:grid-cols-7">
                  {result.besselSidebands.map((b) => {
                    const pct = Math.min(
                      100,
                      (b.amplitude / Math.max(0.1, config.txRx.carrierAmplitude)) * 100
                    );
                    return (
                      <div
                        key={b.order}
                        className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-2.5"
                      >
                        <div className="text-xs text-slate-500 dark:text-slate-400">J{b.order}(β)</div>
                        <div className="mt-1 text-sm font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                          {b.amplitude.toFixed(2)}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-800">
                          <div className="h-full bg-cyan-600 dark:bg-cyan-400" style={{ width: `${pct}%` }} />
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
              <div className="mt-5 grid gap-3 border-t border-slate-200 dark:border-slate-800 pt-4 sm:grid-cols-3 font-mono text-sm">
                <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Active Sideband</div>
                  <div className="mt-1 font-semibold text-cyan-700 dark:text-cyan-300">
                    {config.txRx.modulation === 'ssb-usb'
                      ? `USB [fc, fc + fm]`
                      : `LSB [fc − fm, fc]`}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Occupied Spectral Band</div>
                  <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {result.measurements.bandwidthStartHz.toFixed(0)} –{' '}
                    {result.measurements.bandwidthEndHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Bandwidth vs. AM/DSB</div>
                  <div className="mt-1 font-semibold text-emerald-700 dark:text-emerald-400">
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
    <div>
      <div className="mb-1.5 flex items-center justify-between text-[15px]">
        <label htmlFor={id} className="font-medium text-slate-700 dark:text-slate-200">
          {label}
        </label>
        <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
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
  accent = 'text-slate-900 dark:text-white',
}: {
  label: string;
  value: string;
  unit: string;
  accent?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3 sm:p-3.5">
      <div className="truncate text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1 truncate font-mono text-base sm:text-xl font-semibold tabular-nums ${accent}`}>
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">{unit}</span>}
      </div>
    </div>
  );
}
