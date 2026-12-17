import type { ChapterModule } from '../../types/curriculum';
import {
  topic5DpcmAndDm,
  topic5LineCoding,
  topic5Pcm,
  topic5Quantization,
  topic5Sampling,
} from './chapter5DigitalBaseband';
import {
  topic5Ask,
  topic5Comparative,
  topic5Fsk,
  topic5Psk,
  topic5Qam,
} from './chapter5DigitalPassband';

export const chapter5DigitalMod: ChapterModule = {
  id: 'dc-ch5',
  subjectId: 'digital-communications',
  number: 5,
  slug: 'digital-signal-and-modulation',
  title: 'Digital Signal & Modulation',
  subtitle: 'Sampling, quantization, PCM, DPCM, delta modulation, line coding, ASK, FSK, PSK, QPSK, QAM & constellations',
  status: 'published',
  version: '2.0.0',
  milestone: 'Milestone 4 Core',
  difficulty: 'intermediate',
  description:
    'Bridge analog waveforms to digital bitstreams via Nyquist sampling, uniform/companded quantization, PCM/DPCM/Delta Modulation, baseband line coding, and passband digital constellations (ASK, FSK, BPSK, QPSK, M-PSK, M-QAM).',
  prerequisites: ['Chapters 1–4', 'Fourier spectra, I/Q orthogonality & AWGN SNR'],
  objectives: [
    {
      id: 'ch5-obj-1',
      code: 'LO-5.1',
      statement: 'Analyze sampling, aliasing, and quantization SNR in PCM, DPCM, and Delta Modulation systems.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-obj-2',
      code: 'LO-5.2',
      statement: 'Represent binary and M-ary digital modulation (ASK, FSK, PSK, QPSK, QAM) on 2D signal-space constellations.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-obj-3',
      code: 'LO-5.3',
      statement: 'Evaluate baseband line coding waveforms (NRZ, RZ, Manchester, AMI, Pseudoternary) across DC wander, clock sync, and PSD.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-obj-4',
      code: 'LO-5.4',
      statement: 'Compare digital modulation schemes consistently across spectral efficiency, symbol rate, Eb/N0 AWGN BER, and receiver complexity.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    topic5Sampling.title,
    topic5Quantization.title,
    topic5Pcm.title,
    topic5DpcmAndDm.title,
    topic5LineCoding.title,
    topic5Ask.title,
    topic5Fsk.title,
    topic5Psk.title,
    topic5Qam.title,
    topic5Comparative.title,
  ],
  topics: [
    topic5Sampling,
    topic5Quantization,
    topic5Pcm,
    topic5DpcmAndDm,
    topic5LineCoding,
    topic5Ask,
    topic5Fsk,
    topic5Psk,
    topic5Qam,
    topic5Comparative,
  ],
};

export const chapter6DigitalRx: ChapterModule = {
  id: 'dc-ch6',
  subjectId: 'digital-communications',
  number: 6,
  slug: 'digital-reception-demodulation-performance',
  title: 'Digital Reception: Demodulation & Performance',
  subtitle: 'Matched filters, correlation receivers, coherent & noncoherent detection, BER, eye diagrams & synchronization',
  status: 'planned',
  version: '0.1.0',
  milestone: 'Milestone 4 — Planned Expansion',
  difficulty: 'advanced',
  description:
    'Design optimal digital receivers maximizing output SNR via matched filtering, evaluate probability of bit error Pb vs. Eb/N0, and diagnose ISI via eye diagrams.',
  prerequisites: ['Chapter 4: AWGN & SNR', 'Chapter 5: Digital Modulation'],
  objectives: [
    {
      id: 'ch6-obj-1',
      code: 'LO-6.1',
      statement: 'Derive the impulse response of an optimal matched filter and relate it to correlation receivers.',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch6-obj-2',
      code: 'LO-6.2',
      statement: 'Compute Q-function Bit Error Rate curves across coherent and noncoherent receivers.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Matched Filters & Correlation Receivers',
    'Coherent vs. Noncoherent Detection',
    'Probability of Error & BER vs. Eb/N0 Curves',
    'Eye Diagrams, Intersymbol Interference & Timing Sync',
  ],
  topics: [],
};

export const chapter7Networks: ChapterModule = {
  id: 'dc-ch7',
  subjectId: 'digital-communications',
  number: 7,
  slug: 'communication-networks-and-modern-systems',
  title: 'Communication Networks & Modern Systems',
  subtitle: 'Network architectures, topologies, multiplexing, cellular systems, OFDM, MIMO, 4G & 5G',
  status: 'planned',
  version: '0.1.0',
  milestone: 'Milestone 4 — Planned Expansion',
  difficulty: 'advanced',
  description:
    'Connect physical-layer modulation to multi-user wireless networks: FDM/TDM/CDMA multiplexing, cellular frequency reuse, orthogonal frequency-division multiplexing (OFDM), and MIMO spatial multiplexing.',
  prerequisites: ['Chapters 1–6'],
  objectives: [
    {
      id: 'ch7-obj-1',
      code: 'LO-7.1',
      statement: 'Explain orthogonality in OFDM subcarriers and cyclic prefix protection against multipath delay spread.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch7-obj-2',
      code: 'LO-7.2',
      statement: 'Analyze spatial diversity and capacity scaling in MIMO cellular architectures (4G LTE / 5G NR).',
      bloomLevel: 'analyze',
    },
  ],
  topicTitles: [
    'Network Topologies & Layered Architectures',
    'Multiplexing (FDM, TDM, CDMA) & Cellular Reuse',
    'OFDM & Cyclic Prefix Multipath Mitigation',
    'MIMO Spatial Diversity & 4G/5G Systems',
  ],
  topics: [],
};
