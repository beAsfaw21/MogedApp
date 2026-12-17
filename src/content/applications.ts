import type { EngineeringApplication } from '../types/curriculum';

export const engineeringApplications: EngineeringApplication[] = [
  {
    id: 'app-satellite-comms',
    experimentId: 'satellite-telemetry',
    title: 'Satellite & Deep-Space Telemetry',
    domain: 'Satellite Communications',
    imageUrl: '/src/assets/images/app_satellite_comms_1796219333851.jpg',
    summary:
      'Long-haul S-band and Ka-band links connecting orbital spacecraft and ground stations under extreme path loss and thermal noise.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Constant-envelope FM & PM', 'Friis link budget & C/N0', 'Carson bandwidth vs. SNR trade-off'],
    typicalParameters: [
      { label: 'Carrier Band', value: '2.2 – 32 GHz' },
      { label: 'Free-Space Path Loss', value: '190 – 220 dB' },
      { label: 'Receiver Noise Temp', value: '20 – 75 K' },
    ],
    engineeringChallenge:
      'Onboard traveling-wave tube amplifiers (TWTAs) saturate easily, requiring constant-envelope angle modulation (Wideband FM or PM) so amplifier nonlinearities do not cause AM-to-AM distortion or spectral regrowth.',
    systemRole:
      'Combines constant-envelope FM or PM carriers with large high-gain ground dishes and cryogenic low-noise front ends to sustain positive FM threshold margins across extreme space path loss.',
    signalChainSteps: [
      {
        stage: '1. Telemetry Source',
        detail: 'Low-frequency analog sensor telemetry or calibrated test subcarriers.',
      },
      {
        stage: '2. Constant-Envelope Tx',
        detail: 'Wideband FM (β = 3.2) or PM encodes message fluctuations strictly into carrier angle while keeping amplitude flat for saturated TWTAs.',
      },
      {
        stage: '3. Deep-Space Channel',
        detail: 'Extreme free-space path loss, slant-range propagation delay, Doppler shift, and cryogenic thermal AWGN.',
      },
      {
        stage: '4. Quadrature FM / PLL Rx',
        detail: 'Bandpass limiting and quadrature FM discrimination recover telemetry cleanly above the FM threshold.',
      },
    ],
    labPreset: {
      title: 'Satellite Constant-Envelope Telemetry (Wideband FM)',
      guide:
        'Observe constant-envelope amplitude stability in Wideband FM (β = 3.2), then explore S-band vs. Ka-band link margins, slant-range delay, and Doppler shift in the Satellite Experiment.',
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
      'Electromagnetically steered pulse trains and linear-FM chirps resolving target range, radial velocity, and azimuth simultaneously.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Phased-array beam steering', 'LFM pulse compression', 'Pulse-Doppler phase & clutter rejection'],
    typicalParameters: [
      { label: 'Pulse Width τ', value: '0.5 – 20 μs' },
      { label: 'PRF', value: '1 – 50 kHz' },
      { label: 'Range Resolution', value: 'c τ / 2' },
    ],
    engineeringChallenge:
      'Short pulses improve range resolution but reduce average transmitted energy per pulse unless pulse compression (FM chirp) is applied.',
    systemRole:
      'Uses Fourier pulse-width duality, analytic I/Q baseband processing for Doppler shift extraction, and AWGN detection thresholding.',
    signalChainSteps: [
      {
        stage: '1. Narrow Radar Pulse',
        detail: '15% duty-cycle rectangular pulse train models high range-resolution gating.',
      },
      {
        stage: '2. Baseband / Chirp Envelope',
        detail: 'Direct baseband pulse analysis highlights harmonic roll-off and Gibbs edge behavior.',
      },
      {
        stage: '3. Target Echo Channel',
        detail: 'Return echoes encounter thermal noise (18 dB SNR) before matched thresholding.',
      },
      {
        stage: '4. Spectral Sinc Inspection',
        detail: 'Narrow time pulses produce wide sinc spectral harmonics across the FFT analyzer.',
      },
    ],
    labPreset: {
      title: 'Pulse-Doppler Narrow Pulse Spectrum',
      guide:
        'Notice time-frequency duality: a narrow 15% duty-cycle rectangular pulse spreads energy across dozens of spectral harmonics with classic sinc envelope nulls.',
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
    title: 'Optical Fiber Links & Dispersion',
    domain: 'Optical Communications',
    imageUrl: '/src/assets/images/app_optical_fiber_1796219335527.jpg',
    summary:
      'Long-haul optical backbones modulating continuous amplitude and frequency envelopes onto 1550 nm infrared laser carriers under chromatic dispersion and ASE noise.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch4'],
    keyConcepts: ['Complex I/Q optical envelope', 'Optical carrier suppression', 'OSNR & chromatic dispersion'],
    typicalParameters: [
      { label: 'Wavelength', value: '1550 nm (~193 THz)' },
      { label: 'Fiber Attenuation', value: '0.2 dB / km' },
      { label: 'Modulation BW', value: '10 – 80 GHz' },
    ],
    engineeringChallenge:
      'Chromatic dispersion and amplifier spontaneous emission noise blur modulated optical waveforms over long spans unless quadratic LTI phase equalization is applied.',
    systemRole:
      'Treats laser optical fields directly via complex baseband envelopes, LTI dispersion transfer functions, and coherent homodyne detection.',
    signalChainSteps: [
      {
        stage: '1. High-Speed Baseband',
        detail: 'Zero-DC message waveform eliminates wasted optical carrier power.',
      },
      {
        stage: '2. Suppressed-Carrier Tx',
        detail: 'DSB-SC modulation puts 100% of optical power into information sidebands around fc.',
      },
      {
        stage: '3. Fiber Span & ASE Noise',
        detail: '4 dB fiber attenuation combined with 22 dB optical SNR from EDFA amplification.',
      },
      {
        stage: '4. Coherent Homodyne Rx',
        detail: 'Phase-locked local laser oscillator recovers m(t); try tuning LO Phase Error to see cos(Δφ) fading.',
      },
    ],
    labPreset: {
      title: 'Coherent Optical Suppressed-Carrier Link',
      guide:
        'DSB-SC places 100% of power in the sidebands (η = 100%). Try adjusting LO Phase Sync Error in Tx & Rx to observe how laser phase drift attenuates coherent recovery by cos(Δφ).',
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
    title: 'Millimeter-Wave & Phased-Array MIMO',
    domain: 'Wireless & RF Array Communications',
    imageUrl: '/src/assets/images/app_wireless_mimo_1796219334876.jpg',
    summary:
      'Directional cellular base stations shaping phased-array beams across urban multipath channels using continuous-wave modulation and LTI equalization.',
    relatedChapterIds: ['dc-ch1', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Multipath delay spread', 'LTI channel equalization', 'Phased-array I/Q beamforming'],
    typicalParameters: [
      { label: 'Sub-6 & mmWave', value: '3.5 GHz / 28 GHz' },
      { label: 'Channel Bandwidth', value: '100 – 400 MHz' },
      { label: 'Array Elements', value: '4 – 64 ULA Elements' },
    ],
    engineeringChallenge:
      'Reflections off buildings create frequency-selective fading notches and inter-path waveform distortion across wide broadband channels.',
    systemRole:
      'Relies on I/Q complex baseband weights for phase-steered beamforming, LTI inverse channel filtering, and continuous-wave FM/AM link analysis.',
    signalChainSteps: [
      {
        stage: '1. Broadband Baseband',
        detail: 'Higher baseband tone (64 Hz) models wider signal occupancy.',
      },
      {
        stage: '2. Phase Modulation Tx',
        detail: 'PM (kp·Am = 1.8 rad) encodes data in instantaneous carrier phase for angle stability.',
      },
      {
        stage: '3. Urban Multipath Channel',
        detail: 'Delayed reflected echo + 16 dB AWGN models constructive/destructive fading across the spectrum.',
      },
      {
        stage: '4. Unwrapped Phase Rx',
        detail: 'Phase discriminator tracks angle variations while multipath notches appear on the FFT spectrum.',
      },
    ],
    labPreset: {
      title: 'Urban Multipath Phase-Modulated Link',
      guide:
        'Observe the frequency-selective spectral notches caused by Multipath Echo alongside phase-discriminator demodulation and Output SNR impact.',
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
    signalChainSteps: [
      {
        stage: '1. Audio Tone Source',
        detail: '40 Hz audio tone modulates the RF carrier cleanly.',
      },
      {
        stage: '2. Conventional AM Tx',
        detail: 'Modulation index μ = 0.85 maintains non-negative envelope without phase reversal.',
      },
      {
        stage: '3. Broadcast Propagation',
        detail: '22 dB channel SNR provides crisp reception; try lowering SNR or pushing μ > 1.0.',
      },
      {
        stage: '4. Diode Envelope Rx',
        detail: 'Simple envelope detection tracks |z(t)|; compare Carrier Power vs. Sideband Power below.',
      },
    ],
    labPreset: {
      title: 'AM Broadcast Envelope Detection',
      guide:
        'Compare Carrier Power vs. Sideband Power in the measurements panel (even at μ = 0.85, over 73% of power remains in the unmodulated carrier). Push μ > 1.0 to see envelope-reversal Output SNR collapse.',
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
    domain: 'Analog & Quadrature RF Systems',
    summary:
      'Reconfigurable RF front ends where quadrature I/Q mixing, Hilbert phasing, LTI filtering, and spectral analysis execute in one flexible pipeline.',
    relatedChapterIds: ['dc-ch1', 'dc-ch2', 'dc-ch3', 'dc-ch4'],
    keyConcepts: ['Analytic I/Q & Hilbert conversion', 'I/Q Image Rejection Ratio (IRR)', 'Quadrature mixing & LTI LPF'],
    typicalParameters: [
      { label: 'Tuning Range', value: '70 MHz – 6 GHz' },
      { label: 'I/Q Image Rejection', value: '25 – 60 dB' },
      { label: 'Baseband Bandwidth', value: '20 – 160 MHz' },
    ],
    engineeringChallenge:
      'Minimizing I/Q amplitude imbalance and quadrature phase skew before signals enter coherent demodulators and narrow channel filters.',
    systemRole:
      'Unifies every analog modulation and filtering scheme studied in Chapters 1–4 inside a single programmable complex-baseband pipeline.',
    signalChainSteps: [
      {
        stage: '1. Analytic Baseband',
        detail: 'Quadrature phasing computes m(t) and its 90° Hilbert transform m̂(t) simultaneously.',
      },
      {
        stage: '2. Phasing SSB-USB Tx',
        detail: 's(t) = m(t)cos(ωct) − m̂(t)sin(ωct) cancels the lower sideband and carrier completely.',
      },
      {
        stage: '3. Spectral Channel',
        detail: 'Occupies only half the bandwidth of AM/DSB-SC ([fc, fc + fm]).',
      },
      {
        stage: '4. Coherent SDR Rx',
        detail: 'Quadrature down-conversion recovers baseband with 100% power efficiency.',
      },
    ],
    labPreset: {
      title: 'SDR Hilbert-Phasing SSB-USB Transceiver',
      guide:
        'Verify on the FFT spectrum that only the Upper Sideband (fc + fm) appears while both the carrier and Lower Sideband (fc − fm) are suppressed—cutting bandwidth in half.',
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
