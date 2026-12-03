import type { ChapterModule } from '../../types/curriculum';

export const chapter1Signals: ChapterModule = {
  id: 'dc-ch1',
  subjectId: 'digital-communications',
  number: 1,
  slug: 'signals-and-signal-analysis',
  title: 'Signals and Signal Analysis',
  subtitle:
    'Time-domain waveforms, Fourier series, Gibbs overshoot, Hilbert transforms, and In-Phase / Quadrature (I/Q) signals',
  status: 'published',
  version: '1.0.0',
  milestone: 'Milestone 1–2 Foundation',
  difficulty: 'foundational',
  description:
    'Learn how engineers measure, break down, and analyze communication waveforms in both time and frequency, ending with modern baseband I/Q signal representation.',
  prerequisites: ['Basic calculus (integration and derivatives)', 'Complex numbers and Euler’s formula', 'Basic circuit voltages'],
  objectives: [
    {
      id: 'ch1-obj-1',
      code: 'LO-1.1',
      statement: 'Tell the difference between continuous-time and discrete-time signals, and measure sine, triangle, square, and pulse waves.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch1-obj-2',
      code: 'LO-1.2',
      statement: 'Break periodic signals into Fourier series harmonics and explain why Gibbs overshoot appears at sharp steps.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-obj-3',
      code: 'LO-1.3',
      statement: 'Use the Fourier transform to connect pulse width in time to signal bandwidth in frequency.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch1-obj-4',
      code: 'LO-1.4',
      statement: 'Build the analytic signal using the Hilbert transform and read In-Phase (I) and Quadrature (Q) baseband paths.',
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
        'Every communication link starts with a changing voltage, current, or radio wave over time. By studying basic shapes—sine, triangle, square, and pulse waves—you learn how both message signals and high-frequency carrier waves carry information.',
      objectives: [
        {
          id: 'ch1-t1-obj1',
          code: 'LO-1.1a',
          statement: 'Compare continuous-time x(t) signals with sampled discrete-time x[n] = x(nTs) sequences.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch1-t1-obj2',
          code: 'LO-1.1b',
          statement: 'Calculate average power and Root Mean Square (RMS) voltage for sine, square, triangle, and pulse waves.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Basic trigonometry', 'Direct Current (DC) and Alternating Current (AC) voltage basics'],
      concepts: [
        {
          id: 'ch1-c1',
          title: 'Continuous-Time vs. Discrete-Time Signals',
          summary:
            'A continuous-time signal has a value at every moment in time. A discrete-time signal only keeps values taken at regular sampling steps Ts.',
          whyItExists:
            'Radio waves travel through air as continuous waves, while modern Digital Signal Processing (DSP) chips can only compute on lists of sampled numbers.',
          howItWorks:
            'An Analog-to-Digital Converter (ADC) measures x(t) every Ts seconds to create x[n] = x(n / fs). As long as the sample rate fs is more than twice the highest signal frequency (the Nyquist rule), no information is lost.',
          keyTakeaways: [
            'Linear Time-Invariant (LTI) filters keep sine wave frequencies unchanged and only adjust their height and timing (phase).',
            'Square and pulse waves have sharp vertical edges, so they need much wider channel bandwidth.',
            'Pulse duty cycle d = τ / T controls both the DC level and where spectral zeros occur.',
          ],
        },
      ],
      theoryParagraphs: [
        'A continuous-time signal x(t) gives a voltage or value for every instant t. When an Analog-to-Digital Converter (ADC) samples it at rate fs = 1/Ts, the signal becomes a numbered list x[n] = x(nTs). In communication links, sine waves A cos(2πft + φ) make ideal carrier waves because simple linear filters never create new frequencies out of a pure sine wave.',
        'Non-sine periodic waves—such as square waves (used for digital clocks and Non-Return-to-Zero, or NRZ, data pulses), triangle waves (used in sweep generators), and rectangular pulse trains—are everyday engineering test signals. Their shape in time directly determines how wide their spectrum spreads in frequency.',
      ],
      equations: [
        {
          id: 'eq-sinusoid',
          name: 'General Sinusoidal Signal',
          latex: 'x(t) = A \\cos(2\\pi f_0 t + \\phi) + V_{\\text{dc}}',
          variables: [
            { symbol: 'A', meaning: 'Peak AC wave height (amplitude)', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental frequency (cycles per second)', unit: 'Hz' },
            { symbol: '\\phi', meaning: 'Starting phase angle offset', unit: 'rad' },
            { symbol: 'V_{\\text{dc}}', meaning: 'Constant Direct Current (DC) voltage offset', unit: 'V' },
          ],
          assumptions: ['Amplitude, frequency, and phase stay constant over time'],
          physicalInterpretation: 'Describes a pure single-tone wave whose AC energy sits at one frequency f0.',
        },
        {
          id: 'eq-avg-power',
          name: 'Normalized Average Power of a Periodic Signal',
          latex: 'P_x = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} |x(t)|^2 \\, dt = V_{\\text{rms}}^2',
          variables: [
            { symbol: 'T_0', meaning: 'One full repeat period (1 / f0)', unit: 's' },
            { symbol: 'P_x', meaning: 'Normalized average power (into a 1 Ω load)', unit: 'W' },
          ],
          assumptions: ['The signal repeats every T0 seconds with finite power'],
          physicalInterpretation: 'Measures the average heating power delivered by the waveform.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Average Power of a Zero-Mean Sine Wave',
          explanation: 'Square the sine wave and replace cos²(θ) with (1 + cos(2θ))/2. The double-frequency cosine averages to zero over one full period.',
          latex: 'P_x = \\frac{1}{T_0} \\int_0^{T_0} A^2 \\cos^2(2\\pi f_0 t)\\, dt = \\frac{A^2}{2T_0} \\int_0^{T_0} (1 + \\cos(4\\pi f_0 t))\\, dt = \\frac{A^2}{2}',
        },
        {
          stepNumber: 2,
          title: 'Average Power of a Triangle Wave',
          explanation: 'Because all four quarters of a triangle wave have identical energy, integrate the ramp x(t) = 4At / T0 over one quarter-period and multiply by 4.',
          latex: 'P_{\\text{tri}} = \\frac{4}{T_0} \\int_0^{T_0/4} \\left(\\frac{4A t}{T_0}\\right)^2 dt = \\frac{A^2}{3}',
        },
      ],
      visualExplanationNote:
        'Switch between Sine, Square, Triangle, and Pulse below. Watch how sharper edges create taller high-frequency lines in the frequency chart while keeping the main frequency f0 fixed.',
      simulation: {
        id: 'sim-ch1-waveforms',
        title: 'Waveform & Power Explorer',
        description: 'Inspect waveform height over time, pulse duty cycle, and exact frequency lines.',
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
          system: 'Digital Clocks & Data Lines',
          role: 'Square and rectangular pulses keep chips synchronized and carry binary bits across circuit boards.',
        },
        {
          system: 'Radio Frequency (RF) Local Oscillators',
          role: 'Clean sine wave oscillators shift low-frequency messages up to high-frequency radio bands.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-1',
          title: 'Comparing Sine vs. Triangle Power',
          problemStatement: 'A lab signal generator outputs a 6 V peak signal centered at 0 V at 1 kHz. Compare its average power (into 1 Ω) when set to Sine versus Triangle.',
          given: ['Peak voltage A = 6 V', 'Frequency f0 = 1000 Hz', 'DC offset Vdc = 0 V'],
          steps: [
            {
              label: 'Calculate average power for the Sine wave',
              mathLatex: 'P_{\\text{sine}} = \\frac{A^2}{2} = \\frac{36}{2} = 18\\text{ W}',
              explanation: 'A sine wave carries half of its peak squared voltage as average power.',
            },
            {
              label: 'Calculate average power for the Triangle wave',
              mathLatex: 'P_{\\text{tri}} = \\frac{A^2}{3} = \\frac{36}{3} = 12\\text{ W}',
              explanation: 'A triangle wave spends more time near 0 V than a sine wave, so its average power is lower for the same peak.',
            },
          ],
          finalAnswer: 'Sine: 18 W (Vrms = 4.24 V); Triangle: 12 W (Vrms = 3.46 V).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-1',
          myth: 'Two signals with the same peak voltage A and frequency f0 always carry the same power.',
          reality: 'Power depends on the whole waveform shape: square waves deliver A², sine waves A²/2, and triangle waves A²/3.',
          engineeringConsequence: 'Amplifiers sized only for sine waves can overheat or distort when driven by square or rectangular pulses of the same peak.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-1',
          prompt: 'Find the DC average voltage and total average power of a pulse train that stays at 5 V for 25% of the time and 0 V for 75% of the time.',
          hint: 'Multiply the height by the active time fraction (0.25) for DC, and multiply 5² by 0.25 for average power.',
          solutionSummary: 'Vdc = 1.25 V; P_total = (5^2) * 0.25 = 6.25 W.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-1',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-1',
          type: 'numerical',
          prompt: 'What is the normalized average power (into 1 Ω) of a symmetric square wave switching between +4 V and -4 V?',
          options: ['4 W', '8 W', '12 W', '16 W'],
          correctIndex: 3,
          explanation: 'Because |x(t)|² is always (+4)² = (-4)² = 16 V² at every instant, the average power is 16 W.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Continuous signals x(t) become discrete sequences x[n] = x(nTs) when sampled.',
        'Pure sine waves contain one frequency; square, triangle, and pulse waves contain many harmonics.',
        'Wave shape and duty cycle directly determine average signal power.',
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
        'Any repeating signal can be built by adding together sine waves at integer multiples (harmonics) of its main frequency. However, stopping that sum at N terms near a sharp vertical step leaves a ~9% corner spike called the Gibbs phenomenon.',
      objectives: [
        {
          id: 'ch1-t2-obj1',
          code: 'LO-1.2a',
          statement: 'Compute Fourier series coefficients that describe the strength of each harmonic in a periodic wave.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t2-obj2',
          code: 'LO-1.2b',
          statement: 'Explain why adding more harmonics narrows Gibbs ripples without removing the ~8.95% peak overshoot.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Sine and cosine orthogonality', 'Topic 1.1 Waveforms'],
      concepts: [
        {
          id: 'ch1-c2',
          title: 'Harmonic Building Blocks & Gibbs Overshoot',
          summary: 'Square waves have odd harmonics that shrink slowly as 1/n. Smooth triangle waves have no jumps, so their harmonics shrink much faster as 1/n².',
          whyItExists: 'Real wires and radio channels cut off high frequencies. Knowing how fast harmonics drop tells us how distorted a pulse will become.',
          howItWorks: 'Cutting off harmonics above order N blurs sharp edges in time and creates ripples next to every sudden jump.',
          keyTakeaways: [
            'Smoother waveforms lose high harmonics faster (1/n² instead of 1/n).',
            'Gibbs overshoot stays near ~8.95% of the jump height even when N gets very large.',
            'Parseval’s theorem guarantees total time power equals the sum of all harmonic powers.',
          ],
        },
      ],
      theoryParagraphs: [
        'Fourier’s theorem shows that a repeating signal x(t) with period T0 = 1/f0 equals a sum of sine waves (or complex exponentials) at frequencies n·f0. Signal symmetry gives shortcuts: symmetric ±A square and triangle waves have zero even harmonics, leaving only odd multiples 1, 3, 5, and so on.',
        'When we rebuild a square wave using only the first N harmonics, ripples appear near every vertical edge. Adding more harmonics squeezes those ripples closer to the step edge, but the tallest overshoot spike stays fixed at about 8.95% of the total jump height (roughly 18% of peak A for a ±A square wave).',
      ],
      equations: [
        {
          id: 'eq-fourier-series',
          name: 'Exponential Fourier Series',
          latex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{j 2\\pi n f_0 t}, \\quad c_n = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} x(t) e^{-j 2\\pi n f_0 t}\\, dt',
          variables: [
            { symbol: 'c_n', meaning: 'Weight of the n-th harmonic frequency component', unit: 'V' },
            { symbol: 'f_0', meaning: 'Fundamental repeat frequency', unit: 'Hz' },
          ],
          assumptions: ['x(t) repeats every T0 seconds and is physically well-behaved'],
          physicalInterpretation: 'Breaks a periodic wave into spinning frequency components at integer multiples of f0.',
        },
        {
          id: 'eq-square-series',
          name: 'Square Wave Harmonic Expansion',
          latex: 'x_{\\text{sq}}(t) = \\frac{4A}{\\pi} \\sum_{k=1}^{N} \\frac{\\sin\\big(2\\pi (2k-1) f_0 t\\big)}{2k-1}',
          variables: [
            { symbol: 'N', meaning: 'Number of odd sine terms added together' },
            { symbol: 'A', meaning: 'Peak square wave voltage', unit: 'V' },
          ],
          assumptions: ['Zero-mean odd-symmetric ±A square wave'],
          physicalInterpretation: 'Shows the slow 1/(2k-1) decay that causes Gibbs overshoot when N is finite.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Parseval’s Power Identity',
          explanation: 'Plug the Fourier series into the average power integral. Cross terms between different harmonics average to zero, leaving just the sum of squared weights.',
          latex: 'P_x = \\frac{1}{T_0} \\int_{-T_0/2}^{T_0/2} |x(t)|^2 dt = \\sum_{n=-\\infty}^{\\infty} |c_n|^2',
        },
      ],
      visualExplanationNote:
        'Raise the Harmonic Count N slider below on a Square wave. Watch the dashed Fourier curve follow the square corners more tightly while keeping small ~18% corner ears.',
      simulation: {
        id: 'sim-ch1-gibbs',
        title: 'Fourier Series & Gibbs Phenomenon Lab',
        description: 'Compare an exact square or triangle wave against its N-harmonic Fourier sum.',
        presetMode: 'fourier-gibbs',
        defaultParams: {
          waveform: 'square',
          frequencyHz: 32,
          amplitude: 1.0,
          harmonicsCount: 5,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'High-Speed Circuit Boards & Cables',
          role: 'Cables remove high harmonics, rounding off crisp digital square pulses and causing adjacent bits to blur together (Inter-Symbol Interference, or ISI).',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-2',
          title: 'Power Inside the First 3 Odd Harmonics of a Square Wave',
          problemStatement: 'For a ±1 V square wave (total power 1 W), what percentage of power sits inside harmonics n = 1, 3, and 5?',
          given: ['A = 1 V', 'Total power = 1 W', 'Harmonic peaks Bn = 4/(n·π)'],
          steps: [
            {
              label: 'Find the power in each odd harmonic using Pn = Bn² / 2',
              mathLatex: 'P_1 = \\frac{(4/\\pi)^2}{2} = 0.8106,\\; P_3 = \\frac{0.8106}{9} = 0.0901,\\; P_5 = \\frac{0.8106}{25} = 0.0324',
              explanation: 'Harmonic power drops rapidly as 1/n².',
            },
            {
              label: 'Add the first three harmonic powers together',
              mathLatex: 'P_{1+3+5} = 0.8106 + 0.0901 + 0.0324 = 0.9331\\text{ W (93.31\\%)}',
              explanation: 'Over 93% of a square wave’s power sits inside just the first three odd harmonics.',
            },
          ],
          finalAnswer: '93.31% of the total power is carried by harmonics 1, 3, and 5.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-2',
          myth: 'Adding enough harmonics N makes the overshoot spike at a square edge shrink to zero.',
          reality: 'The overshoot peak never disappears—it settles near ~8.95% of the jump size and simply becomes narrower in time.',
          engineeringConsequence: 'Sharp-cutoff filters in receivers always create small ringing ripples on sharp pulse edges.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-2',
          prompt: 'Explain why a triangle wave’s harmonics shrink as 1/n² instead of 1/n like a square wave.',
          hint: 'A triangle wave is the time integral of a square wave, and integration divides each harmonic by n.',
          solutionSummary: 'Integrating a 1/n spectrum gives 1/n², putting 98.6% of triangle wave power into the first harmonic alone.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-2',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-2',
          type: 'conceptual',
          prompt: 'When you add more and more harmonics N to build a square wave, what happens to the Gibbs overshoot peak?',
          options: [
            'It shrinks smoothly to 0%',
            'It grows taller forever with N',
            'It stays around ~8.95% of the step jump while getting narrower',
            'It moves to the middle of the flat top',
          ],
          correctIndex: 2,
          explanation: 'Gibbs overshoot stays at roughly ~8.95% of the step height; increasing N only squeezes the ripples closer to the step.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Fourier series splits repeating waveforms into harmonics at n·f0.',
        'Parseval’s theorem links time power directly to the sum of harmonic powers.',
        'Gibbs ringing shows the trade-off between sharp time edges and limited bandwidth.',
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
        'Repeating waves use Fourier series, but real data—voice, video, and network packets—does not repeat forever. The Fourier transform maps non-repeating signals into a continuous frequency spectrum and proves a key rule: shorter pulses in time need wider bandwidth in frequency.',
      objectives: [
        {
          id: 'ch1-t3-obj1',
          code: 'LO-1.3a',
          statement: 'Find the Fourier transform of rectangular pulses and pure tones.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t3-obj2',
          code: 'LO-1.3b',
          statement: 'Use time-frequency scaling to show how making a pulse shorter expands its spectrum.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 1.2 Fourier Series'],
      concepts: [
        {
          id: 'ch1-c3',
          title: 'Time-Bandwidth Trade-Off',
          summary: 'A rectangular pulse of duration τ turns into a sinc curve τ·sinc(fτ) in frequency, whose first zero happens at 1/τ.',
          whyItExists: 'Faster data rates use shorter bit times τ, which directly forces the signal to occupy more Radio Frequency (RF) bandwidth.',
          howItWorks: 'Time and frequency are opposites: squeezing a pulse narrower in time stretches its frequency spectrum wider.',
          keyTakeaways: [
            'The first-null bandwidth of a pulse of length τ is B = 1/τ Hz.',
            'Energy spectral density |X(f)|² shows how signal energy spreads across frequency.',
            'The Fast Fourier Transform (FFT) computes discrete spectra quickly in digital hardware.',
          ],
        },
      ],
      theoryParagraphs: [
        'If you stretch a repeating wave’s period T0 out toward infinity, the discrete harmonic lines pack closer together until they merge into a smooth continuous curve X(f)—the Fourier Transform. By Rayleigh’s theorem, the total energy measured in time equals the total energy summed across all frequencies.',
        'One of the most important rules in communications is time-bandwidth reciprocity: short, fast pulses require a wide range of frequencies to form, while a long, steady sine wave sits at a single narrow frequency spike.',
      ],
      equations: [
        {
          id: 'eq-fourier-transform',
          name: 'Continuous Fourier Transform Pair',
          latex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j 2\\pi f t}\\, dt, \\quad x(t) = \\int_{-\\infty}^{\\infty} X(f) e^{j 2\\pi f t}\\, df',
          variables: [
            { symbol: 'X(f)', meaning: 'Frequency spectrum density of x(t)', unit: 'V/Hz' },
            { symbol: 'f', meaning: 'Frequency', unit: 'Hz' },
          ],
          assumptions: ['Signal has finite energy (or uses generalized impulses for sine waves)'],
          physicalInterpretation: 'Translates a signal back and forth between time and frequency.',
        },
        {
          id: 'eq-rect-sinc',
          name: 'Rectangular Pulse Transform',
          latex: '\\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau) = \\tau\\frac{\\sin(\\pi f \\tau)}{\\pi f \\tau}',
          variables: [
            { symbol: '\\tau', meaning: 'Pulse width in time', unit: 's' },
          ],
          assumptions: ['1 V rectangular pulse centered at t = 0'],
          physicalInterpretation: 'The first zero is at 1/τ Hz: cutting pulse width in half doubles the needed bandwidth.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Fourier Transform of a Rectangular Pulse',
          explanation: 'Integrate exp(-j2πft) from -τ/2 to +τ/2 and rewrite the complex exponentials using Euler’s sine identity.',
          latex: 'X(f) = \\int_{-\\tau/2}^{\\tau/2} e^{-j 2\\pi f t}\\, dt = \\frac{e^{j\\pi f\\tau} - e^{-j\\pi f\\tau}}{j 2\\pi f} = \\tau \\frac{\\sin(\\pi f\\tau)}{\\pi f\\tau}',
        },
      ],
      visualExplanationNote:
        'Adjust the Pulse Duty Cycle slider below on a Pulse wave: making the pulse narrower spreads its energy farther out across higher frequencies.',
      simulation: {
        id: 'sim-ch1-fft',
        title: 'Pulse Width & FFT Spectrum Analyzer',
        description: 'Change pulse duty cycle and watch the sinc-shaped frequency envelope widen or narrow.',
        presetMode: 'waveform-explorer',
        defaultParams: {
          waveform: 'pulse',
          frequencyHz: 24,
          amplitude: 1.5,
          harmonicsCount: 15,
          modulationScheme: 'baseband',
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'Radar Distance Resolution',
          role: 'Shorter radar pulses can tell nearby targets apart better (ΔR = cτ/2), but require wider receiver bandwidth.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-3',
          title: 'Bandwidth of a 2-Microsecond Radar Pulse',
          problemStatement: 'A radar sends a rectangular baseband pulse lasting τ = 2 μs. Where is its first spectral zero (null bandwidth)?',
          given: ['τ = 2 × 10⁻⁶ s'],
          steps: [
            {
              label: 'Compute f1 = 1/τ',
              mathLatex: 'f_1 = \\frac{1}{\\tau} = \\frac{1}{2 \\times 10^{-6}\\text{ s}} = 500\\text{ kHz}',
              explanation: 'The main baseband lobe runs from 0 to 500 kHz (1 MHz wide when modulated onto an RF carrier).',
            },
          ],
          finalAnswer: '500 kHz baseband first-null bandwidth.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-3',
          myth: 'A short pulse in time can also fit inside a strictly narrow frequency box.',
          reality: 'No real signal can be strictly finite in both time and frequency at the same time—making a pulse shorter always spreads its spectrum wider.',
          engineeringConsequence: 'Digital radios round off rectangular bit edges using pulse-shaping filters so they do not leak into neighboring channels.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-3',
          prompt: 'If a bit duration shrinks from 1 ms to 250 μs, by what factor does the first-null bandwidth grow?',
          hint: 'Use B = 1/τ.',
          solutionSummary: 'Bandwidth grows 4× wider (from 1 kHz to 4 kHz).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-3',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-3',
          type: 'numerical',
          prompt: 'A baseband rectangular pulse lasts τ = 0.5 ms. At what frequency does its first spectral zero (null) happen?',
          options: ['500 Hz', '1 kHz', '2 kHz', '4 kHz'],
          correctIndex: 2,
          explanation: 'The first zero of sinc(fτ) occurs at f = 1/τ = 1 / 0.0005 s = 2000 Hz = 2 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'The Fourier transform analyzes non-repeating pulses across continuous frequencies.',
        'Compressing a pulse in time expands its spectrum (B ∝ 1/τ).',
        'Modulation shifts a baseband spectrum up to ±fc.',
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
        'Radio carriers vibrate millions or billions of times per second, making direct computer processing very expensive. By pairing a signal with its 90°-shifted Hilbert transform, we form the analytic signal and extract its slow baseband In-Phase (I) and Quadrature (Q) parts.',
      objectives: [
        {
          id: 'ch1-t4-obj1',
          code: 'LO-1.4a',
          statement: 'Use the Hilbert transform as a -90° phase shifter to build the analytic signal z(t) = x(t) + j x̂(t).',
          bloomLevel: 'apply',
        },
        {
          id: 'ch1-t4-obj2',
          code: 'LO-1.4b',
          statement: 'Write any bandpass radio signal using its slow complex envelope I(t) + jQ(t).',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 1.3 Fourier Transforms', 'Complex numbers'],
      concepts: [
        {
          id: 'ch1-c4',
          title: 'Analytic Signal & Complex Baseband I/Q',
          summary: 'The analytic signal removes negative frequencies, letting you directly read the signal envelope |z(t)| and slow I/Q components.',
          whyItExists: 'Almost every modern Software-Defined Radio (SDR) and Single-Sideband (SSB) system works in slow I/Q baseband before shifting up to RF.',
          howItWorks: 'The Hilbert transform shifts positive frequencies by -90°. Adding j·x̂(t) cancels all negative frequencies to zero.',
          keyTakeaways: [
            'The Hilbert transform turns cos(ωt) into sin(ωt), and turns sin(ωt) into -cos(ωt).',
            'The length |z(t)| gives the exact outer envelope of an Amplitude Modulation (AM) or radio wave.',
            'I(t) and Q(t) capture both amplitude and phase changes at low baseband sample rates.',
          ],
        },
      ],
      theoryParagraphs: [
        'A real radio signal always has symmetric positive and negative frequencies. In the frequency domain, the Hilbert transform multiplies the spectrum by -j for f > 0 and +j for f < 0, shifting positive frequencies back by 90 degrees.',
        'Combining x(t) + j x̂(t) creates the analytic signal z(t), which wipes out all negative frequencies. Shifting z(t) down from carrier fc gives the slow complex envelope z̃(t) = I(t) + jQ(t). You can always rebuild the real radio wave using s(t) = I(t)cos(2πfc t) − Q(t)sin(2πfc t).',
      ],
      equations: [
        {
          id: 'eq-hilbert',
          name: 'Hilbert Transform Frequency Response',
          latex: '\\hat{X}(f) = -j\\,\\text{sgn}(f)\\, X(f), \\quad \\hat{x}(t) = \\frac{1}{\\pi} \\int_{-\\infty}^{\\infty} \\frac{x(\\tau)}{t - \\tau}\\, d\\tau',
          variables: [
            { symbol: '\\hat{x}(t)', meaning: '90°-shifted Hilbert transform of x(t)', unit: 'V' },
            { symbol: '\\text{sgn}(f)', meaning: 'Sign function (+1 for f > 0, -1 for f < 0)' },
          ],
          assumptions: ['Cauchy principal value integral around t = τ'],
          physicalInterpretation: 'Acts as an ideal 90-degree phase shifter across all frequencies.',
        },
        {
          id: 'eq-iq-envelope',
          name: 'Analytic Signal & I/Q Complex Envelope',
          latex: 'z(t) = x(t) + j\\hat{x}(t) = \\tilde{z}(t) e^{j 2\\pi f_c t} = \\big(I(t) + j Q(t)\\big) e^{j 2\\pi f_c t}',
          variables: [
            { symbol: 'z(t)', meaning: 'Complex analytic signal' },
            { symbol: 'I(t)', meaning: 'In-phase (cosine) baseband component' },
            { symbol: 'Q(t)', meaning: 'Quadrature (sine) baseband component' },
          ],
          assumptions: ['Carrier frequency fc is much higher than the message bandwidth'],
          physicalInterpretation: 'Separates the fast carrier spin exp(j2πfc t) from the slow message motion I(t) + jQ(t).',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Getting the Real Radio Wave Back from I and Q',
          explanation: 'Multiply (I(t) + jQ(t)) by (cos ωct + j sin ωct) and keep only the real part.',
          latex: 's(t) = \\text{Re}\\{\\tilde{z}(t) e^{j 2\\pi f_c t}\\} = I(t)\\cos(2\\pi f_c t) - Q(t)\\sin(2\\pi f_c t)',
        },
      ],
      visualExplanationNote:
        'Watch the I/Q Constellation plot below: Amplitude Modulation (AM) moves along a straight horizontal line on the I-axis, while Frequency Modulation (FM) traces a steady circle of fixed radius.',
      simulation: {
        id: 'sim-ch1-iq',
        title: 'Hilbert Analytic Envelope & I/Q Trajectory',
        description: 'Compare AM horizontal I-axis motion against FM constant-radius circular motion.',
        presetMode: 'hilbert-iq',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 2.5,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        {
          system: 'Single-Sideband (SSB) & Software-Defined Radio (SDR)',
          role: 'Every modern SDR chip works on slow I/Q digital numbers before converting them to high-frequency radio waves.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch1-4',
          title: 'Complex Envelope of a Pure AM Signal',
          problemStatement: 'Find I(t), Q(t), and envelope size |z̃(t)| for s(t) = Ac[1 + μ cos(2πfm t)] cos(2πfc t) when μ ≤ 1.',
          given: ['s(t) = Ac(1 + μ cos(ωm t)) cos(ωc t)', 'fc >> fm'],
          steps: [
            {
              label: 'Match terms to s(t) = I(t)cos(ωct) - Q(t)sin(ωct)',
              mathLatex: 'I(t) = A_c(1 + \\mu \\cos(2\\pi f_m t)), \\quad Q(t) = 0',
              explanation: 'There is no sin(ωct) term, so Q(t) is zero everywhere.',
            },
            {
              label: 'Compute the envelope magnitude',
              mathLatex: '|\\tilde{z}(t)| = \\sqrt{I^2(t) + Q^2(t)} = A_c(1 + \\mu \\cos(2\\pi f_m t))',
              explanation: 'Because 1 + μ cos(ωmt) stays positive for μ ≤ 1, the envelope matches the message cleanly.',
            },
          ],
          finalAnswer: 'I(t) = Ac(1 + μ cos(2πfmt)), Q(t) = 0, |z̃(t)| = Ac(1 + μ cos(2πfmt)).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch1-4',
          myth: 'I(t) and Q(t) need two separate physical antennas to transmit.',
          reality: 'I and Q are simply the cosine and sine parts of one single radio signal sent from one antenna.',
          engineeringConsequence: 'If the receiver clock drifts in phase, I and Q mix slightly into each other like a tilted graph.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch1-4',
          prompt: 'Show that applying the Hilbert transform twice turns x(t) into -x(t) when x(t) has no DC offset.',
          hint: 'Multiply H(f) = -j sgn(f) by itself.',
          solutionSummary: '(-j sgn(f))² = -1 for all f ≠ 0, which flips the signal upside down (180° phase shift).',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch1-4',
          chapterId: 'dc-ch1',
          topicId: 'ch1-topic-4',
          type: 'conceptual',
          prompt: 'In the I/Q plane, what shape does a pure Frequency-Modulated (FM) signal draw?',
          options: [
            'A horizontal line along Q = 0',
            'A circle with fixed radius Ac',
            'A figure-eight curve',
            'A single fixed dot at the center',
          ],
          correctIndex: 1,
          explanation: 'FM changes the carrier angle while keeping its amplitude fixed at Ac, so I²(t) + Q²(t) = Ac² always traces a circle.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'The Hilbert transform shifts positive frequencies by -90°.',
        'Analytic signals remove negative frequencies and reveal envelope and phase.',
        'I/Q baseband representation unifies AM, SSB, FM, PM, and digital radio in one system.',
      ],
      references: [
        { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
      ],
    },
  ],
};
