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
      'See how spacecraft send sensor data to ground dishes across huge distances and thermal noise.',
    engineType: 'satellite-link',
    simulationModelName: 'Space Link Budget + Constant-Amplitude / Digital Passband Engine',
    beginnerOverview:
      'Spacecraft links travel thousands of kilometers using limited battery and solar power. Because satellite power amplifiers (Traveling-Wave Tube Amplifiers, TWTAs) distort signals whose height varies, space links use constant-amplitude modulation (FM, PM, BPSK, or QPSK) with large ground dish antennas and very cold receivers.',
    recommendedConditions:
      'Start with S-Band (2.25 GHz) at 1,200 km low-orbit distance using FM (β = 3.2). Then switch to Ka-Band (26.5 GHz) or QPSK/BPSK to see how higher frequencies lose more signal over distance.',
    guidedSteps: [
      'Check the Free-Space Path Loss (FSPL) and Receiver Noise Floor inside the link budget panel.',
      'Slide Slant Range toward 36,000 km (high geostationary orbit) or raise Receiver Noise Temp to watch channel Signal-to-Noise Ratio (SNR) drop.',
      'Switch between FM, PM, BPSK, and QPSK—satellites choose analog FM or digital PSK depending on the mission.',
      'Notice how wider FM deviation improves output SNR above threshold while using more bandwidth.',
    ],
    assumptions: [
      'Calculates Friis Free-Space Path Loss (FSPL = 20·log10(4πd/λ)) with clear-sky atmospheric loss (0.5 dB S-band, 2.5 dB Ka-band) and a 10 dBi spacecraft antenna.',
      'Waveforms are scaled down to a 640 Hz test carrier so you can clearly view time waves and FFT spectra.',
      'Digital modes (BPSK/QPSK) report uncoded Bit Error Rate (BER) over Additive White Gaussian Noise (AWGN).',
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
      'Test frequency-sweeping chirp pulses, matched-filter pulse compression, target distance echoes, and Doppler speed shifts.',
    engineType: 'radar-pulse-doppler',
    simulationModelName: 'Linear-FM Chirp + Matched-Filter Range & Doppler Engine',
    beginnerOverview:
      'Radar sends out short radio pulses and listens for faint echoes bouncing off planes or weather. A Linear-FM (LFM) chirp sweeps frequency during a longer pulse so the receiver matched filter can squeeze the echo into a sharp distance spike—giving crisp distance detail (c / 2B) without huge peak transmit power.',
    recommendedConditions:
      'Begin with Pulse Width τ = 10 μs, Chirp Bandwidth B = 20 MHz, Target Range = 18 km, and Speed = +140 m/s.',
    guidedSteps: [
      'Compare the wide outgoing pulse with the sharp echo spike at 18 km in the Matched-Filter Range Profile.',
      'Turn Pulse Compression Off and watch how much wider and blurrier the distance peak becomes.',
      'Slide Target Speed from +140 m/s to −220 m/s and see the Doppler frequency peak move across zero.',
      'Drop Radar SNR below 0 dB to see how matched-filter processing gain (B·τ) pulls echoes out of heavy noise.',
    ],
    assumptions: [
      'Uses a single moving point target within one pulse repetition interval range window up to c / (2·PRF).',
      'Normalized two-way echo strength keeps range peak alignment and compression gain clear at every distance.',
      'Doppler shift f_d = 2·v·f_c / c is measured across a 16-pulse train to estimate target speed.',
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
      'Test 1550 nm infrared laser I/Q modulation, fiber loss, glass dispersion blur, optical amplifier noise, and digital correction.',
    engineType: 'optical-coherent',
    simulationModelName: 'Single-Polarization Complex-Baseband Optical Fiber Engine',
    beginnerOverview:
      'Long undersea fiber cables pack data onto both the brightness and phase (I/Q) of a 1550 nm infrared laser (~193 THz). Over long distances, chromatic dispersion makes different light colors travel at slightly different speeds and blur symbols together—until receiver digital signal processing (DSP) un-blurs them.',
    recommendedConditions:
      'Start at 1550 nm wavelength, 80 km fiber length, 64 GBaud QPSK with Chromatic Dispersion Compensation (CDC) On. Then turn CDC Off or switch to 16-QAM.',
    guidedSteps: [
      'Look at the neat QPSK constellation with CDC On at 80 km and note the Optical Signal-to-Noise Ratio (OSNR).',
      'Turn Chromatic Dispersion Compensation (CDC) Off to watch dispersion spin and smear the signal dots.',
      'Switch wavelength from 1550 nm (low loss 0.20 dB/km, higher dispersion) to 1310 nm (higher loss 0.35 dB/km, near-zero dispersion).',
      'Extend fiber length toward 140 km or pick 16-QAM to see how noise and laser phase jitter raise Bit Error Rate (BER).',
    ],
    assumptions: [
      'Uses an educational single-polarization I/Q laser model around 1550 nm or 1310 nm.',
      'Chromatic dispersion applies exact quadratic phase shift H_CD(ω) = exp(+j·0.5·β₂·L·ω²), reversed when DSP CDC is On.',
      'Optical SNR is computed from fiber loss (α·L), 0 dBm launch power, and Erbium-Doped Fiber Amplifier (EDFA) noise figure in 0.1 nm (12.5 GHz).',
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
      'Explore phased-array antenna beamforming, OFDM subcarriers, city building echoes, and adaptive QAM constellations.',
    engineType: 'wireless-ofdm-mimo',
    simulationModelName: 'Uniform Linear Array (ULA) Beamformer + Multipath OFDM-QAM Engine',
    beginnerOverview:
      '5G and 6G cell towers use dozens of small antennas together to focus radio energy into a narrow beam aimed right at your phone (Massive MIMO beamforming). They also split data into many orthogonal OFDM subcarriers so building reflections do not scramble symbols.',
    recommendedConditions:
      'Start at 28 GHz mmWave, 16 antennas aimed at User Angle +25°, 16-QAM modulation, and 120 ns echo delay spread.',
    guidedSteps: [
      'Raise Antenna Count from 4 to 64 and watch the beam pattern sharpen and Array Gain climb.',
      'Move Beam Steering Angle away from User Angle to see signal strength and constellation quality fall.',
      'Raise Multipath Delay Spread from 40 ns to 350 ns and watch deep frequency dips appear in |H(f)| across OFDM subcarriers.',
      'Turn One-Tap OFDM Frequency Equalization Off vs. On to see how easily OFDM repairs building echoes.',
    ],
    assumptions: [
      'Models a Uniform Linear Array (ULA) with half-wavelength (λ/2) antenna spacing across [-90°, +90°].',
      'Uses 64 OFDM subcarriers over a multi-echo wireless channel plus Gaussian noise scaled by antenna array gain.',
      'One-tap subcarrier equalization assumes accurate channel measurement per subcarrier.',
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
      'Compare AM envelope radio and Wideband FM radio directly using the same noise level and message tone.',
    engineType: 'broadcast-cw',
    simulationModelName: 'Calibrated AM Envelope vs. Wideband FM Simulator',
    beginnerOverview:
      'AM radio stations fit inside narrow 10 kHz channels and work with very simple envelope detectors, but suffer from static and distortion if pushed past 100% modulation. FM stations use wider 200 kHz channels (±75 kHz swing) to deliver much cleaner audio whenever channel quality is above the FM threshold.',
    recommendedConditions:
      'Start in AM mode (μ = 0.85, 18 dB SNR), then click Switch to FM Broadcast at the same noise level to compare bandwidth and output SNR.',
    guidedSteps: [
      'Check Carrier Power vs. Sideband Power in AM mode—notice how much power the carrier wave wastes.',
      'Push AM Modulation Index μ past 1.0 to see envelope clipping and Signal-to-Noise-and-Distortion (SINAD) drop.',
      'Switch from AM to FM and compare Occupied Bandwidth (200 kHz scale) against Output SNR.',
      'Lower Channel SNR below 8 dB in FM mode to observe the sudden FM threshold drop.',
    ],
    assumptions: [
      'AM (540–1700 kHz) and FM (88.1–107.9 MHz) dial numbers match real radio bands, while waveforms run on a scaled 640 Hz carrier at 8192 Hz.',
      'FM deviation (15–75 kHz) maps linearly to modulation index β = Δf / 15 kHz for clear sideband viewing.',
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
      'Explore Analog-to-Digital Converter (ADC) quantization noise, Hilbert I/Q splitting, digital low-pass filters, and I/Q mismatch.',
    engineType: 'sdr-dsp',
    simulationModelName: 'Complex I/Q Down-Converter + Quantized ADC + FIR Filter SDR Engine',
    beginnerOverview:
      'Instead of soldering separate coils and crystals for every radio standard, a Software-Defined Radio (SDR) turns incoming radio waves into numbers using an Analog-to-Digital Converter (ADC), then handles tuning, I/Q splitting, filtering, and decoding in software.',
    recommendedConditions:
      'Start with 12-bit ADC, SSB-USB mode, 8192 sps rate, and 0% I/Q mismatch. Then add I/Q imbalance or reduce ADC bits.',
    guidedSteps: [
      'Lower ADC Resolution from 12 bits down to 4 bits to watch the quantization noise floor rise in the spectrum.',
      'Add 15% I/Q Gain Mismatch or 15° Phase Mismatch—spot the unwanted mirror spike and read the Image Rejection Ratio (IRR).',
      'Tighten the Digital Low-Pass Filter cutoff to view the filter curve |H(f)| and cleaner audio output.',
      'Switch between SSB-USB, AM, FM, and QPSK inside the same software receiver.',
    ],
    assumptions: [
      'Tuning frequency (70 MHz – 6 GHz) represents the radio front-end local oscillator; software runs on complex baseband I/Q samples.',
      'The Finite Impulse Response (FIR) low-pass filter uses a 33-tap Hann-windowed sinc filter on both I and Q streams.',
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
