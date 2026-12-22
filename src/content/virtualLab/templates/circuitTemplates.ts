import type { CircuitTemplateDefinition } from '../../../types/virtualLabDesigns';

/**
 * Curated collection of built-in analog communication circuit templates.
 *
 * Strictly uses the existing 17 analog Virtual Lab components and matches
 * the numerical solver (`numericalEngine.ts`). Templates always open as
 * editable copies and never touch guided experiment progress records.
 */
export const BUILT_IN_CIRCUIT_TEMPLATES: readonly CircuitTemplateDefinition[] = [
  // 1. Basic Signal Generation and Oscilloscope Measurement
  {
    id: 'tpl-01-basic-signal-scope',
    number: 1,
    title: 'Basic Signal Generation and Oscilloscope Measurement',
    shortTitle: 'Basic Sine & Scope',
    description:
      'A clean single-tone sinusoidal baseband generator connected simultaneously to an Oscilloscope and a Spectrum Analyzer with 50 Ω reference impedance.',
    category: 'signal-generation',
    learningObjective:
      'Measure time-domain amplitude, RMS voltage, period, and single-sided FFT spectral peak power of a pure sinusoidal test tone.',
    expectedBehavior:
      'Displays a 50 Hz cosine/sine wave with 2.0 V peak (≈1.414 Vrms) on the Oscilloscope and a sharp single tone line at 50 Hz on the Spectrum Analyzer.',
    suggestedMeasurements: [
      'Verify Vpk = 2.0 V and Vrms ≈ 1.414 V (Ac/√2) on the Oscilloscope.',
      'Confirm dominant frequency peak at 50 Hz on the Spectrum Analyzer.',
      'Inspect resistive power at R0 = 50 Ω (≈40 mW / +16.0 dBm).',
    ],
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Test Tone m(t)',
          position: { x: -240, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 50, amplitudeV: 2.0, phaseDeg: 0, dcOffsetV: 0 },
          impedance: { sourceImpedanceOhm: 50 },
        },
        {
          id: 'oscilloscope-2',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 72, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
        {
          id: 'spectrum-analyzer-3',
          definitionType: 'spectrum-analyzer',
          displayName: 'Spectrum Analyzer',
          position: { x: 72, y: 24 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 500, rbwHz: 10, windowFunction: 'hann', displayScale: 'db' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-2',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'spectrum-analyzer-3',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 2. Conventional AM Modulation and Envelope Detection
  {
    id: 'tpl-02-am-envelope',
    number: 2,
    title: 'Conventional AM Modulation and Envelope Detection',
    shortTitle: 'AM & Envelope Det.',
    description:
      'DSB-LC amplitude modulator driven by a 50 Hz message tone followed by a diode-RC envelope detector, with dual-channel scope and RF spectrum monitoring.',
    category: 'amplitude-modulation',
    learningObjective:
      'Observe the AM carrier plus upper/lower sidebands and verify distortion-free envelope recovery when μ ≤ 1.0 and RC sits between 1/fc and 1/W.',
    expectedBehavior:
      'The RF spectrum displays a strong carrier at 1000 Hz flanked by symmetric sidebands at 950 Hz and 1050 Hz. CH1 shows the recovered 50 Hz waveform aligned with the CH2 reference tone.',
    suggestedMeasurements: [
      'Measure carrier and sideband ratio (μ/2) at fc ± fm on the Spectrum Analyzer.',
      'Compare CH1 (recovered) vs. CH2 (original message) on the Oscilloscope.',
      'Increase μ above 1.0 to observe over-modulation distortion.',
    ],
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Message m(t)',
          position: { x: -384, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 50, amplitudeV: 1.0, phaseDeg: 0, dcOffsetV: 0 },
        },
        {
          id: 'am-modulator-2',
          definitionType: 'am-modulator',
          displayName: 'AM Modulator',
          position: { x: -144, y: -48 },
          dimensions: { width: 184, height: 104 },
          params: {
            carrierFreqHz: 1000,
            modulationIndex: 0.7,
            carrierAmplitudeV: 2.0,
            injectCarrier: true,
          },
        },
        {
          id: 'envelope-detector-3',
          definitionType: 'envelope-detector',
          displayName: 'Envelope Detector',
          position: { x: 96, y: -96 },
          dimensions: { width: 184, height: 88 },
          params: { rcTimeConstantMs: 4.0, diodeDropV: 0.0, removeDc: true },
        },
        {
          id: 'oscilloscope-4',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 336, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
        },
        {
          id: 'spectrum-analyzer-5',
          definitionType: 'spectrum-analyzer',
          displayName: 'RF Spectrum',
          position: { x: 96, y: 48 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 2000, rbwHz: 20, windowFunction: 'hann', displayScale: 'db' },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'am-modulator-2',
          targetTerminalId: 'message-in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'am-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'envelope-detector-3',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'envelope-detector-3',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'am-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'spectrum-analyzer-5',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 3. DSB-SC Modulation and Coherent Detection
  {
    id: 'tpl-03-dsb-sc-coherent',
    number: 3,
    title: 'DSB-SC Modulation and Coherent Detection',
    shortTitle: 'DSB-SC & Sync Det.',
    description:
      'Suppressed-carrier product modulator paired with a synchronized coherent detector to demonstrate carrier suppression and cos(Δφ) phase sensitivity.',
    category: 'amplitude-modulation',
    learningObjective:
      'Verify complete carrier suppression at fc in the DSB-SC spectrum and observe amplitude attenuation caused by local oscillator phase mismatch Δφ.',
    expectedBehavior:
      'Spectrum shows only the two sidebands at 950 Hz and 1050 Hz with the 1000 Hz carrier suppressed. With Δφ = 0°, CH1 cleanly recovers the 50 Hz message.',
    suggestedMeasurements: [
      'Check carrier suppression at 1000 Hz on the Spectrum Analyzer.',
      'Set LO Phase Error to 60° and confirm output amplitude drops by cos(60°) = 0.5.',
      'Set LO Phase Error to 90° to observe quadrature nulling.',
    ],
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Message m(t)',
          position: { x: -384, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 50, amplitudeV: 1.0, phaseDeg: 0, dcOffsetV: 0 },
        },
        {
          id: 'dsb-sc-modulator-2',
          definitionType: 'dsb-sc-modulator',
          displayName: 'DSB-SC Modulator',
          position: { x: -144, y: -48 },
          dimensions: { width: 184, height: 104 },
          params: { carrierFreqHz: 1000, carrierAmplitudeV: 2.0, carrierPhaseDeg: 0 },
        },
        {
          id: 'coherent-demodulator-3',
          definitionType: 'coherent-demodulator',
          displayName: 'Coherent Detector',
          position: { x: 96, y: -96 },
          dimensions: { width: 184, height: 104 },
          params: { loFreqHz: 1000, loPhaseDeg: 0, lpfCutoffHz: 200 },
        },
        {
          id: 'oscilloscope-4',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 336, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
        },
        {
          id: 'spectrum-analyzer-5',
          definitionType: 'spectrum-analyzer',
          displayName: 'RF Spectrum',
          position: { x: 96, y: 48 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 2000, rbwHz: 20, windowFunction: 'hann', displayScale: 'db' },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'dsb-sc-modulator-2',
          targetTerminalId: 'message-in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'dsb-sc-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'coherent-demodulator-3',
          targetTerminalId: 'rf-in',
          signalDomain: 'passband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'coherent-demodulator-3',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'dsb-sc-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'spectrum-analyzer-5',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 4. SSB Modulation and Signal Analysis
  {
    id: 'tpl-04-ssb-analysis',
    number: 4,
    title: 'SSB Modulation and Signal Analysis',
    shortTitle: 'SSB (USB/LSB)',
    description:
      'Multi-tone baseband source feeding a Hilbert-phasing Upper Sideband (SSB-USB) modulator, coherent detector, and RF spectrum analyzer.',
    category: 'amplitude-modulation',
    learningObjective:
      'Confirm bandwidth halving relative to DSB-SC using a two-tone message and compare USB versus LSB spectral placement around fc.',
    expectedBehavior:
      'Only the upper sidebands (1240 Hz and 1290 Hz) appear above the suppressed 1200 Hz carrier. Coherent demodulation recovers the composite two-tone baseband signal.',
    suggestedMeasurements: [
      'Confirm suppression of lower sidebands (1110 Hz and 1160 Hz) in USB mode.',
      'Switch SSB Modulator to LSB and verify energy moves below 1200 Hz.',
      'Compare occupied bandwidth with a DSB-SC modulator using the same two-tone source.',
    ],
    snapshot: {
      components: [
        {
          id: 'multi-tone-source-1',
          definitionType: 'multi-tone-source',
          displayName: 'Two-Tone m(t)',
          position: { x: -384, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { freq1Hz: 40, amp1V: 0.8, freq2Hz: 90, amp2V: 0.4 },
        },
        {
          id: 'ssb-modulator-2',
          definitionType: 'ssb-modulator',
          displayName: 'SSB Modulator',
          position: { x: -144, y: -48 },
          dimensions: { width: 184, height: 104 },
          params: {
            sideband: 'usb',
            implementation: 'phasing',
            carrierFreqHz: 1200,
            carrierAmplitudeV: 1.5,
          },
        },
        {
          id: 'coherent-demodulator-3',
          definitionType: 'coherent-demodulator',
          displayName: 'Coherent Detector',
          position: { x: 96, y: -96 },
          dimensions: { width: 184, height: 104 },
          params: { loFreqHz: 1200, loPhaseDeg: 0, lpfCutoffHz: 200 },
        },
        {
          id: 'oscilloscope-4',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 336, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 0.5, triggerMode: 'rising' },
        },
        {
          id: 'spectrum-analyzer-5',
          definitionType: 'spectrum-analyzer',
          displayName: 'SSB Spectrum',
          position: { x: 96, y: 48 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 2400, rbwHz: 15, windowFunction: 'hann', displayScale: 'db' },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'multi-tone-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'ssb-modulator-2',
          targetTerminalId: 'message-in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'ssb-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'coherent-demodulator-3',
          targetTerminalId: 'rf-in',
          signalDomain: 'passband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'coherent-demodulator-3',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'multi-tone-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'ssb-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'spectrum-analyzer-5',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 5. FM Modulation and Demodulation
  {
    id: 'tpl-05-fm-mod-analysis',
    number: 5,
    title: 'FM Modulation and Demodulation',
    shortTitle: 'FM & Sidebands',
    description:
      'Constant-envelope FM generator feeding a Spectrum Analyzer, Oscilloscope, and an Envelope Detector probe to explore Bessel sidebands, Carson bandwidth, and envelope invariance.',
    category: 'angle-modulation',
    learningObjective:
      'Verify constant FM envelope power, measure Bessel sideband spacing at fc ± n·fm, and understand why plain envelope detection cannot demodulate FM without frequency-to-amplitude conversion.',
    expectedBehavior:
      'With fm = 50 Hz, Am = 1 V, and kf = 150 Hz/V (β = 3), sidebands span roughly BC = 2(Δf + fm) = 400 Hz around 1500 Hz. The Envelope Detector yields a near-flat output (proving constant envelope).',
    suggestedMeasurements: [
      'Verify Carson bandwidth BC = 2(Δf + fm) = 400 Hz on the Spectrum Analyzer.',
      'Check constant envelope Vrms ≈ Ac/√2 regardless of kf.',
      'Compare CH1 (FM RF waveform) with CH2 (Envelope Detector output).',
    ],
    modelLimitationNote:
      'The current 17-block Virtual Lab library does not yet include a dedicated PLL or slope-discriminator FM demodulator. This template demonstrates numerical FM generation, Bessel sidebands, Carson bandwidth, and why an Envelope Detector fails on constant-envelope FM.',
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Message m(t)',
          position: { x: -360, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 50, amplitudeV: 1.0, phaseDeg: 0, dcOffsetV: 0 },
        },
        {
          id: 'fm-modulator-2',
          definitionType: 'fm-modulator',
          displayName: 'FM Modulator',
          position: { x: -120, y: -48 },
          dimensions: { width: 184, height: 104 },
          params: {
            carrierFreqHz: 1500,
            freqSensitivityHzPerV: 150,
            modulationIndexBeta: 3.0,
            carrierAmplitudeV: 1.5,
          },
        },
        {
          id: 'envelope-detector-3',
          definitionType: 'envelope-detector',
          displayName: 'Envelope Check',
          position: { x: 120, y: -120 },
          dimensions: { width: 184, height: 88 },
          params: { rcTimeConstantMs: 4.0, diodeDropV: 0.0, removeDc: true },
        },
        {
          id: 'oscilloscope-4',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 348, y: -96 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 2.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
        },
        {
          id: 'spectrum-analyzer-5',
          definitionType: 'spectrum-analyzer',
          displayName: 'FM Spectrum',
          position: { x: 120, y: 48 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 3000, rbwHz: 15, windowFunction: 'hann', displayScale: 'db' },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'fm-modulator-2',
          targetTerminalId: 'message-in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'fm-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch1',
          signalDomain: 'passband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'fm-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'envelope-detector-3',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'envelope-detector-3',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'fm-modulator-2',
          sourceTerminalId: 'rf-out',
          targetComponentId: 'spectrum-analyzer-5',
          targetTerminalId: 'in',
          signalDomain: 'passband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 6. AWGN Channel and SNR Investigation
  {
    id: 'tpl-06-awgn-snr',
    number: 6,
    title: 'AWGN Channel and SNR Investigation',
    shortTitle: 'AWGN & SNR',
    description:
      'Deterministic seeded AWGN channel injecting Gaussian noise onto a 60 Hz tone, followed by a post-channel Butterworth low-pass filter to demonstrate SNR improvement.',
    category: 'noise-and-channels',
    learningObjective:
      'Measure noisy signal degradation and observe how rejecting out-of-band noise with a matched low-pass filter boosts post-filter SNR.',
    expectedBehavior:
      'CH2 displays the broadband noisy waveform at 10 dB target SNR, while CH1 shows a visibly cleaner filtered 60 Hz sinusoid. The Spectrum Analyzer highlights the roll-off above 120 Hz.',
    suggestedMeasurements: [
      'Compare RMS noise floor before and after the 120 Hz Low-Pass Filter.',
      'Lower Target SNR from 10 dB to 0 dB and watch CH1 vs. CH2.',
      'Toggle Bandwidth-Limited Noise on the AWGN block to compare PSD shapes.',
    ],
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Clean Tone',
          position: { x: -360, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 60, amplitudeV: 1.5, phaseDeg: 0, dcOffsetV: 0 },
          impedance: { sourceImpedanceOhm: 50 },
        },
        {
          id: 'awgn-channel-2',
          definitionType: 'awgn-channel',
          displayName: 'AWGN Channel',
          position: { x: -120, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: {
            snrDb: 10,
            noiseBandwidthHz: 1000,
            bandwidthLimited: false,
            noiseSeed: '42',
          },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
        {
          id: 'lowpass-filter-3',
          definitionType: 'lowpass-filter',
          displayName: 'LPF (120 Hz)',
          position: { x: 120, y: -96 },
          dimensions: { width: 176, height: 88 },
          params: { cutoffHz: 120, order: 4, topology: 'butterworth' },
        },
        {
          id: 'oscilloscope-4',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 348, y: -96 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
        {
          id: 'spectrum-analyzer-5',
          definitionType: 'spectrum-analyzer',
          displayName: 'Filtered Spectrum',
          position: { x: 348, y: 48 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 1000, rbwHz: 10, windowFunction: 'hann', displayScale: 'db' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'awgn-channel-2',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'awgn-channel-2',
          sourceTerminalId: 'out',
          targetComponentId: 'lowpass-filter-3',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'lowpass-filter-3',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'awgn-channel-2',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-4',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'lowpass-filter-3',
          sourceTerminalId: 'out',
          targetComponentId: 'spectrum-analyzer-5',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 7. Analog Filter Frequency Response
  {
    id: 'tpl-07-filter-response',
    number: 7,
    title: 'Analog Filter Frequency Response',
    shortTitle: 'Filter Response',
    description:
      'Two-tone composite source (50 Hz passband + 260 Hz stopband) driving a 4th-order Butterworth low-pass filter at 100 Hz cutoff for selective tone rejection.',
    category: 'filtering',
    learningObjective:
      'Verify passband preservation and stopband attenuation slope (-20·N dB/decade) for Butterworth, Chebyshev, and Bessel filter approximations.',
    expectedBehavior:
      'The 50 Hz tone passes with minimal attenuation while the 260 Hz tone is attenuated by roughly 33 dB at the 4th-order Butterworth output.',
    suggestedMeasurements: [
      'Compare 50 Hz and 260 Hz peak amplitudes on the Spectrum Analyzer.',
      'Change Filter Order from 4 to 2 and measure reduced stopband suppression.',
      'Switch approximation to Bessel or Chebyshev Type I and compare waveforms.',
    ],
    snapshot: {
      components: [
        {
          id: 'multi-tone-source-1',
          definitionType: 'multi-tone-source',
          displayName: 'Two-Tone Source',
          position: { x: -288, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { freq1Hz: 50, amp1V: 1.0, freq2Hz: 260, amp2V: 1.0 },
        },
        {
          id: 'lowpass-filter-2',
          definitionType: 'lowpass-filter',
          displayName: 'Butterworth LPF',
          position: { x: -48, y: -72 },
          dimensions: { width: 176, height: 88 },
          params: { cutoffHz: 100, order: 4, topology: 'butterworth' },
        },
        {
          id: 'oscilloscope-3',
          definitionType: 'oscilloscope',
          displayName: 'Oscilloscope',
          position: { x: 192, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
        },
        {
          id: 'spectrum-analyzer-4',
          definitionType: 'spectrum-analyzer',
          displayName: 'Output Spectrum',
          position: { x: 192, y: 24 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 800, rbwHz: 10, windowFunction: 'hann', displayScale: 'db' },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'multi-tone-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'lowpass-filter-2',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'lowpass-filter-2',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-3',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'multi-tone-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-3',
          targetTerminalId: 'ch2',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'lowpass-filter-2',
          sourceTerminalId: 'out',
          targetComponentId: 'spectrum-analyzer-4',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },

  // 8. Multi-Stage Analog Receiver Chain
  {
    id: 'tpl-08-multistage-receiver',
    number: 8,
    title: 'Multi-Stage Analog Receiver Chain',
    shortTitle: 'Receiver Chain',
    description:
      'Linear cascaded receiver front-end with matched 50 Ω impedance, LNA gain stage (NF = 3 dB), passive path attenuator (T = 290 K), IF amplifier (NF = 6 dB), and output filter for Friis noise and multi-stage link analysis.',
    category: 'receiver-chains',
    learningObjective:
      'Analyze cumulative stage gain, power levels (dBm), matched impedance transfer, and Friis cascaded noise figure dominance across a multi-stage analog chain.',
    expectedBehavior:
      'Overall linear gain sums to +12 dB - 6 dB + 10 dB = +16 dB in the passband. The front-end LNA dominates the cascaded Friis noise figure while the downstream IF amplifier contributes minimally.',
    suggestedMeasurements: [
      'Open the Measurements tab → Link Analysis to inspect cumulative gain and dBm levels.',
      'Inspect the Friis Noise Figure table and confirm stage 1 LNA dominance.',
      'Swap LNA NF from 3 dB to 8 dB and observe the direct impact on total cascade NF.',
    ],
    snapshot: {
      components: [
        {
          id: 'sine-source-1',
          definitionType: 'sine-source',
          displayName: 'Antenna Signal',
          position: { x: -480, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { frequencyHz: 60, amplitudeV: 0.4, phaseDeg: 0, dcOffsetV: 0 },
          impedance: { sourceImpedanceOhm: 50 },
        },
        {
          id: 'gain-stage-2',
          definitionType: 'gain-stage',
          displayName: 'LNA Stage',
          position: { x: -264, y: -48 },
          dimensions: { width: 172, height: 88 },
          params: { gainDb: 12, invertPolarity: false },
          impedance: { sourceImpedanceOhm: 50, loadImpedanceOhm: 50, portImpedanceOhm: 50 },
          noise: { noiseFigureDb: 3, referenceTempK: 290, noiseBandwidthHz: 1000 },
        },
        {
          id: 'attenuator-channel-3',
          definitionType: 'attenuator-channel',
          displayName: 'Cable Loss',
          position: { x: -48, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { attenuationDb: 6, delayMs: 1.0 },
          impedance: { sourceImpedanceOhm: 50, loadImpedanceOhm: 50, portImpedanceOhm: 50 },
          noise: { referenceTempK: 290 },
        },
        {
          id: 'gain-stage-4',
          definitionType: 'gain-stage',
          displayName: 'IF Amplifier',
          position: { x: 168, y: -48 },
          dimensions: { width: 172, height: 88 },
          params: { gainDb: 10, invertPolarity: false },
          impedance: { sourceImpedanceOhm: 50, loadImpedanceOhm: 50, portImpedanceOhm: 50 },
          noise: { noiseFigureDb: 6, referenceTempK: 290 },
        },
        {
          id: 'lowpass-filter-5',
          definitionType: 'lowpass-filter',
          displayName: 'Channel LPF',
          position: { x: 384, y: -48 },
          dimensions: { width: 176, height: 88 },
          params: { cutoffHz: 200, order: 4, topology: 'butterworth' },
        },
        {
          id: 'oscilloscope-6',
          definitionType: 'oscilloscope',
          displayName: 'Rx Scope',
          position: { x: 600, y: -120 },
          dimensions: { width: 184, height: 104 },
          params: { timebaseMsPerDiv: 5.0, verticalVPerDiv: 1.0, triggerMode: 'rising' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
        {
          id: 'spectrum-analyzer-7',
          definitionType: 'spectrum-analyzer',
          displayName: 'Rx Spectrum',
          position: { x: 600, y: 24 },
          dimensions: { width: 184, height: 88 },
          params: { spanHz: 500, rbwHz: 10, windowFunction: 'hann', displayScale: 'db' },
          impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
        },
      ],
      connections: [
        {
          id: 'conn-1',
          sourceComponentId: 'sine-source-1',
          sourceTerminalId: 'out',
          targetComponentId: 'gain-stage-2',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-2',
          sourceComponentId: 'gain-stage-2',
          sourceTerminalId: 'out',
          targetComponentId: 'attenuator-channel-3',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-3',
          sourceComponentId: 'attenuator-channel-3',
          sourceTerminalId: 'out',
          targetComponentId: 'gain-stage-4',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-4',
          sourceComponentId: 'gain-stage-4',
          sourceTerminalId: 'out',
          targetComponentId: 'lowpass-filter-5',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-5',
          sourceComponentId: 'lowpass-filter-5',
          sourceTerminalId: 'out',
          targetComponentId: 'oscilloscope-6',
          targetTerminalId: 'ch1',
          signalDomain: 'baseband',
        },
        {
          id: 'conn-6',
          sourceComponentId: 'lowpass-filter-5',
          sourceTerminalId: 'out',
          targetComponentId: 'spectrum-analyzer-7',
          targetTerminalId: 'in',
          signalDomain: 'baseband',
        },
      ],
      workspace: { gridSnapEnabled: true },
    },
  },
];

export function getCircuitTemplateById(id: string): CircuitTemplateDefinition | undefined {
  return BUILT_IN_CIRCUIT_TEMPLATES.find((tpl) => tpl.id === id);
}
