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
