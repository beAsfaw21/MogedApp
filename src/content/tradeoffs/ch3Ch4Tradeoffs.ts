import type { EngineeringComparisonModule } from '../../types/tradeoff';

export const chapters3And4Tradeoffs: EngineeringComparisonModule[] = [
  {
    id: 'cmp-ch3-fm-vs-pm',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-1', 'ch3-topic-fm', 'ch3-topic-pm'],
    title: 'FM vs. PM (Frequency Modulation vs. Phase Modulation)',
    subtitle:
      'Comparing frequency swing as pitch fm changes, noise resistance, and digital phase compatibility',
    introduction: {
      overview:
        'Frequency Modulation (FM) and Phase Modulation (PM) both keep carrier height steady and encode messages in the carrier angle. Yet their frequency swing and noise behavior act differently as message pitch fm changes.',
      problemSolved:
        'Deciding whether to tie the message directly to carrier phase angle (PM) or to carrier frequency (FM).',
      whyEngineersChoose:
        'FM keeps peak frequency swing Δf constant for all audio pitches and suppresses low-frequency noise better, while PM keeps phase swing Δθ constant and connects naturally to digital data.',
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
          'Gives 3× better single-tone Figure of Merit than PM (1.5β² vs. 0.5Δθ²) when Δθ = β.',
          'Does not care about static phase offsets because the detector measures frequency change dθ/dt.',
        ],
        disadvantages: [
          'Cannot hold a pure DC step forever without phase winding continuously.',
          'Output noise rises quadratically (∝ f²) toward higher audio pitches.',
        ],
        limitations: [
          'Below ~10 dB pre-detection Signal-to-Noise Ratio (SNR), 2π phase clicks spike the output.',
        ],
        bestUseCondition:
          'Pick FM for analog voice/music broadcasting and high-fidelity links with pre-emphasis and de-emphasis.',
        gains: ['3× higher single-tone SNR gain than PM', 'No static carrier phase ambiguity'],
        sacrifices: ['Rising f² high-pitch hiss', 'Poor pure-DC step retention'],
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
        parameter: 'Single-Tone Output SNR FoM',
        unitOrBasis: 'SNR_O / γ (Equal β = Δθ)',
        values: {
          fm: '(3/2) β²',
          pm: '(1/2) (Δθ)²',
        },
        engineeringInsight: 'For the same peak phase angle β = Δθ, FM gives +4.77 dB higher single-tone SNR.',
      },
      {
        parameter: 'Output Noise Shape',
        unitOrBasis: 'Baseband [0, W]',
        isQualitative: true,
        values: {
          fm: 'Parabolic rise (∝ f²)',
          pm: 'Flat white noise (∝ f⁰)',
        },
        engineeringInsight: 'Commercial FM uses pre-emphasis/de-emphasis filters specifically to cut FM’s f² treble hiss.',
      },
    ],
    assumptions: [
      'Synchronized comparison runs FM (quadrature frequency detector) and PM (unwrapped phase detector) on identical input waves.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'fm-vs-pm',
      description:
        'Change Message Frequency (fm), FM Index β, and PM Phase Deviation (Δθ) below to confirm constant carrier height Ac and compare bandwidth and SINAD.',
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
    decisionScenarios: [
      {
        id: 'scen-ch3-1',
        title: 'Choosing Constant-Height Modulation for a Wireless Microphone',
        scenarioPrompt:
          'You are building an analog wireless microphone sending 50 Hz – 15 kHz audio through a high-efficiency Class-C power amplifier at 20 dB SNR. Should you choose FM or PM?',
        constraints: [
          'Class-C amplifier requires a strictly constant wave height.',
          'Audio includes sharp high-pitched sounds up to 15 kHz.',
          'The receiver has no absolute carrier phase clock.',
        ],
        options: [
          {
            methodId: 'fm',
            label: 'Frequency Modulation (FM)',
            quickSummary: 'Caps frequency swing Δf by audio height; needs no absolute phase lock.',
          },
          {
            methodId: 'pm',
            label: 'Phase Modulation (PM)',
            quickSummary: 'Shifts carrier phase directly with microphone voltage.',
          },
        ],
        recommendedMethodId: 'fm',
        optionFeedback: {
          fm: 'Correct choice: FM keeps frequency swing bounded regardless of high audio pitches and needs no absolute phase reference.',
          pm: 'In PM, 15 kHz treble creates 300× wider frequency swing than 50 Hz bass at equal loudness, risking neighbor-channel interference.',
        },
        detailedAnalysis:
          'Both FM and PM keep wave height constant for a Class-C amplifier, but FM caps channel width cleanly and beats PM by 3× (4.77 dB) in single-tone SNR.',
        whenAnotherWins:
          'Pick PM for digital phase symbols (BPSK/QPSK) or spacecraft commands where flat noise and exact phase states are needed.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch3-nbfm-vs-wbfm',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-2', 'ch3-topic-3'],
    title: 'Narrowband FM (NBFM) vs. Wideband FM (WBFM)',
    subtitle:
      'Comparing tight channel packing (2fm vs. Carson BT), Armstrong transmitter hardware, and noise suppression',
    introduction: {
      overview:
        'A single number—modulation index β = Δf / fm—splits FM into two modes: compact Narrowband FM (NBFM, β << 1) and noise-resistant Wideband FM (WBFM, β > 1).',
      problemSolved:
        'Trading radio channel width for stronger output Signal-to-Noise Ratio (SNR) without raising transmitter power.',
      whyEngineersChoose:
        'NBFM packs many voice channels into tight two-way radio bands, while WBFM uses more bandwidth to greatly improve signal quality when noise is present.',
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
          'Simple crystal modulation; still works with amplitude limiters to reject ignition spikes.',
        ],
        disadvantages: [
          'Gives little SNR improvement over AM/DSB-SC because β < 1 keeps Figure of Merit < 1.',
        ],
        limitations: [
          'Small frequency swings keep demodulator signal scale modest compared to noise.',
        ],
        bestUseCondition:
          'Pick NBFM for crowded two-way push-to-talk radios (police, aviation, marine) where channel width is tightly rationed.',
        gains: ['Minimal bandwidth (≈ 2fm)', 'Amplitude-limiter noise clipping'],
        sacrifices: ['No wideband SNR processing gain'],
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
        summary: 'Uses wider Carson bandwidth BT = 2(β + 1)fm to gain huge quadratic SNR improvement.',
        equationLatex: 'B_T = 2(\\beta + 1)f_m, \\qquad \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
        advantages: [
          'Huge post-detection SNR gain (1.5β²)—for instance, β = 4 gives +13.8 dB over DSB-SC.',
          'Many Bessel sidebands spread signal energy smoothly while keeping height constant.',
        ],
        disadvantages: [
          'Takes wide radio channels (180–200 kHz per commercial FM broadcast station).',
          'Needs crystal-locked Armstrong multipliers or PLL synthesizers to prevent carrier drift.',
        ],
        limitations: [
          'Making β too wide lowers Pre-Detection SNR toward the ~10 dB FM threshold.',
        ],
        bestUseCondition:
          'Pick WBFM when audio quality is critical and generous bandwidth is available above ~12 dB SNR.',
        gains: ['Large SNR gain (∝ β²)', 'High resistance to interference'],
        sacrifices: ['Wide Carson channel width', 'Hits threshold sooner if BT grows too huge'],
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
        engineeringInsight: 'WBFM uses 3×–10× wider channels in exchange for cleaner sound.',
      },
      {
        parameter: 'Theoretical Output SNR FoM',
        unitOrBasis: 'Single-Tone 1.5 β²',
        values: {
          nbfm: '< 0.2 (β = 0.35, no wideband gain)',
          wbfm: '18.4 (at β = 3.5, +12.6 dB gain)',
        },
        engineeringInsight: 'Output SINAD rises sharply once β > 1.5 (when above threshold).',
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
      'Synchronized tool holds NBFM fixed at β = 0.35 while you adjust WBFM β from 1.5 to 5.5 under the same noise.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'nbfm-vs-wbfm',
      description:
        'Adjust WBFM Index (β) and Channel SNR below to watch Carson Bandwidth widen while Output SINAD climbs far past fixed NBFM (β = 0.35).',
      controls: ['fmBeta', 'snrDb', 'messageFreqHz'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        fmBeta: 3.5,
        awgnEnabled: true,
        snrDb: 18,
      },
    },
    decisionScenarios: [
      {
        id: 'scen-ch3-2',
        title: 'Emergency Vehicle Dispatch vs. Music Radio Broadcast',
        scenarioPrompt:
          'A city emergency radio team has only a 25 kHz VHF channel at 154 MHz for 3 kHz push-to-talk speech across vehicles. Should they use WBFM (β = 5) or narrow-deviation NBFM (Δf ≤ 5 kHz)?',
        constraints: [
          'Strict 25 kHz channel license (neighboring stations sit ±25 kHz away).',
          'Top speech pitch is fm = 3 kHz.',
          'Clear voice speech (not stereo concert music) is the goal.',
        ],
        options: [
          {
            methodId: 'nbfm',
            label: 'Narrowband / Low-Deviation FM (Δf ≤ 5 kHz, Carson BW ≤ 16 kHz)',
            quickSummary: 'Fits cleanly inside the 25 kHz channel with safe guard space.',
          },
          {
            methodId: 'wbfm',
            label: 'Wideband FM (β = 5, Δf = 15 kHz, Carson BW = 36 kHz)',
            quickSummary: 'Maximizes hi-fi audio SNR without checking channel width.',
          },
        ],
        recommendedMethodId: 'nbfm',
        optionFeedback: {
          nbfm: 'Correct choice: keeping Δf ≤ 5 kHz fits Carson bandwidth inside the 25 kHz limit without spilling into neighbor channels, while keeping FM noise clipping.',
          wbfm: 'At β = 5 and fm = 3 kHz, Carson width reaches 36 kHz—splashing into neighboring emergency channels illegally.',
        },
        detailedAnalysis:
          'Channel licenses cap β via BT = 2(Δf + fm) ≤ B_channel. Narrowband FM honors tight 25 kHz spacing, while WBFM fits wide 200 kHz music broadcast bands.',
        whenAnotherWins:
          'In 88–108 MHz music radio spaced every 200 kHz, WBFM (Δf = 75 kHz, β = 5) dominates with crisp dynamic audio.',
      },
    ],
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
    decisionScenarios: [
      {
        id: 'scen-ch3-3',
        title: 'Weak-Signal CubeSat Telemetry vs. Fast Burst Packets',
        scenarioPrompt:
          'A tiny university CubeSat transmits a steady FM telemetry stream arriving on Earth at only 8.5 dB Pre-Detection SNR. Which demodulator avoids click-noise collapse?',
        constraints: [
          'Steady continuous signal (no microsecond burst constraint).',
          'Pre-Detection SNR is 8.5 dB—below the 11 dB open-loop threshold.',
          'Board space forbids hand-tuned analog inductors.',
        ],
        options: [
          {
            methodId: 'discriminator',
            label: 'Standard Limiter-Discriminator',
            quickSummary: 'Open-loop detector; hits click collapse near 10–12 dB.',
          },
          {
            methodId: 'pll',
            label: 'Phase-Locked Loop (PLL) FM Demodulator',
            quickSummary: 'Feedback tracking lowers threshold down to ~7–8 dB.',
          },
        ],
        recommendedMethodId: 'pll',
        optionFeedback: {
          discriminator:
            'At 8.5 dB Pre-Detection SNR, an open-loop discriminator suffers constant 2π click spikes, ruining telemetry.',
          pll: 'Correct choice: a PLL tracks the steady telemetry phase while blocking out-of-band noise, pushing threshold down to ~7–8 dB.',
        },
        detailedAnalysis:
          'By keeping instantaneous phase error inside a tight feedback loop bandwidth BL << BT, PLLs prevent noise from looping around zero until ~3–5 dB weaker input SNR.',
        whenAnotherWins:
          'For short microsecond packets at strong SNR (>18 dB), an open-loop digital quadrature detector works immediately without waiting for PLL lock.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch4-pre-vs-post-snr',
    chapterId: 'dc-ch4',
    topicIds: ['ch4-topic-1', 'ch4-topic-2'],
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
        'Compare Pre-Detection SNR, Post-Detection SNR, and Output SINAD for DSB-SC and Wideband FM as Channel SNR sweeps across the FM threshold.',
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
    decisionScenarios: [
      {
        id: 'scen-ch4-1',
        title: 'Understanding a Pre-Detection SNR Drop After Switching to WBFM',
        scenarioPrompt:
          'After switching a satellite link from SSB (5 kHz wide) to WBFM (β = 4, 50 kHz wide) at the same transmit power, a technician sees Pre-Detection SNR drop by 10 dB on a meter and wants to switch back. Should they switch back?',
        constraints: [
          'SSB pre-detection SNR was 24 dB; WBFM pre-detection SNR is now 14 dB.',
          '14 dB stays safely above the ~11 dB FM threshold.',
        ],
        options: [
          {
            methodId: 'dsb-snr',
            label: 'Switch Back to SSB Because Pre-Detection SNR Dropped',
            quickSummary: 'Keep RF pre-detection SNR high inside 5 kHz.',
          },
          {
            methodId: 'fm-snr',
            label: 'Keep WBFM & Measure Final Post-Detection Audio SNR',
            quickSummary: 'Use FM processing gain to reach ~37.8 dB final clarity.',
          },
        ],
        recommendedMethodId: 'fm-snr',
        optionFeedback: {
          'dsb-snr':
            'Checking only Pre-Detection SNR misses FM’s detector gain: SSB tops out at 24 dB output SNR, giving up ~13.8 dB of clarity.',
          'fm-snr':
            'Correct choice: because 14 dB Pre-Detection SNR stays above threshold, WBFM (β=4) boosts baseband γ = 24 dB by (3/2)(4²) = +13.8 dB to reach ~37.8 dB Post-Detection SNR.',
        },
        detailedAnalysis:
          'Widening the IF filter from 5 kHz to 50 kHz admits 10× more pre-detection noise (−10 dB SNR_pre), yet above threshold, FM’s f² noise shaping and 5 kHz audio LPF produce much cleaner final output.',
        whenAnotherWins:
          'If heavy rain adds 6 dB more loss (dropping WBFM SNR_pre to 8 dB, below threshold), SSB/DSB-SC wins right away because linear coherent receivers have no threshold cliff.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch4-schemes-awgn',
    chapterId: 'dc-ch4',
    topicIds: ['ch4-topic-3', 'ch4-topic-4'],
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
        'Toggle AM, DSB-SC, SSB-USB, and WBFM below and adjust Channel SNR (dB) to compare Output SINAD, Carson Bandwidth, and the 2–26 dB sweep chart.',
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
    decisionScenarios: [
      {
        id: 'scen-ch4-remote',
        title: 'Remote Mountain Emergency Voice Link (Strict Power + Spectrum + Noise)',
        scenarioPrompt:
          'You are designing a solar-powered emergency voice radio for a remote mountain village. Each channel is strictly capped at 4 kHz, solar battery power is precious, and background AWGN noise is steady. Which modulation method fits best?',
        constraints: [
          'Channel width is strictly capped at 4 kHz (voice bandwidth W ≈ 3.4 kHz).',
          'Solar battery power is tight—cannot spend >66% of power on a plain carrier.',
          'Steady moderate-to-low SNR means avoiding sudden cliff collapse matters.',
        ],
        options: [
          {
            methodId: 'am',
            label: 'Conventional AM',
            quickSummary: 'Simple receiver, 6.8 kHz wide, wastes >67% battery on carrier.',
          },
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC',
            quickSummary: '100% power efficiency, but 6.8 kHz overflows the 4 kHz cap.',
          },
          {
            methodId: 'ssb-usb',
            label: 'Single-Sideband (SSB-USB)',
            quickSummary: '100% power efficiency, fits inside 3.4 kHz (< 4 kHz), smooth fade.',
          },
          {
            methodId: 'wbfm',
            label: 'Wideband FM (β = 3.5)',
            quickSummary: 'Great high-SNR audio, but uses 30.6 kHz (breaks 4 kHz cap).',
          },
        ],
        recommendedMethodId: 'ssb-usb',
        optionFeedback: {
          am: 'Conventional AM breaks the 4 kHz limit (2W = 6.8 kHz) and wastes over two-thirds of solar battery power on the carrier.',
          'dsb-sc':
            'DSB-SC fixes power waste (100%), but 2W = 6.8 kHz overflows the strict 4 kHz channel license.',
          'ssb-usb':
            'Correct choice: SSB fits inside 3.4 kHz (< 4 kHz cap), puts 100% of solar power into the message (FoM = 1), and fades gently without an FM threshold cliff.',
          wbfm:
            'Wideband FM at β = 3.5 needs 2(4.5)(3.4) = 30.6 kHz—over 7× wider than the legal 4 kHz slot.',
        },
        detailedAnalysis:
          'When BOTH bandwidth and battery power are scarce at the same time, SSB is the strongest analog choice: minimum width W, FoM = 1.0, and 100% power efficiency.',
        whenAnotherWins:
          'If regulators grant a wide 200 kHz VHF slot and the link stays above 14 dB SNR with a Class-C amplifier, Wideband FM wins with ~13–18 dB cleaner audio. If receivers must cost under $5 for mass broadcast with wall power, Conventional AM wins.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
];
