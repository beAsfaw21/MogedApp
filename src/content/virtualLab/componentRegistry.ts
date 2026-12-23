import type {
  ParameterValidationResult,
  TerminalSignalDomain,
  VirtualCategoryMeta,
  VirtualComponentDefinition,
  VirtualLabCategory,
  VirtualParameterDef,
  VirtualParameterValue,
  VirtualTerminalDef,
} from '../../types/virtualLab';
import { COMPONENT_EDUCATION_BY_TYPE } from './componentEducation';

/**
 * Category metadata for the Virtual Lab analog communications equipment library.
 */
export const VIRTUAL_LAB_CATEGORIES: VirtualCategoryMeta[] = [
  {
    id: 'sources',
    label: 'Signal Sources',
    shortLabel: 'Sources',
    description: 'Baseband message generators and RF carrier oscillators.',
  },
  {
    id: 'modulation',
    label: 'Modulation',
    shortLabel: 'Modulation',
    description: 'Linear amplitude and angle modulation stages.',
  },
  {
    id: 'processing',
    label: 'Processing & Detection',
    shortLabel: 'Processing',
    description: 'Filters, amplifiers, and analog demodulation blocks.',
  },
  {
    id: 'channels',
    label: 'Channels',
    shortLabel: 'Channels',
    description: 'Noise, attenuation, and propagation delay media.',
  },
  {
    id: 'measurement',
    label: 'Measurement',
    shortLabel: 'Instruments',
    description: 'Time-domain and spectral analysis instruments.',
  },
];

/**
 * Analog communications component registry (MogedLab Chapters 1–4 focus).
 *
 * Strictly pure data + validation functions: zero React, JSX, or SVG code.
 * Visual representations are mapped independently via `symbolCode`.
 */
const VIRTUAL_COMPONENT_DEFINITIONS_DATA: VirtualComponentDefinition[] = [
  // ── Signal Sources ────────────────────────────────────────────────
  {
    type: 'sine-source',
    category: 'sources',
    displayName: 'Sine Generator',
    shortName: 'Sine Gen',
    symbolCode: 'SRC_WAVE',
    description: 'Single-tone sinusoidal baseband message generator m(t) = A cos(2πfmt + φ).',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'baseband',
        description: 'Baseband message signal output m(t).',
      },
    ],
    parameters: [
      {
        id: 'frequencyHz',
        label: 'Frequency',
        type: 'number',
        defaultValue: 50,
        min: 1,
        max: 1000,
        step: 1,
        precision: 0,
        unit: 'Hz',
        description: 'Fundamental message frequency fm.',
        validation: { required: true, min: 1, max: 1000 },
      },
      {
        id: 'amplitudeV',
        label: 'Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        description: 'Peak voltage amplitude A.',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
      {
        id: 'phaseDeg',
        label: 'Phase Offset',
        type: 'number',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 5,
        precision: 0,
        unit: 'deg',
        validation: { min: -180, max: 180 },
      },
      {
        id: 'dcOffsetV',
        label: 'DC Offset',
        type: 'number',
        defaultValue: 0,
        min: -5.0,
        max: 5.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { min: -5.0, max: 5.0 },
      },
    ],
    metadata: {
      role: 'Baseband test source',
      implementationStatus: 'foundation',
      tags: ['source', 'sine', 'tone', 'baseband', 'message', 'oscillator', 'generator'],
    },
  },
  {
    type: 'multi-tone-source',
    category: 'sources',
    displayName: 'Multi-Tone Source',
    shortName: 'Two-Tone',
    symbolCode: 'SRC_DUAL',
    description: 'Sum of two independent sinusoidal tones for linearity and envelope testing.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'baseband',
        description: 'Composite baseband output m(t).',
      },
    ],
    parameters: [
      {
        id: 'freq1Hz',
        label: 'Tone 1 Frequency',
        type: 'number',
        defaultValue: 40,
        min: 1,
        max: 1000,
        step: 1,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 1, max: 1000 },
      },
      {
        id: 'amp1V',
        label: 'Tone 1 Amplitude',
        type: 'number',
        defaultValue: 0.8,
        min: 0.1,
        max: 5.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 5.0 },
      },
      {
        id: 'freq2Hz',
        label: 'Tone 2 Frequency',
        type: 'number',
        defaultValue: 90,
        min: 1,
        max: 1000,
        step: 1,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 1, max: 1000 },
      },
      {
        id: 'amp2V',
        label: 'Tone 2 Amplitude',
        type: 'number',
        defaultValue: 0.4,
        min: 0,
        max: 5.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { min: 0, max: 5.0 },
      },
    ],
    metadata: {
      role: 'Composite baseband source',
      implementationStatus: 'foundation',
      tags: ['source', 'multi-tone', 'two-tone', 'composite', 'baseband', 'message'],
    },
  },
  {
    type: 'carrier-oscillator',
    category: 'sources',
    displayName: 'Carrier Oscillator',
    shortName: 'Carrier LO',
    symbolCode: 'SRC_CARR',
    description: 'Generates a high-frequency sinusoidal reference carrier c(t) = Ac cos(2πfct + φc).',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'out',
        name: 'Carrier',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Unmodulated carrier reference c(t).',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        description: 'Carrier center frequency fc.',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 2.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
      {
        id: 'phaseDeg',
        label: 'Initial Phase',
        type: 'number',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 5,
        precision: 0,
        unit: 'deg',
        validation: { min: -180, max: 180 },
      },
    ],
    metadata: {
      role: 'RF/IF carrier source',
      implementationStatus: 'foundation',
      tags: ['source', 'carrier', 'oscillator', 'lo', 'rf', 'local oscillator'],
    },
  },

  // ── Modulation ────────────────────────────────────────────────────
  {
    type: 'am-modulator',
    category: 'modulation',
    displayName: 'AM Modulator',
    shortName: 'AM Mod',
    symbolCode: 'MOD_AM',
    description: 'Conventional amplitude modulation (DSB-LC) producing Ac[1 + μ·m_n(t)]cos(2πfct).',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband message input m(t).',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'carrier-in',
        name: 'Carr',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        description: 'Optional external carrier oscillator input (uses internal fc when unconnected).',
        required: false,
        maxConnections: 1,
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Amplitude-modulated passband output s(t).',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        description: 'Internal carrier frequency fc when Carr input is unconnected.',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'modulationIndex',
        label: 'Modulation Index (μ)',
        type: 'number',
        defaultValue: 0.7,
        min: 0.05,
        max: 1.5,
        step: 0.05,
        precision: 2,
        description: 'Depth of modulation. Values above 1.0 cause over-modulation.',
        validation: { required: true, min: 0.05, max: 1.5 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
      {
        id: 'injectCarrier',
        label: 'Transmit Carrier Tone',
        type: 'boolean',
        defaultValue: true,
        description: 'Include unmodulated carrier for envelope detection.',
      },
    ],
    metadata: {
      role: 'Amplitude modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'am', 'dsb-lc', 'envelope', 'transmitter', 'carrier'],
    },
  },
  {
    type: 'dsb-sc-modulator',
    category: 'modulation',
    displayName: 'DSB-SC Modulator',
    shortName: 'DSB-SC',
    symbolCode: 'MOD_DSBSC',
    description: 'Balanced product modulator forming suppressed-carrier double-sideband output.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband message input m(t).',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'carrier-in',
        name: 'Carr',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        description: 'Optional reference carrier input c(t) (uses internal fc when unconnected).',
        required: false,
        maxConnections: 1,
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Suppressed-carrier passband output s(t).',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
      {
        id: 'carrierPhaseDeg',
        label: 'Carrier Phase',
        type: 'number',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 5,
        precision: 0,
        unit: 'deg',
        validation: { min: -180, max: 180 },
      },
    ],
    metadata: {
      role: 'Balanced product modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'dsb-sc', 'suppressed carrier', 'balanced', 'mixer', 'product'],
    },
  },
  {
    type: 'ssb-modulator',
    category: 'modulation',
    displayName: 'SSB Modulator',
    shortName: 'SSB Mod',
    symbolCode: 'MOD_SSB',
    description: 'Single-sideband modulator transmitting either USB or LSB via Hilbert phasing or filtering.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband message signal input m(t).',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Single-sideband passband output s(t).',
      },
    ],
    parameters: [
      {
        id: 'sideband',
        label: 'Sideband',
        type: 'select',
        defaultValue: 'usb',
        options: [
          { value: 'usb', label: 'Upper Sideband (USB)' },
          { value: 'lsb', label: 'Lower Sideband (LSB)' },
        ],
        validation: { required: true },
      },
      {
        id: 'implementation',
        label: 'Method',
        type: 'select',
        defaultValue: 'phasing',
        options: [
          { value: 'phasing', label: 'Phasing (Hilbert)' },
          { value: 'filter', label: 'Sideband Filter' },
        ],
      },
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1200,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
    ],
    metadata: {
      role: 'Bandwidth-efficient modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'ssb', 'usb', 'lsb', 'hilbert', 'sideband'],
    },
  },
  {
    type: 'fm-modulator',
    category: 'modulation',
    displayName: 'FM Modulator',
    shortName: 'FM Mod',
    symbolCode: 'MOD_FM',
    description: 'Frequency modulator varying instantaneous frequency proportionally to m(t).',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband modulating signal m(t).',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Constant-envelope FM passband output s(t).',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1500,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'freqSensitivityHzPerV',
        label: 'Frequency Sensitivity (kf)',
        type: 'number',
        defaultValue: 150,
        min: 10,
        max: 2000,
        step: 10,
        precision: 0,
        unit: 'Hz/V',
        description: 'Frequency deviation constant per volt of input signal.',
        validation: { required: true, min: 10, max: 2000 },
      },
      {
        id: 'modulationIndexBeta',
        label: 'Target Beta (β)',
        type: 'number',
        defaultValue: 2.5,
        min: 0.1,
        max: 12.0,
        step: 0.1,
        precision: 1,
        description: 'Nominal FM deviation ratio Δf / fm.',
        validation: { min: 0.1, max: 12.0 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
    ],
    metadata: {
      role: 'Frequency modulator (VCO)',
      implementationStatus: 'foundation',
      tags: ['modulation', 'fm', 'angle', 'carson', 'deviation', 'vco', 'nbfm', 'wbfm'],
    },
  },
  {
    type: 'pm-modulator',
    category: 'modulation',
    displayName: 'PM Modulator',
    shortName: 'PM Mod',
    symbolCode: 'MOD_PM',
    description: 'Phase modulator shifting instantaneous carrier phase proportionally to m(t).',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband phase-modulating signal m(t).',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1500,
        min: 100,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'phaseSensitivityRadPerV',
        label: 'Phase Sensitivity (kp)',
        type: 'number',
        defaultValue: 1.5,
        min: 0.1,
        max: 8.0,
        step: 0.1,
        precision: 1,
        unit: 'rad/V',
        validation: { required: true, min: 0.1, max: 8.0 },
      },
      {
        id: 'carrierAmplitudeV',
        label: 'Carrier Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
    ],
    metadata: {
      role: 'Phase modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'pm', 'angle', 'phase', 'constant envelope'],
    },
  },

  // ── Processing & Detection ────────────────────────────────────────
  {
    type: 'lowpass-filter',
    category: 'processing',
    displayName: 'Low-Pass Filter',
    shortName: 'LPF',
    symbolCode: 'PROC_LPF',
    description: 'Attenuates frequency components above the configured -3 dB cutoff frequency.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
      },
    ],
    parameters: [
      {
        id: 'cutoffHz',
        label: 'Cutoff Frequency',
        type: 'number',
        defaultValue: 250,
        min: 10,
        max: 10000,
        step: 10,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 10, max: 10000 },
      },
      {
        id: 'order',
        label: 'Filter Order',
        type: 'number',
        defaultValue: 4,
        min: 1,
        max: 8,
        step: 1,
        precision: 0,
        validation: { required: true, min: 1, max: 8, integer: true },
      },
      {
        id: 'topology',
        label: 'Approximation',
        type: 'select',
        defaultValue: 'butterworth',
        options: [
          { value: 'butterworth', label: 'Butterworth' },
          { value: 'chebyshev', label: 'Chebyshev Type I' },
          { value: 'bessel', label: 'Bessel' },
        ],
      },
    ],
    metadata: {
      role: 'Low-pass filter',
      implementationStatus: 'foundation',
      tags: ['processing', 'filter', 'lpf', 'lowpass', 'bandwidth', 'conditioning'],
    },
  },
  {
    type: 'bandpass-filter',
    category: 'processing',
    displayName: 'Band-Pass Filter',
    shortName: 'BPF',
    symbolCode: 'PROC_BPF',
    description: 'Selects a passband centered at fc to reject out-of-band noise and images.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
      },
    ],
    parameters: [
      {
        id: 'centerFreqHz',
        label: 'Center Frequency',
        type: 'number',
        defaultValue: 1000,
        min: 50,
        max: 20000,
        step: 25,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 50, max: 20000 },
      },
      {
        id: 'bandwidthHz',
        label: 'Passband Width',
        type: 'number',
        defaultValue: 300,
        min: 10,
        max: 10000,
        step: 10,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 10, max: 10000 },
      },
      {
        id: 'order',
        label: 'Filter Order',
        type: 'number',
        defaultValue: 4,
        min: 1,
        max: 8,
        step: 1,
        precision: 0,
        validation: { required: true, min: 1, max: 8, integer: true },
      },
    ],
    metadata: {
      role: 'Channel selection filter',
      implementationStatus: 'foundation',
      tags: ['processing', 'filter', 'bpf', 'bandpass', 'pre-detection', 'selectivity'],
    },
  },
  {
    type: 'gain-stage',
    category: 'processing',
    displayName: 'Gain Amplifier',
    shortName: 'Gain Amp',
    symbolCode: 'PROC_AMP',
    description: 'Linear scaling stage in decibels with optional 180° polarity inversion.',
    defaultDimensions: { width: 172, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
      },
    ],
    parameters: [
      {
        id: 'gainDb',
        label: 'Gain',
        type: 'number',
        defaultValue: 6.0,
        min: -24,
        max: 40,
        step: 0.5,
        precision: 1,
        unit: 'dB',
        validation: { required: true, min: -24, max: 40 },
      },
      {
        id: 'invertPolarity',
        label: 'Invert Polarity (180°)',
        type: 'boolean',
        defaultValue: false,
      },
    ],
    metadata: {
      role: 'Linear gain stage',
      implementationStatus: 'foundation',
      tags: ['processing', 'amplifier', 'gain', 'scaling', 'db'],
    },
  },
  {
    type: 'envelope-detector',
    category: 'processing',
    displayName: 'Envelope Detector',
    shortName: 'Env Det',
    symbolCode: 'PROC_ENV',
    description: 'Non-coherent diode + RC circuit recovering baseband envelope from AM signals.',
    defaultDimensions: { width: 184, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'RF In',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Msg Out',
        direction: 'output',
        side: 'right',
        domain: 'baseband',
      },
    ],
    parameters: [
      {
        id: 'rcTimeConstantMs',
        label: 'RC Time Constant (τ)',
        type: 'number',
        defaultValue: 4.0,
        min: 0.5,
        max: 30.0,
        step: 0.5,
        precision: 1,
        unit: 'ms',
        description: 'Choose 1/fc ≪ RC ≪ 1/W to avoid diagonal clipping or ripple.',
        validation: { required: true, min: 0.5, max: 30.0 },
      },
      {
        id: 'diodeDropV',
        label: 'Diode Forward Drop',
        type: 'number',
        defaultValue: 0.0,
        min: 0.0,
        max: 1.0,
        step: 0.05,
        precision: 2,
        unit: 'V',
        validation: { min: 0.0, max: 1.0 },
      },
      {
        id: 'removeDc',
        label: 'DC Blocking Capacitor',
        type: 'boolean',
        defaultValue: true,
      },
    ],
    metadata: {
      role: 'Non-coherent AM demodulator',
      implementationStatus: 'foundation',
      tags: ['processing', 'demodulator', 'envelope', 'detector', 'am', 'rc', 'receiver'],
    },
  },
  {
    type: 'coherent-demodulator',
    category: 'processing',
    displayName: 'Coherent Detector',
    shortName: 'Sync Dem',
    symbolCode: 'PROC_COH',
    description: 'Product detector with local oscillator and LPF for DSB-SC and SSB recovery.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'rf-in',
        name: 'RF In',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'lo-in',
        name: 'LO In',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        description: 'Optional external local oscillator input (uses internal LO when unconnected).',
        required: false,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'baseband',
      },
    ],
    parameters: [
      {
        id: 'loFreqHz',
        label: 'Local Oscillator Freq',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 20000,
        step: 10,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 100, max: 20000 },
      },
      {
        id: 'loPhaseDeg',
        label: 'LO Phase Error',
        type: 'number',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 5,
        precision: 0,
        unit: 'deg',
        description: 'Phase mismatch Δφ attenuates output by cos(Δφ).',
        validation: { min: -180, max: 180 },
      },
      {
        id: 'lpfCutoffHz',
        label: 'Post-Detection LPF',
        type: 'number',
        defaultValue: 250,
        min: 20,
        max: 5000,
        step: 10,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 20, max: 5000 },
      },
    ],
    metadata: {
      role: 'Synchronous demodulator',
      implementationStatus: 'foundation',
      tags: ['processing', 'demodulator', 'coherent', 'synchronous', 'dsb-sc', 'ssb', 'receiver'],
    },
  },

  // ── Channels ──────────────────────────────────────────────────────
  {
    type: 'awgn-channel',
    category: 'channels',
    displayName: 'AWGN Channel',
    shortName: 'AWGN',
    symbolCode: 'CH_AWGN',
    description: 'Adds zero-mean additive white Gaussian noise at a configurable SNR.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'Tx In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Rx Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
      },
    ],
    parameters: [
      {
        id: 'snrDb',
        label: 'Target SNR',
        type: 'number',
        defaultValue: 18,
        min: -10,
        max: 40,
        step: 1,
        precision: 0,
        unit: 'dB',
        description: 'Signal-to-noise power ratio within channel bandwidth.',
        validation: { required: true, min: -10, max: 40 },
      },
      {
        id: 'noiseBandwidthHz',
        label: 'Noise Bandwidth',
        type: 'number',
        defaultValue: 1000,
        min: 50,
        max: 20000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 50, max: 20000 },
      },
      {
        id: 'bandwidthLimited',
        label: 'Bandwidth-Limited Noise',
        type: 'boolean',
        defaultValue: false,
        description:
          'When enabled, filters generated white Gaussian noise with a 4th-order Butterworth LPF at Noise Bandwidth and rescales in-band variance to Target SNR.',
      },
      {
        id: 'noiseSeed',
        label: 'RNG Seed',
        type: 'text',
        defaultValue: '42',
        placeholder: 'Digits only (e.g. 42)',
        description: 'Deterministic numeric seed for reproducible noise trials.',
        validation: {
          required: true,
          pattern: '^[0-9]+$',
          patternMessage: 'Enter a non-negative whole number seed.',
        },
      },
    ],
    metadata: {
      role: 'Additive noise channel',
      implementationStatus: 'foundation',
      tags: ['channel', 'awgn', 'noise', 'snr', 'gaussian', 'thermal'],
    },
  },
  {
    type: 'attenuator-channel',
    category: 'channels',
    displayName: 'Path Attenuator',
    shortName: 'Attenuator',
    symbolCode: 'CH_ATTN',
    description: 'Models bulk propagation path loss (dB) and fixed link delay (ms).',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
      },
    ],
    parameters: [
      {
        id: 'attenuationDb',
        label: 'Path Loss',
        type: 'number',
        defaultValue: 10,
        min: 0,
        max: 60,
        step: 1,
        precision: 0,
        unit: 'dB',
        validation: { required: true, min: 0, max: 60 },
      },
      {
        id: 'delayMs',
        label: 'Propagation Delay',
        type: 'number',
        defaultValue: 2.0,
        min: 0,
        max: 50,
        step: 0.5,
        precision: 1,
        unit: 'ms',
        validation: { min: 0, max: 50 },
      },
    ],
    metadata: {
      role: 'Loss and delay channel',
      implementationStatus: 'foundation',
      tags: ['channel', 'attenuation', 'loss', 'delay', 'path loss', 'fspl'],
    },
  },

  // ── Measurement Instruments ───────────────────────────────────────
  {
    type: 'oscilloscope',
    category: 'measurement',
    displayName: 'Oscilloscope',
    shortName: 'Scope',
    symbolCode: 'INST_SCOPE',
    description: 'Dual-channel time-domain waveform probe instrument.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'ch1',
        name: 'CH1',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Primary voltage probe channel.',
        required: true,
        maxConnections: 1,
      },
      {
        id: 'ch2',
        name: 'CH2',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Optional secondary reference probe channel.',
        required: false,
        maxConnections: 1,
      },
    ],
    parameters: [
      {
        id: 'timebaseMsPerDiv',
        label: 'Timebase',
        type: 'number',
        defaultValue: 5.0,
        min: 0.5,
        max: 50.0,
        step: 0.5,
        precision: 1,
        unit: 'ms/div',
        validation: { required: true, min: 0.5, max: 50.0 },
      },
      {
        id: 'verticalVPerDiv',
        label: 'Vertical Scale',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 10.0,
        step: 0.1,
        precision: 1,
        unit: 'V/div',
        validation: { required: true, min: 0.1, max: 10.0 },
      },
      {
        id: 'triggerMode',
        label: 'Trigger Mode',
        type: 'select',
        defaultValue: 'rising',
        options: [
          { value: 'rising', label: 'Rising edge' },
          { value: 'falling', label: 'Falling edge' },
          { value: 'auto', label: 'Auto free-run' },
        ],
      },
    ],
    metadata: {
      role: 'Time-domain instrument',
      implementationStatus: 'foundation',
      tags: ['measurement', 'instrument', 'oscilloscope', 'scope', 'time', 'probe'],
    },
  },
  {
    type: 'spectrum-analyzer',
    category: 'measurement',
    displayName: 'Spectrum Analyzer',
    shortName: 'FFT Spec',
    symbolCode: 'INST_SPEC',
    description: 'Single-sided FFT magnitude spectrum and occupied-bandwidth analyzer.',
    defaultDimensions: { width: 184, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'RF In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Signal input to analyze in frequency domain.',
        required: true,
        maxConnections: 1,
      },
    ],
    parameters: [
      {
        id: 'spanHz',
        label: 'Frequency Span',
        type: 'number',
        defaultValue: 2000,
        min: 200,
        max: 20000,
        step: 100,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 200, max: 20000 },
      },
      {
        id: 'rbwHz',
        label: 'Resolution BW',
        type: 'number',
        defaultValue: 20,
        min: 1,
        max: 200,
        step: 1,
        precision: 0,
        unit: 'Hz',
        validation: { required: true, min: 1, max: 200 },
      },
      {
        id: 'windowFunction',
        label: 'Window',
        type: 'select',
        defaultValue: 'hann',
        options: [
          { value: 'hann', label: 'Hann' },
          { value: 'hamming', label: 'Hamming' },
          { value: 'rectangular', label: 'Rectangular' },
        ],
      },
      {
        id: 'displayScale',
        label: 'Vertical Scale',
        type: 'select',
        defaultValue: 'db',
        options: [
          { value: 'db', label: 'Logarithmic (dB)' },
          { value: 'linear', label: 'Linear (V)' },
        ],
      },
    ],
    metadata: {
      role: 'Frequency-domain instrument',
      implementationStatus: 'foundation',
      tags: ['measurement', 'instrument', 'spectrum', 'analyzer', 'fft', 'frequency', 'bandwidth'],
    },
  },
];

const RAW_VIRTUAL_COMPONENT_DEFINITIONS: VirtualComponentDefinition[] = VIRTUAL_COMPONENT_DEFINITIONS_DATA;

export const VIRTUAL_COMPONENT_DEFINITIONS: VirtualComponentDefinition[] =
  RAW_VIRTUAL_COMPONENT_DEFINITIONS.map((def) => {
    const education = COMPONENT_EDUCATION_BY_TYPE[def.type];
    return education ? { ...def, education } : def;
  });

const DEFINITION_MAP = new Map<string, VirtualComponentDefinition>(
  VIRTUAL_COMPONENT_DEFINITIONS.map((def) => [def.type, def])
);

export function getComponentDefinition(type: string): VirtualComponentDefinition | undefined {
  return DEFINITION_MAP.get(type);
}

export function getComponentsByCategory(
  category: VirtualLabCategory | 'all'
): VirtualComponentDefinition[] {
  if (category === 'all') return VIRTUAL_COMPONENT_DEFINITIONS;
  return VIRTUAL_COMPONENT_DEFINITIONS.filter((def) => def.category === category);
}

export function getCategoryMeta(category: VirtualLabCategory): VirtualCategoryMeta {
  return (
    VIRTUAL_LAB_CATEGORIES.find((meta) => meta.id === category) ?? VIRTUAL_LAB_CATEGORIES[0]
  );
}

export function buildDefaultParams(
  definition: VirtualComponentDefinition
): Record<string, VirtualParameterValue> {
  const params: Record<string, VirtualParameterValue> = {};
  for (const param of definition.parameters) {
    params[param.id] = param.defaultValue;
  }
  return params;
}

export function validateParameterValue(
  param: VirtualParameterDef,
  value: VirtualParameterValue
): ParameterValidationResult {
  const rule = param.validation;

  if (param.type === 'number') {
    const num = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(num)) {
      return { valid: false, message: `${param.label} must be a finite number.` };
    }
    const minBound = rule?.min ?? param.min;
    const maxBound = rule?.max ?? param.max;
    if (minBound !== undefined && num < minBound) {
      return {
        valid: false,
        message:
          rule?.customMessage ??
          `${param.label} must be at least ${minBound}${param.unit ? ` ${param.unit}` : ''}.`,
      };
    }
    if (maxBound !== undefined && num > maxBound) {
      return {
        valid: false,
        message:
          rule?.customMessage ??
          `${param.label} must be at most ${maxBound}${param.unit ? ` ${param.unit}` : ''}.`,
      };
    }
    if (rule?.integer && !Number.isInteger(num)) {
      return { valid: false, message: `${param.label} must be a whole number.` };
    }
    return { valid: true };
  }

  if (param.type === 'text') {
    const str = String(value ?? '').trim();
    if (rule?.required && str.length === 0) {
      return { valid: false, message: `${param.label} is required.` };
    }
    if (rule?.pattern && str.length > 0) {
      const re = new RegExp(rule.pattern);
      if (!re.test(str)) {
        return {
          valid: false,
          message: rule.patternMessage ?? `${param.label} format is invalid.`,
        };
      }
    }
    return { valid: true };
  }

  if (param.type === 'select') {
    const str = String(value ?? '');
    if (rule?.required && str.length === 0) {
      return { valid: false, message: `${param.label} is required.` };
    }
    if (param.options && param.options.length > 0) {
      const allowed = param.options.some((opt) => opt.value === str);
      if (!allowed) {
        return { valid: false, message: `Invalid selection for ${param.label}.` };
      }
    }
    return { valid: true };
  }

  return { valid: true };
}

export function validateComponentParams(
  definition: VirtualComponentDefinition,
  params: Record<string, VirtualParameterValue>
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const param of definition.parameters) {
    const result = validateParameterValue(param, params[param.id] ?? param.defaultValue);
    if (!result.valid && result.message) {
      errors[param.id] = result.message;
    }
  }
  return errors;
}

export function filterComponentDefinitions(
  query: string,
  category: VirtualLabCategory | 'all'
): VirtualComponentDefinition[] {
  const scoped = getComponentsByCategory(category);
  const q = query.trim().toLowerCase();
  if (!q) return scoped;
  return scoped.filter((def) => {
    return (
      def.displayName.toLowerCase().includes(q) ||
      def.shortName.toLowerCase().includes(q) ||
      def.type.toLowerCase().includes(q) ||
      def.description.toLowerCase().includes(q) ||
      def.category.toLowerCase().includes(q) ||
      def.symbolCode.toLowerCase().includes(q) ||
      def.metadata.role.toLowerCase().includes(q) ||
      def.metadata.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });
}

/**
 * Single source of truth for analog signal-domain compatibility between
 * a source output terminal and a destination input terminal.
 */
export function areSignalDomainsCompatible(
  sourceDomain: TerminalSignalDomain,
  targetDomain: TerminalSignalDomain
): boolean {
  if (sourceDomain === 'control' || targetDomain === 'control') {
    return sourceDomain === 'control' && targetDomain === 'control';
  }
  if (sourceDomain === 'any' || targetDomain === 'any') {
    return true;
  }
  return sourceDomain === targetDomain;
}

/**
 * Resolves the effective signal domain carried along a valid connection.
 */
export function resolveConnectionDomain(
  sourceDomain: TerminalSignalDomain,
  targetDomain: TerminalSignalDomain
): TerminalSignalDomain {
  if (sourceDomain === 'any' && targetDomain !== 'any') return targetDomain;
  return sourceDomain;
}

/**
 * Effective connection capacity for a terminal.
 * Inputs default to single-driver (1); outputs allow unlimited fan-out (Infinity).
 */
export function getTerminalMaxConnections(terminal: VirtualTerminalDef): number {
  if (typeof terminal.maxConnections === 'number') {
    return terminal.maxConnections;
  }
  return terminal.direction === 'input' ? 1 : Number.POSITIVE_INFINITY;
}
