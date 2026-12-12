import type { TopicModule } from '../../types/curriculum';

export const topic5Ask: TopicModule = {
  id: 'ch5-topic-6',
  slug: 'amplitude-shift-keying-ask',
  chapterId: 'dc-ch5',
  order: 6,
  title: 'Amplitude Shift Keying (ASK & OOK)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 28,
  introduction:
    'Amplitude Shift Keying (ASK) bridges Chapter 2’s continuous-wave Amplitude Modulation into the digital world: instead of letting a continuous audio waveform vary carrier height, a binary bit stream switches the sinusoidal carrier amplitude between discrete voltage levels—most commonly On–Off Keying (OOK), where bit 1 transmits a carrier burst and bit 0 transmits silence.',
  objectives: [
    {
      id: 'ch5-t6-obj1',
      code: 'LO-5.6a',
      statement:
        'Represent Binary ASK and On–Off Keying (OOK) in time, frequency spectrum, and 1D orthonormal signal space.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t6-obj2',
      code: 'LO-5.6b',
      statement:
        'Compare coherent correlation detection versus non-coherent diode/envelope detection of OOK under AWGN.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t6-obj3',
      code: 'LO-5.6c',
      statement:
        'Evaluate ASK power efficiency, fading vulnerability, and practical optical IM/DD, RFID, and ISM-band applications.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 2: Conventional AM & Envelope Detection', 'Topic 5.5 Line Coding'],
  concepts: [
    {
      id: 'ch5-c6a',
      title: 'Binary ASK, On–Off Keying (OOK) & Signal-Space Geometry',
      summary:
        'BASK multiplies a unipolar or discrete baseband pulse train by cos(2πfc t), shifting carrier amplitude between A1 and A0; setting A0 = 0 produces On–Off Keying (OOK), which occupies a single 1D orthonormal basis vector φ1(t) = √(2/Tb) cos(2πfc t).',
      whyItExists:
        'OOK is the simplest passband modulation to generate and detect—requiring only an RF switch and a diode envelope detector for ultra-low-cost tags and optical transmitters.',
      howItWorks:
        'Because information resides exclusively along cos(2πfc t), the OOK signal constellation consists of two points on the horizontal axis: s0 = 0 and s1 = √(2Eb) for equiprobable bits (average bit energy Eb = ½(0 + E1) = ¼ A² Tb). Like Conventional AM, its passband null-to-null bandwidth spans [fc − Rb, fc + Rb], or 2Rb Hz for rectangular pulses.',
      keyTakeaways: [
        'BASK waveform: s(t) = A_m cos(2πfc t) for 0 ≤ t < Tb; OOK sets A_0 = 0, A_1 = A.',
        'Signal space is 1-dimensional (only I axis φ1(t)); Euclidean distance between 0 and 1 at equal average Eb is d_min = √(2Eb), 3 dB smaller than antipodal BPSK.',
        'Null-to-null passband bandwidth for rectangular bit pulses equals 2 Rb Hz centered at fc (connecting directly to Ch 2 AM 2W width).',
      ],
    },
    {
      id: 'ch5-c6b',
      title: 'Coherent vs. Non-Coherent ASK Detection & AWGN Behavior',
      summary:
        'Coherent ASK multiplies by φ1(t), integrates across [0, Tb], and slices against threshold √(Eb/2) (yielding Pb = Q(√(Eb/N0))); non-coherent ASK uses a bandpass filter + envelope detector without needing carrier phase lock.',
      whyItExists:
        'Eliminating carrier-phase recovery makes RFID readers, remote key fobs, and optical intensity receivers dramatically cheaper, at a modest low-SNR penalty.',
      howItWorks:
        'Under AWGN (two-sided PSD N0/2), the coherent matched/correlator decision variable for OOK is Gaussian with mean 0 (for bit 0) or √(2Eb) (for bit 1) and variance N0/2. Non-coherent envelope detection observes a Rayleigh magnitude for bit 0 and a Rician magnitude for bit 1, requiring adaptive threshold slicing that shifts with received signal strength.',
      keyTakeaways: [
        'Coherent OOK BER: Pb = Q(√(Eb/N0))—losing 3.01 dB compared to antipodal BPSK Q(√(2Eb/N0)) because half the bits transmit zero energy.',
        'Non-coherent OOK BER asymptote at high SNR approaches ½ exp(−Eb/(2N0)), ~1 dB worse than coherent OOK.',
        'Major weakness: non-constant envelope and fixed envelope threshold suffer severely under amplitude fading or impulse noise.',
      ],
    },
  ],
  theoryParagraphs: [
    'Think of Binary Amplitude Shift Keying (BASK) as Conventional AM from Chapter 2 driven by a binary baseband sequence $b_k \\in \\{0, 1\\}$ instead of smooth speech. In general BASK, bit $0$ transmits $s_0(t) = A_0\\cos(2\\pi f_c t)$ and bit $1$ transmits $s_1(t) = A_1\\cos(2\\pi f_c t)$ across bit interval $0 \\le t < T_b$ ($T_b = 1/R_b$, $f_c \\gg R_b$). Setting $A_0 = 0$ produces On–Off Keying (OOK), written $s_{\\text{OOK}}(t) = A\\,d(t)\\cos(2\\pi f_c t)$ where $d(t) = \\sum_k b_k\\,\\text{rect}\\!\\left(\\frac{t - k T_b}{T_b}\\right)$ is a unipolar NRZ line code. By Chapter 1 modulation duality, translating the unipolar NRZ spectrum from Topic 5.5 up to $\\pm f_c$ gives discrete carrier spikes at $\\pm f_c$ plus a continuous $\\text{sinc}^2((f - f_c)T_b)$ lobe of null-to-null width $2 R_b\\text{ Hz}$.',
    'In geometric signal space using unit-energy basis $\\phi_1(t) = \\sqrt{2/T_b}\\cos(2\\pi f_c t)$, OOK places $s_0 = 0$ at the origin and $s_1 = \\sqrt{E_1} = A\\sqrt{T_b/2}$ on the positive axis. Because equiprobable bits spend half the time at zero energy, average energy per bit is $E_b = \\frac{1}{2}(E_1 + 0) = \\frac{E_1}{2}$, so $s_1 = \\sqrt{2 E_b}$ and constellation spacing is $d_{\\min} = \\sqrt{2 E_b}$. Coherent detection correlates $r(t)$ with $\\phi_1(t)$ and compares against the midpoint threshold $\\gamma_{\\text{th}} = \\sqrt{E_b/2}$, giving exact AWGN error probability $P_b = Q\\!\\left(\\frac{d_{\\min}}{2\\sqrt{N_0/2}}\\right) = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right)$.',
    'Alternatively, a non-coherent receiver simply passes $r(t)$ through a BPF around $f_c$, rectifies and low-pass filters the envelope (just like Chapter 2’s diode envelope detector), and samples at $t = T_b$. While wonderfully simple, OOK carries two drawbacks in RF links: its envelope switches sharply between $0$ and $A$ (forcing linear power amplifiers and causing spectral splatter unless pulse-shaped), and fading/attenuation shifts the optimal $0/1$ slicing threshold dynamically. Consequently, OOK thrives primarily in short-range ISM remotes ($315/433\\text{ MHz}$), passive RFID backscatter, and Intensity-Modulated Direct-Detection (IM/DD) optical fiber/free-space links.',
  ],
  equations: [
    {
      id: 'eq-ask-ook-signal',
      name: 'Binary ASK / On–Off Keying Signal & 1D Orthonormal Basis',
      latex: 's_{\\text{OOK}}(t) = \\begin{cases} A\\cos(2\\pi f_c t) = \\sqrt{2 E_b}\\,\\phi_1(t), & \\text{bit } 1 \\\\ 0, & \\text{bit } 0 \\end{cases} \\qquad \\phi_1(t) = \\sqrt{\\frac{2}{T_b}}\\cos(2\\pi f_c t), \\quad E_b = \\frac{A^2 T_b}{4}',
      variables: [
        { symbol: 'A', meaning: 'On-state peak carrier amplitude', unit: 'V' },
        { symbol: 'E_b', meaning: 'Average transmitted bit energy for equiprobable 0/1 bits', unit: 'J' },
        { symbol: 'T_b', meaning: 'Bit duration (1/Rb)', unit: 's' },
      ],
      assumptions: ['Equiprobable independent bits', 'fc Tb >> 1 (or integer half-cycles inside Tb)'],
      physicalInterpretation:
        'Transmitting zero energy on bit 0 gives average bit energy half that of the on-pulse, placing points at 0 and √(2Eb) on a 1D line.',
    },
    {
      id: 'eq-ask-ber-bw',
      name: 'OOK Occupied Bandwidth & Coherent vs. Non-Coherent BER',
      latex: 'B_{\\text{OOK,null}} = 2 R_b, \\qquad P_{b,\\text{coh OOK}} = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right), \\qquad P_{b,\\text{noncoh OOK}} \\approx \\frac{1}{2}\\exp\\!\\left(-\\frac{E_b}{2 N_0}\\right)',
      variables: [
        { symbol: 'R_b', meaning: 'Bit rate (1/Tb)', unit: 'bps' },
        { symbol: 'N_0', meaning: 'One-sided AWGN PSD', unit: 'W/Hz' },
      ],
      assumptions: ['Two-sided AWGN N0/2', 'Non-coherent high-SNR approximation with optimal envelope threshold'],
      physicalInterpretation:
        'Coherent OOK requires +3 dB more average Eb/N0 than BPSK to match BER; non-coherent envelope detection trades ~1 dB extra SNR for zero phase-sync hardware.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Coherent OOK BER from 1D Euclidean Distance',
      explanation:
        'For equiprobable OOK with average energy Eb, s0 = 0 and s1 = √(2Eb), giving separation d = √(2Eb). Each Gaussian noise projection along φ1(t) has variance σ² = N0/2.',
      latex: 'P_b = Q\\!\\left(\\frac{d}{2\\sigma}\\right) = Q\\!\\left(\\frac{\\sqrt{2 E_b}}{2\\sqrt{N_0 / 2}}\\right) = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right)',
    },
    {
      stepNumber: 2,
      title: 'Computing OOK Passband Spectrum from Unipolar NRZ Line Code',
      explanation:
        'Modulate unipolar NRZ d(t) onto cos(2πfc t) using Chapter 2 frequency translation S_OOK(f) = (A²/4)[S_d(f − fc) + S_d(f + fc)], yielding discrete carrier lines plus 2Rb main-lobe width.',
      latex: 'S_{\\text{OOK}}(f) = \\frac{A^2}{16}\\big[\\delta(f - f_c) + \\delta(f + f_c)\\big] + \\frac{A^2 T_b}{16}\\Big[\\text{sinc}^2\\big((f - f_c)T_b\\big) + \\text{sinc}^2\\big((f + f_c)T_b\\big)\\Big]',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Launch the `am-modulation` simulator below pre-configured with a `square` modulating waveform (μ ≈ 0.98) to visualize how binary high/low levels switch the carrier envelope—and verify Chapter 2’s 2fm = 2Rb spectral sideband lobe and green Envelope `|z(t)|` recovery! Note: MogedLab does not yet include a dedicated arbitrary-bitstream OOK/M-ASK constellation & BER bench in the General Lab.',
  simulation: {
    id: 'sim-ch5-ask',
    title: 'Binary Envelope Switching Explorer (ASK / OOK Concept via Square-Wave AM)',
    description:
      'Observe binary amplitude switching on an RF carrier and envelope detection using a square-wave message at modulation index μ ≈ 0.98.',
    presetMode: 'am-modulation',
    defaultParams: {
      waveform: 'square',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 15,
      modulationScheme: 'am',
      demodulationScheme: 'envelope',
      modulationIndex: 0.98,
      carrierFreqHz: 640,
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'Optical Fiber Intensity Modulation / Direct Detection (IM/DD OOK)',
      role: 'Lasers switch light ON/OFF at 10–25 Gbps while photodiodes perform simple non-coherent power detection.',
    },
    {
      system: '433 MHz Key Fobs, Garage Openers & UHF Passive RFID Tags',
      role: 'Ultra-low-cost CMOS RF switches modulate backscatter amplitude for simple envelope detectors.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-6a',
      title: 'Designing an OOK Signal Representation, Power, Bandwidth & Coherent BER',
      problemStatement:
        'A 433 MHz telemetry transmitter sends Rb = 100 kbps using rectangular-pulse OOK with on-state carrier amplitude A = 2.0 V (into 1 Ω normalized load) across an AWGN channel where coherent reception achieves Eb/N0 = 10 dB (10.0 linear). Write the exact bit waveforms s1(t) and s0(t), compute average bit energy Eb, average transmit power, null-to-null RF bandwidth, and coherent BER.',
      given: ['fc = 433 MHz', 'Rb = 100 kbps (Tb = 10 μs)', 'A = 2.0 V (bit 1), 0 V (bit 0)', 'Eb/N0 = 10 dB = 10'],
      steps: [
        {
          label: '1. Formulate time-domain OOK representation and average bit energy Eb',
          mathLatex: 's_1(t) = 2.0\\cos(2\\pi f_c t)\\text{ V}, \\quad s_0(t) = 0; \\qquad E_1 = \\frac{A^2 T_b}{2} = \\frac{4(10^{-5})}{2} = 20\\,\\mu\\text{J}, \\quad E_b = \\frac{E_1}{2} = 10\\,\\mu\\text{J}',
          explanation: 'On-pulse energy is 20 μJ; averaging over equiprobable 1s and silence gives average energy Eb = 10 μJ.',
        },
        {
          label: '2. Compute average power P_avg and null-to-null passband bandwidth',
          mathLatex: 'P_{\\text{avg}} = E_b R_b = (10^{-5}\\text{ J})(10^5\\text{ s}^{-1}) = 1.0\\text{ W}, \\qquad B_{\\text{null}} = 2 R_b = 200\\text{ kHz}',
          explanation: 'Matches half of the 2.0 W unmodulated on-state carrier power and spans 432.90–433.10 MHz.',
        },
        {
          label: '3. Evaluate coherent OOK BER at Eb/N0 = 10 (√10 = 3.162)',
          mathLatex: 'P_{b,\\text{coh}} = Q(\\sqrt{10}) = Q(3.162) \\approx 7.83\\times 10^{-4}',
          explanation: 'By contrast, non-coherent OOK gives ≈ 0.5 exp(−5) = 3.37 × 10⁻³, roughly 4× more bit errors at 10 dB.',
        },
      ],
      finalAnswer:
        'Eb = 10 μJ, P_avg = 1.0 W, B_null = 200 kHz, coherent BER = 7.83 × 10⁻⁴ (vs. 3.37 × 10⁻³ non-coherent).',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-6',
      myth: 'Because OOK and BPSK both use a single 1D basis function cos(2πfc t), they have identical BER at the same average Eb/N0.',
      reality:
        'OOK places points at {0, +√(2Eb)} (spacing √(2Eb)), whereas BPSK places points antipodally at {−√Eb, +√Eb} (spacing 2√Eb). BPSK has √2× larger noise margin—giving a full 3.01 dB average-energy advantage over OOK!',
      engineeringConsequence:
        'Reserve OOK for ultra-cheap non-coherent RF tags or unipolar optical intensity links; use BPSK whenever RF power efficiency matters.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-6a',
      prompt:
        'An M-ary ASK link uses 4 unipolar amplitude levels {0, A, 2A, 3A} to send 2 bits/symbol at symbol rate Rs = 250 kbaud. Compute bit rate Rb, null-to-null passband bandwidth, and average symbol energy Es in terms of A and Ts.',
      hint: 'Rb = 2 Rs; null bandwidth still depends on symbol pulse duration Ts; average E_s = ¼(0 + 1 + 4 + 9) · (A² Ts / 2).',
      solutionSummary:
        'Rb = 500 kbps; B_null = 2 Rs = 500 kHz; Es = (14/4)(A² Ts/2) = 1.75 A² Ts.',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-6a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-6',
      type: 'numerical',
      prompt:
        'A rectangular-pulse OOK system transmits at Rb = 50 kbps on a 915 MHz carrier. What is its null-to-null RF bandwidth?',
      options: ['25 kHz', '50 kHz', '100 kHz', '200 kHz'],
      correctIndex: 2,
      explanation: 'Upconverting rectangular NRZ pulses of width Tb = 1/Rb creates a passband main lobe spanning [fc − Rb, fc + Rb], giving 2 Rb = 100 kHz.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-6b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-6',
      type: 'conceptual',
      prompt:
        'Why is coherent On–Off Keying (OOK) 3 dB less power-efficient in average Eb/N0 than BPSK?',
      options: [
        'OOK uses two orthogonal carrier frequencies',
        'OOK is unipolar {0, +√(2Eb)} rather than antipodal {−√Eb, +√Eb}, halving squared Euclidean distance at fixed average energy',
        'OOK requires zero carrier frequency',
        'OOK cannot use envelope detection',
      ],
      correctIndex: 1,
      explanation: 'At equal average bit energy Eb, antipodal signaling doubles squared distance d² from 2Eb to 4Eb (+3.01 dB).',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'ASK/OOK encodes digital bits onto carrier amplitude along 1D basis φ1(t), directly extending Chapter 2 AM concepts.',
    'OOK occupies 2Rb null-to-null bandwidth and supports ultra-simple non-coherent envelope detection, at a 3 dB Eb/N0 penalty vs. BPSK.',
    'Sensitivity to channel fading limits OOK to RFID, simple ISM telemetry, and optical intensity links.',
  ],
  references: [
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
  ],
};

export const topic5Fsk: TopicModule = {
  id: 'ch5-topic-7',
  slug: 'frequency-shift-keying-fsk',
  chapterId: 'dc-ch5',
  order: 7,
  title: 'Frequency Shift Keying (FSK)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 30,
  introduction:
    'Frequency Shift Keying (FSK) translates Chapter 3’s constant-envelope Frequency Modulation into discrete digital tones: binary `1` (mark) transmits carrier frequency f1 = fc + Δf/2 while binary `0` (space) transmits f2 = fc − Δf/2. Keeping carrier amplitude strictly constant makes FSK immune to nonlinear power amplifiers and ideal for both coherent and low-cost non-coherent receivers.',
  objectives: [
    {
      id: 'ch5-t7-obj1',
      code: 'LO-5.7a',
      statement:
        'Formulate Binary FSK with mark/space frequencies f1, f2 and derive the minimum orthogonal frequency separations Δf = 1/(2Tb) (coherent) vs. Δf = 1/Tb (non-coherent).',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t7-obj2',
      code: 'LO-5.7b',
      statement:
        'Compare coherent correlation vs. non-coherent dual-BPF/envelope FSK receivers in complexity and AWGN BER.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t7-obj3',
      code: 'LO-5.7c',
      statement:
        'Estimate BFSK bandwidth using Carson-style tone separation Δf + 2Rb and evaluate IoT/telemetry trade-offs.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 3: FM & Constant Envelope', 'Topic 5.6 ASK'],
  concepts: [
    {
      id: 'ch5-c7a',
      title: 'Binary FSK Mark/Space Waveforms & Orthogonal Tone Separation',
      summary:
        'BFSK assigns equal-amplitude sinusoids at mark frequency f1 and space frequency f2 = f1 − Δf; choosing tone spacing Δf = k/(2Tb) (coherent) or Δf = k/Tb (non-coherent) makes the two pulses orthogonal in 2D signal space.',
      whyItExists:
        'Orthogonal tones produce zero cross-correlation in a dual correlator/filter bank so bit `1` creates zero response in the bit `0` branch (and vice versa).',
      howItWorks:
        'Integrate cos(2π f1 t + φ1) cos(2π f2 t + φ2) over [0, Tb]. When phases are known and locked (φ1 = φ2), the difference-frequency term sin(2π(f1−f2)Tb) vanishes whenever Δf = f1 − f2 = k/(2Tb), giving minimum coherent spacing Δf = 1/(2Tb) = 0.5 Rb (which with continuous phase gives Minimum Shift Keying, MSK!). When receiver phases are unknown (non-coherent), BOTH sine and cosine terms must vanish simultaneously, requiring Δf = k/Tb (minimum non-coherent spacing Δf = Rb = 1/Tb, known as Sunde’s BFSK).',
      keyTakeaways: [
        'Minimum coherent orthogonal BFSK separation: Δf_min,coh = 1/(2Tb) = 0.5 Rb (modulation index h = Δf Tb = 0.5).',
        'Minimum non-coherent orthogonal BFSK separation: Δf_min,noncoh = 1/Tb = Rb (Sunde’s BFSK, h = 1.0).',
        'BFSK lives in 2D orthogonal space: s1 = √Eb φ1(t), s0 = √Eb φ2(t), separated by d = √(2Eb).',
      ],
    },
    {
      id: 'ch5-c7b',
      title: 'Coherent vs. Non-Coherent FSK Receivers, Bandwidth & Noise Performance',
      summary:
        'Coherent BFSK uses two phase-locked correlators and a difference comparator (Pb = Q(√(Eb/N0))); non-coherent BFSK simply compares the envelopes of two bandpass filters centered at f1 and f2 (Pb = ½ exp(−Eb/(2N0))), eliminating carrier phase recovery entirely.',
      whyItExists:
        'Non-coherent dual-envelope or FM-discriminator detection cuts receiver power, startup latency, and LO complexity—essential for battery-powered wireless sensors and Bluetooth/FSK pagers.',
      howItWorks:
        'Approximate passband null-to-null bandwidth spans from (f2 − Rb) to (f1 + Rb), giving B_BFSK ≈ Δf + 2Rb (analogous to Carson’s 2(Δf_peak + W) with Δf_peak = Δf/2!). Because orthogonal BFSK symbols lie at 90° in signal space rather than 180° (antipodal BPSK), orthogonal coherent BFSK requires +3 dB more Eb/N0 than BPSK, while non-coherent BFSK costs only ~1 dB extra at BER = 10⁻⁵.',
      keyTakeaways: [
        'Coherent orthogonal BFSK BER: Pb = Q(√(Eb/N0)) — identical in power efficiency to coherent OOK, but with constant envelope!',
        'Non-coherent orthogonal BFSK BER: Pb = ½ exp(−Eb / (2 N0)) — requires no phase lock and fixed 0 threshold (comparing branch 1 vs. branch 2)!',
        'Occupied null-to-null bandwidth: B_BFSK ≈ Δf + 2Rb (wider than BPSK’s 2Rb; M-FSK trades even wider bandwidth M·Δf for lower required Eb/N0).',
      ],
    },
  ],
  theoryParagraphs: [
    'In Binary Frequency Shift Keying (BFSK), digital bits toggle carrier frequency between mark $f_1 = f_c + \\Delta f/2$ (bit $1$) and space $f_2 = f_c - \\Delta f/2$ (bit $0$) at constant amplitude $A$: $s_1(t) = A\\cos(2\\pi f_1 t)$ and $s_0(t) = A\\cos(2\\pi f_2 t)$ for $0 \\le t < T_b$, so both symbols carry identical bit energy $E_b = A^2 T_b / 2$. Unlike OOK, BFSK keeps constant envelope just like analog FM from Chapter 3, allowing Class-C saturated power amplifiers without amplitude distortion and avoiding fixed-threshold fading problems.',
    'Evaluating symbol correlation $\\rho = \\frac{1}{E_b}\\int_0^{T_b} s_1(t)s_0(t)\\,dt$ reveals the exact tone-spacing condition. Assuming $f_1 + f_2 \\gg 1/T_b$ so double-frequency integrals vanish, the coherent inner product reduces to $\\rho_{\\text{coh}} = \\text{sinc}(2\\,\\Delta f\\,T_b) = 0 \\iff \\Delta f = \\frac{k}{2 T_b}$ ($k \\in \\mathbb{Z}^+$). Setting $k=1$ gives minimum coherent orthogonal spacing $\\Delta f = \\frac{1}{2 T_b} = \\frac{R_b}{2}$ (which, with continuous phase across bit boundaries, forms MSK). If the receiver lacks carrier phase synchronization (non-coherent detection), orthogonality must hold for arbitrary phase offsets $\\theta_1, \\theta_2$, requiring $\\int_0^{T_b}\\cos(2\\pi f_1 t)\\sin(2\\pi f_2 t)\\,dt = 0$ as well—which forces $\\Delta f = \\frac{k}{T_b}$, so minimum non-coherent orthogonal spacing doubles to $\\Delta f = \\frac{1}{T_b} = R_b$ (Sunde’s BFSK).',
    'Graphically, orthogonal BFSK maps to two perpendicular axes $\\phi_1(t) = \\sqrt{2/T_b}\\cos(2\\pi f_1 t)$ and $\\phi_2(t) = \\sqrt{2/T_b}\\cos(2\\pi f_2 t)$ at distance $d = \\sqrt{(\\sqrt{E_b})^2 + (\\sqrt{E_b})^2} = \\sqrt{2 E_b}$. Coherent ML detection compares $(r, \\phi_1) - (r, \\phi_2) \\gtrless 0$, yielding $P_b = Q(\\sqrt{E_b/N_0})$ (note: choosing $\\Delta f = 0.715/T_b$ achieves slightly negative correlation $\\rho \\approx -0.217$, shaving 0.85 dB off $E_b/N_0$). Non-coherent BFSK compares two symmetric BPF + envelope detector branches (choosing whichever tone envelope is larger—zero threshold drift!), yielding exact AWGN BER $P_b = \\frac{1}{2}\\exp(-E_b/(2N_0))$. Because the spectrum superimposes two shifted sinc lobes at $f_1$ and $f_2$, null-to-null BFSK bandwidth scales as $B_{\\text{BFSK}} \\approx \\Delta f + 2 R_b$ (e.g., $3 R_b$ for Sunde’s BFSK).',
  ],
  equations: [
    {
      id: 'eq-bfsk-signal',
      name: 'Orthogonal BFSK Waveforms, Tone Separation & Bandwidth',
      latex: 's_i(t) = A\\cos(2\\pi f_i t)\\;(i=1,2), \\qquad \\Delta f_{\\text{coh}} = \\frac{k}{2 T_b}, \\qquad \\Delta f_{\\text{noncoh}} = \\frac{k}{T_b}, \\qquad B_{\\text{BFSK,null}} \\approx \\Delta f + 2 R_b',
      variables: [
        { symbol: 'f_1, f_2', meaning: 'Mark and space carrier frequencies', unit: 'Hz' },
        { symbol: '\\Delta f', meaning: 'Frequency separation |f1 − f2|', unit: 'Hz' },
        { symbol: 'h = \\Delta f T_b', meaning: 'FSK modulation index (0.5 coherent min, 1.0 non-coherent min)' },
      ],
      assumptions: ['f1 + f2 >> 1/Tb', 'Rectangular symbol pulses of duration Tb = 1/Rb'],
      physicalInterpretation:
        'Orthogonal tones sit at 90° in signal space; non-coherent receivers require double the minimum tone spacing (1/Tb vs. 1/(2Tb)) to decouple unknown phase.',
    },
    {
      id: 'eq-bfsk-ber',
      name: 'Coherent vs. Non-Coherent Orthogonal BFSK Bit Error Rate',
      latex: 'P_{b,\\text{coh BFSK}} = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right), \\qquad P_{b,\\text{noncoh BFSK}} = \\frac{1}{2}\\exp\\!\\left(-\\frac{E_b}{2 N_0}\\right)',
      variables: [
        { symbol: 'E_b', meaning: 'Constant bit energy ½ A² Tb', unit: 'J' },
        { symbol: 'N_0', meaning: 'One-sided AWGN PSD', unit: 'W/Hz' },
      ],
      assumptions: ['Orthogonal tones (Δf = k/(2Tb) coherent, k/Tb non-coherent)', 'Equal bit energy and AWGN PSD N0/2'],
      physicalInterpretation:
        'Non-coherent BFSK avoids carrier phase sync completely at a modest ~0.8–1.2 dB SNR penalty near BER = 10⁻⁴–10⁻⁶.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Coherent vs. Non-Coherent BFSK Orthogonality Spacing',
      explanation:
        'Evaluate inner product ∫₀^{Tb} cos(2π f1 t) cos(2π f2 t + θ) dt using 2 cos A cos B = cos(A − B) + cos(A + B) and neglect the rapid 2π(f1+f2) term.',
      latex: '\\int_0^{T_b}\\cos(2\\pi f_1 t)\\cos(2\\pi f_2 t + \\theta)\\,dt \\approx \\frac{T_b}{2}\\,\\text{sinc}(\\Delta f T_b)\\cos(\\pi\\Delta f T_b - \\theta) \\begin{cases} \\theta=0: \\text{zero at } \\Delta f = \\frac{k}{2T_b} \\\\ \\forall\\theta: \\text{zero at } \\Delta f = \\frac{k}{T_b} \\end{cases}',
    },
    {
      stepNumber: 2,
      title: 'Deriving Coherent Orthogonal BFSK BER from 2D Distance',
      explanation:
        'In 2D orthogonal space, s1 = (√Eb, 0) and s0 = (0, √Eb) are separated by d = √(Eb + Eb) = √(2Eb).',
      latex: 'P_b = Q\\!\\left(\\frac{\\sqrt{2 E_b}}{2\\sqrt{N_0 / 2}}\\right) = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right)',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Run `fm-modulation` below with a `square` modulating wave (`β = 2.0`): observe how binary levels step the carrier cleanly between two discrete frequencies f1 and f2 while the I/Q circle stays constant-radius (constant envelope!). Note: MogedLab does not yet provide a phase-continuous Sunde BFSK waveform & dual-envelope correlator BER workbench.',
  simulation: {
    id: 'sim-ch5-fsk',
    title: 'Binary Two-Tone Frequency Switching (FSK Concept via Square-Wave FM)',
    description:
      'Step carrier frequency cleanly between mark and space tones using a square-wave input while inspecting constant-envelope I/Q trajectory.',
    presetMode: 'fm-modulation',
    defaultParams: {
      waveform: 'square',
      frequencyHz: 32,
      amplitude: 1.0,
      harmonicsCount: 15,
      modulationScheme: 'fm',
      demodulationScheme: 'quadrature-fm',
      modulationIndex: 2.0,
      carrierFreqHz: 640,
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'Bluetooth Classic GFSK, Wireless M-Bus & Sub-GHz IoT Telemetry',
      role: 'Gaussian pulse-shaped FSK keeps sidelobes compact and works with cheap saturated transmitters and zero-IF limiter/discriminators.',
    },
    {
      system: 'Bell 103/202 Modems, Marine/Aviation AIS & Weather Radiosondes',
      role: 'Robust non-coherent tone detection survives Doppler drift and cheap crystal tolerances.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-7a',
      title: 'BFSK Tone Separation, Bandwidth & Coherent vs. Non-Coherent BER',
      problemStatement:
        'A remote weather telemetry link sends Rb = 20 kbps using orthogonal BFSK centered at fc = 433.92 MHz with received bit-energy-to-noise ratio Eb/N0 = 12 dB (15.85 linear). Compare minimum mark/space frequencies (f1, f2), null-to-null bandwidth, and BER for (a) minimum coherent orthogonal BFSK and (b) minimum non-coherent Sunde BFSK.',
      given: ['Rb = 20 kbps (Tb = 50 μs)', 'fc = 433.92 MHz', 'Eb/N0 = 12 dB (15.85 linear)'],
      steps: [
        {
          label: '1. Coherent orthogonal minimum spacing (Δf = 0.5 Rb)',
          mathLatex: '\\Delta f_{\\text{coh}} = \\frac{1}{2T_b} = 10\\text{ kHz} \\implies f_1 = 433.925\\text{ MHz},\\; f_2 = 433.915\\text{ MHz}, \\quad B_{\\text{coh}} \\approx 10 + 40 = 50\\text{ kHz}',
          explanation: 'Modulation index h = 0.5 packs tones within 50 kHz null bandwidth (MSK if phase-continuous).',
        },
        {
          label: '2. Non-coherent orthogonal minimum spacing (Δf = Rb)',
          mathLatex: '\\Delta f_{\\text{noncoh}} = \\frac{1}{T_b} = 20\\text{ kHz} \\implies f_1 = 433.930\\text{ MHz},\\; f_2 = 433.910\\text{ MHz}, \\quad B_{\\text{noncoh}} \\approx 20 + 40 = 60\\text{ kHz}',
          explanation: 'Doubling tone spacing to 20 kHz removes the phase-lock requirement cleanly.',
        },
        {
          label: '3. Compare BER at Eb/N0 = 15.85',
          mathLatex: 'P_{b,\\text{coh}} = Q(\\sqrt{15.85}) = Q(3.98) \\approx 3.4\\times 10^{-5}, \\qquad P_{b,\\text{noncoh}} = 0.5 e^{-15.85/2} = 1.81\\times 10^{-4}',
          explanation: 'Coherent detection achieves ~5× lower BER at fixed 12 dB, whereas non-coherent needs ~13.0 dB (+1 dB) to match 3.4×10⁻⁵ without a PLL.',
        },
      ],
      finalAnswer:
        'Coherent: Δf = 10 kHz, BW ≈ 50 kHz, BER = 3.4×10⁻⁵; Non-coherent: Δf = 20 kHz, BW ≈ 60 kHz, BER = 1.81×10⁻⁴.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-7',
      myth: 'Non-coherent FSK uses the exact same minimum frequency spacing 1/(2Tb) as coherent FSK.',
      reality:
        'When carrier phase is unknown at the receiver, tones separated by only 1/(2Tb) leak into each other through quadrature sin/cos projections! Non-coherent orthogonal BFSK requires Δf = 1/Tb (twice coherent spacing).',
      engineeringConsequence:
        'If a non-coherent IoT link accidentally sets Δf = 0.5 Rb instead of ≥ 1.0 Rb, cross-channel crosstalk spikes the BER floor.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-7a',
      prompt:
        'A Sunde BFSK telemetry transmitter (Δf = Rb) runs at Rb = 50 kbps. Find the mark/space separation Δf, estimate null-to-null passband bandwidth, and find required Eb/N0 (in dB) for non-coherent BER = 10⁻⁴.',
      hint: 'Solve 0.5 exp(−Eb/(2N0)) = 10⁻⁴ for Eb/N0.',
      solutionSummary:
        'Δf = 50 kHz; B_null ≈ 50 + 100 = 150 kHz; Eb/N0 = 2 ln(5000) = 17.03 (12.31 dB).',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-7a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-7',
      type: 'numerical',
      prompt:
        'What is the minimum frequency separation Δf = |f1 − f2| required for non-coherent orthogonal Binary FSK transmitting at Rb = 40 kbps?',
      options: ['10 kHz', '20 kHz', '40 kHz', '80 kHz'],
      correctIndex: 2,
      explanation: 'Non-coherent orthogonal BFSK requires Δf = 1/Tb = Rb = 40 kHz (vs. 20 kHz for coherent FSK).',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-7b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-7',
      type: 'conceptual',
      prompt:
        'How does a non-coherent BFSK receiver outperform non-coherent OOK in time-varying attenuated channels while staying simple?',
      options: [
        'Non-coherent BFSK uses a phase-locked loop for coherent recovery',
        'BFSK compares two equal-energy bandpass envelopes against each other (0 threshold), avoiding adaptive amplitude-threshold drift and allowing saturated PAs',
        'BFSK requires zero RF bandwidth',
        'BFSK reduces symbol rate by 4×',
      ],
      correctIndex: 1,
      explanation: 'Symmetric mark and space filters compare equal-amplitude envelopes directly, eliminating threshold sensitivity to fading amplitude.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'BFSK assigns discrete constant-amplitude tones f1, f2 separated by Δf ≥ 1/(2Tb) (coherent) or 1/Tb (non-coherent) for orthogonality.',
    'Coherent orthogonal BFSK reaches Q(√(Eb/N0)); non-coherent dual-envelope BFSK reaches ½ exp(−Eb/(2N0)) without carrier phase tracking.',
    'Constant envelope resists nonlinear PAs at the expense of wider bandwidth (~Δf + 2Rb) than BPSK.',
  ],
  references: [
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
  ],
};

export const topic5Psk: TopicModule = {
  id: 'ch5-topic-8',
  slug: 'phase-shift-keying-bpsk-qpsk-mpsk',
  chapterId: 'dc-ch5',
  order: 8,
  title: 'Phase Shift Keying (BPSK, QPSK & M-PSK)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 38,
  introduction:
    'If amplitude switching wastes energy and frequency shifting expands bandwidth, encoding bits purely onto carrier phase angle achieves the best of both worlds. Binary PSK (BPSK) reverses carrier polarity for maximum antipodal noise immunity, while Quadrature PSK (QPSK) drives cosine and sine carriers simultaneously—doubling throughput to 2 bits per symbol inside the exact same RF bandwidth.',
  objectives: [
    {
      id: 'ch5-t8-obj1',
      code: 'LO-5.8a',
      statement:
        'Formulate BPSK antipodal phase reversals in time and 1D constellation space, explaining coherent Costas/squaring carrier sync.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t8-obj2',
      code: 'LO-5.8b',
      statement:
        'Derive QPSK serial-to-parallel I/Q mapping, Gray coding, symbol rate Rs = Rb/2, and why QPSK doubles spectral efficiency without losing Eb/N0 BER.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t8-obj3',
      code: 'LO-5.8c',
      statement:
        'Generalize to M-PSK circular constellations (8-PSK, 16-PSK), computing k = log2 M, d_min = 2√Es sin(π/M), and the bandwidth–power trade-off.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 3: Phase Modulation', 'Chapter 1: I/Q & Hilbert Orthogonality', 'Topic 5.6–5.7'],
  concepts: [
    {
      id: 'ch5-c8a',
      title: 'BPSK: Antipodal Phase Reversal & Maximum 1D Noise Margin',
      summary:
        'BPSK maps bit `1` to +cos(2πfc t) and bit `0` to −cos(2πfc t) (180° phase reversal), placing constellation points at ±√Eb with maximum separation d = 2√Eb and benchmark AWGN BER Pb = Q(√(2Eb/N0)).',
      whyItExists:
        'Among all binary modulation schemes in AWGN, antipodal BPSK maximizes Euclidean spacing for a fixed average bit energy—serving as the gold-standard power-efficiency baseline.',
      howItWorks:
        'Writing s(t) = b_k A cos(2πfc t) with polar NRZ b_k ∈ {−1, +1} shows BPSK is literally Polar NRZ DSB-SC modulation from Chapter 2! Null-to-null passband bandwidth is 2Rb Hz, and because the carrier is suppressed, receivers recover phase via a Costas loop or squaring loop (where cos²(ωc t + φ) produces a 2ωc reference, resolved with differential encoding or preamble framing).',
      keyTakeaways: [
        'BPSK constellation: 1D antipodal points (+√Eb, 0) and (−√Eb, 0), d_min = 2√Eb.',
        'Exact coherent AWGN BER: Pb = Q(√(2Eb/N0)) — 3.01 dB better than coherent OOK and coherent orthogonal BFSK.',
        'Requires coherent LO synchronization; 180° phase ambiguity in Costas/squaring loops is solved via frame sync words or Differential BPSK (DBPSK).',
      ],
    },
    {
      id: 'ch5-c8b',
      title: 'QPSK: Why Two Orthogonal Carriers Send 2 Bits/Symbol in the Same Bandwidth',
      summary:
        'QPSK splits the serial bit stream into even (I) and odd (Q) streams at half rate Rs = Rb/2, modulating orthogonal cos(2πfc t) and −sin(2πfc t) carriers to place 4 symbols at (±√Eb, ±√Eb) on a constant-radius √(2Eb) circle.',
      whyItExists:
        'Doubles bit rate (2 bits/symbol, halving occupied bandwidth to Rb Hz) at ZERO Eb/N0 BER penalty compared to BPSK because I and Q channels are strictly orthogonal!',
      howItWorks:
        'A Serial-to-Parallel (S/P) splitter slows symbol duration to Ts = 2Tb (Rs = Rb/2). Because cos(2πfc t) and sin(2πfc t) integrate to zero against each other over Ts, the I correlator recovers bit b_I without crosstalk from b_Q (just like QAM in Ch 1/2). Using Gray coding (`00`, `01`, `11`, `10` around the circle), any noisy jump to an adjacent quadrant flips only 1 bit out of 2, making Gray QPSK BER equal to BPSK BER identically!',
      keyTakeaways: [
        'QPSK maps k = log2(4) = 2 bits/symbol, cutting symbol rate to Rs = Rb/2 and null bandwidth to 2Rs = Rb (2× BPSK efficiency).',
        'Constant symbol energy Es = 2Eb (circle radius √Es = √(2Eb)); Gray-coded BER = Q(√(2Eb/N0)) = BPSK BER.',
        'Variants like Offset-QPSK (OQPSK) delay Q by Tb so phase never jumps 180° through zero, reducing PA envelope regrowth.',
      ],
    },
    {
      id: 'ch5-c8c',
      title: 'General M-PSK: Packing More Phases Around the Circle',
      summary:
        'M-PSK places M = 2^k equal-energy symbols uniformly around a circle at angles 2πm/M, transmitting k = log2 M bits/symbol in bandwidth 2Rs = 2Rb/k while shrinking neighbor distance d_min = 2√Es sin(π/M).',
      whyItExists:
        'Squeezes higher bit rates (e.g., 8-PSK = 3 bits/sym) into constant-envelope amplifiers without needing linear amplitude control.',
      howItWorks:
        'Doubling M from 4 (QPSK) to 8 (8-PSK) raises k from 2 to 3 bits/symbol (+50% throughput), yet cuts angular spacing from 90° to 45°. Applying d_min = 2√(k Eb) sin(π/M) shows 8-PSK needs roughly +3.6 dB higher Eb/N0 than QPSK for the same BER, and 16-PSK suffers ~8.2 dB penalty—which explains why M > 8 switches from constant-circle M-PSK to 2D grid M-QAM!',
      keyTakeaways: [
        'Bits/symbol k = log2 M; symbol rate Rs = Rb / k; passband null bandwidth ≈ 2 Rb / log2 M.',
        'Minimum Euclidean distance on circle radius √Es: d_min = 2√Es sin(π/M).',
        'Above M = 8, M-PSK points crowd too tightly on the perimeter; M-QAM uses interior area far more efficiently.',
      ],
    },
  ],
  theoryParagraphs: [
    'Phase Shift Keying encodes digital information into discrete phase states $\\theta_m$ of a constant-amplitude carrier $s_m(t) = \\sqrt{\\frac{2E_s}{T_s}}\\cos(2\\pi f_c t + \\theta_m)$ over symbol duration $T_s$. Expanding $\\cos(2\\pi f_c t + \\theta_m) = \\cos\\theta_m\\cos(2\\pi f_c t) - \\sin\\theta_m\\sin(2\\pi f_c t)$ expresses every PSK symbol on the orthonormal 2D basis $\\{\\phi_1(t), \\phi_2(t)\\}$ as $(s_{I,m}, s_{Q,m}) = (\\sqrt{E_s}\\cos\\theta_m, \\sqrt{E_s}\\sin\\theta_m)$. For BPSK ($M=2$, $\\theta_m \\in \\{0, \\pi\\}$, $E_s = E_b$), $\\sin\\theta_m = 0$ collapses the signal onto the single horizontal axis $\\pm\\sqrt{E_b}$, maximizing separation $d_{\\min} = 2\\sqrt{E_b}$ and yielding $P_b = Q\\!\\left(\\sqrt{\\frac{2E_b}{N_0}}\\right)$.',
    'How does QPSK transmit $2$ bits per symbol ($M=4$) inside half the bandwidth of BPSK? A serial-to-parallel demultiplexer groups incoming bits into dibits $(b_I, b_Q) \\in \\{\\pm 1\\}^2$ held for duration $T_s = 2 T_b$ ($R_s = R_b / 2$). Modulating independent BPSK waveforms onto orthogonal cosine and sine carriers gives $s_{\\text{QPSK}}(t) = b_I\\sqrt{E_b}\\phi_1(t) + b_Q\\sqrt{E_b}\\phi_2(t)$—four constant-envelope phases at $\\pm 45^\\circ, \\pm 135^\\circ$ with symbol energy $E_s = (\\sqrt{E_b})^2 + (\\sqrt{E_b})^2 = 2 E_b$. Because $\\phi_1(t)$ and $\\phi_2(t)$ are orthogonal, the receiver’s $I$-correlator sees only $b_I\\sqrt{E_b} + n_I$ (with variance $N_0/2$) and zero $Q$ interference. With Gray coding (`11`, `01`, `00`, `10` around quadrants), each axis behaves identically to an independent BPSK link, so QPSK achieves $P_b = Q(\\sqrt{2E_b/N_0})$ while halving null-to-null bandwidth to $2R_s = R_b$.',
    'Extending to general $M$-PSK ($M = 2^k$, $k = \\log_2 M$) places $M$ equally spaced phases $\\theta_m = \\frac{2\\pi m}{M}$ around a circle of radius $\\sqrt{E_s} = \\sqrt{k E_b}$, further compressing null bandwidth to $2 R_b / k$. By chord geometry on the circle, adjacent symbols sit separated by $d_{\\min} = 2\\sqrt{E_s}\\sin(\\pi/M) = 2\\sqrt{k E_b}\\sin(\\pi/M)$. Thus Gray-coded coherent $M$-PSK ($M \\ge 4$) satisfies the high-SNR BER bound $P_b \\approx \\frac{2}{k}Q\\!\\left(\\sqrt{\\frac{2k E_b}{N_0}}\\sin\\frac{\\pi}{M}\\right)$. As $M$ climbs beyond $8$, $\\sin(\\pi/M) \\approx \\pi/M$ shrinks rapidly—demanding an extra $\\sim 6\\text{ dB}$ of $E_b/N_0$ every time $k$ adds one phase bit on the circle.',
  ],
  equations: [
    {
      id: 'eq-bpsk-qpsk',
      name: 'BPSK & QPSK Signal-Space Equations & Bit Error Rates',
      latex: 's_{\\text{BPSK}}(t) = \\pm\\sqrt{E_b}\\,\\phi_1(t), \\qquad s_{\\text{QPSK}}(t) = \\pm\\sqrt{E_b}\\,\\phi_1(t) \\pm \\sqrt{E_b}\\,\\phi_2(t), \\qquad P_{b,\\text{BPSK}} = P_{b,\\text{Gray QPSK}} = Q\\!\\left(\\sqrt{\\frac{2E_b}{N_0}}\\right)',
      variables: [
        { symbol: '\\phi_1(t), \\phi_2(t)', meaning: 'Orthonormal cosine & −sine carrier basis functions over Ts' },
        { symbol: 'E_b, E_s', meaning: 'Bit energy and symbol energy (Es = 2Eb for QPSK)', unit: 'J' },
      ],
      assumptions: ['Coherent ML detection in two-sided AWGN N0/2', 'Gray bit mapping across QPSK quadrants'],
      physicalInterpretation:
        'Orthogonality lets QPSK stack two independent BPSK channels on the same frequency—doubling bit rate per Hz at equal Eb/N0 BER.',
    },
    {
      id: 'eq-symbol-bit-rate',
      name: 'M-ary Bits per Symbol, Symbol Rate & M-PSK Euclidean Distance',
      latex: 'k = \\log_2 M, \\qquad R_s = \\frac{R_b}{k} = \\frac{1}{T_s}, \\qquad d_{\\min,M\\text{-PSK}} = 2\\sqrt{E_s}\\sin\\!\\left(\\frac{\\pi}{M}\\right) = 2\\sqrt{k E_b}\\sin\\!\\left(\\frac{\\pi}{M}\\right)',
      variables: [
        { symbol: 'M', meaning: 'Constellation size (number of phase states)' },
        { symbol: 'k', meaning: 'Bits encoded per symbol', unit: 'bits/symbol' },
        { symbol: 'R_s', meaning: 'Modulation symbol rate', unit: 'Baud (symbols/s)' },
        { symbol: 'd_{\\min}', meaning: 'Minimum Euclidean distance between adjacent constellation points' },
      ],
      assumptions: ['Uniform circular constellation of radius √Es'],
      physicalInterpretation:
        'Higher M lowers symbol rate Rs and RF bandwidth by 1/log2(M), while crowding points on the circle shrinks d_min and raises required SNR.',
    },
    {
      id: 'eq-mpsk-ber',
      name: 'Gray-Coded M-PSK High-SNR BER Approximation (M ≥ 4)',
      latex: 'P_{b,M\\text{-PSK}} \\approx \\frac{2}{\\log_2 M}\\,Q\\!\\left(\\sqrt{\\frac{2\\log_2 M\\,E_b}{N_0}}\\,\\sin\\frac{\\pi}{M}\\right)',
      variables: [
        { symbol: 'E_b/N_0', meaning: 'Energy-per-bit to noise spectral density ratio (linear)' },
      ],
      assumptions: ['M ≥ 4, Gray-coded adjacent bit assignment', 'Coherent carrier recovery and high SNR (nearest-neighbor errors dominate)'],
      physicalInterpretation:
        'At M = 4, sin(π/4) = 1/√2 and k = 2 recover Q(√(2Eb/N0)); at M = 8, k sin²(π/8) = 0.439 drops power efficiency by 3.58 dB.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Proving QPSK Orthogonality & Identical BER to BPSK',
      explanation:
        'Because ∫₀^{Ts} φ1(t) φ2(t) dt = 0, projecting r(t) onto φ1 recovers only the I-bit ±√Eb + n1 without any Q-bit leakage. For Gray coding (`00, 01, 11, 10`), the two bits in a symbol map independently to sgn(r_I) and sgn(r_Q).',
      latex: 'P_{b,I} = P(n_1 > \\sqrt{E_b}) = Q\\!\\left(\\frac{\\sqrt{E_b}}{\\sqrt{N_0/2}}\\right) = Q\\!\\left(\\sqrt{\\frac{2E_b}{N_0}}\\right) = P_{b,Q} \\implies P_{b,\\text{QPSK}} = Q\\!\\left(\\sqrt{\\frac{2E_b}{N_0}}\\right)',
    },
    {
      stepNumber: 2,
      title: 'Deriving Minimum Euclidean Distance on an M-PSK Circle',
      explanation:
        'Two adjacent M-PSK vectors of length √Es subtend central angle Δθ = 2π/M. Split the isosceles triangle in half to form a right triangle with half-chord length √Es sin(π/M).',
      latex: 'd_{\\min} = |s_{m+1} - s_m| = 2\\sqrt{E_s}\\sin\\!\\left(\\frac{\\Delta\\theta}{2}\\right) = 2\\sqrt{E_s}\\sin\\!\\left(\\frac{\\pi}{M}\\right)',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Launch the Interactive Lab’s **Satellite Telemetry Experiment (`satellite-telemetry`)** and switch Modulation to **BPSK** or **QPSK** to inspect real time-domain phase reversals, passband spectra, AWGN scatter on the I/Q constellation, and live uncoded BER at any slant range! You can also test QPSK in **Coherent Optical (`optical-fiber`)**, **5G Massive MIMO (`massive-mimo`)**, **SDR (`sdr`)**, and **Real-Media Audio Lab** (`digital-bpsk`, `digital-qpsk`). Below, `pm-modulation` visualizes constant-radius phase trajectories on the I/Q circle. Note: MogedLab does not yet include an 8-PSK or 16-PSK circular constellation visualizer.',
  simulation: {
    id: 'sim-ch5-psk',
    title: 'Constant-Envelope Phase Trajectory Explorer (Bridge to Satellite BPSK/QPSK Lab)',
    description:
      'Inspect phase shifts on the constant-radius I/Q circle below, and open Interactive Lab → Satellite Telemetry for live BPSK & QPSK constellations and BER.',
    presetMode: 'pm-modulation',
    defaultParams: {
      waveform: 'square',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 15,
      modulationScheme: 'pm',
      demodulationScheme: 'phase-pm',
      modulationIndex: 1.57,
      carrierFreqHz: 640,
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'GPS L1 (BPSK), Deep-Space & DVB-S2 Satellite Links (QPSK, 8-PSK)',
      role: 'Constant-envelope BPSK/QPSK/8-PSK keeps spacecraft TWTAs at peak saturated efficiency without spectral regrowth.',
    },
    {
      system: '4G LTE / 5G NR Control Channels & Coherent 100G Fiber (DP-QPSK)',
      role: 'Robust QPSK signaling protects control links and ultra-long-haul submarine optical cables.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-8a',
      title: 'BPSK vs. QPSK Symbol Rate, Bit Mapping, Bandwidth & Constellation Coordinates',
      problemStatement:
        'A digital link transmits Rb = 12 Mbps on a 2.4 GHz carrier with average transmitted power P = 20 mW across AWGN with N0 = 2.0 × 10⁻¹⁰ W/Hz. Compare BPSK and Gray-coded QPSK across: (a) bits/symbol and symbol rate Rs, (b) null-to-null RF bandwidth, (c) constellation coordinates for bitstream `10110001` using Gray map `11→45°`, `01→135°`, `00→225°`, `10→315°`, and (d) BER.',
      given: ['Rb = 12 Mbps', 'P = 20 mW', 'N0 = 2.0 × 10⁻¹⁰ W/Hz', 'Bitstream: 10 11 00 01'],
      steps: [
        {
          label: '1. Bits/symbol, symbol rate Rs & null-to-null passband bandwidth',
          mathLatex: '\\text{BPSK: } k=1,\\; R_s = 12\\text{ MBaud},\\; B_{\\text{null}} = 24\\text{ MHz}; \\qquad \\text{QPSK: } k=2,\\; R_s = 6\\text{ MBaud},\\; B_{\\text{null}} = 12\\text{ MHz}',
          explanation: 'QPSK groups 2 bits/symbol, cutting symbol rate and null bandwidth exactly in half.',
        },
        {
          label: '2. Compute bit energy Eb = P / Rb and Eb/N0',
          mathLatex: 'E_b = \\frac{20\\times 10^{-3}\\text{ W}}{12\\times 10^6\\text{ bps}} = 1.667\\text{ nJ}, \\qquad \\frac{E_b}{N_0} = \\frac{1.667\\times 10^{-9}}{2.0\\times 10^{-10}} = 8.333\\;(9.21\\text{ dB})',
          explanation: 'Note that QPSK doubles symbol energy Es = 2Eb = 3.333 nJ over Ts = 2Tb while keeping average power P = Es Rs = Eb Rb = 20 mW unchanged!',
        },
        {
          label: '3. Map dibits `10, 11, 00, 01` onto QPSK coordinates (I, Q) = √Es (cos θ, sin θ)',
          mathLatex: '`10`\\to 315^\\circ\\,(+\\sqrt{E_b},-\\sqrt{E_b}),\\; `11`\\to 45^\\circ\\,(+\\sqrt{E_b},+\\sqrt{E_b}),\\; `00`\\to 225^\\circ\\,(-\\sqrt{E_b},-\\sqrt{E_b}),\\; `01`\\to 135^\\circ\\,(-\\sqrt{E_b},+\\sqrt{E_b})',
          explanation: 'Every adjacent 90° move differs by exactly 1 bit (Gray code). Both BPSK and QPSK achieve BER = Q(√16.67) = Q(4.08) ≈ 2.2 × 10⁻⁵.',
        },
      ],
      finalAnswer:
        'BPSK: 12 MBaud, 24 MHz BW; QPSK: 6 MBaud, 12 MHz BW, Es = 3.33 nJ; both achieve identical BER = 2.2 × 10⁻⁵ at Eb/N0 = 9.21 dB.',
    },
    {
      id: 'ex-ch5-8b',
      title: 'Scaling to 8-PSK vs. QPSK: Symbol Rate Savings vs. Minimum Distance Penalty',
      problemStatement:
        'A 24 Mbps satellite link upgrades from QPSK (M = 4) to 8-PSK (M = 8) at equal average bit energy Eb. Compare symbol rate Rs, null bandwidth, minimum Euclidean distance ratio d_min,8 / d_min,4, and the extra dB of Eb/N0 required by 8-PSK.',
      given: ['Rb = 24 Mbps', 'M1 = 4 (QPSK) vs. M2 = 8 (8-PSK)', 'Equal average bit energy Eb'],
      steps: [
        {
          label: '1. Symbol rate and passband null bandwidth',
          mathLatex: 'R_{s,\\text{QPSK}} = \\frac{24}{2} = 12\\text{ MBaud}\\;(24\\text{ MHz}), \\qquad R_{s,8\\text{-PSK}} = \\frac{24}{3} = 8\\text{ MBaud}\\;(16\\text{ MHz})',
          explanation: '8-PSK cuts required RF spectrum by 33.3% relative to QPSK.',
        },
        {
          label: '2. Compare d_min² at fixed Eb: k sin²(π/M)',
          mathLatex: 'd_{\\min,4}^2 = 4(2 E_b)\\sin^2(45^\\circ) = 4.00\\,E_b, \\qquad d_{\\min,8}^2 = 4(3 E_b)\\sin^2(22.5^\\circ) = 12(0.1464)E_b = 1.757\\,E_b',
          explanation: 'Even though Es rises by 3/2, crowding 8 points onto one circle shrinks d_min² to 43.9% of QPSK.',
        },
        {
          label: '3. Convert squared-distance loss into dB SNR penalty',
          mathLatex: '\\Delta(E_b/N_0) = 10\\log_{10}\\!\\left(\\frac{4.00}{1.757}\\right) = +3.57\\text{ dB}',
          explanation: '8-PSK requires ~3.6 dB higher Eb/N0 than QPSK to hold the same high-SNR error rate.',
        },
      ],
      finalAnswer: '8-PSK reduces bandwidth from 24 MHz to 16 MHz (−33%), at a +3.57 dB Eb/N0 power penalty.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-8',
      myth: 'Because QPSK transmits twice as many bits/symbol as BPSK, QPSK must suffer a 3 dB worse BER at equal Eb/N0.',
      reality:
        'QPSK places its two bits on orthogonal cosine and sine axes—each carrying half the symbol power (Eb) over twice the symbol time (2Tb), which cancels out identically to give exact BPSK BER Q(√(2Eb/N0)) while doubling bits/Hz!',
      engineeringConsequence:
        'QPSK is almost always preferred over BPSK unless extreme link margins or phase-noise instability forbid dual I/Q branches.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-8a',
      prompt:
        'A 16-PSK system operates at symbol rate Rs = 10 MBaud. Calculate its bit rate Rb, minimum Nyquist passband bandwidth, and the approximate Eb/N0 penalty (in dB) relative to QPSK due to tighter angular spacing.',
      hint: 'Compare k sin²(π/16) against QPSK’s 2 sin²(π/4) = 1.0.',
      solutionSummary:
        'k = 4 bits/sym ⇒ Rb = 40 Mbps; Nyquist passband B_min = Rs = 10 MHz; 4 sin²(11.25°) = 0.1522 ⇒ 10 log10(1 / 0.1522) = +8.17 dB penalty vs. QPSK!',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-8a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-8',
      type: 'conceptual',
      prompt:
        'Why can Gray-coded QPSK transmit 2 bits per symbol inside half the bandwidth of BPSK without hurting Bit Error Rate vs. Eb/N0?',
      options: [
        'It doubles the carrier frequency automatically',
        'It places two independent BPSK channels on orthogonal cosine (I) and sine (Q) basis functions, doubling Es across 2Tb while keeping d_min = 2√Eb',
        'It drops every second bit at the receiver',
        'It uses non-coherent envelope detection',
      ],
      correctIndex: 1,
      explanation: 'Orthogonality eliminates I/Q crosstalk so each axis operates identically to standalone BPSK with Gray coding.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-8b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-8',
      type: 'numerical',
      prompt:
        'An 8-PSK modulator transmits at bit rate Rb = 36 Mbps. What is the transmitted symbol rate Rs (in MBaud)?',
      options: ['4.5 MBaud', '9 MBaud', '12 MBaud', '18 MBaud'],
      correctIndex: 2,
      explanation: '8-PSK carries k = log2(8) = 3 bits/symbol, so Rs = Rb / 3 = 36 / 3 = 12 MBaud.',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'BPSK uses antipodal ±√Eb points along 1D φ1(t), achieving maximum binary power efficiency Pb = Q(√(2Eb/N0)).',
    'QPSK splits bits into orthogonal I and Q channels (2 bits/sym, Rs = Rb/2), doubling spectral efficiency at identical Eb/N0 BER.',
    'M-PSK keeps a constant envelope around a circle, but d_min = 2√Es sin(π/M) drops rapidly past M = 8.',
  ],
  references: [
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
  ],
};

export const topic5Qam: TopicModule = {
  id: 'ch5-topic-9',
  slug: 'quadrature-amplitude-modulation-qam',
  chapterId: 'dc-ch5',
  order: 9,
  title: 'Quadrature Amplitude Modulation (QAM)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 36,
  introduction:
    'Once M exceeds 8, squeezing points onto a single M-PSK circle wastes the entire interior of the 2D I/Q plane. Quadrature Amplitude Modulation (QAM) unlocks the whole 2D plane by independently modulating BOTH amplitude and phase across orthogonal I and Q carriers—powering 4-QAM, 16-QAM, 64-QAM, and higher-order constellations inside 5G NR, Wi-Fi, cable modems, and 400G optical networks.',
  objectives: [
    {
      id: 'ch5-t9-obj1',
      code: 'LO-5.9a',
      statement:
        'Formulate rectangular M-QAM using orthogonal I/Q basis functions and relate instantaneous amplitude √(AI² + AQ²) and phase atan2(AQ, AI) to symbol bits.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t9-obj2',
      code: 'LO-5.9b',
      statement:
        'Construct Gray-coded 4-QAM, 16-QAM, and 64-QAM constellations, rectilinear decision boundaries, average symbol energy Es, and minimum distance d_min.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t9-obj3',
      code: 'LO-5.9c',
      statement:
        'Evaluate spectral efficiency η_s = Rb/B, Eb/N0 noise sensitivity, and linear PA/AGC requirements for higher-order QAM (256/1024-QAM).',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 1: I/Q Representation', 'Chapter 2: DSB-SC Coherent Recovery', 'Topic 5.8 PSK & QPSK'],
  concepts: [
    {
      id: 'ch5-c9a',
      title: 'Simultaneous Amplitude + Phase Encoding on Orthogonal I/Q Carriers',
      summary:
        'Rectangular M-QAM pairs two independent √M-level Polar PAM streams—a_I along cos(2πfc t) and a_Q along −sin(2πfc t)—causing every constellation point to carry a unique amplitude r_m = √(a_I² + a_Q²) and phase θ_m = atan2(a_Q, a_I).',
      whyItExists:
        'Fills the interior of the I/Q plane uniformly rather than crowding points onto a single ring, giving +4.2 dB better power efficiency at M = 16 than 16-PSK!',
      howItWorks:
        'In square M-QAM (M = 4, 16, 64, 256), k = log2 M bits split evenly into k/2 bits selecting an odd I level {±1, ±3, …, ±(√M − 1)}d0 and k/2 bits selecting an odd Q level. Notice 4-QAM ({±1, ±1}d0) is mathematically identical to QPSK, whereas 16-QAM creates 3 distinct amplitude rings and 12 phases, and 64-QAM packs 6 bits/symbol across an 8×8 grid.',
      keyTakeaways: [
        '4-QAM = 2 bits/sym (2×2 grid); 16-QAM = 4 bits/sym (4×4 grid); 64-QAM = 6 bits/sym (8×8 grid); 256-QAM = 8 bits/sym; 1024-QAM = 10 bits/sym (Wi-Fi 6/7).',
        'Because I and Q axes carry independent √M-PAM streams, coherent ML slicing uses simple vertical and horizontal rectilinear decision thresholds!',
        'Independent Gray coding along I and Q separately ensures every horizontal or vertical neighbor differs by exactly 1 bit.',
      ],
    },
    {
      id: 'ch5-c9b',
      title: 'Average Energy Es, d_min, Power Efficiency vs. Spectral Efficiency',
      summary:
        'With neighbor spacing d_min = 2 d0, square M-QAM average symbol energy equals Es = 2(M − 1) d0² / 3; increasing M packs more bps/Hz (η_s = log2 M / (1 + α)) while forcing tighter decision boxes and linear RF amplifiers.',
      whyItExists:
        'Quantifies why wireless standards switch dynamically (Adaptive Modulation & Coding): 64-QAM or 256-QAM close to a base station, falling back to 16-QAM or QPSK at cell edge.',
      howItWorks:
        'Using d_min² = 4 d0² = 6 Es/(M − 1) = 6 k Eb/(M − 1) at equal bit energy Eb: QPSK (M = 4, k = 2) gives 12/3 = 4.00 Eb; 16-QAM (M = 16, k = 4) shrinks d_min² to 24/15 = 1.60 Eb (−3.98 dB vs. QPSK); and 64-QAM (M = 64, k = 6) shrinks d_min² to 36/63 = 0.571 Eb (−8.45 dB vs. QPSK). Moreover, unlike constant-envelope PSK, M-QAM exhibits high Peak-to-Average Power Ratio (PAPR), requiring linear back-off in PAs and exact Automatic Gain Control (AGC) at the receiver.',
      keyTakeaways: [
        'Each step from QPSK → 16-QAM → 64-QAM adds +2 bits/symbol while costing ~4–4.5 dB extra Eb/N0 (and ~6–7 dB extra Es/N0!).',
        'Coherent QAM requires BOTH precise phase lock (no I/Q rotation) AND precise amplitude AGC scaling (so inner vs. outer decision boxes align).',
        'High PAPR in 16/64/256-QAM (2.55 dB for 16-QAM, 3.68 dB for 64-QAM single-carrier; higher with OFDM) demands linear amplifiers.',
      ],
    },
  ],
  theoryParagraphs: [
    'Extending QPSK from two amplitude levels $\\{\\pm d_0\\}$ per axis to $\\sqrt{M}$ symmetric levels $\\{\\pm 1, \\pm 3, \\dots, \\pm(\\sqrt{M}-1)\\}d_0$ yields square $M$-ary Quadrature Amplitude Modulation ($M = 4, 16, 64, 256, \\dots$). The passband waveform $s_m(t) = A_{I,m}\\cos(2\\pi f_c t) - A_{Q,m}\\sin(2\\pi f_c t) = \\sqrt{A_{I,m}^2 + A_{Q,m}^2}\\cos(2\\pi f_c t + \\theta_m)$ is synthesized by modulating two Chapter 2 DSB-SC branches in phase quadrature and summing them. Thus QAM encodes $k = \\log_2 M$ bits onto simultaneous variations in both carrier amplitude and phase, reducing symbol rate to $R_s = R_b / \\log_2 M$ and ideal Nyquist passband bandwidth to $B_{\\min} = R_s$ (or $(1+\\alpha)R_s$ with raised-cosine pulse shaping of roll-off $\\alpha$).',
    'At the receiver, coherent I/Q correlation projects $r(t)$ onto $\\phi_1(t) = \\sqrt{2/T_s}\\cos(2\\pi f_c t)$ and $\\phi_2(t) = -\\sqrt{2/T_s}\\sin(2\\pi f_c t)$, yielding noisy grid coordinates $(r_I, r_Q) = (a_I + n_I, a_Q + n_Q)$ with independent Gaussian noise variance $N_0/2$ per axis. Because the constellation forms a separable Cartesian product, maximum-likelihood detection reduces to independent 1D threshold slicing on $r_I$ and $r_Q$ (e.g., thresholds $0$ and $\\pm 2 d_0$ for 16-QAM). Importantly, any receiver Automatic Gain Control (AGC) mismatch scales outer vs. inner decision boxes asymmetrically, while any carrier phase error $\\Delta\\phi$ rotates the entire grid and mixes $I$ into $Q$!',
    'To evaluate noise tolerance fairly, we express minimum constellation spacing $d_{\\min} = 2 d_0$ in terms of average symbol energy $E_s$. Averaging $d_0^2(2i-1)^2$ across $i=1\\dots\\sqrt{M}/2$ on both $I$ and $Q$ axes yields $E_s = \\frac{2(M-1)}{3}d_0^2$, so $d_{\\min} = \\sqrt{\\frac{6 k E_b}{M - 1}}$. Counting nearest-neighbor boundaries on the square grid gives the Gray-coded AWGN BER approximation $P_b \\approx \\frac{4}{k}\\left(1 - \\frac{1}{\\sqrt{M}}\\right)Q\\!\\left(\\sqrt{\\frac{3 k}{M - 1}\\frac{E_b}{N_0}}\\right)$. Beyond 64-QAM, modern Wi-Fi 6/7 (1024-QAM, 4096-QAM) and DOCSIS 3.1/4.0 cable links operate inside shielded or short-range channels exceeding $30\\text{–}40\\text{ dB}$ SNR.',
  ],
  equations: [
    {
      id: 'eq-mqam-signal',
      name: 'Square M-QAM Signal, Average Energy & Minimum Distance',
      latex: 's_m(t) = a_{I,m}\\phi_1(t) + a_{Q,m}\\phi_2(t), \\qquad E_s = \\frac{2(M-1)}{3}d_0^2, \\qquad d_{\\min} = 2 d_0 = \\sqrt{\\frac{6\\log_2 M}{M-1} E_b}',
      variables: [
        { symbol: 'a_{I,m}, a_{Q,m}', meaning: 'I and Q coordinates in {±1, ±3, …, ±(√M − 1)}d0', unit: '√J' },
        { symbol: 'd_0', meaning: 'Half minimum grid spacing (threshold spacing = 2d0)', unit: '√J' },
        { symbol: 'E_s = k E_b', meaning: 'Average symbol energy for equiprobable grid points', unit: 'J' },
      ],
      assumptions: ['Square M-QAM with M = 2^(2m) (4, 16, 64, 256, …)', 'Equiprobable symbols'],
      physicalInterpretation:
        'As M quadruples, average symbol energy grows roughly 4× at fixed d_min, trading ~4 dB Eb/N0 for +2 bits/s/Hz of spectral efficiency.',
    },
    {
      id: 'eq-mqam-ber',
      name: 'Coherent Gray-Coded Square M-QAM Bit Error Rate',
      latex: 'P_{b,M\\text{-QAM}} \\approx \\frac{4}{\\log_2 M}\\left(1 - \\frac{1}{\\sqrt{M}}\\right) Q\\!\\left(\\sqrt{\\frac{3\\log_2 M}{M - 1}\\frac{E_b}{N_0}}\\right)',
      variables: [
        { symbol: 'M', meaning: 'Constellation order (4, 16, 64, 256)' },
        { symbol: 'E_b/N_0', meaning: 'Average bit energy to one-sided AWGN PSD ratio' },
      ],
      assumptions: ['Coherent ML slicing with ideal AGC & phase lock', 'Separate Gray coding on I and Q axes; high-SNR nearest-neighbor dominance'],
      physicalInterpretation:
        'At M = 4, recovers QPSK/BPSK Q(√(2Eb/N0)) identically; at M = 16 gives (3/4) Q(√(0.8 Eb/N0)); at M = 64 gives (7/12) Q(√((2/7) Eb/N0)).',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Average Symbol Energy Es = 2(M − 1)d0² / 3 for Square M-QAM',
      explanation:
        'Let L = √M / 2. Along one axis, coordinates are ±1, ±3, …, ±(2L−1) times d0. Use the odd-square identity ∑_{i=1}^L (2i − 1)² = L(4L² − 1)/3 and double for equal I + Q energy.',
      latex: 'E_I = \\frac{d_0^2}{L}\\sum_{i=1}^{L}(2i-1)^2 = d_0^2\\frac{4L^2 - 1}{3} = \\frac{M - 1}{3}d_0^2 \\implies E_s = E_I + E_Q = \\frac{2(M - 1)}{3}d_0^2',
    },
    {
      stepNumber: 2,
      title: 'Normalizing 16-QAM Coordinates for Unit Average Symbol Energy Es = 1',
      explanation:
        'Substitute M = 16 and Es = 1 into Es = 2(15) d0² / 3 = 10 d0² to recover the exact 1/√10 factor used in digital modems (and inside MogedLab’s MIMO, Optical, and Audio engines!).',
      latex: '10\\,d_0^2 = 1 \\implies d_0 = \\frac{1}{\\sqrt{10}} = 0.3162, \\qquad (a_I, a_Q) \\in \\frac{\\{\\pm 1, \\pm 3\\}}{\\sqrt{10}}',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links: Open **Interactive Lab → 5G/6G Massive MIMO (`massive-mimo`)** and toggle between **QPSK**, **16-QAM**, and **64-QAM** to inspect live unit-energy constellations, Error Vector Magnitude (EVM %), multipath constellation smearing, and measured BER! You can also test **16-QAM** in **Coherent Optical (`optical-fiber`)** (under chromatic dispersion & EDFA OSNR) and **Real-Media Lab (`digital-16qam`)**. Below, `hilbert-iq` demonstrates orthogonal I/Q basis channels.',
  simulation: {
    id: 'sim-ch5-qam',
    title: 'Orthogonal I/Q Channel Synthesis Explorer (Bridge to Massive MIMO 16/64-QAM Lab)',
    description:
      'Inspect orthogonal I and Q channels below, and launch Interactive Lab → 5G Massive MIMO to view live QPSK, 16-QAM, and 64-QAM constellations and BER.',
    presetMode: 'hilbert-iq',
    defaultParams: {
      waveform: 'square',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 15,
      modulationScheme: 'dsb-sc',
      demodulationScheme: 'coherent',
      carrierFreqHz: 640,
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'Wi-Fi 6/7 (up to 1024/4096-QAM), 5G NR (up to 256-QAM) & Cable Modems (DOCSIS)',
      role: 'Delivers multi-gigabit throughput inside scarce MHz channels whenever high link SNR supports tight constellation grids.',
    },
    {
      system: 'Coherent 100G–800G Optical Fiber Transceivers (DP-16QAM / 64QAM)',
      role: 'Packs 400–800 Gbps onto a single laser wavelength with DSP phase/dispersion tracking.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-9a',
      title: '16-QAM Constellation Interpretation, Gray Mapping, Symbol Rate & Spectral Efficiency',
      problemStatement:
        'A 5G small cell uses unit-energy Gray-coded 16-QAM (Es = 1, scale 1/√10) with I-axis Gray bits b0b1 (`00→−3`, `01→−1`, `11→+1`, `10→+3`) and identical Q-axis Gray bits b2b3. Map bitstream `11011000` into (I, Q) coordinates, polar amplitude & phase (r, θ), compute symbol rate Rs if Rb = 160 Mbps, and compute ideal Nyquist spectral efficiency η_s.',
      given: ['M = 16 (k = 4 bits/sym)', 'Es = 1 (d0 = 1/√10)', 'Bitstream: 1101 1000', 'Rb = 160 Mbps'],
      steps: [
        {
          label: '1. Decode symbol 1 (`1101`) and symbol 2 (`1000`) into normalized (I, Q) coordinates',
          mathLatex: '`1101`\\to (b_0 b_1=11, b_2 b_3=01) \\implies \\left(+\\frac{1}{\\sqrt{10}}, -\\frac{1}{\\sqrt{10}}\\right); \\qquad `1000`\\to (10, 00) \\implies \\left(+\\frac{3}{\\sqrt{10}}, -\\frac{3}{\\sqrt{10}}\\right)',
          explanation: 'Notice `1101` lands on the inner corner (low amplitude), whereas `1000` lands on the outer diagonal corner (high amplitude)!',
        },
        {
          label: '2. Convert coordinates into instantaneous carrier amplitude r and phase θ',
          mathLatex: 'r_{1101} = \\sqrt{\\frac{2}{10}} = 0.4472,\\;\\theta = -45^\\circ; \\qquad r_{1000} = \\sqrt{\\frac{18}{10}} = 1.3416\\;(3\\times r_{1101}),\\;\\theta = -45^\\circ',
          explanation: 'Both share phase −45° yet differ 3× in amplitude (9× in instantaneous power)—illustrating simultaneous amplitude + phase modulation and PAPR.',
        },
        {
          label: '3. Compute symbol rate Rs and Nyquist spectral efficiency',
          mathLatex: 'R_s = \\frac{160\\text{ Mbps}}{4} = 40\\text{ MBaud}, \\qquad \\eta_s = \\frac{R_b}{B_{\\text{Nyq}}} = \\frac{160\\text{ Mbps}}{40\\text{ MHz}} = 4.0\\text{ bps/Hz}',
          explanation: 'With α = 0.25 raised-cosine filtering (B = 1.25 Rs = 50 MHz), practical spectral efficiency is 160/50 = 3.2 bps/Hz.',
        },
      ],
      finalAnswer:
        '`1101` = (+0.316, −0.316) [r=0.447, −45°], `1000` = (+0.949, −0.949) [r=1.342, −45°]; Rs = 40 MBaud; Nyquist η_s = 4.0 bps/Hz.',
    },
    {
      id: 'ex-ch5-9b',
      title: '64-QAM Energy Normalization, PAPR & Decision Boundary Margins',
      problemStatement:
        'A 64-QAM modem operates at average power P = 1 W and symbol rate Rs = 25 MBaud (Rb = 150 Mbps). Find average symbol energy Es, grid half-spacing d0, minimum distance d_min, peak corner energy vs. average symbol energy (PAPR in dB), and coherent BER at Eb/N0 = 18 dB (63.1 linear).',
      given: ['M = 64 (k = 6)', 'P = 1 W, Rs = 25 MBaud', 'Eb/N0 = 18 dB = 63.1'],
      steps: [
        {
          label: '1. Find Es, d0, and d_min',
          mathLatex: 'E_s = \\frac{1\\text{ W}}{25\\times 10^6\\text{ s}^{-1}} = 40\\text{ nJ}, \\qquad d_0 = \\sqrt{\\frac{3 E_s}{2(63)}} = \\sqrt{\\frac{40\\text{ nJ}}{42}} = 0.976\\times 10^{-4}\\,\\sqrt{\\text{J}}, \\quad d_{\\min} = 2 d_0 = 1.95\\times 10^{-4}\\,\\sqrt{\\text{J}}',
          explanation: 'Matches the exact 1/√42 scale factor for unit-energy 64-QAM.',
        },
        {
          label: '2. Compute 64-QAM Peak-to-Average Power Ratio (PAPR) at (±7, ±7) corners',
          mathLatex: '\\text{PAPR} = \\frac{(7^2 + 7^2)d_0^2}{42\\,d_0^2} = \\frac{98}{42} = 2.333\\;(+3.68\\text{ dB})',
          explanation: 'Linear transmitters need at least 3.7 dB headroom (even more after pulse shaping) to prevent clipping outer corner symbols.',
        },
        {
          label: '3. Evaluate 64-QAM BER at Eb/N0 = 18 dB',
          mathLatex: 'P_b \\approx \\frac{4}{6}\\left(1 - \\frac{1}{8}\\right) Q\\!\\left(\\sqrt{\\frac{2}{7}(63.1)}\\right) = \\frac{7}{12}Q(4.246) \\approx 6.3\\times 10^{-6}',
          explanation: 'Notice QPSK reaches ~10⁻⁵ back around 9.6 dB Eb/N0, whereas 64-QAM needs ~18 dB to carry 3× more bits/Hz.',
        },
      ],
      finalAnswer: 'Es = 40 nJ, d0 = √(Es/42), PAPR = 3.68 dB, coherent BER ≈ 6.3 × 10⁻⁶ at 18 dB Eb/N0.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-9',
      myth: 'Higher-order QAM (like 64-QAM or 256-QAM) increases data rate without needing more SNR or better amplifier linearity.',
      reality:
        'While 64-QAM packs 3× as many bits/Hz as QPSK, shrinking interior decision boxes increases required Eb/N0 by ~8.5 dB (and Es/N0 by ~13.2 dB!), while multi-ring amplitudes make QAM vulnerable to nonlinear PA compression and AGC drift.',
      engineeringConsequence:
        'Adaptive Modulation & Coding (AMC) reserves 64/256-QAM for high-SNR line-of-sight links and drops back to QPSK/BPSK whenever noise or distortion rises.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-9a',
      prompt:
        'A 20 MHz passband channel uses raised-cosine pulse shaping with roll-off α = 0.25 (so Rs = B / (1 + α)). Calculate maximum symbol rate Rs and bit rate Rb for QPSK, 16-QAM, and 64-QAM.',
      hint: 'First compute Rs = 20 MHz / 1.25 = 16 MBaud, then multiply by log2 M.',
      solutionSummary:
        'Rs = 16 MBaud across all three; QPSK = 32 Mbps (1.6 bps/Hz), 16-QAM = 64 Mbps (3.2 bps/Hz), 64-QAM = 96 Mbps (4.8 bps/Hz).',
      difficulty: 'foundational',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-9a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-9',
      type: 'numerical',
      prompt:
        'A wireless channel offers 10 MBaud symbol rate. Switching modulation from QPSK to 64-QAM increases the uncoded bit rate from 20 Mbps to:',
      options: ['30 Mbps', '40 Mbps', '60 Mbps', '80 Mbps'],
      correctIndex: 2,
      explanation: '64-QAM encodes k = log2(64) = 6 bits/symbol, giving Rb = 6 × 10 MBaud = 60 Mbps.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-9b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-9',
      type: 'conceptual',
      prompt:
        'Why does 16-QAM require a much more linear RF power amplifier than BPSK or QPSK?',
      options: [
        '16-QAM uses 16 different carrier frequencies simultaneously',
        '16-QAM encodes bits across 3 distinct symbol amplitude levels (inner, middle, outer corners), so amplifier compression collapses the outer decision regions',
        '16-QAM does not use a sine carrier',
        '16-QAM operates only at DC',
      ],
      correctIndex: 1,
      explanation: 'Nonlinear PA saturation compresses outer 16-QAM corner points (±3, ±3) inward toward (±1, ±1), generating severe intersymbol/amplitude errors.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'QAM modulates orthogonal I and Q carriers independently, encoding k = log2 M bits simultaneously onto amplitude and phase.',
    'Square M-QAM packs 4, 16, 64, 256+ points efficiently across the 2D plane with rectilinear threshold slicing and Gray coding.',
    'Higher spectral efficiency trades linearly tighter decision margins (~4 dB extra Eb/N0 per +2 bits/sym) and stricter PA linearity + AGC accuracy.',
  ],
  references: [
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    { title: 'Wireless Communications: Principles and Practice (2nd Ed.)', authorOrSource: 'Theodore S. Rappaport' },
  ],
};

export const topic5Comparative: TopicModule = {
  id: 'ch5-topic-10',
  slug: 'comparative-digital-modulation-analysis',
  chapterId: 'dc-ch5',
  order: 10,
  title: 'Comparative Digital Modulation Analysis',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 35,
  introduction:
    'Selecting a digital modulation scheme is never about finding one universal winner—every RF and optical system balances limited spectrum (spectral efficiency η_s), limited battery or PA linearity (power efficiency Eb/N0 and PAPR), noise immunity (BER), and receiver hardware cost. Here we benchmark ASK (OOK), BFSK, BPSK, QPSK, 16-QAM, and 64-QAM side by side under strictly consistent energy and noise normalizations.',
  objectives: [
    {
      id: 'ch5-t10-obj1',
      code: 'LO-5.10a',
      statement:
        'Compare ASK, BFSK, BPSK, QPSK, 16-QAM, and 64-QAM across bits/symbol, symbol rate, bandwidth efficiency, envelope constancy, and receiver complexity.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t10-obj2',
      code: 'LO-5.10b',
      statement:
        'Compare AWGN BER equations cleanly using consistent average Eb/N0 normalization, stating coherent vs. non-coherent detection assumptions explicitly.',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch5-t10-obj3',
      code: 'LO-5.10c',
      statement:
        'Justify modulation selection for real engineering scenarios (deep-space, IoT sensors, 5G/Wi-Fi, optical fiber) and connect Chapter 4 AWGN SNR to Eb/N0.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topics 5.6–5.9: ASK, FSK, PSK/QPSK, QAM', 'Chapter 4: AWGN, N0 & SNR'],
  concepts: [
    {
      id: 'ch5-c10a',
      title: 'Connecting Chapter 4 Channel SNR (C/N) to Digital Eb/N0 and Spectral Efficiency',
      summary:
        'Linking Chapter 4’s carrier-to-noise ratio C/N inside passband B to digital bit energy yields C/N = (Eb/N0) · (Rb/B) = (Eb/N0) · η_s, unifying analog link budgets directly with digital BER.',
      whyItExists:
        'Prevents the classic trap of comparing C/N directly across schemes with different bit rates or bandwidths; Eb/N0 measures energy efficiency per transmitted bit, while η_s = Rb/B measures spectral packing.',
      howItWorks:
        'Write received carrier power C = Eb Rb and thermal noise power N = N0 B (from Chapter 4). Dividing C/N = (Eb Rb)/(N0 B) = (Eb/N0) η_s shows why 64-QAM (η_s = 6 bps/Hz ideal) demands BOTH ~18 dB Eb/N0 AND +7.8 dB extra C/N (total SNR ≈ 25.8 dB!) inside the RF passband.',
      keyTakeaways: [
        'Link-budget bridge: (SNR_pre) = C/N = (Eb / N0) × (Rb / B) = (Eb / N0) × η_s.',
        'Ideal Nyquist passband spectral efficiency η_s,Nyq = Rb / Rs = log2 M bps/Hz (for ASK/PSK/QAM with sinc/RC α=0 pulses); practical RC α reduces η_s by 1/(1+α).',
        'Coherent Gray-coded QPSK achieves double BPSK’s η_s at zero extra Eb/N0 (only +3 dB more total carrier power C if Rb doubles).',
      ],
    },
    {
      id: 'ch5-c10b',
      title: 'Consistent AWGN BER & Six-Scheme Engineering Matrix',
      summary:
        'At fixed average Eb/N0 and two-sided AWGN PSD N0/2, BPSK and Gray QPSK tie for best binary power efficiency (~9.6 dB for 10⁻⁵ BER), coherent OOK/BFSK sit 3 dB higher (~12.6 dB), non-coherent BFSK sits near ~13.3 dB, 16-QAM near ~13.4 dB, and 64-QAM near ~17.8 dB.',
      whyItExists:
        'Mixing Es/N0 with Eb/N0—or comparing coherent with non-coherent formulas without stating assumptions—produces false rankings.',
      howItWorks:
        '• OOK (1 bit/sym, non-constant env., 2Rb null / 1 bps/Hz Nyq): Coherent Q(√(Eb/N0)); Non-coh ~½exp(−Eb/(2N0)); simplest Rx, fading-sensitive. • Orthogonal BFSK (1 bit/sym, constant env., ~3Rb null / ≤0.5–1 bps/Hz): Coherent Q(√(Eb/N0)); Non-coh ½exp(−Eb/(2N0)); zero phase sync, IoT/telemetry. • BPSK (1 bit/sym, constant env. w/ RC note, 2Rb null / 1 bps/Hz Nyq): Coherent Q(√(2Eb/N0)); deep-space & GPS baseline. • QPSK (2 bits/sym, near-constant env., Rb null / 2 bps/Hz Nyq): Coherent Gray Q(√(2Eb/N0)); satellite & LTE/optical workhorse. • 16-QAM (4 bits/sym, PAPR 2.55 dB, 0.5Rb null / 4 bps/Hz Nyq): (3/4)Q(√(0.8 Eb/N0)); 5G/Wi-Fi/cable mid-SNR. • 64-QAM (6 bits/sym, PAPR 3.68 dB, 0.33Rb null / 6 bps/Hz Nyq): (7/12)Q(√((2/7) Eb/N0)); high-SNR broadband.',
      keyTakeaways: [
        'Best power efficiency (lowest required Eb/N0): BPSK and Gray QPSK (~9.6 dB at 10⁻⁵ uncoded BER).',
        'Best spectral efficiency: 64-QAM (6 bps/Hz Nyquist) > 16-QAM (4) > QPSK (2) > BPSK/OOK (1) > BFSK (≤ 1).',
        'Simplest non-coherent hardware: OOK (amplitude threshold) and Sunde BFSK (constant envelope, dual BPF comparator).',
      ],
    },
  ],
  theoryParagraphs: [
    'When comparing digital modulation schemes rigorously, engineers enforce two strict normalization rules: (1) all energy comparisons express SNR per information bit $E_b / N_0 = \\frac{C / R_b}{N_0}$ rather than per symbol $E_s / N_0 = (\\log_2 M) E_b / N_0$, and (2) bandwidth comparisons state the exact spectral convention—either null-to-null rectangular-pulse bandwidth $B_{\\text{null}}$ or Nyquist/raised-cosine passband bandwidth $B_{\\text{RC}} = (1 + \\alpha) R_s$. Under Chapter 4 AWGN ($S_n(f) = N_0/2$), received RF carrier-to-noise ratio connects directly via $C/N = (E_b/N_0)\\,\\eta_s$, demonstrating that moving up to $64\\text{-QAM}$ raises required $C/N$ even faster than $E_b/N_0$ because $6\\times$ more bits pack into each Hertz.',
    'Evaluating all six core schemes at a benchmark uncoded AWGN bit error probability of $P_b = 10^{-5}$ reveals the exact physical trade-off curve. Coherent antipodal **BPSK** and coherent Gray-coded **QPSK** both require $E_b/N_0 = 9.59\\text{ dB}$ ($Q(4.265) = 10^{-5}$)—making QPSK strictly superior to BPSK in spectral efficiency ($2\\text{ vs. } 1\\text{ bps/Hz}$) at zero energy penalty, provided a dual-branch coherent demodulator is acceptable. Coherent **OOK** and coherent orthogonal **BFSK** lose $3.01\\text{ dB}$ ($12.60\\text{ dB}$ required) because their constellations sit orthogonal/unipolar rather than antipodal; switching to phase-free **non-coherent BFSK** costs just $0.75\\text{ dB}$ more ($13.35\\text{ dB}$) while granting constant-envelope immunity to nonlinear PAs.',
    'Meanwhile, Gray-coded **16-QAM** ($13.39\\text{ dB}$ required $E_b/N_0$) achieves nearly identical bit-energy efficiency to non-coherent BFSK while delivering $4\\times$ to $6\\times$ higher spectral efficiency ($4\\text{ bps/Hz}$ Nyquist)! **64-QAM** pushes Nyquist density to $6\\text{ bps/Hz}$, requiring $17.78\\text{ dB}$ $E_b/N_0$ (which corresponds to $C/N \\approx 25.6\\text{ dB}$ in passband) plus tight linear PA back-off ($\\text{PAPR} = 3.68\\text{ dB}$) and low oscillator phase noise. Thus real-world systems pair constant-envelope **BPSK/QPSK/BFSK** with power-starved satellite, deep-space, and battery IoT links, and deploy **16-QAM / 64-QAM** on high-SNR terrestrial wireless, fiber, and broadband links.',
  ],
  equations: [
    {
      id: 'eq-mod-spectral-eff',
      name: 'Passband Spectral Efficiency & Link-Budget SNR Bridge (C/N ↔ Eb/N0)',
      latex: '\\eta_s = \\frac{R_b}{B} = \\frac{\\log_2 M}{1 + \\alpha}\\;\\left[\\frac{\\text{bps}}{\\text{Hz}}\\right], \\qquad \\frac{C}{N} = \\left(\\frac{E_b}{N_0}\\right)\\left(\\frac{R_b}{B}\\right) = \\left(\\frac{E_b}{N_0}\\right)\\eta_s',
      variables: [
        { symbol: '\\eta_s', meaning: 'Bandwidth (spectral) efficiency', unit: 'bps/Hz' },
        { symbol: '\\alpha', meaning: 'Raised-cosine excess bandwidth roll-off factor (0 ≤ α ≤ 1)' },
        { symbol: 'C/N', meaning: 'Passband Carrier-to-Noise ratio from Chapter 4 link budget' },
      ],
      assumptions: ['Single-carrier ASK/PSK/QAM with Nyquist/RC shaping (BFSK uses larger B ≈ Δf + 2Rb)'],
      physicalInterpretation:
        'Converts Chapter 4 analog link-budget C/N directly into Eb/N0 once bit rate Rb and occupied bandwidth B are specified.',
    },
    {
      id: 'eq-ber-unified-suite',
      name: 'Consistent AWGN Uncoded BER Suite (Two-Sided PSD N0/2, Average Eb)',
      latex: 'P_{b,\\text{BPSK/QPSK}} = Q\\!\\left(\\sqrt{\\frac{2E_b}{N_0}}\\right), \\quad P_{b,\\text{coh OOK/BFSK}} = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right), \\quad P_{b,\\text{nc-BFSK}} = \\frac{1}{2}e^{-\\frac{E_b}{2N_0}}, \\quad P_{b,\\text{16QAM}} \\approx \\frac{3}{4}Q\\!\\left(\\sqrt{\\frac{4E_b}{5N_0}}\\right)',
      variables: [
        { symbol: 'E_b/N_0', meaning: 'Average energy per bit divided by one-sided AWGN PSD' },
      ],
      assumptions: [
        'Coherent ML detection (except nc-BFSK dual-envelope detector)',
        'Orthogonal tones for BFSK; Gray coding for QPSK and 16-QAM; uncoded symbols',
      ],
      physicalInterpretation:
        'BPSK/QPSK lead in energy efficiency; non-coherent BFSK avoids phase sync; 16-QAM/64-QAM trade higher Eb/N0 for massive bps/Hz gains.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving the Link-Budget Conversion Between C/N (dB) and Eb/N0 (dB)',
      explanation:
        'Substitute received carrier power C = Eb · Rb and receiver AWGN power N = N0 · B into C/N and express in decibels.',
      latex: '\\frac{C}{N} = \\frac{E_b R_b}{N_0 B} \\implies \\left(\\frac{E_b}{N_0}\\right)_{\\text{dB}} = \\left(\\frac{C}{N}\\right)_{\\text{dB}} + 10\\log_{10}(B) - 10\\log_{10}(R_b)',
    },
    {
      stepNumber: 2,
      title: 'Checking Fair Comparison Penalty: 16-QAM vs. Non-Coherent BFSK vs. QPSK',
      explanation:
        'Compare inner Q-function energy coefficients inside Q(√(c · Eb/N0)): QPSK has c = 2.0, coherent BFSK/OOK have c = 1.0 (−3.01 dB), 16-QAM has c = 0.80 (−3.98 dB), and 64-QAM has c = 2/7 = 0.2857 (−8.45 dB).',
      latex: '\\Delta_{\\text{16QAM vs QPSK}} = 10\\log_{10}\\!\\left(\\frac{2.0}{0.80}\\right) = +3.98\\text{ dB}, \\qquad \\Delta_{\\text{64QAM vs QPSK}} = 10\\log_{10}\\!\\left(\\frac{2.0}{2/7}\\right) = +8.45\\text{ dB}',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Open the **Real-Media Lab → Experiment D (`exp-d-digital-reliability`: PCM + BPSK vs. QPSK vs. 16-QAM)** to upload real audio and measure bit rate, occupied symbol bandwidth, BER, and decoded SINAD side by side at identical channel SNR! Also compare **QPSK vs. 16-QAM vs. 64-QAM** in **5G Massive MIMO (`massive-mimo`)** and **BPSK vs. QPSK** in **Satellite Telemetry (`satellite-telemetry`)**. The panel below runs multi-scheme channel comparisons (`scheme-snr-compare`). Note: MogedLab does not yet provide a single unified interactive AWGN BER waterfall chart overlaying all six passband digital schemes (ASK, BFSK, BPSK, QPSK, 16-QAM, 64-QAM) together.',
  simulation: {
    id: 'sim-ch5-compare',
    title: 'Multi-Scheme Channel Noise Comparison (Bridge to Real-Media Digital Exp D & 5G MIMO)',
    description:
      'Sweep channel SNR below, and launch Real-Media Lab Experiment D (`exp-d-digital-reliability`) to benchmark BPSK, QPSK, and 16-QAM on real audio.',
    presetMode: 'scheme-snr-compare',
    defaultParams: {
      waveform: 'square',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 15,
      modulationScheme: 'pm',
      demodulationScheme: 'phase-pm',
      modulationIndex: 1.57,
      carrierFreqHz: 640,
      awgnEnabled: true,
      snrDb: 12,
    },
  },
  practicalApplications: [
    {
      system: 'Adaptive Modulation & Coding (AMC) in 5G NR & Wi-Fi 6/7',
      role: 'Base stations probe real-time C/N and step smoothly between QPSK (cell edge), 16-QAM, 64-QAM, and 256-QAM (near tower).',
    },
    {
      system: 'Link Engineering Across Satellite, IoT & Terrestrial Backhaul',
      role: 'Maps Chapter 4 link-budget C/N directly into required Eb/N0 margin for target BER = 10⁻⁵–10⁻⁶.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-10a',
      title: 'Consistent Uncoded BER Benchmark Across OOK, BFSK, BPSK, QPSK, 16-QAM & 64-QAM at Eb/N0 = 12 dB',
      problemStatement:
        'An AWGN link operates at fixed Eb/N0 = 12 dB (15.85 linear). Compute uncoded Bit Error Rate across all six schemes under explicit assumptions (coherent Gray-coded ML for BPSK/QPSK/16-QAM/64-QAM, coherent OOK, and non-coherent orthogonal BFSK), and state why only BPSK/QPSK clear BER < 10⁻⁷.',
      given: ['Eb/N0 = 12 dB = 15.85 linear', 'Consistent average energy per bit Eb and two-sided AWGN N0/2'],
      steps: [
        {
          label: '1. Evaluate coherent BPSK & Gray QPSK (c = 2.0)',
          mathLatex: 'P_{b,\\text{BPSK/QPSK}} = Q(\\sqrt{2\\cdot 15.85}) = Q(5.63) \\approx 9.0\\times 10^{-9}',
          explanation: 'Maximum 180° antipodal separation yields ~10⁻⁸ error rate at 12 dB.',
        },
        {
          label: '2. Evaluate coherent OOK / coherent BFSK (c = 1.0) vs. non-coherent BFSK',
          mathLatex: 'P_{b,\\text{coh OOK/BFSK}} = Q(\\sqrt{15.85}) = Q(3.98) = 3.4\\times 10^{-5}; \\qquad P_{b,\\text{nc-BFSK}} = 0.5 e^{-15.85/2} = 1.8\\times 10^{-4}',
          explanation: '3 dB distance penalty shifts BER upward by >3 orders of magnitude at 12 dB.',
        },
        {
          label: '3. Evaluate Gray 16-QAM and Gray 64-QAM',
          mathLatex: 'P_{b,\\text{16QAM}} \\approx 0.75 Q(\\sqrt{0.8\\cdot 15.85}) = 0.75 Q(3.56) = 1.4\\times 10^{-4}; \\qquad P_{b,\\text{64QAM}} \\approx \\frac{7}{12}Q(\\sqrt{4.53}) = 9.7\\times 10^{-3}',
          explanation: 'At 12 dB Eb/N0, 64-QAM drops nearly 1 in 100 bits uncoded—requiring either ~18 dB Eb/N0 or strong forward error correction!',
        },
      ],
      finalAnswer:
        '12 dB BER ranking: BPSK/QPSK (9×10⁻⁹) ≪ coh-OOK/BFSK (3.4×10⁻⁵) < 16-QAM (1.4×10⁻⁴) < nc-BFSK (1.8×10⁻⁴) ≪ 64-QAM (9.7×10⁻³).',
    },
    {
      id: 'ex-ch5-10b',
      title: 'Selecting Optimal Modulation from a Chapter 4 Link Budget (C/N0, Bandwidth & BER)',
      problemStatement:
        'A satellite downlink delivers C/N0 = 86 dB-Hz inside an allocated B = 10 MHz channel using raised-cosine pulses (α = 0.25), targeting Rb = 32 Mbps at uncoded BER ≤ 10⁻⁵. Compare QPSK, 16-QAM, and 64-QAM in bandwidth feasibility and required vs. available Eb/N0.',
      given: ['C/N0 = 86 dB-Hz', 'B = 10 MHz (Rs,max = 8 MBaud)', 'Target Rb = 32 Mbps', 'BER ≤ 10⁻⁵'],
      steps: [
        {
          label: '1. Compute minimum required bits/symbol k and spectral efficiency',
          mathLatex: '\\eta_s = \\frac{32\\text{ Mbps}}{10\\text{ MHz}} = 3.2\\text{ bps/Hz}, \\qquad k \\ge \\frac{32\\text{ Mbps}}{8\\text{ MBaud}} = 4\\text{ bits/sym}',
          explanation: 'QPSK (k = 2, max 16 Mbps) CANNOT fit 32 Mbps into 10 MHz; 16-QAM (32 Mbps) and 64-QAM (up to 48 Mbps) fit.',
        },
        {
          label: '2. Convert Chapter 4 C/N0 = 86 dB-Hz into available Eb/N0 at Rb = 32 Mbps',
          mathLatex: '\\left(\\frac{E_b}{N_0}\\right)_{\\text{avail}} = \\frac{C}{N_0} - 10\\log_{10}(R_b) = 86 - 10\\log_{10}(3.2\\times 10^7) = 86 - 75.05 = 10.95\\text{ dB}',
          explanation: 'Available Eb/N0 is 10.95 dB—below uncoded 16-QAM’s 13.4 dB requirement for 10⁻⁵ BER (meaning engineers must either cut Rb, widen B, add +2.5 dB dish gain, or apply FEC coding!).',
        },
      ],
      finalAnswer:
        'QPSK fails bandwidth (needs 20 MHz); 16-QAM fits 10 MHz at 3.2 bps/Hz but needs 13.4 dB vs. 10.95 dB available Eb/N0 (2.5 dB short uncoded, solvable via FEC or +2.5 dB EIRP/dish gain).',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-10',
      myth: 'Comparing QPSK at Es/N0 = 12 dB directly against BPSK at Eb/N0 = 12 dB proves BPSK has better noise immunity than QPSK.',
      reality:
        'Because QPSK packs 2 bits per symbol, Es/N0 = 2 Eb/N0 (+3.01 dB)! Comparing Es/N0 directly compares 2 bits of energy against 1 bit of energy. At equal Eb/N0, Gray-coded QPSK and BPSK have the exact same BER.',
      engineeringConsequence:
        'Always normalize every constellation comparison to Eb/N0 (or verify both Eb/N0 and Es/N0 conventions explicitly).',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-10a',
      prompt:
        'A 16-QAM system transmits Rb = 100 Mbps over an α = 0.25 raised-cosine passband channel with received Eb/N0 = 14 dB. Find symbol rate Rs, occupied passband bandwidth B, spectral efficiency η_s, and passband SNR C/N in dB.',
      hint: 'Rs = Rb / 4; B = 1.25 Rs; C/N (dB) = Eb/N0 (dB) + 10 log10(η_s).',
      solutionSummary:
        'Rs = 25 MBaud; B = 31.25 MHz; η_s = 3.2 bps/Hz (+5.05 dB); C/N = 14 + 5.05 = 19.05 dB.',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-10a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-10',
      type: 'conceptual',
      prompt:
        'Which pair of digital modulation schemes delivers the highest power efficiency (lowest required Eb/N0) for a given uncoded AWGN BER?',
      options: [
        'OOK and Non-Coherent BFSK',
        'Coherent BPSK and Gray-Coded Coherent QPSK',
        '16-QAM and 64-QAM',
        '16-PSK and OOK',
      ],
      correctIndex: 1,
      explanation: 'BPSK and orthogonal Gray QPSK both achieve Pb = Q(√(2Eb/N0)), beating coherent OOK/BFSK by 3 dB and 16-QAM by ~4 dB in Eb/N0.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-10b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-10',
      type: 'numerical',
      prompt:
        'A digital link delivers C/N = 18.0 dB inside a 10 MHz channel while achieving net spectral efficiency η_s = 4.0 bps/Hz (40 Mbps). What is the received Eb/N0 in dB?',
      options: ['12.0 dB', '14.0 dB', '18.0 dB', '24.0 dB'],
      correctIndex: 0,
      explanation: 'Eb/N0 (dB) = C/N (dB) − 10 log10(η_s) = 18.0 − 10 log10(4) = 18.0 − 6.02 ≈ 12.0 dB.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'Digital modulation trades spectral efficiency η_s = Rb/B against power efficiency Eb/N0, envelope constancy (PA linearity), and receiver phase sync.',
    'BPSK and Gray QPSK maximize energy efficiency (Q(√(2Eb/N0))); BFSK offers phase-free constant-envelope simplicity; 16/64-QAM maximize bps/Hz at higher SNR.',
    'Chapter 4 C/N bridges directly to digital BER via C/N = (Eb/N0)·η_s under consistent energy and noise normalizations.',
  ],
  references: [
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
  ],
};
