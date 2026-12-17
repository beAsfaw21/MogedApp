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
  loPhaseErrorEnabled: boolean;
  loPhaseErrorDeg: number;
  loFreqErrorEnabled: boolean;
  loFreqErrorHz: number;
  attenuationDb: number;
  awgnEnabled: boolean;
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
    loFreqErrorHz?: string;
    attenuationDb?: string;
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
      'See how Conventional AM rides your message on a carrier wave. Test modulation depth μ, channel attenuation, and coherent vs. envelope detection under LO errors.',
    controlHints: {
      modIndex: 'Controls wave depth (μ). Raising μ strengthens sidebands, but above 1.0 causes clipping.',
      frequencyHz: 'Slide right to make the message wiggle faster; sidebands spread wider from fc.',
      waveform: 'Try Sine for a clear envelope, or Square to test sharp envelope edges.',
      carrierFreqHz: 'Shifts the AM broadcast channel frequency left or right.',
      loPhaseErrorDeg: 'Affects Coherent LO detection only; noncoherent Envelope detection ignores LO phase.',
      loFreqErrorHz: 'Causes coherent carrier beat distortion; Envelope detection remains unaffected.',
      attenuationDb: 'Reduces received voltage and Rx power before demodulation; signal and channel noise attenuate equally.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Clean 80% modulation (μ = 0.80) with sine message.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 40,
          modIndex: 0.8,
          demodOverride: 'envelope',
          loPhaseErrorEnabled: false,
          loFreqErrorEnabled: false,
          attenuationDb: 0,
        }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Over-modulated (μ = 1.35) to observe envelope distortion.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, modIndex: 1.35 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Tune waveform, frequency, μ, detector, and channel impairments.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if (params.demodOverride === 'envelope' && (params.loPhaseErrorEnabled || params.loFreqErrorEnabled)) {
        return {
          tone: 'info',
          statusLabel: 'Envelope Immunity',
          headline: `Noncoherent envelope detector ignores LO errors (Rx ${measurements.rxSignalPowerW.toFixed(4)} W)`,
          explanation:
            'Because a diode envelope detector uses no local oscillator, LO phase and frequency offsets leave the recovered envelope untouched. Switch to Coherent LO to test synchronous mismatch.',
        };
      }
      if (params.demodOverride === 'coherent' && params.loFreqErrorEnabled && params.loFreqErrorHz !== 0) {
        return {
          tone: 'warning',
          statusLabel: 'Coherent Freq Offset',
          headline: `Δf = ${params.loFreqErrorHz} Hz induces cos(2πΔf·t) beating`,
          explanation:
            'Time-varying phase drift between the received AM carrier and coherent LO periodically attenuates and inverts the demodulated message.',
        };
      }
      if (params.modIndex > 1.0 || measurements.isOverModulated) {
        return {
          tone: 'warning',
          statusLabel: 'Over-Modulated',
          headline: `μ = ${params.modIndex.toFixed(2)} exceeds 1.0 — envelope pinches off`,
          explanation:
            'Because μ > 1.0, the carrier flips phase and the simple envelope detector rectifies the trough, distorting the recovered message.',
        };
      }
      if (params.attenuationDb > 0) {
        return {
          tone: 'info',
          statusLabel: 'Channel Attenuated',
          headline: `${params.attenuationDb} dB loss · Rx Power ${measurements.rxSignalPowerW.toFixed(4)} W`,
          explanation:
            'Channel attenuation lowers received amplitude and power before demodulation while preserving SNR when signal and channel noise are attenuated equally.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Linear AM',
        headline: `Clean tracking at μ = ${params.modIndex.toFixed(2)} (Output SNR ${measurements.outputSnrDb.toFixed(1)} dB)`,
        explanation:
          'The outer envelope matches the original message shape. Increasing μ boosts sideband power up to the distortion limit at μ = 1.0.',
      };
    },
  },

  'dsb-sc': {
    exploreSummary:
      'Compare Coherent detection against Envelope detection on DSB-SC under LO phase/frequency errors and channel attenuation.',
    controlHints: {
      demodOverride: 'Coherent LO tracks phase reversals; Envelope Detector cannot see polarity flips.',
      loPhaseErrorDeg: 'Receiver phase mismatch (Δφ). Increasing toward ±90° shrinks the recovered wave.',
      loFreqErrorHz: 'LO frequency offset Δf causes cyclic amplitude fading and inversion.',
      attenuationDb: 'Scales received signal r(t) before demodulation; signal and channel noise scale equally.',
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
          loPhaseErrorEnabled: false,
          loPhaseErrorDeg: 0,
          loFreqErrorEnabled: false,
          loFreqErrorHz: 0,
          attenuationDb: 0,
        }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Test Envelope detector distortion on DSB-SC.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 40,
          demodOverride: 'envelope',
          loPhaseErrorEnabled: false,
        }),
      },
      custom: {
        label: 'Custom',
        summary: 'Experiment with phase error Δφ, Δf offset, and attenuation.',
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
            'Because DSB-SC removes the DC carrier, the wave flips polarity at zero crossings. An envelope detector outputs |m(t)| and is immune to LO phase/frequency offsets.',
        };
      }
      if (params.loFreqErrorEnabled && params.loFreqErrorHz !== 0) {
        return {
          tone: 'warning',
          statusLabel: 'Frequency Mismatch',
          headline: `Δf = ${params.loFreqErrorHz} Hz causes continuous amplitude beating`,
          explanation:
            'A frequency mismatch introduces time-varying phase 2πΔf·t, warping the recovered waveform and degrading Output SNR.',
        };
      }
      const activePhase = params.loPhaseErrorEnabled ? params.loPhaseErrorDeg : 0;
      if (Math.abs(Math.abs(activePhase) - 90) <= 15) {
        return {
          tone: 'warning',
          statusLabel: 'Quadrature Null',
          headline: `Δφ = ${activePhase}° nearly cancels the output`,
          explanation:
            'Coherent output scales with cos(Δφ). Near ±90°, the local oscillator is orthogonal to the signal and output drops toward zero.',
        };
      }
      if (activePhase !== 0) {
        return {
          tone: 'info',
          statusLabel: 'Phase Attenuation',
          headline: `Output scaled by cos(${activePhase}°) ≈ ${Math.cos((activePhase * Math.PI) / 180).toFixed(2)}`,
          explanation:
            'Any receiver phase error reduces recovered signal height. Disable or zero Δφ for full recovery.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Exact Recovery',
        headline: `Coherent lock achieved (Rx ${measurements.rxSignalPowerW.toFixed(4)} W · Output SNR ${measurements.outputSnrDb.toFixed(1)} dB)`,
        explanation:
          'With Δφ = 0° and Δf = 0 Hz, coherent product detection cleanly recovers positive and negative swings without wasting carrier power.',
      };
    },
  },

  'ssb-usb': {
    exploreSummary:
      'Switch between Upper (USB) and Lower (LSB) sidebands and inspect coherent LO phase/frequency errors and channel attenuation.',
    controlHints: {
      schemeOverride: 'Choose whether to keep frequencies above fc (USB) or below fc (LSB).',
      loPhaseErrorDeg: 'Receiver phase error distorts SSB via unwanted Hilbert quadrature leakage.',
      loFreqErrorHz: 'Shifts all demodulated baseband frequencies by Δf (pitch shift distortion).',
      attenuationDb: 'Scales received signal amplitude and power before coherent demodulation.',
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
          loPhaseErrorEnabled: false,
          loFreqErrorEnabled: false,
        }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Compare Lower Sideband (LSB) spectrum placement.',
        apply: () => ({
          waveform: 'sine',
          frequencyHz: 48,
          schemeOverride: 'ssb-lsb',
          loPhaseErrorEnabled: false,
        }),
      },
      custom: {
        label: 'Custom',
        summary: 'Test phase/frequency mismatch and attenuation.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      const isLsb = params.schemeOverride === 'ssb-lsb';
      const activePhase = params.loPhaseErrorEnabled ? params.loPhaseErrorDeg : 0;
      if (params.loFreqErrorEnabled && params.loFreqErrorHz !== 0) {
        return {
          tone: 'warning',
          statusLabel: 'Pitch Shift (Δf)',
          headline: `Δf = ${params.loFreqErrorHz} Hz shifts recovered audio spectrum`,
          explanation:
            'In SSB, a local oscillator frequency offset translates every recovered spectral line by Δf, distorting pitch and waveform shape.',
        };
      }
      if (Math.abs(activePhase) > 15) {
        return {
          tone: 'warning',
          statusLabel: 'Phase Drift',
          headline: `Δφ = ${activePhase}° introduces Hilbert phase distortion`,
          explanation:
            'In SSB, local oscillator phase offset mixes the Hilbert-transformed signal into the output, warping waveform shape.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: isLsb ? 'LSB Active' : 'USB Active',
        headline: `${isLsb ? 'Lower' : 'Upper'} sideband occupies ${measurements.carsonBandwidthHz.toFixed(0)} Hz (Rx ${measurements.rxSignalPowerW.toFixed(4)} W)`,
        explanation: isLsb
          ? 'Open the Spectrum tab: only fc − fm remains, saving 50% bandwidth compared to AM and DSB-SC.'
          : 'Open the Spectrum tab: only fc + fm remains, saving 50% bandwidth compared to AM and DSB-SC.',
      };
    },
  },

  'vsb-modulation': {
    exploreSummary:
      'See how VSB trims most of one sideband while keeping a smooth vestige around fc, and test coherent LO errors and channel attenuation.',
    controlHints: {
      frequencyHz: 'Adjust baseband pitch to inspect the asymmetric vestigial spectrum around fc.',
      waveform: 'Try Square or Pulse to test low-frequency edge preservation.',
      carrierFreqHz: 'Shift the carrier center frequency on the spectrum plot.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Standard VSB with sinusoidal test wave.',
        apply: () => ({ waveform: 'sine', frequencyHz: 48, loPhaseErrorEnabled: false, loFreqErrorEnabled: false }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Pulse waveform testing low-frequency vestige fidelity.',
        apply: () => ({ waveform: 'pulse', frequencyHz: 40 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Customize waveform, pitch, LO impairments, and attenuation.',
        apply: () => ({}),
      },
    },
    observe: (params, measurements) => {
      if ((params.loPhaseErrorEnabled && params.loPhaseErrorDeg !== 0) || (params.loFreqErrorEnabled && params.loFreqErrorHz !== 0)) {
        return {
          tone: 'warning',
          statusLabel: 'Coherent Mismatch',
          headline: `Output SNR ${measurements.outputSnrDb.toFixed(1)} dB under LO offset`,
          explanation:
            'Coherent VSB demodulation degrades when LO phase or frequency drifts, distorting the quadrature vestige balance.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'VSB Vestige',
        headline: `Occupied BW ≈ ${measurements.carsonBandwidthHz.toFixed(0)} Hz · Rx ${measurements.rxSignalPowerW.toFixed(4)} W`,
        explanation:
          'VSB takes slightly more spectrum than SSB but avoids sharp brick-wall filters at DC, preserving television and data pulses cleanly.',
      };
    },
  },

  'lo-phase-error': {
    exploreSummary:
      'Enable Receiver Phase or Frequency Error to see how coherent demodulator output scales by cos(2πΔf·t + Δφ).',
    controlHints: {
      loPhaseErrorDeg: 'Receiver phase mismatch (Δφ). 0° gives full signal; ±90° gives zero output.',
      loFreqErrorHz: 'Receiver frequency offset (Δf). Creates cyclic amplitude beats.',
      frequencyHz: 'Sets message pitch while keeping phase mismatch behavior identical.',
      waveform: 'Switch input wave shapes to confirm uniform scaling.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: 'Small 20° phase offset — mild signal drop.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, loPhaseErrorEnabled: true, loPhaseErrorDeg: 20 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Severe 75° phase error — near quadrature null.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, loPhaseErrorEnabled: true, loPhaseErrorDeg: 75 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Full phase sweep, frequency offset, and carrier settings.',
        apply: () => ({}),
      },
    },
    observe: (params) => {
      const activePhase = params.loPhaseErrorEnabled ? params.loPhaseErrorDeg : 0;
      const cosFactor = Math.cos((activePhase * Math.PI) / 180);
      if (params.loFreqErrorEnabled && params.loFreqErrorHz !== 0) {
        return {
          tone: 'warning',
          statusLabel: 'Frequency Offset',
          headline: `Δf = ${params.loFreqErrorHz} Hz causes cyclic output fading`,
          explanation:
            'Time-varying phase 2πΔf·t modulates the recovered baseband signal, distorting amplitude and Output SNR.',
        };
      }
      if (Math.abs(Math.abs(activePhase) - 90) <= 10) {
        return {
          tone: 'warning',
          statusLabel: 'Quadrature Null',
          headline: `Δφ = ${activePhase}° → signal fades to ${(Math.abs(cosFactor) * 100).toFixed(0)}%`,
          explanation:
            'Because the local oscillator is nearly 90° out of phase with the transmitter, the product detector output collapses to zero.',
        };
      }
      if (activePhase !== 0) {
        return {
          tone: 'info',
          statusLabel: 'Attenuated',
          headline: `Δφ = ${activePhase}° scales recovered height to ${(cosFactor * 100).toFixed(0)}%`,
          explanation:
            'Notice in the Time Wave tab how the green recovered trace scales by cos(Δφ) relative to the original message.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Phase Locked',
        headline: 'Δφ = 0° — 100% message amplitude recovered',
        explanation:
          'Enable LO Phase Error or Frequency Error to inspect coherent demodulation degradation.',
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
          headline: `SNR = ${params.snrDb} dB — noise spikes degrade FM output (${measurements.outputSnrDb.toFixed(1)} dB Output SNR)`,
          explanation:
            'Below ~10 dB pre-detection SNR, noise vectors occasionally circle the origin, causing sharp phase clicks and sudden quality loss.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: 'Above Threshold',
        headline: `Clean FM gain — Output SNR ${measurements.outputSnrDb.toFixed(1)} dB`,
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
          headline: `AM uses ${measurements.carsonBandwidthHz.toFixed(0)} Hz BW · Output SNR ${measurements.outputSnrDb.toFixed(1)} dB`,
          explanation:
            'Conventional AM wastes power on the unmodulated carrier, giving lower output SNR than DSB-SC or SSB at the same transmit power.',
        };
      }
      if (params.schemeOverride === 'ssb-usb') {
        return {
          tone: 'nominal',
          statusLabel: 'Half Bandwidth',
          headline: `SSB-USB uses only ${measurements.carsonBandwidthHz.toFixed(0)} Hz · Output SNR ${measurements.outputSnrDb.toFixed(1)} dB`,
          explanation:
            'SSB achieves the same output SNR as DSB-SC while using half the radio spectrum.',
        };
      }
      if (params.schemeOverride === 'fm') {
        return {
          tone: params.snrDb <= 10 ? 'warning' : 'nominal',
          statusLabel: params.snrDb <= 10 ? 'Threshold Risk' : 'Wideband Gain',
          headline: `WBFM uses ${measurements.carsonBandwidthHz.toFixed(0)} Hz BW · Output SNR ${measurements.outputSnrDb.toFixed(1)} dB`,
          explanation:
            params.snrDb <= 10
              ? 'At low SNR, wide FM bandwidth admits more RF noise and approaches threshold collapse.'
              : 'Above threshold, Wideband FM trades wider spectrum for superior output SNR compared to AM.',
        };
      }
      return {
        tone: 'nominal',
        statusLabel: params.schemeOverride.toUpperCase(),
        headline: `BW ${measurements.carsonBandwidthHz.toFixed(0)} Hz · Output SNR ${measurements.outputSnrDb.toFixed(1)} dB`,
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
      'Explore the four core Phase-Locked Loop demonstrations: initial frequency offset acquisition, loop bandwidth tracking limits, small-phase-error message reconstruction v(t) ≈ (Kf/Kv)m(t), and lock vs. capture range.',
    controlHints: {
      modIndex: 'Adjust FM modulation parameters and Kf/Kv proportionality.',
      waveform: 'Compare single-tone and fast two-tone modulation.',
    },
    presets: {
      basic: {
        label: 'Demo A',
        summary: 'Initial frequency offset pull-in and acquisition.',
        apply: () => ({ waveform: 'sine', frequencyHz: 25, modIndex: 1.5 }),
      },
      intermediate: {
        label: 'Demo C',
        summary: 'Small-phase-error locked reconstruction v(t) ≈ (Kf/Kv)m(t).',
        apply: () => ({ waveform: 'sine', frequencyHz: 35, modIndex: 2.0 }),
      },
      custom: {
        label: 'All 4 Demos',
        summary: 'Switch between Demos A–D directly inside the PLL panel.',
        apply: () => ({}),
      },
    },
    observe: (_params, measurements) => ({
      tone: 'nominal',
      statusLabel: 'Closed-Loop PLL',
      headline: `FM Bandwidth ${measurements.carsonBandwidthHz.toFixed(0)} Hz`,
      explanation:
        'Control voltage v(t) tracks (Kf/Kv)m(t) when locked inside bandwidth B_L; capture range ±Δf_C is narrower than lock range ±Δf_L.',
    }),
  },

  'superhet-receiver-lab': {
    exploreSummary:
      'Trace RF preselection, high/low-side LO mixing (f_in ± f_LO), image-frequency interference, and fixed IF filtering.',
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
        summary: 'Adjust tuning, LO injection side, RF preselector, and IF filter.',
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
      'Explore Free-Space Path Loss (Friis received power vs. distance) and First Fresnel Zone 60% obstacle clearance geometry.',
    controlHints: {
      snrDb: 'Adjust distance, frequency, antenna gains, and obstacle position/height.',
    },
    presets: {
      basic: {
        label: 'Basic',
        summary: '10 km 2.4 GHz Free-Space Path Loss & Friis link.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 16 }),
      },
      intermediate: {
        label: 'Intermediate',
        summary: 'Inspect First Fresnel Zone 60% obstacle clearance.',
        apply: () => ({ waveform: 'sine', frequencyHz: 40, snrDb: 12 }),
      },
      custom: {
        label: 'Custom',
        summary: 'Tune carrier frequency, distance, Tx/Rx heights, and obstacle position.',
        apply: () => ({}),
      },
    },
    observe: () => ({
      tone: 'nominal',
      statusLabel: 'FSPL & Fresnel',
      headline: 'Free-Space Path Loss & First Fresnel Zone active',
      explanation:
        'Check both spherical spreading loss (FSPL) and ≥ 60% First Fresnel Zone clearance (0.6 r₁).',
    }),
  },
};

export function getMobileSimulationGuide(
  preset: SimulationPresetMode | 'pre-post-snr-explorer' | 'fm-threshold-tradeoff'
): MobilePresetGuide {
  return MOBILE_SIMULATION_GUIDES[preset] ?? DEFAULT_GUIDE;
}
