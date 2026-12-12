import type { AdvancedApplicationGuide } from '../types/advancedApplications';

export const advancedApplicationGuidesPart2: AdvancedApplicationGuide[] = [
  {
    applicationId: 'app-am-fm-broadcast',
    overview: {
      whatItDoes:
        'Analog broadcast and safety-of-life radio architectures—Medium-Wave (MW) AM Broadcast, VHF FM Broadcast, and VHF Aviation AM Voice—demonstrate how modulation selection balances spectral crowding, receiver simplicity, capture behavior, and thermal/impulse noise immunity.',
      whereUsed: [
        'Medium-Wave AM Radio (530–1700 kHz, 10 kHz Americas / 9 kHz ITU Region 1 spacing) for regional voice, emergency alerts, and groundwave/nighttime skywave coverage.',
        'VHF FM Broadcast (88.1–107.9 MHz, 200 kHz channel spacing, ±75 kHz peak deviation) for high-fidelity stereo music and traffic/RDS subcarriers.',
        'Civil Aviation VHF Airband (118.000–136.975 MHz, 25 kHz / 8.33 kHz channelization) for cockpit-to-ATC voice communications.',
      ],
      whyItMatters:
        'Even in an era of cellular and streaming media, AM/FM broadcast and aviation AM remain operational worldwide because simple passive/low-power receivers operate reliably without network handshakes, and aviation safety explicitly forbids FM capture-effect lockout.',
      whatStudentsLearn:
        'Students apply Chapter 2 AM power efficiency and envelope detection, Chapter 3 Carson’s rule and FM stereo multiplexing, and Chapter 4 pre-emphasis/de-emphasis and Figure of Merit to differentiate three real radio services that share analog heritage yet obey different engineering rules.',
    },
    objectives: [
      {
        id: 'bcast-lo-1',
        code: 'LO-BC-1',
        bloomVerb: 'Distinguish',
        statement:
          'Clearly differentiate Medium-Wave AM Broadcast (530–1700 kHz), VHF FM Broadcast (88.1–107.9 MHz), and VHF Aviation AM Voice (118–137 MHz) by carrier band, channel width, propagation mode, and operational rationale.',
      },
      {
        id: 'bcast-lo-2',
        code: 'LO-BC-2',
        bloomVerb: 'Calculate',
        statement:
          'Compute AM carrier vs. sideband power budgets, modulation efficiency η, over-modulation limits, Carson FM bandwidth, and comparative post-detection SNR at equal channel conditions.',
      },
      {
        id: 'bcast-lo-3',
        code: 'LO-BC-3',
        bloomVerb: 'Analyze',
        statement:
          'Analyze why high-frequency FM demodulated noise rises quadratically (PSD ∝ f²) and how 75 μs / 50 μs pre-emphasis and de-emphasis recover high-frequency SNR.',
      },
      {
        id: 'bcast-lo-4',
        code: 'LO-BC-4',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate the safety-critical engineering justification for retaining AM voice in aviation rather than switching to FM (avoiding FM capture effect when two aircraft transmit simultaneously).',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-bc-1', label: 'Audio / MPX / Voice', sublabel: '5 kHz AM · 53 kHz FM · 3 kHz Air' },
        { id: 'adv-bc-2', label: 'Pre-Emphasis (FM)', sublabel: '75 μs / 50 μs boost above 2.1 kHz' },
        { id: 'adv-bc-3', label: 'AM or FM Exciter', sublabel: 'Linear AM PA vs. Class-C FM PA' },
        { id: 'adv-bc-4', label: 'RF Band Propagation', sublabel: 'Ground/Skywave vs. VHF LOS' },
        { id: 'adv-bc-5', label: 'Superhet Tuner & IF', sublabel: '10 kHz AM vs. 200 kHz FM IF' },
        { id: 'adv-bc-6', label: 'Envelope / Discrim.', sublabel: 'Diode vs. Limiter + De-Emphasis' },
      ],
      blockRoles: [
        {
          block: 'Audio Bandlimiting & Stereo MPX / Pre-Emphasis',
          stage: 'Baseband Conditioning',
          role: 'Shapes audio to 5 kHz (MW AM), 300–3,400 Hz (Aviation AM), or 53 kHz stereo multiplex + 75 μs pre-emphasis (VHF FM) to prevent adjacent-channel splatter.',
          keyMetricOrSpec: 'FM τ = 75 μs (US) / 50 μs (EU), f1 = 2.12 / 3.18 kHz',
        },
        {
          block: 'RF Modulator & Power Amplifier',
          stage: 'Transmitter Stage',
          role: 'AM high-level plate/drain modulation requires linear amplification of carrier + sidebands; FM uses constant-envelope VCO/PLL excitation feeding efficient nonlinear Class-C/E amplifiers.',
          keyMetricOrSpec: 'AM μ ≤ 0.85–1.0; FM Δf = ±75 kHz',
        },
        {
          block: 'Superheterodyne Front End & IF Filter',
          stage: 'Receiver Selectivity',
          role: 'Translates RF band to fixed IF (455 kHz for MW AM, 10.7 MHz for VHF FM) where narrow ceramic/crystal filters enforce adjacent-channel rejection.',
          keyMetricOrSpec: '10 kHz / 9 kHz (AM), 200 kHz (FM), 8.33 / 25 kHz (Air)',
        },
        {
          block: 'Envelope Detector vs. Hard Limiter + Discriminator',
          stage: 'Demodulator',
          role: 'AM tracks envelope |r(t)| (allowing simultaneous audible interference); FM strips amplitude static with a hard limiter before differentiating phase—producing the FM capture effect.',
          keyMetricOrSpec: 'FM threshold ≈ 10–12 dB CNR; AM threshold ≈ 0–4 dB',
        },
      ],
      domainDistinctions: [
        {
          title: 'Three Distinct Services—Not One Generic Radio System',
          detail:
            'MW AM Broadcast (530–1700 kHz, 10 kHz BW) trades power efficiency and fidelity for regional reach and ultra-cheap envelope receivers; VHF FM Broadcast (88.1–107.9 MHz, 200 kHz BW) trades 20× wider spectrum for high-SNR music and stereo; Aviation VHF AM (118–137 MHz, 25 / 8.33 kHz BW) operates in the VHF LOS band like FM broadcast yet deliberately uses AM so two overlapping pilots are heard together instead of the stronger signal silencing a weaker distress call via FM capture.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'bc-prin-am',
        title: 'AM Carrier Power Penalty & Over-Modulation Distortion',
        explanation:
          'Even at 100% sinusoidal modulation (μ = 1), two-thirds of transmitted AM power sits inside the unmodulated carrier; over-modulating (μ > 1) flips envelope polarity and creates severe harmonics and adjacent-channel splatter. Refer to Chapter 2 AM power and RC diagonal clipping analysis.',
        chapterLinks: [
          { chapterId: 'dc-ch2', topicId: 'ch2-topic-1', equationId: 'eq-am-eff', label: 'Ch 2 · Conventional AM & Envelope Limits' },
        ],
      },
      {
        id: 'bc-prin-fm',
        title: 'Carson Bandwidth Expansion & Pre-Emphasis / De-Emphasis',
        explanation:
          'FM achieves (3/2)β² SNR gain above threshold by expanding occupied bandwidth to 2(Δf + fm) and relying on a hard limiter + discriminator; adding a 75 μs pre-emphasis filter counters the parabolic f² discriminator noise spectrum derived in Chapter 4.',
        chapterLinks: [
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-2', equationId: 'eq-carson', label: 'Ch 3 · Bessel & Carson’s Rule' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-4', equationId: 'eq-pre-de-emphasis', label: 'Ch 4 · Pre/De-Emphasis & Threshold' },
        ],
      },
      {
        id: 'bc-prin-rx',
        title: 'Superheterodyne Image Rejection & Stereo MPX Allocation',
        explanation:
          'Both AM and FM broadcast receivers use superheterodyne IF stages and require careful image-frequency rejection; FM stations additionally multiplex L+R, 19 kHz pilot, and DSB-SC L−R onto a 53 kHz baseband described in Chapter 3.',
        chapterLinks: [
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-5', equationId: 'eq-superhet-image', label: 'Ch 3 · Superheterodyne Receivers' },
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-6', equationId: 'eq-fm-stereo-mpx', label: 'Ch 3 · FM Stereo Broadcast Architecture' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-bc-eq-am',
        name: 'Conventional AM Power Budget & Envelope Condition',
        latex:
          'P_t = P_c\\left(1 + \\frac{\\mu^2}{2}\\right), \\quad \\eta_{\\text{AM}} = \\frac{\\mu^2}{2 + \\mu^2}, \\quad B_{\\text{AM}} = 2f_m \\quad (0 < \\mu \\le 1)',
        variables: [
          { symbol: 'P_c', meaning: 'Unmodulated carrier power', unit: 'W' },
          { symbol: '\\mu', meaning: 'AM modulation index (ka·Am)', unit: 'dimensionless' },
          { symbol: '\\eta_{\\text{AM}}', meaning: 'Information sideband power fraction', unit: 'dimensionless' },
        ],
        assumptions: ['Single-tone sinusoidal baseband signal without over-modulation (μ ≤ 1).'],
        whenToUse: 'Use to size AM transmitter PA ratings and prevent adjacent-channel splatter.',
        physicalInterpretation:
          'At typical μ = 0.85 broadcast modulation, 73.5% of transmitter electricity heats the carrier rather than carrying audio, yet allows a $0.10 diode detector to demodulate cleanly.',
      },
      {
        id: 'adv-bc-eq-fm',
        name: 'Wideband FM Carson Bandwidth, Above-Threshold SNR & Pre-Emphasis Break Frequency',
        latex:
          'B_T \\approx 2(\\Delta f + f_m), \\quad \\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}\\beta^2\\gamma \\quad (\\text{tone, no pre-emphasis}), \\quad f_1 = \\frac{1}{2\\pi R C}',
        variables: [
          { symbol: '\\Delta f', meaning: 'Peak frequency deviation (75 kHz broadcast)', unit: 'Hz' },
          { symbol: '\\beta', meaning: 'Modulation index Δf / fm', unit: 'dimensionless' },
          { symbol: '\\gamma', meaning: 'Baseband reference SNR SR / (N0 fm)', unit: 'linear ratio' },
          { symbol: 'R C', meaning: 'Pre/de-emphasis time constant (75 μs US → f1 = 2.12 kHz; 50 μs EU → 3.18 kHz)', unit: 's' },
        ],
        assumptions: ['Receiver operates above FM threshold (~10–12 dB pre-detection CNR).'],
        whenToUse: 'Use to evaluate bandwidth–SNR trades between broadcast AM and VHF FM.',
        physicalInterpretation:
          'FM buys dramatic noise suppression by spreading signal energy across ±75 kHz; below ~10 dB CNR, threshold clicks abruptly collapse audio quality.',
      },
      {
        id: 'adv-bc-eq-superhet',
        name: 'Superheterodyne Image Frequency & Aviation AM Superposition',
        latex:
          'f_{\\text{img}} = f_s \\pm 2 f_{\\text{IF}}, \\qquad r_{\\text{AM}}(t) = A_1(1 + \\mu_1 m_1(t))\\cos(\\omega_1 t) + A_2(1 + \\mu_2 m_2(t))\\cos(\\omega_2 t)',
        variables: [
          { symbol: 'f_s', meaning: 'Tuned desired RF carrier frequency', unit: 'Hz' },
          { symbol: 'f_{\\text{IF}}', meaning: 'Intermediate frequency (455 kHz AM; 10.7 MHz FM)', unit: 'Hz' },
          { symbol: 'f_{\\text{img}}', meaning: 'Unwanted image frequency (+2f_IF for high-side LO)', unit: 'Hz' },
        ],
        assumptions: [
          'Assumes linear front-end mixing and un-limited envelope detection in AM receivers.',
        ],
        whenToUse:
          'Use to determine RF preselector image-rejection requirements and explain why overlapping AM cockpit calls remain mutually audible.',
        physicalInterpretation:
          'Because AM envelope detection is linear for non-zero carriers, a weak emergency call adds linearly onto a strong transmission instead of being silenced by a hard FM limiter.',
      },
    ],
    systemComparison: {
      title: 'Broadcast AM vs. Broadcast FM vs. Aviation VHF AM Comparison',
      subtitle: 'Separating three distinct RF services by physics, spectrum rules, and operational safety',
      columns: ['MW AM Broadcast', 'VHF FM Broadcast', 'Aviation VHF AM Voice'],
      rows: [
        {
          criterion: 'RF Carrier Allocation',
          values: ['530 – 1700 kHz (MF band)', '88.1 – 107.9 MHz (VHF Band II)', '118.000 – 136.975 MHz (ICAO Airband)'],
        },
        {
          criterion: 'Channel Spacing & Audio BW',
          values: ['10 kHz (Americas) / 9 kHz (ITU-1); audio ≤ 5 kHz', '200 kHz spacing; ±75 kHz deviation; 53 kHz stereo MPX', '25 kHz (legacy) / 8.33 kHz (Europe/high-density); voice ≤ 3.4 kHz'],
        },
        {
          criterion: 'Capture Effect & Co-Channel Behavior',
          values: ['No capture effect; interfering station mixes audibly', 'Strong capture effect (~1–3 dB stronger station dominates)', 'No capture effect—simultaneous pilot calls remain audible (safety requirement)'],
        },
        {
          criterion: 'Dominant Impairment',
          values: ['Atmospheric lightning static & nighttime skywave interference', 'Multipath flutter & ~10 dB threshold click collapse', 'Blocked/stepped-on transmissions & ignition/impulse interference'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-bc-ex-1',
        title: '50 kW MW AM Broadcast Power Budget vs. Aviation 8.33 kHz VHF AM Channel Fit',
        problemStatement:
          'A 50 kW (total average output) MW AM station modulates a 4.5 kHz audio tone at μ = 0.85. Separately, an aviation VHF AM radio delivers 25 W unmodulated carrier at μ = 0.80 with a 3.0 kHz voice ceiling. Compute carrier/sideband powers and RF channel occupancy for both systems.',
        given: [
          'MW AM: Pt = 50 kW, μ = 0.85, fm = 4.5 kHz, channel spacing = 10 kHz',
          'Aviation VHF AM: Pc = 25 W, μ = 0.80, fm_max = 3.0 kHz, channel spacing = 8.33 kHz / 25 kHz',
        ],
        required: 'Calculate MW AM η, Pc, Psb, B_AM, and Aviation AM total power Pt and voice bandwidth.',
        equationLatex:
          '\\eta = \\frac{\\mu^2}{2 + \\mu^2}, \\quad P_c = \\frac{P_t}{1 + \\mu^2/2}, \\quad P_{t,\\text{air}} = P_c\\left(1 + \\frac{\\mu^2}{2}\\right)',
        substitutionLatex:
          '\\eta = \\frac{0.85^2}{2 + 0.85^2} = \\frac{0.7225}{2.7225}, \\qquad P_{t,\\text{air}} = 25\\left(1 + \\frac{0.64}{2}\\right)',
        intermediateSteps: [
          'MW AM efficiency: η = 0.7225 / 2.7225 = 26.54%.',
          'MW carrier power: Pc = 50 kW × (2 / 2.7225) = 36.73 kW; total sideband power Psb = 13.27 kW (6.635 kW per sideband).',
          'MW occupied bandwidth: B_AM = 2 × 4.5 kHz = 9.0 kHz ≤ 10 kHz channel.',
          'Aviation AM total power: Pt = 25 × 1.32 = 33.0 W; voice RF bandwidth = 2 × 3.0 kHz = 6.0 kHz (fits inside 8.33 kHz spacing!).',
        ],
        finalAnswer:
          'MW AM: η = 26.54%, Pc = 36.73 kW, Psb = 13.27 kW, BW = 9.0 kHz. Aviation AM: Pt = 33.0 W, BW = 6.0 kHz (fits 8.33 kHz channel).',
        engineeringInterpretation:
          'Commercial AM transmitters pay a heavy 73.5% carrier-power electricity overhead so millions of low-cost cars and emergency radios can use simple diode envelope detection; aviation prioritizes 6 kHz narrow channels and non-capturing safety.',
      },
      {
        id: 'adv-bc-ex-2',
        title: 'Equal-SNR Broadcast Comparison: Mono/Stereo VHF FM vs. MW AM Output SNR',
        problemStatement:
          'Compare a 100%-modulated sinusoidal AM broadcast receiver against a wideband mono FM broadcast receiver (Δf = 75 kHz, fm = 15 kHz) when both deliver identical baseband reference SNR γ = 20 dB (γ_lin = 100). Also compute Carson bandwidth for 53 kHz stereo MPX.',
        given: [
          'Baseband reference SNR γ = 20 dB (100 linear); AM μ = 1.0 (FOM_AM = 1/3)',
          'Mono FM: Δf = 75 kHz, fm = 15 kHz (β = 5.0); Stereo MPX fmax = 53 kHz',
        ],
        required: 'Calculate AM output SNR, FM output SNR (without pre-emphasis), dB advantage of FM, and stereo Carson bandwidth.',
        equationLatex:
          '\\text{SNR}_{O,\\text{AM}} = \\frac{\\mu^2}{2+\\mu^2}\\gamma, \\quad \\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}\\beta^2\\gamma, \\quad B_{T,\\text{MPX}} = 2(\\Delta f + f_{\\max})',
        substitutionLatex:
          '\\text{SNR}_{O,\\text{AM}} = \\frac{1}{3}(100) = 33.33, \\quad \\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}(5^2)(100) = 3750',
        intermediateSteps: [
          'AM output SNR: 10·log10(33.33) = 15.23 dB.',
          'FM output SNR (un-emphasized): 10·log10(3750) = 35.74 dB (FOM = 37.5 = +15.74 dB over baseband).',
          'FM advantage over 100% AM at equal received power and thermal density: 35.74 − 15.23 = +20.51 dB (rising further with 75 μs de-emphasis).',
          'Stereo MPX Carson estimate: BT = 2(75 + 53) = 256 kHz (practical music fits inside 200 kHz FCC/ITU mask because 53 kHz L−R energy peaks below full deviation).',
        ],
        finalAnswer:
          'AM SNR_O = 15.23 dB; FM SNR_O = 35.74 dB (+20.51 dB FM processing advantage); Stereo MPX Carson BW = 256 kHz.',
        engineeringInterpretation:
          'Wideband FM trades 180–200 kHz of VHF spectrum (20× an AM channel) for >20 dB cleaner audio, whereas AM cannot afford 200 kHz channels inside the narrow 1.17 MHz MW band.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-bc-dc-1',
        title: 'Air-Traffic Control VHF Band Modulation & Channelization Decision',
        scenario:
          'European congested airspace splits legacy 25 kHz VHF airband channels (118–137 MHz) into 8.33 kHz channels. An engineer asks whether converting airband voice from AM to ±15 kHz narrowband FM would reduce cockpit static.',
        requirements: [
          'Check whether ±15 kHz FM fits inside an 8.33 kHz channel.',
          'Evaluate cockpit safety risks under simultaneous controller/pilot transmissions.',
        ],
        hints: [
          'Apply Carson’s rule to Δf = 15 kHz, fm = 3 kHz: 2(15 + 3) = 36 kHz!',
          'Consider what happens in an FM limiter when a closer aircraft overrides a distant mayday call.',
        ],
        workedSolution: [
          'Bandwidth rejection: Even NBFM with Δf = 15 kHz occupies 2(15 + 3) = 36 kHz, violating 8.33 kHz and 25 kHz channels by >4×, whereas 3 kHz AM occupies 6 kHz cleanly inside 8.33 kHz.',
          'Operational safety: FM’s hard limiter exhibits capture effect—if a nearby pilot keys the mic only 3 dB stronger than a distant aircraft reporting an emergency, FM suppresses the weaker call completely. AM linearly sums envelopes, allowing controllers to hear overlapping calls (break-in/heterodyne warning).',
        ],
        justificationSummary:
          'Aviation retains VHF AM (with 8.33 kHz narrowband spacing) because linear superposition preserves emergency break-in awareness and compact 6 kHz voice occupancy.',
      },
      {
        id: 'adv-bc-dc-2',
        title: 'Taming High-Frequency Stereo Noise & Threshold Collapse on a Fringe FM Station',
        scenario:
          'Listeners 65 km from an FM broadcast tower report loud "hiss" on stereo stations (10 dB pre-detection CNR), whereas mono reception or switching pre/de-emphasis improves clarity. Analyze the mechanism and recommend transmitter/receiver fixes.',
        requirements: [
          'Explain why stereo L−R (23–53 kHz) suffers disproportionately worse FM noise than mono L+R (0–15 kHz).',
          'Recommend specific DSP/RF mitigation measures.',
        ],
        hints: [
          'Remember Chapter 4 parabolic FM noise PSD: Sn(f) ∝ f²!',
          'Integrate f² across [23, 53] kHz vs [0, 15] kHz and note FM stereo blend.',
        ],
        workedSolution: [
          'Because FM discriminator output noise PSD grows as f², noise power in the 23–53 kHz stereo L−R band is dramatically higher than in the 0–15 kHz mono band (typically ~15–20 dB SNR penalty for stereo vs. mono at fringe CNR).',
          'Fixes: (1) Automatic stereo-to-mono blend (car/DSP tuners collapse L−R gain when CNR < 15 dB); (2) ensure matched 75 μs / 50 μs de-emphasis; (3) upgrade antenna gain/LNA NF to push CNR safely above the ~10–12 dB FM threshold.',
        ],
        justificationSummary:
          'Parabolic f² FM noise hits the 38 kHz stereo subcarrier hardest, so fringe FM receivers blend gracefully to mono and rely on de-emphasis + antenna gain to stay above threshold.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-bc-exp-1',
        title: 'MW AM vs. VHF Aviation AM vs. VHF FM Under Equal Channel Noise & Over-Modulation',
        objective:
          'Compare MW AM Broadcast, Aviation VHF AM, and VHF FM side-by-side at equal channel SNR, observe AM envelope reversal for μ > 1, and inspect FM threshold collapse.',
        controlsUsed: [
          'Broadcast Standard (AM vs. FM), AM Service Profile (MW Broadcast 10 kHz vs. Aviation VHF 8.33/25 kHz)',
          'AM Modulation Index μ (0.2–1.4), FM Peak Deviation Δf (15–75 kHz)',
          'Channel SNR (4–32 dB), Urban Multipath Toggle',
        ],
        computedMetrics: [
          'Pre-Det SNR, Post-Det SNR, Output SINAD (dB), Occupied Bandwidth (kHz), Power Efficiency η (%), Carrier Power / Carson β, Side-by-Side Counterpart Readout',
        ],
        simplifiedAssumptions: [
          'Station frequencies label real regulatory bands (540–1700 kHz, 118–137 MHz, 88.1–107.9 MHz) while DSP synthesis operates at a scaled 640/704 Hz passband for clear time/FFT visualization.',
        ],
        observationPrompts: [
          'Switch AM Service Profile to Aviation VHF AM (118–137 MHz) and note narrow 8.33 kHz voice channelization vs. 10 kHz MW broadcast.',
          'At 14 dB SNR, push μ from 0.85 to 1.30 in AM mode to witness envelope collapse, then click Switch to FM Broadcast to measure the jump in Post-Detection SNR.',
        ],
      },
      {
        id: 'adv-bc-exp-2',
        title: 'Carson Bandwidth Expansion & Urban Multipath Immunity (AM vs. FM)',
        objective:
          'Verify Carson’s rule bandwidth expansion vs. post-detection FM processing gain and test multipath envelope distortion.',
        controlsUsed: [
          'FM Peak Deviation Δf (15–75 kHz), Message Tone (24–96 Hz)',
          'Urban Multipath Echoes Toggle, Channel SNR (4–32 dB)',
        ],
        computedMetrics: [
          'Carson β, Occupied FM Bandwidth (kHz), Complex Envelope I/Q Phasor Radius, SINAD (dB)',
        ],
        simplifiedAssumptions: [
          'Urban multipath adds a single delayed reflection inside the normalized DSP passband rather than a statistical Rayleigh fading tap ensemble.',
        ],
        observationPrompts: [
          'Enable Urban Multipath Echoes and watch the AM I/Q trajectory distort compared with the constant-radius FM circle.',
          'Lower Channel SNR from 20 dB down to 6 dB in FM mode to observe sudden threshold degradation below ~10 dB.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-bc-qc-1',
        category: 'numerical',
        prompt:
          'A commercial MW AM station operates with 40 kW unmodulated carrier power at modulation index μ = 0.80. What is the total average transmitted power and modulation efficiency η?',
        equationLatex: 'P_t = P_c\\left(1 + \\frac{\\mu^2}{2}\\right), \\quad \\eta = \\frac{\\mu^2}{2 + \\mu^2}',
        options: [
          'Pt = 52.8 kW, η = 24.24%',
          'Pt = 72.0 kW, η = 44.44%',
          'Pt = 46.4 kW, η = 13.79%',
          'Pt = 65.6 kW, η = 39.02%',
        ],
        correctIndex: 0,
        explanation:
          'Pt = 40(1 + 0.80²/2) = 40(1 + 0.32) = 52.8 kW. Efficiency η = 0.64 / (2 + 0.64) = 0.64 / 2.64 = 24.24%.',
      },
      {
        id: 'adv-bc-qc-2',
        category: 'design-decision',
        prompt:
          'Why does civil aviation use AM rather than FM on its 118–137 MHz VHF airband despite operating in the same VHF line-of-sight propagation regime as FM radio?',
        options: [
          'AM avoids the FM capture effect so overlapping pilot transmissions remain audibly mixed rather than a stronger transmitter silencing a weaker emergency call, and AM fits narrow 8.33/25 kHz channels.',
          'VHF radio waves above 100 MHz cannot be frequency modulated.',
          'AM provides higher SNR per watt than wideband FM above threshold.',
          'Aircraft engines block FM signals via chromatic dispersion.',
        ],
        correctIndex: 0,
        explanation:
          'Aviation prioritizes fail-safe simultaneous reception ("stepped-on" break-in detection) and dense 8.33/25 kHz channel packing over hi-fi music SNR.',
      },
      {
        id: 'adv-bc-qc-3',
        category: 'conceptual',
        prompt:
          'What is the purpose of standardizing a 75 μs (North America) or 50 μs (Europe) time-constant pre-emphasis network at FM broadcast transmitters?',
        options: [
          'It boosts high audio frequencies before modulation so matching receiver de-emphasis attenuates the quadratic (∝ f²) FM discriminator noise at high audio frequencies.',
          'It lowers peak carrier frequency deviation at low frequencies to save battery power.',
          'It converts FM into single-sideband AM inside the 10.7 MHz IF stage.',
          'It eliminates the need for a 19 kHz stereo pilot tone.',
        ],
        correctIndex: 0,
        explanation:
          'FM demodulator output noise PSD rises as f²; pre-emphasizing high-frequency speech/music above ~2.1 kHz (75 μs) lets the receiver low-pass de-emphasis restore flat audio while cutting treble hiss.',
      },
      {
        id: 'adv-bc-qc-4',
        category: 'misconception',
        prompt:
          'If an AM broadcast engineer pushes modulation index μ from 0.90 to 1.30 to make the station sound louder on listeners’ radios, what actually happens at a diode envelope receiver?',
        options: [
          'Envelope reversal occurs whenever 1 + μ·cos(ωmt) < 0; the diode clips/inverts negative half-cycles, producing severe harmonic distortion and out-of-band adjacent-channel splatter.',
          'Modulation efficiency rises smoothly to 65% with cleaner audio.',
          'The carrier shifts automatically into DSB-SC mode with zero distortion.',
          'Occupied bandwidth shrinks because negative peaks cancel sidebands.',
        ],
        correctIndex: 0,
        explanation:
          'A non-coherent diode envelope detector outputs |Ac(1 + μ·m_norm(t))|, rectifying phase reversals into nasty distortion and FCC/ITU spectral mask violations.',
      },
      {
        id: 'adv-bc-qc-5',
        category: 'interpretation',
        prompt:
          'In the Broadcast experiment, clicking Switch to FM Broadcast at 18 dB channel SNR leaves SNR_pre unchanged at 18 dB while Post-Detection SNR jumps dramatically. Which physical cost paid for that jump?',
        options: [
          'Occupied RF bandwidth expanded roughly 18×–20× (from 10 kHz AM to 180–200 kHz Carson FM bandwidth).',
          'Transmitter DC power doubled because FM sidebands add power above the carrier.',
          'Audio frequency response dropped below 300 Hz.',
          'The carrier moved from VHF down to 540 kHz.',
        ],
        correctIndex: 0,
        explanation:
          'FM’s processing gain comes strictly from trading wider occupied RF spectrum (Carson bandwidth) for post-detection noise immunity—transmitted RF power stays constant!',
      },
    ],
    references: [
      {
        title: 'ITU-R BS.450 & FCC 47 CFR §73.44 / §73.317: AM and FM Broadcast Transmission Standards',
        source: 'ITU-R / U.S. Federal Communications Commission',
        category: 'standard',
        scopeNote: 'Defines 9/10 kHz AM masks, 200 kHz FM channels, ±75 kHz deviation, and 50/75 μs pre-emphasis standards.',
      },
      {
        title: 'ICAO Annex 10, Vol. III: Aeronautical Telecommunications (VHF Air-Ground Voice 25 / 8.33 kHz)',
        source: 'International Civil Aviation Organization (ICAO)',
        category: 'standard',
        scopeNote: 'Authoritative aviation standard for 118–137 MHz AM voice modulation and 8.33 kHz channelization.',
      },
      {
        title: 'Modern Digital and Analog Communication Systems (5th Ed.)',
        source: 'B. P. Lathi & Zhi Ding (Oxford University Press)',
        category: 'textbook',
        scopeNote: 'Standard derivations of AM envelope limits, Carson FM bandwidth, stereo MPX, and pre/de-emphasis SNR gain.',
      },
    ],
  },

  {
    applicationId: 'app-sdr-transceiver',
    overview: {
      whatItDoes:
        'Software-Defined Radio (SDR) platforms replace fixed analog mixers, crystal IF filters, and hardware discriminators with broadband RF front ends feeding high-speed ADCs/DACs, performing NCO tuning, digital down/up-conversion (DDC/DUC), FIR filtering, Hilbert phasing, and multi-standard modulation in software/FPGA DSP.',
      whereUsed: [
        'Multi-band tactical, emergency, and cellular base-station transceivers (updating waveforms from 4G to 5G or FM to QPSK via firmware).',
        'Spectrum monitoring, satellite ground stations, radio astronomy, and RF testbed prototyping (USRP, PlutoSDR, HackRF, RTL-SDR).',
        'Cognitive radio and multi-protocol IoT gateways decoding heterogeneous standards concurrently.',
      ],
      whyItMatters:
        'Unifying Chapters 1–5 inside one complex I/Q baseband pipeline turns hardware architecture into software engineering—yet physical converter limits (Nyquist aliasing, ADC quantization SQNR, I/Q imbalance images, and analog front-end nonlinearity) still constrain every bit of DSP performance.',
      whatStudentsLearn:
        'Students bridge Chapter 1 Hilbert transforms and FIR filtering, Chapter 2–3 analog/SSB/FM modulation, Chapter 4 noise floors, and Chapter 5 sampling, Nyquist aliasing, and ADC quantization into a complete Rx/Tx SDR DSP chain.',
    },
    objectives: [
      {
        id: 'sdr-lo-1',
        code: 'LO-SDR-1',
        bloomVerb: 'Analyze',
        statement:
          'Trace the complete 8-stage SDR Receiver and Transmitter signal-processing workflows, identifying where RF analog hardware ends and complex I/Q DSP begins.',
      },
      {
        id: 'sdr-lo-2',
        code: 'LO-SDR-2',
        bloomVerb: 'Calculate',
        statement:
          'Compute theoretical and practical ADC SQNR (6.02B + 1.76 dB), quantization step size Δ, Nyquist aliasing frequencies, and FFT bin resolution Δf = fs / N_FFT.',
      },
      {
        id: 'sdr-lo-3',
        code: 'LO-SDR-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate how analog quadrature amplitude mismatch (ε) and phase skew (Δφ) degrade Image Rejection Ratio (IRR) and inject mirror spurs at −fm.',
      },
      {
        id: 'sdr-lo-4',
        code: 'LO-SDR-4',
        bloomVerb: 'Compare',
        statement:
          'Compare Zero-IF (Direct-Conversion), Low-IF, and Direct-RF-Sampling SDR architectures along with what software simulation captures versus real physical RF hardware.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-sdr-1', label: '1. RF Filter & LNA', sublabel: 'Bandselect + NF (Hardware)' },
        { id: 'adv-sdr-2', label: '2. Quad Mixer / Clock', sublabel: 'LO tune + I/Q skew risks' },
        { id: 'adv-sdr-3', label: '3. ADC Quantizer', sublabel: 'B bits, fs, Δ = Vpp/2^B' },
        { id: 'adv-sdr-4', label: '4. NCO & DDC', sublabel: 'Complex mix exp(−jω_IF t)' },
        { id: 'adv-sdr-5', label: '5. FIR Decimator', sublabel: '33-tap Hann-sinc LPF' },
        { id: 'adv-sdr-6', label: '6–8. Hilbert/Demod/FFT', sublabel: 'SSB/AM/FM/QPSK + IRR' },
      ],
      blockRoles: [
        {
          block: 'RF Pre-Selector Filter, LNA & Quadrature LO (Steps 1–2)',
          stage: 'Analog RF Front End',
          role: 'Sets receiver Noise Figure, suppresses out-of-band blockers before aliasing/saturation, and translates GHz RF down to IF or Zero-IF baseband.',
          keyMetricOrSpec: '70 MHz – 6 GHz tuning, LO phase noise, IIP3',
        },
        {
          block: 'High-Speed ADC / DAC (Step 3)',
          stage: 'Mixed-Signal Boundary',
          role: 'Samples continuous waveforms at rate fs and rounds to 2^B quantization levels; establishes fundamental SQNR ceiling and Nyquist zone [0, fs/2].',
          keyMetricOrSpec: 'SQNR_ideal = 6.02B + 1.76 dB; fs ≥ 2·B_sig',
        },
        {
          block: 'Complex NCO, DDC & FIR Channel Filter (Steps 4–5)',
          stage: 'Digital Front End (FPGA / DSP)',
          role: 'Shifts target channel to 0 Hz via complex exponential mixing and removes adjacent channels + images using linear-phase windowed-sinc FIR filtering.',
          keyMetricOrSpec: 'Δf_FFT = fs / N_FFT; fc = ratio · fs',
        },
        {
          block: 'Hilbert Analytic & Multi-Mode Modem (Steps 6–8)',
          stage: 'Software Baseband',
          role: 'Executes Chapter 1–5 demodulators (SSB-USB phasing, AM envelope, atan2 FM discriminator, QPSK slicing) and mirrors as an I/Q DUC + DAC on transmit.',
          keyMetricOrSpec: 'Real-time SINAD, IRR (dB), spectral monitoring',
        },
      ],
      domainDistinctions: [
        {
          title: 'Receiver (Rx) vs. Transmitter (Tx) SDR Pipelines',
          detail:
            'In Receive mode, RF passes through LNA → Anti-Alias Filter → ADC → DDC → FIR Decimation → Software Demodulator. In Transmit mode, the chain reverses: Software Modulator generates I/Q samples → Pulse-Shaping / Interpolation FIR → Digital Up-Converter (DUC) → DAC → Reconstruction Filter → Quadrature Upconverter → Power Amplifier.',
        },
        {
          title: 'Educational DSP Simulator vs. Physical SDR Hardware',
          detail:
            'MogedLab’s SDR engine accurately computes real quantization error, DDC mixing, 33-tap Hann-sinc FIR filtering, Hilbert image suppression, I/Q gain/phase IRR spurs, and Nyquist aliasing. Real physical hardware (e.g., AD9361/USRP) additionally faces LO DC-offset leakage at 0 Hz, analog mixer IP3 intermodulation, clock jitter at GHz frequencies, and PA nonlinear regrowth.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'sdr-prin-hilbert',
        title: 'Analytic I/Q Signal Representation & Hilbert Phasing',
        explanation:
          'Creating an analytic signal z(t) = x(t) + j·H{x(t)} cancels negative-frequency spectral components, enabling clean single-sideband generation and alias-free complex down-conversion—directly implementing Chapter 1 Hilbert transforms and Chapter 2 SSB phasing.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-4', equationId: 'eq-hilbert', label: 'Ch 1 · Hilbert Transform & I/Q' },
          { chapterId: 'dc-ch2', topicId: 'ch2-topic-3', equationId: 'eq-ssb-irr', label: 'Ch 2 · SSB Phasing & IRR' },
        ],
      },
      {
        id: 'sdr-prin-sampling',
        title: 'Nyquist Sampling, Aliasing & Uniform Quantization SQNR',
        explanation:
          'Every ADC imposes a Nyquist boundary at fs/2 (or ±fs/2 for complex I/Q pairs) and quantization noise power Δ²/12; Chapter 5 sampling and quantization equations directly govern SDR dynamic range and spur-free bandwidth.',
        chapterLinks: [
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-1', equationId: 'eq-nyquist-sampling', label: 'Ch 5 · Sampling & Aliasing' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-2', equationId: 'eq-sqnr-uniform', label: 'Ch 5 · Quantization & SQNR' },
        ],
      },
      {
        id: 'sdr-prin-fir',
        title: 'Digital FIR Channel Filtering & Multi-Standard Reconfigurability',
        explanation:
          'A single 33-tap linear-phase Hann-windowed sinc FIR filter implements the Chapter 1 LTI frequency selectivity in software, letting the exact same DSP core demodulate AM, DSB-SC, SSB-USB, FM, or QPSK.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-lti', equationId: 'eq-frequency-response', label: 'Ch 1 · LTI Filtering' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-8', equationId: 'eq-bpsk-qpsk', label: 'Ch 5 · QPSK Baseband Recovery' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-sdr-eq-adc',
        name: 'ADC Quantization Step, Ideal Sinusoidal SQNR & FFT Resolution',
        latex:
          '\\Delta = \\frac{V_{\\text{pp}}}{2^B}, \\quad \\text{SQNR}_{\\text{dB}} \\approx 6.02 B + 1.76, \\quad f_{\\text{Nyq}} = \\frac{f_s}{2}, \\quad \\Delta f_{\\text{FFT}} = \\frac{f_s}{N_{\\text{FFT}}}',
        variables: [
          { symbol: 'B', meaning: 'ADC resolution in bits', unit: 'bits' },
          { symbol: 'V_{\\text{pp}}', meaning: 'Full-scale peak-to-peak ADC input swing', unit: 'V' },
          { symbol: 'f_s', meaning: 'ADC sampling rate', unit: 'samples/s' },
          { symbol: 'N_{\\text{FFT}}', meaning: 'FFT frame length', unit: 'samples' },
        ],
        assumptions: [
          'Full-scale sinusoidal input without clipping; uniform quantization noise uniformly distributed in [−Δ/2, +Δ/2].',
        ],
        whenToUse:
          'Use when specifying ADC bit depth to prevent weak desired signals from sinking below quantization noise in the presence of strong blockers.',
        physicalInterpretation:
          'Each extra ADC bit halves quantization step Δ and raises dynamic range by 6.02 dB; complex I/Q sampling at fs doubles usable spectral span to [−fs/2, +fs/2] compared with real sampling.',
      },
      {
        id: 'adv-sdr-eq-irr',
        name: 'Quadrature I/Q Imbalance Image Rejection Ratio (IRR)',
        latex:
          '\\text{IRR}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{1 + (1+\\epsilon)^2 + 2(1+\\epsilon)\\cos(\\Delta\\phi)}{1 + (1+\\epsilon)^2 - 2(1+\\epsilon)\\cos(\\Delta\\phi)}\\right) \\approx 10\\log_{10}\\!\\left(\\frac{4}{\\epsilon^2 + \\Delta\\phi^2}\\right)',
        variables: [
          { symbol: '\\epsilon', meaning: 'Fractional I/Q amplitude mismatch (e.g. 0.05 for 5%)', unit: 'dimensionless' },
          { symbol: '\\Delta\\phi', meaning: 'Quadrature phase skew from exact 90°', unit: 'rad' },
        ],
        assumptions: ['Small-angle approximation holds well for |ε| < 0.15 and |Δφ| < 0.25 rad.'],
        whenToUse:
          'Use to compute how loudly an interferer at −f_offset leaks into the desired +f_offset channel in Zero-IF/Low-IF SDR receivers.',
        physicalInterpretation:
          'Without digital I/Q calibration, even a modest 5% gain mismatch or 4° phase error drops image rejection below 30 dB, allowing an adjacent strong station to ghost onto your desired frequency.',
      },
      {
        id: 'adv-sdr-eq-nyquist',
        name: 'Nyquist Sampling Limit, Spectral Aliasing Folding & FFT Bin Resolution',
        latex:
          'f_{\\text{Nyq}} = \\frac{f_s}{2}, \\qquad f_{\\text{alias}} = \\left|f_m - k f_s\\right| \\in \\left[0, \\frac{f_s}{2}\\right], \\qquad \\Delta f = \\frac{f_s}{N_{\\text{FFT}}}',
        variables: [
          { symbol: 'f_s', meaning: 'ADC digital sample rate (samples/s)', unit: 'Hz' },
          { symbol: 'f_m', meaning: 'True analog baseband input frequency', unit: 'Hz' },
          { symbol: 'f_{\\text{alias}}', meaning: 'Apparent folded frequency inside first Nyquist zone', unit: 'Hz' },
          { symbol: 'N_{\\text{FFT}}', meaning: 'FFT transform length (512 points in SDR lab)', unit: 'samples' },
        ],
        assumptions: [
          'Real-valued ADC input prior to complex digital down-conversion (complex I/Q sampling extends unambiguous span to [−fs/2, +fs/2]).',
        ],
        whenToUse:
          'Use to verify anti-aliasing filter cutoffs and determine exact spectral bin spacing Δf.',
        physicalInterpretation:
          'Once a tone exceeds fs/2 without analog pre-filtering, sampling irreversibly folds its spectrum onto a false low-frequency ghost tone indistinguishable in software.',
      },
    ],
    systemComparison: {
      title: 'SDR Front-End Hardware Architectures',
      subtitle: 'Comparing Direct-Conversion Zero-IF, Superheterodyne + IF ADC, and Direct RF Sampling',
      columns: ['Direct-Conversion (Zero-IF)', 'Superheterodyne + IF Digitization', 'Direct RF Sampling'],
      rows: [
        {
          criterion: 'Mixing Architecture',
          values: ['Single quadrature LO mixer straight to complex DC I/Q baseband', 'Analog RF → fixed IF (e.g. 70 MHz) → ADC + digital DDC', 'No analog mixer; ultra-fast GS/s ADC samples RF antenna directly'],
        },
        {
          criterion: 'Sample Rate Requirement',
          values: ['Lowest: complex fs ≥ B_signal (covers −fs/2 to +fs/2)', 'Moderate: fs ≥ 2·B_IF (supports bandpass undersampling)', 'Highest: fs ≥ 2·f_max (multi-GS/s ADCs)'],
        },
        {
          criterion: 'Primary Vulnerability',
          values: ['I/Q imbalance image spurs & LO DC-offset leakage at 0 Hz', 'External analog image filter bulk & IF crystal cost', 'ADC clock jitter SNR degradation & high power consumption'],
        },
        {
          criterion: 'Hardware Examples & Dynamic Range',
          values: ['PlutoSDR / USRP B210 (AD9361/AD9363, 12-bit, ~70 dB SFDR)', 'USRP N210 / Communications Test Sets (14–16 bit IF ADCs, > 85 dB)', 'RFSoC Gen3 / FlexRadio HF-VHF (12–14 bit multi-GS/s)'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-sdr-ex-1',
        title: '12-Bit ADC Quantization SQNR and Quadrature I/Q Imbalance IRR',
        problemStatement:
          'An SDR front end uses a 12-bit ADC (±1.0 V full scale, Vpp = 2.0 V) preceded by an analog quadrature mixer with ε = 5% gain imbalance and Δφ = 4° phase skew. Compute quantization step Δ, ideal SQNR, and exact Image Rejection Ratio (IRR).',
        given: [
          'B = 12 bits, Vpp = 2.0 V',
          'ε = 0.05 (5%), Δφ = 4° = 0.06981 rad',
        ],
        required: 'Calculate Δ, ideal SQNR (dB), and exact IRR (dB).',
        equationLatex:
          '\\Delta = \\frac{V_{\\text{pp}}}{2^B}, \\quad \\text{SQNR} = 6.02 B + 1.76, \\quad \\text{IRR} = 10\\log_{10}\\!\\left(\\frac{1 + (1+\\epsilon)^2 + 2(1+\\epsilon)\\cos\\Delta\\phi}{1 + (1+\\epsilon)^2 - 2(1+\\epsilon)\\cos\\Delta\\phi}\\right)',
        substitutionLatex:
          '\\Delta = \\frac{2.0}{4096}, \\quad \\text{IRR} = 10\\log_{10}\\!\\left(\\frac{1 + 1.05^2 + 2(1.05)\\cos 4^\\circ}{1 + 1.05^2 - 2(1.05)\\cos 4^\\circ}\\right)',
        intermediateSteps: [
          'Quantization step: Δ = 2.0 / 4,096 = 488.28 μV.',
          'Ideal full-scale SQNR: 6.02(12) + 1.76 = 74.00 dB (compared with 49.92 dB for an 8-bit ADC).',
          'Exact IRR terms: 1 + 1.05² = 2.1025; 2(1.05)cos(4°) = 2.094885.',
          'IRR = 10·log10(4.197385 / 0.007615) = 10·log10(551.16) = 27.41 dB.',
        ],
        finalAnswer:
          'Δ = 488.3 μV, Ideal SQNR = 74.00 dB, Exact IRR = 27.41 dB.',
        engineeringInterpretation:
          'Even with a clean 74 dB 12-bit ADC, uncorrected 5%/4° analog I/Q skew caps image suppression at just 27.4 dB—making adaptive digital I/Q mismatch calibration indispensable in Zero-IF SDRs.',
      },
      {
        id: 'adv-sdr-ex-2',
        title: 'Nyquist Aliasing Fold-Back & FFT Bin Resolution in an SDR Receiver',
        problemStatement:
          'A real-valued SDR ADC samples at fs = 2.048 MSPS and feeds a 1024-point FFT spectrum analyzer. An unattenuated blocker enters at f_int = 1.324 MHz. Find the Nyquist frequency, the aliased apparent frequency inside the first Nyquist zone, and the FFT bin resolution Δf.',
        given: [
          'Real ADC sample rate fs = 2.048 MSPS (2,048,000 Hz)',
          'FFT length N_FFT = 1024 points; interferer frequency f_int = 1.324 MHz',
        ],
        required: 'Compute f_Nyq, aliased frequency f_alias, and FFT bin spacing Δf.',
        equationLatex:
          'f_{\\text{Nyq}} = \\frac{f_s}{2}, \\quad f_{\\text{alias}} = |f_{\\text{int}} - k f_s| \\le \\frac{f_s}{2}, \\quad \\Delta f = \\frac{f_s}{N_{\\text{FFT}}}',
        substitutionLatex:
          'f_{\\text{Nyq}} = \\frac{2.048}{2} = 1.024\\text{ MHz}, \\quad f_{\\text{alias}} = |1.324 - 2.048|\\text{ MHz}, \\quad \\Delta f = \\frac{2{,}048{,}000}{1024}',
        intermediateSteps: [
          'Nyquist boundary: f_Nyq = 1.024 MHz. Since 1.324 MHz > 1.024 MHz, Nyquist is violated.',
          'First-zone alias fold: f_alias = |1.324 − 2.048| = 0.724 MHz = 724 kHz (appears indistinguishable from a real 724 kHz signal).',
          'FFT bin width: Δf = 2,048,000 / 1,024 = 2,000 Hz = 2.0 kHz per bin (signal lands cleanly in bin 724/2 = 362).',
        ],
        finalAnswer:
          'f_Nyq = 1.024 MHz; 1.324 MHz aliases down to 724 kHz; FFT resolution Δf = 2.0 kHz/bin.',
        engineeringInterpretation:
          'No post-ADC digital FIR filter can ever separate a 724 kHz desired signal from a 1.324 MHz alias once sampled—analog anti-aliasing filtering MUST attenuate f > fs/2 before the ADC.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-sdr-dc-1',
        title: 'Diagnosing Two Coexisting Spurs: Quantization Noise Floor vs. I/Q Mirror Image',
        scenario:
          'In the lab, an SDR demodulating an SSB-USB telemetry tone shows both an elevated broadband noise floor across the entire FFT AND a sharp unwanted tone at −fm (−240 Hz). The ADC is 6-bit and I/Q gain/phase skew is 12% / 10°.',
        requirements: [
          'Separate which hardware impairment causes the broadband floor vs. the discrete −fm mirror tone.',
          'Quantify the expected improvement from upgrading to 12-bit ADC + digital I/Q correction.',
        ],
        hints: [
          'Compare ideal SQNR for 6 bits vs. 12 bits using 6.02B + 1.76.',
          'Use the IRR equation for ε = 0.12, Δφ = 10° = 0.1745 rad.',
        ],
        workedSolution: [
          'Broadband noise floor comes from 6-bit ADC quantization: SQNR_6b = 6.02(6) + 1.76 = 37.88 dB. Upgrading to 12 bits raises SQNR to 74.00 dB (+36.12 dB noise-floor drop).',
          'Discrete −240 Hz spur comes from I/Q mismatch: IRR ≈ 10·log10(4 / (0.12² + 0.1745²)) = 10·log10(4 / 0.04486) ≈ 19.5 dB (exact formula gives 19.5 dB). Digital Gram–Schmidt I/Q calibration restores IRR > 55–65 dB.',
        ],
        justificationSummary:
          'Broadband spur-free dynamic range is gated by ADC bit resolution (6.02 dB/bit), while symmetric −f mirror ghosts come from analog I/Q gain/phase skew.',
      },
      {
        id: 'adv-sdr-dc-2',
        title: 'Preventing Blocker Saturation & Aliasing in an 8-Bit vs. 14-Bit SDR',
        scenario:
          'An inexpensive 8-bit SDR receiver sits 100 m from an FM broadcast tower (+45 dB stronger than a weak −90 dBm amateur SSB signal). Determine why lowering LNA gain or upgrading ADC bit depth is required, and specify where anti-aliasing filtering belongs.',
        requirements: [
          'Compare the 8-bit ADC theoretical dynamic range against the 45 dB blocker-to-signal ratio.',
          'Explain why a digital FIR filter after the ADC cannot undo aliasing or clipping.',
        ],
        hints: [
          'Check 8-bit SQNR = 49.9 dB: once the blocker sits near full scale, a −45 dB weak signal rides just 5 dB above the quantization floor!',
        ],
        workedSolution: [
          'An 8-bit ADC gives only 49.9 dB theoretical SQNR (~46 dB practical ENOB). A +45 dB strong blocker leaves barely 1–5 dB SNR for the weak desired signal—or clips the ADC completely if gain is too high, creating severe intermodulation spurs.',
          'Mitigation: insert an analog RF pre-selector filter before the LNA/ADC to attenuate the out-of-band FM tower, and step up to a 12–16 bit ADC (74–98 dB SQNR) to preserve headroom without sacrificing sensitivity.',
        ],
        justificationSummary:
          'ADC dynamic range and analog pre-selection define real SDR resilience; DSP software cannot reconstruct signals destroyed by front-end clipping or Nyquist aliasing.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-sdr-exp-1',
        title: 'ADC Quantization, I/Q Imbalance IRR, FIR Filtering & Nyquist Aliasing',
        objective:
          'Inspect ADC quantization noise, watch −f mirror spurs appear under I/Q mismatch, tune 33-tap FIR cutoffs, and push baseband tone frequency past fs/2 to trigger Nyquist aliasing.',
        controlsUsed: [
          'RF Waveform Mode (SSB-USB, AM, DSB-SC, FM, QPSK), ADC Bits (4–16 bit)',
          'Test Tone Frequency (120–6,000 Hz), DSP Sample Rate (4096 / 8192 / 16384 sps)',
          'I/Q Gain & Phase Imbalance, FIR Cutoff Ratio, Hilbert Analytic Toggle',
        ],
        computedMetrics: [
          'Ideal vs. Measured SQNR (dB), Quantization Step Δ, Image Rejection Ratio (dB), Output SINAD (dB), Nyquist Freq (fs/2), FFT Bin Δf, Aliasing Indicator',
        ],
        simplifiedAssumptions: [
          'Software simulation operates on normalized ±1.25 V full-scale DSP streams; analog LO DC offset leakage and PA nonlinear IP3 effects are omitted.',
        ],
        observationPrompts: [
          'Set Sample Rate to 4096 sps (Nyquist 2048 Hz) and raise Tone Frequency to 2800 Hz in DSB-SC/AM mode to observe spectral folding to 1296 Hz.',
          'Set I/Q Gain Imbalance to 15% and Phase Imbalance to 15°, then compare Image Rejection Ratio and the negative-frequency mirror spur in the two-sided FFT.',
        ],
      },
      {
        id: 'adv-sdr-exp-2',
        title: 'Hilbert Analytic Conversion & Multi-Standard Software Demodulation',
        objective:
          'Test how toggling Hilbert analytic conversion and tuning the 33-tap FIR low-pass filter shapes SSB-USB, FM, and QPSK baseband recovery.',
        controlsUsed: [
          'RF Waveform Mode (SSB-USB, FM, QPSK), Hilbert Analytic Conversion Toggle',
          'FIR LPF Cutoff Ratio (0.10–0.45), RF Front-End SNR (6–34 dB)',
        ],
        computedMetrics: [
          'LPF Cutoff (Hz), FIR Magnitude |H(f)|, Time-Domain Recovered Baseband vs. Reference, I/Q Trajectory',
        ],
        simplifiedAssumptions: [
          '33-tap Hann-windowed sinc FIR demonstrates finite transition-band roll-off rather than multi-stage polyphase CIC/FIR decimation chains.',
        ],
        observationPrompts: [
          'Inspect the FIR Magnitude |H(f)| curve as LPF Cutoff Ratio moves from 0.12 to 0.42 and track out-of-band noise leakage in Output SINAD.',
          'Switch from SSB-USB to QPSK on the identical ADC hardware to verify pure-DSP software reconfigurability.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-sdr-qc-1',
        category: 'numerical',
        prompt:
          'A real-valued SDR ADC runs at fs = 16,384 samples/s using a 512-point FFT. What are the Nyquist frequency and FFT bin resolution Δf, and where does a 9,500 Hz input tone alias?',
        equationLatex: 'f_{\\text{Nyq}} = \\frac{f_s}{2}, \\quad \\Delta f = \\frac{f_s}{N_{\\text{FFT}}}',
        options: [
          'f_Nyq = 8,192 Hz; Δf = 32 Hz; 9,500 Hz aliases to 6,884 Hz',
          'f_Nyq = 16,384 Hz; Δf = 64 Hz; no aliasing occurs',
          'f_Nyq = 8,192 Hz; Δf = 16 Hz; 9,500 Hz aliases to 1,308 Hz',
          'f_Nyq = 4,096 Hz; Δf = 32 Hz; 9,500 Hz aliases to 2,616 Hz',
        ],
        correctIndex: 0,
        explanation:
          'f_Nyq = 16,384 / 2 = 8,192 Hz; Δf = 16,384 / 512 = 32 Hz; alias = |9,500 − 16,384| = 6,884 Hz.',
      },
      {
        id: 'adv-sdr-qc-2',
        category: 'conceptual',
        prompt:
          'Why does increasing ADC resolution from 8 bits to 14 bits improve an SDR’s ability to receive a faint signal next to a strong blocker?',
        options: [
          'Each bit lowers quantization noise by 6.02 dB (36.1 dB total improvement), widening Spur-Free Dynamic Range so the weak signal stays well above the quantization noise floor.',
          'A 14-bit ADC automatically raises sampling rate fs by 6×.',
          '14-bit quantization eliminates analog mixer I/Q phase skew.',
          'More ADC bits increase antenna radiation efficiency.',
        ],
        correctIndex: 0,
        explanation:
          'SQNR = 6.02B + 1.76 dB improves from 49.9 dB (8-bit) to 86.0 dB (14-bit), providing 36.1 dB extra dynamic range headroom.',
      },
      {
        id: 'adv-sdr-qc-3',
        category: 'interpretation',
        prompt:
          'On the SDR two-sided baseband FFT, a clean peak at +240 Hz is accompanied by an unwanted spur at −240 Hz only 21 dB lower. Adjusting which receiver stage fixes this?',
        options: [
          'Calibrating quadrature I/Q gain balance and 90° LO phase orthogonality (improving Image Rejection Ratio).',
          'Increasing the FIR low-pass filter tap count.',
          'Lowering ADC resolution from 16 bits to 8 bits.',
          'Turning off the anti-aliasing filter.',
        ],
        correctIndex: 0,
        explanation:
          'A symmetric mirror spur at −fm opposite +fm is the signature of complex I/Q amplitude/phase imbalance.',
      },
      {
        id: 'adv-sdr-qc-4',
        category: 'misconception',
        prompt:
          'Can a 65-tap digital FIR low-pass filter inside the FPGA remove an out-of-band FM interferer that already aliased into the first Nyquist zone during ADC sampling?',
        options: [
          'No—once sampled above fs/2, the aliased energy is mathematically indistinguishable from an in-band signal and must be rejected BEFORE the ADC by an analog anti-aliasing filter.',
          'Yes—increasing FIR taps above 33 removes all aliased spurs.',
          'Yes—by toggling Hilbert conversion after the ADC.',
          'Yes—by computing a larger 4096-point FFT.',
        ],
        correctIndex: 0,
        explanation:
          'Sampling folds high frequencies permanently into [0, fs/2]; analog pre-filtering ahead of the ADC is the only barrier against aliasing.',
      },
      {
        id: 'adv-sdr-qc-5',
        category: 'design-decision',
        prompt:
          'When converting an SDR platform from an analog superheterodyne receiver to a programmable transmitter (DUC + DAC), which two digital DSP operations replace receiver DDC and FIR decimation?',
        options: [
          'Pulse-shaping / interpolation FIR filtering followed by complex Digital Up-Conversion (DUC) to an IF or Zero-IF DAC.',
          'Envelope diode rectification followed by AGC compression.',
          'Sub-Nyquist undersampling without a reconstruction filter.',
          'Increasing LNA noise figure before the power amplifier.',
        ],
        correctIndex: 0,
        explanation:
          'SDR Tx reverses Rx: symbols/audio are interpolated and spectrally shaped by FIR filters, up-converted by a complex NCO (DUC), converted by DACs, and smoothed by an analog reconstruction filter.',
      },
    ],
    references: [
      {
        title: 'Software-Defined Radio for Engineers (Chapters 2–6: I/Q, Sampling, DDC & Architecture)',
        source: 'T. F. Collins, R. Getz, D. Pu, A. M. Wyglinski (Artech House / Analog Devices)',
        category: 'textbook',
        scopeNote: 'Industry-standard undergraduate engineering text detailing AD936x transceivers, IRR, ADC SQNR, and DDC/DUC DSP.',
      },
      {
        title: 'Understanding Digital Signal Processing (3rd Ed.)',
        source: 'Richard G. Lyons (Prentice Hall)',
        category: 'textbook',
        scopeNote: 'Rigorous reference on quadrature I/Q processing, Hilbert filters, aliasing, and windowed-sinc FIR design.',
      },
      {
        title: 'MogedLab Complex Baseband SDR DSP Engine Note',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Models quantization, DDC mixing, 33-tap Hann-sinc FIR filtering, Hilbert phasing, IRR, and Nyquist aliasing in normalized DSP units; omits analog PA nonlinearity and LO DC leakage.',
      },
    ],
  },

  {
    applicationId: 'app-radar-systems',
    overview: {
      whatItDoes:
        'Phased-Array and Pulse-Doppler Radar systems steer microwave beams electronically without mechanical rotation while transmitting coherent trains of Linear-FM (LFM) chirped pulses to simultaneously measure target azimuth, slant range, and radial velocity amidst clutter and thermal noise.',
      whereUsed: [
        'Air-traffic control, terminal Doppler weather radar (NEXRAD), and maritime collision-avoidance navigation.',
        'Active Electronically Scanned Array (AESA) airborne/naval surveillance and multi-target tracking radars.',
        'Automotive 77 GHz FMCW/chirp ADAS radar and spaceborne Synthetic Aperture Radar (SAR) terrain imaging.',
      ],
      whyItMatters:
        'Unmodulated short pulses force an impossible trade-off between fine range resolution (requiring microsecond/nanosecond brevity) and long detection range (requiring high average energy). Simultaneously, Pulse Repetition Frequency (PRF) couples maximum unambiguous range and maximum unambiguous Doppler velocity into a core radar design dilemma.',
      whatStudentsLearn:
        'Students integrate Chapter 1 rectangular-pulse Fourier duality and LTI matched filtering, Chapter 3 linear-FM chirp phase modulation, Chapter 4 two-way propagation and AWGN thresholding, and Chapter 5 discrete Doppler FFT sampling/aliasing into complete phased-array and pulse-Doppler system design.',
    },
    objectives: [
      {
        id: 'rad-lo-1',
        code: 'LO-RAD-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute phased-array ULA progressive phase shifts Δφ = −2π(d/λ)sin(θ0), beamwidth, and grating-lobe angles when d/λ violates spatial sampling limits.',
      },
      {
        id: 'rad-lo-2',
        code: 'LO-RAD-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze how LFM chirp pulse compression decouples energy duration (τ) from range resolution (c/(2B)) via matched-filter time-bandwidth processing gain BT.',
      },
      {
        id: 'rad-lo-3',
        code: 'LO-RAD-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate the two-way R⁴ radar range equation and the fundamental PRF range–velocity ambiguity trade-off (R_unamb = c/(2·PRF) vs. v_unamb = ±λ·PRF/4).',
      },
      {
        id: 'rad-lo-4',
        code: 'LO-RAD-4',
        bloomVerb: 'Design',
        statement:
          'Design coherent pulse-Doppler waveforms and MTI/Doppler FFT filters to resolve moving aircraft targets buried beneath stationary ground/sea clutter without false range or blind-speed ambiguities.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-rad-1', label: 'Waveform & LFM Chirp', sublabel: 'τ duration, B chirp sweep' },
        { id: 'adv-rad-2', label: 'T/R Modules & ULA', sublabel: 'Δφ = −2π(d/λ)sin θ0' },
        { id: 'adv-rad-3', label: 'Two-Way Channel', sublabel: '1/R⁴ loss + Clutter + Doppler' },
        { id: 'adv-rad-4', label: 'LNA & I/Q DDC', sublabel: 'Coherent phase preservation' },
        { id: 'adv-rad-5', label: 'Matched Filter (Fast)', sublabel: 'IFFT(FFT(rx)·FFT*(tx))' },
        { id: 'adv-rad-6', label: 'Doppler FFT (Slow)', sublabel: 'CPI clutter notch + CFAR' },
      ],
      blockRoles: [
        {
          block: 'Coherent Exciter & LFM Chirp Generator',
          stage: 'Waveform Synthesis',
          role: 'Generates phase-coherent trains of quadratic-phase LFM pulses at a stable PRF so pulse-to-pulse target phase rotation tracks radial velocity.',
          keyMetricOrSpec: 'τ = 1–50 μs, B = 1–50+ MHz, BT = B·τ',
        },
        {
          block: 'Phased-Array T/R Modules & Radiating Elements',
          stage: 'Electronic Beam Steering',
          role: 'Applies programmable phase shifts Δφ = −2π(d/λ)sin(θ0) across N elements spaced near d ≈ λ/2 to steer beams in microseconds without moving parts.',
          keyMetricOrSpec: 'd/λ ≤ 1/(1 + |sin θ_max|) to prevent grating lobes',
        },
        {
          block: 'Fast-Time Matched Filter (Pulse Compressor)',
          stage: 'Range Signal Processing',
          role: 'Correlates arriving echoes against the conjugated transmitted chirp via FFT multiplication, collapsing long pulse energy into a ΔR = c/(2B) spike with BT SNR gain.',
          keyMetricOrSpec: 'ΔR = c/(2B), Gain = 10·log10(BT) dB',
        },
        {
          block: 'Slow-Time Coherent Doppler FFT & Clutter Filter',
          stage: 'Velocity & MTI Processing',
          role: 'Transforms complex samples at fixed range gates across M coherent pulses (CPI), isolating moving targets (fd ≠ 0) from huge stationary 0 m/s ground/sea clutter.',
          keyMetricOrSpec: 'v_unamb = ±λ·PRF/4, blind speeds k·λ·PRF/2',
        },
      ],
      domainDistinctions: [
        {
          title: 'Simple Pulsed Radar vs. Phased-Array vs. Pulse-Doppler Architecture',
          detail:
            'A basic pulsed radar measures range via delay (c·t/2) using an unmodulated short pulse and rotating dish, struggling with resolution-vs-energy and ground clutter. Adding a Phased Array enables agile electronic beam steering (microseconds vs. seconds). Adding Coherent Pulse-Doppler + LFM Chirp Compression extracts both fine range resolution and signed Doppler velocity to reject stationary clutter.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'rad-prin-mf',
        title: 'Time-Bandwidth Duality, LFM Chirps & Matched Filtering',
        explanation:
          'Chapter 1 establishes that narrow time pulses have wide sinc spectra and that the matched filter h(t) = s*(T − t) maximizes output SNR = 2E/N0 regardless of pulse shape. Sweeping frequency linearly (Chapter 3 FM) packs high bandwidth B inside a long energetic pulse τ.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-3', equationId: 'eq-rect-sinc', label: 'Ch 1 · Pulse Time-Bandwidth Duality' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-1', equationId: 'eq-matched-filter-snr', label: 'Ch 4 · Matched Filter SNR' },
        ],
      },
      {
        id: 'rad-prin-doppler',
        title: 'Slow-Time Coherent Sampling & Doppler Aliasing (Nyquist on PRF)',
        explanation:
          'Sampling target phase once per Pulse Repetition Interval (T_PRI = 1/PRF) turns PRF into a temporal sampling rate for Doppler frequency fd: whenever |fd| > PRF/2, velocity wraps around exactly via Chapter 5 Nyquist aliasing.',
        chapterLinks: [
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-1', equationId: 'eq-nyquist-sampling', label: 'Ch 5 · Sampling & Aliasing' },
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-4', equationId: 'eq-iq-envelope', label: 'Ch 1 · Complex I/Q Phase Rotation' },
        ],
      },
      {
        id: 'rad-prin-r4',
        title: 'Two-Way R⁴ Radar Range Attenuation',
        explanation:
          'Unlike one-way communications links (1/R² in Chapter 4 Friis transmission), radar waves spread 1/(4πR²) outbound to the target RCS σ and another 1/(4πR²) returning to the radar aperture, yielding 1/R⁴ received echo scaling.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-6', equationId: 'eq-friis-transmission', label: 'Ch 4 · Propagation Scaling' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-rad-eq-array',
        name: 'Phased-Array Steering Phase Shift & Grating-Lobe Condition',
        latex:
          '\\Delta\\phi = -2\\pi\\frac{d}{\\lambda}\\sin\\theta_0, \\qquad \\frac{d}{\\lambda} \\le \\frac{1}{1 + |\\sin\\theta_{\\max}|}',
        variables: [
          { symbol: 'd', meaning: 'Uniform spacing between adjacent antenna elements', unit: 'm' },
          { symbol: '\\lambda', meaning: 'Radar RF wavelength (c / fc)', unit: 'm' },
          { symbol: '\\theta_0', meaning: 'Commanded electronic beam steering angle', unit: 'deg' },
          { symbol: '\\theta_{\\max}', meaning: 'Maximum scan angle from broadside', unit: 'deg' },
        ],
        assumptions: ['Uniform linear array with isotropic or cosine-weighted element patterns.'],
        whenToUse:
          'Use to program phase-shifter words across T/R modules and verify that spatial aliasing (grating lobes) will not create false angular ghost targets.',
        physicalInterpretation:
          'Spatial spacing d acts like temporal sampling interval Ts; exceeding λ/(1 + |sin θ_max|) causes spatial aliasing—an identical full-gain copy of the main beam pointing in a false direction!',
      },
      {
        id: 'adv-rad-eq-range',
        name: 'Radar Range Resolution, Pulse Compression & Two-Way Radar Equation',
        latex:
          '\\Delta R_{\\text{uncomp}} = \\frac{c\\tau}{2}, \\quad \\Delta R_{\\text{comp}} = \\frac{c}{2B}, \\quad P_r = \\frac{P_t G^2 \\lambda^2 \\sigma}{(4\\pi)^3 R^4 L}',
        variables: [
          { symbol: '\\tau', meaning: 'Transmitted pulse duration', unit: 's' },
          { symbol: 'B', meaning: 'LFM chirp frequency sweep bandwidth', unit: 'Hz' },
          { symbol: '\\sigma', meaning: 'Target radar cross section (RCS)', unit: 'm²' },
          { symbol: 'R', meaning: 'Target slant range', unit: 'm' },
        ],
        assumptions: ['Monostatic radar (Gt = Gr = G) observing a point scatterer in free space.'],
        whenToUse:
          'Use to compute range resolution improvement factor BT and maximum detection range.',
        physicalInterpretation:
          'Matched-filter pulse compression concentrates a long pulse’s energy (P_avg·τ) into an effective duration 1/B, raising peak SNR by factor BT while sharpening range resolution by Bτ.',
      },
      {
        id: 'adv-rad-eq-ambig',
        name: 'PRF Range–Doppler Ambiguity & Blind Speeds',
        latex:
          'R_{\\text{unamb}} = \\frac{c}{2\\,\\text{PRF}}, \\qquad f_d = \\frac{2 v_r f_c}{c}, \\qquad v_{\\text{unamb}} = \\pm\\frac{\\lambda\\,\\text{PRF}}{4}, \\qquad v_{\\text{blind},k} = k\\frac{\\lambda\\,\\text{PRF}}{2}',
        variables: [
          { symbol: '\\text{PRF}', meaning: 'Pulse Repetition Frequency (1 / T_PRI)', unit: 'Hz' },
          { symbol: 'v_r', meaning: 'Target radial closing velocity (+ inbound)', unit: 'm/s' },
          { symbol: 'f_d', meaning: 'Two-way Doppler frequency shift', unit: 'Hz' },
        ],
        assumptions: ['Constant-PRF coherent pulse train; stationary clutter sits around fd = 0 Hz.'],
        whenToUse:
          'Use to check whether distant targets wrap into shorter apparent range gates (second-time-around echoes) or fast targets alias past ±PRF/2.',
        physicalInterpretation:
          'Raising PRF clears Doppler ambiguity and blind speeds but shrinks unambiguous range; lowering PRF extends unambiguous range at the cost of Doppler aliasing (solved operationally using staggered multi-PRF waveforms).',
      },
    ],
    systemComparison: {
      title: 'Phased-Array vs. Basic Pulsed vs. Coherent Pulse-Doppler LFM Radar',
      subtitle: 'How waveform and aperture upgrades resolve agility, energy-resolution, and clutter limits',
      columns: ['Basic Non-Coherent Pulsed Radar', 'Electronically Steered Phased-Array', 'Coherent LFM Pulse-Doppler AESA'],
      rows: [
        {
          criterion: 'Beam Steering Mechanism',
          values: ['Mechanical pedestal rotation (seconds per scan)', 'Electronic progressive phase shift Δφ (microseconds per beam)', 'Agile electronic beam scheduling + adaptive track dwells'],
        },
        {
          criterion: 'Range Resolution vs. Energy',
          values: ['Coupled: ΔR = cτ/2 forces tiny τ and huge peak power', 'Depends on exciter waveform', 'Decoupled: long τ carries energy while LFM B sets ΔR = c/(2B)'],
        },
        {
          criterion: 'Clutter Rejection & Velocity',
          values: ['Cannot measure velocity; ground clutter saturates display', 'Spatial sidelobe nulling only unless coherent', 'Slow-time Doppler FFT separates moving targets from 0 m/s clutter'],
        },
        {
          criterion: 'Range–Doppler Ambiguity Handling',
          values: ['Low PRF only; avoids range folding without Doppler discrimination', 'Single-PRF trade between R_unamb and v_unamb', 'Staggered / multi-PRF schedules resolve range & velocity via CRT'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-rad-ex-1',
        title: 'Phased-Array Steering Phase Shift & Grating-Lobe False Target Angle',
        problemStatement:
          'A 16-element X-band (fc = 10 GHz) phased-array radar must scan electronically up to ±60°. Compute element spacing d and progressive phase shift Δφ to steer to θ0 = +35° using d = 0.50λ. Then calculate where a false grating lobe appears if spacing is relaxed to d = 0.80λ at θ0 = +35°.',
        given: [
          'fc = 10 GHz (λ = c/fc = 2.998 cm), θ0 = +35°, θ_max = 60°',
          'Standard d = 0.50λ vs. undersampled d = 0.80λ',
        ],
        required: 'Compute max grating-lobe-free spacing d_max/λ, progressive shift Δφ at d = 0.50λ, and grating-lobe angle θ_g at d = 0.80λ.',
        equationLatex:
          '\\frac{d_{\\max}}{\\lambda} = \\frac{1}{1 + \\sin\\theta_{\\max}}, \\quad \\Delta\\phi = -2\\pi\\frac{d}{\\lambda}\\sin\\theta_0, \\quad \\sin\\theta_g = \\sin\\theta_0 - \\frac{\\lambda}{d}',
        substitutionLatex:
          '\\frac{d_{\\max}}{\\lambda} = \\frac{1}{1 + \\sin 60^\\circ}, \\quad \\Delta\\phi = -2\\pi(0.50)\\sin 35^\\circ, \\quad \\sin\\theta_g = \\sin 35^\\circ - \\frac{1}{0.80}',
        intermediateSteps: [
          'Grating-lobe limit for ±60° scan: d_max/λ = 1 / (1 + 0.8660) = 0.5359 (d ≤ 1.607 cm).',
          'At d = 0.50λ = 1.499 cm and θ0 = +35°: Δφ = −π(0.57358) = −1.802 rad = −103.24° per element.',
          'At d = 0.80λ and θ0 = +35°: sin(θ_g) = 0.57358 − 1.25 = −0.67642 → θ_g = arcsin(−0.67642) = −42.56°.',
        ],
        finalAnswer:
          'Max spacing = 0.536λ; Δφ = −103.24°/element at d = 0.5λ; at d = 0.80λ a full-gain ghost grating lobe forms at −42.6°!',
        engineeringInterpretation:
          'Grating lobes are spatial aliasing: a target sitting at −42.6° produces the exact same inter-element phase progression modulo 2π as a real target at +35°, deceiving both azimuth estimation and clutter rejection.',
      },
      {
        id: 'adv-rad-ex-2',
        title: 'LFM Pulse Compression, Range Folding & Doppler Aliasing Dilemma',
        problemStatement:
          'A C-band pulse-Doppler radar (fc = 5.6 GHz) transmits τ = 12 μs LFM chirps with B = 25 MHz at PRF = 6.0 kHz. A target flies at true range R = 31.0 km with approaching radial velocity vr = +140 m/s. Compute uncompressed vs. compressed resolution, compression gain, unambiguous range/velocity, and apparent folded range and velocity.',
        given: [
          'fc = 5.6 GHz (λ = 0.053534 m), τ = 12 μs, B = 25 MHz, PRF = 6.0 kHz',
          'True target R = 31.0 km, vr = +140 m/s',
        ],
        required: 'Compute ΔR_uncomp, ΔR_comp, BT gain (dB), R_unamb, R_app, fd, ±v_unamb, and v_app.',
        equationLatex:
          '\\Delta R_{\\text{comp}} = \\frac{c}{2B}, \\quad R_{\\text{unamb}} = \\frac{c}{2\\,\\text{PRF}}, \\quad f_d = \\frac{2 v_r f_c}{c}, \\quad v_1 = \\frac{\\lambda\\,\\text{PRF}}{2}',
        substitutionLatex:
          '\\Delta R_{\\text{comp}} = \\frac{2.9979\\times 10^8}{2(25\\times 10^6)}, \\quad R_{\\text{unamb}} = \\frac{2.9979\\times 10^8}{12{,}000}, \\quad f_d = \\frac{2(140)(5.6\\times 10^9)}{2.9979\\times 10^8}',
        intermediateSteps: [
          'Uncompressed ΔR = cτ/2 = 1,798.8 m; Compressed ΔR = c/(2B) = 6.00 m (300× finer!).',
          'Time-bandwidth product BT = (25 × 10⁶)(12 × 10⁻⁶) = 300 → compression gain = 10·log10(300) = +24.77 dB.',
          'Unambiguous range R_unamb = 24.98 km. Since 31.0 km > 24.98 km, target folds to R_app = 31.0 − 24.98 = 6.02 km!',
          'True Doppler shift fd = +5,230.3 Hz (+5.23 kHz). Nyquist Doppler span is ±PRF/2 = ±3.0 kHz (±v_unamb = ±80.30 m/s; blind speed v1 = 160.60 m/s).',
          'Aliased Doppler = 5.23 − 6.00 = −0.77 kHz → apparent velocity v_app = 140 − 160.60 = −20.6 m/s (target appears to be receding slowly!).',
        ],
        finalAnswer:
          'ΔR improves from 1,799 m to 6.00 m (+24.77 dB gain); R_unamb = 24.98 km (folds to 6.02 km); v_unamb = ±80.3 m/s (fd = +5.23 kHz aliases to −20.6 m/s).',
        engineeringInterpretation:
          'A single constant PRF of 6 kHz simultaneously aliases BOTH range (31 km → 6 km) and velocity (+140 m/s → −20.6 m/s). Operational radars resolve both ambiguities by cycling through multiple staggered PRFs and applying Chinese Remainder Theorem unwrapping.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-rad-dc-1',
        title: 'Challenge 1: Phased-Array Grating-Lobe Elimination Under Cost & Scan Constraints',
        scenario:
          'An X-band (9.5 GHz, λ = 3.16 cm) coastal radar panel needs electronic scanning across ±50° azimuth while minimizing T/R module count. A hardware engineer proposes element spacing d = 2.4 cm (0.76λ) to cover the aperture with 33% fewer T/R modules.',
        requirements: [
          'Determine mathematically whether d = 0.76λ meets grating-lobe-free scanning at ±50°.',
          'Specify the maximum allowable physical spacing in cm and explain the operational risk of keeping 2.4 cm.',
        ],
        hints: [
          'Check d/λ ≤ 1 / (1 + sin 50°).',
          'Test θ0 = +50° with d/λ = 0.76: does sin(θ0) − λ/d fall inside [−1, +1]?',
        ],
        workedSolution: [
          'Maximum safe spacing: d_max/λ = 1 / (1 + sin 50°) = 1 / 1.7660 = 0.5662 → d_max = 0.5662 × 3.156 cm = 1.79 cm.',
          'At d = 0.76λ and θ0 = +50°: sin(θ_g) = 0.7660 − (1/0.76) = 0.7660 − 1.3158 = −0.5498 → θ_g = −33.35°!',
          'Decision: Reject d = 2.4 cm; enforce d ≤ 1.79 cm (typically 0.50–0.55λ) or restrict scan angle below arcsin(1/0.76 − 1) = 18.4°, because a full-gain grating lobe at −33.4° injects massive ground clutter and ghost ships into the receiver.',
        ],
        justificationSummary:
          'Physical spacing must satisfy d ≤ 1.79 cm (0.566λ) for ±50° scans; cutting T/R count via wider spacing creates severe −33.4° ghost beams.',
      },
      {
        id: 'adv-rad-dc-2',
        title: 'Challenge 2: LFM Chirp Waveform Design for Peak-Power-Limited Solid-State Radar',
        scenario:
          'An airport surveillance radar uses GaN solid-state amplifiers capped at Pt_peak = 2.0 kW, yet requires at least the pulse energy of a 10 μs pulse (20 mJ/pulse) AND range resolution ΔR ≤ 3.0 m to separate adjacent aircraft on parallel runways.',
        requirements: [
          'Prove why an unmodulated short pulse fails either the resolution requirement or the pulse energy budget.',
          'Specify pulse width τ, LFM chirp bandwidth B, time-bandwidth product BT, and compression gain.',
        ],
        hints: [
          'A 3.0 m unmodulated pulse requires τ = 2ΔR/c = 20 ns (delivering only 2000 × 20 ns = 0.04 mJ—500× too weak!).',
          'Use ΔR = c/(2B) ≤ 3.0 m to solve for minimum B.',
        ],
        workedSolution: [
          'Unmodulated 3.0 m pulse needs τ = 2(3.0) / 2.998×10⁸ = 20 ns → energy = 2,000 W × 20 ns = 40 μJ (27 dB energy deficit below 20 mJ!).',
          'LFM Chirp Solution: Keep τ = 10 μs (delivers full 20 mJ energy at 2 kW peak) and sweep bandwidth B ≥ c / (2 × 3.0) = 50.0 MHz.',
          'Resulting BT = (50 × 10⁶)(10 × 10⁻⁶) = 500 → compression processing gain = 10·log10(500) = +26.99 dB with clean 3.0 m range resolution.',
        ],
        justificationSummary:
          'A 10 μs / 50 MHz LFM chirp preserves all 20 mJ solid-state pulse energy while matching the 3.0 m resolution of a 20 ns impulse via 27 dB matched-filter gain.',
      },
      {
        id: 'adv-rad-dc-3',
        title: 'Challenge 3: Medium-PRF Selection for Stationary Clutter Rejection Without Blind Speeds',
        scenario:
          'An S-band (3.0 GHz, λ = 10.0 cm) radar tracks commercial airliners up to ±240 m/s out to 60 km range amidst heavy 0 m/s mountain clutter. A designer chooses PRF = 2.0 kHz.',
        requirements: [
          'Check unambiguous range and unambiguous velocity at PRF = 2.0 kHz.',
          'Identify all blind speeds up to 240 m/s and propose how staggered PRFs solve the dilemma.',
        ],
        hints: [
          'Compute R_unamb = c/(2·2000) = 74.95 km.',
          'Compute v_blind,1 = λ·PRF/2 = 0.10 × 2000 / 2 = 100 m/s!',
        ],
        workedSolution: [
          'At PRF = 2.0 kHz: R_unamb = 74.95 km > 60 km (range is completely unambiguous!).',
          'However, ±v_unamb = ±(0.10 × 2000)/4 = ±50 m/s, and blind speeds occur at k·(λ·PRF/2) = ±100 m/s, ±200 m/s! An airliner cruising at 100 m/s or 200 m/s aliases directly onto 0 Hz and is erased by the stationary clutter notch!',
          'Fix: Burst-to-burst staggered Medium-PRF (e.g., alternating PRF1 = 2.0 kHz, PRF2 = 2.3 kHz, PRF3 = 2.7 kHz). Because blind speeds move to 115 m/s and 135 m/s on the other bursts, targets are never simultaneously blind across all PRFs and velocity folds unwrap uniquely.',
        ],
        justificationSummary:
          'Constant 2.0 kHz PRF clears 60 km range but creates blind speeds every 100 m/s inside the clutter notch; staggered multi-PRF bursts restore unambiguous velocity detection.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-rad-exp-1',
        title: 'Experiment 1: Phased-Array ULA Electronic Steering & Grating Lobes',
        objective:
          'Vary array element count (8–32), spacing d/λ (0.45–1.20), and electronic steering angle θ0 to visualize main-lobe sharpening and spatial grating-lobe formation.',
        controlsUsed: ['ULA Elements (8 / 16 / 32)', 'Element Spacing (d/λ)', 'Beam Steering Angle (−60° to +60°)'],
        computedMetrics: ['3 dB Beamwidth (deg)', 'Grating Lobe Warning & Angle (deg)', 'Normalized Angular Beam Pattern (dB)'],
        simplifiedAssumptions: ['Models far-field isotropic linear array pattern without mutual element coupling.'],
        observationPrompts: [
          'Keep d/λ = 0.50 and sweep steering angle to +50° (zero grating lobes); then push d/λ to 0.85 and observe the large ghost grating lobe appear on the opposite side.',
        ],
      },
      {
        id: 'adv-rad-exp-2',
        title: 'Experiment 2: LFM Chirp Pulse Compression & Matched-Filter SNR Gain',
        objective:
          'Compare an unmodulated pulse against an LFM chirp under low SNR (−8 dB) to measure range resolution ΔR = c/(2B) and BT processing gain.',
        controlsUsed: ['Pulse Compression Toggle', 'Pulse Width τ (2–24 μs)', 'Chirp Bandwidth B (2–50 MHz)', 'Pre-Filter Echo SNR'],
        computedMetrics: ['Effective vs. Uncompressed Range Res (m)', 'Time-Bandwidth Product (BT)', 'Compression Gain (dB)', 'Peak/Sidelobe Ratio (dB)'],
        simplifiedAssumptions: ['Echo amplitude uses SNR-normalized point-target return so matched-filter peaks remain inspectable across ranges.'],
        observationPrompts: [
          'Lower Echo SNR to −6 dB and toggle Pulse Compression OFF vs. ON to watch the target peak rise cleanly out of thermal noise.',
        ],
      },
      {
        id: 'adv-rad-exp-3',
        title: 'Experiment 3: Pulse-Doppler Clutter Rejection, Range Folding & Velocity Aliasing',
        objective:
          'Toggle stationary 0 m/s clutter, vary PRF and target velocity/range past R_unamb and ±v_unamb, and observe MTI/Doppler separation and ambiguity wrap-around.',
        controlsUsed: ['Stationary Clutter Toggle', 'PRF (2–15 kHz)', 'Target Range (3–45 km)', 'Target Velocity (−300 to +300 m/s)'],
        computedMetrics: ['Unambiguous Range & Apparent Folded Range (km)', 'Unambiguous Velocity (±m/s)', 'Range/Doppler Ambiguity Flags', 'Clutter Notch Separation'],
        simplifiedAssumptions: ['Uses 16-pulse coherent CPI with Hann windowing and stationary zero-Doppler point clutter model.'],
        observationPrompts: [
          'Raise PRF from 3 kHz to 8 kHz (R_unamb drops to 18.7 km) while Target Range is 28 km to trigger second-time-around range folding.',
          'At PRF = 3 kHz and fc = 5.6 GHz (v_unamb ≈ ±40 m/s), sweep Target Velocity past +80 m/s to watch the Doppler peak wrap around to negative apparent velocity.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-rad-qc-1',
        category: 'numerical',
        prompt:
          'A phased-array radar uses element spacing d = 0.75λ and steers its main beam electronically to θ0 = +40°. At what azimuth angle does a spatial grating lobe appear?',
        equationLatex: '\\sin\\theta_g = \\sin\\theta_0 - \\frac{\\lambda}{d}',
        options: ['−43.7°', '+43.7°', '−18.2°', 'No grating lobe forms until d > 1.0λ'],
        correctIndex: 0,
        explanation:
          'sin(θ_g) = sin(40°) − 1/0.75 = 0.6428 − 1.3333 = −0.6905 → θ_g = arcsin(−0.6905) = −43.67° ≈ −43.7°.',
      },
      {
        id: 'adv-rad-qc-2',
        category: 'numerical',
        prompt:
          'An X-band (10.0 GHz, λ = 3.00 cm) pulse-Doppler radar operates at PRF = 8.0 kHz. What are its maximum unambiguous range R_unamb and first nonzero blind speed v1?',
        equationLatex: 'R_{\\text{unamb}} = \\frac{c}{2\\,\\text{PRF}}, \\quad v_1 = \\frac{\\lambda\\,\\text{PRF}}{2}',
        options: [
          'R_unamb = 18.74 km; v1 = 120.0 m/s',
          'R_unamb = 37.47 km; v1 = 60.0 m/s',
          'R_unamb = 18.74 km; v1 = 240.0 m/s',
          'R_unamb = 9.37 km; v1 = 120.0 m/s',
        ],
        correctIndex: 0,
        explanation:
          'R_unamb = 2.9979×10⁸ / (2 × 8,000) = 18.74 km; first blind speed v1 = (0.0300 × 8,000) / 2 = 120.0 m/s (with ±v_unamb = ±60.0 m/s).',
      },
      {
        id: 'adv-rad-qc-3',
        category: 'misconception',
        prompt:
          'A student states that LFM pulse compression improves range resolution by transmitting a shorter pulse in time. Which statement accurately describes how LFM chirp compression works?',
        options: [
          'The radar transmits a LONG pulse τ (preserving high average energy) swept across wide bandwidth B; the receiver matched filter compresses the echo into width ~1/B, giving resolution c/(2B).',
          'LFM compression shortens the transmitted pulse in hardware right after the antenna.',
          'Matched filtering amplifies thermal noise by factor BT to sharpen target peaks.',
          'Range resolution in LFM depends exclusively on pulse width τ regardless of sweep bandwidth B.',
        ],
        correctIndex: 0,
        explanation:
          'Pulse compression happens inside the receiver matched filter, decoupling transmitted pulse duration τ (energy) from compressed width 1/B (range resolution).',
      },
      {
        id: 'adv-rad-qc-4',
        category: 'design-decision',
        prompt:
          'A radar detects a slow-moving truck at 15 km amidst mountains that reflect 45 dB stronger echoes than the truck. Why can a coherent Pulse-Doppler FFT recover the truck even though range gating alone fails?',
        options: [
          'Mountain clutter has 0 m/s radial velocity (0 Hz Doppler), whereas the moving truck produces a nonzero Doppler shift fd = 2·vr·fc/c that sits in a separate slow-time FFT bin.',
          'Mountains absorb LFM chirps without reflecting phase.',
          'Matched filtering rejects stationary objects automatically in fast time.',
          'Increasing PRF removes mountain reflections from the antenna.',
        ],
        correctIndex: 0,
        explanation:
          'Pulse-to-pulse coherent I/Q integration separates targets in Doppler frequency, placing stationary clutter at DC (0 m/s) where an MTI high-pass notch or Doppler FFT bin filter rejects it.',
      },
      {
        id: 'adv-rad-qc-5',
        category: 'interpretation',
        prompt:
          'If target slant range doubles from 15 km to 30 km while transmitter power, antenna gain, and target RCS remain constant, by how many dB does single-pulse received echo power drop in free space?',
        equationLatex: 'P_r \\propto \\frac{1}{R^4}',
        options: ['12.04 dB', '6.02 dB', '3.01 dB', '24.08 dB'],
        correctIndex: 0,
        explanation:
          'Two-way radar echo power scales inversely as R⁴: 10·log10(2⁴) = 40·log10(2) = 12.04 dB drop (double the 6 dB one-way Friis drop!).',
      },
    ],
    references: [
      {
        title: 'Introduction to Radar Systems (3rd Ed.) / Radar Handbook',
        source: 'Merrill I. Skolnik (McGraw-Hill)',
        category: 'textbook',
        scopeNote: 'Classic authoritative reference on the radar range equation, PRF range–Doppler ambiguities, MTI clutter, and phased arrays.',
      },
      {
        title: 'Fundamentals of Radar Signal Processing (2nd Ed.)',
        source: 'Mark A. Richards (McGraw-Hill)',
        category: 'textbook',
        scopeNote: 'Rigorous DSP formulation of LFM chirp matched filtering, slow-time CPI Doppler FFTs, and ULA array factor synthesis.',
      },
      {
        title: 'IEEE Std 686: Standard Radar Definitions',
        source: 'Institute of Electrical and Electronics Engineers (IEEE)',
        category: 'standard',
        scopeNote: 'Standardized radar terminology for PRI/PRF, unambiguous range, blind speed, pulse compression, and AESA parameters.',
      },
      {
        title: 'MogedLab Monostatic Point-Target Radar Educational Engine',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Models ULA array pattern, FFT LFM matched filtering, 16-pulse Doppler CPI, zero-Doppler clutter, and R/v folding on normalized echo SNR.',
      },
    ],
  },
];
