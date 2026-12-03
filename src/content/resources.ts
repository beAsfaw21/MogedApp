import type {
  ExternalEngineeringResource,
  ExternalResourceCategory,
  FormulaReferenceItem,
  GlossaryCategory,
  GlossaryTerm,
  ResourceLabLaunchConfig,
} from '../types/curriculum';
import { getChapterById } from './registry/curriculumRegistry';
import { getTradeoffById } from './tradeoffs/tradeoffRegistry';

export const FORMULA_CATEGORY_OPTIONS: Array<{
  id: 'all' | FormulaReferenceItem['category'];
  label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
];

export const GLOSSARY_CATEGORY_OPTIONS: Array<{
  id: 'all' | GlossaryCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Terms' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM & SSB' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
  { id: 'digital-comms', label: 'Digital Mod & ISI' },
  { id: 'rf-systems', label: 'RF & Receiver Arch' },
];

export const EXTERNAL_RESOURCE_CATEGORIES: Array<{
  id: 'all' | ExternalResourceCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Libraries' },
  { id: 'textbooks', label: 'Textbooks & Guides' },
  { id: 'standards', label: 'Telecom Standards' },
  { id: 'signal-processing', label: 'Signal Processing' },
  { id: 'mathematics', label: 'Math References' },
  { id: 'simulation-docs', label: 'Simulation & SDR Docs' },
  { id: 'oer', label: 'Open Courseware (OER)' },
];

export const externalEngineeringResources: ExternalEngineeringResource[] = [
  {
    id: 'ext-mit-signals',
    title: 'MIT OCW RES.6-007: Signals and Systems',
    category: 'oer',
    sourceAttribution: 'MIT OpenCourseWare · Prof. Alan V. Oppenheim',
    description:
      'Free full video lectures, class notes, and practice problems covering Fourier series, Fourier transforms, sampling, and modulation.',
    url: 'https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/',
    relatedChapterIds: ['dc-ch1', 'dc-ch5'],
  },
  {
    id: 'ext-mit-digcomm',
    title: 'MIT OCW 6.450: Principles of Digital Communications I',
    category: 'oer',
    sourceAttribution: 'MIT OpenCourseWare · Prof. Robert G. Gallager',
    description:
      'Open course notes explaining random noise processes, AWGN detection, Nyquist Inter-Symbol Interference (ISI) rules, and signal constellations.',
    url: 'https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/',
    relatedChapterIds: ['dc-ch4', 'dc-ch5', 'dc-ch6'],
  },
  {
    id: 'ext-mit-602',
    title: 'MIT OCW 6.02: Digital Communication Systems',
    category: 'oer',
    sourceAttribution: 'MIT OpenCourseWare · Dept. of EECS',
    description:
      'Practical MIT course notes linking baseband wires, Inter-Symbol Interference (ISI), eye diagrams, equalizers, and link protocols.',
    url: 'https://ocw.mit.edu/courses/6-02-introduction-to-eecs-ii-digital-communication-systems-fall-2012/',
    relatedChapterIds: ['dc-ch5', 'dc-ch6', 'dc-ch7'],
  },
  {
    id: 'ext-dspguide',
    title: "The Scientist and Engineer's Guide to Digital Signal Processing",
    category: 'textbooks',
    sourceAttribution: 'Steven W. Smith · Free Online Edition',
    description:
      'Clear, plain-English free engineering textbook covering Fast Fourier Transform (FFT) spectra, windows, I/Q signals, and linear filters.',
    url: 'https://www.dspguide.com/pdfbook.htm',
    relatedChapterIds: ['dc-ch1', 'dc-ch4'],
  },
  {
    id: 'ext-jos-mdft',
    title: 'Mathematics of the Discrete Fourier Transform (DFT)',
    category: 'textbooks',
    sourceAttribution: 'Julius O. Smith III · Stanford CCRMA',
    description:
      'Free online book explaining complex waves, orthogonality, Parseval power rules, and frequency spectra step by step.',
    url: 'https://ccrma.stanford.edu/~jos/mdft/',
    relatedChapterIds: ['dc-ch1'],
  },
  {
    id: 'ext-pysdr',
    title: 'PySDR: A Guide to SDR and DSP Using Python',
    category: 'textbooks',
    sourceAttribution: 'Marc Lichtman · Open-Access SDR Textbook',
    description:
      'Hands-on guide to In-Phase / Quadrature (I/Q) sampling, PSK/QAM constellations, pulse shaping, synchronization, and Software-Defined Radio (SDR).',
    url: 'https://pysdr.org/',
    relatedChapterIds: ['dc-ch1', 'dc-ch5', 'dc-ch6'],
  },
  {
    id: 'ext-itu-r',
    title: 'ITU-R Radiocommunication Sector Standards & Spectrum',
    category: 'standards',
    sourceAttribution: 'International Telecommunication Union (ITU)',
    description:
      'Global radio rules covering frequency bands, AM and FM signal classes, occupied bandwidth (99% power rule), and satellite interference.',
    url: 'https://www.itu.int/en/ITU-R/Pages/default.aspx',
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch7'],
  },
  {
    id: 'ext-3gpp-specs',
    title: '3GPP Technical Specifications (LTE & 5G NR Physical Layer)',
    category: 'standards',
    sourceAttribution: '3rd Generation Partnership Project (3GPP)',
    description:
      'Official 4G LTE and 5G NR standards detailing Orthogonal Frequency-Division Multiplexing (OFDM), QPSK/256-QAM, and Massive MIMO.',
    url: 'https://www.3gpp.org/specifications-technologies/specifications-by-series',
    relatedChapterIds: ['dc-ch5', 'dc-ch7'],
  },
  {
    id: 'ext-etsi-standards',
    title: 'ETSI Open Telecommunications & Broadcast Standards',
    category: 'standards',
    sourceAttribution: 'European Telecommunications Standards Institute',
    description:
      'Free engineering standards for digital radio broadcasting, satellite television links, and wireless receiver rules.',
    url: 'https://www.etsi.org/standards/',
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch7'],
  },
  {
    id: 'ext-keysight-an150',
    title: 'Keysight Application Note AN 150: Spectrum Analysis Basics',
    category: 'signal-processing',
    sourceAttribution: 'Keysight Technologies · Engineering App Note (PDF)',
    description:
      'Classic lab guide explaining resolution bandwidth, AM/FM sidebands, Bessel carrier nulls, and thermal noise measurements.',
    url: 'https://www.keysight.com/us/en/assets/7018-06714/application-notes/5952-0292.pdf',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
  },
  {
    id: 'ext-jos-sasp',
    title: 'Spectral Audio Signal Processing (Analytic Signals & Windows)',
    category: 'signal-processing',
    sourceAttribution: 'Julius O. Smith III · Stanford CCRMA',
    description:
      'In-depth guide to Hilbert transforms, analytic signal envelopes, instantaneous frequency, and filter window trade-offs.',
    url: 'https://ccrma.stanford.edu/~jos/sasp/',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3'],
  },
  {
    id: 'ext-nist-dlmf-bessel',
    title: 'NIST DLMF Chapter 10: Bessel Functions Jn(β)',
    category: 'mathematics',
    sourceAttribution: 'National Institute of Standards and Technology (NIST)',
    description:
      'Official reference tables and formulas for Bessel functions Jn(β), which give the height of FM and PM sidebands.',
    url: 'https://dlmf.nist.gov/10',
    relatedChapterIds: ['dc-ch3'],
  },
  {
    id: 'ext-nist-dlmf-transforms',
    title: 'NIST DLMF §1.14: Fourier & Hilbert Integral Transforms',
    category: 'mathematics',
    sourceAttribution: 'National Institute of Standards and Technology (NIST)',
    description:
      'Standard mathematical definitions for Fourier and Hilbert transforms and Parseval energy conservation rules.',
    url: 'https://dlmf.nist.gov/1.14',
    relatedChapterIds: ['dc-ch1'],
  },
  {
    id: 'ext-scipy-signal',
    title: 'SciPy Signal Processing API Reference (scipy.signal)',
    category: 'simulation-docs',
    sourceAttribution: 'SciPy Community Documentation',
    description:
      'Documentation for Python digital filter design, power spectrum estimation, frequency chirps, and correlation tools.',
    url: 'https://docs.scipy.org/doc/scipy/reference/signal.html',
    relatedChapterIds: ['dc-ch1', 'dc-ch4', 'dc-ch6'],
  },
  {
    id: 'ext-scipy-hilbert',
    title: 'SciPy Analytic Signal Reference (scipy.signal.hilbert)',
    category: 'simulation-docs',
    sourceAttribution: 'SciPy Community Documentation',
    description:
      'Code guide showing how FFT computes the analytic signal z(t) = x(t) + j·x̂(t), signal envelope, and instantaneous frequency.',
    url: 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.hilbert.html',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3'],
  },
  {
    id: 'ext-gnuradio',
    title: 'GNU Radio Open-Source Software-Defined Radio Framework',
    category: 'simulation-docs',
    sourceAttribution: 'GNU Radio Project',
    description:
      'Free real-time Digital Signal Processing (DSP) toolkit for building I/Q modulators, Costas loops, matched filters, and live radio links.',
    url: 'https://www.gnuradio.org/',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch6'],
  },
];

export const formulaReferenceItems: FormulaReferenceItem[] = [
  {
    id: 'fr-1',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-1',
    sectionId: 'eq-avg-power',
    lessonLabel: 'Signals Chapter → Periodic Power & Parseval',
    chapterReferenceLabel: 'Chapter 1 · §1.1 Periodic Signals & Average Power',
    title: 'Periodic Average Power (Parseval’s Theorem)',
    category: 'signals',
    latex:
      'P_x = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} |x(t)|^2\\, dt = \\sum_{n=-\\infty}^{\\infty} |c_n|^2',
    plainTextFormula: 'Px = (1/T0) * integral_{-T0/2}^{T0/2} |x(t)|^2 dt = sum_{n=-inf}^{inf} |cn|^2',
    notes: 'Parseval’s theorem shows that total signal power in time equals the sum of all harmonic powers in frequency.',
    physicalMeaning:
      'The average power delivered by a repeating signal across a 1 Ω load equals the sum of squared harmonic strengths in its spectrum. Different harmonics never mix power with each other.',
    variables: [
      { symbol: 'P_x', meaning: 'Normalized average signal power', unit: 'W (across 1 Ω) or V²' },
      { symbol: 'T_0', meaning: 'One full repeat period (T_0 = 1/f_0)', unit: 's' },
      { symbol: 'x(t)', meaning: 'Repeating signal over time', unit: 'V' },
      { symbol: 'c_n', meaning: 'Complex harmonic strength at frequency n·f_0', unit: 'V' },
    ],
    assumptions: [
      'Signal x(t) repeats cleanly every T_0 seconds with finite average power.',
      'Power is normalized into a 1 Ω load (divide by R_L for another resistor value).',
      'Works across any time window of exact length T_0.',
    ],
    practicalApplication:
      'Used in spectrum analyzers and radio amplifier tests to add up total channel power directly from measured frequency spikes.',
    workedExample: {
      problem: 'Find the normalized average power of x(t) = 2 cos(2π·100t) + 1 sin(2π·300t) V.',
      steps: [
        'Find the complex harmonic weights: |c_{±1}| = 2/2 = 1.0 V and |c_{±3}| = 1/2 = 0.5 V.',
        'Add squared magnitudes: P_x = |c_{-1}|² + |c_1|² + |c_{-3}|² + |c_3|² = 1² + 1² + 0.5² + 0.5² = 2.5 W.',
        'Check using Root Mean Square (RMS) power: (2²/2) + (1²/2) = 2.0 + 0.5 = 2.5 W (V_rms = √2.5 ≈ 1.581 V).',
      ],
      result: 'P_x = 2.50 W (V_rms = 1.581 V)',
    },
    commonMistakes: [
      'Forgetting the factor of 1/2 for real sine waves: A cos(ω0 t) splits power evenly between +f0 and −f0 (each |c_{±1}|² = A²/4, sum = A²/2).',
      'Adding RMS voltages straight together instead of squaring and adding powers first.',
    ],
    calculatorId: 'parseval-power',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'gibbs-square',
      configPatch: {
        source: { waveform: 'square', frequencyHz: 32, harmonicsCount: 9, amplitude: 1.0 },
        txRx: { modulation: 'baseband', demodulation: 'none' },
        channel: { awgnEnabled: false },
      },
      visibleTraces: ['message', 'fourierApprox'],
      activeTab: 'source',
      summaryText:
        'Loaded a 32 Hz square wave with 9 Fourier harmonics. Watch the partial sum power move closer to the ideal square-wave power (A² = 1.0 W).',
      calibratedModelLabel: 'Parseval Harmonic Sum · 32 Hz Square Wave (N = 9)',
      equationLatex: 'P_x = \\sum_{n=-N}^{N} |c_n|^2 \\xrightarrow{N\\to\\infty} \\frac{1}{T_0}\\int_{T_0} |x(t)|^2 dt',
      parameterBadges: [
        { label: 'Waveform', value: 'Square' },
        { label: 'f0', value: '32 Hz' },
        { label: 'Harmonics N', value: '9' },
      ],
    },
    relatedFormulaIds: ['fr-2', 'fr-4'],
    relatedGlossaryIds: ['gl-parseval', 'gl-fourier-series', 'gl-gibbs', 'gl-baseband'],
    relatedTradeoffIds: ['cmp-ch1-time-vs-freq', 'cmp-ch1-fs-vs-ft'],
    relatedExternalIds: ['ext-mit-signals', 'ext-jos-mdft'],
  },
  {
    id: 'fr-2',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-3',
    sectionId: 'eq-rect-sinc',
    lessonLabel: 'Fourier Chapter → Rectangular Pulse Section',
    chapterReferenceLabel: 'Chapter 1 · §1.3 Fourier Transform & Bandwidth',
    title: 'Rectangular Pulse Fourier Transform',
    category: 'fourier',
    latex:
      '\\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau) = \\tau\\,\\frac{\\sin(\\pi f\\tau)}{\\pi f\\tau}',
    plainTextFormula: 'F{rect(t/tau)} = tau * sinc(f * tau) = tau * sin(pi*f*tau) / (pi*f*tau)',
    notes: 'The first spectral zero occurs at frequency f = 1/τ Hz.',
    physicalMeaning:
      'Making a pulse shorter in time (smaller τ) forces its frequency spectrum to stretch wider along a sinc curve whose first zero sits at 1/τ.',
    variables: [
      { symbol: '\\text{rect}(t/\\tau)', meaning: '1 V rectangular pulse centered at t = 0 with width τ', unit: 'V (normalized)' },
      { symbol: '\\tau', meaning: 'Pulse length in time', unit: 's' },
      { symbol: 'f', meaning: 'Frequency', unit: 'Hz' },
      { symbol: '\\text{sinc}(u)', meaning: 'Normalized engineering sinc function sin(πu)/(πu), with sinc(0)=1', unit: 'dimensionless' },
    ],
    assumptions: [
      'Pulse is centered symmetrically around t = 0 with finite energy (E = A²τ).',
      'Uses engineering sinc(u) = sin(πu)/(πu), not sin(u)/u.',
      'Shifting the pulse in time changes its phase but leaves height |X(f)| unchanged.',
    ],
    practicalApplication:
      'Sets the main-lobe bandwidth of digital square bit pulses (B_null = 1/T_b) and radar pulses.',
    workedExample: {
      problem: 'A 1 V rectangular pulse lasts τ = 2 ms. Find its center spectral height X(0) and its first positive zero frequency.',
      steps: [
        'At f = 0, sinc(0) = 1, so X(0) = τ = 2 × 10⁻³ V/Hz.',
        'Zeros occur when f·τ = ±1, ±2, ... → first positive zero is f_1 = 1/τ = 1 / 0.002 s = 500 Hz.',
      ],
      result: 'X(0) = 0.002 V/Hz; first zero at f = 500 Hz (total main lobe width 1000 Hz).',
    },
    commonMistakes: [
      'Mixing up unnormalized sinc(x) = sin(x)/x (zero at π) with normalized sinc(fτ) = sin(πfτ)/(πfτ) (zero at fτ = 1).',
      'Thinking a rectangular time pulse fits inside a finite frequency box—its side lobes decay slowly as 1/f.',
    ],
    calculatorId: 'rect-sinc',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'gibbs-square',
      configPatch: {
        source: { waveform: 'pulse', frequencyHz: 40, dutyCycle: 0.2, harmonicsCount: 25, amplitude: 1.0 },
        txRx: { modulation: 'baseband', demodulation: 'none' },
        channel: { awgnEnabled: false },
      },
      visibleTraces: ['message', 'fourierApprox'],
      activeTab: 'source',
      summaryText:
        'Loaded a 40 Hz rectangular pulse (20% duty cycle, τ = 5 ms) so the frequency plot traces the τ·sinc(fτ) curve with its first zero near 200 Hz.',
      calibratedModelLabel: 'Rectangular Pulse Spectrum · Duty 20% (τ = 5 ms, Null = 200 Hz)',
      equationLatex: 'X(f) = \\tau\\,\\text{sinc}(f\\tau), \\quad f_{\\text{null}} = \\frac{1}{\\tau} = 200\\text{ Hz}',
      parameterBadges: [
        { label: 'Waveform', value: 'Rect Pulse' },
        { label: 'Duty Cycle', value: '20%' },
        { label: '1st Null 1/τ', value: '200 Hz' },
      ],
    },
    relatedFormulaIds: ['fr-1', 'fr-3'],
    relatedGlossaryIds: ['gl-fourier-transform', 'gl-bandwidth', 'gl-nyquist', 'gl-isi'],
    relatedTradeoffIds: ['cmp-ch1-fs-vs-ft', 'cmp-ch1-time-vs-freq'],
    relatedExternalIds: ['ext-nist-dlmf-transforms', 'ext-dspguide', 'ext-keysight-an150'],
  },
  {
    id: 'fr-3',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-4',
    sectionId: 'eq-iq-envelope',
    lessonLabel: 'Hilbert / I-Q Chapter → Analytic Signal Section',
    chapterReferenceLabel: 'Chapter 1 · §1.4 Hilbert Transform & Complex Envelope',
    title: 'Analytic Signal & Complex Envelope',
    category: 'hilbert',
    latex: 'z(t) = x(t) + j\\hat{x}(t) = \\big(I(t) + jQ(t)\\big)e^{j 2\\pi f_c t}',
    plainTextFormula: 'z(t) = x(t) + j*x_hat(t) = (I(t) + j*Q(t)) * exp(j*2*pi*fc*t)',
    notes: 'The Hilbert transform shifts positive frequencies by −90° so negative frequencies cancel out.',
    physicalMeaning:
      'Pairing a real signal x(t) with its 90°-shifted Hilbert partner x̂(t) deletes negative frequencies and separates the slow message I(t) + jQ(t) from the fast carrier spin.',
    variables: [
      { symbol: 'z(t)', meaning: 'Complex analytic signal with zero energy for f < 0', unit: 'V' },
      { symbol: '\\hat{x}(t)', meaning: 'Hilbert transform of x(t) (−90° shift for f > 0)', unit: 'V' },
      { symbol: 'I(t), Q(t)', meaning: 'In-phase (cosine) and Quadrature (sine) baseband parts', unit: 'V' },
      { symbol: 'f_c', meaning: 'Carrier frequency', unit: 'Hz' },
    ],
    assumptions: [
      'Signal x(t) has zero DC or carrier frequency fc is higher than message width W.',
      'Real radio wave is rebuilt via x(t) = Re{z(t)} = I(t)cos(2πfc t) − Q(t)sin(2πfc t).',
    ],
    practicalApplication:
      'Core math inside every Software-Defined Radio (SDR), QAM/PSK digital radio, and radar I/Q processor.',
    workedExample: {
      problem: 'At one moment, a baseband signal sits at I = 0.8 V and Q = 0.6 V. Find the wave envelope height |z̃(t)| and angle θ(t).',
      steps: [
        'Find envelope height: |z̃| = √(I² + Q²) = √(0.8² + 0.6²) = √(0.64 + 0.36) = 1.0 V.',
        'Find angle: θ = atan2(Q, I) = atan2(0.6, 0.8) ≈ 0.6435 rad (36.87°).',
      ],
      result: '|z̃| = 1.00 V at θ = 36.87°',
    },
    commonMistakes: [
      'Using a plus sign instead of minus before Q when rebuilding x(t): Re{(I + jQ)e^{jωc t}} = I cos(ωc t) − Q sin(ωc t).',
      'Forgetting that Z(f) doubles positive frequencies (2X(f) for f > 0) while setting negative frequencies to zero.',
    ],
    calculatorId: 'analytic-iq',
    labLaunch: {
      mode: 'experiment',
      experimentId: 'sdr',
      experimentTitle: 'Software-Defined Radio Experiment',
      experimentParamsOverride: {
        tuningFreqMhz: 915,
        sampleRateKsps: 8192,
        adcBits: 12,
        modulation: 'ssb-usb',
        hilbertEnabled: true,
        iqGainImbalancePct: 0,
        iqPhaseImbalanceDeg: 0,
        lpfCutoffRatio: 0.22,
        snrDb: 24,
      },
      summaryText:
        'Opened the SDR Experiment with Hilbert I/Q enabled and perfectly balanced I/Q rails (0% gain, 0° phase mismatch) so negative-frequency removal is clearly visible.',
      calibratedModelLabel: 'SDR Complex Baseband Engine · Hilbert I/Q Analytic Mode',
      equationLatex: 'z(t) = x(t) + j\\hat{x}(t) = \\tilde{z}(t)e^{j2\\pi f_c t}, \\quad \\text{IRR} \\to \\infty\\text{ (balanced)}',
      parameterBadges: [
        { label: 'Hilbert I/Q', value: 'Enabled' },
        { label: 'Modulation', value: 'SSB-USB' },
        { label: 'I/Q Mismatch', value: '0% / 0°' },
      ],
    },
    relatedFormulaIds: ['fr-2', 'fr-8', 'fr-9'],
    relatedGlossaryIds: ['gl-analytic', 'gl-hilbert', 'gl-iq', 'gl-quad-mod'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex', 'cmp-ch2-dsbsc-vs-ssb-vsb'],
    relatedExternalIds: ['ext-scipy-hilbert', 'ext-jos-sasp', 'ext-pysdr'],
  },
  {
    id: 'fr-4',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'eq-am-eff',
    lessonLabel: 'AM Chapter → Conventional AM Section',
    chapterReferenceLabel: 'Chapter 2 · §2.1 Conventional AM & Power Efficiency',
    title: 'Conventional AM & Efficiency',
    category: 'amplitude-modulation',
    latex:
      's(t) = A_c[1 + \\mu m_{\\text{norm}}(t)]\\cos(2\\pi f_c t), \\quad \\eta = \\frac{\\mu^2}{2 + \\mu^2}',
    plainTextFormula: 's(t) = Ac * [1 + mu * m_norm(t)] * cos(2*pi*fc*t); eta = mu^2 / (2 + mu^2)',
    notes: 'Keep μ ≤ 1 so the envelope stays positive and a simple diode detector works cleanly.',
    physicalMeaning:
      'Adding a strong carrier keeps the AM envelope above zero so cheap diode radios work, but spends at least two-thirds of transmitter power on the carrier instead of the message.',
    variables: [
      { symbol: 'A_c', meaning: 'Carrier wave height without message', unit: 'V' },
      { symbol: '\\mu', meaning: 'AM modulation index (keep 0 < μ ≤ 1 for clean audio)', unit: 'dimensionless' },
      { symbol: 'm_{\\text{norm}}(t)', meaning: 'Scaled message wave with max|m_norm(t)| = 1', unit: 'dimensionless' },
      { symbol: '\\eta', meaning: 'Share of total transmitted power carrying the message (P_sb / P_t)', unit: 'dimensionless (%)' },
    ],
    assumptions: [
      'η = μ²/(2 + μ²) applies to a pure sine-wave tone m_norm(t) = cos(2πfm t).',
      'For other wave shapes, use η = μ²·E[m_norm²] / (1 + μ²·E[m_norm²]).',
      'Diode envelope detection requires 1 + μ·m_norm(t) ≥ 0 everywhere (μ ≤ 1).',
    ],
    practicalApplication:
      'Medium-wave AM broadcast radio (540–1700 kHz) and aviation VHF voice links (118–137 MHz) using simple, reliable envelope receivers.',
    workedExample: {
      problem: 'An AM transmitter sends P_c = 400 W carrier power modulated by a pure sine tone at μ = 0.80. Find total power P_t and efficiency η.',
      steps: [
        'Find efficiency: η = μ² / (2 + μ²) = 0.64 / (2 + 0.64) = 0.64 / 2.64 ≈ 24.24%.',
        'Find total power: P_t = P_c (1 + μ²/2) = 400 × (1 + 0.32) = 528 W (leaving P_sb = 128 W in the sidebands).',
      ],
      result: 'P_t = 528 W, P_sb = 128 W, η = 24.24%',
    },
    commonMistakes: [
      'Using η = μ²/(2 + μ²) for square waves (where mean-square is 1, giving η = μ²/(1 + μ²) = 50% at μ = 1).',
      'Thinking η = 33.3% means 33% of carrier power—it means 33.3% of TOTAL transmitted power P_t = P_c + P_sb.',
    ],
    calculatorId: 'am-efficiency',
    labLaunch: {
      mode: 'experiment',
      experimentId: 'radio-broadcasting',
      experimentTitle: 'AM/FM Broadcasting Experiment',
      experimentParamsOverride: {
        mode: 'am',
        amStationKhz: 1010,
        amModulationIndex: 0.85,
        messageFreqHz: 40,
        channelBandwidthKhz: 10,
        snrDb: 22,
        multipathEnabled: false,
      },
      summaryText:
        'Opened AM/FM Broadcast in AM mode at μ = 0.85 (1010 kHz band, 10 kHz width). Compare Carrier Power vs. Sideband Power to check η = μ²/(2+μ²) ≈ 26.5%.',
      calibratedModelLabel: 'Broadcast CW Engine · Conventional AM (μ = 0.85)',
      equationLatex: 's(t) = A_c[1+0.85\\cos(\\omega_m t)]\\cos(\\omega_c t), \\quad \\eta \\approx 26.5\\%',
      parameterBadges: [
        { label: 'Mode', value: 'AM Broadcast' },
        { label: 'Index μ', value: '0.85' },
        { label: 'Channel BW', value: '10 kHz' },
      ],
    },
    relatedFormulaIds: ['fr-5', 'fr-8', 'fr-10'],
    relatedGlossaryIds: ['gl-am', 'gl-mod-index', 'gl-overmod', 'gl-envelope-det', 'gl-dsbsc'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc', 'cmp-ch2-env-vs-coh'],
    relatedExternalIds: ['ext-itu-r', 'ext-keysight-an150'],
  },
  {
    id: 'fr-5',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-4',
    sectionId: 'eq-dsb-lo-err',
    lessonLabel: 'AM Chapter → Coherent Detection Section',
    chapterReferenceLabel: 'Chapter 2 · §2.4 Coherent Demodulation & LO Errors',
    title: 'Coherent LO Phase Error Attenuation',
    category: 'amplitude-modulation',
    latex: 'y_{\\text{dem}}(t) = A_c\\, m(t)\\cos(\\phi_{\\text{err}})',
    plainTextFormula: 'y_dem(t) = Ac * m(t) * cos(phi_err)',
    notes: 'When the transmitter and receiver have a 90° phase difference, the recovered DSB-SC signal drops to zero.',
    physicalMeaning:
      'When the transmitter and receiver have different phase angles φ_err, mixing a DSB-SC wave with the receiver oscillator shrinks the output voltage by cos(φ_err) and power by cos²(φ_err).',
    variables: [
      { symbol: 'y_{\\text{dem}}(t)', meaning: 'Recovered message voltage after low-pass filtering', unit: 'V' },
      { symbol: 'A_c', meaning: 'Received carrier height scale', unit: 'V' },
      { symbol: 'm(t)', meaning: 'Original message wave', unit: 'V' },
      { symbol: '\\phi_{\\text{err}}', meaning: 'Phase difference between transmitter carrier and receiver Local Oscillator (LO)', unit: 'rad or deg' },
    ],
    assumptions: [
      'Receiver Local Oscillator (LO) matches transmitter frequency fc exactly (Δf_LO = 0 Hz); otherwise cos(2πΔf_LO·t + φ_err) makes volume pulse up and down.',
      'Mixer gain is scaled by 2 before a low-pass filter strips out the 2fc wave.',
      'Applies directly to DSB-SC; SSB shows waveform phase shifts rather than simple shrinking.',
    ],
    practicalApplication:
      'Shows why DSB-SC receivers need Phase-Locked Loops (PLLs) or Costas loops—and why cosine and sine waves can carry two separate QAM signals cleanly.',
    workedExample: {
      problem: 'A coherent DSB-SC receiver has a steady LO phase error φ_err = 60°. Find the voltage drop and power loss in decibels (dB).',
      steps: [
        'Voltage scaling factor: cos(60°) = 0.500 (50% of original height).',
        'Signal power factor: cos²(60°) = 0.250 → Power loss = −10·log10(0.25) = 6.02 dB.',
      ],
      result: '50% amplitude (0.50×) and 6.02 dB SNR power loss.',
    },
    commonMistakes: [
      'Mixing up DSB-SC phase error (pure shrinking cos φ_err) with SSB phase error (phase-shifted mix cos φ_err·m(t) − sin φ_err·m̂(t)).',
      'Computing dB power loss as −10·log10(cos φ) instead of −20·log10|cos φ|.',
    ],
    calculatorId: 'lo-phase-error',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'dsb-phase-err',
      configPatch: {
        source: { waveform: 'sine', frequencyHz: 40, amplitude: 1.0 },
        txRx: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
          localOscPhaseErrorDeg: 60,
          receiverAgcEnabled: false,
        },
        channel: { awgnEnabled: false, attenuationDb: 0 },
      },
      visibleTraces: ['message', 'demodulated', 'transmitted'],
      activeTab: 'txrx',
      summaryText:
        'Loaded DSB-SC with Coherent LO demodulation at Δφ = 60° phase error (no noise). Compare the amber recovered wave (0.50 V peak) with the cyan message wave (1.00 V peak).',
      calibratedModelLabel: 'DSB-SC Coherent Sync Engine · Δφ = 60° (cos 60° = 0.50)',
      equationLatex: 'y_{\\text{dem}}(t) = A_c m(t)\\cos(60^\\circ) = 0.50\\,A_c m(t)',
      parameterBadges: [
        { label: 'Scheme', value: 'DSB-SC' },
        { label: 'Detector', value: 'Coherent LO' },
        { label: 'LO Error Δφ', value: '60°' },
      ],
    },
    relatedFormulaIds: ['fr-4', 'fr-8', 'fr-3'],
    relatedGlossaryIds: ['gl-coherent-det', 'gl-lo', 'gl-dsbsc', 'gl-quad-mod'],
    relatedTradeoffIds: ['cmp-ch2-env-vs-coh', 'cmp-ch2-am-vs-dsbsc'],
    relatedExternalIds: ['ext-mit-signals', 'ext-gnuradio'],
  },
  {
    id: 'fr-6',
    chapterId: 'dc-ch3',
    topicId: 'ch3-topic-2',
    sectionId: 'eq-carson',
    lessonLabel: 'FM Chapter → FM Bandwidth Section',
    chapterReferenceLabel: 'Chapter 3 · §3.2 Bessel Sidebands & Carson’s Rule',
    title: 'Carson’s FM Bandwidth Rule',
    category: 'angle-modulation',
    latex: 'B_T = 2(\\beta + 1)f_m = 2(\\Delta f + f_m), \\quad \\beta = \\frac{\\Delta f}{f_m}',
    plainTextFormula: 'BT = 2 * (beta + 1) * fm = 2 * (delta_f + fm); beta = delta_f / fm',
    notes: 'Holds about 98% of the total transmitted FM signal power.',
    physicalMeaning:
      'Although FM creates an infinite list of Bessel sidebands in math, almost all energy (about 98%) stays inside the band 2(Δf + f_m).',
    variables: [
      { symbol: 'B_T', meaning: '98%-power FM transmission bandwidth', unit: 'Hz (or kHz)' },
      { symbol: '\\beta', meaning: 'FM modulation index (peak phase swing in radians)', unit: 'rad (dimensionless)' },
      { symbol: '\\Delta f', meaning: 'Peak frequency swing away from carrier fc', unit: 'Hz (or kHz)' },
      { symbol: 'f_m', meaning: 'Highest baseband message tone frequency W', unit: 'Hz (or kHz)' },
    ],
    assumptions: [
      'Exact Bessel sideband derivation uses a single sine tone at frequency f_m.',
      'For voice or music up to width W, replace f_m with W.',
      'Works smoothly across both Narrowband FM (β << 1 → B_T ≈ 2f_m) and Wideband FM (β >> 1 → B_T ≈ 2Δf).',
    ],
    practicalApplication:
      'Sets channel spacing for commercial FM radio stations (Δf = 75 kHz, f_m = 15 kHz → B_T = 180 kHz inside a 200 kHz slot).',
    workedExample: {
      problem: 'A commercial FM station uses peak swing Δf = 75 kHz and audio up to f_m = 15 kHz. Find β and Carson bandwidth B_T.',
      steps: [
        'Find modulation index: β = Δf / f_m = 75 kHz / 15 kHz = 5.0.',
        'Find Carson bandwidth: B_T = 2(β + 1)f_m = 2(5 + 1)(15 kHz) = 180 kHz (leaving a 20 kHz guard margin inside a 200 kHz channel).',
      ],
      result: 'β = 5.00, B_T = 180 kHz',
    },
    commonMistakes: [
      'Forgetting the factor of 2 in 2(Δf + f_m) because sidebands spread equally above and below fc.',
      'Thinking FM bandwidth is strictly 2·Δf even when Δf is small—you must always add +2·f_m.',
    ],
    calculatorId: 'carson-fm',
    labLaunch: {
      mode: 'experiment',
      experimentId: 'radio-broadcasting',
      experimentTitle: 'AM/FM Broadcasting Experiment',
      experimentParamsOverride: {
        mode: 'fm',
        fmStationMhz: 98.5,
        fmDeviationKhz: 75,
        channelBandwidthKhz: 200,
        messageFreqHz: 40,
        snrDb: 22,
        multipathEnabled: false,
      },
      summaryText:
        'Opened AM/FM Broadcasting in FM mode with Δf = 75 kHz (fm = 15 kHz scale → β = 5.00, Carson BT = 180 kHz inside a 200 kHz slot).',
      calibratedModelLabel: "Broadcast CW Engine · Wideband FM Carson Rule (β = 5.0, BT = 180 kHz)",
      equationLatex: 'B_T = 2(\\Delta f + f_m) = 2(75 + 15)\\text{ kHz} = 180\\text{ kHz}, \\quad \\beta = 5.0',
      parameterBadges: [
        { label: 'Mode', value: 'FM Broadcast' },
        { label: 'Peak Dev Δf', value: '75 kHz' },
        { label: 'Mod Index β', value: '5.00' },
        { label: 'Carson BT', value: '180 kHz' },
      ],
    },
    relatedFormulaIds: ['fr-7', 'fr-9', 'fr-10'],
    relatedGlossaryIds: ['gl-carson', 'gl-fm', 'gl-mod-index', 'gl-bandwidth'],
    relatedTradeoffIds: ['cmp-ch3-nbfm-vs-wbfm', 'cmp-ch3-fm-vs-pm'],
    relatedExternalIds: ['ext-nist-dlmf-bessel', 'ext-itu-r', 'ext-keysight-an150'],
  },
  {
    id: 'fr-7',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-1',
    sectionId: 'eq-awgn-power',
    lessonLabel: 'Noise Chapter → AWGN Section',
    chapterReferenceLabel: 'Chapter 4 · §4.1 Thermal AWGN & Receiver Noise Floor',
    title: 'AWGN Noise Power & WBFM Figure of Merit',
    category: 'noise',
    latex:
      'N = N_0 B = k_B T_{\\text{sys}} B, \\quad \\text{FoM}_{\\text{WBFM}} = \\frac{3}{2}\\beta^2 \\quad (\\text{above threshold})',
    plainTextFormula: 'N = N0 * B = kB * Tsys * B; FoM_WBFM = 1.5 * beta^2 (above threshold)',
    notes: 'Wideband FM uses more bandwidth, but it can greatly improve signal quality when noise is present.',
    physicalMeaning:
      'Thermal noise inside a receiver filter grows directly with noise temperature T_sys and bandwidth B. Wideband FM trades wider channels (larger β) for much cleaner recovered audio whenever SNR clears threshold.',
    variables: [
      { symbol: 'N', meaning: 'Total noise power inside filter width B', unit: 'W' },
      { symbol: 'N_0', meaning: 'One-sided noise power density (k_B·T_sys)', unit: 'W/Hz' },
      { symbol: 'k_B', meaning: 'Boltzmann constant (1.380649 × 10⁻²³)', unit: 'J/K' },
      { symbol: 'T_{\\text{sys}}', meaning: 'System noise temperature', unit: 'K' },
      { symbol: 'B', meaning: 'Receiver filter bandwidth', unit: 'Hz' },
      { symbol: '\\text{FoM}_{\\text{WBFM}}', meaning: 'WBFM SNR gain compared to baseband benchmark γ', unit: 'dimensionless' },
    ],
    assumptions: [
      'One-sided density is N_0 = k_B·T_sys (two-sided density is N_0/2 across positive and negative frequencies).',
      'FoM_WBFM = (3/2)β² assumes a pure sine tone AND pre-detection SNR safely above the ~10 dB FM threshold.',
      'For non-sine messages, FoM_WBFM = 3·β²·E[m_norm²].',
    ],
    practicalApplication:
      'Guides satellite dish Low-Noise Amplifier (LNA) cooling (for example to 55 K) and link budget planning.',
    workedExample: {
      problem: 'A satellite S-band dish receiver has T_sys = 55 K and IF filter width B = 180 kHz using WBFM with β = 3.5. Find noise power N in dBm and WBFM FoM in dB.',
      steps: [
        'Find noise power: N = (1.3806 × 10⁻²³)(55)(180 × 10³) = 1.367 × 10⁻¹⁶ W = −128.64 dBm.',
        'Find WBFM Figure of Merit: FoM = 1.5 × (3.5)² = 18.375 → 10·log10(18.375) = +12.64 dB above baseband γ.',
      ],
      result: 'N = 1.37 × 10⁻¹⁶ W (−128.6 dBm); FoM = 18.38 (+12.64 dB)',
    },
    commonMistakes: [
      'Confusing one-sided PSD N_0 with two-sided PSD N_0/2 when integrating bandwidth B.',
      'Using (3/2)β² below ~10 dB pre-detection SNR, where the FM threshold click effect collapses output quality.',
    ],
    calculatorId: 'awgn-wbfm',
    labLaunch: {
      mode: 'experiment',
      experimentId: 'satellite-telemetry',
      experimentTitle: 'Satellite Communication Experiment',
      experimentParamsOverride: {
        band: 's-band',
        modulation: 'fm',
        fmBeta: 3.5,
        noiseTempK: 55,
        channelBandwidthKhz: 180,
        slantRangeKm: 2400,
      },
      forceAdvancedMode: true,
      summaryText:
        'Opened Satellite Telemetry with S-band WBFM (β = 3.5), noise temperature Tsys = 55 K, and IF width B = 180 kHz to check N = kB·Tsys·B and FoM = (3/2)β².',
      calibratedModelLabel: 'Satellite Link Budget · Tsys = 55 K, B = 180 kHz, WBFM β = 3.5',
      equationLatex: 'N = k_B T_{\\text{sys}} B = -128.6\\text{ dBm}, \\quad \\text{FoM} = \\frac{3}{2}(3.5)^2 = 12.6\\text{ dB}',
      parameterBadges: [
        { label: 'Band / Mod', value: 'S-Band FM' },
        { label: 'Noise Temp', value: '55 K' },
        { label: 'IF BW', value: '180 kHz' },
        { label: 'WBFM β', value: '3.5' },
      ],
    },
    relatedFormulaIds: ['fr-6', 'fr-10', 'fr-4'],
    relatedGlossaryIds: ['gl-awgn', 'gl-noise-psd', 'gl-fom', 'gl-snr', 'gl-pdf'],
    relatedTradeoffIds: ['cmp-ch4-schemes-awgn', 'cmp-ch4-pre-vs-post-snr'],
    relatedExternalIds: ['ext-mit-digcomm', 'ext-itu-r', 'ext-keysight-an150'],
  },
  {
    id: 'fr-8',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-2',
    sectionId: 'eq-ssb-hilbert',
    lessonLabel: 'AM Chapter → DSB-SC, SSB & VSB Section',
    chapterReferenceLabel: 'Chapter 2 · §2.2 Single-Sideband Phasing',
    title: 'Hilbert-Phasing SSB Signal',
    category: 'amplitude-modulation',
    latex:
      's_{\\text{SSB}}(t) = A_c\\big[m(t)\\cos(2\\pi f_c t) \\mp \\hat{m}(t)\\sin(2\\pi f_c t)\\big], \\quad B_{\\text{SSB}} = W',
    plainTextFormula: 's_SSB(t) = Ac * [m(t)*cos(2*pi*fc*t) -/+ m_hat(t)*sin(2*pi*fc*t)]; B_SSB = W',
    notes: 'Using a minus sign keeps the Upper Sideband (USB); using a plus sign keeps the Lower Sideband (LSB).',
    physicalMeaning:
      'Driving the sine branch with the 90°-shifted Hilbert signal m̂(t) cancels out one sideband completely, cutting needed radio bandwidth in half while keeping 100% power efficiency.',
    variables: [
      { symbol: 's_{\\text{SSB}}(t)', meaning: 'Single-Sideband suppressed-carrier wave', unit: 'V' },
      { symbol: 'm(t), \\hat{m}(t)', meaning: 'Baseband message and its 90°-shifted Hilbert transform', unit: 'V' },
      { symbol: 'W', meaning: 'Top message frequency', unit: 'Hz' },
      { symbol: 'B_{\\text{SSB}}', meaning: 'Occupied SSB width (half of AM/DSB-SC)', unit: 'Hz' },
    ],
    assumptions: [
      'Sign rule: minus (−) cancels LSB to leave USB [fc, fc + W]; plus (+) cancels USB to leave LSB [fc − W, fc].',
      'Needs accurate 90° phase shifting and balanced I/Q gain for clean cancellation.',
    ],
    practicalApplication:
      'Long-distance High Frequency (HF) maritime/aviation voice radio, Software-Defined Radios, and packed channel systems.',
    workedExample: {
      problem: 'A speech signal has width W = 3.2 kHz and an I/Q phase splitter is off by Δθ = 4°. Find B_SSB and Image Rejection Ratio (IRR).',
      steps: [
        'SSB width matches message width: B_SSB = W = 3.2 kHz (half of 6.4 kHz for DSB-SC/AM).',
        'Image rejection from 4° error: IRR ≈ 20·log10(cot(Δθ/2)) = 20·log10(cot(2°)) ≈ 29.1 dB.',
      ],
      result: 'B_SSB = 3.2 kHz, IRR ≈ 29.1 dB',
    },
    commonMistakes: [
      'Mixing up the minus/plus signs for USB and LSB—remember cos(A + B) = cos A cos B − sin A sin B, so minus gives fc + fm (USB).',
      'Trying to use a simple diode envelope detector on SSB without adding back the carrier.',
    ],
    calculatorId: 'ssb-hilbert',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'ssb-usb',
      configPatch: {
        source: { waveform: 'sine', frequencyHz: 64, amplitude: 1.0 },
        txRx: { modulation: 'ssb-usb', demodulation: 'coherent', localOscPhaseErrorDeg: 0 },
        channel: { awgnEnabled: true, snrDb: 24 },
      },
      visibleTraces: ['message', 'demodulated', 'transmitted'],
      activeTab: 'txrx',
      summaryText:
        'Loaded Hilbert SSB-USB at fm = 64 Hz. Check the frequency chart to see only one upper spike above fc, saving 50% bandwidth.',
      calibratedModelLabel: 'Hilbert Phasing SSB-USB · Half-Bandwidth Mode',
      equationLatex: 's_{\\text{USB}}(t) = A_c[m(t)\\cos(\\omega_c t) - \\hat{m}(t)\\sin(\\omega_c t)]',
      parameterBadges: [
        { label: 'Sideband', value: 'USB Only' },
        { label: 'Bandwidth', value: 'W = fm' },
        { label: 'Efficiency', value: '100%' },
      ],
    },
    relatedFormulaIds: ['fr-3', 'fr-5', 'fr-4'],
    relatedGlossaryIds: ['gl-ssb', 'gl-hilbert', 'gl-vsb', 'gl-iq'],
    relatedTradeoffIds: ['cmp-ch2-dsbsc-vs-ssb-vsb'],
    relatedExternalIds: ['ext-scipy-hilbert', 'ext-jos-sasp'],
  },
  {
    id: 'fr-9',
    chapterId: 'dc-ch3',
    topicId: 'ch3-topic-1',
    sectionId: 'eq-inst-freq',
    lessonLabel: 'FM Chapter → FM & PM Principles Section',
    chapterReferenceLabel: 'Chapter 3 · §3.1 Instantaneous Frequency & Phase',
    title: 'Instantaneous Frequency & Phase Modulation',
    category: 'angle-modulation',
    latex:
      'f_i(t) = f_c + \\frac{1}{2\\pi}\\frac{d\\phi(t)}{dt}, \\quad s_{\\text{PM}}(t) = A_c\\cos\\big(2\\pi f_c t + k_p m(t)\\big)',
    plainTextFormula: 'fi(t) = fc + (1 / 2*pi) * d(phi(t))/dt; s_PM(t) = Ac * cos(2*pi*fc*t + kp*m(t))',
    notes: 'In Phase Modulation (PM), phase tracks m(t) directly while instantaneous frequency tracks the slope dm/dt.',
    physicalMeaning:
      'Angle modulation keeps wave height fixed at Ac and places the message inside the carrier angle θ(t) = 2πfc t + φ(t). How fast that angle changes sets instantaneous frequency.',
    variables: [
      { symbol: 'f_i(t)', meaning: 'Instantaneous carrier frequency at moment t', unit: 'Hz' },
      { symbol: '\\phi(t)', meaning: 'Phase shift away from 2πfc t', unit: 'rad' },
      { symbol: 'k_p', meaning: 'Phase sensitivity constant', unit: 'rad/V' },
      { symbol: '\\Delta\\theta', meaning: 'Peak phase swing (k_p·A_m)', unit: 'rad' },
    ],
    assumptions: [
      'Wave height Ac stays strictly flat over time (ideal for efficient Class-C amplifiers).',
      'Modern digital receivers unwrap phase smoothly using atan2 so swings past ±π stay clear.',
    ],
    practicalApplication:
      'Deep-space phase telemetry and digital Phase Shift Keying (PSK) communication links.',
    workedExample: {
      problem: 'A PM wave has peak phase swing Δθ = 1.8 rad from a 5 kHz sine wave m_norm(t) = sin(2π·5000t). Find the peak frequency swing Δf.',
      steps: [
        'Phase shift is φ(t) = 1.8 sin(2π·5000t).',
        'Differentiate and divide by 2π: Δf = Δθ · f_m = 1.8 × 5 kHz = 9.0 kHz.',
      ],
      result: 'Equivalent Δf = 9.0 kHz (Carson B_PM = 2(1.8 + 1)·5 kHz = 28 kHz)',
    },
    commonMistakes: [
      'Thinking PM bandwidth stays fixed as tone pitch fm rises—unlike FM, PM frequency swing Δf = Δθ·fm grows linearly with fm.',
      'Forgetting the 1/(2π) factor when changing rad/s into Hz.',
    ],
    calculatorId: 'pm-deviation',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'pm-phase',
      configPatch: {
        source: { waveform: 'sine', frequencyHz: 40, amplitude: 1.0 },
        txRx: { modulation: 'pm', pmDeviationRad: 1.8, demodulation: 'phase-pm' },
        channel: { awgnEnabled: true, snrDb: 22 },
      },
      visibleTraces: ['message', 'demodulated', 'transmitted'],
      activeTab: 'txrx',
      summaryText:
        'Loaded Phase Modulation (Δθ = 1.8 rad) with an unwrapped phase detector. Look at the steady constant-radius arc on the I/Q circle.',
      calibratedModelLabel: 'Phase Modulation Engine · Δθ = 1.8 rad',
      equationLatex: 's_{\\text{PM}}(t) = A_c\\cos(2\\pi f_c t + 1.8\\, m_{\\text{norm}}(t))',
      parameterBadges: [
        { label: 'Scheme', value: 'PM' },
        { label: 'Phase Dev Δθ', value: '1.8 rad' },
        { label: 'Envelope', value: 'Constant' },
      ],
    },
    relatedFormulaIds: ['fr-6', 'fr-3', 'fr-7'],
    relatedGlossaryIds: ['gl-pm', 'gl-fm', 'gl-carrier-freq', 'gl-psk'],
    relatedTradeoffIds: ['cmp-ch3-fm-vs-pm', 'cmp-ch3-disc-vs-pll'],
    relatedExternalIds: ['ext-scipy-hilbert', 'ext-jos-sasp'],
  },
  {
    id: 'fr-10',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-3',
    sectionId: 'eq-fom-fm',
    lessonLabel: 'Noise Chapter → Figure of Merit Section',
    chapterReferenceLabel: 'Chapter 4 · §4.3 Modulation Noise Benchmarking',
    title: 'Baseband Reference SNR & Figure of Merit',
    category: 'noise',
    latex:
      '\\gamma = \\frac{S_R}{N_0 W}, \\quad \\text{FoM} = \\frac{\\text{SNR}_O}{\\gamma}',
    plainTextFormula: 'gamma = SR / (N0 * W); FoM = SNR_O / gamma',
    notes: 'Compares all modulation methods fairly at the exact same received power SR and message width W.',
    physicalMeaning:
      'Dividing output Signal-to-Noise Ratio by the direct baseband reference γ isolates pure modulation efficiency: DSB-SC/SSB score FoM = 1, Conventional AM scores below 1/3, and Wideband FM climbs higher by using wider spectrum.',
    variables: [
      { symbol: '\\gamma', meaning: 'Baseband benchmark SNR at received power S_R and width W', unit: 'linear (or dB)' },
      { symbol: 'S_R', meaning: 'Average received radio signal power', unit: 'W' },
      { symbol: 'N_0', meaning: 'One-sided AWGN noise density', unit: 'W/Hz' },
      { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
      { symbol: '\\text{FoM}', meaning: 'Figure of Merit (output SNR gain over baseband)', unit: 'dimensionless' },
    ],
    assumptions: [
      'Every scheme is tested with the same received power S_R, noise density N_0, and message bandwidth W.',
      'Receiver bandpass filter width matches each scheme’s RF width B_T.',
    ],
    practicalApplication:
      'Main link-budget score engineers use to trade transmitter power against radio bandwidth when picking AM, SSB, or FM.',
    workedExample: {
      problem: 'Given γ = 18 dB (63.1 linear), compare Output SNR for SSB (FoM = 1), Conventional AM (μ = 0.85), and WBFM (β = 4.0).',
      steps: [
        'SSB: FoM = 1 → SNR_O = 18.0 dB.',
        'AM (μ = 0.85): FoM = 0.85² / (2 + 0.85²) = 0.265 (−5.76 dB) → SNR_O = 12.24 dB.',
        'WBFM (β = 4.0): FoM = 1.5 × 4² = 24.0 (+13.80 dB) → SNR_O = 31.80 dB.',
      ],
      result: 'SSB: 18.0 dB | AM: 12.2 dB | WBFM: 31.8 dB',
    },
    commonMistakes: [
      'Mixing up Pre-Detection SNR (inside RF width B_T) with baseband reference γ (inside message width W).',
      'Thinking SSB beats DSB-SC in output SNR—at fixed S_R and N_0, both give identical FoM = 1.',
    ],
    calculatorId: 'snr-processing',
    labLaunch: {
      mode: 'signal-lab',
      presetId: 'low-snr',
      configPatch: {
        source: { waveform: 'sine', frequencyHz: 40, amplitude: 1.0 },
        txRx: { modulation: 'fm', fmBeta: 2.5, demodulation: 'quadrature-fm' },
        channel: { awgnEnabled: true, snrDb: 6 },
      },
      visibleTraces: ['received', 'message', 'demodulated'],
      activeTab: 'channel',
      summaryText:
        'Loaded a noisy channel test (WBFM β = 2.5 at 6 dB Channel SNR). Compare the fuzzy blue received trace with the much cleaner recovered output.',
      calibratedModelLabel: 'WBFM Processing Gain vs. 6 dB AWGN Channel',
      equationLatex: '\\text{SNR}_O = \\text{FoM}\\cdot\\gamma, \\quad \\text{FoM}_{\\text{WBFM}} = \\frac{3}{2}\\beta^2',
      parameterBadges: [
        { label: 'Channel SNR', value: '6 dB' },
        { label: 'WBFM β', value: '2.5' },
        { label: 'AWGN', value: 'Active' },
      ],
    },
    relatedFormulaIds: ['fr-7', 'fr-6', 'fr-4'],
    relatedGlossaryIds: ['gl-fom', 'gl-snr', 'gl-awgn', 'gl-noise-psd'],
    relatedTradeoffIds: ['cmp-ch4-schemes-awgn', 'cmp-ch4-pre-vs-post-snr'],
    relatedExternalIds: ['ext-mit-digcomm', 'ext-keysight-an150'],
  },
];

// Shared lab launch helpers to keep glossary deep links clean & domain-calibrated
const LAB_LAUNCHES: Record<string, ResourceLabLaunchConfig> = {
  analytic: {
    mode: 'experiment',
    experimentId: 'sdr',
    experimentTitle: 'Software-Defined Radio Experiment',
    experimentParamsOverride: { modulation: 'ssb-usb', hilbertEnabled: true, adcBits: 12 },
    summaryText: 'Shows analytic signal z(t) = x(t) + j·x̂(t) inside an SDR quadrature receiver.',
    calibratedModelLabel: 'SDR Hilbert Analytic Signal Pipeline',
    equationLatex: 'z(t) = x(t) + j\\hat{x}(t), \\quad Z(f) = 2u(f)X(f)',
    parameterBadges: [
      { label: 'Hilbert', value: 'On' },
      { label: 'Mode', value: 'SSB-USB' },
    ],
  },
  awgn: {
    mode: 'experiment',
    experimentId: 'satellite-telemetry',
    experimentTitle: 'Satellite Communication Experiment',
    experimentParamsOverride: { band: 's-band', modulation: 'fm', noiseTempK: 120, channelBandwidthKhz: 180, fmBeta: 3.2 },
    forceAdvancedMode: true,
    summaryText: 'Shows flat thermal AWGN noise N0 = kB·Tsys across a satellite IF filter.',
    calibratedModelLabel: 'Satellite Cryogenic AWGN Channel · Tsys = 120 K',
    equationLatex: 'N = N_0 B = k_B T_{\\text{sys}} B',
    parameterBadges: [
      { label: 'Tsys', value: '120 K' },
      { label: 'IF BW', value: '180 kHz' },
    ],
  },
  carsonFM: formulaReferenceItems.find((f) => f.id === 'fr-6')!.labLaunch,
  amBroadcast: formulaReferenceItems.find((f) => f.id === 'fr-4')!.labLaunch,
  amOvermod: {
    mode: 'signal-lab',
    presetId: 'am-overmod',
    configPatch: {
      source: { waveform: 'sine', frequencyHz: 40, amplitude: 1.0 },
      txRx: { modulation: 'am', amModulationIndex: 1.45, demodulation: 'envelope' },
      channel: { awgnEnabled: false },
    },
    visibleTraces: ['transmitted', 'envelope', 'demodulated'],
    activeTab: 'txrx',
    summaryText: 'Shows AM over-modulation (μ = 1.45 > 1.0) causing envelope folding distortion.',
    calibratedModelLabel: 'AM Over-Modulation Distortion · μ = 1.45',
    equationLatex: '1 + \\mu m_{\\text{norm}}(t) < 0 \\implies \\text{phase inversion}',
    parameterBadges: [
      { label: 'Scheme', value: 'AM Envelope' },
      { label: 'Index μ', value: '1.45 (> 1)' },
    ],
  },
  dsbscCoherent: formulaReferenceItems.find((f) => f.id === 'fr-5')!.labLaunch,
  ssbHilbert: formulaReferenceItems.find((f) => f.id === 'fr-8')!.labLaunch,
  pmAngle: formulaReferenceItems.find((f) => f.id === 'fr-9')!.labLaunch,
  gibbsSquare: formulaReferenceItems.find((f) => f.id === 'fr-1')!.labLaunch,
  rectFourier: formulaReferenceItems.find((f) => f.id === 'fr-2')!.labLaunch,
  lowSnr: formulaReferenceItems.find((f) => f.id === 'fr-10')!.labLaunch,
  qamMimo: {
    mode: 'experiment',
    experimentId: 'massive-mimo',
    experimentTitle: 'Cellular and Wireless Communication Experiment',
    experimentParamsOverride: {
      carrierBandGhz: 28,
      bandwidthMhz: 200,
      antennaCount: 16,
      steeringAngleDeg: 25,
      userAngleDeg: 25,
      modulation: '16qam',
      delaySpreadNs: 120,
      channelSnrDb: 18,
      ofdmEqualizationEnabled: true,
    },
    summaryText: 'Displays a 16-QAM OFDM constellation over a 28 GHz Massive MIMO wireless channel.',
    calibratedModelLabel: '5G mmWave OFDM · 16-QAM Constellation Engine',
    equationLatex: 's(t) = I_k(t)\\cos(2\\pi f_c t) - Q_k(t)\\sin(2\\pi f_c t), \\quad M = 16',
    parameterBadges: [
      { label: 'Constellation', value: '16-QAM' },
      { label: 'OFDM EQ', value: 'Enabled' },
      { label: 'SNR', value: '18 dB' },
    ],
  },
  spectralEff64Qam: {
    mode: 'experiment',
    experimentId: 'massive-mimo',
    experimentTitle: 'Cellular and Wireless Communication Experiment',
    experimentParamsOverride: {
      carrierBandGhz: 28,
      bandwidthMhz: 200,
      antennaCount: 32,
      steeringAngleDeg: 20,
      userAngleDeg: 20,
      modulation: '64qam',
      delaySpreadNs: 80,
      channelSnrDb: 24,
      ofdmEqualizationEnabled: true,
    },
    summaryText: 'Tests high spectral efficiency 64-QAM (6 bits per symbol) with 32-antenna beamforming.',
    calibratedModelLabel: '5G Massive MIMO · 64-QAM Spectral Efficiency Mode',
    equationLatex: '\\eta_B = \\frac{R_b}{B} \\le \\log_2(M)\\quad [\\text{bits/s/Hz}]',
    parameterBadges: [
      { label: 'Modulation', value: '64-QAM' },
      { label: 'Antennas', value: '32 ULA' },
    ],
  },
  satQpsk: {
    mode: 'experiment',
    experimentId: 'satellite-telemetry',
    experimentTitle: 'Satellite Communication Experiment',
    experimentParamsOverride: {
      band: 'ka-band',
      carrierFreqGHz: 26.5,
      modulation: 'qpsk',
      slantRangeKm: 2400,
      channelBandwidthKhz: 250,
    },
    summaryText: 'Shows constant-height QPSK Phase Shift Keying on a Ka-band satellite downlink.',
    calibratedModelLabel: 'Satellite Ka-Band · QPSK Phase Shift Keying',
    equationLatex: 's_i(t) = \\sqrt{\\frac{2E_s}{T_s}}\\cos\\!\\left(2\\pi f_c t + \\frac{(2i-1)\\pi}{4}\\right)',
    parameterBadges: [
      { label: 'Band', value: 'Ka-Band' },
      { label: 'Modulation', value: 'QPSK' },
    ],
  },
  fskSquareFm: {
    mode: 'signal-lab',
    presetId: 'wbfm',
    configPatch: {
      source: { waveform: 'square', frequencyHz: 32, harmonicsCount: 25, amplitude: 1.0 },
      txRx: { modulation: 'fm', fmBeta: 2.0, demodulation: 'quadrature-fm' },
      channel: { awgnEnabled: true, snrDb: 20 },
    },
    visibleTraces: ['message', 'transmitted', 'demodulated'],
    activeTab: 'txrx',
    summaryText: 'Square-wave FM behaves like binary Frequency Shift Keying (FSK) hopping between fc − Δf and fc + Δf.',
    calibratedModelLabel: 'Binary FSK via Square-Wave Frequency Modulation',
    equationLatex: 's_{\\text{FSK}}(t) = A_c\\cos\\big(2\\pi (f_c \\pm \\Delta f)t\\big)',
    parameterBadges: [
      { label: 'Source', value: 'Binary Square' },
      { label: 'Modulation', value: 'BFSK / FM' },
    ],
  },
  opticalIsi: {
    mode: 'experiment',
    experimentId: 'optical-fiber',
    experimentTitle: 'Optical Communication Experiment',
    experimentParamsOverride: {
      wavelengthNm: 1550,
      fiberLengthKm: 110,
      symbolRateGbaud: 64,
      modulation: '16qam',
      cdCompensationEnabled: false,
    },
    summaryText: 'Turns off dispersion cleanup over 110 km of fiber so light pulses smear and cause Inter-Symbol Interference (ISI).',
    calibratedModelLabel: 'Coherent Optical Engine · Uncompensated Dispersion ISI',
    equationLatex: 'H_{\\text{CD}}(\\omega) = \\exp\\!\\left(+j\\frac{1}{2}\\beta_2 L\\omega^2\\right)',
    parameterBadges: [
      { label: 'Span', value: '110 km' },
      { label: 'DSP CDC', value: 'Disabled (ISI)' },
      { label: 'Rate', value: '64 GBaud' },
    ],
  },
  opticalRates: {
    mode: 'experiment',
    experimentId: 'optical-fiber',
    experimentTitle: 'Optical Communication Experiment',
    experimentParamsOverride: {
      wavelengthNm: 1550,
      fiberLengthKm: 80,
      symbolRateGbaud: 64,
      modulation: '16qam',
      cdCompensationEnabled: true,
    },
    summaryText: 'Shows 64 GBaud 16-QAM sending Rb = Rs·log2(16) = 256 Gbps per polarization.',
    calibratedModelLabel: 'Optical Coherent 64 GBaud · 16-QAM (256 Gbps/pol)',
    equationLatex: 'R_b = R_s \\log_2(M)',
    parameterBadges: [
      { label: 'Symbol Rate', value: '64 GBaud' },
      { label: 'Modulation', value: '16-QAM' },
      { label: 'Bit Rate', value: '256 Gbps' },
    ],
  },
  sdrNyquist: {
    mode: 'experiment',
    experimentId: 'sdr',
    experimentTitle: 'Software-Defined Radio Experiment',
    experimentParamsOverride: {
      tuningFreqMhz: 915,
      sampleRateKsps: 8192,
      adcBits: 12,
      modulation: 'qpsk',
      lpfCutoffRatio: 0.22,
    },
    summaryText: 'Shows Nyquist sampling width (fs/2) and anti-aliasing low-pass filtering inside an SDR.',
    calibratedModelLabel: 'SDR ADC Sampling & Anti-Alias FIR Engine',
    equationLatex: 'f_s \\ge 2W_{\\max}',
    parameterBadges: [
      { label: 'ADC Bits', value: '12-bit' },
      { label: 'LPF Cutoff', value: '0.22 fs' },
    ],
  },
  radarBandwidth: {
    mode: 'experiment',
    experimentId: 'pulse-doppler-radar',
    experimentTitle: 'Radar Signal Processing Experiment',
    experimentParamsOverride: {
      pulseWidthUs: 10,
      chirpBandwidthMhz: 25,
      pulseCompressionEnabled: true,
      targetRangeKm: 18,
      targetVelocityMps: 140,
      snrDb: 10,
    },
    forceAdvancedMode: true,
    summaryText: 'Connects 25 MHz chirp bandwidth to radar target distance resolution ΔR = c/(2B) = 6 meters.',
    calibratedModelLabel: 'Pulse-Doppler Radar · 25 MHz Chirp Bandwidth',
    equationLatex: '\\Delta R = \\frac{c}{2B}',
    parameterBadges: [
      { label: 'Chirp BW', value: '25 MHz' },
      { label: 'Range Res', value: '6.0 m' },
    ],
  },
};

export const glossaryTerms: GlossaryTerm[] = [
  // --- Preserved 9 Core Terms ---
  {
    id: 'gl-analytic',
    term: 'Analytic Signal',
    symbol: 'z(t)',
    category: 'hilbert',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-4',
    sectionId: 'eq-iq-envelope',
    lessonLabel: 'Signals Chapter → Hilbert Transform & Analytic Signal',
    definition:
      'A complex wave z(t) = x(t) + j·x̂(t) made by pairing a real signal with its 90°-shifted Hilbert transform so all negative frequencies disappear.',
    whyItMatters:
      'Lets engineers directly compute wave envelope height |z(t)|, instantaneous phase, and baseband In-Phase / Quadrature (I/Q) paths.',
    formulaLatex: 'Z(f) = 2u(f)X(f)',
    relatedTermIds: ['gl-hilbert', 'gl-iq', 'gl-ssb'],
    relatedFormulaIds: ['fr-3', 'fr-8'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex'],
    labLaunch: LAB_LAUNCHES.analytic,
  },
  {
    id: 'gl-awgn',
    term: 'AWGN (Additive White Gaussian Noise)',
    abbreviation: 'AWGN',
    symbol: 'n(t)',
    category: 'noise',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-1',
    sectionId: 'eq-awgn-power',
    lessonLabel: 'Noise Chapter → Thermal AWGN & Noise PSD',
    definition:
      'Random background noise added straight onto a signal, with a Gaussian bell-curve amplitude and a flat noise level N0/2 across all frequencies.',
    whyItMatters:
      'Models natural heat noise in electronic receivers and serves as the main test benchmark for Signal-to-Noise Ratio (SNR) and bit errors.',
    formulaLatex: 'S_n(f) = \\frac{N_0}{2} = \\frac{k_B T_{\\text{sys}}}{2}',
    relatedTermIds: ['gl-noise-psd', 'gl-snr', 'gl-pdf', 'gl-fom'],
    relatedFormulaIds: ['fr-7', 'fr-10'],
    relatedTradeoffIds: ['cmp-ch4-schemes-awgn'],
    labLaunch: LAB_LAUNCHES.awgn,
  },
  {
    id: 'gl-carson',
    term: 'Carson’s Rule',
    symbol: 'B_T',
    category: 'angle-modulation',
    chapterId: 'dc-ch3',
    topicId: 'ch3-topic-2',
    sectionId: 'eq-carson',
    lessonLabel: 'FM Chapter → Bessel Sidebands & Carson’s Rule',
    definition:
      'A simple rule estimating the 98%-power radio bandwidth of an FM or PM signal as B_T ≈ 2(Δf + f_m) = 2(β + 1)f_m.',
    whyItMatters:
      'Lets engineers pick safe channel widths and receiver filters without adding up infinite Bessel series terms.',
    formulaLatex: 'B_T = 2(\\Delta f + f_m)',
    relatedTermIds: ['gl-fm', 'gl-mod-index', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-6'],
    relatedTradeoffIds: ['cmp-ch3-nbfm-vs-wbfm'],
    labLaunch: LAB_LAUNCHES.carsonFM,
  },
  {
    id: 'gl-dsbsc',
    term: 'DSB-SC (Double-Sideband Suppressed Carrier)',
    abbreviation: 'DSB-SC',
    symbol: 's_DSB(t)',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-2',
    sectionId: 'eq-dsb-sc',
    lessonLabel: 'AM Chapter → DSB-SC, SSB & VSB',
    definition:
      'Amplitude modulation created by multiplying m(t)·cos(2πfc t) with no empty carrier wave, putting 100% of transmitter power into the message sidebands.',
    whyItMatters:
      'Saves all the wasted carrier power of Conventional AM, though the receiver must stay locked to carrier phase.',
    formulaLatex: 's_{\\text{DSB}}(t) = A_c m(t)\\cos(2\\pi f_c t)',
    relatedTermIds: ['gl-am', 'gl-ssb', 'gl-coherent-det', 'gl-lo'],
    relatedFormulaIds: ['fr-5', 'fr-4'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc', 'cmp-ch2-dsbsc-vs-ssb-vsb'],
    labLaunch: LAB_LAUNCHES.dsbscCoherent,
  },
  {
    id: 'gl-fom',
    term: 'Figure of Merit',
    abbreviation: 'FoM',
    symbol: 'SNR_O / γ',
    category: 'noise',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-3',
    sectionId: 'eq-fom-table',
    lessonLabel: 'Noise Chapter → Figure of Merit',
    definition:
      'Ratio of final output SNR to baseband benchmark SNR γ = S_R/(N0 W), scoring how well a modulation system resists noise.',
    whyItMatters:
      'Shows why DSB-SC and SSB match baseband (FoM = 1), AM loses power (FoM ≤ 1/3), and WBFM gains SNR when bandwidth is widened.',
    formulaLatex: '\\text{FoM} = \\frac{\\text{SNR}_O}{\\gamma}',
    relatedTermIds: ['gl-snr', 'gl-awgn', 'gl-carson'],
    relatedFormulaIds: ['fr-7', 'fr-10'],
    relatedTradeoffIds: ['cmp-ch4-schemes-awgn'],
    labLaunch: LAB_LAUNCHES.lowSnr,
  },
  {
    id: 'gl-gibbs',
    term: 'Gibbs Phenomenon',
    symbol: '≈ 8.95%',
    category: 'fourier',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-2',
    sectionId: 'eq-square-series',
    lessonLabel: 'Fourier Chapter → Fourier Series & Gibbs Phenomenon',
    definition:
      'A ~8.95% corner spike and ripple next to sharp vertical jumps whenever a signal is rebuilt from a finite number of Fourier harmonics.',
    whyItMatters:
      'Explains why sharp-cutoff low-pass filters add small ringing ripples onto crisp square pulses and image edges.',
    relatedTermIds: ['gl-fourier-series', 'gl-isi', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-1', 'fr-2'],
    relatedTradeoffIds: ['cmp-ch1-time-vs-freq'],
    labLaunch: LAB_LAUNCHES.gibbsSquare,
  },
  {
    id: 'gl-hilbert',
    term: 'Hilbert Transform',
    symbol: 'x̂(t)',
    category: 'hilbert',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-4',
    sectionId: 'eq-hilbert',
    lessonLabel: 'Hilbert / I-Q Chapter → Hilbert Transform',
    definition:
      'A linear filter that shifts all positive frequencies by −90° and negative frequencies by +90° without changing wave amplitudes.',
    whyItMatters:
      'Key piece inside Single-Sideband (SSB) transmitters and digital tools that measure signal envelope and instantaneous frequency.',
    formulaLatex: 'H_{\\mathcal{H}}(f) = -j\\,\\text{sgn}(f)',
    relatedTermIds: ['gl-analytic', 'gl-iq', 'gl-ssb'],
    relatedFormulaIds: ['fr-3', 'fr-8'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex'],
    labLaunch: LAB_LAUNCHES.analytic,
  },
  {
    id: 'gl-iq',
    term: 'I/Q Representation',
    abbreviation: 'I/Q',
    symbol: 'I(t) + jQ(t)',
    category: 'hilbert',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-4',
    sectionId: 'eq-iq-envelope',
    lessonLabel: 'Hilbert / I-Q Chapter → Complex Envelope & I/Q',
    definition:
      'Splitting any narrow radio signal into two slow baseband parts: a cosine part I(t) (In-phase) and a sine part Q(t) (Quadrature).',
    whyItMatters:
      'Lets digital hardware create and decode AM, FM, PM, SSB, QPSK, and QAM waveforms inside one shared software design.',
    formulaLatex: 's(t) = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)',
    relatedTermIds: ['gl-analytic', 'gl-quad-mod', 'gl-qam'],
    relatedFormulaIds: ['fr-3'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex'],
    labLaunch: LAB_LAUNCHES.analytic,
  },
  {
    id: 'gl-overmod',
    term: 'Over-Modulation',
    symbol: 'μ > 1',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'eq-am-time',
    lessonLabel: 'AM Chapter → Conventional AM & Over-Modulation',
    definition:
      'Running Conventional AM with index μ above 1.0, which pushes 1 + μ·m_norm(t) below zero and flips the carrier phase upside down.',
    whyItMatters:
      'Causes harsh distortion in diode envelope radios and spills unwanted noise into neighboring radio channels.',
    formulaLatex: '\\min_t [1 + \\mu\\, m_{\\text{norm}}(t)] < 0',
    relatedTermIds: ['gl-am', 'gl-mod-index', 'gl-envelope-det'],
    relatedFormulaIds: ['fr-4'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc'],
    labLaunch: LAB_LAUNCHES.amOvermod,
  },

  // --- Requested 30 Expansion Terms ---
  {
    id: 'gl-am',
    term: 'Amplitude Modulation',
    abbreviation: 'AM',
    symbol: 's_AM(t)',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'eq-am-time',
    lessonLabel: 'AM Chapter → Conventional AM',
    definition:
      'Modulation that varies the height (envelope) of a high-frequency carrier wave Ac·cos(2πfc t) smoothly in step with a baseband message m(t).',
    whyItMatters:
      'Allows cheap diode envelope radios for broadcast stations and aviation voice, showing the classic trade-off between power cost and simple hardware.',
    formulaLatex: 's_{\\text{AM}}(t) = A_c[1 + \\mu m_{\\text{norm}}(t)]\\cos(2\\pi f_c t)',
    relatedTermIds: ['gl-overmod', 'gl-dsbsc', 'gl-ssb', 'gl-envelope-det'],
    relatedFormulaIds: ['fr-4'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc'],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-bandwidth',
    term: 'Bandwidth',
    abbreviation: 'BW',
    symbol: 'B',
    category: 'signals',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-3',
    sectionId: 'ch1-c3',
    lessonLabel: 'Fourier Chapter → Bandwidth Definitions',
    definition:
      'The span of positive frequencies (in Hz) holding most of a signal’s power—often measured to the first zero, half-power (−3 dB) point, or 98–99% energy.',
    whyItMatters:
      'Radio spectrum is scarce and sets top data speed, admitted thermal noise N = N0 B, and how closely stations can sit.',
    relatedTermIds: ['gl-carson', 'gl-spectral-eff', 'gl-fourier-transform'],
    relatedFormulaIds: ['fr-2', 'fr-6', 'fr-7'],
    relatedTradeoffIds: ['cmp-ch1-time-vs-freq'],
    labLaunch: LAB_LAUNCHES.radarBandwidth,
  },
  {
    id: 'gl-baseband',
    term: 'Baseband',
    symbol: 'm(t)',
    category: 'signals',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-1',
    sectionId: 'ch1-c1',
    lessonLabel: 'Signals Chapter → Baseband Waveforms',
    definition:
      'An unshifted original message signal—such as voice, sensor voltage, or data pulses—whose frequencies sit near 0 Hz up to cutoff W.',
    whyItMatters:
      'Digital chips filter and process baseband signals at low speed before shifting them up to a high radio carrier.',
    relatedTermIds: ['gl-passband', 'gl-iq', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-1', 'fr-2'],
    relatedTradeoffIds: ['cmp-ch1-time-vs-freq'],
    labLaunch: LAB_LAUNCHES.gibbsSquare,
  },
  {
    id: 'gl-bit-rate',
    term: 'Bit Rate',
    abbreviation: 'Rb',
    symbol: 'R_b',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-0',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → Sampling & PCM',
    definition:
      'How many binary bits (0s and 1s) travel per second (bits/s), equal to symbol rate R_s times log2(M) bits per symbol in uncoded digital radio.',
    whyItMatters:
      'Measures true user data speed and determines energy per bit Eb = S_R / R_b.',
    formulaLatex: 'R_b = R_s \\log_2(M) \\quad [\\text{bps}]',
    relatedTermIds: ['gl-symbol-rate', 'gl-spectral-eff', 'gl-qam'],
    relatedFormulaIds: ['fr-2'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.opticalRates,
  },
  {
    id: 'gl-carrier-freq',
    term: 'Carrier Frequency',
    symbol: 'f_c',
    category: 'rf-systems',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'eq-am-time',
    lessonLabel: 'AM Chapter → Carrier Frequency Translation',
    definition:
      'The center frequency (in Hz) of the fast sine wave that carries a message across an assigned radio or optical band.',
    whyItMatters:
      'Controls antenna size (λ = c/fc), signal loss over distance, and which frequency channel each station uses.',
    relatedTermIds: ['gl-passband', 'gl-rf', 'gl-if', 'gl-lo'],
    relatedFormulaIds: ['fr-3', 'fr-4'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc'],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-coherent-det',
    term: 'Coherent Detection',
    symbol: 'cos(ω_c t + φ_err)',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-3',
    sectionId: 'eq-coherent-demod',
    lessonLabel: 'AM Chapter → Coherent vs. Envelope Detection',
    definition:
      'A receiver method that multiplies the incoming wave by an internal Local Oscillator (LO) locked tightly in frequency and phase to the transmitter carrier.',
    whyItMatters:
      'Required for DSB-SC, SSB, PSK, and QAM, and rejects half of the bandpass noise compared to noncoherent detectors.',
    formulaLatex: 'y_{\\text{dem}}(t) = \\text{LPF}\\big\\{2 r(t)\\cos(2\\pi f_c t + \\phi_{\\text{err}})\\big\\}',
    relatedTermIds: ['gl-envelope-det', 'gl-lo', 'gl-dsbsc'],
    relatedFormulaIds: ['fr-5'],
    relatedTradeoffIds: ['cmp-ch2-env-vs-coh'],
    labLaunch: LAB_LAUNCHES.dsbscCoherent,
  },
  {
    id: 'gl-envelope-det',
    term: 'Envelope Detection',
    symbol: '|z(t)|',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-3',
    sectionId: 'eq-rc-bounds',
    lessonLabel: 'AM Chapter → Envelope Detection Bounds',
    definition:
      'A simple AM receiver built from a diode and Resistor-Capacitor (RC) filter that traces the outer wave peaks without needing carrier phase lock.',
    whyItMatters:
      'Very cheap and low-power, though limited to Conventional AM with μ ≤ 1 and prone to distortion in heavy noise.',
    formulaLatex: '\\frac{1}{f_c} \\ll RC \\ll \\frac{1}{W}',
    relatedTermIds: ['gl-coherent-det', 'gl-am', 'gl-overmod'],
    relatedFormulaIds: ['fr-4'],
    relatedTradeoffIds: ['cmp-ch2-env-vs-coh'],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-fourier-series',
    term: 'Fourier Series',
    abbreviation: 'FS',
    symbol: 'c_n',
    category: 'fourier',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-2',
    sectionId: 'eq-fourier-series',
    lessonLabel: 'Fourier Chapter → Fourier Series Synthesis',
    definition:
      'Rewriting any repeating wave of period T0 as a sum of discrete sine harmonics at integer multiples n·f0.',
    whyItMatters:
      'Explains harmonics, square-wave building blocks, Gibbs corner ripples, and clock power distribution.',
    formulaLatex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{j 2\\pi n f_0 t}',
    relatedTermIds: ['gl-fourier-transform', 'gl-parseval', 'gl-gibbs'],
    relatedFormulaIds: ['fr-1'],
    relatedTradeoffIds: ['cmp-ch1-fs-vs-ft'],
    labLaunch: LAB_LAUNCHES.gibbsSquare,
  },
  {
    id: 'gl-fourier-transform',
    term: 'Fourier Transform',
    abbreviation: 'FT',
    symbol: 'X(f)',
    category: 'fourier',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-3',
    sectionId: 'eq-fourier-transform',
    lessonLabel: 'Fourier Chapter → Continuous Fourier Transform',
    definition:
      'An integral formula that turns a non-repeating pulse x(t) into a continuous frequency curve X(f).',
    whyItMatters:
      'Turns tricky time-domain filters into simple multiplication and powers spectrum analyzers and Fast Fourier Transforms (FFTs).',
    formulaLatex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j 2\\pi f t}\\, dt',
    relatedTermIds: ['gl-fourier-series', 'gl-bandwidth', 'gl-hilbert'],
    relatedFormulaIds: ['fr-2'],
    relatedTradeoffIds: ['cmp-ch1-fs-vs-ft', 'cmp-ch1-time-vs-freq'],
    labLaunch: LAB_LAUNCHES.rectFourier,
  },
  {
    id: 'gl-fm',
    term: 'Frequency Modulation',
    abbreviation: 'FM',
    symbol: 's_FM(t)',
    category: 'angle-modulation',
    chapterId: 'dc-ch3',
    topicId: 'ch3-topic-1',
    sectionId: 'eq-pm-fm-forms',
    lessonLabel: 'FM Chapter → FM & PM Principles',
    definition:
      'Constant-height modulation where instantaneous carrier frequency moves above and below fc in step with message voltage m(t).',
    whyItMatters:
      'Wideband FM uses more bandwidth, but greatly improves signal quality when noise is present and works smoothly with high-efficiency amplifiers.',
    formulaLatex: 's_{\\text{FM}}(t) = A_c\\cos\\!\\left(2\\pi f_c t + 2\\pi k_f \\int_{-\\infty}^{t} m(\\tau)\\,d\\tau\\right)',
    relatedTermIds: ['gl-pm', 'gl-carson', 'gl-fom', 'gl-mod-index'],
    relatedFormulaIds: ['fr-6', 'fr-7'],
    relatedTradeoffIds: ['cmp-ch3-fm-vs-pm', 'cmp-ch3-nbfm-vs-wbfm'],
    labLaunch: LAB_LAUNCHES.carsonFM,
  },
  {
    id: 'gl-fsk',
    term: 'Frequency Shift Keying',
    abbreviation: 'FSK',
    symbol: 'M-FSK',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-2',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → Binary ASK, FSK & BPSK',
    definition:
      'Constant-height digital modulation that represents bits or symbols by switching between M distinct carrier frequencies around fc.',
    whyItMatters:
      'Needs simple low-power hardware and works well in Bluetooth Low Energy, LoRa, and low-rate sensor telemetry.',
    formulaLatex: 's_k(t) = A_c\\cos\\big(2\\pi (f_c + (2k - M - 1)\\Delta f)t\\big)',
    relatedTermIds: ['gl-fm', 'gl-psk', 'gl-qam'],
    relatedFormulaIds: ['fr-6', 'fr-9'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.fskSquareFm,
  },
  {
    id: 'gl-if',
    term: 'Intermediate Frequency',
    abbreviation: 'IF',
    symbol: 'f_IF',
    category: 'rf-systems',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-4',
    sectionId: 'ch2-c4a',
    lessonLabel: 'AM Chapter → Receiver Frequency Conversion',
    definition:
      'A fixed middle frequency inside a superheterodyne radio where any tuned RF station is shifted before sharp filtering and amplification.',
    whyItMatters:
      'Lets one fixed, high-precision filter clean up every station across the entire radio tuning dial.',
    formulaLatex: 'f_{\\text{IF}} = |f_{\\text{RF}} - f_{\\text{LO}}|',
    relatedTermIds: ['gl-rf', 'gl-lo', 'gl-carrier-freq'],
    relatedFormulaIds: ['fr-5'],
    relatedTradeoffIds: ['cmp-ch2-env-vs-coh'],
    labLaunch: LAB_LAUNCHES.analytic,
  },
  {
    id: 'gl-isi',
    term: 'Inter-Symbol Interference',
    abbreviation: 'ISI',
    category: 'digital-comms',
    chapterId: 'dc-ch6',
    sectionId: 'planned-topic-3',
    lessonLabel: 'Ch. 6 Digital Reception → Eye Diagrams & ISI',
    definition:
      'Pulse smearing caused by narrow filters, optical fiber dispersion, or wireless echoes that makes neighboring digital bits overlap.',
    whyItMatters:
      'Closes the receiver eye diagram and causes bit errors unless fixed with Nyquist pulse shaping, OFDM, or digital equalizers.',
    relatedTermIds: ['gl-nyquist', 'gl-symbol-rate', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-2'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.opticalIsi,
  },
  {
    id: 'gl-lo',
    term: 'Local Oscillator',
    abbreviation: 'LO',
    symbol: 'f_LO',
    category: 'rf-systems',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-4',
    sectionId: 'eq-dsb-lo-err',
    lessonLabel: 'AM Chapter → LO Phase & Frequency Errors',
    definition:
      'An internal sine/cosine clock generator inside a radio mixed with incoming waves to shift frequencies down or demodulate coherently.',
    whyItMatters:
      'Oscillator phase error, frequency drift, or I/Q imbalance weakens coherent signals and blurs digital constellations.',
    relatedTermIds: ['gl-coherent-det', 'gl-if', 'gl-rf'],
    relatedFormulaIds: ['fr-5'],
    relatedTradeoffIds: ['cmp-ch2-env-vs-coh'],
    labLaunch: LAB_LAUNCHES.dsbscCoherent,
  },
  {
    id: 'gl-mod-index',
    term: 'Modulation Index',
    symbol: 'μ, β',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'eq-am-eff',
    lessonLabel: 'AM Chapter → Modulation Index & Efficiency',
    definition:
      'A number showing modulation strength: μ measures how deeply AM height varies relative to the carrier, while β = Δf / fm measures peak FM phase swing in radians.',
    whyItMatters:
      'Sets the safe AM envelope limit (μ ≤ 1) and controls the bandwidth-versus-SNR trade-off (β) in FM.',
    formulaLatex: '\\mu = \\frac{A_{\\max}-A_{\\min}}{A_{\\max}+A_{\\min}}, \\quad \\beta = \\frac{\\Delta f}{f_m}',
    relatedTermIds: ['gl-am', 'gl-fm', 'gl-overmod', 'gl-carson'],
    relatedFormulaIds: ['fr-4', 'fr-6'],
    relatedTradeoffIds: ['cmp-ch2-am-vs-dsbsc', 'cmp-ch3-nbfm-vs-wbfm'],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-noise-psd',
    term: 'Noise Spectral Density',
    abbreviation: 'PSD',
    symbol: 'N_0',
    category: 'noise',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-1',
    sectionId: 'eq-awgn-power',
    lessonLabel: 'Noise Chapter → AWGN Power Spectral Density',
    definition:
      'How much noise power sits inside every 1 Hz slice of bandwidth (W/Hz), equal to N0 = kB·Tsys one-sided (or N0/2 two-sided) for thermal noise.',
    whyItMatters:
      'Lets engineers multiply by any filter bandwidth B to find exact thermal noise power N = N0 B.',
    formulaLatex: 'N_0 = k_B T_{\\text{sys}} \\quad [\\text{W/Hz}]',
    relatedTermIds: ['gl-awgn', 'gl-snr', 'gl-fom'],
    relatedFormulaIds: ['fr-7', 'fr-10'],
    relatedTradeoffIds: ['cmp-ch4-pre-vs-post-snr'],
    labLaunch: LAB_LAUNCHES.awgn,
  },
  {
    id: 'gl-nyquist',
    term: 'Nyquist Criterion',
    symbol: 'f_s ≥ 2W',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-0',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → Nyquist Sampling & Zero-ISI',
    definition:
      'Two key rules: (1) Sampling faster than twice the top signal frequency (fs ≥ 2W) avoids aliasing; (2) Shaping pulses cleanly prevents Inter-Symbol Interference (ISI) at symbol ticks.',
    whyItMatters:
      'Sets the minimum Analog-to-Digital Converter (ADC) speed and maximum interference-free symbol rate over a wire or radio band.',
    formulaLatex: 'f_s \\ge 2W_{\\max}, \\quad R_{s,\\max} = 2B_{\\text{baseband}}',
    relatedTermIds: ['gl-isi', 'gl-symbol-rate', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-2'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.sdrNyquist,
  },
  {
    id: 'gl-parseval',
    term: 'Parseval’s Theorem',
    symbol: 'P_x, E_x',
    category: 'signals',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-1',
    sectionId: 'eq-avg-power',
    lessonLabel: 'Signals Chapter → Parseval’s Power Identity',
    definition:
      'A conservation law proving that total signal energy or average power in time equals the exact same total power summed across frequency.',
    whyItMatters:
      'Confirms FFT scaling is correct and lets engineers calculate band power directly from frequency charts.',
    formulaLatex: '\\int_{-\\infty}^{\\infty} |x(t)|^2 dt = \\int_{-\\infty}^{\\infty} |X(f)|^2 df',
    relatedTermIds: ['gl-fourier-series', 'gl-fourier-transform', 'gl-bandwidth'],
    relatedFormulaIds: ['fr-1', 'fr-2'],
    relatedTradeoffIds: ['cmp-ch1-time-vs-freq'],
    labLaunch: LAB_LAUNCHES.gibbsSquare,
  },
  {
    id: 'gl-passband',
    term: 'Passband',
    symbol: 's(t)',
    category: 'rf-systems',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'ch2-c1',
    lessonLabel: 'AM Chapter → Baseband-to-Passband Translation',
    definition:
      'A modulated signal whose frequencies have been shifted far above 0 Hz around a radio or light carrier ±fc.',
    whyItMatters:
      'Lets compact antennas transmit cleanly through air and allows many stations to share the airwaves on separate frequencies.',
    relatedTermIds: ['gl-baseband', 'gl-carrier-freq', 'gl-rf'],
    relatedFormulaIds: ['fr-3', 'fr-4'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex'],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-pm',
    term: 'Phase Modulation',
    abbreviation: 'PM',
    symbol: 's_PM(t)',
    category: 'angle-modulation',
    chapterId: 'dc-ch3',
    topicId: 'ch3-topic-1',
    sectionId: 'eq-pm-fm-forms',
    lessonLabel: 'FM Chapter → FM & PM Principles',
    definition:
      'Constant-height modulation where carrier phase angle shifts directly in step with message voltage: φ(t) = kp·m(t).',
    whyItMatters:
      'Forms the mathematical foundation of digital Phase Shift Keying (PSK) and indirect Armstrong FM transmitters.',
    formulaLatex: 's_{\\text{PM}}(t) = A_c\\cos\\big(2\\pi f_c t + k_p m(t)\\big)',
    relatedTermIds: ['gl-fm', 'gl-psk', 'gl-mod-index'],
    relatedFormulaIds: ['fr-9', 'fr-6'],
    relatedTradeoffIds: ['cmp-ch3-fm-vs-pm'],
    labLaunch: LAB_LAUNCHES.pmAngle,
  },
  {
    id: 'gl-psk',
    term: 'Phase Shift Keying',
    abbreviation: 'PSK',
    symbol: 'M-PSK',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-2',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → BPSK & QPSK',
    definition:
      'Digital modulation that packs log2(M) bits per symbol onto M evenly spaced phase angles around a fixed-radius I/Q circle.',
    whyItMatters:
      'Fixed height resists nonlinear amplifier distortion, making BPSK and QPSK ideal for satellites, GPS, and cellular control links.',
    formulaLatex: 's_i(t) = A_c\\cos\\!\\left(2\\pi f_c t + \\frac{2\\pi i}{M}\\right)',
    relatedTermIds: ['gl-pm', 'gl-qam', 'gl-fsk', 'gl-iq'],
    relatedFormulaIds: ['fr-9', 'fr-3'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.satQpsk,
  },
  {
    id: 'gl-pdf',
    term: 'Probability Density Function',
    abbreviation: 'PDF',
    symbol: 'f_X(x)',
    category: 'noise',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-1',
    sectionId: 'ch4-c1a',
    lessonLabel: 'Noise Chapter → Gaussian Amplitude Statistics',
    definition:
      'A bell-like curve f_X(x) whose area between two values gives the chance that random noise voltage lands inside that range.',
    whyItMatters:
      'Finding the tail area under the Gaussian curve predicts bit-error rates and how often FM threshold clicks happen.',
    formulaLatex: 'f_N(n) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}}\\exp\\!\\left(-\\frac{n^2}{2\\sigma^2}\\right)',
    relatedTermIds: ['gl-awgn', 'gl-snr', 'gl-noise-psd'],
    relatedFormulaIds: ['fr-7'],
    relatedTradeoffIds: ['cmp-ch4-pre-vs-post-snr'],
    labLaunch: LAB_LAUNCHES.awgn,
  },
  {
    id: 'gl-qam',
    term: 'Quadrature Amplitude Modulation',
    abbreviation: 'QAM',
    symbol: 'M-QAM',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-3',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → QPSK & M-QAM Constellations',
    definition:
      '2D digital modulation that changes both cosine height I(t) and sine height Q(t) to pick points on an M-symbol grid (like 16-QAM or 64-QAM).',
    whyItMatters:
      'Packs 4 to 10+ bits per second per hertz for Wi-Fi, 5G, cable internet, and fiber optics when Signal-to-Noise Ratio is high.',
    formulaLatex: 's_k(t) = I_k\\cos(2\\pi f_c t) - Q_k\\sin(2\\pi f_c t)',
    relatedTermIds: ['gl-quad-mod', 'gl-iq', 'gl-spectral-eff', 'gl-psk'],
    relatedFormulaIds: ['fr-3'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.qamMimo,
  },
  {
    id: 'gl-quad-mod',
    term: 'Quadrature Modulation',
    abbreviation: 'I/Q Mod',
    symbol: 'I cos − Q sin',
    category: 'hilbert',
    chapterId: 'dc-ch1',
    topicId: 'ch1-topic-4',
    sectionId: 'eq-iq-envelope',
    lessonLabel: 'Hilbert / I-Q Chapter → Universal Quadrature Modulator',
    definition:
      'Transmitting two independent baseband waves together on the same carrier frequency using perpendicular cosine (I) and sine (Q) waves.',
    whyItMatters:
      'Powers SSB, FM, PM, QPSK, QAM, and OFDM transmitters from one universal I/Q circuit.',
    formulaLatex: 's(t) = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)',
    relatedTermIds: ['gl-iq', 'gl-qam', 'gl-ssb'],
    relatedFormulaIds: ['fr-3', 'fr-8'],
    relatedTradeoffIds: ['cmp-ch1-real-vs-complex'],
    labLaunch: LAB_LAUNCHES.qamMimo,
  },
  {
    id: 'gl-rf',
    term: 'Radio Frequency',
    abbreviation: 'RF',
    symbol: 'f_RF',
    category: 'rf-systems',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-1',
    sectionId: 'ch2-c1',
    lessonLabel: 'AM Chapter → Radio Frequency Carriers',
    definition:
      'High-frequency electromagnetic waves roughly from 3 kHz to 300 GHz that travel easily through space from antennas.',
    whyItMatters:
      'Sets antenna size, signal weakening over distance, multipath echoes, and government frequency licensing.',
    relatedTermIds: ['gl-if', 'gl-carrier-freq', 'gl-passband'],
    relatedFormulaIds: ['fr-4', 'fr-6'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.amBroadcast,
  },
  {
    id: 'gl-snr',
    term: 'Signal-to-Noise Ratio',
    abbreviation: 'SNR',
    symbol: 'S / N',
    category: 'noise',
    chapterId: 'dc-ch4',
    topicId: 'ch4-topic-2',
    sectionId: 'eq-pre-post-snr',
    lessonLabel: 'Noise Chapter → Pre- vs. Post-Detection SNR',
    definition:
      'Power ratio (often shown in decibels: 10·log10(S/N)) comparing desired signal power against unwanted noise power inside a bandwidth.',
    whyItMatters:
      'Determines sound clarity, whether FM clears its noise threshold, top channel data capacity, and bit-error rate.',
    formulaLatex: '\\text{SNR}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{P_{\\text{signal}}}{P_{\\text{noise}}}\\right)',
    relatedTermIds: ['gl-awgn', 'gl-fom', 'gl-noise-psd'],
    relatedFormulaIds: ['fr-7', 'fr-10'],
    relatedTradeoffIds: ['cmp-ch4-pre-vs-post-snr', 'cmp-ch4-schemes-awgn'],
    labLaunch: LAB_LAUNCHES.lowSnr,
  },
  {
    id: 'gl-ssb',
    term: 'Single-Sideband Modulation',
    abbreviation: 'SSB',
    symbol: 'USB / LSB',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-2',
    sectionId: 'eq-ssb-hilbert',
    lessonLabel: 'AM Chapter → SSB & VSB',
    definition:
      'Power- and spectrum-saving AM modulation that transmits only one sideband (either upper fc + fm or lower fc − fm) with no carrier.',
    whyItMatters:
      'Cuts radio bandwidth in half (B = W) compared to AM and DSB-SC while putting 100% of power into the message.',
    formulaLatex: 's_{\\text{USB}}(t) = A_c[m(t)\\cos(\\omega_c t) - \\hat{m}(t)\\sin(\\omega_c t)]',
    relatedTermIds: ['gl-dsbsc', 'gl-vsb', 'gl-hilbert'],
    relatedFormulaIds: ['fr-8', 'fr-3'],
    relatedTradeoffIds: ['cmp-ch2-dsbsc-vs-ssb-vsb'],
    labLaunch: LAB_LAUNCHES.ssbHilbert,
  },
  {
    id: 'gl-spectral-eff',
    term: 'Spectral Efficiency',
    symbol: 'η_B',
    category: 'digital-comms',
    chapterId: 'dc-ch7',
    sectionId: 'planned-topic-3',
    lessonLabel: 'Ch. 7 Networks & Modern Systems → OFDM & MIMO Capacity',
    definition:
      'Data bit rate sent per hertz of radio spectrum (bits/s/Hz), limited in white noise by Shannon’s rule log2(1 + SNR).',
    whyItMatters:
      'Measures how effectively 5G cellular and fiber-optic networks pack high speeds into expensive spectrum.',
    formulaLatex: '\\eta_B = \\frac{R_b}{B} \\quad [\\text{bits/s/Hz}]',
    relatedTermIds: ['gl-bit-rate', 'gl-bandwidth', 'gl-qam'],
    relatedFormulaIds: ['fr-2', 'fr-10'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.spectralEff64Qam,
  },
  {
    id: 'gl-symbol-rate',
    term: 'Symbol Rate (Baud Rate)',
    symbol: 'R_s',
    category: 'digital-comms',
    chapterId: 'dc-ch5',
    sectionId: 'planned-topic-3',
    lessonLabel: 'Ch. 5 Digital Signal & Mod → Quadrature Constellations',
    definition:
      'Number of constellation signal updates sent across the channel per second (symbols/s or Baud), equal to 1 / Ts.',
    whyItMatters:
      'Radio bandwidth tracks Symbol Rate Rs rather than raw Bit Rate Rb—so 64-QAM sends 6× the bits per hertz of BPSK.',
    formulaLatex: 'R_s = \\frac{1}{T_s} = \\frac{R_b}{\\log_2(M)} \\quad [\\text{Baud}]',
    relatedTermIds: ['gl-bit-rate', 'gl-qam', 'gl-nyquist'],
    relatedFormulaIds: ['fr-2'],
    relatedTradeoffIds: [],
    labLaunch: LAB_LAUNCHES.opticalRates,
  },
  {
    id: 'gl-vsb',
    term: 'Vestigial Sideband Modulation',
    abbreviation: 'VSB',
    symbol: 'H_VSB(f)',
    category: 'amplitude-modulation',
    chapterId: 'dc-ch2',
    topicId: 'ch2-topic-2',
    sectionId: 'eq-vsb-symmetry',
    lessonLabel: 'AM Chapter → VSB Shaping Filter',
    definition:
      'Linear modulation keeping one full sideband plus a small shaped sliver (vestige) of the other sideband across ±fc.',
    whyItMatters:
      'Protects slow 0 Hz and low-frequency video signals without impossible sharp filters—standard in digital TV broadcasting.',
    formulaLatex: 'H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f) = 1, \\quad |f| \\le f_v',
    relatedTermIds: ['gl-ssb', 'gl-dsbsc', 'gl-am'],
    relatedFormulaIds: ['fr-8'],
    relatedTradeoffIds: ['cmp-ch2-dsbsc-vs-ssb-vsb'],
    labLaunch: LAB_LAUNCHES.ssbHilbert,
  },
];

export const GLOSSARY_SORTED: GlossaryTerm[] = [...glossaryTerms].sort((a, b) =>
  a.term.localeCompare(b.term)
);

export function getFormulaById(id: string): FormulaReferenceItem | undefined {
  return formulaReferenceItems.find((f) => f.id === id);
}

export function getGlossaryTermById(id: string): GlossaryTerm | undefined {
  return glossaryTerms.find((g) => g.id === id);
}

export function getExternalResourceById(id: string): ExternalEngineeringResource | undefined {
  return externalEngineeringResources.find((r) => r.id === id);
}

export function getResourceLabConfigById(
  resourceId: string | undefined
): { id: string; title: string; chapterId: string; topicId?: string; sectionId: string; labLaunch: ResourceLabLaunchConfig } | undefined {
  if (!resourceId) return undefined;
  const formula = getFormulaById(resourceId);
  if (formula) {
    return {
      id: formula.id,
      title: formula.title,
      chapterId: formula.chapterId,
      topicId: formula.topicId,
      sectionId: formula.sectionId,
      labLaunch: formula.labLaunch,
    };
  }
  const term = getGlossaryTermById(resourceId);
  if (term) {
    return {
      id: term.id,
      title: term.term,
      chapterId: term.chapterId,
      topicId: term.topicId,
      sectionId: term.sectionId,
      labLaunch: term.labLaunch,
    };
  }
  return undefined;
}

export function getRelatedResourcesForFormula(formula: FormulaReferenceItem) {
  return {
    formulas: formula.relatedFormulaIds
      .map((id) => getFormulaById(id))
      .filter((x): x is FormulaReferenceItem => Boolean(x)),
    glossary: formula.relatedGlossaryIds
      .map((id) => getGlossaryTermById(id))
      .filter((x): x is GlossaryTerm => Boolean(x)),
    tradeoffs: formula.relatedTradeoffIds
      .map((id) => getTradeoffById(id))
      .filter((x): x is NonNullable<ReturnType<typeof getTradeoffById>> => Boolean(x)),
    external: formula.relatedExternalIds
      .map((id) => getExternalResourceById(id))
      .filter((x): x is ExternalEngineeringResource => Boolean(x)),
    chapter: getChapterById(formula.chapterId),
  };
}

export function getRelatedResourcesForGlossary(term: GlossaryTerm) {
  return {
    terms: term.relatedTermIds
      .map((id) => getGlossaryTermById(id))
      .filter((x): x is GlossaryTerm => Boolean(x)),
    formulas: term.relatedFormulaIds
      .map((id) => getFormulaById(id))
      .filter((x): x is FormulaReferenceItem => Boolean(x)),
    tradeoffs: term.relatedTradeoffIds
      .map((id) => getTradeoffById(id))
      .filter((x): x is NonNullable<ReturnType<typeof getTradeoffById>> => Boolean(x)),
    chapter: getChapterById(term.chapterId),
  };
}
