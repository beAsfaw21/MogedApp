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

export const topic4PropagationAndLinkBudgets: TopicModule = {
  id: 'ch4-topic-6',
  slug: 'radio-propagation-and-link-budgets',
  chapterId: 'dc-ch4',
  order: 5,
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
  prerequisites: ['Topic 4.2: Thermal Noise & Cascaded Noise Figure'],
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
    'Use the interactive Radio Link Engineering Simulator below to convert Tx power units, compare Free-Space (Friis), Log-Distance, Two-Ray Ground, Rayleigh, and Rician fading models (average vs. instantaneous RSL), click the P_r vs. distance plot, inspect 4/3-Earth horizon and 60% First Fresnel Zone clearance, and solve engineering design challenges.',
  simulation: {
    id: 'sim-ch4-link-budget',
    title: 'Radio Propagation, Friis Equation & Link Budget Engineering Simulator',
    description:
      'End-to-end RF link budget designer with power unit conversion, 5 propagation models, 4/3-Earth radio horizon, First Fresnel Zone obstacle clearance, and interactive design challenges.',
    presetMode: 'radio-link-budget-lab',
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
