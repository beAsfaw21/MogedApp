import type { ChapterModule } from '../../types/curriculum';
import {
  topic3BroadcastReceiversAndStereo,
  topic3SuperhetReceivers,
} from './chapter3Receivers';
import {
  topic4ChannelsAndImpairments,
  topic4PropagationAndLinkBudgets,
  topic4RandomProcesses,
} from './chapter4ChannelsAndLinks';

export const chapter2AM: ChapterModule = {
  id: 'dc-ch2',
  subjectId: 'digital-communications',
  number: 2,
  slug: 'amplitude-modulation',
  title: 'Amplitude Modulation',
  subtitle:
    'Modulation necessity, Conventional AM, modulation index & power efficiency, DSB-SC, SSB, VSB, hardware generation, envelope & coherent detection',
  status: 'published',
  version: '2.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Analyze linear continuous-wave amplitude modulation schemes (Conventional AM, DSB-SC, SSB, and VSB) across mathematical formulations, time/frequency behavior, power efficiency, transmitter generation circuits, envelope vs. coherent detection, and system trade-offs.',
  prerequisites: [
    'Chapter 1: Signals, Fourier Transforms & LTI Filters',
    'Hilbert transforms and analytic envelopes',
  ],
  objectives: [
    {
      id: 'ch2-obj-1',
      code: 'LO-2.1',
      statement:
        'Explain why modulation is required and contrast Conventional AM, DSB-SC, SSB (USB/LSB), and VSB in time and frequency domains.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch2-obj-2',
      code: 'LO-2.2',
      statement:
        'Evaluate modulation index μ, percentage modulation, power budgets, efficiency η for single-tone and multi-tone messages, and over-modulation (μ > 1).',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch2-obj-3',
      code: 'LO-2.3',
      statement:
        'Design AM/DSB-SC/SSB/VSB generation and detection blocks (envelope RC bounds, balanced/ring modulators, Costas loop, Hartley/Weaver SSB) and quantify LO phase/frequency errors.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Conventional AM, Modulation Index & Envelope Detection',
    'DSB-SC, Balanced Modulators & Coherent Synchronization',
    'SSB (Single-Sideband Modulation & Phasing Methods)',
    'VSB (Vestigial Sideband Modulation)',
    'Conventional AM vs DSB-SC vs SSB vs VSB',
  ],
  topics: [
    {
      id: 'ch2-topic-1',
      slug: 'conventional-am-and-overmodulation',
      chapterId: 'dc-ch2',
      order: 1,
      title: 'Conventional AM, Modulation Index & Envelope Detection',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 32,
      introduction:
        'Before transmitting voice or telemetry wirelessly, a low-frequency baseband message m(t) must be translated onto a high-frequency carrier cos(2πfc t) so antennas remain compact, stations share spectrum via Frequency-Division Multiplexing, and propagation matches the channel. Conventional Amplitude Modulation achieves this while adding a strong unmodulated carrier so millions of low-cost receivers can recover m(t) using a simple diode and RC envelope detector.',
      objectives: [
        {
          id: 'ch2-t1-obj1',
          code: 'LO-2.1a',
          statement:
            'Explain the physical necessity of modulation and distinguish under-modulation (μ < 1), 100% modulation (μ = 1), and over-modulation (μ > 1).',
          bloomLevel: 'understand',
        },
        {
          id: 'ch2-t1-obj2',
          code: 'LO-2.1b',
          statement:
            'Derive carrier power, sideband power, occupied bandwidth 2W, and efficiency η for both single-tone and arbitrary/multi-tone messages.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch2-t1-obj3',
          code: 'LO-2.1c',
          statement:
            'Describe square-law/switching AM modulators and size an RC diode envelope detector (1/fc ≪ RC ≪ 1/W) to prevent ripple and diagonal clipping.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Chapter 1 Communication Fundamentals & Fourier Shift Property'],
      concepts: [
        {
          id: 'ch2-c1',
          title: 'Why Modulation Is Necessary & Carrier Preservation vs. Over-Modulation',
          summary:
            'Modulation enables practical quarter-wave antennas (L = c/(4fc)), multi-channel FDM sharing, and RF amplification. Keeping |μ m_norm(t)| ≤ 1 (percentage modulation ≤ 100%) ensures the AM envelope 1 + μ m_norm(t) stays strictly non-negative for distortionless diode envelope detection.',
          whyItExists:
            'Baseband audio (300 Hz–15 kHz) would collide on shared airwaves and demand kilometer-tall antennas; Conventional AM trades transmitter power efficiency for ultra-cheap broadcast receivers.',
          howItWorks:
            'Adding DC offset 1 before multiplying by carrier cos(2πfc t) shifts the message positive: μ < 1 (under-modulated) keeps a clear safety margin above zero; μ = 1 (100% modulation) drives envelope troughs smoothly to 0 V; μ > 1 (over-modulation) forces 1 + μ m_norm(t) < 0, inverting carrier phase by 180° and folding the rectified envelope upward.',
          keyTakeaways: [
            'Percentage modulation M = μ × 100% = [(E_max − E_min)/(E_max + E_min)] × 100% for symmetric tones.',
            'Maximum single-tone AM power efficiency at μ = 1 (100% modulation) is η = 1/3 ≈ 33.3%; bandwidth is B = 2W.',
            'Over-modulation (μ > 1) causes severe harmonic distortion in envelope detectors, though coherent detectors still recover m(t).',
          ],
        },
        {
          id: 'ch2-c1b',
          title: 'AM Generation (Square-Law & Switching) and Envelope vs. Coherent Detection',
          summary:
            'Transmitters generate AM using either a nonlinear square-law device (v_out = a1 v_in + a2 v_in²) or a switching diode bridge driven by a strong carrier followed by a bandpass filter centered at fc. At the receiver, a diode + parallel RC low-pass network tracks the upper envelope cleanly if 1/fc ≪ RC ≪ 1/W.',
          whyItExists:
            'Ideal multipliers are harder to build at high RF power than nonlinear diodes, switching transistors, or collector-modulated Class-C amplifiers.',
          howItWorks:
            'In a switching modulator, gating [m(t) + A_c cos(ωc t)] with an ideal carrier-rate switch multiplies by a 50%-duty square wave (DC + (2/π)cos(ωc t) + odd harmonics), and a BPF centered at fc extracts pure AM. At the receiver, the diode charges capacitor C to the RF peak; if RC is too small (≪ 1/fc), carrier ripple leaks through; if RC is too large (> √(1−μ²)/(2πfm μ)), C discharges too slowly on falling slopes, causing diagonal clipping.',
          keyTakeaways: [
            'Square-law modulator works for small amplitudes; switching/collector modulators scale to multi-kilowatt AM broadcast stations.',
            'Envelope detector RC rule: 1/fc ≪ RC ≪ 1/W, with diagonal clipping avoided when RC ≤ √(1 − μ²)/(2π fm μ).',
            'Coherent detection (multiply by cos(ωc t) + LPF + DC block) recovers over-modulated AM (μ > 1) without distortion, at higher circuit cost.',
          ],
        },
      ],
      theoryParagraphs: [
        'Modulation is essential in communication engineering for four physical reasons: (1) Radiation efficiency—quarter-wave antennas scale inversely with frequency ($L = c/(4f_c)$), shrinking from $25\\text{ km}$ at $3\\text{ kHz}$ to $75\\text{ m}$ at $1\\text{ MHz}$; (2) Frequency-Division Multiplexing (FDM)—translating independent messages to distinct carriers prevents signals from overlapping in shared air or cable; (3) Noise & interference mitigation; and (4) Channel matching across antennas and waveguides. In Conventional AM, a carrier $c(t) = A_c\\cos(2\\pi f_c t)$ is scaled by $1 + k_a m(t)$ where $k_a$ is amplitude sensitivity (V⁻¹). Normalizing by peak message magnitude $|m(t)|_{\\max}$ defines modulation index $\\mu = k_a |m(t)|_{\\max}$ and percentage modulation $M = \\mu \\times 100\\%$: $s_{\\text{AM}}(t) = A_c[1 + \\mu\\, m_{\\text{norm}}(t)]\\cos(2\\pi f_c t)$.',
        'In frequency, $S_{\\text{AM}}(f) = \\frac{A_c}{2}[\\delta(f - f_c) + \\delta(f + f_c)] + \\frac{\\mu A_c}{2}[M_n(f - f_c) + M_n(f + f_c)]$, occupying RF bandwidth $B_{\\text{AM}} = 2W$ (sum of upper sideband $[f_c, f_c + W]$ and lower sideband $[f_c - W, f_c]$). Because carrier and sideband components occupy disjoint frequencies when $f_c > W$, total transmitted power into load $R$ equals $P_T = P_c + P_{\\text{sb}} = \\frac{A_c^2}{2R}\\big(1 + \\mu^2 P_{m_n}\\big)$, giving general efficiency $\\eta = \\frac{\\mu^2 P_{m_n}}{1 + \\mu^2 P_{m_n}}$. For a sinusoidal tone, $P_{m_n} = \\frac{1}{2}$, so $\\eta = \\frac{\\mu^2}{2 + \\mu^2} \\le 33.3\\%$. For multi-tone modulation $\\sum_k \\mu_k \\cos(2\\pi f_k t)$, effective modulation index is $\\mu_{\\text{eff}} = \\sqrt{\\sum_k \\mu_k^2}$ (while avoiding negative troughs requires $\\sum_k \\mu_k \\le 1$).',
        'Generation uses square-law circuits (at low power) or switching/Class-C collector modulators (at broadcast power) followed by a bandpass filter of width $2W$ around $f_c$. Detection uses either a synchronous coherent demodulator or a simple half-wave diode + RC envelope detector: on each positive RF cycle, the diode charges $C$ to the peak envelope, and between peaks $C$ discharges slowly through $R$. Choosing $1/f_c \\ll RC \\ll 1/W$ suppresses RF carrier ripple while tracking the steepest downward slope of $m(t)$ without diagonal clipping—provided $\\mu \\le 1$ (since $\\mu > 1$ flips carrier phase $180^\\circ$ and folds $|1 + \\mu m_n(t)|$ upward).',
      ],
      equations: [
        {
          id: 'eq-am-time',
          name: 'Conventional AM Time & Frequency Representation',
          latex: 's_{\\text{AM}}(t) = A_c \\big[1 + \\mu\\, m_{\\text{norm}}(t)\\big] \\cos(2\\pi f_c t) \\iff S_{\\text{AM}}(f) = \\frac{A_c}{2}\\big[\\delta(f\\mp f_c)\\big] + \\frac{\\mu A_c}{2}\\big[M_n(f-f_c) + M_n(f+f_c)\\big]',
          variables: [
            { symbol: 'A_c', meaning: 'Unmodulated carrier amplitude', unit: 'V' },
            { symbol: '\\mu', meaning: 'Modulation index ka·max|m(t)| (0 < μ ≤ 1 linear)', unit: 'dimensionless' },
            { symbol: 'f_c', meaning: 'Carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['|m_norm(t)| ≤ 1, zero DC mean in m_norm(t), and fc > W'],
          physicalInterpretation: 'Envelope tracks message faithfully when μ ≤ 1; carrier flips phase by 180° when μ > 1.',
        },
        {
          id: 'eq-am-eff',
          name: 'Single-Tone & General AM Power Efficiency',
          latex: 'P_T = P_c\\!\\left(1 + \\mu^2 P_{m_n}\\right), \\qquad \\eta = \\frac{P_{\\text{sb}}}{P_T} = \\frac{\\mu^2 P_{m_n}}{1 + \\mu^2 P_{m_n}} \\xrightarrow{\\text{tone}\\,(P_{m_n}=1/2)} \\frac{\\mu^2}{2 + \\mu^2}',
          variables: [
            { symbol: '\\eta', meaning: 'Fraction of transmitted power carrying message information', unit: 'dimensionless' },
            { symbol: 'P_c', meaning: 'Unmodulated carrier power Ac²/(2R)', unit: 'W' },
            { symbol: 'P_{m_n}', meaning: 'Mean-square power of normalized message m_norm(t)', unit: 'dimensionless' },
          ],
          assumptions: ['Zero-mean message; linear modulation μ ≤ 1'],
          physicalInterpretation: 'At μ = 1 for a single tone, only 1/3 (33.3%) of total power carries information; at μ = 0.5, only 11.1%.',
        },
        {
          id: 'eq-am-env-rc',
          name: 'Envelope Detector RC Time-Constant & Diagonal Clipping Bounds',
          latex: '\\frac{1}{f_c} \\ll RC \\ll \\frac{1}{W}, \\qquad RC \\le \\frac{\\sqrt{1 - \\mu^2}}{2\\pi f_m \\mu} \\quad (\\text{no diagonal clipping})',
          variables: [
            { symbol: 'R, C', meaning: 'Envelope detector load resistance and hold capacitance', unit: 'Ω, F' },
            { symbol: 'W, f_m', meaning: 'Baseband message / tone bandwidth', unit: 'Hz' },
          ],
          assumptions: ['Ideal diode forward drop neglected; sinusoidal envelope slope bound'],
          physicalInterpretation: 'Balances high-frequency carrier ripple filtering (large RC) against rapid downward envelope tracking (small RC).',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Deriving Sideband-to-Total Power Ratio',
          explanation:
            'Expand cos(ωmt)cos(ωct) = 0.5[cos((ωc + ωm)t) + cos((ωc − ωm)t)] and sum squared component powers (into normalized 1 Ω load).',
          latex: 'P_{\\text{total}} = \\frac{A_c^2}{2} + 2\\left(\\frac{(\\mu A_c / 2)^2}{2}\\right) = \\frac{A_c^2}{2}\\left(1 + \\frac{\\mu^2}{2}\\right)',
        },
        {
          stepNumber: 2,
          title: 'Square-Law AM Generation & Bandpass Selection',
          explanation:
            'Apply v_in(t) = A_c cos(ωc t) + m(t) to a nonlinear device v_out = a1 v_in + a2 v_in² and expand the quadratic term.',
          latex: 'v_{\\text{out}}(t) = a_1 A_c\\left[1 + \\frac{2 a_2}{a_1} m(t)\\right]\\cos(\\omega_c t) + \\underbrace{a_1 m(t) + a_2 m^2(t) + \\frac{a_2 A_c^2}{2}(1 + \\cos 2\\omega_c t)}_{\\text{removed by BPF at } f_c \\pm W}',
        },
        {
          stepNumber: 3,
          title: 'Deriving the Diagonal Clipping Condition for an RC Envelope Detector',
          explanation:
            'Equate the exponential RC discharge rate −E(t)/(RC) at envelope point E(t) = Ac[1 + μ cos(ωm t)] to the steepest negative envelope slope dE/dt = −Ac μ ωm sin(ωm t) and minimize over θ = ωm t.',
          latex: '\\frac{1 + \\mu\\cos\\theta}{RC} \\ge \\mu\\omega_m\\sin\\theta \\;\\forall\\theta \\implies RC \\le \\min_\\theta \\frac{1 + \\mu\\cos\\theta}{\\mu\\omega_m\\sin\\theta} = \\frac{\\sqrt{1 - \\mu^2}}{2\\pi f_m \\mu}',
        },
      ],
      visualExplanationNote:
        'Push the AM Modulation Index slider past μ = 1.0 below and watch the envelope pinch off and fold upward in the demodulated trace while Output SINAD collapses sharply.',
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
        {
          system: 'AM Medium-Wave Broadcast (535–1705 kHz) & VHF Aviation Voice (118–137 MHz)',
          role: 'Enables simple passive envelope receivers and eliminates the capture effect in aviation ATC so emergency break-in transmissions stay audible.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-1',
          title: 'AM Carrier & Sideband Power Budget',
          problemStatement:
            'An AM transmitter delivers 10 kW of total power at μ = 0.8 with a sinusoidal message. Calculate carrier power and power per sideband.',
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
        {
          id: 'ex-ch2-1b',
          title: 'Multi-Tone AM Power Budget & Envelope Detector RC Sizing',
          problemStatement:
            'A carrier with Pc = 20 kW at fc = 1.0 MHz is amplitude-modulated simultaneously by two tones: 1 kHz at μ1 = 0.40 and 3 kHz at μ2 = 0.30. (a) Find effective modulation index μ_eff, occupied RF bandwidth, total power P_T, and efficiency η. (b) Design R for an envelope detector with C = 1 nF to avoid diagonal clipping at 3 kHz.',
          given: ['Pc = 20 kW', 'fc = 1 MHz', 'μ1 = 0.40 (1 kHz)', 'μ2 = 0.30 (3 kHz)', 'C = 1 nF'],
          steps: [
            {
              label: 'Compute effective modulation index, bandwidth, power, and efficiency',
              mathLatex: '\\mu_{\\text{eff}} = \\sqrt{0.40^2 + 0.30^2} = 0.50, \\quad B = 2(3\\text{ kHz}) = 6\\text{ kHz}, \\quad P_T = 20\\left(1 + \\frac{0.50^2}{2}\\right) = 22.5\\text{ kW}',
              explanation: 'Because μ1 + μ2 = 0.70 ≤ 1.0, the multi-tone envelope never dips negative; efficiency is η = 2.5 / 22.5 = 11.1%.',
            },
            {
              label: 'Size RC within carrier-period and diagonal-clipping bounds',
              mathLatex: '\\frac{1}{f_c} = 1\\text{ }\\mu\\text{s} \\ll RC \\le \\frac{\\sqrt{1 - 0.70^2}}{2\\pi(3000)(0.70)} = 54.1\\text{ }\\mu\\text{s}',
              explanation: 'Choose geometric compromise RC ≈ 20 μs (20× above 1/fc and safely below 54.1 μs).',
            },
            {
              label: 'Compute load resistance R for C = 1 nF',
              mathLatex: 'R = \\frac{20\\times 10^{-6}\\text{ s}}{1\\times 10^{-9}\\text{ F}} = 20\\text{ k}\\Omega',
              explanation: 'Provides clean RF ripple suppression with zero diagonal clipping.',
            },
          ],
          finalAnswer: 'μ_eff = 0.50, B = 6 kHz, P_T = 22.5 kW, η = 11.1%; use R = 20 kΩ with C = 1 nF (RC = 20 μs).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-1',
          myth: 'Raising modulation index μ above 1 increases usable signal loudness cleanly.',
          reality:
            'Above μ = 1, envelope crossings invert the signal in envelope detectors and spread harmonics into adjacent channels.',
          engineeringConsequence:
            'Broadcast transmitters enforce strict negative-peak limiters to keep μ ≤ 0.95–1.0.',
        },
        {
          id: 'misc-ch2-1b',
          myth: 'An AM signal with μ > 1 has permanently lost its message and cannot be demodulated by any receiver.',
          reality:
            'A synchronous coherent receiver multiplies by cos(2πfc t) and tracks carrier polarity reversals accurately, recovering m(t) without envelope folding—though spectral splatter still occurs if modulation limits are violated.',
          engineeringConsequence:
            'Envelope clipping is a property of noncoherent diode detection, not an inherent disappearance of message information.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-1',
          prompt:
            'A Conventional AM transmitter outputs 12 kW total power using single-tone modulation at μ = 0.6. Find the carrier power Pc, total sideband power Psb, and efficiency η.',
          hint: 'Use Pc = P_total / (1 + μ²/2) and η = μ² / (2 + μ²).',
          solutionSummary: 'Pc = 12 / 1.18 = 10.17 kW; Psb = 1.83 kW; η = 15.25%.',
          difficulty: 'foundational',
        },
        {
          id: 'exe-ch2-1b',
          prompt:
            'An AM oscilloscope trace measures E_max = 12 V peak and E_min = 4 V trough for a sinusoidal tone. Compute carrier amplitude Ac, modulation index μ, percentage modulation, and efficiency η.',
          hint: 'Use Ac = (E_max + E_min)/2 and μ = (E_max − E_min)/(E_max + E_min).',
          solutionSummary: 'Ac = 8 V; μ = 8/16 = 0.50 (50% modulation); η = 0.25/2.25 = 11.11%.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-1',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-1',
          type: 'numerical',
          prompt:
            'What is the maximum possible power efficiency η of conventional AM for sinusoidal single-tone modulation without over-modulation?',
          options: ['25%', '33.3%', '50%', '66.7%'],
          correctIndex: 1,
          explanation: 'At μ = 1, η = 1² / (2 + 1²) = 1/3 ≈ 33.3%.',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch2-1b',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-1',
          type: 'conceptual',
          prompt:
            'What artifact appears in an AM diode envelope detector if its RC time constant is chosen much larger than 1/(2π fm)?',
          options: [
            'Excessive RF carrier ripple leaks into audio',
            'Diagonal clipping: the capacitor cannot discharge fast enough on falling envelope slopes',
            'The carrier frequency doubles to 2fc',
            'Upper sidebands cancel lower sidebands',
          ],
          correctIndex: 1,
          explanation:
            'When RC exceeds √(1 − μ²)/(2π fm μ), the capacitor voltage decays more slowly than the falling envelope, slicing linearly across troughs (diagonal clipping).',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Modulation shrinks antenna sizes (λ/4) and enables FDM multi-user spectrum sharing.',
        'Conventional AM (B = 2W) wastes at least 66.7% power in its unmodulated carrier (single-tone η = μ²/(2 + μ²)) to permit simple diode envelope detection.',
        'Linear envelope detection requires μ ≤ 1 (percentage modulation ≤ 100%) and 1/fc ≪ RC ≤ √(1 − μ²)/(2π fm μ).',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-2',
      slug: 'double-sideband-suppressed-carrier',
      chapterId: 'dc-ch2',
      order: 2,
      title: 'DSB-SC, Balanced Modulators & Coherent Synchronization',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 28,
      introduction:
        'Conventional AM spends two-thirds or more of transmitter power radiating a carrier wave that carries zero information. Double-Sideband Suppressed-Carrier (DSB-SC) modulation removes that DC carrier component entirely by multiplying m(t) directly by cos(2πfc t), devoting 100% of transmitted RF power to the sidebands at the cost of requiring coherent carrier recovery at the receiver.',
      objectives: [
        {
          id: 'ch2-t2-obj1',
          code: 'LO-2.2a',
          statement:
            'Formulate DSB-SC signals in time and frequency and verify 100% modulation power efficiency across symmetric sidebands spanning 2W.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch2-t2-obj2',
          code: 'LO-2.2b',
          statement:
            'Explain balanced and ring modulators for DSB-SC generation and derive coherent demodulation, Costas loop phase tracking, and cos(Δφ) quadrature nulling.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 2.1 Conventional AM', 'Chapter 1 Fourier Shift Property'],
      concepts: [
        {
          id: 'ch2-c2a',
          title: 'Suppressed-Carrier Mixing & Phase Reversals',
          summary:
            'Multiplying m(t) directly by cos(2πfc t) shifts the message spectrum equally to ±fc with zero spectral impulse at fc. Because 100% of power lies in the sidebands, DSB-SC achieves 100% power efficiency while keeping RF bandwidth at 2W.',
          whyItExists:
            'Dedicates 100% of transmitter RF power strictly to message-bearing sidebands—saving at least 4.8 dB of transmit power over 100%-modulated Conventional AM.',
          howItWorks:
            'Whenever m(t) crosses zero from positive to negative, the RF carrier undergoes an instantaneous 180° phase flip. Coherent multiplication by 2 cos(2πfc t + Δφ) followed by a low-pass filter recovers m(t) cos(Δφ).',
          keyTakeaways: [
            'DSB-SC occupies RF bandwidth B = 2W centered at fc with zero carrier spike (assuming zero-mean m(t)).',
            '100% of transmitted RF power carries signal information (η = 100%).',
            'LO phase offset Δφ scales recovered amplitude by cos(Δφ), causing a complete quadrature null at Δφ = ±90°.',
          ],
        },
        {
          id: 'ch2-c2b',
          title: 'Balanced/Ring Generation & Costas Loop Carrier Synchronization',
          summary:
            'Transmitters generate DSB-SC cleanly using a Balanced Modulator (two identical AM modulators driven by +m(t) and −m(t) whose difference cancels the carrier) or a Ring Diode Switching Modulator. Because no pilot carrier survives at fc, receivers regenerate carrier phase using a Squaring Loop (÷2) or a Costas I/Q Loop.',
          whyItExists:
            'Without phase locking, crystal drift Δf causes slow cyclic fading and Δφ = 90° erases the recovered output entirely.',
          howItWorks:
            'In a Costas loop, incoming r(t) feeds an In-phase (I) mixer driven by cos(ωc t + Δφ) and a Quadrature (Q) mixer driven by sin(ωc t + Δφ). After LPFs, y_I ∝ m(t)cos(Δφ) and y_Q ∝ −m(t)sin(Δφ); multiplying y_I · y_Q produces −½ m²(t) sin(2Δφ), steering the VCO monotonically to Δφ = 0° regardless of message polarity.',
          keyTakeaways: [
            'Balanced modulator subtraction cancels the carrier term Ac cos(ωc t) identically while doubling sideband output.',
            'Squaring loop computes s²_DSB(t) = ½ Ac² m²(t)[1 + cos(4πfc t)], picks off 2fc with a narrow BPF, and divides frequency by 2.',
            'Costas loop performs carrier sync at baseband I/Q without a high-frequency 2fc BPF, and forms the foundation of BPSK/QPSK carrier recovery.',
          ],
        },
      ],
      theoryParagraphs: [
        'In Double-Sideband Suppressed-Carrier (DSB-SC) modulation, the transmitter forms the product $s_{\\text{DSB}}(t) = A_c m_{\\text{norm}}(t)\\cos(2\\pi f_c t)$. Taking the Fourier transform gives $S_{\\text{DSB}}(f) = \\frac{A_c}{2}[M_n(f - f_c) + M_n(f + f_c)]$: the baseband spectrum translates symmetrically around $\\pm f_c$ over transmission bandwidth $B = 2W$ with zero carrier line at $f_c$. Since no power is wasted in an unmodulated carrier, modulation efficiency is $100\\%$ and average power equals $P_{\\text{DSB}} = \\frac{1}{2} A_c^2 P_{m_n} / R$.',
        'In hardware, two matched AM modulators fed in push-pull ($+m(t)$ and $-m(t)$) subtract their outputs to cancel the common carrier ($s_1 - s_2 = 2 k_a A_c m(t)\\cos(2\\pi f_c t)$); alternatively, a four-diode ring modulator commutes $\\pm m(t)$ at carrier rate $f_c$ and a bandpass filter strips odd harmonics $3f_c, 5f_c$. At the receiver, an envelope detector fails completely because it outputs $|m(t)|$ (rectifying every polarity flip). Coherent detection multiplies $r(t)$ by $2\\cos(2\\pi(f_c + \\Delta f)t + \\Delta\\phi)$ and low-pass filters out $2f_c$, leaving $y(t) = A_c m_n(t)\\cos(2\\pi\\Delta f\\,t + \\Delta\\phi)$. Either a squaring loop or an I/Q Costas loop locks $\\Delta f \\to 0$ and $\\Delta\\phi \\to 0^\\circ$ automatically.',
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
        {
          id: 'eq-costas-error',
          name: 'Costas Loop Phase-Error Control Signal',
          latex: 'e_{\\text{Costas}}(t) = y_I(t)\\cdot y_Q(t) = -\\frac{A_c^2}{8} m_{\\text{norm}}^2(t)\\sin(2\\Delta\\phi) \\approx -\\frac{A_c^2}{4} m_{\\text{norm}}^2(t)\\,\\Delta\\phi',
          variables: [
            { symbol: 'y_I(t), y_Q(t)', meaning: 'Low-pass filtered in-phase and quadrature mixer outputs', unit: 'V' },
            { symbol: 'e_{\\text{Costas}}(t)', meaning: 'Loop-filter input voltage driving VCO phase toward 0° (or 180°)', unit: 'V²' },
          ],
          assumptions: ['Small phase error Δφ ≪ 1 rad; m²(t) is non-negative so polarity flips do not invert loop feedback'],
          physicalInterpretation: 'Squaring via I×Q removes random message sign flips and locks the VCO onto the suppressed carrier.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Coherent Mixer & Low-Pass Filter Derivation',
          explanation:
            'Multiply DSB-SC by 2 cos(ωc t + Δφ), apply 2 cos(A)cos(B) = cos(A − B) + cos(A + B), and low-pass filter out the 2fc component.',
          latex: '2 A_c m_n(t)\\cos(\\omega_c t)\\cos(\\omega_c t + \\Delta\\phi) = A_c m_n(t)\\big[\\cos(\\Delta\\phi) + \\cos(2\\omega_c t + \\Delta\\phi)\\big] \\xrightarrow{\\text{LPF}} A_c m_n(t)\\cos(\\Delta\\phi)',
        },
        {
          stepNumber: 2,
          title: 'Balanced Modulator Carrier Cancellation',
          explanation:
            'Form s1(t) = Ac[1 + ka m(t)]cos(ωc t) and s2(t) = Ac[1 − ka m(t)]cos(ωc t) using a center-tapped transformer or differential pair, and subtract.',
          latex: 's_{\\text{bal}}(t) = s_1(t) - s_2(t) = A_c\\big[(1 + k_a m(t)) - (1 - k_a m(t))\\big]\\cos(\\omega_c t) = 2 k_a A_c m(t)\\cos(\\omega_c t)',
        },
        {
          stepNumber: 3,
          title: 'Deriving the Costas Loop Phase Detector Output',
          explanation:
            'Mix s_DSB(t) with cos(ωc t + Δφ) in branch I and −sin(ωc t + Δφ) in branch Q, low-pass filter both at W, and multiply y_I by y_Q.',
          latex: 'y_I = \\frac{A_c}{2}m_n(t)\\cos(\\Delta\\phi), \\quad y_Q = \\frac{A_c}{2}m_n(t)\\sin(\\Delta\\phi) \\implies y_I y_Q = \\frac{A_c^2}{8}m_n^2(t)\\sin(2\\Delta\\phi)',
        },
      ],
      visualExplanationNote:
        'Explore the DSB-SC lab below: adjust carrier frequency fc manually, observe the absent carrier spike at fc on the FFT spectrum, switch between Coherent LO and Envelope Detector to verify |m(t)| rectification distortion, and sweep LO Phase Sync Error Δφ toward 90° to verify the cos(Δφ) quadrature null.',
      simulation: {
        id: 'sim-ch2-dsbsc',
        title: 'DSB-SC Modulator & Coherent Synchronization Lab',
        description: 'Inspect suppressed-carrier spectrum, manual fc tuning, envelope failure, and coherent LO phase error Δφ.',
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
        {
          system: 'FM Stereo (L − R) Subcarrier & Balanced Ring Mixers',
          role: 'The 38 kHz stereo difference channel in commercial FM radio is transmitted as DSB-SC and coherently demodulated using a 19 kHz pilot doubled to 38 kHz.',
        },
        {
          system: 'Precision Telemetry & Optical/RF Quadrature Legs',
          role: 'Used whenever maximum power efficiency per watt is required and a Costas or pilot-aided loop maintains carrier lock.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-2',
          title: 'Coherent DSB-SC Loss Under 60° Phase Error & Crystal Drift',
          problemStatement:
            'A 100 MHz DSB-SC coherent receiver operates with a fixed Δφ = 60° local oscillator phase error. Find the recovered output voltage scaling and power loss in dB.',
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
        {
          id: 'ex-ch2-2b',
          title: 'Transmit Power Savings: DSB-SC vs. Conventional AM at Identical Sideband Power',
          problemStatement:
            'A telemetry station delivers 4 kW of total sideband power to achieve a target link SNR. Compare total RF transmitter power required using (a) Conventional AM at μ = 0.80 vs. (b) DSB-SC.',
          given: ['Required P_sb = 4.0 kW', 'μ = 0.80'],
          steps: [
            {
              label: 'Compute Conventional AM total transmit power',
              mathLatex: '\\eta_{\\text{AM}} = \\frac{\\mu^2}{2 + \\mu^2} = \\frac{0.64}{2.64} = 0.2424 \\implies P_{T,\\text{AM}} = \\frac{4.0\\text{ kW}}{0.2424} = 16.50\\text{ kW}',
              explanation: '12.50 kW is spent solely on the unmodulated carrier to support 4.0 kW of sidebands.',
            },
            {
              label: 'Compare against DSB-SC (100% sideband efficiency)',
              mathLatex: 'P_{T,\\text{DSB}} = P_{\\text{sb}} = 4.00\\text{ kW}, \\qquad \\text{Power Saving} = 10\\log_{10}\\!\\left(\\frac{16.50}{4.00}\\right) = 6.15\\text{ dB}',
              explanation: 'DSB-SC achieves the exact same sideband power and coherent SNR using less than a quarter of the RF power.',
            },
          ],
          finalAnswer: 'AM requires 16.50 kW vs. 4.00 kW for DSB-SC—a 6.15 dB (75.8%) transmitter power savings.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-2',
          myth: 'Suppressing the carrier removes critical information needed to reconstruct the baseband waveform.',
          reality:
            'An unmodulated carrier carries zero message information; 100% of message energy is contained inside the upper and lower sidebands.',
          engineeringConsequence:
            'Receivers simply recover carrier phase locally using a Costas loop or squaring loop before synchronous mixing.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-2',
          prompt:
            'How tightly must local oscillator phase error |Δφ| be held in a DSB-SC receiver so coherent output power stays within 0.5 dB of ideal?',
          hint: 'Solve 20 log10(cos Δφ) ≥ −0.5 dB.',
          solutionSummary: 'cos(Δφ) ≥ 10^(-0.025) = 0.9441, requiring |Δφ| ≤ 19.25°.',
          difficulty: 'intermediate',
        },
        {
          id: 'exe-ch2-2b',
          prompt:
            'In a DSB-SC link, a 2 Hz crystal frequency drift Δf = 2 Hz occurs between transmitter and receiver LOs while sending a 500 Hz tone. Describe the resulting baseband distortion.',
          hint: 'Substitute Δf = 2 Hz into y(t) = Ac cos(2π·500 t) cos(2π·2 t).',
          solutionSummary: 'The 500 Hz tone splits into two tones at 498 Hz and 502 Hz (4 Hz amplitude beating), reversing phase twice per second.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-2',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-2',
          type: 'numerical',
          prompt:
            'If a coherent DSB-SC receiver has a local oscillator phase error Δφ = 60° (with Δf = 0), by what factor is recovered baseband signal power reduced?',
          options: ['1/2 (−3 dB)', '1/4 (−6 dB)', '1/8 (−9 dB)', 'Complete null (0)'],
          correctIndex: 1,
          explanation: 'Output voltage scales by cos(60°) = 0.5, so baseband power scales by (0.5)² = 1/4 (−6.02 dB).',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'DSB-SC multiplies m(t) directly by cos(2πfc t), dedicating 100% of transmit power to sidebands across 2W.',
        'Balanced and ring modulators cancel the carrier at the transmitter; Costas or squaring loops recover carrier phase at the receiver.',
        'LO phase error Δφ scales output by cos(Δφ), reaching a quadrature null at Δφ = ±90°.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-3',
      slug: 'single-sideband-modulation',
      chapterId: 'dc-ch2',
      order: 3,
      title: 'SSB (Single-Sideband Modulation & Phasing Methods)',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 30,
      introduction:
        'For any real baseband signal m(t), the upper and lower frequency sidebands around fc are conjugate mirror images carrying identical information. Single-Sideband (SSB) modulation transmits only one sideband—either Upper (USB) or Lower (LSB)—cutting occupied RF bandwidth strictly down to W while maintaining 100% power efficiency.',
      objectives: [
        {
          id: 'ch2-t3-obj1',
          code: 'LO-2.3a',
          statement:
            'Derive the Hilbert phasing equations for SSB-USB and SSB-LSB in both time and frequency domains.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch2-t3-obj2',
          code: 'LO-2.3b',
          statement:
            'Contrast the Filter Method, Hartley Phase-Shift Method, and Weaver’s Third Method for SSB generation, plus coherent vs. BFO detection under Δf pitch shifts.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 Hilbert Transform & Analytic Signals', 'Topic 2.2 DSB-SC'],
      concepts: [
        {
          id: 'ch2-c3a',
          title: 'Hilbert Quadrature Phasing & Three SSB Generation Architectures',
          summary:
            'SSB is generated via (1) Frequency Discrimination (DSB-SC followed by a steep crystal/SAW bandpass filter), (2) Phase Discrimination / Hartley Method (m(t)cos ωct ∓ m̂(t)sin ωct), or (3) Weaver’s Method (two-stage quadrature mixing around W/2 avoiding wideband 90° Hilbert networks).',
          whyItExists:
            'Halves RF spectrum consumption to W Hz, doubling the number of voice or telemetry channels inside congested spectrum.',
          howItWorks:
            'In the filter method, a voiceband gap around 0–300 Hz provides a 600 Hz transition guard for a steep crystal BPF to pass USB and reject LSB. In the Hartley method, wideband 90° phase splitting produces m̂(t) so the unwanted sideband cancels by destructive interference. Weaver’s method centers the baseband around 0 Hz using sin/cos at W/2 before I/Q upconversion, keeping phase errors inside the band rather than leaking unwanted sidebands.',
          keyTakeaways: [
            'SSB-USB occupies [fc, fc + W]; SSB-LSB occupies [fc − W, fc], both with minimum bandwidth B = W.',
            'Zero carrier component is transmitted (100% sideband power efficiency, or reduced pilot carrier in some HF links).',
            'SSB requires messages with minimal energy near 0 Hz (such as 300–3400 Hz speech) so physical filters and phase networks avoid DC singularities.',
          ],
        },
        {
          id: 'ch2-c3b',
          title: 'Coherent SSB Reception & Frequency Offset Pitch Shift',
          summary:
            'Multiplying SSB by 2 cos(2π(fc + Δf)t + Δφ) and low-pass filtering recovers the baseband signal shifted by Δf in frequency and rotated in phase by Δφ.',
          whyItExists:
            'Unlike DSB-SC where Δφ = 90° nulls the output, SSB rotates phase uniformly without collapsing power, whereas small Δf errors warp speech pitch linearly.',
          howItWorks:
            'A phase offset Δφ produces y(t) = Ac[m(t)cos(Δφ) ∓ m̂(t)sin(Δφ)]—preserving signal energy while distorting pulse shapes (acceptable for voice, unacceptable for digital pulses). A frequency offset Δf shifts every audio tone f_m to f_m ∓ Δf, creating the classic "Donald Duck" effect when Δf exceeds ±20 Hz.',
          keyTakeaways: [
            'SSB does not suffer a complete quadrature null at Δφ = 90° because m̂(t) retains full signal power.',
            'Speech links tolerate arbitrary Δφ well but require tight frequency accuracy Δf ≲ ±10–20 Hz (e.g., via BFO or pilot reference).',
            'Simple envelope detection fails on SSB (flat envelope for a single tone, severe harmonic distortion for multi-tone signals).',
          ],
        },
      ],
      theoryParagraphs: [
        'A real signal $m(t)$ has conjugate-symmetric spectrum $M(-f) = M^*(f)$. Translating $M(f)$ to $\\pm f_c$ via DSB-SC therefore transmits two completely redundant copies of the message. Single-Sideband (SSB) transmitters transmit only one sideband—either Upper $[f_c, f_c + W]$ or Lower $[f_c - W, f_c]$—reducing occupied RF bandwidth to the theoretical minimum $B_{\\text{SSB}} = W$ while preserving $100\\%$ modulation power efficiency.',
        'Three hardware architectures generate SSB: (1) the Frequency-Discrimination (Filter) Method passes DSB-SC through a razor-sharp crystal, mechanical, or SAW bandpass filter—practical only when $m(t)$ has a spectral gap near DC (e.g., $300\\text{–}3400\\text{ Hz}$ speech) and often implemented in two IF stages; (2) the Phase-Discrimination (Hartley) Method directly synthesizes $s_{\\text{SSB}}(t) = A_c[m_n(t)\\cos(2\\pi f_c t) \\mp \\hat{m}_n(t)\\sin(2\\pi f_c t)]$ using a broadband $90^\\circ$ Hilbert phase-shift network; and (3) Weaver’s Method mixes $m(t)$ with quadrature subcarriers at $W/2$, low-pass filters to $W/2$, and mixes again to $f_c$, replacing broadband $90^\\circ$ phase shifters with easy LPF stages.',
        'Demodulation requires coherent product detection (or Beat-Frequency Oscillator carrier reinsertion). Because the upper/lower sidebands are shifted back to baseband asymmetrically, any phase error $\\Delta\\phi$ mixes $m(t)$ with its Hilbert transform $\\hat{m}(t)$, altering pulse shapes without causing a zero null, while any frequency error $\\Delta f$ translates every frequency component uniformly by $\\Delta f$.',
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
        {
          id: 'eq-ssb-irr',
          name: 'Hartley SSB Sideband Suppression Ratio (Phase & Gain Mismatch)',
          latex: '\\text{IRR} = \\frac{1 + \\epsilon^2 + 2\\epsilon\\cos(\\theta_{\\text{err}})}{1 + \\epsilon^2 - 2\\epsilon\\cos(\\theta_{\\text{err}})} \\approx \\frac{4}{\\delta_g^2 + \\theta_{\\text{err}}^2} \\quad (\\epsilon = 1 + \\delta_g)',
          variables: [
            { symbol: '\\delta_g', meaning: 'Fractional I/Q amplitude mismatch (|δg| ≪ 1)', unit: 'dimensionless' },
            { symbol: '\\theta_{\\text{err}}', meaning: 'Quadrature phase mismatch away from 90°', unit: 'rad' },
          ],
          assumptions: ['Small amplitude and phase imbalances in Hartley I/Q branches'],
          physicalInterpretation: 'Shows why analog I/Q imbalance limits unwanted sideband suppression to ~30–40 dB without digital calibration.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Cancellation of the Lower Sideband for a Cosine Tone',
          explanation:
            'Set m_norm(t) = cos(2πfm t), whose Hilbert transform is m̂_norm(t) = sin(2πfm t). Substitute into the USB equation.',
          latex: 's_{\\text{USB}}(t) = A_c\\big[\\cos(\\omega_m t)\\cos(\\omega_c t) - \\sin(\\omega_m t)\\sin(\\omega_c t)\\big] = A_c\\cos\\big(2\\pi(f_c + f_m)t\\big)',
        },
        {
          stepNumber: 2,
          title: 'General Frequency-Domain Proof of SSB-USB Phasing',
          explanation:
            'Transform s_USB(t) using M̂(f) = −j sgn(f) M(f) and sin(2πfc t) = (e^{j2πfc t} − e^{−j2πfc t})/(2j).',
          latex: 'S_{\\text{USB}}(f) = \\frac{A_c}{2}\\Big[\\big(1 + \\text{sgn}(f - f_c)\\big)M(f - f_c) + \\big(1 - \\text{sgn}(f + f_c)\\big)M(f + f_c)\\Big]',
        },
      ],
      visualExplanationNote:
        'Toggle between Upper Sideband (fc + fm) and Lower Sideband (fc − fm) and adjust Carrier Frequency fc manually below: verify on the FFT spectrum that only a single sideband spike survives, and observe that SSB has a constant envelope for a single tone (making envelope detection impossible).',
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
        {
          system: 'HF Aviation, Maritime Voice & Amateur Shortwave Radio',
          role: 'Packs twice as many 3 kHz speech channels into crowded shortwave bands with zero carrier waste (USB above 10 MHz, LSB below 10 MHz by convention).',
        },
        {
          system: 'Legacy FDM Telephone Trunking & SDR Direct-Conversion Image Rejection',
          role: 'Hartley and Weaver architectures directly underpin modern I/Q image-reject RF integrated circuits.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-3',
          title: 'Single-Sideband Channel Allocation in FDM',
          problemStatement:
            'An HF/microwave allocation spans 360 kHz total bandwidth. Each voice message is bandlimited to W = 4 kHz with a 0.5 kHz guard band between adjacent SSB channels. How many independent SSB channels fit?',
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
              explanation: 'Minimal spectral footprint permits 80 simultaneous channels (nearly double DSB-SC/AM).',
            },
          ],
          finalAnswer: '80 independent SSB voice channels fit inside the 360 kHz band.',
        },
        {
          id: 'ex-ch2-3b',
          title: 'Hartley SSB Modulator Sideband Suppression Under I/Q Imbalance',
          problemStatement:
            'An analog Hartley SSB transmitter has a 2% I/Q gain mismatch (δ_g = 0.02) and a 1.5° phase-shifter error (θ_err = 0.0262 rad). Calculate the unwanted Image Rejection Ratio (IRR) in dB.',
          given: ['δ_g = 0.02', 'θ_err = 1.5° = 0.02618 rad'],
          steps: [
            {
              label: 'Apply small-error IRR approximation',
              mathLatex: '\\text{IRR} \\approx \\frac{4}{\\delta_g^2 + \\theta_{\\text{err}}^2} = \\frac{4}{(0.02)^2 + (0.02618)^2} = \\frac{4}{0.001085} = 3685',
              explanation: 'Gain error and phase error add in quadrature in the denominator.',
            },
            {
              label: 'Convert linear IRR to decibels',
              mathLatex: '\\text{IRR}_{\\text{dB}} = 10\\log_{10}(3685) = 35.66\\text{ dB}',
              explanation: 'Unwanted sideband leaks at −35.7 dB below the desired sideband unless calibrated in DSP.',
            },
          ],
          finalAnswer: 'Image sideband suppression is 35.7 dB (Explore live I/Q imbalance effects in the SDR Experiment).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-3',
          myth: 'Discarding one of the two sidebands throws away half of the message waveform’s information.',
          reality:
            'Because m(t) is real-valued, its upper and lower sidebands are exact complex conjugates; a single sideband preserves 100% of the message completely.',
          engineeringConsequence:
            'Coherent detection reconstructs m(t) faithfully from just one sideband as long as the low-frequency gap near fc is respected.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-3',
          prompt:
            'Derive s_LSB(t) when m(t) = cos(2πfm t) using s_LSB(t) = Ac[m(t) cos(ωc t) + m̂(t) sin(ωc t)].',
          hint: 'Substitute m̂(t) = sin(2πfm t) and apply cos(A − B) = cos A cos B + sin A sin B.',
          solutionSummary: 's_LSB(t) = Ac cos(2π(fc − fm)t), isolating the lower sideband.',
          difficulty: 'foundational',
        },
        {
          id: 'exe-ch2-3b',
          prompt:
            'Why does a single-tone SSB-USB signal s(t) = Ac cos(2π(fc + fm)t) fail completely in an envelope detector?',
          hint: 'Examine the instantaneous envelope of a pure unmodulated sinusoid at frequency fc + fm.',
          solutionSummary: 'Its envelope is strictly constant at Ac, so the envelope detector outputs a flat DC voltage with zero message tone.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-3',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-3',
          type: 'numerical',
          prompt:
            'An SSB-USB transmitter sends a 3 kHz tone at fm = 3 kHz on a reference carrier fc = 1200 kHz. At what frequency does the transmitted spectral line appear?',
          options: ['1197 kHz', '1200 kHz', '1203 kHz', 'Both 1197 kHz and 1203 kHz'],
          correctIndex: 2,
          explanation:
            'SSB-USB cancels both the carrier (1200 kHz) and lower sideband (1197 kHz), transmitting strictly at fc + fm = 1203 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'SSB eliminates both the carrier and one redundant sideband, achieving minimum bandwidth B = W and 100% power efficiency.',
        'Generated via steep crystal/SAW bandpass filters, Hartley Hilbert phasing, or Weaver’s two-stage quadrature architecture.',
        'Requires signals without strong DC energy and coherent BFO/carrier recovery with tight frequency tolerance (Δf ≲ ±15 Hz).',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-4',
      slug: 'vestigial-sideband-modulation',
      chapterId: 'dc-ch2',
      order: 4,
      title: 'VSB (Vestigial Sideband Modulation)',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 26,
      introduction:
        'Broadband waveforms such as television video and high-speed baseband pulses carry vital energy right down to 0 Hz (DC), making an infinitely sharp filter cutoff at fc physically impossible. Vestigial Sideband (VSB) modulation resolves this by passing one complete sideband plus a controlled, odd-symmetric vestige fv of the opposite sideband across fc.',
      objectives: [
        {
          id: 'ch2-t4-obj1',
          code: 'LO-2.4a',
          statement:
            'State and verify the VSB complementary odd-symmetry filter condition H(fc + f) + H(fc − f) = 1 for |f| ≤ fv.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch2-t4-obj2',
          code: 'LO-2.4b',
          statement:
            'Derive the quadrature time-domain model of VSB, compute occupied bandwidth B = W + fv, and contrast coherent 8-VSB vs. VSB + Carrier.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Topic 2.3 SSB', 'Chapter 1 Fourier Transforms & Filtering'],
      concepts: [
        {
          id: 'ch2-c4a',
          title: 'Odd-Symmetric Vestigial Filter Shaping & Time-Domain Model',
          summary:
            'A gradual roll-off filter across [fc − fv, fc + fv] replaces an unphysical brick-wall transition at fc without introducing baseband distortion, provided H(fc + f) + H(fc − f) = 1.',
          whyItExists:
            'Video sync pulses and multi-level baseband data carry essential DC and low-frequency energy that cannot tolerate sharp filter roll-offs near fc.',
          howItWorks:
            'As frequencies just above fc experience partial attenuation by the filter slope, corresponding mirror frequencies just below fc survive in the vestige so their sum after coherent mixing equals exactly 1. In time, VSB takes the form Ac[m(t)cos(ωc t) − m_q(t)sin(ωc t)], where quadrature component m_q(t) filters m(t) through H_q(f) = j[H(f + fc) − H(f − fc)].',
          keyTakeaways: [
            'VSB occupied bandwidth equals B = W + fv, where fv is the vestigial transition width.',
            'Filter symmetry H(fc + f) + H(fc − f) = 1 for |f| ≤ fv guarantees flat baseband frequency response.',
            'Adding a carrier component (VSB+C) allows envelope detection when μ is kept moderate so quadrature distortion m_q(t) stays small.',
          ],
        },
      ],
      theoryParagraphs: [
        'Generating a vestigial sideband signal begins by DSB-SC modulating $m(t)$ onto $\\cos(2\\pi f_c t)$ and passing the spectrum through a bandpass shaping filter $H_{\\text{VSB}}(f)$ whose upper passband covers $[f_c + f_v, f_c + W]$ at unity gain and tapers smoothly down across the vestige zone $[f_c - f_v, f_c + f_v]$ to zero below $f_c - f_v$.',
        'When the received VSB signal is coherently multiplied by $2\\cos(2\\pi f_c t)$ and low-pass filtered to bandwidth $W$, the positive-frequency output at frequency $f$ sums two terms: $H_{\\text{VSB}}(f_c + f) M(f)$ from the main sideband and $H_{\\text{VSB}}(f_c - f) M(f)$ from the vestige. Enforcing complementary odd symmetry $H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f) = 1$ across $|f| \\le f_v$ forces the net transfer function to unity at every frequency—preserving DC and sharp pulse edges cleanly. In analog NTSC/PAL broadcast television, a carrier was transmitted alongside VSB (VSB+C) so cheap envelope detectors could track luminance, whereas modern ATSC 8-VSB digital TV uses suppressed carrier (plus a small pilot) with coherent equalization.',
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
          explanation:
            'Coherently mix S_VSB(f) = (Ac/2) H_VSB(f)[M(f − fc) + M(f + fc)] with cos(2πfc t) and retain |f| ≤ W.',
          latex: 'Y(f) = \\frac{A_c}{2}\\big[H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f)\\big] M(f) = \\frac{A_c}{2} M(f)',
        },
        {
          stepNumber: 2,
          title: 'Deriving the VSB Quadrature Filter H_q(f)',
          explanation:
            'Split H_VSB(f) shifted around fc into an even-symmetric real part H_I(f) = ½[H(f + fc) + H(f − fc)] = ½ and an odd-symmetric quadrature part H_Q(f) = ½[H(f + fc) − H(f − fc)]. Notice that as fv → 0, H_q(f) reduces identically to the Hilbert transform −j sgn(f)!',
          latex: 'H_q(f) = j\\big[H_{\\text{VSB}}(f + f_c) - H_{\\text{VSB}}(f - f_c)\\big] \\xrightarrow{f_v \\to 0} -j\\,\\text{sgn}(f)',
        },
      ],
      visualExplanationNote:
        'Inspect the VSB lab below: tune Carrier Frequency fc manually and toggle between Sine, Triangle, Square, and Rectangular Pulse waveforms to see the smooth vestigial transition around fc preserving DC and sharp pulses after coherent recovery.',
      simulation: {
        id: 'sim-ch2-vsb',
        title: 'Vestigial Sideband (VSB) Shaping & Recovery Lab',
        description:
          'Inspect VSB spectral shaping around fc, manual carrier frequency control, and coherent baseband reconstruction.',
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
        {
          system: 'ATSC 8-VSB Digital Television & Analog Broadcast TV (VSB+C)',
          role: 'Preserves low-frequency luminance, sync, and 8-level digital symbols inside a standardized 6 MHz RF channel.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-4',
          title: 'Calculating Broadcast VSB Channel Bandwidth',
          problemStatement:
            'A composite video signal has maximum baseband bandwidth W = 4.5 MHz. If the vestigial shaping filter rolls off linearly over fv = 0.75 MHz around fc, find the total VSB RF bandwidth.',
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
        {
          id: 'ex-ch2-4b',
          title: 'Envelope Error Estimate in VSB + Carrier (VSB+C) Broadcast Receivers',
          problemStatement:
            'A VSB+C signal adds a large carrier term so s(t) = Ac{[1 + μ m(t)]cos(ωc t) − μ m_q(t)sin(ωc t)}. Derive the envelope E(t) and show why keeping μ moderate (e.g. μ ≤ 0.5) keeps quadrature envelope distortion negligible.',
          given: ['s(t) = Ac{[1 + μ m(t)]cos(ωc t) − μ m_q(t)sin(ωc t)}', 'fc >> W'],
          steps: [
            {
              label: 'Compute exact instantaneous envelope √(I² + Q²)',
              mathLatex: 'E(t) = A_c\\sqrt{\\big[1 + \\mu m(t)\\big]^2 + \\big[\\mu m_q(t)\\big]^2} = A_c\\big[1 + \\mu m(t)\\big]\\sqrt{1 + \\left(\\frac{\\mu m_q(t)}{1 + \\mu m(t)}\\right)^2}',
              explanation: 'Unlike Conventional AM where Q(t) = 0, VSB retains a residual quadrature component m_q(t).',
            },
            {
              label: 'Expand for small quadrature ratio',
              mathLatex: 'E(t) \\approx A_c\\big[1 + \\mu m(t)\\big] + \\frac{A_c \\mu^2 m_q^2(t)}{2[1 + \\mu m(t)]}',
              explanation: 'Second-order distortion scales as μ², so keeping μ moderate (and preserving a larger carrier) suppresses envelope error in cheap TV sets.',
            },
          ],
          finalAnswer: 'Envelope distortion scales quadratically with μ m_q(t); keeping μ ≤ 0.5 (or using coherent detection) ensures clean video recovery.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-4',
          myth: 'The partial vestige around fc in VSB distorts low-frequency components after demodulation.',
          reality:
            'Because H_VSB(fc + f) + H_VSB(fc − f) = 1 across |f| ≤ fv, the upper- and lower-sideband contributions add back to flat unity gain at baseband.',
          engineeringConsequence:
            'Filter design must enforce exact odd symmetry at the −6 dB (0.5 amplitude) crossover point fc.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-4',
          prompt:
            'If a VSB filter has magnitude 0.72 at fc + 150 kHz (inside the vestigial band), what must its magnitude be at fc − 150 kHz for distortionless coherent recovery?',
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
          prompt:
            'A baseband signal with W = 50 kHz is transmitted using VSB with vestige transition width fv = 10 kHz. What is the occupied VSB transmission bandwidth?',
          options: ['40 kHz', '50 kHz', '60 kHz', '100 kHz'],
          correctIndex: 2,
          explanation: 'VSB transmits one full sideband (W = 50 kHz) plus the vestige (fv = 10 kHz), giving B = W + fv = 60 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'VSB transmits one full sideband plus a small vestige fv to handle baseband messages with DC/low-frequency content.',
        'Odd filter symmetry H(fc + f) + H(fc − f) = 1 guarantees flat distortionless reconstruction under coherent detection.',
        'Occupied VSB bandwidth equals B = W + fv; VSB+C trades carrier power for envelope compatibility.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-5',
      slug: 'am-family-comparison',
      chapterId: 'dc-ch2',
      order: 5,
      title: 'Conventional AM vs DSB-SC vs SSB vs VSB',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 28,
      introduction:
        'Now that you have studied Conventional AM, DSB-SC, SSB, and VSB individually, bring all four linear amplitude modulation techniques side by side. Every architectural choice trades transmitter power efficiency, occupied RF bandwidth, low-frequency DC fidelity, hardware complexity, and noise performance.',
      objectives: [
        {
          id: 'ch2-t5-obj1',
          code: 'LO-2.5a',
          statement:
            'Compare Conventional AM, DSB-SC, SSB, and VSB across bandwidth (2W, 2W, W, W + fv), power efficiency, generation/detection hardware, DC support, and applications.',
          bloomLevel: 'evaluate',
        },
        {
          id: 'ch2-t5-obj2',
          code: 'LO-2.5b',
          statement:
            'Select and justify the optimal AM-family scheme given real constraints on spectrum, power budget, DC content, and receiver cost.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topics 2.1–2.4: AM, DSB-SC, SSB, and VSB'],
      concepts: [
        {
          id: 'ch2-c5a',
          title: 'Power vs. Bandwidth vs. Hardware Complexity Matrix',
          summary:
            'No single AM technique dominates every metric: Conventional AM optimizes receiver simplicity, DSB-SC removes carrier overhead, SSB minimizes bandwidth, and VSB preserves DC with near-SSB efficiency.',
          whyItExists:
            'System architects must match modulation structure to physical link constraints—one broadcast tower vs. millions of radios, power-starved sensors, congested HF voice bands, or broadband video.',
          howItWorks:
            '• Conventional AM: B = 2W, η ≤ 33.3% (tone), carrier present, diode envelope Rx, broadcast/ATC. • DSB-SC: B = 2W, η = 100%, balanced/ring Tx, coherent Costas Rx, FM-stereo/telemetry. • SSB: B = W, η = 100%, filter/Hartley/Weaver Tx, coherent BFO Rx, HF voice/FDM (no DC). • VSB: B = W + fv, η ≈ 100% (or reduced with VSB+C), vestigial BPF Tx, coherent Rx, TV/broadband DC.',
          keyTakeaways: [
            'Bandwidth hierarchy: SSB (W) < VSB (W + fv) < DSB-SC (2W) = Conventional AM (2W).',
            'Power efficiency: DSB-SC, SSB, and VSB reach ~100% sideband efficiency vs. ≤ 33.3% (single-tone) for Conventional AM.',
            'Conventional AM works with cheap diode envelope detectors; DSB-SC, SSB, and VSB require synchronous coherent carrier recovery.',
          ],
        },
      ],
      theoryParagraphs: [
        'Each member of the amplitude modulation family solves a specific engineering bottleneck. Conventional AM transmits carrier plus two sidebands (2W) so millions of inexpensive broadcast receivers can recover audio using a passive diode and RC network, provided μ ≤ 1. DSB-SC discards the carrier (2W) via balanced/ring modulators to achieve 100% power efficiency, shifting synchronization to a Costas or squaring coherent receiver.',
        'SSB cuts bandwidth in half (W) by removing both carrier and one mirror sideband via crystal filtering, Hartley phasing, or Weaver mixing—ideal for voice channels with natural low-frequency gaps (300–3400 Hz). VSB restores low-frequency and DC fidelity for video and pulse waveforms by shaping a complementary vestige across fc (W + fv). Evaluate all four live under identical message, carrier, and noise conditions below.',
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
          physicalInterpretation:
            'SSB achieves the 50% minimum spectral footprint; VSB adds only fv to preserve DC and realizable filter transitions.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Comparing Ideal AWGN Figure of Merit Across AM Schemes',
          explanation:
            'Compute post-detection SNR_O relative to baseband benchmark γ = S_R / (N0 W) assuming matched coherent detection where applicable.',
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
        {
          system: 'AM Broadcast (Conventional AM) vs. HF Voice (SSB) vs. ATSC TV (8-VSB)',
          role: 'Demonstrates how real-world standards pick the exact AM family member matching receiver cost, power budget, and baseband DC content.',
        },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-5',
          title: 'Selecting an AM Scheme for a 50 kHz Speech-plus-Telemetry Band',
          problemStatement:
            'A baseband signal occupies 0–10 kHz with crucial DC telemetry levels. Compare occupied RF bandwidth for Conventional AM, DSB-SC, SSB, and VSB (fv = 2 kHz), and choose the best scheme.',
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
          reality:
            'Although SSB admits half the RF noise power (N0 W vs. 2 N0 W), DSB-SC coherently adds its correlated upper and lower sidebands while noise adds incoherently—giving identical Figure of Merit FoM = 1 at equal received power.',
          engineeringConsequence:
            'Choose SSB over DSB-SC primarily for 50% spectrum conservation, not an inherent ideal-AWGN SNR advantage.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-5',
          prompt:
            'Rank Conventional AM (μ = 0.8), DSB-SC, SSB, and VSB (fv = 0.2 W) from lowest to highest occupied RF bandwidth and identify which allows passive diode envelope detection.',
          hint: 'Compare W, 1.2W, and 2W; check which carries an unmodulated carrier component.',
          solutionSummary:
            'Bandwidth: SSB (W) < VSB (1.2W) < Conventional AM = DSB-SC (2W). Only Conventional AM supports simple diode envelope detection.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-5',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-5',
          type: 'conceptual',
          prompt:
            'Which AM-family modulation scheme requires coherent demodulation, occupies B = W + fv, and preserves baseband DC/low-frequency energy cleanly?',
          options: ['Conventional AM', 'DSB-SC', 'SSB', 'VSB'],
          correctIndex: 3,
          explanation:
            'VSB uses an odd-symmetric vestige fv around fc so DC and low frequencies reconstruct accurately under coherent detection.',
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
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
  ],
};

export const chapter3Angle: ChapterModule = {
  id: 'dc-ch3',
  subjectId: 'digital-communications',
  number: 3,
  slug: 'angle-modulation',
  title: 'Angle Modulation & Communication Receivers',
  subtitle:
    'FM, PM, Bessel sidebands, Carson’s rule, Direct & Indirect FM generation, discriminators, PLL, threshold, Superheterodyne & FM Stereo receivers',
  status: 'published',
  version: '2.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Investigate nonlinear constant-envelope frequency and phase modulation, Bessel spectral sidebands, Carson’s rule, direct and indirect FM generation, discriminators, PLL tracking, and superheterodyne AM/FM/FM-Stereo broadcast receivers.',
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
      statement: 'Analyze direct varactor FM, Armstrong indirect FM, frequency discriminators, PLL tracking, and the FM threshold effect.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch3-obj-4',
      code: 'LO-3.4',
      statement: 'Design and evaluate superheterodyne communication receivers (sensitivity, selectivity, dynamic range, image rejection) and AM/FM/FM-Stereo broadcast architectures.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'Frequency & Phase Modulation Principles',
    'Bessel Sidebands & Carson’s Rule',
    'Narrowband vs. Wideband FM, Generation & AM/FM/PM Comparison',
    'FM Discriminators, PLL & Threshold Effect',
    'Communication Receivers, Metrics & Superheterodyne Architecture',
    'AM, FM & FM Stereo Broadcast Receivers',
  ],
  topics: [
    {
      id: 'ch3-topic-1',
      slug: 'fm-and-pm-principles',
      chapterId: 'dc-ch3',
      order: 1,
      title: 'Frequency & Phase Modulation Principles',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 26,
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
          statement: 'Distinguish Frequency Modulation (FM, phase integrates m(t)) from Phase Modulation (PM, phase tracks m(t) directly) and exploit their integrator–differentiator duality.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch3-t1-obj3',
          code: 'LO-3.1c',
          statement: 'Define frequency deviation Δf, phase deviation Δθ, sinusoidal modulation index β, and general bandlimited deviation ratio D = Δf / W.',
          bloomLevel: 'apply',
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
        {
          id: 'ch3-c1b',
          title: 'FM & PM Duality and Deviation Ratio D for Arbitrary Messages',
          summary: 'An FM modulator driven by m(t) produces the exact same waveform as a PM modulator driven by ∫ m(τ)dτ (and vice versa with d/dt), while arbitrary bandlimited signals generalize β = Δf/fm into the deviation ratio D = Δf/W.',
          whyItExists: 'Hardware transmitters often build phase modulators from crystal oscillators and place a simple RC integrator ahead of them to synthesize rock-stable Indirect FM.',
          howItWorks: 'Setting φ_FM(t) = 2π kf ∫ m(τ) dτ directly matches φ_PM(t) = kp g(t) whenever g(t) = (2π kf / kp) ∫ m(τ) dτ. For non-sinusoidal speech or music of highest frequency W Hz, peak frequency deviation is Δf = kf max|m(t)| and the deviation ratio D = Δf / W replaces single-tone β.',
          keyTakeaways: [
            'FM of m(t) ≡ PM of ∫ m(τ) dτ; PM of m(t) ≡ FM of dm(t)/dt.',
            'Single-tone modulation index β = Δf / fm generalizes to deviation ratio D = Δf / W for multi-tone audio.',
            'Because phase is continuous inside the sine/cosine argument, angle modulation is fundamentally nonlinear: s(m1 + m2) ≠ s(m1) + s(m2).',
          ],
        },
      ],
      theoryParagraphs: [
        'Write any carrier wave as $s(t) = A_c\\cos[\\theta(t)]$, where $A_c$ is the constant carrier amplitude and $\\theta(t) = 2\\pi f_c t + \\phi(t)$ is the instantaneous angle in radians. Without modulation ($\\phi(t) = 0$), the angle grows linearly at $2\\pi f_c\\text{ rad/s}$, producing uniform cycles spaced by $1/f_c$ seconds. Changing the angle means adding a message-dependent phase shift $\\phi(t)$ that squeezes wave crests closer together or stretches them farther apart.',
        'Instantaneous frequency $f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta(t)}{dt} = f_c + \\frac{1}{2\\pi}\\frac{d\\phi(t)}{dt}$ measures how fast that angle advances at instant $t$. Frequency Modulation (FM) sets $f_i(t) = f_c + k_f m(t)$, so phase equals the integral of the message; Phase Modulation (PM) sets $\\phi(t) = k_p m(t)$ directly. Both produce constant-envelope signals of identical average power $A_c^2/2$, yet behave differently when modulating frequency $f_m$ varies.',
        'FM and PM are exact mathematical duals: feeding the time integral $\\int_{-\\infty}^t m(\\tau)\\,d\\tau$ into a PM modulator generates pure FM, whereas feeding the derivative $dm(t)/dt$ into an FM modulator generates pure PM. For multi-tone or continuous baseband waveforms limited to $W\\text{ Hz}$, peak frequency deviation $\\Delta f = k_f \\max_t |m(t)|$ defines the general deviation ratio $D = \\Delta f / W$, replacing the single-tone index $\\beta = \\Delta f / f_m$.',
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
        {
          id: 'eq-deviation-ratio-d',
          name: 'General Peak Deviation & Deviation Ratio D',
          latex: '\\Delta f = k_f \\max_t |m(t)|, \\qquad D = \\frac{\\Delta f}{W}, \\qquad \\Delta\\theta_{\\text{PM}} = k_p \\max_t |m(t)|',
          variables: [
            { symbol: '\\Delta f', meaning: 'Peak frequency deviation from fc', unit: 'Hz' },
            { symbol: 'W', meaning: 'Highest baseband message frequency', unit: 'Hz' },
            { symbol: 'D', meaning: 'Multi-tone / wideband FM deviation ratio', unit: 'dimensionless' },
          ],
          assumptions: ['Message m(t) bandlimited to W Hz with finite peak amplitude'],
          physicalInterpretation: 'Generalizes sinusoidal β = Δf / fm to arbitrary voice, music, and composite baseband waveforms.',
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
        {
          stepNumber: 3,
          title: 'FM & PM Duality: Integrator and Differentiator Equivalence',
          explanation: 'Match the phase terms of an FM modulator driven by m(t) and a PM modulator driven by g(t) to convert between FM and PM architectures.',
          latex: '2\\pi k_f \\int_{-\\infty}^t m(\\tau)\\,d\\tau = k_p\\,g(t) \\iff g(t) = \\frac{2\\pi k_f}{k_p}\\int_{-\\infty}^t m(\\tau)\\,d\\tau, \\qquad \\text{FM}\\big[m(t)\\big] \\equiv \\text{PM}\\!\\left[\\int m\\right]',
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
        {
          id: 'ex-ch3-1b',
          title: 'Multi-Tone FM Peak Deviation & Deviation Ratio D',
          problemStatement: 'A two-tone signal m(t) = 3 cos(2π·2000t) + 2 cos(2π·5000t) V drives an FM modulator with kf = 8 kHz/V. Find peak deviation Δf, baseband width W, and deviation ratio D.',
          given: ['m(t) = 3 cos(2π·2kHz t) + 2 cos(2π·5kHz t) V', 'kf = 8 kHz/V'],
          steps: [
            {
              label: 'Find peak message voltage and peak frequency deviation',
              mathLatex: '\\max|m(t)| = 3 + 2 = 5\\text{ V} \\implies \\Delta f = k_f \\max|m(t)| = (8\\text{ kHz/V})(5\\text{ V}) = 40\\text{ kHz}',
              explanation: 'Because 2 kHz and 5 kHz reach +1 simultaneously, peak amplitude equals 3 + 2 = 5 V.',
            },
            {
              label: 'Compute deviation ratio D',
              mathLatex: 'W = \\max(2\\text{ kHz}, 5\\text{ kHz}) = 5\\text{ kHz} \\implies D = \\frac{\\Delta f}{W} = \\frac{40\\text{ kHz}}{5\\text{ kHz}} = 8.0',
              explanation: 'D = 8.0 governs the multi-tone Carson bandwidth BT ≈ 2(Δf + W) = 90 kHz.',
            },
          ],
          finalAnswer: 'Δf = 40 kHz, W = 5 kHz, deviation ratio D = 8.0.',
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
        'FM and PM are duals linked by time differentiation/integration of m(t), and D = Δf / W generalizes β to multi-tone waveforms.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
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
      misconceptions: [
        {
          id: 'misc-ch3-2',
          myth: 'Carson’s Rule gives the exact cutoff beyond which all FM sidebands equal strictly zero.',
          reality:
            'Because Jn(β) never stays identically zero for finite β, exact FM bandwidth is theoretically infinite; Carson’s Rule BT ≈ 2(Δf + fm) captures ~98–99% of signal power, while 1%-amplitude truncation |Jn(β)| ≥ 0.01 can be slightly wider at moderate β.',
          engineeringConsequence:
            'Verify adjacent-channel interference against exact Bessel lines (especially for moderate β = 2–5), not solely Carson’s Rule.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-2',
          prompt:
            'A non-sinusoidal voice/music message bandlimited to W = 12 kHz produces peak FM frequency deviation Δf = 48 kHz. Compute the deviation ratio D and multi-tone Carson bandwidth BT = 2(Δf + W).',
          hint: 'Substitute W = 12 kHz in place of fm: D = Δf / W and BT = 2(D + 1)W.',
          solutionSummary: 'D = 48 / 12 = 4.0; Carson bandwidth BT = 2(48 + 12) = 120 kHz.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-2a',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-2',
          type: 'numerical',
          prompt:
            'A single-tone FM signal has peak frequency deviation Δf = 45 kHz and modulating frequency fm = 15 kHz. What are β and Carson’s Rule bandwidth BT?',
          options: [
            'β = 3.0, BT = 90 kHz',
            'β = 3.0, BT = 120 kHz',
            'β = 0.33, BT = 30 kHz',
            'β = 4.0, BT = 150 kHz',
          ],
          correctIndex: 1,
          explanation: 'β = Δf / fm = 45 / 15 = 3.0; Carson’s Rule gives BT = 2(Δf + fm) = 2(45 + 15) = 120 kHz.',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch3-2b',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-2',
          type: 'conceptual',
          prompt:
            'Why does the carrier component at fc vanish in single-tone FM when β ≈ 2.405?',
          options: [
            'Transmitted power drops to zero',
            'J0(2.405) ≈ 0, so 100% of the constant total power Ac²/2 sits in the sidebands',
            'The modulating signal switches off',
            'Frequency deviation collapses to zero',
          ],
          correctIndex: 1,
          explanation: 'Total power Ac²/2 is conserved; at roots of J0(β), all energy transfers into ±n fm Bessel sidebands.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Jacobi–Anger expansion expresses single-tone FM/PM as discrete sidebands at fc ± n·fm weighted by Jn(β).',
        'Total power Ac²/(2R) stays strictly conserved across all sidebands for every modulation index β.',
        'Carson’s Rule BT ≈ 2(Δf + W) = 2(D + 1)W estimates ≥ 98%-power transmission bandwidth across NBFM and WBFM.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch3-topic-3',
      slug: 'narrowband-vs-wideband-fm',
      chapterId: 'dc-ch3',
      order: 3,
      title: 'Narrowband vs. Wideband FM, Generation & AM/FM/PM Comparison',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 30,
      introduction:
        'Depending on modulation index β, Frequency Modulation splits into Narrowband FM (β ≪ 1, bandwidth 2W) and Wideband FM (β > 1). Real transmitters synthesize FM via either Direct FM (varactor VCO + AFC loop) or Indirect Armstrong synthesis (crystal NBFM + multipliers), and knowing when to pick AM, FM, or PM is a cornerstone of RF system engineering.',
      objectives: [
        {
          id: 'ch3-t3-obj1',
          code: 'LO-3.2b',
          statement: 'Linearize Narrowband FM for β << 1 and contrast its quadrature sideband phasor with Conventional AM.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch3-t3-obj2',
          code: 'LO-3.2c',
          statement: 'Compare Direct FM generation (varactor VCO with AFC stabilization) against Armstrong Indirect FM synthesis (multipliers and mixers).',
          bloomLevel: 'apply',
        },
        {
          id: 'ch3-t3-obj3',
          code: 'LO-3.2d',
          statement: 'Evaluate AM, FM, and PM side by side across bandwidth, envelope constancy, PA efficiency, noise immunity, and hardware complexity.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 3.2 Bessel Sidebands & Carson’s Rule', 'Topic 2.5 AM Family Comparison'],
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
            'Because NBFM neglects quadratic φ²/2 terms, small amplitude ripple ΔA/A ≈ β²/4 exists before limiting.',
          ],
        },
        {
          id: 'ch3-c3b',
          title: 'Direct FM (Varactor VCO + AFC) vs. Indirect FM (Armstrong Synthesis)',
          summary: 'Direct FM varies the tank capacitance/inductance of an LC oscillator directly with m(t) (using a varactor diode + AFC loop), whereas Indirect FM generates crystal-stable NBFM and scales β via ×N frequency multipliers.',
          whyItExists: 'LC VCOs achieve huge linear Δf swings effortlessly but drift with temperature; crystal oscillators hold ppm accuracy but tolerate only tiny frequency pulls.',
          howItWorks: 'In Direct FM, reverse-biasing a varactor diode changes tank capacitance C(t) = C0 − ΔC(t); keeping ΔC/C0 ≪ 1 linearizes resonant frequency f0(t) ≈ fc + kf m(t), while a crystal-referenced Automatic Frequency Control (AFC) feedback loop locks the long-term average carrier to fc. In Armstrong Indirect FM, a balanced modulator adds ±90°-shifted phase terms to a crystal carrier to form NBFM (β ≈ 0.2), then ×n multipliers scale fc and Δf while mixers translate fc without changing Δf.',
          keyTakeaways: [
            'Direct Varactor FM: simple wideband swing, linearized for ΔC/C0 ≪ 1, needs AFC loop to stop carrier thermal drift.',
            'Indirect Armstrong FM: crystal-locked carrier accuracy without AFC; multipliers scale both fc and Δf/β, mixers shift fc only.',
            'Both Direct PLL-synthesized VCOs and Indirect Armstrong transmitters power modern commercial FM and VHF radios.',
          ],
        },
        {
          id: 'ch3-c3c',
          title: 'Comprehensive Comparison: AM vs. FM vs. PM',
          summary: 'Conventional AM minimizes receiver cost at fixed 2W bandwidth; FM trades extra bandwidth 2(Δf+W) for constant-envelope PA efficiency, limiter immunity, and quadratic β² noise gain; PM offers constant phase deviation ideal for digital phase modulation and indirect FM.',
          whyItExists: 'No single modulation optimizes bandwidth, power efficiency, transmitter nonlinearity tolerance, and noise resilience simultaneously.',
          howItWorks: '• Bandwidth: AM/DSB = 2W (SSB = W) vs. FM/PM = 2(Δf + W). • Envelope & Amplifier: AM varies envelope (linear Class-A/AB PA required); FM/PM hold constant Ac (high-efficiency Class-C/E nonlinear PA allowed). • AWGN Performance: AM FOM ≤ 1/3 (DSB/SSB = 1); FM FOM = (3/2)β² above ~10 dB threshold (3× PM’s ½β² for tones). • Interference: AM signals mix audibly; FM exhibits strong Capture Effect.',
          keyTakeaways: [
            'Choose SSB/AM when RF spectrum is tightly scarce (e.g., HF voice, 10 kHz MW broadcast) or ultra-cheap diode receivers dominate.',
            'Choose WBFM when power efficiency, high audio fidelity, and interference capture outweigh channel width (88–108 MHz radio).',
            'Choose PM (and its discrete cousins BPSK/QPSK) when digital symbol phase states or indirect crystal frequency synthesis are needed.',
          ],
        },
      ],
      theoryParagraphs: [
        'Expanding $A_c\\cos(2\\pi f_c t + \\phi(t))$ via $\\cos(A+B) = \\cos A\\cos B - \\sin A\\sin B$ gives $A_c\\cos(\\omega_c t)\\cos(\\phi) - A_c\\sin(\\omega_c t)\\sin(\\phi)$. When maximum phase deviation satisfies $|\\phi(t)| \\ll 1\\text{ rad}$ (Narrowband FM, $\\beta \\le 0.3$), small-angle approximations $\\cos(\\phi) \\approx 1$ and $\\sin(\\phi) \\approx \\phi(t)$ simplify the signal to $A_c\\cos(\\omega_c t) - A_c\\phi(t)\\sin(\\omega_c t)$, occupying only $2W$ bandwidth—identical to AM, but with sidebands rotated $90^\\circ$ into quadrature.',
        'Engineers generate Wideband FM ($\\beta = 5+$) using two classic architectures. Direct FM modulates the resonant frequency $f_i(t) = 1/(2\\pi\\sqrt{L C(t)})$ of a Voltage-Controlled Oscillator (VCO) directly via a reverse-biased varactor diode; provided fractional capacitance swing $\\Delta C/C_0 \\ll 1$, frequency deviation is linear in $m(t)$, and an Automatic Frequency Control (AFC) loop comparing the average VCO frequency against a crystal reference eliminates thermal center-frequency drift. Conversely, Armstrong’s Indirect FM begins with a rock-solid crystal NBFM stage ($\\beta_1 \\approx 0.2$), passes it through nonlinear frequency multipliers ($\\times n$, scaling both $f_c$ and $\\Delta f/\\beta$ by $n$), and uses a mixer to shift $f_c$ to the target RF channel without changing $\\Delta f$.',
        'Comparing AM, FM, and PM highlights the classic power–bandwidth–hardware trade-off. Conventional AM occupies $2W$ and allows diode envelope detection, but wastes $\\ge 67\\%$ of power in its carrier and requires linear RF power amplifiers. FM and PM hold constant envelope $A_c$—enabling saturating high-efficiency Class-C RF power amplifiers and receiver hard limiters—and exchange wider Carson bandwidth $2(\\Delta f + W)$ for quadratic SNR gain above the ~10 dB threshold.',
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
          id: 'eq-direct-varactor-fm',
          name: 'Direct Varactor LC Oscillator FM Linearization',
          latex: 'C(t) = C_0 - \\Delta C(t), \\quad \\left|\\frac{\\Delta C}{C_0}\\right| \\ll 1 \\implies f_i(t) = \\frac{1}{2\\pi\\sqrt{LC(t)}} \\approx f_c\\left(1 + \\frac{\\Delta C(t)}{2 C_0}\\right)',
          variables: [
            { symbol: 'C_0', meaning: 'Quiescent varactor + tank capacitance', unit: 'F' },
            { symbol: '\\Delta C(t)', meaning: 'Message-driven capacitance variation proportional to m(t)', unit: 'F' },
          ],
          assumptions: ['Abrupt/hyperabrupt varactor operating in small fractional swing |ΔC/C0| << 1'],
          physicalInterpretation: 'First-order binomial expansion yields linear frequency modulation kf proportional to f_c/(2 C0), stabilized by an AFC crystal loop.',
        },
        {
          id: 'eq-armstrong-mult',
          name: 'Armstrong Multiplier & Mixer Scaling',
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
          title: 'Deviation Ratio in Multi-Stage Armstrong Indirect FM Synthesis',
          explanation: 'Apply a ×N1 multiplier, heterodyne mix with f_LO, and apply a ×N2 multiplier.',
          latex: '\\beta_{\\text{final}} = (N_1 N_2) \\beta_{\\text{NBFM}}, \\qquad f_{c,\\text{final}} = N_2 |N_1 f_{c0} \\pm f_{\\text{LO}}|',
        },
        {
          stepNumber: 2,
          title: 'Small-Swing Binomial Linearization of Direct Varactor FM',
          explanation: 'Substitute C(t) = C0(1 − k m(t)) into resonant frequency f_i(t) = f_c (1 − k m(t))^{−1/2} and expand via (1 − x)^{−1/2} ≈ 1 + x/2.',
          latex: 'f_i(t) = f_c\\big(1 - k\\,m(t)\\big)^{-1/2} \\approx f_c + \\left(\\frac{k f_c}{2}\\right) m(t) \\implies k_f = \\frac{k f_c}{2}',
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
        { system: 'Armstrong Indirect FM vs. PLL-Stabilized Varactor VCOs', role: 'Modern broadcast and RF ICs pair a varactor VCO inside a fractional-N PLL (combining direct FM wideband swing with crystal AFC stability).' },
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
        {
          id: 'ex-ch3-3b',
          title: 'Direct Varactor FM Sensitivity & Linearity Bound',
          problemStatement: 'A 10 MHz LC oscillator has quiescent tank capacitance C0 = 40 pF. A baseband message varies capacitance by ΔC_max = ±0.4 pF. Find peak frequency deviation Δf and verify small-swing linearity.',
          given: ['fc = 10 MHz', 'C0 = 40 pF', 'ΔC_max = 0.4 pF'],
          steps: [
            {
              label: 'Check fractional capacitance swing',
              mathLatex: '\\frac{\\Delta C_{\\max}}{C_0} = \\frac{0.4\\text{ pF}}{40\\text{ pF}} = 0.01\\; (1\\% \\ll 1)',
              explanation: 'Second-order distortion term ~ (ΔC/C0)² ≈ 10⁻⁴ is negligible.',
            },
            {
              label: 'Compute peak frequency deviation Δf',
              mathLatex: '\\Delta f \\approx f_c \\frac{\\Delta C_{\\max}}{2 C_0} = (10\\text{ MHz})(0.005) = 50\\text{ kHz}',
              explanation: 'A tiny 1% capacitance swing yields ±50 kHz FM deviation directly.',
            },
          ],
          finalAnswer: 'Δf = 50 kHz with < 0.01% second-order harmonic nonlinearity.',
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
          prompt: 'Compare the Carson bandwidth and RF amplifier class choice for Conventional AM (W = 15 kHz) vs. WBFM (Δf = 75 kHz, W = 15 kHz).',
          hint: 'Evaluate 2W vs. 2(Δf + W) and check whether envelope variations require linear amplification.',
          solutionSummary: 'AM needs 30 kHz and a linear amplifier (to avoid clipping envelope peaks); WBFM needs 180 kHz and permits a high-efficiency nonlinear Class-C amplifier.',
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
        'Direct FM uses a varactor VCO + crystal AFC loop; Indirect Armstrong FM uses crystal NBFM + ×n multipliers + mixer.',
        'AM conserves RF spectrum and receiver cost; FM/PM hold constant envelope Ac for Class-C efficiency and trade Carson bandwidth for high SNR.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch3-topic-4',
      slug: 'fm-discriminators-pll-threshold',
      chapterId: 'dc-ch3',
      order: 4,
      title: 'FM Discriminators, PLL & Threshold Effect',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 30,
      introduction:
        'Recovering an FM message requires converting instantaneous frequency variations back into baseband voltage. Practical receivers pair a bandpass hard limiter with analog frequency discriminators (slope, balanced Foster–Seeley, or ratio detectors), zero-crossing counters, quadrature DSP algorithms, or a Phase-Locked Loop (PLL)—each bounded at low SNR by the sharp FM threshold.',
      objectives: [
        {
          id: 'ch3-t4-obj1',
          code: 'LO-3.3a',
          statement: 'Compare limiter-differentiator, slope/balanced discriminators, zero-crossing detectors, and discrete quadrature FM demodulation.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch3-t4-obj2',
          code: 'LO-3.3b',
          statement: 'Analyze linearized PLL transfer functions, lock vs. capture range, and the physical origin of FM threshold click noise.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 3.2 Carson’s Rule', 'Topic 2.3 Envelope Detection'],
      concepts: [
        {
          id: 'ch3-c4a',
          title: 'Slope, Balanced Discriminators, Limiter-Differentiator & Quadrature DSP',
          summary: 'A slope detector converts Δf into ΔA on the skirt of a detuned LC filter, balanced/ratio discriminators cancel DC carrier offset and amplitude noise, limiter-differentiators turn d/dt into linear envelope, and DSP receivers compute arg(z[n] z*[n−1]).',
          whyItExists: 'Envelope variations from fading or ignition noise must be erased before frequency detection so amplitude perturbations are not misread as frequency swings.',
          howItWorks: 'Single-slope LC tuning suffers narrow linearity and AM sensitivity. Placing two LC tanks symmetrically at fc ± δf (balanced/Foster–Seeley discriminator) gives an S-curve with zero DC output at fc and doubled linear range; a Ratio Detector adds a large stabilizing capacitor for built-in AM limiting. In SDR/DSP, analytic samples z[n] recover Δθ[n] = atan2(Im{z[n]z*[n−1]}, Re{z[n]z*[n−1]}), while zero-crossing detectors fire constant-area pulses at every positive crossing followed by an LPF.',
          keyTakeaways: [
            'Hard limiters enforce constant amplitude without disturbing zero crossings (where 100% of FM phase resides).',
            'Balanced discriminators produce a symmetric S-curve centered at fc for linear Δf-to-voltage conversion.',
            'Below ~10–12 dB pre-detection SNR, noise vectors occasionally encircle the origin, creating ±2π phase clicks (FM threshold).',
          ],
        },
        {
          id: 'ch3-c4b',
          title: 'Linearized Phase-Locked Loop (PLL), Lock Range & Capture Range',
          summary: 'A PLL locks an internal VCO onto incoming carrier phase via negative feedback (Phase Detector → Loop Filter F(s) → VCO); its closed-loop response acts as a tracking LPF while its VCO control voltage reproduces m(t) linearly.',
          whyItExists: 'PLLs eliminate bulky tuned discriminator transformers, track drifting carriers dynamically, and extend the FM threshold 3–5 dB lower than open-loop discriminators.',
          howItWorks: 'In the locked state, small phase errors linearize the multiplier phase detector to gain Kd (V/rad) and the VCO acts as an integrator Kv/s, giving H_PLL(s) = Kd Kv F(s) / (s + Kd Kv F(s)). Two frequency bounds characterize PLLs: Lock (Hold-in) Range Δω_L = ±Kd Kv |F(0)| (how far an already-locked VCO tracks before losing lock) and Capture (Pull-in) Range Δω_C ≤ Δω_L (how close an unlocked signal must come for beat notes passing through F(s) to pull the VCO into lock).',
          keyTakeaways: [
            'In lock, VCO control voltage equals (2π kf / Kv) m(t)—independent of input carrier amplitude.',
            'Capture range Δω_C is narrower than lock range Δω_L because the loop filter attenuates high-frequency beat notes prior to lock.',
            'Choosing loop natural frequency ωn just above message width W gives high-linearity FM tracking with low noise bandwidth.',
          ],
        },
      ],
      theoryParagraphs: [
        'Every FM demodulator translates instantaneous frequency deviation $k_f m(t)$ into baseband voltage after a bandpass hard limiter removes channel amplitude fluctuations. Classic analog receivers achieve this either with a limiter-differentiator ($d s_{\\text{FM}}/dt$ has envelope $2\\pi A_c[f_c + k_f m(t)]$), a zero-crossing counter (triggering fixed-width pulses whose low-pass average scales with $f_i(t)$), or a balanced discriminator pairing two off-tuned LC branches at $f_c \\pm \\delta f$ so the difference of their envelope detectors yields a zero-centered linear S-curve.',
        'In modern DSP and SDR hardware, quadrature FM demodulation extracts instantaneous frequency directly from consecutive analytic I/Q samples: $\\Delta\\theta[n] = \\arg(z[n] z^*[n-1])$. Alternatively, a Phase-Locked Loop (PLL) forces an internal VCO to track $\\theta_i(t)$ via negative feedback: once locked, the linearized phase-domain model has closed-loop transfer function $H_{\\text{PLL}}(s) = \\frac{K_d K_v F(s)}{s + K_d K_v F(s)}$ and outputs $v_{\\text{ctrl}}(t) = (2\\pi k_f / K_v) m(t)$. If the loop begins unlocked, the beat frequency $|f_i - f_{\\text{VCO}}|$ must lie inside the narrower Capture Range $\\Delta\\omega_C$ before the loop pulls into sync, after which it tracks across the wider Lock Range $\\Delta\\omega_L$.',
        'Regardless of detector topology, dropping pre-detection SNR below roughly $10\\text{–}12\\text{ dB}$ triggers the nonlinear FM threshold effect: noise phasors occasionally surpass the carrier amplitude $A_c$ and encircle the I/Q origin, producing sudden $\\pm 2\\pi$ phase slips whose derivatives appear as loud impulsive "clicks" that rapidly collapse output SNR.',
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
        {
          id: 'eq-pll-transfer',
          name: 'Linearized PLL Transfer Function & Lock/Capture Bounds',
          latex: 'H_{\\text{PLL}}(s) = \\frac{\\Theta_o(s)}{\\Theta_i(s)} = \\frac{K_d K_v F(s)}{s + K_d K_v F(s)}, \\qquad \\Delta\\omega_C \\le \\Delta\\omega_L = K_d K_v |F(0)|',
          variables: [
            { symbol: 'K_d', meaning: 'Phase detector conversion gain', unit: 'V/rad' },
            { symbol: 'K_v', meaning: 'VCO frequency sensitivity', unit: 'rad/(s·V)' },
            { symbol: 'F(s)', meaning: 'Loop low-pass filter transfer function', unit: 'dimensionless' },
          ],
          assumptions: ['Small phase error |θ_e| << 1 rad (sin θ_e ≈ θ_e) in locked tracking mode'],
          physicalInterpretation: 'Acts as a narrowband tracking filter around the carrier while extracting m(t) directly from the VCO control node.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'PLL Demodulator Loop Equilibrium',
          explanation: 'In lock, VCO instantaneous frequency equals incoming carrier frequency fc + kf m(t). Since VCO frequency shift equals Kv v_ctrl(t), solve for control voltage.',
          latex: 'K_v v_{\\text{ctrl}}(t) = 2\\pi k_f m(t) \\implies v_{\\text{ctrl}}(t) = \\frac{2\\pi k_f}{K_v} m(t)',
        },
        {
          stepNumber: 2,
          title: 'Second-Order PLL Natural Frequency & Damping with Lag-Lead Filter',
          explanation: 'Insert F(s) = (1 + s τ2)/(1 + s τ1) into H_PLL(s) to obtain a classic 2nd-order control loop whose damping ζ and bandwidth ωn control FM tracking vs. noise rejection.',
          latex: 'H_{\\text{PLL}}(s) = \\frac{2\\zeta\\omega_n s + \\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}, \\qquad \\omega_n = \\sqrt{\\frac{K_d K_v}{\\tau_1}}',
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
        {
          id: 'ex-ch3-4b',
          title: 'PLL Lock Range vs. Capture Range Sizing',
          problemStatement: 'A first-order-filtered PLL has Kd = 0.4 V/rad, Kv = 2π × 50 kHz/V, and DC loop filter gain F(0) = 1, while at the beat offset |F(j Δω_C)| = 0.35. Estimate the one-sided lock range Δf_L and approximate capture range Δf_C.',
          given: ['Kd = 0.4 V/rad', 'Kv/(2π) = 50 kHz/V', '|F(j Δω_C)| ≈ 0.35'],
          steps: [
            {
              label: 'Compute one-sided lock range Δf_L = Kd Kv / (2π)',
              mathLatex: '\\Delta f_L = (0.4\\text{ rad}^{-1})\\cdot(50\\text{ kHz}) = 20\\text{ kHz}',
              explanation: 'Once locked, the PLL holds sync across fc ± 20 kHz.',
            },
            {
              label: 'Estimate approximate capture range Δf_C ≈ Δf_L |F(j Δω_C)|',
              mathLatex: '\\Delta f_C \\approx 20\\text{ kHz} \\times 0.35 = 7.0\\text{ kHz}',
              explanation: 'Attenuation of the beat note through F(s) makes the capture band narrower than the lock band.',
            },
          ],
          finalAnswer: 'One-sided lock range ≈ ±20 kHz; capture range ≈ ±7 kHz.',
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
        'Limiters erase AM noise; balanced discriminators, zero-crossing counters, quadrature DSP, or PLLs convert frequency back to voltage.',
        'Linearized PLLs track carrier phase within Δω_L and pull in signals inside the narrower capture range Δω_C.',
        'Below ~10–12 dB pre-detection SNR, 2π phase clicks trigger rapid FM threshold breakdown.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    topic3SuperhetReceivers,
    topic3BroadcastReceiversAndStereo,
  ],
};

export const chapter4Noise: ChapterModule = {
  id: 'dc-ch4',
  subjectId: 'digital-communications',
  number: 4,
  slug: 'noise-and-performance',
  title: 'Noise, Communication Channels & Link Engineering',
  subtitle:
    'Random processes, Johnson–Nyquist thermal noise, AWGN, receiver SNR & FOM, multipath channels, Friis propagation & link budgets',
  status: 'published',
  version: '2.0.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Master stochastic processes and PSD, Johnson–Nyquist thermal noise and AWGN, pre/post-detection SNR and Figure of Merit across AM/DSB-SC/SSB/PM/FM, physical channel impairments, and complete RF link budget engineering.',
  prerequisites: ['Chapters 1–3', 'Probability, variance & basic calculus'],
  objectives: [
    {
      id: 'ch4-obj-1',
      code: 'LO-4.1',
      statement: 'Characterize random signals and WSS processes using PDF, autocorrelation, and the Wiener–Khinchin Power Spectral Density.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch4-obj-2',
      code: 'LO-4.2',
      statement: 'Compute Johnson–Nyquist thermal noise N = k_B T B, one/two-sided PSD, C/N0, equivalent noise bandwidth, and cascaded Friis Noise Figure.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch4-obj-3',
      code: 'LO-4.3',
      statement: 'Derive and compare pre-detection SNR, post-detection SNR, Figure of Merit (FoM), threshold, and pre/de-emphasis across AM, DSB-SC, SSB, PM, and FM.',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch4-obj-4',
      code: 'LO-4.4',
      statement: 'Analyze multipath fading, Doppler shift, interference vs. noise, Friis free-space path loss, Fresnel clearance, and complete RF link budgets.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'Random Signals, Stochastic Processes & Spectral Density',
    'Thermal Noise, Noise Figure & AWGN Channels',
    'SNR Analysis, Modulation Derivations & Figure of Merit',
    'FM Threshold, Pre/De-Emphasis & Noise Trade-Offs',
    'Communication Channels, Multipath & Physical Impairments',
    'Radio Propagation, Friis Equation & Link Budget Engineering',
  ],
  topics: [
    topic4RandomProcesses,
    {
      id: 'ch4-topic-1',
      slug: 'awgn-and-noise-psd',
      chapterId: 'dc-ch4',
      order: 2,
      title: 'Thermal Noise, Noise Figure & AWGN Channels',
      status: 'published',
      version: '2.0.0',
      estimatedMinutes: 32,
      introduction:
        'Every physical resistor and amplifier operating above absolute zero generates Johnson–Nyquist thermal noise from random Brownian electron motion. In communication links, thermal noise enters at the receiver front end after path attenuation: r(t) = a s(t) + n(t). Mastering available noise power N = k_B T B, one-sided vs. two-sided PSD conventions, equivalent noise bandwidth, matched-filter noise, Carrier-to-Noise Density C/N0, and cascaded Noise Figure connects physics directly to receiver sensitivity.',
      objectives: [
        {
          id: 'ch4-t1-obj1',
          code: 'LO-4.1a',
          statement: 'Derive Johnson–Nyquist open-circuit noise voltage and available thermal noise power N = k_B T B = N0 B, reconciling one-sided vs. two-sided PSD conventions.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t1-obj2',
          code: 'LO-4.1b',
          statement: 'Compute equivalent noise bandwidth B_N, matched-filter output SNR (2 E_s / N0), Carrier-to-Noise Ratio (C/N, C/N0), and cascaded Noise Figure via Friis’s formula.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 4.1 Random Processes & Wiener–Khinchin PSD', 'Topic 3.5 Receiver Sensitivity'],
      concepts: [
        {
          id: 'ch4-c1a',
          title: 'Band-Limited AWGN, Johnson–Nyquist Thermal Noise & PSD Conventions',
          summary: 'A resistor R at temperature T produces mean-square open-circuit noise voltage 4 k_B T R B and transfers maximum available power N = k_B T B into a matched load; its one-sided PSD is N0 = k_B T (f ≥ 0) and two-sided PSD is N0/2 = k_B T/2 (all f).',
          whyItExists: 'Mixing one-sided (N0) and two-sided (N0/2) noise spectral density formulas is a notorious source of 3 dB errors in link budgets, while understanding available power shows why thermal noise floor N0 = k_B T depends only on temperature—not resistor value R.',
          howItWorks: 'Under conjugate load matching (R_L = R), half the open-circuit voltage drops across R_L, transferring P_avail = (v_n,rms / 2)² / R = k_B T B. Integrating one-sided G_n(f) = N0 over [f_c − B/2, f_c + B/2] OR two-sided S_n(f) = N0/2 over both ±[f_c − B/2, f_c + B/2] yields the exact same power N = N0 B. Channel attenuation a scales signal power to a²Ps without changing receiver noise.',
          keyTakeaways: [
            'One-sided convention: N0 = k_B T (f ≥ 0); Two-sided convention: S_n(f) = N0/2 = k_B T/2 (f ∈ (−∞, ∞)). Both give N = N0 B = k_B T B.',
            'At standard room temperature T0 = 290 K, N0 = 4.002 × 10⁻²¹ W/Hz = −174 dBm/Hz.',
            'Cryogenic cooling (e.g., 55 K vs. 290 K) lowers N0 by 7.2 dB—dramatically aiding deep-space receivers.',
          ],
        },
        {
          id: 'ch4-c1b',
          title: 'Equivalent Noise Bandwidth, Matched Filters, C/N0 & Receiver Trade-Offs',
          summary: 'Real filters with sloped skirts admit noise across equivalent noise bandwidth B_N; matched filters maximize output pulse SNR to 2 E_s / N0; and Carrier-to-Noise Density C/N0 = C / N0 decouples received power quality from filter width B.',
          whyItExists: 'Satellite and wireless engineers quote C/N0 (in dB-Hz) so links supporting different data rates/bandwidths can be compared fairly before selecting an IF filter.',
          howItWorks: 'A practical filter H(f) admits noise N = N0 B_N where B_N = (1/|H_max|²) ∫_0^∞ |H(f)|² df (for 1st-order RC, B_N = (π/2)f_3dB). When detecting a known pulse s(t) of energy E_s in AWGN, choosing h(t) = s(T_s − t) (matched filter, previewed for Chapter 6) yields peak SNR = 2 E_s / N0 regardless of pulse shape. Across receiver front ends (see Topic 3.5 for MDS sensitivity), narrowing B cuts admitted noise power N = k_B T_sys B until signal distortion sets the floor, while Friis’s formula governs cascaded Noise Figure.',
          keyTakeaways: [
            'Carrier-to-Noise Ratio C/N = (C/N0) / B shrinks 3 dB whenever receiver noise bandwidth B doubles.',
            'Matched filter output variance is (N0/2) E_s, giving universal peak SNR_max = 2 E_s / N0.',
            'Low noise figure F1 and high gain G1 in the first RF LNA suppress downstream mixer/IF noise.',
          ],
        },
      ],
      theoryParagraphs: [
        'In 1928, John B. Johnson measured thermal voltage fluctuations across conductors and Harry Nyquist derived the underlying statistical physics: random thermal agitation of charge carriers inside any resistance $R$ at absolute temperature $T$ (Kelvin) produces an open-circuit RMS noise voltage $\\sqrt{\\overline{v_n^2}} = \\sqrt{4 k_B T R B}$ inside bandwidth $B$, where $k_B = 1.380649 \\times 10^{-23}\\text{ J/K}$. Connecting a matched load $R_L = R$ extracts the maximum available thermal noise power $P_{n,\\text{avail}} = \\overline{v_n^2}/(4R) = k_B T B$—remarkably independent of $R$.',
        'Two equivalent Spectral Density conventions appear throughout engineering textbooks. Under the one-sided convention (defined over physical positive frequencies $f \\ge 0$), $G_n(f) = N_0 = k_B T$ (in W/Hz). Under the two-sided Fourier convention (defined over $(-\\infty, +\\infty)$ so $R_n(\\tau) = \\mathcal{F}^{-1}\\{S_n(f)\\}$), $S_n(f) = N_0/2 = k_B T / 2$. Because any real bandpass filter of width $B$ spans both $[+f_c - B/2, +f_c + B/2]$ and $[-f_c - B/2, -f_c + B/2]$, integrating either convention yields the identical variance $\\sigma^2 = N_0 B = k_B T B$. For non-rectangular filters, the effective width is the equivalent noise bandwidth $B_N = \\frac{1}{|H(f_0)|^2}\\int_0^\\infty |H(f)|^2\\,df$; for detecting a finite-energy pulse $s(t)$ ($E_s$), a matched filter $h(t) = s(T_s - t)$ achieves the theoretical maximum output SNR $2 E_s / N_0$.',
        'In complete receiver links, path attenuation $a = 10^{-A_{\\text{dB}}/20}$ lowers received carrier power to $C = S_R = a^2 P_s$ while system thermal noise stays fixed at $k_B T_{\\text{sys}} B$, yielding Carrier-to-Noise Ratio $C/N = C/(k_B T_{\\text{sys}} B) = (C/N_0)/B$. Practical active stages inject extra noise quantified by Noise Figure $F = \\text{SNR}_{\\text{in}}/\\text{SNR}_{\\text{out}} = 1 + T_e/T_0$ and combined via Friis’s cascaded formula $F_{\\text{total}} = F_1 + \\frac{F_2 - 1}{G_1} + \\cdots$ (whose receiver sensitivity and SFDR implications are developed in Topic 3.5 and applied to link budgets in Topic 4.6).',
      ],
      equations: [
        {
          id: 'eq-awgn-power',
          name: 'Johnson–Nyquist Thermal Noise & One/Two-Sided PSD Conventions',
          latex: '\\overline{v_n^2} = 4 k_B T R B, \\qquad G_n(f)=N_0=k_B T\\;(f\\ge 0), \\qquad S_n(f)=\\frac{N_0}{2}=\\frac{k_B T}{2}\\;(\\forall f), \\qquad P_n = N_0 B = k_B T B',
          variables: [
            { symbol: 'N_0', meaning: 'One-sided thermal noise PSD (k_B T)', unit: 'W/Hz' },
            { symbol: 'B', meaning: 'Equivalent receiver noise bandwidth B_N', unit: 'Hz' },
            { symbol: 'T', meaning: 'Effective system noise temperature', unit: 'K' },
            { symbol: 'R', meaning: 'Conductor source resistance', unit: 'Ω' },
          ],
          assumptions: ['Frequencies well below quantum limit hf << k_B T (valid across all RF/microwave bands)', 'Matched load for available power k_B T B'],
          physicalInterpretation: 'Reconciles open-circuit resistor noise voltage with load-independent available noise power and both PSD conventions.',
        },
        {
          id: 'eq-narrowband-noise',
          name: 'Attenuated AWGN Channel, C/N0 & Pre-Detection SNR',
          latex: 'r(t) = a\\,s(t) + n(t), \\qquad \\frac{C}{N_0} = \\frac{S_R}{k_B T_{\\text{sys}}}, \\qquad \\text{SNR}_{\\text{pre}} = \\frac{C}{N} = \\frac{a^2 P_s}{N_0 B_N}',
          variables: [
            { symbol: 'a', meaning: 'Linear channel amplitude attenuation factor', unit: 'dimensionless' },
            { symbol: 'P_s', meaning: 'Transmitted modulated signal power', unit: 'W' },
            { symbol: 'C/N_0', meaning: 'Carrier-to-Noise Density ratio', unit: 'Hz (or dB-Hz)' },
          ],
          assumptions: ['Receiver-generated noise n(t) added after path attenuation'],
          physicalInterpretation: 'Separates link power quality (C/N0) from the receiver filter bandwidth trade-off (dividing by B_N lowers C/N).',
        },
        {
          id: 'eq-friis-noise-figure',
          name: 'Receiver Noise Figure & Friis Cascaded Formula',
          latex: 'F = \\frac{\\text{SNR}_{\\text{in}}}{\\text{SNR}_{\\text{out}}} = 1 + \\frac{T_e}{T_0}, \\qquad F_{\\text{total}} = F_1 + \\frac{F_2 - 1}{G_1} + \\frac{F_3 - 1}{G_1 G_2} + \\cdots',
          variables: [
            { symbol: 'F', meaning: 'Linear noise factor (NF_dB = 10 log10 F)', unit: 'dimensionless' },
            { symbol: 'T_e', meaning: 'Effective input noise temperature (T0 = 290 K)', unit: 'K' },
            { symbol: 'G_k', meaning: 'Linear power gain of stage k', unit: 'dimensionless' },
          ],
          assumptions: ['Linear cascaded stages matched across bandwidth B at reference T0 = 290 K'],
          physicalInterpretation: 'First-stage LNA noise F1 and gain G1 dominate total receiver sensitivity by dividing down downstream mixer/IF noise.',
        },
        {
          id: 'eq-matched-filter-snr',
          name: 'Matched-Filter Output Noise & Maximum Pulse SNR',
          latex: 'h_{\\text{MF}}(t) = s(T_s - t) \\implies \\sigma_o^2 = \\frac{N_0}{2}\\int_{-\\infty}^{\\infty} |H(f)|^2\\,df = \\frac{N_0}{2}E_s, \\qquad \\left(\\frac{S}{N}\\right)_{\\max} = \\frac{2 E_s}{N_0}',
          variables: [
            { symbol: 'E_s', meaning: 'Transmitted pulse/symbol energy ∫ s²(t) dt', unit: 'J' },
            { symbol: '\\sigma_o^2', meaning: 'Filtered noise variance at sampling instant t = Ts', unit: 'V²' },
          ],
          assumptions: ['Known deterministic pulse s(t) in AWGN of two-sided PSD N0/2'],
          physicalInterpretation: 'Maximizes instantaneous SNR over all linear filters—depending solely on pulse energy-to-noise ratio Es/N0.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Two-Sided vs. One-Sided PSD Integration Over Passband B',
          explanation: 'An ideal real bandpass filter of width B passes both [+fc − B/2, +fc + B/2] and [−fc − B/2, −fc + B/2] (total two-sided width 2B), matching one-sided integration over [fc − B/2, fc + B/2].',
          latex: 'P_n = 2 \\cdot B \\cdot \\left(\\frac{N_0}{2}\\right) = \\int_{f_c - B/2}^{f_c + B/2} N_0\\,df = N_0 B = k_B T B',
        },
        {
          stepNumber: 2,
          title: 'Friis Cascaded Noise Temperature & Factor Derivation',
          explanation: 'Refer output noise added by stage 1 (gain G1, T_e1) and stage 2 (T_e2) back to the receiver input by dividing stage-2 input noise by G1.',
          latex: 'T_{e,\\text{total}} = T_{e1} + \\frac{T_{e2}}{G_1} \\implies F_{\\text{total}} = 1 + \\frac{T_{e,\\text{total}}}{T_0} = F_1 + \\frac{F_2 - 1}{G_1}',
        },
        {
          stepNumber: 3,
          title: 'Johnson–Nyquist Maximum Available Power & Matched-Filter Cauchy–Schwarz Bound',
          explanation: 'Applying a matched load R_L = R yields half open-circuit voltage across R_L; similarly, Cauchy–Schwarz bounds filter output SNR by 2 E_s / N0.',
          latex: 'P_{n,\\text{avail}} = \\frac{(\\sqrt{\\overline{v_n^2}}/2)^2}{R} = \\frac{4 k_B T R B}{4 R} = k_B T B, \\qquad \\text{SNR}(T_s) = \\frac{\\left|\\int S(f)H(f)e^{j2\\pi f T_s}df\\right|^2}{\\frac{N_0}{2}\\int |H(f)|^2 df} \\le \\frac{2E_s}{N_0}',
        },
      ],
      visualExplanationNote:
        'Configure message waveform, modulation scheme (AM, DSB-SC, SSB, PM, FM), path attenuation, and coupled AWGN parameters (N₀/2, σ², SNR, or kTB) below to inspect all five synchronized signals, spectra, and Gaussian amplitude statistics.',
      simulation: {
        id: 'sim-ch4-awgn-psd',
        title: 'AWGN Communication Channel Simulator (Message → Modulator → Attenuation → AWGN → Rx)',
        description: 'Simulate r(t) = a s(t) + n(t) across all five analog modulation schemes with truly band-limited AWGN.',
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
        { system: 'Cryogenic Ground-Station Low-Noise Amplifiers (LNAs)', role: 'Cooling receiver front ends to 20 K cuts N0 = kB T by >10× compared to room temperature (290 K).' },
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
        {
          id: 'ex-ch4-1b',
          title: 'Two-Stage Receiver LNA + Mixer Cascaded Noise Figure',
          problemStatement: 'A superheterodyne front end cascades a low-noise RF amplifier (NF1 = 2 dB, G1 = 20 dB) into a noisy mixer (NF2 = 10 dB). Find overall noise figure NF_total in dB and effective noise temperature T_e.',
          given: ['F1 = 10^0.2 = 1.585', 'G1 = 10^2 = 100', 'F2 = 10^1.0 = 10.0'],
          steps: [
            {
              label: 'Apply Friis formula in linear units',
              mathLatex: 'F_{\\text{total}} = 1.585 + \\frac{10.0 - 1}{100} = 1.585 + 0.090 = 1.675',
              explanation: 'The 20 dB LNA gain suppresses the mixer’s 10 dB noise penalty by a factor of 100.',
            },
            {
              label: 'Convert back to dB and Kelvin',
              mathLatex: '\\text{NF}_{\\text{total}} = 10\\log_{10}(1.675) = 2.24\\text{ dB}, \\qquad T_e = (1.675 - 1)(290\\text{ K}) = 195.8\\text{ K}',
              explanation: 'Putting the LNA first lowers cascaded NF from 10 dB down to 2.24 dB.',
            },
          ],
          finalAnswer: 'Cascaded NF = 2.24 dB (T_e = 195.8 K).',
        },
        {
          id: 'ex-ch4-1c',
          title: 'Johnson–Nyquist Resistor Noise Voltage vs. Receiver Temperature & Bandwidth',
          problemStatement: 'Compute the open-circuit RMS thermal noise voltage of a 50 Ω resistor across B = 1 MHz at T = 290 K, and compare the input noise floor of a cryogenic 55 K satellite LNA against a 290 K terrestrial receiver (both B = 180 kHz).',
          given: ['R = 50 Ω', 'B = 1 MHz and 180 kHz', 'T = 290 K vs. 55 K'],
          steps: [
            {
              label: 'Compute open-circuit Johnson–Nyquist RMS voltage (50 Ω, 1 MHz, 290 K)',
              mathLatex: 'v_{n,\\text{rms}} = \\sqrt{4 k_B T R B} = \\sqrt{4(1.3806\\times 10^{-23})(290)(50)(10^6)} = 0.895\\,\\mu\\text{V}',
              explanation: 'Into a matched 50 Ω load, delivered power is (0.895 μV / 2)² / 50 = 4.00 fW = k_B T B.',
            },
            {
              label: 'Compare 55 K vs. 290 K noise floor in 180 kHz bandwidth',
              mathLatex: 'P_{n,290} = k_B(290)(1.8\\times 10^5) = -121.4\\text{ dBm}, \\qquad P_{n,55} = -121.4 - 10\\log_{10}\\!\\left(\\frac{290}{55}\\right) = -128.6\\text{ dBm}',
              explanation: 'Cooling the front end from 290 K to 55 K lowers the thermal noise floor by 7.22 dB without narrowing bandwidth.',
            },
          ],
          finalAnswer: 'Open-circuit RMS noise = 0.895 μV (50 Ω, 1 MHz); 55 K receiver beats 290 K by +7.22 dB SNR.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-1',
          myth: 'Channel attenuation shrinks receiver thermal noise along with the signal, leaving SNR unaffected.',
          reality: 'Path loss only attenuates transmitted signal power (a² Ps); thermal agitation inside the receiver LNA and antenna stays fixed at kB T_sys B, so SNR_pre drops dB-for-dB with path attenuation.',
          engineeringConsequence: 'Low-noise amplification belongs directly at the antenna feed before coaxial cable loss degrades F_total.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-1',
          prompt: 'Swap the LNA (NF = 2 dB, G = 20 dB) and a 3 dB passive coaxial feed cable (F = 2, G = 0.5) at the front of a receiver. How much worse does NF_total become if the lossy cable comes BEFORE the LNA?',
          hint: 'Loss before the LNA adds directly in dB: F_cable + (F_LNA − 1)/G_cable = 2 F_LNA.',
          solutionSummary: 'Cable first gives NF ≈ 3 + 2 = 5.0 dB; LNA first gives F = 1.585 + (2−1)/100 = 1.595 (2.03 dB)—a 3 dB sensitivity loss.',
          difficulty: 'intermediate',
        },
        {
          id: 'exe-ch4-1b',
          prompt: 'A single-stage RF receiver front end receives an input test tone with SNR_in = 24.0 dB and measures SNR_out = 19.5 dB at its output (referenced to T0 = 290 K). Calculate the receiver Noise Figure (dB), linear noise factor F, and equivalent input noise temperature T_e (K).',
          hint: 'Use NF_dB = SNR_in,dB − SNR_out,dB, F = 10^(NF_dB / 10), and T_e = (F − 1) T0.',
          solutionSummary: 'NF = 24.0 − 19.5 = 4.5 dB; F = 10^0.45 = 2.818; T_e = (2.818 − 1)(290 K) = 527.3 K (the front end adds 527 K of internal thermal noise).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-1a',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-1',
          type: 'numerical',
          prompt: 'A receiver at T0 = 290 K has noise bandwidth B = 100 kHz and overall Noise Figure NF = 4 dB. What is its input-referred noise floor in dBm?',
          options: ['−174 dBm', '−124 dBm', '−120 dBm', '−114 dBm'],
          correctIndex: 2,
          explanation: 'N_floor = −174 dBm/Hz + 10 log10(10⁵) + 4 dB = −174 + 50 + 4 = −120 dBm.',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch4-1b',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-1',
          type: 'conceptual',
          prompt: 'According to Friis’s cascaded noise figure formula, which receiver stage must simultaneously have the lowest noise figure and high gain?',
          options: [
            'The final baseband audio power amplifier',
            'The first RF Low-Noise Amplifier (LNA) ahead of the mixer',
            'The IF ceramic bandpass filter',
            'The demodulator DC blocker',
          ],
          correctIndex: 1,
          explanation: 'Stage-1 noise F1 adds directly without gain division, while G1 divides down all subsequent stages’ excess noise.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Filtered white noise inside bandwidth B has zero-mean Gaussian distribution and variance σ² = N0 B = kB T B.',
        'Path attenuation reduces received signal power to a²Ps without attenuating receiver thermal noise.',
        'Friis’s formula F_total = F1 + (F2−1)/G1 + ... explains why front-end LNA noise figure dominates receiver sensitivity.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Microwave Engineering / RF Receiver Design', authorOrSource: 'David M. Pozar' },
      ],
    },
    {
      id: 'ch4-topic-2',
      slug: 'snr-fom-and-modulation-comparison',
      chapterId: 'dc-ch4',
      order: 3,
      title: 'SNR Analysis, Modulation Derivations & Figure of Merit',
      status: 'published',
      version: '2.1.0',
      estimatedMinutes: 38,
      introduction:
        'Evaluating noise resilience in analog communication requires decomposing narrowband RF noise into in-phase and quadrature components, deriving exact post-detection SNR for Conventional AM (envelope vs. coherent), DSB-SC, SSB, PM, and FM, and explicitly tracking the assumptions—high SNR above threshold, sinusoidal waveforms, distortionless IF filtering, and carrier sync—under which closed-form Figures of Merit hold.',
      objectives: [
        {
          id: 'ch4-t2-obj1',
          code: 'LO-4.2a',
          statement: 'Distinguish Pre-Detection SNR = a²Ps/(N0 BT), Post-Detection SNR = Pm/Pn,out, and Reference SNR = a²Ps/(N0 W).',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t2-obj2',
          code: 'LO-4.2b',
          statement: 'Derive output SNR and Figure of Merit (FoM) step by step for AM envelope, DSB-SC, SSB, PM, and FM using narrowband quadrature noise decomposition.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch4-t2-obj3',
          code: 'LO-4.2c',
          statement: 'State validity assumptions and compare AM vs. FM, DSB-SC vs. SSB, and NBFM vs. WBFM across SNR, bandwidth, and threshold regimes.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 4.2 Thermal Noise & AWGN', 'Chapter 2 AM/DSB/SSB', 'Chapter 3 Angle Modulation'],
      concepts: [
        {
          id: 'ch4-c2a',
          title: '1. Noise in Analog Systems & 2–4. Pre-Detection, Post-Detection, and Reference SNR',
          summary: 'Pre-detection SNR = SR/(N0 BT) measures RF quality inside transmission bandwidth BT before detection; Post-detection SNR = Pm/Pn,out measures recovered message clarity inside baseband width W; Reference SNR = SR/(N0 W) benchmarks direct baseband transmission at identical received power SR = a²Ps.',
          whyItExists: 'Because schemes occupy very different RF bandwidths (W for SSB, 2W for DSB-SC/AM, 2(Δf+W) for FM/PM), pre-detection SNR alone cannot predict final baseband quality.',
          howItWorks: 'Receiver front-end noise PSD N0/2 is band-limited to BT before the demodulator and subsequently shaped and filtered to baseband width W at the detector output.',
          keyTakeaways: [
            'Noise in analog communication systems: receiver AWGN enters after path attenuation, giving received signal power SR = a²Ps.',
            'Pre-detection SNR: SNR_pre = SR / (N0 BT) governs detector threshold behavior.',
            'Post-detection SNR: SNR_post = Pm / Pn,out measures final message-to-noise power ratio after demodulation and baseband LPF.',
            'Reference SNR: SNR_ref = γ = SR / (N0 W) is the fair baseline using equal received signal power SR inside message bandwidth W.',
          ],
        },
        {
          id: 'ch4-c2b',
          title: '5. Figure of Merit (FOM) & 6. Noise Performance Across Analog Schemes',
          summary: 'FOM = SNR_post / SNR_ref (linear ratio using Reference SNR—never Pre-Detection SNR—as denominator) reveals whether a scheme wastes power (AM < 1), matches baseband (DSB-SC = SSB = 1), or trades bandwidth for noise gain (FM, PM > 1 above threshold).',
          whyItExists: 'Closed-form FOM expressions hold strictly for sinusoidal modulation above detector threshold (~10 dB for noncoherent/angle schemes) and without overmodulation or baseband truncation.',
          howItWorks: 'Coherent DSB-SC rejects quadrature noise nQ(t) to gain +3 dB over SNR_pre; SSB achieves the same output SNR using half the bandwidth; AM loses power in its carrier; FM f² noise shaping gives 3× higher sinusoidal FOM than PM’s flat phase noise (and the FM Improvement Factor reaches (3/2)β² over baseband or (9/2)β² over 100%-modulated tone AM).',
          keyTakeaways: [
            'DSB-SC & SSB: FOM = 1 (coherent detection yields SNR_post = SNR_ref).',
            'Conventional AM (linear envelope, μ ≤ 1): FOM = μ²/(2 + μ²) ≤ 1/3 for a sinusoid; μ > 1 causes envelope distortion and SNR_pre < 10 dB triggers envelope threshold suppression.',
            'PM (sinusoidal, above ~10 dB threshold): FOM = ½ β_PM² = ½ (Δφ)².',
            'FM (sinusoidal, above ~10 dB threshold): FOM = ³⁄₂ β_FM² (quadratic bandwidth-SNR gain until threshold collapse; NBFM β < 0.8 gives FOM < 1).',
          ],
        },
        {
          id: 'ch4-c2c',
          title: 'Narrowband Quadrature Noise Representation & Formula Validity Limits',
          summary: 'Any bandpass AWGN inside [fc − BT/2, fc + BT/2] decomposes as n(t) = nI(t) cos(2πfc t) − nQ(t) sin(2πfc t), where nI and nQ are independent zero-mean Gaussian baseband processes each carrying total variance N0 BT.',
          whyItExists: 'Expressing noise in carrier-referenced I/Q coordinates makes envelope detection, coherent mixing, and phase-angle perturbation analytically exact at high SNR.',
          howItWorks: 'Coherent DSB-SC multiplies by cos(ωc t + φe), retaining nI cos φe + nQ sin φe and suffering cos² φe signal attenuation. Noncoherent AM envelope detection forms √[(Ac(1+ka m)+nI)² + nQ²]; only when carrier Ac dominates |n| does Taylor expansion cancel nQ(t). Similarly, FM/PM phase noise Δθ_n ≈ n_⊥/Ac assumes Ac ≫ |n| (no origin encirclement clicks) and sinusoidal FOM formulas require a pure tone rather than low-crest speech.',
          keyTakeaways: [
            'High-SNR assumption: Ac ≫ √(N0 BT) (typically SNR_pre ≥ 10–12 dB) is mandatory for closed-form AM envelope and FM/PM equations.',
            'Envelope detector limitation: below ~10 dB, signal-noise cross-terms suppress weak AM messages whereas coherent detection stays linear down to 0 dB.',
            'FM Capture Effect: hard limiting before discrimination suppresses weaker co-channel interferers whenever desired carrier exceeds interferer by ~3–6 dB.',
          ],
        },
      ],
      theoryParagraphs: [
        'To derive post-detection SNR analytically, narrowband bandpass noise at the IF filter output is written in Rice’s quadrature form $n(t) = n_I(t)\\cos(2\\pi f_c t) - n_Q(t)\\sin(2\\pi f_c t)$, where $n_I(t)$ and $n_Q(t)$ are uncorrelated zero-mean Gaussian processes of variance $\\sigma^2 = N_0 B_T$. In coherent DSB-SC ($B_T = 2W$, $S_R = \\frac{1}{2}A_c^2 P_m$), multiplying by a phase-locked local oscillator $2\\cos(2\\pi f_c t)$ and low-pass filtering produces $y(t) = A_c m(t) + n_I(t)$, completely discarding $n_Q(t)$ so output SNR equals $\\frac{A_c^2 P_m}{2 N_0 W} = \\frac{S_R}{N_0 W} = \\gamma$ ($\\text{FOM} = 1$). In SSB ($B_T = W$), only half the RF noise power enters the IF filter, and coherent detection again yields $\\text{SNR}_{\\text{post}} = \\gamma$ ($\\text{FOM} = 1$)—delivering $50\\%$ spectrum savings and $+3\\text{ dB}$ higher $\\text{SNR}_{\\text{pre}}$, provided the receiver recovers both carrier frequency ($\\Delta f \\approx 0$) and phase cleanly.',
        'In Conventional AM ($s_{\\text{AM}}(t) = A_c[1 + k_a m(t)]\\cos(2\\pi f_c t)$, $B_T = 2W$), an ideal envelope detector extracts $R(t) = \\sqrt{(A_c[1+k_a m(t)] + n_I(t))^2 + n_Q^2(t)}$. Only under the high-SNR assumption ($A_c[1+k_a m(t)] \\gg |n(t)|$) and $|k_a m(t)| \\le 1$ (no overmodulation) does $R(t)$ linearize to $A_c[1+k_a m(t)] + n_I(t)$, giving $\\text{FOM}_{\\text{AM}} = \\frac{k_a^2 P_m}{1 + k_a^2 P_m} = \\frac{\\mu^2}{2+\\mu^2} \\le \\frac{1}{3}$ for a sinusoid; below $\\text{SNR}_{\\text{pre}} \\approx 10\\text{ dB}$, quadratic cross-modulation suppresses the recovered message (envelope threshold effect), whereas coherent AM detection avoids threshold collapse.',
        'For Angle Modulation above the $\\approx 10\\text{–}12\\text{ dB}$ threshold ($A_c \\gg |n(t)|$), orthogonal noise rotates carrier phase by $\\Delta\\theta_n(t) \\approx n_\\perp(t)/A_c$ with flat baseband two-sided PSD $S_{\\theta_n}(f) = N_0 / A_c^2$ over $[-W, W]$. A PM detector passes this flat noise ($N_o = 2 N_0 W / A_c^2$, tone $\\text{FOM}_{\\text{PM}} = \\frac{1}{2}\\beta_{\\text{PM}}^2$). An FM discriminator differentiates phase ($\\frac{1}{2\\pi}\\frac{d}{dt}$), shaping output noise PSD parabolically as $S_{f_n}(f) = \\frac{N_0 f^2}{A_c^2}$ and integrating to $N_o = \\frac{2 N_0 W^3}{3 A_c^2}$—yielding $\\text{FOM}_{\\text{FM}} = 3(k_f/W)^2 P_m$, which simplifies for a pure sinusoid ($P_m = A_m^2/2$, $W = f_m$) to the famous FM Improvement Factor $\\frac{3}{2}\\beta_{\\text{FM}}^2$ (meaning WBFM with $\\beta > 0.82$ beats baseband while NBFM with $\\beta \\ll 1$ actually yields $\\text{FOM} < 1$, trading SNR for amplitude limiting and capture).',
      ],
      equations: [
        {
          id: 'eq-pre-post-snr',
          name: 'Pre-Detection, Post-Detection & Reference SNR',
          latex: '\\text{SNR}_{\\text{pre}} = \\frac{S_R}{N_0 B_T}, \\qquad \\text{SNR}_{\\text{ref}} = \\gamma = \\frac{S_R}{N_0 W}, \\qquad \\text{SNR}_{\\text{post}} = \\frac{P_m}{P_{n,\\text{out}}}',
          variables: [
            { symbol: 'S_R', meaning: 'Received RF signal power a²Ps', unit: 'W' },
            { symbol: 'N_0', meaning: 'Single-sided AWGN PSD', unit: 'W/Hz' },
            { symbol: 'B_T', meaning: 'RF transmission bandwidth', unit: 'Hz' },
            { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
          ],
          assumptions: ['Flat white noise PSD N0/2 at receiver input; attenuation a applied only to s(t)'],
          physicalInterpretation: 'Separates RF threshold margin (SNR_pre) from final baseband fidelity (SNR_post) and equal-power benchmark (SNR_ref).',
        },
        {
          id: 'eq-fom-table',
          name: 'Figure of Merit Definition & Sinusoidal Benchmarks',
          latex: '\\text{FOM} = \\frac{\\text{SNR}_{\\text{post}}}{\\text{SNR}_{\\text{ref}}}, \\quad \\text{FOM}_{\\text{DSB/SSB}} = 1, \\quad \\text{FOM}_{\\text{AM}} = \\frac{\\mu^2}{2+\\mu^2}, \\quad \\text{FOM}_{\\text{PM}} = \\frac{1}{2}\\beta_{\\text{PM}}^2',
          variables: [
            { symbol: '\\mu', meaning: 'AM modulation index (≤ 1)', unit: 'dimensionless' },
            { symbol: '\\beta_{\\text{PM}}', meaning: 'PM peak phase deviation Δφ', unit: 'rad' },
          ],
          assumptions: ['Sinusoidal tone modulation, high SNR_pre above threshold, AM μ ≤ 1'],
          physicalInterpretation: 'Linear ratio comparing output SNR against an equal-power baseband channel.',
        },
        {
          id: 'eq-fom-fm',
          name: 'Wideband FM Figure of Merit (Above Threshold)',
          latex: '\\text{FOM}_{\\text{FM}} = \\frac{3}{2}\\beta_{\\text{FM}}^2, \\qquad \\beta_{\\text{FM}} = \\frac{\\Delta f}{f_m}',
          variables: [
            { symbol: '\\beta_{\\text{FM}}', meaning: 'FM modulation index', unit: 'dimensionless' },
            { symbol: '\\Delta f', meaning: 'Peak frequency deviation', unit: 'Hz' },
          ],
          assumptions: ['Sinusoidal modulation, SNR_pre above ~10–12 dB FM threshold'],
          physicalInterpretation: 'Differentiation weights output noise by f², delivering 3× the sinusoidal FOM of PM (and (9/2)β² times 100%-modulated tone AM).',
        },
        {
          id: 'eq-coherent-noise-rej',
          name: 'DSB-SC & SSB Coherent Noise Cancellation',
          latex: '\\text{SNR}_{\\text{pre,DSB}} = \\frac{\\gamma}{2}, \\quad \\text{SNR}_{\\text{pre,SSB}} = \\gamma \\implies \\text{SNR}_{\\text{post,DSB}} = \\text{SNR}_{\\text{post,SSB}} = \\gamma',
          variables: [
            { symbol: '\\gamma', meaning: 'Reference baseband SNR SR/(N0 W)', unit: 'dimensionless' },
          ],
          assumptions: ['Ideal local oscillator phase synchronization'],
          physicalInterpretation: 'DSB-SC rejects orthogonal quadrature noise nQ(t), matching SSB post-detection SNR despite 2× RF bandwidth.',
        },
        {
          id: 'eq-fm-parabolic-noise',
          name: 'PM Flat Phase Noise vs. FM Parabolic Output Noise PSD',
          latex: 'S_{n,\\text{PM}}(f) = \\frac{N_0}{A_c^2}\\;(|f|\\le W), \\qquad S_{n,\\text{FM}}(f) = \\frac{N_0 f^2}{A_c^2}\\;(|f|\\le W) \\implies N_{o,\\text{FM}} = \\frac{2 N_0 W^3}{3 A_c^2}',
          variables: [
            { symbol: 'A_c', meaning: 'Received constant carrier amplitude √(2 SR)', unit: 'V' },
          ],
          assumptions: ['High pre-detection SNR (Ac >> |n(t)|) so phase noise linearizes to n_⊥(t)/Ac'],
          physicalInterpretation: 'Shows exactly why FM has quiet low frequencies and rising f² high-frequency hiss—motivating Topic 4.4 Pre/De-Emphasis.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'DSB-SC vs SSB: Pre-Detection Difference, Identical Post-Detection',
          explanation: 'DSB-SC admits twice SSB noise (BT = 2W vs W), so SNR_pre,DSB = γ/2. Coherent mixing with 2 cos(ωc t) discards nQ(t) and doubles signal relative to noise variance, restoring SNR_post,DSB = γ = SNR_post,SSB (FOM = 1).',
          latex: '\\text{SNR}_{\\text{pre,DSB}} = \\frac{\\gamma}{2} \\xrightarrow{\\text{Coherent Mix}} \\text{SNR}_{\\text{post,DSB}} = \\frac{A_c^2 P_m}{2 N_0 W} = \\frac{S_R}{N_0 W} = \\gamma',
        },
        {
          stepNumber: 2,
          title: 'AM Envelope Detector High-SNR Linearization & Figure of Merit',
          explanation: 'Under high SNR (Ac(1 + ka m) >> |n|) and μ ≤ 1, expand R(t) = √((Ac[1+ka m]+nI)² + nQ²) ≈ Ac[1+ka m] + nI(t). Removing DC yields signal power Ac² ka² Pm and noise 2 N0 W.',
          latex: '\\text{SNR}_{\\text{post,AM}} = \\frac{A_c^2 k_a^2 P_m}{2 N_0 W} = \\frac{k_a^2 P_m}{1 + k_a^2 P_m}\\gamma \\xrightarrow{\\text{sine tone } P_m=A_m^2/2} \\text{FOM}_{\\text{AM}} = \\frac{\\mu^2}{2+\\mu^2} \\le \\frac{1}{3}',
        },
        {
          stepNumber: 3,
          title: 'FM Parabolic Noise Integration & Sinusoidal Improvement Factor',
          explanation: 'Integrate parabolic discriminator noise PSD N0 f² / Ac² across [−W, +W] and divide into output message power kf² Pm, substituting SR = Ac²/2.',
          latex: 'N_{o,\\text{FM}} = \\int_{-W}^{W} \\frac{N_0 f^2}{A_c^2}\\,df = \\frac{2 N_0 W^3}{3 A_c^2} \\implies \\text{SNR}_{\\text{post,FM}} = \\frac{3 A_c^2 k_f^2 P_m}{2 N_0 W^3} = 3\\frac{k_f^2 P_m}{W^2}\\gamma \\xrightarrow{\\text{sine tone}} \\text{FOM}_{\\text{FM}} = \\frac{3}{2}\\beta_{\\text{FM}}^2',
        },
      ],
      visualExplanationNote:
        'Compare Conventional AM, DSB-SC, SSB, PM, and FM simultaneously on the same message signal using 10 guided experiments, grouped SNR and linear FOM charts, parameter sweeps, and synchronized waveforms.',
      simulation: {
        id: 'sim-ch4-scheme-compare',
        title: 'Multi-Scheme SNR & Figure of Merit Comparison Bench',
        description: 'Run all 5 analog modulation schemes simultaneously under identical message, attenuation, and AWGN conditions.',
        presetMode: 'analog-noise-fom-lab',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 50,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 5.0,
          carrierFreqHz: 2400,
          awgnEnabled: true,
          snrDb: 18,
        },
      },
      practicalApplications: [
        { system: 'RF Link Budget & Satellite Downlinks', role: 'Engineers verify Pre-Detection SNR clears detector threshold (~10 dB) while using FOM to size Post-Detection fidelity.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-2',
          title: '5-Scheme Pre/Post/Reference SNR & FOM Comparison',
          problemStatement: 'Five links deliver SR = 100 μW across W = 5 kHz in AWGN with N0 = 10⁻¹⁰ W/Hz (γ = SR/(N0 W) = 200 = 23.01 dB). Compute SNR_pre, SNR_post, and FOM for DSB-SC, SSB, AM (μ = 0.8), PM (β_PM = 3), and FM (β_FM = 3).',
          given: ['SNR_ref = γ = 200 (23.01 dB)', 'μ = 0.8', 'β_PM = β_FM = 3'],
          steps: [
            {
              label: 'DSB-SC & SSB',
              mathLatex: '\\text{DSB: SNR}_{\\text{pre}}=20.0\\text{ dB},\\;\\text{SSB: SNR}_{\\text{pre}}=23.0\\text{ dB};\\quad \\text{Both: SNR}_{\\text{post}}=23.0\\text{ dB},\\;\\text{FOM}=1',
              explanation: 'Both achieve FOM = 1 despite SSB having +3 dB higher pre-detection SNR.',
            },
            {
              label: 'Conventional AM (μ = 0.8)',
              mathLatex: '\\text{FOM}_{\\text{AM}} = \\frac{0.64}{2.64} = 0.242, \\quad \\text{SNR}_{\\text{post}} = 48.5\\;(16.86\\text{ dB})',
              explanation: 'Carrier power overhead reduces output SNR by 6.15 dB relative to DSB-SC/SSB.',
            },
            {
              label: 'PM vs FM (β = 3, BT = 2(3+1)W = 40 kHz)',
              mathLatex: '\\text{SNR}_{\\text{pre}} = 13.98\\text{ dB};\\quad \\text{FOM}_{\\text{PM}} = \\frac{9}{2} = 4.5,\\quad \\text{FOM}_{\\text{FM}} = \\frac{27}{2} = 13.5',
              explanation: 'Both clear threshold (13.98 dB > 10 dB); FM achieves 3× higher FOM (+4.77 dB) than PM.',
            },
          ],
          finalAnswer: 'FOM ranking: FM (13.5) > PM (4.5) > DSB-SC = SSB (1.0) > AM (0.242).',
        },
        {
          id: 'ex-ch4-2b',
          title: 'Trading Modulation Bandwidth (NBFM vs. WBFM) Against AM at Target 35 dB Output SNR',
          problemStatement: 'An audio tone (W = 15 kHz) requires Post-Detection SNR = 35 dB. Compare the required Reference SNR γ (and hence relative transmit power) for 100%-modulated Conventional AM, SSB, NBFM (β = 0.3), and WBFM (β = 5), checking whether FM clears the 11 dB threshold.',
          given: ['Target SNR_post = 35 dB (3162 linear)', 'W = 15 kHz', 'Threshold SNR_pre ≥ 11 dB'],
          steps: [
            {
              label: 'Evaluate AM (μ = 1, FOM = 1/3) and SSB (FOM = 1)',
              mathLatex: '\\gamma_{\\text{SSB}} = 35.0\\text{ dB}, \\qquad \\gamma_{\\text{AM}} = 35.0 - 10\\log_{10}(1/3) = 39.77\\text{ dB}',
              explanation: '100% AM needs 4.77 dB (+3×) more transmitter power than SSB.',
            },
            {
              label: 'Evaluate NBFM (β = 0.3, FOM = 0.135) vs. WBFM (β = 5, FOM = 37.5 = +15.74 dB)',
              mathLatex: '\\gamma_{\\text{NBFM}} = 35.0 - (-8.70) = 43.70\\text{ dB}, \\qquad \\gamma_{\\text{WBFM}} = 35.0 - 15.74 = 19.26\\text{ dB}',
              explanation: 'Check WBFM threshold: SNR_pre = 19.26 − 10 log10(2·6) = 8.47 dB < 11 dB! To stay above threshold at 11 dB, γ must be ≥ 11 + 10.79 = 21.79 dB (yielding 37.5 dB output SNR).',
            },
          ],
          finalAnswer: 'Required γ: WBFM (21.8 dB threshold-limited) < SSB (35.0 dB) < AM (39.8 dB) < NBFM (43.7 dB).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-2',
          myth: 'Figure of Merit is computed as SNR_post / SNR_pre (or SSB beats DSB-SC in post-detection SNR because its pre-detection SNR is 3 dB higher).',
          reality: 'FOM is always SNR_post / SNR_ref where SNR_ref = SR/(N0 W). Using SNR_pre as denominator mixes RF bandwidth differences into the baseline; DSB-SC and SSB both achieve FOM = 1 at equal SR.',
          engineeringConsequence: 'Always check SNR_pre against threshold (~10 dB) and evaluate final link margin via SNR_post and FOM.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-2',
          prompt: 'For SNR_ref = γ = 20 dB (100 linear), compute SNR_pre, SNR_post (dB), and FOM for SSB, DSB-SC, AM (μ = 1.0), PM (β_PM = 3), and FM (β_FM = 3).',
          hint: 'Use BT/W = 1 (SSB), 2 (DSB-SC/AM), and 2(β+1) = 8 (PM/FM). Check whether SNR_pre > 10 dB.',
          solutionSummary: 'SSB: pre 20.0 dB, post 20.0 dB, FOM 1; DSB-SC: pre 17.0 dB, post 20.0 dB, FOM 1; AM: pre 17.0 dB, post 15.2 dB, FOM 0.333; PM: pre 11.0 dB, post 26.5 dB, FOM 4.5; FM: pre 11.0 dB, post 31.3 dB, FOM 13.5.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-2',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-2',
          type: 'numerical',
          prompt: 'At equal received power SR and reference SNR γ = 20 dB, which scheme has the highest Pre-Detection SNR, and how do FM (β = 3) and PM (β = 3) Figures of Merit compare above threshold?',
          options: [
            'Highest SNR_pre: DSB-SC; PM FOM equals FM FOM',
            'Highest SNR_pre: SSB (20 dB); FM FOM (13.5) is 3× PM FOM (4.5)',
            'Highest SNR_pre: FM; AM FOM exceeds DSB-SC',
            'All five schemes share the same Pre-Detection SNR and FOM',
          ],
          correctIndex: 1,
          explanation: 'SSB uses the narrowest RF bandwidth (BT = W), maximizing SNR_pre = γ = 20 dB. Above threshold, FM achieves (3/2)β² = 13.5 compared to PM’s (1/2)β² = 4.5.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Pre-detection SNR = SR / (N0 BT) determines threshold margin; Reference SNR = SR / (N0 W) sets the equal-power baseband benchmark.',
        'Figure of Merit FOM = SNR_post / SNR_ref yields 1 for DSB-SC/SSB, μ²/(2+μ²) for AM, ½β_PM² for PM, and ³⁄₂β_FM² for FM (sinusoidal, above threshold).',
        'Non-sinusoidal signals, AM overmodulation (μ > 1), and low SNR_pre (< 10 dB) break closed-form formulas and must be evaluated numerically.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch4-topic-4',
      slug: 'pre-emphasis-threshold-and-tradeoffs',
      chapterId: 'dc-ch4',
      order: 4,
      title: 'FM Threshold, Pre/De-Emphasis & Noise Trade-Offs',
      status: 'published',
      version: '1.1.0',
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
      visualExplanationNote:
        'Additional Subsection: Compare Conventional FM (System A) against Pre-emphasized & De-emphasized FM (System B) across identical channel noise, inspect first-order filter magnitude/phase/impulse responses, and measure Case A, Case B (de-emphasis alone), and Case C (matched restoration) SNR.',
      simulation: {
        id: 'sim-ch4-pre-de-emphasis',
        title: 'FM Pre-Emphasis & De-Emphasis Channel Simulation',
        description:
          'Parallel FM comparison demonstrating high-frequency boosting, de-emphasis noise reduction, spectral distortion without pre-emphasis, and net post-detection SNR improvement.',
        presetMode: 'fm-pre-de-emphasis-lab',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 5000,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.6,
          carrierFreqHz: 240000,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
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
      misconceptions: [
        {
          id: 'misc-ch4-4',
          myth: 'Pre-emphasis and de-emphasis eliminate FM threshold click noise below 10 dB pre-detection SNR.',
          reality:
            'Pre/de-emphasis reshapes smooth parabolic (f²) noise above threshold (+10–13 dB audio gain), whereas threshold clicks depend on RF pre-detection SNR = SR/(N0 BT) ahead of the discriminator.',
          engineeringConsequence:
            'Pair pre/de-emphasis for fidelity above threshold with PLL/FMFB threshold extension when links operate near 8–10 dB.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-4',
          prompt:
            'European FM broadcast uses τ = 50 μs instead of North America’s 75 μs. Compute the corner frequency f1 = 1/(2π τ) for τ = 50 μs.',
          hint: 'Substitute τ = 50 × 10⁻⁶ s into 1/(2π τ).',
          solutionSummary: 'f1 = 1 / (2π × 50 × 10⁻⁶) ≈ 3.18 kHz (vs. 2.12 kHz for 75 μs).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-4a',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-4',
          type: 'conceptual',
          prompt:
            'Why does pairing transmitter Pre-Emphasis with receiver De-Emphasis boost FM post-detection SNR without distorting music?',
          options: [
            'It doubles transmitter RF carrier power',
            'H_pe(f)·H_de(f) = 1 leaves the audio flat, while H_de(f) attenuates the demodulator’s high-frequency f² noise alone',
            'It halves Carson bandwidth BT',
            'It replaces the RF bandpass filter',
          ],
          correctIndex: 1,
          explanation: 'The audio passes through both filters (flat net response), whereas discriminator noise enters after modulation and sees only the low-pass H_de(f).',
          difficulty: 'foundational',
        },
        {
          id: 'kc-ch4-4b',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-4',
          type: 'conceptual',
          prompt:
            'What happens if a receiver applies 75 μs de-emphasis without matching transmitter pre-emphasis?',
          options: [
            'Audio above 2.12 kHz rolls off at −20 dB/decade, sounding muffled despite lower noise',
            'Audio treble increases by +20 dB/decade',
            'FM becomes Conventional AM',
            'Total RF bandwidth doubles',
          ],
          correctIndex: 0,
          explanation: 'Without pre-emphasis compensation, H_de(f) attenuates genuine treble audio above f1 ≈ 2.12 kHz alongside noise.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'FM demodulator output noise PSD grows parabolically as f², hurting upper audio frequencies most.',
        'Matched Pre-Emphasis (H_pe) and De-Emphasis (H_de) preserve flat signal response while cutting high-frequency FM hiss by ~10–13 dB.',
        'Useful bandwidth expansion β is capped by the requirement that pre-detection SNR stay above the ~10–12 dB threshold.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    topic4ChannelsAndImpairments,
    topic4PropagationAndLinkBudgets,
  ],
};
