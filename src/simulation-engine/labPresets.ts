import { APPLICATION_EXPERIMENT_REGISTRY } from '../content/experiments/experimentRegistry';
import type { TraceKey } from '../components/visualizations/OscilloscopePlot';
import { createDefaultSimulationConfig } from './engine';
import type { ExperimentParamsById } from '../types/experiments';
import type {
  DemodulationScheme,
  ModulationScheme,
  SimulationConfig,
} from '../types/simulation';

export type LabPresetId =
  | 'am-linear'
  | 'am-overmod'
  | 'ssb-usb'
  | 'dsb-phase-err'
  | 'wbfm'
  | 'pm-phase'
  | 'gibbs-square'
  | 'low-snr'
  | 'custom';

export type LabControlTab = 'source' | 'txrx' | 'channel' | 'all';

export interface GuideMetadata {
  title: string;
  description: string;
}

export const LAB_PRESET_LABELS: Array<{
  id: Exclude<LabPresetId, 'custom'>;
  shortLabel: string;
}> = [
  { id: 'am-linear', shortLabel: 'AM Linear' },
  { id: 'am-overmod', shortLabel: 'AM Overmod' },
  { id: 'ssb-usb', shortLabel: 'SSB-USB' },
  { id: 'dsb-phase-err', shortLabel: 'DSB Phase Err' },
  { id: 'wbfm', shortLabel: 'Wideband FM' },
  { id: 'pm-phase', shortLabel: 'PM Phase' },
  { id: 'gibbs-square', shortLabel: 'Gibbs N=7' },
  { id: 'low-snr', shortLabel: 'Low-SNR FM' },
];

export const PRESET_GUIDES: Record<Exclude<LabPresetId, 'custom'>, GuideMetadata> = {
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

export function getRecommendedDemodulator(mod: ModulationScheme): DemodulationScheme {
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

export function getDemodMismatchReason(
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

export function getActiveModulationLatex(mod: ModulationScheme): { label: string; latex: string } {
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

export function createInitialExperimentParams(): ExperimentParamsById {
  return {
    'satellite-telemetry': { ...APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams },
    'pulse-doppler-radar': { ...APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams },
    'optical-fiber': { ...APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams },
    'massive-mimo': { ...APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams },
    'radio-broadcasting': { ...APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams },
    sdr: { ...APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams },
  };
}

export function buildPresetSimulationState(id: Exclude<LabPresetId, 'custom'>): {
  config: SimulationConfig;
  visibleTraces: TraceKey[];
  tab: LabControlTab;
  guide: GuideMetadata;
} {
  const next = createDefaultSimulationConfig();
  let visibleTraces: TraceKey[] = ['transmitted', 'envelope', 'demodulated'];
  let tab: LabControlTab = 'txrx';

  if (id === 'am-linear') {
    next.txRx.modulation = 'am';
    next.txRx.amModulationIndex = 0.75;
    next.txRx.demodulation = 'envelope';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 22;
    visibleTraces = ['transmitted', 'envelope', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'am-overmod') {
    next.txRx.modulation = 'am';
    next.txRx.amModulationIndex = 1.45;
    next.txRx.demodulation = 'envelope';
    next.channel.awgnEnabled = false;
    visibleTraces = ['transmitted', 'envelope', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'ssb-usb') {
    next.source.frequencyHz = 64;
    next.txRx.modulation = 'ssb-usb';
    next.txRx.demodulation = 'coherent';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 24;
    visibleTraces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'dsb-phase-err') {
    next.txRx.modulation = 'dsb-sc';
    next.txRx.demodulation = 'coherent';
    next.txRx.localOscPhaseErrorEnabled = true;
    next.txRx.localOscPhaseErrorDeg = 65;
    next.channel.awgnEnabled = false;
    visibleTraces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'wbfm') {
    next.txRx.modulation = 'fm';
    next.txRx.fmBeta = 3.5;
    next.txRx.demodulation = 'quadrature-fm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 20;
    visibleTraces = ['transmitted', 'message', 'demodulated'];
    tab = 'txrx';
  } else if (id === 'pm-phase') {
    next.txRx.modulation = 'pm';
    next.txRx.pmDeviationRad = 1.8;
    next.txRx.demodulation = 'phase-pm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 22;
    visibleTraces = ['message', 'demodulated', 'transmitted'];
    tab = 'txrx';
  } else if (id === 'gibbs-square') {
    next.source.waveform = 'square';
    next.source.frequencyHz = 32;
    next.source.harmonicsCount = 7;
    next.txRx.modulation = 'baseband';
    next.txRx.demodulation = 'none';
    next.channel.awgnEnabled = false;
    visibleTraces = ['message', 'fourierApprox'];
    tab = 'source';
  } else if (id === 'low-snr') {
    next.txRx.modulation = 'fm';
    next.txRx.fmBeta = 2.5;
    next.txRx.demodulation = 'quadrature-fm';
    next.channel.awgnEnabled = true;
    next.channel.snrDb = 6;
    visibleTraces = ['received', 'message', 'demodulated'];
    tab = 'channel';
  }

  return {
    config: next,
    visibleTraces,
    tab,
    guide: PRESET_GUIDES[id],
  };
}
