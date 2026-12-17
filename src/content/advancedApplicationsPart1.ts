import type { AdvancedApplicationGuide } from '../types/advancedApplications';

export const advancedApplicationGuidesPart1: AdvancedApplicationGuide[] = [
  {
    applicationId: 'app-satellite-comms',
    overview: {
      whatItDoes:
        'Satellite and deep-space telemetry systems establish bidirectional RF links between spacecraft in LEO, MEO, GEO, or interplanetary trajectories and Earth ground stations. They transport analog sensor telemetry, subcarriers, and command uplinks across free-space path losses exceeding 160 to 260 dB.',
      whereUsed: [
        'Low-Earth Orbit (LEO, 500–1,200 km) Earth observation, weather telemetry, and relay links (S-band, X-band, Ka-band).',
        'Geostationary Orbit (GEO, ~35,786 km) satellite relay transponders and meteorological downlinks.',
        'Deep-space missions (Lunar, Mars, outer planets) utilizing constant-envelope angle telemetry and cryogenic ground receivers.',
      ],
      whyItMatters:
        'Spacecraft operate under strict mass, solar-array DC power, and thermal dissipation limits while ground receivers face rain attenuation, atmospheric gases, and antenna pointing constraints. A 1 dB error in link margin can mean losing contact during an orbital pass.',
      whatStudentsLearn:
        'Students synthesize Chapter 3 constant-envelope FM/PM modulation and Carson bandwidth with Chapter 4 Friis propagation, thermal noise temperature, and FM threshold engineering into a complete end-to-end RF link budget with propagation delay and Doppler tracking.',
    },
    objectives: [
      {
        id: 'sat-lo-1',
        code: 'LO-SAT-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute complete satellite link budgets including EIRP, free-space path loss, atmospheric/rain attenuation, system noise spectral density N0, carrier-to-noise-density ratio C/N0, pre-detection SNR, and FM threshold margin.',
      },
      {
        id: 'sat-lo-2',
        code: 'LO-SAT-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze why high-efficiency spacecraft Traveling-Wave Tube Amplifiers (TWTAs) and Solid-State Power Amplifiers (SSPAs) near saturation mandate constant-envelope angle modulation such as Wideband FM or Phase Modulation (PM).',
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
          'Select modulation index β, FM/PM mode, antenna gain, and receiver noise temperature to guarantee positive FM threshold margin under worst-case slant range and weather attenuation.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-sat-1', label: 'Telemetry Subcarrier', sublabel: 'Continuous sensor waveform' },
        { id: 'adv-sat-2', label: 'Constant-Env Mod', sublabel: 'Wideband FM / PM' },
        { id: 'adv-sat-3', label: 'TWTA / SSPA & Dish', sublabel: 'EIRP = Pt + Gt - Ltx' },
        { id: 'adv-sat-4', label: 'Space & Atmosphere', sublabel: 'FSPL + Rain + Doppler' },
        { id: 'adv-sat-5', label: 'Ground Dish + Cryo LNA', sublabel: 'G/Tsys Figure of Merit' },
        { id: 'adv-sat-6', label: 'Limiter & Discriminator', sublabel: 'PLL/FM Demod → Post-Det SNR' },
      ],
      blockRoles: [
        {
          block: 'Telemetry Multiplexer & Subcarrier',
          stage: 'Baseband Processing',
          role: 'Conditions spacecraft sensor measurements and voice/telemetry subcarriers within a controlled message bandwidth fm.',
          keyMetricOrSpec: 'Subcarrier bandwidth fm (kHz), modulation index β',
        },
        {
          block: 'Constant-Envelope Angle Modulator (FM / PM)',
          stage: 'IF / RF Upconversion',
          role: 'Encodes message variations onto constant-amplitude carrier frequency or phase deviations so AM-to-AM and AM-to-PM nonlinearities in saturated amplifiers do not cause distortion.',
          keyMetricOrSpec: 'PAPR ≈ 0 dB (constant envelope), Carson BW = 2(β+1)fm',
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
          role: 'Collects picowatt/femtowatt signals and sets overall receiver sensitivity via Friis noise cascade before down-conversion, Doppler tracking, and FM/PM discrimination.',
          keyMetricOrSpec: 'G/Tsys (dB/K), Tsys = 20–150 K',
        },
      ],
      domainDistinctions: [
        {
          title: 'Wideband FM vs. Narrowband Phase Modulation (PM) in Space Telemetry',
          detail:
            'Wideband FM trades RF bandwidth (Carson rule 2(β+1)fm) for strong post-detection SNR processing gain ((3/2)β² above the ~10 dB FM threshold). Phase Modulation (PM) keeps carrier phase directly proportional to m(t) with tighter spectral occupancy when deviation index β is small, making both constant-envelope angle modes directly applicable to saturated spacecraft TWTAs.',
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
        title: 'TWTA Saturation & Constant-Envelope Angle Modulation',
        explanation:
          'Spacecraft traveling-wave tube amplifiers reach peak DC-to-RF power efficiency near 1 dB compression/saturation, where amplitude variations suffer severe AM-to-AM distortion and intermodulation regrowth. Constant-envelope FM and PM waveforms eliminate amplitude variations while trading bandwidth via Carson’s rule.',
        chapterLinks: [
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-1', equationId: 'eq-pm-waveform', label: 'Ch 3 · Angle Modulation' },
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-2', equationId: 'eq-carson', label: 'Ch 3 · Carson Bandwidth Rule' },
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
        id: 'sat-prin-threshold',
        title: 'Carrier-to-Noise Density, FM Processing Gain & Threshold Margin',
        explanation:
          'Evaluating C/N0 and pre-detection SNR inside Carson occupied bandwidth B_T predicts whether the receiver stays above the ~10 dB FM threshold (achieving Chapter 4 Figure-of-Merit processing gain) or collapses into threshold click noise.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-2', equationId: 'eq-fom-fm', label: 'Ch 4 · FM Figure of Merit' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-4', equationId: 'eq-fm-thresh-bound', label: 'Ch 4 · FM Threshold Margin' },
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
        id: 'adv-sat-eq-cn0',
        name: 'Carrier-to-Noise Density (C/N0), Pre-Det SNR & FM Processing Gain',
        latex:
          '\\left(\\frac{C}{N_0}\\right)_{\\text{dB-Hz}} = P_r(\\text{dBW}) - 10\\log_{10}(k T_{\\text{sys}}), \\quad \\text{SNR}_{\\text{pre}} = \\frac{C}{N_0 B_T}, \\quad \\text{SNR}_{\\text{post}} = \\frac{3}{2}\\beta^2 (\\beta+1)\\cdot 2\\,\\text{SNR}_{\\text{pre}}',
        variables: [
          { symbol: 'k', meaning: 'Boltzmann constant (1.380649 × 10⁻²³; 10log10(k) = −228.60 dBW/(K·Hz))', unit: 'J/K' },
          { symbol: 'T_{\\text{sys}}', meaning: 'System noise temperature (antenna + LNA + sky)', unit: 'K' },
          { symbol: 'B_T', meaning: 'Carson occupied RF bandwidth 2(β + 1)fm', unit: 'Hz' },
        ],
        assumptions: [
          'Additive white Gaussian noise (AWGN) dominates receiver thermal floor.',
          'Post-detection FM gain formula applies above the ~10 dB FM noise threshold.',
        ],
        whenToUse:
          'Use whenever sizing FM deviation β, receiver bandwidth, and ground dish gain to sustain clean demodulation above FM threshold.',
        physicalInterpretation:
          'C/N0 measures total received signal power relative to 1 Hz of thermal noise density; expanding deviation index β widens IF bandwidth (lowering pre-detection SNR) while multiplying post-detection audio SNR above threshold.',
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
          'Use to specify receiver PLL sweep acquisition range and propagation latency across LEO vs. GEO passes.',
        physicalInterpretation:
          'Relative radial motion compresses or stretches carrier wavefronts proportionally to carrier frequency, making Ka-band Doppler ~12× larger than S-band at identical spacecraft velocity.',
      },
    ],
    systemComparison: {
      title: 'Satellite Telemetry Angle-Modulation & Band Matrix',
      subtitle: 'Comparing power efficiency, Carson bandwidth, and amplifier linearity tolerance',
      columns: ['Wideband Analog FM (β > 1)', 'Narrowband FM / PM (β ≤ 1)', 'Ka-Band vs. S-Band Carrier Trade'],
      rows: [
        {
          criterion: 'Signal Domain & Envelope',
          values: ['Continuous frequency deviation, flat constant envelope (PAPR ≈ 0 dB)', 'Direct phase or narrowband angle variation, constant envelope', 'S-band (2.25 GHz) vs Ka-band (26.5 GHz) propagation'],
        },
        {
          criterion: 'SNR & Threshold Behavior',
          values: ['High post-detection processing gain above ~10 dB CNR threshold', 'Moderate SNR gain; lower threshold onset and compact IF width', 'Ka-band incurs +21.4 dB higher isotropic FSPL than S-band'],
        },
        {
          criterion: 'Bandwidth Occupancy',
          values: ['Carson BW = 2(β + 1)fm; large expansion for β > 1', 'Carson BW ≈ 2fm (for narrowband angle modulation)', 'Ka-band offers wider RF spectrum & higher dish gain at equal size'],
        },
        {
          criterion: 'Primary Mission Suitability',
          values: ['Power-limited space telemetry and analog subcarriers needing high output SNR', 'Spectrum-constrained telemetry and residual-carrier phase tracking', 'S-band for all-weather TT&C; Ka-band for high-gain directional links'],
        },
      ],
    },
    interactiveExperiments: [
      {
        id: 'adv-sat-exp-1',
        title: 'S-Band vs. Ka-Band Link Budget, C/N0, Delay & Doppler',
        objective:
          'Quantify how slant range, carrier frequency, ground dish gain, system temperature, and FM deviation jointly control C/N0, pre/post-detection SNR, propagation delay, and Doppler shift.',
        controlsUsed: [
          'Frequency Band (S-Band 2.25 GHz vs. Ka-Band 26.5 GHz)',
          'Modulation Mode (Wideband FM vs. Phase Modulation PM)',
          'Slant Range (500–36,000 km), Dish Gain, Tsys, FM Beta (β), and Radial Velocity (km/s)',
        ],
        computedMetrics: [
          'FSPL (dB), EIRP (dBW), Rx Power (dBW), Noise Power (dBW), C/N0 (dB-Hz), Link Margin (dB)',
          'Pre-Det vs. Post-Det SNR (dB), Occupied Bandwidth (kHz), One-Way Delay (ms), Doppler Shift (kHz)',
        ],
        simplifiedAssumptions: [
          'Assumes representative clear-sky atmospheric loss (0.5 dB S-band, 2.5 dB Ka-band) and 10 dBi spacecraft antenna gain.',
          'Time/spectrum plots run on a frequency-scaled carrier (640 Hz) driven by the true physical link-budget SNR.',
        ],
        observationPrompts: [
          'Switch from S-band to Ka-band at fixed 24 dBi dish gain and observe ~21.4 dB FSPL jump; restore margin by increasing ground dish gain.',
          'Increase FM Index β from 1.0 to 4.5 above threshold to measure Post-Detection SNR gain alongside Carson bandwidth expansion.',
        ],
      },
      {
        id: 'adv-sat-exp-2',
        title: 'Constant-Envelope FM Threshold vs. PM & Orbital Doppler Sweep',
        objective:
          'Contrast Wideband FM processing gain and threshold collapse against Phase Modulation (PM) and measure LEO radial-velocity Doppler shifts.',
        controlsUsed: [
          'Modulation Mode (Wideband FM vs. PM), FM Index β (0.6–5.0)',
          'Radial Velocity (−8 to +8 km/s), Cryogenic System Temp Tsys (20–290 K)',
        ],
        computedMetrics: [
          'Pre-Det vs. Post-Det SNR (dB), FM Processing Gain (dB), Doppler Shift (kHz), I/Q Constant-Envelope Circle',
        ],
        simplifiedAssumptions: [
          'Post-detection FM threshold click behavior is modeled smoothly below ~10 dB pre-detection SNR.',
        ],
        observationPrompts: [
          'Inspect the constant-envelope circular trajectory in I/Q view for both FM and PM modes.',
          'Sweep Radial Velocity from +6 km/s to −6 km/s on Ka-band (26.5 GHz) to observe the >1 MHz peak-to-peak Doppler excursion.',
        ],
      },
    ],
    references: [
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
        scopeNote: 'Undergraduate/graduate standard derivations of satellite link budgets, G/T, FM threshold gain, and orbital Doppler geometry.',
      },
      {
        title: 'Modern Digital and Analog Communication Systems (5th Ed.)',
        source: 'B. P. Lathi & Zhi Ding (Oxford University Press)',
        category: 'textbook',
        scopeNote: 'Comprehensive treatment of angle modulation, Carson bandwidth, FM Figure of Merit, and threshold behavior.',
      },
      {
        title: 'MogedLab Interactive Link Engine Scaling Note',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Time-domain/FFT waveform views map physical link SNR onto a 640 Hz carrier while link-budget readouts compute exact Friis/kT formulas.',
      },
    ],
  },

  {
    applicationId: 'app-optical-fiber',
    overview: {
      whatItDoes:
        'Optical fiber links transmit wide-bandwidth analog and RF-over-fiber waveforms over metro, terrestrial, and subsea silica fibers by modulating the complex optical electric field (Analog Optical AM or constant-envelope Analog Optical FM) around 1550 nm (~193 THz).',
      whereUsed: [
        'Transoceanic subsea trunks (6,000–12,000 km) powered by periodic Erbium-Doped Fiber Amplifiers (EDFAs).',
        'Inter-city DWDM metro backbones and radio-over-fiber (RoF) remote antenna links.',
        'Short-reach intra-facility optical links (< 2 km, typically using 1310 nm low-dispersion transmission).',
      ],
      whyItMatters:
        'Across 10–80 GHz modulation bandwidths, chromatic dispersion spreads optical waveforms in time and injects quadratic spectral phase distortion within tens of kilometers. Coherent optical receivers recover the full I/Q electric field so inverse LTI chromatic dispersion equalization restores signal fidelity.',
      whatStudentsLearn:
        'Students connect Chapter 1 Fourier pulse broadening and LTI phase transfer functions, Chapter 2 quadrature I/Q coherent detection, Chapter 3 constant-envelope FM vs. AM trade-offs, and Chapter 4 amplified spontaneous emission (ASE) noise to optical fiber link engineering.',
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
          'Analyze how chromatic dispersion D (ps/(nm·km)) induces quadratic spectral phase distortion H_CD(ω) and temporal broadening across modulation bandwidth B_mod.',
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
          'Compare constant-envelope Analog Optical FM against Analog Optical AM under chromatic dispersion, EDFA ASE noise, and laser linewidth phase drift.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-opt-1', label: 'Baseband Waveform', sublabel: 'Continuous m(t) (10–80 GHz)' },
        { id: 'adv-opt-2', label: 'IQ Mach-Zehnder Mod', sublabel: 'Optical FM or Optical AM on 1550 nm' },
        { id: 'adv-opt-3', label: 'SMF Fiber + EDFAs', sublabel: 'α·L loss + CD + ASE noise' },
        { id: 'adv-opt-4', label: '90° Optical Hybrid', sublabel: 'Mixes Rx field with LO laser' },
        { id: 'adv-opt-5', label: 'CD Equalizer H_CD⁻¹', sublabel: 'Cancels quadratic phase' },
        { id: 'adv-opt-6', label: 'Coherent Demodulator', sublabel: 'Recovered Output SNR & EVM' },
      ],
      blockRoles: [
        {
          block: 'CW Laser & I/Q Mach–Zehnder Modulator',
          stage: 'Optical Transmitter',
          role: 'Imprints baseband amplitude (Analog AM) or constant-envelope angle/phase (Analog FM) onto the optical electric field around 1550 nm.',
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
          block: 'Chromatic Dispersion Equalizer (H_CD⁻¹)',
          stage: 'Receiver Equalization',
          role: 'Applies inverse quadratic dispersion filter H_CD⁻¹(ω), tracks laser phase drift, and measures recovered analog Output SNR and Envelope EVM.',
          keyMetricOrSpec: 'Compensates > 2,000 ps/nm accumulated CD',
        },
      ],
      domainDistinctions: [
        {
          title: 'Direct Intensity Detection vs. Coherent Optical I/Q Systems',
          detail:
            'Simple direct-detection photodiodes measure only optical power |E(t)|², discarding optical phase and suffering severe RF fading under chromatic dispersion. Coherent homodyne receivers recover the full complex electric field E(t) so inverse LTI phase equalization can cancel chromatic dispersion completely.',
        },
        {
          title: 'Analog Optical FM vs. Analog Optical AM Trade-Off',
          detail:
            'Analog Optical FM maintains a constant optical field amplitude |E(t)|, resisting laser amplitude clipping and self-phase modulation while delivering ~6 dB higher Output SNR above threshold than direct Analog Optical AM at equal OSNR.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'opt-prin-cd',
        title: 'Chromatic Dispersion as an All-Pass Quadratic Phase LTI Filter',
        explanation:
          'Because refractive index varies slightly with wavelength in silica glass, spectral components travel at different group velocities. To first order, fiber behaves as a lossless all-pass LTI system whose phase response is quadratic in baseband frequency offset ω; Chapter 1 frequency-domain phase response explains both temporal broadening and exact inverse equalization.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-lti', equationId: 'eq-frequency-response', label: 'Ch 1 · LTI Frequency Response' },
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-3', equationId: 'eq-ft-properties', label: 'Ch 1 · Fourier Time-Bandwidth' },
        ],
      },
      {
        id: 'opt-prin-coherent',
        title: 'Optical Quadrature Mixing & Angle vs. Amplitude Modulation',
        explanation:
          'Mixing the incoming optical field with a local oscillator laser mirrors Chapter 2 coherent I/Q detection: laser phase drift Δφ(t) rotates the I/Q field by exp(−jΔφ), while Chapter 3 constant-envelope optical FM preserves signal fidelity across noisy spans.',
        chapterLinks: [
          { chapterId: 'dc-ch2', topicId: 'ch2-topic-2', equationId: 'eq-dsb-coherent-rx', label: 'Ch 2 · Coherent Detection & Phase Error' },
          { chapterId: 'dc-ch3', topicId: 'ch3-topic-1', equationId: 'eq-fm-waveform', label: 'Ch 3 · Angle Modulation Envelope' },
        ],
      },
      {
        id: 'opt-prin-ase',
        title: 'EDFA Amplified Spontaneous Emission & OSNR Accumulation',
        explanation:
          'Unlike regenerative repeaters, optical EDFAs amplify both signal and accumulated ASE noise across spans, matching Chapter 4 additive Gaussian noise analysis referred to a standard 0.1 nm (12.5 GHz) optical measurement bandwidth.',
        chapterLinks: [
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-1', equationId: 'eq-awgn-power', label: 'Ch 4 · AWGN Thermal/Noise Floors' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-2', equationId: 'eq-pre-post-snr', label: 'Ch 4 · Pre/Post-Detection SNR' },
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
          'Use to predict OSNR in amplified 1550 nm metro and long-haul links; subtract 10·log10(N) for N identical spans.',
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
          { symbol: '\\Delta\\lambda', meaning: 'Optical signal spectral width (≈ (λ²/c)·B_mod)', unit: 'nm' },
          { symbol: '\\beta_2', meaning: 'Group-velocity dispersion (GVD) parameter', unit: 's²/m' },
        ],
        assumptions: [
          'Neglects third-order dispersion slope and Kerr self-phase modulation.',
        ],
        whenToUse:
          'Use to compute accumulated dispersion (D·L) and estimate how strongly a modulated envelope smears without LTI dispersion equalization.',
        physicalInterpretation:
          'Fiber dispersion stretches waveforms linearly with distance L and scales quadratically with modulation bandwidth B_mod.',
      },
      {
        id: 'adv-opt-eq-snr',
        name: 'OSNR-to-Electrical SNR & Kerr Nonlinear Phase Threshold',
        latex:
          '\\text{SNR}_{\\text{elec}} = \\text{OSNR}_{0.1\\text{nm}} \\cdot \\frac{B_{\\text{ref}}}{B_{\\text{mod}}}, \\qquad \\phi_{\\text{NL}} = \\gamma\\, P_{\\text{launch}}\\, L_{\\text{eff}}',
        variables: [
          { symbol: 'B_{\\text{mod}}', meaning: 'Optical modulation bandwidth (10–80 GHz)', unit: 'GHz' },
          { symbol: 'B_{\\text{ref}}', meaning: '0.1 nm optical noise reference bandwidth (12.5 GHz at 1550 nm)', unit: 'GHz' },
          { symbol: '\\gamma, L_{\\text{eff}}', meaning: 'Fiber Kerr nonlinearity (~1.3 W⁻¹km⁻¹) & effective length (~21 km in SSMF)', unit: 'W⁻¹km⁻¹, km' },
        ],
        assumptions: [
          'Linear OSNR benefit saturates once nonlinear phase shift φ_NL exceeds ~0.1–0.2 rad (above ~+3 dBm/ch in dense WDM).',
        ],
        whenToUse:
          'Use to convert optical OSNR (0.1 nm) into electrical SNR for Output SNR / EVM prediction and identify why launch power cannot be increased indefinitely.',
        physicalInterpretation:
          'Widening modulation bandwidth B_mod captures proportionally more ASE noise inside the signal passband, while excessive launch power induces intensity-dependent refractive-index phase distortion (Kerr SPM/XPM).',
      },
    ],
    systemComparison: {
      title: 'Optical Fiber Architecture Comparison: 1310 nm vs. 1550 nm Analog Links',
      subtitle: 'Matching wavelength window and modulation scheme to link reach and dispersion tolerance',
      columns: ['1310 nm O-Band (Low Dispersion)', '1550 nm Coherent Analog FM', '1550 nm Coherent Analog AM'],
      rows: [
        {
          criterion: 'Attenuation & Dispersion Window',
          values: ['~0.35 dB/km loss; near-zero CD (~0–1 ps/nm·km)', '~0.20 dB/km minimum loss; LTI equalizer cancels > 2,000 ps/nm CD', '~0.20 dB/km loss; dispersion notches envelope unless equalized'],
        },
        {
          criterion: 'Optical Envelope & Linearity',
          values: ['Short/medium span without inline EDFAs', 'Constant optical envelope resists Kerr SPM/laser clipping', 'Linear intensity variation vulnerable to amplitude distortion'],
        },
        {
          criterion: 'Output SNR Advantage',
          values: ['Limited by higher 0.35 dB/km attenuation on long spans', 'High Output SNR via FM processing gain above threshold', 'Baseline coherent detection SNR (linear with OSNR)'],
        },
        {
          criterion: 'Typical Application',
          values: ['Short-reach metro and low-dispersion links (< 20–40 km)', 'Long-haul amplified trunks and high-fidelity RoF links', 'Coherent analog baseband / DSB-SC optical demonstrations'],
        },
      ],
    },
    interactiveExperiments: [
      {
        id: 'adv-opt-exp-1',
        title: 'Launch Power, OSNR, Chromatic Dispersion & Coherent Envelope Recovery',
        objective:
          'Observe chromatic dispersion waveform broadening, test inverse LTI dispersion equalization, adjust optical launch power (including nonlinear risk threshold), and compare Analog Optical FM vs. AM.',
        controlsUsed: [
          'Wavelength Window (1550 nm C-Band vs. 1310 nm O-Band)',
          'Optical Format (Analog Optical FM vs. Analog Optical AM), Fiber Length (10–160 km), Launch Power (−6 to +8 dBm)',
          'Chromatic Dispersion Equalization Toggle, EDFA NF, and Laser Linewidth',
        ],
        computedMetrics: [
          'Received Optical Power (dBm), OSNR (0.1 nm), Accumulated CD (ps/nm), Pulse Broadening Factor, Demod Output SNR (dB), Envelope EVM (%)',
        ],
        simplifiedAssumptions: [
          'Single-polarization complex-baseband educational model; Kerr nonlinearity is flagged as an engineering warning above +3 dBm rather than simulated via split-step Fourier propagation.',
        ],
        observationPrompts: [
          'Disable Dispersion Equalization at 100 km, 1550 nm and inspect both the Gaussian pulse broadening plot and smeared I/Q trajectory.',
          'Switch between Analog Optical FM and Analog Optical AM at 120 km and raise Launch Power from 0 dBm to +5 dBm to compare linear OSNR gain against nonlinear warning limits.',
        ],
      },
      {
        id: 'adv-opt-exp-2',
        title: 'C-Band (1550 nm) vs. O-Band (1310 nm) Dispersion & Laser Linewidth Sweep',
        objective:
          'Compare fiber attenuation versus chromatic dispersion across 1550 nm and 1310 nm windows and isolate laser phase-noise rotation.',
        controlsUsed: [
          'Wavelength Window (1550 nm vs. 1310 nm), Modulation Bandwidth (10–80 GHz)',
          'Laser Linewidth (0–500 kHz), EDFA Noise Figure (3.5–8.5 dB)',
        ],
        computedMetrics: [
          'Span Loss (dB), Accumulated CD (ps/nm), Pulse Broadening Factor, Envelope EVM (%), Output SNR (dB)',
        ],
        simplifiedAssumptions: [
          'Assumes ideal carrier phase baseline perturbed by configurable Lorentzian laser linewidth phase noise.',
        ],
        observationPrompts: [
          'Switch from 1550 nm to 1310 nm with CD equalization off: notice dispersion collapse near zero while span loss climbs from 0.20 to 0.35 dB/km.',
          'Increase Modulation Bandwidth from 20 to 80 GHz at 1550 nm (CD off) to confirm dispersion broadening scales quadratically with signal bandwidth.',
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
        title: 'MogedLab Single-Polarization Coherent Optical Educational Model',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Models single-polarization I/Q dispersion, ASE OSNR, and laser phase noise for Analog Optical FM/AM; full split-step Kerr nonlinear propagation is flagged conceptually.',
      },
    ],
  },

  {
    applicationId: 'app-wireless-mimo',
    overview: {
      whatItDoes:
        'Millimeter-wave and phased-array MIMO wireless networks combine directional Uniform Linear Array (ULA) beamforming, multipath LTI channel equalization, and constant-envelope FM or AM propagation across sub-6 GHz (3.5 GHz) and millimeter-wave (28 GHz) bands.',
      whereUsed: [
        'Urban mid-band (3.5 GHz) macro cells serving mobile users with multi-element active antenna arrays.',
        '28–39 GHz mmWave point-to-point relays and hot-spot links exploiting 100–400 MHz wide channels.',
        'Directional RF relay testbeds compensating building blockage and urban multipath delay spread.',
      ],
      whyItMatters:
        'Millimeter-wave carriers deliver huge raw bandwidths but suffer ~18 dB higher free-space path loss than 3.5 GHz plus severe building blockage and rain fade. Phased-array beamforming synthesizes narrow electronically steered beams to recover link budget while LTI inverse filtering flattens frequency-selective urban multipath.',
      whatStudentsLearn:
        'Students integrate Chapter 1 I/Q complex array weights and LTI frequency-domain equalization, Chapter 3 constant-envelope FM vs. AM modulation, and Chapter 4 multipath coherence bandwidth and Friis path loss into practical directional wireless array engineering.',
    },
    objectives: [
      {
        id: 'mimo-lo-1',
        code: 'LO-MIMO-1',
        bloomVerb: 'Calculate',
        statement:
          'Compute free-space path loss across 3.5 GHz vs. 28 GHz, Uniform Linear Array (ULA) beamforming gain, approximate 3 dB beamwidth, and resulting Effective SNR at a target user distance.',
      },
      {
        id: 'mimo-lo-2',
        code: 'LO-MIMO-2',
        bloomVerb: 'Analyze',
        statement:
          'Analyze why wideband channels exceeding coherence bandwidth Bc suffer frequency-selective fading notches H(f) and how an inverse LTI channel equalizer restores flat passband response.',
      },
      {
        id: 'mimo-lo-3',
        code: 'LO-MIMO-3',
        bloomVerb: 'Evaluate',
        statement:
          'Evaluate how antenna count N sharpens beamwidth (~101.5°/N), making high-gain 64-element mmWave links sensitive to angular pointing misalignment.',
      },
      {
        id: 'mimo-lo-4',
        code: 'LO-MIMO-4',
        bloomVerb: 'Design',
        statement:
          'Select band (3.5 vs. 28 GHz), array size, channel bandwidth, and FM vs. AM mode to maximize Output SNR and Shannon channel capacity under LOS, NLOS blockage, and rain-fade conditions.',
      },
    ],
    architecture: {
      flowNodes: [
        { id: 'adv-mimo-1', label: 'Baseband Waveform', sublabel: 'Continuous m(t)' },
        { id: 'adv-mimo-2', label: 'FM / AM Modulator', sublabel: 'Angle or envelope carrier' },
        { id: 'adv-mimo-3', label: 'N-ULA Beamformer', sublabel: 'w_m = exp(−j·m·π·sin θ0)' },
        { id: 'adv-mimo-4', label: 'Multipath + Blockage', sublabel: 'FSPL + NLOS/Rain + τ_rms' },
        { id: 'adv-mimo-5', label: 'LTI Channel Eq H⁻¹(f)', sublabel: 'Flattens echo notches' },
        { id: 'adv-mimo-6', label: 'Demodulator & Metrics', sublabel: 'Output SNR & Capacity' },
      ],
      blockRoles: [
        {
          block: 'Continuous-Wave FM / AM Exciter',
          stage: 'Transmitter Modulation',
          role: 'Encodes baseband waveforms onto constant-envelope FM (resistant to amplitude fading dips) or linear AM across 100–400 MHz passbands.',
          keyMetricOrSpec: 'FM Carson BW vs. AM double-sideband occupancy',
        },
        {
          block: 'N-Element ULA Beamformer / Active Antenna Array',
          stage: 'Spatial RF Front End',
          role: 'Applies progressive complex weights across λ/2-spaced patch elements to concentrate radiated power toward user angle θ_user.',
          keyMetricOrSpec: 'Array gain up to 10·log10(N) dB; 3 dB BW ≈ 101.5°/N',
        },
        {
          block: '4-Tap Urban Multipath Channel h(t)',
          stage: 'Propagation Environment',
          role: 'Combines FSPL, LOS/NLOS/Rain excess loss, and delayed building echoes scaled by RMS delay spread τ_rms.',
          keyMetricOrSpec: 'Bc ≈ 1 / (5·τ_rms), path loss exponent scaling',
        },
        {
          block: 'LTI Frequency-Domain Channel Equalizer',
          stage: 'Receiver Filter Stage',
          role: 'Applies regularized inverse response H⁻¹(f) to cancel multipath amplitude ripples and phase spin across the passband.',
          keyMetricOrSpec: 'Reduces Distortion (%) and lifts Output SNR',
        },
      ],
      domainDistinctions: [
        {
          title: 'Sub-6 GHz (3.5 GHz) Coverage vs. 28 GHz mmWave Capacity',
          detail:
            'Raising carrier frequency from 3.5 GHz to 28 GHz increases Free-Space Path Loss by +18.06 dB at identical distance and suffers 15–30 dB shadow blockage behind walls, requiring 32–64 element ULA arrays to synthesize pencil beams that compensate propagation loss.',
        },
        {
          title: 'Beamforming Gain vs. Channel Bandwidth in Shannon Capacity',
          detail:
            'Increasing base-station ULA elements from N = 4 to N = 64 raises Effective SNR by +12.04 dB, which increases Shannon capacity C = B·log₂(1 + SNR_eff) logarithmically—whereas widening RF channel bandwidth B scales capacity linearly when SNR remains sufficient.',
        },
      ],
    },
    engineeringPrinciples: [
      {
        id: 'mimo-prin-multipath',
        title: 'Multipath Coherence Bandwidth & LTI Channel Equalization',
        explanation:
          'Urban reflections create delayed echoes with RMS delay spread τ_rms (20–400 ns), causing coherence bandwidth Bc ≈ 1/(5τ_rms) to shrink below wide channel bandwidths. Chapter 1 Fourier LTI transfer analysis explains frequency-selective fading notches |H(f)| and inverse equalization.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-lti', equationId: 'eq-frequency-response', label: 'Ch 1 · LTI Frequency Response' },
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
        id: 'mimo-prin-capacity',
        title: 'Analog FM/AM Fading Resilience & Shannon–Hartley Bound',
        explanation:
          'When pointing errors, building blockage, or path distance lower Effective SNR, constant-envelope FM preserves waveform integrity better than amplitude-sensitive AM, while Chapter 1 Shannon capacity benchmarks total link capability across B.',
        chapterLinks: [
          { chapterId: 'dc-ch1', topicId: 'ch1-topic-0', equationId: 'eq-shannon-hartley-preview', label: 'Ch 1 · Shannon–Hartley Bound' },
          { chapterId: 'dc-ch4', topicId: 'ch4-topic-2', equationId: 'eq-fom-fm', label: 'Ch 4 · FM vs. AM SNR Gain' },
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
        name: 'Coherence Bandwidth & Shannon–Hartley Channel Capacity',
        latex:
          'B_c \\approx \\frac{1}{5\\tau_{\\text{rms}}}, \\qquad \\eta_S = \\log_2(1 + \\text{SNR}_{\\text{eff}}), \\qquad C = B \\cdot \\log_2(1 + \\text{SNR}_{\\text{eff}})',
        variables: [
          { symbol: '\\tau_{\\text{rms}}', meaning: 'Multipath root-mean-square delay spread', unit: 's' },
          { symbol: 'B', meaning: 'Assigned RF channel bandwidth (100–400 MHz)', unit: 'Hz' },
          { symbol: '\\eta_S', meaning: 'Shannon spectral efficiency ceiling', unit: 'bps/Hz' },
          { symbol: 'C', meaning: 'Theoretical Shannon–Hartley channel capacity', unit: 'bps' },
        ],
        assumptions: [
          'Single spatial beam stream over an AWGN-bounded multipath channel.',
          '50% frequency correlation approximation for coherence bandwidth Bc.',
        ],
        whenToUse:
          'Use to verify whether channel bandwidth B exceeds Bc (requiring LTI equalization) and to evaluate theoretical capacity across 3.5 vs. 28 GHz links.',
        physicalInterpretation:
          'When B ≫ Bc, delayed echoes carve deep notches across the frequency response |H(f)|, distorting analog envelopes unless inverse LTI filtering restores flat magnitude and linear phase.',
      },
      {
        id: 'adv-mimo-eq-fspl',
        name: 'mmWave vs. Sub-6 GHz Free-Space Path Loss & Blockage Link Budget',
        latex:
          '\\text{FSPL}_{\\text{dB}} = 20\\log_{10}\\!\\left(\\frac{4\\pi d f_c}{c}\\right), \\qquad \\text{SNR}_{\\text{eff}} = \\text{SNR}_0 - \\Delta\\text{FSPL}(d, f_c) - L_{\\text{block}} + G_{\\text{array}}(\\theta)',
        variables: [
          { symbol: 'd', meaning: 'Base-station to user equipment range (25–600 m)', unit: 'm' },
          { symbol: 'f_c', meaning: 'Carrier frequency (3.5 GHz vs. 28 GHz)', unit: 'Hz' },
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
      title: 'Sub-6 GHz vs. 28 GHz mmWave Phased-Array Propagation Trade-Offs',
      subtitle: 'Comparing coverage reach, channel bandwidth, beamwidth, and blockage resilience',
      columns: ['Sub-6 GHz Array (3.5 GHz)', 'mmWave Array (28 GHz)', 'LTI Equalized vs. Unequalized Multipath'],
      rows: [
        {
          criterion: 'Channel Bandwidths',
          values: ['20 – 100 MHz macro channels', '100 – 400 MHz wideband channels', 'Wideband channels where B > Bc'],
        },
        {
          criterion: 'FSPL at 150 m & Diffraction',
          values: ['86.9 dB; strong diffraction/penetration through walls & foliage', '104.9 dB (+18.1 dB vs 3.5 GHz); severe shadow blockage (15–30 dB) & rain fade', 'Building echoes create 4-tap delay spread (20–400 ns)'],
        },
        {
          criterion: 'Typical Array & Beamwidth',
          values: ['8–64 element macro panel; wider sector beams', '32–64+ tiny patch elements; narrow pencil beams (< 2–4°)', 'Equalizer applies regularized H⁻¹(f) across passband'],
        },
        {
          criterion: 'Analog Waveform Behavior',
          values: ['Stable coverage; FM preserves SNR across shadow dips', 'High array gain lifts Effective SNR & Shannon capacity', 'Equalization sharply lowers envelope Distortion (%) & restores Output SNR'],
        },
      ],
    },
    interactiveExperiments: [
      {
        id: 'adv-mimo-exp-1',
        title: 'ULA Beam Steering, Range/Blockage Path Loss & LTI Multipath Equalization',
        objective:
          'Measure ULA array gain vs. steering error, observe FSPL + NLOS/rain penalties across 3.5 vs. 28 GHz, and verify inverse LTI channel equalization across urban delay spreads.',
        controlsUsed: [
          'Operating Band (3.5 vs. 28 GHz), Antenna Elements (4–64), Bandwidth (100–400 MHz)',
          'Steering Angle vs. User Angle, User Distance (25–600 m), Channel Condition (LOS / NLOS Blocked / Rain Fade)',
          'Modulation (Analog FM vs. AM), Delay Spread (20–400 ns), LTI Channel Equalizer Toggle',
        ],
        computedMetrics: [
          'FSPL + Excess Loss (dB), Array Gain (dB), Effective SNR (dB), Shannon Bound (bps/Hz), Channel Capacity (Mbps), Output SNR (dB), Distortion (%)',
        ],
        simplifiedAssumptions: [
          'Models a 4-tap urban multipath channel with λ/2 ULA isotropic elements and single-stream beamforming.',
        ],
        observationPrompts: [
          'At 28 GHz and N = 64, shift Steering Angle 5° away from User Angle and note how quickly Effective SNR and Output SNR drop compared with N = 8.',
          'Switch Channel Condition from LOS to NLOS Blocked at 28 GHz vs. 3.5 GHz and compare Channel Capacity and Output SNR.',
        ],
      },
      {
        id: 'adv-mimo-exp-2',
        title: 'Multipath Coherence Bandwidth vs. LTI Channel Equalization',
        objective:
          'Correlate RMS delay spread with frequency-selective multipath notches |H(f)| and compare Analog FM against AM with LTI equalization ON vs. OFF.',
        controlsUsed: [
          'Multipath Delay Spread τ_rms (20–400 ns), LTI Channel Equalizer Toggle',
          'Carrier Modulation (Analog FM vs. AM), Channel Bandwidth (100–400 MHz)',
        ],
        computedMetrics: [
          'Coherence Bandwidth Bc (MHz), Channel Frequency Response |H(f)| Ripple, Waveform Distortion (%), Output SNR (dB)',
        ],
        simplifiedAssumptions: [
          'Uses a regularized inverse filter H⁻¹(f) to avoid unbounded noise amplification inside deep spectral nulls.',
        ],
        observationPrompts: [
          'Raise τ_rms to 280 ns with LTI Channel Equalizer OFF and observe deep frequency notches alongside rising waveform Distortion (%).',
          'Enable LTI Channel Equalizer and observe Output SNR recovery and notice why deep spectral nulls still limit noise floor.',
        ],
      },
    ],
    references: [
      {
        title: 'Wireless Communications: Principles and Practice / Tse & Viswanath',
        source: 'T. S. Rappaport (Prentice Hall) / D. Tse & P. Viswanath (Cambridge)',
        category: 'textbook',
        scopeNote: 'Standard undergraduate/graduate coverage of multipath delay spread, coherence bandwidth, ULA beamforming, and Shannon capacity.',
      },
      {
        title: 'Antenna Theory: Analysis and Design (4th Ed.)',
        source: 'Constantine A. Balanis (Wiley)',
        category: 'textbook',
        scopeNote: 'Authoritative derivations of Uniform Linear Array factors, 3 dB beamwidth, and grating-lobe array geometry.',
      },
      {
        title: 'MogedLab Single-Stream ULA + 4-Tap Multipath Analog Model',
        source: 'MogedLab Educational Model',
        category: 'simplified-model',
        scopeNote: 'Uses isotropic λ/2 ULA elements, a 4-tap deterministic multipath impulse response, and regularized LTI equalization for visual clarity.',
      },
    ],
  },
];
