import type { ChapterModule } from '../../types/curriculum';

export const chapter2AM: ChapterModule = {
  id: 'dc-ch2',
  subjectId: 'digital-communications',
  number: 2,
  slug: 'amplitude-modulation',
  title: 'Amplitude Modulation',
  subtitle: 'Conventional AM, over-modulation, DSB-SC, SSB, VSB, envelope and coherent detection',
  status: 'published',
  version: '1.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Analyze linear continuous-wave modulation schemes that encode message amplitude into carrier amplitude, examining spectral efficiency, carrier suppression, and receiver synchronization.',
  prerequisites: ['Chapter 1: Signals & Fourier Transforms', 'Hilbert transforms and analytic envelopes'],
  objectives: [
    {
      id: 'ch2-obj-1',
      code: 'LO-2.1',
      statement: 'Distinguish conventional AM, DSB-SC, SSB (USB/LSB), and VSB in both time and frequency domains.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch2-obj-2',
      code: 'LO-2.2',
      statement: 'Evaluate power efficiency η, modulation index μ, and envelope distortion caused by over-modulation (μ > 1).',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch2-obj-3',
      code: 'LO-2.3',
      statement: 'Quantify attenuation and quadrature distortion caused by local oscillator phase and frequency errors in coherent receivers.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Conventional AM & Modulation Index',
    'DSB-SC, SSB & VSB Carrier Suppression',
    'Envelope Detection vs. Coherent Demodulation',
    'Local Oscillator Phase & Frequency Errors',
  ],
  topics: [
    {
      id: 'ch2-topic-1',
      slug: 'conventional-am-and-overmodulation',
      chapterId: 'dc-ch2',
      order: 1,
      title: 'Conventional AM, Modulation Index & Over-Modulation',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Conventional Amplitude Modulation transmits a strong unmodulated carrier alongside two information-bearing sidebands. While this enables inexpensive diode envelope detectors in broadcast receivers, at least two-thirds of transmitter power is consumed by the carrier itself.',
      objectives: [
        {
          id: 'ch2-t1-obj1',
          code: 'LO-2.1a',
          statement: 'Compute modulation index μ and power efficiency η = μ²/(2 + μ²) for sinusoidal tone modulation.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 Fourier Shift Property'],
      concepts: [
        {
          id: 'ch2-c1',
          title: 'Carrier Preservation vs. Over-Modulation',
          summary: 'Keeping |μ m_norm(t)| ≤ 1 guarantees the envelope never crosses zero, preserving simple envelope detection.',
          whyItExists: 'Millions of low-cost AM broadcast receivers require demodulation without carrier recovery.',
          howItWorks: 'Adding DC offset 1 before carrier multiplication shifts the message strictly non-negative. Exceeding μ = 1 causes phase inversion and severe envelope distortion.',
          keyTakeaways: [
            'Maximum single-tone AM power efficiency at μ = 1 is 33.3%.',
            'Bandwidth of conventional AM and DSB-SC is B = 2W (twice message bandwidth).',
            'Over-modulation (μ > 1) flips carrier phase by 180° and clips negative envelope troughs.',
          ],
        },
      ],
      theoryParagraphs: [
        'In conventional AM, a normalized message m_norm(t) scaled by modulation index μ modulates the carrier amplitude: s(t) = Ac[1 + μ m_norm(t)] cos(2πfc t). Its spectrum consists of carrier impulses at ±fc plus upper and lower sidebands spanning fc ± W.',
        'When μ > 1 (over-modulation), the bracketed term 1 + μ m_norm(t) turns negative during message troughs. Because an envelope detector measures |1 + μ m_norm(t)|, the negative excursion folds upward, creating harmonic distortion and out-of-band splatter.',
      ],
      equations: [
        {
          id: 'eq-am-time',
          name: 'Conventional AM Time-Domain Signal',
          latex: 's_{\\text{AM}}(t) = A_c \\big[1 + \\mu\\, m_{\\text{norm}}(t)\\big] \\cos(2\\pi f_c t)',
          variables: [
            { symbol: 'A_c', meaning: 'Unmodulated carrier amplitude', unit: 'V' },
            { symbol: '\\mu', meaning: 'Modulation index (0 < μ ≤ 1 linear)', unit: 'dimensionless' },
          ],
          assumptions: ['|m_norm(t)| ≤ 1 and fc >> W'],
          physicalInterpretation: 'Envelope tracks message faithfully when μ ≤ 1; phase reverses when μ > 1.',
        },
        {
          id: 'eq-am-eff',
          name: 'Single-Tone AM Power Efficiency',
          latex: '\\eta = \\frac{P_{\\text{sidebands}}}{P_{\\text{total}}} = \\frac{\\mu^2}{2 + \\mu^2}',
          variables: [
            { symbol: '\\eta', meaning: 'Fraction of transmitted power carrying message information' },
          ],
          assumptions: ['Pure sinusoidal modulating tone m_norm(t) = cos(2πfmt)'],
          physicalInterpretation: 'At μ = 1, only 1/3 of total power carries information; at μ = 0.5, only 11.1%.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Deriving Sideband-to-Total Power Ratio',
          explanation: 'Expand cos(ωmt)cos(ωct) = 0.5[cos((ωc+ωm)t) + cos((ωc-ωm)t)] and sum squared component powers.',
          latex: 'P_{\\text{total}} = \\frac{A_c^2}{2} + 2\\left(\\frac{(\\mu A_c / 2)^2}{2}\\right) = \\frac{A_c^2}{2}\\left(1 + \\frac{\\mu^2}{2}\\right)',
        },
      ],
      visualExplanationNote:
        'Push the AM Modulation Index slider past μ = 1.0 below and watch the demodulated envelope fold upward while the spectrum grows extra sideband components.',
      simulation: {
        id: 'sim-ch2-am',
        title: 'Conventional AM & Over-Modulation Lab',
        description: 'Experiment with modulation depth μ from 0.2 to 1.6 and observe envelope recovery.',
        presetMode: 'am-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'am',
          modulationIndex: 0.8,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'AM Medium-Wave & Aviation VHF Voice', role: 'Simple envelope receivers operate reliably even with low-cost analog components.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-1',
          title: 'AM Carrier & Sideband Power Budget',
          problemStatement: 'An AM transmitter delivers 10 kW of total power at μ = 0.8 with a sinusoidal message. Calculate carrier power and power per sideband.',
          given: ['P_total = 10 kW', 'μ = 0.8'],
          steps: [
            {
              label: 'Solve for carrier power Pc',
              mathLatex: 'P_c = \\frac{P_{\\text{total}}}{1 + \\mu^2 / 2} = \\frac{10\\text{ kW}}{1 + 0.32} = 7.576\\text{ kW}',
              explanation: 'Over 75% of transmitter power sits in the unmodulated carrier.',
            },
            {
              label: 'Compute each sideband power P_USB = P_LSB',
              mathLatex: 'P_{\\text{USB}} = P_{\\text{LSB}} = \\frac{P_{\\text{total}} - P_c}{2} = 1.212\\text{ kW}',
              explanation: 'Upper and lower sidebands share the remaining 2.424 kW equally.',
            },
          ],
          finalAnswer: 'Pc = 7.58 kW; P_USB = P_LSB = 1.21 kW.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-1',
          myth: 'Raising modulation index μ above 1 increases usable signal loudness cleanly.',
          reality: 'Above μ = 1, envelope crossings invert the signal in envelope detectors and spread harmonics into adjacent channels.',
          engineeringConsequence: 'Broadcast transmitters enforce strict negative-peak limiters to keep μ ≤ 0.95–1.0.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-1',
          prompt: 'Calculate the percentage power saving if a single-tone AM link at μ = 0.6 switches to DSB-SC with identical sideband power.',
          hint: 'Find Pc / P_total = 1 / (1 + μ²/2).',
          solutionSummary: '84.75% of total power was spent on the carrier and is saved by DSB-SC.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-1',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-1',
          type: 'numerical',
          prompt: 'What is the maximum possible power efficiency η of conventional AM for sinusoidal single-tone modulation without over-modulation?',
          options: ['25%', '33.3%', '50%', '66.7%'],
          correctIndex: 1,
          explanation: 'At μ = 1, η = 1² / (2 + 1²) = 1/3 ≈ 33.3%.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Conventional AM trades 67%+ power efficiency for simple envelope detection.',
        'Over-modulation (μ > 1) causes envelope folding distortion.',
        'DSB-SC, SSB, and VSB suppress the carrier and/or one sideband to conserve power and bandwidth.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
  ],
};

export const chapter3Angle: ChapterModule = {
  id: 'dc-ch3',
  subjectId: 'digital-communications',
  number: 3,
  slug: 'angle-modulation',
  title: 'Angle Modulation',
  subtitle: 'FM, PM, frequency deviation, Bessel sidebands, Carson’s rule, PLL demodulation & threshold effect',
  status: 'published',
  version: '1.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Investigate nonlinear constant-envelope frequency and phase modulation, Bessel spectral sidebands, wideband noise immunity, and phase-locked loop (PLL) / discriminator recovery.',
  prerequisites: ['Chapter 1: Analytic Signal & Instantaneous Phase', 'Chapter 2: Linear Modulation'],
  objectives: [
    {
      id: 'ch3-obj-1',
      code: 'LO-3.1',
      statement: 'Relate instantaneous phase θ(t) and instantaneous frequency fi(t) for FM and PM waveforms.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch3-obj-2',
      code: 'LO-3.2',
      statement: 'Compute narrowband vs. wideband FM spectra using Bessel functions Jn(β) and estimate transmission bandwidth via Carson’s rule.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch3-obj-3',
      code: 'LO-3.3',
      statement: 'Explain frequency discriminators, PLL tracking, and the FM threshold effect at low pre-detection SNR.',
      bloomLevel: 'analyze',
    },
  ],
  topicTitles: [
    'Frequency & Phase Modulation Principles',
    'Bessel Sidebands & Carson’s Rule',
    'Narrowband vs. Wideband FM',
    'FM Discriminators, PLL & Threshold Effect',
  ],
  topics: [
    {
      id: 'ch3-topic-1',
      slug: 'fm-bessel-and-carsons-rule',
      chapterId: 'dc-ch3',
      order: 1,
      title: 'FM, Bessel Sidebands & Carson’s Rule',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 24,
      introduction:
        'Unlike AM, Frequency and Phase Modulation keep transmitter envelope strictly constant while encoding the message in carrier zero-crossing timing. This nonlinear process trades extra RF bandwidth for dramatic resilience against channel noise and amplitude fading.',
      objectives: [
        {
          id: 'ch3-t1-obj1',
          code: 'LO-3.2a',
          statement: 'Apply Carson’s rule BT = 2(β + 1)fm and inspect Bessel sideband amplitudes Jn(β).',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 I/Q complex envelope'],
      concepts: [
        {
          id: 'ch3-c1',
          title: 'Constant Envelope & Bandwidth Expansion',
          summary: 'Increasing modulation index β = Δf / fm spreads constant carrier power Ac²/2 across many Bessel sidebands fc ± n fm.',
          whyItExists: 'Constant envelope signals allow nonlinear Class-C high-efficiency RF power amplifiers without amplitude distortion.',
          howItWorks: 'As β grows, J0(β) can vanish (carrier null!) while higher-order sidebands carry the signal power.',
          keyTakeaways: [
            'Narrowband FM (β << 1) occupies ≈ 2 fm bandwidth, resembling AM with quadrature sidebands.',
            'Wideband FM (β > 1) obeys Carson’s rule BT ≈ 2(β + 1)fm = 2(Δf + fm).',
            'Total FM power remains Ac²/2 regardless of β.',
          ],
        },
      ],
      theoryParagraphs: [
        'In Frequency Modulation, instantaneous frequency deviates linearly with the message: fi(t) = fc + kf m(t), so phase integrates the message. Defining peak frequency deviation Δf = kf max|m(t)| and modulation index β = Δf / fm for a tone at fm produces s(t) = Ac cos(2πfc t + β sin(2πfm t)).',
        'Expanding this cosine via Jacobi-Anger identity reveals infinite sidebands at fc ± n fm with amplitudes Ac Jn(β). Because Jn(β) decays rapidly for |n| > β + 1, Carson’s rule BT = 2(β + 1)fm captures ~98% of transmitted power.',
      ],
      equations: [
        {
          id: 'eq-fm-bessel',
          name: 'Single-Tone FM Bessel Expansion',
          latex: 's_{\\text{FM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta) \\cos\\big(2\\pi (f_c + n f_m) t\\big)',
          variables: [
            { symbol: '\\beta', meaning: 'FM modulation index Δf / fm' },
            { symbol: 'J_n(\\beta)', meaning: 'Bessel function of the first kind, order n' },
          ],
          assumptions: ['Single-tone sinusoidal message m(t) = Am cos(2πfmt)'],
          physicalInterpretation: 'Predicts exact sideband lines and carrier-null points (e.g. β ≈ 2.405 where J0 = 0).',
        },
        {
          id: 'eq-carson',
          name: 'Carson’s Bandwidth Rule',
          latex: 'B_T = 2(\\beta + 1) f_m = 2(\\Delta f + f_m)',
          variables: [
            { symbol: 'B_T', meaning: 'Approximate 98%-power transmission bandwidth', unit: 'Hz' },
            { symbol: '\\Delta f', meaning: 'Peak frequency deviation', unit: 'Hz' },
          ],
          assumptions: ['Valid across both narrowband (β << 1) and wideband (β >> 1) regimes'],
          physicalInterpretation: 'Quantifies the bandwidth expansion factor traded for FM noise immunity.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Total FM Power Conservation',
          explanation: 'Sum squared sideband powers using the Bessel identity J0²(β) + 2∑Jn²(β) = 1.',
          latex: 'P_{\\text{FM}} = \\frac{A_c^2}{2} \\sum_{n=-\\infty}^{\\infty} J_n^2(\\beta) = \\frac{A_c^2}{2}',
        },
      ],
      visualExplanationNote:
        'Adjust FM Modulation Index β below (try β = 2.4 to observe the carrier J0 vanish!) and compare the Carson bandwidth estimate against the live FFT.',
      simulation: {
        id: 'sim-ch3-fm',
        title: 'FM Bessel Spectrum & Carson Bandwidth Explorer',
        description: 'Sweep β from narrowband (0.4) to wideband (5.0) and inspect sidebands and quadrature demodulation.',
        presetMode: 'fm-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 2.4,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'FM Commercial Radio & Two-Way VHF Dispatch', role: '88–108 MHz FM broadcast uses Δf = 75 kHz and fm = 15 kHz (β = 5, BT ≈ 180–200 kHz) for high-fidelity stereo.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-1',
          title: 'Broadcast FM Carson Bandwidth',
          problemStatement: 'An FM broadcast station uses peak deviation Δf = 75 kHz for a maximum audio frequency fm = 15 kHz. Compute β and Carson bandwidth.',
          given: ['Δf = 75 kHz', 'fm = 15 kHz'],
          steps: [
            {
              label: 'Compute modulation index β',
              mathLatex: '\\beta = \\frac{\\Delta f}{f_m} = \\frac{75\\text{ kHz}}{15\\text{ kHz}} = 5.0',
              explanation: 'β = 5 places the link squarely in Wideband FM.',
            },
            {
              label: 'Apply Carson’s rule',
              mathLatex: 'B_T = 2(\\beta + 1) f_m = 2(6)(15\\text{ kHz}) = 180\\text{ kHz}',
              explanation: 'Fits comfortably inside the 200 kHz FM channel allocation.',
            },
          ],
          finalAnswer: 'β = 5.0, Carson Bandwidth BT = 180 kHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-1',
          myth: 'FM always occupies strictly twice the peak frequency deviation (2 Δf).',
          reality: 'Even when Δf is small (narrowband FM), sidebands still span at least 2 fm; Carson’s rule includes both 2(Δf + fm).',
          engineeringConsequence: 'Underestimating bandwidth by omitting +2fm causes severe adjacent-channel interference and sideband clipping.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-1',
          prompt: 'If message amplitude is doubled while message frequency fm stays constant, how do β and Carson bandwidth change in FM vs. PM?',
          hint: 'In FM, Δf ∝ Am; in PM, Δθ ∝ Am and Δf = kp Am fm.',
          solutionSummary: 'Both FM and PM double β / Δθ when Am doubles, increasing BT.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-1',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-1',
          type: 'numerical',
          prompt: 'An FM signal has Δf = 40 kHz and modulating tone fm = 10 kHz. What is its Carson bandwidth BT?',
          options: ['50 kHz', '80 kHz', '100 kHz', '120 kHz'],
          correctIndex: 2,
          explanation: 'BT = 2(Δf + fm) = 2(40 + 10) = 100 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Angle modulation preserves constant envelope Ac.',
        'Bessel functions Jn(β) govern sideband weights.',
        'Carson’s rule estimates occupied bandwidth BT = 2(β + 1)fm.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
  ],
};

export const chapter4Noise: ChapterModule = {
  id: 'dc-ch4',
  subjectId: 'digital-communications',
  number: 4,
  slug: 'noise-and-performance',
  title: 'Noise and Performance',
  subtitle: 'AWGN, signal and noise power, pre/post-detection SNR, figure of merit, and scheme comparisons',
  status: 'published',
  version: '1.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Quantify thermal and channel Additive White Gaussian Noise (AWGN), derive pre-detection and post-detection Signal-to-Noise Ratio, and compare AM, DSB-SC, SSB, and FM figures of merit.',
  prerequisites: ['Chapters 1–3', 'Probability & variance basics'],
  objectives: [
    {
      id: 'ch4-obj-1',
      code: 'LO-4.1',
      statement: 'Compute noise power N = N0 B across a receiver bandwidth B for white Gaussian noise with PSD N0/2.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch4-obj-2',
      code: 'LO-4.2',
      statement: 'Compare pre-detection SNR, post-detection SNR, and Figure of Merit (FoM) across DSB-SC, SSB, AM, and WBFM.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'AWGN & Noise Power Spectral Density',
    'Pre-Detection vs. Post-Detection SNR',
    'Figure of Merit Across Modulation Schemes',
    'Noise Performance Trade-Offs & FM Threshold',
  ],
  topics: [
    {
      id: 'ch4-topic-1',
      slug: 'awgn-snr-and-figure-of-merit',
      chapterId: 'dc-ch4',
      order: 1,
      title: 'AWGN, SNR & Modulation Figure of Merit',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Noise sets the ultimate limit on communication range and fidelity. By comparing post-detection SNR against a baseband reference SNR (Channel SNR γ = S_R / (N0 W)), the Figure of Merit exposes which modulation schemes resist noise best.',
      objectives: [
        {
          id: 'ch4-t1-obj1',
          code: 'LO-4.2a',
          statement: 'Calculate Figure of Merit FoM = SNR_O / SNR_C for AM, DSB-SC, SSB, and FM.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 2 AM Efficiency', 'Chapter 3 FM Carson Bandwidth'],
      concepts: [
        {
          id: 'ch4-c1',
          title: 'Channel SNR vs. Post-Detection SNR',
          summary: 'DSB-SC and SSB achieve FoM = 1, conventional AM suffers FoM = μ²/(2 + μ²) ≤ 1/3, while Wideband FM reaches FoM = 3β²/2 above threshold.',
          whyItExists: 'Link budget engineers must choose modulation based on available transmit power and channel bandwidth.',
          howItWorks: 'Because FM noise PSD after differentiation grows quadratically with frequency (f²), low-pass audio filtering suppresses most high-frequency noise, creating processing gain.',
          keyTakeaways: [
            'White noise has flat power spectral density N0/2 W/Hz across all frequencies.',
            'SSB and DSB-SC have identical ideal noise figure of merit (1.0).',
            'Wideband FM achieves huge SNR gain (∝ β²) above the ~10 dB threshold, then collapses rapidly below threshold.',
          ],
        },
      ],
      theoryParagraphs: [
        'Thermal motion of electrons in receiver front-ends introduces Additive White Gaussian Noise (AWGN) with constant two-sided power spectral density N0/2 (W/Hz). After passing through an ideal bandpass filter of bandwidth B, total noise power equals N0 B.',
        'To compare modulation schemes fairly, engineers evaluate the Figure of Merit: the ratio of receiver output SNR_O to the benchmark baseband SNR_C = S_R / (N0 W), where S_R is average received signal power and W is message bandwidth.',
      ],
      equations: [
        {
          id: 'eq-snr-c',
          name: 'Reference Channel SNR (Baseband Benchmark)',
          latex: '\\gamma = \\text{SNR}_C = \\frac{S_R}{N_0 W}',
          variables: [
            { symbol: 'S_R', meaning: 'Average received signal power', unit: 'W' },
            { symbol: 'N_0', meaning: 'Single-sided noise PSD', unit: 'W/Hz' },
            { symbol: 'W', meaning: 'Message bandwidth', unit: 'Hz' },
          ],
          assumptions: ['AWGN channel with flat PSD N0/2'],
          physicalInterpretation: 'Defines the maximum SNR achievable by transmitting baseband directly in bandwidth W.',
        },
        {
          id: 'eq-fom-fm',
          name: 'Wideband FM Post-Detection SNR (Above Threshold)',
          latex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2} \\beta^2 \\gamma \\quad \\text{(sinusoidal tone, } \\text{FoM} = \\frac{3}{2}\\beta^2\\text{)}',
          variables: [
            { symbol: '\\beta', meaning: 'FM modulation index' },
          ],
          assumptions: ['Pre-detection SNR well above threshold (~10–12 dB)'],
          physicalInterpretation: 'Demonstrates quadratic SNR improvement with bandwidth expansion β.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'AM Figure of Merit Penalty',
          explanation: 'In AM, only fraction μ²/(2 + μ²) of received power SR carries the message, while coherent demodulation preserves baseband SNR scaling.',
          latex: '\\text{FoM}_{\\text{AM}} = \\frac{\\text{SNR}_{O,\\text{AM}}}{\\gamma} = \\frac{\\mu^2}{2 + \\mu^2} \\le \\frac{1}{3}',
        },
      ],
      visualExplanationNote:
        'Enable AWGN below and sweep Channel SNR down from 25 dB to 4 dB to observe pre-detection vs. post-detection SNR degradation.',
      simulation: {
        id: 'sim-ch4-awgn',
        title: 'AWGN Channel & SNR Degradation Lab',
        description: 'Measure real-time Signal Power, Noise Power, Pre-Detection SNR, and Post-Detection SNR.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 12,
        },
      },
      practicalApplications: [
        { system: 'Deep-Space & Satellite Downlinks', role: 'Engineers trade abundant bandwidth for power efficiency using wideband angle modulation and coding.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-1',
          title: 'Comparing DSB-SC vs. WBFM Output SNR',
          problemStatement: 'A link has channel SNR γ = 20 dB (100 linear). Compare output SNR for DSB-SC and FM with β = 4.',
          given: ['γ = 100 (20 dB)', 'β = 4'],
          steps: [
            {
              label: 'DSB-SC Figure of Merit = 1',
              mathLatex: '\\text{SNR}_{O,\\text{DSB-SC}} = 1 \\times 100 = 20\\text{ dB}',
              explanation: 'DSB-SC matches baseband benchmark SNR.',
            },
            {
              label: 'WBFM with β = 4',
              mathLatex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}(4)^2 (100) = 2400 \\approx 33.8\\text{ dB}',
              explanation: 'FM delivers a +13.8 dB SNR gain over DSB-SC.',
            },
          ],
          finalAnswer: 'DSB-SC: 20 dB; WBFM (β=4): 33.8 dB (+13.8 dB gain).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-1',
          myth: 'SSB outperforms DSB-SC in output SNR because it uses half the bandwidth.',
          reality: 'SSB halves both signal sideband power (if carrier amplitude fixed) or, at equal received power SR, yields the exact same output SNR as DSB-SC (FoM = 1).',
          engineeringConsequence: 'Choose SSB over DSB-SC for spectral efficiency (50% bandwidth), not for SNR gain.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-1',
          prompt: 'Calculate the Figure of Merit for conventional AM operating at μ = 0.5.',
          hint: 'Use FoM = μ² / (2 + μ²).',
          solutionSummary: 'FoM = 0.25 / 2.25 = 1/9 ≈ 0.111 (-9.54 dB penalty).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-1',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-1',
          type: 'conceptual',
          prompt: 'For equal received signal power SR and AWGN PSD N0/2, how do ideal coherent DSB-SC and SSB compare in output SNR?',
          options: [
            'SSB is 3 dB better',
            'DSB-SC is 3 dB better',
            'They achieve the exact same output SNR (FoM = 1)',
            'Neither can operate in AWGN',
          ],
          correctIndex: 2,
          explanation: 'Both DSB-SC and SSB achieve Figure of Merit = 1.0 when compared at equal average received power SR.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'AWGN power scales linearly with filter bandwidth N = N0 B.',
        'Figure of Merit normalizes output SNR against baseband benchmark γ.',
        'FM exchanges wider bandwidth for quadratic SNR gain above threshold.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
  ],
};
