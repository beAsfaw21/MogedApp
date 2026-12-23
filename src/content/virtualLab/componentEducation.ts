import type { ComponentEducationMeta } from '../../types/virtualLab';

/**
 * Pure educational metadata attached to the canonical component registry.
 *
 * Strictly separated from numerical solver equations and React UI components.
 * Covers all 17 analog communications components in MogedLab Virtual Lab.
 */
export const COMPONENT_EDUCATION_BY_TYPE: Record<string, ComponentEducationMeta> = {
  'sine-source': {
    purpose:
      'Generates a clean single-tone audio or message wave to test how modulators, filters, and channels behave.',
    inputExplanation: 'No input terminal — this block creates a baseband message signal m(t) from scratch.',
    outputExplanation:
      'Outputs a baseband sinusoidal wave m(t) on Out. Connect it to a modulator Msg input or directly to an Oscilloscope.',
    parameterExplanations: {
      frequencyHz: {
        shortExplanation: 'How many complete wave cycles happen each second.',
        physicalMeaning: 'Fundamental message frequency fm (sets how fast the information varies).',
        recommendedStarterValue: '50 Hz (clearly visible across default scope windows and well below 1 kHz carriers)',
        increaseEffect: 'Creates faster cycles and widens modulated sideband spacing around the carrier.',
        decreaseEffect: 'Slows the wave down and narrows the occupied modulation bandwidth.',
        level: 'beginner',
      },
      amplitudeV: {
        shortExplanation: 'Height of the wave peak above zero volts.',
        physicalMeaning: 'Peak message voltage A; average power scales with A²/2.',
        recommendedStarterValue: '1.0 V (clean baseline level for AM, FM, and filter tests)',
        increaseEffect: 'Makes the signal stronger; in FM it directly raises peak frequency deviation Δf.',
        decreaseEffect: 'Weakens the wave and lowers SNR after passing through fixed noise.',
        level: 'beginner',
      },
      phaseDeg: {
        shortExplanation: 'Shifts where the wave starts at t = 0.',
        physicalMeaning: 'Initial phase angle φ in degrees inside cos(2πfmt + φ).',
        recommendedStarterValue: '0° (standard cosine starting at its peak)',
        increaseEffect: 'Shifts the waveform earlier in time on the oscilloscope.',
        decreaseEffect: 'Shifts the waveform later in time on the oscilloscope.',
        level: 'intermediate',
      },
      dcOffsetV: {
        shortExplanation: 'Adds a constant steady voltage to the wave.',
        physicalMeaning: 'Vertical shift (DC bias) added to m(t); creates a spike at 0 Hz in the spectrum.',
        recommendedStarterValue: '0.0 V (pure AC tone with no DC bias)',
        increaseEffect: 'Lifts the entire waveform upward and boosts the 0 Hz FFT component.',
        decreaseEffect: 'Pulls the entire waveform downward; negative DC flips the bias sign.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Used as a 1 kHz test tone (scaled down to 50 Hz here for easy viewing) when calibrating an AM transmitter or checking a filter cutoff.',
    commonMistakes: [
      'Setting message frequency too close to the carrier frequency (keep fc at least 5–10× larger than fm).',
      'Leaving a large DC offset on when testing DSB-SC, which unintentionally leaks a carrier tone.',
    ],
    technicalNote: 'm(t) = DC + A cos(2πfmt + φ). RMS voltage (when DC = 0) is A / √2.',
  },

  'multi-tone-source': {
    purpose:
      'Combines two separate sine waves into one realistic composite message to test bandwidth, beats, and distortion.',
    inputExplanation: 'No input terminal — internally sums two independent sinusoidal oscillators.',
    outputExplanation:
      'Outputs the combined baseband signal m(t) on Out. Connect to modulators, filters, or analyzers.',
    parameterExplanations: {
      freq1Hz: {
        shortExplanation: 'Frequency of the first message tone.',
        physicalMeaning: 'Lower or primary baseband tone f1.',
        recommendedStarterValue: '40 Hz',
        increaseEffect: 'Moves the first spectral spike higher in frequency.',
        decreaseEffect: 'Moves the first spectral spike closer to 0 Hz.',
        level: 'beginner',
      },
      amp1V: {
        shortExplanation: 'Peak strength of the first tone.',
        physicalMeaning: 'Peak voltage A1 of tone 1.',
        recommendedStarterValue: '0.8 V',
        increaseEffect: 'Makes tone 1 dominate the waveform envelope and spectrum.',
        decreaseEffect: 'Makes tone 1 quieter relative to tone 2.',
        level: 'beginner',
      },
      freq2Hz: {
        shortExplanation: 'Frequency of the second message tone.',
        physicalMeaning: 'Secondary baseband tone f2; sets total message bandwidth W = max(f1, f2).',
        recommendedStarterValue: '90 Hz (well separated from 40 Hz in the FFT)',
        increaseEffect: 'Widens the message bandwidth W and spreads the modulated sidebands.',
        decreaseEffect: 'Brings the two tones closer together, creating slower beat envelopes.',
        level: 'beginner',
      },
      amp2V: {
        shortExplanation: 'Peak strength of the second tone.',
        physicalMeaning: 'Peak voltage A2 of tone 2. Set to 0 V to isolate tone 1.',
        recommendedStarterValue: '0.4 V (clearly distinguishes primary and secondary peaks)',
        increaseEffect: 'Raises the second spectral spike and creates deeper beat variation.',
        decreaseEffect: 'Reduces the second tone until only tone 1 remains at 0 V.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Standard two-tone test used on RF transmitters and SSB modulators to verify linearity and sideband separation.',
    commonMistakes: [
      'Setting both tones to nearly the same frequency so they merge into one peak at coarse FFT resolution.',
      'Forgetting that a low-pass filter must pass the higher tone (max of f1 and f2) to avoid losing information.',
    ],
    technicalNote: 'm(t) = A1 cos(2πf1t) + A2 cos(2πf2t). Message bandwidth W = max(f1, f2).',
  },

  'carrier-oscillator': {
    purpose:
      'Produces a steady high-frequency reference wave that acts as the carrier or local oscillator (LO) for RF mixing.',
    inputExplanation: 'No input terminal — generates a pure unmodulated passband sinusoid.',
    outputExplanation:
      'Outputs a passband carrier signal c(t) on Carrier. Wire to a modulator Carr input or Coherent Detector LO In.',
    parameterExplanations: {
      carrierFreqHz: {
        shortExplanation: 'Center frequency of the high-frequency carrier wave.',
        physicalMeaning: 'Carrier frequency fc; shifts the baseband message up to this spot in the spectrum.',
        recommendedStarterValue: '1000 Hz (10–20× above typical 50 Hz test tones, safely below Nyquist)',
        increaseEffect: 'Moves the modulated spectrum higher in frequency and packs more cycles per millisecond.',
        decreaseEffect: 'Moves the carrier closer to the baseband message; too low causes spectral overlap.',
        level: 'beginner',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Peak voltage of the carrier wave.',
        physicalMeaning: 'Carrier amplitude Ac (note: AM/DSB-SC normalize external carriers to unit amplitude before applying their own Ac).',
        recommendedStarterValue: '2.0 V (easy to inspect directly on the oscilloscope)',
        increaseEffect: 'Raises the voltage when probed directly or before passive attenuation.',
        decreaseEffect: 'Lowers the directly observed carrier voltage.',
        level: 'beginner',
      },
      phaseDeg: {
        shortExplanation: 'Starting phase offset of the carrier or LO wave.',
        physicalMeaning: 'Carrier phase φc in degrees. In coherent detection, phase error Δφ scales recovered output by cos(Δφ).',
        recommendedStarterValue: '0° (synchronized in-phase reference)',
        increaseEffect: 'Advances the carrier phase; at +90° mismatch, coherent DSB-SC output vanishes.',
        decreaseEffect: 'Delays the carrier phase; at −90° mismatch, coherent output nulls out.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Acts like the quartz crystal local oscillator inside a radio transmitter or superheterodyne receiver.',
    commonMistakes: [
      'Wiring a passband Carrier Oscillator output into a baseband Msg input (signal domains will not match).',
      'Matching LO frequency wrong on a Coherent Detector, causing unwanted low-frequency beating.',
    ],
    technicalNote: 'c(t) = Ac cos(2πfct + φc). When feeding modulators/detectors, use exact fc matching.',
  },

  'am-modulator': {
    purpose:
      'Rides a message signal onto the height (amplitude) of a higher-frequency carrier wave so it can travel and be detected easily.',
    inputExplanation:
      'Msg (required, baseband) accepts your message m(t). Carr (optional, passband) accepts an external Carrier Oscillator; otherwise an internal carrier is used.',
    outputExplanation:
      'Outputs an amplitude-modulated passband wave s(t) on Out. Connect to a channel, filter, Envelope Detector, or Oscilloscope.',
    parameterExplanations: {
      carrierFreqHz: {
        shortExplanation: 'Center frequency where the AM signal sits.',
        physicalMeaning: 'Internal carrier frequency fc (overridden when an external Carr wire is attached).',
        recommendedStarterValue: '1000 Hz (cleanly separates sidebands from baseband 50 Hz message)',
        increaseEffect: 'Shifts carrier and both sidebands upward together.',
        decreaseEffect: 'Shifts the AM band closer to 0 Hz; avoid letting fc − fm approach 0 Hz.',
        level: 'beginner',
      },
      modulationIndex: {
        shortExplanation: 'Controls how deeply the message shapes the carrier height.',
        physicalMeaning: 'Modulation index μ = (peak message swing) / carrier level. Safe range for envelope detection is 0 < μ ≤ 1.0.',
        recommendedStarterValue: '0.70 (clearly visible envelope with zero distortion)',
        increaseEffect: 'Makes the envelope swing deeper and improves sideband power efficiency—above 1.0 causes overmodulation.',
        decreaseEffect: 'Flattens the envelope toward a plain carrier and wastes more power in the carrier tone.',
        level: 'beginner',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Overall peak scale of the AM output wave.',
        physicalMeaning: 'Unmodulated carrier peak voltage Ac.',
        recommendedStarterValue: '1.0 V',
        increaseEffect: 'Scales both carrier and sidebands upward proportionally.',
        decreaseEffect: 'Reduces total output amplitude without changing modulation index μ.',
        level: 'intermediate',
      },
      injectCarrier: {
        shortExplanation: 'Includes the full carrier wave along with the sidebands.',
        physicalMeaning: 'Enables conventional DSB-LC transmission so a simple diode Envelope Detector works.',
        recommendedStarterValue: 'On (enabled) for standard AM and envelope detection',
        increaseEffect: 'When enabled, the envelope stays positive and non-coherent detection succeeds.',
        decreaseEffect: 'When disabled, the carrier is suppressed (behaves like DSB-SC) and envelope detection distorts.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Classic AM broadcast radio (530–1700 kHz), chosen historically because cheap diode receivers can demodulate it without carrier sync.',
    commonMistakes: [
      'Setting Modulation Index (μ) above 1.0 while expecting a clean waveform from an Envelope Detector.',
      'Turning off Transmit Carrier Tone without switching the receiver to a Coherent Detector.',
    ],
    technicalNote:
      's(t) = Ac[1 + μ·m_n(t)]cos(2πfct). Bandwidth = 2·W. Max single-tone power efficiency η = μ²/(2 + μ²) ≤ 33.3%.',
  },

  'dsb-sc-modulator': {
    purpose:
      'Multiplies message and carrier directly to save power by removing the carrier tone—leaving only the two information sidebands.',
    inputExplanation:
      'Msg (required, baseband) accepts m(t). Carr (optional, passband) accepts an external Carrier Oscillator.',
    outputExplanation:
      'Outputs a suppressed-carrier passband signal s(t) on Out. Connect to a Coherent Detector or Spectrum Analyzer.',
    parameterExplanations: {
      carrierFreqHz: {
        shortExplanation: 'Center frequency where the two sidebands sit.',
        physicalMeaning: 'Carrier frequency fc; the signal occupies [fc − W, fc + W] with a hollow gap at fc.',
        recommendedStarterValue: '1000 Hz',
        increaseEffect: 'Shifts both USB and LSB upward in frequency.',
        decreaseEffect: 'Shifts both sidebands down toward baseband.',
        level: 'beginner',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Overall amplitude scaling of the product output.',
        physicalMeaning: 'Product gain factor Ac in s(t) = Ac·m(t)·cos(2πfct + φc).',
        recommendedStarterValue: '1.0 V',
        increaseEffect: 'Boosts sideband power proportionally to Ac².',
        decreaseEffect: 'Attenuates sideband amplitude without changing suppression ratio.',
        level: 'intermediate',
      },
      carrierPhaseDeg: {
        shortExplanation: 'Phase angle of the internal transmitter carrier.',
        physicalMeaning: 'Tx carrier phase φc. Any mismatch against the receiver LO reduces recovered amplitude by cos(Δφ).',
        recommendedStarterValue: '0° (matches default Coherent Detector LO phase)',
        increaseEffect: 'Shifts carrier phase; at 90° relative to the receiver LO, recovered audio drops to zero (quadrature null).',
        decreaseEffect: 'Shifts carrier phase in the negative direction toward −90° null.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Used in stereo FM subcarriers (38 kHz L−R channel) and as the first building block inside SSB transmitters.',
    commonMistakes: [
      'Trying to demodulate DSB-SC with an Envelope Detector—this produces a rectified/doubled-frequency distorted output.',
      'Forgetting to match the Coherent Detector LO frequency and phase to the modulator.',
    ],
    technicalNote:
      's(t) = Ac·m(t)·cos(2πfct + φc). Bandwidth = 2·W. 100% of transmitted power carries sideband information.',
  },

  'ssb-modulator': {
    purpose:
      'Transmits only one sideband (USB or LSB), cutting the required radio spectrum in half compared with AM or DSB-SC.',
    inputExplanation: 'Msg (required, baseband) accepts the modulating message signal m(t).',
    outputExplanation:
      'Outputs a single-sideband passband wave on Out. Inspect in Frequency Domain to see only one sideband peak.',
    parameterExplanations: {
      sideband: {
        shortExplanation: 'Chooses whether to keep the upper or lower sideband.',
        physicalMeaning: 'USB sits at fc + fm; LSB sits at fc − fm. Both carry the exact same message.',
        recommendedStarterValue: 'Upper Sideband (USB)',
        increaseEffect: 'USB places energy above fc.',
        decreaseEffect: 'LSB places energy below fc.',
        level: 'beginner',
      },
      implementation: {
        shortExplanation: 'Chooses how the unwanted sideband is canceled.',
        physicalMeaning: 'Phasing uses a Hilbert 90° phase shift; Sideband Filter suppresses the opposite sideband in frequency.',
        recommendedStarterValue: 'Phasing (Hilbert) for classic analog theory, or Sideband Filter for sharper rejection',
        increaseEffect: 'Sideband Filter gives near-ideal rejection when message is periodic or non-periodic.',
        decreaseEffect: 'Phasing shows classic Hilbert-transform behavior with mild edge ripple on non-integer cycles.',
        level: 'intermediate',
      },
      carrierFreqHz: {
        shortExplanation: 'Virtual carrier reference frequency.',
        physicalMeaning: 'Frequency fc from which the selected sideband is offset (no carrier tone is transmitted).',
        recommendedStarterValue: '1200 Hz',
        increaseEffect: 'Moves the transmitted sideband higher in the spectrum.',
        decreaseEffect: 'Moves the sideband lower; ensure LSB (fc − fm) stays well above 0 Hz.',
        level: 'beginner',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Overall amplitude scale of the SSB output.',
        physicalMeaning: 'Scaling factor Ac setting sideband voltage level.',
        recommendedStarterValue: '1.0 V',
        increaseEffect: 'Boosts transmitted sideband power.',
        decreaseEffect: 'Reduces output amplitude.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Widely used in long-distance HF voice aviation, maritime radio, and amateur radio to pack twice as many channels into crowded bands.',
    commonMistakes: [
      'Demodulating SSB with an Envelope Detector instead of a Coherent Detector.',
      'Forgetting that SSB bandwidth is W (not 2·W) when comparing spectrum plots with AM.',
    ],
    technicalNote:
      'Phasing: s(t) = Ac[m(t)cos(2πfct) ∓ m̂(t)sin(2πfct)] (− for USB, + for LSB). Bandwidth = W.',
  },

  'fm-modulator': {
    purpose:
      'Encodes the message inside tiny shifts in carrier frequency while keeping the wave height completely steady.',
    inputExplanation: 'Msg (required, baseband) accepts the modulating message signal m(t).',
    outputExplanation:
      'Outputs a constant-envelope FM passband wave on Out. View both Time Domain (stretching/squeezing) and Frequency Domain (sideband pairs).',
    parameterExplanations: {
      carrierFreqHz: {
        shortExplanation: 'Resting frequency of the FM wave when m(t) = 0.',
        physicalMeaning: 'Unmodulated center frequency fc.',
        recommendedStarterValue: '1500 Hz (leaves room above and below for FM sidebands)',
        increaseEffect: 'Shifts the entire FM spectrum higher away from 0 Hz.',
        decreaseEffect: 'Brings lower sidebands closer to 0 Hz, risking fold-over distortion.',
        level: 'beginner',
      },
      freqSensitivityHzPerV: {
        shortExplanation: 'How strongly input voltage shifts the carrier frequency.',
        physicalMeaning: 'Sensitivity constant kf (Hz/V). Peak deviation is Δf = kf · max|m(t)|.',
        recommendedStarterValue: '150 Hz/V (shows clear wideband sidebands with 1 V, 50 Hz input)',
        increaseEffect: 'Increases Δf and β, spreading energy into more sidebands and wider Carson bandwidth.',
        decreaseEffect: 'Shrinks Δf and β toward narrowband FM (NBFM) with bandwidth near 2·fm.',
        level: 'beginner',
      },
      modulationIndexBeta: {
        shortExplanation: 'Nominal target ratio Δf / fm for reference.',
        physicalMeaning: 'Reference FM modulation index β shown alongside the live measured deviation ratio.',
        recommendedStarterValue: '2.5 (clearly distinguishes wideband FM from AM)',
        increaseEffect: 'Note: the numerical VCO integrates kf·m(t); adjust kf or message amplitude/frequency to change live β.',
        decreaseEffect: 'Note: actual simulated β is determined by kf·|m|max / fm.',
        level: 'advanced',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Constant peak height of the FM waveform.',
        physicalMeaning: 'Fixed envelope amplitude Ac (independent of the message signal).',
        recommendedStarterValue: '1.0 V',
        increaseEffect: 'Raises output height uniformly without altering frequency deviation or bandwidth.',
        decreaseEffect: 'Lowers output height uniformly without altering β.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Commercial FM broadcast radio (88–108 MHz), chosen for high audio fidelity and strong immunity to amplitude noise.',
    commonMistakes: [
      'Confusing frequency sensitivity (kf) with message frequency (fm) when computing Carson’s rule.',
      'Expecting the FM wave height to bob up and down like AM (its envelope stays constant!).',
    ],
    technicalNote:
      "s(t) = Ac cos(2πfct + 2πkf ∫m(τ)dτ). Carson's rule: BT ≈ 2(Δf + fm) = 2(β + 1)fm.",
  },

  'pm-modulator': {
    purpose:
      'Encodes the message directly inside shifts of the carrier phase angle while maintaining constant amplitude.',
    inputExplanation: 'Msg (required, baseband) accepts the modulating signal m(t).',
    outputExplanation:
      'Outputs a constant-envelope phase-modulated passband wave on Out.',
    parameterExplanations: {
      carrierFreqHz: {
        shortExplanation: 'Center frequency of the unmodulated carrier.',
        physicalMeaning: 'Nominal carrier frequency fc.',
        recommendedStarterValue: '1500 Hz',
        increaseEffect: 'Shifts the PM spectrum upward.',
        decreaseEffect: 'Moves the PM spectrum closer to 0 Hz.',
        level: 'beginner',
      },
      phaseSensitivityRadPerV: {
        shortExplanation: 'How many radians of phase shift occur per volt of input.',
        physicalMeaning: 'Phase deviation constant kp (rad/V). Peak phase swing Δφ = kp · max|m(t)|.',
        recommendedStarterValue: '1.5 rad/V',
        increaseEffect: 'Creates stronger phase swings and wider Bessel sideband spectra.',
        decreaseEffect: 'Narrows the spectrum closer to a pure carrier.',
        level: 'beginner',
      },
      carrierAmplitudeV: {
        shortExplanation: 'Constant peak height of the PM output wave.',
        physicalMeaning: 'Fixed envelope amplitude Ac.',
        recommendedStarterValue: '1.0 V',
        increaseEffect: 'Scales output voltage uniformly.',
        decreaseEffect: 'Lowers output voltage uniformly.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Conceptual ancestor of digital PSK and widely used in indirect FM transmitters (Armstrong method).',
    commonMistakes: [
      'Forgetting that PM deviation depends on message slope (d m/dt) as well as amplitude, unlike direct FM.',
    ],
    technicalNote: 's(t) = Ac cos(2πfct + kp·m(t)). Constant envelope with peak phase deviation kp·|m|max.',
  },

  'lowpass-filter': {
    purpose:
      'Keeps low frequencies intact while blocking unwanted high-frequency tones, carrier leftovers, and broadband noise.',
    inputExplanation: 'In (required, any domain) accepts baseband or passband signals.',
    outputExplanation:
      'Outputs the smoothed, bandwidth-limited signal on Out. Use "Compare in" on the Oscilloscope to see removed ripple.',
    parameterExplanations: {
      cutoffHz: {
        shortExplanation: 'The frequency where the filter begins blocking signals strongly.',
        physicalMeaning: '−3 dB corner frequency fc; tones above this drop steadily in amplitude.',
        recommendedStarterValue: '250 Hz (passes 50–100 Hz messages while stripping 1 kHz carrier ripple)',
        increaseEffect: 'Lets more higher frequencies and noise pass through.',
        decreaseEffect: 'Blocks more noise/ripple, but setting it below fm will attenuate your message.',
        level: 'beginner',
      },
      order: {
        shortExplanation: 'How sharply the filter cuts off above the cutoff frequency.',
        physicalMeaning: 'Filter order N; roll-off slope is roughly −20·N dB/decade in the stopband.',
        recommendedStarterValue: '4 (good balance of sharp roll-off and low ringing)',
        increaseEffect: 'Makes the transition steeper, but adds slightly more phase shift and group delay.',
        decreaseEffect: 'Creates a gentler slope with less transient overshoot.',
        level: 'intermediate',
      },
      topology: {
        shortExplanation: 'Selects the filter response shape.',
        physicalMeaning: 'Butterworth is maximally flat; Chebyshev has steeper roll-off with passband ripple; Bessel preserves pulse shape.',
        recommendedStarterValue: 'Butterworth (best general-purpose starting choice)',
        increaseEffect: 'Chebyshev steepens stopband attenuation; Bessel reduces ringing.',
        decreaseEffect: 'Butterworth avoids passband ripple for clean amplitude measurements.',
        level: 'advanced',
      },
    },
    practicalExample:
      'Placed after a Coherent Detector or mixer to remove the double-frequency 2fc copy and leave only the recovered voice/message.',
    commonMistakes: [
      'Setting the cutoff below the message frequency and wondering why the output disappears.',
      'Forgetting that high-order filters introduce slight time delay (group delay) relative to the input.',
    ],
    technicalNote: 'Standard IIR analog-prototype response (Butterworth / Chebyshev Type I / Bessel).',
  },

  'bandpass-filter': {
    purpose:
      'Acts like a radio channel tuner—passing one slice of frequencies around a center frequency and rejecting everything outside it.',
    inputExplanation: 'In (required, passband) accepts a modulated signal (often mixed with AWGN noise).',
    outputExplanation:
      'Outputs only the selected passband slice on Out. Great before an Envelope or Coherent Detector to boost SNR.',
    parameterExplanations: {
      centerFreqHz: {
        shortExplanation: 'Middle frequency of the allowed signal band.',
        physicalMeaning: 'Resonant center frequency f0; align this with your modulator carrier fc.',
        recommendedStarterValue: '1000 Hz (matches default AM/DSB-SC carrier)',
        increaseEffect: 'Moves the tuning window upward in frequency.',
        decreaseEffect: 'Moves the tuning window downward in frequency.',
        level: 'beginner',
      },
      bandwidthHz: {
        shortExplanation: 'Width of the frequency window that passes through.',
        physicalMeaning: '−3 dB passband width B. Must be at least 2·fm for AM/DSB-SC or Carson BW for FM.',
        recommendedStarterValue: '300 Hz (fits a 1000 Hz AM signal with 50–100 Hz message cleanly)',
        increaseEffect: 'Safely captures wider sidebands but lets more out-of-band noise enter.',
        decreaseEffect: 'Improves noise rejection, but making it narrower than the signal sidebands distorts the message.',
        level: 'beginner',
      },
      order: {
        shortExplanation: 'How steeply signals outside the passband are rejected.',
        physicalMeaning: 'Band-pass order controlling selectivity and transition sharpness.',
        recommendedStarterValue: '4',
        increaseEffect: 'Rejects nearby interference more strongly with slightly higher delay.',
        decreaseEffect: 'Gives a gentler, wider skirt around the passband.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Front-end pre-detection IF filter in a radio receiver that isolates your chosen station and cuts out-of-band static.',
    commonMistakes: [
      'Setting Center Frequency different from the transmitter carrier frequency so the signal is blocked.',
      'Making the passband too narrow for wideband FM, clipping outer sidebands and adding distortion.',
    ],
    technicalNote: 'Passband extends roughly from f0 − B/2 to f0 + B/2 (−3 dB points).',
  },

  'gain-stage': {
    purpose:
      'Boosts or scales a signal smoothly in decibels (dB) without distorting its shape, with an optional phase flip.',
    inputExplanation: 'In (required, any domain) accepts any baseband or passband signal.',
    outputExplanation: 'Outputs the scaled signal on Out with voltage gain 10^(Gain/20).',
    parameterExplanations: {
      gainDb: {
        shortExplanation: 'How much bigger (positive dB) or smaller (negative dB) to make the wave.',
        physicalMeaning: 'Voltage/power gain in dB: +6 dB ≈ 2× voltage, +20 dB = 10× voltage, −6 dB ≈ 0.5× voltage.',
        recommendedStarterValue: '+6.0 dB (doubles signal amplitude clearly)',
        increaseEffect: 'Amplifies the signal (both message and any noise already inside it).',
        decreaseEffect: 'Attenuates the signal; 0 dB leaves it unchanged.',
        level: 'beginner',
      },
      invertPolarity: {
        shortExplanation: 'Flips the waveform upside down.',
        physicalMeaning: 'Applies a 180° phase inversion (multiplies every sample by −1).',
        recommendedStarterValue: 'Off (standard non-inverting amplifier)',
        increaseEffect: 'When enabled, peaks become troughs and phase shifts by 180°.',
        decreaseEffect: 'When disabled, output stays in phase with the input.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Models an IF/AF voltage amplifier that restores a weak signal after a lossy Path Attenuator.',
    commonMistakes: [
      'Expecting a Gain Amplifier to improve SNR (it amplifies input noise by the exact same factor as the signal).',
      'Confusing power dB (10·log₁₀) with voltage gain (20·log₁₀): +6 dB doubles voltage, not 6×.',
    ],
    technicalNote: 'Linear voltage gain g = 10^(GdB/20). Adding +6.02 dB doubles peak/RMS amplitude.',
  },

  'envelope-detector': {
    purpose:
      'Recovers the original message wave from a conventional AM signal by following the smooth outer peaks of the wave.',
    inputExplanation: 'RF In (required, passband) accepts a conventional AM (DSB-LC) signal with μ ≤ 1.0.',
    outputExplanation: 'Outputs the recovered baseband message on Msg Out.',
    parameterExplanations: {
      rcTimeConstantMs: {
        shortExplanation: 'Controls how quickly the detector tracks drops in the wave envelope.',
        physicalMeaning: 'RC discharge time τ (ms). Ideal sweet spot: 1/fc ≪ RC ≪ 1/fm.',
        recommendedStarterValue: '4.0 ms (works well for fc = 1 kHz and fm = 50 Hz)',
        increaseEffect: 'Smooths carrier ripple—if too large, causes diagonal clipping on fast downward slopes.',
        decreaseEffect: 'Follows fast drops better—if too small, leaves jagged carrier ripple on the output.',
        level: 'beginner',
      },
      diodeDropV: {
        shortExplanation: 'Threshold voltage lost inside a real diode.',
        physicalMeaning: 'Forward voltage drop (0 V for ideal, ~0.3 V germanium, ~0.7 V silicon).',
        recommendedStarterValue: '0.0 V (ideal textbook behavior first; try 0.7 V to see real diode loss)',
        increaseEffect: 'Reduces recovered amplitude and clips weak parts of the envelope near zero.',
        decreaseEffect: 'Approaches ideal linear envelope recovery.',
        level: 'intermediate',
      },
      removeDc: {
        shortExplanation: 'Removes the steady carrier DC voltage after detection.',
        physicalMeaning: 'Models a series DC-blocking coupling capacitor.',
        recommendedStarterValue: 'On (centers recovered message around 0 V)',
        increaseEffect: 'When enabled, output cleanly oscillates around 0 V for easy comparison with the original message.',
        decreaseEffect: 'When disabled, a positive DC pedestal equal to Ac stays on the output.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'The classic diode + capacitor detector found inside AM crystal radios and pocket receivers.',
    commonMistakes: [
      'Feeding DSB-SC or SSB into an Envelope Detector instead of a Coherent Detector.',
      'Leaving RC too high (diagonal clipping distorts valleys) or too low (high-frequency carrier teeth leak through).',
    ],
    technicalNote: 'Design rule: 1/fc ≪ RC ≪ 1/W. For fc = 1 kHz (1 ms) and fm = 50 Hz (20 ms), RC ≈ 3–6 ms works cleanly.',
  },

  'coherent-demodulator': {
    purpose:
      'Recovers the original message from DSB-SC or SSB (and AM) by multiplying with a synchronized local carrier and low-pass filtering.',
    inputExplanation:
      'RF In (required, passband) accepts the modulated wave. LO In (optional, passband) accepts an external Carrier Oscillator; otherwise uses the internal LO.',
    outputExplanation: 'Outputs the recovered baseband message on Out.',
    parameterExplanations: {
      loFreqHz: {
        shortExplanation: 'Frequency of the receiver local oscillator.',
        physicalMeaning: 'Should exactly match the transmitter carrier fc to shift sidebands cleanly back to 0 Hz.',
        recommendedStarterValue: 'Match transmitter fc (default 1000 Hz)',
        increaseEffect: 'Any offset Δf causes the recovered waveform to wobble (beat) at Δf Hz.',
        decreaseEffect: 'Lower than fc also creates beating at |fc − fLO|.',
        level: 'beginner',
      },
      loPhaseDeg: {
        shortExplanation: 'Phase mismatch between receiver LO and transmitter carrier.',
        physicalMeaning: 'Phase error Δφ; output amplitude scales by cos(Δφ). At 90°, output disappears!',
        recommendedStarterValue: '0° (perfect phase synchronization)',
        increaseEffect: 'Reduces recovered DSB-SC voltage by cos(Δφ) down to zero at +90°.',
        decreaseEffect: 'Reduces recovered DSB-SC voltage down to zero at −90° (and flips polarity past ±90°).',
        level: 'beginner',
      },
      lpfCutoffHz: {
        shortExplanation: 'Cutoff of the cleanup filter after mixing.',
        physicalMeaning: 'Removes the double-frequency 2·fc mixing product while keeping the baseband message intact.',
        recommendedStarterValue: '250 Hz (well above 50 Hz message and well below 2000 Hz sum term)',
        increaseEffect: 'Passes higher message frequencies, but if too high, lets 2·fc ripple bleed through.',
        decreaseEffect: 'Better ripple suppression, but too low attenuates the recovered message.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Core synchronous detector inside SSB/DSB-SC transceivers, PLL receivers, and I/Q software-defined radios.',
    commonMistakes: [
      'Setting LO phase error to 90° and thinking the circuit is broken (that is the real quadrature null!).',
      'Leaving LO frequency slightly mismatched from the modulator carrier, causing slow amplitude fading.',
    ],
    technicalNote: 'm_out(t) = LPF{ s(t)·2cos(2πfLOt + φLO) } ≈ m(t)·cos(Δφ) when fLO = fc.',
  },

  'awgn-channel': {
    purpose:
      'Adds realistic random background hiss (thermal noise) to test how well your modulation scheme survives noisy links.',
    inputExplanation: 'Tx In (required, any domain) accepts the clean transmitted signal.',
    outputExplanation: 'Outputs the signal plus calibrated Gaussian noise on Rx Out.',
    parameterExplanations: {
      snrDb: {
        shortExplanation: 'Signal strength compared with noise strength (higher means cleaner).',
        physicalMeaning: 'Signal-to-Noise Ratio in dB: 10·log₁₀(Ps / Pn). Every +3 dB doubles signal power over noise.',
        recommendedStarterValue: '18 dB (clear signal with gentle noise floor visible on FFT)',
        increaseEffect: 'Makes the signal cleaner and lowers the FFT noise floor.',
        decreaseEffect: 'Adds heavier static—below 0 dB the noise is stronger than the signal itself.',
        level: 'beginner',
      },
      noiseBandwidthHz: {
        shortExplanation: 'Bandwidth used when generating band-limited noise.',
        physicalMeaning: 'Cutoff frequency of the optional 4th-order Butterworth noise shaping filter.',
        recommendedStarterValue: '1000 Hz',
        increaseEffect: 'Lets noise fill a wider slice of the spectrum when bandwidth-limiting is on.',
        decreaseEffect: 'Concentrates noise energy into a narrower low-frequency band.',
        level: 'intermediate',
      },
      bandwidthLimited: {
        shortExplanation: 'Switches between full-band white noise and filtered noise.',
        physicalMeaning: 'When enabled, shapes generated Gaussian noise with a 4th-order LPF at Noise Bandwidth and rescales to target SNR.',
        recommendedStarterValue: 'Off (classic broadband AWGN)',
        increaseEffect: 'On: restricts noise strictly inside Noise Bandwidth.',
        decreaseEffect: 'Off: spreads noise evenly across the entire 0 to Nyquist spectrum.',
        level: 'advanced',
      },
      noiseSeed: {
        shortExplanation: 'Starting number for reproducible random noise.',
        physicalMeaning: 'Deterministic PRNG seed so repeated runs produce identical noise trials.',
        recommendedStarterValue: '42',
        increaseEffect: 'Changing the seed generates a fresh independent noise realization with the same SNR.',
        decreaseEffect: 'Keep the same seed when comparing two modulation schemes fairly.',
        level: 'advanced',
      },
    },
    practicalExample:
      'Models thermal noise added by satellite links, wireless receivers, and long copper cables.',
    commonMistakes: [
      'Changing the SNR without comparing FM vs AM side by side using a matched Band-Pass Filter.',
      'Leaving target SNR negative and expecting a clean envelope on the Oscilloscope.',
    ],
    technicalNote: 'Adds zero-mean Gaussian samples with variance Pn = Ps / 10^(SNR_dB/10).',
  },

  'attenuator-channel': {
    purpose:
      'Shrinks signal strength and adds propagation delay to mimic distance over a cable or wireless path.',
    inputExplanation: 'In (required, any domain) accepts the transmitted signal.',
    outputExplanation: 'Outputs the weakened, time-delayed signal on Out.',
    parameterExplanations: {
      attenuationDb: {
        shortExplanation: 'How much signal power is lost across the path.',
        physicalMeaning: 'Path loss L in dB (voltage multiplies by 10^(−L/20)). +20 dB cuts voltage to one tenth.',
        recommendedStarterValue: '10 dB (clearly visible drop without disappearing into noise)',
        increaseEffect: 'Makes the received signal much weaker.',
        decreaseEffect: 'Brings the signal closer to original strength; 0 dB means no loss.',
        level: 'beginner',
      },
      delayMs: {
        shortExplanation: 'Time it takes the signal to travel from transmitter to receiver.',
        physicalMeaning: 'Causal fixed propagation delay in milliseconds (shifts output rightward in time).',
        recommendedStarterValue: '2.0 ms (easy to spot when "Compare in" is active)',
        increaseEffect: 'Delays the waveform further behind the original input.',
        decreaseEffect: 'Moves the output closer to zero delay.',
        level: 'beginner',
      },
    },
    practicalExample:
      'Represents coaxial cable loss, waveguide loss, or free-space path loss (FSPL) in a radio link budget.',
    commonMistakes: [
      'Forgetting that attenuating a signal before an AWGN channel lowers the SNR if noise power is fixed.',
    ],
    technicalNote: 'y(t) = 10^(−L/20) · x(t − τ). Purely linear and distortion-free.',
  },

  oscilloscope: {
    purpose:
      'Measures voltage over time so you can inspect waveforms, envelopes, phase shifts, and clipping directly.',
    inputExplanation:
      'CH1 (required, any domain) is your main probe. CH2 (optional, any domain) lets you overlay a reference waveform to compare input vs output.',
    outputExplanation: 'No output terminal — this is a measurement instrument displayed in the Time Domain tab.',
    parameterExplanations: {
      timebaseMsPerDiv: {
        shortExplanation: 'Sets how many milliseconds fit inside each horizontal grid box.',
        physicalMeaning: 'Horizontal sweep scale (zooms in or out in time).',
        recommendedStarterValue: '5.0 ms/div (shows ~2–3 cycles of a 50 Hz message cleanly)',
        increaseEffect: 'Zooms out to display more cycles at once (great for viewing AM envelopes).',
        decreaseEffect: 'Zooms in to inspect fine high-frequency carrier cycles.',
        level: 'beginner',
      },
      verticalVPerDiv: {
        shortExplanation: 'Sets how many volts each vertical grid box represents.',
        physicalMeaning: 'Vertical voltage scale (controls trace height on screen).',
        recommendedStarterValue: '1.0 V/div',
        increaseEffect: 'Compresses tall signals vertically so peaks fit inside the screen.',
        decreaseEffect: 'Stretches small signals vertically so subtle ripple is easier to see.',
        level: 'beginner',
      },
      triggerMode: {
        shortExplanation: 'Stabilizes repeating waves so they do not drift horizontally.',
        physicalMeaning: 'Selects rising-edge, falling-edge, or free-run triggering.',
        recommendedStarterValue: 'Rising edge',
        increaseEffect: 'Rising/Falling locks the waveform at a consistent crossing point.',
        decreaseEffect: 'Auto free-run keeps plotting even if the wave never crosses the trigger threshold.',
        level: 'intermediate',
      },
    },
    practicalExample:
      'Used on every electronics lab bench to check AM modulation depth, diode clipping, and input-vs-output delay.',
    commonMistakes: [
      'Using a timebase too wide for a high-frequency carrier (looks like a solid colored band).',
      'Forgetting you can wire CH2 to compare the original message right alongside the recovered output.',
    ],
    technicalNote: 'Displays IEEE-754 computed samples without altering the underlying circuit.',
  },

  'spectrum-analyzer': {
    purpose:
      'Breaks a signal apart into its frequency spikes (carrier, sidebands, harmonics, and noise floor) using the FFT.',
    inputExplanation: 'RF In (required, any domain) accepts any baseband or passband signal to analyze.',
    outputExplanation: 'No output terminal — results appear in the Frequency Domain tab below.',
    parameterExplanations: {
      spanHz: {
        shortExplanation: 'How wide a slice of frequencies is plotted horizontally.',
        physicalMeaning: 'Display frequency range from 0 Hz up to Span (clamped to Nyquist fs/2).',
        recommendedStarterValue: '2000 Hz (shows AM/DSB-SC/SSB around 1 kHz clearly)',
        increaseEffect: 'Reveals wider wideband FM sidebands or higher harmonics.',
        decreaseEffect: 'Zooms in on closely spaced sidebands near baseband or carrier.',
        level: 'beginner',
      },
      rbwHz: {
        shortExplanation: 'Controls how sharply nearby frequency spikes can be distinguished.',
        physicalMeaning: 'Resolution bandwidth (Hz). Smaller RBW gives sharper spectral separation.',
        recommendedStarterValue: '20 Hz (cleanly separates 40/50/90 Hz tones around a 1 kHz carrier)',
        increaseEffect: 'Broadens peaks and smooths the noise floor slightly.',
        decreaseEffect: 'Separates closely spaced tones more accurately.',
        level: 'intermediate',
      },
      windowFunction: {
        shortExplanation: 'Weights the time window to cut artificial FFT smear (leakage).',
        physicalMeaning: 'Hann/Hamming suppress spectral sidelobes; Rectangular gives narrowest peak for exact integer cycles.',
        recommendedStarterValue: 'Hann (best everyday balance of clarity and low leakage)',
        increaseEffect: 'Hann/Hamming reduce false skirts around strong carrier spikes.',
        decreaseEffect: 'Rectangular increases leakage if signals are not strictly periodic in the capture buffer.',
        level: 'advanced',
      },
      displayScale: {
        shortExplanation: 'Switches vertical axis between decibels (dBV) and linear volts (V).',
        physicalMeaning: 'Logarithmic (dB) makes weak sidebands and noise floors easy to see alongside strong carriers.',
        recommendedStarterValue: 'Logarithmic (dB)',
        increaseEffect: 'Logarithmic shows wide dynamic range (e.g. −60 dB unwanted sideband rejection).',
        decreaseEffect: 'Linear (V) makes direct voltage ratios (like μ = (V_USB+V_LSB)/V_c) visually intuitive.',
        level: 'beginner',
      },
    },
    practicalExample:
      'Used to verify AM/DSB-SC/SSB sidebands, measure Carson’s rule bandwidth on FM, and inspect AWGN noise floor.',
    commonMistakes: [
      'Trying to spot a −40 dB residual carrier on Linear (V) scale instead of switching to Logarithmic (dB).',
      'Setting Frequency Span narrower than the carrier frequency so the signal sits off-screen to the right.',
    ],
    technicalNote: 'Single-sided windowed FFT spectrum with 99% cumulative AC power occupied-bandwidth readout.',
  },
};
