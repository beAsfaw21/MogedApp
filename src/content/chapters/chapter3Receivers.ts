import type { TopicModule } from '../../types/curriculum';

export const topic3SuperhetReceivers: TopicModule = {
  id: 'ch3-topic-5',
  slug: 'communication-receivers-superheterodyne',
  chapterId: 'dc-ch3',
  order: 5,
  title: 'Communication Receivers, Metrics & Superheterodyne Architecture',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 34,
  introduction:
    'A transmitter radiates watts into free space, yet a distant receiving antenna may intercept mere picowatts alongside millions of competing broadcasts and thermal noise. Communication receivers solve this needle-in-a-haystack problem through low-noise front-end amplification, superheterodyne frequency translation to a fixed Intermediate Frequency (IF), razor-sharp IF selectivity, and automatic gain control.',
  objectives: [
    {
      id: 'ch3-t5-obj1',
      code: 'LO-3.5a',
      statement:
        'Define and compute core receiver performance metrics: sensitivity (MDS and Noise Figure), selectivity (shape factor), fidelity, and nonlinear dynamic range (P1dB, IIP3, SFDR).',
      bloomLevel: 'apply',
    },
    {
      id: 'ch3-t5-obj2',
      code: 'LO-3.5b',
      statement:
        'Trace every stage of the superheterodyne receiver, explain why it replaced the Tuned Radio Frequency (TRF) receiver, and derive the image frequency f_image = fc ± 2 f_IF.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch3-t5-obj3',
      code: 'LO-3.5c',
      statement:
        'Evaluate dual-conversion IF planning, AGC stabilization, LO phase noise (reciprocal mixing), and intermodulation/blocking limits.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: [
    'Chapter 1: LTI Filters & Frequency Translation',
    'Chapter 2: AM/DSB-SC Mixing & Envelope/Coherent Detection',
    'Topics 3.1–3.4: FM Demodulation',
  ],
  concepts: [
    {
      id: 'ch3-c5a',
      title: 'Receiver Performance Metrics: Sensitivity, Selectivity, Fidelity & Dynamic Range',
      summary:
        'Every receiver balances four coupled figures of merit: Sensitivity (weakest usable signal), Selectivity (adjacent-channel rejection), Fidelity (linear amplitude/phase reconstruction), and Dynamic Range (handling strong interferers without distortion).',
      whyItExists:
        'Maximizing gain alone amplifies thermal noise and saturates mixers on nearby strong transmitters; rigorous receiver specifications quantify both the noise floor and the overload ceiling.',
      howItWorks:
        'Sensitivity is set by thermal floor kB T B, front-end Noise Figure F, and required post-IF SNR_min. Selectivity is quantified by filter shape factor B_{-60dB}/B_{-6dB}. Fidelity requires flat passband magnitude and constant group delay τg = −dφ/dω. Dynamic range spans from MDS up to the spurious-free ceiling set by IIP3 and 1-dB compression P1dB.',
      keyTakeaways: [
        'Sensitivity S_min(dBm) = −174 dBm/Hz + 10 log10(B) + NF_dB + SNR_min(dB) at T0 = 290 K.',
        'Lower IF filter shape factor (approaching 1.0) rejects adjacent channels cleanly without clipping desired sidebands.',
        'Third-order intermodulation products (2f1 − f2) fall directly inside adjacent or desired bands and set Spurious-Free Dynamic Range (SFDR).',
      ],
    },
    {
      id: 'ch3-c5b',
      title: 'TRF Limitations vs. Superheterodyne Architecture & AGC',
      summary:
        'Tuned Radio Frequency (TRF) receivers attempt to build tunable multi-stage bandpass filters directly at the carrier frequency fc, whereas a Superheterodyne receiver mixes every tuned station to one fixed Intermediate Frequency f_IF.',
      whyItExists:
        'In a TRF radio, fractional bandwidth Δf/fc = 1/Q changes dramatically as the user tunes across a band (e.g., 535–1705 kHz), making constant selectivity impossible and causing high-gain RF oscillations.',
      howItWorks:
        'A superheterodyne front end uses a modest tunable RF preselector and low-noise amplifier (LNA), multiplies the signal with a variable Local Oscillator (f_LO = fc + f_IF for high-side injection, or fc − f_IF for low-side), and filters the difference product inside a fixed, high-Q IF amplifier/filter chain before demodulation. Automatic Gain Control (AGC) feeds back the average detected carrier/IF level to throttle RF/IF gain on strong local stations.',
      keyTakeaways: [
        'Because f_IF is fixed, IF crystal, ceramic, or SAW filters achieve steep skirt selectivity identical across the entire tuning dial.',
        'High-side injection (f_LO = fc + f_IF) minimizes the fractional tuning ratio f_LO,max / f_LO,min of the local oscillator.',
        'AGC keeps the demodulator input amplitude nearly constant across 60–100 dB of fading or transmitter proximity.',
      ],
    },
    {
      id: 'ch3-c5c',
      title: 'Image Frequency, Dual Conversion & Practical Front-End Limitations',
      summary:
        'Because a real mixer outputs |f_in − f_LO|, two carrier frequencies separated by 2 f_IF map onto the same IF: the desired carrier fc and the unwanted image frequency f_image = fc ± 2 f_IF.',
      whyItExists:
        'An interfering transmitter sitting at f_image passes straight through the IF filter alongside the desired station unless attenuated beforehand by the RF preselector filter.',
      howItWorks:
        'With high-side LO (f_LO = fc + f_IF), an interferer at f_image = fc + 2 f_IF produces f_image − f_LO = f_IF. Choosing a higher f_IF pushes f_image farther outside the RF preselector passband, boosting Image Rejection Ratio (IRR), while dual-conversion receivers follow a high first IF (easy image rejection) with a second mixer to a low second IF (sharp channel filtering). Real front ends are further bounded by LO phase noise (reciprocal mixing of strong nearby signals into the IF passband), LO thermal drift, and blocking.',
      keyTakeaways: [
        'High-side injection puts the image at f_image = fc + 2 f_IF; low-side injection puts it at f_image = fc − 2 f_IF.',
        'Image rejection is performed entirely BEFORE the mixer by the RF preselector—IF filtering cannot separate an image once converted.',
        'Dual-conversion superhets resolve the conflict between high f_IF (good image rejection) and low f_IF (tight adjacent-channel selectivity).',
      ],
    },
  ],
  theoryParagraphs: [
    'Early radio receivers followed the Tuned Radio Frequency (TRF) topology: a cascade of variable-capacitor LC bandpass stages tuned directly to the carrier frequency $f_c$, followed by RF amplification and detection. Over a wide tuning span such as $535\\text{–}1705\\text{ kHz}$, maintaining constant $10\\text{ kHz}$ channel selectivity requires the resonant quality factor $Q = f_c / B$ to jump from $53.5$ to $170.5$ simultaneously across every tuned stage—while multi-stage high gain at a single RF frequency risks parasitic feedback oscillation.',
    'Edwin Armstrong’s Superheterodyne architecture solves both problems by translating whichever RF carrier $f_c$ is selected down to a single constant Intermediate Frequency $f_{\\text{IF}}$. A low-noise RF amplifier and tunable preselector provide initial gain and front-end image attenuation; a nonlinear mixer multiplies the incoming band with a tunable Local Oscillator (typically high-side $f_{\\text{LO}} = f_c + f_{\\text{IF}}$); and a fixed-frequency IF bandpass filter (LC, ceramic, crystal, or SAW) provides the bulk of the receiver’s adjacent-channel selectivity and stable amplification before the detector and AGC loop.',
    'Every superheterodyne designer must guard against the image frequency and nonlinear front-end impairments. Because mixer products appear at $|f_{\\text{RF}} - f_{\\text{LO}}| = f_{\\text{IF}}$, both $f_c = f_{\\text{LO}} - f_{\\text{IF}}$ and $f_{\\text{image}} = f_{\\text{LO}} + f_{\\text{IF}} = f_c + 2f_{\\text{IF}}$ fall squarely inside the IF passband. Furthermore, finite third-order nonlinearity ($\\text{IIP}_3$) mixes strong out-of-band interferers at $f_1, f_2$ onto $2f_1 - f_2$, while LO phase-noise skirts convolve strong adjacent signals into the IF passband via reciprocal mixing—setting real-world dynamic range alongside thermal sensitivity.',
  ],
  equations: [
    {
      id: 'eq-rx-sensitivity',
      name: 'Receiver Sensitivity & Thermal MDS Equation',
      latex: 'S_{\\min,\\text{dBm}} = -174\\text{ dBm/Hz} + 10\\log_{10}(B_{\\text{Hz}}) + \\text{NF}_{\\text{dB}} + \\text{SNR}_{\\min,\\text{dB}}',
      variables: [
        { symbol: 'S_{\\min,\\text{dBm}}', meaning: 'Minimum detectable input signal power', unit: 'dBm' },
        { symbol: 'B_{\\text{Hz}}', meaning: 'Effective IF noise bandwidth', unit: 'Hz' },
        { symbol: '\\text{NF}_{\\text{dB}}', meaning: 'Cascaded receiver noise figure 10 log10(F)', unit: 'dB' },
        { symbol: '\\text{SNR}_{\\min,\\text{dB}}', meaning: 'Minimum required pre-detection SNR for usable output', unit: 'dB' },
      ],
      assumptions: ['Reference room temperature T0 = 290 K (kB T0 = −174 dBm/Hz)', 'Linear receiver operating well below P1dB'],
      physicalInterpretation:
        'Sets the absolute weakest input signal a receiver can cleanly recover above internal thermal + active-stage noise.',
    },
    {
      id: 'eq-superhet-image',
      name: 'Superheterodyne Mixing & Image Frequency',
      latex: 'f_{\\text{LO}} = f_c \\pm f_{\\text{IF}}, \\qquad f_{\\text{image}} = \\begin{cases} f_c + 2 f_{\\text{IF}}, & \\text{high-side LO } (f_{\\text{LO}} = f_c + f_{\\text{IF}}) \\\\ f_c - 2 f_{\\text{IF}}, & \\text{low-side LO } (f_{\\text{LO}} = f_c - f_{\\text{IF}}) \\end{cases}',
      variables: [
        { symbol: 'f_c', meaning: 'Desired RF carrier frequency', unit: 'Hz' },
        { symbol: 'f_{\\text{LO}}', meaning: 'Local oscillator frequency', unit: 'Hz' },
        { symbol: 'f_{\\text{IF}}', meaning: 'Fixed intermediate frequency', unit: 'Hz' },
        { symbol: 'f_{\\text{image}}', meaning: 'Spurious image carrier that also converts to f_IF', unit: 'Hz' },
      ],
      assumptions: ['Fundamental mixer conversion |f_RF − f_LO| = f_IF'],
      physicalInterpretation:
        'Desired signal and image always sit symmetrically f_IF on opposite sides of f_LO, separated by 2 f_IF.',
    },
    {
      id: 'eq-image-rejection-q',
      name: 'Single-Tuned RF Preselector Image Rejection Ratio (IRR)',
      latex: '\\text{IRR}_{\\text{linear}} = \\sqrt{1 + Q^2 \\rho^2}, \\qquad \\rho = \\frac{f_{\\text{image}}}{f_c} - \\frac{f_c}{f_{\\text{image}}}, \\qquad \\text{IRR}_{\\text{dB}} = 20\\log_{10}(\\text{IRR}_{\\text{linear}})',
      variables: [
        { symbol: 'Q', meaning: 'Loaded quality factor of the RF preselector LC tank', unit: 'dimensionless' },
        { symbol: '\\rho', meaning: 'Fractional detuning parameter between f_image and f_c', unit: 'dimensionless' },
      ],
      assumptions: ['Single-stage parallel/series RLC preselector tuned to fc'],
      physicalInterpretation:
        'Raising f_IF widens the frequency gap 2 f_IF and increases ρ, letting even a moderate-Q RF preselector reject the image strongly.',
    },
    {
      id: 'eq-rx-sfdr',
      name: 'Third-Order Intercept & Spurious-Free Dynamic Range (SFDR)',
      latex: '\\text{SFDR}_{\\text{dB}} = \\frac{2}{3}\\big(\\text{IIP}_{3,\\text{dBm}} - N_{\\text{floor,in,dBm}}\\big), \\qquad N_{\\text{floor,in,dBm}} = -174 + 10\\log_{10}(B) + \\text{NF}_{\\text{dB}}',
      variables: [
        { symbol: '\\text{IIP}_3', meaning: 'Input-referred third-order intercept point', unit: 'dBm' },
        { symbol: 'N_{\\text{floor,in}}', meaning: 'Input-referred noise floor inside bandwidth B', unit: 'dBm' },
      ],
      assumptions: ['Two equal-amplitude tones inducing cubic IMD3 = 3 P_in − 2 IIP3'],
      physicalInterpretation:
        'Measures the maximum two-tone dynamic span before cubic intermodulation spurs rise out of the receiver noise floor.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving the Image Frequency from Mixer Difference Terms',
      explanation:
        'An ideal mixer multiplies input cos(2π f_in t) with LO cos(2π f_LO t), generating sum and difference terms passed through an IF bandpass filter centered at f_IF.',
      latex: '\\cos(2\\pi f_{\\text{in}}t)\\cos(2\\pi f_{\\text{LO}}t) = \\tfrac{1}{2}\\cos(2\\pi(f_{\\text{in}}+f_{\\text{LO}})t) + \\tfrac{1}{2}\\cos(2\\pi|f_{\\text{in}}-f_{\\text{LO}}|t)',
    },
    {
      stepNumber: 2,
      title: 'Solving Both Roots of |f_in − f_LO| = f_IF',
      explanation:
        'For high-side LO (f_LO = fc + f_IF), solving |f_in − (fc + f_IF)| = f_IF produces two non-negative RF solutions: the desired fc and the spurious image fc + 2 f_IF.',
      latex: 'f_{\\text{in}} - f_{\\text{LO}} = \\pm f_{\\text{IF}} \\implies f_1 = f_{\\text{LO}} - f_{\\text{IF}} = f_c, \\qquad f_2 = f_{\\text{LO}} + f_{\\text{IF}} = f_c + 2f_{\\text{IF}}',
    },
    {
      stepNumber: 3,
      title: 'Why High-Side LO Beats Low-Side LO Over Wide Tuning Bands',
      explanation:
        'Compare the oscillator tuning ratio f_LO,max / f_LO,min across an AM broadcast band (535–1705 kHz) with f_IF = 455 kHz.',
      latex: '\\text{High-side: }\\frac{1705+455}{535+455} = \\frac{2160}{990} = 2.18:1, \\qquad \\text{Low-side: }\\frac{1705-455}{535-455} = \\frac{1250}{80} = 15.6:1',
    },
  ],
  visualExplanationNote:
    'Simulation Gap & Active Link: MogedLab currently simulates baseband modulation, carrier mixing/coherent detection, and AWGN in the single-stage bench below—it does NOT yet include a dedicated multi-stage Superheterodyne (RF Preselector → LO → Mixer → IF → Image) interactive simulator. To explore physical RF→LO downconversion and baseband LPF selectivity hands-on, also try the SDR Transceiver Experiment in the Interactive Lab.',
  simulation: {
    id: 'sim-ch3-superhet-mixer',
    title: 'Carrier Mixing & IF/Baseband Recovery Bench (Single-Stage Simulation)',
    description:
      'Observe carrier modulation, local-oscillator mixing, and bandpass/low-pass recovery under AWGN while studying superheterodyne principles.',
    presetMode: 'am-modulation',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'am',
      demodulationScheme: 'coherent',
      modulationIndex: 0.75,
      carrierFreqHz: 640,
      awgnEnabled: true,
      snrDb: 18,
    },
  },
  practicalApplications: [
    {
      system: 'Dual-Conversion Communications & Spectrum Analyzers',
      role: 'Uses a high 1st IF (e.g., 45 MHz or 2.4 GHz) to push images far above the RF passband, then mixes down to a low 2nd IF (e.g., 455 kHz) for narrow crystal/DSP channel filtering.',
    },
    {
      system: 'Zero-IF / Low-IF Software-Defined Radio (SDR) Front Ends',
      role: 'Uses quadrature I/Q mixers (complex downconversion) so positive and negative sidebands cancel mathematically, achieving high image rejection in silicon without bulky discrete IF cans.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch3-5a',
      title: 'Image Frequency & Single-Tuned Preselector Rejection',
      problemStatement:
        'A superheterodyne receiver with high-side LO and f_IF = 455 kHz is tuned to fc = 1000 kHz. Its single-tuned RF preselector has Q = 50. Find f_LO, f_image, and the image rejection ratio in dB.',
      given: ['fc = 1000 kHz', 'f_IF = 455 kHz', 'High-side LO', 'Q = 50'],
      steps: [
        {
          label: 'Compute LO and image frequencies',
          mathLatex: 'f_{\\text{LO}} = 1000 + 455 = 1455\\text{ kHz}, \\qquad f_{\\text{image}} = 1000 + 2(455) = 1910\\text{ kHz}',
          explanation: 'Any transmitter at 1910 kHz mixes with 1455 kHz to produce 455 kHz.',
        },
        {
          label: 'Evaluate detuning ρ and single-tuned IRR',
          mathLatex: '\\rho = \\frac{1910}{1000} - \\frac{1000}{1910} = 1.910 - 0.524 = 1.386, \\qquad \\text{IRR} = \\sqrt{1 + (50\\times 1.386)^2} \\approx 69.3\\;(36.8\\text{ dB})',
          explanation: 'If 60 dB rejection is needed, a second RF tuned stage or higher f_IF is required.',
        },
      ],
      finalAnswer: 'f_LO = 1455 kHz, f_image = 1910 kHz, single-stage IRR = 36.8 dB.',
    },
    {
      id: 'ex-ch3-5b',
      title: 'Receiver Sensitivity & SFDR Link Budget',
      problemStatement:
        'A VHF receiver has IF bandwidth B = 25 kHz, noise figure NF = 5 dB, IIP3 = −10 dBm, and needs SNR_min = 12 dB. Compute its input noise floor, sensitivity S_min, and SFDR.',
      given: ['B = 25 kHz', 'NF = 5 dB', 'SNR_min = 12 dB', 'IIP3 = −10 dBm'],
      steps: [
        {
          label: 'Compute input-referred noise floor and sensitivity',
          mathLatex: 'N_{\\text{floor}} = -174 + 10\\log_{10}(25000) + 5 = -174 + 43.98 + 5 = -125.0\\text{ dBm}',
          explanation: 'Thermal noise density −174 dBm/Hz plus 44 dB bandwidth factor plus 5 dB NF.',
        },
        {
          label: 'Compute S_min and SFDR',
          mathLatex: 'S_{\\min} = -125.0 + 12 = -113.0\\text{ dBm}, \\qquad \\text{SFDR} = \\tfrac{2}{3}(-10 - (-125.0)) = 76.7\\text{ dB}',
          explanation: 'Receiver operates linearly down to −113 dBm and remains spurious-free across 76.7 dB.',
        },
      ],
      finalAnswer: 'N_floor = −125.0 dBm, sensitivity S_min = −113.0 dBm, SFDR = 76.7 dB.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch3-5',
      myth: 'A very sharp IF bandpass filter can eliminate the image frequency.',
      reality:
        'Once the mixer multiplies f_image with f_LO, the image signal physically resides AT f_IF—completely indistinguishable from the desired station. Only RF preselection before the mixer (or complex I/Q image-reject mixing) can attenuate the image.',
      engineeringConsequence:
        'Always place image-rejection bandpass filtering ahead of the first mixer or choose a high first IF.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch3-5',
      prompt:
        'A communication receiver operates at fc = 145 MHz using low-side LO injection and f_IF = 10.7 MHz. Compute f_LO and f_image.',
      hint: 'Low-side LO gives f_LO = fc − f_IF and f_image = fc − 2 f_IF.',
      solutionSummary: 'f_LO = 145 − 10.7 = 134.3 MHz; f_image = 145 − 21.4 = 123.6 MHz (inside the aviation VHF band!).',
      difficulty: 'foundational',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch3-5',
      chapterId: 'dc-ch3',
      topicId: 'ch3-topic-5',
      type: 'numerical',
      prompt:
        'A superheterodyne receiver with f_IF = 10.7 MHz uses high-side LO injection (f_LO = fc + f_IF) and is tuned to fc = 98.1 MHz. What image frequency f_image also converts to 10.7 MHz?',
      options: ['76.7 MHz', '87.4 MHz', '108.8 MHz', '119.5 MHz'],
      correctIndex: 3,
      explanation:
        'With high-side LO = 98.1 + 10.7 = 108.8 MHz, f_image = fc + 2 f_IF = 98.1 + 21.4 = 119.5 MHz (note 119.5 − 108.8 = 10.7 MHz).',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'Superheterodyne receivers convert any tuned carrier fc to a fixed f_IF so a constant high-Q IF filter provides uniform selectivity.',
    'Image frequency f_image = fc ± 2 f_IF can only be suppressed before the mixer by RF preselection (or I/Q cancellation).',
    'Receiver usability is bounded below by MDS/NF sensitivity and above by P1dB, IIP3/SFDR, and LO reciprocal mixing.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'RF Circuit Design / Electronic Communication Techniques', authorOrSource: 'P. Young / B. Razavi' },
  ],
};

export const topic3BroadcastReceiversAndStereo: TopicModule = {
  id: 'ch3-topic-6',
  slug: 'am-fm-stereo-broadcast-receivers',
  chapterId: 'dc-ch3',
  order: 6,
  title: 'AM, FM & FM Stereo Broadcast Receivers',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 32,
  introduction:
    'Commercial AM and FM broadcast receivers illustrate how superheterodyne principles adapt to vastly different bands, channel spacings, and modulation physics. Furthermore, stereo FM broadcasting must pack Left and Right audio channels inside a standard 200 kHz channel while remaining 100% backward-compatible with monophonic radios.',
  objectives: [
    {
      id: 'ch3-t6-obj1',
      code: 'LO-3.6a',
      statement:
        'Contrast standard AM broadcast superheterodyne parameters (535–1705 kHz, 455 kHz IF, envelope detector + AGC) with VHF FM receivers (88–108 MHz, 10.7 MHz IF, limiter + discriminator/PLL + de-emphasis).',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch3-t6-obj2',
      code: 'LO-3.6b',
      statement:
        'Explain the FM capture effect and trace the FM Stereo Multiplex (MPX) baseband spectrum, 19 kHz pilot recovery, 38 kHz DSB-SC demodulation, and sum/difference L/R matrixing.',
      bloomLevel: 'apply',
    },
  ],
  prerequisites: [
    'Topic 2.3: Conventional AM Envelope Detection',
    'Topic 2.2: DSB-SC Coherent Recovery',
    'Topic 3.4: FM Discriminators & De-Emphasis',
    'Topic 3.5: Superheterodyne Receiver Architecture',
  ],
  concepts: [
    {
      id: 'ch3-c6a',
      title: 'AM Broadcast Receiver (535–1705 kHz, f_IF = 455 kHz)',
      summary:
        'AM medium-wave superhets translate 10 kHz-spaced stations to f_IF = 455 kHz via a ganged RF/LO capacitor, pass through a ~10 kHz IF BPF, and recover audio with a diode envelope detector and feedback AGC.',
      whyItExists:
        'Standardizing f_IF = 455 kHz enabled mass-produced, inexpensive IF transformers and ceramic resonators for hundreds of millions of AM radios.',
      howItWorks:
        'High-side LO tunes 990–2160 kHz (tracking 455 kHz above the RF preselector via a ganged dual variable capacitor). Because Conventional AM carries a strong carrier, the envelope detector’s DC output automatically generates the AGC control voltage that throttles IF/RF amplifier gain when tuning from distant stations to strong local towers.',
      keyTakeaways: [
        'AM IF = 455 kHz sits comfortably below the 535–1705 kHz band so no station falls inside the IF.',
        'At 1000 kHz, high-side f_image = 1910 kHz falls above the AM broadcast band.',
        'Delayed AGC prevents noise-floor gain reduction on weak stations while protecting the detector from overload on strong local signals.',
      ],
    },
    {
      id: 'ch3-c6b',
      title: 'FM Broadcast Receiver (88–108 MHz, f_IF = 10.7 MHz) & Capture Effect',
      summary:
        'VHF FM receivers use a much higher f_IF = 10.7 MHz (placing f_image = 21.4 MHz away, safely outside the 20 MHz FM band), followed by a 180–200 kHz IF filter, hard limiter, discriminator/PLL, and 75/50 µs de-emphasis.',
      whyItExists:
        'A 455 kHz IF at 100 MHz would place the image only 910 kHz away—impossible for a practical VHF RF tank to reject and landing directly on neighboring FM stations.',
      howItWorks:
        'The RF LNA and preselector reject images 21.4 MHz away; the 10.7 MHz IF strip filters the 200 kHz channel; a bandpass hard limiter removes envelope noise and multipath amplitude dips; and the discriminator/PLL + de-emphasis recovers high-fidelity audio. Thanks to the FM Capture Effect, when two FM signals share one frequency, the stronger carrier dominates the zero-crossings and suppresses the weaker interferer sharply once it is ~3–6 dB stronger.',
      keyTakeaways: [
        'Choosing f_IF = 10.7 MHz places f_image = fc + 21.4 MHz ≥ 109.4 MHz—completely outside the 88–108 MHz FM band.',
        'Hard limiting + FM capture effect explain why FM either locks cleanly onto the stronger station or flips cleanly—unlike AM where two stations blend audibly.',
        'De-emphasis (75 µs NA / 50 µs EU) cuts high-frequency f² discriminator hiss after detection.',
      ],
    },
    {
      id: 'ch3-c6c',
      title: 'FM Stereo Multiplex (L+R, 19 kHz Pilot, 38 kHz DSB-SC L−R) & Matrix Decoding',
      summary:
        'Stereo FM constructs a composite baseband waveform m_MPX(t) containing compatible L+R audio (0–15 kHz), a 19 kHz pilot tone, and DSB-SC (L−R) audio centered on 38 kHz (23–53 kHz) before frequency-modulating the VHF carrier.',
      whyItExists:
        'Existing monophonic FM radios had to play balanced (L+R) audio cleanly without audible whistles or circuit changes, while stereo radios needed exact coherent carrier recovery for (L−R) DSB-SC.',
      howItWorks:
        'Because DSB-SC has zero carrier at 38 kHz, a small (8–10% peak deviation) pilot tone at half-frequency 19 kHz sits safely in the 15–23 kHz guard band. A mono radio passes 0–15 kHz (L+R) and rolls off above 15 kHz. A stereo decoder extracts 19 kHz with a PLL/narrowband filter, doubles it to 38 kHz to coherently demodulate (L−R) DSB-SC, and feeds a sum/difference matrix: L = ½[(L+R)+(L−R)], R = ½[(L+R)−(L−R)].',
      keyTakeaways: [
        'Baseband composite allocation: 0–15 kHz (L+R), 19 kHz (pilot), 23–53 kHz (L−R DSB-SC around 38 kHz), optional 57 kHz (RDS).',
        'Total peak FM deviation remains ±75 kHz; (L−R) sees higher f² FM noise at 23–53 kHz, giving stereo ~20–22 dB lower SNR than mono.',
        'Doubling the 19 kHz pilot recovers a phase-coherent 38 kHz carrier immune to pilot leakage inside the L−R audio band.',
      ],
    },
  ],
  theoryParagraphs: [
    'Comparing standard broadcast receivers highlights why intermediate frequency selection tracks carrier band and RF bandwidth. In medium-wave AM ($535\\text{–}1705\\text{ kHz}$), choosing $f_{\\text{IF}} = 455\\text{ kHz}$ provides high fractional image separation ($2f_{\\text{IF}}/f_c \\approx 0.53\\text{–}1.70$) so an economical ganged RF variable capacitor rejects images easily, while low-cost $455\\text{ kHz}$ IF ceramic filters carve out $10\\text{ kHz}$ channels before a single diode envelope detector and AGC loop recover speech and music.',
    'At VHF FM frequencies ($88\\text{–}108\\text{ MHz}$), a $455\\text{ kHz}$ IF would place the image inside neighboring FM stations only $910\\text{ kHz}$ away. Raising $f_{\\text{IF}}$ to $10.7\\text{ MHz}$ pushes $f_{\\text{image}} = f_c + 21.4\\text{ MHz}$ completely above $108\\text{ MHz}$ (outside the FM band for high-side LO) and comfortably accommodates $200\\text{ kHz}$-wide Carson channels. After a bandpass hard limiter removes envelope noise and multipath amplitude fading—giving rise to the FM capture effect—either a balanced discriminator or PLL recovers the composite baseband signal, followed by $75\\,\\mu\\text{s}$ (North America) or $50\\,\\mu\\text{s}$ (Europe/ITU) de-emphasis.',
    'For FM Stereo broadcasting, the composite multiplex signal $m_{\\text{MPX}}(t) = 0.9\\big[\\tfrac{1}{2}(L+R) + \\tfrac{1}{2}(L-R)\\cos(2\\pi \\cdot 38\\text{ kHz}\\,t)\\big] + 0.1\\cos(2\\pi \\cdot 19\\text{ kHz}\\,t)$ frequency-modulates the RF carrier with $\\Delta f = 75\\text{ kHz}$. Monophonic radios simply low-pass filter $0\\text{–}15\\text{ kHz}$ to play $(L+R)$. Stereo decoders lock onto the $19\\text{ kHz}$ pilot, frequency-double it to $38\\text{ kHz}$ for synchronous DSB-SC detection of $(L-R)$, and sum/subtract the two branches to reconstruct independent Left and Right channels. Because FM discriminator noise density grows as $f^2$, the $23\\text{–}53\\text{ kHz}$ $(L-R)$ subcarrier endures far higher noise than $0\\text{–}15\\text{ kHz}$ $(L+R)$, explaining why weak FM stereo stations incur roughly a $20\\text{–}22\\text{ dB}$ SNR penalty and automatically blend toward mono in fringe coverage areas.',
  ],
  equations: [
    {
      id: 'eq-fm-stereo-mpx',
      name: 'FM Stereo Multiplex (MPX) Composite Signal',
      latex: 'm_{\\text{MPX}}(t) = \\underbrace{\\frac{L(t)+R(t)}{2}}_{0\\text{–}15\\text{ kHz mono}} + \\underbrace{A_p \\cos(2\\pi f_p t)}_{19\\text{ kHz pilot } (8\\text{–}10\\%)} + \\underbrace{\\frac{L(t)-R(t)}{2}\\cos(4\\pi f_p t)}_{23\\text{–}53\\text{ kHz DSB-SC at } 2f_p = 38\\text{ kHz}}',
      variables: [
        { symbol: 'L(t), R(t)', meaning: 'Pre-emphasized left and right audio channels (0–15 kHz)', unit: 'V' },
        { symbol: 'f_p', meaning: 'Pilot tone frequency (19.000 kHz ± 2 Hz)', unit: 'Hz' },
        { symbol: 'A_p', meaning: 'Pilot amplitude producing ~8–10% peak deviation (~7.5 kHz)', unit: 'V' },
      ],
      assumptions: ['L(t) and R(t) bandlimited to ≤ 15 kHz prior to multiplexing', '19 kHz pilot phase-locked at 2× = 38 kHz'],
      physicalInterpretation:
        'Packs both L and R audio into one composite baseband waveform using FDM + DSB-SC while guaranteeing backward mono compatibility.',
    },
    {
      id: 'eq-fm-stereo-matrix',
      name: 'FM Stereo Sum-and-Difference Matrix Recovery',
      latex: '\\hat{L}(t) = \\tfrac{1}{2}\\big[(L+R) + (L-R)\\big], \\qquad \\hat{R}(t) = \\tfrac{1}{2}\\big[(L+R) - (L-R)\\big]',
      variables: [
        { symbol: '\\hat{L}(t), \\hat{R}(t)', meaning: 'Reconstructed left and right stereo audio channels', unit: 'V' },
      ],
      assumptions: ['Coherent 38 kHz carrier phase matches transmitter (Δφ_LO ≈ 0)', '19 kHz pilot notched prior to audio output'],
      physicalInterpretation:
        'Algebraically separates Left and Right audio; any phase error θ on the recovered 38 kHz LO attenuates (L−R) by cos θ and causes L↔R crosstalk.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Why 19 kHz Pilot + 38 kHz DSB-SC Guarantees Mono Compatibility & Zero Inter-Band Interference',
      explanation:
        'Verify that L+R occupies [0, 15] kHz, the pilot sits in a clean 4 kHz guard gap at 19 kHz, and (L−R) DSB-SC occupies [38−15, 38+15] = [23, 53] kHz with zero DC/subcarrier leakage.',
      latex: 'B_{L+R} = [0, 15]\\text{ kHz}, \\quad f_{\\text{pilot}} = 19\\text{ kHz}, \\quad B_{\\text{DSB}(L-R)} = [23, 53]\\text{ kHz} \\implies B_{\\text{MPX}} = 53\\text{ kHz}',
    },
    {
      stepNumber: 2,
      title: 'Carson Bandwidth of Full Stereo FM Including 53 kHz MPX (and Optional 57 kHz RDS)',
      explanation:
        'Plug Δf = 75 kHz and maximum MPX baseband W_MPX = 53 kHz (or 57 kHz with RDS) into Carson’s Rule to check fit inside 200 kHz FM channels.',
      latex: 'B_T \\approx 2(\\Delta f + W_{\\text{MPX}}) = 2(75 + 53)\\text{ kHz} = 256\\text{ kHz}\\;(\\text{practical 99\\% power fits } \\le 200\\text{ kHz IF})',
    },
  ],
  visualExplanationNote:
    'Simulation Gap & Active Links: Explore wideband FM modulation (Δf, Carson bandwidth, and audio recovery) in the embedded bench below, run the Interactive Lab’s Radio Broadcasting Experiment for AM vs. FM station switching and SNR/threshold curves, and test 75 µs Pre/De-Emphasis in Chapter 4 Part 3. Note: MogedLab does not yet simulate the 19 kHz pilot / 38 kHz DSB-SC FM stereo multiplex decoder separately.',
  simulation: {
    id: 'sim-ch3-broadcast-rx',
    title: 'FM Broadcast Modulation & Discriminator Recovery Bench',
    description:
      'Inspect wideband FM spectra, channel bandwidth, and AWGN discriminator recovery; pair with the Radio Broadcasting Lab Experiment.',
    presetMode: 'fm-modulation',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'fm',
      demodulationScheme: 'quadrature-fm',
      modulationIndex: 5.0,
      carrierFreqHz: 640,
      awgnEnabled: true,
      snrDb: 18,
    },
  },
  practicalApplications: [
    {
      system: 'Commercial AM/FM Car Head-Units with RDS & Stereo Blend',
      role: 'Automatically narrows IF bandwidth on weak AM signals and continuously blends FM stereo (L−R) back toward mono (L+R) when RF SNR drops, trading separation for quietness.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch3-6a',
      title: 'AM vs. FM Broadcast Image Frequency Comparison',
      problemStatement:
        'Compare high-side LO tuning and image frequencies for (a) an AM broadcast station at 710 kHz (f_IF = 455 kHz) and (b) an FM broadcast station at 101.1 MHz (f_IF = 10.7 MHz). Verify why FM cannot use 455 kHz IF.',
      given: ['AM: fc = 710 kHz, f_IF = 455 kHz', 'FM: fc = 101.1 MHz, f_IF = 10.7 MHz'],
      steps: [
        {
          label: 'AM Broadcast (f_IF = 455 kHz)',
          mathLatex: 'f_{\\text{LO,AM}} = 710 + 455 = 1165\\text{ kHz}, \\qquad f_{\\text{image,AM}} = 710 + 910 = 1620\\text{ kHz}',
          explanation: 'Image sits 2.28× above fc, readily attenuated by the ferrite-rod AM preselector.',
        },
        {
          label: 'FM Broadcast (f_IF = 10.7 MHz vs. hypothetical 455 kHz)',
          mathLatex: 'f_{\\text{LO,FM}} = 101.1 + 10.7 = 111.8\\text{ MHz}, \\quad f_{\\text{image,FM}} = 101.1 + 21.4 = 122.5\\text{ MHz}',
          explanation: 'With 10.7 MHz IF, the image lands at 122.5 MHz (far outside 88–108 MHz); with 455 kHz IF it would land at 102.01 MHz (an adjacent FM station!).',
        },
      ],
      finalAnswer: 'AM image = 1620 kHz; FM image = 122.5 MHz (safely above 108 MHz thanks to 10.7 MHz IF).',
    },
    {
      id: 'ex-ch3-6b',
      title: 'FM Stereo Multiplex Matrixing Verification',
      problemStatement:
        'At instant t0, Left audio is L = +0.8 V and Right audio is R = −0.2 V. Compute the L+R mono value, the L−R difference value, and verify that the stereo matrix recovers L and R accurately.',
      given: ['L = +0.8 V', 'R = −0.2 V'],
      steps: [
        {
          label: 'Form transmitter sum and difference baseband signals',
          mathLatex: '\\frac{L+R}{2} = \\frac{0.8 - 0.2}{2} = +0.3\\text{ V}, \\qquad \\frac{L-R}{2} = \\frac{0.8 - (-0.2)}{2} = +0.5\\text{ V}',
          explanation: 'Mono listeners hear +0.3 V; the 38 kHz DSB-SC branch carries +0.5 V.',
        },
        {
          label: 'Reconstruct Left and Right channels in receiver matrix',
          mathLatex: '\\hat{L} = 0.3 + 0.5 = +0.8\\text{ V}, \\qquad \\hat{R} = 0.3 - 0.5 = -0.2\\text{ V}',
          explanation: 'Exact recovery when the 38 kHz coherent carrier is phase-locked to the 19 kHz pilot.',
        },
      ],
      finalAnswer: 'Mono plays +0.3 V (L+R)/2; stereo matrix recovers L = +0.8 V and R = −0.2 V.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch3-6',
      myth: 'FM Stereo transmits Left audio on the lower sideband and Right audio on the upper sideband.',
      reality:
        'Transmitting L and R separately would destroy monophonic reception (mono radios would hear only one channel!). Instead, FM stereo sends L+R at baseband (0–15 kHz) and L−R as DSB-SC on 38 kHz so mono radios play L+R naturally.',
      engineeringConsequence:
        'Every stereo broadcast standard (FM radio, analog TV BTSC) relies on sum-and-difference matrixing for backward compatibility.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch3-6',
      prompt:
        'Why do many car FM radios automatically switch from Stereo to Mono on weak fringe stations while AM radios do not have a stereo-noise penalty?',
      hint: 'Compare FM demodulator noise PSD (proportional to f²) at 23–53 kHz vs. 0–15 kHz.',
      solutionSummary:
        'FM output noise power grows parabolically as f², making the 23–53 kHz (L−R) subcarrier ~20 dB noisier than 0–15 kHz (L+R); muting (L−R) immediately restores quiet mono audio.',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch3-6',
      chapterId: 'dc-ch3',
      topicId: 'ch3-topic-6',
      type: 'conceptual',
      prompt:
        'In an FM Stereo multiplex signal, what frequency is the transmitted pilot tone, and how does the receiver recover the suppressed 38 kHz subcarrier for (L−R) DSB-SC demodulation?',
      options: [
        '38 kHz pilot tone; divided by 2 to recover 19 kHz',
        '19 kHz pilot tone; frequency-doubled (×2) to synthesize a coherent 38 kHz carrier',
        '15 kHz pilot tone; filtered directly as an AM carrier',
        '10.7 MHz pilot tone; mixed with the local oscillator',
      ],
      correctIndex: 1,
      explanation:
        'A 19 kHz pilot sits cleanly in the 15–23 kHz guard band and is doubled (×2) in the receiver to regenerate a phase-locked 38 kHz carrier.',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'AM broadcast radios use f_IF = 455 kHz (10 kHz channels, envelope + AGC); FM broadcast radios use f_IF = 10.7 MHz (200 kHz channels, limiter, discriminator/PLL, de-emphasis).',
    'The FM Capture Effect lets a stronger co-channel carrier dominate limiter zero-crossings and suppress weaker interference.',
    'FM Stereo pairs baseband L+R (0–15 kHz), a 19 kHz pilot, and 38 kHz DSB-SC L−R (23–53 kHz) for full mono compatibility.',
  ],
  references: [
    { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    { title: 'Electronic Communications: A Systems Approach', authorOrSource: 'Jeff Beasley & Jonathan Hymer' },
  ],
};
