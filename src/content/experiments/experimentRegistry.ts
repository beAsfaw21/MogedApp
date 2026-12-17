import type {
  ApplicationExperimentDefinition,
  ApplicationExperimentId,
} from '../../types/experiments';

export const APPLICATION_EXPERIMENT_REGISTRY: {
  [K in ApplicationExperimentId]: ApplicationExperimentDefinition<K>;
} = {
  'satellite-telemetry': {
    experimentId: 'satellite-telemetry',
    applicationId: 'app-satellite-comms',
    applicationTitle: 'Satellite & Deep-Space Telemetry',
    domain: 'Satellite Communications',
    experimentTitle: 'Satellite Communication Experiment',
    shortSubtitle:
      'Explore how spacecraft transmit analog telemetry to ground stations across extreme free-space path loss and cryogenic thermal noise.',
    engineType: 'satellite-link',
    simulationModelName: 'RF Link Budget + Constant-Envelope Angle Modulation (FM / PM) Engine',
    beginnerOverview:
      'Spacecraft links traverse thousands of kilometers with limited onboard power. Because traveling-wave tube amplifiers (TWTAs) distort signals if amplitude fluctuates, satellite links favor constant-envelope angle modulation (Wideband FM and PM) paired with large ground-station dish antennas and cryogenic receivers.',
    recommendedConditions:
      'Try S-Band (2.25 GHz) at 2,400 km LEO range with Wideband FM (β = 3.2) first, then switch to Ka-Band (26.5 GHz) or PM to observe how higher carrier frequency increases free-space path loss unless compensated by dish gain.',
    guidedSteps: [
      'Inspect the computed Free-Space Path Loss (FSPL) and Receiver Noise Floor (k·Tsys·B) in the link budget.',
      'Increase Slant Range toward 36,000 km (GEO) or raise Receiver Noise Temp to watch Pre-Detection SNR drop toward the FM threshold.',
      'Switch between Wideband FM and Phase Modulation (PM) to compare constant-envelope phase trajectories and occupied bandwidth.',
      'Vary Modulation Index (β) to observe how wider Carson bandwidth boosts Post-Detection SNR above the ~10 dB threshold.',
    ],
    assumptions: [
      'Link budget computes exact Friis Free-Space Path Loss (FSPL = 20·log10(4πd/λ)) with representative clear-sky atmospheric loss (0.5 dB S-band, 2.5 dB Ka-band) and assumed 10 dBi spacecraft medium-gain antenna.',
      'Waveforms are frequency-scaled into an educational IF/baseband domain (fc = 640 Hz DSP carrier) so time-domain cycles and FFT spectra remain directly inspectable.',
      'FM threshold margin is referenced to 10 dB pre-detection SNR inside the receiver passband.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      band: 's-band',
      carrierFreqGHz: 2.25,
      modulation: 'fm',
      txPowerDbw: 8,
      slantRangeKm: 2400,
      rxAntennaGainDbi: 24,
      noiseTempK: 55,
      channelBandwidthKhz: 180,
      fmBeta: 3.2,
      messageFreqHz: 40,
      radialVelocityKms: 3.2,
    },
  },

  'pulse-doppler-radar': {
    experimentId: 'pulse-doppler-radar',
    applicationId: 'app-radar-systems',
    applicationTitle: 'Phased-Array & Pulse-Doppler Radar',
    domain: 'Radar Engineering',
    experimentTitle: 'Radar Signal Processing Experiment',
    shortSubtitle:
      'Analyze ULA phased-array steering, linear-FM chirp pulse compression, stationary clutter rejection, and range/Doppler ambiguities.',
    engineType: 'radar-pulse-doppler',
    simulationModelName: 'ULA Phased-Array + LFM Chirp Matched Filter & Pulse-Doppler Clutter Engine',
    beginnerOverview:
      'A radar steers beams electronically using phased arrays, transmits frequency-swept LFM pulses so matched filtering yields sharp range resolution (c / 2B), and uses coherent Doppler FFTs across multiple pulses to separate moving targets from stationary ground clutter.',
    recommendedConditions:
      'Start with 16-element ULA (d/λ = 0.50), Pulse Width τ = 10 μs, Chirp Bandwidth B = 20 MHz, Range = 18 km, and Velocity = +140 m/s.',
    guidedSteps: [
      'Experiment 1 (Phased Array): Vary Steering Angle and increase Element Spacing d/λ past 0.55 to see spatial grating lobes form.',
      'Experiment 2 (Pulse Compression): Toggle LFM Pulse Compression Off vs. On and watch range resolution and low-SNR detection transform.',
      'Experiment 3 (Pulse-Doppler & Ambiguity): Toggle Stationary Clutter, raise PRF to fold Target Range past R_unamb, or push velocity past ±v_unamb to observe Doppler foldover.',
    ],
    assumptions: [
      'Phased-array pattern models a far-field uniform linear array with progressive phase shift Δφ = −2π(d/λ)sin(θ0).',
      'Two-way radar echo amplitude follows R⁻² relative normalization inside the receiver SNR setting so range peak alignment and compression gain stay clear.',
      'Doppler shift fd = 2·v·fc / c is evaluated across a 16-pulse coherent processing interval (CPI) with optional zero-Doppler stationary clutter.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      pulseWidthUs: 10,
      chirpBandwidthMhz: 20,
      pulseCompressionEnabled: true,
      prfKhz: 3,
      carrierFreqGhz: 5.6,
      targetRangeKm: 18,
      targetVelocityMps: 140,
      snrDb: 8,
      arrayElementCount: 16,
      elementSpacingLambda: 0.5,
      steeringAngleDeg: 15,
      clutterEnabled: true,
    },
  },

  'optical-fiber': {
    experimentId: 'optical-fiber',
    applicationId: 'app-optical-fiber',
    applicationTitle: 'Optical Fiber Links & Dispersion',
    domain: 'Optical Communications',
    experimentTitle: 'Optical Communication Experiment',
    shortSubtitle:
      'Simulate 1550 nm analog optical AM/FM modulation, launch power budgets, chromatic dispersion, EDFA ASE noise, and dispersion equalization.',
    engineType: 'optical-coherent',
    simulationModelName: 'Educational Single-Polarization Complex-Baseband Optical Fiber Model',
    beginnerOverview:
      'Optical fiber links modulate continuous waveforms onto the amplitude or phase/frequency of a 1550 nm infrared laser (~193 THz). Over tens of kilometers, chromatic dispersion causes different spectral components to travel at slightly different group velocities, broadening pulses until optical or filter equalization restores the signal.',
    recommendedConditions:
      'Begin at 1550 nm, 0 dBm launch power, 80 km span, 40 GHz Analog FM with the Chromatic Dispersion Equalizer enabled, then toggle equalization Off or switch to Analog AM.',
    guidedSteps: [
      'Inspect Received Optical Power (dBm), Span Loss (α·L), and OSNR (dB) with chromatic dispersion equalization enabled at 80 km.',
      'Disable the Chromatic Dispersion Equalizer and watch quadratic phase distortion broaden pulses and drop Demodulated Output SNR.',
      'Switch wavelength from 1550 nm (0.20 dB/km, D ≈ 17 ps/nm·km) to 1310 nm (0.35 dB/km, near-zero dispersion) to compare attenuation vs. dispersion.',
      'Adjust Launch Power (dBm) and observe both linear OSNR gain and the Kerr nonlinear phase distortion threshold above +3 dBm.',
    ],
    assumptions: [
      'Educational approximation: models a single-polarization complex-baseband continuous-wave optical envelope around λ = 1550 nm or 1310 nm rather than full dual-polarization split-step nonlinear Schrödinger propagation.',
      'Chromatic dispersion applies exact quadratic frequency-domain phase transfer H_CD(ω) = exp(+j·0.5·β₂·L·ω²), inverted when dispersion equalization is enabled.',
      'OSNR is derived from span loss (α·L), configurable optical launch power (default 0 dBm), and EDFA noise figure in a 0.1 nm (12.5 GHz) reference bandwidth.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      wavelengthNm: 1550,
      fiberLengthKm: 80,
      attenuationDbPerKm: 0.2,
      modulationBwGhz: 40,
      dispersionPsPerNmKm: 17,
      modulation: 'analog-fm',
      edfaNoiseFigureDb: 5.0,
      cdCompensationEnabled: true,
      laserLinewidthKhz: 100,
      launchPowerDbm: 0,
    },
  },

  'massive-mimo': {
    experimentId: 'massive-mimo',
    applicationId: 'app-wireless-mimo',
    applicationTitle: 'Millimeter-Wave & Phased-Array MIMO',
    domain: 'Wireless & RF Array Communications',
    experimentTitle: 'Wireless Phased-Array & Multipath Experiment',
    shortSubtitle:
      'Experiment with ULA antenna beamforming, FSPL + blockage propagation, multipath frequency selectivity, and LTI channel equalization.',
    engineType: 'wireless-mimo-analog',
    simulationModelName: 'ULA Phased-Array Beamformer + FSPL/Blockage + Multipath LTI Equalizer Engine',
    beginnerOverview:
      'High-frequency wireless base stations pack dozens of antenna elements into a uniform linear array to focus RF energy into a narrow directional beam (phased-array beamforming), overcoming millimeter-wave free-space path loss and urban multipath reflections.',
    recommendedConditions:
      'Start at 28 GHz mmWave, 16 antennas aligned with User Angle +25° at 120 m LOS, Analog FM modulation, and 120 ns multipath delay spread.',
    guidedSteps: [
      'Increase Antenna Elements from 4 to 64 and watch Array Beam Gain rise (+6 to +18 dB) while mainlobe beamwidth narrows.',
      'Misalign Beam Steering Angle away from User Angle to observe received SNR and Shannon channel capacity drop.',
      'Compare 3.5 GHz vs. 28 GHz under User Distance and NLOS Blocked / Rain Fade channel conditions.',
      'Increase Multipath Delay Spread past Coherence Bandwidth and toggle Multipath Channel Equalization Off vs. On to flatten |H(f)| distortion.',
    ],
    assumptions: [
      'Uniform Linear Array (ULA) with half-wavelength (λ/2) element spacing and coherent directional beamforming.',
      'Path-loss calculations use Friis FSPL relative to a 100 m 28 GHz baseline plus representative NLOS blockage (22 dB at 28 GHz, 8 dB at 3.5 GHz) and rain fade (10 dB at 28 GHz).',
      'Multipath channel models a 4-tap exponential power delay profile with frequency-domain LTI equalization H⁻¹(f) and continuous-wave FM/AM demodulation.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      carrierBandGhz: 28,
      bandwidthMhz: 200,
      antennaCount: 16,
      steeringAngleDeg: 25,
      userAngleDeg: 25,
      modulation: 'fm',
      delaySpreadNs: 120,
      channelSnrDb: 16,
      channelEqualizerEnabled: true,
      userDistanceM: 120,
      channelCondition: 'los',
    },
  },

  'radio-broadcasting': {
    experimentId: 'radio-broadcasting',
    applicationId: 'app-am-fm-broadcast',
    applicationTitle: 'AM / FM Broadcast & Aviation Radio',
    domain: 'Radio Broadcasting',
    experimentTitle: 'AM/FM Broadcasting Experiment',
    shortSubtitle:
      'Compare MW AM Broadcast, VHF Aviation AM Voice, and VHF FM Broadcast under matched noise, bandwidth, and over-modulation conditions.',
    engineType: 'broadcast-cw',
    simulationModelName: 'Calibrated Continuous-Wave AM (MW/Aviation) vs. WBFM Quadrature Simulator',
    beginnerOverview:
      'MW AM broadcast (10 kHz), VHF FM broadcast (200 kHz), and Aviation VHF AM (118–137 MHz, 8.33/25 kHz) serve distinct real-world requirements—trading power efficiency, spectral footprint, noise immunity, and simultaneous multi-user audibility.',
    recommendedConditions:
      'Start in MW AM Broadcast (μ = 0.85, 18 dB SNR), toggle Aviation VHF AM to compare service parameters, then click Switch to FM Broadcast at equal SNR.',
    guidedSteps: [
      'Compare MW AM Broadcast (540–1700 kHz, 10 kHz) against Aviation VHF AM (118–137 MHz, 8.33/25 kHz).',
      'Push AM Modulation Index μ past 1.0 to observe envelope phase-reversal distortion.',
      'Switch Mode from AM to FM and compare Occupied Bandwidth (180–200 kHz) against Post-Detection SNR.',
      'Lower Channel SNR below 8 dB in FM mode to observe the classic FM threshold effect.',
    ],
    assumptions: [
      'Service labels (MW AM 540–1700 kHz, Aviation VHF 118–137 MHz, FM Broadcast 88.1–107.9 MHz) reflect regulatory bands while DSP synthesis runs on a scaled 640/704 Hz RF carrier.',
      'FM peak deviation (15–75 kHz) maps linearly to Carson modulation index β = Δf / 15 kHz for visualizable sidebands.',
    ],
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      mode: 'am',
      amService: 'mw-broadcast',
      amStationKhz: 1010,
      fmStationMhz: 98.5,
      amModulationIndex: 0.85,
      fmDeviationKhz: 75,
      messageFreqHz: 40,
      channelBandwidthKhz: 10,
      snrDb: 18,
      multipathEnabled: false,
    },
  },

  sdr: {
    experimentId: 'sdr',
    applicationId: 'app-sdr-transceiver',
    applicationTitle: 'Software-Defined Radio (SDR) Platforms',
    domain: 'Analog & Quadrature RF Systems',
    experimentTitle: 'Software-Defined Radio Experiment',
    shortSubtitle:
      'Explore quadrature I/Q down-conversion, Hilbert analytic image cancellation, windowed-sinc LTI filtering, and I/Q imbalance in an SDR pipeline.',
    engineType: 'sdr-dsp',
    simulationModelName: 'Complex Quadrature DDC + Hilbert Analytic + Windowed-Sinc LTI Filter Engine',
    beginnerOverview:
      'Instead of building fixed inductors and crystal filters for each analog standard, a Software-Defined Radio mixes incoming RF signals onto orthogonal In-Phase (I) and Quadrature (Q) channels so tuning, Hilbert single-sideband image cancellation, filtering, and AM/DSB-SC/SSB/FM demodulation run in a single flexible baseband architecture.',
    recommendedConditions:
      'Start in SSB-USB mode with Hilbert Analytic Conversion enabled and 0% gain / 0° phase imbalance, then inject I/Q imbalance or tighten the LPF cutoff ratio.',
    guidedSteps: [
      'Select SSB-USB, AM, DSB-SC, or FM to observe how one quadrature I/Q architecture demodulates every continuous-wave scheme from Chapters 2–3.',
      'Inject 15% I/Q Gain Imbalance or 15° Phase Imbalance—watch a mirror image spur appear at −f_m on the two-sided spectrum and read IRR (dB).',
      'Toggle Hilbert Analytic Conversion Off vs. On to compare analytic image rejection against real double-frequency mixing.',
      'Tighten the LTI Low-Pass Filter cutoff ratio to inspect the frequency response |H(f)| and recovered output SNR.',
    ],
    assumptions: [
      'Models continuous-equivalent quadrature I/Q mixing, Hilbert analytic conversion, and 33-tap Hann-sinc LTI low-pass filtering on a normalized IF grid.',
      'Waveforms are mixed around an internal intermediate frequency fc_offset = 0.16·fspan so two-sided mirror spurs and filter skirts remain clearly visible.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      tuningFreqMhz: 915,
      sampleRateKsps: 8192,
      modulation: 'ssb-usb',
      lpfCutoffRatio: 0.22,
      iqGainImbalancePct: 0,
      iqPhaseImbalanceDeg: 0,
      snrDb: 24,
      hilbertEnabled: true,
      toneFreqHz: 240,
    },
  },
};

export const ALL_EXPERIMENT_DEFINITIONS: ApplicationExperimentDefinition[] = Object.values(
  APPLICATION_EXPERIMENT_REGISTRY
);

export function isValidExperimentId(id: string | null | undefined): id is ApplicationExperimentId {
  return Boolean(id && id in APPLICATION_EXPERIMENT_REGISTRY);
}

export function getExperimentById<TId extends ApplicationExperimentId>(
  id: TId
): ApplicationExperimentDefinition<TId> {
  return APPLICATION_EXPERIMENT_REGISTRY[id] as ApplicationExperimentDefinition<TId>;
}

export function getExperimentByApplicationId(
  applicationId: string
): ApplicationExperimentDefinition | undefined {
  return ALL_EXPERIMENT_DEFINITIONS.find((exp) => exp.applicationId === applicationId);
}
