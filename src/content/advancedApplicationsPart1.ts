import type { AdvancedApplicationGuide } from '../types/advancedApplications';

export const advancedApplicationGuidesPart1: AdvancedApplicationGuide[] = [
  {
    applicationId: 'app-satellite-comms',
    overview: {
      whatItDoes:
        'Satellite and deep-space telemetry systems establish bidirectional RF links between spacecraft in LEO, MEO, GEO, or interplanetary trajectories and Earth ground stations. They transport health telemetry, science payloads, and command uplinks across free-space path losses exceeding 160 to 260 dB.',
      whereUsed: [
        'Low-Earth Orbit (LEO, 500–1,200 km) Earth observation, weather imaging, and broadband constellations (S-band, X-band, Ka-band).',
        'Geostationary Orbit (GEO, ~35,786 km) broadcast television, maritime/aeronautical VSAT, and meteorological relay links.',
        'Deep-space missions (Lunar, Mars, outer planets) governed by CCSDS telemetry and telecommand standards.',
      ],
      whyItMatters:
        'Spacecraft operate under strict mass, solar-array DC power, and thermal dissipation limits while ground receivers face rain attenuation, atmospheric gases, and antenna pointing constraints. A 1 dB error in link margin can mean losing contact during an orbital pass.',
      whatStudentsLearn:
        'Students synthesize Chapter 3 constant-envelope modulation, Chapter 4 Friis propagation and thermal noise temperature, and Chapter 5 coherent digital PSK signaling into a complete end-to-end RF link budget with Eb/N0 margin, propagation delay, and Doppler tracking.',
    },
    objectives: [
      {
        id: 'sat-lo-1',
        code: 'LO-SAT-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute complete satellite link budgets including EIRP, free-space path loss, atmospheric/rain attenuation, system noise spectral density N0, carrier-to-noise-density ratio C/N0, and Eb/N0 link margin.',
      },
      {
        id: 'sat-lo-2',
        code: 'LO-SAT-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze why high-efficiency spacecraft Traveling-Wave Tube Amplifiers (TWTAs) and Solid-State Power Amplifiers (SSPAs) near saturation mandate constant-envelope modulation such as BPSK, QPSK/OQPSK, or legacy analog FM/PM.',
      },
      {
        id: 'sat-lo-3',
        code: 'LO-SAT-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate orbital mechanics effects on link design by computing one-way/round-trip propagation delay and peak Doppler shift across LEO S-band and GEO Ka-band passes.',
      },
      {
        id: 'sat-lo-4',
        code: 'LO-SAT-4',
        bloomVerb: 'Compare',
        statement:
          'Compare S-band (all-weather reliability, wider beamwidth) against Ka-band (higher antenna gain for fixed dish size, wider spectrum, severe rain fade) for specific mission profiles.',
      },
      {
        id: 'sat-lo-5',
        code: 'LO-SAT-5',
        bloomVerb: 'Design',
        statement:
          'Select modulation order, data rate, antenna gain, and receiver noise temperature to guarantee positive link margin under worst-case slant range and weather attenuation.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-sat-1', label: 'CCSDS Source & FEC', sublabel: 'Telemetry packets + LDPC/Turbo' },
        { id: 'adv-sat-2', label: 'Constant-Env Mod', sublabel: 'BPSK / QPSK (or legacy FM)' },
        { id: 'adv-sat-3', label: 'TWTA / SSPA & Dish', sublabel: 'EIRP = Pt + Gt - Ltx' },
        { id: 'adv-sat-4', label: 'Space & Atmosphere', sublabel: 'FSPL + Rain + Doppler' },
        { id: 'adv-sat-5', label: 'Ground Dish + Cryo LNA', sublabel: 'G/Tsys Figure of Merit' },
        { id: 'adv-sat-6', label: 'Carrier Sync & Decoder', sublabel: 'Costas/PLL + FEC → Eb/N0' },
      ],
      blockRoles: [
        {
          block: 'Telemetry Formatter & FEC Encoder',
          stage: 'Baseband Processing',
          role: 'Frames sensor measurements into fixed packets and adds redundant parity bits (convolutional, Reed–Solomon, Turbo, or LDPC) to achieve ~3–7 dB coding gain.',
          keyMetricOrSpec: 'Data rate Rb (kbps–Mbps), Coding gain (dB)',
        },
        {
          block: 'Constant-Envelope Modulator',
          stage: 'IF / RF Upconversion',
          role: 'Encodes bits onto constant-amplitude phase states (BPSK, QPSK, OQPSK) or analog angle deviations (FM/PM) so AM-to-AM and AM-to-PM nonlinearities in saturated amplifiers do not cause spectral regrowth.',
          keyMetricOrSpec: 'PAPR ≈ 0 dB (BPSK/FM/PM), 2 bits/s/Hz (QPSK)',
        },
        {
          block: 'Spacecraft High-Power Amplifier & Antenna',
          stage: 'Transmitter RF Front End',
          role: 'Boosts RF power to 5–100 W and radiates via helical, patch, or parabolic reflector toward Earth.',
          keyMetricOrSpec: 'EIRP (dBW) = Pt (dBW) + Gt (dBi) - L_feed (dB)',
        },
        {
          block: 'Ground Station Reflector & Cryogenic LNA',
          stage: 'Receiver Front End',
          role: 'Collects picowatt/femtowatt signals and sets overall receiver sensitivity via Friis noise cascade before down-conversion and Doppler tracking.',
          keyMetricOrSpec: 'G/Tsys (dB/K), Tsys = 20–150 K',
        },
      ],
      domainDistinctions: [
        {
          title: 'Modern Digital Telemetry vs. Introductory Analog FM Preset',
          detail:
            'Modern operational satellite and deep-space telemetry standards (CCSDS 401.0-B) predominantly use coherent digital BPSK, QPSK, OQPSK, or GMSK paired with forward error correction rather than analog FM. Wideband FM is preserved in the lab preset solely as an accessible constant-envelope visual bridge from Chapter 3.',
        },
        {
          title: 'LEO vs. GEO Dynamics',
          detail:
            'LEO satellites (500–1,200 km) have lower path loss and ~2–6 ms one-way delay, but move rapidly (~7.5 km/s), creating tens to hundreds of kilohertz of Doppler shift and short 8–12 minute passes. GEO satellites (~35,786 km) remain nearly stationary relative to ground dishes (minimal Doppler) at the cost of ~120 ms one-way latency and ~190–215 dB FSPL.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'sat-prin-envelope',
        title: 'TWTA Saturation & Constant-Envelope Modulation',
        explanation:
          'Spacecraft traveling-wave tube amplifiers reach peak DC-to-RF power efficiency near 1 dB compression/saturation, where amplitude variations suffer severe AM-to-AM distortion and intermodulation regrowth. Constant-envelope angle waveforms and filtered OQPSK/BPSK minimize envelope excursions; see Chapter 3 angle fundamentals and Chapter 5 digital phase modulation.',
        chapterLinks: [
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-1', equationId: 'eq-pm-waveform', label: 'Ch 3 · Angle Modulation' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-8', equationId: 'eq-bpsk-qpsk', label: 'Ch 5 · BPSK & QPSK' },
        ],
      },
      {
        id: 'sat-prin-noise',
        title: 'Cryogenic Front-End Noise Temperature & Friis Cascade',
        explanation:
          'With received powers around −120 to −160 dBW, the first Low-Noise Amplifier (LNA) mounted directly behind the dish feed dominates receiver system noise temperature Tsys. Every Kelvin added before the LNA directly reduces C/N0, linking Chapter 4 Friis cascaded noise directly to ground-station G/T.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-1', equationId: 'eq-friis-noise-figure', label: 'Ch 4 · Thermal Noise & Friis Formula' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-6', equationId: 'eq-link-budget-margin', label: 'Ch 4 · Link Budget Engineering' },
        ],
      },
      {
        id: 'sat-prin-ebn0',
        title: 'Decoupling Carrier Power from Bit Rate via C/N0 and Eb/N0',
        explanation:
          'Unlike fixed-bandwidth analog SNR, digital satellite telemetry evaluates energy per bit to noise spectral density Eb/N0 = (C/N0)/Rb. When deep-space range increases or rain fade strikes, spacecraft maintain link closure by stepping down data rate Rb without changing RF transmit power.',
        chapterLinks: [
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-8', equationId: 'eq-mpsk-ber', label: 'Ch 5 · M-PSK Error Performance' },
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-0', equationId: 'eq-shannon-hartley-preview', label: 'Ch 1 · Shannon–Hartley Bound' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-sat-eq-fspl',
        name: 'Free-Space Path Loss & Received Carrier Power',
        latex:
          '\\text{FSPL}_{\\text{dB}} = 20\\log_{10}\\!\\left(\\frac{4\\pi d f_c}{c}\\right), \\quad P_r = \\text{EIRP} - \\text{FSPL}_{\\text{dB}} - L_{\\text{atm}} + G_r',
        variables: [
          { symbol: 'd', meaning: 'Slant range between spacecraft and ground station', unit: 'm' },
          { symbol: 'f_c', meaning: 'Carrier frequency', unit: 'Hz' },
          { symbol: '\\text{EIRP}', meaning: 'Effective isotropic radiated power (Pt + Gt − Ltx)', unit: 'dBW' },
          { symbol: 'L_{\\text{atm}}', meaning: 'Atmospheric, rain, and pointing losses', unit: 'dB' },
          { symbol: 'G_r', meaning: 'Ground antenna receive gain', unit: 'dBi' },
        ],
        assumptions: [
          'Far-field propagation in unobstructed line-of-sight geometry.',
          'Polarization matching between spacecraft and ground feeds.',
        ],
        whenToUse:
          'Use at the start of every satellite link budget to convert orbital slant range and frequency into received power Pr (dBW).',
        physicalInterpretation:
          'Energy spreads spherically as 1/(4πd²) while fixed effective aperture scales as λ², causing path loss to rise by 6 dB whenever either slant range doubles or carrier frequency doubles.',
      },
      {
        id: 'adv-sat-eq-ebn0',
        name: 'Carrier-to-Noise Density (C/N0) and Digital Eb/N0',
        latex:
          '\\left(\\frac{C}{N_0}\\right)_{\\text{dB-Hz}} = P_r(\\text{dBW}) - 10\\log_{10}(k T_{\\text{sys}}), \\quad \\left(\\frac{E_b}{N_0}\\right)_{\\text{dB}} = \\left(\\frac{C}{N_0}\\right)_{\\text{dB-Hz}} - 10\\log_{10}(R_b)',
        variables: [
          { symbol: 'k', meaning: 'Boltzmann constant (1.380649 × 10⁻²³; 10log10(k) = −228.60 dBW/(K·Hz))', unit: 'J/K' },
          { symbol: 'T_{\\text{sys}}', meaning: 'System noise temperature (antenna + LNA + sky)', unit: 'K' },
          { symbol: 'R_b', meaning: 'Uncoded/information bit rate', unit: 'bits/s' },
        ],
        assumptions: [
          'Additive white Gaussian noise (AWGN) dominates receiver thermal floor.',
          'System noise temperature Tsys includes sky brightness and feed losses referred to LNA input.',
        ],
        whenToUse:
          'Use whenever sizing digital telemetry bit rates (BPSK/QPSK) or evaluating link margin against a required FEC threshold Eb/N0.',
        physicalInterpretation:
          'C/N0 measures total received signal power relative to 1 Hz of thermal noise density; dividing by Rb concentrates energy over each bit duration Tb = 1/Rb.',
      },
      {
        id: 'adv-sat-eq-doppler',
        name: 'One-Way Propagation Delay and Line-of-Sight Doppler Shift',
        latex:
          '\\tau = \\frac{d}{c}, \\qquad f_d \\approx \\frac{v_r}{c} f_c',
        variables: [
          { symbol: '\\tau', meaning: 'One-way propagation latency', unit: 's' },
          { symbol: 'v_r', meaning: 'Line-of-sight closing radial velocity (+ approaching)', unit: 'm/s' },
          { symbol: 'c', meaning: 'Speed of light (2.99792458 × 10⁸)', unit: 'm/s' },
        ],
        assumptions: [
          'Non-relativistic regime (|vr| ≪ c), valid for orbital and interplanetary spacecraft.',
        ],
        whenToUse:
          'Use to specify receiver Costas/PLL sweep acquisition range and protocol timeout timers across LEO vs. GEO passes.',
        physicalInterpretation:
          'Relative radial motion compresses or stretches carrier wavefronts proportionally to carrier frequency, making Ka-band Doppler ~12× larger than S-band at identical spacecraft velocity.',
      },
    ],
    systemComparison: {
      title: 'Satellite Telemetry Modulation & Band Architecture Matrix',
      subtitle: 'Comparing power efficiency, amplifier linearity tolerance, and weather resilience',
      columns: ['BPSK (CCSDS Standard)', 'QPSK / OQPSK (CCSDS Standard)', 'Wideband Analog FM (Educational / Legacy)'],
      rows: [
        {
          criterion: 'Signal Domain & Envelope',
          values: ['Digital antipodal phase (0°/180°), constant envelope (filtered OQPSK preferred)', 'Digital quadrature phase, 2 bits/symbol, near-constant envelope with OQPSK', 'Continuous analog frequency deviation, ideally constant envelope'],
        },
        {
          criterion: 'Target Power Efficiency (Uncoded BER = 10⁻⁵)',
          values: ['Eb/N0 ≈ 9.6 dB (drops to ~1.5–4.5 dB with LDPC/Turbo)', 'Eb/N0 ≈ 9.6 dB (same BER as BPSK per bit, double spectral efficiency)', 'Requires pre-detection SNR > 10–12 dB to stay above FM threshold'],
        },
        {
          criterion: 'Bandwidth Occupancy',
          values: ['Null-to-null ≈ 2 Rb (narrow with RRC pulse shaping)', 'Null-to-null ≈ Rb (half BPSK bandwidth at equal Rb)', 'Carson BW = 2(β + 1)fm; large expansion for β > 1'],
        },
        {
          criterion: 'Primary Use Case Today',
          values: ['Deep-space command uplinks and low-SNR emergency beacons', 'High-rate LEO Earth observation, GEO links, and science downlinks', 'Introductory analog RF lab demonstrations and legacy subcarriers'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-sat-ex-1',
        title: 'GEO Ka-Band Digital QPSK Link Budget & Rain-Fade Margin',
        problemStatement:
          'A geostationary communications satellite transmits a 2 Mbps coded QPSK telemetry downlink at 20 GHz. Evaluate received carrier power, C/N0, Eb/N0, and clear-sky link margin, then assess whether a 12 dB rain fade closes the link.',
        given: [
          'Carrier frequency fc = 20 GHz; slant range d = 38,000 km',
          'Tx power Pt = 20 W (13.01 dBW); spacecraft antenna gain Gt = 32 dBi',
          'Ground dish gain Gr = 45 dBi; atmospheric + pointing losses Latm = 3.0 dB',
          'Ground receiver Tsys = 150 K; bit rate Rb = 2 Mbps; required coded Eb/N0 = 4.5 dB',
        ],
        required: 'Calculate FSPL, EIRP, Pr, N0, C/N0, Eb/N0, and link margin (clear sky and 12 dB rain fade).',
        equationLatex:
          '\\text{FSPL} = 20\\log_{10}\\!\\left(\\frac{4\\pi d f_c}{c}\\right), \\quad \\frac{E_b}{N_0} = \\text{EIRP} - \\text{FSPL} - L_{\\text{atm}} + G_r - 10\\log_{10}(k T_{\\text{sys}} R_b)',
        substitutionLatex:
          '\\text{EIRP} = 13.01 + 32 = 45.01\\text{ dBW}, \\quad \\text{FSPL} = 20\\log_{10}\\!\\left(\\frac{4\\pi(3.8\\times 10^7)(20\\times 10^9)}{2.99792458\\times 10^8}\\right) = 210.07\\text{ dB}',
        intermediateSteps: [
          'Received power: Pr = 45.01 − 210.07 − 3.00 + 45.00 = −123.06 dBW.',
          'Noise spectral density: N0 = 10·log10(1.380649 × 10⁻²³ × 150) = −228.60 + 21.76 = −206.84 dBW/Hz.',
          'Carrier-to-noise density: C/N0 = −123.06 − (−206.84) = 83.78 dB-Hz.',
          'Bit-rate factor: 10·log10(2 × 10⁶) = 63.01 dB-Hz.',
          'Clear-sky Eb/N0 = 83.78 − 63.01 = 20.77 dB; clear-sky margin = 20.77 − 4.50 = +16.27 dB.',
        ],
        finalAnswer:
          'FSPL = 210.07 dB, Pr = −123.06 dBW, C/N0 = 83.78 dB-Hz, Eb/N0 = 20.77 dB, Clear-sky Margin = +16.27 dB (survives 12 dB rain fade with +4.27 dB margin).',
        engineeringInterpretation:
          'A 16.3 dB clear-sky margin appears generous until 20 GHz Ka-band tropical rain attenuation (often 10–15 dB) is accounted for. If the link ran without FEC (requiring ~9.6 dB uncoded Eb/N0 instead of 4.5 dB), rain margin would be negative.',
      },
      {
        id: 'adv-sat-ex-2',
        title: 'LEO S-Band Slant-Range Delay and Peak Doppler Tracking Window',
        problemStatement:
          'A LEO Earth-observation spacecraft passes over a ground station at slant range d = 1,200 km with an approaching radial velocity of vr = +6.2 km/s on S-band (2.25 GHz). Compute one-way latency and Doppler shift, and compare with a GEO link at 36,000 km.',
        given: [
          'LEO fc = 2.25 GHz, d_LEO = 1,200 km, vr = +6,200 m/s',
          'GEO comparison d_GEO = 36,000 km, vr ≈ 0 m/s',
          'Speed of light c = 2.99792458 × 10⁸ m/s',
        ],
        required: 'Compute LEO one-way delay τ_LEO, LEO Doppler shift fd, and GEO one-way delay τ_GEO.',
        equationLatex:
          '\\tau = \\frac{d}{c}, \\qquad f_d = \\frac{v_r}{c} f_c',
        substitutionLatex:
          '\\tau_{\\text{LEO}} = \\frac{1.2\\times 10^6}{2.99792458\\times 10^8}, \\qquad f_d = \\frac{6200}{2.99792458\\times 10^8}(2.25\\times 10^9)',
        intermediateSteps: [
          'LEO one-way latency: τ_LEO = 0.004003 s = 4.00 ms (RTT ≈ 8.01 ms).',
          'LEO Doppler shift: fd = (2.0681 × 10⁻⁵) × 2.25 × 10⁹ Hz = +46,532 Hz (+46.53 kHz).',
          'GEO one-way latency: τ_GEO = (3.6 × 10⁷) / (2.99792458 × 10⁸) = 0.12008 s = 120.1 ms (RTT ≈ 240.2 ms).',
        ],
        finalAnswer:
          'τ_LEO = 4.00 ms, Doppler shift = +46.53 kHz (full pass swing ±46.5 kHz); τ_GEO = 120.1 ms.',
        engineeringInterpretation:
          'Even at S-band, the ground demodulator experiences nearly a 93 kHz peak-to-peak Doppler sweep from horizon rise (+46.5 kHz) to horizon set (−46.5 kHz). Without predictive ephemeris pre-compensation or a wide carrier recovery loop, a narrowband 64 kbps telemetry carrier drops out of lock.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-sat-dc-1',
        title: 'CubeSat S-Band vs. Ka-Band Downlink Selection Under Rain Fade',
        scenario:
          'A university 6U CubeSat at 650 km altitude (max slant range 1,800 km) has 4 W onboard RF power (6.0 dBW), a 6 dBi patch antenna, and 1.5 dB feed loss. Ground station uses a 3 m dish (Gr = 35 dBi at S-band 2.25 GHz; Gr = 56 dBi at Ka-band 26.5 GHz) with Tsys = 120 K. Target payload rate is 512 kbps coded QPSK (required Eb/N0 = 5.0 dB), and regional heavy rain introduces 14 dB attenuation at Ka-band vs. 0.4 dB at S-band.',
        requirements: [
          'Keep ≥ 3.0 dB positive link margin during worst-case weather at 1,800 km slant range.',
          'Justify band selection (S-band vs. Ka-band) and amplifier back-off implications.',
        ],
        hints: [
          'Compute 20·log10(26.5 / 2.25) = +21.42 dB extra Ka-band FSPL, then compare against the +21.0 dB dish gain advantage.',
          'Check N0 = −228.60 + 10·log10(120) = −207.81 dBW/Hz and 10·log10(512,000) = 57.09 dB-Hz.',
        ],
        workedSolution: [
          'Spacecraft EIRP = 6.0 + 6.0 − 1.5 = +10.5 dBW for both bands.',
          'S-band (2.25 GHz, 1,800 km): FSPL = 20·log10(4π × 1.8×10⁶ × 2.25×10⁹ / 2.998×10⁸) = 164.60 dB. Pr = 10.5 − 164.60 − 0.4 + 35 = −119.50 dBW.',
          'S-band C/N0 = −119.50 − (−207.81) = 88.31 dB-Hz; Eb/N0 = 88.31 − 57.09 = 31.22 dB → Margin = 31.22 − 5.0 = +26.22 dB!',
          'Ka-band (26.5 GHz, 1,800 km): FSPL = 164.60 + 21.42 = 186.02 dB. Under 14 dB rain fade: Pr = 10.5 − 186.02 − 14.0 + 56 = −133.52 dBW → C/N0 = 74.29 dB-Hz → Eb/N0 = 17.20 dB → Margin = +12.20 dB (provided beam pointing meets ~0.25° Ka-band beamwidth!).',
        ],
        justificationSummary:
          'At 512 kbps, S-band closes with +26.2 dB all-weather margin and relaxed dish pointing, making it the robust choice for mission-critical telemetry; Ka-band is justified only if multi-100 Mbps science dumps are required and precision ADCS/ground tracking supports sub-degree beams.',
      },
      {
        id: 'adv-sat-dc-2',
        title: 'Deep-Space Mars Link Rate Adaptation Under Saturated TWTA Constraints',
        scenario:
          'A Mars orbiter at d = 2.0 × 10⁸ km transmits X-band (8.4 GHz) telemetry using a 100 W TWTA (20 dBW) operated at full saturation and a 3 m high-gain antenna (Gt = 46 dBi). A 34 m Deep Space Network dish provides Gr = 68 dBi and cryogenic Tsys = 35 K, with atmospheric/pointing loss Latm = 1.5 dB. Choose between 16-QAM and LDPC-coded BPSK (required Eb/N0 = 2.0 dB) and find the maximum sustainable bit rate with 3 dB margin.',
        requirements: [
          'Account for TWTA saturation distortion on non-constant-envelope waveforms.',
          'Compute exact maximum sustainable bit rate Rb (bps) maintaining 3 dB margin.',
        ],
        hints: [
          'Non-constant-envelope 16-QAM suffers severe amplitude compression in a saturated TWTA unless backed off by ~6 dB.',
          'Solve for C/N0 first, subtract required Eb/N0 + 3 dB margin, and convert dB-Hz back to bps.',
        ],
        workedSolution: [
          'Select LDPC-coded BPSK (constant envelope permits 0 dB TWTA back-off, avoiding the ~6 dB output power loss required for linear 16-QAM).',
          'EIRP = 20 + 46 = 66.0 dBW. FSPL = 20·log10(4π × 2.0×10¹¹ × 8.4×10⁹ / 2.9979×10⁸) = 276.96 dB.',
          'Pr = 66.0 − 276.96 − 1.5 + 68.0 = −144.46 dBW.',
          'N0 = −228.60 + 10·log10(35) = −213.16 dBW/Hz → C/N0 = −144.46 − (−213.16) = 68.70 dB-Hz.',
          'Maximum 10·log10(Rb) = 68.70 − (2.0 + 3.0) = 63.70 dB-Hz → Rb_max = 10^(6.370) ≈ 2.34 Mbps.',
        ],
        justificationSummary:
          'Constant-envelope coded BPSK maximizes saturated TWTA power efficiency and closes a 200-million-km Mars link up to ~2.34 Mbps, whereas 16-QAM would lose ~6 dB to amplifier back-off and require ~12 dB higher SNR.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-sat-exp-1',
        title: 'S-Band vs. Ka-Band Link Budget, Digital Eb/N0, Delay & Doppler',
        objective:
          'Quantify how slant range, carrier frequency, ground dish gain, system temperature, and bit rate jointly control Eb/N0, propagation delay, Doppler shift, and BER.',
        controlsUsed: [
          'Frequency Band (S-Band 2.25 GHz vs. Ka-Band 26.5 GHz)',
          'Modulation Mode (BPSK, QPSK, PM, Wideband FM)',
          'Slant Range (500–36,000 km), Dish Gain, Tsys, Data Rate (kbps), and Radial Velocity (km/s)',
        ],
        computedMetrics: [
          'FSPL (dB), EIRP (dBW), Rx Power (dBW), N0 (dBW/Hz), C/N0 (dB-Hz), Eb/N0 (dB), Link Margin (dB)',
          'One-Way Delay (ms), Doppler Shift (kHz), and Uncoded BER (BPSK/QPSK)',
        ],
        simplifiedAssumptions: [
          'Assumes representative clear-sky atmospheric loss (0.5 dB S-band, 2.5 dB Ka-band) and 10 dBi spacecraft antenna gain.',
          'Time/spectrum plots run on a frequency-scaled DSP carrier (640 Hz) driven by the true physical link-budget SNR.',
        ],
        observationPrompts: [
          'Switch from S-band to Ka-band at fixed 24 dBi dish gain and observe ~21.4 dB FSPL jump; restore margin by increasing ground dish gain.',
          'In QPSK mode, double Data Rate (kbps) and verify Eb/N0 drops by 3.0 dB while C/N0 remains unchanged.',
        ],
      },
      {
        id: 'adv-sat-exp-2',
        title: 'Constant-Envelope FM Threshold vs. Digital BPSK/QPSK & Doppler Sweep',
        objective:
          'Contrast analog Wideband FM threshold behavior against digital BPSK/QPSK BER and measure LEO radial-velocity Doppler shifts.',
        controlsUsed: [
          'Modulation Mode (Wideband FM vs. BPSK/QPSK), FM Index β (0.6–5.0)',
          'Radial Velocity (−8 to +8 km/s), Cryogenic System Temp Tsys (20–290 K)',
        ],
        computedMetrics: [
          'Pre-Det vs. Post-Det SNR (dB), Uncoded BER, Doppler Shift (kHz), I/Q Constant-Envelope Scatter',
        ],
        simplifiedAssumptions: [
          'Uncoded BPSK/QPSK BER curves reflect theoretical AWGN performance without LDPC/Turbo coding gain.',
        ],
        observationPrompts: [
          'Inspect the constant-envelope circular trajectory in I/Q view for FM/PM versus antipodal/quadrature points for BPSK/QPSK.',
          'Sweep Radial Velocity from +6 km/s to −6 km/s on Ka-band (26.5 GHz) to observe the >1 MHz peak-to-peak Doppler excursion.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-sat-qc-1',
        category: 'numerical',
        prompt:
          'A ground station measures C/N0 = 74.0 dB-Hz from a spacecraft transmitting coded BPSK telemetry that requires Eb/N0 = 3.0 dB for quasi-error-free decoding. What is the maximum information bit rate Rb that preserves a 4.0 dB link margin?',
        equationLatex: '\\left(\\frac{E_b}{N_0}\\right)_{\\text{dB}} = \\left(\\frac{C}{N_0}\\right)_{\\text{dB-Hz}} - 10\\log_{10}(R_b)',
        options: ['501 kbps', '1,000 kbps', '5.01 Mbps', '200 kbps'],
        correctIndex: 2,
        explanation:
          'Available 10·log10(Rb) = C/N0 − (Required Eb/N0 + Margin) = 74.0 − (3.0 + 4.0) = 67.0 dB-Hz. Converting from decibels gives Rb_max = 10^(6.7) ≈ 5.01 × 10⁶ bps = 5.01 Mbps.',
      },
      {
        id: 'adv-sat-qc-2',
        category: 'misconception',
        prompt:
          'A student claims that switching a satellite transmitter from S-band (2.25 GHz) to Ka-band (26.5 GHz) automatically improves received signal power because higher frequencies carry more energy per second. Which physical statement is correct?',
        options: [
          'For fixed antenna gains Gt and Gr, raising frequency increases FSPL by 20·log10(fc2/fc1); Ka-band only recovers power when higher dish gain (constant physical aperture) is exploited.',
          'Higher carrier frequency reduces FSPL proportionally to 1/fc².',
          'Atmospheric rain attenuation decreases at Ka-band compared with S-band.',
          'Thermal noise N0 = kTsys doubles when carrier frequency doubles.',
        ],
        correctIndex: 0,
        explanation:
          'Friis FSPL scales as (4πdf/c)², so fixed-gain links suffer +21.4 dB more path loss at 26.5 GHz vs. 2.25 GHz. Higher dish gain (G = η(πD/λ)²) for a fixed physical dish diameter D compensates for FSPL, though beamwidth tightens and rain fade worsens.',
      },
      {
        id: 'adv-sat-qc-3',
        category: 'design-decision',
        prompt:
          'Why do CCSDS deep-space links prefer constant-envelope BPSK/OQPSK with LDPC coding over 64-QAM when driving an onboard Traveling-Wave Tube Amplifier?',
        options: [
          '64-QAM has large peak-to-average power fluctuations that suffer severe nonlinear distortion in a saturated TWTA unless output power is heavily backed off.',
          '64-QAM cannot be demodulated coherently at microwave frequencies.',
          'BPSK achieves higher spectral efficiency (bits/s/Hz) than 64-QAM.',
          'TWTAs only amplify binary signals and block sinusoidal phase shifts.',
        ],
        correctIndex: 0,
        explanation:
          'Multi-amplitude 64-QAM requires linear amplification (several dB of output power back-off), wasting scarce spacecraft solar power and reducing EIRP. Constant-envelope BPSK/OQPSK runs near TWTA saturation while coding secures low Eb/N0.',
      },
      {
        id: 'adv-sat-qc-4',
        category: 'conceptual',
        prompt:
          'How does Doppler shift behave as an overhead LEO spacecraft moves from rising at the horizon toward closest approach (zenith) and then sets?',
        options: [
          'Doppler shift starts strongly positive, crosses zero precisely at closest approach (zero radial velocity), and turns strongly negative while receding.',
          'Doppler shift peaks at closest approach because distance is minimum.',
          'Doppler shift remains constant throughout the pass because orbital speed is constant.',
          'Doppler shift depends only on transmit power, not carrier frequency.',
        ],
        correctIndex: 0,
        explanation:
          'Doppler shift fd = (vr/c)fc depends on radial velocity vr = −d(range)/dt. At closest approach, range is momentarily stationary (vr = 0), producing the classic S-curve zero-crossing.',
      },
      {
        id: 'adv-sat-qc-5',
        category: 'interpretation',
        prompt:
          'In the satellite link simulation, doubling the digital bit rate Rb while keeping Tx power, range, dish gain, and Tsys constant causes C/N0 and Eb/N0 to behave how?',
        options: [
          'C/N0 remains unchanged while Eb/N0 decreases by 3.01 dB.',
          'Both C/N0 and Eb/N0 decrease by 3.01 dB.',
          'C/N0 increases by 3.01 dB while Eb/N0 remains unchanged.',
          'Eb/N0 increases by 3.01 dB because more bits arrive per second.',
        ],
        correctIndex: 0,
        explanation:
          'C/N0 depends only on received carrier power and receiver noise density kTsys. Doubling Rb halves energy per bit Tb = 1/Rb, lowering Eb/N0 by 10·log10(2) = 3.01 dB.',
      },
    ],
    references: [
      {
        title: 'CCSDS 401.0-B: Radio Frequency and Modulation Systems — Part 1: Earth Stations and Spacecraft',
        source: 'Consultative Committee for Space Data Systems (CCSDS)',
        category: 'standard',
        scopeNote: 'Authoritative international standard defining BPSK/QPSK/OQPSK/GMSK telemetry modulation and tracking requirements.',
      },
      {
        title: 'ITU-R P.618: Propagation Data and Prediction Methods Required for Earth-Space Telecommunication Systems',
        source: 'International Telecommunication Union (ITU-R)',
        category: 'standard',
        scopeNote: 'Standard reference for tropospheric rain attenuation, gaseous absorption, and scintillation at Ka-band and S-band.',
      },
      {
        title: 'Spacecraft Systems Engineering (4th Ed.) / Satellite Communications (Pratt & Allnutt)',
        source: 'P. Fortescue et al. (Wiley) / T. Pratt & J. Allnutt (Wiley)',
        category: 'textbook',
        scopeNote: 'Undergraduate/graduate standard derivations of satellite link budgets, G/T, and orbital Doppler geometry.',
      },
      {
        title: 'MogedLab Interactive Link Engine Scaling Note',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Time-domain/FFT waveform views map physical link SNR onto a 640 Hz DSP carrier while link-budget readouts compute exact Friis/kT formulas.',
      },
    ],
  },

  {
    applicationId: 'app-optical-fiber',
    overview: {
      whatItDoes:
        'Coherent optical fiber links transmit hundreds of gigabits to terabits per second per wavelength over metro, terrestrial, and subsea silica fibers by modulating complex optical electric fields (amplitude, phase, and dual polarization) around 1550 nm (~193 THz).',
      whereUsed: [
        'Transoceanic subsea cables (6,000–12,000 km) powered by periodic Erbium-Doped Fiber Amplifiers (EDFAs).',
        'Inter-city 400G/800G DWDM metro and backbone networks connecting regional internet exchanges.',
        'Short-reach data-center optical interconnects (< 2 km, typically using simpler 1310 nm OOK/PAM4 IM/DD rather than coherent DSP).',
      ],
      whyItMatters:
        'At 64–128 GBaud symbol rates, chromatic dispersion spreads optical pulses across dozens of neighbor symbol slots within tens of kilometers. Modern coherent receivers replace bulky optical dispersion-compensating fiber with high-speed ADC sampling and digital FFT equalization.',
      whatStudentsLearn:
        'Students connect Chapter 1 Fourier pulse broadening and LTI phase transfer functions, Chapter 2 quadrature I/Q coherent detection, Chapter 4 amplified spontaneous emission (ASE) noise, and Chapter 5 QPSK/16-QAM constellations to optical fiber link engineering.',
    },
    objectives: [
      {
        id: 'opt-lo-1',
        code: 'LO-OPT-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute fiber span attenuation, received optical power, and Optical Signal-to-Noise Ratio (OSNR in a 0.1 nm reference bandwidth) for single-span and multi-span EDFA links.',
      },
      {
        id: 'opt-lo-2',
        code: 'LO-OPT-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze how chromatic dispersion D (ps/(nm·km)) induces quadratic spectral phase distortion H_CD(ω) and pulse broadening across symbol intervals.',
      },
      {
        id: 'opt-lo-3',
        code: 'LO-OPT-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate the trade-off between raising optical launch power to improve linear OSNR versus triggering Kerr nonlinear phase impairments (SPM/XPM) in silica fiber.',
      },
      {
        id: 'opt-lo-4',
        code: 'LO-OPT-4',
        bloomVerb: 'Compare',
        statement:
          'Compare Intensity Modulation / Direct Detection (IM/DD OOK/PAM4) against coherent optical I/Q systems (DP-QPSK, DP-16QAM) in reach, receiver sensitivity, and DSP complexity.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-opt-1', label: 'FEC & Symbol Mapper', sublabel: 'QPSK / 16-QAM bits → I/Q' },
        { id: 'adv-opt-2', label: 'IQ Mach-Zehnder Mod', sublabel: 'Modulates 1550 nm CW laser' },
        { id: 'adv-opt-3', label: 'SMF Fiber + EDFAs', sublabel: 'α·L loss + CD + ASE noise' },
        { id: 'adv-opt-4', label: '90° Optical Hybrid', sublabel: 'Mixes Rx field with LO laser' },
        { id: 'adv-opt-5', label: 'High-Speed ADCs', sublabel: 'Digitizes I/Q complex envelope' },
        { id: 'adv-opt-6', label: 'Coherent DSP', sublabel: 'CDC + Carrier Phase Recovery' },
      ],
      blockRoles: [
        {
          block: 'CW Laser & Dual-Pol I/Q Mach–Zehnder Modulator',
          stage: 'Optical Transmitter',
          role: 'Imprints baseband I and Q waveforms directly onto the optical electric field in both X and Y polarizations without wasting carrier power.',
          keyMetricOrSpec: 'λ = 1550 nm (~193.4 THz), Launch power −2 to +3 dBm/ch',
        },
        {
          block: 'Standard Single-Mode Fiber (G.652) & EDFA',
          stage: 'Optical Channel',
          role: 'Guides light with ~0.20 dB/km attenuation at 1550 nm; inline EDFAs amplify optical power every 60–100 km while adding broadband ASE noise.',
          keyMetricOrSpec: 'α ≈ 0.2 dB/km, D ≈ 17 ps/(nm·km), EDFA NF ≈ 4–6 dB',
        },
        {
          block: '90° Optical Hybrid & Balanced Photodiodes',
          stage: 'Coherent Optical Front End',
          role: 'Beats incoming optical signal with a local oscillator (LO) laser to linearly down-convert optical amplitude and phase into electrical I/Q waveforms.',
          keyMetricOrSpec: 'LO Linewidth < 100–500 kHz',
        },
        {
          block: 'Coherent DSP Engine (CDC + Carrier Recovery)',
          stage: 'Digital Receiver',
          role: 'Applies inverse quadratic dispersion filter H_CD⁻¹(ω), MIMO polarization demultiplexing, laser phase tracking, and FEC decoding.',
          keyMetricOrSpec: '100+ GS/s ADCs, handles > 50,000 ps/nm CD',
        },
      ],
      domainDistinctions: [
        {
          title: 'Intensity Modulation / Direct Detection (IM/DD) vs. Coherent Optical Systems',
          detail:
            'Photodiodes in IM/DD receivers detect only optical power |E(t)|², discarding optical phase and polarization. IM/DD (OOK or PAM4 at 1310 nm) dominates low-cost intra-data-center links under 2–10 km, whereas coherent homodyne receivers recover the full complex electric field E(t) so DSP can cancel massive chromatic dispersion over hundreds or thousands of kilometers.',
        },
        {
          title: 'Single-Polarization Educational Model vs. Dual-Polarization Deployment',
          detail:
            'Commercial 400G/800G transceivers multiplex two orthogonal polarizations (DP-16QAM = 8 bits/symbol), whereas the MogedLab simulator uses a single-polarization complex-baseband model (2 bits/sym QPSK, 4 bits/sym 16-QAM) and omits full split-step Kerr nonlinear propagation—clearly indicating high-power nonlinear risk via warning thresholds.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'opt-prin-cd',
        title: 'Chromatic Dispersion as an All-Pass Quadratic Phase LTI Filter',
        explanation:
          'Because refractive index varies slightly with wavelength in silica glass, spectral components travel at different group velocities. To first order, fiber behaves as a lossless all-pass LTI system whose phase response is quadratic in baseband frequency offset ω; Chapter 1 frequency-domain phase response explains both temporal pulse smearing and exact inverse DSP compensation.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-lti', equationId: 'eq-frequency-response', label: 'Ch 1 · LTI Frequency Response' },
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-3', equationId: 'eq-ft-properties', label: 'Ch 1 · Fourier Time-Bandwidth' },
        ],
      },
      {
        id: 'opt-prin-coherent',
        title: 'Optical Quadrature Mixing & Local Oscillator Linewidth',
        explanation:
          'Mixing the incoming optical field with a free-running LO laser in a 90° optical hybrid mirrors Chapter 2 coherent I/Q demodulation: any laser phase drift Δφ(t) rotates the received QPSK/16-QAM constellation by exp(−jΔφ), requiring digital carrier-phase estimation.',
        chapterLinks: [
          { chapterId: 'dc-ch2', topicId: 'ch2-topic-2', equationId: 'eq-dsb-coherent-rx', label: 'Ch 2 · Coherent Detection & Phase Error' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-9', equationId: 'eq-mqam-signal', label: 'Ch 5 · QAM Constellations' },
        ],
      },
      {
        id: 'opt-prin-ase',
        title: 'EDFA Amplified Spontaneous Emission & OSNR Accumulation',
        explanation:
          'Unlike regenerative repeaters, optical EDFAs amplify both signal and accumulated ASE noise across spans, matching Chapter 4 additive Gaussian noise analysis referred to a standard 0.1 nm (12.5 GHz) optical measurement bandwidth.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-1', equationId: 'eq-awgn-power', label: 'Ch 4 · AWGN Thermal/Noise Floors' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-10', equationId: 'eq-mod-spectral-eff', label: 'Ch 5 · Modulation Spectral Efficiency' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-opt-eq-osnr',
        name: 'Single-Span & N-Span EDFA OSNR (0.1 nm Reference Bandwidth)',
        latex:
          'P_{\\text{rx}}(\\text{dBm}) = P_{\\text{launch}} - \\alpha L - L_{\\text{conn}}, \\quad \\text{OSNR}_{1,\\text{dB}} \\approx P_{\\text{launch}}(\\text{dBm}) - A_{\\text{span}}(\\text{dB}) - \\text{NF}_{\\text{dB}} + 58',
        variables: [
          { symbol: 'P_{\\text{launch}}', meaning: 'Per-channel optical launch power into fiber', unit: 'dBm' },
          { symbol: 'A_{\\text{span}}', meaning: 'Total span loss (α·L + connector/splice loss)', unit: 'dB' },
          { symbol: '\\text{NF}_{\\text{dB}}', meaning: 'EDFA noise figure (typically 4–6 dB)', unit: 'dB' },
          { symbol: '58\\text{ dBm}', meaning: 'Constant −10·log10(h·ν·Δν_0.1nm) at λ = 1550 nm (Δν = 12.5 GHz)', unit: 'dBm' },
        ],
        assumptions: [
          'Optical power is high enough that EDFA ASE dominates receiver thermal/shot noise.',
          'Assumes linear propagation regime (typically P_launch ≤ +2 to +3 dBm/channel for standard SSMF).',
        ],
        whenToUse:
          'Use to predict OSNR before FEC decoding in amplified 1550 nm metro and long-haul links; subtract 10·log10(N) for N identical spans.',
        physicalInterpretation:
          'Higher span loss forces the EDFA to apply more gain to a fainter input, amplifying quantum spontaneous emission photons relative to the signal.',
      },
      {
        id: 'adv-opt-eq-cd',
        name: 'Chromatic Dispersion Transfer Function & Temporal Broadening',
        latex:
          'H_{\\text{CD}}(\\omega) = \\exp\\!\\left(+j\\frac{1}{2}\\beta_2 L \\omega^2\\right), \\quad \\Delta t \\approx |D|\\, L\\, \\Delta\\lambda, \\quad \\beta_2 = -\\frac{\\lambda^2 D}{2\\pi c}',
        variables: [
          { symbol: 'D', meaning: 'Chromatic dispersion coefficient (~17 ps/(nm·km) at 1550 nm)', unit: 'ps/(nm·km)' },
          { symbol: 'L', meaning: 'Total fiber propagation length', unit: 'km' },
          { symbol: '\\Delta\\lambda', meaning: 'Optical signal spectral width (≈ (λ²/c)·Rs)', unit: 'nm' },
          { symbol: '\\beta_2', meaning: 'Group-velocity dispersion (GVD) parameter', unit: 's²/m' },
        ],
        assumptions: [
          'Neglects third-order dispersion slope and Kerr self-phase modulation.',
        ],
        whenToUse:
          'Use to compute accumulated dispersion (D·L) and estimate how many symbol periods a pulse spreads across without DSP equalization.',
        physicalInterpretation:
          'Fiber dispersion stretches pulses linearly with distance L and quadratic in symbol rate Rs (since Δλ ∝ Rs and Ts ∝ 1/Rs, symbol-overlap severity grows as Rs²).',
      },
      {
        id: 'adv-opt-eq-capacity',
        name: 'Coherent Bit Rate, OSNR-to-Electrical SNR & Kerr Nonlinear Threshold',
        latex:
          'R_b = N_{\\text{pol}}\\, R_s \\log_2(M), \\qquad \\text{SNR}_s = \\text{OSNR}_{0.1\\text{nm}} \\cdot \\frac{B_{\\text{ref}}}{R_s}, \\qquad \\phi_{\\text{NL}} = \\gamma\\, P_{\\text{launch}}\\, L_{\\text{eff}}',
        variables: [
          { symbol: 'N_{\\text{pol}}', meaning: 'Number of polarizations (1 in educational simulator; 2 in commercial DP transceivers)', unit: 'pol' },
          { symbol: 'R_s', meaning: 'Optical symbol rate (32–128 GBaud)', unit: 'GBaud' },
          { symbol: 'B_{\\text{ref}}', meaning: '0.1 nm optical noise reference bandwidth (12.5 GHz at 1550 nm)', unit: 'GHz' },
          { symbol: '\\gamma, L_{\\text{eff}}', meaning: 'Fiber Kerr nonlinearity (~1.3 W⁻¹km⁻¹) & effective length (~21 km in SSMF)', unit: 'W⁻¹km⁻¹, km' },
        ],
        assumptions: [
          'Electrical symbol SNR scaling assumes matched Nyquist pulse shaping and polarization-matched ASE accounting.',
          'Linear OSNR benefit saturates once nonlinear phase shift φ_NL exceeds ~0.1–0.2 rad (above ~+3 dBm/ch in dense WDM).',
        ],
        whenToUse:
          'Use to convert optical OSNR (0.1 nm) into symbol SNR for BER/EVM prediction and identify why launch power cannot be increased indefinitely.',
        physicalInterpretation:
          'Widening symbol rate Rs captures proportionally more ASE noise inside the signal passband (lowering SNR at fixed OSNR), while excessive launch power induces intensity-dependent refractive-index phase distortion (Kerr SPM/XPM).',
      },
    ],
    systemComparison: {
      title: 'Optical Fiber Architecture Comparison: IM/DD vs. Coherent Systems',
      subtitle: 'Matching modulation technology to link reach and dispersion tolerance',
      columns: ['1310 nm OOK / PAM4 (IM/DD)', '1550 nm Coherent DP-QPSK', '1550 nm Coherent DP-16QAM'],
      rows: [
        {
          criterion: 'Detected Physical Quantity',
          values: ['Optical intensity |E(t)|² only (single photodiode)', 'Full I/Q field on X & Y polarizations via LO hybrid', 'Full I/Q field (4 amplitude-phase levels per axis, X & Y)'],
        },
        {
          criterion: 'Attenuation & Dispersion Window',
          values: ['~0.35 dB/km loss; near-zero CD at 1310 nm (~0–1 ps/nm·km)', '~0.20 dB/km minimum loss at 1550 nm; DSP cancels > 50,000 ps/nm CD', '~0.20 dB/km loss; DSP cancels CD, very sensitive to phase noise'],
        },
        {
          criterion: 'Spectral Efficiency (Dual-Pol)',
          values: ['1–2 bits/s/Hz (single polarization intensity)', '4 bits/s/Hz (2 bits/sym × 2 pol)', '8 bits/s/Hz (4 bits/sym × 2 pol)'],
        },
        {
          criterion: 'Typical Reach & OSNR Demand',
          values: ['< 2–10 km (data-center/access); no EDFA amplification', '1,000–10,000+ km subsea/long-haul; lowest coherent OSNR threshold', '100–1,000 km metro/regional; needs ~6–7 dB higher OSNR than QPSK'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-opt-ex-1',
        title: '1550 nm Single-Span & 10-Span EDFA OSNR Calculation',
        problemStatement:
          'An optical link launches P_launch = +1.0 dBm per channel into a 90 km standard single-mode fiber span (α = 0.20 dB/km) with 1.5 dB total splice/connector loss, terminating at an EDFA with NF = 5.0 dB. Compute received optical power, single-span OSNR, and 10-span cascaded OSNR.',
        given: [
          'λ = 1550 nm, L = 90 km, α = 0.20 dB/km, L_conn = 1.5 dB',
          'P_launch = +1.0 dBm, EDFA NF = 5.0 dB, reference bandwidth 0.1 nm (constant 58 dBm)',
        ],
        required: 'Calculate total span loss A, received power Prx, single-span OSNR1, and 10-span OSNR10.',
        equationLatex:
          'P_{\\text{rx}} = P_{\\text{launch}} - (\\alpha L + L_{\\text{conn}}), \\quad \\text{OSNR}_N = P_{\\text{launch}} - A - \\text{NF} + 58 - 10\\log_{10}(N)',
        substitutionLatex:
          'A = 0.20(90) + 1.5 = 19.5\\text{ dB}, \\quad \\text{OSNR}_1 = 1.0 - 19.5 - 5.0 + 58',
        intermediateSteps: [
          'Total span attenuation: A = 18.0 + 1.5 = 19.5 dB.',
          'Received optical power at EDFA input: Prx = +1.0 − 19.5 = −18.5 dBm.',
          'Single-span OSNR (0.1 nm): OSNR1 = 1.0 − 19.5 − 5.0 + 58 = 34.5 dB.',
          '10-span cascaded OSNR: OSNR10 = 34.5 − 10·log10(10) = 34.5 − 10.0 = 24.5 dB.',
        ],
        finalAnswer:
          'Span loss = 19.5 dB, Rx Power = −18.5 dBm, Single-span OSNR = 34.5 dB, 10-span OSNR = 24.5 dB.',
        engineeringInterpretation:
          'At 24.5 dB OSNR across 900 km (10 spans), coded DP-QPSK closes easily with large margin, whereas high-baud DP-16QAM (~18–21 dB threshold depending on baud rate and FEC) operates much closer to its waterfall limit.',
      },
      {
        id: 'adv-opt-ex-2',
        title: 'Chromatic Dispersion Pulse Smearing vs. Symbol Duration at 64 GBaud',
        problemStatement:
          'A 64 GBaud coherent DP-16QAM channel at 1550 nm propagates through 80 km of G.652 fiber with D = 17 ps/(nm·km). Determine accumulated dispersion, temporal broadening in symbol periods, and net payload bit rate assuming 20% FEC overhead (code rate 5/6).',
        given: [
          'Rs = 64 GBaud (Ts = 1/Rs = 15.625 ps), λ = 1550 nm, D = 17 ps/(nm·km), L = 80 km',
          'DP-16QAM carries 2 polarizations × 4 bits/symbol = 8 raw bits/symbol',
          'FEC payload efficiency = 5/6',
        ],
        required: 'Compute optical spectral width Δλ, accumulated dispersion D·L, pulse spread Δt in symbols, and net bit rate.',
        equationLatex:
          '\\Delta\\lambda \\approx \\frac{\\lambda^2}{c} R_s, \\quad \\Delta t \\approx |D| L \\Delta\\lambda, \\quad R_{\\text{net}} = R_s \\cdot (2\\log_2 M) \\cdot \\eta_{\\text{FEC}}',
        substitutionLatex:
          '\\Delta\\lambda = \\frac{(1550\\times 10^{-9})^2}{2.99792458\\times 10^8}(64\\times 10^9) = 0.513\\text{ nm}',
        intermediateSteps: [
          'Accumulated dispersion: D·L = 17 × 80 = 1,360 ps/nm.',
          'Temporal broadening: Δt = 1,360 ps/nm × 0.513 nm = 697.7 ps.',
          'Broadening in symbol slots: Δt / Ts = 697.7 ps / 15.625 ps ≈ 44.7 symbols.',
          'Raw DP-16QAM rate = 64 GBaud × 8 bits/sym = 512 Gbps; net payload rate = 512 × (5/6) = 426.7 Gbps.',
        ],
        finalAnswer:
          'Accumulated CD = 1,360 ps/nm; pulse spreads across ~44.7 symbol slots; net payload capacity = 426.7 Gbps (400G class).',
        engineeringInterpretation:
          'Because one symbol bleeds into nearly 45 adjacent symbols, uncompensated transmission produces complete constellation collapse. Coherent DSP FFT equalization cleanly inverts the quadratic phase transfer function without optical dispersion-compensating fiber.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-opt-dc-1',
        title: 'Selecting Between 1310 nm IM/DD and 1550 nm Coherent Transmission for a 100 km Metro Link',
        scenario:
          'An operator needs 200 Gbps over an unamplified 100 km metro dark-fiber route (0.20 dB/km at 1550 nm vs. 0.35 dB/km at 1310 nm, plus 2 dB connector loss). Transmitter launch power is +2 dBm. Compare a 1310 nm IM/DD system (receiver sensitivity −16 dBm) against a 1550 nm coherent DP-QPSK transceiver (receiver sensitivity −28 dBm, built-in CDC).',
        requirements: [
          'Evaluate optical power budget margin for both wavelength windows.',
          'Recommend the viable architecture with quantitative justification.',
        ],
        hints: [
          'At 1310 nm, α = 0.35 dB/km over 100 km produces 35 dB fiber loss alone.',
          'Compare received power Prx against each receiver sensitivity limit.',
        ],
        workedSolution: [
          '1310 nm IM/DD: Span loss = 0.35(100) + 2.0 = 37.0 dB. Prx = +2.0 − 37.0 = −35.0 dBm, which falls 19.0 dB BELOW the −16 dBm IM/DD sensitivity limit (link fails completely without inline repeaters).',
          '1550 nm Coherent DP-QPSK: Span loss = 0.20(100) + 2.0 = 22.0 dB. Prx = +2.0 − 22.0 = −20.0 dBm, leaving +8.0 dB positive margin above −28 dBm coherent sensitivity!',
          'At 50–64 GBaud DP-QPSK, raw line rate reaches 200–256 Gbps while coherent DSP CDC removes the 1,700 ps/nm dispersion at 1550 nm.',
        ],
        justificationSummary:
          '1550 nm coherent DP-QPSK succeeds with +8 dB margin and zero inline repeaters because C-band glass cuts span loss by 15 dB and coherent LO homodyne mixing yields ~12 dB better sensitivity while compensating dispersion digitally.',
      },
      {
        id: 'adv-opt-dc-2',
        title: 'Balancing Launch Power Against Kerr Fiber Nonlinearity in 16-QAM Long-Haul Links',
        scenario:
          'A student inspects the OSNR formula and proposes raising launch power per DWDM channel from 0 dBm to +8 dBm to boost OSNR by 8 dB and switch an 800 km multi-span link from QPSK to 16-QAM.',
        requirements: [
          'Explain why linear OSNR scaling breaks down above roughly +2 to +3 dBm per channel.',
          'Propose two valid engineering alternatives to extend reach or capacity without excessive launch power.',
        ],
        hints: [
          'Silica refractive index responds to instantaneous intensity n = n0 + n2·I (optical Kerr effect).',
          'Think about shorter EDFA span spacing, Raman amplification, or lower-NF EDFAs.',
        ],
        workedSolution: [
          'At +8 dBm/channel in dense WDM, high optical intensity triggers Self-Phase Modulation (SPM), Cross-Phase Modulation (XPM), and Four-Wave Mixing (FWM), injecting nonlinear phase noise proportional to power squared—destroying dense 16-QAM decision boundaries.',
          'Valid alternatives: (1) reduce span spacing (e.g., 60 km instead of 100 km) so each span loses 8 dB less power, boosting OSNR without raising launch power; (2) use distributed Raman amplification or lower-NF EDFAs; (3) adopt probabilistic constellation shaping or lower-order QPSK.',
        ],
        justificationSummary:
          'Real optical links obey a nonlinear Shannon bell curve: OSNR rises with launch power only up to an optimal point (~0 to +2 dBm/ch in SSMF), beyond which Kerr nonlinear distortion degrades effective SNR.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-opt-exp-1',
        title: 'Launch Power, OSNR, Chromatic Dispersion & Coherent Constellation Recovery',
        objective:
          'Observe chromatic dispersion pulse broadening, test inverse DSP CDC equalization, adjust optical launch power (including nonlinear risk threshold), and compare QPSK vs. 16-QAM sensitivity.',
        controlsUsed: [
          'Wavelength Window (1550 nm C-Band vs. 1310 nm O-Band)',
          'Coherent Format (QPSK vs. 16-QAM), Fiber Length (10–160 km), Launch Power (−6 to +8 dBm)',
          'DSP Chromatic Dispersion Compensation Toggle, EDFA NF, and Laser Linewidth',
        ],
        computedMetrics: [
          'Received Optical Power (dBm), OSNR (0.1 nm), Accumulated CD (ps/nm), Pulse Broadening Factor, Bit Rate (Gbps), EVM (%), BER',
        ],
        simplifiedAssumptions: [
          'Single-polarization complex-baseband educational model; Kerr nonlinearity is flagged as an engineering warning above +3 dBm rather than simulated via split-step Fourier propagation.',
        ],
        observationPrompts: [
          'Disable DSP CDC at 80 km, 1550 nm and inspect both the Gaussian pulse broadening plot and smeared I/Q constellation.',
          'Switch from QPSK to 16-QAM at 140 km and raise Launch Power from 0 dBm to +5 dBm to compare linear OSNR gain against nonlinear warning limits.',
        ],
      },
      {
        id: 'adv-opt-exp-2',
        title: 'C-Band (1550 nm) vs. O-Band (1310 nm) Dispersion & Laser Linewidth Sweep',
        objective:
          'Compare fiber attenuation versus chromatic dispersion across 1550 nm and 1310 nm windows and isolate laser phase-noise rotation.',
        controlsUsed: [
          'Wavelength Window (1550 nm vs. 1310 nm), Symbol Rate (32–128 GBaud)',
          'Laser Linewidth (0–500 kHz), EDFA Noise Figure (3.5–8.5 dB)',
        ],
        computedMetrics: [
          'Span Loss (dB), Accumulated CD (ps/nm), Pulse Broadening Factor, Constellation EVM (%), BER',
        ],
        simplifiedAssumptions: [
          'Assumes ideal carrier phase recovery baseline perturbed by configurable Lorentzian laser linewidth phase noise.',
        ],
        observationPrompts: [
          'Switch from 1550 nm to 1310 nm with CDC off: notice dispersion collapse near zero while span loss climbs from 0.20 to 0.35 dB/km.',
          'Increase Symbol Rate from 32 to 128 GBaud at 1550 nm (CDC off) to confirm dispersion broadening scales quadratically with signal bandwidth.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-opt-qc-1',
        category: 'numerical',
        prompt:
          'A single 80 km fiber span at 1550 nm (α = 0.21 dB/km, connector loss = 1.2 dB) receives +0.5 dBm optical launch power into an EDFA with NF = 5.5 dB. Estimate the output OSNR (0.1 nm).',
        equationLatex: '\\text{OSNR}_{\\text{dB}} \\approx P_{\\text{launch}} - A_{\\text{span}} - \\text{NF} + 58',
        options: ['35.0 dB', '41.2 dB', '29.5 dB', '18.0 dB'],
        correctIndex: 0,
        explanation:
          'Span loss A = 0.21(80) + 1.2 = 16.8 + 1.2 = 18.0 dB. OSNR = +0.5 − 18.0 − 5.5 + 58 = 35.0 dB.',
      },
      {
        id: 'adv-opt-qc-2',
        category: 'conceptual',
        prompt:
          'Why can coherent optical receivers cancel 30,000+ ps/nm of chromatic dispersion purely in DSP, whereas IM/DD photodiode receivers suffer irreversible distortion?',
        options: [
          'Coherent 90° hybrid mixing preserves both optical amplitude and phase (full complex E-field), allowing an inverse phase filter H_CD⁻¹(ω); IM/DD square-law detection discards phase.',
          'Coherent lasers eliminate chromatic dispersion inside the glass fiber before transmission.',
          'IM/DD receivers operate only at 850 nm where dispersion is infinite.',
          'Coherent DSP converts light into acoustic waves with zero dispersion.',
        ],
        correctIndex: 0,
        explanation:
          'Chromatic dispersion is a linear phase distortion on the electric field. Direct detection measures |E(t)|² and permanently loses phase information, turning linear dispersion into nonlinear intensity ISI.',
      },
      {
        id: 'adv-opt-qc-3',
        category: 'design-decision',
        prompt:
          'You must double capacity over an existing 1,200 km amplified link from QPSK to 16-QAM without adding new optical fibers. Which constraint becomes most critical?',
        options: [
          '16-QAM has tighter constellation spacing, requiring ~6–7 dB higher OSNR and lower laser phase noise, which limits maximum unregenerated reach.',
          '16-QAM doubles the chromatic dispersion coefficient D of silica fiber.',
          '16-QAM cannot propagate through EDFAs because EDFAs amplify only constant-envelope signals.',
          '16-QAM requires switching wavelength from 1550 nm to 1310 nm.',
        ],
        correctIndex: 0,
        explanation:
          'Raising constellation density trades noise margin and laser phase-noise tolerance for higher bits/symbol, shrinking reach unless span loss/NF or FEC gain improves.',
      },
      {
        id: 'adv-opt-qc-4',
        category: 'misconception',
        prompt:
          'If doubling fiber symbol rate from 32 GBaud to 64 GBaud doubles bit rate, how does chromatic dispersion ISI severity (measured in symbol periods) scale over the same fiber?',
        options: [
          'It increases by a factor of 4 (scales as Rs²), because spectral width doubles AND each symbol period halves.',
          'It increases by a factor of 2 because pulse width halves.',
          'It stays constant because D and L are physical constants of the fiber.',
          'It decreases by half because faster pulses spend less time in the fiber.',
        ],
        correctIndex: 0,
        explanation:
          'Temporal broadening Δt ∝ D·L·Rs doubles when Rs doubles, while symbol period Ts = 1/Rs halves, so Δt/Ts scales proportionally to Rs² (4× more overlapped symbols!).',
      },
      {
        id: 'adv-opt-qc-5',
        category: 'interpretation',
        prompt:
          'In the Optical simulation, increasing Laser Linewidth from 25 kHz to 450 kHz in 16-QAM mode primarily causes what change on the I/Q constellation?',
        options: [
          'Angular phase rotation / smearing of constellation clusters along concentric arcs, raising EVM and BER.',
          'Purely linear attenuation of received optical power in dBm.',
          'Increase in span attenuation α (dB/km).',
          'Shift of the optical carrier from 1550 nm to 1310 nm.',
        ],
        correctIndex: 0,
        explanation:
          'Laser linewidth models random Wiener phase noise φ(t) between transmitter and LO lasers, producing angular constellation rotation that hits outer/dense 16-QAM rings hardest.',
      },
    ],
    references: [
      {
        title: 'ITU-T G.652 & G.694.1: Characteristics of Single-Mode Optical Fibre and DWDM Spectral Grids',
        source: 'International Telecommunication Union (ITU-T)',
        category: 'standard',
        scopeNote: 'Defines standard 1310/1550 nm fiber attenuation/dispersion bounds and optical DWDM channel spacing.',
      },
      {
        title: 'Fiber-Optic Communication Systems (5th Ed.)',
        source: 'Govind P. Agrawal (Wiley)',
        category: 'textbook',
        scopeNote: 'Foundational textbook covering GVD transfer functions, EDFA ASE OSNR derivation, and coherent optical receivers.',
      },
      {
        title: 'OIF 400ZR Implementation Agreement',
        source: 'Optical Internetworking Forum (OIF)',
        category: 'standard',
        scopeNote: 'Industry standard for 400G coherent 64 GBaud DP-16QAM optical interfaces.',
      },
      {
        title: 'MogedLab Single-Polarization Coherent Optical DSP Educational Model',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Models single-polarization I/Q dispersion, ASE OSNR, and phase noise; full split-step Kerr nonlinear propagation is flagged conceptually.',
      },
    ],
  },

  {
    applicationId: 'app-wireless-mimo',
    overview: {
      whatItDoes:
        '5G NR and emerging 6G wireless networks combine wideband Orthogonal Frequency-Division Multiplexing (OFDM), adaptive QAM, and Massive MIMO phased-array beamforming across sub-6 GHz (FR1, e.g. 3.5 GHz) and millimeter-wave (FR2, e.g. 28 GHz) bands.',
      whereUsed: [
        'Urban 5G mid-band (3.5 GHz C-band) macro cells serving dense mobile users with 64T64R active antenna units.',
        '28–39 GHz mmWave hot-spots (stadiums, transit hubs, fixed wireless access) exploiting 100–400 MHz wide channels.',
        'Emerging 6G sub-THz and cell-free distributed MIMO research (100–300 GHz conceptual testbeds).',
      ],
      whyItMatters:
        'Millimeter-wave carriers deliver huge raw bandwidths but suffer ~18 dB higher free-space path loss than 3.5 GHz plus severe building blockage and rain fade. Massive MIMO arrays synthesize narrow electronically steered beams to recover link budget while OFDM turns frequency-selective urban multipath into flat per-subcarrier channels.',
      whatStudentsLearn:
        'Students integrate Chapter 1 FFT orthogonal subcarriers, Chapter 4 multipath coherence bandwidth and propagation path loss, and Chapter 5 adaptive QPSK/16-QAM/64-QAM modulation into practical cellular link and array engineering.',
    },
    objectives: [
      {
        id: 'mimo-lo-1',
        code: 'LO-MIMO-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute free-space path loss across 3.5 GHz vs. 28 GHz, Uniform Linear Array (ULA) beamforming gain, approximate 3 dB beamwidth, and resulting SINR at a target user distance.',
      },
      {
        id: 'mimo-lo-2',
        code: 'LO-MIMO-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze why wideband channels exceeding coherence bandwidth Bc suffer frequency-selective fading and how cyclic-prefix OFDM + 1-tap equalization resolves multipath ISI.',
      },
      {
        id: 'mimo-lo-3',
        code: 'LO-MIMO-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate the distinct physical roles of beamforming (SNR array gain + directional interference rejection) versus spatial multiplexing (parallel data layers bounded by channel rank) and avoid assuming N antennas yields N× single-user speed.',
      },
      {
        id: 'mimo-lo-4',
        code: 'LO-MIMO-4',
        bloomVerb: 'Design',
        statement:
          'Select band (3.5 vs. 28 GHz), array size, and adaptive modulation/coding (MCS) to satisfy throughput and reliability targets under LOS, NLOS blockage, and rain-fade conditions.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-mimo-1', label: 'LDPC & QAM Mapper', sublabel: 'QPSK / 16-QAM / 64-QAM' },
        { id: 'adv-mimo-2', label: 'IFFT + Cyclic Prefix', sublabel: 'OFDM wideband subcarriers' },
        { id: 'adv-mimo-3', label: 'Precoder & N-ULA Weights', sublabel: 'w_m = exp(−j·m·π·sin θ0)' },
        { id: 'adv-mimo-4', label: 'Multipath + Blockage', sublabel: 'FSPL + NLOS/Rain + Delay Spread' },
        { id: 'adv-mimo-5', label: 'CP Strip & FFT Rx', sublabel: 'Converts echoes to H[k]·X[k]' },
        { id: 'adv-mimo-6', label: '1-Tap Eq & LLR Decoder', sublabel: 'Y[k]/H[k] → Adaptive MCS' },
      ],
      blockRoles: [
        {
          block: 'Adaptive MCS & LDPC Baseband Processor',
          stage: 'Physical Layer Framing',
          role: 'Maps coded bits onto QPSK, 16-QAM, or 64-QAM (and 256-QAM in high-SINR 5G NR) based on Channel Quality Indicator feedback.',
          keyMetricOrSpec: '2–8 bits/symbol, LDPC code rate 0.3–0.93',
        },
        {
          block: 'IFFT + Cyclic-Prefix OFDM Modulator',
          stage: 'Multi-Carrier Baseband',
          role: 'Splits a 100–400 MHz channel into hundreds/thousands of narrow Δf = 30–120 kHz subcarriers and prepends a cyclic prefix longer than multipath excess delay.',
          keyMetricOrSpec: 'Subcarrier spacing 30 kHz (FR1) / 120 kHz (FR2)',
        },
        {
          block: 'N-Element ULA Beamformer / Active Antenna Unit',
          stage: 'Spatial RF Front End',
          role: 'Applies progressive complex weights across λ/2-spaced patch elements to concentrate radiated power toward user angle θ_user.',
          keyMetricOrSpec: 'Array gain up to 10·log10(N) dB; 3 dB BW ≈ 101.5°/N',
        },
        {
          block: '1-Tap Frequency-Domain Equalizer',
          stage: 'OFDM Digital Receiver',
          role: 'Divides each received subcarrier Y[k] by estimated complex channel response H[k] instead of running expensive long time-domain FIR equalizers.',
          keyMetricOrSpec: 'Valid whenever Tcp > τ_max and Δf ≪ Bc',
        },
      ],
      domainDistinctions: [
        {
          title: '5G Commercial Reality vs. Emerging 6G Concepts',
          detail:
            '5G NR (3GPP Release 15–18) operationally deploys sub-6 GHz (3.5 GHz) Massive MIMO and 24–39 GHz mmWave OFDM/QAM today. 6G (targeted ~2030+) remains an active research topic exploring sub-THz (100–300 GHz) bands, reconfigurable intelligent surfaces (RIS), and AI-native air interfaces—marked clearly as emerging research rather than current standard deployments.',
        },
        {
          title: 'Beamforming Gain vs. Spatial Multiplexing Gain (Critical Clarification)',
          detail:
            'Increasing base-station ULA elements from N = 4 to N = 64 sharpens the beam and raises received SNR by up to 10·log10(64/4) = +12.04 dB (logarithmic SNR gain), which boosts throughput only logarithmically via Shannon capacity or enables higher QAM order. Multiplying throughput by K× requires K independent spatial layers (multi-stream MIMO), bounded by min(Nt, Nr) and multipath scattering rank—NOT simply N antennas!',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'mimo-prin-ofdm',
        title: 'OFDM Subcarriers & Multipath Coherence Bandwidth',
        explanation:
          'Urban reflections create delayed echoes with RMS delay spread τ_rms (50–300 ns), causing coherence bandwidth Bc ≈ 1/(5τ_rms) to shrink far below a 100–400 MHz signal bandwidth. OFDM partitions the channel into narrow subcarriers (Δf ≪ Bc) via FFT/IFFT so each subcarrier experiences flat fading, connecting Chapter 1 FFTs and Chapter 4 multipath channels.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-5', equationId: 'eq-coherence-bw-doppler', label: 'Ch 4 · Multipath & Coherence BW' },
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-3', equationId: 'eq-fourier-transform', label: 'Ch 1 · Fourier & Spectral Domain' },
        ],
      },
      {
        id: 'mimo-prin-beam',
        title: 'Complex Baseband Phase Shifts for ULA Beam Steering',
        explanation:
          'Half-wavelength (d = λ/2) element spacing converts arrival/departure angle θ into inter-element phase shift π·sin(θ). Applying conjugate complex weights exp(−j·m·π·sin θ_steer) coherently aligns signals along θ_steer using Chapter 1 complex I/Q phasor arithmetic.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-4', equationId: 'eq-iq-envelope', label: 'Ch 1 · Analytic I/Q Phasors' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-6', equationId: 'eq-friis-transmission', label: 'Ch 4 · Friis Propagation' },
        ],
      },
      {
        id: 'mimo-prin-qam',
        title: 'Adaptive QPSK / 16-QAM / 64-QAM Trade-Off',
        explanation:
          'As pointing errors, building blockage, or path distance lower effective SINR, the scheduler steps down from 64-QAM (6 bits/sym) to 16-QAM or QPSK (2 bits/sym) to maintain target BLER—directly applying Chapter 5 QAM/PSK constellations and Shannon efficiency bounds.',
        chapterLinks: [
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-9', equationId: 'eq-mqam-ber', label: 'Ch 5 · M-QAM Performance' },
          { chapterId: 'dc-ch5', topicId: 'ch5-topic-10', equationId: 'eq-mod-spectral-eff', label: 'Ch 5 · Spectral Efficiency Trade-Off' },
        ],
      },
    ],
    equations: [
      {
        id: 'adv-mimo-eq-ula',
        name: 'ULA Phased-Array Factor, Peak Gain & Half-Power Beamwidth',
        latex:
          '|AF(\\theta)| = \\left|\\frac{1}{N}\\sum_{m=0}^{N-1} e^{j m \\pi (\\sin\\theta - \\sin\\theta_0)}\\right| = \\left|\\frac{\\sin\\!\\left(\\frac{N\\pi}{2}(\\sin\\theta - \\sin\\theta_0)\\right)}{N\\sin\\!\\left(\\frac{\\pi}{2}(\\sin\\theta - \\sin\\theta_0)\\right)}\\right|, \\quad G_{\\text{max}} = 10\\log_{10}(N)',
        variables: [
          { symbol: 'N', meaning: 'Number of half-wavelength (λ/2) spaced antenna elements', unit: 'elements' },
          { symbol: '\\theta_0', meaning: 'Electronic beam steering angle from broadside', unit: 'rad / deg' },
          { symbol: '\\theta', meaning: 'Observation / user equipment angle', unit: 'rad / deg' },
          { symbol: '\\theta_{3\\text{dB}}', meaning: 'Approximate broadside 3 dB beamwidth ≈ 101.5° / N', unit: 'deg' },
        ],
        assumptions: [
          'Uniform amplitude excitation with isotropic elements spaced at d = λ/2 (no grating lobes for |θ0| < 90°).',
        ],
        whenToUse:
          'Use to compute directional array gain toward a user and beam-pointing loss when θ ≠ θ0.',
        physicalInterpretation:
          'Doubling N adds +3.01 dB of peak array gain and halves main-lobe angular width, making large 64-element mmWave arrays susceptible to misalignment.',
      },
      {
        id: 'adv-mimo-eq-cap',
        name: 'Coherence Bandwidth, Practical Spectral Efficiency & Shannon Bound',
        latex:
          'B_c \\approx \\frac{1}{5\\tau_{\\text{rms}}}, \\qquad \\eta_{\\text{prac}} = \\log_2(M)\\cdot R_c\\cdot(1 - \\text{OH}) \\le \\log_2(1 + \\text{SINR})',
        variables: [
          { symbol: '\\tau_{\\text{rms}}', meaning: 'Multipath root-mean-square delay spread', unit: 's' },
          { symbol: 'M', meaning: 'QAM constellation order (4, 16, 64)', unit: 'symbols' },
          { symbol: 'R_c', meaning: 'Channel coding rate (e.g. 0.75 for LDPC)', unit: 'dimensionless' },
          { symbol: '\\text{OH}', meaning: 'Cyclic prefix, DMRS pilots, and control overhead fraction', unit: 'dimensionless' },
        ],
        assumptions: [
          'Single-stream MIMO layer (for K independent spatial streams, multiply practical capacity by K ≤ min(Nt, Nr)).',
          '50% frequency correlation approximation for coherence bandwidth Bc.',
        ],
        whenToUse:
          'Use to verify whether subcarrier spacing Δf ≪ Bc holds and to benchmark real modulated throughput against the Shannon–Hartley ceiling.',
        physicalInterpretation:
          'Wideband channels look deeply notched across 100–400 MHz, yet each narrow OFDM subcarrier sees nearly constant gain H[k]; real throughput falls ~2–4 dB short of Shannon due to finite QAM constellations and overhead.',
      },
      {
        id: 'adv-mimo-eq-fspl',
        name: 'mmWave vs. Sub-6 GHz Free-Space Path Loss & Blockage Link Budget',
        latex:
          '\\text{FSPL}_{\\text{dB}} = 20\\log_{10}\\!\\left(\\frac{4\\pi d f_c}{c}\\right), \\qquad \\text{SNR}_{\\text{eff}} = \\text{SNR}_0 - \\Delta\\text{FSPL}(d, f_c) - L_{\\text{block}} + G_{\\text{array}}(\\theta)',
        variables: [
          { symbol: 'd', meaning: 'Base-station to user equipment range (25–600 m)', unit: 'm' },
          { symbol: 'f_c', meaning: 'Carrier frequency (3.5 GHz FR1 vs. 28 GHz FR2)', unit: 'Hz' },
          { symbol: 'L_{\\text{block}}', meaning: 'Excess NLOS diffraction/foliage/rain blockage loss', unit: 'dB' },
          { symbol: 'G_{\\text{array}}', meaning: 'Directional ULA beamforming gain (dB)', unit: 'dB' },
        ],
        assumptions: [
          'Free-space isotropic baseline augmented with deterministic NLOS/rain excess attenuation in simulation.',
        ],
        whenToUse:
          'Use to compare why 28 GHz mmWave links require high-gain ULA arrays and LOS paths to overcome +18.1 dB extra FSPL relative to 3.5 GHz.',
        physicalInterpretation:
          'For fixed isotropic antennas, raising fc from 3.5 GHz to 28 GHz costs 20·log10(8) = 18.06 dB in FSPL, which a 64-element phased array compensates via focused narrow beams.',
      },
    ],
    systemComparison: {
      title: 'Sub-6 GHz vs. 28 GHz mmWave 5G NR & 6G Research Horizon',
      subtitle: 'Propagation, bandwidth, and hardware trade-offs across frequency bands',
      columns: ['5G Sub-6 GHz (FR1, 3.5 GHz)', '5G mmWave (FR2, 28 GHz)', 'Emerging 6G Research (Sub-THz, > 100 GHz)'],
      rows: [
        {
          criterion: 'Channel Bandwidths',
          values: ['20 – 100 MHz per carrier', '100 – 400 MHz per carrier (multi-CC up to 800 MHz)', '1 – 10+ GHz experimental spectrum (research)'],
        },
        {
          criterion: 'FSPL at 150 m & Diffraction',
          values: ['86.9 dB; strong diffraction/penetration through walls & foliage', '104.9 dB (+18.1 dB vs 3.5 GHz); severe shadow blockage (15–30 dB) & rain fade', '> 116 dB + molecular O2/H2O absorption peaks'],
        },
        {
          criterion: 'Typical Array & Beamwidth',
          values: ['8–64T64R macro panel; wide coverage sectors + MU-MIMO', '64–256 tiny patch elements in palm-sized panel; pencil beams (< 2–4°)', 'Ultra-massive / holographic / RIS-assisted arrays (conceptual)'],
        },
        {
          criterion: 'Deployment Status',
          values: ['Standard global 5G macro coverage layer (3GPP Rel-15+)', 'Standard commercial hot-spot & FWA layer (3GPP Rel-15+)', 'Pre-standard academic & 3GPP Rel-20/21 exploratory research'],
        },
      ],
    },
    workedExamples: [
      {
        id: 'adv-mimo-ex-1',
        title: '28 GHz mmWave vs. 3.5 GHz Path Loss and 64-Element Array Compensation',
        problemStatement:
          'A user stands 150 m in line-of-sight from a cellular site. Compare Free-Space Path Loss at 3.5 GHz versus 28 GHz, then determine how much array gain a 64-element ULA at 28 GHz recovers compared with a 4-element array at 3.5 GHz (plus its 3 dB beamwidth).',
        given: [
          'Distance d = 150 m (0.15 km); f1 = 3.5 GHz, f2 = 28 GHz',
          'N_3.5 = 4 elements, N_28 = 64 elements (λ/2 spacing, boresight steering)',
        ],
        required: 'Compute FSPL at both frequencies, array gains G4 and G64, net path-loss offset, and broadside 3 dB beamwidth at 28 GHz.',
        equationLatex:
          '\\text{FSPL}_{\\text{dB}} = 20\\log_{10}(d_{\\text{km}}) + 20\\log_{10}(f_{\\text{MHz}}) + 32.45, \\quad G = 10\\log_{10}(N), \\quad \\theta_{3\\text{dB}} \\approx \\frac{101.5^\\circ}{N}',
        substitutionLatex:
          '\\text{FSPL}(3.5\\text{ GHz}) = 20\\log_{10}(0.15) + 20\\log_{10}(3500) + 32.45, \\quad \\Delta\\text{FSPL} = 20\\log_{10}\\!\\left(\\frac{28}{3.5}\\right)',
        intermediateSteps: [
          'FSPL(3.5 GHz, 150 m) = −16.48 + 70.88 + 32.45 = 86.85 dB.',
          'FSPL(28 GHz, 150 m) = 86.85 + 20·log10(8) = 86.85 + 18.06 = 104.91 dB.',
          'Array gains: G4 = 10·log10(4) = 6.02 dB; G64 = 10·log10(64) = 18.06 dB (net +12.04 dB array advantage over 4-element 3.5 GHz, or +18.06 dB over single isotropic).',
          'Broadside 3 dB beamwidth at N = 64: θ_3dB ≈ 101.5° / 64 = 1.59° (vs. 25.4° at N = 4).',
        ],
        finalAnswer:
          'FSPL = 86.85 dB (3.5 GHz) vs. 104.91 dB (28 GHz, +18.06 dB); 64-element ULA adds +18.06 dB array gain (+12.04 dB relative to 4-element) with a narrow 1.59° beam.',
        engineeringInterpretation:
          'Because antenna element size shrinks as λ², 64 elements at 28 GHz fit into roughly one-quarter the physical area of 4 elements at 3.5 GHz—exactly offsetting the 18 dB higher path loss at the expense of razor-thin 1.6° beam tracking.',
      },
      {
        id: 'adv-mimo-ex-2',
        title: 'OFDM Coherence Bandwidth, Cyclic Prefix Sizing & Practical Throughput',
        problemStatement:
          'An urban 3.5 GHz 5G NR channel spans B = 100 MHz with Δf = 30 kHz subcarrier spacing across an environment whose RMS delay spread is τ_rms = 200 ns (max excess delay ≈ 5·τ_rms = 1.0 μs). Verify OFDM flat-subcarrier operation and compute practical throughput at 22 dB SINR using 64-QAM (code rate 0.75, 20% CP/pilot overhead).',
        given: [
          'B = 100 MHz, Δf = 30 kHz, normal CP duration Tcp = 2.34 μs',
          'τ_rms = 200 ns, 64-QAM (6 bits/sym), Rc = 0.75, OH = 0.20, SINR = 22 dB (158.49 linear)',
        ],
        required: 'Calculate coherence bandwidth Bc, practical spectral efficiency η_prac, single-layer throughput, and Shannon ceiling.',
        equationLatex:
          'B_c \\approx \\frac{1}{5\\tau_{\\text{rms}}}, \\quad \\eta_{\\text{prac}} = \\log_2(M)\\cdot R_c\\cdot (1 - \\text{OH}), \\quad \\eta_{\\text{Shannon}} = \\log_2(1 + \\text{SINR})',
        substitutionLatex:
          'B_c = \\frac{1}{5(200\\times 10^{-9})} = 1.0\\text{ MHz}, \\quad \\eta_{\\text{prac}} = 6 \\times 0.75 \\times 0.80 = 3.60\\text{ bps/Hz}',
        intermediateSteps: [
          'Coherence bandwidth Bc ≈ 1.0 MHz: overall 100 MHz signal is deeply frequency-selective (100 MHz ≫ 1.0 MHz), yet each 30 kHz subcarrier satisfies Δf = 30 kHz ≪ 1.0 MHz (flat fading).',
          'Max excess delay ≈ 1.0 μs < Tcp = 2.34 μs, so cyclic prefix completely absorbs inter-symbol echoes.',
          'Single-stream throughput = 100 MHz × 3.60 bps/Hz = 360 Mbps (4-layer SU-MIMO reaches ~1.44 Gbps).',
          'Shannon theoretical ceiling at 22 dB SINR: log2(1 + 158.49) = 7.32 bps/Hz (732 Mbps single-stream).',
        ],
        finalAnswer:
          'Bc = 1.0 MHz (flat per 30 kHz subcarrier); Practical η = 3.60 bps/Hz (360 Mbps single-stream vs. 732 Mbps Shannon bound).',
        engineeringInterpretation:
          'Without OFDM, a 100 MHz single-carrier signal would suffer severe 100-tap ISI; OFDM reduces equalization to one complex division per subcarrier while achieving ~49% of Shannon limit with standard 64-QAM.',
      },
    ],
    designChallenges: [
      {
        id: 'adv-mimo-dc-1',
        title: 'mmWave vs. Sub-6 GHz Selection for an Urban Street Canyon Corridor',
        scenario:
          'You must cover mobile pedestrians at 250 m along a tree-lined urban avenue where NLOS building/foliage blockage adds 24 dB excess loss at 28 GHz versus 8 dB at 3.5 GHz. Sub-6 provides 100 MHz BW with 16 elements; 28 GHz provides 400 MHz BW with 64 elements. Both use identical 30 dBm (0 dBW) PA output and −95 dBm noise floor (at 100 MHz; −89 dBm at 400 MHz).',
        requirements: [
          'Compute received SNR for both bands under NLOS blockage.',
          'Justify which band provides reliable connectivity and when 28 GHz should be triggered.',
        ],
        hints: [
          'Calculate FSPL at 250 m: 3.5 GHz is ~91.3 dB; 28 GHz is ~109.4 dB.',
          'Remember 400 MHz thermal noise is +6.02 dB higher than 100 MHz noise.',
        ],
        workedSolution: [
          '3.5 GHz (100 MHz, N=16, +12.04 dB gain): FSPL(250 m) = 91.29 dB. Pr = 30 dBm + 12.04 − 91.29 − 8.0 = −57.25 dBm. With −95 dBm noise floor, SNR = +37.75 dB (easily supports 64-QAM!).',
          '28 GHz (400 MHz, N=64, +18.06 dB gain): FSPL(250 m) = 109.35 dB. Pr = 30 dBm + 18.06 − 109.35 − 24.0 = −85.29 dBm. With −89 dBm noise floor, SNR = +3.71 dB (barely QPSK, drops on slight beam misalignment!).',
          'Decision: Deploy 3.5 GHz as the primary macro coverage/control anchor, and opportunistically offload LOS pedestrians (< 150 m) onto 28 GHz dual connectivity.',
        ],
        justificationSummary:
          'Wide 400 MHz mmWave bandwidth only wins under LOS or short-range small cells; under NLOS foliage/building blockage, 3.5 GHz maintains >34 dB higher SNR margin.',
      },
      {
        id: 'adv-mimo-dc-2',
        title: 'Refuting the "64 Antennas = 64× Data Rate" Fallacy & Fixing Pointing Loss',
        scenario:
          'A junior designer claims a 64-element ULA transmitting a single 64-QAM stream to one smartphone delivers 64× the bit rate of a 1-antenna base station, and uses θ_steer = 0° while the user moves to θ_user = +14°.',
        requirements: [
          'Correct the capacity scaling misconception mathematically.',
          'Quantify the beam-pointing failure at θ_user = +14° for N = 64.',
        ],
        hints: [
          'Beamforming gain +18.06 dB enters inside log2(1 + SNR), not outside.',
          'Compute first null of a 64-element broadside ULA: sin(θ_null) = ±2/N = ±2/64 = ±0.03125 → θ_null ≈ ±1.79°!',
        ],
        workedSolution: [
          'Single-stream beamforming scales SNR by N (10·log10(N) = +18.06 dB), so Shannon capacity grows logarithmically as log2(1 + N·SNR), NOT linearly by 64×.',
          'At θ_steer = 0°, the first null of a 64-element λ/2 ULA occurs at arcsin(2/64) = 1.79°! A user at +14° sits far out in the sidelobes (> 13–20 dB below main lobe), collapsing effective SNR and EVM.',
          'To gain spatial multiplexing throughput, the base station must serve multiple spatially separated users (MU-MIMO) or leverage multi-antenna UE receivers over rich-scattering paths.',
        ],
        justificationSummary:
          'Beamforming buys SNR and spatial separation via narrow beams (requiring closed-loop beam tracking), whereas linear capacity multiplication requires independent spatial MIMO streams bounded by channel rank.',
      },
    ],
    interactiveExperiments: [
      {
        id: 'adv-mimo-exp-1',
        title: 'ULA Beam Steering, Range/Blockage Path Loss & OFDM Equalization',
        objective:
          'Measure ULA array gain vs. steering error, observe FSPL + NLOS/rain penalties across 3.5 vs. 28 GHz, and verify 1-tap OFDM subcarrier equalization across delay spreads.',
        controlsUsed: [
          'Operating Band (3.5 vs. 28 GHz), Antenna Elements (4–64), Bandwidth (100–400 MHz)',
          'Steering Angle vs. User Angle, User Distance (25–600 m), Channel Condition (LOS / NLOS Blocked / Rain Fade)',
          'Modulation (QPSK / 16-QAM / 64-QAM), Delay Spread (20–400 ns), 1-Tap Equalization Toggle',
        ],
        computedMetrics: [
          'FSPL + Excess Loss (dB), Array Gain (dB), Effective SNR (dB), Spectral Efficiency (bps/Hz), Shannon Bound (bps/Hz), Throughput (Mbps), EVM (%), Gray-Coded BER',
        ],
        simplifiedAssumptions: [
          'Models a 64-subcarrier cyclic-prefix OFDM block with λ/2 ULA isotropic elements and single-stream beamforming.',
        ],
        observationPrompts: [
          'At 28 GHz and N = 64, shift Steering Angle 5° away from User Angle and note how quickly BER degrades compared with N = 8.',
          'Switch Channel Condition from LOS to NLOS Blocked at 28 GHz vs. 3.5 GHz and compare spectral efficiency against the Shannon limit.',
        ],
      },
      {
        id: 'adv-mimo-exp-2',
        title: 'Multipath Coherence Bandwidth vs. 1-Tap OFDM Subcarrier Equalization',
        objective:
          'Correlate RMS delay spread with OFDM subcarrier fading dips and test adaptive QAM order selection.',
        controlsUsed: [
          'Multipath Delay Spread τ_rms (20–400 ns), 1-Tap OFDM Equalization Toggle',
          'Subcarrier Modulation (QPSK, 16-QAM, 64-QAM), Channel Bandwidth (100–400 MHz)',
        ],
        computedMetrics: [
          'Coherence Bandwidth Bc (MHz), Subcarrier |H(k)| Ripple, Constellation EVM (%), Throughput (Mbps)',
        ],
        simplifiedAssumptions: [
          'Assumes cyclic-prefix length exceeds maximum channel tap delay so inter-symbol interference is eliminated prior to 1-tap division.',
        ],
        observationPrompts: [
          'Raise τ_rms to 300 ns with 1-tap equalization OFF and watch 64-QAM collapse due to frequency-dependent phase spin across subcarriers.',
          'Enable 1-tap equalization and check how deeply faded subcarriers still elevate noise after division by small |H(k)|.',
        ],
      },
    ],
    knowledgeCheck: [
      {
        id: 'adv-mimo-qc-1',
        category: 'numerical',
        prompt:
          'An urban channel has RMS delay spread τ_rms = 250 ns. What is the approximate 50%-correlation coherence bandwidth Bc, and does a 200 kHz OFDM subcarrier spacing experience flat or frequency-selective fading?',
        equationLatex: 'B_c \\approx \\frac{1}{5\\tau_{\\text{rms}}}',
        options: [
          'Bc ≈ 800 kHz; 200 kHz subcarriers experience approximately flat fading (Δf < Bc).',
          'Bc ≈ 4.0 MHz; 200 kHz subcarriers suffer severe frequency selectivity.',
          'Bc ≈ 50 kHz; 200 kHz subcarriers experience frequency-selective fading.',
          'Bc ≈ 125 kHz; OFDM cannot equalize this channel.',
        ],
        correctIndex: 0,
        explanation:
          'Bc ≈ 1 / (5 × 250 × 10⁻⁹) = 1 / (1.25 × 10⁻⁶) = 800 kHz. Since Δf = 200 kHz < Bc, individual subcarriers are narrower than Bc (typically 30–120 kHz in 5G NR is even flatter).',
      },
      {
        id: 'adv-mimo-qc-2',
        category: 'misconception',
        prompt:
          'Increasing a 28 GHz base station ULA from 16 to 64 elements while serving a single 1-antenna IoT sensor achieves what primary benefit?',
        options: [
          'Up to +6.0 dB additional beamforming SNR gain (and 4× narrower beamwidth), NOT a 4× multiplication of raw spatial streams.',
          'Exactly 4× higher bit rate at identical modulation and SNR.',
          '4× wider RF channel bandwidth in MHz.',
          'Elimination of all NLOS building attenuation.',
        ],
        correctIndex: 0,
        explanation:
          'Spatial multiplexing rank cannot exceed the 1 receive antenna on the sensor (min(Nt, Nr) = 1); the extra 48 Tx elements strictly contribute 10·log10(64/16) = +6.02 dB array gain and sharper spatial focusing.',
      },
      {
        id: 'adv-mimo-qc-3',
        category: 'design-decision',
        prompt:
          'Why do 5G networks deploy 28 GHz mmWave primarily with small-cell densification while keeping 3.5 GHz for wide-area coverage?',
        options: [
          '28 GHz suffers +18 dB higher FSPL plus heavy NLOS wall/foliage attenuation, requiring shorter cell radii and directional beams despite offering 100–400 MHz bandwidth.',
          '28 GHz antennas cannot perform OFDM.',
          '3.5 GHz has wider contiguous spectrum allocations than 28 GHz.',
          '28 GHz waves travel faster than 3.5 GHz waves.',
        ],
        correctIndex: 0,
        explanation:
          'FR2 mmWave exchanges wide contiguous bandwidth (capacity) for short range and high blockage sensitivity, whereas FR1 (3.5 GHz) anchors continuous mobility.',
      },
      {
        id: 'adv-mimo-qc-4',
        category: 'conceptual',
        prompt:
          'What condition must the OFDM Cyclic Prefix duration Tcp satisfy so that multipath channel convolution becomes element-wise multiplication Y[k] = H[k]·X[k]?',
        options: [
          'Tcp must be greater than or equal to the maximum multipath excess delay τ_max.',
          'Tcp must equal half of the carrier period 1/(2fc).',
          'Tcp must be shorter than the RMS delay spread τ_rms.',
          'Tcp must equal the inverse of the total system bandwidth.',
        ],
        correctIndex: 0,
        explanation:
          'When Tcp ≥ τ_max, linear convolution with the multipath impulse response behaves as circular convolution over the FFT window, enabling lossless 1-tap frequency-domain equalization.',
      },
      {
        id: 'adv-mimo-qc-5',
        category: 'interpretation',
        prompt:
          'In the Massive MIMO simulation, turning OFF 1-Tap OFDM Equalization when τ_rms = 250 ns produces what constellation behavior even at high SNR?',
        options: [
          'Subcarrier constellations rotate and scale differently by H[k], causing severe EVM and bit errors across the 64 subcarriers.',
          'Array beam pattern broadens from 5° to 90°.',
          'Free-space path loss doubles in dB.',
          'The carrier switches from 28 GHz to 3.5 GHz.',
        ],
        correctIndex: 0,
        explanation:
          'Each subcarrier experiences a distinct complex attenuation and phase shift H[k]; without dividing by H[k], phase-rotated subcarriers cross QAM decision boundaries regardless of low thermal noise.',
      },
    ],
    references: [
      {
        title: '3GPP TS 38.101 & TS 38.211: NR User Equipment Radio Transmission and Physical Channels / Modulation',
        source: '3rd Generation Partnership Project (3GPP)',
        category: 'standard',
        scopeNote: 'Authoritative 5G NR specification for FR1/FR2 frequency bands, OFDM numerologies, CP durations, and QPSK–256QAM modulation.',
      },
      {
        title: 'ITU-R M.2160: Framework and Overall Objectives of the Future Development of IMT for 2030 and Beyond (6G)',
        source: 'International Telecommunication Union (ITU-R)',
        category: 'emerging-research',
        scopeNote: 'Defines emerging 6G vision and research directions (sub-THz, RIS, integrated sensing); not yet a deployed radio standard.',
      },
      {
        title: 'Fundamentals of 5G Mobile Networks / Wireless Communications (Tse & Viswanath)',
        source: 'J. Rodriguez (Wiley) / D. Tse & P. Viswanath (Cambridge)',
        category: 'textbook',
        scopeNote: 'Rigorous undergraduate/graduate coverage of MIMO capacity, beamforming vs. multiplexing, coherence bandwidth, and OFDM.',
      },
      {
        title: 'MogedLab Single-Stream ULA + 64-Subcarrier OFDM Simulation Model',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Uses 64 OFDM subcarriers, isotropic λ/2 ULA elements, and idealized 1-tap ZF channel knowledge for visual clarity.',
      },
    ],
  },
];
