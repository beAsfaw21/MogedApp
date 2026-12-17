import type { ExternalLibraryCategory, ExternalLibraryResource } from '../types/curriculum';

export const EXTERNAL_LIBRARY_CATEGORIES: Array<{
  id: 'all' | ExternalLibraryCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Categories' },
  { id: 'textbooks', label: 'Textbooks & Reference' },
  { id: 'oer', label: 'Open Educational Resources' },
  { id: 'signal-processing', label: 'Signal Processing' },
  { id: 'mathematics', label: 'Mathematical References' },
  { id: 'standards', label: 'Engineering Standards' },
  { id: 'simulation-docs', label: 'Simulation & Lab Docs' },
];

export const externalLibraryResources: ExternalLibraryResource[] = [
  {
    id: 'ext-dspguide',
    title: "The Scientist and Engineer's Guide to Digital Signal Processing",
    category: 'textbooks',
    source: 'Steven W. Smith, Ph.D. (DSPGuide.com)',
    accessLabel: 'Free Full Online Textbook',
    relevantChapterOrTopic: 'Chapter 1 · Fourier Transform, Sampling & Convolution',
    description:
      'Beginner-friendly 34-chapter textbook explaining Fourier transforms, windowing, convolution, ADC quantization, and spectral analysis using clear physical intuition.',
    url: 'https://dspguide.com/',
    topics: ['Fourier Transform', 'Sampling', 'Quantization', 'Convolution', 'DSP'],
  },
  {
    id: 'ext-pysdr',
    title: 'PySDR: A Guide to SDR and DSP Using Python',
    category: 'textbooks',
    source: 'Dr. Marc Lichtman (PySDR.org)',
    accessLabel: 'Open-Access Interactive Textbook',
    relevantChapterOrTopic: 'Chapter 1 & Interactive Lab · I/Q Complex Envelope & SDR',
    description:
      'Accessible modern engineering guide linking I/Q complex baseband processing, FFT spectra, Hilbert filtering, and SDR receiver design.',
    url: 'https://pysdr.org/',
    topics: ['I/Q Representation', 'SDR', 'FFT', 'Complex Baseband', 'Filtering'],
  },
  {
    id: 'ext-wikibooks-ss',
    title: 'Signals and Systems — Open Reference Textbook',
    category: 'textbooks',
    source: 'Wikibooks Engineering Community',
    accessLabel: 'Open-Access Reference',
    relevantChapterOrTopic: 'Chapter 1 · Continuous & Discrete Signals, Fourier Series',
    description:
      'Structured academic reference covering continuous and discrete LTI systems, Fourier series, Fourier transforms, and bandwidth relationships.',
    url: 'https://en.wikibooks.org/wiki/Signals_and_Systems',
    topics: ['Signals', 'Fourier Series', 'Fourier Transform', 'LTI Systems'],
  },
  {
    id: 'ext-mit-6450',
    title: 'MIT 6.450: Principles of Digital Communications I',
    category: 'oer',
    source: 'MIT OpenCourseWare (Prof. Robert G. Gallager)',
    accessLabel: 'Open Courseware (Lecture Notes & Problem Sets)',
    relevantChapterOrTopic: 'Chapters 4–6 · AWGN Channels & Planned Digital Reception',
    description:
      'University lecture notes introducing signal spaces, passband communication, Gaussian noise modeling, and optimal receiver detection (planned Ch 5–6).',
    url: 'https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/',
    topics: ['Baseband', 'Passband', 'AWGN', 'Gaussian Noise', 'Detection'],
  },
  {
    id: 'ext-mit-6003',
    title: 'MIT 6.003: Signals and Systems',
    category: 'oer',
    source: 'MIT OpenCourseWare (Prof. Dennis Freeman)',
    accessLabel: 'Open Courseware (Notes & Videos)',
    relevantChapterOrTopic: 'Chapter 1 · Fourier Series, Transforms & Sampling Theorem',
    description:
      'Core undergraduate signals curriculum with lecture slides, worked problems, and solutions covering Fourier series, transforms, and sampling.',
    url: 'https://ocw.mit.edu/courses/6-003-signals-and-systems-fall-2011/',
    topics: ['Fourier Series', 'Fourier Transform', 'Sampling', 'LTI Systems'],
  },
  {
    id: 'ext-mit-res6007',
    title: 'MIT RES.6-007: Signals and Systems (Alan V. Oppenheim)',
    category: 'oer',
    source: 'MIT OpenCourseWare',
    accessLabel: 'Open Courseware (Video Lectures & Guide)',
    relevantChapterOrTopic: 'Chapters 1–2 · Fourier Analysis, Filtering & AM',
    description:
      'Classic undergraduate video lecture series covering continuous and discrete Fourier analysis, amplitude modulation, and filtering fundamentals.',
    url: 'https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/',
    topics: ['Amplitude Modulation', 'Fourier Analysis', 'Filtering'],
  },
  {
    id: 'ext-mit-oll',
    title: 'MIT Open Learning Library',
    category: 'oer',
    source: 'Massachusetts Institute of Technology',
    accessLabel: 'Free Interactive Course Portal',
    relevantChapterOrTopic: 'Prerequisites · Circuits, Signals & Applied Math',
    description:
      'Self-paced interactive engineering modules covering circuits, signals, and applied mathematics freely accessible without registration fees.',
    url: 'https://openlearninglibrary.mit.edu/',
    topics: ['Electrical Engineering', 'Circuits', 'Signals'],
  },
  {
    id: 'ext-nptel',
    title: 'NPTEL — Principles of Communication Systems & Digital Communications',
    category: 'oer',
    source: 'IIT Madras / IIT Kanpur / IIT Delhi (NPTEL)',
    accessLabel: 'Free University Lecture Portal',
    relevantChapterOrTopic: 'Chapters 2–4 · AM, DSB-SC, SSB, FM/PM & AWGN Noise',
    description:
      'Full university video lectures and transcripts covering AM, DSB-SC, SSB, VSB, FM/PM modulation, phase-locked loops, and receiver noise performance.',
    url: 'https://nptel.ac.in/',
    topics: ['AM', 'FM', 'PM', 'AWGN', 'Coherent Detection', 'PLL'],
  },
  {
    id: 'ext-keysight-an150',
    title: 'Application Note 150: Spectrum Analysis Basics',
    category: 'signal-processing',
    source: 'Keysight Technologies',
    accessLabel: 'Free Technical Application Note (PDF)',
    relevantChapterOrTopic: 'Chapters 2–4 · RF/IF Spectra, Sidebands & Noise Floor',
    description:
      'Practical engineering application note explaining superheterodyne RF/IF stages, FFT spectrum analyzers, AM/FM sideband measurement, and thermal noise floors.',
    url: 'https://www.keysight.com/us/en/assets/7018-06714/application-notes/5952-0292.pdf',
    topics: ['Spectrum Analysis', 'RF', 'IF', 'AM', 'FM', 'Noise Floor'],
  },
  {
    id: 'ext-adi-wiki',
    title: 'Analog Devices Technical Wiki — RF, SDR & Converter Engineering',
    category: 'signal-processing',
    source: 'Analog Devices, Inc.',
    accessLabel: 'Open Engineering Documentation',
    relevantChapterOrTopic: 'Chapter 1, 2 & Media Lab · I/Q Mixers, LO Drift & ADC Noise',
    description:
      'Hardware and DSP design guides covering I/Q transceivers, ADC quantization SNR, local oscillator phase noise, and SDR transceiver blocks.',
    url: 'https://wiki.analog.com/',
    topics: ['I/Q Modulation', 'Local Oscillator', 'SDR', 'ADC', 'RF'],
  },
  {
    id: 'ext-nist-dlmf',
    title: 'NIST Digital Library of Mathematical Functions (DLMF)',
    category: 'mathematics',
    source: 'National Institute of Standards and Technology (NIST)',
    accessLabel: 'Public Government Reference',
    relevantChapterOrTopic: 'Chapters 3–4 · Bessel Functions J_n(β) & Q-Function',
    description:
      'Authoritative mathematical reference for Bessel functions used in FM spectral sidebands, Fourier transforms, orthogonal expansions, and error functions.',
    url: 'https://dlmf.nist.gov/',
    topics: ['Bessel Functions', 'Fourier Analysis', 'Orthogonality', 'Q-Function'],
  },
  {
    id: 'ext-ieee-standards',
    title: 'IEEE Standards Association — Wireless & Networking Standards',
    category: 'standards',
    source: 'Institute of Electrical and Electronics Engineers (IEEE)',
    accessLabel: 'Public Standards Portal',
    relevantChapterOrTopic: 'Chapters 5–7 (Planned) · IEEE Physical-Layer Standards',
    description:
      'Official standards portal covering IEEE physical-layer wireless and wired standards (aligned with upcoming Chapters 5–7 digital expansion).',
    url: 'https://standards.ieee.org/',
    topics: ['IEEE 802.11', 'RF Spectrum', 'Physical Layer', 'Standards'],
  },
  {
    id: 'ext-comsoc',
    title: 'IEEE Communications Society (ComSoc) Educational & Technical Resources',
    category: 'standards',
    source: 'IEEE Communications Society',
    accessLabel: 'Public Society & Open Tutorials Portal',
    relevantChapterOrTopic: 'All Chapters · Communications Systems & Wireless Primitives',
    description:
      'Communications engineering hub offering open tutorials, RF propagation briefs, and clear primers connecting link theory to real hardware.',
    url: 'https://www.comsoc.org/',
    topics: ['Communications', 'Wireless', 'RF Systems', 'Modulation'],
  },
  {
    id: 'ext-itu',
    title: 'International Telecommunication Union (ITU) — Spectrum & Radio Standards',
    category: 'standards',
    source: 'United Nations Specialized Agency (ITU)',
    accessLabel: 'Public Regulatory & Standards Portal',
    relevantChapterOrTopic: 'Chapters 2–3 & Applications · RF Spectrum & Broadcast Bands',
    description:
      'Global radio-frequency spectrum allocation rules, AM/FM broadcast channel bandwidths, and satellite link recommendations.',
    url: 'https://www.itu.int/en/Pages/default.aspx',
    topics: ['Bandwidth', 'RF Spectrum', 'Broadcast', 'Satellite'],
  },
  {
    id: 'ext-3gpp',
    title: '3GPP — Cellular RF & Phased-Array Propagation Specifications',
    category: 'standards',
    source: '3rd Generation Partnership Project (3GPP)',
    accessLabel: 'Public Open Specifications',
    relevantChapterOrTopic: 'Chapter 7 (Planned) & Applications · Antenna Arrays & Wideband Channels',
    description:
      'Open cellular specifications detailing carrier frequency bands, phased-array antenna beamforming, multipath delay spread, and planned multi-carrier layers.',
    url: 'https://www.3gpp.org/',
    topics: ['Beamforming', 'Antenna Arrays', 'Multipath', 'Wideband RF'],
  },
  {
    id: 'ext-gnuradio',
    title: 'GNU Radio — Open-Source Software-Defined Radio Framework',
    category: 'simulation-docs',
    source: 'GNU Radio Project',
    accessLabel: 'Open-Source SDR Documentation',
    relevantChapterOrTopic: 'Interactive Lab & Applications · SDR Signal Flowgraphs',
    description:
      'Documentation for assembling real-time DSP signal chains, Hilbert I/Q blocks, FM discriminators, and carrier recovery loops in software-defined radio.',
    url: 'https://www.gnuradio.org/',
    topics: ['SDR', 'Hilbert Transform', 'I/Q', 'FM Demodulation'],
  },
  {
    id: 'ext-scipy-signal',
    title: 'SciPy Signal Processing (scipy.signal) Reference',
    category: 'simulation-docs',
    source: 'SciPy Community',
    accessLabel: 'Open-Source Documentation',
    relevantChapterOrTopic: 'Chapter 1 & Lab · Hilbert Envelopes, Filtering & Chirps',
    description:
      'Numerical documentation for Hilbert analytic signals, FIR/IIR filter design, Welch power spectral density, and linear radar chirp compression.',
    url: 'https://docs.scipy.org/doc/scipy/reference/signal.html',
    topics: ['Hilbert Transform', 'FIR Filters', 'PSD', 'Chirp'],
  },
  {
    id: 'ext-scipy-fft',
    title: 'SciPy Discrete Fourier Transforms (scipy.fft) Reference',
    category: 'simulation-docs',
    source: 'SciPy Community',
    accessLabel: 'Open-Source Documentation',
    relevantChapterOrTopic: 'Chapter 1 · Fast Fourier Transform & Parseval Normalization',
    description:
      'Reference documentation for real and complex Fast Fourier Transforms, frequency bin scaling, and Parseval energy conservation in numerical simulation.',
    url: 'https://docs.scipy.org/doc/scipy/reference/fft.html',
    topics: ['FFT', 'Fourier Transform', 'Parseval', 'Spectrum'],
  },
];

