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
  prerequisites: [
    'Topic 2.1–2.2: Conventional AM & Envelope vs. Coherent Detection (eq-am-time)',
    'Topic 4.1–4.2: Gaussian Q-Function (eq-gaussian-pdf) & Two-Sided AWGN N0/2 (eq-awgn-power)',
    'Topic 5.5: Unipolar NRZ Spectrum (eq-linecode-ami-unipolar)',
  ],
  concepts: [
    {
      id: 'ch5-c6a',
      title: 'Binary ASK, On–Off Keying (OOK) & 1D Orthonormal Signal Space',
      summary:
        'BASK multiplies a discrete baseband pulse train by cos(2πfc t), shifting carrier amplitude between A0 and A1; setting A0 = 0 yields On–Off Keying (OOK) on a single 1D basis vector φ1(t) = √(2/Tb) cos(2πfc t).',
      whyItExists:
        'OOK is the simplest passband modulation to generate and detect—requiring only an RF switch and a diode envelope detector (Topic 2.1) for ultra-low-cost tags and optical transmitters.',
      howItWorks:
        'Constellation points sit at s0 = 0 and s1 = √(2Eb) along φ1(t), because equiprobable bits give average energy Eb = ½(0 + E1) = ¼ A² Tb. Upconverting Topic 5.5 unipolar NRZ to ±fc produces carrier spikes at ±fc plus a 2Rb Hz null-to-null main lobe, analogous to Topic 2.1 AM bandwidth 2W.',
      keyTakeaways: [
        'BASK waveform: s(t) = A_m cos(2πfc t) on [0, Tb); OOK sets A0 = 0, A1 = A.',
        '1D constellation spacing d_min = √(2Eb) is 3.01 dB smaller than antipodal BPSK (Topic 5.8).',
        'Null-to-null passband bandwidth for rectangular bit pulses equals 2Rb Hz centered at fc.',
      ],
    },
    {
      id: 'ch5-c6b',
      title: 'Coherent vs. Non-Coherent ASK Detection & Fading Sensitivity',
      summary:
        'Coherent ASK correlates against φ1(t) with midpoint threshold √(Eb/2) (Pb = Q(√(Eb/N0))), whereas non-coherent ASK uses a bandpass filter + diode envelope detector (Topic 2.1) without carrier phase lock.',
      whyItExists:
        'Eliminating carrier-phase recovery makes RFID readers, remote key fobs, and optical IM/DD receivers cheap, trading ~1 dB high-SNR sensitivity for zero PLL hardware.',
      howItWorks:
        'Under AWGN (Topic 4.2 · two-sided N0/2), the coherent decision statistic is Gaussian with mean 0 or √(2Eb) and variance N0/2. Non-coherent envelope detection observes a Rayleigh noise magnitude for bit 0 and a Rician magnitude for bit 1, approaching ½ exp(−Eb/(2N0)) at high SNR while requiring adaptive threshold tracking under amplitude fading.',
      keyTakeaways: [
        'Coherent OOK BER: Pb = Q(√(Eb/N0)) — 3.01 dB behind antipodal BPSK (Topic 5.8 · eq-bpsk-qpsk).',
        'Non-coherent OOK BER asymptote: ≈ ½ exp(−Eb/(2N0)), ~1 dB worse than coherent OOK near 10⁻⁵.',
        'Non-constant envelope requires linear amplification and makes fixed-threshold envelope slicing fragile under fading.',
      ],
    },
  ],
  theoryParagraphs: [
    'Think of Binary Amplitude Shift Keying (BASK) as Conventional AM from Topic 2.1 driven by discrete binary pulses $b_k \\in \\{0, 1\\}$ rather than smooth analog speech. In general BASK, bit $0$ transmits $s_0(t) = A_0\\cos(2\\pi f_c t)$ and bit $1$ transmits $s_1(t) = A_1\\cos(2\\pi f_c t)$ over $0 \\le t < T_b$ ($T_b = 1/R_b$, $f_c \\gg R_b$). Setting $A_0 = 0$ produces On–Off Keying (OOK), $s_{\\text{OOK}}(t) = A\\,d(t)\\cos(2\\pi f_c t)$, where $d(t)$ is the Unipolar NRZ waveform from Topic 5.5 (`eq-linecode-ami-unipolar`). Translating $d(t)$ to $\\pm f_c$ creates discrete carrier lines at $\\pm f_c$ plus a $\\text{sinc}^2((f - f_c)T_b)$ lobe of null-to-null width $2 R_b\\text{ Hz}$.',
    'In geometric signal space using unit-energy basis $\\phi_1(t) = \\sqrt{2/T_b}\\cos(2\\pi f_c t)$, OOK places $s_0 = 0$ and $s_1 = \\sqrt{E_1} = A\\sqrt{T_b/2}$. Because equiprobable bits spend half their time silent, average bit energy is $E_b = E_1 / 2$, so $s_1 = \\sqrt{2 E_b}$ and $d_{\\min} = \\sqrt{2 E_b}$. Coherent correlation (Topic 2.2) against midpoint threshold $\\gamma_{\\text{th}} = \\sqrt{E_b/2}$ in AWGN (variance $N_0/2$, Topic 4.1 `eq-gaussian-pdf`) gives exact BER $P_b = Q\\!\\left(\\frac{d_{\\min}}{2\\sqrt{N_0/2}}\\right) = Q\\!\\left(\\sqrt{\\frac{E_b}{N_0}}\\right)$.',
    'Alternatively, a non-coherent receiver simply runs a BPF + diode envelope detector (Topic 2.1) and slices at $t = T_b$. While low-cost, OOK carries two drawbacks in RF links: sharp $0\\leftrightarrow A$ envelope jumps force linear power amplifiers unless pulse-shaped, and channel attenuation shifts the optimal envelope threshold continuously—confining OOK largely to short-range ISM fobs ($315/433\\text{ MHz}$), passive RFID backscatter, and Intensity-Modulated Direct-Detection (IM/DD) optical fiber links.',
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
  prerequisites: [
    'Topic 3.1–3.2: Instantaneous Frequency, Constant Envelope & Carson Bandwidth (eq-carson)',
    'Topic 2.1: Non-Coherent Envelope Detection (ch2-topic-1)',
    'Topic 5.6: Binary ASK Signal Space & AWGN BER (ch5-topic-6)',
  ],
  concepts: [
    {
      id: 'ch5-c7a',
      title: 'Binary FSK Mark/Space Waveforms & Orthogonal Tone Separation',
      summary:
        'BFSK assigns equal-amplitude sinusoids at mark frequency f1 and space frequency f2 = f1 − Δf; choosing tone spacing Δf = k/(2Tb) (coherent) or Δf = k/Tb (non-coherent) makes the two pulses orthogonal in 2D signal space.',
      whyItExists:
        'Orthogonal tones produce zero cross-correlation in a dual correlator/filter bank so bit `1` induces zero response in the bit `0` branch (and vice versa).',
      howItWorks:
        'Integrating cos(2π f1 t + φ1) cos(2π f2 t + φ2) over [0, Tb] shows that when receiver phases match (coherent, φ1 = φ2), the difference term sin(2πΔf Tb) vanishes at Δf = k/(2Tb), yielding minimum spacing Δf = 1/(2Tb) = 0.5 Rb (Minimum Shift Keying, MSK, when phase-continuous). Without phase sync (non-coherent), BOTH sine and cosine projections must vanish, doubling minimum spacing to Δf = 1/Tb = Rb (Sunde’s BFSK).',
      keyTakeaways: [
        'Minimum coherent orthogonal BFSK separation: Δf_min,coh = 1/(2Tb) = 0.5 Rb (h = Δf Tb = 0.5).',
        'Minimum non-coherent orthogonal BFSK separation: Δf_min,noncoh = 1/Tb = Rb (Sunde’s BFSK, h = 1.0).',
        '2D orthogonal constellation: s1 = √Eb φ1(t), s0 = √Eb φ2(t), separated by d = √(2Eb).',
      ],
    },
    {
      id: 'ch5-c7b',
      title: 'Coherent vs. Non-Coherent FSK Receivers, Bandwidth & Noise Performance',
      summary:
        'Coherent BFSK uses two phase-locked correlators (Pb = Q(√(Eb/N0))), whereas non-coherent BFSK compares two symmetric BPF + envelope detector branches (Topic 2.1) with zero threshold drift (Pb = ½ exp(−Eb/(2N0))).',
      whyItExists:
        'Dual-envelope comparison eliminates both carrier PLLs (Topics 2.2, 3.4) and OOK’s fading-sensitive amplitude threshold—making FSK a workhorse for battery-powered IoT sensors and pagers.',
      howItWorks:
        'Null-to-null passband width spans from (f2 − Rb) to (f1 + Rb), giving B_BFSK ≈ Δf + 2Rb—matching the structure of Topic 3.2 Carson bandwidth 2(Δf_peak + W) with Δf_peak = Δf/2. Because orthogonal BFSK symbols sit at 90° rather than 180°, coherent BFSK shares OOK’s BER formula while gaining constant-envelope Class-C PA efficiency.',
      keyTakeaways: [
        'Coherent orthogonal BFSK BER: Pb = Q(√(Eb/N0)) — identical average-Eb BER to coherent OOK, but constant envelope.',
        'Non-coherent orthogonal BFSK BER: Pb = ½ exp(−Eb / (2 N0)) — zero phase sync and 0-differential threshold comparison.',
        'Occupied bandwidth B_BFSK ≈ Δf + 2Rb is wider than ASK/BPSK; M-FSK trades wider bandwidth (M·Δf) for lower required Eb/N0.',
      ],
    },
  ],
  theoryParagraphs: [
    'In Binary Frequency Shift Keying (BFSK), digital bits toggle carrier frequency between mark $f_1 = f_c + \\Delta f/2$ (bit $1$) and space $f_2 = f_c - \\Delta f/2$ (bit $0$) at constant amplitude $A$: $s_1(t) = A\\cos(2\\pi f_1 t)$ and $s_0(t) = A\\cos(2\\pi f_2 t)$ for $0 \\le t < T_b$, so both symbols carry identical bit energy $E_b = A^2 T_b / 2$. Retaining the constant envelope of analog FM (Topic 3.1) lets BFSK drive saturated Class-C amplifiers without distortion and eliminates OOK’s amplitude-threshold vulnerability.',
    'Evaluating normalized correlation $\\rho = \\frac{1}{E_b}\\int_0^{T_b} s_1(t)s_0(t)\\,dt$ (assuming $f_1 + f_2 \\gg 1/T_b$) yields $\\rho_{\\text{coh}} = \\text{sinc}(2\\,\\Delta f\\,T_b) = 0 \\iff \\Delta f = \\frac{k}{2 T_b}$, giving minimum coherent spacing $\\Delta f = \\frac{1}{2 T_b} = 0.5 R_b$. When receiver carrier phase is unknown (non-coherent), orthogonality must hold across arbitrary phase offset $\\theta$, forcing $\\Delta f = \\frac{k}{T_b}$—doubling minimum spacing to $\\Delta f = R_b$ (Sunde’s BFSK).',
    'Graphically, orthogonal BFSK sits on two perpendicular axes $\\phi_1(t)$ (at $f_1$) and $\\phi_2(t)$ (at $f_2$) at Euclidean spacing $d = \\sqrt{2 E_b}$. Coherent detection matches Topic 5.6’s $P_b = Q(\\sqrt{E_b/N_0})$ (note: choosing $\\Delta f = 0.715/T_b$ attains slightly negative correlation $\\rho \\approx -0.217$, saving $0.85\\text{ dB}$). Non-coherent detection compares two symmetric BPF + envelope outputs (`Topic 2.1`), achieving $P_b = \\frac{1}{2}\\exp(-E_b/(2N_0))$ without a PLL, while two shifted sinc lobes span null bandwidth $B_{\\text{BFSK}} \\approx \\Delta f + 2 R_b$ (echoing Topic 3.2 · `eq-carson`).',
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
  prerequisites: [
    'Topic 1.6: Analytic I/Q Orthonormal Basis (eq-iq-envelope)',
    'Topic 2.2: DSB-SC Coherent Sync & Costas Loop (eq-costas-error)',
    'Topic 3.1: Carrier Phase Modulation (eq-pm-waveform)',
  ],
  concepts: [
    {
      id: 'ch5-c8a',
      title: 'Common 2D PSK Framework & Antipodal BPSK (M = 2)',
      summary:
        'Using the Topic 1.6 orthogonal I/Q basis {φ1(t), φ2(t)}, general M-PSK places M constant-energy symbols s_m = √Es (cos θ_m, sin θ_m) around a circle at symbol rate Rs = Rb/log2 M; specializing M = 2 gives antipodal BPSK along φ1(t) alone with d_min = 2√Eb.',
      whyItExists:
        'Defining the 2D basis and k = log2 M symbol-rate law once lets BPSK, QPSK, and M-PSK share one unified geometry; antipodal BPSK sets the gold-standard binary AWGN BER baseline.',
      howItWorks:
        'Writing s_BPSK(t) = b_k A cos(2πfc t) with Polar NRZ b_k ∈ {±1} reveals BPSK is suppressed-carrier DSB-SC modulation (Topic 2.2). Receivers recover carrier phase via a Costas or squaring loop (eq-costas-error), resolving 180° polarity ambiguity via framing preambles or Differential BPSK (DBPSK).',
      keyTakeaways: [
        'Unified M-PSK basis: φ1(t) = √(2/Ts) cos(2πfc t), φ2(t) = −√(2/Ts) sin(2πfc t), Es = k Eb, Rs = Rb / k.',
        'BPSK (M = 2): 1D antipodal points (±√Eb, 0), d_min = 2√Eb, null bandwidth 2Rb, exact AWGN BER Pb = Q(√(2Eb/N0)).',
        '3.01 dB more power-efficient than coherent OOK and orthogonal BFSK (Topics 5.6–5.7).',
      ],
    },
    {
      id: 'ch5-c8b',
      title: 'QPSK (M = 4): Doubling Spectral Efficiency Without BER Penalty',
      summary:
        'QPSK splits incoming bits via Serial-to-Parallel demultiplexing into I and Q streams at Rs = Rb/2 (Ts = 2Tb), mapping dibits onto (±√Eb, ±√Eb) along the common {φ1, φ2} basis so Gray-coded BER equals BPSK identically in half the bandwidth.',
      whyItExists:
        'Doubles bits per Hertz (null bandwidth drops from 2Rb to Rb) at zero Eb/N0 energy cost because I and Q channels never interfere in coherent detection.',
      howItWorks:
        'Holding each dibit over Ts = 2Tb makes symbol energy Es = 2Eb while keeping average power P = Es Rs = Eb Rb unchanged. With Gray bit assignment (`11`, `01`, `00`, `10` around quadrants), I and Q slicers decide independently just like two orthogonal BPSK links. Offset-QPSK (OQPSK) staggers Q by Tb to prevent 180° zero-crossings and reduce PA envelope regrowth.',
      keyTakeaways: [
        'QPSK packs k = 2 bits/sym at Rs = Rb/2 (passband null bandwidth 2Rs = Rb Hz — 2× BPSK efficiency).',
        'Constant radius √Es = √(2Eb); Gray-coded AWGN BER = Q(√(2Eb/N0)) = BPSK BER.',
        'Staggering Q by Tb (OQPSK) limits maximum phase transitions to ±90°.',
      ],
    },
    {
      id: 'ch5-c8c',
      title: 'Higher-Order M-PSK (8-PSK, 16-PSK): Circular Crowding Limit',
      summary:
        'Increasing M to 8 or 16 around the same circle raises spectral efficiency to k = 3 or 4 bits/symbol (B_null = 2Rb/k) while compressing chord spacing d_min = 2√Es sin(π/M).',
      whyItExists:
        'Squeezes extra throughput through nonlinear constant-envelope PAs (e.g., satellite 8-PSK) before excessive SNR penalties force a switch to 2D QAM grids (Topic 5.9).',
      howItWorks:
        'Evaluating d_min² = 4 k Eb sin²(π/M) shows 8-PSK sacrifices +3.57 dB Eb/N0 relative to QPSK, and 16-PSK loses +8.17 dB—making perimeter-only circular constellations inefficient beyond M = 8.',
      keyTakeaways: [
        'M-PSK bandwidth drops as 2Rb / log2(M), keeping constant carrier envelope.',
        'Minimum Euclidean distance on circle √Es: d_min = 2√Es sin(π/M).',
        'Past M = 8, M-QAM (Topic 5.9) fills the interior 2D plane far more power-efficiently.',
      ],
    },
  ],
  theoryParagraphs: [
    'Building on Topic 1.6 (`eq-iq-envelope`) and Topic 3.1 (`eq-pm-waveform`), $M$-ary Phase Shift Keying encodes $k = \\log_2 M$ bits onto discrete phase states $\\theta_m = \\frac{2\\pi m}{M} + \\theta_0$ over symbol duration $T_s = k T_b$ ($R_s = R_b / k$): $s_m(t) = \\sqrt{\\frac{2E_s}{T_s}}\\cos(2\\pi f_c t + \\theta_m)$. Expanding $\\cos(2\\pi f_c t + \\theta_m)$ onto the common 2D orthonormal basis $\\{\\phi_1(t), \\phi_2(t)\\}$ projects every $M$-PSK symbol onto a circle of radius $\\sqrt{E_s} = \\sqrt{k E_b}$ at coordinates $(\\sqrt{E_s}\\cos\\theta_m, \\sqrt{E_s}\\sin\\theta_m)$ with null-to-null bandwidth $2 R_s = 2 R_b / k$.',
    'Specializing to $M = 2$ (BPSK, $\\theta_m \\in \\{0, \\pi\\}$, $E_s = E_b$) collapses the constellation onto $\\pm\\sqrt{E_b}\\phi_1(t)$ ($d_{\\min} = 2\\sqrt{E_b}$), maximizing binary noise immunity at $P_b = Q(\\sqrt{2E_b/N_0})$ using Costas-loop carrier recovery (Topic 2.2 · `eq-costas-error`). Specializing to $M = 4$ (QPSK, $\\theta_m \\in \\{\\pm 45^\\circ, \\pm 135^\\circ\\}$) demultiplexes even/odd bits onto $\\phi_1$ and $\\phi_2$: because orthogonal I and Q projections decouple cleanly and Gray coding isolates single-bit boundary flips, QPSK achieves identical $P_b = Q(\\sqrt{2E_b/N_0})$ inside half the bandwidth ($R_b\\text{ Hz}$).',
    'Extending further to $M \\ge 8$ packs more bits per symbol around the same constant-energy ring, shrinking adjacent chord spacing to $d_{\\min} = 2\\sqrt{k E_b}\\sin(\\pi/M)$. Coherent Gray-coded $M$-PSK satisfies the high-SNR BER bound $P_b \\approx \\frac{2}{k}Q\\!\\left(\\sqrt{\\frac{2k E_b}{N_0}}\\sin\\frac{\\pi}{M}\\right)$. Above $M = 8$, $\\sin(\\pi/M)$ shrinks rapidly ($\\sim 6\\text{ dB}$ SNR penalty per added circular bit), motivating the 2D amplitude-plus-phase constellations of Topic 5.9.',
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
  prerequisites: [
    'Topic 1.6: Analytic I/Q Quadrature Carriers (eq-iq-envelope)',
    'Topic 2.2: Suppressed-Carrier Coherent Mixing (ch2-topic-2)',
    'Topic 5.8: 2D Orthonormal Signal Space, Symbol Rate & QPSK Baseline (eq-symbol-bit-rate, eq-bpsk-qpsk)',
  ],
  concepts: [
    {
      id: 'ch5-c9a',
      title: 'Multi-Level I/Q Rectangular Grids: Amplitude + Phase Beyond M-PSK',
      summary:
        'Rectangular M-QAM extends Topic 5.8’s 2D I/Q basis {φ1, φ2} from ±1 binary levels to two independent √M-level Polar PAM streams—making 4-QAM equivalent to QPSK while packing 16, 64, 256+ symbols across multiple amplitude rings and phases.',
      whyItExists:
        'Using the interior of the 2D I/Q plane instead of a single ring improves 16-QAM power efficiency by +4.19 dB over 16-PSK at equal symbol rate!',
      howItWorks:
        'For square M-QAM (M = 4, 16, 64, 256), k = log2 M bits split evenly into k/2 bits selecting an odd I coordinate and k/2 bits selecting an odd Q coordinate from {±1, ±3, …, ±(√M − 1)}d0. Every point carries unique radius r_m = √(a_I² + a_Q²) and phase θ_m = atan2(a_Q, a_I), yet ML detection stays simple: separate Gray coding along I and Q reduces 2D demodulation to independent rectilinear threshold slicers.',
      keyTakeaways: [
        '4-QAM (2 bits/sym) matches QPSK; 16-QAM (4 bits/sym) forms a 4×4 grid (3 amplitude rings, 12 phases); 64-QAM (6 bits/sym) forms an 8×8 grid; Wi-Fi 6/7 reaches 1024/4096-QAM.',
        'Rectilinear Gray coding on I and Q separately ensures any nearest-neighbor slip flips just 1 bit.',
      ],
    },
    {
      id: 'ch5-c9b',
      title: 'Average Energy Es, d_min, PAPR & Linear Hardware Constraints',
      summary:
        'With half-spacing d0 (d_min = 2d0), square M-QAM requires average energy Es = 2(M − 1) d0² / 3; quadrupling M adds +2 bits/symbol (~2× spectral efficiency) while shrinking d_min², raising PAPR, and demanding linear PAs and exact AGC.',
      whyItExists:
        'Explains why wireless standards use Adaptive Modulation & Coding: 64/256-QAM near the base station, falling back to 16-QAM or QPSK (Topic 5.8) at noisy cell edges.',
      howItWorks:
        'Using d_min² = 4 d0² = 6 Es/(M − 1) = 6 k Eb/(M − 1) at equal bit energy Eb: QPSK (M = 4, k = 2) gives 4.00 Eb; 16-QAM (M = 16, k = 4) shrinks d_min² to 1.60 Eb (−3.98 dB vs. QPSK); and 64-QAM (M = 64, k = 6) shrinks d_min² to 0.571 Eb (−8.45 dB vs. QPSK). Unlike constant-envelope M-PSK, multi-ring QAM exhibits high Peak-to-Average Power Ratio (PAPR = 2.55 dB for 16-QAM, 3.68 dB for 64-QAM single-carrier), requiring linear PA back-off and tight receiver AGC scaling.',
      keyTakeaways: [
        'Moving QPSK → 16-QAM → 64-QAM adds +2 bits/symbol while costing ~3.8–4.4 dB extra Eb/N0 per step.',
        'Coherent M-QAM requires BOTH tight LO phase lock (preventing grid rotation) AND precise AGC gain (aligning inner/outer decision boxes).',
        'Single-carrier PAPR rises to 2.55 dB (16-QAM) and 3.68 dB (64-QAM), forbidding saturated Class-C amplification.',
      ],
    },
  ],
  theoryParagraphs: [
    'Reusing the 2D orthonormal I/Q carrier basis $\\{\\phi_1(t), \\phi_2(t)\\}$ and symbol-rate law $R_s = R_b / \\log_2 M$ established in Topic 5.8 (`eq-symbol-bit-rate`), square $M$-ary QAM ($M = 4, 16, 64, 256, \\dots$) generalizes QPSK’s two levels $\\{\\pm d_0\\}$ per axis to $\\sqrt{M}$ symmetric Polar PAM levels $\\{\\pm 1, \\pm 3, \\dots, \\pm(\\sqrt{M}-1)\\}d_0$. Synthesized by summing two suppressed-carrier DSB-SC branches in phase quadrature (Topic 1.6 & Topic 2.2), $s_m(t) = a_{I,m}\\phi_1(t) + a_{Q,m}\\phi_2(t)$ conveys $k = \\log_2 M$ bits via simultaneous amplitude $\\sqrt{a_I^2 + a_Q^2}$ and phase $\\text{atan2}(a_Q, a_I)$ variations inside raised-cosine bandwidth $B_{\\text{RC}} = (1+\\alpha)R_s$.',
    'At the receiver, coherent I/Q correlation outputs $(r_I, r_Q) = (a_I + n_I, a_Q + n_Q)$ with independent Gaussian noise variance $N_0/2$ per axis (as shown in Topic 5.8). Because the constellation is a separable Cartesian product, maximum-likelihood detection reduces to independent 1D threshold slicing on $r_I$ and $r_Q$ (e.g., thresholds $0$ and $\\pm 2 d_0$ for 16-QAM). However, multi-ring amplitudes introduce two vulnerabilities absent in constant-envelope PSK: any Automatic Gain Control (AGC) gain error misaligns inner vs. outer square boxes, and any carrier phase error $\\Delta\\phi$ rotates outer corner points strongly across thresholds.',
    'Evaluating noise margin via the odd-square sum gives average symbol energy $E_s = \\frac{2(M-1)}{3}d_0^2$, so $d_{\\min} = 2d_0 = \\sqrt{\\frac{6 k E_b}{M - 1}}$. Counting interior/edge/corner nearest neighbors on the square grid yields the Gray-coded AWGN BER approximation $P_b \\approx \\frac{4}{k}\\left(1 - \\frac{1}{\\sqrt{M}}\\right)Q\\!\\left(\\sqrt{\\frac{3 k}{M - 1}\\frac{E_b}{N_0}}\\right)$, supporting up to 1024/4096-QAM in high-SNR Wi-Fi 6/7 and DOCSIS cable channels.',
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
  prerequisites: [
    'Topics 5.6–5.9: ASK/OOK, BFSK, BPSK/QPSK/M-PSK & M-QAM BER and Bandwidth Laws',
    'Topic 4.2 & Topic 4.6: C/N0, Receiver Noise Floor N = N0 B & Link Budgets (eq-narrowband-noise, eq-link-budget-margin)',
  ],
  concepts: [
    {
      id: 'ch5-c10a',
      title: 'Synthesizing Chapter 4 Link Budgets (C/N) with Digital Eb/N0 and η_s',
      summary:
        'Connecting Topic 4.2 carrier-to-noise ratio C/N inside passband B to digital bit energy yields C/N = (Eb/N0) · η_s, separating bit-energy efficiency (Eb/N0) from spectral packing density (η_s = Rb/B).',
      whyItExists:
        'Comparing passband C/N directly across schemes with different bit rates or bandwidths misleads designers; normalizing to Eb/N0 isolates energy efficiency while η_s tracks spectral cost.',
      howItWorks:
        'Writing received carrier power C = Eb Rb and receiver AWGN power N = N0 B (Topic 4.2 · eq-awgn-power) gives C/N = (Eb Rb)/(N0 B) = (Eb/N0) η_s. Consequently, moving from QPSK (η_s = 2 bps/Hz Nyquist) to 64-QAM (η_s = 6 bps/Hz) raises required passband C/N by both the Eb/N0 distance penalty (+8.2 dB) AND the 3× spectral density factor (+4.77 dB)—nearly +13 dB higher total RF SNR!',
      keyTakeaways: [
        'Link-budget bridge: C/N = (Eb / N0) × η_s, or (Eb/N0)_dB = (C/N0)_dB−Hz − 10 log10(Rb).',
        'Ideal Nyquist efficiency η_s,Nyq = log2 M bps/Hz (ASK/PSK/QAM); raised-cosine roll-off α scales η_s by 1/(1 + α).',
        'Coherent Gray QPSK doubles BPSK’s η_s at identical Eb/N0 (only +3 dB more C when Rb doubles at fixed B).',
      ],
    },
    {
      id: 'ch5-c10b',
      title: 'Six-Scheme Comparative Synthesis Matrix (Topics 5.6–5.9)',
      summary:
        'Synthesizes OOK, Orthogonal BFSK, BPSK, QPSK, 16-QAM, and 64-QAM side by side under consistent average Eb and two-sided AWGN N0/2—showing the exact trade-off among bandwidth efficiency, Eb/N0 margin, envelope constancy, and receiver complexity.',
      whyItExists:
        'Putting all six core schemes on a single normalized yardstick eliminates confusion between Es/N0 vs. Eb/N0 and coherent vs. non-coherent assumptions.',
      howItWorks:
        'Matrix (Scheme | k bits/sym | Null BW / Nyq η_s | Envelope | Rx Sync | Req. Eb/N0 @ 10⁻⁵ BER | Best Fit): [1] OOK (Topic 5.6): k=1, 2Rb / 1.0 bps/Hz, On-Off (linear/switch), Coh or Diode Env., 12.6 dB coh (~13.4 nc), RFID & IM/DD fiber. [2] Orthog. BFSK (Topic 5.7): k=1, Δf+2Rb / ≤0.5–1.0, Constant, Coh or Dual-BPF nc, 12.6 dB coh (13.35 nc), IoT/telemetry. [3] BPSK (Topic 5.8): k=1, 2Rb / 1.0, Constant (before RC), Coh Costas/squaring, 9.59 dB, Deep-space/GPS. [4] QPSK (Topic 5.8): k=2, Rb / 2.0, Near-constant (OQPSK), Coh I/Q, 9.59 dB, Satellite/LTE/100G optical. [5] 16-QAM (Topic 5.9): k=4, 0.5Rb / 4.0, Multi-ring (PAPR 2.55 dB), Coh I/Q + AGC, 13.43 dB, 5G/Wi-Fi/cable. [6] 64-QAM (Topic 5.9): k=6, 0.33Rb / 6.0, Multi-ring (PAPR 3.68 dB), Coh I/Q + tight AGC, 17.79 dB, High-SNR broadband.',
      keyTakeaways: [
        'Lowest required Eb/N0 (~9.6 dB @ 10⁻⁵): BPSK & Gray QPSK (QPSK wins 2× spectral efficiency for free).',
        'Highest spectral density (4–6 bps/Hz Nyquist): 16-QAM & 64-QAM (requiring linear PAs, AGC, and high C/N).',
        'Simplest non-coherent hardware: OOK (amplitude threshold) and Sunde BFSK (constant envelope, zero PLL).',
      ],
    },
  ],
  theoryParagraphs: [
    'Comparing digital modulation rigorously requires two strict normalizations: (1) measure signal energy per information bit $E_b / N_0 = \\frac{C/R_b}{N_0}$ rather than per symbol $E_s/N_0 = (\\log_2 M)E_b/N_0$, and (2) specify the exact spectral metric—rectangular null bandwidth $B_{\\text{null}}$ or raised-cosine passband $B_{\\text{RC}} = (1 + \\alpha)R_s$. Connecting directly to Chapter 4 (`Topic 4.2 · eq-narrowband-noise`, `Topic 4.6 · eq-link-budget-margin`), received RF carrier-to-noise ratio converts via $C/N = (E_b/N_0)\\,\\eta_s$, showing why high-order constellations demand dramatically cleaner RF channels ($C/N$).',
    'Writing the coherent high-SNR AWGN BER formulas from Topics 5.6–5.9 in unified normalized form $P_b \\approx \\alpha_M Q\\!\\left(\\sqrt{g_{\\text{mod}}\\,\\frac{E_b}{N_0}}\\right)$ immediately exposes the bit-energy efficiency factor $g_{\\text{mod}} = d_{\\min}^2 / (2 E_b)$: **BPSK** and **Gray QPSK** lead at $g_{\\text{mod}} = 2.0$ ($9.59\\text{ dB}$ for $P_b = 10^{-5}$), **coherent OOK** and **coherent orthogonal BFSK** drop $-3.01\\text{ dB}$ to $g_{\\text{mod}} = 1.0$ ($12.60\\text{ dB}$), **Gray 16-QAM** drops $-3.98\\text{ dB}$ to $g_{\\text{mod}} = 0.80$ ($13.43\\text{ dB}$), and **Gray 64-QAM** drops $-8.45\\text{ dB}$ to $g_{\\text{mod}} = 2/7 \\approx 0.286$ ($17.79\\text{ dB}$). Meanwhile, phase-free **non-coherent BFSK** achieves $P_b = \\frac{1}{2}e^{-E_b/(2N_0)}$ ($13.35\\text{ dB}$ at $10^{-5}$)—matching 16-QAM in bit-energy efficiency without needing carrier lock, at the price of much lower bps/Hz.',
    'These quantitative trade-offs dictate real system architecture: constant-envelope **BPSK, QPSK, and BFSK** dominate power-limited satellite, deep-space, and IoT links with nonlinear Class-C/TWTA amplifiers, whereas **16-QAM and 64-QAM** (up to 1024-QAM) power bandwidth-starved 5G, Wi-Fi, cable, and coherent optical links whenever SNR and PA linearity allow.',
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
      name: 'Normalized AWGN Bit-Energy Efficiency Factor g_mod & Non-Coherent Asymptote',
      latex: 'P_{b,\\text{coh}} \\approx \\alpha_M Q\\!\\left(\\sqrt{g_{\\text{mod}}\\frac{E_b}{N_0}}\\right), \\quad g_{\\text{mod}} = \\frac{d_{\\min}^2}{2E_b} = \\begin{cases} 2.0 & \\text{BPSK, QPSK } (\\alpha_M=1) \\\\ 1.0 & \\text{coh OOK/BFSK } (\\alpha_M=1) \\\\ 0.80 & \\text{16-QAM } (\\alpha_M=3/4) \\\\ 2/7 & \\text{64-QAM } (\\alpha_M=7/12) \\end{cases} \\qquad P_{b,\\text{nc-BFSK}} = \\frac{1}{2}e^{-\\frac{E_b}{2N_0}}',
      variables: [
        { symbol: 'g_{\\text{mod}}', meaning: 'Normalized squared-distance bit-energy efficiency factor relative to N0/2' },
        { symbol: '\\alpha_M', meaning: 'Effective Gray-coded nearest-neighbor bit-error multiplicity' },
      ],
      assumptions: [
        'Coherent ML detection (except dual-envelope non-coherent BFSK) under two-sided AWGN N0/2',
        'Uncoded symbols normalized by average bit energy Eb = Es / log2(M)',
      ],
      physicalInterpretation:
        'Directly ranks modulation power efficiency on one Eb/N0 axis without re-deriving individual constellation formulas from Topics 5.6–5.9.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Bridging Chapter 4 Link Budgets (C/N0, C/N) to Digital Eb/N0',
      explanation:
        'Combine C/N0 = S_R / N0 (Topic 4.2 · eq-narrowband-noise) and C = Eb · Rb, N = N0 · B to express digital Eb/N0 cleanly in decibels.',
      latex: '\\frac{C}{N} = \\frac{E_b R_b}{N_0 B} = \\left(\\frac{E_b}{N_0}\\right)\\eta_s \\implies \\left(\\frac{E_b}{N_0}\\right)_{\\text{dB}} = \\left(\\frac{C}{N_0}\\right)_{\\text{dB-Hz}} - 10\\log_{10}(R_b)',
    },
    {
      stepNumber: 2,
      title: 'Quantifying Normalized Eb/N0 Penalties via g_mod Ratios',
      explanation:
        'Divide QPSK’s efficiency factor g = 2.0 by each scheme’s g_mod (from eq-mqam-ber and eq-ask-ber-bw) to obtain exact asymptotic SNR penalties in dB.',
      latex: '\\Delta_{\\text{OOK/BFSK}} = 10\\log_{10}\\!\\left(\\frac{2.0}{1.0}\\right) = +3.01\\text{ dB}, \\quad \\Delta_{\\text{16QAM}} = 10\\log_{10}\\!\\left(\\frac{2.0}{0.80}\\right) = +3.98\\text{ dB}, \\quad \\Delta_{\\text{64QAM}} = 10\\log_{10}\\!\\left(\\frac{2.0}{2/7}\\right) = +8.45\\text{ dB}',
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
      title: 'Inverse Benchmark at Target BER = 10⁻⁵: Required Eb/N0 and Passband C/N Across Six Schemes',
      problemStatement:
        'An engineer compares uncoded OOK, orthogonal BFSK (coherent and non-coherent Sunde), BPSK, Gray QPSK, Gray 16-QAM, and Gray 64-QAM for a link requiring BER = 10⁻⁵ over AWGN (with raised-cosine α = 0.25 pulse shaping on single-carrier ASK/PSK/QAM). Determine required (Eb/N0) in dB and corresponding passband SNR (C/N) in dB for each scheme.',
      given: ['Target uncoded BER Pb = 10⁻⁵', 'α = 0.25 RC pulse shaping (η_s = log2 M / 1.25)', 'Sunde nc-BFSK Δf = Rb (B_null = 3Rb, η_s ≈ 1/3 bps/Hz)'],
      steps: [
        {
          label: '1. Invert Q(√(g_mod · Eb/N0)) = 10⁻⁵ for BPSK/QPSK (g=2) and Coherent OOK/BFSK (g=1)',
          mathLatex: 'Q(4.265)=10^{-5} \\implies \\left(\\frac{E_b}{N_0}\\right)_{\\text{BPSK/QPSK}} = \\frac{4.265^2}{2} = 9.095\\;(9.59\\text{ dB}), \\quad \\left(\\frac{E_b}{N_0}\\right)_{\\text{coh OOK/BFSK}} = 12.60\\text{ dB}',
          explanation: 'Converting Eb/N0 to passband C/N = (Eb/N0)·η_s gives 8.62 dB for BPSK (η_s=0.8) and 11.63 dB for QPSK (η_s=1.6).',
        },
        {
          label: '2. Invert Non-Coherent BFSK ½ exp(−Eb/(2N0)) = 10⁻⁵',
          mathLatex: '\\frac{E_b}{N_0} = 2\\ln(50{,}000) = 21.64\\;(13.35\\text{ dB}), \\qquad \\frac{C}{N} \\approx 13.35 + 10\\log_{10}(0.333) = 8.58\\text{ dB}',
          explanation: 'Wide 3Rb null bandwidth lowers required RF C/N despite 13.35 dB Eb/N0, trading spectrum for PLL-free simplicity.',
        },
        {
          label: '3. Invert Gray 16-QAM and 64-QAM and scale to passband C/N',
          mathLatex: '\\text{16-QAM: } \\frac{E_b}{N_0}=13.43\\text{ dB}\\;(\\eta_s=3.2 \\Rightarrow \\frac{C}{N}=18.49\\text{ dB}); \\qquad \\text{64-QAM: } \\frac{E_b}{N_0}=17.79\\text{ dB}\\;(\\eta_s=4.8 \\Rightarrow \\frac{C}{N}=24.60\\text{ dB})',
          explanation: 'Notice 64-QAM needs 13 dB higher passband C/N than QPSK at identical BER because it packs 3× as many bits/Hz.',
        },
      ],
      finalAnswer:
        'Req. Eb/N0 @ 10⁻⁵: BPSK/QPSK (9.59 dB) < coh-OOK/BFSK (12.60 dB) < nc-BFSK (13.35 dB) ≈ 16-QAM (13.43 dB) < 64-QAM (17.79 dB); passband C/N spans 8.6 dB (BPSK) → 11.6 dB (QPSK) → 18.5 dB (16-QAM) → 24.6 dB (64-QAM).',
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
