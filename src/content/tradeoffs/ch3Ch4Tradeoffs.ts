import type { EngineeringComparisonModule } from '../../types/tradeoff';

export const chapters3And4Tradeoffs: EngineeringComparisonModule[] = [
  {
    id: 'cmp-ch3-fm-vs-pm',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-1', 'ch3-topic-fm', 'ch3-topic-pm'],
    title: 'FM vs. PM (Frequency Modulation vs. Phase Modulation)',
    subtitle:
      'Comparing frequency swing as pitch fm changes, spectral scaling, and digital phase compatibility',
    introduction: {
      overview:
        'Frequency Modulation (FM) and Phase Modulation (PM) both keep carrier height steady and encode messages in the carrier angle. Yet their frequency swing and spectral scaling act differently as message pitch fm changes.',
      problemSolved:
        'Deciding whether to tie the message directly to carrier phase angle (PM) or to carrier frequency (FM).',
      whyEngineersChoose:
        'FM keeps peak frequency swing Δf constant for all audio pitches, while PM keeps phase swing Δθ constant and connects naturally to digital phase modulation.',
    },
    methods: [
      {
        id: 'fm',
        name: 'Frequency Modulation (FM)',
        shortLabel: 'FM (Angle)',
        color: '#06b6d4',
        summary: 'Instantaneous frequency follows m(t); phase integrates m(t) so β = Δf / fm.',
        equationLatex: 's_{\\text{FM}}(t)=A_c\\cos\\!\\left(2\\pi f_c t + 2\\pi k_f\\!\\int m(\\tau)d\\tau\\right), \\quad \\Delta f = k_f A_m',
        advantages: [
          'Peak frequency swing Δf depends only on message height Am, never on tone pitch fm.',
          'Maintains constant envelope Ac while tracking message amplitude directly in instantaneous frequency.',
          'Does not care about static phase offsets because the detector measures frequency change dθ/dt.',
        ],
        disadvantages: [
          'Cannot hold a pure DC step forever without phase winding continuously.',
          'Requires wider frequency deviation for large modulation indices.',
        ],
        limitations: [
          'Instantaneous frequency shifts dynamically with the integrated message phase.',
        ],
        bestUseCondition:
          'Pick FM for analog voice/music broadcasting and high-deviation constant-envelope RF links.',
        gains: ['Fixed Δf independent of message frequency fm', 'No static carrier phase ambiguity'],
        sacrifices: ['Phase integrates continuously on DC steps', 'Wider spectrum at large Δf'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
        },
      },
      {
        id: 'pm',
        name: 'Phase Modulation (PM)',
        shortLabel: 'PM (Phase)',
        color: '#a78bfa',
        summary: 'Instantaneous phase follows m(t) directly: θ(t) = 2πfc t + kp·m(t).',
        equationLatex: 's_{\\text{PM}}(t)=A_c\\cos\\big(2\\pi f_c t + k_p m(t)\\big), \\quad \\Delta f_{\\text{PM}} = k_p A_m f_m',
        advantages: [
          'Peak phase swing Δθ = kp Am stays fixed for every pitch and DC value.',
          'Keeps output noise flat across frequency instead of rising as f².',
          'Leads straight into digital Phase Shift Keying (PSK) and Quadrature Amplitude Modulation (QAM).',
        ],
        disadvantages: [
          'Peak frequency swing Δf = kp Am fm grows linearly with fm, so sharp high-frequency jumps widen bandwidth.',
          'Needs a phase reference or phase-unwrapping circuit if Δθ exceeds ±π.',
        ],
        limitations: [
          'Sensitive to static phase drift and 2π cycle slips on rapid jumps.',
        ],
        bestUseCondition:
          'Pick PM for spacecraft telemetry, digital PSK steps, and systems needing flat output noise.',
        gains: ['Direct phase control', 'Flat output noise floor', 'Direct path to digital PSK'],
        sacrifices: ['Bandwidth expands with pitch fm', 'Needs phase reference or unwrapping'],
        simulationPreset: {
          modulation: 'pm',
          demodulation: 'phase-pm',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Peak Frequency Swing Δf',
        unitOrBasis: 'Hz (Sine Tone Am, fm)',
        values: {
          fm: 'kf · Am (stays fixed as fm changes)',
          pm: 'kp · Am · fm (grows linearly with fm)',
        },
        engineeringInsight: 'Doubling pitch fm keeps FM Δf steady (halving β), whereas PM doubles Δf.',
      },
      {
        parameter: 'Carson Bandwidth & Envelope',
        unitOrBasis: 'BT = 2(Δf + fm)',
        values: {
          fm: 'Constant Ac · BT = 2(kf Am + fm)',
          pm: 'Constant Ac · BT = 2(kp Am fm + fm)',
        },
        engineeringInsight: 'PM bandwidth expands faster with higher pitch fm because Δf_PM scales directly with fm.',
      },
      {
        parameter: 'Message Derivative Coupling',
        unitOrBasis: 'Modulation Behavior',
        isQualitative: true,
        values: {
          fm: 'Phase integrates m(t); frequency tracks m(t)',
          pm: 'Phase tracks m(t); frequency tracks dm/dt',
        },
        engineeringInsight: 'Differentiating m(t) before an FM modulator produces exact Phase Modulation (PM).',
      },
    ],
    assumptions: [
      'Synchronized comparison runs FM (quadrature frequency detector) and PM (unwrapped phase detector) on identical input waves.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'fm-vs-pm',
      description:
        'Change Message Frequency (fm), FM Index β, and PM Phase Deviation (Δθ) below to confirm constant carrier height Ac and compare bandwidth and instantaneous modulation.',
      controls: ['messageFreqHz', 'fmBeta', 'pmDeviationRad', 'snrDb'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        fmBeta: 2.5,
        pmDeviationRad: 2.0,
        awgnEnabled: true,
        snrDb: 18,
      },
    },
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch3-nbfm-vs-wbfm',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-3'],
    title: 'Narrowband FM (NBFM) vs. Wideband FM (WBFM)',
    subtitle:
      'Comparing tight channel packing (2fm vs. Carson BT), Armstrong transmitter hardware, and Bessel sideband expansion',
    introduction: {
      overview:
        'A single number—modulation index β = Δf / fm—splits FM into two modes: compact Narrowband FM (NBFM, β << 1) and wideband FM (WBFM, β > 1).',
      problemSolved:
        'Trading narrow channel packing (2fm) against wideband angle deviation and Bessel spectral expansion.',
      whyEngineersChoose:
        'NBFM packs many voice channels into tight two-way radio bands, while WBFM uses larger deviation Δf to spread energy across multiple Bessel sidebands.',
    },
    methods: [
      {
        id: 'nbfm',
        name: 'Narrowband FM (β = 0.35)',
        shortLabel: 'NBFM (β=0.35)',
        color: '#34d399',
        summary: 'Compact angle wave occupying roughly 2fm width with one main sideband pair.',
        equationLatex: 's_{\\text{NBFM}}(t) \\approx A_c\\cos(\\omega_c t) - A_c\\phi(t)\\sin(\\omega_c t), \\quad B_T \\approx 2f_m',
        advantages: [
          'Fits inside narrow 12.5–25 kHz VHF/UHF dispatch channels just like AM.',
          'Simple crystal modulation; still works with amplitude limiters to clip envelope spikes.',
        ],
        disadvantages: [
          'Small frequency deviation Δf restricts spectral spreading to a single main sideband pair.',
        ],
        limitations: [
          'Small phase swing |φ(t)| ≪ 1 rad keeps deviation compact.',
        ],
        bestUseCondition:
          'Pick NBFM for crowded two-way push-to-talk radios (police, aviation, marine) where channel width is tightly rationed.',
        gains: ['Minimal bandwidth (≈ 2fm)', 'Constant-envelope transmission'],
        sacrifices: ['Small frequency deviation Δf'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
          useFixedNbfmBeta: 0.35,
        },
      },
      {
        id: 'wbfm',
        name: 'Wideband FM (Adjustable β ≥ 2.0)',
        shortLabel: 'WBFM (Wide β)',
        color: '#06b6d4',
        summary: 'Uses wider Carson bandwidth BT = 2(β + 1)fm across many Bessel sideband pairs.',
        equationLatex: 'B_T = 2(\\beta + 1)f_m, \\qquad \\beta = \\frac{\\Delta f}{f_m} > 1',
        advantages: [
          'Supports large frequency deviation Δf and high-fidelity wideband modulation.',
          'Many Bessel sidebands spread signal energy smoothly while keeping height constant.',
        ],
        disadvantages: [
          'Takes wide radio channels (180–200 kHz per commercial FM broadcast station).',
          'Needs crystal-locked Armstrong multipliers or PLL synthesizers to prevent carrier drift.',
        ],
        limitations: [
          'Requires substantially wider RF channel spacing than NBFM or AM.',
        ],
        bestUseCondition:
          'Pick WBFM when generous RF channel bandwidth is available for high-deviation broadcast transmission.',
        gains: ['Constant envelope Ac', 'High modulation index β > 1'],
        sacrifices: ['Wide Carson channel width', 'More complex multiplier/PLL Tx'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Carson Bandwidth BT',
        unitOrBasis: 'Hz',
        values: {
          nbfm: '≈ 2 fm (2.7 fm at β = 0.35)',
          wbfm: '2 (β + 1) fm (9 fm at β = 3.5)',
        },
        engineeringInsight: 'WBFM uses 3×–10× wider channels to support large Δf swings.',
      },
      {
        parameter: 'Dominant Bessel Sidebands',
        unitOrBasis: 'Significant Jn(β) Pairs',
        values: {
          nbfm: 'Carrier J₀ and ±J₁ pair only',
          wbfm: 'Multiple Jn(β) pairs across 2(β + 1)fm',
        },
        engineeringInsight: 'As β grows past 1, carrier amplitude J₀(β) drops and power spreads into outer Bessel sidebands.',
      },
      {
        parameter: 'Transmitter Circuit',
        unitOrBasis: 'Hardware Type',
        isQualitative: true,
        values: {
          nbfm: 'Direct crystal phase or reactance modulator',
          wbfm: 'Armstrong NBFM + ×N multipliers or PLL Voltage-Controlled Oscillator (VCO)',
        },
        engineeringInsight: 'WBFM relies on multipliers or frequency synthesizers to stay on channel.',
      },
    ],
    assumptions: [
      'Synchronized tool holds NBFM fixed at β = 0.35 while you adjust WBFM β from 1.5 to 5.5 under identical inputs.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'nbfm-vs-wbfm',
      description:
        'Adjust WBFM Index (β) and Message Frequency below to watch Carson Bandwidth and Bessel sidebands widen past fixed NBFM (β = 0.35).',
      controls: ['fmBeta', 'snrDb', 'messageFreqHz'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        fmBeta: 3.5,
        awgnEnabled: true,
        snrDb: 18,
      },
    },
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch3-disc-vs-pll',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-4'],
    title: 'Frequency Discriminator vs. PLL Demodulation',
    subtitle:
      'Comparing low-SNR threshold extension, coil-free chip integration, lock time, and linearity',
    introduction: {
      overview:
        'FM receivers turn changing frequency back into audio either open-loop (a limiter plus discriminator) or closed-loop (a Phase-Locked Loop, PLL, tracking incoming carrier phase).',
      problemSolved:
        'Recovering weak noisy FM signals cleanly without bulky analog coils or premature threshold click collapse.',
      whyEngineersChoose:
        'PLLs push the FM threshold 3–5 dB lower than standard discriminators and eliminate bulky inductors, though they need loop-locking design.',
    },
    methods: [
      {
        id: 'discriminator',
        name: 'Limiter + Frequency Discriminator',
        shortLabel: 'Discriminator',
        color: '#f59e0b',
        summary: 'Open-loop hard limiter followed by differentiation (or digital arctan step) and envelope detection.',
        equationLatex: '\\hat{m}[n] \\propto \\arg\\!\\big(z[n] z^*[n-1]\\big)',
        advantages: [
          'Works instantly on short bursts with zero lock-in wait time.',
          'Wide capture range limited only by the IF filter; simple in Digital Signal Processing (DSP).',
        ],
        disadvantages: [
          'Classic analog slope circuits need bulky tuned coils that drift with temperature.',
          'Suffers sharp FM click-noise breakdown once Pre-Detection SNR dips below ~10–12 dB.',
        ],
        limitations: [
          'Cannot dynamically narrow its noise bandwidth below IF width BT.',
        ],
        bestUseCondition:
          'Pick a Limiter-Discriminator for fast packet bursts, strong-signal FM broadcast, and clean digital SDR math.',
        gains: ['Zero lock wait time', 'Wide capture range', 'Simple open-loop DSP'],
        sacrifices: ['Higher ~10–12 dB threshold', 'Tuned analog coils'],
      },
      {
        id: 'pll',
        name: 'Phase-Locked Loop (PLL) FM Demodulator',
        shortLabel: 'PLL Receiver',
        color: '#22d3ee',
        summary: 'Feedback loop (phase detector + filter + VCO) forcing internal clock phase to track incoming FM.',
        equationLatex: 'v_{\\text{ctrl}}(t) = \\frac{2\\pi k_f}{k_v}\\,m(t) \\quad \\text{(in lock)}',
        advantages: [
          'Lowers the FM threshold by 3–5 dB (down to ~7–8 dB) by narrowing loop noise bandwidth.',
          'Needs zero coils or transformers—fits completely inside a tiny silicon chip.',
          'Very linear output because it tracks VCO frequency control directly.',
        ],
        disadvantages: [
          'Takes brief time to acquire lock and needs careful feedback damping.',
          'Can lose lock if frequency jumps suddenly faster than the loop can follow.',
        ],
        limitations: [
          'Hold-in and pull-in ranges cap how much Doppler drift it can track.',
        ],
        bestUseCondition:
          'Pick a PLL receiver for weak-signal satellites near threshold and compact integrated radio chips.',
        gains: ['3–5 dB threshold improvement', 'No bulky inductors', 'Clean linearity'],
        sacrifices: ['Brief lock-acquisition delay', 'Loop stability design'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'FM Threshold Pre-Detection SNR',
        unitOrBasis: 'dB (Approx.)',
        values: {
          discriminator: '~10 – 12 dB',
          pll: '~7 – 9 dB (3–5 dB lower threshold)',
        },
        engineeringInsight: 'Feedback tracking delays 2π click jumps down to weaker signal levels.',
      },
      {
        parameter: 'Startup Lock Delay',
        unitOrBasis: 'Packet Readiness',
        isQualitative: true,
        values: {
          discriminator: 'Instant (open-loop)',
          pll: 'Needs a few cycles to lock',
        },
        engineeringInsight: 'Very short burst packets often favor open-loop digital quadrature detection.',
      },
      {
        parameter: 'Chip Integration & Coils',
        unitOrBasis: 'Manufacturing Cost',
        isQualitative: true,
        values: {
          discriminator: 'Tuned coils (analog) or arctan math (DSP)',
          pll: '100% chip-friendly with zero inductors',
        },
        engineeringInsight: 'PLLs replaced hand-tuned analog coils in modern radio receivers.',
      },
    ],
    assumptions: [
      'Analytical comparison of open-loop discriminators vs. closed-loop PLLs; test the ~10 dB quadrature FM threshold live in Topic 3.4 or Chapter 4.',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Open-loop discriminators and closed-loop PLLs differ mainly in dynamic feedback noise bandwidth rather than steady waveform shape. Test the ~10 dB quadrature FM threshold live in Topic 3.4 or the Chapter 4 AWGN lab.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch4-pre-vs-post-snr',
    chapterId: 'dc-ch4',
    topicIds: ['ch4-topic-2'],
    title: 'Pre-Detection SNR vs. Post-Detection SNR',
    subtitle:
      'Why wider RF filters show lower pre-detection SNR yet detectors can still produce cleaner output SNR',
    introduction: {
      overview:
        'It is easy to assume higher Pre-Detection SNR always means clearer final audio. In truth, Pre-Detection SNR measures clarity inside RF channel width BT, while Post-Detection SNR reflects noise rejection inside baseband width W.',
      problemSolved:
        'Avoiding link-budget mistakes when comparing narrow AM/SSB channels against wide FM channels.',
      whyEngineersChoose:
        'Wider RF filters admit more input noise (lowering SNR_pre), yet coherent quadrature cancellation or FM processing can recover +3 dB to +20 dB cleaner output audio.',
    },
    methods: [
      {
        id: 'dsb-snr',
        name: 'DSB-SC (Pre-Detection γ/2 → Post-Detection γ)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: '2W RF filter lets in twice SSB’s noise, yet coherent mixing cancels nQ to gain +3 dB.',
        equationLatex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2} \\xrightarrow{\\text{Coherent Mix}} \\text{SNR}_O = \\gamma',
        advantages: [
          'Coherent detection completely removes orthogonal sine noise nQ(t).',
          'Works smoothly and linearly down to very low SNR with no threshold knee.',
        ],
        disadvantages: [
          'Pre-detection RF SNR is 3 dB lower than SSB at equal received power SR.',
        ],
        limitations: [
          'Gain shrinks if receiver LO phase error Δφ drifts away from 0°.',
        ],
        bestUseCondition:
          'Use coherent detection when signals are weak and noncoherent envelope detectors would break down.',
        gains: ['+3 dB jump from pre- to post-detection', 'No threshold cliff'],
        sacrifices: ['Needs synchronized LO'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
      {
        id: 'fm-snr',
        name: 'Wideband FM (Low Pre-Detection → High Post-Detection)',
        shortLabel: 'Wideband FM',
        color: '#06b6d4',
        summary: 'Wide Carson filter lowers SNR_pre, yet f² noise shaping boosts SNR_O far higher above threshold.',
        equationLatex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2(\\beta+1)}, \\qquad \\text{SNR}_O = \\frac{3}{2}\\beta^2\\gamma \\;(\\text{above threshold})',
        advantages: [
          'Gives huge output SNR gain (>15 dB above pre-detection) whenever SNR_pre clears threshold.',
        ],
        disadvantages: [
          'Wider Carson filter drops SNR_pre closer to the ~10 dB click-noise cliff.',
        ],
        limitations: [
          'Collapses sharply below ~10 dB pre-detection SNR.',
        ],
        bestUseCondition:
          'Use Wideband FM when signal power keeps SNR_pre safely above ~12 dB.',
        gains: ['Massive output SNR boost above threshold'],
        sacrifices: ['Breaks down if BT is widened below threshold'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
          fmBeta: 3.5,
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Pre-Detection Filter Width BT',
        unitOrBasis: 'Multiples of W',
        values: {
          'dsb-snr': '2 W',
          'fm-snr': '2 (β + 1) W',
        },
        engineeringInsight: 'Input thermal noise N = N0 BT grows directly with BT.',
      },
      {
        parameter: 'Detector SNR Gain',
        unitOrBasis: 'Output vs. Input',
        values: {
          'dsb-snr': '+3 dB (drops orthogonal sine noise)',
          'fm-snr': 'Big gain above threshold; collapses below ~10 dB',
        },
        engineeringInsight: 'Compare Pre-Detection SNR and Post-Detection SNR columns below as SNR changes.',
      },
      {
        parameter: 'Low-SNR Cliff',
        unitOrBasis: 'Behavior',
        isQualitative: true,
        values: {
          'dsb-snr': 'None (smooth and linear down to 0 dB)',
          'fm-snr': 'Sharp drop below ~10 dB pre-detection SNR',
        },
        engineeringInsight: 'Coherent AM/DSB-SC fades gently; FM delivers top clarity until hitting threshold.',
      },
    ],
    assumptions: [
      'Synchronized AWGN channel injects calibrated white noise at equal channel SNR across methods.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'awgn-schemes',
      description:
        'Compare Pre-Detection SNR, Post-Detection SNR, and Output SNR for DSB-SC and Wideband FM as Channel SNR sweeps across the FM threshold.',
      controls: ['snrDb', 'fmBeta'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        fmBeta: 3.5,
        awgnEnabled: true,
        snrDb: 12,
      },
      showSnrSweep: true,
    },
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch4-schemes-awgn',
    chapterId: 'dc-ch4',
    topicIds: ['ch4-topic-2'],
    title: 'Modulation Schemes Under Equivalent AWGN Conditions',
    subtitle:
      'Master comparison of Conventional AM, DSB-SC, SSB, and Wideband FM for power, bandwidth, and noise resistance',
    introduction: {
      overview:
        'No single modulation method wins in every situation. Every link trades three key budgets: transmitter power, radio channel width, and receiver hardware cost under Additive White Gaussian Noise (AWGN).',
      problemSolved:
        'Picking the best analog modulation method for specific power, spectrum, noise, and budget limits.',
      whyEngineersChoose:
        'Conventional AM keeps receivers cheapest; SSB saves both bandwidth and power; DSB-SC keeps hardware simple with 100% power efficiency; WBFM maximizes audio clarity when bandwidth is plentiful.',
    },
    methods: [
      {
        id: 'am',
        name: 'Conventional AM (Envelope)',
        shortLabel: 'AM (μ=0.8)',
        color: '#f59e0b',
        summary: 'Simplest receiver; lowest power efficiency (FoM ≤ 1/3).',
        equationLatex: '\\text{FoM}_{\\text{AM}} = \\frac{\\mu^2}{2+\\mu^2} \\le \\frac{1}{3}, \\quad B_T = 2W',
        advantages: [
          'Cheapest diode receiver (no LO sync) and moderate 2W width.',
        ],
        disadvantages: [
          'Loses ≥ 4.77 dB SNR compared to SSB/DSB-SC due to carrier power waste.',
        ],
        limitations: [
          'Weakest performance on noisy low-power links.',
        ],
        bestUseCondition: 'Pick when low receiver cost matters most and transmitter power is abundant.',
        gains: ['Cheapest receiver hardware'],
        sacrifices: ['Power efficiency', 'Noise SNR margin'],
        simulationPreset: {
          modulation: 'am',
          demodulation: 'envelope',
          amModulationIndex: 0.8,
        },
      },
      {
        id: 'dsb-sc',
        name: 'DSB-SC (Coherent)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: '100% power efficiency, FoM = 1.0, bandwidth 2W, supports 0 Hz DC.',
        equationLatex: '\\text{FoM}_{\\text{DSB-SC}} = 1, \\quad B_T = 2W',
        advantages: [
          '100% Tx power efficiency and clean 0 Hz response with a simple mixer transmitter.',
        ],
        disadvantages: [
          'Uses twice SSB’s width (2W) and needs Costas/coherent carrier sync.',
        ],
        limitations: ['No wideband noise processing gain above FoM = 1.'],
        bestUseCondition: 'Pick when 0 Hz signals matter and 2W spectrum is available.',
        gains: ['100% power efficiency', 'Simple transmitter', 'No threshold cliff'],
        sacrifices: ['2W bandwidth', 'Coherent receiver sync'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
      {
        id: 'ssb-usb',
        name: 'SSB-USB (Coherent)',
        shortLabel: 'SSB-USB',
        color: '#a78bfa',
        summary: 'Smallest width W, 100% power efficiency, FoM = 1.0, no threshold cliff.',
        equationLatex: '\\text{FoM}_{\\text{SSB}} = 1, \\quad B_T = W',
        advantages: [
          'Combines minimum bandwidth (W) and 100% power efficiency (FoM = 1).',
          'Fades smoothly down to very low SNR with no FM threshold cliff.',
        ],
        disadvantages: [
          'Needs careful Hilbert or crystal sideband filtering; weak near 0 Hz.',
        ],
        limitations: ['Voice pitch shifts if LO frequency drifts by Δf.'],
        bestUseCondition:
          'Pick SSB when BOTH bandwidth AND battery power are tightly limited on noisy voice links.',
        gains: ['Half the bandwidth (W)', '100% power efficiency', 'No threshold cliff'],
        sacrifices: ['Harder sideband filter & coherent Rx', 'Weak near 0 Hz'],
        simulationPreset: {
          modulation: 'ssb-usb',
          demodulation: 'coherent',
        },
      },
      {
        id: 'wbfm',
        name: 'Wideband FM (Quadrature)',
        shortLabel: 'WBFM',
        color: '#06b6d4',
        summary: 'Constant height, large FoM = 1.5β² above threshold, widest band 2(β+1)W.',
        equationLatex: '\\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2, \\quad B_T = 2(\\beta+1)W',
        advantages: [
          'Top SNR immunity above ~10–12 dB threshold; constant height lets Class-C amplifiers run efficiently.',
        ],
        disadvantages: [
          'Uses widest spectrum; drops abruptly below ~10 dB threshold.',
        ],
        limitations: ['Cannot fit inside narrow W or 2W channels.'],
        bestUseCondition:
          'Pick WBFM when wide channels are available and clear sound is needed above threshold.',
        gains: ['Highest output SNR above threshold', 'Constant-height amplifier efficiency'],
        sacrifices: ['Wide Carson bandwidth', 'Sharp threshold knee (~10 dB)'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
          fmBeta: 3.5,
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Occupied Bandwidth BT',
        unitOrBasis: 'Baseband W',
        values: {
          am: '2 W',
          'dsb-sc': '2 W',
          'ssb-usb': 'W (Smallest)',
          wbfm: '2 (β + 1) W (Widest)',
        },
        engineeringInsight: 'SSB uses the least spectrum; WBFM trades spectrum for cleaner audio.',
      },
      {
        parameter: 'Power Efficiency η / Amplifier Fit',
        unitOrBasis: 'Transmitter Efficiency',
        values: {
          am: '≤ 33.3% (Varying height)',
          'dsb-sc': '100% (Varying height)',
          'ssb-usb': '100% (Varying height)',
          wbfm: '100% + Constant Height (Class-C friendly)',
        },
        engineeringInsight: 'WBFM lets saturating high-efficiency amplifiers run without distortion.',
      },
      {
        parameter: 'AWGN Figure of Merit (High SNR)',
        unitOrBasis: 'SNR_O / γ',
        values: {
          am: 'μ²/(2 + μ²) ≤ 0.33',
          'dsb-sc': '1.0',
          'ssb-usb': '1.0',
          wbfm: '1.5 β² (18.4 at β=3.5)',
        },
        engineeringInsight: 'Watch the SNR sweep curve below to see WBFM beat every scheme above 10 dB while dropping sharply at 2–6 dB.',
      },
      {
        parameter: 'Low-SNR Threshold Behavior',
        unitOrBasis: 'Reliability',
        isQualitative: true,
        values: {
          am: 'Envelope threshold (~8–10 dB)',
          'dsb-sc': 'Smooth linear (No threshold)',
          'ssb-usb': 'Smooth linear (No threshold)',
          wbfm: 'Sharp FM click threshold (~10–12 dB)',
        },
        engineeringInsight: 'Below threshold, coherent DSB-SC and SSB keep working longer than WBFM.',
      },
    ],
    assumptions: [
      'Synchronized comparison uses identical 40 Hz sine message, 1 V peak, fc = 640 Hz, and identical AWGN noise seed.',
      'Closed-form FoM equations assume a pure sine-tone message and pre-detection SNR safely above threshold.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'awgn-schemes',
      description:
        'Toggle AM, DSB-SC, SSB-USB, and WBFM below and adjust Channel SNR (dB) to compare Output SNR, Carson Bandwidth, and the 2–26 dB sweep chart.',
      controls: ['snrDb', 'fmBeta', 'amModulationIndex'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        amModulationIndex: 0.8,
        fmBeta: 3.5,
        awgnEnabled: true,
        snrDb: 18,
      },
      showSnrSweep: true,
    },
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
];
