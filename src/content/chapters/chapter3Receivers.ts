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
    'Click any stage in the Superheterodyne block diagram below (Antenna/RF, RF Preselector, LNA, Mixer, LO, IF Filter, IF Amp, Detector, Baseband Output, or AGC) to inspect time waveforms, spectrum evolution, image-frequency rejection (f_RF ± 2·f_IF), high- vs. low-side LO tuning ratios, and Friis cascaded Noise Figure.',
  simulation: {
    id: 'sim-ch3-superhet-mixer',
    title: 'Superheterodyne Receiver Design & Analysis Simulator',
    description:
      'Analyze multi-station RF preselection, LO injection, real mixing sum/difference products, image-frequency interference, IF filter selectivity, AGC feedback, and cascaded Noise Figure / SFDR.',
    presetMode: 'superhet-receiver-lab',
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
