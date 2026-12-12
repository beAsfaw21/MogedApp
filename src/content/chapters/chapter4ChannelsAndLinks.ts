import type { TopicModule } from '../../types/curriculum';

export const topic4RandomProcesses: TopicModule = {
  id: 'ch4-topic-0',
  slug: 'random-signals-and-stochastic-processes',
  chapterId: 'dc-ch4',
  order: 1,
  title: 'Random Signals, Stochastic Processes & Spectral Density',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 34,
  introduction:
    'Deterministic waveforms such as A cos(2πfc t) are completely predictable for every future instant t, so they convey zero fresh information. Real messages—human voice, video streams, bit sequences—and physical channel noise are inherently unpredictable. Modeling them rigorously requires distinguishing a single random variable from a time-indexed random process, characterizing ensemble statistics in time, and translating correlation into frequency via the Wiener–Khinchin theorem.',
  objectives: [
    {
      id: 'ch4-t0-obj1',
      code: 'LO-4.0a',
      statement:
        'Distinguish deterministic signals, random variables X(ω), random processes X(t, ω), sample functions, and ensembles using PDF, CDF, mean, variance, and standard deviation.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch4-t0-obj2',
      code: 'LO-4.0b',
      statement:
        'Compute autocorrelation R_X(τ) and cross-correlation R_XY(τ), and verify Wide-Sense Stationarity (WSS) and ergodicity assumptions.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch4-t0-obj3',
      code: 'LO-4.0c',
      statement:
        'Apply the Wiener–Khinchin theorem S_X(f) = F{R_X(τ)} to analyze Gaussian random processes, ideal white noise, and LTI noise filtering.',
      bloomLevel: 'analyze',
    },
  ],
  prerequisites: ['Chapter 1: Fourier Transform & Energy/Power Signals', 'Basic integral calculus & probability'],
  concepts: [
    {
      id: 'ch4-c0a',
      title: 'Random Variables vs. Random Processes, Ensembles, PDF & CDF',
      summary:
        'A random variable X(ω) maps each random experiment outcome ω to a single real number, whereas a random (stochastic) process X(t, ω) maps each outcome ω to an entire time-varying waveform called a sample function.',
      whyItExists:
        'Thermal resistor agitation or wireless fading cannot be predicted by a single closed-form formula x(t); engineers describe the statistical family (ensemble) of waveforms generated across repeated trials.',
      howItWorks:
        'Fixing time t = t0 freezes the process into an ordinary random variable X(t0) governed by Cumulative Distribution Function F_X(x; t0) = P(X(t0) ≤ x) and Probability Density Function f_X(x; t0) = dF_X/dx. Its first-order moments define ensemble mean μ_X(t0) = E[X(t0)], variance σ_X²(t0) = E[(X(t0) − μ_X)²], and standard deviation σ_X (equal to AC RMS voltage when μ_X = 0).',
      keyTakeaways: [
        'Fixing ω yields one deterministic-looking time waveform (sample function); fixing t yields one random variable across the ensemble.',
        'Total average power E[X²] equals DC power μ_X² plus AC variance σ_X².',
        'A random variable models one sample value (e.g., noise voltage at sampling instant Ts); a random process models continuous noise n(t).',
      ],
    },
    {
      id: 'ch4-c0b',
      title: 'Autocorrelation, Cross-Correlation, WSS & Ergodicity',
      summary:
        'Autocorrelation R_X(t1, t2) = E[X(t1)X(t2)] measures how strongly a random waveform resembles a shifted version of itself; Wide-Sense Stationary (WSS) processes have constant mean and lag-only correlation R_X(τ), and ergodic processes let a single long time average replace an ensemble average.',
      whyItExists:
        'Knowing only the instantaneous amplitude PDF at t0 cannot tell how fast noise fluctuates in frequency—autocorrelation captures temporal memory and rate of change.',
      howItWorks:
        'Cross-correlation R_XY(t1, t2) = E[X(t1)Y(t2)] tests statistical coupling between two processes (for independent signal S and zero-mean noise N, R_SN(τ) = 0 so powers add: P_{S+N} = P_S + P_N). A process is Strict-Sense Stationary (SSS) if all joint PDFs are time-shift invariant, and Wide-Sense Stationary (WSS) if μ_X is constant and R_X(t, t + τ) = R_X(τ) depends solely on lag τ. Under ergodicity, one observed waveform over T → ∞ equals the ensemble average.',
      keyTakeaways: [
        'At zero lag, R_X(0) = E[X²(t)] equals total average power; R_X(τ) is even (R_X(−τ) = R_X(τ)) and peaks at τ = 0.',
        'Every SSS process with finite second moment is WSS, while WSS Gaussian processes are automatically SSS.',
        'Ergodicity justifies estimating mean, variance, and PSD from a single measured oscilloscope or spectrum-analyzer capture.',
      ],
    },
    {
      id: 'ch4-c0c',
      title: 'Gaussian Processes, White Noise & the Wiener–Khinchin Theorem',
      summary:
        'Gaussian processes are closed under every linear filter, and the Wiener–Khinchin theorem links WSS autocorrelation R_X(τ) to Power Spectral Density S_X(f) via a Fourier transform pair.',
      whyItExists:
        'Thermal noise is a zero-mean Gaussian process resulting from billions of independent electron collisions (Central Limit Theorem), and LTI filters reshape its spectrum by |H(f)|².',
      howItWorks:
        'Passing any WSS process through an LTI filter H(f) gives output PSD S_Y(f) = |H(f)|² S_X(f). Ideal white noise has flat two-sided PSD S_n(f) = N0/2 for all f, whose inverse Fourier transform is R_n(τ) = (N0/2) δ(τ)—meaning distinct time instants (τ ≠ 0) are completely uncorrelated and total unbandlimited power R_n(0) is infinite until filtered to receiver bandwidth B.',
      keyTakeaways: [
        'Any linear combination or LTI filtering of a Gaussian random process produces another Gaussian random process.',
        'Wiener–Khinchin pair: S_X(f) = ∫ R_X(τ) e^{−j2πfτ} dτ and R_X(τ) = ∫ S_X(f) e^{+j2πfτ} df.',
        'Uncorrelated Gaussian variables are statistically independent—dramatically simplifying receiver error analysis.',
      ],
    },
  ],
  theoryParagraphs: [
    'Every physical communication signal carries uncertainty: if a receiver already knew $m(t)$ with $100\\%$ certainty, zero bits of information would be transmitted. Unlike a deterministic signal specified for all time by a mathematical rule, a random (stochastic) process $X(t, \\omega)$ represents an entire ensemble of possible time waveforms indexed by experimental outcome $\\omega$. Evaluating the process at one fixed instant $t = t_0$ yields an ordinary random variable $X(t_0)$ described by its Cumulative Distribution Function $F_X(x) = P(X \\le x)$ and Probability Density Function $f_X(x) = dF_X/dx$, with mean $\\mu_X = E[X]$, variance $\\sigma_X^2 = E[(X - \\mu_X)^2]$, and standard deviation $\\sigma_X$.',
    'To describe how rapidly a random signal varies over time—and how its energy distributes across frequency—we compute the autocorrelation $R_X(t_1, t_2) = E[X(t_1)X(t_2)]$ and cross-correlation $R_{XY}(t_1, t_2) = E[X(t_1)Y(t_2)]$. Whenever $E[X(t)] = \\mu_X$ is constant and $R_X(t, t + \\tau) = R_X(\\tau)$ depends solely on time lag $\\tau$, the process is Wide-Sense Stationary (WSS). If, in addition, long time averages along a single sample function match ensemble expectations, the process is ergodic—the mathematical justification for measuring noise power and spectra from one finite lab capture.',
    'Because a WSS power signal does not vanish as $|t| \\to \\infty$, its raw Fourier transform fails to converge; instead, the Wiener–Khinchin theorem defines Power Spectral Density $S_X(f)$ as the Fourier transform of $R_X(\\tau)$. Integrating $S_X(f)$ over $(-\\infty, +\\infty)$ recovers total average power $R_X(0) = E[X^2]$, while passing a WSS process through an LTI system $H(f)$ scales its PSD to $S_Y(f) = |H(f)|^2 S_X(f)$. For Gaussian thermal noise with flat two-sided PSD $S_n(f) = N_0/2$, inverse transforming yields $R_n(\\tau) = (N_0/2)\\delta(\\tau)$, proving why ideal white noise is instantaneously uncorrelated across distinct instants yet always Gaussian and finite-variance once filtered by a real receiver.',
  ],
  equations: [
    {
      id: 'eq-rv-pdf-moments',
      name: 'CDF, PDF, Mean, Variance & Second Moment',
      latex: 'F_X(x) = \\int_{-\\infty}^{x} f_X(u)\\,du, \\qquad \\mu_X = E[X] = \\int_{-\\infty}^{\\infty} x f_X(x)\\,dx, \\qquad \\sigma_X^2 = E[(X-\\mu_X)^2] = E[X^2] - \\mu_X^2',
      variables: [
        { symbol: 'F_X(x)', meaning: 'Cumulative distribution function P(X ≤ x)', unit: 'dimensionless' },
        { symbol: 'f_X(x)', meaning: 'Probability density function', unit: '1/V' },
        { symbol: '\\mu_X', meaning: 'Ensemble mean (DC component)', unit: 'V' },
        { symbol: '\\sigma_X', meaning: 'Standard deviation (AC RMS value)', unit: 'V' },
      ],
      assumptions: ['Random variable X evaluated at fixed instant t0 (or stationary across all t)'],
      physicalInterpretation:
        'Decomposes total expected power E[X²] into DC power μ_X² plus AC fluctuation variance σ_X².',
    },
    {
      id: 'eq-gaussian-pdf',
      name: 'Gaussian (Normal) Probability Density Function',
      latex: 'f_X(x) = \\frac{1}{\\sqrt{2\\pi}\\,\\sigma} \\exp\\!\\left(-\\frac{(x - \\mu)^2}{2\\sigma^2}\\right), \\qquad P(X > \\mu + k\\sigma) = Q(k) = \\frac{1}{\\sqrt{2\\pi}}\\int_k^{\\infty} e^{-u^2/2}\\,du',
      variables: [
        { symbol: '\\mu', meaning: 'Gaussian mean', unit: 'V' },
        { symbol: '\\sigma', meaning: 'Gaussian standard deviation', unit: 'V' },
        { symbol: 'Q(k)', meaning: 'Gaussian upper-tail probability function', unit: 'dimensionless' },
      ],
      assumptions: ['Gaussian random variable X ~ N(μ, σ²)'],
      physicalInterpretation:
        'Models thermal AWGN amplitudes; 68.3% of samples fall within ±1σ, 95.4% within ±2σ, and 99.73% within ±3σ.',
    },
    {
      id: 'eq-wss-autocorr',
      name: 'WSS Autocorrelation, Cross-Correlation & Time Average',
      latex: 'R_X(\\tau) = E[X(t)X(t+\\tau)], \\qquad R_{XY}(\\tau) = E[X(t)Y(t+\\tau)], \\qquad \\langle x(t) \\rangle = \\lim_{T\\to\\infty}\\frac{1}{T}\\int_{-T/2}^{T/2} x(t)\\,dt',
      variables: [
        { symbol: '\\tau', meaning: 'Time lag separation t2 − t1', unit: 's' },
        { symbol: 'R_X(0)', meaning: 'Mean-square value E[X²] (total power in 1 Ω)', unit: 'W or V²' },
      ],
      assumptions: ['Wide-Sense Stationarity (constant μ_X and shift-invariant R_X); ergodicity for time-average equivalence'],
      physicalInterpretation:
        'Quantifies how fast a random process decorrelates with lag τ; orthogonal/uncorrelated signal and noise satisfy R_SN(τ) = 0.',
    },
    {
      id: 'eq-wiener-khinchin',
      name: 'Wiener–Khinchin Theorem & LTI Output PSD',
      latex: 'S_X(f) = \\int_{-\\infty}^{\\infty} R_X(\\tau) e^{-j2\\pi f\\tau}\\,d\\tau, \\qquad R_X(0) = \\int_{-\\infty}^{\\infty} S_X(f)\\,df, \\qquad S_Y(f) = |H(f)|^2 S_X(f)',
      variables: [
        { symbol: 'S_X(f)', meaning: 'Two-sided power spectral density', unit: 'W/Hz or V²/Hz' },
        { symbol: 'H(f)', meaning: 'LTI filter frequency response', unit: 'dimensionless' },
      ],
      assumptions: ['X(t) is Wide-Sense Stationary; LTI system is BIBO stable'],
      physicalInterpretation:
        'Establishes the exact Fourier bridge between time correlation R_X(τ) and two-sided power spectrum S_X(f).',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Why Total Power of Signal + Independent Zero-Mean Noise Adds Linearly',
      explanation:
        'Let Y(t) = S(t) + N(t) where signal S and zero-mean noise N are independent (E[S(t)N(t+τ)] = E[S(t)]E[N(t+τ)] = 0). Expand R_Y(τ).',
      latex: 'R_Y(\\tau) = E\\big[(S(t)+N(t))(S(t+\\tau)+N(t+\\tau))\\big] = R_S(\\tau) + R_N(\\tau) \\implies S_Y(f) = S_S(f) + S_N(f)',
    },
    {
      stepNumber: 2,
      title: 'LTI Output Autocorrelation & Wiener–Khinchin PSD Scaling',
      explanation:
        'Convolve WSS input X(t) with real LTI impulse response h(t), compute E[Y(t)Y(t+τ)], and take the Fourier transform with respect to τ.',
      latex: 'R_Y(\\tau) = h(\\tau) * h(-\\tau) * R_X(\\tau) \\xrightarrow{\\mathcal{F}} S_Y(f) = H(f)H^*(f)S_X(f) = |H(f)|^2 S_X(f)',
    },
    {
      stepNumber: 3,
      title: 'Ideal White Noise Autocorrelation from Flat Two-Sided PSD',
      explanation:
        'Inverse Fourier transform S_n(f) = N0/2 across (−∞, +∞) using ∫ e^{+j2πfτ} df = δ(τ).',
      latex: 'R_n(\\tau) = \\int_{-\\infty}^{\\infty} \\frac{N_0}{2} e^{j2\\pi f\\tau}\\,df = \\frac{N_0}{2}\\,\\delta(\\tau)',
    },
  ],
  visualExplanationNote:
    'Inspect a single random sample function of band-limited AWGN, its flat two-sided/one-sided PSD within passband B, and its empirical amplitude histogram matched against the theoretical Gaussian PDF in the lab below.',
  simulation: {
    id: 'sim-ch4-stochastic',
    title: 'Gaussian Noise Sample Function, PSD & Amplitude PDF Explorer',
    description:
      'Explore random noise sample functions, time variance σ², PSD flatness, and empirical Gaussian PDF agreement.',
    presetMode: 'awgn-channel-lab',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 50,
      amplitude: 1.0,
      modulationScheme: 'am',
      demodulationScheme: 'envelope',
      modulationIndex: 0.75,
      carrierFreqHz: 1200,
      awgnEnabled: true,
      snrDb: 16,
    },
  },
  practicalApplications: [
    {
      system: 'Oscilloscope RMS Noise Measurement & Spectrum Analyzers',
      role: 'Relies on ergodicity so a single finite time capture estimates ensemble variance σ² and PSD S_X(f) accurately.',
    },
    {
      system: 'RC / Butterworth IF Noise Shaping',
      role: 'Applies S_Y(f) = |H(f)|² S_X(f) to turn uncountably wideband white noise into finite-variance Gaussian samples.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch4-0a',
      title: 'Gaussian Noise Tail Exceedance Probability via Q-Function',
      problemStatement:
        'Band-limited zero-mean Gaussian noise at a receiver sampler has standard deviation σ = 2.0 mV (variance σ² = 4.0 × 10⁻⁶ V²). Find the probability that a single noise sample exceeds +6.0 mV or falls outside ±6.0 mV.',
      given: ['μ = 0 V', 'σ = 2.0 mV', 'Threshold = ±6.0 mV'],
      steps: [
        {
          label: 'Normalize threshold to z = (x − μ) / σ',
          mathLatex: 'z = \\frac{6.0\\text{ mV} - 0}{2.0\\text{ mV}} = 3.0',
          explanation: 'A 6.0 mV excursion is 3 standard deviations from the mean.',
        },
        {
          label: 'Evaluate one-sided and two-sided Q(3.0) probabilities',
          mathLatex: 'P(N > +6.0\\text{ mV}) = Q(3.0) \\approx 0.00135\\;(0.135\\%), \\qquad P(|N| > 6.0\\text{ mV}) = 2Q(3.0) \\approx 0.00270\\;(0.27\\%)',
          explanation: 'Noise exceeds ±3σ roughly once every 370 independent samples.',
        },
      ],
      finalAnswer: 'P(N > +6 mV) = 0.135%; P(|N| > 6 mV) = 0.270%.',
    },
    {
      id: 'ex-ch4-0b',
      title: 'Wiener–Khinchin Output Power & Autocorrelation After an RC LPF',
      problemStatement:
        'Ideal white noise with two-sided PSD S_n(f) = N0/2 = 2.0 × 10⁻⁹ W/Hz (N0 = 4.0 × 10⁻⁹ W/Hz) feeds a 1st-order RC low-pass filter with 3-dB cutoff f_c = 10 kHz (R = 1 Ω reference). Find output PSD S_Y(f), total output power E[Y²], RMS voltage σ_Y, and output autocorrelation R_Y(τ).',
      given: ['N0/2 = 2.0 × 10⁻⁹ W/Hz (N0 = 4.0 × 10⁻⁹ W/Hz)', 'fc = 10 kHz', '|H(f)|² = 1 / (1 + (f/fc)²)'],
      steps: [
        {
          label: 'Write output PSD and integrate to find E[Y²] = R_Y(0)',
          mathLatex: 'S_Y(f) = \\frac{N_0/2}{1 + (f/f_c)^2} \\implies E[Y^2] = \\int_{-\\infty}^{\\infty} \\frac{N_0/2}{1 + (f/f_c)^2}\\,df = \\frac{N_0}{2}(\\pi f_c) = N_0 \\left(\\frac{\\pi}{2}f_c\\right)',
          explanation: 'Using ∫ dx/(1+x²) = π gives equivalent noise bandwidth B_N = (π/2)fc = 15.708 kHz.',
        },
        {
          label: 'Substitute numbers and inverse-transform S_Y(f) for R_Y(τ)',
          mathLatex: 'E[Y^2] = (4.0\\times 10^{-9})(15708) = 6.283\\times 10^{-5}\\text{ W}, \\quad \\sigma_Y = \\sqrt{6.283\\times 10^{-5}} = 7.93\\text{ mV}, \\quad R_Y(\\tau) = (6.283\\times 10^{-5}) e^{-2\\pi f_c|\\tau|}',
          explanation: 'The RC filter creates exponential temporal correlation with decay time constant 1/(2πfc) = 15.9 μs.',
        },
      ],
      finalAnswer: 'E[Y²] = 62.8 μW, σ_Y = 7.93 mV, and R_Y(τ) = 6.283 × 10⁻⁵ exp(−2π × 10⁴ |τ|) W.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch4-0',
      myth: 'A random variable and a random process are interchangeable terms, and ideal white noise can be sampled directly on an ADC without filtering.',
      reality:
        'A random variable assigns one number per outcome (e.g., X(t0)), whereas a random process assigns a full time function X(t, ω). Furthermore, ideal white noise has flat PSD over infinite frequency and infinite variance R_n(0) → ∞, so an anti-aliasing/IF filter of finite bandwidth B must precede any physical sampler.',
      engineeringConsequence:
        'Always specify both the process correlation/PSD and the front-end filter bandwidth B before quoting RMS noise voltage.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch4-0',
      prompt:
        'A WSS random signal has autocorrelation R_X(τ) = 9 + 16 exp(−4000 |τ|) V². Find its DC mean power μ_X², AC variance σ_X², total average power E[X²], and verify whether X(t) is zero-mean.',
      hint: 'Check lim_{|τ|→∞} R_X(τ) = μ_X² and R_X(0) = E[X²] = μ_X² + σ_X².',
      solutionSummary: 'μ_X² = lim R_X(τ) = 9 V² (so |μ_X| = 3 V, not zero-mean); E[X²] = R_X(0) = 9 + 16 = 25 V²; σ_X² = 16 V² (σ_X = 4 V).',
      difficulty: 'foundational',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch4-0a',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-0',
      type: 'conceptual',
      prompt:
        'Which pair of conditions defines a Wide-Sense Stationary (WSS) random process X(t)?',
      options: [
        'Mean E[X(t)] varies sinusoidally and R_X(t1, t2) = t1 · t2',
        'Mean E[X(t)] = μ_X is constant and autocorrelation R_X(t, t + τ) = R_X(τ) depends only on lag τ',
        'Every sample function equals a periodic square wave',
        'Variance equals zero for all t',
      ],
      correctIndex: 1,
      explanation: 'WSS requires time-invariant mean and shift-invariant autocorrelation R_X(τ), enabling the Wiener–Khinchin PSD theorem.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch4-0b',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-0',
      type: 'numerical',
      prompt:
        'A WSS signal has Power Spectral Density S_X(f) = 4 × 10⁻⁶ W/Hz inside |f| ≤ 25 kHz and 0 elsewhere. Using the Wiener–Khinchin theorem, what is its total average power R_X(0)?',
      options: ['0.10 W', '0.20 W', '0.40 W', '0.05 W'],
      correctIndex: 1,
      explanation: 'Total support spans [−25 kHz, +25 kHz] = 50 kHz wide, so R_X(0) = ∫ S_X(f) df = (4 × 10⁻⁶)(50,000) = 0.20 W.',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'A random process X(t, ω) is an ensemble of sample waveforms; fixing t yields a random variable described by PDF/CDF/moments.',
    'WSS processes have constant mean and lag-only autocorrelation R_X(τ); ergodicity equates long time averages to ensemble expectations.',
    'Wiener–Khinchin links R_X(τ) ↔ S_X(f), LTI filtering yields S_Y(f) = |H(f)|² S_X(f), and Gaussianity is preserved across all linear systems.',
  ],
  references: [
    { title: 'Probability, Random Variables, and Stochastic Processes', authorOrSource: 'Athanasios Papoulis & S. Unnikrishna Pillai' },
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
  ],
};

export const topic4ChannelsAndImpairments: TopicModule = {
  id: 'ch4-topic-5',
  slug: 'communication-channels-and-impairments',
  chapterId: 'dc-ch4',
  order: 5,
  title: 'Communication Channels, Multipath & Physical Impairments',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 34,
  introduction:
    'Thermal noise is only one obstacle between transmitter and receiver. Real communication links traverse copper pairs, coaxial waveguides, silica fibers, and cluttered urban skies—where distance attenuation, insertion loss, frequency dispersion, multipath reflection/diffraction/scattering, Doppler shifts, and interfering transmitters distort signals in fundamentally different ways from random thermal noise.',
  objectives: [
    {
      id: 'ch4-t5-obj1',
      code: 'LO-4.5a',
      statement:
        'Distinguish guided (wired/optical) vs. unguided (wireless) channels and quantify attenuation, insertion loss, propagation delay, phase distortion, and bandwidth limitation.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch4-t5-obj2',
      code: 'LO-4.5b',
      statement:
        'Analyze wireless multipath propagation (reflection, diffraction, scattering), large-scale shadowing, small-scale flat vs. frequency-selective fading (coherence bandwidth Bc), and Doppler spread / coherence time Tc.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch4-t5-obj3',
      code: 'LO-4.5c',
      statement:
        'Contrast noise, interference (ACI/CCI), attenuation, fading, and introductory Inter-Symbol Interference (ISI) across practical RF and cable links.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 1: LTI Filters & Group Delay', 'Topic 4.2: Thermal Noise & AWGN'],
  concepts: [
    {
      id: 'ch4-c5a',
      title: 'Guided vs. Unguided Channels, Insertion Loss, Delay & Phase Distortion',
      summary:
        'Guided channels confine waves inside copper or glass (predictable α dB/km attenuation, skin-effect or chromatic dispersion), whereas unguided channels radiate across shared space; both introduce propagation delay, insertion loss, and bandwidth roll-off.',
      whyItExists:
        'Assuming a flat distortionless channel breaks down quickly when Ethernet runs over 100 m twisted pair, coax feeds a rooftop dish, or light travels 80 km down fiber.',
      howItWorks:
        'Every physical component adds Insertion Loss IL_dB = 10 log10(P_in / P_out) and propagation delay τ_p = d / v_p. When attenuation α(f) grows with √f (copper skin effect) or phase response departs from linearity (non-constant group delay τ_g(f) = −(1/2π) d∠H/df), high-frequency edges lag or attenuate—producing frequency-selective attenuation, bandwidth limitation, and pulse smearing.',
      keyTakeaways: [
        'Noise (random thermal agitation) ≠ Interference (other unwanted signals) ≠ Attenuation (mean power decay) ≠ Fading (time/frequency/spatial fluctuation).',
        'Coaxial cable skin-effect attenuation grows roughly as √f in dB/100 m; single-mode 1550 nm fiber holds ~0.2 dB/km.',
        'Linear phase (constant group delay) preserves pulse shape; nonlinear phase causes phase distortion and dispersion.',
      ],
    },
    {
      id: 'ch4-c5b',
      title: 'Multipath Propagation, Shadowing, Fading & Doppler Shift',
      summary:
        'Wireless waves reach the receiver over multiple paths via Reflection (large walls/ground), Diffraction (bending over sharp building/hill edges), and Scattering (rough foliage/objects), creating random constructive/destructive interference (fading) and velocity-induced Doppler frequency shifts.',
      whyItExists:
        'Moving a smartphone by half a wavelength (6 cm at 2.4 GHz) shifts path phase differences by 180°, swinging received power by 20–30 dB over milliseconds.',
      howItWorks:
        'Large obstacles create slow Log-Normal Shadowing over tens of meters. Rapid path summation creates Small-Scale Fading governed by two dual scales: (1) RMS delay spread σ_τ sets Coherence Bandwidth Bc ≈ 1/(5 σ_τ)—channels with B > Bc suffer frequency-selective fading notches, while B < Bc experience flat fading; (2) relative velocity v creates Doppler shift f_d = (v fc / c) cos θ and Coherence Time Tc ≈ 0.423 / f_d, dividing slow vs. fast fading.',
      keyTakeaways: [
        'Three wireless mechanisms: Reflection (objects ≫ λ), Diffraction (sharp edges/horizons), Scattering (rough objects ≤ λ).',
        'Frequency-selective fading occurs when signal bandwidth B exceeds coherence bandwidth Bc ≈ 1/(5 σ_τ).',
        'Fast fading occurs when symbol/frame duration approaches or exceeds coherence time Tc ≈ 0.423 / f_d,max.',
      ],
    },
    {
      id: 'ch4-c5c',
      title: 'Interference (ACI, CCI) & Introductory Inter-Symbol Interference (ISI)',
      summary:
        'Adjacent-Channel Interference (ACI) leaks from neighboring frequency slots due to imperfect filters/nonlinearity, Co-Channel Interference (CCI) comes from distant cells reusing the same frequency, and Inter-Symbol Interference (ISI) smears consecutive pulses in time.',
      whyItExists:
        'Unlike white thermal noise—which only grows slowly with temperature—excessive CCI or ISI hits an irreducible error/distortion floor that raising transmitter power cannot fix alone.',
      howItWorks:
        'In cellular networks, reusing frequencies across distant cells caps Carrier-to-Interference ratio C/I unless cells keep sufficient reuse distance D/R. Similarly, when channel multipath delay spread σ_τ exceeds a fraction of symbol period Ts (or sharp brick-wall filtering rings in time), delayed echoes from pulse k spill into pulse k+1 (ISI)—requiring equalizers or OFDM cyclic prefixes (explored further in Chapters 6–7).',
      keyTakeaways: [
        'Raising Tx power beats thermal noise, but if all co-channel transmitters raise power equally, C/I stays unchanged!',
        'Guard bands and tight Tx spectral masks control ACI; spatial cell reuse planning controls CCI.',
        'Multipath delay spread σ_τ > 0.1 Ts triggers time-domain ISI unless compensated via equalization or OFDM.',
      ],
    },
  ],
  theoryParagraphs: [
    'Students often lump every signal degradation under the word "noise," yet RF engineers separate four physically distinct impairments. Attenuation is deterministic average power loss with distance or cable length (such as coaxial insertion loss $\\text{IL}_{\\text{dB}}$); Noise is random, uncorrelated additive energy generated by thermal electron agitation ($k_B T B$); Interference consists of structured unwanted transmissions from other users sharing the same band (Co-Channel Interference, CCI) or spilling over from neighboring slots (Adjacent-Channel Interference, ACI); and Fading is the time-, frequency-, and space-varying amplitude/phase fluctuation caused by obstructions and multipath waves.',
    'Along guided media (twisted pair, coaxial cable, optical fiber), signal energy travels inside physical boundaries, experiencing predictable insertion loss, propagation delay $\\tau_p = d / v_p$, and frequency-dependent amplitude/phase dispersion (for example, $\\sqrt{f}$ copper skin-effect loss or quadratic fiber chromatic dispersion). In unguided wireless propagation, waves interact with buildings, terrain, and foliage through Reflection (smooth surfaces $\\gg \\lambda$), Diffraction (bending over sharp rooftops/ridges), and Scattering (rough clutter $\\lesssim \\lambda$), producing slow log-normal shadowing behind large structures plus rapid small-scale multipath fading.',
    'Two physical channel parameters dictate how multipath and motion distort a transmitted waveform of bandwidth $B$ and symbol period $T_s$. First, the multipath delay spread $\\sigma_\\tau$ determines coherence bandwidth $B_c \\approx 1/(5\\sigma_\\tau)$: when $B > B_c$ (or $\\sigma_\\tau$ rivals $T_s$), different spectral components fade independently (frequency-selective fading) and delayed echoes smear into subsequent symbols, causing Inter-Symbol Interference (ISI). Second, relative terminal motion at speed $v$ introduces Doppler shift $f_d = (v f_c / c)\\cos\\theta$, setting channel coherence time $T_c \\approx 0.423 / f_{d,\\max}$—which shrinks inversely with carrier frequency $f_c$ from sub-GHz radio up to $28\\text{ GHz}$ millimeter-wave 5G.',
  ],
  equations: [
    {
      id: 'eq-insertion-loss-delay',
      name: 'Insertion Loss & Propagation / Group Delay',
      latex: '\\text{IL}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{P_{\\text{in}}}{P_{\\text{out}}}\\right) = \\alpha_{\\text{dB/m}}\\,d, \\qquad \\tau_p = \\frac{d}{v_p}, \\qquad \\tau_g(f) = -\\frac{1}{2\\pi}\\frac{d\\angle H(f)}{df}',
      variables: [
        { symbol: '\\text{IL}_{\\text{dB}}', meaning: 'Cable, filter, or passive network insertion loss', unit: 'dB' },
        { symbol: 'v_p', meaning: 'Guided or free-space propagation velocity (c / √ε_r)', unit: 'm/s' },
        { symbol: '\\tau_g(f)', meaning: 'Envelope group delay across frequency', unit: 's' },
      ],
      assumptions: ['Linear time-invariant passive segment over path length d'],
      physicalInterpretation:
        'Non-constant group delay τ_g(f) delays different frequency components unequally, causing phase distortion and pulse spreading.',
    },
    {
      id: 'eq-two-ray-multipath',
      name: 'Two-Ray Multipath Impulse & Frequency-Selective Nulls',
      latex: 'h(t) = a_0\\delta(t) + a_1\\delta(t - \\tau) \\implies |H(f)| = \\sqrt{a_0^2 + a_1^2 + 2 a_0 a_1 \\cos(2\\pi f\\tau)}, \\qquad \\Delta f_{\\text{null}} = \\frac{1}{\\tau}',
      variables: [
        { symbol: '\\tau', meaning: 'Differential path delay (d2 − d1) / c', unit: 's' },
        { symbol: 'a_0, a_1', meaning: 'Direct and reflected path amplitudes', unit: 'dimensionless' },
        { symbol: '\\Delta f_{\\text{null}}', meaning: 'Frequency spacing between adjacent destructive notches', unit: 'Hz' },
      ],
      assumptions: ['Specular two-path propagation with relative delay τ'],
      physicalInterpretation:
        'Periodic destructive cancellation occurs whenever f·τ = (k + ½), carving deep spectral notches across wideband channels.',
    },
    {
      id: 'eq-coherence-bw-doppler',
      name: 'Coherence Bandwidth, Doppler Shift & Coherence Time',
      latex: 'B_c \\approx \\frac{1}{5\\sigma_{\\tau}}, \\qquad f_d = \\frac{v f_c}{c}\\cos\\theta, \\qquad T_c \\approx \\frac{0.423}{f_{d,\\max}}',
      variables: [
        { symbol: '\\sigma_{\\tau}', meaning: 'RMS multipath delay spread', unit: 's' },
        { symbol: 'B_c', meaning: '50%-correlation coherence bandwidth', unit: 'Hz' },
        { symbol: 'f_d', meaning: 'Carrier Doppler frequency shift', unit: 'Hz' },
        { symbol: 'T_c', meaning: 'Channel coherence time', unit: 's' },
      ],
      assumptions: ['Isotropic Clarke/Jakes 2D scattering for Tc ≈ 0.423 / f_d,max; 50% frequency correlation for Bc'],
      physicalInterpretation:
        'Separates flat vs. frequency-selective fading (B vs. Bc) and slow vs. fast fading (Ts vs. Tc).',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Two-Ray Multipath Frequency-Selective Notches',
      explanation:
        'Take the Fourier transform of h(t) = δ(t) + α δ(t − τ) and compute squared magnitude |H(f)|².',
      latex: 'H(f) = 1 + \\alpha e^{-j2\\pi f\\tau} \\implies |H(f)|^2 = 1 + \\alpha^2 + 2\\alpha\\cos(2\\pi f\\tau), \\quad \\min |H(f)| = |1-\\alpha|\\text{ at } f = \\frac{2k+1}{2\\tau}',
    },
    {
      stepNumber: 2,
      title: 'Relating Path-Length Difference Δd to Differential Phase & Doppler',
      explanation:
        'Express path phase φ(t) = −2π d(t)/λ for a receiver moving at velocity v at angle θ, then differentiate with respect to time.',
      latex: 'd(t) = d_0 - v t\\cos\\theta \\implies f_d = \\frac{1}{2\\pi}\\frac{d\\phi}{dt} = \\frac{v\\cos\\theta}{\\lambda} = \\frac{v f_c}{c}\\cos\\theta',
    },
  ],
  visualExplanationNote:
    'Simulation Links & Documented Gaps: Inspect how channel bandwidth and noise degrade modulated signals below, and launch the Interactive Lab’s General Signal Lab (to toggle 2-ray Multipath + LPF cutoff), Cellular & Wireless MIMO Experiment (to vary RMS delay spread σ_τ and inspect frequency-selective |H(f)| notches + OFDM equalization), Pulse-Doppler Radar Experiment (for live Doppler shifts), and Optical Fiber Experiment (for chromatic dispersion). Note: MogedLab does not yet include a standalone time-varying Rayleigh/Rician fading or ACI/CCI multi-interferer channel simulator.',
  simulation: {
    id: 'sim-ch4-channels',
    title: 'Channel Noise, Attenuation & Signal Recovery Bench',
    description:
      'Observe channel SNR degradation across modulation schemes; pair with Interactive Lab MIMO multipath, Radar Doppler, and Optical dispersion engines.',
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
      snrDb: 16,
    },
  },
  practicalApplications: [
    {
      system: '5G NR / Wi-Fi OFDM & Cyclic Prefix',
      role: 'Splits wideband channels exceeding Bc into narrow orthogonal subcarriers narrower than Bc so each subcarrier sees flat fading.',
    },
    {
      system: 'Coaxial HFC Cable & Cat-6A Twisted Pair',
      role: 'Uses frequency-tilt equalizers to cancel √f skin-effect insertion loss and phase distortion across 100 m spans.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch4-5a',
      title: 'Two-Ray Urban Multipath Notch Frequencies & Coherence Bandwidth',
      problemStatement:
        'A wireless signal arrives via a direct path d1 = 300 m and a building reflection d2 = 345 m (relative echo amplitude α = 0.80, estimated RMS delay spread σ_τ = 75 ns). Compute excess delay τ, notch spacing Δf_null, maximum fade depth, and coherence bandwidth Bc.',
      given: ['d1 = 300 m', 'd2 = 345 m', 'α = 0.80', 'σ_τ = 75 ns'],
      steps: [
        {
          label: 'Compute differential delay τ and frequency notch spacing',
          mathLatex: '\\tau = \\frac{345 - 300}{3.0\\times 10^8} = 150\\text{ ns}, \\qquad \\Delta f_{\\text{null}} = \\frac{1}{150\\text{ ns}} = 6.67\\text{ MHz}',
          explanation: 'First destructive notch occurs at 1/(2τ) = 3.33 MHz offset, repeating every 6.67 MHz.',
        },
        {
          label: 'Evaluate notch fade depth and coherence bandwidth Bc',
          mathLatex: '\\text{Fade}_{\\max} = 20\\log_{10}(1 - 0.80) = -14.0\\text{ dB}, \\qquad B_c \\approx \\frac{1}{5(75\\text{ ns})} = 2.67\\text{ MHz}',
          explanation: 'A 20 MHz Wi-Fi signal (B > Bc) sees multiple deep notches (frequency-selective + ISI); a 200 kHz FM radio channel (B ≪ Bc) sees flat fading.',
        },
      ],
      finalAnswer: 'τ = 150 ns, Δf_null = 6.67 MHz, max fade = −14.0 dB, coherence bandwidth Bc ≈ 2.67 MHz.',
    },
    {
      id: 'ex-ch4-5b',
      title: 'Doppler Shift & Coherence Time: 2.4 GHz vs. 28 GHz mmWave',
      problemStatement:
        'A vehicle travels at v = 108 km/h (30 m/s) directly toward a base station (θ = 0°). Compare maximum Doppler shift f_d and coherence time Tc at fc = 2.4 GHz vs. fc = 28 GHz.',
      given: ['v = 30 m/s', 'θ = 0°', 'c = 3.0 × 10⁸ m/s', 'fc = 2.4 GHz and 28 GHz'],
      steps: [
        {
          label: 'Evaluate 2.4 GHz link',
          mathLatex: 'f_{d,2.4} = \\frac{(30)(2.4\\times 10^9)}{3.0\\times 10^8} = 240\\text{ Hz}, \\qquad T_{c,2.4} \\approx \\frac{0.423}{240} = 1.76\\text{ ms}',
          explanation: 'Channel stays roughly constant over ~1.8 ms frames.',
        },
        {
          label: 'Evaluate 28 GHz mmWave link',
          mathLatex: 'f_{d,28} = \\frac{(30)(28\\times 10^9)}{3.0\\times 10^8} = 2800\\text{ Hz}\\;(2.8\\text{ kHz}), \\qquad T_{c,28} \\approx \\frac{0.423}{2800} = 151\\,\\mu\\text{s}',
          explanation: 'Raising carrier frequency 11.7× shrinks channel coherence time 11.7×, demanding rapid pilot updates.',
        },
      ],
      finalAnswer: '2.4 GHz: f_d = 240 Hz, Tc = 1.76 ms; 28 GHz: f_d = 2.80 kHz, Tc = 151 μs.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch4-5',
      myth: 'Raising transmitter power fixes Co-Channel Interference (CCI) and multipath Inter-Symbol Interference (ISI) just like it fixes thermal noise.',
      reality:
        'In CCI-limited networks, if every co-channel user raises power, C/I stays constant; in multipath ISI, delayed echoes scale proportionally with signal power, so the signal-to-echo ratio stays fixed regardless of Tx power.',
      engineeringConsequence:
        'Beat thermal noise with higher EIRP/LNA sensitivity; beat CCI with frequency reuse/beamforming; beat ISI with equalizers or OFDM.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch4-5',
      prompt:
        'A 5G outdoor link has RMS delay spread σ_τ = 250 ns. Compute coherence bandwidth Bc ≈ 1/(5 σ_τ) and state whether a 20 MHz channel experiences flat or frequency-selective fading.',
      hint: 'Compare B = 20 MHz against Bc.',
      solutionSummary: 'Bc = 1/(5 × 250 ns) = 800 kHz. Since 20 MHz ≫ 800 kHz, the channel is strongly frequency-selective.',
      difficulty: 'foundational',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch4-5a',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-5',
      type: 'conceptual',
      prompt:
        'Which physical impairment occurs because delayed multipath echoes from one transmitted symbol spill into neighboring symbols in time?',
      options: [
        'Johnson–Nyquist thermal noise',
        'Inter-Symbol Interference (ISI) caused by delay spread / frequency-selective dispersion',
        'Adjacent-Channel Interference from a neighboring carrier',
        'DC bias drift in the microphone',
      ],
      correctIndex: 1,
      explanation: 'When multipath delay spread σ_τ or filter ringing extends past symbol spacing Ts, consecutive symbols overlap in time (ISI).',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch4-5b',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-5',
      type: 'numerical',
      prompt:
        'A two-ray wireless channel has differential path delay τ = 50 ns. What is the frequency spacing Δf_null between adjacent destructive fading notches?',
      options: ['5 MHz', '10 MHz', '20 MHz', '50 MHz'],
      correctIndex: 2,
      explanation: 'Δf_null = 1 / τ = 1 / (50 × 10⁻⁹ s) = 20 MHz.',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'Noise (random thermal), Interference (CCI/ACI), Attenuation (mean loss), and Fading (multipath/shadowing swings) require distinct engineering countermeasures.',
    'Coherence bandwidth Bc ≈ 1/(5 σ_τ) governs flat vs. frequency-selective fading and ISI onset.',
    'Doppler shift f_d = (v fc/c) cos θ scales with carrier frequency, shrinking coherence time Tc at microwave/mmWave bands.',
  ],
  references: [
    { title: 'Wireless Communications: Principles and Practice (2nd Ed.)', authorOrSource: 'Theodore S. Rappaport' },
    { title: 'Fundamentals of Wireless Communication', authorOrSource: 'David Tse & Pramod Viswanath' },
  ],
};

export const topic4PropagationAndLinkBudgets: TopicModule = {
  id: 'ch4-topic-6',
  slug: 'radio-propagation-and-link-budgets',
  chapterId: 'dc-ch4',
  order: 6,
  title: 'Radio Propagation, Friis Equation & Link Budget Engineering',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 38,
  introduction:
    'A communication link budget is the RF engineer’s master balance sheet: it tracks every watt from transmitter output through cable losses, antenna directivity, spherical wave spreading, atmospheric fading, receiver noise figure, and demodulation gain down to the final Output SNR and Link Margin. Mastering free-space propagation, line-of-sight horizon geometry, Fresnel zone clearance, and decibel link arithmetic lets you size real terrestrial and satellite links reliably.',
  objectives: [
    {
      id: 'ch4-t6-obj1',
      code: 'LO-4.6a',
      statement:
        'Derive the Friis free-space transmission equation Pr = Pt Gt Gr (λ / 4πR)² and Free-Space Path Loss (FSPL) from spherical power density and antenna effective aperture.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch4-t6-obj2',
      code: 'LO-4.6b',
      statement:
        'Compute line-of-sight radio horizon distance (4/3 Earth curvature), first Fresnel zone radius r1, antenna polarization loss, and explain why obstructed links decay faster than R⁻².',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch4-t6-obj3',
      code: 'LO-4.6c',
      statement:
        'Design and compare end-to-end RF link budgets incorporating EIRP, FSPL, cascaded Noise Figure, thermal noise floor kTB, output SNR, Link Margin, and Fade Margin.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topic 4.2: Thermal Noise & Cascaded Noise Figure', 'Topic 4.5: Channel Impairments'],
  concepts: [
    {
      id: 'ch4-c6a',
      title: 'Antenna Gain, Effective Aperture, Polarization & Friis Transmission',
      summary:
        'An antenna focuses power into solid angles with gain G = η_A (4π A_e / λ²) relative to an isotropic sphere (dBi); multiplying Pt Gt gives EIRP, and the Friis formula Pr = Pt Gt Gr (λ / 4πR)² predicts received power in unobstructed far-field free space.',
      whyItExists:
        'Linking transmitter watts, antenna dish size, carrier wavelength λ = c/f, and distance R quantifies received signal level before building hardware.',
      howItWorks:
        'An isotropic source spreads Pt across sphere area 4π R², giving power density S = Pt Gt / (4π R²). A receiving antenna intercepts S over effective aperture A_er = Gr λ² / (4π), yielding Pr = S · A_er = Pt Gt Gr (λ / 4πR)². Polarization alignment matters too: linear mismatch angle ψ attenuates power by cos²ψ (and cross-polarized V↔H or RHCP↔LHCP loses >20 dB in practice).',
      keyTakeaways: [
        'EIRP (dBm or dBW) = P_t + G_t − L_tx represents effective radiated power along the main antenna beam.',
        'Friis holds strictly in unobstructed line-of-sight far field (R ≥ 2 D² / λ) with matched impedance and polarization.',
        'Doubling link distance R increases FSPL by +6.02 dB (1/4 received power); adding +6 dB to Pt or Gt/Gr doubles free-space range.',
      ],
    },
    {
      id: 'ch4-c6b',
      title: 'Free-Space Path Loss (FSPL), Frequency Trade-Off & Obstructed Channels',
      summary:
        'Separating antenna gains from Friis defines Free-Space Path Loss FSPL = (4π R / λ)² = (4π R f / c)², which grows +6 dB per frequency octave—yet obstructed urban links decay much faster (R⁻ⁿ, n ≈ 2.7–4.5) due to ground reflections, diffraction, and foliage.',
      whyItExists:
        'Choosing carrier frequency (e.g., 900 MHz vs. 2.4 GHz vs. 28 GHz) requires separating isotropic spreading loss from fixed-aperture dish gain.',
      howItWorks:
        'Between fixed-gain omnidirectional/dipole antennas (Gt, Gr fixed), FSPL jumps +8.5 dB from 900 MHz to 2.4 GHz because a higher-frequency half-wave dipole has smaller physical capture area (∝ λ²). Conversely, between fixed-size parabolic dishes (A_e fixed), each dish gain grows as f², so Pr = Pt A_et A_er / (λ² R²) actually INCREASES with frequency until atmospheric rain loss intervenes!',
      keyTakeaways: [
        'FSPL_dB = 32.44 + 20 log10(R_km) + 20 log10(f_MHz) = 92.45 + 20 log10(R_km) + 20 log10(f_GHz).',
        'Fixed-gain dipoles lose power at higher f; fixed-diameter dishes gain link margin at higher f (until rain attenuation/pointing limit them).',
        'In urban/indoor cluttered paths, empirical path loss follows n ≈ 3.0–4.5 instead of free-space n = 2.',
      ],
    },
    {
      id: 'ch4-c6c',
      title: 'LOS Radio Horizon, First Fresnel Zone & Link / Fade Margins',
      summary:
        'True terrestrial microwave links require optical + radio Line-of-Sight over the 4/3-refracted Earth curvature AND at least 60% clearance of the First Fresnel Zone ellipsoid, while maintaining Link Margin above receiver sensitivity to absorb rain and multipath fades.',
      whyItExists:
        'Even when a straight geometric line clears a hill or rooftop, radio waves bulge across a football-shaped Fresnel zone; blocking >40% of r1 triggers sharp knife-edge diffraction loss.',
      howItWorks:
        'Standard atmospheric refraction bends radio rays gently downward (effective Earth radius k R_E with k = 4/3), extending horizon distance to d_km ≈ 4.12(√h_t + √h_r). Along the path at distances d1, d2, the First Fresnel Zone radius is r1 = √(λ d1 d2 / (d1 + d2)). Subtracting receiver threshold sensitivity S_min from Received Signal Level (RSL) gives Gross Link Margin, which must exceed the required Fade Margin for 99.9%–99.999% availability.',
      keyTakeaways: [
        'Keep at least 0.6 r1 clearance above every terrain ridge, tree line, and rooftop to hold free-space loss.',
        'Link Margin (dB) = RSL (dBm) − Receiver Sensitivity (dBm) = SNR_actual (dB) − SNR_required (dB).',
        'Fade Margin reserves extra dB (typically 10–30 dB terrestrial, 3–10 dB rain satellite) above minimum threshold.',
      ],
    },
  ],
  theoryParagraphs: [
    'Every wireless link budget begins with the Friis Free-Space Transmission Equation: $P_r = P_t G_t G_r \\left(\\frac{\\lambda}{4\\pi R}\\right)^2$, where $P_t$ is transmitter power (W), $G_t$ and $G_r$ are linear transmit and receive antenna power gains (dimensionless ratios relative to an isotropic radiator, expressed in $\\text{dBi}$), $\\lambda = c/f$ is carrier wavelength (m), and $R$ is Tx–Rx separation (m). Rewriting in decibels isolates Free-Space Path Loss $\\text{FSPL}_{\\text{dB}} = 20\\log_{10}(4\\pi R f / c) = 92.45 + 20\\log_{10}(R_{\\text{km}}) + 20\\log_{10}(f_{\\text{GHz}})$, yielding the canonical decibel budget $\\text{RSL}_{\\text{dBm}} = P_{t,\\text{dBm}} + G_{t,\\text{dBi}} - L_{\\text{tx}} - \\text{FSPL}_{\\text{dB}} - L_{\\text{atm}} + G_{r,\\text{dBi}} - L_{\\text{rx}}$.',
    'Free-space equations assume unobstructed far-field propagation ($R \\ge 2D^2/\\lambda$), polarization match ($\\psi = 0^\\circ$), and zero reflections. On Earth, atmospheric refractive-index gradients curve rays slightly downward—modeled by an effective Earth radius $k R_E$ ($k = 4/3$) that sets the radio horizon $d_{\\max,\\text{km}} \\approx 4.12(\\sqrt{h_t} + \\sqrt{h_r})$. Moreover, unobstructed wave propagation demands clearing at least $60\\%$ of the First Fresnel Zone radius $r_1 = \\sqrt{\\lambda d_1 d_2 / (d_1 + d_2)}$; otherwise, knife-edge diffraction steals 6 dB or more even along a clear optical sightline, while urban clutter pushes path-loss exponents from $n = 2$ up toward $n = 3\\text{–}4$.',
    'Combining Received Signal Level with Chapter 4 noise theory closes the entire engineering loop. Comparing $\\text{RSL}_{\\text{dBm}}$ against receiver input noise floor $N_{\\text{rx,dBm}} = -174 + 10\\log_{10}(B) + \\text{NF}_{\\text{total,dB}}$ gives pre-detection $\\text{SNR}_{\\text{pre}}$, which combines with modulation Figure of Merit (e.g., WBFM gain or coherent DSB-SC/SSB) to predict final Output SNR. Subtracting the required sensitivity threshold yields Link Margin—which must comfortably exceed the environmental Fade Margin required for reliable link availability.',
  ],
  equations: [
    {
      id: 'eq-friis-transmission',
      name: 'Friis Free-Space Transmission & Free-Space Path Loss (FSPL)',
      latex: 'P_r = P_t G_t G_r \\left(\\frac{\\lambda}{4\\pi R}\\right)^2, \\qquad \\text{FSPL}_{\\text{dB}} = 20\\log_{10}\\!\\left(\\frac{4\\pi R f}{c}\\right) = 92.45 + 20\\log_{10}(R_{\\text{km}}) + 20\\log_{10}(f_{\\text{GHz}})',
      variables: [
        { symbol: 'P_t, P_r', meaning: 'Transmitted and received carrier power', unit: 'W' },
        { symbol: 'G_t, G_r', meaning: 'Tx and Rx linear antenna gains (10^{G_dBi/10})', unit: 'dimensionless' },
        { symbol: '\\lambda', meaning: 'Carrier wavelength c / f', unit: 'm' },
        { symbol: 'R', meaning: 'Link propagation distance', unit: 'm (or km in dB formula)' },
      ],
      assumptions: ['Unobstructed LOS far field (R ≥ 2D²/λ)', 'Impedance-matched and polarization-aligned antennas (ψ = 0°)'],
      physicalInterpretation:
        'Received power decays as 1/R² in free space and scales as λ² for fixed antenna gains (equivalently 32.44 + 20 log10 R_km + 20 log10 f_MHz).',
    },
    {
      id: 'eq-link-budget-margin',
      name: 'Complete Link Budget, EIRP, Output SNR & Link Margin',
      latex: '\\text{RSL}_{\\text{dBm}} = \\underbrace{P_{t,\\text{dBm}} + G_{t,\\text{dBi}} - L_{\\text{tx}}}_{\\text{EIRP}} - \\text{FSPL}_{\\text{dB}} - L_{\\text{misc}} + G_{r,\\text{dBi}} - L_{\\text{rx}}, \\qquad M_{\\text{link}} = \\text{RSL}_{\\text{dBm}} - S_{\\min,\\text{dBm}}',
      variables: [
        { symbol: '\\text{EIRP}', meaning: 'Effective Isotropic Radiated Power', unit: 'dBm or dBW' },
        { symbol: 'L_{\\text{tx}}, L_{\\text{rx}}, L_{\\text{misc}}', meaning: 'Feeder, atmospheric, and polarization mismatch losses', unit: 'dB' },
        { symbol: 'M_{\\text{link}}', meaning: 'Available Link Margin above receiver sensitivity S_min', unit: 'dB' },
      ],
      assumptions: ['All power quantities converted consistently to dBm (or dBW) and losses positive in dB'],
      physicalInterpretation:
        'M_link must exceed the allocated Fade Margin (for rain, multipath, or foliage swings) to guarantee target link uptime.',
    },
    {
      id: 'eq-los-fresnel',
      name: '4/3-Earth Radio Horizon & First Fresnel Zone Radius',
      latex: 'd_{\\max,\\text{km}} \\approx 4.12\\big(\\sqrt{h_{t,\\text{m}}} + \\sqrt{h_{r,\\text{m}}}\\big), \\qquad r_1 = \\sqrt{\\frac{\\lambda\\,d_1 d_2}{d_1 + d_2}}, \\qquad L_{\\text{pol}} = -10\\log_{10}(\\cos^2\\psi)',
      variables: [
        { symbol: 'h_t, h_r', meaning: 'Tx and Rx antenna heights above smooth terrain', unit: 'm' },
        { symbol: 'd_1, d_2', meaning: 'Distances from obstacle to Tx and Rx (R = d1 + d2)', unit: 'm' },
        { symbol: 'r_1', meaning: 'Radius of the 1st Fresnel zone ellipsoid', unit: 'm' },
        { symbol: '\\psi', meaning: 'Linear polarization misalignment angle', unit: 'rad or deg' },
      ],
      assumptions: ['Standard k = 4/3 Earth atmospheric refraction; obstacle clearance target ≥ 0.6 r1'],
      physicalInterpretation:
        'Sets physical tower height and beam-clearance requirements before free-space path loss assumptions apply.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving the Friis Transmission Equation from Spherical Spreading & Aperture',
      explanation:
        'Multiply isotropic power density Pt/(4πR²) by transmitter gain Gt and receiver effective capture area A_er = Gr λ²/(4π).',
      latex: 'S(R) = \\frac{P_t G_t}{4\\pi R^2}, \\quad A_{er} = \\frac{G_r \\lambda^2}{4\\pi} \\implies P_r = S(R) A_{er} = P_t G_t G_r \\left(\\frac{\\lambda}{4\\pi R}\\right)^2',
    },
    {
      stepNumber: 2,
      title: 'Deriving the Constant 92.45 in FSPL_dB (R in km, f in GHz)',
      explanation:
        'Write R = R_km × 10³ m, f = f_GHz × 10⁹ Hz, and c = 2.99792 × 10⁸ m/s inside 20 log10(4π R f / c).',
      latex: '20\\log_{10}\\!\\left(\\frac{4\\pi \\cdot 10^3 \\cdot 10^9}{2.99792\\times 10^8}\\right) + 20\\log_{10}(R_{\\text{km}} f_{\\text{GHz}}) = 92.45 + 20\\log_{10}(R_{\\text{km}}) + 20\\log_{10}(f_{\\text{GHz}})',
    },
    {
      stepNumber: 3,
      title: 'Why Fixed-Aperture Dishes Reverse Frequency Path Loss Scaling',
      explanation:
        'Substitute Gt = η (4π A_t)/λ² and Gr = η (4π A_r)/λ² into Friis’s equation to compare fixed-aperture dishes vs. fixed-gain dipoles.',
      latex: 'P_r = P_t \\left(\\frac{\\eta 4\\pi A_t}{\\lambda^2}\\right)\\left(\\frac{\\eta 4\\pi A_r}{\\lambda^2}\\right)\\left(\\frac{\\lambda}{4\\pi R}\\right)^2 = \\frac{P_t \\eta^2 A_t A_r}{\\lambda^2 R^2} \\propto f^2',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Test the noise/SNR end of this link budget below, and open the Interactive Lab’s Satellite Communication Experiment (`satellite-telemetry`), which evaluates exact Friis FSPL, EIRP, atmospheric loss, dish gain Gr, thermal noise floor k_B T B, C/N0, pre/post-detection SNR, and link margin in real time across S-Band and Ka-Band! Note: MogedLab does not yet provide an interactive terrestrial 4/3-Earth radio-horizon and Fresnel-zone profile plotter.',
  simulation: {
    id: 'sim-ch4-link-budget',
    title: 'Post-Path-Loss Receiver SNR & Demodulation Bench',
    description:
      'Vary channel SNR (representing link-budget margin above thermal floor) and pair with the Interactive Lab’s Satellite Link Budget Experiment.',
    presetMode: 'awgn-snr',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'fm',
      demodulationScheme: 'quadrature-fm',
      modulationIndex: 4.0,
      carrierFreqHz: 640,
      awgnEnabled: true,
      snrDb: 16,
    },
  },
  practicalApplications: [
    {
      system: 'LEO / GEO Satellite Downlinks (S-Band & Ka-Band)',
      role: 'Combines 180–210 dB FSPL with cryogenic LNAs (T_sys ≈ 55 K) and high-gain parabolic ground dishes to close positive link margins.',
    },
    {
      system: 'Point-to-Point Microwave Backhaul Towers',
      role: 'Sizes tower heights via 4/3-Earth horizon and 60% 1st-Fresnel clearance with 20–30 dB multipath/rain fade margins.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch4-6a',
      title: 'Complete 2.45 GHz Wireless Link Budget (FSPL, Pr, Thermal N, Cascaded NF, Output SNR & Link Margin)',
      problemStatement:
        'Design and verify a 10 km LOS link at fc = 2.45 GHz using Pt = 2 W (+33.01 dBm), Gt = 14 dBi, Gr = 18 dBi, combined Tx+Rx feeder loss = 3.0 dB, receiver bandwidth B = 200 kHz at T0 = 290 K, LNA (NF1 = 2.0 dB, G1 = 20 dB) followed by a mixer (NF2 = 12 dB), FM modulation (β = 4, W = 20 kHz), required SNR_min = 12 dB, and 15 dB fade margin. Compute FSPL, Pr, thermal noise floor N, cascaded NF, pre/post-detection SNR, sensitivity, and link margins.',
      given: [
        'fc = 2.45 GHz, R = 10 km, Pt = 2 W (+33.01 dBm)',
        'Gt = 14 dBi, Gr = 18 dBi, L_feed = 3.0 dB',
        'B = 200 kHz, T0 = 290 K, LNA (NF1 = 2 dB, G1 = 20 dB), Mixer (NF2 = 12 dB)',
        'Required SNR_min = 12 dB, Fade Margin = 15 dB, FM β = 4 (W = 20 kHz)',
      ],
      steps: [
        {
          label: '1. Free-Space Path Loss & Received Power Pr',
          mathLatex: '\\text{FSPL} = 92.45 + 20\\log_{10}(10) + 20\\log_{10}(2.45) = 120.23\\text{ dB}, \\quad P_r = 33.01 + 14 + 18 - 120.23 - 3.0 = -58.22\\text{ dBm}\\;(1.51\\text{ nW})',
          explanation: 'Governing equations: FSPL_dB and Friis link budget in dBm.',
        },
        {
          label: '2. Thermal Noise Power N = k_B T0 B & Cascaded Noise Figure (Friis)',
          mathLatex: 'N_{\\text{th}} = (1.3806\\times 10^{-23})(290)(2\\times 10^5) = 8.01\\times 10^{-16}\\text{ W}\\;(-120.96\\text{ dBm}), \\quad F_{\\text{tot}} = 1.585 + \\frac{15.85 - 1}{100} = 1.734\\;(\\text{NF} = 2.39\\text{ dB})',
          explanation: 'Input-referred receiver noise floor is N_rx = −120.96 + 2.39 = −118.57 dBm.',
        },
        {
          label: '3. Pre-Detection SNR, Output SNR (WBFM) & Link/Fade Margins',
          mathLatex: '\\text{SNR}_{\\text{pre}} = -58.22 - (-118.57) = 60.35\\text{ dB}, \\quad S_{\\min} = -118.57 + 12 = -106.57\\text{ dBm}, \\quad M_{\\text{link}} = -58.22 - (-106.57) = +48.35\\text{ dB}',
          explanation: 'Theoretical FM output SNR reaches 60.35 + 10 log10(200/20) + 10 log10(1.5·4²) = 84.15 dB (subject to audio amplifier ceiling); subtracting 15 dB fade margin leaves +33.35 dB net safety margin.',
        },
      ],
      finalAnswer:
        'FSPL = 120.23 dB; Pr = −58.22 dBm (1.51 nW); N_th = −120.96 dBm; Cascaded NF = 2.39 dB; SNR_pre = 60.35 dB; Gross Margin = +48.35 dB (+33.35 dB net after 15 dB fade margin).',
    },
    {
      id: 'ex-ch4-6b',
      title: 'Frequency Comparison (900 MHz vs. 2.4 GHz), Power/Gain Range Scaling & Fresnel Clearance',
      problemStatement:
        'Compare a 5 km link at 900 MHz vs. 2.4 GHz between identical-gain dipoles (Gt = Gr = 2.15 dBi). Then determine how much increasing Pt by +6 dB (4× power) or adding +3 dB antenna gain at both ends extends free-space range, and verify horizon + 60% 1st-Fresnel clearance at 2.4 GHz for ht = 25 m, hr = 16 m.',
      given: ['R = 5 km', 'f1 = 900 MHz, f2 = 2400 MHz', '+6 dB EIRP/gain boost', 'ht = 25 m, hr = 16 m'],
      steps: [
        {
          label: '1. Compare FSPL at 900 MHz vs. 2.4 GHz (Fixed Gain Antennas)',
          mathLatex: '\\Delta\\text{FSPL} = 20\\log_{10}\\!\\left(\\frac{2400}{900}\\right) = +8.52\\text{ dB} \\quad (\\text{FSPL}_{900} = 105.52\\text{ dB},\\; \\text{FSPL}_{2400} = 114.04\\text{ dB})',
          explanation: 'With fixed dipole gain, 2.4 GHz suffers 8.52 dB (7.1×) higher free-space path loss than 900 MHz because dipole aperture scales as λ².',
        },
        {
          label: '2. Range Impact of +6 dB Tx Power or Antenna Gain',
          mathLatex: '20\\log_{10}\\!\\left(\\frac{R_{\\text{new}}}{R}\\right) = +6.02\\text{ dB} \\implies \\frac{R_{\\text{new}}}{R} = 2.0\\;(10\\text{ km in free space vs. } 1.41\\times\\text{ in } n=4\\text{ urban clutter})',
          explanation: 'Every +6 dB boost doubles free-space distance, whereas cluttered urban terrain (R⁻⁴) yields only √2 = 1.41× range.',
        },
        {
          label: '3. Radio Horizon & Midpoint 1st Fresnel Zone Radius (2.4 GHz, λ = 0.125 m)',
          mathLatex: 'd_{\\max} = 4.12(\\sqrt{25}+\\sqrt{16}) = 37.1\\text{ km} > 5\\text{ km}, \\qquad r_1 = \\sqrt{\\frac{0.125(2500)(2500)}{5000}} = 12.5\\text{ m} \\implies 0.6 r_1 = 7.5\\text{ m}',
          explanation: 'Radio horizon easily clears 5 km, and terrain obstacles at mid-path must stay ≥ 7.5 m below the direct line of sight.',
        },
      ],
      finalAnswer:
        '2.4 GHz loses +8.52 dB vs. 900 MHz (fixed dipoles); +6 dB Pt/gain doubles free-space range to 10 km; horizon = 37.1 km and 60% Fresnel clearance = 7.5 m.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch4-6',
      myth: 'Higher radio frequencies always attenuate faster through empty vacuum because FSPL grows with f².',
      reality:
        'Vacuum itself absorbs zero RF energy! The f² factor in FSPL arises strictly because an isotropic reference receiving antenna has effective capture area A_e = λ²/(4π) that shrinks as 1/f². If you keep physical dish diameter fixed instead of isotropic gain, received power actually grows as f² in free space.',
      engineeringConsequence:
        'Deep-space and Ka-band satellite links move UP to higher frequencies specifically to pack colossal antenna gain into compact dishes.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch4-6',
      prompt:
        'A 28 GHz urban 5G link experiences an empirical path-loss exponent n = 3.5 instead of free-space n = 2. If a base station increases transmitter power by +7 dB, by what factor does coverage distance R increase (P_r ∝ R⁻³·⁵)?',
      hint: 'Solve 10 · n · log10(R_new / R) = +7 dB for n = 3.5.',
      solutionSummary: 'log10(R_new / R) = 7 / 35 = 0.20 ⇒ R_new / R = 10^0.20 = 1.585 (+58.5% distance, vs. 2.24× in free space).',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch4-6a',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-6',
      type: 'numerical',
      prompt:
        'By how many dB does Free-Space Path Loss increase when the link distance doubles from 10 km to 20 km at fixed carrier frequency?',
      options: ['+3.01 dB', '+6.02 dB', '+10.0 dB', '+20.0 dB'],
      correctIndex: 1,
      explanation: 'Since FSPL ∝ R², doubling distance adds 20 log10(2) = +6.02 dB of path loss.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch4-6b',
      chapterId: 'dc-ch4',
      topicId: 'ch4-topic-6',
      type: 'conceptual',
      prompt:
        'In a point-to-point LOS microwave link, why must engineers preserve at least 60% clearance of the First Fresnel Zone radius r1 even when an optical line of sight clears the hilltop?',
      options: [
        'Obstructions inside 0.6 r1 cause knife-edge diffraction loss despite a clear geometric line of sight',
        'Fresnel clearance eliminates thermal kTB noise inside the receiver LNA',
        'It doubles the transmitter carrier frequency automatically',
        'It converts AM signals into Wideband FM',
      ],
      correctIndex: 0,
      explanation: 'Radio wavefront energy spreads across the 1st Fresnel ellipsoid; encroaching within 60% of r1 introduces diffraction attenuation.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'Friis equation Pr = Pt Gt Gr (λ / 4πR)² yields FSPL_dB = 92.45 + 20 log10(R_km) + 20 log10(f_GHz) in unobstructed free space.',
    'Fixed-gain dipoles suffer +6 dB loss per frequency octave, whereas fixed-area parabolic dishes gain +6 dB per octave.',
    'Practical link budgets combine EIRP, FSPL, cascaded NF, kTB noise floor, and link/fade margins alongside 4/3-Earth horizon and 60% Fresnel clearance.',
  ],
  references: [
    { title: 'Wireless Communications: Principles and Practice (2nd Ed.)', authorOrSource: 'Theodore S. Rappaport' },
    { title: 'Satellite Communications / RF Link Engineering', authorOrSource: 'Timothy Pratt & Jeremy Allnutt' },
  ],
};
