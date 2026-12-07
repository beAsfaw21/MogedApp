import type { ChapterModule } from '../../types/curriculum';

export const chapter2AM: ChapterModule = {
  id: 'dc-ch2',
  subjectId: 'digital-communications',
  number: 2,
  slug: 'amplitude-modulation',
  title: 'Amplitude Modulation',
  subtitle: 'Conventional AM, over-modulation, DSB-SC, SSB, VSB, envelope and coherent detection',
  status: 'published',
  version: '1.1.0',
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
    'DSB-SC (Double-Sideband Suppressed Carrier)',
    'SSB (Single-Sideband Modulation)',
    'VSB (Vestigial Sideband Modulation)',
    'Conventional AM vs DSB-SC vs SSB vs VSB',
  ],
  topics: [
    {
      id: 'ch2-topic-1',
      slug: 'conventional-am-and-overmodulation',
      chapterId: 'dc-ch2',
      order: 1,
      title: 'Conventional AM & Modulation Index',
      status: 'published',
      version: '1.1.0',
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
        'Push the AM Modulation Index slider past μ = 1.0 below and watch the demodulated envelope fold upward while Output SINAD drops sharply.',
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
          demodulationScheme: 'envelope',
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
          prompt: 'A Conventional AM transmitter outputs 12 kW total power using single-tone modulation at μ = 0.6. Find the carrier power Pc, total sideband power Psb, and efficiency η.',
          hint: 'Use Pc = P_total / (1 + μ²/2) and η = μ² / (2 + μ²).',
          solutionSummary: 'Pc = 12 / 1.18 = 10.17 kW; Psb = 1.83 kW; η = 15.25%.',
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
        'Conventional AM adds a strong unmodulated carrier to enable simple diode envelope detection.',
        'Over-modulation (μ > 1) causes envelope folding distortion.',
        'Bandwidth equals 2W for a baseband message of bandwidth W, and single-tone efficiency is μ²/(2 + μ²).',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch2-topic-2',
      slug: 'double-sideband-suppressed-carrier',
      chapterId: 'dc-ch2',
      order: 2,
      title: 'DSB-SC (Double-Sideband Suppressed Carrier)',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 24,
      introduction:
        'Double-Sideband Suppressed-Carrier (DSB-SC) modulation multiplies the zero-mean baseband message m(t) directly by a high-frequency carrier cos(2πfc t). Because no unmodulated carrier term is added, 100% of transmitted power resides in the upper and lower sidebands, requiring synchronous coherent demodulation at the receiver.',
      objectives: [
        {
          id: 'ch2-t2-obj1',
          code: 'LO-2.2a',
          statement: 'Formulate DSB-SC signals in time and frequency and verify 100% modulation power efficiency across symmetric sidebands spanning 2W.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch2-t2-obj2',
          code: 'LO-2.2b',
          statement: 'Derive coherent synchronous demodulation and quantify cos(Δφ) attenuation and quadrature nulling under local oscillator phase or frequency offsets.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Chapter 1 Fourier Shift Property'],
      concepts: [
        {
          id: 'ch2-c2a',
          title: 'Suppressed-Carrier Mixing & Phase Reversals',
          summary: 'Multiplying m(t) directly by cos(2πfc t) shifts the message spectrum equally to ±fc with zero spectral impulse at fc.',
          whyItExists: 'Dedicates 100% of transmitter RF power strictly to message-bearing sidebands.',
          howItWorks: 'Whenever m(t) crosses zero from positive to negative, the RF carrier undergoes an instantaneous 180° phase flip. Coherent multiplication by 2 cos(2πfc t + Δφ) followed by a low-pass filter recovers m(t) cos(Δφ).',
          keyTakeaways: [
            'DSB-SC occupies RF bandwidth B = 2W centered at fc with zero carrier spike.',
            '100% of transmitted RF power carries signal information.',
            'Local oscillator phase offset Δφ scales recovered amplitude by cos(Δφ), causing a complete null at Δφ = ±90°.',
          ],
        },
        {
          id: 'ch2-c2b',
          title: 'Costas Loop Carrier Synchronization',
          summary: 'Because no pilot carrier exists at fc, DSB-SC receivers use I/Q feedback loops such as the Costas loop to lock local oscillator phase.',
          whyItExists: 'Prevents quadrature nulling and slow amplitude beating caused by oscillator frequency drift Δf.',
          howItWorks: 'In-phase and quadrature mixers multiply the incoming DSB-SC signal against cos and sin VCO outputs; multiplying both baseband branches generates an error voltage proportional to sin(2Δφ) that steers Δφ → 0°.',
          keyTakeaways: [
            'Frequency offset Δf causes slow cyclic amplitude beating y(t) = Ac m(t) cos(2π Δf t + Δφ).',
            'Phase-locking keeps |Δφ| small so signal power stays near maximum.',
          ],
        },
      ],
      theoryParagraphs: [
        'In Double-Sideband Suppressed-Carrier (DSB-SC) modulation, the transmitter forms the product s_DSB(t) = Ac m_norm(t) cos(2πfc t). Taking the Fourier transform gives S_DSB(f) = (Ac/2)[M_norm(f − fc) + M_norm(f + fc)], translating the baseband spectrum symmetrically around ±fc over a total occupied bandwidth of 2W without any carrier delta at fc.',
        'Recovering m(t) from DSB-SC requires a synchronous (coherent) receiver that multiplies r(t) by a locally generated oscillator 2 cos(2π(fc + Δf)t + Δφ) and passes the product through a baseband low-pass filter to reject the 2fc sum component. The recovered baseband signal equals y(t) = Ac m_norm(t) cos(2π Δf t + Δφ). When Δf = 0 and Δφ = 0°, exact distortion-free recovery occurs; at Δφ = 90°, cos(90°) = 0 produces total quadrature nulling.',
      ],
      equations: [
        {
          id: 'eq-dsb-sc',
          name: 'DSB-SC Time & Frequency Representation',
          latex: 's_{\\text{DSB-SC}}(t) = A_c m_{\\text{norm}}(t) \\cos(2\\pi f_c t) \\iff S_{\\text{DSB}}(f) = \\frac{A_c}{2}\\big[M_{\\text{norm}}(f-f_c) + M_{\\text{norm}}(f+f_c)\\big]',
          variables: [
            { symbol: 'A_c', meaning: 'Peak carrier scale factor', unit: 'V' },
            { symbol: 'm_{\\text{norm}}(t)', meaning: 'Normalized zero-mean baseband message signal' },
            { symbol: 'f_c', meaning: 'Suppressed carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['Zero-mean message eliminates any residual carrier tone', 'fc > W'],
          physicalInterpretation: 'Allocates 100% of RF energy into upper and lower sidebands across bandwidth 2W.',
        },
        {
          id: 'eq-dsb-coherent-rx',
          name: 'Coherent DSB-SC Recovery & LO Offset Effect',
          latex: 'y_{\\text{DSB}}(t) = \\text{LPF}\\big\\{s_{\\text{DSB}}(t)\\cdot 2\\cos(2\\pi (f_c + \\Delta f)t + \\Delta\\phi)\\big\\} = A_c m_{\\text{norm}}(t)\\cos(2\\pi \\Delta f\\, t + \\Delta\\phi)',
          variables: [
            { symbol: '\\Delta f', meaning: 'Local oscillator frequency offset', unit: 'Hz' },
            { symbol: '\\Delta\\phi', meaning: 'Local oscillator phase error', unit: 'rad' },
          ],
          assumptions: ['LPF cutoff W < f_LPF < 2fc − W'],
          physicalInterpretation: 'Phase error scales output by cos(Δφ) with complete null at ±90°; nonzero Δf creates cyclic amplitude beating.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Coherent Mixer & Low-Pass Filter Derivation',
          explanation: 'Multiply DSB-SC by 2 cos(ωc t + Δφ), apply 2 cos(A)cos(B) = cos(A−B) + cos(A+B), and low-pass filter out the 2fc component.',
          latex: '2 A_c m_n(t)\\cos(\\omega_c t)\\cos(\\omega_c t + \\Delta\\phi) = A_c m_n(t)\\big[\\cos(\\Delta\\phi) + \\cos(2\\omega_c t + \\Delta\\phi)\\big] \\xrightarrow{\\text{LPF}} A_c m_n(t)\\cos(\\Delta\\phi)',
        },
      ],
      visualExplanationNote:
        'Explore the DSB-SC lab below: adjust carrier frequency fc manually, observe the absent carrier spike at fc on the FFT spectrum, and sweep LO Phase Sync Error Δφ toward 90° to verify the cos(Δφ) quadrature null.',
      simulation: {
        id: 'sim-ch2-dsbsc',
        title: 'DSB-SC Modulator & Coherent Synchronization Lab',
        description: 'Inspect suppressed-carrier spectrum, manual fc tuning, and coherent LO phase error Δφ.',
        presetMode: 'dsb-sc',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'dsb-sc',
          demodulationScheme: 'coherent',
          localOscPhaseErrorDeg: 0,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Balanced Ring Modulators & Costas-Loop Links', role: 'Used in telemetry transceivers and quadrature carrier legs where maximum power efficiency per watt is essential.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-2',
          title: 'Coherent DSB-SC Loss Under 60° Phase Error & Crystal Drift',
          problemStatement: 'A 100 MHz DSB-SC coherent receiver operates with a fixed Δφ = 60° local oscillator phase error. Find the recovered output voltage scaling and power loss in dB.',
          given: ['Δφ = 60°', 'Δf = 0 Hz'],
          steps: [
            {
              label: 'Evaluate coherent voltage attenuation factor',
              mathLatex: '\\cos(\\Delta\\phi) = \\cos(60^\\circ) = 0.5',
              explanation: 'Demodulated voltage drops to 50% of ideal synchronized peak.',
            },
            {
              label: 'Compute output power loss in decibels',
              mathLatex: '\\text{Power Loss} = 20\\log_{10}(0.5) = -6.02\\text{ dB}',
              explanation: 'Halving voltage reduces recovered baseband power by a factor of 4.',
            },
          ],
          finalAnswer: 'Voltage scale = 0.5; recovered baseband power drops by 6.02 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-2',
          myth: 'Suppressing the carrier removes critical information needed to reconstruct the baseband waveform.',
          reality: 'An unmodulated carrier carries zero message information; 100% of message energy is contained inside the upper and lower sidebands.',
          engineeringConsequence: 'Receivers simply recover carrier phase locally using a Costas loop or squaring loop before synchronous mixing.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-2',
          prompt: 'How tightly must local oscillator phase error |Δφ| be held in a DSB-SC receiver so coherent output power stays within 0.5 dB of ideal?',
          hint: 'Solve 20 log10(cos Δφ) ≥ −0.5 dB.',
          solutionSummary: 'cos(Δφ) ≥ 10^(-0.025) = 0.9441, requiring |Δφ| ≤ 19.25°.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-2',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-2',
          type: 'numerical',
          prompt: 'If a coherent DSB-SC receiver has a local oscillator phase error Δφ = 60° (with Δf = 0), by what factor is recovered baseband signal power reduced?',
          options: ['1/2 (-3 dB)', '1/4 (-6 dB)', '1/8 (-9 dB)', 'Complete null (0)'],
          correctIndex: 1,
          explanation: 'Output voltage scales by cos(60°) = 0.5, so baseband power scales by (0.5)² = 1/4 (−6.02 dB).',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'DSB-SC multiplies m(t) directly by cos(2πfc t), dedicating 100% of transmit power to sidebands across 2W.',
        'Carrier phase flips 180° at message zero crossings, requiring coherent LO synchronization.',
        'LO phase error Δφ scales output by cos(Δφ), reaching a quadrature null at Δφ = ±90°.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch2-topic-3',
      slug: 'single-sideband-modulation',
      chapterId: 'dc-ch2',
      order: 3,
      title: 'SSB (Single-Sideband Modulation)',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 24,
      introduction:
        'For any real baseband signal m(t), the upper and lower frequency sidebands around fc are conjugate mirror images carrying identical information. Single-Sideband (SSB) modulation transmits only one sideband—either Upper (USB) or Lower (LSB)—cutting occupied RF bandwidth strictly down to W while maintaining 100% power efficiency.',
      objectives: [
        {
          id: 'ch2-t3-obj1',
          code: 'LO-2.3a',
          statement: 'Derive the Hilbert phasing equations for SSB-USB and SSB-LSB and verify exact cancellation of the unwanted sideband.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch2-t3-obj2',
          code: 'LO-2.3b',
          statement: 'Analyze spectral occupancy [fc, fc + W] / [fc − W, fc] and the impact of receiver frequency/phase offsets on coherent SSB recovery.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 Hilbert Transform & Analytic Signals'],
      concepts: [
        {
          id: 'ch2-c3a',
          title: 'Hilbert Quadrature Phasing & Sideband Filtering',
          summary: 'Combining m(t) cos(ωc t) with ∓ m̂(t) sin(ωc t) constructively reinforces one sideband and cancels the other identically.',
          whyItExists: 'Halves RF spectrum consumption to W Hz, doubling the number of voice or telemetry channels inside congested spectrum.',
          howItWorks: 'Because the Hilbert transform shifts positive frequencies by −90°, subtracting the quadrature term eliminates all frequencies below fc (yielding USB), while adding eliminates frequencies above fc (yielding LSB).',
          keyTakeaways: [
            'SSB-USB occupies [fc, fc + W]; SSB-LSB occupies [fc − W, fc], both with bandwidth B = W.',
            'Zero carrier component is transmitted (100% sideband power efficiency).',
            'SSB requires signals with minimal energy near 0 Hz (such as 300–3400 Hz speech) so sideband transitions are physically realizable.',
          ],
        },
        {
          id: 'ch2-c3b',
          title: 'Coherent SSB Reception & Frequency Offset Pitch Shift',
          summary: 'Multiplying SSB by cos(2π(fc + Δf)t + Δφ) and low-pass filtering recovers the baseband spectrum shifted by Δf.',
          whyItExists: 'Even small oscillator frequency errors warp speech harmonics linearly rather than simply scaling amplitude.',
          howItWorks: 'A phase offset Δφ mixes m(t) cos(Δφ) with m̂(t) sin(Δφ), distorting time-domain shape without collapsing total RMS power; a frequency offset Δf shifts every tone by Δf Hz.',
          keyTakeaways: [
            'SSB does not suffer a complete quadrature null at Δφ = 90° because m̂(t) retains full signal power.',
            'Speech links tolerate tiny Δφ errors well but require tight frequency stability Δf ≲ ±10 Hz.',
          ],
        },
      ],
      theoryParagraphs: [
        'A real signal m(t) has conjugate-symmetric spectrum M(−f) = M*(f). Consequently, shifting M(f) to ±fc creates redundant upper and lower frequency bands on either side of the carrier. Single-Sideband (SSB) transmitters eliminate this redundancy either by passing the signal through a steep crystal/SAW bandpass filter or by using Hartley/Weaver quadrature phasing with the Hilbert transform m̂(t): s_SSB(t) = Ac [m_norm(t) cos(2πfc t) ∓ m̂_norm(t) sin(2πfc t)].',
        'For SSB-USB (minus sign), all spectral energy resides strictly inside [fc, fc + W] (and symmetric negative bands), giving minimum analog transmission bandwidth B = W. Coherent demodulation translates the surviving sideband directly back to baseband [0, W]. Because practical phase shifters and filters require a finite transition width around fc, SSB works best on bandpass messages like telephone/HF speech (300–3400 Hz) that naturally avoid DC.',
      ],
      equations: [
        {
          id: 'eq-ssb-hilbert',
          name: 'SSB Hilbert Phasing Equations (USB & LSB)',
          latex: 's_{\\text{SSB}}(t) = A_c\\big[m_{\\text{norm}}(t)\\cos(2\\pi f_c t) \\mp \\hat{m}_{\\text{norm}}(t)\\sin(2\\pi f_c t)\\big]',
          variables: [
            { symbol: '\\hat{m}_{\\text{norm}}(t)', meaning: 'Hilbert transform (−90° phase shift) of normalized message' },
            { symbol: 'f_c', meaning: 'Reference suppressed carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['Minus sign selects Upper Sideband (USB); plus sign selects Lower Sideband (LSB)'],
          physicalInterpretation: 'Quadrature interference cancels one sideband identically, compressing occupied bandwidth to B = W.',
        },
        {
          id: 'eq-ssb-lo-err',
          name: 'Coherent SSB Output with Phase Offset',
          latex: 'y_{\\text{SSB}}(t) = A_c\\big[m_{\\text{norm}}(t)\\cos(\\Delta\\phi) \\mp \\hat{m}_{\\text{norm}}(t)\\sin(\\Delta\\phi)\\big]',
          variables: [
            { symbol: '\\Delta\\phi', meaning: 'Local oscillator phase offset', unit: 'rad' },
          ],
          assumptions: ['Zero frequency error (Δf = 0); minus for USB, plus for LSB'],
          physicalInterpretation: 'Phase error introduces phase distortion via Hilbert mixing while keeping average power constant.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Cancellation of the Lower Sideband for a Cosine Tone',
          explanation: 'Set m_norm(t) = cos(2πfm t), whose Hilbert transform is m̂_norm(t) = sin(2πfm t). Substitute into the USB equation.',
          latex: 's_{\\text{USB}}(t) = A_c\\big[\\cos(\\omega_m t)\\cos(\\omega_c t) - \\sin(\\omega_m t)\\sin(\\omega_c t)\\big] = A_c\\cos\\big(2\\pi(f_c + f_m)t\\big)',
        },
      ],
      visualExplanationNote:
        'Toggle between Upper Sideband (fc + fm) and Lower Sideband (fc − fm) and adjust Carrier Frequency fc manually below: verify on the FFT spectrum that only a single sideband spike survives.',
      simulation: {
        id: 'sim-ch2-ssb',
        title: 'SSB-USB / SSB-LSB Hilbert Sideband Lab',
        description: 'Inspect quadrature sideband cancellation, manual fc adjustment, and single-sideband spectral compression.',
        presetMode: 'ssb-usb',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 64,
          amplitude: 1.0,
          modulationScheme: 'ssb-usb',
          demodulationScheme: 'coherent',
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'HF Aviation, Maritime Voice & FDM Trunking', role: 'Packs twice as many 3 kHz speech channels into crowded shortwave and microwave bands with zero carrier waste.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-3',
          title: 'Single-Sideband Channel Allocation in FDM',
          problemStatement: 'An HF/microwave allocation spans 360 kHz total bandwidth. Each voice message is bandlimited to W = 4 kHz with a 0.5 kHz guard band between adjacent SSB channels. How many independent SSB channels fit?',
          given: ['B_total = 360 kHz', 'W = 4 kHz', 'Guard band = 0.5 kHz'],
          steps: [
            {
              label: 'Compute bandwidth per SSB channel',
              mathLatex: 'B_{\\text{ch,SSB}} = W + B_{\\text{guard}} = 4\\text{ kHz} + 0.5\\text{ kHz} = 4.5\\text{ kHz}',
              explanation: 'Each SSB transmission requires only W = 4 kHz plus guard spacing.',
            },
            {
              label: 'Divide total allocation by per-channel spacing',
              mathLatex: 'N_{\\text{channels}} = \\left\\lfloor \\frac{360\\text{ kHz}}{4.5\\text{ kHz}} \\right\\rfloor = 80\\text{ channels}',
              explanation: 'Minimal spectral footprint permits 80 simultaneous channels.',
            },
          ],
          finalAnswer: '80 independent SSB voice channels fit inside the 360 kHz band.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-3',
          myth: 'Discarding one of the two sidebands throws away half of the message waveform’s information.',
          reality: 'Because m(t) is real-valued, its upper and lower sidebands are exact complex conjugates; a single sideband preserves 100% of the message completely.',
          engineeringConsequence: 'Coherent detection reconstructs m(t) faithfully from just one sideband as long as the low-frequency gap near fc is respected.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-3',
          prompt: 'Derive s_LSB(t) when m(t) = cos(2πfm t) using s_LSB(t) = Ac[m(t) cos(ωc t) + m̂(t) sin(ωc t)].',
          hint: 'Substitute m̂(t) = sin(2πfm t) and apply cos(A − B) = cos A cos B + sin A sin B.',
          solutionSummary: 's_LSB(t) = Ac cos(2π(fc − fm)t), isolating the lower sideband.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-3',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-3',
          type: 'numerical',
          prompt: 'An SSB-USB transmitter sends a 3 kHz tone at fm = 3 kHz on a reference carrier fc = 1200 kHz. At what frequency does the transmitted spectral line appear?',
          options: ['1197 kHz', '1200 kHz', '1203 kHz', 'Both 1197 kHz and 1203 kHz'],
          correctIndex: 2,
          explanation: 'SSB-USB cancels both the carrier (1200 kHz) and lower sideband (1197 kHz), transmitting strictly at fc + fm = 1203 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'SSB eliminates both the carrier and one redundant sideband, achieving minimum bandwidth B = W.',
        'Hilbert quadrature phasing cancels the unwanted sideband via cos/sin combination.',
        'Best suited to signals without strong DC/very-low-frequency spectral components.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-4',
      slug: 'vestigial-sideband-modulation',
      chapterId: 'dc-ch2',
      order: 4,
      title: 'VSB (Vestigial Sideband Modulation)',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 22,
      introduction:
        'Broadband waveforms such as television video and high-speed baseband pulses carry vital energy right down to 0 Hz (DC), making an infinitely sharp filter cutoff at fc physically impossible. Vestigial Sideband (VSB) modulation resolves this by passing one complete sideband plus a controlled, odd-symmetric vestige fv of the opposite sideband across fc.',
      objectives: [
        {
          id: 'ch2-t4-obj1',
          code: 'LO-2.4a',
          statement: 'State and verify the VSB complementary odd-symmetry filter condition H(fc + f) + H(fc − f) = 1 for |f| ≤ fv.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch2-t4-obj2',
          code: 'LO-2.4b',
          statement: 'Compute VSB occupied bandwidth B = W + fv and trace distortion-free coherent recovery across the vestigial transition.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 Fourier Transforms & Filtering'],
      concepts: [
        {
          id: 'ch2-c4a',
          title: 'Odd-Symmetric Vestigial Filter Shaping',
          summary: 'A gradual roll-off filter across [fc − fv, fc + fv] replaces an unphysical brick-wall transition at fc without introducing baseband distortion.',
          whyItExists: 'Video sync pulses and baseband data carry essential DC and low-frequency energy that cannot tolerate sharp filter roll-offs near fc.',
          howItWorks: 'As frequencies just above fc experience partial attenuation by the filter slope, corresponding mirror frequencies just below fc survive in the vestige so their sum after coherent mixing equals exactly 1.',
          keyTakeaways: [
            'VSB occupied bandwidth equals B = W + fv, where fv is the vestigial transition width.',
            'Filter symmetry H(fc + f) + H(fc − f) = 1 for |f| ≤ fv guarantees flat baseband frequency response.',
            'Coherent demodulation followed by an ideal LPF at W reconstructs m(t) without DC loss.',
          ],
        },
      ],
      theoryParagraphs: [
        'Generating a vestigial sideband signal begins by modulating m(t) onto cos(2πfc t) and passing the modulated spectrum through a bandpass shaping filter H_VSB(f) whose upper passband covers [fc + fv, fc + W] at unity gain and tapers smoothly down across the vestige zone [fc − fv, fc + fv] to zero below fc − fv.',
        'When the received VSB signal is coherently multiplied by 2 cos(2πfc t) and low-pass filtered to bandwidth W, the positive-frequency contribution at baseband frequency f sums two terms: H_VSB(fc + f) M(f) from the main sideband and H_VSB(fc − f) M(f) from the vestige. Ensuring complementary odd symmetry H_VSB(fc + f) + H_VSB(fc − f) = 1 across |f| ≤ fv forces the net transfer function to unity at every frequency—preserving DC and sharp pulse edges cleanly.',
      ],
      equations: [
        {
          id: 'eq-vsb-symmetry',
          name: 'VSB Complementary Filter Symmetry Condition',
          latex: 'H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f) = 1 \\quad \\text{for } |f| \\le f_v',
          variables: [
            { symbol: 'H_{\\text{VSB}}(f)', meaning: 'Vestigial sideband shaping filter frequency response' },
            { symbol: 'f_v', meaning: 'Vestigial roll-off width', unit: 'Hz' },
          ],
          assumptions: ['Coherent synchronous detection followed by baseband LPF of cutoff W'],
          physicalInterpretation: 'Attenuation on one side of fc is exactly compensated by the surviving vestige on the opposite side.',
        },
        {
          id: 'eq-vsb-bandwidth',
          name: 'VSB Occupied Transmission Bandwidth & Time Representation',
          latex: 'B_{\\text{VSB}} = W + f_v, \\qquad s_{\\text{VSB}}(t) = A_c\\big[m_{\\text{norm}}(t)\\cos(2\\pi f_c t) - \\tilde{m}_{q}(t)\\sin(2\\pi f_c t)\\big]',
          variables: [
            { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
            { symbol: '\\tilde{m}_q(t)', meaning: 'Quadrature component shaped by H_q(f) = j[H(f + fc) − H(f − fc)]' },
          ],
          assumptions: ['H_VSB(f) = 0 for |f| > fc + W and |f| < fc − fv'],
          physicalInterpretation: 'Achieves compact spectral occupancy W + fv while supporting smooth physical filters and DC preservation.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Verifying Distortionless Baseband Reconstruction',
          explanation: 'Coherently mix S_VSB(f) = (Ac/2) H_VSB(f)[M(f − fc) + M(f + fc)] with cos(2πfc t) and retain |f| ≤ W.',
          latex: 'Y(f) = \\frac{A_c}{2}\\big[H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f)\\big] M(f) = \\frac{A_c}{2} M(f)',
        },
      ],
      visualExplanationNote:
        'Inspect the VSB lab below: tune Carrier Frequency fc manually and toggle between Sine, Triangle, Square, and Rectangular Pulse waveforms to see the smooth vestigial transition around fc preserving DC and sharp pulses after coherent recovery.',
      simulation: {
        id: 'sim-ch2-vsb',
        title: 'Vestigial Sideband (VSB) Shaping & Recovery Lab',
        description: 'Inspect VSB spectral shaping around fc, manual carrier frequency control, and coherent baseband reconstruction.',
        presetMode: 'vsb-modulation',
        defaultParams: {
          waveform: 'pulse',
          frequencyHz: 48,
          amplitude: 1.0,
          modulationScheme: 'vsb',
          demodulationScheme: 'coherent',
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'ATSC 8-VSB Digital Television & Broadcast Video', role: 'Preserves low-frequency luminance, sync, and multi-level data pulses inside a standardized 6 MHz RF channel.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-4',
          title: 'Calculating Broadcast VSB Channel Bandwidth',
          problemStatement: 'A composite video signal has maximum baseband bandwidth W = 4.5 MHz. If the vestigial shaping filter rolls off linearly over fv = 0.75 MHz around fc, find the total VSB RF bandwidth.',
          given: ['W = 4.5 MHz', 'fv = 0.75 MHz'],
          steps: [
            {
              label: 'Apply VSB bandwidth formula B = W + fv',
              mathLatex: 'B_{\\text{VSB}} = 4.5\\text{ MHz} + 0.75\\text{ MHz} = 5.25\\text{ MHz}',
              explanation: 'Adding audio subcarrier and guard bands yields the standard 6 MHz television channel.',
            },
          ],
          finalAnswer: 'Total VSB video RF bandwidth = 5.25 MHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-4',
          myth: 'The partial vestige around fc in VSB distorts low-frequency components after demodulation.',
          reality: 'Because H_VSB(fc + f) + H_VSB(fc − f) = 1 across |f| ≤ fv, the upper- and lower-sideband contributions add back to flat unity gain at baseband.',
          engineeringConsequence: 'Filter design must enforce exact odd symmetry at the −6 dB (0.5 amplitude) crossover point fc.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-4',
          prompt: 'If a VSB filter has magnitude 0.72 at fc + 150 kHz (inside the vestigial band), what must its magnitude be at fc − 150 kHz for distortionless coherent recovery?',
          hint: 'Use H(fc + f) + H(fc − f) = 1.',
          solutionSummary: 'H(fc − 150 kHz) = 1 − 0.72 = 0.28.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-4',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-4',
          type: 'numerical',
          prompt: 'A baseband signal with W = 50 kHz is transmitted using VSB with vestige transition width fv = 10 kHz. What is the occupied VSB transmission bandwidth?',
          options: ['40 kHz', '50 kHz', '60 kHz', '100 kHz'],
          correctIndex: 2,
          explanation: 'VSB transmits one full sideband (W = 50 kHz) plus the vestige (fv = 10 kHz), giving B = W + fv = 60 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'VSB transmits one full sideband plus a small vestige fv to handle baseband messages with DC/low-frequency content.',
        'Odd filter symmetry H(fc + f) + H(fc − f) = 1 guarantees flat distortionless reconstruction.',
        'Occupied VSB bandwidth equals B = W + fv.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-5',
      slug: 'am-family-comparison',
      chapterId: 'dc-ch2',
      order: 5,
      title: 'Conventional AM vs DSB-SC vs SSB vs VSB',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 25,
      introduction:
        'Now that you have studied Conventional AM, DSB-SC, SSB, and VSB individually, bring all four linear amplitude modulation techniques side by side. Every architectural choice trades transmitter power efficiency, occupied RF bandwidth, low-frequency fidelity, noise behavior, and receiver synchronization complexity.',
      objectives: [
        {
          id: 'ch2-t5-obj1',
          code: 'LO-2.5a',
          statement: 'Compare Conventional AM, DSB-SC, SSB, and VSB across bandwidth (2W, 2W, W, W + vestigial), power efficiency, transmitted spectral components, and hardware complexity.',
          bloomLevel: 'evaluate',
        },
        {
          id: 'ch2-t5-obj2',
          code: 'LO-2.5b',
          statement: 'Select and justify the optimal AM-family scheme given real constraints on spectrum, power budget, DC content, and receiver count.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topics 2.1–2.4: AM, DSB-SC, SSB, and VSB'],
      concepts: [
        {
          id: 'ch2-c5a',
          title: 'Power vs. Bandwidth vs. Hardware Complexity Matrix',
          summary: 'No single AM technique dominates every metric: Conventional AM optimizes receiver simplicity, DSB-SC removes carrier overhead, SSB minimizes bandwidth, and VSB preserves DC with near-SSB efficiency.',
          whyItExists: 'System architects must match modulation structure to physical link constraints—one broadcast tower vs. millions of radios, power-starved sensors, congested HF voice bands, or broadband video.',
          howItWorks: 'Conventional AM retains a carrier + two sidebands (2W); DSB-SC strips the carrier (2W); SSB prunes one sideband (W); VSB retains one sideband plus a controlled vestige (W + fv).',
          keyTakeaways: [
            'Bandwidth hierarchy: SSB (W) < VSB (W + fv) < DSB-SC (2W) = Conventional AM (2W).',
            'Power efficiency: DSB-SC, SSB, and VSB reach ~100% sideband efficiency vs. ≤ 33.3% (single-tone) for Conventional AM.',
            'Conventional AM works with cheap diode envelope detectors; DSB-SC, SSB, and VSB require synchronous coherent carrier recovery.',
          ],
        },
      ],
      theoryParagraphs: [
        'Each member of the amplitude modulation family solves a specific engineering bottleneck. Conventional AM transmits carrier plus two sidebands (2W) so millions of inexpensive broadcast receivers can recover audio using a passive diode and RC network, provided μ ≤ 1. DSB-SC discards the carrier (2W) to achieve 100% power efficiency, shifting synchronization to a coherent receiver.',
        'SSB cuts bandwidth in half (W) by removing both carrier and one mirror sideband via Hilbert phasing or crystal filtering, ideal for voice channels with natural low-frequency gaps. VSB restores low-frequency and DC fidelity for video and pulse waveforms by shaping a complementary vestige across fc (W + fv). Evaluate all four live under identical message, carrier, and noise conditions below.',
      ],
      equations: [
        {
          id: 'eq-am-family-bw',
          name: 'AM Family Bandwidth & Efficiency Summary',
          latex: 'B_{\\text{AM}} = B_{\\text{DSB-SC}} = 2W, \\quad B_{\\text{SSB}} = W, \\quad B_{\\text{VSB}} = W + f_v',
          variables: [
            { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
            { symbol: 'f_v', meaning: 'VSB vestigial transition width', unit: 'Hz' },
          ],
          assumptions: ['Single-tone or bandlimited baseband message of width W'],
          physicalInterpretation: 'SSB achieves the 50% minimum spectral footprint; VSB adds only fv to preserve DC and realizable filter transitions.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Comparing Ideal AWGN Figure of Merit Across AM Schemes',
          explanation: 'Compute post-detection SNR_O relative to baseband benchmark γ = S_R / (N0 W) assuming matched coherent detection where applicable.',
          latex: '\\text{FoM}_{\\text{AM}} = \\frac{\\mu^2 P_{m_n}}{1 + \\mu^2 P_{m_n}} \\le \\frac{1}{3}\\text{ (tone)}, \\qquad \\text{FoM}_{\\text{DSB-SC}} = \\text{FoM}_{\\text{SSB}} = 1',
        },
      ],
      visualExplanationNote:
        'Test Conventional AM, DSB-SC, SSB-USB, and VSB side by side under identical message waveform, carrier frequency fc, and AWGN SNR below to compare bandwidth, efficiency, and recovered signal quality.',
      simulation: {
        id: 'sim-ch2-compare',
        title: 'Live 4-Scheme AM Family Comparison Lab',
        description: 'Run Conventional AM, DSB-SC, SSB-USB, and VSB simultaneously under identical conditions.',
        presetMode: 'am-family-compare',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 48,
          amplitude: 1.0,
          modulationScheme: 'am',
          demodulationScheme: 'envelope',
          modulationIndex: 0.8,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 18,
        },
      },
      practicalApplications: [
        { system: 'AM Broadcast (Conventional AM) vs. HF Voice (SSB) vs. ATSC TV (8-VSB)', role: 'Demonstrates how real-world standards pick the exact AM family member matching receiver cost, power budget, and baseband DC content.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-5',
          title: 'Selecting an AM Scheme for a 50 kHz Speech-plus-Telemetry Band',
          problemStatement: 'A baseband signal occupies 0–10 kHz with crucial DC telemetry levels. Compare occupied RF bandwidth for Conventional AM, DSB-SC, SSB, and VSB (fv = 2 kHz), and choose the best scheme.',
          given: ['W = 10 kHz', 'DC component essential', 'fv = 2 kHz'],
          steps: [
            {
              label: 'Compute bandwidth of each candidate',
              mathLatex: 'B_{\\text{AM}} = B_{\\text{DSB}} = 20\\text{ kHz}, \\quad B_{\\text{SSB}} = 10\\text{ kHz}, \\quad B_{\\text{VSB}} = 12\\text{ kHz}',
              explanation: 'SSB is narrowest, but cannot pass 0 Hz DC cleanly with realizable filters.',
            },
            {
              label: 'Evaluate DC fidelity vs. efficiency',
              mathLatex: 'H_{\\text{VSB}}(f_c+f)+H_{\\text{VSB}}(f_c-f)=1 \\implies \\text{VSB preserves DC in } 12\\text{ kHz}',
              explanation: 'VSB saves 40% spectrum over DSB-SC/AM while preserving DC faithfully.',
            },
          ],
          finalAnswer: 'VSB (12 kHz) is optimal when both DC fidelity and bandwidth conservation are required.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-5',
          myth: 'SSB always delivers strictly higher post-detection SNR than DSB-SC because SSB uses half the RF bandwidth.',
          reality: 'Although SSB admits half the RF noise power (N0 W vs. 2 N0 W), DSB-SC coherently adds its correlated upper and lower sidebands while noise adds incoherently—giving identical Figure of Merit FoM = 1 at equal received power.',
          engineeringConsequence: 'Choose SSB over DSB-SC primarily for 50% spectrum conservation, not an inherent ideal-AWGN SNR advantage.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-5',
          prompt: 'Rank Conventional AM (μ = 0.8), DSB-SC, SSB, and VSB (fv = 0.2 W) from lowest to highest occupied RF bandwidth and identify which allows passive diode envelope detection.',
          hint: 'Compare W, 1.2W, and 2W; check which carries an unmodulated carrier component.',
          solutionSummary: 'Bandwidth: SSB (W) < VSB (1.2W) < Conventional AM = DSB-SC (2W). Only Conventional AM supports simple diode envelope detection.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-5',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-5',
          type: 'conceptual',
          prompt: 'Which AM-family modulation scheme requires coherent demodulation, occupies B = W + fv, and preserves baseband DC/low-frequency energy cleanly?',
          options: ['Conventional AM', 'DSB-SC', 'SSB', 'VSB'],
          correctIndex: 3,
          explanation: 'VSB uses an odd-symmetric vestige fv around fc so DC and low frequencies reconstruct accurately under coherent detection.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Conventional AM (2W, ≤ 33.3% efficiency) wins when ultra-simple noncoherent receivers dominate.',
        'DSB-SC (2W, 100% efficiency) eliminates carrier waste at the cost of coherent LO sync.',
        'SSB (W, 100% efficiency) minimizes RF bandwidth for speech/bandpass messages; VSB (W + fv) preserves DC and low frequencies.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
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
  version: '1.1.0',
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
      slug: 'fm-and-pm-principles',
      chapterId: 'dc-ch3',
      order: 1,
      title: 'Frequency & Phase Modulation Principles',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 20,
      introduction:
        'Imagine a high-frequency radio wave carrying music or voice. Every carrier wave has a height (amplitude) and an angle (phase) that ticks forward steadily like a clock hand. Rather than stretching the carrier height up and down, Angle Modulation keeps the carrier amplitude strictly constant at Ac and encodes information by speeding up, slowing down, or twisting the carrier’s instantaneous angle θ(t).',
      objectives: [
        {
          id: 'ch3-t1-obj1',
          code: 'LO-3.1a',
          statement: 'Understand what a carrier’s angle θ(t) is, how modifying θ(t) encodes information, and how instantaneous frequency fi(t) = (1/2π) dθ/dt works.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch3-t1-obj2',
          code: 'LO-3.1b',
          statement: 'Distinguish Frequency Modulation (FM, phase integrates m(t)) from Phase Modulation (PM, phase tracks m(t) directly).',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Chapter 1 Analytic Signal & Instantaneous Phase'],
      concepts: [
        {
          id: 'ch3-c1a',
          title: 'What Is Carrier Angle & How Does Changing It Carry Information?',
          summary: 'In s(t) = Ac cos[θ(t)], the angle θ(t) = 2πfc t + φ(t) measures total phase rotation in radians. Information shifts φ(t) either directly (PM) or via frequency rate changes (FM) while keeping envelope Ac fixed.',
          whyItExists: 'Keeping carrier amplitude strictly constant makes RF transmitters immune to amplitude-clipping nonlinearities and allows hard limiters at the receiver to strip away amplitude noise.',
          howItWorks: 'An unmodulated carrier spins at a constant speed fc cycles/s. In PM, message peaks twist the angle directly (φ(t) = kp m(t)). In FM, positive message peaks accelerate the rotation speed (fi(t) = fc + kf m(t)) and negative message peaks slow it down.',
          keyTakeaways: [
            'Instantaneous frequency is the time derivative of total angle divided by 2π: fi(t) = (1/2π) dθ/dt.',
            'In PM, peak phase deviation Δθ = kp Am stays fixed when message frequency fm changes, while Δf = kp Am fm grows linearly with fm.',
            'In FM, peak frequency deviation Δf = kf Am stays fixed when fm changes, while modulation index β = Δf / fm shrinks as fm grows.',
          ],
        },
      ],
      theoryParagraphs: [
        'Write any carrier wave as s(t) = Ac cos[θ(t)], where Ac is the constant carrier amplitude and θ(t) = 2πfc t + φ(t) is the instantaneous angle in radians. Without modulation (φ(t) = 0), the angle grows linearly at 2πfc rad/s, producing uniform cycles spaced by 1/fc seconds. Changing the angle means adding a message-dependent phase shift φ(t) that squeezes wave crests closer together or stretches them farther apart.',
        'Instantaneous frequency fi(t) = (1/2π) dθ(t)/dt = fc + (1/2π) dφ(t)/dt measures how fast that angle advances at instant t. Frequency Modulation (FM) sets fi(t) = fc + kf m(t), so phase equals the integral of the message; Phase Modulation (PM) sets φ(t) = kp m(t) directly. Both produce constant-envelope signals of identical average power Ac²/2, yet behave differently when modulating frequency fm varies.',
      ],
      equations: [
        {
          id: 'eq-inst-freq',
          name: 'Angle-Modulated Carrier & Instantaneous Frequency',
          latex: 's(t) = A_c \\cos[\\theta(t)], \\qquad f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta(t)}{dt} = f_c + \\frac{1}{2\\pi}\\frac{d\\phi(t)}{dt}',
          variables: [
            { symbol: 'A_c', meaning: 'Constant carrier amplitude', unit: 'V' },
            { symbol: '\\theta(t)', meaning: 'Instantaneous carrier phase angle 2πfc t + φ(t)', unit: 'rad' },
            { symbol: 'f_i(t)', meaning: 'Instantaneous carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['Carrier fc greatly exceeds peak frequency deviation Δf'],
          physicalInterpretation: 'Information resides in angle shifts φ(t) and rotation speed changes dφ/dt rather than carrier height.',
        },
        {
          id: 'eq-fm-waveform',
          name: 'Frequency Modulation (FM) Signal Equation',
          latex: 's_{\\text{FM}}(t) = A_c \\cos\\!\\left(2\\pi f_c t + 2\\pi k_f \\int_{-\\infty}^t m(\\tau)\\,d\\tau\\right), \\qquad f_i(t) = f_c + k_f m(t)',
          variables: [
            { symbol: 'k_f', meaning: 'Frequency sensitivity constant', unit: 'Hz/V' },
            { symbol: '\\beta', meaning: 'FM modulation index Δf / fm = kf Am / fm' },
          ],
          assumptions: ['FM mode active'],
          physicalInterpretation: 'Instantaneous frequency tracks m(t) linearly; phase equals the running integral of m(t).',
        },
        {
          id: 'eq-pm-waveform',
          name: 'Phase Modulation (PM) Signal Equation',
          latex: 's_{\\text{PM}}(t) = A_c \\cos\\big(2\\pi f_c t + k_p m(t)\\big), \\qquad \\theta_{\\text{dev}}(t) = k_p m(t)',
          variables: [
            { symbol: 'k_p', meaning: 'Phase sensitivity constant', unit: 'rad/V' },
            { symbol: '\\Delta\\theta', meaning: 'Peak phase deviation kp Am', unit: 'rad' },
          ],
          assumptions: ['PM mode active'],
          physicalInterpretation: 'Carrier phase shifts linearly with m(t); instantaneous frequency tracks dm(t)/dt.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'FM Phase Integral & Modulation Index (β)',
          explanation: 'For sinusoidal m(t) = Am cos(2πfm t), integrate instantaneous frequency deviation kf m(t) to obtain FM phase and β = Δf / fm.',
          latex: '\\phi_{\\text{FM}}(t) = 2\\pi k_f \\int_0^t A_m\\cos(2\\pi f_m \\tau)\\,d\\tau = \\frac{k_f A_m}{f_m}\\sin(2\\pi f_m t) = \\beta\\sin(2\\pi f_m t)',
        },
        {
          stepNumber: 2,
          title: 'PM Instantaneous Frequency via Derivative',
          explanation: 'Set φ_PM(t) = kp Am sin(2πfm t) and differentiate with respect to time to find PM peak frequency deviation.',
          latex: 'f_i(t) = f_c + \\frac{1}{2\\pi}\\frac{d}{dt}[k_p A_m \\sin(2\\pi f_m t)] = f_c + (k_p A_m f_m)\\cos(2\\pi f_m t) \\implies \\Delta f_{\\text{PM}} = k_p A_m f_m',
        },
      ],
      visualExplanationNote:
        'Toggle strictly between FM and PM below, tune Carrier Frequency fc and modulation parameters, inspect instantaneous phase deviation and frequency fi(t), and step through the identical-condition FM vs. PM mathematical comparison.',
      simulation: {
        id: 'sim-ch3-angle',
        title: 'Angle Modulation (FM & PM) Interactive Lab',
        description: 'Explore FM vs. PM waveforms, manual carrier frequency fc, instantaneous phase/frequency, and identical-condition parameter & power breakdowns.',
        presetMode: 'angle-fundamentals',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 2.5,
          carrierFreqHz: 640,
          awgnEnabled: false,
          snrDb: 18,
        },
      },
      practicalApplications: [
        { system: 'Deep-Space BPSK / Telemetry & Pre-emphasized FM', role: 'Phase modulation maps cleanly onto digital phase constellations and forms the core of indirect FM transmitters.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-1a',
          title: 'Comparing FM vs. PM Frequency Deviation Across Tone Frequency',
          problemStatement: 'A 2 V sinusoid modulates a carrier. At fm = 1 kHz, both FM (kf = 5 kHz/V) and PM (kp = 5 rad/V) have identical Δf = 10 kHz. What happens to Δf if fm doubles to 2 kHz?',
          given: ['Am = 2 V', 'kf = 5 kHz/V', 'kp = 5 rad/V', 'fm: 1 kHz → 2 kHz'],
          steps: [
            {
              label: 'Evaluate FM peak deviation',
              mathLatex: '\\Delta f_{\\text{FM}} = k_f A_m = (5\\text{ kHz/V})(2\\text{ V}) = 10\\text{ kHz}',
              explanation: 'FM deviation depends solely on amplitude, so Δf stays at 10 kHz (while β drops from 10 to 5).',
            },
            {
              label: 'Evaluate PM peak deviation',
              mathLatex: '\\Delta f_{\\text{PM}} = k_p A_m f_m = (5)(2)(2\\text{ kHz}) = 20\\text{ kHz}',
              explanation: 'PM deviation doubles to 20 kHz while Δθ = kp Am stays fixed at 10 rad.',
            },
          ],
          finalAnswer: 'FM: Δf remains 10 kHz; PM: Δf doubles to 20 kHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-1a',
          myth: 'In PM, doubling the modulating tone frequency fm keeps peak frequency deviation constant just like FM.',
          reality: 'In PM, Δf = kp Am fm scales linearly with message frequency fm because instantaneous frequency is the derivative of phase.',
          engineeringConsequence: 'Digital high-rate phase transitions require careful pulse shaping (GMSK / RRC) to prevent excessive frequency splatter.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-1a',
          prompt: 'Find the instantaneous frequency fi(t) of s(t) = 5 cos(2π × 10⁶ t + 3 sin(2π × 10³ t)).',
          hint: 'Differentiate the total argument and divide by 2π.',
          solutionSummary: 'fi(t) = 1 MHz + 3 kHz cos(2π × 10³ t), so Δf = 3 kHz and β = 3.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-1a',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-1',
          type: 'conceptual',
          prompt: 'For an ideal angle-modulated waveform s(t) = Ac cos(2πfc t + φ(t)), how does average transmitted power depend on modulation index?',
          options: [
            'Power grows quadratically with β',
            'Power decreases as carrier nulls occur',
            'Average power remains fixed at Ac²/2 regardless of β or Δθ',
            'Power equals zero when φ(t) = π/2',
          ],
          correctIndex: 2,
          explanation: 'Because the envelope stays strictly constant at Ac, average power is always Ac²/2.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Angle modulation encodes messages in phase (PM) or its integral/frequency (FM).',
        'Constant envelope Ac maximizes RF power amplifier efficiency.',
        'FM and PM are duals linked by time differentiation/integration of m(t).',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch3-topic-2',
      slug: 'fm-bessel-and-carsons-rule',
      chapterId: 'dc-ch3',
      order: 2,
      title: 'Bessel Sidebands & Carson’s Rule',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 30,
      introduction:
        'Unlike linear AM modulation—which simply shifts the baseband spectrum by ±fc—angle modulation is a nonlinear operation. Expanding a single-tone FM or PM signal via the Jacobi–Anger identity reveals an infinite set of discrete spectral lines at fc ± n·fm whose amplitudes are governed by Bessel functions of the first kind Jn(β). Even though the exact spectrum extends to infinity, sideband magnitudes decay rapidly once |n| > β + 1, yielding Carson’s Rule as a practical transmission bandwidth formula.',
      objectives: [
        {
          id: 'ch3-t2-obj1',
          code: 'LO-3.2a',
          statement: 'Derive the FM and PM discrete line spectra using Bessel functions of the first kind Jn(β) and interpret J0(β), J1(β), J2(β), and higher-order sidebands.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch3-t2-obj2',
          code: 'LO-3.2b',
          statement: 'Connect β_FM = Δf / fm and β_PM = Δφ to sideband spacing, significant sidebands, and bandwidth dependence on β and fm.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch3-t2-obj3',
          code: 'LO-3.2c',
          statement: 'Compute exact signal power inside a specified bandwidth B_spec from Bessel coefficients and contrast it against Carson’s Rule BT ≈ 2(Δf + fm).',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Topic 3.1 Angle Modulation Principles'],
      concepts: [
        {
          id: 'ch3-c2',
          title: 'A. Bessel Functions of the First Kind Jn(β) & Significant Sidebands',
          summary: 'When exp(jβ sin θ) or exp(jΔφ cos θ) is expanded as a complex Fourier series, the coefficients are Bessel functions of the first kind Jn(β), giving carrier amplitude Ac|J0(β)| and n-th sideband pair amplitudes Ac|Jn(β)| at fc ± n·fm.',
          whyItExists: 'Because cos(2πfc t + β sin(2πfm t)) places a sinusoid inside another sinusoid, ordinary linear convolution cannot predict its frequency lines—Bessel functions provide the exact harmonic weights.',
          howItWorks: 'J0(β) governs the carrier line at fc (starting at 1 when β = 0, then oscillating and crossing zero at carrier nulls β ≈ 2.405, 5.520, 8.654). J1(β) governs the first sideband pair fc ± fm, J2(β) governs fc ± 2fm, and higher-order Jn(β) (|n| ≥ 3) become appreciable as β grows. Sidebands with |Jn(β)| ≥ 0.01 (−40 dB, or ≥ 1% of unmodulated carrier amplitude) are called significant sidebands.',
          keyTakeaways: [
            '$J_{-n}(\\beta) = (-1)^n J_n(\\beta)$: upper and lower sidebands have identical magnitudes $|A_c J_n(\\beta)|$ at $f_c \\pm n f_m$.',
            'Total power stays conserved at $P_{\\text{total}} = \\frac{A_c^2}{2R}\\big[J_0^2(\\beta) + 2\\sum_{n=1}^{\\infty} J_n^2(\\beta)\\big] = \\frac{A_c^2}{2R}$ for every $\\beta$.',
            'As β increases from 0.5 → 1 → 2 → 5 → 10, energy migrates outward from J0 into J1, J2, and higher-order sidebands, widening occupied bandwidth.',
          ],
        },
        {
          id: 'ch3-c2b',
          title: 'B. Deriving FM & PM Bandwidth from Modulation Index',
          summary: 'For FM, β_FM = Δf / fm sets the Bessel argument, while sidebands sit at spacing fm. For PM with a single-tone message m(t) = Am cos(2πfm t), β_PM = Δφ = kp Am sets the Bessel argument and Δf_PM = Δφ · fm.',
          whyItExists: 'Bandwidth is proportional to the number of significant sidebands multiplied by twice their frequency spacing (B = 2 n_max fm), directly explaining why bandwidth depends on both β and fm.',
          howItWorks: 'For any integer order n exceeding β + 1, Jn(β) collapses exponentially toward zero. Under matched modulation conditions (β_FM = β_PM = Δφ at the same fm), FM and PM produce identical spectral magnitudes Ac|Jn(β)| at fc ± n·fm, differing only by an n·90° phase offset between sine-phase FM and cosine-phase PM.',
          keyTakeaways: [
            'FM sideband frequencies sit at fc ± n·fm with amplitudes Ac|Jn(Δf / fm)|.',
            'PM sideband frequencies sit at fc ± n·fm with amplitudes Ac|Jn(Δφ)| and phase shifts nπ/2.',
            'Occupied bandwidth scales with 2 · n_sig · fm: doubling β roughly doubles n_sig, while changing fm scales sideband spacing.',
          ],
        },
        {
          id: 'ch3-c2c',
          title: 'C. Carson’s Rule vs. Exact Bessel Spectrum',
          summary: 'Carson’s Rule BT ≈ 2(Δf + fm) = 2(β + 1)fm approximates occupied FM (and PM) bandwidth by truncating the infinite Bessel expansion at n ≈ β + 1, capturing ~98% or more of total signal power.',
          whyItExists: 'System designers need a single closed-form bandwidth estimate for channel spacing and IF filter design without summing infinite Bessel series by hand.',
          howItWorks: 'Δf is peak frequency deviation and fm is modulating frequency (or highest baseband frequency W). For PM, substituting maximum instantaneous frequency deviation Δf_PM = Δφ · fm gives the identical Carson estimate BT,PM ≈ 2(Δf_PM + fm) = 2(Δφ + 1)fm. While exact Bessel analysis counts every line inside a chosen filter B_spec (e.g., |Jn(β)| ≥ 0.01), Carson’s Rule provides the universal practical design benchmark.',
          keyTakeaways: [
            'Carson’s Rule BT = 2(Δf + fm) smoothly bridges NBFM (β ≪ 1 ⇒ BT ≈ 2fm) and WBFM (β ≫ 1 ⇒ BT ≈ 2Δf).',
            'Exact Bessel truncation at |Jn(β)| ≥ 0.01 captures >99.9% of power and can exceed Carson’s Rule slightly at moderate β (e.g., β = 2–5).',
            'In the simulation below, compare exact Bessel power inside B_spec directly against Carson’s BT.',
          ],
        },
      ],
      theoryParagraphs: [
        'For a pure sinusoidal tone $m(t) = A_m\\cos(2\\pi f_m t)$, integrating instantaneous frequency yields the FM signal $s_{\\text{FM}}(t) = A_c\\cos(2\\pi f_c t + \\beta_{\\text{FM}}\\sin(2\\pi f_m t))$, where $\\beta_{\\text{FM}} = \\Delta f / f_m$. Writing this in complex envelope form $\\text{Re}\\{A_c \\exp(j2\\pi f_c t)\\exp(j\\beta_{\\text{FM}}\\sin(2\\pi f_m t))\\}$ exposes a periodic factor $\\exp(j\\beta_{\\text{FM}}\\sin(2\\pi f_m t))$ of period $1/f_m$. Expanding that periodic factor in a Fourier series produces coefficients defined by the integral representation of Bessel functions of the first kind: $J_n(\\beta) = \\frac{1}{2\\pi}\\int_{-\\pi}^{\\pi} \\exp(j(\\beta\\sin\\theta - n\\theta))\\,d\\theta$. Consequently, $s_{\\text{FM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta_{\\text{FM}})\\cos(2\\pi(f_c + n f_m)t)$.',
        'Each term n corresponds to a spectral component at fc + n·fm with amplitude Ac|Jn(β)| and power share Jn²(β) · P_total (so the ±n pair contributes 2 Jn²(β) · P_total). At β = 0, J0(0) = 1 and all Jn(0) = 0 for n ≥ 1, leaving only the unmodulated carrier. As β increases through 0.5, 1, 2, 3, 5, and 10, J0(β) shrinks and periodically crosses zero (notably at β ≈ 2.405, 5.520, 8.654), while J1(β), J2(β), and higher-order Jn(β) rise and capture the fixed total power Ac²/(2R).',
        'For Phase Modulation with the same sinusoidal tone, $s_{\\text{PM}}(t) = A_c\\cos(2\\pi f_c t + \\Delta\\phi\\cos(2\\pi f_m t))$, where $\\beta_{\\text{PM}} = \\Delta\\phi = k_p A_m$. Using the sister Jacobi–Anger expansion $\\exp(j\\Delta\\phi\\cos\\theta) = \\sum_{n=-\\infty}^{\\infty} j^n J_n(\\Delta\\phi)\\exp(jn\\theta)$ gives $s_{\\text{PM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta_{\\text{PM}})\\cos(2\\pi(f_c + n f_m)t + n\\pi/2)$. When the same message frequency $f_m$ and equivalent modulation index $\\beta_{\\text{FM}} = \\beta_{\\text{PM}} = \\Delta\\phi$ are used, FM and PM have identical spectral line locations $f_c \\pm n f_m$, identical line amplitudes $A_c|J_n(\\beta)|$, and identical power distribution—differing only in the $n\\pi/2$ phase rotation of sidebands. Because peak PM frequency deviation is $\\Delta f_{\\text{PM}} = \\Delta\\phi\\cdot f_m$, Carson’s Rule $B_T \\approx 2(\\Delta f + f_m) = 2(\\beta + 1)f_m$ applies seamlessly to both FM and PM.',
        'Strictly speaking, an FM or PM signal has infinite bandwidth because Jn(β) never stays permanently zero for finite β. In practice, sidebands become negligible once |Jn(β)| < 0.01 (below −40 dB) or once |n| > β + 1. Counting significant sidebands up to order n_sig gives exact 1%-threshold bandwidth B_1% = 2 n_sig fm, whereas truncating at n ≈ β + 1 yields Carson’s Rule BT ≈ 2(Δf + fm) = 2(β + 1)fm—capturing roughly 98% or more of total signal power and serving as the standard benchmark for RF channel allocation and IF filter sizing.',
      ],
      equations: [
        {
          id: 'eq-bessel-def',
          name: 'Bessel Function of the First Kind & Power Conservation',
          latex: 'J_n(\\beta) = \\sum_{k=0}^{\\infty} \\frac{(-1)^k}{k!(n+k)!}\\left(\\frac{\\beta}{2}\\right)^{n+2k}, \\qquad J_0^2(\\beta) + 2\\sum_{n=1}^{\\infty} J_n^2(\\beta) = 1',
          variables: [
            { symbol: 'J_n(\\beta)', meaning: 'Bessel coefficient of integer order n', unit: 'dimensionless' },
            { symbol: '\\beta', meaning: 'Modulation index (β_FM or β_PM = Δφ)', unit: 'rad' },
          ],
          assumptions: ['Integer order $n \\ge 0$; $J_{-n}(\\beta) = (-1)^n J_n(\\beta)$'],
          physicalInterpretation: 'Guarantees constant average power Ac²/(2R) is conserved as modulation redistributes energy from J0 into sidebands.',
        },
        {
          id: 'eq-fm-bessel',
          name: 'Single-Tone FM & PM Bessel Spectral Expansions',
          latex: '\\begin{gathered} s_{\\text{FM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta_{\\text{FM}}) \\cos\\big(2\\pi (f_c + n f_m) t\\big), \\quad \\beta_{\\text{FM}} = \\frac{\\Delta f}{f_m} \\\\[4pt] s_{\\text{PM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta_{\\text{PM}}) \\cos\\!\\left(2\\pi (f_c + n f_m) t + \\frac{n\\pi}{2}\\right), \\quad \\beta_{\\text{PM}} = \\Delta\\phi \\end{gathered}',
          variables: [
            { symbol: '\\beta_{\\text{FM}}', meaning: 'FM modulation index Δf / fm', unit: 'rad' },
            { symbol: '\\beta_{\\text{PM}}', meaning: 'PM modulation index Δφ = kp Am', unit: 'rad' },
            { symbol: 'f_m', meaning: 'Message frequency (sideband spacing)', unit: 'Hz' },
          ],
          assumptions: ['Single-tone sinusoidal message m(t) = Am cos(2πfm t)'],
          physicalInterpretation: 'Predicts exact discrete spectral lines at fc ± n·fm, carrier-null points (e.g. β ≈ 2.405 where J0 = 0), and sideband magnitudes Ac|Jn(β)|.',
        },
        {
          id: 'eq-carson',
          name: 'Carson’s Bandwidth Rule (FM & Equivalent PM)',
          latex: 'B_T \\approx 2(\\Delta f + f_m) = 2(\\beta + 1)f_m, \\qquad \\Delta f_{\\text{PM}} = \\Delta\\phi \\cdot f_m \\implies B_{T,\\text{PM}} \\approx 2(\\Delta f_{\\text{PM}} + f_m)',
          variables: [
            { symbol: 'B_T', meaning: 'Carson approximate (~98%-power) transmission bandwidth', unit: 'Hz' },
            { symbol: '\\Delta f', meaning: 'Peak frequency deviation around fc', unit: 'Hz' },
            { symbol: 'f_m', meaning: 'Modulating tone or highest baseband frequency W', unit: 'Hz' },
          ],
          assumptions: ['Truncates Bessel spectrum at n_max ≈ β + 1; bridges narrowband (β ≪ 1) and wideband (β ≫ 1)'],
          physicalInterpretation: 'Provides a closed-form practical RF channel width balancing adjacent-channel isolation against filter complexity.',
        },
        {
          id: 'eq-bw-power',
          name: 'Exact Signal Power Within Specified Bandwidth B_spec',
          latex: 'P_{\\text{in}}(B_{\\text{spec}}) = \\frac{A_c^2}{2R}\\left[J_0^2(\\beta) + 2\\sum_{n=1}^{K} J_n^2(\\beta)\\right], \\qquad K = \\left\\lfloor \\frac{B_{\\text{spec}}}{2 f_m} \\right\\rfloor',
          variables: [
            { symbol: 'B_{\\text{spec}}', meaning: 'Specified bandpass filter width centered at fc', unit: 'Hz' },
            { symbol: 'K', meaning: 'Highest integer sideband pair retained inside B_spec', unit: 'pairs' },
            { symbol: 'P_{\\text{in}}', meaning: 'Signal power passing through B_spec', unit: 'W' },
          ],
          assumptions: ['Ideal rectangular bandpass filter of width B_spec centered at fc'],
          physicalInterpretation: 'Connects exact Bessel sideband powers directly to the percentage of total power captured by any real filter.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Jacobi–Anger Expansion of Angle-Modulated Signals',
          explanation: 'Factor out the carrier exp(j2πfc t) and expand the periodic phase exponential exp(jβ sin(2πfm t)) (for FM) or exp(jΔφ cos(2πfm t)) (for PM) into a Fourier series whose coefficients are Jn(β).',
          latex: 'e^{j\\beta\\sin(2\\pi f_m t)} = \\sum_{n=-\\infty}^{\\infty} J_n(\\beta) e^{j 2\\pi n f_m t}, \\qquad e^{j\\Delta\\phi\\cos(2\\pi f_m t)} = \\sum_{n=-\\infty}^{\\infty} j^n J_n(\\Delta\\phi) e^{j 2\\pi n f_m t}',
        },
        {
          stepNumber: 2,
          title: 'Deriving Bandwidth Dependence on β and fm (FM vs. PM)',
          explanation: 'Multiplying by exp(j2πfc t) and taking the real part shifts every harmonic n·fm to fc + n·fm. Retaining significant sidebands up to order n_sig yields occupied bandwidth B = 2 n_sig fm. Because Jn(β) drops rapidly once n > β + 1, n_sig grows with β while line spacing equals fm.',
          latex: 'B \\approx 2 n_{\\text{sig}} f_m \\xrightarrow{n_{\\text{sig}} \\approx \\beta + 1} B_T = 2(\\beta + 1)f_m = \\begin{cases} 2(\\Delta f_{\\text{FM}} + f_m), & \\text{FM } (\\beta_{\\text{FM}} = \\Delta f / f_m) \\\\ 2(\\Delta\\phi + 1)f_m = 2(\\Delta f_{\\text{PM}} + f_m), & \\text{PM } (\\Delta f_{\\text{PM}} = \\Delta\\phi\\, f_m) \\end{cases}',
        },
        {
          stepNumber: 3,
          title: 'Total Power Conservation & Carson 98% Power Criterion',
          explanation: 'Summing squared amplitudes of all discrete lines confirms total power is fixed at Ac²/(2R). Including components up to |n| ≤ β + 1 captures ≥ 98% of total power across all modulation indices.',
          latex: 'P_{\\text{total}} = \\frac{A_c^2}{2R} \\sum_{n=-\\infty}^{\\infty} J_n^2(\\beta) = \\frac{A_c^2}{2R}, \\qquad \\frac{P_{\\text{Carson}}}{P_{\\text{total}}} = J_0^2(\\beta) + 2\\sum_{n=1}^{\\lfloor \\beta + 1 \\rfloor} J_n^2(\\beta) \\gtrsim 0.98',
        },
      ],
      visualExplanationNote:
        'Sweep β across 0.5, 1, 2, 2.405 (carrier null), 3, 5, and 10 below to inspect exact FM and PM Bessel stems Jn(β), adjust B_spec to measure exact power inside vs. outside your filter, and compare directly against Carson’s Rule.',
      simulation: {
        id: 'sim-ch3-fm',
        title: 'Bessel Function Spectrum, Bandwidth Power & Carson’s Rule Lab',
        description: 'Sweep β for both FM and PM, inspect Bessel coefficients Jn(β), measure exact power inside a specified bandwidth, and compare against Carson’s Rule.',
        presetMode: 'bessel-carson-lab',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 2.0,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'FM Commercial Radio (88–108 MHz)', role: 'Uses Δf = 75 kHz and fm = 15 kHz (β = 5, Carson BT = 180 kHz) to fit comfortably inside 200 kHz channel spacing while capturing >98% of signal power.' },
        { system: 'Narrowband Land-Mobile VHF/UHF & Satellite PM Telemetry', role: 'Uses β ≈ 0.5–1.5 (Carson BT ≈ 3–5 fm) to keep significant sidebands within tight 12.5–25 kHz channels.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-1',
          title: 'Broadcast FM Carson Bandwidth & Bessel Power Check',
          problemStatement: 'An FM broadcast signal (Ac = 1 V, R = 1 Ω) uses Δf = 75 kHz and fm = 15 kHz. Compute β, Carson’s Rule bandwidth BT, and the exact percentage of power inside BT using Bessel coefficients.',
          given: ['Δf = 75 kHz', 'fm = 15 kHz', 'Ac = 1 V, R = 1 Ω ⇒ P_total = 0.500 W'],
          steps: [
            {
              label: 'Compute modulation index β and Carson bandwidth',
              mathLatex: '\\beta = \\frac{75\\text{ kHz}}{15\\text{ kHz}} = 5.0, \\qquad B_T = 2(5 + 1)(15\\text{ kHz}) = 180\\text{ kHz}',
              explanation: 'Carson’s Rule includes carrier n = 0 plus sideband pairs n = 1, 2, 3, 4, 5, 6.',
            },
            {
              label: 'Sum Bessel power contributions $J_0^2(5) + 2\\sum_{n=1}^{6} J_n^2(5)$',
              mathLatex: 'J_0(5)=-0.1776,\\; J_1(5)=-0.3276,\\; J_2(5)=0.0466,\\; J_3(5)=0.3648,\\; J_4(5)=0.3912,\\; J_5(5)=0.2611,\\; J_6(5)=0.1310',
              explanation: 'Summing J0² + 2(J1² + J2² + J3² + J4² + J5² + J6²) yields 0.9933.',
            },
            {
              label: 'Compute exact power inside vs. outside 180 kHz',
              mathLatex: 'P_{\\text{in}} = 0.9933 \\times 0.500\\text{ W} = 0.4966\\text{ W } (99.33\\%), \\qquad P_{\\text{out}} = 0.0034\\text{ W } (0.67\\%)',
              explanation: 'Carson’s 180 kHz estimate captures 99.33% of total power inside the 200 kHz FM channel.',
            },
          ],
          finalAnswer: 'β = 5.0, Carson BT = 180 kHz, capturing 99.33% (0.4966 W) of the 0.500 W total power.',
        },
        {
          id: 'ex-ch3-2-pm',
          title: 'Equivalent PM Spectrum & Bandwidth via Peak Frequency Deviation',
          problemStatement: 'A 5 kHz cosine tone phase-modulates a carrier with Δφ = 3.0 rad. Find β_PM, peak frequency deviation Δf_PM, Carson bandwidth, and significant sidebands (|Jn(3)| ≥ 0.01).',
          given: ['fm = 5 kHz', 'Δφ = 3.0 rad'],
          steps: [
            {
              label: 'Evaluate PM index and peak frequency deviation',
              mathLatex: '\\beta_{\\text{PM}} = \\Delta\\phi = 3.0\\text{ rad}, \\qquad \\Delta f_{\\text{PM}} = \\Delta\\phi \\cdot f_m = 3.0 \\times 5\\text{ kHz} = 15\\text{ kHz}',
              explanation: 'Equivalent to an FM signal with Δf = 15 kHz at fm = 5 kHz.',
            },
            {
              label: 'Compare Carson’s Rule vs. 1% Bessel bandwidth',
              mathLatex: 'B_T = 2(15 + 5)\\text{ kHz} = 40\\text{ kHz } (n \\le 4,\\; 98.89\\%\\text{ pwr}), \\qquad |J_6(3)| = 0.0114 \\ge 0.01 \\implies B_{1\\%} = 2(6)(5\\text{ kHz}) = 60\\text{ kHz}',
              explanation: 'Carson captures 98.89% of power in 40 kHz, while retaining all |Jn| ≥ 0.01 sidebands up to n = 6 spans 60 kHz (99.99% power).',
            },
          ],
          finalAnswer: 'β_PM = 3.0, Δf_PM = 15 kHz, Carson BT = 40 kHz (98.89% power), 1% Bessel BW = 60 kHz.',
        },
      ],
      misconceptions: [],
      exercises: [],
      knowledgeCheck: [],
      summary: [],
      references: [],
    },
    {
      id: 'ch3-topic-3',
      slug: 'narrowband-vs-wideband-fm',
      chapterId: 'dc-ch3',
      order: 3,
      title: 'Narrowband vs. Wideband FM',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'Depending on modulation index β, Frequency Modulation splits into two distinct regimes. Narrowband FM (β ≪ 1) matches AM bandwidth (2W) for voice dispatch, whereas Wideband FM (β > 1) intentionally expands RF bandwidth—typically generated via Armstrong indirect synthesis—to gain dramatic noise immunity.',
      objectives: [
        {
          id: 'ch3-t3-obj1',
          code: 'LO-3.2b',
          statement: 'Linearize Narrowband FM for β << 1 and contrast its phasor diagram with Conventional AM.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch3-t3-obj2',
          code: 'LO-3.2c',
          statement: 'Design an Armstrong indirect WBFM transmitter chain using frequency multipliers and local oscillator mixers.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Topic 3.2 Bessel Sidebands & Carson’s Rule'],
      concepts: [
        {
          id: 'ch3-c3a',
          title: 'Narrowband FM (NBFM) vs. AM Phasors',
          summary: 'When |φ(t)| << 1 rad, cos(φ) ≈ 1 and sin(φ) ≈ φ, leaving s_NBFM(t) ≈ Ac[cos(ωct) - φ(t)sin(ωct)].',
          whyItExists: 'Public-safety and aviation dispatch links need FM’s amplitude-limiter noise rejection inside narrow 12.5–25 kHz channels.',
          howItWorks: 'Unlike AM whose sideband resultant adds collinearly with the carrier (changing amplitude), NBFM adds sidebands in quadrature (90°), rotating carrier angle.',
          keyTakeaways: [
            'NBFM occupies BT ≈ 2W (only J0 and ±J1 sidebands are significant).',
            'Odd-order sideband symmetry in NBFM has a minus sign relative to AM.',
            'Armstrong indirect FM generates stable NBFM using a crystal oscillator, then scales β and Δf via ×N frequency multipliers.',
          ],
        },
      ],
      theoryParagraphs: [
        'Expanding Ac cos(2πfc t + φ(t)) via cos(A+B) = cos A cos B − sin A sin B gives Ac cos(ωct)cos(φ) − Ac sin(ωct)sin(φ). When maximum phase deviation satisfies |φ(t)| ≪ 1 rad (Narrowband FM, β ≤ 0.3), small-angle approximations cos(φ) ≈ 1 and sin(φ) ≈ φ(t) simplify the signal to Ac cos(ωct) − Ac φ(t) sin(ωct), occupying only 2W bandwidth—identical to AM.',
        'Generating Wideband FM (β = 5+) directly with a variable-capacitance VCO can suffer center-frequency thermal drift. Instead, Armstrong’s indirect FM method begins with a rock-solid crystal oscillator producing NBFM (β1 ≈ 0.2), passes it through a chain of nonlinear frequency multipliers (×n, scaling both fc and Δf/β by n), and uses an intermediate mixer to translate the carrier to the final RF channel without altering Δf.',
      ],
      equations: [
        {
          id: 'eq-nbfm-approx',
          name: 'Narrowband FM Small-Angle Approximation',
          latex: 's_{\\text{NBFM}}(t) \\approx A_c \\cos(2\\pi f_c t) - A_c \\phi(t)\\sin(2\\pi f_c t), \\qquad |\\phi(t)| \\ll 1\\text{ rad}',
          variables: [
            { symbol: '\\phi(t)', meaning: 'Phase integral 2π kf ∫ m(τ) dτ', unit: 'rad' },
          ],
          assumptions: ['Small modulation index β ≲ 0.3'],
          physicalInterpretation: 'Sideband vector sits orthogonal (90°) to carrier, creating pure angle wobble with negligible envelope variation.',
        },
        {
          id: 'eq-armstrong-mult',
          name: 'Frequency Multiplier & Mixer Scaling',
          latex: 'f_{c,\\text{out}} = n f_{c,\\text{in}} \\pm f_{\\text{LO}}, \\qquad \\Delta f_{\\text{out}} = n \\Delta f_{\\text{in}}, \\qquad \\beta_{\\text{out}} = n \\beta_{\\text{in}}',
          variables: [
            { symbol: 'n', meaning: 'Frequency multiplier integer factor' },
            { symbol: 'f_{\\text{LO}}', meaning: 'Local heterodyne mixer frequency', unit: 'Hz' },
          ],
          assumptions: ['Bandpass filter selects desired harmonic or sum/difference sideband'],
          physicalInterpretation: 'Multipliers boost both carrier frequency and deviation β; mixers shift carrier frequency only while preserving Δf.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Deviation Ratio in Multi-Stage Armstrong Synthesis',
          explanation: 'Apply a ×N1 multiplier, heterodyne mix with f_LO, and apply a ×N2 multiplier.',
          latex: '\\beta_{\\text{final}} = (N_1 N_2) \\beta_{\\text{NBFM}}, \\qquad f_{c,\\text{final}} = N_2 |N_1 f_{c0} \\pm f_{\\text{LO}}|',
        },
      ],
      visualExplanationNote:
        'Starting in Narrowband FM (β = 0.40) below, only one sideband pair (±40 Hz) stands beside the carrier. Slowly drag β up to 4.5 to watch the spectrum bloom into Wideband FM.',
      simulation: {
        id: 'sim-ch3-nbfm-wbfm',
        title: 'Narrowband vs. Wideband FM Transition Lab',
        description: 'Sweep β from NBFM (0.4) into WBFM (4.5) to watch bandwidth expansion.',
        presetMode: 'fm-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 0.4,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Armstrong Indirect FM Broadcast Transmitters', role: 'Synthesizes ultra-stable 88–108 MHz wideband FM starting from low-drift crystal NBFM oscillators.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-3',
          title: 'Designing an Armstrong WBFM Transmitter',
          problemStatement: 'A crystal NBFM modulator operates at fc0 = 200 kHz with Δf0 = 25 Hz. We require final output fc = 91.2 MHz and Δf = 75 kHz using multipliers and one down-converting mixer.',
          given: ['fc0 = 200 kHz', 'Δf0 = 25 Hz', 'Target fc = 91.2 MHz', 'Target Δf = 75 kHz'],
          steps: [
            {
              label: 'Find total multiplication factor n = Δf / Δf0',
              mathLatex: 'n = \\frac{75\\text{ kHz}}{25\\text{ Hz}} = 3000 = 60 \\times 50',
              explanation: 'Split multiplication into N1 = 60 and N2 = 50 around the mixer.',
            },
            {
              label: 'Compute required mixer frequency f_LO',
              mathLatex: 'f_2 = \\frac{91.2\\text{ MHz}}{50} = 1.824\\text{ MHz}, \\quad f_1 = 60(200\\text{ kHz}) = 12\\text{ MHz} \\implies f_{\\text{LO}} = 12 - 1.824 = 10.176\\text{ MHz}',
              explanation: 'Mixing 12 MHz with 10.176 MHz yields 1.824 MHz at deviation 1.5 kHz; final ×50 yields 91.2 MHz at Δf = 75 kHz.',
            },
          ],
          finalAnswer: 'Use ×60 → mixer (f_LO = 10.176 MHz, difference) → ×50.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-3',
          myth: 'Heterodyne frequency mixers multiply FM modulation index β just like frequency multipliers.',
          reality: 'Mixers shift every spectral line by a constant ±f_LO, leaving frequency spacing Δf and β completely unchanged.',
          engineeringConsequence: 'Only harmonic frequency multipliers (squarers, triplers) expand FM frequency deviation.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-3',
          prompt: 'Compare the Carson bandwidth of an NBFM signal (β = 0.2, fm = 3 kHz) vs. WBFM (β = 5, fm = 3 kHz).',
          hint: 'Apply BT = 2(β + 1)fm.',
          solutionSummary: 'NBFM: 2(1.2)(3) = 7.2 kHz (≈ 2fm = 6 kHz); WBFM: 2(6)(3) = 36 kHz.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-3',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-3',
          type: 'numerical',
          prompt: 'An NBFM signal with fc = 150 kHz and Δf = 50 Hz passes through a ×12 frequency multiplier followed by a mixer subtracting 1.0 MHz. What are the output fc and Δf?',
          options: [
            'fc = 800 kHz, Δf = 50 Hz',
            'fc = 800 kHz, Δf = 600 Hz',
            'fc = 1.8 MHz, Δf = 600 Hz',
            'fc = 800 kHz, Δf = 1.2 kHz',
          ],
          correctIndex: 1,
          explanation: 'The ×12 multiplier scales fc to 1.8 MHz and Δf to 600 Hz; subtracting 1.0 MHz shifts fc to 800 kHz while Δf remains 600 Hz.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'NBFM (β ≪ 1) occupies ≈ 2W bandwidth with quadrature sidebands.',
        'Armstrong synthesis scales NBFM deviation via multipliers and shifts carrier via mixers.',
        'WBFM exchanges wider RF channels for huge SNR processing gain.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch3-topic-4',
      slug: 'fm-discriminators-pll-threshold',
      chapterId: 'dc-ch3',
      order: 4,
      title: 'FM Discriminators, PLL & Threshold Effect',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 24,
      introduction:
        'Recovering an FM message requires converting instantaneous frequency variations back into baseband voltage. Practical receivers pair a bandpass hard limiter with either a frequency discriminator or a Phase-Locked Loop (PLL), though both encounter a sharp FM threshold below roughly 10–12 dB pre-detection SNR.',
      objectives: [
        {
          id: 'ch3-t4-obj1',
          code: 'LO-3.3a',
          statement: 'Explain how a hard limiter followed by differentiation and envelope detection demodulates FM.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch3-t4-obj2',
          code: 'LO-3.3b',
          statement: 'Analyze linearized PLL tracking and identify the physical cause of the FM threshold click-noise phenomenon.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 3.2 Carson’s Rule', 'Topic 2.3 Envelope Detection'],
      concepts: [
        {
          id: 'ch3-c4a',
          title: 'Limiter-Discriminator & Quadrature DSP Detection',
          summary: 'A hard limiter strips amplitude noise spikes; differentiating FM yields an AM envelope proportional to fc + kf m(t).',
          whyItExists: 'Envelope variations from fading or ignition noise must be erased before frequency detection.',
          howItWorks: 'DSP receivers instead compute the analytic signal z(t) and take Im{ z*(t) dz/dt } / |z(t)|² (quadrature FM discrimination) without analog inductors.',
          keyTakeaways: [
            'Hard limiters enforce constant amplitude without disturbing zero crossings.',
            'Differentiating s_FM(t) turns frequency deviation into linear envelope variation.',
            'Below ~10–12 dB pre-detection SNR, noise vectors occasionally encircle the origin, creating 2π phase clicks (FM threshold).',
          ],
        },
        {
          id: 'ch3-c4b',
          title: 'Phase-Locked Loop (PLL) Demodulation',
          summary: 'A feedback loop adjusts a Voltage-Controlled Oscillator (VCO) to match incoming carrier phase; its control voltage equals m(t).',
          whyItExists: 'PLLs track narrowband signals dynamically and extend the FM threshold 3–5 dB lower than slope discriminators.',
          howItWorks: 'Phase detector × Loop filter × VCO forces VCO frequency fi(t) = fc + kf m(t), making the filtered error voltage directly proportional to m(t).',
          keyTakeaways: [
            'Linearized PLL acts as a low-pass tracking filter on phase variations.',
            'No tuned slope-discriminator transformer is needed—ideal for integrated chips.',
          ],
        },
      ],
      theoryParagraphs: [
        'Taking the time derivative of s_FM(t) = Ac cos(2πfc t + 2π kf ∫ m(τ)dτ) produces ds/dt = -Ac [2πfc + 2π kf m(t)] sin(θi(t)). Provided fc > kf |m(t)|, the instantaneous envelope of this differentiated waveform equals 2π Ac [fc + kf m(t)]. Passing the differentiated signal through a simple envelope detector and DC blocker recovers kf m(t)—preceded by a bandpass hard limiter that removes spurious channel amplitude fluctuations.',
        'In modern DSP and SDR hardware, quadrature FM demodulation extracts instantaneous frequency directly from consecutive analytic I/Q samples: Δθ[n] = arg(z[n] z*[n-1]). Alternatively, a Phase-Locked Loop locks an internal VCO onto the incoming phase via negative feedback. However, when input SNR drops below ~10–12 dB, noise phasors occasionally surpass the carrier amplitude Ac and encircle the I/Q origin, producing sudden ±2π phase jumps whose derivatives manifest as loud impulsive "click" spikes—the FM threshold effect.',
      ],
      equations: [
        {
          id: 'eq-fm-diff',
          name: 'Differentiator FM-to-AM Conversion',
          latex: '\\frac{d s_{\\text{FM}}(t)}{dt} = -2\\pi A_c \\big[f_c + k_f m(t)\\big]\\sin\\big(2\\pi f_c t + \\phi(t)\\big)',
          variables: [
            { symbol: 'k_f', meaning: 'Transmitter frequency sensitivity', unit: 'Hz/V' },
          ],
          assumptions: ['Hard limiter holds Ac constant; fc + kf m(t) > 0 everywhere'],
          physicalInterpretation: 'Converts FM frequency swings into an AM envelope tracked cleanly by an envelope detector.',
        },
        {
          id: 'eq-quad-fm-dsp',
          name: 'Discrete Quadrature FM Discriminator',
          latex: '\\hat{m}[n] \\propto \\arg\\!\\big(z[n]\\, z^*[n-1]\\big) = \\text{atan2}\\!\\big(\\text{Im}\\{z[n]z^*[n-1]\\},\\, \\text{Re}\\{z[n]z^*[n-1]\\}\\big)',
          variables: [
            { symbol: 'z[n]', meaning: 'Analytic I/Q sample at index n' },
          ],
          assumptions: ['Phase step between samples stays within (-π, +π)'],
          physicalInterpretation: 'Measures exact sample-to-sample phase velocity without analog slope filters.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'PLL Demodulator Loop Equilibrium',
          explanation: 'In lock, VCO instantaneous frequency equals incoming carrier frequency fc + kf m(t). Since VCO frequency shift equals kv v_ctrl(t), solve for control voltage.',
          latex: 'k_v v_{\\text{ctrl}}(t) = 2\\pi k_f m(t) \\implies v_{\\text{ctrl}}(t) = \\frac{2\\pi k_f}{k_v} m(t)',
        },
      ],
      visualExplanationNote:
        'Lower the Channel SNR slider below from 18 dB down toward 5 dB: watch impulsive spikes appear on the amber Demodulated trace as noise pushes the analytic I/Q phasor across the origin (FM threshold).',
      simulation: {
        id: 'sim-ch3-threshold',
        title: 'FM Quadrature Discriminator & Threshold Effect Lab',
        description: 'Sweep Channel SNR across the ~10 dB FM threshold and observe Output SINAD collapse.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
      practicalApplications: [
        { system: 'Satellite FM Feedback (FMFB) & PLL Receivers', role: 'Reduce effective loop noise bandwidth to lower the threshold from ~12 dB down to ~7 dB for weak space links.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-4',
          title: 'PLL Control Voltage Sensitivity',
          problemStatement: 'An FM signal has deviation Δf = 30 kHz. A locked PLL uses a VCO with gain kv = 2π × 10 kHz/V. Find the peak demodulated output voltage.',
          given: ['Δf = 30 kHz', 'kv / (2π) = 10 kHz/V'],
          steps: [
            {
              label: 'Equate VCO frequency shift to Δf',
              mathLatex: 'V_{\\text{peak}} = \\frac{\\Delta f}{k_v / (2\\pi)} = \\frac{30\\text{ kHz}}{10\\text{ kHz/V}} = 3.0\\text{ V}',
              explanation: 'The PLL output depends solely on VCO linearity, not input signal amplitude.',
            },
          ],
          finalAnswer: 'Peak recovered output voltage = 3.0 V.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-4',
          myth: 'Hard limiters distort FM signals because clipping squares off sinusoidal peaks.',
          reality: 'Clipping alters amplitude harmonics near 3fc, 5fc—which the bandpass filter removes—while preserving zero-crossing timing where 100% of FM information lives.',
          engineeringConsequence: 'Hard limiters are standard front-end stages in FM receivers to suppress AM ignition and multipath noise.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-4',
          prompt: 'Why does widening β indefinitely eventually hurt weak-signal FM reception?',
          hint: 'Remember pre-detection noise power N = N0 BT scales with Carson bandwidth BT = 2(β + 1)fm.',
          solutionSummary: 'Expanding BT admits more noise before the demodulator, lowering pre-detection SNR below the ~10 dB threshold.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-4',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-4',
          type: 'conceptual',
          prompt: 'What physical event causes the sharp FM Threshold Effect ("click noise") when pre-detection SNR drops below ~10 dB?',
          options: [
            'The transmitter antenna loses carrier synchronization',
            'Noise phasors overpower the carrier and encircle the origin, creating ±2π phase slips',
            'Bessel function J0 drops to zero',
            'The baseband LPF stops attenuating 2fc',
          ],
          correctIndex: 1,
          explanation: 'When noise temporarily cancels and wraps around the carrier phasor origin, the phase jumps by ±2π, producing an impulse spike upon differentiation.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Limiters erase AM noise; discriminators or PLLs convert frequency back to voltage.',
        'Quadrature DSP discriminators compute arg(z[n] z*[n-1]).',
        'Below ~10–12 dB pre-detection SNR, 2π phase clicks trigger rapid FM threshold breakdown.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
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
  version: '1.1.0',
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
      slug: 'awgn-and-noise-psd',
      chapterId: 'dc-ch4',
      order: 1,
      title: 'AWGN & Noise Power Spectral Density',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'Every physical receiver operates above absolute zero, introducing random thermal agitation of electrons across conductors and amplifiers. Modeled as Additive White Gaussian Noise (AWGN), this process has a flat spectral floor across all RF bands and limits total receiver noise strictly through filter bandwidth.',
      objectives: [
        {
          id: 'ch4-t1-obj1',
          code: 'LO-4.1a',
          statement: 'Compute noise power N = N0 B from thermal noise temperature Te and receiver bandwidth B.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t1-obj2',
          code: 'LO-4.1b',
          statement: 'Represent bandpass-filtered noise in quadrature form n(t) = nI(t)cos(ωct) - nQ(t)sin(ωct).',
          bloomLevel: 'understand',
        },
      ],
      prerequisites: ['Chapters 1–3', 'Gaussian distribution variance'],
      concepts: [
        {
          id: 'ch4-c1a',
          title: 'Flat Noise PSD & Bandpass Noise Decomposition',
          summary: 'White noise has constant two-sided PSD N0/2 W/Hz; ideal filtering over bandwidth B yields finite noise variance σ² = N0 B.',
          whyItExists: 'Wideband front-end filters admit unnecessary thermal noise; tight RF/IF filtering minimizes noise power before detection.',
          howItWorks: 'After an ideal bandpass filter centered at fc of width B, noise splits into orthogonal lowpass processes nI(t) and nQ(t), each sharing the exact same total variance N0 B.',
          keyTakeaways: [
            'Thermal single-sided noise density is N0 = kB Te, where kB = 1.38 × 10⁻²³ J/K.',
            'Ideal white noise has infinite theoretical power until bandlimited by a filter of width B.',
            'In-phase nI(t) and quadrature nQ(t) noise components are independent Gaussian processes with equal power N0 B.',
          ],
        },
      ],
      theoryParagraphs: [
        'Thermal noise voltage across receiver front ends follows a zero-mean Gaussian probability density at every instant, with flat two-sided power spectral density Sn(f) = N0/2 (Watts/Hz), where N0 = kB Te (Boltzmann’s constant times effective system noise temperature in Kelvin). Because it adds linearly to the received signal and spans all practical frequencies uniformly, it is called Additive White Gaussian Noise (AWGN).',
        'Passing AWGN through a receiver bandpass filter of bandwidth B centered around fc yields finite noise power N = 2 × B × (N0/2) = N0 B. This narrowband noise admits an exact Rice/quadrature decomposition n(t) = nI(t) cos(2πfc t) − nQ(t) sin(2πfc t), where both baseband components nI(t) and nQ(t) are bandlimited to B/2 and satisfy E[nI²] = E[nQ²] = E[n²] = N0 B.',
      ],
      equations: [
        {
          id: 'eq-awgn-power',
          name: 'Filtered AWGN Noise Power',
          latex: 'S_n(f) = \\frac{N_0}{2} = \\frac{k_B T_e}{2}, \\qquad N = \\int_{-\\infty}^{\\infty} |H(f)|^2 S_n(f)\\,df = N_0 B',
          variables: [
            { symbol: 'N_0', meaning: 'Single-sided noise PSD', unit: 'W/Hz' },
            { symbol: 'B', meaning: 'Noise-equivalent positive bandwidth', unit: 'Hz' },
            { symbol: 'T_e', meaning: 'Effective receiver noise temperature', unit: 'K' },
          ],
          assumptions: ['Flat white noise PSD over filter passband B'],
          physicalInterpretation: 'Doubling receiver bandwidth doubles admitted thermal noise power (+3 dB).',
        },
        {
          id: 'eq-narrowband-noise',
          name: 'Quadrature Bandpass Noise Decomposition',
          latex: 'n(t) = n_I(t)\\cos(2\\pi f_c t) - n_Q(t)\\sin(2\\pi f_c t), \\qquad \\overline{n_I^2} = \\overline{n_Q^2} = \\overline{n^2} = N_0 B',
          variables: [
            { symbol: 'n_I(t), n_Q(t)', meaning: 'Uncorrelated zero-mean baseband Gaussian components', unit: 'V' },
          ],
          assumptions: ['Symmetric bandpass filter around carrier fc'],
          physicalInterpretation: 'Allows coherent demodulators to strip out the orthogonal nQ(t) noise component.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Two-Sided PSD Integration Over Positive & Negative Passbands',
          explanation: 'An ideal real bandpass filter of width B has passbands [+fc - B/2, +fc + B/2] and [-fc - B/2, -fc + B/2], totaling width 2B.',
          latex: 'N = 2 \\cdot B \\cdot \\left(\\frac{N_0}{2}\\right) = N_0 B',
        },
      ],
      visualExplanationNote:
        'Adjust Channel SNR below and inspect the flat blue Rx noise floor across the entire FFT spectrum—raising noise power lifts the floor uniformly across all frequencies.',
      simulation: {
        id: 'sim-ch4-awgn-psd',
        title: 'AWGN Noise Floor & Spectral Density Analyzer',
        description: 'Observe flat white Gaussian noise spectral floor vs. modulated signal peaks.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 2.5,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 16,
        },
      },
      practicalApplications: [
        { system: 'Cryogenic Ground-Station Low-Noise Amplifiers (LNAs)', role: 'Cooling receiver front ends to 20 K cuts N0 = kB Te by >10× compared to room temperature (290 K).' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-1a',
          title: 'Thermal Noise Floor in dBm',
          problemStatement: 'Compute the thermal noise power at room temperature T = 290 K inside a 10 MHz wireless channel (kB = 1.38 × 10⁻²³ J/K). Express in Watts and dBm.',
          given: ['T = 290 K', 'B = 10⁷ Hz', 'kB = 1.38 × 10⁻²³ J/K'],
          steps: [
            {
              label: 'Compute N0 = kB T',
              mathLatex: 'N_0 = (1.38 \\times 10^{-23})(290) = 4.002 \\times 10^{-21}\\text{ W/Hz} \\;(-174\\text{ dBm/Hz})',
              explanation: 'The universal -174 dBm/Hz thermal floor benchmark at room temperature.',
            },
            {
              label: 'Multiply by 10 MHz bandwidth',
              mathLatex: 'N = N_0 B = 4.002 \\times 10^{-14}\\text{ W} = -104\\text{ dBm}',
              explanation: '10 log10(10⁷) = +70 dB added to -174 dBm/Hz equals -104 dBm.',
            },
          ],
          finalAnswer: 'N = 4.0 × 10⁻¹⁴ W (-104 dBm).',
        },
      ],
      misconceptions: [],
      exercises: [],
      knowledgeCheck: [],
      summary: [],
      references: [],
    },
    {
      id: 'ch4-topic-2',
      slug: 'pre-vs-post-detection-snr',
      chapterId: 'dc-ch4',
      order: 2,
      title: 'Pre-Detection vs. Post-Detection SNR',
      status: 'published',
      version: '1.2.0',
      estimatedMinutes: 30,
      introduction:
        'Radio engineers distinguish sharply between Pre-Detection SNR (SNR_pre) measured right before the demodulator inside RF transmission bandwidth BT, and Post-Detection SNR (SNR_O) measured after demodulation and baseband low-pass filtering inside message bandwidth W. Comparing DSB-SC, SSB, Conventional AM, and Wideband FM under identical received power SR, noise spectral density N0, and message bandwidth W exposes how bandwidth and demodulator structure govern final link clarity.',
      objectives: [
        {
          id: 'ch4-t2-obj1',
          code: 'LO-4.2b',
          statement: 'Compute Pre-Detection SNR = SR / (N0 BT) and reference baseband SNR γ = SR / (N0 W) consistently across modulation schemes.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t2-obj2',
          code: 'LO-4.2c',
          statement: 'Derive and compare Pre-Detection and Post-Detection SNR for DSB-SC, SSB, Conventional AM, and Wideband FM.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 4.1 AWGN & Noise PSD', 'Chapter 2 AM/DSB/SSB', 'Chapter 3 Wideband FM'],
      concepts: [
        {
          id: 'ch4-c2a',
          title: 'Pre-Detection vs. Post-Detection SNR Framework (Notation: SR, N0, W, BT, γ)',
          summary: 'Pre-detection SNR = SR / (N0 BT) measures RF signal-to-noise power at the demodulator input, whereas Post-detection SNR_O measures recovered message-to-noise power at the baseband LPF output (width W).',
          whyItExists: 'Because different modulation schemes use different RF bandwidths (W for SSB, 2W for DSB-SC and AM, and 2(β + 1)fm for WBFM), pre-detection SNR alone cannot predict final baseband quality.',
          howItWorks: 'Every scheme is benchmarked against direct baseband transmission γ = SR / (N0 W). Coherent DSB-SC recovers +3 dB by rejecting quadrature noise nQ(t); SSB starts and ends at γ; Conventional AM loses power in its unmodulated carrier; and Wideband FM trades wide BT (low SNR_pre) for parabolic f² noise shaping (high SNR_O above threshold).',
          keyTakeaways: [
            'DSB-SC (BT = 2W): SNR_pre = γ/2 → coherent detection rejects nQ(t) ⇒ SNR_O = γ (FoM = 1).',
            'SSB (BT = W): SNR_pre = γ → coherent detection preserves ratio ⇒ SNR_O = γ (FoM = 1).',
            'Conventional AM (BT = 2W): SNR_pre = γ/2 → carrier carries no message ⇒ SNR_O = [μ²/(2 + μ²)]·γ ≤ γ/3 (single tone, above threshold).',
            'Wideband FM (BT = 2(β + 1)W): SNR_pre = γ / [2(β + 1)] → discriminator + LPF ⇒ SNR_O = (3/2)β²γ (single tone, above ~10–12 dB threshold).',
          ],
        },
        {
          id: 'ch4-c2b',
          title: 'Scheme-by-Scheme Physical Comparison (DSB-SC, SSB, Conventional AM, Wideband FM)',
          summary: 'At equal received power SR and AWGN density N0, SSB has +3 dB higher pre-detection SNR than DSB-SC and AM, yet DSB-SC and SSB achieve identical post-detection SNR = γ.',
          whyItExists: 'Understanding why SSB and DSB-SC tie in SNR_O, why Conventional AM suffers a ≥ 4.77 dB penalty, and when Wideband FM collapses below threshold prevents costly link-budget errors.',
          howItWorks: 'In DSB-SC, correlated upper and lower sidebands add coherently in the product detector while uncorrelated noise does not, canceling the +3 dB RF bandwidth penalty. In Conventional AM, envelope detection above threshold retains the carrier-to-sideband efficiency factor η_AM = μ²/(2 + μ²). In Wideband FM, differentiating phase noise weights output noise by f², so the baseband LPF suppresses low-frequency noise strongly as long as SNR_pre stays above ~10–12 dB.',
          keyTakeaways: [
            'Pre-detection ranking (highest to lowest at equal SR, β > 0): SSB (γ) > DSB-SC = AM (γ/2) > WBFM (γ / [2(β + 1)]).',
            'Post-detection ranking (above threshold, β ≥ 1): WBFM ((3/2)β²γ) > DSB-SC = SSB (γ) > Conventional AM (≤ γ/3).',
            'Below ~10 dB pre-detection SNR, both noncoherent AM envelope detectors and FM discriminators suffer threshold degradation, whereas coherent DSB-SC and SSB remain strictly linear.',
          ],
        },
      ],
      theoryParagraphs: [
        'At the input of any receiver demodulator, an ideal RF/IF bandpass filter of transmission bandwidth BT limits the admitted thermal noise power to N_pre = N0 BT (where N0/2 is the two-sided AWGN power spectral density). With average received signal power SR, the Pre-Detection Signal-to-Noise Ratio is SNR_pre = SR / (N0 BT). To compare schemes fairly across different RF bandwidths, we define the baseband reference SNR γ = SR / (N0 W), where W is the message bandwidth. Thus SNR_pre = (W / BT) · γ.',
        'For Double-Sideband Suppressed Carrier (DSB-SC), the signal occupies BT = 2W, so Pre-Detection SNR is SNR_pre,DSB = SR / (2 N0 W) = γ / 2. Modeling the passband noise in quadrature form n(t) = nI(t) cos(2πfc t) − nQ(t) sin(2πfc t) with E[nI²] = E[nQ²] = 2 N0 W, a coherent product detector multiplies r(t) = Ac m(t) cos(2πfc t) + n(t) by 2 cos(2πfc t) and low-pass filters to bandwidth W. This eliminates the orthogonal quadrature noise nQ(t) completely and doubles signal-to-noise ratio back to Post-Detection SNR_O,DSB = SR / (N0 W) = γ (Figure of Merit FoM = 1).',
        'For Single-Sideband (SSB), only one sideband is transmitted, halving the RF filter width to BT = W. Consequently, Pre-Detection noise power is halved (N_pre = N0 W) and Pre-Detection SNR is SNR_pre,SSB = SR / (N0 W) = γ—3 dB higher than DSB-SC at the RF input. Writing the received SSB signal as s_SSB(t) = (Ac/2)[m(t) cos(2πfc t) ∓ m̂(t) sin(2πfc t)] (average power SR = (Ac²/4) E[m²]) and narrowband noise over [fc, fc + W] as nI(t) cos(2πfc t) − nQ(t) sin(2πfc t) (where E[nI²] = E[nQ²] = N0 W), coherent multiplication by 2 cos(2πfc t) and LPF(W) yields (Ac/2) m(t) + nI(t). Thus output signal power is (Ac²/4) E[m²] = SR and output noise power is N0 W, giving Post-Detection SNR_O,SSB = SR / (N0 W) = γ (FoM = 1). Even though SSB has twice the pre-detection SNR of DSB-SC, both yield the exact same post-detection SNR.',
        'For Conventional AM, s_AM(t) = Ac[1 + ka m(t)] cos(2πfc t) (with |ka m(t)| ≤ μ ≤ 1 and zero-mean m(t)) occupies BT = 2W, so total received power is SR = (Ac²/2)[1 + ka² E[m²]] and Pre-Detection SNR is SNR_pre,AM = SR / (2 N0 W) = γ / 2. However, the unmodulated carrier carries no message information. Under envelope detection above threshold (SNR_pre ≫ 1, where r_env(t) ≈ Ac[1 + ka m(t)] + nI(t)) followed by DC removal, output message power is Ac² ka² E[m²] while baseband noise power is E[nI²] = 2 N0 W. Substituting Ac² = 2 SR / (1 + ka² E[m²]) yields Post-Detection SNR_O,AM = [ka² E[m²] / (1 + ka² E[m²])] · γ. For a sinusoidal tone (ka m(t) = μ cos(2πfm t)), SNR_O,AM = [μ² / (2 + μ²)] · γ ≤ γ / 3 (a penalty of at least 4.77 dB below DSB-SC/SSB).',
        'For Wideband FM, Carson’s Rule requires RF bandwidth BT = 2(Δf + fm) = 2(β + 1) W (with fm = W for single-tone analysis), which reduces Pre-Detection SNR to SNR_pre,FM = SR / [2(β + 1) N0 W] = γ / [2(β + 1)]. Above the FM threshold (SNR_pre,FM ≳ 10–12 dB), the limiter suppresses amplitude noise and the frequency discriminator converts phase noise nQ(t)/(2π Ac) into an output noise PSD proportional to f² over [−W, +W], yielding output noise power N_O = (2 N0 W³) / (3 Ac²) and signal output power S_O = kf² E[m²]. With SR = Ac²/2 and β = kf Am / W, Post-Detection SNR becomes SNR_O,FM = (3/2) β² γ for a single tone (or 3 D² (E[m²]/m_max²) γ in general), delivering dramatic wideband processing gain at the cost of expanded RF bandwidth and a sharp threshold collapse if SNR_pre falls below ~10 dB.',
      ],
      equations: [
        {
          id: 'eq-pre-post-snr',
          name: 'Universal Pre-Detection SNR & Reference Baseband SNR (γ)',
          latex: '\\text{SNR}_{\\text{pre}} = \\frac{S_R}{N_0 B_T} = \\frac{W}{B_T}\\,\\gamma, \\qquad \\gamma = \\frac{S_R}{N_0 W}',
          variables: [
            { symbol: 'S_R', meaning: 'Average received RF signal power', unit: 'W' },
            { symbol: 'N_0', meaning: 'Single-sided AWGN power spectral density', unit: 'W/Hz' },
            { symbol: 'B_T', meaning: 'Pre-detection RF bandpass filter bandwidth', unit: 'Hz' },
            { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
            { symbol: '\\gamma', meaning: 'Reference baseband channel SNR', unit: 'dimensionless' },
          ],
          assumptions: ['Flat white Gaussian noise of two-sided PSD N0/2 across BT'],
          physicalInterpretation: 'Shows directly how widening RF transmission bandwidth BT dilutes Pre-Detection SNR relative to baseband γ.',
        },
        {
          id: 'eq-coherent-noise-rej',
          name: 'DSB-SC Pre-Detection & Post-Detection SNR (BT = 2W)',
          latex: '\\text{SNR}_{\\text{pre,DSB}} = \\frac{S_R}{2 N_0 W} = \\frac{\\gamma}{2}, \\qquad \\text{SNR}_{O,\\text{DSB}} = \\frac{S_R}{N_0 W} = \\gamma \\quad (\\text{FoM} = 1)',
          variables: [
            { symbol: 'n_I(t), n_Q(t)', meaning: 'In-phase and quadrature noise (variance 2 N0 W each)', unit: 'V' },
          ],
          assumptions: ['Coherent local oscillator with zero phase/frequency error'],
          physicalInterpretation: 'Coherent product detection rejects orthogonal quadrature noise nQ(t), giving a +3 dB jump from pre-detection (γ/2) to post-detection (γ).',
        },
        {
          id: 'eq-snr-ssb',
          name: 'SSB Pre-Detection & Post-Detection SNR (BT = W)',
          latex: '\\text{SNR}_{\\text{pre,SSB}} = \\frac{S_R}{N_0 W} = \\gamma, \\qquad \\text{SNR}_{O,\\text{SSB}} = \\frac{S_R}{N_0 W} = \\gamma \\quad (\\text{FoM} = 1)',
          variables: [
            { symbol: 'B_{T,\\text{SSB}}', meaning: 'Single-sideband transmission bandwidth equal to W', unit: 'Hz' },
          ],
          assumptions: ['Coherent detection with Hilbert-matched single sideband and Δφ = 0'],
          physicalInterpretation: 'Halving RF bandwidth to W makes SNR_pre = γ (+3 dB over DSB-SC), and coherent detection keeps SNR_O = γ—matching DSB-SC at half the spectrum.',
        },
        {
          id: 'eq-snr-am',
          name: 'Conventional AM Pre-Detection & Post-Detection SNR (BT = 2W)',
          latex: '\\text{SNR}_{\\text{pre,AM}} = \\frac{\\gamma}{2}, \\qquad \\text{SNR}_{O,\\text{AM}} = \\frac{k_a^2 \\overline{m^2(t)}}{1 + k_a^2 \\overline{m^2(t)}}\\,\\gamma \\xrightarrow{\\text{tone}} \\frac{\\mu^2}{2 + \\mu^2}\\,\\gamma \\le \\frac{\\gamma}{3}',
          variables: [
            { symbol: '\\mu', meaning: 'AM modulation index (0 < μ ≤ 1, no over-modulation)', unit: 'dimensionless' },
            { symbol: 'k_a', meaning: 'AM amplitude sensitivity', unit: 'V⁻¹' },
          ],
          assumptions: ['High pre-detection SNR (above envelope threshold) and zero-mean message with |ka m(t)| ≤ 1'],
          physicalInterpretation: 'Carrier power wastes at least two-thirds of SR at μ = 1, capping post-detection SNR at γ/3 (−4.77 dB vs. DSB-SC/SSB).',
        },
        {
          id: 'eq-snr-wbfm',
          name: 'Wideband FM Pre-Detection & Post-Detection SNR (BT = 2(β+1)W)',
          latex: '\\text{SNR}_{\\text{pre,FM}} = \\frac{\\gamma}{2(\\beta + 1)}, \\qquad \\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}\\beta^2\\gamma \\;\\;(\\text{tone, above threshold}) \\quad \\text{or} \\quad 3 D^2 \\frac{\\overline{m^2}}{m_{\\max}^2}\\gamma',
          variables: [
            { symbol: '\\beta', meaning: 'FM modulation index Δf / fm', unit: 'rad' },
            { symbol: 'D', meaning: 'General FM deviation ratio Δf / W', unit: 'dimensionless' },
          ],
          assumptions: ['Pre-detection SNR above FM threshold (~10–12 dB); ideal hard limiter + frequency discriminator'],
          physicalInterpretation: 'Wider Carson bandwidth lowers SNR_pre, yet f² noise differentiation yields quadratic SNR gain (3/2)β²γ above threshold.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'DSB-SC Coherent Detection: Pre-Detection γ/2 → Post-Detection γ',
          explanation: 'RF filter of width BT = 2W gives SNR_pre = SR/(2N0W) = γ/2. Multiplying r(t) = Ac m(t)cos(ωct) + nI(t)cos(ωct) − nQ(t)sin(ωct) by cos(ωct) and low-pass filtering eliminates nQ(t), leaving S_O = (Ac²/4)E[m²] = SR/2 and N_O = (1/4)E[nI²] = N0 W/2.',
          latex: '\\text{SNR}_{\\text{pre,DSB}} = \\frac{\\gamma}{2}, \\qquad \\text{SNR}_{O,\\text{DSB}} = \\frac{S_R / 2}{N_0 W / 2} = \\frac{S_R}{N_0 W} = \\gamma',
        },
        {
          stepNumber: 2,
          title: 'SSB Coherent Detection: Pre-Detection γ → Post-Detection γ',
          explanation: 'SSB passes through RF filter BT = W, giving N_pre = N0 W and SNR_pre = γ. With s_SSB(t) = (Ac/2)[m(t)cos(ωct) ∓ m̂(t)sin(ωct)] (power SR = (Ac²/4)E[m²]) and noise variance E[nI²] = N0 W, multiplying by 2cos(ωct) and low-pass filtering yields y(t) = (Ac/2)m(t) + nI(t).',
          latex: '\\text{SNR}_{\\text{pre,SSB}} = \\frac{S_R}{N_0 W} = \\gamma, \\qquad \\text{SNR}_{O,\\text{SSB}} = \\frac{(A_c^2/4)\\overline{m^2}}{\\overline{n_I^2}} = \\frac{S_R}{N_0 W} = \\gamma',
        },
        {
          stepNumber: 3,
          title: 'Conventional AM Envelope Detection: Carrier Power Penalty',
          explanation: 'With BT = 2W, SNR_pre,AM = γ/2 and total power SR = (Ac²/2)(1 + ka² E[m²]). Above threshold, envelope detection recovers Ac[1 + ka m(t)] + nI(t); DC blocking leaves S_O = Ac² ka² E[m²] and N_O = E[nI²] = 2 N0 W.',
          latex: '\\text{SNR}_{O,\\text{AM}} = \\frac{A_c^2 k_a^2 \\overline{m^2}}{2 N_0 W} = \\frac{k_a^2 \\overline{m^2}}{1 + k_a^2 \\overline{m^2}}\\,\\frac{S_R}{N_0 W} = \\frac{\\mu^2}{2 + \\mu^2}\\,\\gamma \\quad (\\text{single tone})',
        },
        {
          stepNumber: 4,
          title: 'Wideband FM: Bandwidth Dilution vs. Parabolic Noise Shaping',
          explanation: 'Carson bandwidth BT = 2(β + 1)W reduces SNR_pre to γ / [2(β + 1)]. Above threshold, frequency differentiation multiplies phase-noise PSD N0/Ac² by f², integrating over [−W, W] to N_O = 2 N0 W³/(3 Ac²) while S_O = kf² E[m²].',
          latex: '\\text{SNR}_{\\text{pre,FM}} = \\frac{\\gamma}{2(\\beta+1)}, \\qquad \\text{SNR}_{O,\\text{FM}} = \\frac{k_f^2 \\overline{m^2}}{2 N_0 W^3 / (3 A_c^2)} \\xrightarrow{\\text{tone } (\\Delta f = \\beta W)} \\frac{3}{2}\\beta^2\\gamma',
        },
      ],
      visualExplanationNote: '',
      practicalApplications: [
        { system: 'RF Link Budget Design', role: 'Link engineers size transmit power and RF filter width BT so Pre-Detection SNR clears detector threshold (~10–12 dB for FM/AM envelope) while Post-Detection SNR satisfies audio/data quality specs.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-2',
          title: 'Complete 4-Scheme Pre-Detection & Post-Detection SNR Comparison',
          problemStatement: 'Four links deliver the exact same received power SR = 100 μW across W = 5 kHz baseband in AWGN with N0 = 10⁻¹⁰ W/Hz. Compute Pre-Detection SNR and Post-Detection SNR (linear and dB) for: (a) DSB-SC, (b) SSB, (c) Conventional AM (μ = 0.8), and (d) Wideband FM (β = 4, fm = W = 5 kHz).',
          given: ['SR = 10⁻⁴ W', 'W = 5000 Hz', 'N0 = 10⁻¹⁰ W/Hz ⇒ γ = SR / (N0 W) = 200 (23.01 dB)', 'μ = 0.8 (AM)', 'β = 4 (WBFM)'],
          steps: [
            {
              label: '(a) DSB-SC (BT = 2W = 10 kHz)',
              mathLatex: '\\text{SNR}_{\\text{pre,DSB}} = \\frac{\\gamma}{2} = 100\\;(20.00\\text{ dB}), \\qquad \\text{SNR}_{O,\\text{DSB}} = \\gamma = 200\\;(23.01\\text{ dB})',
              explanation: 'Coherent detection cancels quadrature noise nQ, gaining +3.01 dB over pre-detection SNR.',
            },
            {
              label: '(b) SSB (BT = W = 5 kHz)',
              mathLatex: '\\text{SNR}_{\\text{pre,SSB}} = \\gamma = 200\\;(23.01\\text{ dB}), \\qquad \\text{SNR}_{O,\\text{SSB}} = \\gamma = 200\\;(23.01\\text{ dB})',
              explanation: 'SSB starts 3.01 dB higher at the RF input than DSB-SC, and ends at the exact same Post-Detection SNR = 23.01 dB.',
            },
            {
              label: '(c) Conventional AM (BT = 2W = 10 kHz, μ = 0.8)',
              mathLatex: '\\text{SNR}_{\\text{pre,AM}} = \\frac{\\gamma}{2} = 100\\;(20.00\\text{ dB}), \\qquad \\text{SNR}_{O,\\text{AM}} = \\frac{0.8^2}{2 + 0.8^2}(200) = 48.48\\;(16.86\\text{ dB})',
              explanation: 'Because 20.00 dB is well above envelope threshold, envelope detection works cleanly, but carrier overhead costs −6.15 dB relative to DSB-SC/SSB.',
            },
            {
              label: '(d) Wideband FM (BT = 2(4+1)·5 kHz = 50 kHz)',
              mathLatex: '\\text{SNR}_{\\text{pre,FM}} = \\frac{200}{2(5)} = 20\\;(13.01\\text{ dB}), \\qquad \\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}(4^2)(200) = 4800\\;(36.81\\text{ dB})',
              explanation: 'Although BT = 50 kHz drops SNR_pre to 13.01 dB, it stays safely above the ~10–12 dB FM threshold, yielding +13.80 dB gain over DSB-SC/SSB.',
            },
          ],
          finalAnswer: 'Pre-Detection: SSB 23.01 dB > DSB-SC & AM 20.00 dB > WBFM 13.01 dB. Post-Detection: WBFM 36.81 dB > DSB-SC & SSB 23.01 dB > AM (μ=0.8) 16.86 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-2',
          myth: 'Higher Pre-Detection SNR always guarantees higher Post-Detection SNR (so SSB must beat DSB-SC and WBFM in output SNR).',
          reality: 'Pre-detection SNR only measures RF noise inside BT before the detector. Coherent DSB-SC discards half the input noise (+3 dB), matching SSB at SNR_O = γ, while WBFM above threshold trades lower SNR_pre for massive quadratic post-detection SNR gain.',
          engineeringConsequence: 'Always evaluate both SNR_pre (to check threshold margin) and SNR_O (to check final baseband fidelity).',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-2',
          prompt: 'For γ = 20 dB (100 linear), compute both SNR_pre and SNR_O (in dB) for SSB, DSB-SC, Conventional AM (μ = 1.0), and Wideband FM (β = 3).',
          hint: 'Use BT/W = 1 (SSB), 2 (DSB-SC, AM), and 2(β+1) = 8 (WBFM). Check whether WBFM SNR_pre exceeds ~10 dB.',
          solutionSummary: 'SSB: pre 20.0 dB, post 20.0 dB; DSB-SC: pre 17.0 dB, post 20.0 dB; AM (μ=1): pre 17.0 dB, post 15.2 dB (γ/3); WBFM (β=3): pre 11.0 dB (near threshold), post 31.3 dB.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-2',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-2',
          type: 'numerical',
          prompt: 'At equal received power SR and baseband benchmark SNR γ = 20 dB, which scheme has the highest Pre-Detection SNR and which has the lowest Post-Detection SNR (above threshold, μ = 1.0, β = 4)?',
          options: [
            'Highest Pre-Detection: DSB-SC; Lowest Post-Detection: SSB',
            'Highest Pre-Detection: SSB (20 dB); Lowest Post-Detection: Conventional AM (15.2 dB)',
            'Highest Pre-Detection: WBFM; Lowest Post-Detection: DSB-SC',
            'All four schemes have identical Pre-Detection and Post-Detection SNR',
          ],
          correctIndex: 1,
          explanation: 'SSB uses the narrowest RF filter (BT = W), giving the highest SNR_pre = γ = 20 dB. Conventional AM (even at μ = 1) wastes 2/3 of power in its carrier, giving the lowest SNR_O = γ/3 ≈ 15.2 dB.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Pre-detection SNR = SR / (N0 BT) = (W / BT) γ decreases as RF filter bandwidth BT expands.',
        'DSB-SC (SNR_pre = γ/2) and SSB (SNR_pre = γ) both deliver Post-Detection SNR_O = γ under coherent detection.',
        'Conventional AM (SNR_pre = γ/2) loses carrier power, capping Post-Detection SNR at [μ²/(2 + μ²)]γ ≤ γ/3.',
        'Wideband FM (SNR_pre = γ/[2(β+1)]) achieves SNR_O = (3/2)β²γ above threshold (~10–12 dB) before collapsing below threshold.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch4-topic-3',
      slug: 'figure-of-merit-comparison',
      chapterId: 'dc-ch4',
      order: 3,
      title: 'Figure of Merit Across Modulation Schemes',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 24,
      introduction:
        'Noise sets the ultimate limit on communication range and fidelity. By comparing post-detection SNR against a baseband reference SNR (Channel SNR γ = S_R / (N0 W)), the Figure of Merit exposes which modulation schemes resist noise best.',
      objectives: [
        {
          id: 'ch4-t3-obj1',
          code: 'LO-4.2a',
          statement: 'Calculate Figure of Merit FoM = SNR_O / γ for AM, DSB-SC, SSB, PM, and FM.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 2 AM Efficiency', 'Chapter 3 FM Carson Bandwidth', 'Topic 4.2 Pre/Post SNR'],
      concepts: [
        {
          id: 'ch4-c1',
          title: 'Scheme-by-Scheme Figure of Merit',
          summary: 'DSB-SC and SSB achieve FoM = 1, conventional AM suffers FoM = μ²/(2 + μ²) ≤ 1/3, while Wideband FM reaches FoM = 3β²/2 above threshold.',
          whyItExists: 'Link budget engineers must choose modulation based on available transmit power and channel bandwidth.',
          howItWorks: 'Because FM noise PSD after differentiation grows quadratically with frequency (f²), low-pass audio filtering suppresses most high-frequency noise, creating processing gain.',
          keyTakeaways: [
            'SSB and DSB-SC have identical ideal noise figure of merit (1.0).',
            'Conventional AM wastes power in the carrier, capping single-tone FoM at 1/3 (-4.77 dB).',
            'Wideband FM achieves huge SNR gain (∝ β²) above the ~10 dB threshold.',
          ],
        },
      ],
      theoryParagraphs: [
        'To compare modulation schemes fairly at identical received signal power SR and AWGN spectral density N0/2, engineers evaluate the Figure of Merit: FoM = SNR_O / γ, where γ = SR / (N0 W). Direct baseband, DSB-SC, and SSB all achieve FoM = 1 because 100% of received power resides in useful sidebands without extra carrier waste.',
        'Conventional AM suffers an intrinsic penalty because its carrier power carries no information: for sinusoidal modulation, FoM_AM = μ²/(2 + μ²) ≤ 1/3 (at least 4.77 dB worse than DSB-SC/SSB). In contrast, FM differentiation produces an output noise spectrum weighted by f², concentrating noise power near the top edge of the audio band while leaving low frequencies virtually quiet—yielding FoM_FM = (3/2)β² for a single sinusoid (or 3β² Pm/max|m|² in general).',
      ],
      equations: [
        {
          id: 'eq-fom-table',
          name: 'Modulation Figure of Merit Comparison (Single Tone)',
          latex: '\\text{FoM}_{\\text{DSB/SSB}} = 1, \\quad \\text{FoM}_{\\text{AM}} = \\frac{\\mu^2}{2 + \\mu^2} \\le \\frac{1}{3}, \\quad \\text{FoM}_{\\text{PM}} = \\frac{(\\Delta\\theta)^2}{2}, \\quad \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
          variables: [
            { symbol: '\\mu', meaning: 'AM modulation index (≤ 1)' },
            { symbol: '\\Delta\\theta', meaning: 'PM peak phase deviation', unit: 'rad' },
            { symbol: '\\beta', meaning: 'FM modulation index' },
          ],
          assumptions: ['High pre-detection SNR above detector threshold; single-tone sinusoidal message'],
          physicalInterpretation: 'Quantifies whether a modulation scheme wastes power (AM < 1), matches baseband (DSB/SSB = 1), or trades bandwidth for SNR gain (FM/PM > 1).',
        },
        {
          id: 'eq-fom-fm',
          name: 'Wideband FM Post-Detection SNR (Above Threshold)',
          latex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2} \\beta^2 \\gamma',
          variables: [
            { symbol: '\\gamma', meaning: 'Reference baseband channel SNR SR/(N0 W)' },
          ],
          assumptions: ['Pre-detection SNR well above threshold (~10–12 dB)'],
          physicalInterpretation: 'Demonstrates quadratic SNR improvement with bandwidth expansion β.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Deriving Parabolic FM Output Noise Power',
          explanation: 'Differentiation multiplies flat phase-noise PSD (N0 / Ac²) by f², which integrates across [-W, +W] to yield W³/3 scaling.',
          latex: 'N_{O,\\text{FM}} = \\frac{N_0}{A_c^2 k_f^2} \\int_{-W}^{W} f^2\\, df = \\frac{2 N_0 W^3}{3 A_c^2 k_f^2} \\implies \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
        },
      ],
      visualExplanationNote:
        'Switch the Modulation Scheme selector below between Conventional AM, DSB-SC, SSB-USB, Wideband FM, and PM at identical Channel SNR to compare Output SINAD and bandwidth directly.',
      simulation: {
        id: 'sim-ch4-scheme-compare',
        title: 'Multi-Scheme Noise Performance Bench',
        description: 'Compare AM, DSB-SC, SSB, FM, and PM under identical AWGN channel conditions.',
        presetMode: 'scheme-snr-compare',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
      practicalApplications: [
        { system: 'Deep-Space & Satellite Downlinks', role: 'Engineers trade abundant bandwidth for power efficiency using wideband angle modulation and coding.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-1',
          title: 'Comparing AM, DSB-SC, and WBFM Output SNR',
          problemStatement: 'A link has benchmark baseband SNR γ = 20 dB (100 linear). Compare output SNR for Conventional AM (μ = 0.8), DSB-SC, and FM with β = 4.',
          given: ['γ = 100 (20 dB)', 'μ = 0.8', 'β = 4'],
          steps: [
            {
              label: 'Conventional AM (μ = 0.8)',
              mathLatex: '\\text{SNR}_{O,\\text{AM}} = \\frac{0.64}{2.64}(100) = 24.24 \\; (13.8\\text{ dB})',
              explanation: 'AM loses 6.2 dB due to carrier power overhead.',
            },
            {
              label: 'DSB-SC / SSB (FoM = 1)',
              mathLatex: '\\text{SNR}_{O,\\text{DSB-SC}} = 1 \\times 100 = 20.0\\text{ dB}',
              explanation: 'DSB-SC and SSB match baseband benchmark SNR.',
            },
            {
              label: 'WBFM with β = 4',
              mathLatex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}(4)^2 (100) = 2400 \\; (33.8\\text{ dB})',
              explanation: 'FM delivers a +13.8 dB gain over DSB-SC and +20 dB over AM.',
            },
          ],
          finalAnswer: 'AM: 13.8 dB; DSB-SC/SSB: 20.0 dB; WBFM (β=4): 33.8 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-1',
          myth: 'SSB outperforms DSB-SC in output SNR because it uses half the bandwidth.',
          reality: 'At equal received power SR, SSB and DSB-SC yield the exact same output SNR (FoM = 1) because DSB-SC’s coherent detector cancels quadrature noise.',
          engineeringConsequence: 'Choose SSB over DSB-SC for spectral efficiency (50% bandwidth), not for SNR gain.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-1',
          prompt: 'Calculate the Figure of Merit for conventional AM operating at μ = 0.5 and express the penalty in dB relative to SSB.',
          hint: 'Use FoM = μ² / (2 + μ²) and convert via 10 log10(FoM).',
          solutionSummary: 'FoM = 0.25 / 2.25 = 1/9 ≈ 0.111 (-9.54 dB penalty).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-1',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-3',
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
        'Figure of Merit normalizes output SNR against baseband benchmark γ.',
        'AM suffers ≥ 4.77 dB power penalty; DSB-SC and SSB achieve FoM = 1.',
        'WBFM exchanges bandwidth expansion (β) for quadratic SNR gain above threshold.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch4-topic-4',
      slug: 'pre-emphasis-threshold-and-tradeoffs',
      chapterId: 'dc-ch4',
      order: 4,
      title: 'Noise Performance Trade-Offs & FM Threshold',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Wideband FM achieves strong SNR gain, yet two physical realities constrain practical system design: FM noise grows parabolically at high audio frequencies, and widening Carson bandwidth indefinitely eventually pushes Pre-Detection SNR below the threshold floor.',
      objectives: [
        {
          id: 'ch4-t4-obj1',
          code: 'LO-4.2d',
          statement: 'Explain how Pre-Emphasis and De-Emphasis filters flatten FM’s parabolic f² noise spectrum to boost output SNR.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch4-t4-obj2',
          code: 'LO-4.2e',
          statement: 'Balance the power-vs-bandwidth trade-off between Carson bandwidth expansion and the FM noise threshold.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 4.3 Figure of Merit', 'Topic 3.4 FM Threshold Effect'],
      concepts: [
        {
          id: 'ch4-c4a',
          title: 'Pre-Emphasis & De-Emphasis Filtering',
          summary: 'Boosting high-frequency audio before FM modulation (Pre-Emphasis) and attenuating it equally after detection (De-Emphasis) leaves music intact while cutting parabolic f² noise.',
          whyItExists: 'Speech and music energy falls rapidly above 2 kHz, whereas FM demodulator noise PSD climbs rapidly with f².',
          howItWorks: 'In North American FM broadcast, a 75 μs RC network sets corner frequency f1 = 1/(2π·75 μs) ≈ 2.12 kHz, improving stereo SNR by ~10–13 dB.',
          keyTakeaways: [
            'Pre-emphasis H_pe(f) = 1 + j(f/f1) and De-emphasis H_de(f) = 1/(1 + j(f/f1)) multiply to unity across the signal path.',
            'De-emphasis acts after the FM demodulator, so only noise sees its attenuation.',
            'Increasing β raises FoM_FM until Pre-Detection SNR drops below ~10–12 dB, triggering sudden threshold collapse.',
          ],
        },
      ],
      theoryParagraphs: [
        'Because FM demodulator output noise spectral density rises quadratically as f² across [0, W], upper audio frequencies (2 kHz to 15 kHz) suffer disproportionately from hiss—precisely where real speech and music have minimal energy. Engineers exploit this mismatch with Pre-Emphasis and De-Emphasis: a high-pass filter H_pe(f) boosts high audio frequencies at the transmitter, and an exact inverse low-pass filter H_de(f) at the receiver restores flat audio response while slashing high-frequency FM noise.',
        'Similarly, link designers cannot obtain infinite SNR simply by cranking β toward infinity. Because Pre-Detection SNR = SR / (N0 · 2(β + 1)fm), making β too large dilutes RF signal-to-noise ratio inside the wider receiver filter until it drops below ~10 dB. At that point, noise phase clicks overwhelm the signal and output SNR collapses below baseband—illustrating the fundamental power-bandwidth trade-off formalized later in Shannon’s channel capacity theorem.',
      ],
      equations: [
        {
          id: 'eq-pre-de-emphasis',
          name: 'Pre-Emphasis & De-Emphasis Transfer Functions',
          latex: 'H_{\\text{pe}}(f) = 1 + j\\frac{f}{f_1}, \\qquad H_{\\text{de}}(f) = \\frac{1}{1 + j(f/f_1)}, \\qquad f_1 = \\frac{1}{2\\pi \\tau}',
          variables: [
            { symbol: '\\tau', meaning: 'Time constant (75 μs North America, 50 μs Europe)', unit: 's' },
            { symbol: 'f_1', meaning: 'Corner frequency (~2.12 kHz for 75 μs)', unit: 'Hz' },
          ],
          assumptions: ['Message PSD decays significantly above f1'],
          physicalInterpretation: 'Signal experiences H_pe · H_de = 1 (flat), while parabolic f² noise experiences |H_de(f)|² attenuation above f1.',
        },
        {
          id: 'eq-fm-thresh-bound',
          name: 'Maximum Useful β Before FM Threshold',
          latex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2(\\beta + 1)} \\ge \\text{SNR}_{\\text{th}} \\;(\\approx 10\\text{–}12\\text{ dB})',
          variables: [
            { symbol: '\\text{SNR}_{\\text{th}}', meaning: 'Detector threshold pre-detection SNR' },
          ],
          assumptions: ['Standard limiter-discriminator without feedback extension'],
          physicalInterpretation: 'Caps maximum usable bandwidth expansion β for a given received power budget.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'De-Emphasis Noise Reduction Factor',
          explanation: 'Integrate parabolic noise f² attenuated by |H_de(f)|² = 1/(1 + (f/f1)²) from 0 to W and compare with unemphasized W³/3.',
          latex: 'D_{\\text{de}} = \\frac{\\int_0^W f^2\\,df}{\\int_0^W \\frac{f^2}{1 + (f/f_1)^2}\\,df} = \\frac{(W/f_1)^3}{3\\big[(W/f_1) - \\arctan(W/f_1)\\big]}',
        },
      ],
      visualExplanationNote: '',
      practicalApplications: [
        { system: '75 μs / 50 μs Commercial FM Broadcast & Vinyl RIAA Equalization', role: 'Applies identical high-frequency pre-boosting before noisy channels and de-emphasis at playback.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-4',
          title: 'Broadcast FM De-Emphasis Gain',
          problemStatement: 'For North American FM broadcast (τ = 75 μs → f1 = 2.12 kHz) and W = 15 kHz audio bandwidth, estimate the noise suppression factor D_de.',
          given: ['f1 = 2.12 kHz', 'W = 15 kHz', 'W / f1 ≈ 7.08'],
          steps: [
            {
              label: 'Compute ratio W / f1 and arctan(W/f1)',
              mathLatex: '\\frac{W}{f_1} = 7.08, \\qquad \\arctan(7.08) = 1.430\\text{ rad}',
              explanation: 'Evaluate the exact integral ratio.',
            },
            {
              label: 'Evaluate D_de in linear and dB units',
              mathLatex: 'D_{\\text{de}} = \\frac{(7.08)^3}{3(7.08 - 1.430)} = \\frac{354.9}{16.95} \\approx 20.9 \\; (+13.2\\text{ dB})',
              explanation: 'De-emphasis adds over +13 dB of additional noise immunity on top of WBFM gain.',
            },
          ],
          finalAnswer: 'De-emphasis improves output SNR by +13.2 dB.',
        },
      ],
      misconceptions: [],
      exercises: [],
      knowledgeCheck: [],
      summary: [],
      references: [],
    },
  ],
};
