import type {
  ExperimentCategory,
  ExperimentCategoryMeta,
  VirtualLabExperimentDefinition,
} from '../../../types/virtualLabExperiments';
import { ANALOG_EXPERIMENTS_PART_1 } from './analogExperimentsPart1';
import { ANALOG_EXPERIMENTS_PART_2 } from './analogExperimentsPart2';

export const EXPERIMENT_CATEGORIES: readonly ExperimentCategoryMeta[] = [
  {
    id: 'fundamentals',
    label: 'Signal Fundamentals',
    shortLabel: 'Fundamentals',
    description: 'Time/frequency measurement, RMS power, and FFT calibration.',
  },
  {
    id: 'amplitude-modulation',
    label: 'Amplitude Modulation',
    shortLabel: 'AM / DSB / SSB',
    description: 'Linear modulation, carrier efficiency, coherent and envelope detection.',
  },
  {
    id: 'angle-modulation',
    label: 'Angle Modulation',
    shortLabel: 'FM',
    description: 'Constant-envelope FM, Bessel sidebands, and Carson’s bandwidth rule.',
  },
  {
    id: 'noise-and-channels',
    label: 'Noise & Channels',
    shortLabel: 'Noise / SNR',
    description: 'AWGN injection, noise floors, and filter processing gain.',
  },
  {
    id: 'filtering',
    label: 'Analog Filtering',
    shortLabel: 'Filtering',
    description: 'Butterworth frequency response, roll-off slope, and causal transients.',
  },
] as const;

export const VIRTUAL_LAB_EXPERIMENTS: readonly VirtualLabExperimentDefinition[] = [
  ...ANALOG_EXPERIMENTS_PART_1,
  ...ANALOG_EXPERIMENTS_PART_2,
];

const EXPERIMENT_MAP = new Map<string, VirtualLabExperimentDefinition>(
  VIRTUAL_LAB_EXPERIMENTS.map((exp) => [exp.id, exp])
);

export function getExperimentById(id: string): VirtualLabExperimentDefinition | undefined {
  return EXPERIMENT_MAP.get(id);
}

export function getExperimentsByCategory(
  category: ExperimentCategory | 'all'
): readonly VirtualLabExperimentDefinition[] {
  if (category === 'all') return VIRTUAL_LAB_EXPERIMENTS;
  return VIRTUAL_LAB_EXPERIMENTS.filter((exp) => exp.category === category);
}

export function getExperimentCategoryMeta(
  category: ExperimentCategory
): ExperimentCategoryMeta {
  return (
    EXPERIMENT_CATEGORIES.find((meta) => meta.id === category) ??
    EXPERIMENT_CATEGORIES[0]
  );
}
