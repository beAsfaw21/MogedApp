import type { EngineeringComparisonModule } from '../../types/tradeoff';

export const chapters1And2Tradeoffs: EngineeringComparisonModule[] = [
  {
    id: 'cmp-ch1-time-vs-freq',
    chapterId: 'dc-ch1',
    topicIds: ['ch1-topic-1', 'ch1-topic-3'],
    title: 'Time-Domain vs. Frequency-Domain Signal Analysis',
    subtitle:
      'Comparing peak voltage limits, edge timing, harmonic decay, and radio spectrum compliance',
    introduction: {
      overview:
        'Every signal exists at once as a time waveform x(t) and a frequency spectrum X(f). Which view you check first depends on whether your limit is peak voltage and timing in time, or channel width and interference in frequency.',
      problemSolved:
        'Engineers must stop amplifier clipping and clock timing errors in time while keeping radio emissions inside legal frequency bands.',
      whyEngineersChoose:
        'Time plots can hide tiny out-of-band radio spurs, while magnitude spectra hide phase-dependent peak voltage spikes.',
    },
    methods: [
      {
        id: 'time-domain',
        name: 'Time-Domain View x(t)',
        shortLabel: 'Time x(t)',
        color: '#34d399',
        summary: 'Shows instantaneous signal voltage (V) over time (s).',
        equationLatex: 'P_x = \\frac{1}{T_0}\\int_0^{T_0} |x(t)|^2 dt, \\quad V_{\\text{peak}} = \\max_t |x(t)|',
        advantages: [
          'Immediately shows peak voltage, clipping limits, and corner overshoot.',
          'Measures delay, rise time, pulse duty cycle, and timing jitter directly.',
          'Works directly on single bursts without needing a Fast Fourier Transform (FFT) window.',
        ],
        disadvantages: [
          'Cannot easily separate overlapping tones or spot small narrowband interference.',
          'Hides weak high-frequency harmonic tails created by sharp edges.',
        ],
        limitations: [
          'Does not show exact occupied radio bandwidth without converting to frequency.',
        ],
        bestUseCondition:
          'Use the time view when sizing Analog-to-Digital Converter (ADC) voltage range, amplifier peak limits, or digital clock timing.',
        gains: ['Exact peak voltage view', 'Clear edge and timing accuracy'],
        sacrifices: ['Hard to see narrowband interference or channel leakage'],
      },
      {
        id: 'freq-domain',
        name: 'Frequency-Domain View X(f)',
        shortLabel: 'Spectrum X(f)',
        color: '#06b6d4',
        summary: 'Shows how signal power spreads across frequency bins f (Hz) using Fourier analysis.',
        equationLatex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j2\\pi f t}\\,dt',
        advantages: [
          'Turns complicated time filtering into simple multiplication Y(f) = X(f)·H(f).',
          'Reveals harmonics, unwanted spurs, carrier leakage, and the thermal noise floor N0 directly.',
          'Essential for checking FCC/ITU channel limits and neighbor-channel interference.',
        ],
        disadvantages: [
          'Magnitude plots |X(f)| leave out phase alignment, hiding true time-domain peak voltages.',
          'Short FFT windows can leak energy into nearby bins unless smoothed with a window.',
        ],
        limitations: [
          'One global FFT hides the exact moment in time when a short glitch happened.',
        ],
        bestUseCondition:
          'Use the frequency view when designing bandpass filters, spacing channels, finding unwanted harmonics, or calculating noise power N0 B.',
        gains: ['Clear bandwidth & interference view', 'Simple filter multiplication math'],
        sacrifices: ['No exact glitch timestamps; hides crest factor from |X(f)| alone'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'What You See First',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'time-domain': 'Peak voltage, rise time, pulse width τ, overshoot',
          'freq-domain': 'Bandwidth, harmonic spacing, noise floor N0/2, nulls',
        },
        engineeringInsight: 'Check time for peak voltages; check frequency for interference rules.',
      },
      {
        parameter: 'Linear Filter Math',
        unitOrBasis: 'Calculation Type',
        isQualitative: true,
        values: {
          'time-domain': 'Time convolution integral x(t) * h(t)',
          'freq-domain': 'Simple multiplication X(f) · H(f)',
        },
        engineeringInsight: 'Multi-stage filters are much easier to compute in frequency.',
      },
      {
        parameter: 'Finding Short Glitches',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'time-domain': 'Shows exact time t0 of spikes or drops',
          'freq-domain': 'Spread thinly across all frequencies',
        },
        engineeringInsight: 'Use an oscilloscope to catch glitches and a spectrum analyzer to hunt spurs.',
      },
      {
        parameter: 'Bandwidth Measurement',
        unitOrBasis: 'Hz / Power Containment',
        isQualitative: true,
        values: {
          'time-domain': 'Rough estimate (~0.35 / rise time)',
          'freq-domain': 'Direct 98%/99% power bandwidth measurement',
        },
        engineeringInsight: 'Regulatory channel masks always require frequency measurements.',
      },
    ],
    assumptions: [
      'Both views describe the exact same signal and preserve total energy (Parseval’s theorem).',
      'This comparison contrasts two ways to inspect one signal rather than two competing transmitters.',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Time and frequency views are two ways to look at the exact same signal rather than competing modulation methods. You can inspect both side by side in the Topic Simulation above or the Interactive Laboratory.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-1',
        title: 'Finding Radio Interference from a Microcontroller Clock',
        scenarioPrompt:
          'A microcontroller circuit passes 3.3 V digital voltage checks, yet a nearby 433 MHz radio receiver suffers heavy interference. Which view finds the hidden cause and guides the filter fix?',
        constraints: [
          'Power rail is clean at 3.3 V with little visible overshoot.',
          'High-order odd clock harmonics near 433 MHz must be measured in dBm.',
          'A filter cutoff frequency needs to be verified.',
        ],
        options: [
          {
            methodId: 'time-domain',
            label: 'Time-Domain Oscilloscope Check Only',
            quickSummary: 'Look at the 0–3.3 V clock square wave and edge speed.',
          },
          {
            methodId: 'freq-domain',
            label: 'Frequency-Domain FFT / Spectrum Analysis',
            quickSummary: 'Measure tiny odd harmonics around 433 MHz and verify filter drop.',
          },
        ],
        recommendedMethodId: 'freq-domain',
        optionFeedback: {
          'time-domain':
            'Looking at 0–3.3 V levels confirms healthy logic, but a −50 dBm (1 mV) spur at 433 MHz is invisible on a 1 V/div time trace.',
          'freq-domain':
            'Correct choice: a logarithmic dBm spectrum plot clearly exposes tiny high-frequency spurs >60 dB below the clock and shows exact filter reduction at 433 MHz.',
        },
        detailedAnalysis:
          'Fast digital edges create 1/n harmonics reaching hundreds of megahertz. A linear time plot hides tiny 1 mV spurs inside a 3.3 V wave, while a log FFT spectrum spots them right away.',
        whenAnotherWins:
          'Switch back to the Time-Domain view if you need to check clock setup/hold margins after slowing down the edges.',
      },
    ],
    references: [
      { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
    ],
  },
  {
    id: 'cmp-ch1-fs-vs-ft',
    chapterId: 'dc-ch1',
    topicIds: ['ch1-topic-2', 'ch1-topic-3'],
    title: 'Fourier Series vs. Fourier Transform (Convergence & Signal Class)',
    subtitle:
      'Comparing discrete harmonics (Square 1/n vs. Triangle 1/n² decay) and continuous frequency transforms',
    introduction: {
      overview:
        'Engineers use Fourier Series for repeating waves and Fourier Transforms for single non-repeating pulses. Waveform smoothness also sets how fast harmonics drop and whether Gibbs corner ringing appears.',
      problemSolved:
        'Knowing how much channel bandwidth is needed to carry a pulse without big overshoot or wasted spectrum.',
      whyEngineersChoose:
        'Sharp square edges decay slowly as 1/n and cause ~8.95% Gibbs overshoot, while smooth triangle or shaped pulses drop rapidly as 1/n².',
    },
    methods: [
      {
        id: 'fourier-series',
        name: 'Fourier Series (Square Wave 1/n Decay)',
        shortLabel: 'Square (1/n)',
        color: '#f472b6',
        summary: 'Discrete harmonic lines at n·f0 shrinking slowly as 1/n because of sharp steps.',
        equationLatex: 'x_{\\text{sq}}(t) = \\frac{4A}{\\pi}\\sum_{k=1}^{N}\\frac{\\sin(2\\pi(2k-1)f_0 t)}{2k-1}',
        advantages: [
          'Describes repeating signals exactly using countable lines c_n.',
          'Ideal for clock power checks and harmonic distortion measurements.',
        ],
        disadvantages: [
          'Sharp jumps cause slow 1/n harmonic decay and ~8.95% Gibbs corner overshoot.',
          'Cannot directly describe a single isolated pulse without sending period T0 → ∞.',
        ],
        limitations: [
          'Only applies directly to repeating waves x(t + T0) = x(t).',
        ],
        bestUseCondition:
          'Use Fourier Series for repeating clocks, switching power converters, and steady multi-tone waves.',
        gains: ['Countable harmonic lines', 'Exact power sum via Parseval’s theorem'],
        sacrifices: ['Not directly suited for non-repeating bursts'],
      },
      {
        id: 'fourier-transform',
        name: 'Fourier Transform / Smooth Triangle (1/n² Decay)',
        shortLabel: 'Triangle / FT (1/n²)',
        color: '#22d3ee',
        summary: 'Continuous spectrum X(f) for non-repeating pulses; smooth shapes drop rapidly as 1/n² or faster.',
        equationLatex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j2\\pi f t}\\,dt, \\quad \\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau)',
        advantages: [
          'Handles isolated packets, radar pulses, and radio waves cleanly.',
          'Smooth edges (triangle or raised-cosine) remove Gibbs ringing and save bandwidth.',
        ],
        disadvantages: [
          'Needs continuous integrals and impulse functions for pure sine waves.',
        ],
        limitations: [
          'Shorter pulses (smaller τ) always spread wider in frequency (~1/τ Hz).',
        ],
        bestUseCondition:
          'Use Fourier Transforms and smooth pulse shaping when sizing channel width for data packets and preventing Inter-Symbol Interference (ISI).',
        gains: ['Universal pulse width rule (B ∝ 1/τ)', 'Fast harmonic roll-off for smooth waves'],
        sacrifices: ['Uses continuous spectral density instead of simple discrete power lines'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Signal Type',
        unitOrBasis: 'Energy vs. Power',
        isQualitative: true,
        values: {
          'fourier-series': 'Repeating signals with finite average power',
          'fourier-transform': 'Non-repeating finite-energy pulses (and periodic waves via impulses)',
        },
        engineeringInsight: 'Repeating signals have average power (W); single bursts have finite energy (J).',
      },
      {
        parameter: 'Spectrum Shape',
        unitOrBasis: 'Frequency Domain',
        isQualitative: true,
        values: {
          'fourier-series': 'Separate vertical lines spaced by Δf = 1/T0',
          'fourier-transform': 'Smooth continuous density X(f) across all f',
        },
        engineeringInsight: 'As repeat period T0 gets infinite, line spacing shrinks to zero and forms a continuous transform.',
      },
      {
        parameter: 'Harmonic Roll-Off vs. Shape',
        unitOrBasis: 'Decay Rate',
        isQualitative: false,
        values: {
          'fourier-series': '1/n (−20 dB/decade) for sharp square edges',
          'fourier-transform': '1/n² (−40 dB/decade) for smooth triangle slopes',
        },
        engineeringInsight: 'Rounding sharp steps cuts out-of-band interference dramatically.',
      },
    ],
    assumptions: [
      'The interactive tool below compares Square (sharp jump) vs. Triangle (smooth slope) harmonic sums at identical A = 1.0 V and harmonic count N.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'fourier-convergence',
      description:
        'Change Fourier Harmonics (N) below to compare Square (1/n) vs. Triangle (1/n²) error, captured power, and Gibbs corner overshoot.',
      controls: ['harmonicsCount', 'messageFreqHz'],
      defaultConditions: {
        harmonicsCount: 7,
        messageFreqHz: 32,
      },
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-2',
        title: 'Sending Serial Data Over a Bandwidth-Limited Wire',
        scenarioPrompt:
          'You are sending 10 kbps serial data down a wire that cuts off above 30 kHz (the 3rd harmonic). Should you transmit sharp rectangular pulses or smoothed continuous slopes?',
        constraints: [
          'Wire passes harmonics cleanly only up to 30 kHz.',
          'Corner overshoot above +10% can false-trigger the receiver.',
        ],
        options: [
          {
            methodId: 'fourier-series',
            label: 'Unfiltered Sharp Square Pulses',
            quickSummary: 'Keep sharp vertical steps.',
          },
          {
            methodId: 'fourier-transform',
            label: 'Smooth Slope / Shaped Pulses',
            quickSummary: 'Remove sharp jumps for fast 1/n²+ harmonic decay.',
          },
        ],
        recommendedMethodId: 'fourier-transform',
        optionFeedback: {
          'fourier-series':
            'Cutting off a sharp square wave at the 3rd harmonic leaves ~10% power behind and creates ~9% Gibbs overshoot near every edge.',
          'fourier-transform':
            'Correct choice: smooth slopes pack ~98.6% of power inside the fundamental and prevent Gibbs overshoot.',
        },
        detailedAnalysis:
          'Any wave with a sudden jump cannot drop faster than 1/n, forcing ~8.95% Gibbs overshoot after sharp filtering. Smoothing transitions raises decay to 1/n² or better so a 30 kHz wire carries the signal cleanly.',
        whenAnotherWins:
          'Sharp square waves work well inside short on-chip clock lines where distances are tiny and crisp voltage switches are needed.',
      },
    ],
    references: [
      { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
    ],
  },
  {
    id: 'cmp-ch1-real-vs-complex',
    chapterId: 'dc-ch1',
    topicIds: ['ch1-topic-4'],
    title: 'Real Passband Signals vs. Complex Baseband I/Q Representation',
    subtitle:
      'Comparing physical Radio Frequency (RF) waves against analytic Hilbert signals and In-Phase / Quadrature (I/Q) baseband processing',
    introduction: {
      overview:
        'Antennas radiate real voltage waves s(t), yet almost every Software-Defined Radio (SDR) computes with complex baseband pairs I(t) + jQ(t). Comparing the two shows why I/Q processing is standard across modern wireless hardware.',
      problemSolved:
        'Digitizing gigahertz radio carriers directly would require impossibly fast Analog-to-Digital Converters (ADCs); complex baseband cuts the needed sample rate by 100× or more.',
      whyEngineersChoose:
        'Real signals belong at the antenna, while complex I/Q handles amplitude, phase, and frequency modulation cleanly at low baseband speeds.',
    },
    methods: [
      {
        id: 'real-passband',
        name: 'Real Passband Signal s(t)',
        shortLabel: 'Real RF s(t)',
        color: '#60a5fa',
        summary: 'Single real wave vibrating fast around carrier fc ± B/2 with mirror-image negative frequencies.',
        equationLatex: 's(t) = A(t)\\cos\\big(2\\pi f_c t + \\theta(t)\\big)',
        advantages: [
          'Matches the physical voltage right on the antenna or cable.',
          'Needs only one converter channel if sampled fast enough above RF Nyquist (fs > 2(fc + B/2)).',
        ],
        disadvantages: [
          'Sample rate scales with carrier fc (often gigahertz), making direct digitization costly.',
          'Symmetric negative frequencies copy positive frequencies and hinder single-sideband separation.',
        ],
        limitations: [
          'Cannot read envelope A(t) or phase θ(t) from one single sample without a Hilbert filter.',
        ],
        bestUseCondition:
          'Use real passband waves at the physical radio front-end (amplifiers, antennas) or low-MHz direct-sampling stages.',
        gains: ['One physical wire', 'Matches actual antenna voltage'],
        sacrifices: ['Very high GHz sample rates', 'Harder to separate amplitude and phase'],
      },
      {
        id: 'complex-iq',
        name: 'Analytic / Complex Baseband I(t) + jQ(t)',
        shortLabel: 'Complex I/Q',
        color: '#a78bfa',
        summary: 'Two slow baseband channels—In-Phase I(t) and Quadrature Q(t)—shifted down from fc.',
        equationLatex: '\\tilde{z}(t) = I(t) + jQ(t), \\qquad s(t) = \\text{Re}\\{\\tilde{z}(t)e^{j2\\pi f_c t}\\}',
        advantages: [
          'Separates the slow message from the fast carrier spin exp(j2πfc t).',
          'Baseband converters only need fs > B per branch whether fc is 1 MHz or 28 GHz.',
          'Handles Single-Sideband (SSB), Quadrature Amplitude Modulation (QAM), and quadrature FM cleanly.',
        ],
        disadvantages: [
          'Needs matched I and Q mixers/converters; any mismatch leaks an unwanted mirror image.',
        ],
        limitations: [
          'Small DC offsets in I or Q create a leftover carrier spike at center frequency fc.',
        ],
        bestUseCondition:
          'Use complex I/Q inside SDRs, cellular modems, link simulators, and multi-carrier QAM/OFDM systems.',
        gains: ['Slow carrier-free DSP speed', 'Easy envelope, phase, and SSB separation'],
        sacrifices: ['Needs careful gain and 90° balance between I and Q'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Minimum Nyquist Sample Rate',
        unitOrBasis: 'Samples / sec',
        isQualitative: true,
        values: {
          'real-passband': 'fs > 2(fc + B/2) (scales with GHz carrier)',
          'complex-iq': 'fs > B per I and Q branch (scales only with signal width)',
        },
        engineeringInsight: 'At fc = 2.4 GHz and B = 20 MHz, complex I/Q samples over 200× slower than direct RF.',
      },
      {
        parameter: 'Negative Frequencies',
        unitOrBasis: 'Spectrum Symmetry',
        isQualitative: true,
        values: {
          'real-passband': 'Symmetric mirror S(−f) = S*(f)',
          'complex-iq': 'One-sided analytic signal z(t) has Z(f) = 0 for f < 0',
        },
        engineeringInsight: 'Asymmetric I/Q spectra make SSB sideband selection easy without razor-sharp filters.',
      },
      {
        parameter: 'Hardware Paths',
        unitOrBasis: 'Converters / Mixers',
        isQualitative: false,
        values: {
          'real-passband': '1 RF path',
          'complex-iq': '2 orthogonal paths (I and Q)',
        },
        engineeringInsight: 'I/Q requires matched 90° splitters to avoid mirror image leakage.',
      },
    ],
    assumptions: [
      'Signal bandwidth B is smaller than twice the carrier frequency (B/2 < fc).',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Real passband and complex I/Q describe the exact same radio signal in two ways. Inspect both simultaneously on the Oscilloscope and I/Q Phasor charts in the Interactive Laboratory.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-3',
        title: 'Building a 5.8 GHz 40 MHz-Wide SDR Receiver',
        scenarioPrompt:
          'You need to digitize a 40 MHz wireless channel at 5.8 GHz using affordable FPGA Analog-to-Digital Converters (under 100 MSPS). Which setup makes digital processing possible?',
        constraints: [
          'Available dual ADCs top out at 80 million samples per second (MSPS).',
          'Software must demodulate SSB, FM, and future QAM constellations.',
        ],
        options: [
          {
            methodId: 'real-passband',
            label: 'Direct Real RF Sampling at 5.8 GHz',
            quickSummary: 'Sample the antenna signal directly above 11.6 GSPS.',
          },
          {
            methodId: 'complex-iq',
            label: 'Quadrature Down-Conversion to Baseband I/Q',
            quickSummary: 'Mix 5.8 GHz down with 90° oscillators and sample I(t) & Q(t) at ~50 MSPS.',
          },
        ],
        recommendedMethodId: 'complex-iq',
        optionFeedback: {
          'real-passband':
            'Sampling a 5.8 GHz carrier directly above Nyquist requires >11.6 GSPS converters—far too expensive and power-hungry.',
          'complex-iq':
            'Correct choice: mixing down to complex I/Q shifts the 40 MHz channel around 0 Hz, where 50–80 MSPS ADCs capture everything cleanly.',
        },
        detailedAnalysis:
          'Complex I/Q drops the required sample rate from 2(fc + B/2) down to B per channel while giving software direct access to amplitude and phase.',
        whenAnotherWins:
          'For lower frequencies (< 30 MHz), fast 100 MSPS ADCs can sample the real antenna signal directly without analog I/Q mixers.',
      },
    ],
    references: [
      { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    ],
  },
  {
    id: 'cmp-ch2-am-vs-dsbsc',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-1'],
    title: 'Conventional AM vs. DSB-SC',
    subtitle:
      'Comparing carrier power cost, simple diode reception, over-modulation distortion, and coherent efficiency',
    introduction: {
      overview:
        'Conventional Amplitude Modulation (AM) and Double-Sideband Suppressed-Carrier (DSB-SC) take the exact same 2W bandwidth, yet make opposite design choices: Conventional AM spends most of its power on a carrier so receivers stay cheap, while DSB-SC puts 100% of power into the message.',
      problemSolved:
        'Deciding whether saving transmitter battery power or keeping receiver hardware ultra-simple matters more for your system.',
      whyEngineersChoose:
        'At μ = 0.8, Conventional AM puts 75.8% of power into a plain carrier wave; DSB-SC recovers all of that power if the receiver can track carrier phase.',
    },
    methods: [
      {
        id: 'am',
        name: 'Conventional AM (Full Carrier + Envelope Rx)',
        shortLabel: 'Conventional AM',
        color: '#06b6d4',
        summary: 'Sends Ac[1 + μ·m_norm(t)]cos(ωct) for low-cost diode envelope detection.',
        equationLatex: 's_{\\text{AM}}(t) = A_c[1 + \\mu m_n(t)]\\cos(\\omega_c t), \\quad \\eta = \\frac{\\mu^2}{2+\\mu^2} \\le 33.3\\%',
        advantages: [
          'Works with cheap passive diode + RC envelope detectors without oscillators.',
          'Great for one-to-many broadcasting where millions of simple receivers listen to one big transmitter.',
        ],
        disadvantages: [
          'At least 66.7% of single-tone power (often >85% for speech) is spent on the carrier.',
          'Envelope flips and distorts badly if modulation index μ goes above 1.0.',
        ],
        limitations: [
          'Higher peak voltage Ac(1 + μ) pushes transmitter amplifiers harder.',
        ],
        bestUseCondition:
          'Pick Conventional AM when there are many low-cost receivers and transmitter electricity is cheap.',
        gains: ['Very cheap diode receiver', 'Needs no carrier phase lock'],
        sacrifices: ['≥ 66.7% power spent on carrier', 'Distorts above μ = 1'],
        simulationPreset: {
          modulation: 'am',
          demodulation: 'envelope',
        },
      },
      {
        id: 'dsb-sc',
        name: 'DSB-SC (Suppressed Carrier + Coherent Rx)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: 'Sends Ac·m_norm(t)cos(ωct), putting 100% of radio power into useful sidebands.',
        equationLatex: 's_{\\text{DSB-SC}}(t) = A_c m_n(t)\\cos(\\omega_c t), \\quad \\eta = 100\\%',
        advantages: [
          '100% power efficiency—zero energy spent on an empty carrier.',
          'No μ ≤ 1 ceiling; gives much better Signal-to-Noise Ratio (SNR) per watt.',
        ],
        disadvantages: [
          'Breaks diode envelope detectors because carrier phase flips 180° at zero crossings.',
          'Needs a Local Oscillator (LO) locked tightly in frequency and phase (Δφ ≈ 0°).',
        ],
        limitations: [
          'Signal drops to zero if receiver oscillator phase drifts by 90°.',
        ],
        bestUseCondition:
          'Pick DSB-SC for battery-powered or point-to-point links where the receiver can afford carrier synchronization.',
        gains: ['100% power efficiency', 'No μ ≤ 1 limit', '+4.8 dB+ better SNR per watt'],
        sacrifices: ['Needs Costas loop / coherent sync', 'Drops if LO phase drifts'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Occupied Bandwidth',
        unitOrBasis: 'Hz (Baseband W)',
        values: { am: '2 W', 'dsb-sc': '2 W' },
        engineeringInsight: 'Both send symmetric upper and lower sidebands.',
      },
      {
        parameter: 'Power Efficiency η (Single Tone)',
        unitOrBasis: '% Useful Sideband Power',
        values: { am: 'μ²/(2 + μ²) ≤ 33.3%', 'dsb-sc': '100%' },
        engineeringInsight: 'DSB-SC removes the carrier completely, saving 67–90% of power.',
      },
      {
        parameter: 'Receiver Circuit',
        unitOrBasis: 'Hardware Complexity',
        isQualitative: true,
        values: {
          am: 'Simple Diode + RC Envelope Detector',
          'dsb-sc': 'Coherent Mixer + Carrier Sync (Costas Loop / PLL)',
        },
        engineeringInsight: 'Conventional AM puts the work on the transmitter; DSB-SC puts it on the receiver.',
      },
      {
        parameter: 'Over-Modulation Limit',
        unitOrBasis: 'Modulation Index',
        isQualitative: true,
        values: {
          am: 'Must keep μ ≤ 1.0 for envelope Rx',
          'dsb-sc': 'No μ ≤ 1 limit',
        },
        engineeringInsight: 'Push μ = 1.4 below to watch AM SINAD drop while DSB-SC stays clean.',
      },
    ],
    assumptions: [
      'Both methods use the exact same message wave, height Am = 1.0 V, carrier Ac = 1.0 V, and identical Additive White Gaussian Noise (AWGN).',
      'Efficiency formulas use a pure sine-tone message.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'am-vs-dsbsc',
      description:
        'Change AM Modulation Index (μ) and Channel SNR below to compare Carrier Power, Efficiency η, Peak Voltage, and Output SINAD side by side.',
      controls: ['amModulationIndex', 'snrDb', 'messageFreqHz'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        amModulationIndex: 0.8,
        awgnEnabled: true,
        snrDb: 18,
      },
      showSnrSweep: true,
    },
    decisionScenarios: [
      {
        id: 'scen-ch2-1',
        title: 'Solar Remote Weather Sensor vs. Public Radio Broadcast',
        scenarioPrompt:
          'You are building a tiny solar-powered sensor link on a strict 25 mW power budget sending readings back to one mains-powered base station. Which modulation saves the most battery power?',
        constraints: [
          'Sensor solar power is strictly limited; every milliwatt matters.',
          'Only one AC-powered base station receiver is needed.',
          'Available channel easily fits 2W bandwidth.',
        ],
        options: [
          {
            methodId: 'am',
            label: 'Conventional AM (μ = 0.7)',
            quickSummary: 'Keep the carrier for a simple diode detector at the base station.',
          },
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC with Coherent Base Station Rx',
            quickSummary: 'Drop the carrier so 100% of 25 mW carries sensor data.',
          },
        ],
        recommendedMethodId: 'dsb-sc',
        optionFeedback: {
          am: 'At μ = 0.7, Conventional AM wastes 80.3% of the sensor’s tiny 25 mW battery on the carrier just to simplify a wall-powered receiver.',
          'dsb-sc':
            'Correct choice: DSB-SC puts all 25 mW into the sidebands, giving over 5× stronger message signal at the base station without draining the battery.',
        },
        detailedAnalysis:
          'With one wall-powered receiver and a battery-limited sensor, moving synchronization work to the base station saves +7.1 dB of power (at μ = 0.7).',
        whenAnotherWins:
          'If you instead broadcast weather alerts from a tall radio tower to 500,000 cheap handheld radios, Conventional AM wins because cheap diode receivers keep total system cost low.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch2-dsbsc-vs-ssb-vsb',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-2'],
    title: 'DSB-SC vs. SSB vs. VSB',
    subtitle:
      'Balancing bandwidth savings (W vs. 2W), low-frequency signal accuracy, and sideband filter difficulty',
    introduction: {
      overview:
        'Once the carrier is removed, you still choose between sending both identical sidebands (DSB-SC), only one sideband (Single-Sideband, SSB), or one full sideband plus a small leftover sliver (Vestigial Sideband, VSB).',
      problemSolved:
        'Fitting as many independent channels as possible into crowded radio bands without distorting slow signals near 0 Hz.',
      whyEngineersChoose:
        'SSB cuts bandwidth in half (W) but struggles near 0 Hz; DSB-SC keeps simpler modulators at 2W; VSB solves the 0 Hz problem for television video.',
    },
    methods: [
      {
        id: 'dsb-sc',
        name: 'DSB-SC (Double-Sideband Suppressed-Carrier)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: 'Sends both sidebands (2W) using one simple balanced mixer without sharp filters.',
        equationLatex: 's_{\\text{DSB}}(t) = A_c m_n(t)\\cos(\\omega_c t), \\quad B = 2W',
        advantages: [
          'Simplest suppressed-carrier transmitter—no 90° Hilbert network or razor-sharp crystal filter.',
          'Carries DC and very slow signals down to 0 Hz cleanly.',
        ],
        disadvantages: [
          'Uses twice the minimum radio width (2W) by sending two identical sidebands.',
        ],
        limitations: [
          'Fits half as many voice channels in a band compared to SSB.',
        ],
        bestUseCondition:
          'Pick DSB-SC when simple hardware matters or when quadrature multiplexing will reuse the spectrum.',
        gains: ['Simple transmitter', 'Clean 0 Hz DC support'],
        sacrifices: ['Takes 2W bandwidth'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
      {
        id: 'ssb-usb',
        name: 'SSB (Single-Sideband USB/LSB)',
        shortLabel: 'SSB-USB',
        color: '#a78bfa',
        summary: 'Removes both the carrier and one sideband to hit minimum bandwidth W.',
        equationLatex: 's_{\\text{USB}}(t) = A_c[m_n(t)\\cos\\omega_c t - \\hat{m}_n(t)\\sin\\omega_c t], \\quad B = W',
        advantages: [
          'Uses the smallest possible analog bandwidth B = W (saves 50% over AM/DSB-SC).',
          '100% power efficiency and resists selective fading between sidebands.',
        ],
        disadvantages: [
          'Needs accurate 90° Hilbert phase networks or very sharp bandpass filters.',
          'Struggles with messages containing strong DC or slow components near 0 Hz.',
        ],
        limitations: [
          'Receiver frequency error Δf shifts audio pitch.',
        ],
        bestUseCondition:
          'Pick SSB when spectrum is scarce and the signal naturally has a gap near 0 Hz (like 300–3400 Hz voice).',
        gains: ['Half the RF bandwidth (B = W)', '100% power efficiency'],
        sacrifices: ['Harder Hilbert/filter hardware', 'Weak near 0 Hz'],
        simulationPreset: {
          modulation: 'ssb-usb',
          demodulation: 'coherent',
        },
      },
      {
        id: 'vsb-analytical',
        name: 'VSB (Vestigial Sideband — Analytical Benchmark)',
        shortLabel: 'VSB (W + fv)',
        color: '#f59e0b',
        summary: 'Sends one full sideband plus a small shaped sliver fv across fc for signals with DC.',
        equationLatex: 'H(f_c+f)+H(f_c-f)=1 \\;(|f|\\le f_v), \\quad B = W + f_v',
        advantages: [
          'Preserves DC and slow frequencies cleanly without impossible brick-wall filters.',
          'Uses far less bandwidth than DSB-SC (W + fv instead of 2W).',
        ],
        disadvantages: [
          'Needs a carefully shaped odd-symmetric vestige filter around fc.',
        ],
        limitations: [
          'Uses fv more bandwidth than pure SSB.',
        ],
        bestUseCondition:
          'Pick VSB for television video and broadband signals rich in slow 0 Hz components.',
        gains: ['Clean DC/low-frequency recovery', 'Close to SSB bandwidth savings'],
        sacrifices: ['Slightly wider than SSB by fv', 'Careful filter shaping'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Occupied Bandwidth',
        unitOrBasis: 'Hz',
        values: {
          'dsb-sc': '2 W',
          'ssb-usb': 'W (Smallest)',
          'vsb-analytical': 'W + fv (about 1.15–1.25 W)',
        },
        engineeringInsight: 'SSB saves 50% spectrum; VSB saves ~35–45% while keeping 0 Hz signals intact.',
      },
      {
        parameter: '0 Hz & Low-Frequency Support',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'dsb-sc': 'Full support down to 0 Hz',
          'ssb-usb': 'Poor (needs a gap near 0 Hz)',
          'vsb-analytical': 'Exact via symmetric vestige',
        },
        engineeringInsight: 'Human voice starts around 300 Hz (great for SSB); video starts at 0 Hz (needs VSB).',
      },
      {
        parameter: 'Ideal AWGN Figure of Merit',
        unitOrBasis: 'SNR_O / γ',
        values: {
          'dsb-sc': '1.0',
          'ssb-usb': '1.0',
          'vsb-analytical': '≈ 1.0 (coherent, tiny vestige noise)',
        },
        engineeringInsight: 'At equal received power SR, DSB-SC and SSB reach the exact same ideal SNR.',
      },
    ],
    assumptions: [
      'The live simulator compares DSB-SC vs. SSB-USB directly (while VSB filter condition H(fc+f)+H(fc-f)=1 is evaluated in the table).',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'dsbsc-vs-ssb',
      description:
        'Compare DSB-SC (2fm width) against Hilbert SSB-USB (fm width) in the live frequency chart and SNR meters.',
      controls: ['messageFreqHz', 'snrDb', 'loPhaseErrorDeg'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 64,
        awgnEnabled: true,
        snrDb: 20,
        loPhaseErrorDeg: 0,
      },
    },
    decisionScenarios: [
      {
        id: 'scen-ch2-2',
        title: 'Packing Maritime Voice Radio Into 3 kHz Channels',
        scenarioPrompt:
          'You are upgrading a crowded long-range maritime voice radio system restricted to 3 kHz channels (speech runs 300–3000 Hz) on tight battery power. Which scheme fits best?',
        constraints: [
          'Channel spacing is strictly 3 kHz (W = 3 kHz max).',
          'Speech starts at 300 Hz, leaving a natural 0–300 Hz transition gap.',
          'High battery efficiency improves range.',
        ],
        options: [
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC',
            quickSummary: '100% power efficiency, 6 kHz width.',
          },
          {
            methodId: 'ssb-usb',
            label: 'SSB-USB (Single Sideband)',
            quickSummary: '100% power efficiency, 3 kHz width.',
          },
          {
            methodId: 'vsb-analytical',
            label: 'VSB (Vestigial Sideband)',
            quickSummary: 'Protects 0 Hz DC at the cost of extra width.',
          },
        ],
        recommendedMethodId: 'ssb-usb',
        optionFeedback: {
          'dsb-sc': 'DSB-SC takes 2W = 6 kHz, spilling outside the strict 3 kHz maritime channel.',
          'ssb-usb':
            'Correct choice: SSB fits the 3 kHz voice band cleanly inside 3 kHz at 100% power efficiency, and the 0–300 Hz voice gap makes sideband filtering practical.',
          'vsb-analytical':
            'VSB adds extra vestige width above 3 kHz that voice radio does not need.',
        },
        detailedAnalysis:
          'Speech starting above 300 Hz pairs naturally with SSB: zero wasted carrier, half the width of AM/DSB-SC, and immunity to uneven fading across sidebands.',
        whenAnotherWins:
          'Pick VSB for television video (which carries essential 0–60 Hz sync pulses), or DSB-SC when bandwidth is plentiful and transmitter cost must stay minimal.',
      },
    ],
    references: [
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
  {
    id: 'cmp-ch2-env-vs-coh',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-3', 'ch2-topic-4'],
    title: 'Envelope Detection vs. Coherent Detection',
    subtitle:
      'Comparing simple receiver hardware, suppressed-carrier support, over-modulation tolerance, and Local Oscillator (LO) phase sensitivity',
    introduction: {
      overview:
        'Inside the receiver, designers choose between simple Envelope Detection (tracing wave height |z(t)| with a diode) and Coherent Detection (mixing with a phase-locked local sine wave).',
      problemSolved:
        'Balancing receiver circuit simplicity against clean recovery when carriers are suppressed, over-modulated, or noisy.',
      whyEngineersChoose:
        'Envelope detectors distort DSB-SC/SSB and μ > 1 AM, while Coherent detectors recover all linear schemes cleanly as long as LO phase stays aligned.',
    },
    methods: [
      {
        id: 'am-env',
        name: 'Envelope Detector (on Conventional AM)',
        shortLabel: 'AM + Envelope',
        color: '#f59e0b',
        summary: 'Diode + RC circuit following |1 + μ·m(t)| with zero carrier sync.',
        equationLatex: '\\hat{m}_{\\text{env}}(t) \\propto |1 + \\mu m_n(t)| - 1, \\quad \\frac{1}{f_c} \\ll RC \\ll \\frac{1}{W}',
        advantages: [
          'Lowest hardware cost, tiny power draw, and instant startup without Phase-Locked Loop (PLL) wait time.',
          'Completely unaffected by carrier phase drift.',
        ],
        disadvantages: [
          'Folds negative waves upward whenever μ > 1 or the carrier is removed (DSB-SC/SSB).',
          'Noise crushes weak signals quickly when Pre-Detection SNR falls below ~6 dB.',
        ],
        limitations: [
          'Only works cleanly on Conventional AM with μ ≤ 1.0.',
        ],
        bestUseCondition:
          'Pick Envelope Detection for inexpensive broadcast radios running at good SNR with μ ≤ 0.95.',
        gains: ['No local oscillator needed', 'Immune to phase drift'],
        sacrifices: ['Breaks on DSB-SC/SSB', 'Distorts when μ > 1 or SNR is very low'],
        simulationPreset: {
          modulation: 'am',
          demodulation: 'envelope',
        },
      },
      {
        id: 'am-coh',
        name: 'Coherent LO Detector (on Conventional AM)',
        shortLabel: 'AM + Coherent',
        color: '#06b6d4',
        summary: 'Multiplies input by 2 cos(ωct + Δφ) and passes through a baseband Low-Pass Filter (LPF).',
        equationLatex: 'y(t) = A_c[1 + \\mu m_n(t)]\\cos(\\Delta\\phi) \\xrightarrow{\\text{DC block}} \\propto \\mu\\cos(\\Delta\\phi)\\,m_n(t)',
        advantages: [
          'Recovers even over-modulated AM (μ > 1) cleanly without diode folding distortion.',
          'Avoids envelope small-signal suppression when noise is strong.',
        ],
        disadvantages: [
          'Needs carrier phase tracking; phase error Δφ weakens the output by cos(Δφ).',
        ],
        limitations: [
          'Still keeps Conventional AM’s low transmitter efficiency unless paired with DSB-SC/SSB.',
        ],
        bestUseCondition:
          'Pick Coherent AM reception for precision receivers facing heavy selective fading or deep modulation peaks.',
        gains: ['No μ > 1 distortion', 'Steady performance at low SNR'],
        sacrifices: ['Needs PLL carrier tracking', 'Weakens by cos(Δφ)'],
        simulationPreset: {
          modulation: 'am',
          demodulation: 'coherent',
        },
      },
      {
        id: 'dsb-coh',
        name: 'Coherent LO Detector (on DSB-SC)',
        shortLabel: 'DSB-SC + Coherent',
        color: '#34d399',
        summary: 'Best linear AM pairing: 100% transmitter power efficiency plus clean coherent recovery.',
        equationLatex: 'y_{\\text{DSB}}(t) = A_c m_n(t)\\cos(\\Delta\\phi)',
        advantages: [
          'Reaches Figure of Merit = 1.0 (canceling orthogonal sine noise nQ) and 100% Tx efficiency.',
          'No μ > 1 over-modulation distortion.',
        ],
        disadvantages: [
          'Needs a Costas loop or pilot recovery because there is no carrier spike at fc.',
          'Drops to zero at Δφ = 90° phase error.',
        ],
        limitations: [
          'Sensitive to receiver clock phase jitter and Doppler shifts.',
        ],
        bestUseCondition:
          'Pick Coherent DSB-SC when power efficiency and linear noise performance matter most.',
        gains: ['100% Tx efficiency + FoM = 1', 'Clean linear recovery'],
        sacrifices: ['Highest clock-sync sensitivity (zero at 90°)'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Carrier Sync Needed',
        unitOrBasis: 'Phase Tolerance',
        isQualitative: true,
        values: {
          'am-env': 'None (noncoherent)',
          'am-coh': 'Required (scales as cos Δφ)',
          'dsb-coh': 'Required via Costas loop (zero at 90°)',
        },
        engineeringInsight: 'Raise LO Phase Error Δφ below to see Coherent SINAD drop while Envelope stays steady.',
      },
      {
        parameter: 'Over-Modulation Handling (μ > 1)',
        unitOrBasis: 'Distortion Behavior',
        isQualitative: true,
        values: {
          'am-env': 'Folds negative parts upward (heavy distortion)',
          'am-coh': 'Clean linear recovery even at μ = 1.4',
          'dsb-coh': 'No μ limit (100% linear)',
        },
        engineeringInsight: 'Try μ = 1.4 below—AM + Envelope crashes while AM + Coherent stays clean.',
      },
      {
        parameter: 'Weak-Signal Noise Performance',
        unitOrBasis: 'AWGN Behavior',
        isQualitative: true,
        values: {
          'am-env': 'Drops sharply below ~8–10 dB SNR',
          'am-coh': 'Linear down to very low SNR',
          'dsb-coh': 'Linear down to very low SNR (FoM = 1)',
        },
        engineeringInsight: 'Coherent detection avoids envelope noise-mixing distortion.',
      },
    ],
    assumptions: [
      'Synchronized simulation uses identical message, carrier fc = 640 Hz, and AWGN noise across all detectors.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'envelope-vs-coherent',
      description:
        'Test two failure points below: raise AM Index μ > 1.0 to break Envelope Detection, or raise LO Phase Error Δφ toward 90° to weaken Coherent Detection.',
      controls: ['amModulationIndex', 'loPhaseErrorDeg', 'snrDb'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 40,
        amModulationIndex: 1.25,
        loPhaseErrorDeg: 0,
        awgnEnabled: true,
        snrDb: 20,
      },
    },
    decisionScenarios: [
      {
        id: 'scen-ch2-3',
        title: 'Receiving Weak, Faded Shortwave AM Broadcasts',
        scenarioPrompt:
          'A shortwave receiver tunes a distant AM station whose carrier temporarily fades below the sidebands (making effective μ > 1.2) at a weak 8 dB SNR. Which detector keeps speech clear?',
        constraints: [
          'The distant AM transmitter cannot be changed.',
          'Carrier fade creates effective μ > 1.2 at only 8 dB SNR.',
        ],
        options: [
          {
            methodId: 'am-env',
            label: 'Standard Diode Envelope Detector',
            quickSummary: 'Low-cost passive diode + RC circuit.',
          },
          {
            methodId: 'am-coh',
            label: 'Synchronous Coherent AM Detector (PLL)',
            quickSummary: 'Lock local oscillator to average carrier phase and mix synchronously.',
          },
        ],
        recommendedMethodId: 'am-coh',
        optionFeedback: {
          'am-env':
            'When carrier fading makes effective μ > 1, a diode envelope detector folds the wave into harsh distortion and suffers low-SNR suppression.',
          'am-coh':
            'Correct choice: a coherent synchronous detector multiplies by the steady PLL clock, keeping message polarity true even when fading causes μ > 1.',
        },
        detailedAnalysis:
          'Coherent detection treats AM linearly as carrier-plus-sidebands, staying free of distortion at μ > 1 and avoiding envelope threshold noise.',
        whenAnotherWins:
          'For millions of everyday AM radios picking up strong local stations (SNR > 25 dB, μ ≤ 0.9), simple diode detectors win on price and battery life.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
];
