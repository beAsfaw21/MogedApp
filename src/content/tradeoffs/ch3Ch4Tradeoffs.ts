import type { EngineeringComparisonModule } from '../../types/tradeoff';

export const chapters3And4Tradeoffs: EngineeringComparisonModule[] = [
  {
    id: 'cmp-ch3-fm-vs-pm',
    chapterId: 'dc-ch3',
    topicIds: ['ch3-topic-1'],
    title: 'FM vs. PM (Frequency Modulation vs. Phase Modulation)',
    subtitle:
      'Comparing frequency-deviation scaling with message frequency fm, noise immunity, and digital phase compatibility',
    introduction: {
      overview:
        'Frequency Modulation (FM) and Phase Modulation (PM) are twin constant-envelope angle schemes linked by an integrator/differentiator. Yet their spectral deviation, low-frequency sensitivity, and demodulated noise profiles behave very differently as message frequency fm changes.',
      problemSolved:
        'Selecting whether to encode information directly in carrier angle (PM) or in its time derivative/frequency (FM).',
      whyEngineersChoose:
        'FM keeps peak frequency deviation Δf constant across audio tones and suppresses low-frequency hiss better, whereas PM keeps phase deviation Δθ fixed and handles step/digital data naturally.',
    },
    methods: [
      {
        id: 'fm',
        name: 'Frequency Modulation (FM)',
        shortLabel: 'FM (Angle)',
        color: '#06b6d4',
        summary: 'Instantaneous frequency tracks m(t); phase integrates m(t) so β = Δf / fm.',
        equationLatex: 's_{\\text{FM}}(t)=A_c\\cos\\!\\left(2\\pi f_c t + 2\\pi k_f\\!\\int m(\\tau)d\\tau\\right), \\quad \\Delta f = k_f A_m',
        advantages: [
          'Peak frequency deviation Δf depends only on message amplitude Am, independent of fm.',
          'Achieves 3× higher single-tone Figure of Merit than PM (1.5β² vs. 0.5Δθ²) when Δθ = β.',
          'Insensitive to absolute static carrier phase ambiguity (demodulator tracks dθ/dt).',
        ],
        disadvantages: [
          'Cannot transmit true DC step offsets indefinitely without boundless phase accumulation.',
          'Output noise PSD rises parabolically as f² at upper message frequencies.',
        ],
        limitations: [
          'Below ~10 dB pre-detection SNR, 2π phase clicks spike the differentiated output.',
        ],
        bestUseCondition:
          'Choose FM for analog voice/audio broadcast and links with pre-emphasis/de-emphasis where high-SNR fidelity and phase-ambiguity immunity matter.',
        gains: ['3× higher single-tone SNR FoM than PM', 'No static carrier phase ambiguity'],
        sacrifices: ['Parabolic f² high-frequency noise', 'Poor pure-DC waveform retention'],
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
        summary: 'Instantaneous phase tracks m(t) directly: θ(t) = 2πfc t + kp m(t).',
        equationLatex: 's_{\\text{PM}}(t)=A_c\\cos\\big(2\\pi f_c t + k_p m(t)\\big), \\quad \\Delta f_{\\text{PM}} = k_p A_m f_m',
        advantages: [
          'Peak phase deviation Δθ = kp Am stays fixed regardless of modulating frequency or DC values.',
          'Produces flat (non-parabolic) baseband output noise spectrum without differentiation.',
          'Forms the direct bridge to digital PSK / QAM / deep-space coherent phase links.',
        ],
        disadvantages: [
          'Peak frequency deviation Δf = kp Am fm grows linearly with fm—high-frequency spikes widen bandwidth sharply.',
          'Unwrapped phase detection requires phase reference / bounded excursion |kp m(t)| without cycle slips.',
        ],
        limitations: [
          'Sensitive to static phase drift and cycle slipping if Δθ exceeds ±π rapidly.',
        ],
        bestUseCondition:
          'Choose PM for telemetry, digital/discrete phase-shift keying precursors, and systems requiring flat baseband noise density or bounded phase angles.',
        gains: ['Direct phase-angle control', 'Flat baseband noise PSD', 'Natural digital PSK path'],
        sacrifices: ['Bandwidth expands with fm', 'Requires coherent phase reference or unwrapping'],
        simulationPreset: {
          modulation: 'pm',
          demodulation: 'phase-pm',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Peak Frequency Deviation Δf',
        unitOrBasis: 'Hz (Sinusoid Am, fm)',
        values: {
          fm: 'kf · Am (independent of fm)',
          pm: 'kp · Am · fm (scales linearly with fm)',
        },
        engineeringInsight: 'Doubling fm keeps FM Δf fixed (narrowing β), while PM doubles Δf!',
      },
      {
        parameter: 'Single-Tone Output SNR FoM',
        unitOrBasis: 'SNR_O / γ (Equal β = Δθ)',
        values: {
          fm: '(3/2) β²',
          pm: '(1/2) (Δθ)²',
        },
        engineeringInsight: 'For equal peak phase swing β = Δθ, FM offers +4.77 dB higher single-tone FoM.',
      },
      {
        parameter: 'Output Noise Spectral Shape',
        unitOrBasis: 'Baseband PSD [0, W]',
        isQualitative: true,
        values: {
          fm: 'Parabolic (∝ f²)',
          pm: 'Flat white PSD (∝ f⁰)',
        },
        engineeringInsight: 'Commercial FM adds pre-emphasis/de-emphasis specifically to tame FM’s f² hiss.',
      },
    ],
    assumptions: [
      'Synchronized comparison runs FM (quadrature frequency discriminator) and PM (unwrapped phase discriminator) on identical input messages.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'fm-vs-pm',
      description:
        'Sweep Message Frequency (fm), FM β, and PM Phase Deviation (Δθ) below to verify constant envelope Ac across both and compare bandwidth and SINAD.',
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
        title: 'Selecting Constant-Envelope Analog Modulation for High-Fidelity Audio vs. Telemetry',
        scenarioPrompt:
          'You are designing an analog wireless microphone link transmitting 50 Hz – 15 kHz audio through a saturating nonlinear RF Class-C power amplifier at 20 dB SNR. Should you choose FM or PM?',
        constraints: [
          'Class-C amplifier requires strictly constant signal envelope.',
          'Audio contains sharp high-frequency sibilance/treble bursts up to 15 kHz.',
          'Receiver has no absolute carrier phase reference.',
        ],
        options: [
          {
            methodId: 'fm',
            label: 'Frequency Modulation (FM)',
            quickSummary: 'Bounded Δf independent of treble frequency; no absolute phase reference required.',
          },
          {
            methodId: 'pm',
            label: 'Phase Modulation (PM)',
            quickSummary: 'Direct carrier phase proportional to audio voltage.',
          },
        ],
        recommendedMethodId: 'fm',
        optionFeedback: {
          fm: 'Correct choice: FM guarantees frequency deviation stays capped by peak audio amplitude regardless of treble frequency and avoids absolute phase ambiguity.',
          pm: 'In PM, 15 kHz treble produces 300× larger frequency deviation than 50 Hz bass for equal amplitude, risking severe adjacent-channel splatter.',
        },
        detailedAnalysis:
          'Both FM and PM satisfy the Class-C constant-envelope constraint, but FM bounds channel deviation Δf directly by audio amplitude and outperforms PM by 3× (4.77 dB) in single-tone SNR before pre-emphasis.',
        whenAnotherWins:
          'Choose PM when modulating discrete symbol levels (BPSK/QPSK) or spacecraft command tones where flat output noise and deterministic carrier phase mapping are required.',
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
      'Evaluating bandwidth packing (2fm vs. Carson BT), Armstrong synthesis complexity, and noise immunity gain',
    introduction: {
      overview:
        'A single parameter—the modulation index β = Δf / fm—splits Frequency Modulation into two contrasting engineering regimes: spectrally compact Narrowband FM (β ≪ 1) and noise-immune Wideband FM (β > 1).',
      problemSolved:
        'Trading channel spectrum width against output Signal-to-Noise Ratio under fixed transmitter power.',
      whyEngineersChoose:
        'NBFM packs dozens of voice channels into narrow VHF/UHF dispatch bands, whereas WBFM consumes 5×–15× more spectrum to deliver high-fidelity noise suppression.',
    },
    methods: [
      {
        id: 'nbfm',
        name: 'Narrowband FM (β = 0.35)',
        shortLabel: 'NBFM (β=0.35)',
        color: '#34d399',
        summary: 'Compact angle modulation occupying ≈ 2fm bandwidth with one dominant sideband pair.',
        equationLatex: 's_{\\text{NBFM}}(t) \\approx A_c\\cos(\\omega_c t) - A_c\\phi(t)\\sin(\\omega_c t), \\quad B_T \\approx 2f_m',
        advantages: [
          'Fits inside tight 12.5 kHz – 25 kHz VHF/UHF channels—matching AM spectral efficiency.',
          'Easy to generate directly with crystal-stabilized modulators; still works with amplitude limiters.',
        ],
        disadvantages: [
          'Offers minimal SNR improvement over AM/DSB-SC because β < 1 keeps FoM < 1.',
        ],
        limitations: [
          'Lower deviation leaves quadrature demodulator output scale small relative to noise floor.',
        ],
        bestUseCondition:
          'Choose NBFM for congested two-way voice radio (aviation/marine/land-mobile dispatch) where spectrum is tightly rationed.',
        gains: ['Minimal bandwidth (≈ 2fm)', 'Amplitude-limiter noise resilience'],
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
        summary: 'Expands bandwidth via Carson’s rule BT = 2(β+1)fm to achieve quadratic SNR gain.',
        equationLatex: 'B_T = 2(\\beta + 1)f_m, \\qquad \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
        advantages: [
          'Large post-detection SNR gain (1.5β²)—e.g., β = 4 gives +13.8 dB over DSB-SC.',
          'Multiple Bessel sidebands disperse energy cleanly while preserving constant envelope.',
        ],
        disadvantages: [
          'Consumes large RF spectrum (e.g., 180–200 kHz per commercial broadcast station).',
          'Direct VCOs drift in frequency unless stabilized with Armstrong multipliers or PLL synthesizers.',
        ],
        limitations: [
          'Raising β too high lowers Pre-Detection SNR toward the ~10 dB FM threshold.',
        ],
        bestUseCondition:
          'Choose WBFM when audio/signal fidelity is critical and generous RF bandwidth is available above ~12 dB SNR.',
        gains: ['Strong SNR processing gain (∝ β²)', 'High-fidelity resistance to interference'],
        sacrifices: ['Wide Carson bandwidth consumption', 'Earlier threshold as BT grows'],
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
          nbfm: '≈ 2 fm (e.g., 2.7 fm at β = 0.35)',
          wbfm: '2 (β + 1) fm (e.g., 9× fm at β = 3.5)',
        },
        engineeringInsight: 'WBFM trades 3×–10× more bandwidth for SNR gain.',
      },
      {
        parameter: 'Theoretical Output SNR FoM',
        unitOrBasis: 'Single-Tone 1.5 β²',
        values: {
          nbfm: '< 0.2 (β = 0.35, no wideband gain)',
          wbfm: '18.4 (at β = 3.5, +12.6 dB gain)',
        },
        engineeringInsight: 'Output SINAD rises steeply as β increases above ~1.5 (when SNR > threshold).',
      },
      {
        parameter: 'Transmitter Generation',
        unitOrBasis: 'Architecture',
        isQualitative: true,
        values: {
          nbfm: 'Direct crystal phase/reactance modulator',
          wbfm: 'Armstrong NBFM + ×N multipliers or PLL VCO',
        },
        engineeringInsight: 'WBFM requires frequency-multiplier or synthesized VCO stabilization.',
      },
    ],
    assumptions: [
      'Synchronized comparison holds NBFM fixed at β = 0.35 while allowing you to sweep WBFM β from 1.5 to 5.5 under identical channel SNR.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'nbfm-vs-wbfm',
      description:
        'Sweep WBFM Index (β) and Channel SNR below to watch Carson Bandwidth widen while Post-Detection Output SINAD climbs far above NBFM (fixed β = 0.35).',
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
        title: 'Emergency Land-Mobile Dispatch vs. Commercial Music Broadcast',
        scenarioPrompt:
          'A municipal emergency agency has only a 25 kHz VHF channel allocation at 154 MHz for 3 kHz push-to-talk voice across vehicles. Should they deploy WBFM (β = 5) or NBFM (β ≈ 1 or ≤ 0.5)?',
        constraints: [
          'Strict 25 kHz FCC/regulatory channel mask (adjacent channels at ±25 kHz).',
          'Maximum audio frequency fm = 3 kHz.',
          'Voice intelligibility (not concert hi-fi) is required.',
        ],
        options: [
          {
            methodId: 'nbfm',
            label: 'Narrowband FM (Δf ≤ 5 kHz, Carson BW ≤ 16 kHz)',
            quickSummary: 'Fits strictly inside the 25 kHz channel with guard margins.',
          },
          {
            methodId: 'wbfm',
            label: 'Wideband FM (β = 5, Δf = 15 kHz, Carson BW = 36 kHz)',
            quickSummary: 'Maximizes hi-fi SNR gain regardless of mask.',
          },
        ],
        recommendedMethodId: 'nbfm',
        optionFeedback: {
          nbfm: 'Correct choice: keeping Δf ≤ 5 kHz fits Carson bandwidth cleanly inside the 25 kHz mask with guard band, avoiding illegal adjacent-channel interference while preserving limiter immunity.',
          wbfm: 'At β = 5 and fm = 3 kHz, Carson bandwidth reaches 36 kHz—splattering heavily into neighboring emergency channels.',
        },
        detailedAnalysis:
          'Channel masks constrain β directly via BT = 2(Δf + fm) ≤ B_channel. Narrowband/low-deviation FM honors tight dispatch spacing, whereas WBFM belongs in 200 kHz FM broadcast or multi-megahertz satellite bands.',
        whenAnotherWins:
          'For 88–108 MHz music broadcast spaced every 200 kHz, WBFM (Δf = 75 kHz, β = 5) dominates by delivering CD-like dynamic SNR above threshold.',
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
      'Evaluating threshold extension, inductor-free IC integration, acquisition lock range, and distortion linearity',
    introduction: {
      overview:
        'FM receivers recover m(t) either open-loop via differentiation + envelope detection (Slope/Quadrature Discriminator) or closed-loop via a Phase-Locked Loop (PLL) tracking carrier phase.',
      problemSolved:
        'Demodulating weak noisy FM carriers reliably without bulky tuned RF transformers or premature threshold collapse.',
      whyEngineersChoose:
        'PLLs extend the FM threshold 3–5 dB lower than open-loop discriminators and eliminate bulky inductors, at the expense of feedback loop stability and acquisition range design.',
    },
    methods: [
      {
        id: 'discriminator',
        name: 'Limiter + Frequency Discriminator',
        shortLabel: 'Discriminator',
        color: '#f59e0b',
        summary: 'Open-loop hard limiter followed by differentiator (or DSP arctan difference) and envelope detection.',
        equationLatex: '\\hat{m}[n] \\propto \\arg\\!\\big(z[n] z^*[n-1]\\big)',
        advantages: [
          'Instantaneous open-loop tracking with zero acquisition lock time or loop-hangup delay.',
          'Ultra-wide capture range limited only by IF bandpass width; exact discrete DSP realization.',
        ],
        disadvantages: [
          'Analog slope/Foster-Seeley circuits require tuned inductors sensitive to component drift.',
          'Hits hard FM threshold click-noise collapse once Pre-Detection SNR falls below ~10–12 dB.',
        ],
        limitations: [
          'Cannot narrow effective noise bandwidth dynamically below IF width BT.',
        ],
        bestUseCondition:
          'Choose a Limiter-Discriminator for fast-burst packet FM/FSK, high-SNR broadcast receivers, and straightforward SDR quadrature DSP.',
        gains: ['Zero lock-time delay', 'Wide capture bandwidth', 'Simple open-loop DSP'],
        sacrifices: ['Higher ~10–12 dB threshold floor', 'Analog coil tuning'],
      },
      {
        id: 'pll',
        name: 'Phase-Locked Loop (PLL) FM Demodulator',
        shortLabel: 'PLL Receiver',
        color: '#22d3ee',
        summary: 'Closed-loop phase detector + loop filter + VCO forcing internal phase to track incoming FM.',
        equationLatex: 'v_{\\text{ctrl}}(t) = \\frac{2\\pi k_f}{k_v}\\,m(t) \\quad \\text{(in lock)}',
        advantages: [
          'Extends FM threshold 3–5 dB lower (down to ~7–8 dB) by compressing loop noise bandwidth.',
          'Requires zero inductors/transformers—integrates cleanly onto CMOS silicon.',
          'Linearity depends strictly on VCO voltage-to-frequency curve rather than tuned tank Q.',
        ],
        disadvantages: [
          'Requires finite acquisition/pull-in time and careful second-order loop damping design.',
          'Can lose lock ("cycle slip") under violent sudden frequency steps exceeding pull-in range.',
        ],
        limitations: [
          'Hold-in and capture ranges constrain tolerable carrier Doppler shifts.',
        ],
        bestUseCondition:
          'Choose a PLL demodulator for weak-signal satellite/deep-space telemetry near threshold and monolithic integrated RF chips.',
        gains: ['3–5 dB threshold extension', 'Inductorless IC integration', 'Superior linearity'],
        sacrifices: ['Finite lock/acquisition time', 'Loop stability & capture design'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'FM Threshold Pre-Detection SNR',
        unitOrBasis: 'dB (Approximate)',
        values: {
          discriminator: '~10 – 12 dB',
          pll: '~7 – 9 dB (3–5 dB threshold extension)',
        },
        engineeringInsight: 'Feedback tracking delays origin-encircling phase clicks until lower SNR.',
      },
      {
        parameter: 'Acquisition / Lock Delay',
        unitOrBasis: 'Burst Readiness',
        isQualitative: true,
        values: {
          discriminator: 'Immediate (open-loop)',
          pll: 'Requires finite pull-in/settle cycles',
        },
        engineeringInsight: 'Packetized short-preamble links often prefer instant open-loop quadrature detection.',
      },
      {
        parameter: 'IC Integration & Alignment',
        unitOrBasis: 'Manufacturing Cost',
        isQualitative: true,
        values: {
          discriminator: 'Requires tuned LC tanks (analog) or arctan DSP',
          pll: '100% monolithic CMOS without inductors',
        },
        engineeringInsight: 'PLLs replaced analog Foster-Seeley transformers in modern receiver chips.',
      },
    ],
    assumptions: [
      'Analytical architectural comparison between classic open-loop discriminators and closed-loop PLLs; interactive threshold behavior of quadrature FM is live-testable in Topic 3.4 & Chapter 4.',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Open-loop quadrature FM vs. second-order closed-loop PLL threshold extension differs primarily in dynamic feedback-loop noise bandwidth rather than static steady-state waveform shapes; test the ~10 dB quadrature FM threshold live in Topic 3.4 or the Chapter 4 AWGN trade-off lab.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    decisionScenarios: [
      {
        id: 'scen-ch3-3',
        title: 'Weak-Signal CubeSat Telemetry Receiver vs. Burst Packet FSK',
        scenarioPrompt:
          'A university CubeSat orbits with limited solar RF power, delivering a steady continuous FM telemetry carrier arriving at only 8.5 dB pre-detection SNR. Which demodulator keeps the link above threshold?',
        constraints: [
          'Continuous steady carrier (no millisecond burst preamble constraint).',
          'Pre-detection SNR sits at 8.5 dB—below open-loop 11 dB threshold.',
          'Mass and board space forbid hand-tuned RF inductors.',
        ],
        options: [
          {
            methodId: 'discriminator',
            label: 'Standard Limiter-Discriminator',
            quickSummary: 'Open-loop differentiation; hits threshold click noise around 10–12 dB.',
          },
          {
            methodId: 'pll',
            label: 'Phase-Locked Loop (PLL) FM Demodulator',
            quickSummary: 'Narrowband feedback tracking lowers threshold down to ~7–8 dB.',
          },
        ],
        recommendedMethodId: 'pll',
        optionFeedback: {
          discriminator:
            'At 8.5 dB pre-detection SNR, an open-loop discriminator suffers continuous 2π phase clicks, collapsing telemetry SNR.',
          pll: 'Correct choice: a properly tuned PLL tracks the slow continuous telemetry phase while rejecting out-of-band noise inside the loop, extending threshold down to ~7–8 dB.',
        },
        detailedAnalysis:
          'By confining instantaneous phase error variance inside the closed-loop noise bandwidth BL << BT, PLLs prevent noise spikes from encircling the phasor origin until ~3–5 dB lower input SNR.',
        whenAnotherWins:
          'For short microsecond TDMA burst packets with minimal preamble at high SNR (>18 dB), an open-loop DSP quadrature discriminator demodulates immediately without waiting for PLL lock.',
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
      'Understanding why wider RF filters lower pre-detection SNR yet demodulators can still deliver higher output SNR',
    introduction: {
      overview:
        'Students frequently assume that higher Pre-Detection SNR automatically guarantees higher final output quality. In reality, Pre-Detection SNR measures signal-to-noise ratio inside transmission filter width BT, whereas Post-Detection SNR reflects demodulator noise rejection and baseband width W.',
      problemSolved:
        'Preventing fatal link-budget sizing errors when comparing narrowband AM/SSB filters against wideband FM filters.',
      whyEngineersChoose:
        'Wider RF filters admit more pre-detection noise (lowering SNR_pre), yet coherent quadrature cancellation or FM frequency discrimination can recover +3 dB to +20 dB higher Post-Detection SNR.',
    },
    methods: [
      {
        id: 'dsb-snr',
        name: 'DSB-SC (Pre-Detection γ/2 → Post-Detection γ)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: '2W RF filter admits twice the noise of SSB, yet coherent mixing rejects nQ to gain +3 dB.',
        equationLatex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2} \\xrightarrow{\\text{Coherent Mix}} \\text{SNR}_O = \\gamma',
        advantages: [
          'Coherent detection completely eliminates orthogonal quadrature noise nQ(t).',
          'Exact linear transfer down to very low SNR without threshold collapse.',
        ],
        disadvantages: [
          'Pre-detection RF SNR is 3 dB lower than SSB at equal received power SR.',
        ],
        limitations: [
          'Benefit disappears if LO phase error Δφ drifts away from 0°.',
        ],
        bestUseCondition:
          'Rely on coherent detection whenever operating at weak SNR where noncoherent envelope detectors hit small-signal suppression.',
        gains: ['+3 dB post-detection recovery over pre-detection', 'No threshold knee'],
        sacrifices: ['Requires synchronous LO'],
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
        summary: 'Wide Carson filter lowers SNR_pre, yet quadratic f² noise shaping boosts SNR_O above threshold.',
        equationLatex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2(\\beta+1)}, \\qquad \\text{SNR}_O = \\frac{3}{2}\\beta^2\\gamma \\;(\\text{above threshold})',
        advantages: [
          'Delivers dramatic post-detection SNR gain (>15 dB above pre-detection) once above threshold.',
        ],
        disadvantages: [
          'Wider Carson filter reduces SNR_pre toward the ~10 dB click-noise cliff.',
        ],
        limitations: [
          'Collapses rapidly below ~10 dB pre-detection SNR.',
        ],
        bestUseCondition:
          'Choose Wideband FM only when received power keeps SNR_pre comfortably above ~12 dB.',
        gains: ['Massive post-detection SNR gain above threshold'],
        sacrifices: ['Vulnerable to threshold collapse if BT pushed too wide'],
        simulationPreset: {
          modulation: 'fm',
          demodulation: 'quadrature-fm',
          fmBeta: 3.5,
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Pre-Detection Bandwidth BT',
        unitOrBasis: 'Multiples of W',
        values: {
          'dsb-snr': '2 W',
          'fm-snr': '2 (β + 1) W',
        },
        engineeringInsight: 'Admitted front-end noise N = N0 BT scales proportionally with BT.',
      },
      {
        parameter: 'Post-Detection vs. Pre-Detection Gain',
        unitOrBasis: 'Detector Action',
        values: {
          'dsb-snr': '+3 dB (quadrature noise rejection)',
          'fm-snr': 'Large positive gain above threshold; collapses below ~10 dB',
        },
        engineeringInsight: 'Inspect Pre-Detection SNR vs. Post-Detection SNR columns below across the SNR sweep.',
      },
      {
        parameter: 'Threshold Effect Under Low SNR',
        unitOrBasis: 'Detector Linearity',
        isQualitative: true,
        values: {
          'dsb-snr': 'None (strictly linear down to 0 dB)',
          'fm-snr': 'Sharp cliff below ~10 dB pre-detection SNR (click noise)',
        },
        engineeringInsight: 'Linear coherent demodulators degrade gracefully; FM trades wider RF noise intake for high-SNR processing gain.',
      },
    ],
    assumptions: [
      'Synchronized AWGN channel injects calibrated white Gaussian noise at equal total RF Channel SNR across each method.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'awgn-schemes',
      description:
        'Compare Pre-Detection SNR, Post-Detection SNR, and Output SINAD across DSB-SC and Wideband FM as Channel SNR sweeps through the FM threshold.',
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
        title: 'Interpreting an Apparent 12 dB RF Meter Drop When Switching to WBFM',
        scenarioPrompt:
          'After switching a satellite link from SSB (BW = 5 kHz) to WBFM (β = 4, BW = 50 kHz) at fixed transmit power, a technician observes Pre-Detection SNR drop by 10 dB on the IF spectrum analyzer and wants to revert to SSB. Is reverting always right?',
        constraints: [
          'Original SSB pre-detection SNR was 24 dB; new WBFM pre-detection SNR is 14 dB.',
          '14 dB remains safely above the ~11 dB FM threshold.',
        ],
        options: [
          {
            methodId: 'dsb-snr',
            label: 'Revert to SSB/DSB-SC Because Pre-Detection SNR Dropped',
            quickSummary: 'Maximize RF pre-detection SNR inside 5 kHz.',
          },
          {
            methodId: 'fm-snr',
            label: 'Keep WBFM & Measure Post-Detection Baseband SNR',
            quickSummary: 'Verify whether FM processing gain elevates output SNR to ~37.8 dB.',
          },
        ],
        recommendedMethodId: 'fm-snr',
        optionFeedback: {
          'dsb-snr':
            'Looking only at IF Pre-Detection SNR misses FM’s demodulator processing gain: SSB caps at 24 dB output SNR, forfeiting ~13.8 dB of audio clarity.',
          'fm-snr':
            'Correct choice: because 14 dB Pre-Detection SNR remains above the ~11 dB threshold, WBFM (β=4) multiplies benchmark γ = 24 dB by (3/2)(4²) = 24× (+13.8 dB), reaching ~37.8 dB Post-Detection SNR!',
        },
        detailedAnalysis:
          'Widening the IF filter from 5 kHz to 50 kHz inevitably admits 10× more pre-detection noise (-10 dB SNR_pre), yet as long as SNR_pre clears threshold, FM differentiation + 5 kHz baseband LPF delivers far cleaner final output.',
        whenAnotherWins:
          'If path loss increases by another 6 dB (dropping WBFM SNR_pre to 8 dB, below threshold), SSB/DSB-SC wins immediately because linear coherent schemes have zero threshold knee.',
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
      'Master trade-off comparison across Conventional AM, DSB-SC, SSB, and Wideband FM for power, bandwidth, and noise immunity',
    introduction: {
      overview:
        'There is no single universally best modulation technique. Every practical communication system balances three scarce resources: transmitter power, RF channel bandwidth, and receiver hardware complexity under AWGN.',
      problemSolved:
        'Selecting the optimal physical-layer modulation scheme given explicit power, bandwidth, noise, and budget constraints.',
      whyEngineersChoose:
        'Conventional AM minimizes Rx cost; SSB minimizes bandwidth and carrier waste; DSB-SC balances simplicity and efficiency; WBFM maximizes SNR when bandwidth is plentiful and link clears threshold.',
    },
    methods: [
      {
        id: 'am',
        name: 'Conventional AM (Envelope)',
        shortLabel: 'AM (μ=0.8)',
        color: '#f59e0b',
        summary: 'Lowest Rx complexity; lowest power efficiency (FoM ≤ 1/3).',
        equationLatex: '\\text{FoM}_{\\text{AM}} = \\frac{\\mu^2}{2+\\mu^2} \\le \\frac{1}{3}, \\quad B_T = 2W',
        advantages: [
          'Lowest receiver cost (no LO sync) and modest 2W bandwidth.',
        ],
        disadvantages: [
          'Suffers ≥ 4.77 dB SNR penalty vs. SSB/DSB-SC due to wasted carrier power.',
        ],
        limitations: [
          'Weakest performance under power-constrained noisy channels.',
        ],
        bestUseCondition: 'Choose when receiver cost/simplicity dominates and Tx power is plentiful.',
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
        summary: '100% power efficiency, FoM = 1.0, bandwidth 2W, preserves DC.',
        equationLatex: '\\text{FoM}_{\\text{DSB-SC}} = 1, \\quad B_T = 2W',
        advantages: [
          '100% Tx efficiency and full DC fidelity with simple balanced-mixer transmitter.',
        ],
        disadvantages: [
          'Uses twice SSB bandwidth (2W) and requires Costas/coherent carrier sync.',
        ],
        limitations: ['No wideband noise processing gain beyond FoM = 1.'],
        bestUseCondition: 'Choose when DC/low-frequency fidelity matters and 2W spectrum is acceptable.',
        gains: ['100% power efficiency', 'Simple Tx', 'No threshold knee'],
        sacrifices: ['2W bandwidth', 'Coherent Rx sync'],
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
        summary: 'Minimum bandwidth W, 100% power efficiency, FoM = 1.0, zero threshold knee.',
        equationLatex: '\\text{FoM}_{\\text{SSB}} = 1, \\quad B_T = W',
        advantages: [
          'Achieves both minimum RF bandwidth (W) and 100% power efficiency (FoM = 1).',
          'Linear down to very low SNR without FM threshold collapse.',
        ],
        disadvantages: [
          'Complex Tx Hilbert/crystal sideband filtering; poor near 0 Hz DC.',
        ],
        limitations: ['Sensitivity to LO frequency drift Δf.'],
        bestUseCondition:
          'Choose SSB when BOTH bandwidth AND transmitter power are severely constrained over noisy voice channels.',
        gains: ['Half the bandwidth (W)', '100% power efficiency', 'No threshold cliff'],
        sacrifices: ['Complex sideband filtering & coherent Rx', 'Poor DC transmission'],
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
        summary: 'Constant envelope, huge FoM = 1.5β² above threshold, widest bandwidth 2(β+1)W.',
        equationLatex: '\\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2, \\quad B_T = 2(\\beta+1)W',
        advantages: [
          'Best SNR immunity above ~10–12 dB threshold; constant envelope maximizes PA efficiency.',
        ],
        disadvantages: [
          'Largest bandwidth expansion; suffers sudden threshold breakdown at very low SNR.',
        ],
        limitations: ['Unusable when channel bandwidth is narrowly capped near W or 2W.'],
        bestUseCondition:
          'Choose WBFM when abundant bandwidth is available and high output fidelity is needed above threshold.',
        gains: ['Highest output SNR above threshold', 'Constant-envelope PA efficiency'],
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
        parameter: 'Transmission Bandwidth BT',
        unitOrBasis: 'Baseband W',
        values: {
          am: '2 W',
          'dsb-sc': '2 W',
          'ssb-usb': 'W (Best)',
          wbfm: '2 (β + 1) W (Largest)',
        },
        engineeringInsight: 'SSB uses the least spectrum; WBFM trades spectrum for SNR.',
      },
      {
        parameter: 'Power Efficiency η / PA Envelope',
        unitOrBasis: 'Transmitter Efficiency',
        values: {
          am: '≤ 33.3% (Linear envelope)',
          'dsb-sc': '100% (Varying envelope)',
          'ssb-usb': '100% (Varying envelope)',
          wbfm: '100% + Constant Envelope (Class-C friendly)',
        },
        engineeringInsight: 'WBFM allows saturating Class-C amplifiers without distortion.',
      },
      {
        parameter: 'AWGN Figure of Merit (High SNR)',
        unitOrBasis: 'SNR_O / γ',
        values: {
          am: 'μ²/(2 + μ²) ≤ 0.33',
          'dsb-sc': '1.0',
          'ssb-usb': '1.0',
          wbfm: '1.5 β² (e.g., 18.4 at β=3.5)',
        },
        engineeringInsight: 'Inspect the live SNR vs. Output SINAD sweep curve below to see WBFM surpass all schemes above 10 dB while collapsing at 2–6 dB!',
      },
      {
        parameter: 'Low-SNR Threshold Behavior',
        unitOrBasis: 'Reliability',
        isQualitative: true,
        values: {
          am: 'Envelope threshold (~8–10 dB)',
          'dsb-sc': 'Linear (No threshold)',
          'ssb-usb': 'Linear (No threshold)',
          wbfm: 'Sharp FM click threshold (~10–12 dB)',
        },
        engineeringInsight: 'Below threshold, coherent DSB-SC/SSB actually outlast WBFM.',
      },
    ],
    assumptions: [
      'Synchronized AWGN comparison uses identical baseband signal (40 Hz sine, 1 V), carrier fc = 640 Hz, fs = 8192 Hz, and deterministic noise seed.',
      'Closed-form FoM equations assume sinusoidal single-tone modulation and pre-detection SNR well above threshold for FM/AM envelope.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'awgn-schemes',
      description:
        'Toggle any combination of AM, DSB-SC, SSB-USB, and WBFM below and vary Channel SNR (dB) to inspect side-by-side Output SINAD, Carson Bandwidth, and the full 2–26 dB SNR sweep.',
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
        title: 'Remote Community Communication Link (Power + Bandwidth + Noise Constraints)',
        scenarioPrompt:
          'You are designing a solar-powered emergency voice link for a remote mountain community. Available RF bandwidth is strictly limited to 4 kHz per channel, solar battery power is tightly constrained, and the channel experiences steady AWGN noise. Which modulation technique would you select?',
        constraints: [
          'Available RF channel bandwidth is strictly capped at B_channel = 4 kHz (voice W ≈ 3.4 kHz).',
          'Solar battery power is severely constrained (cannot waste >66% power on an unmodulated carrier).',
          'Channel exhibits moderate-to-low AWGN SNR; linear reliability without sudden cliff collapse is valued.',
        ],
        options: [
          {
            methodId: 'am',
            label: 'Conventional AM',
            quickSummary: 'Simple receiver, 6.8 kHz bandwidth, wastes >67% battery power on carrier.',
          },
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC',
            quickSummary: '100% power efficiency, but requires 6.8 kHz bandwidth (> 4 kHz cap).',
          },
          {
            methodId: 'ssb-usb',
            label: 'Single-Sideband (SSB-USB)',
            quickSummary: '100% power efficiency, fits inside 3.4 kHz (< 4 kHz cap), no threshold collapse.',
          },
          {
            methodId: 'wbfm',
            label: 'Wideband FM (β = 3.5)',
            quickSummary: 'Best noise gain at high SNR, but consumes 30.6 kHz bandwidth (violates 4 kHz cap!).',
          },
        ],
        recommendedMethodId: 'ssb-usb',
        optionFeedback: {
          am: 'Conventional AM both violates the 4 kHz bandwidth cap (2W = 6.8 kHz) and wastes >67% of scarce solar battery power on the carrier.',
          'dsb-sc':
            'DSB-SC solves the power efficiency problem (100%), but occupying 2W = 6.8 kHz overflows the strict 4 kHz channel allocation.',
          'ssb-usb':
            'Correct choice under these exact constraints: SSB cuts occupied bandwidth to W = 3.4 kHz (fitting cleanly inside 4 kHz), puts 100% of solar power into the sideband (FoM = 1), and degrades gracefully at low SNR without an FM threshold cliff.',
          wbfm:
            'Wideband FM at β = 3.5 demands Carson bandwidth 2(4.5)(3.4) = 30.6 kHz—over 7× wider than the licensed 4 kHz allocation!',
        },
        detailedAnalysis:
          'When BOTH bandwidth and power are simultaneously scarce, SSB is the uniquely optimal continuous-wave analog solution: it achieves the minimum possible bandwidth (W) while maintaining FoM = 1.0 and 100% transmitter power efficiency.',
        whenAnotherWins:
          'If regulators instead grant an abundant 200 kHz VHF channel and the community link operates above 14 dB SNR with a nonlinear Class-C amplifier, Wideband FM becomes superior because it achieves ~13–18 dB higher post-detection SNR. If receivers must cost under $5 for mass public distribution with unlimited mains Tx power, Conventional AM wins.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
];
