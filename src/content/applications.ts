import type { EngineeringApplication } from '../types/curriculum';

export const engineeringApplications: EngineeringApplication[] = [
  {
    id: 'app-satellite-comms',
    title: 'Satellite & Deep-Space Telemetry',
    domain: 'Satellite Communications',
    imageUrl: '/src/assets/images/app_satellite_comms_1796219333851.jpg',
    summary:
      'Long-haul Ka-band and S-band links connecting orbital spacecraft and ground stations under extreme path loss and thermal noise.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4', 'dc-ch5'],
    keyConcepts: ['Constant-envelope angle modulation', 'Link budget SNR', 'Power-bandwidth trade-off'],
    typicalParameters: [
      { label: 'Carrier Band', value: '2.2 – 32 GHz' },
      { label: 'Free-Space Path Loss', value: '190 – 220 dB' },
      { label: 'Receiver Noise Temp', value: '20 – 75 K' },
    ],
    engineeringChallenge:
      'Onboard traveling-wave tube amplifiers saturate easily, requiring constant-envelope modulation so amplitude nonlinearities do not distort the spectrum.',
    systemRole:
      'Combines narrowband/wideband phase and frequency modulation with low-noise cryogenic front ends to maintain positive post-detection SNR.',
  },
  {
    id: 'app-radar-systems',
    title: 'Phased-Array & Pulse-Doppler Radar',
    domain: 'Radar Engineering',
    imageUrl: '/src/assets/images/app_radar_array_1796219334729.jpg',
    summary:
      'Electromagnetically steered pulse trains and linear-FM chirps resolving target range, radial velocity, and azimuth simultaneously.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Rectangular pulse spectrum', 'Time-bandwidth product', 'Matched filter SNR'],
    typicalParameters: [
      { label: 'Pulse Width τ', value: '0.5 – 20 μs' },
      { label: 'PRF', value: '1 – 50 kHz' },
      { label: 'Range Resolution', value: 'c τ / 2' },
    ],
    engineeringChallenge:
      'Short pulses improve range resolution but reduce average transmitted energy per pulse unless pulse compression (FM chirp) is applied.',
    systemRole:
      'Uses Fourier pulse-width duality, analytic I/Q baseband processing for Doppler shift extraction, and AWGN detection thresholding.',
  },
  {
    id: 'app-optical-fiber',
    title: 'Coherent Optical Fiber Links',
    domain: 'Optical Communications',
    imageUrl: '/src/assets/images/app_optical_fiber_1796219335527.jpg',
    summary:
      'Terabit-scale transoceanic and metro optical backbones modulating amplitude and phase onto 1550 nm infrared laser carriers.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch4', 'dc-ch5'],
    keyConcepts: ['Complex I/Q modulation', 'Optical carrier suppression', 'OSNR & dispersion'],
    typicalParameters: [
      { label: 'Wavelength', value: '1550 nm (~193 THz)' },
      { label: 'Fiber Attenuation', value: '0.2 dB / km' },
      { label: 'Symbol Rate', value: '64 – 128 GBaud' },
    ],
    engineeringChallenge:
      'Chromatic dispersion and amplifier spontaneous emission noise blur neighboring pulses unless coherent I/Q DSP equalization is used.',
    systemRole:
      'Treats laser optical fields directly via dual-polarization I/Q complex envelopes and high-speed FFT channel compensation.',
  },
  {
    id: 'app-wireless-mimo',
    title: '5G/6G Millimeter-Wave & Massive MIMO',
    domain: 'Mobile & Wireless Networks',
    imageUrl: '/src/assets/images/app_wireless_mimo_1796219334876.jpg',
    summary:
      'High-capacity cellular base stations shaping directional beams across dense urban multipath channels using OFDM and QAM.',
    relatedChapterIds: ['dc-ch1', 'dc-ch4', 'dc-ch5', 'dc-ch7'],
    keyConcepts: ['Multipath delay spread', 'Orthogonal subcarriers', 'I/Q beamforming'],
    typicalParameters: [
      { label: 'Sub-6 & mmWave', value: '3.5 GHz / 28 GHz' },
      { label: 'Channel Bandwidth', value: '100 – 400 MHz' },
      { label: 'Antenna Elements', value: '64T64R MIMO' },
    ],
    engineeringChallenge:
      'Reflections off buildings create frequency-selective fading and inter-symbol interference across wide broadband channels.',
    systemRole:
      'Relies on I/Q complex baseband weights for phase-steered beamforming and FFT-based OFDM subcarriers to flatten multipath distortion.',
  },
  {
    id: 'app-am-fm-broadcast',
    title: 'AM / FM Broadcast & Aviation Radio',
    domain: 'Radio Broadcasting',
    summary:
      'Legacy and resilient analog broadcast architectures balancing receiver simplicity (AM envelope) against high-fidelity noise immunity (WBFM).',
    relatedChapterIds: ['dc-ch2', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Modulation index limits', 'Envelope vs. PLL discriminator', 'Carson bandwidth'],
    typicalParameters: [
      { label: 'AM Channel Spacing', value: '9 – 10 kHz' },
      { label: 'FM Channel Spacing', value: '200 kHz' },
      { label: 'FM Peak Deviation', value: '±75 kHz' },
    ],
    engineeringChallenge:
      'AM channels must fit tight 10 kHz allocations without over-modulation splatter, while FM needs pre-emphasis/de-emphasis to tame quadratic noise.',
    systemRole:
      'Demonstrates the classic engineering trade-off between spectral compactness (AM/SSB) and SNR processing gain (FM).',
  },
  {
    id: 'app-sdr-transceiver',
    title: 'Software-Defined Radio (SDR) Platforms',
    domain: 'Digital Communication Systems',
    summary:
      'Programmable RF front ends where modulation, filtering, Hilbert splitting, and spectral analysis execute in real-time software.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Analytic I/Q architecture', 'Digital down-conversion', 'Real-time FFT'],
    typicalParameters: [
      { label: 'Tuning Range', value: '70 MHz – 6 GHz' },
      { label: 'ADC Resolution', value: '12 – 16 bits' },
      { label: 'Baseband Bandwidth', value: '20 – 160 MHz' },
    ],
    engineeringChallenge:
      'Minimizing I/Q amplitude imbalance and local oscillator DC leakage before signals enter digital demodulators.',
    systemRole:
      'Unifies every modulation scheme studied in Chapters 1–4 inside a single programmable complex-baseband pipeline.',
  },
];
