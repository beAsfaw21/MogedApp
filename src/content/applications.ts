import type { EngineeringApplication } from '../types/curriculum';

export const engineeringApplications: EngineeringApplication[] = [
  {
    id: 'app-satellite-comms',
    experimentId: 'satellite-telemetry',
    title: 'Satellite & Deep-Space Telemetry',
    domain: 'Satellite Communications',
    imageUrl: '/src/assets/images/app_satellite_comms_1796219333851.jpg',
    summary:
      'Long-distance Ka-band and S-band radio links that connect orbiting spacecraft to ground dishes across huge signal loss and thermal noise.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4', 'dc-ch5'],
    keyConcepts: ['Constant-amplitude angle modulation', 'Link budget Signal-to-Noise Ratio (SNR)', 'Power vs. bandwidth trade-off'],
    typicalParameters: [
      { label: 'Carrier Band', value: '2.2 – 32 GHz' },
      { label: 'Free-Space Path Loss', value: '190 – 220 dB' },
      { label: 'Receiver Noise Temp', value: '20 – 75 K' },
    ],
    engineeringChallenge:
      'Spacecraft amplifiers distort signals if the wave height changes. Engineers use constant-amplitude modulation so full amplifier power stays clean.',
    systemRole:
      'Pairs Frequency Modulation (FM) or Phase Modulation (PM) with ultra-cold ground receivers so weak space signals stay readable above noise.',
    signalChainSteps: [
      {
        stage: '1. Sensor Message',
        detail: 'Low-rate spacecraft sensor measurements are sent as steady sine subcarriers.',
      },
      {
        stage: '2. Constant-Amplitude Tx',
        detail: 'Wideband FM (β = 3.2) keeps the wave amplitude flat so the satellite amplifier runs at peak efficiency.',
      },
      {
        stage: '3. Deep-Space Channel',
        detail: 'Models heavy distance loss (6 dB scaled) and strong thermal noise (8 dB SNR).',
      },
      {
        stage: '4. FM Quadrature Rx',
        detail: 'The receiver turns frequency swings back into the message, trading extra bandwidth for cleaner output SNR.',
      },
    ],
    labPreset: {
      title: 'Satellite Wideband FM Telemetry',
      guide:
        'Notice how constant-amplitude FM (β = 3.2) forms a steady circle on the I/Q plot and recovers a cleaner signal even with an 8 dB noisy channel.',
      waveform: 'sine',
      frequencyHz: 40,
      modulation: 'fm',
      demodulation: 'quadrature-fm',
      fmBeta: 3.2,
      carrierFrequencyHz: 768,
      attenuationDb: 6,
      awgnEnabled: true,
      snrDb: 8,
      multipathEnabled: false,
    },
  },
  {
    id: 'app-radar-systems',
    experimentId: 'pulse-doppler-radar',
    title: 'Phased-Array & Pulse-Doppler Radar',
    domain: 'Radar Engineering',
    imageUrl: '/src/assets/images/app_radar_array_1796219334729.jpg',
    summary:
      'Electronically steered radar pulses and frequency-sweeping chirps that measure target distance, speed, and direction at the same time.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Rectangular pulse spectrum', 'Time-bandwidth product', 'Matched filter SNR'],
    typicalParameters: [
      { label: 'Pulse Width τ', value: '0.5 – 20 μs' },
      { label: 'Pulse Rate (PRF)', value: '1 – 50 kHz' },
      { label: 'Range Resolution', value: 'c τ / 2' },
    ],
    engineeringChallenge:
      'Short pulses measure distance sharply, but carry less energy. Frequency-sweeping chirps (pulse compression) solve both problems together.',
    systemRole:
      'Uses Fourier pulse duality, complex I/Q processing to measure Doppler speed shifts, and noise thresholding to spot weak echoes.',
    signalChainSteps: [
      {
        stage: '1. Narrow Radar Pulse',
        detail: 'A 15% duty-cycle rectangular pulse train models short, sharp range gating.',
      },
      {
        stage: '2. Baseband Pulse Shape',
        detail: 'Looking directly at the pulse highlights how fast edges spread energy across frequencies.',
      },
      {
        stage: '3. Target Echo Channel',
        detail: 'Returning radar echoes pass through thermal noise (18 dB SNR) before detection.',
      },
      {
        stage: '4. Sinc Spectrum View',
        detail: 'Short time pulses create a wide sinc-shaped pattern of frequency lines on the FFT spectrum.',
      },
    ],
    labPreset: {
      title: 'Pulse-Doppler Narrow Pulse Spectrum',
      guide:
        'See time-frequency duality in action: a narrow 15% pulse in time spreads across many frequency lines following a sinc curve.',
      waveform: 'pulse',
      frequencyHz: 48,
      dutyCycle: 0.15,
      modulation: 'baseband',
      demodulation: 'none',
      carrierFrequencyHz: 640,
      attenuationDb: 0,
      awgnEnabled: true,
      snrDb: 18,
      multipathEnabled: false,
    },
  },
  {
    id: 'app-optical-fiber',
    experimentId: 'optical-fiber',
    title: 'Coherent Optical Fiber Links',
    domain: 'Optical Communications',
    imageUrl: '/src/assets/images/app_optical_fiber_1796219335527.jpg',
    summary:
      'High-speed undersea and city fiber cables that encode data onto both the brightness and phase of 1550 nm infrared laser light.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch4', 'dc-ch5'],
    keyConcepts: ['Complex I/Q modulation', 'Suppressed-carrier efficiency', 'Optical SNR & dispersion'],
    typicalParameters: [
      { label: 'Wavelength', value: '1550 nm (~193 THz)' },
      { label: 'Fiber Loss', value: '0.2 dB / km' },
      { label: 'Symbol Rate', value: '64 – 128 GBaud' },
    ],
    engineeringChallenge:
      'Different light colors travel at slightly different speeds in glass (dispersion), blurring pulses until digital signal processing (DSP) reverses it.',
    systemRole:
      'Controls laser light waves using I/Q complex envelopes and fast frequency-domain filters to undo glass blur.',
    signalChainSteps: [
      {
        stage: '1. Zero-DC Baseband',
        detail: 'A balanced message signal avoids wasting laser power on an empty carrier.',
      },
      {
        stage: '2. Suppressed-Carrier Tx',
        detail: 'Double-Sideband Suppressed-Carrier (DSB-SC) puts 100% of light power into the message sidebands.',
      },
      {
        stage: '3. Fiber Span & Amplifier Noise',
        detail: 'Models 4 dB fiber loss plus 22 dB optical SNR from optical amplifiers.',
      },
      {
        stage: '4. Coherent Laser Rx',
        detail: 'A locked local laser recovers m(t); try changing Phase Sync Error to see signal fading.',
      },
    ],
    labPreset: {
      title: 'Coherent Optical Suppressed-Carrier Link',
      guide:
        'DSB-SC puts 100% of power into the sidebands (η = 100%). Adjust the receiver Phase Sync Error slider to see how phase mismatch weakens recovery by cos(Δφ).',
      waveform: 'sine',
      frequencyHz: 48,
      modulation: 'dsb-sc',
      demodulation: 'coherent',
      carrierFrequencyHz: 704,
      attenuationDb: 4,
      awgnEnabled: true,
      snrDb: 22,
      multipathEnabled: false,
    },
  },
  {
    id: 'app-wireless-mimo',
    experimentId: 'massive-mimo',
    title: '5G/6G Millimeter-Wave & Massive MIMO',
    domain: 'Mobile & Wireless Networks',
    imageUrl: '/src/assets/images/app_wireless_mimo_1796219334876.jpg',
    summary:
      'Modern cellular towers that aim narrow radio beams toward phones across crowded city streets using OFDM and QAM.',
    relatedChapterIds: ['dc-ch1', 'dc-ch4', 'dc-ch5', 'dc-ch7'],
    keyConcepts: ['Multipath echoes', 'Orthogonal OFDM subcarriers', 'I/Q antenna beamforming'],
    typicalParameters: [
      { label: 'Sub-6 & mmWave', value: '3.5 GHz / 28 GHz' },
      { label: 'Channel Width', value: '100 – 400 MHz' },
      { label: 'Antennas', value: '64T64R MIMO' },
    ],
    engineeringChallenge:
      'Signals bounce off buildings and arrive at slightly different times, creating echoes and deep notches across wide radio bands.',
    systemRole:
      'Uses I/Q phase weights to steer antenna beams and splits data across many narrow OFDM subcarriers so echoes are easy to cancel.',
    signalChainSteps: [
      {
        stage: '1. Wideband Message',
        detail: 'A faster 64 Hz test tone represents wider signal frequency spread.',
      },
      {
        stage: '2. Phase Modulation Tx',
        detail: 'Phase Modulation (PM, 1.8 rad) stores information inside the carrier angle.',
      },
      {
        stage: '3. City Echo Channel',
        detail: 'Delayed echoes plus 16 dB noise create frequency dips where waves cancel out.',
      },
      {
        stage: '4. Phase Receiver',
        detail: 'Tracks carrier phase changes while showing multipath notches in the FFT spectrum.',
      },
    ],
    labPreset: {
      title: 'Urban Multipath Phase-Modulated Link',
      guide:
        'Look at the frequency dips caused by Multipath Echo on the spectrum plot and check how they affect Output SINAD.',
      waveform: 'sine',
      frequencyHz: 64,
      modulation: 'pm',
      demodulation: 'phase-pm',
      pmDeviationRad: 1.8,
      carrierFrequencyHz: 768,
      attenuationDb: 2,
      awgnEnabled: true,
      snrDb: 16,
      multipathEnabled: true,
    },
  },
  {
    id: 'app-am-fm-broadcast',
    experimentId: 'radio-broadcasting',
    title: 'AM / FM Broadcast & Aviation Radio',
    domain: 'Radio Broadcasting',
    summary:
      'Classic broadcast radio systems comparing low-cost AM envelope receivers with wider, static-resistant Wideband FM (WBFM) stereo radio.',
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Modulation index limits', 'Envelope vs. FM detection', 'Carson bandwidth rule'],
    typicalParameters: [
      { label: 'AM Channel Width', value: '9 – 10 kHz' },
      { label: 'FM Channel Width', value: '200 kHz' },
      { label: 'FM Frequency Swing', value: '±75 kHz' },
    ],
    engineeringChallenge:
      'AM stations must squeeze inside narrow 10 kHz channels without distorting, while FM stations use 200 kHz channels to block background static.',
    systemRole:
      'Shows the everyday engineering trade-off between saving spectrum (AM/SSB) and getting cleaner audio in noise (FM).',
    signalChainSteps: [
      {
        stage: '1. Audio Tone Source',
        detail: 'A clean 40 Hz tone models voice or music sent to the radio transmitter.',
      },
      {
        stage: '2. Standard AM Tx',
        detail: 'Modulation index μ = 0.85 keeps the wave envelope positive so simple receivers work cleanly.',
      },
      {
        stage: '3. Radio Airwaves',
        detail: 'A 22 dB channel gives clear sound; lower SNR or raise μ past 1.0 to hear problems.',
      },
      {
        stage: '4. Envelope Detector Rx',
        detail: 'Follows the wave outline |z(t)|; compare Carrier Power vs. Sideband Power in the readouts.',
      },
    ],
    labPreset: {
      title: 'AM Broadcast Envelope Detection',
      guide:
        'Compare Carrier Power vs. Sideband Power in the measurements: even at μ = 0.85, over 73% of power sits in the carrier. Push μ above 1.0 to see distortion appear.',
      waveform: 'sine',
      frequencyHz: 40,
      modulation: 'am',
      demodulation: 'envelope',
      amModulationIndex: 0.85,
      carrierFrequencyHz: 640,
      attenuationDb: 0,
      awgnEnabled: true,
      snrDb: 22,
      multipathEnabled: false,
    },
  },
  {
    id: 'app-sdr-transceiver',
    experimentId: 'sdr',
    title: 'Software-Defined Radio (SDR) Platforms',
    domain: 'Digital Communication Systems',
    summary:
      'Flexible radios where tuning, filtering, Hilbert I/Q splitting, and demodulation run inside software instead of fixed hardware circuits.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Analytic I/Q signals', 'Digital down-conversion', 'Real-time FFT'],
    typicalParameters: [
      { label: 'Tuning Range', value: '70 MHz – 6 GHz' },
      { label: 'ADC Resolution', value: '12 – 16 bits' },
      { label: 'Baseband Bandwidth', value: '20 – 160 MHz' },
    ],
    engineeringChallenge:
      'Keeping the I and Q channels balanced in gain and phase so mirror-image interference does not leak into the signal.',
    systemRole:
      'Brings every modulation type from Chapters 1–4 together inside one programmable digital signal processing pipeline.',
    signalChainSteps: [
      {
        stage: '1. Analytic Baseband',
        detail: 'Software computes both m(t) and its 90°-shifted Hilbert partner m̂(t).',
      },
      {
        stage: '2. Single-Sideband Tx',
        detail: 's(t) = m(t)cos(ωct) − m̂(t)sin(ωct) cancels out both the carrier and the lower sideband.',
      },
      {
        stage: '3. Narrow Channel',
        detail: 'Uses only half the radio bandwidth of AM or DSB-SC ([fc, fc + fm]).',
      },
      {
        stage: '4. Coherent SDR Rx',
        detail: 'Software I/Q mixing recovers the audio cleanly with 100% power efficiency.',
      },
    ],
    labPreset: {
      title: 'SDR Hilbert-Phasing SSB-USB Transceiver',
      guide:
        'Check the FFT spectrum to confirm only the Upper Sideband (fc + fm) remains, cutting needed radio bandwidth in half.',
      waveform: 'sine',
      frequencyHz: 64,
      modulation: 'ssb-usb',
      demodulation: 'coherent',
      carrierFrequencyHz: 640,
      attenuationDb: 0,
      awgnEnabled: true,
      snrDb: 24,
      multipathEnabled: false,
    },
  },
];
