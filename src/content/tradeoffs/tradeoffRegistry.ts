import type { EngineeringComparisonModule } from '../../types/tradeoff';
import { chapters1And2Tradeoffs } from './ch1Ch2Tradeoffs';
import { chapters3And4Tradeoffs } from './ch3Ch4Tradeoffs';

/**
 * Expandable Registry for Engineering Trade-off Lab comparisons.
 * Future Chapters 5-7 (PCM vs DM, BPSK vs FSK vs QAM, Matched Filter vs Noncoherent,
 * OFDM vs Single-Carrier, MIMO diversity vs multiplexing) can be appended here
 * once their validated chapter syllabus modules are published.
 */
const TRADEOFF_REGISTRY: EngineeringComparisonModule[] = [
  ...chapters1And2Tradeoffs,
  ...chapters3And4Tradeoffs,
];

export const FUTURE_TRADEOFF_ROADMAP = [
  {
    chapterId: 'dc-ch5',
    chapterNumber: 5,
    title: 'Digital Signals & Digital Modulation (Planned)',
    plannedComparisons: [
      'PCM vs. DPCM vs. Delta Modulation (bitrate vs. quantization SNR)',
      'NRZ vs. RZ vs. Manchester Line Coding (DC wander vs. clocking bandwidth)',
      'ASK vs. FSK vs. BPSK vs. M-QAM (spectral efficiency vs. Eb/N0 energy efficiency)',
    ],
  },
  {
    chapterId: 'dc-ch6',
    chapterNumber: 6,
    title: 'Digital Reception & Performance (Planned)',
    plannedComparisons: [
      'Matched Filter vs. Standard Low-Pass Filter (SNR maximization vs. ISI)',
      'Coherent BPSK vs. Differential DPSK vs. Noncoherent FSK (BER vs. carrier recovery)',
    ],
  },
  {
    chapterId: 'dc-ch7',
    chapterNumber: 7,
    title: 'Communication Networks & Modern Systems (Planned)',
    plannedComparisons: [
      'FDM vs. TDM vs. CDMA (guard bands vs. synchronization vs. near-far power control)',
      'OFDM with Cyclic Prefix vs. Single-Carrier Equalization (multipath vs. PAPR)',
    ],
  },
];

export function getAllTradeoffs(): EngineeringComparisonModule[] {
  return TRADEOFF_REGISTRY;
}

export function getTradeoffsByChapterId(chapterId: string): EngineeringComparisonModule[] {
  return TRADEOFF_REGISTRY.filter((cmp) => cmp.chapterId === chapterId);
}

export function getTradeoffsByTopicId(topicId: string): EngineeringComparisonModule[] {
  return TRADEOFF_REGISTRY.filter((cmp) => cmp.topicIds.includes(topicId));
}

export function getTradeoffById(id: string): EngineeringComparisonModule | undefined {
  return TRADEOFF_REGISTRY.find((cmp) => cmp.id === id);
}
