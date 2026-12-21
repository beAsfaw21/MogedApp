import type {
  VirtualCategoryMeta,
  VirtualComponentDefinition,
  VirtualLabCategory,
  VirtualParameterValue,
} from '../../types/virtualLab';

/**
 * Category metadata for the Virtual Lab equipment library.
 * Prepared for all five core communications laboratory domains.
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
    description: 'Analog and angle modulation stages.',
  },
  {
    id: 'processing',
    label: 'Processing',
    shortLabel: 'Processing',
    description: 'Filtering, amplification, and signal conditioning blocks.',
  },
  {
    id: 'channels',
    label: 'Channels',
    shortLabel: 'Channels',
    description: 'Noise, attenuation, and propagation media models.',
  },
  {
    id: 'measurement',
    label: 'Measurement',
    shortLabel: 'Instruments',
    description: 'Time-domain and spectral analysis instruments.',
  },
];

/**
 * Representative starter library (2 blocks per category) to validate the
 * Virtual Lab workspace architecture prior to implementing the full equipment
 * catalog and signal solver.
 *
 * Strictly pure data: no JSX, icons, or rendering code belongs here.
 */
export const VIRTUAL_COMPONENT_DEFINITIONS: VirtualComponentDefinition[] = [
  // Signal Sources
  {
    type: 'sine-source',
    category: 'sources',
    displayName: 'Signal Generator',
    shortName: 'Sig Gen',
    symbolCode: 'SRC_WAVE',
    description: 'Generates a configurable baseband message waveform m(t).',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'baseband',
        description: 'Baseband message output m(t).',
      },
    ],
    parameters: [
      {
        id: 'waveform',
        label: 'Waveform',
        type: 'select',
        defaultValue: 'sine',
        options: [
          { value: 'sine', label: 'Sine wave' },
          { value: 'cosine', label: 'Cosine wave' },
          { value: 'square', label: 'Square wave' },
          { value: 'triangle', label: 'Triangle wave' },
        ],
        description: 'Periodic shape of the baseband test signal.',
      },
      {
        id: 'frequencyHz',
        label: 'Frequency',
        type: 'number',
        defaultValue: 50,
        min: 1,
        max: 500,
        step: 1,
        precision: 0,
        unit: 'Hz',
        description: 'Fundamental message frequency fm.',
      },
      {
        id: 'amplitudeV',
        label: 'Amplitude',
        type: 'number',
        defaultValue: 1.0,
        min: 0.1,
        max: 5.0,
        step: 0.1,
        precision: 1,
        unit: 'V',
        description: 'Peak voltage of the generated message signal.',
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
      },
    ],
    metadata: {
      role: 'Transmitter input source',
      implementationStatus: 'foundation',
      tags: ['source', 'baseband', 'oscillator', 'tone', 'sine', 'message'],
    },
  },
  {
    type: 'carrier-oscillator',
    category: 'sources',
    displayName: 'Carrier Oscillator',
    shortName: 'Carrier LO',
    symbolCode: 'SRC_CARR',
    description: 'Provides a high-frequency sinusoidal carrier c(t) for modulation.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'out',
        name: 'Carrier',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Reference carrier output c(t).',
      },
    ],
    parameters: [
      {
        id: 'carrierFreqHz',
        label: 'Carrier Frequency',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 10000,
        step: 50,
        precision: 0,
        unit: 'Hz',
        description: 'Nominal carrier center frequency fc.',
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
      },
    ],
    metadata: {
      role: 'Reference carrier source',
      implementationStatus: 'foundation',
      tags: ['source', 'carrier', 'lo', 'rf', 'oscillator'],
    },
  },

  // Modulation
  {
    type: 'am-modulator',
    category: 'modulation',
    displayName: 'AM Modulator',
    shortName: 'AM Mod',
    symbolCode: 'MOD_AM',
    description: 'Combines a baseband message with a carrier to form an AM or DSB-SC envelope.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband message signal input m(t).',
      },
      {
        id: 'carrier-in',
        name: 'Carr',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        description: 'Carrier oscillator input c(t).',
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
        id: 'variant',
        label: 'Scheme',
        type: 'select',
        defaultValue: 'dsb-lc',
        options: [
          { value: 'dsb-lc', label: 'Conventional AM (DSB-LC)' },
          { value: 'dsb-sc', label: 'Suppressed Carrier (DSB-SC)' },
        ],
      },
      {
        id: 'modulationIndex',
        label: 'Modulation Index',
        type: 'number',
        defaultValue: 0.7,
        min: 0.1,
        max: 1.5,
        step: 0.05,
        precision: 2,
        description: 'Ratio ka · max|m(t)| controlling envelope depth.',
      },
      {
        id: 'includeDcCarrier',
        label: 'Inject Carrier Tone',
        type: 'boolean',
        defaultValue: true,
        description: 'Include unmodulated carrier component for envelope detection.',
      },
    ],
    metadata: {
      role: 'Transmitter modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'am', 'dsb-sc', 'envelope', 'transmitter'],
    },
  },
  {
    type: 'fm-modulator',
    category: 'modulation',
    displayName: 'FM Modulator',
    shortName: 'FM Mod',
    symbolCode: 'MOD_FM',
    description: 'Modulates instantaneous carrier frequency proportionally to the input signal.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'message-in',
        name: 'Msg',
        direction: 'input',
        side: 'left',
        domain: 'baseband',
        description: 'Baseband modulating signal m(t).',
      },
      {
        id: 'carrier-in',
        name: 'Carr',
        direction: 'input',
        side: 'left',
        domain: 'passband',
        description: 'Unmodulated carrier input c(t).',
      },
      {
        id: 'rf-out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'passband',
        description: 'Frequency-modulated output s(t).',
      },
    ],
    parameters: [
      {
        id: 'freqSensitivityHzPerV',
        label: 'Frequency Sensitivity',
        type: 'number',
        defaultValue: 150,
        min: 10,
        max: 1000,
        step: 10,
        precision: 0,
        unit: 'Hz/V',
        description: 'Sensitivity constant kf mapping volts to frequency shift.',
      },
      {
        id: 'deviationLimitHz',
        label: 'Max Deviation',
        type: 'number',
        defaultValue: 300,
        min: 20,
        max: 2500,
        step: 10,
        precision: 0,
        unit: 'Hz',
      },
    ],
    metadata: {
      role: 'Angle modulator',
      implementationStatus: 'foundation',
      tags: ['modulation', 'fm', 'angle', 'vco', 'deviation'],
    },
  },

  // Processing
  {
    type: 'lowpass-filter',
    category: 'processing',
    displayName: 'Low-Pass Filter',
    shortName: 'LPF',
    symbolCode: 'PROC_LPF',
    description: 'Attenuates spectral components above the configured cutoff frequency.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Unfiltered signal input.',
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
        description: 'Band-limited signal output.',
      },
    ],
    parameters: [
      {
        id: 'cutoffHz',
        label: 'Cutoff Frequency',
        type: 'number',
        defaultValue: 250,
        min: 10,
        max: 5000,
        step: 10,
        precision: 0,
        unit: 'Hz',
        description: 'Nominal -3 dB corner frequency.',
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
      },
      {
        id: 'topology',
        label: 'Response Type',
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
      role: 'Frequency-selective filter',
      implementationStatus: 'foundation',
      tags: ['processing', 'filter', 'lpf', 'bandwidth', 'conditioning'],
    },
  },
  {
    type: 'gain-stage',
    category: 'processing',
    displayName: 'Gain Stage',
    shortName: 'Amplifier',
    symbolCode: 'PROC_AMP',
    description: 'Scales signal amplitude linearly or in decibels with optional phase inversion.',
    defaultDimensions: { width: 172, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Signal input terminal.',
      },
      {
        id: 'out',
        name: 'Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
        description: 'Amplified signal output terminal.',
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
      },
      {
        id: 'invertPolarity',
        label: 'Invert Polarity (180°)',
        type: 'boolean',
        defaultValue: false,
      },
    ],
    metadata: {
      role: 'Linear scaling block',
      implementationStatus: 'foundation',
      tags: ['processing', 'amplifier', 'gain', 'scaling'],
    },
  },

  // Channels
  {
    type: 'awgn-channel',
    category: 'channels',
    displayName: 'AWGN Channel',
    shortName: 'AWGN',
    symbolCode: 'CH_AWGN',
    description: 'Adds white Gaussian noise parameterized by target signal-to-noise ratio.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'Tx In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Transmitted signal entering the noisy channel.',
      },
      {
        id: 'out',
        name: 'Rx Out',
        direction: 'output',
        side: 'right',
        domain: 'any',
        description: 'Received signal with additive Gaussian noise.',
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
        description: 'Signal-to-noise power ratio across channel bandwidth.',
      },
      {
        id: 'noiseBandwidthHz',
        label: 'Noise Bandwidth',
        type: 'number',
        defaultValue: 1000,
        min: 100,
        max: 10000,
        step: 100,
        precision: 0,
        unit: 'Hz',
      },
      {
        id: 'noiseSeed',
        label: 'RNG Seed',
        type: 'text',
        defaultValue: '42',
        placeholder: 'Numeric seed',
        description: 'Deterministic seed placeholder for repeatable trials.',
      },
    ],
    metadata: {
      role: 'Additive noise channel',
      implementationStatus: 'foundation',
      tags: ['channel', 'awgn', 'noise', 'snr', 'gaussian'],
    },
  },
  {
    type: 'attenuator-channel',
    category: 'channels',
    displayName: 'Path Attenuator',
    shortName: 'Attenuator',
    symbolCode: 'CH_ATTN',
    description: 'Models bulk link loss and fixed phase delay between transmitter and receiver.',
    defaultDimensions: { width: 176, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'In',
        direction: 'input',
        side: 'left',
        domain: 'any',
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
      },
    ],
    metadata: {
      role: 'Loss and delay medium',
      implementationStatus: 'foundation',
      tags: ['channel', 'attenuation', 'loss', 'delay', 'path'],
    },
  },

  // Measurement Instruments
  {
    type: 'oscilloscope',
    category: 'measurement',
    displayName: 'Oscilloscope',
    shortName: 'Scope',
    symbolCode: 'INST_SCOPE',
    description: 'Dual-channel time-domain probe instrument for observing signal waveforms.',
    defaultDimensions: { width: 184, height: 104 },
    terminals: [
      {
        id: 'ch1',
        name: 'CH1',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Primary voltage probe channel.',
      },
      {
        id: 'ch2',
        name: 'CH2',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Secondary reference probe channel.',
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
      tags: ['measurement', 'instrument', 'oscilloscope', 'time', 'probe'],
    },
  },
  {
    type: 'spectrum-analyzer',
    category: 'measurement',
    displayName: 'Spectrum Analyzer',
    shortName: 'FFT Spec',
    symbolCode: 'INST_SPEC',
    description: 'Inspects single-sided magnitude spectrum and occupied bandwidth.',
    defaultDimensions: { width: 184, height: 88 },
    terminals: [
      {
        id: 'in',
        name: 'RF In',
        direction: 'input',
        side: 'left',
        domain: 'any',
        description: 'Signal input to be transformed via FFT.',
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
    ],
    metadata: {
      role: 'Frequency-domain instrument',
      implementationStatus: 'foundation',
      tags: ['measurement', 'instrument', 'spectrum', 'fft', 'frequency', 'bandwidth'],
    },
  },
];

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
      def.description.toLowerCase().includes(q) ||
      def.category.toLowerCase().includes(q) ||
      def.symbolCode.toLowerCase().includes(q) ||
      def.metadata.role.toLowerCase().includes(q) ||
      def.metadata.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });
}
