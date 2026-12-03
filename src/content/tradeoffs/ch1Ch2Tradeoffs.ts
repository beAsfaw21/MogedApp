import type { EngineeringComparisonModule } from '../../types/tradeoff';

export const chapters1And2Tradeoffs: EngineeringComparisonModule[] = [
  {
    id: 'cmp-ch1-time-vs-freq',
    chapterId: 'dc-ch1',
    topicIds: ['ch1-topic-1'],
    title: 'Time-Domain vs. Frequency-Domain Signal Analysis',
    subtitle:
      'Evaluating temporal fidelity, peak voltage ratings, harmonic roll-off, and spectral mask compliance',
    introduction: {
      overview:
        'Every physical signal exists simultaneously as a time waveform x(t) and an equivalent spectral distribution X(f). Choosing which representation drives your engineering decision depends on whether constraints live in instantaneous voltage/timing or channel bandwidth/interference.',
      problemSolved:
        'Engineers must prevent amplifier clipping and bit-timing jitter in time while guaranteeing spectral emissions stay inside licensed frequency channels.',
      whyEngineersChoose:
        'Time plots hide subtle harmonic splatter that violates RF emission masks, whereas magnitude spectra omit phase-sensitive peak crest factors.',
    },
    methods: [
      {
        id: 'time-domain',
        name: 'Time-Domain Representation x(t)',
        shortLabel: 'Time x(t)',
        color: '#34d399',
        summary:
          'Plots instantaneous amplitude (V) as a function of time (s). This inverse Fourier transform expression shows how the time-domain signal x(t) is obtained from its Fourier transform X(f).',
        equationLatex: 'x(t) = \\int_{-\\infty}^{\\infty} X(f) e^{j2\\pi f t}\\,df',
        advantages: [
          'Directly reveals peak-to-average power ratio (crest factor), clipping thresholds, and overshoot.',
          'Measures propagation delay, rise time, pulse duty cycle, and timing jitter effortlessly.',
          'Requires zero windowing assumptions for transient single-shot events.',
        ],
        disadvantages: [
          'Cannot visually separate overlapping sinusoids or pinpoint narrowband interference.',
          'Hides out-of-band spectral tails produced by sharp switching edges.',
        ],
        limitations: [
          'Does not reveal occupied RF bandwidth directly without transforming to frequency.',
        ],
        bestUseCondition:
          'Prioritize time-domain analysis when sizing ADC dynamic range, power-amplifier peak voltage limits, or digital clock rise/fall timing margins.',
        gains: ['Exact peak amplitude visibility', 'Causal edge/transition timing accuracy'],
        sacrifices: ['Blindness to frequency-selective fading and adjacent-channel leakage'],
      },
      {
        id: 'freq-domain',
        name: 'Frequency-Domain Representation X(f)',
        shortLabel: 'Spectrum X(f)',
        color: '#06b6d4',
        summary: 'Maps signal energy or power across frequency bins f (Hz) via Fourier analysis.',
        equationLatex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j2\\pi f t}\\,dt',
        advantages: [
          'Turns linear filter convolution y(t) = x(t)*h(t) into simple multiplication Y(f) = X(f)H(f).',
          'Exposes harmonic roll-off, spurious tones, carrier leakage, and noise floor N0 directly.',
          'Essential for verifying FCC/ITU spectral masks and adjacent-channel interference.',
        ],
        disadvantages: [
          'Magnitude spectrum |X(f)| discards phase alignment, obscuring peak voltage waveforms.',
          'Finite-length FFT windows introduce spectral leakage unless properly windowed or coherent.',
        ],
        limitations: [
          'A single global FFT loses exact timestamps of transient bursts unless short-time STFT is used.',
        ],
        bestUseCondition:
          'Prioritize frequency-domain analysis when designing bandpass filters, allocating FDM channels, diagnosing spurious RF harmonics, or computing noise power N0 B.',
        gains: ['Clear channel bandwidth & interference visibility', 'Algebraic LTI filtering analysis'],
        sacrifices: ['Instantaneous time-localization and crest-factor visibility (from |X(f)| alone)'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Primary Engineering Visibility',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'time-domain': 'Peak voltage, rise time, pulse width τ, overshoot',
          'freq-domain': 'Bandwidth, harmonic spacing, noise floor N0/2, nulls',
        },
        engineeringInsight: 'Peak voltage lives in time; interference compliance lives in frequency.',
      },
      {
        parameter: 'LTI Filtering Complexity',
        unitOrBasis: 'Mathematical Operation',
        isQualitative: true,
        values: {
          'time-domain': 'Time convolution integral x(t) * h(t)',
          'freq-domain': 'Pointwise multiplication X(f) · H(f)',
        },
        engineeringInsight: 'Cascaded filters are vastly easier to analyze in frequency.',
      },
      {
        parameter: 'Transient Localization',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'time-domain': 'Exact instant t0 of glitches or discontinuities',
          'freq-domain': 'Spread across all frequencies (phase-encoded)',
        },
        engineeringInsight: 'Use an oscilloscope for glitch hunting and an FFT analyzer for spurs.',
      },
      {
        parameter: 'Bandwidth Estimation Accuracy',
        unitOrBasis: 'Hz / Spectral Containment',
        isQualitative: true,
        values: {
          'time-domain': 'Indirect heuristic (~0.35 / rise time)',
          'freq-domain': 'Direct 98%/99% power containment measurement',
        },
        engineeringInsight: 'Spectral masks always require frequency-domain verification.',
      },
    ],
    assumptions: [
      'Both representations describe the exact same physical signal via Parseval/Rayleigh energy conservation.',
      'This comparison evaluates analytical representation choice rather than competing RF transmitters.',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Time-domain and frequency-domain views are mathematical duals of the exact same signal rather than competing modulation schemes; you can inspect both views simultaneously in the Topic Simulation above or the Interactive Laboratory.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-1',
        title: 'Diagnosing Adjacent-Channel Interference from a Clock Driver',
        scenarioPrompt:
          'A microcontroller board passes 3.3 V logic threshold checks cleanly, yet nearby 433 MHz telemetry receivers experience severe desense. Which domain analysis isolates the root cause and guides the RC/ferrite fix?',
        constraints: [
          'Supply rail is steady at 3.3 V with negligible peak voltage overshoot.',
          'Harmonic spurs near 433 MHz (odd multiples of fast edges) must be quantified in dBm.',
          'A series RC snubber or ferrite filter needs cutoff placement verification.',
        ],
        options: [
          {
            methodId: 'time-domain',
            label: 'Time-Domain Oscilloscope Inspection Only',
            quickSummary: 'Check 0–3.3 V logic levels and rise time on screen.',
          },
          {
            methodId: 'freq-domain',
            label: 'Frequency-Domain FFT / Spectrum Analysis',
            quickSummary: 'Measure high-order odd harmonic amplitudes at 433 MHz and filter attenuation.',
          },
        ],
        recommendedMethodId: 'freq-domain',
        optionFeedback: {
          'time-domain':
            'Viewing 0–3.3 V logic levels in time confirms valid digital thresholds, but -50 dBm RF harmonic leakage at 433 MHz is invisible at 1 V/div vertical scale.',
          'freq-domain':
            'Correct choice: logarithmic dBV/dBm frequency analysis exposes tiny high-order harmonic spurs >60 dB below the clock fundamental and reveals exact filter attenuation at 433 MHz.',
        },
        detailedAnalysis:
          'Sharp digital edges create 1/n harmonic roll-off extending hundreds of megahertz above the clock rate. Because an oscilloscope displays linear volts, a 1 mV spur at 433 MHz disappears completely on a 3.3 V trace, whereas a logarithmic FFT spectrum plot immediately reveals the narrowband harmonic peak.',
        whenAnotherWins:
          'Switch back to Time-Domain analysis if you need to check setup/hold timing margins or verify that slowing edge rise time does not violate digital clock-skew specifications.',
      },
    ],
    references: [
      { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
    ],
  },
  {
    id: 'cmp-ch1-fs-vs-ft',
    chapterId: 'dc-ch1',
    topicIds: [],
    title: 'Fourier Series vs. Fourier Transform (Convergence & Signal Class)',
    subtitle:
      'Comparing discrete harmonic line synthesis (Square vs. Triangle 1/n vs. 1/n² decay) and continuous transforms',
    introduction: {
      overview:
        'Engineers rely on Fourier Series for periodic signals with finite power and Fourier Transforms for finite-energy aperiodic pulses. Moreover, waveform smoothness dictates how fast Fourier series converge and whether Gibbs overshoot persists.',
      problemSolved:
        'Predicting how many harmonics a channel must pass to reconstruct a baseband pulse faithfully without excessive ringing or wasted bandwidth.',
      whyEngineersChoose:
        'Sharp rectangular waveforms force slow 1/n harmonic decay and ~8.95% Gibbs ringing, whereas continuous triangle/raised-cosine shapes converge rapidly as 1/n².',
    },
    methods: [
      {
        id: 'fourier-series',
        name: 'Fourier Series (Square Wave 1/n Decay)',
        shortLabel: 'Square (1/n)',
        color: '#f472b6',
        summary: 'Discrete harmonic lines at n·f0 decaying slowly as 1/n due to jump discontinuities.',
        equationLatex: 'x_{\\text{sq}}(t) = \\frac{4A}{\\pi}\\sum_{k=1}^{N}\\frac{\\sin(2\\pi(2k-1)f_0 t)}{2k-1}',
        advantages: [
          'Exact representation of periodic power signals using countable discrete lines c_n.',
          'Ideal for harmonic distortion (THD) and steady-state clock power calculations.',
        ],
        disadvantages: [
          'Jump discontinuities produce slow 1/n roll-off and persistent ~8.95% Gibbs overshoot.',
          'Cannot directly model isolated single-shot pulses without letting T0 → ∞.',
        ],
        limitations: [
          'Strictly limited to periodic waveforms x(t + T0) = x(t).',
        ],
        bestUseCondition:
          'Use Fourier Series when analyzing periodic clocks, power-converter switching harmonics, or multi-tone steady-state distortion.',
        gains: ['Countable discrete spectrum', 'Exact average power summation via Parseval'],
        sacrifices: ['Cannot model non-periodic bursts directly without windowing'],
      },
      {
        id: 'fourier-transform',
        name: 'Continuous Fourier Transform / Smooth Triangle (1/n² Decay)',
        shortLabel: 'Triangle / FT (1/n²)',
        color: '#22d3ee',
        summary: 'Continuous-frequency integral X(f) handling aperiodic pulses; continuous waveforms decay as 1/n²+.',
        equationLatex: 'X(f) = \\int_{-\\infty}^{\\infty} x(t) e^{-j2\\pi f t}\\,dt, \\quad \\mathcal{F}\\{\\text{rect}(t/\\tau)\\} = \\tau\\,\\text{sinc}(f\\tau)',
        advantages: [
          'Handles isolated aperiodic packets, radar pulses, and modulated carriers universally.',
          'Smooth continuous edges (triangle/raised-cosine) eliminate Gibbs overshoot and compress occupied bandwidth.',
        ],
        disadvantages: [
          'Requires continuous integration and careful handling of Dirac impulses for periodic tones.',
        ],
        limitations: [
          'Short pulses (small τ) inevitably spread continuous energy wide (~1/τ Hz).',
        ],
        bestUseCondition:
          'Use Fourier Transforms and pulse shaping when sizing passband channel bandwidth for aperiodic packets and avoiding inter-symbol interference.',
        gains: ['Universal aperiodic pulse bandwidth law (B ∝ 1/τ)', 'Rapid convergence for smooth shapes'],
        sacrifices: ['Requires continuous spectral density instead of discrete power lines'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Signal Class',
        unitOrBasis: 'Energy vs. Power',
        isQualitative: true,
        values: {
          'fourier-series': 'Periodic finite-power signals',
          'fourier-transform': 'Aperiodic finite-energy pulses (generalized to periodic via δ)',
        },
        engineeringInsight: 'Periodic signals have average power (W); isolated pulses have total energy (J).',
      },
      {
        parameter: 'Spectral Structure',
        unitOrBasis: 'Frequency Domain',
        isQualitative: true,
        values: {
          'fourier-series': 'Discrete spectral lines spaced by Δf = 1/T0',
          'fourier-transform': 'Continuous spectral density X(f) across all f',
        },
        engineeringInsight: 'As period T0 → ∞, line spacing Δf → 0 and series merges into transform.',
      },
      {
        parameter: 'Harmonic Decay vs. Edge Continuity',
        unitOrBasis: 'Roll-off Rate',
        isQualitative: false,
        values: {
          'fourier-series': '1/n (-20 dB/decade) for discontinuous square',
          'fourier-transform': '1/n² (-40 dB/decade) for continuous triangle',
        },
        engineeringInsight: 'Eliminating jump discontinuities cuts high-frequency spectral leakage dramatically.',
      },
    ],
    assumptions: [
      'Interactive convergence panel below compares Square (jump discontinuity) vs. Triangle (continuous slope) partial sums using identical amplitude A = 1.0 V and harmonic count N.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'fourier-convergence',
      description:
        'Vary Fourier Harmonics (N) below to compare Square-wave (1/n) vs. Triangle-wave (1/n²) truncation error, power captured, and Gibbs overshoot.',
      controls: ['harmonicsCount', 'messageFreqHz'],
      defaultConditions: {
        harmonicsCount: 7,
        messageFreqHz: 32,
      },
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-2',
        title: 'Bandlimited Baseband Pulse Shaping Under Tight Spectral Limits',
        scenarioPrompt:
          'You are transmitting a 10 kbps serial signal across a low-pass twisted-pair line limited to 30 kHz. Should you transmit raw rectangular square transitions or smoothed continuous slopes?',
        constraints: [
          'Channel cleanly passes harmonics only up to the 3rd harmonic (30 kHz).',
          'Overshoot ringing above +10% can false-trigger comparator thresholds.',
        ],
        options: [
          {
            methodId: 'fourier-series',
            label: 'Unfiltered Rectangular Square Pulses',
            quickSummary: 'Retain sharp instantaneous vertical edges.',
          },
          {
            methodId: 'fourier-transform',
            label: 'Smooth Slope / Bandwidth-Shaped Pulses',
            quickSummary: 'Eliminate jump discontinuities for 1/n²+ harmonic decay.',
          },
        ],
        recommendedMethodId: 'fourier-transform',
        optionFeedback: {
          'fourier-series':
            'Truncating a raw square wave at the 3rd harmonic leaves ~10% power missing and induces ~9% Gibbs ringing near every transition.',
          'fourier-transform':
            'Correct choice: continuous slopes concentrate ~98.6% of power inside the fundamental and eliminate Gibbs ringing under bandlimited filtering.',
        },
        detailedAnalysis:
          'By Fourier theory, a signal with a step jump cannot roll off faster than 1/n, guaranteeing ~8.95% Gibbs overshoot whenever brick-wall filtered. Smoothing transitions (triangular, Gaussian, or raised-cosine shaping) boosts decay to 1/n² or faster so 30 kHz filtering passes the waveform cleanly.',
        whenAnotherWins:
          'Raw square waveforms are preferred inside short on-chip digital clock trees where noise margin requires crisp vertical switching thresholds and trace lengths are tiny.',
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
      'Comparing RF physical waveforms against Hilbert analytic signals and baseband I/Q DSP pipelines',
    introduction: {
      overview:
        'Antennas radiate strictly real electromagnetic waves s(t), yet almost every modern Software-Defined Radio (SDR) and simulator processes complex baseband pairs I(t) + jQ(t). Comparing these two representations explains why I/Q architectures dominate modern communications.',
      problemSolved:
        'Processing gigahertz RF carriers directly in an ADC/CPU would require tens of gigasamples per second; complex baseband equivalence reduces sampling requirements by orders of magnitude.',
      whyEngineersChoose:
        'Real signals are required at the physical antenna, whereas complex I/Q unifies amplitude, phase, and frequency modulation at low baseband sample rates.',
    },
    methods: [
      {
        id: 'real-passband',
        name: 'Direct Real Passband Signal s(t)',
        shortLabel: 'Real RF s(t)',
        color: '#60a5fa',
        summary: 'Single real-valued voltage oscillating at high carrier fc ± B/2 with Hermitian negative frequencies.',
        equationLatex: 's(t) = A(t)\\cos\\big(2\\pi f_c t + \\theta(t)\\big)',
        advantages: [
          'Directly represents the physical voltage on an antenna, coaxial cable, or oscilloscope probe.',
          'Requires only a single ADC/DAC channel if sampled at RF Nyquist (fs > 2(fc + B/2)).',
        ],
        disadvantages: [
          'Nyquist rate scales with carrier fc (GHz!), making direct digital processing prohibitively expensive.',
          'Negative frequencies duplicate positive-frequency information without helping sideband separation.',
        ],
        limitations: [
          'Cannot isolate instantaneous envelope A(t) or phase θ(t) from a single time instant without Hilbert filtering.',
        ],
        bestUseCondition:
          'Use real passband representations at the physical RF front-end (LNA, PA, antenna) or low-MHz direct-sampling IF stages.',
        gains: ['Single physical wire/port', 'Direct hardware voltage correspondence'],
        sacrifices: ['GHz-scale Nyquist sample rates', 'Mixed amplitude/phase/carrier coupling'],
      },
      {
        id: 'complex-iq',
        name: 'Analytic / Complex Baseband I(t) + jQ(t)',
        shortLabel: 'Complex I/Q',
        color: '#a78bfa',
        summary: 'Two real baseband channels representing slow envelope I(t) and quadrature Q(t) shifted down from fc.',
        equationLatex: '\\tilde{z}(t) = I(t) + jQ(t), \\qquad s(t) = \\text{Re}\\{\\tilde{z}(t)e^{j2\\pi f_c t}\\}',
        advantages: [
          'Decouples slow message modulation from fast RF carrier oscillation exp(j2πfc t).',
          'Baseband ADC/DSP needs only fs > B (complex) regardless of whether fc is 1 MHz or 28 GHz.',
          'Enables exact Single-Sideband cancellation, QAM constellations, and quadrature FM discrimination.',
        ],
        disadvantages: [
          'Requires matched dual I and Q analog mixers/ADCs; amplitude or phase imbalance creates image interference.',
        ],
        limitations: [
          'I/Q DC offset leakage produces an unwanted carrier spur at center frequency fc.',
        ],
        bestUseCondition:
          'Use complex I/Q representation inside SDRs, cellular modems, link simulators, and multi-carrier OFDM/QAM transceivers.',
        gains: ['Carrier-independent DSP rate', 'Direct envelope/phase/SSB separation'],
        sacrifices: ['Dual-channel I/Q hardware calibration complexity'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Minimum Nyquist Sampling Rate',
        unitOrBasis: 'Samples / sec',
        isQualitative: true,
        values: {
          'real-passband': 'fs > 2(fc + B/2) (scales with GHz carrier)',
          'complex-iq': 'fs > B per I and Q branch (scales only with signal BW)',
        },
        engineeringInsight: 'At fc = 2.4 GHz and B = 20 MHz, complex I/Q runs >200× slower than direct RF sampling.',
      },
      {
        parameter: 'Negative Frequency Content',
        unitOrBasis: 'Spectral Symmetry',
        isQualitative: true,
        values: {
          'real-passband': 'Hermitian symmetric S(-f) = S*(f)',
          'complex-iq': 'Asymmetric / single-sided analytic z(t) has Z(f) = 0 for f < 0',
        },
        engineeringInsight: 'Asymmetric I/Q spectra enable SSB sideband selection without sharp bandpass filters.',
      },
      {
        parameter: 'Hardware Channel Count',
        unitOrBasis: 'Converters / Mixers',
        isQualitative: false,
        values: {
          'real-passband': '1 RF path',
          'complex-iq': '2 orthogonal baseband paths (I and Q)',
        },
        engineeringInsight: 'I/Q requires 90° quadrature splitter calibration to prevent image leakage.',
      },
    ],
    assumptions: [
      'Signal is narrowband/bandpass relative to carrier frequency fc > B/2.',
    ],
    interactiveComparison: {
      enabled: false,
      nonInteractiveReason:
        'Real passband and complex I/Q are equivalent mathematical representations of the same RF link; inspect both simultaneously on the Oscilloscope and I/Q Phasor Plot in the Laboratory.',
      comparisonType: 'analytical-only',
      description: '',
      controls: [],
      defaultConditions: {},
    },
    decisionScenarios: [
      {
        id: 'scen-ch1-3',
        title: 'Architecting a 5.8 GHz 40 MHz-Wide SDR Receiver',
        scenarioPrompt:
          'Your team must digitize a 40 MHz wide telemetry channel centered at 5.8 GHz using affordable microcontroller/FPGA ADCs (< 100 MSPS). Which architecture makes DSP feasible?',
        constraints: [
          'Available dual ADCs cap at 80 MSPS.',
          'Demodulator must support SSB, FM, and future QAM constellations in software.',
        ],
        options: [
          {
            methodId: 'real-passband',
            label: 'Direct Real-Valued RF Sampling at 5.8 GHz',
            quickSummary: 'Sample antenna voltage directly at Nyquist > 11.6 GSPS.',
          },
          {
            methodId: 'complex-iq',
            label: 'Quadrature Down-Conversion to Complex Baseband I/Q',
            quickSummary: 'Mix 5.8 GHz down with 90° LO to sample I(t) & Q(t) at ~50 MSPS.',
          },
        ],
        recommendedMethodId: 'complex-iq',
        optionFeedback: {
          'real-passband':
            'Sampling a 5.8 GHz real carrier above Nyquist demands >11.6 GSPS converters—costing orders of magnitude above budget.',
          'complex-iq':
            'Correct choice: complex I/Q down-conversion translates the 40 MHz channel to [-20, +20] MHz around DC, comfortably sampled by affordable 50–80 MSPS ADCs.',
        },
        detailedAnalysis:
          'Complex baseband equivalence shrinks sampling rate from 2(fc + B/2) down to B per branch while exposing instantaneous amplitude, phase, and asymmetric sidebands cleanly to FPGA/DSP code.',
        whenAnotherWins:
          'At HF/low-VHF bands (< 30 MHz), modern 14-bit 100 MSPS ADCs can sample the real RF spectrum directly without analog I/Q mixers, eliminating I/Q imbalance.',
      },
    ],
    references: [
      { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
    ],
  },
  {
    id: 'cmp-ch2-am-vs-dsbsc',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-5'],
    title: 'Conventional AM vs. DSB-SC',
    subtitle:
      'Evaluating carrier power overhead, envelope detector simplicity, over-modulation distortion, and coherent efficiency',
    introduction: {
      overview:
        'Conventional AM and Double-Sideband Suppressed-Carrier (DSB-SC) occupy the exact same 2W bandwidth, yet make opposite engineering bets: Conventional AM invests most of its power in a pilot carrier to keep receivers trivial, whereas DSB-SC puts 100% of power into message sidebands.',
      problemSolved:
        'Deciding whether transmitter battery/PA power or low-cost receiver hardware dominates the overall communication system budget.',
      whyEngineersChoose:
        'At μ = 0.8, Conventional AM spends 75.8% of power on an unmodulated carrier; DSB-SC recovers all of that power at the cost of a phase-locked receiver.',
    },
    methods: [
      {
        id: 'am',
        name: 'Conventional AM (Full Carrier + Envelope Rx)',
        shortLabel: 'Conventional AM',
        color: '#06b6d4',
        summary: 'Transmits Ac[1 + μ m_norm(t)]cos(ωct) for simple noncoherent diode detection.',
        equationLatex: 's_{\\text{AM}}(t) = A_c[1 + \\mu m_n(t)]\\cos(\\omega_c t), \\quad \\eta = \\frac{\\mu^2}{2+\\mu^2} \\le 33.3\\%',
        advantages: [
          'Enables ultra-cheap, passive diode + RC envelope detectors without oscillators or PLLs.',
          'Ideal for one-to-many broadcasting where millions of receivers justify one high-power transmitter.',
        ],
        disadvantages: [
          'At least 66.7% of single-tone transmit power (often >85% for speech) is wasted on the carrier.',
          'Severe envelope-reversal distortion if modulation index μ exceeds 1.0.',
        ],
        limitations: [
          'Higher peak voltage Ac(1 + μ) strains transmitter power-amplifier headroom.',
        ],
        bestUseCondition:
          'Choose Conventional AM when receiver count is huge and receiver cost/simplicity outweighs transmitter electrical power.',
        gains: ['Trivial envelope receiver', 'Zero carrier-phase sync required'],
        sacrifices: ['≥ 66.7% wasted carrier power', 'Over-modulation risk for μ > 1'],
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
        summary: 'Transmits Ac m_norm(t)cos(ωct), dedicating 100% of RF power to information sidebands.',
        equationLatex: 's_{\\text{DSB-SC}}(t) = A_c m_n(t)\\cos(\\omega_c t), \\quad \\eta = 100\\%',
        advantages: [
          '100% modulation power efficiency—no unmodulated carrier overhead.',
          'Zero over-modulation ceiling; higher sideband power improves SNR per transmitted watt.',
        ],
        disadvantages: [
          'Cannot be recovered by diode envelope detectors due to 180° phase flips at zero crossings.',
          'Requires coherent local oscillator locked in frequency and phase (Δφ ≈ 0°).',
        ],
        limitations: [
          'Susceptible to quadrature nulling if receiver LO drifts by 90°.',
        ],
        bestUseCondition:
          'Choose DSB-SC for point-to-point or power-constrained links where receiver synchronization is affordable.',
        gains: ['100% power efficiency', 'No μ ≤ 1 modulation limit', '+4.8 dB+ SNR gain per Tx watt'],
        sacrifices: ['Requires Costas loop / coherent carrier recovery', 'Sensitive to LO phase error'],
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
        engineeringInsight: 'Both transmit symmetrical upper and lower sidebands.',
      },
      {
        parameter: 'Power Efficiency η (Single Tone)',
        unitOrBasis: '% Useful Sideband Power',
        values: { am: 'μ²/(2 + μ²) ≤ 33.3%', 'dsb-sc': '100%' },
        engineeringInsight: 'DSB-SC eliminates the carrier completely, saving 67–90% of power.',
      },
      {
        parameter: 'Demodulator Architecture',
        unitOrBasis: 'Hardware Complexity',
        isQualitative: true,
        values: {
          am: 'Simple Diode + RC Envelope Detector',
          'dsb-sc': 'Coherent Mixer + Carrier Recovery (Costas Loop / PLL)',
        },
        engineeringInsight: 'Conventional AM puts complexity/power at Tx; DSB-SC shifts complexity to Rx.',
      },
      {
        parameter: 'Over-Modulation Ceiling',
        unitOrBasis: 'Modulation Index',
        isQualitative: true,
        values: {
          am: 'Strict μ ≤ 1.0 limit for envelope Rx',
          'dsb-sc': 'No μ ≤ 1 boundary',
        },
        engineeringInsight: 'Push μ = 1.4 in the simulator below to observe AM SINAD collapse while DSB-SC stays clean.',
      },
    ],
    assumptions: [
      'Synchronized simulation compares both schemes using identical baseband waveform, amplitude Am = 1.0 V, carrier amplitude Ac = 1.0 V, and identical AWGN seed.',
      'Closed-form efficiency formulas assume sinusoidal tone modulation.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'am-vs-dsbsc',
      description:
        'Adjust AM Modulation Index (μ) and Channel SNR below to compare Carrier Power, Efficiency η, Peak Voltage, and Output SINAD under identical inputs.',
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
        title: 'Solar-Powered Remote Weather Sensor Beacon vs. Public Broadcast',
        scenarioPrompt:
          'You are designing a point-to-point battery/solar telemetry transmitter operating on a 25 mW power budget sending sensor waveforms back to a central AC-powered base station. Which modulation technique minimizes transmitter power drain?',
        constraints: [
          'Transmitter solar power is strictly limited; every milliwatt counts.',
          'Only one AC-powered base-station receiver exists, so DSP carrier recovery at Rx is inexpensive.',
          'Channel bandwidth allocation comfortably fits 2W.',
        ],
        options: [
          {
            methodId: 'am',
            label: 'Conventional AM (μ = 0.7)',
            quickSummary: 'Keep carrier intact for simple envelope detection at the base station.',
          },
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC with Coherent Base Station Rx',
            quickSummary: 'Suppress carrier completely so 100% of 25 mW goes into sidebands.',
          },
        ],
        recommendedMethodId: 'dsb-sc',
        optionFeedback: {
          am: 'At μ = 0.7, Conventional AM wastes 80.3% of the sensor’s precious 25 mW battery budget on an unmodulated carrier just to simplify a single powered base station.',
          'dsb-sc':
            'Correct choice: DSB-SC puts 100% of the 25 mW into sideband power, achieving >5× higher usable signal power at the base station without increasing battery draw.',
        },
        detailedAnalysis:
          'Because there is only one mains-powered receiver and a power-starved remote transmitter, shifting synchronization complexity to the base station yields a massive +7.1 dB power efficiency gain (at μ = 0.7) without touching channel bandwidth.',
        whenAnotherWins:
          'If you instead broadcast regional weather alerts to 500,000 low-cost handheld emergency radios from a mains-powered tower, Conventional AM wins decisively because cheap diode receivers dominate total system cost.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch2-dsbsc-vs-ssb-vsb',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-5'],
    title: 'DSB-SC vs. SSB vs. VSB',
    subtitle:
      'Balancing spectral efficiency (W vs. 2W), baseband low-frequency fidelity, and sideband filtering complexity',
    introduction: {
      overview:
        'Once the carrier is suppressed, engineers still choose between keeping both mirror-image sidebands (DSB-SC), transmitting only one sideband (SSB), or keeping one full sideband plus a controlled vestige (VSB).',
      problemSolved:
        'Fitting maximum independent communication channels into congested RF bands without losing low-frequency message fidelity.',
      whyEngineersChoose:
        'SSB cuts bandwidth in half (W) but struggles near DC; DSB-SC keeps full 2W bandwidth for simpler modulators; VSB resolves the DC gap for wideband video.',
    },
    methods: [
      {
        id: 'dsb-sc',
        name: 'DSB-SC (Double-Sideband Suppressed-Carrier)',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: 'Retains both sidebands (2W) using a single balanced multiplier without sideband filters.',
        equationLatex: 's_{\\text{DSB}}(t) = A_c m_n(t)\\cos(\\omega_c t), \\quad B = 2W',
        advantages: [
          'Simplest suppressed-carrier modulator—only one balanced mixer, no Hilbert network or sharp crystal filter.',
          'Preserves DC and arbitrarily low baseband frequencies cleanly.',
        ],
        disadvantages: [
          'Consumes twice the minimum necessary RF bandwidth (2W) by duplicating identical sidebands.',
        ],
        limitations: [
          'Halves FDM channel density compared to SSB.',
        ],
        bestUseCondition:
          'Choose DSB-SC when hardware simplicity matters or QAM/quadrature multiplexing will reuse the second degree of freedom anyway.',
        gains: ['Simple modulator hardware', 'Zero low-frequency distortion'],
        sacrifices: ['2× spectral bandwidth (2W)'],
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
        summary: 'Cancels carrier and one sideband via Hilbert phasing or crystal filtering for minimum bandwidth W.',
        equationLatex: 's_{\\text{USB}}(t) = A_c[m_n(t)\\cos\\omega_c t - \\hat{m}_n(t)\\sin\\omega_c t], \\quad B = W',
        advantages: [
          'Occupies minimum theoretical analog bandwidth B = W (50% savings over AM/DSB-SC).',
          '100% power efficiency with zero carrier overhead; avoids selective fading between sidebands.',
        ],
        disadvantages: [
          'Requires precision wideband 90° Hilbert phase shifters or steep bandpass filters.',
          'Fails on messages containing strong DC or very low frequencies near 0 Hz.',
        ],
        limitations: [
          'Frequency offset Δf at receiver shifts pitch (voices sound unnatural).',
        ],
        bestUseCondition:
          'Choose SSB when RF spectrum is severely congested and the message has minimal DC energy (e.g., 300–3400 Hz voice radio).',
        gains: ['50% RF bandwidth savings (B = W)', '100% power efficiency'],
        sacrifices: ['Complex Hilbert/filter hardware', 'Poor DC/low-frequency response'],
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
        summary: 'Passes one full sideband plus a small shaped vestige fv across fc for signals with DC content.',
        equationLatex: 'H(f_c+f)+H(f_c-f)=1 \\;(|f|\\le f_v), \\quad B = W + f_v',
        advantages: [
          'Preserves DC and low-frequency components faithfully without infinite-slope filters.',
          'Occupies far less bandwidth than DSB-SC (W + fv vs. 2W).',
        ],
        disadvantages: [
          'Requires carefully calibrated odd-symmetric vestigial shaping filter around fc.',
        ],
        limitations: [
          'Consumes fv extra bandwidth above pure SSB.',
        ],
        bestUseCondition:
          'Choose VSB for broadband signals rich in low-frequency/DC energy such as television video or multi-level 8-VSB digital broadcast.',
        gains: ['Accurate DC/low-frequency recovery', 'Near-SSB bandwidth savings'],
        sacrifices: ['Slightly wider than SSB by fv', 'Symmetric shaping filter design'],
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Occupied Bandwidth',
        unitOrBasis: 'Hz',
        values: {
          'dsb-sc': '2 W',
          'ssb-usb': 'W (Minimum)',
          'vsb-analytical': 'W + fv (typically ~1.15–1.25 W)',
        },
        engineeringInsight: 'SSB saves 50% spectrum; VSB saves ~35–45% while keeping DC.',
      },
      {
        parameter: 'DC & Low-Frequency Signal Support',
        unitOrBasis: 'Qualitative',
        isQualitative: true,
        values: {
          'dsb-sc': 'Full support down to 0 Hz',
          'ssb-usb': 'Poor (requires guard gap near 0 Hz)',
          'vsb-analytical': 'Exact via odd-symmetric vestige',
        },
        engineeringInsight: 'Voice (300–3400 Hz) naturally has a 300 Hz gap ideal for SSB; video does not.',
      },
      {
        parameter: 'Ideal AWGN Figure of Merit',
        unitOrBasis: 'SNR_O / γ',
        values: {
          'dsb-sc': '1.0',
          'ssb-usb': '1.0',
          'vsb-analytical': '≈ 1.0 (coherent, minimal vestige noise)',
        },
        engineeringInsight: 'At equal received power SR, DSB-SC and SSB achieve identical ideal SNR!',
      },
    ],
    assumptions: [
      'Interactive simulator executes synchronized DSB-SC vs. SSB-USB DSP paths (VSB is analyzed via its closed-form filter condition H(fc+f)+H(fc-f)=1 in the table above).',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'dsbsc-vs-ssb',
      description:
        'Compare DSB-SC (2fm bandwidth) against Hilbert SSB-USB (fm bandwidth) on the live synchronized FFT spectrum and SNR telemetry.',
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
        title: 'Packing HF Voice Channels vs. Transmitting Composite Video Sync',
        scenarioPrompt:
          'You are upgrading a crowded High-Frequency (3–30 MHz) maritime voice network limited to 3 kHz channels (speech band 300–3000 Hz) and minimal battery power. Which scheme fits best?',
        constraints: [
          'Channel spacing is strictly 3 kHz (W = 3 kHz max).',
          'Speech energy begins at 300 Hz, providing a natural transition band near DC.',
          'Every dB of battery power efficiency improves range.',
        ],
        options: [
          {
            methodId: 'dsb-sc',
            label: 'DSB-SC',
            quickSummary: '100% power efficiency, 6 kHz occupied bandwidth.',
          },
          {
            methodId: 'ssb-usb',
            label: 'SSB-USB (Single Sideband)',
            quickSummary: '100% power efficiency, 3 kHz occupied bandwidth.',
          },
          {
            methodId: 'vsb-analytical',
            label: 'VSB (Vestigial Sideband)',
            quickSummary: 'Preserves DC down to 0 Hz with extra vestige bandwidth.',
          },
        ],
        recommendedMethodId: 'ssb-usb',
        optionFeedback: {
          'dsb-sc': 'DSB-SC requires 2W = 6 kHz, overflowing the strict 3 kHz maritime channel allocation.',
          'ssb-usb':
            'Correct choice: SSB fits the 3 kHz speech signal inside 3 kHz RF bandwidth at 100% power efficiency, and the 0–300 Hz speech gap allows practical sideband filtering.',
          'vsb-analytical':
            'VSB adds vestige width fv > 3 kHz unnecessarily since voice carries no DC video sync content.',
        },
        detailedAnalysis:
          'Voice links above 300 Hz are the textbook match for SSB: no carrier overhead, half the bandwidth of AM/DSB-SC, and immunity to selective ionospheric fading between upper and lower sidebands.',
        whenAnotherWins:
          'Switch to VSB when transmitting analog/digital television video (which carries essential 0–60 Hz vertical sync energy), or DSB-SC when bandwidth is unconstrained and modulator cost must be minimal.',
      },
    ],
    references: [
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
  {
    id: 'cmp-ch2-env-vs-coh',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-5'],
    title: 'Envelope Detection vs. Coherent Detection',
    subtitle:
      'Evaluating receiver simplicity, suppressed-carrier compatibility, over-modulation tolerance, and LO phase error sensitivity',
    introduction: {
      overview:
        'At the receiver, engineers choose between simple noncoherent Envelope Detection (tracking instantaneous magnitude |z(t)|) and Synchronous Coherent Detection (mixing with a phase-locked local oscillator).',
      problemSolved:
        'Balancing receiver circuit simplicity and zero oscillator overhead against distortion-free recovery of suppressed-carrier and over-modulated signals.',
      whyEngineersChoose:
        'Envelope detection collapses on DSB-SC/SSB and μ > 1 AM, whereas Coherent detection recovers all linear schemes cleanly provided LO phase sync holds.',
    },
    methods: [
      {
        id: 'am-env',
        name: 'Envelope Detector (on Conventional AM)',
        shortLabel: 'AM + Envelope',
        color: '#f59e0b',
        summary: 'Diode rectifier + RC filter tracking |1 + μ m(t)| without carrier synchronization.',
        equationLatex: '\\hat{m}_{\\text{env}}(t) \\propto |1 + \\mu m_n(t)| - 1, \\quad \\frac{1}{f_c} \\ll RC \\ll \\frac{1}{W}',
        advantages: [
          'Lowest receiver cost, zero power-hungry local oscillator, and zero phase-tracking latency.',
          'Immune to carrier frequency/phase jitter.',
        ],
        disadvantages: [
          'Rectifies negative crossings whenever μ > 1 or carrier is suppressed (DSB-SC/SSB).',
          'Suffers small-signal suppression threshold at very low Pre-Detection SNR (< 6 dB).',
        ],
        limitations: [
          'Strictly requires Conventional AM with μ ≤ 1.0.',
        ],
        bestUseCondition:
          'Use Envelope Detection for low-cost AM broadcast/aviation voice receivers operating at high SNR with μ ≤ 0.95.',
        gains: ['No LO/PLL needed', 'Insensitive to phase drift'],
        sacrifices: ['Fails on DSB-SC/SSB', 'Breaks at μ > 1 or very low SNR'],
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
        summary: 'Mixes r(t) with synchronized 2 cos(ωct + Δφ) followed by baseband LPF.',
        equationLatex: 'y(t) = A_c[1 + \\mu m_n(t)]\\cos(\\Delta\\phi) \\xrightarrow{\\text{DC block}} \\propto \\mu\\cos(\\Delta\\phi)\\,m_n(t)',
        advantages: [
          'Recovers over-modulated AM (μ > 1) cleanly without diode envelope-folding distortion!',
          'Eliminates envelope small-signal suppression threshold at low SNR.',
        ],
        disadvantages: [
          'Requires carrier phase tracking loop; phase error Δφ attenuates output by cos(Δφ).',
        ],
        limitations: [
          'Still inherits transmitter carrier power inefficiency unless paired with DSB-SC/SSB.',
        ],
        bestUseCondition:
          'Use Coherent AM detection in high-precision receivers facing selective fading or deep modulation peaks.',
        gains: ['Zero μ > 1 folding distortion', 'Clean low-SNR linearity'],
        sacrifices: ['Requires PLL carrier sync', 'Attenuates by cos(Δφ)'],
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
        summary: 'Optimal linear AM pairing: 100% Tx efficiency plus coherent baseband recovery.',
        equationLatex: 'y_{\\text{DSB}}(t) = A_c m_n(t)\\cos(\\Delta\\phi)',
        advantages: [
          'Achieves FoM = 1.0 (rejecting orthogonal quadrature noise nQ(t)) and 100% Tx efficiency.',
          'Immune to μ > 1 over-modulation distortion.',
        ],
        disadvantages: [
          'Requires Costas loop or pilot recovery since no carrier spike exists at fc.',
          'Hits complete quadrature null at Δφ = 90°.',
        ],
        limitations: [
          'Sensitive to local oscillator phase jitter and Doppler frequency offset.',
        ],
        bestUseCondition:
          'Choose Coherent DSB-SC when power efficiency and linear SNR accuracy matter and Rx can support carrier sync.',
        gains: ['100% Tx efficiency + FoM = 1', 'Distortion-free linear recovery'],
        sacrifices: ['Highest carrier-sync sensitivity (null at 90°)'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Carrier Phase Sync Requirement',
        unitOrBasis: 'Δφ Tolerance',
        isQualitative: true,
        values: {
          'am-env': 'None (noncoherent)',
          'am-coh': 'Required (scales as cos Δφ)',
          'dsb-coh': 'Required via Costas loop (null at 90°)',
        },
        engineeringInsight: 'Sweep LO Phase Error Δφ below to watch Coherent SINAD drop at 60°–90° while Envelope stays unaffected.',
      },
      {
        parameter: 'Over-Modulation Resilience (μ > 1)',
        unitOrBasis: 'Distortion Behavior',
        isQualitative: true,
        values: {
          'am-env': 'Rectifies negative crossings (high distortion)',
          'am-coh': 'Linear recovery even at μ = 1.4',
          'dsb-coh': 'No μ ceiling (100% linear)',
        },
        engineeringInsight: 'Try μ = 1.4 below—AM + Envelope SINAD crashes while AM + Coherent remains crisp!',
      },
      {
        parameter: 'Low-SNR Threshold Behavior',
        unitOrBasis: 'AWGN Performance',
        isQualitative: true,
        values: {
          'am-env': 'Degrades sharply below ~8–10 dB',
          'am-coh': 'Linear down to low SNR (no threshold)',
          'dsb-coh': 'Linear down to low SNR (FoM = 1)',
        },
        engineeringInsight: 'Coherent detection avoids noncoherent noise cross-terms.',
      },
    ],
    assumptions: [
      'Synchronized comparison uses identical waveform, carrier frequency 640 Hz, and AWGN seed across detectors.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'envelope-vs-coherent',
      description:
        'Test two failure modes interactively: push AM μ > 1.0 to break Envelope Detection, or raise LO Phase Error Δφ toward 90° to expose Coherent quadrature nulling.',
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
        title: 'Recovering Deeply Faded / Over-Modulated Shortwave AM Signals',
        scenarioPrompt:
          'A shortwave monitoring station receives a distant AM broadcast whose carrier experiences selective fading (effectively pushing local modulation index μ > 1.2) and weak 8 dB SNR. Which receiver detector maintains intelligible audio?',
        constraints: [
          'Transmitter cannot be changed (legacy AM signal arriving at Rx).',
          'Received signal suffers temporary carrier fade (effective μ > 1.2) and 8 dB SNR.',
        ],
        options: [
          {
            methodId: 'am-env',
            label: 'Standard Diode Envelope Detector',
            quickSummary: 'Low-cost passive diode + RC detector.',
          },
          {
            methodId: 'am-coh',
            label: 'Synchronous Coherent AM Detector (PLL)',
            quickSummary: 'Lock local oscillator onto carrier average phase and mix synchronously.',
          },
        ],
        recommendedMethodId: 'am-coh',
        optionFeedback: {
          'am-env':
            'When selective fading drops the carrier below the sidebands (effective μ > 1), a diode envelope detector folds the waveform into severe harmonic distortion and suffers low-SNR suppression.',
          'am-coh':
            'Correct choice: a coherent synchronous detector multiplies by the steady PLL phase reference, preserving exact message polarity even when carrier fades cause μ_eff > 1.',
        },
        detailedAnalysis:
          'Coherent detection treats conventional AM linearly as carrier-plus-sidebands, remaining distortion-free regardless of μ > 1 and eliminating noncoherent low-SNR threshold noise.',
        whenAnotherWins:
          'For millions of inexpensive consumer AM radios receiving strong local stations (SNR > 25 dB, μ ≤ 0.9), simple diode envelope detectors win on battery life and bill-of-materials cost.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    ],
  },
  {
    id: 'cmp-ch2-am-family',
    chapterId: 'dc-ch2',
    topicIds: ['ch2-topic-5'],
    title: 'Conventional AM vs DSB-SC vs SSB vs VSB',
    subtitle:
      'Complete Chapter 2 technical comparison across bandwidth, transmitted spectral components, assumptions, efficiency, complexity, noise behavior, and real applications',
    introduction: {
      overview:
        'Each member of the Amplitude Modulation family encodes m(t) linearly onto a carrier’s amplitude, yet selects a distinct balance between spectrum consumption, transmitter power efficiency, low-frequency fidelity, and receiver hardware complexity.',
      problemSolved:
        'Selecting the right linear modulation architecture for mass consumer broadcasting, power-starved point-to-point links, congested HF voice channels, or broadband video transmission.',
      whyEngineersChoose:
        'Conventional AM keeps receivers dirt-cheap at the cost of ≥ 66.7% carrier overhead; DSB-SC reaches 100% power efficiency in 2W; SSB halves bandwidth to W; VSB preserves DC and low frequencies in W + fv.',
    },
    methods: [
      {
        id: 'am',
        name: 'Conventional AM',
        shortLabel: 'Conventional AM',
        color: '#22d3ee',
        summary: 'Carrier + upper & lower sidebands; enables passive diode envelope detection when μ ≤ 1.',
        equationLatex: 's_{\\text{AM}}(t) = A_c[1 + \\mu m_n(t)]\\cos(\\omega_c t)',
        advantages: [
          'Enables simple noncoherent diode + RC envelope detectors without local oscillators or PLLs.',
          'Ideal for one-to-many broadcasting where millions of low-cost receivers share one high-power tower.',
        ],
        disadvantages: [
          'Single-tone power efficiency capped at 33.3% (≥ 66.7% wasted in carrier).',
          'Strict μ ≤ 1 ceiling to avoid envelope folding distortion.',
        ],
        limitations: [
          'Occupies full 2W RF bandwidth and exhibits low-SNR small-signal suppression in diode detectors.',
        ],
        bestUseCondition:
          'Choose Conventional AM when millions of inexpensive battery/passive receivers outweigh transmitter power cost.',
        gains: ['Cheapest noncoherent Rx', 'Zero carrier sync latency'],
        sacrifices: ['Lowest power efficiency (≤ 33.3%)', '2W bandwidth'],
        simulationPreset: {
          modulation: 'am',
          demodulation: 'envelope',
          amModulationIndex: 0.8,
        },
      },
      {
        id: 'dsb-sc',
        name: 'DSB-SC',
        shortLabel: 'DSB-SC',
        color: '#34d399',
        summary: 'Suppressed carrier + symmetric upper & lower sidebands; 100% power efficiency across 2W.',
        equationLatex: 's_{\\text{DSB-SC}}(t) = A_c m_n(t)\\cos(\\omega_c t)',
        advantages: [
          '100% modulation power efficiency—every transmitted watt carries message sidebands.',
          'Simple balanced-mixer transmitter; preserves DC cleanly without sharp sideband filters.',
        ],
        disadvantages: [
          'Requires phase-coherent receiver (Costas loop / PLL); Δφ = 90° causes complete quadrature null.',
          'Occupies double minimum bandwidth (2W) by duplicating mirror sidebands.',
        ],
        limitations: [
          'Incompatible with diode envelope detectors due to 180° carrier reversals at message zero crossings.',
        ],
        bestUseCondition:
          'Choose DSB-SC for power-constrained point-to-point links when channel bandwidth accommodates 2W and Rx carrier sync is available.',
        gains: ['100% Tx efficiency', 'Clean DC support & simple Tx mixer'],
        sacrifices: ['2W bandwidth', 'Coherent Rx sync sensitivity'],
        simulationPreset: {
          modulation: 'dsb-sc',
          demodulation: 'coherent',
        },
      },
      {
        id: 'ssb-usb',
        name: 'SSB (Single Sideband)',
        shortLabel: 'SSB',
        color: '#a78bfa',
        summary: 'Suppressed carrier + single sideband (USB or LSB) via Hilbert phasing or crystal filtering.',
        equationLatex: 's_{\\text{SSB}}(t) = A_c[m_n(t)\\cos(\\omega_c t) \\mp \\hat{m}_n(t)\\sin(\\omega_c t)]',
        advantages: [
          'Minimum analog bandwidth B = W (50% spectral savings over Conventional AM and DSB-SC).',
          '100% power efficiency; immune to two-sideband selective fading interference.',
        ],
        disadvantages: [
          'Requires precision wideband Hilbert phase shifters or ultra-steep crystal/SAW bandpass filters.',
          'Cannot pass strong DC or near-0 Hz frequencies without distortion.',
        ],
        limitations: [
          'Receiver LO frequency drift Δf shifts audio pitch proportionally.',
        ],
        bestUseCondition:
          'Choose SSB for congested HF/maritime voice radio and FDM channels where baseband energy starts above ~200–300 Hz.',
        gains: ['Minimum bandwidth W', '100% Tx efficiency'],
        sacrifices: ['Complex Tx sideband suppression', 'Poor DC response'],
        simulationPreset: {
          modulation: 'ssb-usb',
          demodulation: 'coherent',
        },
      },
      {
        id: 'vsb',
        name: 'VSB (Vestigial Sideband)',
        shortLabel: 'VSB',
        color: '#f59e0b',
        summary: 'One full sideband + odd-symmetric vestige fv across fc preserving DC/low-frequency energy.',
        equationLatex: 'H(f_c + f) + H(f_c - f) = 1 \\; (|f| \\le f_v)',
        advantages: [
          'Preserves DC and low-frequency waveforms cleanly using smooth, physically realizable shaping filters.',
          'Achieves near-SSB spectral efficiency (W + fv vs. 2W).',
        ],
        disadvantages: [
          'Requires calibrated odd-symmetric vestigial filter and coherent (or pilot-assisted) reception.',
        ],
        limitations: [
          'Uses fv more bandwidth than pure SSB.',
        ],
        bestUseCondition:
          'Choose VSB for broadband signals with essential DC/low-frequency sync such as television video and ATSC 8-VSB digital broadcast.',
        gains: ['Exact DC/low-freq preservation', 'Compact W + fv spectrum'],
        sacrifices: ['Extra fv guard transition', 'Precision shaping filter'],
        simulationPreset: {
          modulation: 'vsb',
          demodulation: 'coherent',
        },
      },
    ],
    comparisonParameters: [
      {
        parameter: 'Occupied Bandwidth',
        unitOrBasis: 'Baseband W',
        values: {
          am: '2W',
          'dsb-sc': '2W',
          'ssb-usb': 'W',
          vsb: 'W + vestigial (W + fv)',
        },
        engineeringInsight: 'SSB cuts bandwidth by 50%; VSB adds only a small vestige fv to support realizable DC transitions.',
      },
      {
        parameter: 'How It Works & Transmitted Components',
        unitOrBasis: 'Spectral Content',
        isQualitative: true,
        values: {
          am: 'Carrier ±fc plus symmetric USB & LSB via DC-shifted envelope [1 + μ mn(t)]',
          'dsb-sc': 'USB & LSB only (zero carrier spike); balanced product mn(t)cos(ωct)',
          'ssb-usb': 'Single sideband only (USB or LSB) via Hilbert phasing or sharp BPF',
          vsb: 'One full sideband + odd-symmetric vestige fv across fc (H(fc+f)+H(fc−f)=1)',
        },
        engineeringInsight: 'Removing the carrier recovers power; removing one sideband recovers RF spectrum.',
      },
      {
        parameter: 'Key Mathematical & System Assumptions',
        unitOrBasis: 'Operating Bounds',
        isQualitative: true,
        values: {
          am: '|μ mn(t)| ≤ 1 (no envelope reversal) and fc >> W',
          'dsb-sc': 'Zero-mean message and coherent LO phase lock (Δφ ≈ 0°)',
          'ssb-usb': 'Negligible near-DC energy so phase/filter transition around fc works',
          vsb: 'Complementary odd filter symmetry around fc with coherent/pilot recovery',
        },
        engineeringInsight: 'Violating μ ≤ 1 breaks AM envelope detection; violating LO lock nulls DSB-SC.',
      },
      {
        parameter: 'Power Efficiency (η)',
        unitOrBasis: '% Useful Sideband Power',
        values: {
          am: 'μ²/(2 + μ²) ≤ 33.3% (single tone)',
          'dsb-sc': '100% (no carrier overhead)',
          'ssb-usb': '100% (no carrier overhead)',
          vsb: '~100% (suppressed carrier; tiny pilot if used)',
        },
        engineeringInsight: 'Suppressed-carrier schemes deliver 3× to 10× more useful sideband power per watt.',
      },
      {
        parameter: 'Tx & Rx Hardware Complexity',
        unitOrBasis: 'Implementation Cost',
        isQualitative: true,
        values: {
          am: 'Low Tx complexity · Lowest Rx complexity (diode + RC envelope)',
          'dsb-sc': 'Low Tx complexity (mixer) · Moderate Rx (Costas loop / PLL)',
          'ssb-usb': 'High Tx (Hilbert 90° / crystal BPF) · Moderate Rx (stable BFO/LO)',
          vsb: 'High Tx (vestigial shaping filter) · Moderate Rx (coherent / pilot)',
        },
        engineeringInsight: 'Conventional AM optimizes Rx cost; SSB/VSB accept Tx filter complexity to conserve spectrum.',
      },
      {
        parameter: 'Noise Performance (Ideal AWGN FoM)',
        unitOrBasis: 'SNR_O / γ',
        values: {
          am: '≤ 1/3 (envelope suffers < 6–8 dB threshold)',
          'dsb-sc': '1.0 (linear coherent down to low SNR)',
          'ssb-usb': '1.0 (linear coherent down to low SNR)',
          vsb: '≈ 1.0 (coherent; tiny vestige noise penalty)',
        },
        engineeringInsight: 'At equal received power SR, DSB-SC and SSB achieve identical ideal SNR (FoM = 1).',
      },
      {
        parameter: 'Typical Engineering Applications',
        unitOrBasis: 'Real Systems',
        isQualitative: true,
        values: {
          am: 'MW AM radio broadcasting, VHF aviation AM voice',
          'dsb-sc': 'Telemetry links, FM stereo L−R subcarrier, Costas-loop modems',
          'ssb-usb': 'HF maritime/aviation voice, amateur radio, FDM voice trunks',
          vsb: 'Analog broadcast TV video, ATSC 8-VSB digital television',
        },
        engineeringInsight: 'Application bandwidth, receiver count, and DC content dictate the winning architecture.',
      },
    ],
    assumptions: [
      'Bandwidth comparisons denote baseband message upper cutoff frequency by W (single-tone W = fm) and vestigial transition width by fv.',
      'Synchronized simulation compares all four schemes under identical baseband waveform, amplitude, carrier frequency fc, and AWGN seed.',
    ],
    interactiveComparison: {
      enabled: true,
      comparisonType: 'dsbsc-vs-ssb',
      description:
        'Run Conventional AM, DSB-SC, SSB-USB, and VSB side by side under identical conditions to verify bandwidth, efficiency, and Output SINAD.',
      controls: ['amModulationIndex', 'snrDb', 'messageFreqHz'],
      defaultConditions: {
        waveform: 'sine',
        messageFreqHz: 48,
        amModulationIndex: 0.8,
        awgnEnabled: true,
        snrDb: 18,
      },
      showSnrSweep: true,
    },
    decisionScenarios: [
      {
        id: 'scen-ch2-4',
        title: 'Selecting an AM Architecture for Video vs. Mass Radio vs. HF Voice',
        scenarioPrompt:
          'A broadcast engineer must transmit composite video telemetry containing strong 0–100 Hz DC sync pulses across a tight 1.25W RF channel allocation to coherent base receivers. Which AM-family technique fits?',
        constraints: [
          'Baseband signal contains vital DC and very-low-frequency energy.',
          'Channel allocation strictly forbids full 2W double-sideband occupancy.',
          'Coherent carrier recovery is available at the receivers.',
        ],
        options: [
          {
            methodId: 'am',
            label: 'Conventional AM',
            quickSummary: 'Occupies 2W and wastes ≥ 66.7% power in the carrier.',
          },
          {
            methodId: 'ssb-usb',
            label: 'SSB (Single Sideband)',
            quickSummary: 'Occupies W but fails on near-DC signal components.',
          },
          {
            methodId: 'vsb',
            label: 'VSB (Vestigial Sideband)',
            quickSummary: 'Occupies W + fv while preserving DC cleanly.',
          },
        ],
        recommendedMethodId: 'vsb',
        optionFeedback: {
          am: 'Conventional AM requires 2W bandwidth, violating the 1.25W spectral limit.',
          'ssb-usb': 'Pure SSB cannot cut cleanly at fc without distorting the essential 0–100 Hz DC sync energy.',
          vsb: 'Correct choice: VSB preserves DC and low frequencies via H(fc+f)+H(fc−f)=1 while fitting cleanly inside W + fv.',
        },
        detailedAnalysis:
          'VSB was specifically engineered to solve the gap between DSB-SC (2W, supports DC) and SSB (W, fails near DC), making it the backbone of broadcast television and 8-VSB digital links.',
        whenAnotherWins:
          'Switch to SSB for 300–3400 Hz speech channels with a natural DC gap, DSB-SC when 2W bandwidth is plentiful and simple balanced mixers suffice, or Conventional AM when millions of ultra-cheap diode radios must receive the broadcast.',
      },
    ],
    references: [
      { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
    ],
  },
];
