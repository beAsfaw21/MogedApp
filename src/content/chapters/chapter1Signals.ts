import type { ChapterModule } from '../../types/curriculum';
import {
  topic1CommunicationFundamentals,
  topic1LtiSystemsAndFilters,
} from './chapter1FundamentalsAndLti';

export const chapter1Signals: ChapterModule = {
  id: 'dc-ch1',
  subjectId: 'digital-communications',
  number: 1,
  slug: 'signals-and-signal-analysis',
  title: 'Communication Fundamentals, Signals, Fourier Analysis & LTI Systems',
  subtitle:
    'System block diagrams, signal classifications, Fourier series & transforms, ESD/PSD, LTI filtering, Hilbert transforms, and I/Q representation',
  status: 'published',
  version: '2.0.0',
  milestone: 'Milestone 1–2 Foundation',
  difficulty: 'foundational',
  description:
    'Establish the complete communication engineering foundation: end-to-end transceiver block diagrams, signal classifications and elementary waveforms, trigonometric and exponential Fourier series, Fourier transforms, spectral density and bandwidth, LTI convolution and filtering, and analytic I/Q signal representation.',
  prerequisites: [
    'Calculus (integration and derivatives)',
    'Complex numbers and Euler’s identity',
    'Basic circuit signals',
  ],
  objectives: [
    {
      id: 'ch1-obj-0',
      code: 'LO-1.0',
      statement:
        'Describe the end-to-end communication system block diagram, transmission media, baseband vs. passband links, and SNR/bandwidth trade-offs.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch1-obj-1',
      code: 'LO-1.1',
      statement:
        'Classify continuous/discrete, deterministic/random, periodic/aperiodic, and energy/power signals, and compute transformations, even/odd parts, and RMS values.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch1-obj-2',
      code: 'LO-1.2',
      statement:
        'Decompose periodic signals into trigonometric and exponential Fourier series, compute magnitude/phase spectra, apply Parseval’s identity, and explain Gibbs phenomenon.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-obj-3',
      code: 'LO-1.3',
      statement:
        'Apply Fourier transform pairs, properties, ESD/PSD, and formal bandwidth definitions to relate time-domain duration to spectral occupancy.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch1-obj-lti',
      code: 'LO-1.4',
      statement:
        'Analyze LTI systems via impulse response convolution y(t) = x(t)*h(t), frequency response H(f), distortionless criteria, and practical communication filters.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-obj-4',
      code: 'LO-1.5',
      statement:
        'Derive the Hilbert transform, quadrature components, analytic signal, and complex envelope filtering to unify bandpass I/Q analysis.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'Communication System Fundamentals',
    'Signals, Classifications, Elementary Waveforms & RMS',
    'Fourier Series, Spectra, Parseval & Gibbs Phenomenon',
    'Fourier Transforms, Properties, ESD/PSD & Bandwidth',
    'LTI Systems, Convolution & Communication Filters',
    'Hilbert Transforms, Analytic Signals & I/Q Representation',
  ],
  topics: [
    topic1CommunicationFundamentals,
    {
      id: 'ch1-topic-1',
      slug: 'waveforms-and-signal-classes',
      chapterId: 'dc-ch1',
      order: 2,
      title: 'Signals, Classifications, Elementary Waveforms & RMS',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 28,
      introduction:
        'Every communication link begins with a physical signal—voltage, current, or electromagnetic field intensity—varying over time. Classifying signals cleanly (continuous vs. discrete, deterministic vs. random, periodic vs. aperiodic, energy vs. power) and mastering elementary test functions, time operations, symmetry decomposition, and RMS power establishes the rigorous vocabulary used throughout modulation and noise analysis.',
      objectives: [
        {
          id: 'ch1-t1-obj1',
          code: 'LO-1.1a',
          statement:
            'Classify continuous vs. discrete, deterministic vs. random, periodic vs. aperiodic, and finite-energy vs. finite-power signals.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch1-t1-obj2',
          code: 'LO-1.1b',
          statement:
            'Apply shifting, scaling, reversal, even/odd decomposition, and elementary singularity signals δ(t), u(t), r(t), rect(t/τ), and sinc(x).',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t1-obj3',
          code: 'LO-1.1c',
          statement:
            'Derive RMS values and average power across sinusoidal, multi-tone, and pulsed waveforms, and interpret the Inverse Fourier Transform reconstruction integral.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Trigonometric identities', 'Complex exponentials and Euler’s identity', 'Integral calculus'],
      concepts: [
        {
          id: 'ch1-c1',
          title: 'Continuous-Time, Discrete-Time & Spectral Reconstruction',
          summary:
            'Continuous-time signals exist for every real t ∈ ℝ, discrete-time sequences exist at integer indices x[n] = x(nTs), and any well-behaved waveform x(t) reconstructs from its spectrum X(f) via the Inverse Fourier Transform.',
          whyItExists:
            'Physical antennas radiate continuous electromagnetic waves, while modern DSP transceivers process sampled sequences and synthesize spectra in frequency.',
          howItWorks:
            'Sampling maps x(t) to x[n] = x(n/fs). In frequency, each complex weight X(f) scales a rotating phasor e^{j2πft}; integrating across (−∞, +∞) cancels imaginary parts for real signals and reconstructs x(t).',
          keyTakeaways: [
            'Sinusoids A cos(2πf0 t + φ) and complex exponentials e^{j2πft} are eigenfunctions of LTI channels.',
            'The Inverse Fourier Transform reconstructs x(t) by summing spectral components X(f) across all positive and negative frequencies.',
            'Duty cycle d = τ/T governs DC offset, RMS power, and harmonic spacing of periodic pulse trains.',
          ],
        },
        {
          id: 'ch1-c1b',
          title: 'Deterministic vs. Random, Periodic vs. Aperiodic & Energy vs. Power Signals',
          summary:
            'Deterministic signals are known for all t via closed-form rules; random signals (speech, channel noise) require statistical averages. Periodic signals satisfy x(t + T0) = x(t), while energy signals carry finite total energy (E < ∞, P = 0) and power signals carry finite nonzero average power (0 < P < ∞, E = ∞).',
          whyItExists:
            'Energy signals (single radar pulses, isolated packets) use Fourier transforms and ESD |X(f)|², whereas eternal power signals (carriers, periodic waves, stationary noise) use Fourier series or PSD.',
          howItWorks:
            'Total normalized energy (into 1 Ω) integrates |x(t)|² over all time: E_x = ∫_{-∞}^{∞} |x(t)|² dt. Average normalized power takes the infinite time average P_x = lim_{T→∞} (1/T) ∫_{-T/2}^{T/2} |x(t)|² dt. Root-Mean-Square voltage is x_rms = √P_x.',
          keyTakeaways: [
            'A signal cannot have both finite nonzero energy AND finite nonzero average power.',
            'All finite-duration bounded pulses are energy signals; all nonzero periodic signals and eternal sinusoids are power signals.',
            'For a periodic signal with fundamental period T0 = 1/f0, average power over all time equals average power over a single period.',
          ],
        },
        {
          id: 'ch1-c1c',
          title: 'Elementary Signals, Transformations & Even/Odd Symmetry',
          summary:
            'Communication analysis relies on canonical building blocks—unit impulse δ(t), unit step u(t), ramp r(t), rectangular pulse rect(t/τ), and sinc(x)—combined with time shifting x(t − t0), scaling x(at), reversal x(−t), and even/odd splitting.',
          whyItExists:
            'Impulse sifting isolates instantaneous values, step/rect functions gate bursts and filters, and even/odd symmetry halves integration effort in Fourier analysis.',
          howItWorks:
            'When chaining transformations y(t) = x(at − b) = x(a(t − b/a)), always shift first by b (delay if b > 0) and then time-scale by a (compress if |a| > 1, reverse if a < 0), or factor a out first. Every signal splits uniquely into x(t) = x_e(t) + x_o(t).',
          keyTakeaways: [
            'Dirac sifting property: ∫ x(t) δ(t − t0) dt = x(t0) for continuous x(t) at t0.',
            'Even signal x_e(−t) = x_e(t); odd signal x_o(−t) = −x_o(t); their cross-integral over symmetric limits vanishes, so E_x = E_{x_e} + E_{x_o}.',
            'Orthogonal sinusoids at distinct frequencies sum their powers directly: P_total = Σ P_k.',
          ],
        },
      ],
      theoryParagraphs: [
        'A continuous-time signal $x(t)$ assigns a real or complex value to every instant $t \\in \\mathbb{R}$, whereas a discrete-time signal $x[n] = x(nT_s)$ is defined only at integer multiples of sampling period $T_s = 1/f_s$. Deterministic signals (test tones, unmodulated carriers) are completely predictable from mathematical expressions, whereas real information waveforms and thermal channel noise are random processes described statistically by means, variances, and spectral densities. A signal is periodic with fundamental period $T_0 > 0$ if $x(t + T_0) = x(t)$ for all $t$ (and $f_0 = 1/T_0$); otherwise it is aperiodic. Note that a sum of two periodic signals is periodic only when the ratio of their periods $T_1 / T_2$ is rational.',
        'To quantify signal size across a $1\\,\\Omega$ reference load, engineers compute normalized Energy $E_x = \\int_{-\\infty}^{\\infty} |x(t)|^2\\,dt$ (in J or $\\text{V}^2\\cdot\\text{s}$) and normalized Average Power $P_x = \\lim_{T\\to\\infty} \\frac{1}{T}\\int_{-T/2}^{T/2} |x(t)|^2\\,dt$ (in W or $\\text{V}^2$), with Root-Mean-Square value $x_{\\text{rms}} = \\sqrt{P_x}$ (in V). Time-limited pulses and decaying exponentials have $0 < E_x < \\infty$ and $P_x = 0$ (energy signals); eternal sinusoids, periodic trains, and stationary random noise have $0 < P_x < \\infty$ and $E_x = \\infty$ (power signals). Signal manipulations transform waveforms systematically: $x(t - t_0)$ delays by $t_0 > 0$; $x(at)$ compresses time by $|a| > 1$ (stretching bandwidth); $x(-t)$ flips time; and $x_e(t) = \\frac{1}{2}[x(t) + x(-t)]$, $x_o(t) = \\frac{1}{2}[x(t) - x(-t)]$ decompose any signal into orthogonal even and odd components.',
        'Canonical singularity and pulse functions anchor linear analysis: the unit step $u(t)$ ($1$ for $t>0$, $0$ for $t<0$), unit ramp $r(t) = t\\,u(t)$, rectangular gate $\\text{rect}(t/\\tau)$ (width $\\tau$ centered at $0$), normalized $\\text{sinc}(u) = \\sin(\\pi u)/(\\pi u)$, and the Dirac delta $\\delta(t) = du/dt$ defined by $\\int_{-\\infty}^{\\infty} x(t)\\delta(t - t_0)\\,dt = x(t_0)$. Finally, any signal $x(t)$ connects directly to its frequency spectrum $X(f)$ via the Inverse Fourier Transform synthesis integral $x(t) = \\int_{-\\infty}^{\\infty} X(f)e^{j2\\pi ft}\\,df$.',
      ],
      equations: [
        {
          id: 'eq-sinusoid',
          name: 'General Sinusoidal Signal & Complex Exponential',
          latex: 'x(t) = A \\cos(2\\pi f_0 t + \\phi) + V_{\\text{dc}} = \\text{Re}\\big\\{A e^{j\\phi} e^{j 2\\pi f_0 t}\\big\\} + V_{\\text{dc}}',
          variables: [
            { symbol: 'A', meaning: 'Peak AC amplitude', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental frequency', unit: 'Hz' },
            { symbol: '\\phi', meaning: 'Initial phase offset', unit: 'rad' },
            { symbol: 'V_{\\text{dc}}', meaning: 'DC offset voltage', unit: 'V' },
          ],
          assumptions: ['Constant amplitude, frequency, and phase over observation interval'],
          physicalInterpretation: 'Represents pure single-tone energy concentrated at frequency ±f0 plus optional DC at 0 Hz.',
        },
        {
          id: 'eq-energy-power-rms',
          name: 'Signal Energy, Average Power & RMS Value',
          latex: 'E_x = \\int_{-\\infty}^{\\infty} |x(t)|^2\\,dt, \\qquad P_x = \\lim_{T\\to\\infty}\\frac{1}{T}\\int_{-T/2}^{T/2} |x(t)|^2\\,dt, \\qquad x_{\\text{rms}} = \\sqrt{P_x}',
          variables: [
            { symbol: 'E_x', meaning: 'Normalized signal energy (into 1 Ω)', unit: 'J (V²·s)' },
            { symbol: 'P_x', meaning: 'Normalized average power (into 1 Ω)', unit: 'W (V²)' },
            { symbol: 'x_{\\text{rms}}', meaning: 'Root-mean-square voltage yielding identical heating power as DC', unit: 'V' },
          ],
          assumptions: ['Normalized 1 Ω load resistance R = 1 Ω; divide by actual R for load power in Watts'],
          physicalInterpretation: 'Classifies finite-energy transients vs. persistent finite-power waves and defines effective RMS voltage.',
        },
        {
          id: 'eq-even-odd-singularity',
          name: 'Even/Odd Decomposition & Dirac Delta Sifting',
          latex: 'x_e(t) = \\frac{x(t) + x(-t)}{2}, \\quad x_o(t) = \\frac{x(t) - x(-t)}{2}; \\qquad \\int_{-\\infty}^{\\infty} g(t)\\,\\delta(t - t_0)\\,dt = g(t_0)',
          variables: [
            { symbol: 'x_e(t), x_o(t)', meaning: 'Even and odd symmetry parts of x(t)', unit: 'V' },
            { symbol: '\\delta(t - t_0)', meaning: 'Dirac unit impulse centered at t0', unit: '1/s' },
          ],
          assumptions: ['g(t) is continuous at t = t0 for sifting integral'],
          physicalInterpretation: 'Separates real signals into orthogonal symmetry parts and extracts exact instantaneous samples via δ(t).',
        },
        {
          id: 'eq-inverse-ft-time',
          name: 'Time-Domain Signal Reconstruction (Inverse Fourier Transform)',
          latex: 'x(t) = \\int_{-\\infty}^{\\infty} X(f) e^{j 2\\pi f t} \\, df',
          variables: [
            { symbol: 'x(t)', meaning: 'Reconstructed continuous time-domain signal', unit: 'V' },
            { symbol: 'X(f)', meaning: 'Complex frequency spectrum (magnitude and phase weight)', unit: 'V/Hz' },
            { symbol: 'f', meaning: 'Frequency variable', unit: 'Hz' },
            { symbol: 'e^{j 2\\pi f t}', meaning: 'Unit-amplitude complex sinusoidal basis at frequency f' },
          ],
          assumptions: ['X(f) is integrable or includes generalized Dirac impulses for periodic tones'],
          physicalInterpretation:
            'Reconstructs any time-domain waveform x(t) by summing all frequency components X(f) across (−∞, +∞) weighted by rotating complex exponentials.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Reconstructing a Pure Cosine Tone from Symmetric Frequency Impulses',
          explanation:
            'Suppose a spectrum has two equal impulses at ±f0: X(f) = (A/2)[δ(f − f0) + δ(f + f0)]. Substitute X(f) into the Inverse Fourier Transform integral.',
          latex: 'x(t) = \\int_{-\\infty}^{\\infty} \\frac{A}{2}\\big[\\delta(f - f_0) + \\delta(f + f_0)\\big] e^{j2\\pi f t}\\, df = \\frac{A}{2}\\big(e^{j2\\pi f_0 t} + e^{-j2\\pi f_0 t}\\big)',
        },
        {
          stepNumber: 2,
          title: 'Applying Euler’s Formula to Recover the Real Time Waveform',
          explanation:
            'Combine the positive- and negative-frequency rotating phasors using cos(θ) = (e^{jθ} + e^{-jθ})/2.',
          latex: 'x(t) = A \\cos(2\\pi f_0 t)',
        },
        {
          stepNumber: 3,
          title: 'Deriving Average Power & RMS Value of a Sinusoid and Orthogonal Multi-Tone Signal',
          explanation:
            'Evaluate the one-period average of x(t) = V_dc + A cos(2πf0 t + φ) using cos²(θ) = ½[1 + cos(2θ)]. Over a full period T0, both cos(θ) and cos(2θ) integrate to zero.',
          latex: 'P_x = \\frac{1}{T_0}\\int_0^{T_0} \\big[V_{\\text{dc}}^2 + 2 V_{\\text{dc}}A\\cos(\\theta) + \\frac{A^2}{2}(1 + \\cos 2\\theta)\\big]dt = V_{\\text{dc}}^2 + \\frac{A^2}{2} \\implies x_{\\text{rms}} = \\sqrt{V_{\\text{dc}}^2 + \\frac{A^2}{2}}',
        },
      ],
      visualExplanationNote:
        'Toggle between Sine, Square, Triangle, and Pulse waveforms below to watch how duty cycle, RMS power, and sharp edges add higher-frequency components X(f) in the FFT spectrum that recombine to form x(t).',
      simulation: {
        id: 'sim-ch1-waveforms',
        title: 'Waveform, Harmonics & Power Explorer',
        description: 'Inspect time-domain amplitude, waveform shapes, average Tx power, and exact FFT harmonic spectrum.',
        presetMode: 'waveform-explorer',
        defaultParams: {
          waveform: 'pulse',
          frequencyHz: 40,
          amplitude: 1.2,
          harmonicsCount: 9,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'Digital Clock Distribution & Pulse-Width Telemetry',
          role: 'Rectangular pulse trains synchronize transceivers; adjusting duty cycle d = τ/T directly tunes DC average and RMS power.',
        },
        {
          system: 'RF Local Oscillators & Multi-Tone Test Signals',
          role: 'High-purity sinusoidal oscillators mix baseband messages up to microwave bands, while multi-tone RMS sums characterize PA linearity.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-1',
          title: 'Reconstructing a Cosine Signal from Its Spectrum X(f)',
          problemStatement:
            'A frequency spectrum contains two symmetric impulses at ±500 Hz with weight 3 V each: X(f) = 3δ(f − 500) + 3δ(f + 500). Find the time-domain signal x(t).',
          given: ['X(f) = 3δ(f − 500) + 3δ(f + 500)', 'f0 = 500 Hz'],
          steps: [
            {
              label: 'Substitute X(f) into the Inverse Fourier Transform',
              mathLatex: 'x(t) = \\int_{-\\infty}^{\\infty} \\big[3\\delta(f - 500) + 3\\delta(f + 500)\\big] e^{j2\\pi f t}\\, df',
              explanation: 'Use the sifting property of the Dirac delta function at f = +500 Hz and f = −500 Hz.',
            },
            {
              label: 'Evaluate and apply Euler’s identity',
              mathLatex: 'x(t) = 3 e^{j2\\pi (500) t} + 3 e^{-j2\\pi (500) t} = 6\\cos(2\\pi \\cdot 500\\, t)\\text{ V}',
              explanation: 'Symmetric positive and negative frequency phasors cancel imaginary parts and add in phase.',
            },
          ],
          finalAnswer: 'x(t) = 6 cos(2π · 500 t) V (peak amplitude 6 V at 500 Hz).',
        },
        {
          id: 'ex-ch1-1b',
          title: 'Energy vs. Power Classification & Multi-Tone RMS Calculation',
          problemStatement:
            'Evaluate (a) whether x1(t) = 4 e^{−2t} u(t) V is an energy or power signal and compute its normalized energy into 1 Ω; (b) the RMS voltage and power into a 50 Ω antenna load for x2(t) = 2 + 6 cos(2π·100 t) + 4 sin(2π·300 t) V.',
          given: ['x1(t) = 4 e^{−2t} u(t) V', 'x2(t) = 2 + 6 cos(200πt) + 4 sin(600πt) V', 'R = 50 Ω'],
          steps: [
            {
              label: 'Integrate |x1(t)|² over [0, ∞) to test finite energy',
              mathLatex: 'E_{x1} = \\int_0^\\infty 16 e^{-4t}\\,dt = \\left[-4 e^{-4t}\\right]_0^\\infty = 4\\text{ J (1}\\,\\Omega\\text{)}, \\quad P_{x1} = \\lim_{T\\to\\infty}\\frac{4}{T} = 0',
              explanation: 'Because 0 < E < ∞, x1(t) is an energy signal with zero long-term average power.',
            },
            {
              label: 'Sum orthogonal DC and harmonic powers of x2(t)',
              mathLatex: 'P_{x2,1\\Omega} = V_{\\text{dc}}^2 + \\frac{A_1^2}{2} + \\frac{A_2^2}{2} = 2^2 + \\frac{6^2}{2} + \\frac{4^2}{2} = 4 + 18 + 8 = 30\\text{ V}^2',
              explanation: 'DC, 100 Hz, and 300 Hz components are orthogonal over common period T0 = 10 ms.',
            },
            {
              label: 'Compute RMS voltage and 50 Ω load power',
              mathLatex: 'x_{2,\\text{rms}} = \\sqrt{30} = 5.477\\text{ V}, \\qquad P_{50\\Omega} = \\frac{P_{x2,1\\Omega}}{50\\,\\Omega} = \\frac{30}{50} = 0.600\\text{ W } (+27.8\\text{ dBm})',
              explanation: 'Dividing mean-square voltage by 50 Ω gives true physical power delivered to the RF load.',
            },
          ],
          finalAnswer: 'x1(t) is an energy signal (E = 4 J, P = 0); x2(t) is a power signal with V_rms = 5.48 V and P_50Ω = 0.60 W.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-1',
          myth: 'Negative frequencies in X(f) represent unphysical negative cycles per second.',
          reality:
            'Negative frequencies appear because real cosines require conjugate pairs e^{+j2πft} and e^{-j2πft} spinning in opposite directions so imaginary components cancel identically.',
          engineeringConsequence:
            'Omitting negative frequencies in the Inverse Fourier Transform produces a complex signal instead of the true real voltage x(t).',
        },
        {
          id: 'misc-ch1-1b',
          myth: 'To sketch y(t) = x(2t − 6), you shift x(t) right by 6 seconds first and then compress by 2 around t = 6.',
          reality:
            'Factoring out the scaling yields x(2(t − 3)), meaning the correct shift in the compressed coordinate is only 3 seconds—equivalently: shift right by 6 first, then compress toward the origin t = 0 so t = 6 moves to t = 3.',
          engineeringConsequence:
            'Misordering shift and scale misaligns radar echo timing and filter impulse delays.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-1',
          prompt:
            'Use x(t) = ∫ X(f) e^{j2πft} df to find x(t) when X(f) = j2[δ(f + 100) − δ(f − 100)].',
          hint: 'Evaluate at f = −100 and f = +100 and apply sin(θ) = (e^{jθ} − e^{−jθ})/(2j).',
          solutionSummary: 'x(t) = 4 sin(2π · 100 t) V.',
          difficulty: 'foundational',
        },
        {
          id: 'exe-ch1-1b',
          prompt:
            'Decompose x(t) = e^{−t} u(t) into its even part x_e(t) and odd part x_o(t), and compute the RMS value of a unipolar pulse train of peak 5 V and duty cycle d = 25%.',
          hint: 'Apply x_e(t) = [x(t) + x(−t)]/2 and P = A² d for a unipolar pulse train.',
          solutionSummary:
            'x_e(t) = ½ e^{−|t|}; x_o(t) = ½ sgn(t) e^{−|t|}. Pulse train: P = 25 × 0.25 = 6.25 V² ⇒ V_rms = 2.50 V.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-1',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-1',
          type: 'conceptual',
          prompt:
            'In the time-domain synthesis equation x(t) = ∫_{-∞}^{∞} X(f) e^{j2πft} df, what does X(f) represent?',
          options: [
            'The instantaneous time-domain derivative dx/dt',
            'The complex spectral weight (amplitude and phase) at frequency f',
            'The sampling interval Ts of an analog-to-digital converter',
            'Only the positive-frequency envelope of x(t)',
          ],
          correctIndex: 1,
          explanation:
            'X(f) specifies the magnitude and phase weight assigned to each frequency component f before integrating across (−∞, +∞) to reconstruct x(t).',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch1-1b',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-1',
          type: 'numerical',
          prompt:
            'What is the RMS voltage of the composite signal x(t) = 3 + 4√2 cos(2π · 50 t) V?',
          options: ['3.0 V', '5.0 V', '7.0 V', '8.66 V'],
          correctIndex: 1,
          explanation:
            'Mean-square power P = V_dc² + A²/2 = 3² + (4√2)²/2 = 9 + 16 = 25 V², so x_rms = √25 = 5.0 V.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Signals divide cleanly into continuous vs. discrete, deterministic vs. random, periodic vs. aperiodic, and energy (E < ∞, P = 0) vs. power (0 < P < ∞, E = ∞).',
        'Elementary functions δ(t), u(t), r(t), rect(t/τ), and sinc(x) plus shifting/scaling/even-odd rules simplify communication waveform analysis.',
        'RMS voltage √P_x equals √(V_dc² + Σ A_k²/2) for orthogonal tones; the Inverse Fourier Transform rebuilds x(t) from X(f).',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch1-topic-2',
      slug: 'fourier-series-and-gibbs',
      chapterId: 'dc-ch1',
      order: 3,
      title: 'Fourier Series, Spectra, Parseval & Gibbs Phenomenon',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 30,
      introduction:
        'Any finite-power periodic signal can be synthesized as a discrete sum of harmonically related sinusoids or complex exponentials at integer multiples n·f0. Mastering both Trigonometric and Exponential Fourier Series—along with symmetry shortcuts, two-sided magnitude/phase line spectra, Parseval’s power theorem, and Gibbs overshoot—explains how finite channel bandwidth distorts periodic waveforms.',
      objectives: [
        {
          id: 'ch1-t2-obj1',
          code: 'LO-1.2a',
          statement:
            'Compute trigonometric (a0, an, bn) and exponential (cn) Fourier coefficients for periodic signals using waveform symmetry rules.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t2-obj2',
          code: 'LO-1.2b',
          statement:
            'Plot two-sided magnitude |cn| and phase ∠cn line spectra, verify Parseval’s power identity, and explain Gibbs ~8.95% overshoot.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Orthogonality of sinusoids', 'Topic 1.2 Signal Classifications & RMS'],
      concepts: [
        {
          id: 'ch1-c2',
          title: 'Harmonic Decomposition, Parseval’s Power & Gibbs Overshoot',
          summary:
            'Odd-symmetric square waves contain only odd harmonics decaying as 1/n, whereas continuous triangle waves decay much faster as 1/n². Truncating the series at N harmonics causes Gibbs overshoot converging to ~8.95% of any step discontinuity.',
          whyItExists:
            'Channel bandwidth limits how many harmonics survive transmission; knowing harmonic roll-off predicts edge rounding, ringing, and transmitted power capture.',
          howItWorks:
            'Truncating the Fourier sum at harmonic N acts like convolving the ideal waveform with a Dirichlet kernel (sinc-like pulse), creating oscillatory ringing near sharp jumps while preserving total squared power across surviving harmonics.',
          keyTakeaways: [
            'Faster waveform continuity produces faster harmonic roll-off (1/n² for triangle vs. 1/n for square).',
            'Gibbs overshoot approaches ~8.95% of the step jump regardless of how large N becomes.',
            'Parseval’s theorem guarantees total average power equals Σ |c_n|² = a_0² + ½ Σ (a_n² + b_n²).',
          ],
        },
        {
          id: 'ch1-c2b',
          title: 'Trigonometric vs. Exponential Fourier Series & Symmetry Rules',
          summary:
            'The trigonometric series expresses real periodic x(t) via DC average a0 plus cosine/sine coefficients an and bn; Euler’s identity maps these directly to complex two-sided coefficients cn = (an − j bn)/2 at frequencies ±n f0.',
          whyItExists:
            'Circuit designers often prefer cosine/sine or compact amplitude-phase Cn cos(2πnf0 t + θn), whereas RF modulation and spectral analyzers work natively with two-sided complex phasors cn.',
          howItWorks:
            'For real x(t), coefficients exhibit Hermitian symmetry c_{−n} = c_n*, so magnitude |c_n| is even and phase ∠c_n is odd. Even functions (x(−t) = x(t)) have bn = 0 and purely real cn; odd functions (x(−t) = −x(t)) have a0 = an = 0 and purely imaginary cn; half-wave symmetric signals (x(t − T0/2) = −x(t)) eliminate all even harmonics.',
          keyTakeaways: [
            'Exact conversion: c0 = a0, c_n = (a_n − j b_n)/2 for n ≥ 1, c_{−n} = (a_n + j b_n)/2, |c_n| = ½√(a_n² + b_n²).',
            'Compact polar amplitude Cn = 2|cn| combines positive and negative frequency pairs into physical single-sided cosine amplitudes.',
            'Dirichlet convergence conditions (finite extrema, finite discontinuities, absolutely integrable over T0) guarantee series convergence everywhere except jump midpoints.',
          ],
        },
      ],
      theoryParagraphs: [
        'Fourier’s theorem states that any periodic signal $x(t)$ with period $T_0 = 1/f_0$ satisfying the Dirichlet conditions (absolutely integrable over a period with finite maxima, minima, and discontinuities) expands identically into a Trigonometric Fourier Series $x(t) = a_0 + \\sum_{n=1}^{\\infty} [a_n\\cos(2\\pi n f_0 t) + b_n\\sin(2\\pi n f_0 t)]$, or equivalently via Euler’s identity into the Exponential Fourier Series $x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{j2\\pi n f_0 t}$. Here $c_0 = a_0$ is the DC mean, while for $n \\ge 1$, $c_n = \\frac{1}{2}(a_n - j b_n)$ splits each real harmonic into conjugate counter-rotating phasors at $+n f_0$ and $-n f_0$.',
        'Exploiting symmetry eliminates unnecessary integrals: even waveforms yield $b_n = 0$ (cosine-only, real $c_n$); odd waveforms yield $a_0 = a_n = 0$ (sine-only, imaginary $c_n$); and half-wave odd symmetry $x(t \\pm T_0/2) = -x(t)$ zeroes out all even harmonics ($n = 2, 4, 6, \\dots$). Plotting $|c_n|$ versus $n f_0$ forms the two-sided magnitude spectrum (even symmetry for real signals), and plotting $\\angle c_n$ forms the two-sided phase spectrum (odd symmetry).',
        'When a square wave with jump discontinuity $\\Delta V$ is reconstructed from a finite partial sum up to harmonic $N$, oscillatory ripples appear adjacent to each vertical edge. As $N$ grows, the width of the ripples narrows toward the jump, yet the peak overshoot stubbornly converges to $\\approx 0.0895\\,\\Delta V$ (about $17.9\\%$ of peak $A$ for a symmetric $\\pm A$ square wave)—the celebrated Gibbs phenomenon. Meanwhile, Parseval’s theorem guarantees that total average power $P_x$ equals the sum of harmonic powers $\\sum_{n=-\\infty}^{\\infty} |c_n|^2$.',
      ],
      equations: [
        {
          id: 'eq-fourier-series',
          name: 'Exponential Fourier Series',
          latex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{j 2\\pi n f_0 t}, \\quad c_n = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} x(t) e^{-j 2\\pi n f_0 t}\\, dt',
          variables: [
            { symbol: 'c_n', meaning: 'Complex harmonic coefficient of order n', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental frequency 1/T0', unit: 'Hz' },
          ],
          assumptions: ['x(t) is periodic with period T0 and satisfies Dirichlet conditions'],
          physicalInterpretation: 'Decomposes any periodic waveform into discrete phasors spinning at multiples of f0.',
        },
        {
          id: 'eq-trig-fourier-series',
          name: 'Trigonometric Fourier Series & Coefficient Conversion',
          latex: 'x(t) = a_0 + \\sum_{n=1}^{\\infty}\\big[a_n\\cos(2\\pi n f_0 t) + b_n\\sin(2\\pi n f_0 t)\\big], \\qquad c_n = \\frac{a_n - j b_n}{2} \\;(n \\ge 1)',
          variables: [
            { symbol: 'a_0', meaning: 'DC average value (1/T0) ∫ x(t) dt', unit: 'V' },
            { symbol: 'a_n', meaning: 'n-th cosine Fourier coefficient (2/T0) ∫ x(t) cos(2πnf0t) dt', unit: 'V' },
            { symbol: 'b_n', meaning: 'n-th sine Fourier coefficient (2/T0) ∫ x(t) sin(2πnf0t) dt', unit: 'V' },
          ],
          assumptions: ['Real-valued periodic waveform x(t); compact amplitude Cn = √(an² + bn²) = 2|cn|'],
          physicalInterpretation: 'Represents real periodic signals using purely real sine and cosine basis functions directly tied to c_n.',
        },
        {
          id: 'eq-square-series',
          name: 'Square Wave Harmonic Expansion',
          latex: 'x_{\\text{sq}}(t) = \\frac{4A}{\\pi} \\sum_{k=1}^{N} \\frac{\\sin\\big(2\\pi (2k-1) f_0 t\\big)}{2k-1}',
          variables: [
            { symbol: 'N', meaning: 'Number of odd harmonic terms included' },
            { symbol: 'A', meaning: 'Square wave peak amplitude', unit: 'V' },
          ],
          assumptions: ['Zero-mean odd-symmetric square wave of peak ±A'],
          physicalInterpretation: 'Shows 1/(2k − 1) slow harmonic decay responsible for Gibbs ringing.',
        },
        {
          id: 'eq-pulse-train-cn',
          name: 'Periodic Rectangular Pulse Train Coefficients',
          latex: 'c_n = A d\\,\\text{sinc}(n d) = A\\frac{\\tau}{T_0}\\frac{\\sin(\\pi n \\tau / T_0)}{\\pi n \\tau / T_0}, \\qquad d = \\frac{\\tau}{T_0}',
          variables: [
            { symbol: 'A', meaning: 'Unipolar pulse peak height', unit: 'V' },
            { symbol: '\\tau', meaning: 'Pulse width', unit: 's' },
            { symbol: 'd', meaning: 'Duty cycle τ / T0 (0 < d < 1)', unit: 'dimensionless' },
          ],
          assumptions: ['Even-symmetric unipolar pulse centered at t = 0 with width τ and period T0'],
          physicalInterpretation: 'Spectral lines sit at n f0 beneath a sinc envelope whose zeros occur whenever n·d is a nonzero integer.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Parseval’s Power Identity',
          explanation:
            'Substitute the exponential Fourier series into the average power integral and apply complex exponential orthogonality ∫ exp(j2π(n − m)f0 t) dt = T0 δ_{n,m}.',
          latex: 'P_x = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} |x(t)|^2 dt = \\sum_{n=-\\infty}^{\\infty} |c_n|^2 = a_0^2 + \\frac{1}{2}\\sum_{n=1}^{\\infty}(a_n^2 + b_n^2)',
        },
        {
          stepNumber: 2,
          title: 'Deriving Fourier Coefficients cn of a Periodic Rectangular Pulse Train',
          explanation:
            'Integrate x(t) = A over [−τ/2, +τ/2] inside one period T0 and convert the exponential difference via Euler’s sine identity.',
          latex: 'c_n = \\frac{1}{T_0}\\int_{-\\tau/2}^{\\tau/2} A e^{-j2\\pi n f_0 t}\\,dt = \\frac{A}{T_0}\\left[\\frac{e^{j\\pi n f_0 \\tau} - e^{-j\\pi n f_0 \\tau}}{j2\\pi n f_0}\\right] = \\frac{A\\tau}{T_0}\\frac{\\sin(\\pi n \\tau / T_0)}{\\pi n \\tau / T_0} = A d\\,\\text{sinc}(n d)',
        },
        {
          stepNumber: 3,
          title: 'Deriving Trigonometric-to-Exponential Conversion',
          explanation:
            'Expand cos(θ) = (e^{jθ} + e^{-jθ})/2 and sin(θ) = (e^{jθ} − e^{-jθ})/(2j) inside a_n cos(θ) + b_n sin(θ) and group e^{+jθ} and e^{-jθ} coefficients.',
          latex: 'a_n\\cos\\theta + b_n\\sin\\theta = \\left(\\frac{a_n - j b_n}{2}\\right)e^{j\\theta} + \\left(\\frac{a_n + j b_n}{2}\\right)e^{-j\\theta} \\implies c_n = \\frac{a_n - j b_n}{2},\\; c_{-n} = c_n^*',
        },
      ],
      visualExplanationNote:
        'Explore the Complex Fourier Series lab below: select Sine, Square, Triangle, or Periodic Pulse, vary f0, duty cycle, and harmonic order N, and inspect the complex c_n coefficient table alongside separate two-sided Magnitude |c_n| and Phase ∠c_n spectra in Hz.',
      simulation: {
        id: 'sim-ch1-gibbs',
        title: 'Complex Fourier Series & Two-Sided Spectrum Lab',
        description:
          'Synthesize periodic signals via complex coefficients c_n and inspect separate two-sided |c_n| and ∠c_n spectra.',
        presetMode: 'fourier-series-complex',
        defaultParams: {
          waveform: 'square',
          frequencyHz: 50,
          amplitude: 1.0,
          harmonicsCount: 7,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'High-Speed PCB & Digital Backplane Filtering',
          role: 'Finite channel bandwidth strips high harmonics, rounding square digital pulses and causing inter-symbol interference.',
        },
        {
          system: 'Switching Power & RF Harmonic Filter Design',
          role: 'Selecting duty cycle d = 0.5 eliminates all even harmonics in clock drivers; d = 1/3 cancels the 3rd harmonic.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-2',
          title: 'Fraction of Square Wave Power in First 3 Odd Harmonics',
          problemStatement:
            'For a ±1 V square wave, what percentage of total power (1 W) is captured by harmonics n = 1, 3, and 5?',
          given: ['A = 1 V', 'P_total = 1 W', 'Bn = 4/(n*pi)'],
          steps: [
            {
              label: 'Compute power per odd harmonic Pn = Bn² / 2',
              mathLatex:
                'P_1 = \\frac{(4/\\pi)^2}{2} = 0.8106,\\; P_3 = \\frac{0.8106}{9} = 0.0901,\\; P_5 = \\frac{0.8106}{25} = 0.0324',
              explanation: 'Harmonic power drops with 1/n².',
            },
            {
              label: 'Sum the first three terms',
              mathLatex: 'P_{1+3+5} = 0.8106 + 0.0901 + 0.0324 = 0.9331\\text{ W (93.31\\%)}',
              explanation: 'Over 93% of the square wave power lies within the 5th harmonic.',
            },
          ],
          finalAnswer: '93.31% of total power is captured by the 1st, 3rd, and 5th harmonics.',
        },
        {
          id: 'ex-ch1-2b',
          title: 'Two-Sided Spectrum & Missing Harmonics of a 25% Duty-Cycle Pulse Train',
          problemStatement:
            'A unipolar rectangular pulse train has peak amplitude A = 4 V, period T0 = 1 ms (f0 = 1 kHz), and pulse width τ = 0.25 ms centered at t = 0. Find c0, c1, c2, c4, and the phase ∠c_n for n = 1..5.',
          given: ['A = 4 V', 'T0 = 1 ms ⇒ f0 = 1 kHz', 'τ = 0.25 ms ⇒ d = 0.25'],
          steps: [
            {
              label: 'Evaluate formula c_n = A d sinc(n d) = 1.0 sinc(0.25 n)',
              mathLatex: 'c_0 = 4(0.25) = 1.0\\text{ V}, \\quad c_1 = \\frac{\\sin(\\pi/4)}{\\pi/4} = 0.900\\text{ V}, \\quad c_2 = \\frac{\\sin(\\pi/2)}{\\pi/2} = 0.637\\text{ V}',
              explanation: 'All c_n are purely real because the pulse is centered at t = 0 (even symmetry).',
            },
            {
              label: 'Check harmonic n = 4 null and n = 5 sign inversion',
              mathLatex: 'c_4 = \\frac{\\sin(\\pi)}{\\pi} = 0\\text{ V}, \\qquad c_5 = \\frac{\\sin(5\\pi/4)}{5\\pi/4} = -0.180\\text{ V } (|c_5|=0.180\\text{ V},\\; \\angle c_5 = \\pi\\text{ rad})',
              explanation: 'Every 4th harmonic vanishes because n·d = 4(0.25) = 1; negative sinc lobes flip phase by 180° (π rad).',
            },
          ],
          finalAnswer: 'c0 = 1.0 V, c1 = 0.900 V, c2 = 0.637 V, c4 = 0 V (null), c5 = −0.180 V (|c5| = 0.180 V, ∠ = 180°).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-2',
          myth: 'Adding enough Fourier harmonics N (e.g., N = 1000) completely eliminates the Gibbs overshoot spike at a square-wave step.',
          reality:
            'Increasing N squeezes the ringing closer to the discontinuity in time, but the peak overshoot remains fixed at ≈ 8.95% of the step jump height (Wilbraham–Gibbs constant).',
          engineeringConsequence:
            'To suppress ringing in digital signals, engineers shape edges smoothly (e.g., raised-cosine or Gaussian roll-off) rather than relying on abrupt brick-wall low-pass truncation.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-2',
          prompt:
            'Compute the trigonometric coefficients a0, an, bn for a half-wave rectified sine wave x(t) = A sin(2πf0 t) for 0 ≤ t ≤ T0/2 and 0 for T0/2 < t < T0.',
          hint: 'Evaluate a0 over half a period, notice x(t) is neither even nor odd, and integrate sin(θ)cos(nθ).',
          solutionSummary: 'a0 = A/π; b1 = A/2 and bn = 0 (n > 1); a_n = −2A / [π(n² − 1)] for even n ≥ 2 and a_n = 0 for odd n.',
          difficulty: 'intermediate',
        },
        {
          id: 'exe-ch1-2b',
          prompt:
            'A periodic signal has c0 = 2 V, c_±1 = 1.5∠∓30° V, and c_±3 = 0.5∠∓90° V (all other cn = 0). Write x(t) in real cosine form and compute total normalized power.',
          hint: 'Combine c_n e^{j2πnf0t} + c_{−n} e^{-j2πnf0t} = 2|c_n| cos(2πnf0t + ∠c_n), and sum |cn|².',
          solutionSummary: 'x(t) = 2 + 3 cos(2πf0 t − 30°) + 1 cos(6πf0 t − 90°) V; P = 2² + 2(1.5²) + 2(0.5²) = 9.0 W.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-2',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-2',
          type: 'conceptual',
          prompt:
            'What happens to a periodic square wave’s Gibbs overshoot peak when the harmonic truncation order increases from N = 9 to N = 99?',
          options: [
            'The peak overshoot drops linearly to 0.9%',
            'The ringing compresses narrower around the jump, while peak overshoot stays near 8.95% of the step height',
            'The fundamental frequency shifts upward by 11×',
            'Even harmonics appear to stabilize the edge',
          ],
          correctIndex: 1,
          explanation:
            'Because truncating a Fourier series acts as sinc-like Dirichlet kernel convolution, higher N narrows the ripple width without reducing the ~8.95% peak overshoot.',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch1-2b',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-2',
          type: 'numerical',
          prompt:
            'A symmetric periodic pulse train has pulse duration τ = 2 ms and period T0 = 10 ms (f0 = 100 Hz). At what lowest positive harmonic frequency does the sinc spectral envelope hit its first exact zero?',
          options: ['100 Hz', '200 Hz', '500 Hz', '1000 Hz'],
          correctIndex: 2,
          explanation:
            'Duty cycle d = τ/T0 = 0.2. Nulls occur at n = 1/d = 5, corresponding to frequency n f0 = 5 × 100 Hz = 500 Hz (= 1/τ).',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Trigonometric (a0, an, bn) and Exponential (cn = (an − j bn)/2) Fourier series represent periodic signals cleanly via discrete line spectra.',
        'Waveform symmetry immediately predicts zero coefficients (even → bn = 0; odd → an = 0; half-wave → even n vanish).',
        'Parseval’s theorem equates time-average power to Σ |cn|², while Gibbs overshoot (~8.95%) reflects abrupt spectral truncation.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
      ],
    },
    {
      id: 'ch1-topic-3',
      slug: 'fourier-transforms-and-spectrum',
      chapterId: 'dc-ch1',
      order: 4,
      title: 'Fourier Transforms, Properties, ESD/PSD & Bandwidth',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 34,
      introduction:
        'While Fourier series analyze periodic signals, real information waveforms—voice bursts, video lines, and data packets—are aperiodic. The Fourier transform generalizes spectral analysis to continuous frequencies, yielding powerful algebraic properties, generalized spectra for periodic tones via Dirac deltas, Energy and Power Spectral Densities (ESD/PSD), and precise engineering definitions of bandwidth.',
      objectives: [
        {
          id: 'ch1-t3-obj1',
          code: 'LO-1.3a',
          statement:
            'Apply forward/inverse Fourier transforms, core transform properties (linearity, shift, scale, modulation, convolution, duality), and canonical FT pairs.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t3-obj2',
          code: 'LO-1.3b',
          statement:
            'Represent periodic signals in continuous frequency via Dirac impulses and compute Energy Spectral Density (ESD) and Power Spectral Density (PSD).',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch1-t3-obj3',
          code: 'LO-1.3c',
          statement:
            'Contrast absolute, 3 dB half-power, null-to-null, and essential (98% energy/power) bandwidth measures for real communication signals.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 1.3 Fourier Series', 'Improper integrals & Dirac delta functions'],
      concepts: [
        {
          id: 'ch1-c3',
          title: 'Time-Bandwidth Reciprocity & Fourier Transform Properties',
          summary:
            'A rectangular pulse of width τ transforms into τ sinc(fτ) whose first null lies at 1/τ. Scaling time by a stretches frequency by a (x(at) ⟺ (1/|a|) X(f/a)), while time delay x(t − t0) multiplies X(f) by linear phase e^{-j2πft0} and carrier modulation x(t) cos(2πfc t) shifts X(f) to ±fc.',
          whyItExists:
            'Higher bit rates require shorter symbol pulses τ, directly expanding occupied RF bandwidth; modulation and shift theorems allow spectral manipulation without re-integrating.',
          howItWorks:
            'Key properties map calculus into algebra: Differentiation dx/dt ⟺ j2πf X(f); Duality swaps time/freq (g(t) ⟺ G(f) implies G(t) ⟺ g(−f)); Time Convolution x * h ⟺ X(f) H(f); Multiplication x(t) y(t) ⟺ X(f) * Y(f).',
          keyTakeaways: [
            'First-null baseband bandwidth of rect(t/τ) is B = 1/τ Hz (2/τ Hz when modulated to RF passband).',
            'Triangular pulse Λ(t/τ) ⟺ τ sinc²(fτ) rolls off faster as 1/f² instead of 1/f.',
            'Generalized FT unifies periodic signals: x(t) = Σ c_n e^{j2πnf0t} ⟺ X(f) = Σ c_n δ(f − nf0).',
          ],
        },
        {
          id: 'ch1-c3b',
          title: 'Rayleigh’s Theorem, Energy Spectral Density (ESD) & Power Spectral Density (PSD)',
          summary:
            'For energy signals, Rayleigh’s theorem equates total energy ∫ |x(t)|² dt to ∫ |X(f)|² df, defining ESD Ψ_x(f) = |X(f)|² (J/Hz). For power signals (carriers, periodic waves, noise), PSD S_x(f) (W/Hz) measures power per unit frequency and forms a Fourier transform pair with autocorrelation R_x(τ) via the Wiener–Khinchin theorem.',
          whyItExists:
            'Random voice/data waveforms and thermal noise have no ordinary deterministic X(f), yet their PSD S_x(f) rigorously predicts power passing through any filter |H(f)|².',
          howItWorks:
            'Truncate a power signal to window [−T/2, T/2] to compute X_T(f), then take S_x(f) = lim_{T→∞} E[|X_T(f)|²]/T. Integrating S_x(f) across (−∞, +∞) returns total average power P_x = R_x(0). Passing through an LTI filter gives S_y(f) = |H(f)|² S_x(f).',
          keyTakeaways: [
            'ESD Ψ_x(f) = |X(f)|² has units V²·s/Hz (or J/Hz into 1 Ω); integrating over f gives total energy E_x.',
            'PSD S_x(f) ≥ 0 is real and even for real signals, with units W/Hz; integrating over f gives average power P_x.',
            'Wiener–Khinchin Theorem: R_x(τ) ⟺ S_x(f) links time-domain correlation width to spectral bandwidth.',
          ],
        },
        {
          id: 'ch1-c3c',
          title: 'Bandwidth Definitions & Spectral Interpretation',
          summary:
            'Because practical finite-duration pulses have infinite theoretical spectra (e.g., sinc tails never stay zero), engineers define usable bandwidth using four operational criteria: Absolute, −3 dB Half-Power, Null-to-Null, and Essential (95–99% energy/power containment).',
          whyItExists:
            'Time-limited waveforms cannot be strictly bandlimited; consistent bandwidth conventions prevent mismatches when specifying FCC masks and receiver filters.',
          howItWorks:
            '• Absolute BW: highest nonzero frequency (only for idealized bandlimited signals). • 3-dB BW: frequency where |X(f)|² drops to half its peak (|X(f)| = 0.707 |X_max|). • Null-to-Null BW: first spectral zero (1/τ for rect pulse; 2/τ for passband BPSK). • Essential BW: band containing fraction η (e.g., 90% or 98%) of total energy/power.',
          keyTakeaways: [
            'A strictly time-limited signal cannot be strictly bandlimited (Paley–Wiener / uncertainty principle).',
            'For rect(t/τ), ~90.3% of total pulse energy sits inside the baseband main lobe [0, 1/τ].',
            'Gaussian pulse e^{−π(t/τ)²} minimizes the time-bandwidth product and transforms into another Gaussian τ e^{−π(fτ)²}.',
          ],
        },
      ],
      theoryParagraphs: [
        'Taking the period $T_0 \\to \\infty$ collapses discrete line spacing $\\Delta f = 1/T_0 \\to df$, yielding the Continuous Fourier Transform pair $X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j2\\pi ft}\\,dt$ and $x(t) = \\int_{-\\infty}^{\\infty} X(f) e^{j2\\pi ft}\\,df$. Every algebraic property maps an operation in one domain to a simpler partner in the other: time shifting $x(t - t_0)$ adds linear phase $e^{-j2\\pi f t_0} X(f)$; modulation $x(t)\\cos(2\\pi f_c t)$ translates spectra to $\\frac{1}{2}[X(f - f_c) + X(f + f_c)]$; scaling $x(at)$ gives $\\frac{1}{|a|} X(f/a)$; time differentiation multiplies by $j2\\pi f$; and duality swaps roles between $t$ and $f$.',
        'Using generalized Dirac delta functions extends the Fourier transform to eternal power signals: $1 \\leftrightarrow \\delta(f)$, $e^{j2\\pi f_0 t} \\leftrightarrow \\delta(f - f_0)$, $\\cos(2\\pi f_0 t) \\leftrightarrow \\frac{1}{2}[\\delta(f - f_0) + \\delta(f + f_0)]$, $\\text{sgn}(t) \\leftrightarrow \\frac{1}{j\\pi f}$, $u(t) \\leftrightarrow \\frac{1}{2}\\delta(f) + \\frac{1}{j2\\pi f}$, and an impulse train $\\sum_{n} \\delta(t - nT_0) \\leftrightarrow f_0 \\sum_{k} \\delta(f - k f_0)$. Any periodic Fourier series $x(t) = \\sum c_n e^{j2\\pi n f_0 t}$ therefore has continuous Fourier transform $X(f) = \\sum_{n=-\\infty}^{\\infty} c_n \\delta(f - n f_0)$.',
        'Spectral density quantifies energy or power distribution across frequency. By Rayleigh’s (Parseval’s) energy theorem, finite-energy signals satisfy $E_x = \\int |x(t)|^2\\,dt = \\int |X(f)|^2\\,df$, making $\\Psi_x(f) = |X(f)|^2$ the Energy Spectral Density (ESD). Eternal power signals satisfy the Wiener–Khinchin theorem $S_x(f) = \\mathcal{F}\\{R_x(\\tau)\\}$ where $P_x = \\int_{-\\infty}^{\\infty} S_x(f)\\,df$ (for periodic waves, $S_x(f) = \\sum |c_n|^2 \\delta(f - n f_0)$). Because finite-duration pulses have infinite sinc or exponential frequency tails, engineers characterize spectral width using 3-dB half-power bandwidth, first-null bandwidth ($1/\\tau$), or essential power-containment bandwidth.',
      ],
      equations: [
        {
          id: 'eq-fourier-transform',
          name: 'Continuous Fourier Transform Pair',
          latex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j 2\\pi f t}\\, dt, \\quad x(t) = \\int_{-\\infty}^{\\infty} X(f) e^{j 2\\pi f t}\\, df',
          variables: [
            { symbol: 'X(f)', meaning: 'Complex spectral density', unit: 'V/Hz' },
            { symbol: 'f', meaning: 'Frequency', unit: 'Hz' },
          ],
          assumptions: ['x(t) is absolutely integrable (energy signal) or admits generalized Dirac transforms'],
          physicalInterpretation: 'Maps temporal behavior into amplitude and phase weightings across continuous frequencies.',
        },
        {
          id: 'eq-ft-properties',
          name: 'Essential Fourier Transform Properties & Common Pairs',
          latex: '\\begin{gathered} x(t-t_0) \\leftrightarrow e^{-j2\\pi f t_0}X(f), \\quad x(t)\\cos(2\\pi f_c t) \\leftrightarrow \\tfrac{1}{2}[X(f-f_c)+X(f+f_c)], \\quad x(at) \\leftrightarrow \\tfrac{1}{|a|}X\\!\\left(\\tfrac{f}{a}\\right) \\\\[4pt] \\delta(t) \\leftrightarrow 1, \\quad u(t) \\leftrightarrow \\tfrac{1}{2}\\delta(f) + \\frac{1}{j2\\pi f}, \\quad \\Lambda\\!\\left(\\tfrac{t}{\\tau}\\right) \\leftrightarrow \\tau\\,\\text{sinc}^2(f\\tau), \\quad \\sum_n c_n e^{j2\\pi n f_0 t} \\leftrightarrow \\sum_n c_n \\delta(f - n f_0) \\end{gathered}',
          variables: [
            { symbol: 't_0', meaning: 'Time delay', unit: 's' },
            { symbol: 'a', meaning: 'Time-scaling factor (|a| > 1 compresses time, expands spectrum)' },
            { symbol: '\\Lambda(t/\\tau)', meaning: 'Unit-height triangular pulse of total width 2τ on [−τ, +τ]' },
          ],
          assumptions: ['Standard engineering frequency convention f in Hz'],
          physicalInterpretation: 'Reduces transform calculation and modulation analysis to simple algebraic shift, scale, and impulse rules.',
        },
        {
          id: 'eq-rect-sinc',
          name: 'Rectangular Pulse Transform',
          latex: '\\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau) = \\tau\\frac{\\sin(\\pi f \\tau)}{\\pi f \\tau}',
          variables: [{ symbol: '\\tau', meaning: 'Pulse duration', unit: 's' }],
          assumptions: ['Unit-height rectangular pulse centered at t = 0'],
          physicalInterpretation: 'First null bandwidth is 1/τ Hz; halving pulse duration doubles required channel bandwidth.',
        },
        {
          id: 'eq-esd-psd',
          name: 'Rayleigh Theorem, ESD Ψx(f) & Wiener–Khinchin PSD Sx(f)',
          latex: 'E_x = \\int_{-\\infty}^{\\infty} |X(f)|^2\\,df \\;(\\Psi_x(f)=|X(f)|^2), \\qquad P_x = \\int_{-\\infty}^{\\infty} S_x(f)\\,df, \\quad S_x(f) = \\int_{-\\infty}^{\\infty} R_x(\\tau) e^{-j2\\pi f\\tau}\\,d\\tau',
          variables: [
            { symbol: '\\Psi_x(f)', meaning: 'Energy Spectral Density', unit: 'V²·s/Hz (J/Hz)' },
            { symbol: 'S_x(f)', meaning: 'Two-sided Power Spectral Density', unit: 'V²/Hz (W/Hz)' },
            { symbol: 'R_x(\\tau)', meaning: 'Time-average or statistical autocorrelation function', unit: 'V² (W)' },
          ],
          assumptions: ['1 Ω normalized load; wide-sense stationary process or finite-power deterministic signal'],
          physicalInterpretation: 'Measures energy or power per Hz across frequency and predicts output power after filtering by |H(f)|².',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Transform of a Rectangular Pulse',
          explanation: 'Integrate exp(-j2πft) from -τ/2 to +τ/2 and apply Euler’s sine identity.',
          latex: 'X(f) = \\int_{-\\tau/2}^{\\tau/2} e^{-j 2\\pi f t}\\, dt = \\frac{e^{j\\pi f\\tau} - e^{-j\\pi f\\tau}}{j 2\\pi f} = \\tau \\frac{\\sin(\\pi f\\tau)}{\\pi f\\tau}',
        },
        {
          stepNumber: 2,
          title: 'Deriving the Modulation (Frequency-Translation) Theorem',
          explanation:
            'Express cos(2πfc t) via Euler’s identity and apply linearity plus the frequency-shift identity e^{±j2πfc t} x(t) ⟺ X(f ∓ fc).',
          latex: '\\mathcal{F}\\big\\{x(t)\\cos(2\\pi f_c t)\\big\\} = \\frac{1}{2}\\int_{-\\infty}^{\\infty} x(t)\\big(e^{j2\\pi f_c t} + e^{-j2\\pi f_c t}\\big)e^{-j2\\pi f t}\\,dt = \\frac{1}{2}\\big[X(f - f_c) + X(f + f_c)\\big]',
        },
        {
          stepNumber: 3,
          title: 'Deriving Rayleigh’s Energy Theorem (Parseval for Aperiodic Signals)',
          explanation:
            'Write E_x = ∫ x(t) x*(t) dt, replace x*(t) by its conjugate Inverse Fourier Transform, and swap integration order.',
          latex: 'E_x = \\int_{-\\infty}^{\\infty} x(t)\\left[\\int_{-\\infty}^{\\infty} X^*(f) e^{-j2\\pi f t}\\,df\\right]dt = \\int_{-\\infty}^{\\infty} X^*(f)\\underbrace{\\left[\\int_{-\\infty}^{\\infty} x(t)e^{-j2\\pi f t}\\,dt\\right]}_{X(f)}df = \\int_{-\\infty}^{\\infty} |X(f)|^2\\,df',
        },
      ],
      visualExplanationNote:
        'Explore the non-periodic single-pulse Fourier Transform below: switch between Rectangular and Triangular single pulses, adjust pulse width τ and time shift t0, and observe all 5 plots—x(t), Re{X(f)}, Im{X(f)}, |X(f)|, and ∠X(f)—across positive and negative frequencies.',
      simulation: {
        id: 'sim-ch1-fft',
        title: 'Continuous Fourier Transform (Single Non-Periodic Pulses)',
        description:
          'Analyze isolated single Rectangular and Triangular pulses across Re{X(f)}, Im{X(f)}, |X(f)|, and ∠X(f).',
        presetMode: 'fourier-transform-pulse',
        defaultParams: {
          waveform: 'pulse',
          frequencyHz: 24,
          amplitude: 2.0,
          harmonicsCount: 15,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'Radar Range Resolution & Symbol Rate Sizing',
          role: 'Shorter radar pulses provide finer spatial resolution ΔR = cτ/2 at the expense of wider RF bandwidth B = 1/τ.',
        },
        {
          system: 'Spectral Mask & Adjacent-Channel Compliance',
          role: 'Telecom regulators bound PSD S_x(f) so sideband tails (1/f for rect vs. 1/f² for triangle vs. Gaussian) do not spill into neighboring bands.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-3',
          title: 'First-Null Bandwidth of a Microsecond Pulse',
          problemStatement:
            'A radar transmits a rectangular baseband pulse of duration τ = 2 μs. Find its first-null bandwidth.',
          given: ['τ = 2 × 10⁻⁶ s'],
          steps: [
            {
              label: 'Locate first zero of sinc(fτ)',
              mathLatex: 'f_1 = \\frac{1}{\\tau} = \\frac{1}{2 \\times 10^{-6}\\text{ s}} = 500\\text{ kHz}',
              explanation: 'The main lobe spans from 0 to 500 kHz in baseband (1 MHz RF passband).',
            },
          ],
          finalAnswer: '500 kHz baseband null bandwidth.',
        },
        {
          id: 'ex-ch1-3b',
          title: 'Shifted Exponential Pulse: Transform, 3-dB Bandwidth & 90% Essential Energy Bandwidth',
          problemStatement:
            'A causal exponentially decaying pulse x(t) = 2 e^{−1000(t − 0.001)} u(t − 0.001) V arrives delayed by 1 ms. Compute (a) its Fourier transform X(f), (b) its total normalized energy E_x and ESD Ψ_x(f), (c) its −3 dB bandwidth, and (d) its 90% essential energy bandwidth.',
          given: ['A = 2 V', 'a = 1000 s⁻¹', 't0 = 1 ms'],
          steps: [
            {
              label: 'Apply e^{−at} u(t) ⟺ 1/(a + j2πf) and time-shift theorem',
              mathLatex: 'X(f) = \\frac{2\\, e^{-j2\\pi f(0.001)}}{1000 + j2\\pi f}, \\qquad \\Psi_x(f) = |X(f)|^2 = \\frac{4}{1000^2 + (2\\pi f)^2}',
              explanation: 'Time shift t0 = 1 ms alters phase ∠X(f) linearly without changing magnitude |X(f)| or ESD Ψ_x(f).',
            },
            {
              label: 'Compute total energy and −3 dB half-power bandwidth',
              mathLatex: 'E_x = \\int_0^\\infty 4 e^{-2000 u}\\,du = \\frac{4}{2000} = 2.0\\text{ mJ}, \\qquad |X(f_{3\\text{dB}})|^2 = \\frac{1}{2}|X(0)|^2 \\implies f_{3\\text{dB}} = \\frac{1000}{2\\pi} = 159.2\\text{ Hz}',
              explanation: 'At 159.2 Hz, energy spectral density drops to half of its DC peak.',
            },
            {
              label: 'Solve for 90% essential energy bandwidth B_90',
              mathLatex: '2\\int_0^{B_{90}} \\frac{4}{a^2 + (2\\pi f)^2}\\,df = 0.90\\,E_x \\implies \\frac{2}{\\pi}\\arctan\\!\\left(\\frac{2\\pi B_{90}}{1000}\\right) = 0.90 \\implies B_{90} = \\frac{1000}{2\\pi}\\tan(0.45\\pi) = 1005\\text{ Hz}',
              explanation: 'Notice 90% essential bandwidth (1005 Hz) is over 6× wider than the −3 dB bandwidth (159 Hz) due to slow 1/f² asymptotic ESD roll-off.',
            },
          ],
          finalAnswer: 'X(f) = 2 e^{-j2π·0.001 f}/(1000 + j2πf); E_x = 2.0 mJ; B_3dB = 159.2 Hz; B_90% = 1.005 kHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-3',
          myth: 'Delaying a pulse in time reduces or distorts its spectral magnitude |X(f)|.',
          reality:
            'Time shifting x(t − t0) multiplies X(f) by e^{−j2πf t0}, which has unit magnitude |e^{−j2πf t0}| = 1 at every frequency; only the phase spectrum ∠X(f) tilts linearly.',
          engineeringConsequence:
            'Moving t0 in the Single-Pulse lab changes Re{X(f)}, Im{X(f)}, and ∠X(f) dramatically while leaving |X(f)| and pulse energy completely invariant.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-3',
          prompt:
            'Use the duality property on rect(t/τ) ⟺ τ sinc(fτ) to find the Fourier transform of the ideal bandlimited sinc pulse g(t) = 2B sinc(2Bt).',
          hint: 'Duality says x(t) ⟺ X(f) implies X(t) ⟺ x(−f); set τ = 2B.',
          solutionSummary: 'G(f) = rect(f / (2B)), meaning g(t) = 2B sinc(2Bt) is strictly bandlimited to |f| ≤ B with flat unity amplitude.',
          difficulty: 'intermediate',
        },
        {
          id: 'exe-ch1-3b',
          prompt:
            'A Gaussian pulse x(t) = e^{−π(t/τ)²} with τ = 1 ms has Fourier transform X(f) = τ e^{−π(fτ)²}. Compute its −3 dB bandwidth.',
          hint: 'Solve |X(f)|² / |X(0)|² = e^{−2π(fτ)²} = 0.5.',
          solutionSummary: 'f_3dB = √(ln 2 / (2π)) / τ ≈ 0.332 / 0.001 = 332 Hz.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-3',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-3',
          type: 'numerical',
          prompt:
            'A baseband rectangular pulse has duration τ = 5 μs and is doubled in speed so its compressed duration is τ_new = 2.5 μs. How does its first-null bandwidth change?',
          options: [
            'Halves from 200 kHz to 100 kHz',
            'Doubles from 200 kHz to 400 kHz',
            'Stays fixed at 200 kHz while amplitude doubles',
            'Quadruples to 800 kHz',
          ],
          correctIndex: 1,
          explanation:
            'By time-scaling reciprocity f_null = 1/τ, halving pulse duration from 5 μs to 2.5 μs doubles the first-null bandwidth from 200 kHz to 400 kHz.',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch1-3b',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-3',
          type: 'conceptual',
          prompt:
            'Which statement accurately distinguishes Energy Spectral Density Ψ_x(f) from Power Spectral Density S_x(f)?',
          options: [
            'ESD applies to periodic signals and integrates to average power; PSD applies to finite-duration pulses',
            'ESD = |X(f)|² applies to finite-energy signals and integrates to total energy E_x; PSD applies to finite-power signals and integrates to average power P_x',
            'Both ESD and PSD can take negative values when phase is 180°',
            'ESD and PSD are always identical in magnitude and units',
          ],
          correctIndex: 1,
          explanation:
            'ESD Ψ_x(f) = |X(f)|² (J/Hz) characterizes energy signals; PSD S_x(f) (W/Hz), the Fourier transform of autocorrelation R_x(τ), characterizes persistent power signals and random processes.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Fourier transform properties (shift, scale, modulation, duality, convolution) translate time-domain operations directly into spectral algebra.',
        'Generalized transforms represent periodic signals as Dirac delta combs X(f) = Σ cn δ(f − n f0).',
        'ESD |X(f)|² and PSD S_x(f) map energy and power across frequency, while 3-dB, null-to-null, and essential bandwidths quantify finite-duration spectral spread.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    topic1LtiSystemsAndFilters,
    {
      id: 'ch1-topic-4',
      slug: 'hilbert-analytic-and-iq',
      chapterId: 'dc-ch1',
      order: 6,
      title: 'Hilbert Transforms, Analytic Signals & I/Q Representation',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 30,
      introduction:
        'Passband RF signals oscillate at megahertz or gigahertz carriers, making direct waveform simulation and DSP processing expensive. By combining a real signal with its 90°-phase-shifted Hilbert transform, engineers construct the single-sided analytic signal, extract baseband In-phase (I) and Quadrature (Q) components, and model RF bandpass filtering identically at baseband via the complex envelope.',
      objectives: [
        {
          id: 'ch1-t4-obj1',
          code: 'LO-1.5a',
          statement:
            'Derive the Hilbert transform H(f) = −j sgn(f) from impulse response 1/(πt) and compute x̂(t) using duality and Bedrosian’s theorem.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t4-obj2',
          code: 'LO-1.5b',
          statement:
            'Form the analytic signal z(t) = x(t) + j x̂(t), extract quadrature components I(t) and Q(t), and apply complex envelope filtering ỹ(t) = ½ x̃(t) * h̃(t).',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 1.4 Fourier Transforms', 'Topic 1.5 LTI Convolution & Filtering', 'Complex exponentials'],
      concepts: [
        {
          id: 'ch1-c4',
          title: 'Analytic Signal & Complex Baseband Equivalence',
          summary:
            'The analytic signal suppresses negative frequencies, allowing exact extraction of instantaneous envelope |z(t)|, instantaneous phase arg(z(t)), and slow baseband I(t)/Q(t) envelopes.',
          whyItExists:
            'Digital transceivers, SSB modulators, and RF simulators rely on Hilbert quadrature splitting and baseband I/Q equivalence to avoid sampling GHz carriers.',
          howItWorks:
            'Multiplying X(f) by −j sgn(f) shifts positive frequencies by −90° and negative frequencies by +90°. Forming z(t) = x(t) + j x̂(t) doubles positive frequencies and zeroes all f < 0; multiplying by e^{−j2πfct} down-shifts the spectrum to baseband I(t) + jQ(t).',
          keyTakeaways: [
            'Hilbert transform of cos(ωt) is sin(ωt); Hilbert transform of sin(ωt) is −cos(ωt).',
            'x(t) and x̂(t) are orthogonal (∫ x(t) x̂(t) dt = 0), have equal energy/power, and satisfy H{x̂(t)} = −x(t) (zero-mean).',
            'Magnitude |z(t)| equals the exact instantaneous envelope, while I(t) and Q(t) fully capture amplitude and angle modulation at baseband rates.',
          ],
        },
        {
          id: 'ch1-c4b',
          title: 'Bedrosian’s Theorem & Complex Envelope LTI Filtering',
          summary:
            'When a lowpass message m(t) (|f| ≤ W) multiplies a highpass carrier c(t) (|f| > W), Bedrosian’s theorem lets the Hilbert transform bypass m(t): H{m(t) cos(ωct)} = m(t) sin(ωct). Moreover, passing a bandpass signal x(t) through a bandpass filter h(t) maps directly to baseband complex convolution ỹ(t) = ½ x̃(t) * h̃(t).',
          whyItExists:
            'Justifies why communication engineers can design, filter, and simulate AM, SSB, VSB, FM, and QAM systems entirely using low-rate complex envelopes.',
          howItWorks:
            'Because negative frequencies vanish in analytic signals, real bandpass convolution y(t) = x(t)*h(t) converts to analytic convolution z_y(t) = ½ z_x(t) * z_h(t), which simplifies after removing e^{j2πfct} to ỹ(t) = ½ x̃(t) * h̃(t).',
          keyTakeaways: [
            'Bedrosian’s theorem holds whenever spectra of the low-frequency envelope and high-frequency carrier do not overlap (fc > W).',
            'Complex envelope filtering ỹ(t) = ½ x̃(t) * h̃(t) captures asymmetric filter effects (such as VSB and multipath) at baseband.',
            'Directly enables SSB generation: s_SSB(t) = Re{ [m(t) ± j m̂(t)] e^{j2πfct} }.',
          ],
        },
      ],
      theoryParagraphs: [
        'A real passband signal $s(t)$ always exhibits conjugate Hermitian symmetry $S(-f) = S^*(f)$ across positive and negative frequencies. Passing $x(t)$ through an LTI quadrature filter with impulse response $h_{\\mathcal{H}}(t) = 1/(\\pi t)$ yields the Hilbert transform $\\hat{x}(t) = x(t) * \\frac{1}{\\pi t} = \\frac{1}{\\pi}\\int_{-\\infty}^{\\infty} \\frac{x(\\tau)}{t - \\tau}\\,d\\tau$ (taken in the Cauchy principal value sense). In frequency, duality applied to $\\text{sgn}(t) \\leftrightarrow \\frac{1}{j\\pi f}$ reveals $H_{\\mathcal{H}}(f) = -j\\,\\text{sgn}(f)$: an ideal all-pass $-90^\\circ$ phase shift for $f > 0$ and $+90^\\circ$ for $f < 0$. Because $|H_{\\mathcal{H}}(f)| = 1$ for $f \\neq 0$, $\\hat{x}(t)$ preserves signal energy while remaining orthogonal to $x(t)$.',
        'Combining $x(t)$ with $j\\hat{x}(t)$ creates the complex analytic signal (pre-envelope) $z(t) = x(t) + j\\hat{x}(t)$ whose spectrum $Z(f) = [1 + \\text{sgn}(f)]X(f) = 2\\,u(f)X(f)$ cancels all negative frequencies identically. Demodulating $z(t)$ down by carrier $f_c$ yields the slow baseband complex envelope $\\tilde{z}(t) = z(t) e^{-j2\\pi f_c t} = I(t) + j Q(t)$, so $s(t) = \\text{Re}\\{\\tilde{z}(t) e^{j2\\pi f_c t}\\} = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)$. When $s(t)$ traverses any bandpass LTI channel $h(t)$ with complex envelope $\\tilde{h}(t)$, the output complex envelope satisfies $\\tilde{y}(t) = \\frac{1}{2} \\tilde{x}(t) * \\tilde{h}(t)$, forming the mathematical backbone of SSB, VSB, and modern SDR transceivers.',
      ],
      equations: [
        {
          id: 'eq-hilbert',
          name: 'Hilbert Transform Frequency Response & Time Integral',
          latex: '\\hat{X}(f) = -j\\,\\text{sgn}(f)\\, X(f), \\quad \\hat{x}(t) = \\frac{1}{\\pi} \\int_{-\\infty}^{\\infty} \\frac{x(\\tau)}{t - \\tau}\\, d\\tau',
          variables: [
            { symbol: '\\hat{x}(t)', meaning: 'Hilbert transform of x(t)', unit: 'V' },
            { symbol: '\\text{sgn}(f)', meaning: 'Signum function (+1 for f > 0, −1 for f < 0, 0 at f = 0)' },
          ],
          assumptions: ['Cauchy principal value integral around τ = t; impulse response h(t) = 1/(πt) is non-causal'],
          physicalInterpretation: 'Ideal wideband 90-degree phase quadrature network.',
        },
        {
          id: 'eq-iq-envelope',
          name: 'Analytic Signal, Quadrature Components & Complex Envelope',
          latex: 'z(t) = x(t) + j\\hat{x}(t) = \\tilde{z}(t) e^{j 2\\pi f_c t} = \\big(I(t) + j Q(t)\\big) e^{j 2\\pi f_c t}, \\qquad Z(f) = 2\\,u(f) X(f)',
          variables: [
            { symbol: 'z(t)', meaning: 'Analytic (pre-envelope) signal', unit: 'V' },
            { symbol: 'I(t)', meaning: 'In-phase baseband component', unit: 'V' },
            { symbol: 'Q(t)', meaning: 'Quadrature baseband component', unit: 'V' },
          ],
          assumptions: ['Carrier frequency fc exceeds message bandwidth W'],
          physicalInterpretation: 'Cancels negative frequencies and separates fast carrier oscillation exp(j2πfct) from slow information trajectory I(t) + jQ(t).',
        },
        {
          id: 'eq-bedrosian-filtering',
          name: 'Bedrosian’s Theorem & Bandpass Complex Envelope Filtering',
          latex: '\\mathcal{H}\\{m(t)\\cos(2\\pi f_c t)\\} = m(t)\\sin(2\\pi f_c t) \\;(f_c > W), \\qquad \\tilde{y}(t) = \\frac{1}{2}\\,\\tilde{x}(t) * \\tilde{h}(t)',
          variables: [
            { symbol: '\\tilde{x}(t), \\tilde{y}(t)', meaning: 'Input and output complex envelopes', unit: 'V' },
            { symbol: '\\tilde{h}(t)', meaning: 'Bandpass channel complex impulse response relative to fc', unit: '1/s' },
          ],
          assumptions: ['M(f) = 0 for |f| > W and carrier fc > W (disjoint spectral supports)'],
          physicalInterpretation: 'Allows bandpass RF channels and asymmetric filters to be analyzed and simulated strictly at baseband.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Recovering Real Passband Waveform from I and Q',
          explanation: 'Take the real part of (I(t) + jQ(t))(cos ωct + j sin ωct).',
          latex: 's(t) = \\text{Re}\\{\\tilde{z}(t) e^{j 2\\pi f_c t}\\} = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)',
        },
        {
          stepNumber: 2,
          title: 'Deriving H(f) = −j sgn(f) from Impulse Response 1/(πt)',
          explanation:
            'Begin with the signum transform sgn(t) ⟺ 1/(jπf). Apply the Fourier duality rule G(t) ⟺ g(−f) with g(t) = sgn(t) and G(f) = 1/(jπf).',
          latex: '\\frac{1}{j\\pi t} \\Longleftrightarrow \\text{sgn}(-f) = -\\text{sgn}(f) \\xrightarrow{\\times j} \\frac{1}{\\pi t} \\Longleftrightarrow -j\\,\\text{sgn}(f)',
        },
        {
          stepNumber: 3,
          title: 'Proving Orthogonality and Energy Preservation of x̂(t)',
          explanation:
            'Apply Parseval’s inner-product identity ∫ x(t) x̂*(t) dt = ∫ X(f) X̂*(f) df using X̂*(f) = +j sgn(f) X*(f).',
          latex: '\\int_{-\\infty}^{\\infty} x(t)\\hat{x}(t)\\,dt = \\int_{-\\infty}^{\\infty} j\\,\\text{sgn}(f)\\underbrace{|X(f)|^2}_{\\text{even}} df = 0, \\qquad E_{\\hat{x}} = \\int_{-\\infty}^{\\infty} |-j\\,\\text{sgn}(f)|^2 |X(f)|^2 df = E_x',
        },
      ],
      visualExplanationNote:
        'Compare Sine, Triangle, Single Rectangular Pulse, and Periodic Square waves in the Hilbert Transform lab below—observe the −90° positive-frequency phase shift and compare original vs. transformed magnitude and phase spectra across ±f.',
      simulation: {
        id: 'sim-ch1-iq',
        title: 'Hilbert Transform & Two-Sided Spectral Phase Lab',
        description:
          'Inspect x(t), its Hilbert transform x̂(t), analytic envelope |z(t)|, and Original vs. Transformed two-sided magnitude & phase spectra.',
        presetMode: 'hilbert-transform-lab',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 48,
          amplitude: 1.0,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'Single-Sideband (SSB) & Software-Defined Radio (SDR)',
          role: 'Every modern SDR transceiver processes complex I/Q samples at baseband before quadrature upconversion and SSB/QAM synthesis.',
        },
        {
          system: 'Instantaneous Envelope & Frequency Measurement',
          role: 'Computing |z(t)| and d/dt arg(z(t)) tracks AM envelopes and FM instantaneous frequency cleanly in DSP receivers.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-4',
          title: 'Complex Envelope of a Pure AM Signal',
          problemStatement:
            'Find I(t), Q(t), and |z̃(t)| for s(t) = Ac[1 + μ cos(2πfm t)] cos(2πfc t) with μ ≤ 1.',
          given: ['s(t) = Ac(1 + μ cos(ωm t)) cos(ωc t)', 'fc >> fm'],
          steps: [
            {
              label: 'Identify quadrature components in s(t) = I(t)cos(ωct) - Q(t)sin(ωct)',
              mathLatex: 'I(t) = A_c(1 + \\mu \\cos(2\\pi f_m t)), \\quad Q(t) = 0',
              explanation: 'Because there is no sin(ωct) term, Q(t) vanishes identically.',
            },
            {
              label: 'Compute envelope magnitude',
              mathLatex: '|\\tilde{z}(t)| = \\sqrt{I^2(t) + Q^2(t)} = A_c(1 + \\mu \\cos(2\\pi f_m t))',
              explanation: 'When μ ≤ 1, 1 + μ cos(ωmt) ≥ 0, so the envelope accurately tracks the message.',
            },
          ],
          finalAnswer: 'I(t) = Ac(1 + μ cos(2πfmt)), Q(t) = 0, |z̃(t)| = Ac(1 + μ cos(2πfmt)).',
        },
        {
          id: 'ex-ch1-4b',
          title: 'Analytic Signal & Complex Envelope of an Upper-Sideband Tone',
          problemStatement:
            'Use Bedrosian’s theorem to compute the Hilbert transform ŝ(t), analytic signal z(t), and baseband complex envelope z̃(t) relative to reference carrier fc for s(t) = 5 cos(2π(fc + fm)t) with fc = 100 kHz and fm = 2 kHz.',
          given: ['s(t) = 5 cos(2π·102 kHz·t)', 'fc = 100 kHz', 'fm = 2 kHz'],
          steps: [
            {
              label: 'Compute Hilbert transform of a pure positive-frequency cosine',
              mathLatex: '\\hat{s}(t) = 5\\sin\\big(2\\pi(f_c + f_m)t\\big)',
              explanation: 'Hilbert shifts cosine by −90° to sine.',
            },
            {
              label: 'Form analytic signal and down-convert by e^{−j2πfc t}',
              mathLatex: 'z(t) = 5 e^{j2\\pi(f_c + f_m)t} \\implies \\tilde{z}(t) = z(t) e^{-j2\\pi f_c t} = 5 e^{j2\\pi f_m t} = 5\\cos(2\\pi f_m t) + j\\,5\\sin(2\\pi f_m t)',
              explanation: 'Separating real and imaginary parts gives I(t) = 5 cos(2πfm t) and Q(t) = 5 sin(2πfm t) = m̂(t).',
            },
          ],
          finalAnswer: 'I(t) = 5 cos(2π·2 kHz·t), Q(t) = 5 sin(2π·2 kHz·t), constant envelope |z̃(t)| = 5 V.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-4',
          myth: 'I(t) and Q(t) represent two completely separate physical antennas.',
          reality:
            'I and Q are orthogonal mathematical projections (cosine and sine carrier components) combined onto a single physical RF signal.',
          engineeringConsequence:
            'If the receiver local oscillator drifts in phase by θ, I and Q leak into each other via a rotation matrix.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-4',
          prompt: 'Show that the Hilbert transform applied twice yields −x(t) for signals with zero DC component.',
          hint: 'Multiply H(f) = −j sgn(f) by itself.',
          solutionSummary: '(−j sgn(f))² = −1 for all f ≠ 0, representing a total 180° phase inversion.',
          difficulty: 'intermediate',
        },
        {
          id: 'exe-ch1-4b',
          prompt:
            'Use Bedrosian’s theorem to find the Hilbert transform of s(t) = m(t) cos(2π·500 kHz·t) where m(t) is bandlimited to 4 kHz.',
          hint: 'Since 500 kHz > 4 kHz, m(t) and cos(2πfc t) occupy disjoint spectral bands.',
          solutionSummary: 'ŝ(t) = m(t) sin(2π · 500 kHz · t).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-4',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-4',
          type: 'conceptual',
          prompt:
            'What effect does forming the analytic signal z(t) = x(t) + j x̂(t) have on the frequency spectrum of a real signal x(t)?',
          options: [
            'It doubles negative frequencies and eliminates positive frequencies',
            'It cancels all negative-frequency components (Z(f) = 0 for f < 0) and doubles positive frequencies',
            'It leaves both negative and positive frequencies completely unchanged',
            'It removes the fundamental frequency and keeps only odd harmonics',
          ],
          correctIndex: 1,
          explanation:
            'Because H(f) = −j sgn(f), multiplying by j adds +1 for f > 0 and −1 for f < 0, doubling positive frequencies and zeroing all f < 0.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Hilbert transform h(t) = 1/(πt) implements a wideband −90° phase shift for f > 0 and +90° for f < 0, preserving energy and orthogonality.',
        'Analytic signals z(t) = x(t) + j x̂(t) eliminate negative frequencies while Bedrosian’s theorem simplifies modulated envelopes.',
        'I/Q baseband representation and complex envelope filtering ỹ(t) = ½ x̃(t)*h̃(t) enable exact RF system modeling at baseband.',
      ],
      references: [
        { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
  ],
};
