import type { ChapterModule } from '../../types/curriculum';

export const chapter1Signals: ChapterModule = {
  id: 'dc-ch1',
  subjectId: 'digital-communications',
  number: 1,
  slug: 'signals-and-signal-analysis',
  title: 'Signals and Signal Analysis',
  subtitle: 'Time-domain waveforms, Fourier series, Gibbs phenomenon, Hilbert transforms, and I/Q representation',
  status: 'published',
  version: '1.0.0',
  milestone: 'Milestone 1–2 Foundation',
  difficulty: 'foundational',
  description:
    'Establish the mathematical and physical tools required to represent, decompose, and analyze communication waveforms in both time and frequency domains, culminating in complex baseband I/Q representation.',
  prerequisites: ['Calculus (integration and derivatives)', 'Complex numbers and Euler’s identity', 'Basic circuit signals'],
  objectives: [
    {
      id: 'ch1-obj-1',
      code: 'LO-1.1',
      statement: 'Distinguish continuous-time and discrete-time signals and parameterize sinusoidal, triangular, rectangular, and pulse waveforms.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch1-obj-2',
      code: 'LO-1.2',
      statement: 'Decompose periodic signals into Fourier series harmonics and explain the origin of Gibbs phenomenon at discontinuities.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-obj-3',
      code: 'LO-1.3',
      statement: 'Apply the Fourier transform to relate pulse duration and occupied spectral bandwidth.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch1-obj-4',
      code: 'LO-1.4',
      statement: 'Derive the analytic signal and complex envelope using the Hilbert transform and interpret I/Q baseband trajectories.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'Continuous, Discrete & Periodic Waveforms',
    'Fourier Series, Harmonics & Gibbs Phenomenon',
    'Fourier Transforms & Bandwidth',
    'Hilbert Transform, Analytic Signals & I/Q',
  ],
  topics: [
    {
      id: 'ch1-topic-1',
      slug: 'waveforms-and-signal-classes',
      chapterId: 'dc-ch1',
      order: 1,
      title: 'Continuous, Discrete & Periodic Waveforms',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 18,
      introduction:
        'Every communication link begins with a physical quantity—voltage, current, or electromagnetic field strength—varying over time. Understanding canonical waveforms (sinusoidal, triangular, rectangular, and pulse trains) gives engineers the vocabulary to model both information-bearing messages and high-frequency carriers.',
      objectives: [
        {
          id: 'ch1-t1-obj1',
          code: 'LO-1.1a',
          statement: 'Contrast continuous-time x(t) and sampled discrete-time x[n] = x(nTs) representations.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch1-t1-obj2',
          code: 'LO-1.1b',
          statement: 'Interpret the Inverse Fourier Transform x(t) = ∫ X(f) e^{j2πft} df as the reconstruction of a time-domain signal from its frequency components.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Trigonometric identities', 'Complex exponentials and Euler’s identity'],
      concepts: [
        {
          id: 'ch1-c1',
          title: 'Continuous-Time, Discrete-Time & Spectral Reconstruction',
          summary: 'Continuous-time signals exist at every instant t in R, and any well-behaved time waveform x(t) can be reconstructed from its spectrum X(f) via the Inverse Fourier Transform.',
          whyItExists: 'Physical channels carry continuous electromagnetic waves, while modern DSP transceivers process sampled sequences and design filters in frequency.',
          howItWorks: 'Sampling maps x(t) to x[n] = x(n / fs). In frequency, each component X(f) scales and shifts a complex exponential e^{j2πft}; integrating across all f synthesizes x(t).',
          keyTakeaways: [
            'Sinusoids and complex exponentials e^{j2πft} are eigenfunctions of linear time-invariant (LTI) channels.',
            'The Inverse Fourier Transform builds x(t) by summing frequency components X(f) across all frequencies f (Hz).',
            'Duty cycle d = tau / T governs the DC component and harmonic spacing of a periodic pulse train.',
          ],
        },
      ],
      theoryParagraphs: [
        'A continuous-time signal x(t) assigns a real or complex amplitude to every real instant t. When digitized by an analog-to-digital converter running at sample rate fs = 1/Ts, the signal becomes a sequence x[n] = x(nTs). In communication systems, sinusoids A cos(2πft + φ) and complex exponentials e^{j2πft} serve as fundamental building blocks because LTI channels preserve their frequency while scaling amplitude and shifting phase.',
        'Rather than viewing x(t) in isolation, engineers connect time and frequency through the Inverse Fourier Transform: x(t) = ∫_{-∞}^{∞} X(f) e^{j2πft} df. Here X(f) specifies the amplitude and phase weight present at frequency f (in Hz), and the integral superposes every rotating phasor X(f) e^{j2πft} over all positive and negative frequencies to reconstruct the exact time-domain signal x(t).',
      ],
      equations: [
        {
          id: 'eq-sinusoid',
          name: 'General Sinusoidal Signal',
          latex: 'x(t) = A \\cos(2\\pi f_0 t + \\phi) + V_{\\text{dc}}',
          variables: [
            { symbol: 'A', meaning: 'Peak AC amplitude', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental frequency', unit: 'Hz' },
            { symbol: '\\phi', meaning: 'Initial phase offset', unit: 'rad' },
            { symbol: 'V_{\\text{dc}}', meaning: 'DC offset voltage', unit: 'V' },
          ],
          assumptions: ['Constant amplitude, frequency, and phase over observation interval'],
          physicalInterpretation: 'Represents pure single-tone energy concentrated at frequency ±f0.',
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
          physicalInterpretation: 'Reconstructs any time-domain waveform x(t) by summing all frequency components X(f) across (−∞, +∞) weighted by rotating complex exponentials.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Reconstructing a Pure Cosine Tone from Symmetric Frequency Impulses',
          explanation: 'Suppose a spectrum has two equal impulses at ±f0: X(f) = (A/2)[δ(f − f0) + δ(f + f0)]. Substitute X(f) into the Inverse Fourier Transform integral.',
          latex: 'x(t) = \\int_{-\\infty}^{\\infty} \\frac{A}{2}\\big[\\delta(f - f_0) + \\delta(f + f_0)\\big] e^{j2\\pi f t}\\, df = \\frac{A}{2}\\big(e^{j2\\pi f_0 t} + e^{-j2\\pi f_0 t}\\big)',
        },
        {
          stepNumber: 2,
          title: 'Applying Euler’s Formula to Recover the Real Time Waveform',
          explanation: 'Combine the positive- and negative-frequency rotating phasors using cos(θ) = (e^{jθ} + e^{-jθ})/2.',
          latex: 'x(t) = A \\cos(2\\pi f_0 t)',
        },
      ],
      visualExplanationNote:
        'Toggle between Sine, Square, Triangle, and Pulse waveforms below to watch how sharp edges add higher-frequency components X(f) in the FFT spectrum that recombine to form x(t).',
      simulation: {
        id: 'sim-ch1-waveforms',
        title: 'Waveform & Power Explorer',
        description: 'Inspect time-domain amplitude, duty cycle, and exact FFT harmonic spectrum.',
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
          system: 'Digital Clock Distribution & Line Coding',
          role: 'Square and rectangular pulse trains synchronize transceivers and carry NRZ/RZ bitstreams.',
        },
        {
          system: 'RF Local Oscillators',
          role: 'High-purity sinusoidal oscillators mix baseband signals up to microwave carrier bands.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-1',
          title: 'Reconstructing a Cosine Signal from Its Spectrum X(f)',
          problemStatement: 'A frequency spectrum contains two symmetric impulses at ±500 Hz with weight 3 V each: X(f) = 3δ(f − 500) + 3δ(f + 500). Find the time-domain signal x(t).',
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
      ],
      misconceptions: [
        {
          id: 'misc-ch1-1',
          myth: 'Negative frequencies in X(f) represent unphysical negative cycles per second.',
          reality: 'Negative frequencies appear because real cosines require conjugate pairs e^{+j2πft} and e^{-j2πft} spinning in opposite directions so imaginary components cancel identically.',
          engineeringConsequence: 'Omitting negative frequencies in the Inverse Fourier Transform produces a complex signal instead of the true real voltage x(t).',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-1',
          prompt: 'Use x(t) = ∫ X(f) e^{j2πft} df to find x(t) when X(f) = j2[δ(f + 100) − δ(f − 100)].',
          hint: 'Evaluate at f = -100 and f = +100 and apply sin(θ) = (e^{jθ} - e^{-jθ})/(2j).',
          solutionSummary: 'x(t) = 4 sin(2π · 100 t).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-1',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-1',
          type: 'conceptual',
          prompt: 'In the time-domain synthesis equation x(t) = ∫_{-∞}^{∞} X(f) e^{j2πft} df, what does X(f) represent?',
          options: [
            'The instantaneous time-domain derivative dx/dt',
            'The complex spectral weight (amplitude and phase) at frequency f',
            'The sampling interval Ts of an analog-to-digital converter',
            'Only the positive-frequency envelope of x(t)',
          ],
          correctIndex: 1,
          explanation: 'X(f) specifies the magnitude and phase weight assigned to each frequency component f before integrating across (−∞, +∞) to reconstruct x(t).',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Continuous signals x(t) are discretized by sampling x[n] = x(nTs).',
        'The Inverse Fourier Transform x(t) = ∫ X(f) e^{j2πft} df reconstructs time waveforms from frequency components X(f).',
        'Conjugate positive and negative frequencies combine via Euler’s identity to form real signals.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch1-topic-2',
      slug: 'fourier-series-and-gibbs',
      chapterId: 'dc-ch1',
      order: 2,
      title: 'Fourier Series, Harmonics & Gibbs Phenomenon',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Any finite-power periodic signal can be synthesized as a weighted sum of harmonically related sinusoids. However, truncating a Fourier series at N harmonics near a jump discontinuity produces a persistent ~9% overshoot known as the Gibbs phenomenon.',
      objectives: [
        {
          id: 'ch1-t2-obj1',
          code: 'LO-1.2a',
          statement: 'Compute trigonometric and exponential Fourier coefficients for periodic signals.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t2-obj2',
          code: 'LO-1.2b',
          statement: 'Explain why increasing harmonic count N narrows Gibbs ringing width without eliminating the ~8.95% peak overshoot.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Orthogonality of sinusoids', 'Topic 1.1 Waveforms'],
      concepts: [
        {
          id: 'ch1-c2',
          title: 'Harmonic Decomposition & Gibbs Overshoot',
          summary: 'Odd-symmetric square waves contain only odd harmonics decaying as 1/n, whereas continuous triangle waves decay much faster as 1/n².',
          whyItExists: 'Channel bandwidth limits how many harmonics survive transmission; knowing harmonic roll-off predicts distortion.',
          howItWorks: 'Truncating the series at harmonic N acts like convolving the ideal waveform with a Dirichlet kernel (sinc-like pulse), creating ringing near sharp edges.',
          keyTakeaways: [
            'Faster waveform continuity produces faster harmonic roll-off (1/n² vs 1/n).',
            'Gibbs overshoot approaches ~8.95% of the step jump regardless of how large N becomes.',
            'Parseval’s theorem guarantees total time power equals sum of harmonic powers.',
          ],
        },
      ],
      theoryParagraphs: [
        'Fourier’s theorem states that a periodic signal x(t) with period T0 = 1/f0 satisfying the Dirichlet conditions equals a discrete sum of complex exponentials at integer multiples n f0. Symmetry immediately simplifies coefficients: odd functions contain only sine terms, while half-wave symmetric signals (such as symmetric square and triangle waves) eliminate all even harmonics.',
        'When a square wave is reconstructed using a finite number of harmonics N, the truncated sum exhibits oscillatory ripples near each vertical transition. As N increases, the ripples compress closer to the discontinuity, but the peak overshoot converges to ≈ 0.0895 × (step height)—roughly 18% of peak amplitude A for a symmetric ±A square wave.',
      ],
      equations: [
        {
          id: 'eq-fourier-series',
          name: 'Exponential Fourier Series',
          latex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{j 2\\pi n f_0 t}, \\quad c_n = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} x(t) e^{-j 2\\pi n f_0 t}\\, dt',
          variables: [
            { symbol: 'c_n', meaning: 'Complex harmonic coefficient of order n', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental frequency', unit: 'Hz' },
          ],
          assumptions: ['x(t) is periodic and satisfies Dirichlet conditions'],
          physicalInterpretation: 'Decomposes any periodic waveform into discrete phasors spinning at multiples of f0.',
        },
        {
          id: 'eq-square-series',
          name: 'Square Wave Harmonic Expansion',
          latex: 'x_{\\text{sq}}(t) = \\frac{4A}{\\pi} \\sum_{k=1}^{N} \\frac{\\sin\\big(2\\pi (2k-1) f_0 t\\big)}{2k-1}',
          variables: [
            { symbol: 'N', meaning: 'Number of odd harmonic terms included' },
            { symbol: 'A', meaning: 'Square wave peak amplitude', unit: 'V' },
          ],
          assumptions: ['Zero-mean odd-symmetric square wave'],
          physicalInterpretation: 'Shows 1/(2k-1) slow harmonic decay responsible for Gibbs ringing.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Parseval’s Power Identity',
          explanation: 'Substitute the exponential Fourier series into the average power integral and apply orthogonality.',
          latex: 'P_x = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} |x(t)|^2 dt = \\sum_{n=-\\infty}^{\\infty} |c_n|^2',
        },
      ],
      visualExplanationNote:
        'Explore the Complex Fourier Series lab below: select Sine, Square, Triangle, or Periodic Pulse, vary f0, duty cycle, and harmonic order N, and inspect the complex c_n coefficient table alongside separate two-sided Magnitude |c_n| and Phase ∠c_n spectra in Hz.',
      simulation: {
        id: 'sim-ch1-gibbs',
        title: 'Complex Fourier Series & Two-Sided Spectrum Lab',
        description: 'Synthesize periodic signals via complex coefficients c_n and inspect separate two-sided |c_n| and ∠c_n spectra.',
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
      ],
      workedExamples: [
        {
          id: 'ex-ch1-2',
          title: 'Fraction of Square Wave Power in First 3 Odd Harmonics',
          problemStatement: 'For a ±1 V square wave, what percentage of total power (1 W) is captured by harmonics n = 1, 3, and 5?',
          given: ['A = 1 V', 'P_total = 1 W', 'Bn = 4/(n*pi)'],
          steps: [
            {
              label: 'Compute power per odd harmonic Pn = Bn² / 2',
              mathLatex: 'P_1 = \\frac{(4/\\pi)^2}{2} = 0.8106,\\; P_3 = \\frac{0.8106}{9} = 0.0901,\\; P_5 = \\frac{0.8106}{25} = 0.0324',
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
      ],
      misconceptions: [
        {
          id: 'misc-ch1-2',
          myth: 'Adding more Fourier terms N eventually eliminates the overshoot peak at a square-wave step.',
          reality: 'The peak overshoot never vanishes—it stabilizes at ~8.95% of the jump size (Gibbs phenomenon) and only narrows in duration.',
          engineeringConsequence: 'Brick-wall low-pass filters in communication receivers inevitably introduce ringing on sharp pulse edges.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-2',
          prompt: 'Verify why a symmetric triangle wave has 1/n² harmonic amplitude decay compared to 1/n for a square wave.',
          hint: 'A triangle wave is the integral of a square wave; integration multiplies Fourier coefficients by 1/(j 2π n f0).',
          solutionSummary: 'Integrating a 1/n spectrum yields 1/n², concentrating 98.6% of triangle power in the fundamental alone.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-2',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-2',
          type: 'conceptual',
          prompt: 'As the number of harmonics N increases toward infinity in a truncated Fourier series of an ideal square wave, what happens to the Gibbs overshoot peak?',
          options: [
            'It shrinks smoothly to 0%',
            'It grows linearly with N',
            'It remains at ~8.95% of the step jump while narrowing in width',
            'It shifts to the midpoint of the flat top',
          ],
          correctIndex: 2,
          explanation: 'Gibbs phenomenon causes an irreducible ~8.95% step overshoot whose width scales inversely with N.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Fourier series decomposes periodic signals into discrete harmonic frequencies n f0.',
        'Parseval’s theorem connects time-domain power to squared harmonic magnitudes.',
        'Gibbs ringing demonstrates the fundamental trade-off between sharp edges and spectral truncation.',
      ],
      references: [
        { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
      ],
    },
    {
      id: 'ch1-topic-3',
      slug: 'fourier-transforms-and-spectrum',
      chapterId: 'dc-ch1',
      order: 3,
      title: 'Fourier Transforms & Harmonic Analysis',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'While Fourier series handle periodic signals, real information signals—voice, video, data packets—are aperiodic. The Fourier transform extends spectral analysis to continuous frequencies, establishing the fundamental inverse relationship between pulse duration and bandwidth.',
      objectives: [
        {
          id: 'ch1-t3-obj1',
          code: 'LO-1.3a',
          statement: 'Compute the continuous Fourier transform of rectangular pulses and sinusoids.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t3-obj2',
          code: 'LO-1.3b',
          statement: 'Explain time-frequency scaling: compressing a pulse in time expands its spectrum in frequency.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 1.2 Fourier Series'],
      concepts: [
        {
          id: 'ch1-c3',
          title: 'Time-Bandwidth Reciprocity',
          summary: 'A rectangular pulse of width τ transforms into a sinc function τ sinc(fτ) whose first spectral null occurs at 1/τ.',
          whyItExists: 'Higher data rates require shorter symbol durations τ, which directly consumes larger RF channel bandwidth.',
          howItWorks: 'Fourier duality states that x(at) transforms to (1/|a|) X(f/a). Narrowing time stretches frequency.',
          keyTakeaways: [
            'Zero-crossing bandwidth of a rectangular pulse of width τ is B = 1/τ Hz.',
            'Energy spectral density |X(f)|² maps how signal energy distributes across frequency.',
            'FFT provides a fast O(N log N) numerical realization of spectral analysis.',
          ],
        },
      ],
      theoryParagraphs: [
        'Taking the period T0 to infinity turns discrete harmonic spacing Δf = 1/T0 into a continuous frequency variable f, yielding the Fourier Transform pair X(f) and x(t). Energy signals—pulses and finite-duration bursts—possess finite energy E = ∫ |x(t)|² dt = ∫ |X(f)|² df by Rayleigh’s energy theorem.',
        'One of the deepest laws in communications engineering is time-bandwidth duality: a narrow pulse in time requires a wide spread of frequencies to construct, whereas a pure long-duration sinusoid collapses to Dirac impulses at ±fc.',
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
          assumptions: ['x(t) is absolutely integrable (energy signal) or admits generalized transforms'],
          physicalInterpretation: 'Maps temporal behavior into amplitude and phase weightings across continuous frequencies.',
        },
        {
          id: 'eq-rect-sinc',
          name: 'Rectangular Pulse Transform',
          latex: '\\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau) = \\tau\\frac{\\sin(\\pi f \\tau)}{\\pi f \\tau}',
          variables: [
            { symbol: '\\tau', meaning: 'Pulse duration', unit: 's' },
          ],
          assumptions: ['Unit-height rectangular pulse centered at t = 0'],
          physicalInterpretation: 'First null bandwidth is 1/τ Hz; halving pulse duration doubles required channel bandwidth.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Transform of a Rectangular Pulse',
          explanation: 'Integrate exp(-j2πft) from -τ/2 to +τ/2 and apply Euler’s sine identity.',
          latex: 'X(f) = \\int_{-\\tau/2}^{\\tau/2} e^{-j 2\\pi f t}\\, dt = \\frac{e^{j\\pi f\\tau} - e^{-j\\pi f\\tau}}{j 2\\pi f} = \\tau \\frac{\\sin(\\pi f\\tau)}{\\pi f\\tau}',
        },
      ],
      visualExplanationNote:
        'Explore the non-periodic single-pulse Fourier Transform below: switch between Rectangular and Triangular single pulses, adjust pulse width τ and time shift t0, and observe all 5 plots—x(t), Re{X(f)}, Im{X(f)}, |X(f)|, and ∠X(f)—across positive and negative frequencies.',
      simulation: {
        id: 'sim-ch1-fft',
        title: 'Continuous Fourier Transform (Single Non-Periodic Pulses)',
        description: 'Analyze isolated single Rectangular and Triangular pulses across Re{X(f)}, Im{X(f)}, |X(f)|, and ∠X(f).',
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
          system: 'Radar Range Resolution',
          role: 'Shorter radar pulses provide finer spatial resolution ΔR = cτ/2 at the expense of wider receiver RF bandwidth.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-3',
          title: 'First-Null Bandwidth of a Microsecond Pulse',
          problemStatement: 'A radar transmits a rectangular baseband pulse of duration τ = 2 μs. Find its first-null bandwidth.',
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
      ],
      misconceptions: [
        {
          id: 'misc-ch1-3',
          myth: 'A finite-duration signal can also be strictly bandlimited in frequency.',
          reality: 'No non-zero signal can be simultaneously time-limited and strictly bandlimited; narrowing time inevitably widens spectral tails.',
          engineeringConsequence: 'Practical digital systems use raised-cosine pulse shaping instead of rectangular pulses to control out-of-band interference.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-3',
          prompt: 'If a bit duration is reduced from 1 ms to 250 μs, by what factor does the null bandwidth increase?',
          hint: 'Use B = 1/τ.',
          solutionSummary: 'Bandwidth increases by a factor of 4 (from 1 kHz to 4 kHz).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-3',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-3',
          type: 'numerical',
          prompt: 'A baseband rectangular pulse has duration τ = 0.5 ms. Where does the first spectral null occur?',
          options: ['500 Hz', '1 kHz', '2 kHz', '4 kHz'],
          correctIndex: 2,
          explanation: 'The first null of sinc(fτ) occurs at f = 1/τ = 1 / 0.0005 s = 2000 Hz = 2 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Fourier transform generalizes spectral decomposition to aperiodic energy signals.',
        'Time compression causes frequency expansion (B ∝ 1/τ).',
        'Modulation shifts baseband spectra up to ±fc via the frequency-shift property.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch1-topic-4',
      slug: 'hilbert-analytic-and-iq',
      chapterId: 'dc-ch1',
      order: 4,
      title: 'Hilbert Transforms, Analytic Signals & I/Q Representation',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 25,
      introduction:
        'Passband RF signals oscillate at megahertz or gigahertz carriers, making direct simulation and DSP processing expensive. By combining a real signal with its 90°-phase-shifted Hilbert transform, we construct the analytic signal and extract its slow baseband complex envelope I(t) + jQ(t).',
      objectives: [
        {
          id: 'ch1-t4-obj1',
          code: 'LO-1.4a',
          statement: 'Define the Hilbert transform as a -90° phase shifter and compute the analytic signal z(t) = x(t) + j x̂(t).',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t4-obj2',
          code: 'LO-1.4b',
          statement: 'Express any bandpass signal in terms of its complex envelope z̃(t) = I(t) + jQ(t).',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 1.3 Fourier Transforms', 'Complex exponentials'],
      concepts: [
        {
          id: 'ch1-c4',
          title: 'Analytic Signal & Complex Baseband Equivalence',
          summary: 'The analytic signal suppresses negative frequencies, allowing instant extraction of signal envelope |z(t)| and baseband In-phase (I) / Quadrature (Q) components.',
          whyItExists: 'Digital transceivers and SSB modulators rely on Hilbert quadrature splitting and I/Q baseband processing.',
          howItWorks: 'Multiplying X(f) by -j sgn(f) shifts every positive frequency by -90°. Adding j x̂(t) cancels all negative frequencies.',
          keyTakeaways: [
            'Hilbert transform of cos(ωt) is sin(ωt); Hilbert transform of sin(ωt) is -cos(ωt).',
            'Magnitude |z(t)| equals the exact instantaneous envelope of an AM or bandpass signal.',
            'I(t) and Q(t) fully capture amplitude and phase modulation at baseband sampling rates.',
          ],
        },
      ],
      theoryParagraphs: [
        'A real passband signal s(t) always exhibits Hermitian symmetry in frequency: positive frequencies mirror negative frequencies. In the frequency domain, the Hilbert transform multiplies the spectrum by H(f) = -j sgn(f), acting as an ideal all-pass -90° phase shifter for f > 0 and +90° for f < 0.',
        'Forming the analytic signal z(t) = s(t) + j ŝ(t) cancels all negative-frequency content and doubles positive frequencies. Frequency-translating z(t) down by the carrier frequency fc produces the complex envelope z̃(t) = z(t) exp(-j 2π fc t) = I(t) + j Q(t), from which the real passband waveform is recovered via s(t) = Re{ z̃(t) exp(j 2π fc t) }.',
      ],
      equations: [
        {
          id: 'eq-hilbert',
          name: 'Hilbert Transform Frequency Response',
          latex: '\\hat{X}(f) = -j\\,\\text{sgn}(f)\\, X(f), \\quad \\hat{x}(t) = \\frac{1}{\\pi} \\int_{-\\infty}^{\\infty} \\frac{x(\\tau)}{t - \\tau}\\, d\\tau',
          variables: [
            { symbol: '\\hat{x}(t)', meaning: 'Hilbert transform of x(t)', unit: 'V' },
            { symbol: '\\text{sgn}(f)', meaning: 'Signum function (+1 for f>0, -1 for f<0)' },
          ],
          assumptions: ['Cauchy principal value integral'],
          physicalInterpretation: 'Ideal wideband 90-degree phase quadrature network.',
        },
        {
          id: 'eq-iq-envelope',
          name: 'Analytic Signal & I/Q Complex Envelope',
          latex: 'z(t) = x(t) + j\\hat{x}(t) = \\tilde{z}(t) e^{j 2\\pi f_c t} = \\big(I(t) + j Q(t)\\big) e^{j 2\\pi f_c t}',
          variables: [
            { symbol: 'z(t)', meaning: 'Analytic (pre-envelope) signal' },
            { symbol: 'I(t)', meaning: 'In-phase baseband component' },
            { symbol: 'Q(t)', meaning: 'Quadrature baseband component' },
          ],
          assumptions: ['Carrier frequency fc exceeds message bandwidth'],
          physicalInterpretation: 'Separates fast carrier oscillation exp(j2πfct) from slow information trajectory I(t) + jQ(t).',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Recovering Real Passband Waveform from I and Q',
          explanation: 'Take the real part of (I(t) + jQ(t))(cos ωct + j sin ωct).',
          latex: 's(t) = \\text{Re}\\{\\tilde{z}(t) e^{j 2\\pi f_c t}\\} = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)',
        },
      ],
      visualExplanationNote:
        'Compare Sine, Triangle, Single Rectangular Pulse, and Periodic Square waves in the Hilbert Transform lab below—observe the −90° positive-frequency phase shift and compare original vs. transformed magnitude and phase spectra across ±f.',
      simulation: {
        id: 'sim-ch1-iq',
        title: 'Hilbert Transform & Two-Sided Spectral Phase Lab',
        description: 'Inspect x(t), its Hilbert transform x̂(t), analytic envelope |z(t)|, and Original vs. Transformed two-sided magnitude & phase spectra.',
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
          role: 'Every modern SDR transceiver operates on complex I/Q samples at baseband before quadrature upconversion.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-4',
          title: 'Complex Envelope of a Pure AM Signal',
          problemStatement: 'Find I(t), Q(t), and |z̃(t)| for s(t) = Ac[1 + μ cos(2πfm t)] cos(2πfc t) with μ ≤ 1.',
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
      ],
      misconceptions: [
        {
          id: 'misc-ch1-4',
          myth: 'I(t) and Q(t) represent two completely separate physical antennas.',
          reality: 'I and Q are orthogonal mathematical projections (cosine and sine carrier components) combined onto a single physical RF signal.',
          engineeringConsequence: 'If the receiver local oscillator drifts in phase by θ, I and Q leak into each other via a rotation matrix.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-4',
          prompt: 'Show that the Hilbert transform applied twice yields -x(t) for signals with zero DC component.',
          hint: 'Multiply H(f) = -j sgn(f) by itself.',
          solutionSummary: '(-j sgn(f))² = -1 for all f ≠ 0, representing a total 180° phase inversion.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-4',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-4',
          type: 'conceptual',
          prompt: 'What effect does forming the analytic signal z(t) = x(t) + j x̂(t) have on the frequency spectrum of a real signal x(t)?',
          options: [
            'It doubles negative frequencies and eliminates positive frequencies',
            'It cancels all negative-frequency components (Z(f) = 0 for f < 0) and doubles positive frequencies',
            'It leaves both negative and positive frequencies completely unchanged',
            'It removes the fundamental frequency and keeps only odd harmonics',
          ],
          correctIndex: 1,
          explanation: 'Because H(f) = −j sgn(f), multiplying by j adds +1 for f > 0 and −1 for f < 0, doubling positive frequencies and zeroing all f < 0.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Hilbert transform implements a wideband -90° phase shift for f > 0 and +90° for f < 0.',
        'Analytic signals eliminate negative frequencies while preserving spectral magnitude for f > 0.',
        'I/Q baseband representation decomposes bandpass waveforms into orthogonal In-phase and Quadrature components.',
      ],
      references: [
        { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
      ],
    },
  ],
};
