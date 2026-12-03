import type { ChapterModule } from '../../types/curriculum';

export const chapter5DigitalMod: ChapterModule = {
  id: 'dc-ch5',
  subjectId: 'digital-communications',
  number: 5,
  slug: 'digital-signal-and-modulation',
  title: 'Digital Signal & Modulation',
  subtitle: 'Sampling, quantization, Pulse-Code Modulation (PCM), line coding, ASK, FSK, PSK, QPSK, and QAM constellations',
  status: 'planned',
  version: '0.1.0',
  milestone: 'Milestone 4 — Planned Expansion',
  difficulty: 'intermediate',
  description:
    'Learn how smooth analog signals become digital bits through Nyquist sampling, quantization, line coding, and digital constellation schemes such as BPSK, QPSK, and QAM.',
  prerequisites: ['Chapters 1–4', 'Fourier transform and Nyquist sampling basics'],
  objectives: [
    {
      id: 'ch5-obj-1',
      code: 'LO-5.1',
      statement: 'Analyze sampling rates, aliasing distortion, and quantization noise in Pulse-Code Modulation (PCM), DPCM, and Delta Modulation.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-obj-2',
      code: 'LO-5.2',
      statement: 'Map binary and multi-level digital modulation (ASK, FSK, PSK, QPSK, QAM) onto 2D I/Q constellation diagrams.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Sampling Theorem & Quantization (PCM, DPCM, DM)',
    'Baseband Line Coding & Power Spectral Density',
    'Binary Passband Modulation (ASK, FSK, BPSK)',
    'Quadrature Constellations (QPSK & M-QAM)',
  ],
  topics: [],
};

export const chapter6DigitalRx: ChapterModule = {
  id: 'dc-ch6',
  subjectId: 'digital-communications',
  number: 6,
  slug: 'digital-reception-demodulation-performance',
  title: 'Digital Reception: Demodulation & Performance',
  subtitle: 'Matched filters, correlation receivers, coherent vs. noncoherent detection, Bit Error Rate (BER), eye diagrams, and timing sync',
  status: 'planned',
  version: '0.1.0',
  milestone: 'Milestone 4 — Planned Expansion',
  difficulty: 'advanced',
  description:
    'Design digital receivers that maximize Signal-to-Noise Ratio (SNR) using matched filters, calculate Bit Error Rate (BER) against Eb/N0, and spot signal overlap using eye diagrams.',
  prerequisites: ['Chapter 4: Noise & SNR', 'Chapter 5: Digital Modulation'],
  objectives: [
    {
      id: 'ch6-obj-1',
      code: 'LO-6.1',
      statement: 'Derive the best matched filter impulse response and see how it works like a correlation receiver.',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch6-obj-2',
      code: 'LO-6.2',
      statement: 'Calculate Bit Error Rate (BER) using Q-function curves for coherent and noncoherent receivers.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Matched Filters & Correlation Receivers',
    'Coherent vs. Noncoherent Detection',
    'Bit Error Probability & BER vs. Eb/N0 Curves',
    'Eye Diagrams, Inter-Symbol Interference & Timing Sync',
  ],
  topics: [],
};

export const chapter7Networks: ChapterModule = {
  id: 'dc-ch7',
  subjectId: 'digital-communications',
  number: 7,
  slug: 'communication-networks-and-modern-systems',
  title: 'Communication Networks & Modern Systems',
  subtitle: 'Network topologies, multiplexing, cellular reuse, OFDM, MIMO, 4G, and 5G wireless links',
  status: 'planned',
  version: '0.1.0',
  milestone: 'Milestone 4 — Planned Expansion',
  difficulty: 'advanced',
  description:
    'Connect physical modulation to multi-user wireless networks, including frequency/time/code sharing (FDM, TDM, CDMA), cellular coverage, OFDM, and Multiple-Input Multiple-Output (MIMO) antennas.',
  prerequisites: ['Chapters 1–6'],
  objectives: [
    {
      id: 'ch7-obj-1',
      code: 'LO-7.1',
      statement: 'Explain how orthogonal OFDM subcarriers and a cyclic prefix protect signals from multipath echoes.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch7-obj-2',
      code: 'LO-7.2',
      statement: 'Analyze antenna diversity and speed gains in MIMO 4G LTE and 5G cellular networks.',
      bloomLevel: 'analyze',
    },
  ],
  topicTitles: [
    'Network Topologies & Layered Architectures',
    'Multiplexing (FDM, TDM, CDMA) & Cellular Reuse',
    'OFDM & Cyclic Prefix Echo Protection',
    'MIMO Spatial Diversity & 4G/5G Systems',
  ],
  topics: [],
};
