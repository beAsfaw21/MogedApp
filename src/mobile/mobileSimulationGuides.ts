import type { TopicSimulationLink } from '../types/curriculum';
import type { SignalMeasurements, WaveformType } from '../types/simulation';

export type SimulationPresetMode = TopicSimulationLink['presetMode'];

export type BeginnerPresetTier = 'basic' | 'intermediate' | 'custom';

export interface MobileSimulationParamsState {
  waveform: WaveformType;
  frequencyHz: number;
  carrierFreqHz: number;
  harmonicsCount: number;
  modIndex: number;
  loPhaseErrorDeg: number;
  snrDb: number;
  demodOverride: 'envelope' | 'coherent';
  schemeOverride: 'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'vsb' | 'fm' | 'pm';
}

export interface PresetDescriptor {
  label: string;
  summary: string;
  apply: (base: MobileSimulationParamsState) => Partial<MobileSimulationParamsState>;
}

export interface DynamicObservation {
  tone: 'nominal' | 'warning' | 'info';
  statusLabel: string;
  headline: string;
  explanation: string;
}

export interface MobilePresetGuide {
  exploreSummary: string;
  controlHints: {
    waveform?: string;
    frequencyHz?: string;
    harmonicsCount?: string;
    modIndex?: string;
    loPhaseErrorDeg?: string;
    snrDb?: string;
    demodOverride?: string;
    schemeOverride?: string;
    carrierFreqHz?: string;
  };
  presets: Record<BeginnerPresetTier, PresetDescriptor>;
  observe: (
    params: MobileSimulationParamsState,
    measurements: SignalMeasurements
  ) => DynamicObservation;
}

const DEFAULT_GUIDE: MobilePresetGuide = {
  exploreSummary:
    'Adjust the controls below and watch how the waveform and its frequency spectrum respond in real time.',
  controlHints: {
    waveform: 'Switch signal shape. Sharp edges add extra high-frequency harmonics.',
    frequencyHz: 'Slide right for faster cycles (higher pitch); slide left for slower waves.',
    carrierFreqHz: 'Moves the high-frequency carrier center left or right on the spectrum.',
  },
  presets: {
    basic: {
      label: 'Basic',
      summary: 'Clean starting point with core controls only.',
      apply: () => ({ waveform: 'sine', frequencyHz: 32 }),
    },
    intermediate: {
      label: 'Intermediate',
      summary: 'Square wave showing rich odd harmonics.',
      apply: () => ({ waveform: 'square', frequencyHz: 48 }),
    },
    custom: {
      label: 'Custom',
      summary: 'Unlock every signal and carrier setting.',
      apply: () => ({}),
    },
  },
  observe: (params, measurements) => ({
    tone: 'nominal',
    statusLabel: 'Live Signal',
    headline: `${params.waveform.toUpperCase()} wave at ${params.frequencyHz} Hz`,
    explanation: `Occupied bandwidth is ${measurements.carsonBandwidthHz.toFixed(0)} Hz with ${measurements.txPowerW.toFixed(2)} W average power.`,
  }),
};

export const MOBILE_SIMULATION_GUIDES: Partial<
  Record<SimulationPresetMode | 'pre-post-snr-explorer' | 'fm-threshold-tradeoff', MobilePresetGuide>
> = {
  'waveform-explorer': {
    exploreSummary:
      'Compare smooth waves against sharp pulses. Notice how sharper corners create more frequency peaks.',
    controlHints: {
      waveform: 'Sine has 1 frequency; Square, Triangle, and Pulse combine multiple harmonics.',
      frequencyHz: 'Increasing frequency packs more waves into the window and shifts peaks right.',
      harmonicsCount: 'Higher N adds sharper corners using more high-frequency terms.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Pure sine tone at 32 Hz.',
        apply: () => ({ waveform: 'sine', frequencyHz: 32, harmonicsCount: 5 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Pulse train showing harmonic comb lines.',
        apply: () => ({ waveform: 'pulse', frequencyHz: 40, harmonicsCount: 9 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Adjust waveform, pitch, and harmonic count.',
        apply: () => ({}),
      },
    },
    observe: (params) => {
      if (params.waveform === 'sine') {
        return {
          tone: 'nominal',
          statusLabel: 'Single Tone',
          headline: `Pure sinusoid at ${params.frequencyHz} Hz`,
          explanation:
            'In the Spectrum tab, all energy sits at one single peak because a smooth sine wave needs no extra harmonics.',
        };
      }
      return {
        tone: 'info',
        statusLabel: 'Multi-Harmonic',
        headline: `${params.waveform === 'pulse' ? 'Pulse train' : `${params.waveform} wave`} rebuilt with ${params.harmonicsCount} harmonics`,
        explanation:
          'Sharp edges require high frequencies. Check the Spectrum tab to see harmonic spikes spaced at multiples of your fundamental frequency.',
      };
    },
  },

  'am-modulation': {
    exploreSummary:
      'See how Conventional AM rides your message on a carrier wave. Keep modulation strength μ at or below 1.0 to avoid distortion.',
    controlHints: {
      modIndex: 'Controls wave depth (μ). Raising μ strengthens sidebands, but above 1.0 causes clipping.',
      frequencyHz: 'Slide right to make the message wiggle faster; sidebands spread wider from fc.',
      waveform: 'Try Sine for a clear envelope, or Square to test sharp envelope edges.',
      carrierFreqHz: 'Shifts the AM broadcast channel frequency left or right.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Clean 80% modulation (μ = 0.80) with sine message.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 0.8 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Over-modulated (μ = 1.35) to observe envelope distortion.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 1.35 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Tune waveform, frequency, μ, and carrier.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.modIndex > 1.0 || measurements.isOverModulated) {
        return {
          tone: 'warning',
          statusLabel: 'Over-Modulated',
          headline: `μ = ${params.modIndex.toFixed(2)} exceeds 1.0 — envelope pinches off`,
          explanation:
            'Because μ > 1.0, the carrier flips phase and the simple envelope detector rectifies the trough, distorting the recovered message.',
        };
      }
      if (params.modIndex < 0.4) {
        return {
          tone: 'info',
          statusLabel: 'Low Efficiency',
          headline: `μ = ${params.modIndex.toFixed(2)} — clean envelope, weak sidebands`,
          explanation:
            'The recovered message is clean, but most transmitted power sits in the unmodulated carrier rather than the message.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Linear AM',
        headline: `Clean envelope tracking at μ = ${params.modIndex.toFixed(2)}`,
        explanation:
          'The outer envelope matches the original message shape. Increasing μ boosts sideband power up to the distortion limit at μ = 1.0.',
      };
    },
  },

  'dsb-sc': {
    exploreSummary:
      'Compare Coherent detection against Envelope detection on DSB-SC, where the carrier is suppressed.',
    controlHints: {
      demodOverride: 'Coherent LO tracks phase reversals; Envelope Detector cannot see polarity flips.',
      loPhaseErrorDeg: 'Receiver phase mismatch (Δφ). Increasing toward 90° shrinks the recovered wave.',
      frequencyHz: 'Sets the baseband message rate; sidebands appear at fc ± fm.',
      waveform: 'Change the input wave shape sent over the DSB-SC link.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Synchronized Coherent receiver (Δφ = 0°).',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 40,
          demodOverride: 'coherent',
          loPhaseErrorDeg: 0,
        }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Test Envelope detector distortion on DSB-SC.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 40,
          demodOverride: 'envelope',
          loPhaseErrorDeg: 0,
        }),
      },
      custom: {
        label: 'Custom',
        summary: 'Experiment with phase error Δφ and carrier frequency.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.demodOverride === 'envelope') {
        return {
          tone: 'warning',
          statusLabel: 'Envelope Distortion',
          headline: 'Envelope detector rectifies DSB-SC zero crossings',
          explanation:
            'Because DSB-SC removes the DC carrier, the wave flips polarity at zero crossings. An envelope detector outputs |m(t)| instead of m(t).',
        };
      }
      if (params.loPhaseErrorDeg >= 75) {
        return {
          tone: 'warning',
          statusLabel: 'Quadrature Null',
          headline: `Δφ = ${params.loPhaseErrorDeg}° nearly cancels the output`,
          explanation:
            'Coherent output scales with cos(Δφ). Near 90°, the local oscillator is orthogonal to the signal and output drops toward zero.',
        };
      }
      if (params.loPhaseErrorDeg > 0) {
        return {
          tone: 'info',
          statusLabel: 'Phase Attenuation',
          headline: `Output scaled by cos(${params.loPhaseErrorDeg}°) ≈ ${Math.cos((params.loPhaseErrorDeg * Math.PI) / 180).toFixed(2)}`,
          explanation:
            'Any receiver phase error reduces recovered signal height. Bring Δφ back to 0° for full recovery.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Exact Recovery',
        headline: `Coherent lock achieved (Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB)`,
        explanation:
          'With Δφ = 0°, coherent product detection cleanly recovers positive and negative swings without wasting carrier power.',
      };
    },
  },

  'ssb-usb': {
    exploreSummary:
      'Switch between Upper (USB) and Lower (LSB) sidebands to see how SSB cuts radio bandwidth in half.',
    controlHints: {
      schemeOverride: 'Choose whether to keep frequencies above fc (USB) or below fc (LSB).',
      loPhaseErrorDeg: 'Receiver phase error distorts SSB via unwanted Hilbert quadrature leakage.',
      frequencyHz: 'Higher message frequency shifts the single sideband peak further from fc.',
      waveform: 'Switch between tone and multi-harmonic signals.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Upper Sideband (USB) with locked receiver.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 48,
          schemeOverride: 'ssb-usb',
          loPhaseErrorDeg: 0,
        }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Compare Lower Sideband (LSB) spectrum placement.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 48,
          schemeOverride: 'ssb-lsb',
          loPhaseErrorDeg: 0,
        }),
      },
      custom: {
        label: 'Custom',
        summary: 'Test phase mismatch and harmonic waveforms.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      const isLsb = params.schemeOverride === 'ssb-lsb';
      if (params.loPhaseErrorDeg > 15) {
        return {
          tone: 'warning',
          statusLabel: 'Phase Drift',
          headline: `Δφ = ${params.loPhaseErrorDeg}° introduces phase distortion`,
          explanation:
            'In SSB, local oscillator phase offset mixes the Hilbert-transformed signal into the output, altering non-sinusoidal shapes.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: isLsb ? 'LSB Active' : 'USB Active',
        headline: `${isLsb ? 'Lower' : 'Upper'} sideband occupies only ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
        explanation: isLsb
          ? 'Open the Spectrum tab: only fc − fm remains, saving 50% bandwidth compared to AM and DSB-SC.'
          : 'Open the Spectrum tab: only fc + fm remains, saving 50% bandwidth compared to AM and DSB-SC.',
      };
    },
  },

  'vsb-modulation': {
    exploreSummary:
      'See how VSB trims most of one sideband while keeping a smooth vestige around fc for distortion-free recovery.',
    controlHints: {
      frequencyHz: 'Adjust baseband pitch to inspect the asymmetric vestigial spectrum around fc.',
      waveform: 'Try Square or Pulse to test low-frequency edge preservation.',
      carrierFreqHz: 'Shift the carrier center frequency on the spectrum plot.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Standard VSB with sinusoidal test wave.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Pulse waveform testing low-frequency vestige fidelity.',
        apply: () => ({ waveform: 'pulse', frequencyHz: 40 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Customize waveform, pitch, and carrier.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'VSB Vestige',
      headline: `Occupied bandwidth ≈ ${measurements.carsonBandwidthHz.toFixed(0)} Hz (1.25 × fm)`,
      explanation:
        'VSB takes slightly more spectrum than SSB but avoids sharp brick-wall filters at DC, preserving television and data pulses cleanly.',
    }),
  },

  'lo-phase-error': {
    exploreSummary:
      'Drag the Receiver Phase Error slider toward 90° to see the coherent receiver output fade into the quadrature null.',
    controlHints: {
      loPhaseErrorDeg: 'Receiver phase mismatch (Δφ). 0° gives full signal; 90° gives zero output.',
      frequencyHz: 'Sets message pitch while keeping phase mismatch behavior identical.',
      waveform: 'Switch input wave shapes to confirm uniform scaling.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Small 20° phase offset — mild signal drop.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, loPhaseErrorDeg: 20 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Severe 75° phase error — near quadrature null.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, loPhaseErrorDeg: 75 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Full 0°–90° phase sweep and carrier settings.',
        apply: () => ({}),
      },
    },
    observe: (params) => {
      const cosFactor = Math.cos((params.loPhaseErrorDeg * Math.PI) / 180);
      if (params.loPhaseErrorDeg >= 80) {
        return {
          tone: 'warning',
          statusLabel: 'Quadrature Null',
          headline: `Δφ = ${params.loPhaseErrorDeg}° → signal fades to ${(cosFactor * 100).toFixed(0)}%`,
          explanation:
            'Because the local oscillator is nearly 90° out of phase with the transmitter, the product detector output collapses to zero.',
        };
      }
      if (params.loPhaseErrorDeg > 0) {
        return {
          tone: 'info',
          statusLabel: 'Attenuated',
          headline: `Δφ = ${params.loPhaseErrorDeg}° scales recovered height to ${(cosFactor * 100).toFixed(0)}%`,
          explanation:
            'Notice in the Time Wave tab how the green recovered trace shrinks below the original message as Δφ increases.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Phase Locked',
        headline: 'Δφ = 0° — 100% message amplitude recovered',
        explanation:
          'Increase Δφ slowly toward 90° to watch the recovered amplitude shrink proportionally to cos(Δφ).',
      };
    },
  },

  'fm-modulation': {
    exploreSummary:
      'Increase FM Index (β) from below 1 (Narrowband FM) to above 1 (Wideband FM) and watch the spectrum widen.',
    controlHints: {
      modIndex: 'FM index β = Δf / fm. Higher β widens frequency swings and adds sideband pairs.',
      frequencyHz: 'Raising message frequency widens sideband spacing on the Spectrum plot.',
      carrierFreqHz: 'Moves the FM center frequency along the spectrum axis.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Narrowband FM (β = 0.40) — compact bandwidth.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 0.4 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Wideband FM (β = 3.00) — wide Carson spectrum.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 3.0 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Explore full β, frequency, and carrier range.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.modIndex < 0.8) {
        return {
          tone: 'info',
          statusLabel: 'Narrowband FM',
          headline: `β = ${params.modIndex.toFixed(2)} — occupies ≈ ${measurements.carsonBandwidthHz.toFixed(0)} Hz (like AM)`,
          explanation:
            'With β < 1, only one main sideband pair appears around fc. Slide β past 1.5 and check the Spectrum tab to enter Wideband FM.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Wideband FM',
        headline: `β = ${params.modIndex.toFixed(2)} — Carson BW expands to ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
        explanation:
          'Notice the carrier height stays constant in Time Wave while multiple Bessel sidebands grow outward in the Spectrum tab.',
      };
    },
  },

  'pm-modulation': {
    exploreSummary:
      'Observe how Phase Modulation (PM) keeps carrier amplitude flat while shifting carrier phase directly with m(t).',
    controlHints: {
      modIndex: 'Peak phase swing Δφ (rad). Larger values twist the carrier phase more strongly.',
      frequencyHz: 'In PM, raising pitch fm also raises peak frequency swing and widens bandwidth.',
      carrierFreqHz: 'Adjusts the center carrier frequency.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Moderate phase swing (Δφ = 1.0 rad).',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 1.0 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Wide phase swing (Δφ = 3.0 rad) with richer sidebands.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, modIndex: 3.0 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Customize waveform, Δφ, frequency, and carrier.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'Constant Envelope',
      headline: `Δφ = ${params.modIndex.toFixed(2)} rad · Occupied BW ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'Carrier height remains flat across time, while phase modulation concentrates frequency changes wherever m(t) has its steepest slope.',
    }),
  },

  'awgn-snr': {
    exploreSummary:
      'Lower Channel SNR below 10 dB to see how channel noise raises the flat noise floor and pushes FM past its threshold.',
    controlHints: {
      snrDb: 'Signal-to-Noise Ratio in dB. Lower values add stronger channel hiss; higher values clear it.',
      modIndex: 'FM index β. Wider β gives cleaner output above ~10 dB, but hits threshold earlier.',
      frequencyHz: 'Sets the baseband tone frequency.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Clean link above threshold (SNR = 20 dB).',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 20, modIndex: 2.5 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Near FM threshold (SNR = 8 dB) — observe sharp drop.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 8, modIndex: 2.5 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Sweep SNR, FM index β, and carrier settings.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.snrDb <= 10) {
        return {
          tone: 'warning',
          statusLabel: 'Near Threshold',
          headline: `SNR = ${params.snrDb} dB — noise spikes degrade FM output (${measurements.outputSinadDb.toFixed(1)} dB SINAD)`,
          explanation:
            'Below ~10 dB pre-detection SNR, noise vectors occasionally circle the origin, causing sharp phase clicks and sudden quality loss.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Above Threshold',
        headline: `Clean FM gain — Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB`,
        explanation:
          'Check the Spectrum tab: notice the flat white noise floor across all frequencies while the FM signal remains cleanly demodulated.',
      };
    },
  },

  'scheme-snr-compare': {
    exploreSummary:
      'Switch between AM, DSB-SC, SSB, and Wideband FM at the same Channel SNR to compare bandwidth and noise immunity.',
    controlHints: {
      schemeOverride: 'Pick a modulation scheme to test how it handles the same noisy channel.',
      snrDb: 'Channel SNR (dB). Lower it to see which schemes hold up better under noise.',
      frequencyHz: 'Sets message pitch, scaling occupied bandwidth.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Wideband FM at clean 18 dB channel SNR.',
        apply: () => ({ schemeOverride: 'fm', snrDb: 18, frequencyHz: 40 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Compare Conventional AM under moderate 12 dB noise.',
        apply: () => ({ schemeOverride: 'am', snrDb: 12, frequencyHz: 40 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Test all 5 schemes across any SNR.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.schemeOverride === 'am') {
        return {
          tone: 'info',
          statusLabel: 'Carrier Overhead',
          headline: `AM uses ${measurements.carsonBandwidthHz.toFixed(0)} Hz BW · Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB`,
          explanation:
            'Conventional AM wastes power on the unmodulated carrier, giving lower output SNR than DSB-SC or SSB at the same transmit power.',
        };
      }
      if (params.schemeOverride === 'ssb-usb') {
        return {
          tone: 'nominal',
          statusLabel: 'Half Bandwidth',
          headline: `SSB-USB uses only ${measurements.carsonBandwidthHz.toFixed(0)} Hz · Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB`,
          explanation:
            'SSB achieves the same output SNR as DSB-SC while using half the radio spectrum.',
        };
      }
      if (params.schemeOverride === 'fm') {
        return {
          tone: params.snrDb <= 10 ? 'warning' : 'nominal',
          statusLabel: params.snrDb <= 10 ? 'Threshold Risk' : 'Wideband Gain',
          headline: `WBFM uses ${measurements.carsonBandwidthHz.toFixed(0)} Hz BW · Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB`,
          explanation:
            params.snrDb <= 10
              ? 'At low SNR, wide FM bandwidth admits more RF noise and approaches threshold collapse.'
              : 'Above threshold, Wideband FM trades wider spectrum for superior output SNR compared to AM.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: params.schemeOverride.toUpperCase(),
        headline: `BW ${measurements.carsonBandwidthHz.toFixed(0)} Hz · Output SINAD ${measurements.outputSinadDb.toFixed(1)} dB`,
        explanation:
          'Switch schemes at the same Channel SNR to compare occupied bandwidth against recovered message quality.',
      };
    },
  },

  'awgn-channel-lab': {
    exploreSummary:
      'Trace r(t) = a·s(t) + n(t) through modulation, channel attenuation, and truly band-limited AWGN in time, frequency, and statistical histogram views.',
    controlHints: {
      waveform: 'Compare sine, triangle, unipolar pulse, and bipolar square waveforms.',
      snrDb: 'Adjust noise PSD, variance, SNR, or thermal temperature kTB consistently.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Conventional AM over a moderate AWGN channel.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, snrDb: 16 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Square wave modulation under higher attenuation.',
        apply: () => ({ waveform: 'square', frequencyHz: 48, snrDb: 10 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Configure full message, modulator, attenuation, and AWGN controls.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'AWGN Channel',
      headline: `Occupied BW ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'Noise is added after modulation and attenuation so attenuation reduces signal power a²Ps while receiver noise power remains independent of attenuation.',
    }),
  },

  'analog-noise-fom-lab': {
    exploreSummary:
      'Benchmark AM, DSB-SC, SSB, PM, and FM side-by-side across Pre-Detection SNR, Post-Detection SNR, Reference SNR, and Figure of Merit.',
    controlHints: {
      schemeOverride: 'Inspect any of the 5 modulation schemes and compare measured vs theoretical FOM.',
      snrDb: 'Increase attenuation or noise PSD to observe the ~10 dB FM/PM threshold.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Baseline sinusoidal FOM comparison above threshold.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, snrDb: 18 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Inspect wideband FM gain vs threshold.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, snrDb: 10, schemeOverride: 'fm' }),
      },
      custom: {
        label: 'Custom',
        summary: 'Run all 10 guided experiments and parameter sweeps.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'Multi-Scheme FOM',
      headline: `Reference comparison active · BW ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'Compare Pre-Detection, Post-Detection, and Reference SNR (dB) separately from linear Figure of Merit.',
    }),
  },

  'fm-pre-de-emphasis-lab': {
    exploreSummary:
      'Compare Conventional FM against matched Pre-emphasis and De-emphasis across identical AWGN to observe message restoration and high-frequency noise reduction.',
    controlHints: {
      waveform: 'Test sine, triangle, square, and rectangular pulse signals.',
      frequencyHz: 'Compare frequencies below vs. above cutoff f₁ = 1/(2πτ).',
      snrDb: 'Increase channel noise PSD to inspect recovered waveform clarity.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Matched 75 μs pre-emphasis and de-emphasis on a 5 kHz tone.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, snrDb: 14 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Triangle wave showing Case B spectral distortion vs. Case C restoration.',
        apply: () => ({ waveform: 'triangle', frequencyHz: 48, snrDb: 14 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Adjust τ (50 μs, 75 μs, custom), deviation, and channel noise.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'Pre/De-Emphasis',
      headline: `FM Bandwidth ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'De-emphasis alone suppresses high-frequency noise and message alike; matched pre-emphasis restores the message while keeping noise low.',
    }),
  },

  'pll-fm-threshold-lab': {
    exploreSummary:
      'Explore closed-loop Phase-Locked Loop FM demodulation, loop bandwidth vs noise filtering, capture/lock range, and the emergent FM threshold knee.',
    controlHints: {
      snrDb: 'Lower CNR toward the ~9–12 dB knee to trigger cycle slips and impulsive clicks.',
      modIndex: 'Higher FM deviation/β raises post-detection FM gain above threshold.',
      waveform: 'Compare sinusoidal, triangular, and square-wave FM tracking.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Clean locked tracking at 18 dB CNR.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 3.0, snrDb: 18 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Near-threshold operation with occasional phase slips.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 3.0, snrDb: 8 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Run all 5 PLL experiments and loop filter tuning.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'Closed-Loop PLL',
      headline: `FM Bandwidth ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'Loop control voltage v(t) tracks instantaneous frequency deviation (f_i − f_free)/K_v while loop bandwidth B_L trades noise immunity against tracking speed.',
    }),
  },

  'superhet-receiver-lab': {
    exploreSummary:
      'Trace RF preselection, LO mixing (f_in ± f_LO), image-frequency interference, IF filtering, AGC action, and cascaded Noise Figure.',
    controlHints: {
      carrierFreqHz: 'Compare high-side vs. low-side LO injection and tuning ratios.',
      demodOverride: 'Match detector architecture to AM, DSB-SC, SSB, or FM.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Standard 455 kHz AM superheterodyne reception.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 18 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Image-frequency interference stress test.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 12 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Adjust RF preselector, IF filter order/BW, and AGC.',
        apply: () => ({}),
      },
    },
    observe: () => ({
      tone: 'nominal',
      statusLabel: 'Superhet Chain',
      headline: 'Multi-stage RF → IF → Baseband analysis active',
      explanation:
        'Only RF preselection ahead of the mixer attenuates f_image = f_RF ± 2·f_IF before it aliases onto f_IF.',
    }),
  },

  'radio-link-budget-lab': {
    exploreSummary:
      'Design RF links using Friis free-space, log-distance, two-ray, Rayleigh, and Rician propagation models alongside 4/3-Earth Fresnel clearance.',
    controlHints: {
      snrDb: 'Monitor Link Margin relative to required Fade Margin and Sensitivity.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Unobstructed 10 km 2.4 GHz Friis link budget.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 16 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Compare multipath fading vs average path loss.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 10 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Tune power units, Fresnel obstacles, and design challenges.',
        apply: () => ({}),
      },
    },
    observe: () => ({
      tone: 'nominal',
      statusLabel: 'Link Budget',
      headline: 'Friis, Fresnel & Propagation Models active',
      explanation:
        'Ensure ≥ 60% First Fresnel Zone clearance and positive Fade Margin above receiver sensitivity.',
    }),
  },
};

export function getMobileSimulationGuide(
  preset: SimulationPresetMode | 'pre-post-snr-explorer' | 'fm-threshold-tradeoff'
): MobilePresetGuide {
  return MOBILE_SIMULATION_GUIDES[preset] ?? DEFAULT_GUIDE;
}
