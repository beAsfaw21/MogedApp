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
      'Explore how spacecraft transmit telemetry to ground stations across extreme free-space path loss and cryogenic thermal noise.',
    engineType: 'satellite-link',
    simulationModelName: 'RF Link Budget + Constant-Envelope / Digital Passband Link Engine',
    beginnerOverview:
      'Spacecraft links traverse thousands of kilometers with limited onboard power. Because traveling-wave tube amplifiers (TWTAs) distort signals if amplitude fluctuates, satellite links favor constant-envelope modulation (FM, PM, BPSK, or QPSK) paired with large ground-station dish antennas and ultra-cold receivers.',
    recommendedConditions:
      'Try S-Band (2.25 GHz) at 1,200 km LEO range with FM (β = 3.2) first, then switch to Ka-Band (26.5 GHz) or QPSK/BPSK to observe how higher frequency increases path loss unless compensated by dish gain.',
    guidedSteps: [
      'Inspect the computed Free-Space Path Loss (FSPL) and Receiver Noise Floor (k·Tsys·B) in the link budget.',
      'Increase Slant Range toward 36,000 km (GEO) or raise Receiver Noise Temp to watch Pre-Detection SNR drop.',
      'Switch between FM, PM, BPSK, and QPSK—note that not every satellite uses analog FM; modern telemetry often selects BPSK/QPSK.',
      'Notice how wide FM deviation boosts Post-Detection SNR above threshold while expanding occupied bandwidth.',
    ],
    assumptions: [
      'Link budget computes exact Friis Free-Space Path Loss (FSPL = 20·log10(4πd/λ)) with representative clear-sky atmospheric loss (0.5 dB S-band, 2.5 dB Ka-band) and assumed 10 dBi spacecraft medium-gain antenna.',
      'Waveforms are frequency-scaled into an educational baseband/IF domain (fc = 640 Hz DSP carrier) so time-domain cycles and FFT spectra remain directly inspectable.',
      'Digital modes (BPSK/QPSK) report uncoded symbol/bit error probability over AWGN at the exact link-budget SNR.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4', 'dc-ch5'],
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
    },
  },

  'pulse-doppler-radar': {
    experimentId: 'pulse-doppler-radar',
    applicationId: 'app-radar-systems',
    applicationTitle: 'Phased-Array & Pulse-Doppler Radar',
    domain: 'Radar Engineering',
    experimentTitle: 'Radar Signal Processing Experiment',
    shortSubtitle:
      'Analyze linear-FM chirp waveforms, matched-filter pulse compression, target range echoes, and Doppler velocity shifts.',
    engineType: 'radar-pulse-doppler',
    simulationModelName: 'LFM Chirp + FFT Matched-Filter Pulse Compression & Doppler Engine',
    beginnerOverview:
      'A radar transmits a short high-energy pulse and listens for weak echoes bouncing off distant targets. Linear-FM (LFM) chirp modulation sweeps frequency across a wide pulse so a matched filter can compress the echo in time—delivering sharp range resolution (c / 2B) without needing impossibly high peak transmitter power.',
    recommendedConditions:
      'Start with Pulse Width τ = 10 μs, Chirp Bandwidth B = 20 MHz, Target Range = 18 km, and Velocity = +140 m/s.',
    guidedSteps: [
      'Compare the wide transmitted pulse duration against the razor-sharp spike at 18 km in the Matched-Filter Range Profile.',
      'Toggle Pulse Compression Off (unmodulated pulse) and watch range resolution blur dramatically.',
      'Drag Target Radial Velocity from +140 m/s to −220 m/s and watch the Doppler frequency shift flip sign.',
      'Lower Radar SNR below 0 dB to see how matched-filter processing gain (BT = B·τ) pulls echoes out of thermal noise.',
    ],
    assumptions: [
      'Single-target point-scatterer complex baseband model (range delay mapped across one PRI range window up to c / (2·PRF)).',
      'Two-way radar echo amplitude follows R⁻² relative normalization inside the receiver SNR setting so range peak alignment and compression gain stay clear at all ranges.',
      'Doppler shift f_d = 2·v·f_c / c is evaluated across coherent pulse train samples (16-pulse CPI) for spectral velocity estimation.',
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
    },
  },

  'optical-fiber': {
    experimentId: 'optical-fiber',
    applicationId: 'app-optical-fiber',
    applicationTitle: 'Coherent Optical Fiber Links',
    domain: 'Optical Communications',
    experimentTitle: 'Optical Communication Experiment',
    shortSubtitle:
      'Simulate 1550 nm complex-baseband I/Q optical modulation, fiber attenuation, chromatic dispersion, EDFA ASE noise, and DSP equalization.',
    engineType: 'optical-coherent',
    simulationModelName: 'Educational Single-Polarization Complex-Baseband Optical Fiber Model',
    beginnerOverview:
      'Long-haul fiber links encode bits onto both the amplitude and phase (I/Q) of a 1550 nm infrared laser (~193 THz). Over tens of kilometers, chromatic dispersion causes different spectral components to travel at slightly different speeds, smearing symbols together—until coherent DSP reverses the dispersion.',
    recommendedConditions:
      'Begin at 1550 nm, 80 km span, 64 GBaud QPSK with Chromatic Dispersion Compensation (CDC) enabled, then toggle CDC Off or switch to 16-QAM.',
    guidedSteps: [
      'Observe the clean QPSK constellation with CDC enabled at 80 km and inspect the calculated OSNR (dB).',
      'Disable Chromatic Dispersion Compensation (CDC) and watch dispersion spin and smear the constellation cloud.',
      'Switch wavelength from 1550 nm (0.20 dB/km, D ≈ 17 ps/nm·km) to 1310 nm (0.35 dB/km, near-zero dispersion) to compare attenuation vs. dispersion.',
      'Increase fiber length toward 140 km or switch to 16-QAM to see OSNR and laser phase noise erode BER.',
    ],
    assumptions: [
      'Educational approximation: models a single-polarization complex-baseband optical envelope around λ = 1550 nm or 1310 nm rather than full dual-polarization split-step nonlinear Schrödinger propagation.',
      'Chromatic dispersion applies exact quadratic frequency-domain phase transfer H_CD(ω) = exp(+j·0.5·β₂·L·ω²), inverted when DSP CDC equalization is enabled.',
      'OSNR is derived from span loss (α·L), 0 dBm launch power per channel, and EDFA spontaneous emission noise figure in a 0.1 nm (12.5 GHz) reference bandwidth.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch4', 'dc-ch5'],
    defaultParams: {
      wavelengthNm: 1550,
      fiberLengthKm: 80,
      attenuationDbPerKm: 0.2,
      symbolRateGbaud: 64,
      dispersionPsPerNmKm: 17,
      modulation: 'qpsk',
      edfaNoiseFigureDb: 5.0,
      cdCompensationEnabled: true,
      laserLinewidthKhz: 100,
    },
  },

  'massive-mimo': {
    experimentId: 'massive-mimo',
    applicationId: 'app-wireless-mimo',
    applicationTitle: '5G/6G Millimeter-Wave & Massive MIMO',
    domain: 'Mobile & Wireless Networks',
    experimentTitle: 'Cellular and Wireless Communication Experiment',
    shortSubtitle:
      'Experiment with ULA antenna beamforming, OFDM subcarriers, wideband multipath delay spread, and adaptive QAM constellations.',
    engineType: 'wireless-ofdm-mimo',
    simulationModelName: 'ULA Phased-Array Beamformer + Tapped-Delay Multipath OFDM-QAM Engine',
    beginnerOverview:
      '5G/6G base stations pack dozens of tiny antennas together to focus RF energy into a narrow beam aimed straight at your phone (Massive MIMO beamforming), while splitting wideband data into hundreds of orthogonal OFDM subcarriers so urban building reflections do not scramble symbols.',
    recommendedConditions:
      'Start at 28 GHz mmWave, 16 antennas aligned with User Angle +25°, 16-QAM modulation, and 120 ns multipath delay spread.',
    guidedSteps: [
      'Increase Antenna Elements from 4 to 64 and watch the polar/angular beam pattern sharpen and Array Gain rise.',
      'Misalign Beam Steering Angle away from User Angle to observe received SNR and I/Q constellation collapse.',
      'Increase Multipath Delay Spread from 40 ns to 350 ns and inspect the deep frequency-selective notches in |H(f)| across OFDM subcarriers.',
      'Toggle One-Tap OFDM Frequency Equalization Off vs. On to see why OFDM makes multipath channels easy to equalize.',
    ],
    assumptions: [
      'Uniform Linear Array (ULA) with half-wavelength (λ/2) element spacing and isotropic element pattern over [-90°, +90°].',
      '64-subcarrier FFT-based OFDM block with frequency-selective tapped-delay multipath channel + AWGN scaled by beamforming gain.',
      'One-tap zero-forcing subcarrier equalization assumes accurate channel estimation per subcarrier.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch4', 'dc-ch5', 'dc-ch7'],
    defaultParams: {
      carrierBandGhz: 28,
      bandwidthMhz: 200,
      antennaCount: 16,
      steeringAngleDeg: 25,
      userAngleDeg: 25,
      modulation: '16qam',
      delaySpreadNs: 120,
      channelSnrDb: 16,
      ofdmEqualizationEnabled: true,
    },
  },

  'radio-broadcasting': {
    experimentId: 'radio-broadcasting',
    applicationId: 'app-am-fm-broadcast',
    applicationTitle: 'AM / FM Broadcast & Aviation Radio',
    domain: 'Radio Broadcasting',
    experimentTitle: 'AM/FM Broadcasting Experiment',
    shortSubtitle:
      'Compare AM envelope broadcasting and Wideband FM radio directly under matched noise, bandwidth, and audio tone conditions.',
    engineType: 'broadcast-cw',
    simulationModelName: 'Calibrated Continuous-Wave AM Envelope vs. WBFM Quadrature Simulator',
    beginnerOverview:
      'AM broadcast stations fit inside tight 10 kHz channels using simple envelope receivers, making them vulnerable to atmospheric static and over-modulation. FM radio stations occupy 200 kHz channels (±75 kHz deviation) to achieve dramatic noise suppression above the FM threshold.',
    recommendedConditions:
      'Start in AM mode (μ = 0.85, 18 dB SNR), then click Switch to FM Broadcast at the exact same channel SNR to hear and measure the post-detection SNR jump.',
    guidedSteps: [
      'Inspect the Carrier Power vs. Sideband Power ratio in AM mode—notice how much power the unmodulated carrier consumes.',
      'Push AM Modulation Index μ past 1.0 to observe envelope phase-reversal distortion.',
      'Switch Mode from AM to FM and compare Occupied Bandwidth (200 kHz scale) against Post-Detection SNR.',
      'Lower Channel SNR below 8 dB in FM mode to observe the classic FM threshold effect.',
    ],
    assumptions: [
      'Broadcast carrier frequencies (540–1700 kHz AM, 88.1–107.9 MHz FM) label the real-world regulatory band while DSP synthesis runs on a scaled 640 Hz RF carrier at 8192 Hz sample rate.',
      'FM peak deviation (15–75 kHz) maps linearly to Carson modulation index β = Δf / 15 kHz for visualizable sidebands.',
    ],
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      mode: 'am',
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
    domain: 'Digital Communication Systems',
    experimentTitle: 'Software-Defined Radio Experiment',
    shortSubtitle:
      'Explore ADC quantization noise, Hilbert I/Q analytic conversion, windowed-sinc digital filtering, and I/Q imbalance in an SDR receiver.',
    engineType: 'sdr-dsp',
    simulationModelName: 'Complex I/Q DDC + Quantized ADC + FIR Filter + Hilbert SDR Engine',
    beginnerOverview:
      'Instead of building fixed analog inductors and crystal filters for each radio standard, a Software-Defined Radio digitizes a wide swath of RF spectrum with an Analog-to-Digital Converter (ADC) and performs tuning, I/Q splitting, filtering, and demodulation purely in software math.',
    recommendedConditions:
      'Start with 12-bit ADC, SSB-USB mode, 8192 sps DSP sample rate, and 0% I/Q imbalance, then inject I/Q imbalance or drop ADC bits.',
    guidedSteps: [
      'Lower ADC Resolution from 12 bits down to 4 bits to see the quantization noise floor rise in the FFT spectrum.',
      'Inject 15% I/Q Gain Imbalance or 15° Phase Imbalance—watch a mirror image spur appear on the opposite side of the carrier and compute Image Rejection Ratio (IRR).',
      'Tighten the Digital Low-Pass Filter cutoff to inspect the FIR frequency response |H(f)| and recovered baseband fidelity.',
      'Switch modulation between SSB-USB, AM, FM, and QPSK inside the same unified SDR receiver pipeline.',
    ],
    assumptions: [
      'Tuning frequency (70 MHz – 6 GHz) represents the RF front-end local oscillator; DSP stages operate on complex baseband I/Q samples after digital down-conversion.',
      'FIR low-pass filter uses a 33-tap Hann-windowed sinc kernel applied directly to the I and Q baseband streams.',
    ],
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    defaultParams: {
      tuningFreqMhz: 915,
      sampleRateKsps: 8192,
      adcBits: 12,
      modulation: 'ssb-usb',
      lpfCutoffRatio: 0.22,
      iqGainImbalancePct: 0,
      iqPhaseImbalanceDeg: 0,
      snrDb: 24,
      hilbertEnabled: true,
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
