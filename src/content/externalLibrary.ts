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
    description:
      'Complete, freely readable 34-chapter textbook covering Fourier transforms, windowing, convolution, ADC quantization, and spectral analysis with intuitive physical explanations.',
    url: 'https://dspguide.com/',
    topics: ['Fourier Transform', 'Sampling', 'Quantization', 'Convolution', 'DSP'],
  },
  {
    id: 'ext-pysdr',
    title: 'PySDR: A Guide to SDR and DSP Using Python',
    category: 'textbooks',
    source: 'Dr. Marc Lichtman (PySDR.org)',
    accessLabel: 'Open-Access Interactive Textbook',
    description:
      'Modern open-access engineering guide connecting I/Q complex baseband sampling, FFT spectra, digital modulation (PSK/QAM), pulse shaping, and SDR receiver design.',
    url: 'https://pysdr.org/',
    topics: ['I/Q Representation', 'SDR', 'FFT', 'PSK', 'QAM', 'OFDM'],
  },
  {
    id: 'ext-wikibooks-ss',
    title: 'Signals and Systems — Open Reference Textbook',
    category: 'textbooks',
    source: 'Wikibooks Engineering Community',
    accessLabel: 'Open-Access Reference',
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
    description:
      'Graduate/advanced undergraduate MIT course with complete free lecture notes on signal spaces, passband/baseband modulation, Gaussian noise, and detection theory.',
    url: 'https://ocw.mit.edu/courses/6-450-principles-of-digital-communications-i-fall-2006/',
    topics: ['Baseband', 'Passband', 'AWGN', 'QAM', 'Nyquist Criterion'],
  },
  {
    id: 'ext-mit-6003',
    title: 'MIT 6.003: Signals and Systems',
    category: 'oer',
    source: 'MIT OpenCourseWare (Prof. Dennis Freeman)',
    accessLabel: 'Open Courseware (Notes & Videos)',
    description:
      'Core undergraduate MIT signals curriculum with full lecture slides, problem sets, and solutions covering Fourier series, Fourier transforms, and sampling.',
    url: 'https://ocw.mit.edu/courses/6-003-signals-and-systems-fall-2011/',
    topics: ['Fourier Series', 'Fourier Transform', 'Sampling', 'LTI Systems'],
  },
  {
    id: 'ext-mit-res6007',
    title: 'MIT RES.6-007: Signals and Systems (Alan V. Oppenheim)',
    category: 'oer',
    source: 'MIT OpenCourseWare',
    accessLabel: 'Open Courseware (Video Lectures & Guide)',
    description:
      'Classic video lecture series by Prof. Alan V. Oppenheim covering continuous/discrete Fourier analysis, modulation, and filtering fundamentals.',
    url: 'https://ocw.mit.edu/courses/res-6-007-signals-and-systems-spring-2011/',
    topics: ['Amplitude Modulation', 'Fourier Analysis', 'Filtering'],
  },
  {
    id: 'ext-mit-oll',
    title: 'MIT Open Learning Library',
    category: 'oer',
    source: 'Massachusetts Institute of Technology',
    accessLabel: 'Free Interactive Course Portal',
    description:
      'Self-paced MIT interactive modules in electrical engineering, circuits, signals, and applied mathematics available free without enrollment fees.',
    url: 'https://openlearninglibrary.mit.edu/',
    topics: ['Electrical Engineering', 'Circuits', 'Signals'],
  },
  {
    id: 'ext-nptel',
    title: 'NPTEL — Principles of Communication Systems & Digital Communications',
    category: 'oer',
    source: 'IIT Madras / IIT Kanpur / IIT Delhi (NPTEL)',
    accessLabel: 'Free University Lecture Portal',
    description:
      'Full university-level video lecture series and transcripts from Indian Institutes of Technology covering AM, DSB-SC, SSB, VSB, FM/PM, PLLs, and AWGN noise.',
    url: 'https://nptel.ac.in/',
    topics: ['AM', 'FM', 'PM', 'AWGN', 'Coherent Detection', 'PLL'],
  },
  {
    id: 'ext-keysight-an150',
    title: 'Application Note 150: Spectrum Analysis Basics',
    category: 'signal-processing',
    source: 'Keysight Technologies',
    accessLabel: 'Free Technical Application Note (PDF)',
    description:
      'Industry-standard engineering guide explaining superheterodyne RF/IF architecture, swept & FFT spectrum analyzers, AM/FM sideband measurement, and noise floor RBW.',
    url: 'https://www.keysight.com/us/en/assets/7018-06714/application-notes/5952-0292.pdf',
    topics: ['Spectrum Analysis', 'RF', 'IF', 'AM', 'FM', 'Noise Floor'],
  },
  {
    id: 'ext-adi-wiki',
    title: 'Analog Devices Technical Wiki — RF, SDR & Converter Engineering',
    category: 'signal-processing',
    source: 'Analog Devices, Inc.',
    accessLabel: 'Open Engineering Documentation',
    description:
      'Practical hardware and DSP reference covering I/Q transceivers, ADC quantization SNR, local oscillator phase noise, and SDR platform reference designs.',
    url: 'https://wiki.analog.com/',
    topics: ['I/Q Modulation', 'Local Oscillator', 'SDR', 'ADC', 'RF'],
  },
  {
    id: 'ext-nist-dlmf',
    title: 'NIST Digital Library of Mathematical Functions (DLMF)',
    category: 'mathematics',
    source: 'National Institute of Standards and Technology (NIST)',
    accessLabel: 'Public Government Reference',
    description:
      'Authoritative mathematical reference for Bessel functions J_n(β) used in FM spectral expansion, Fourier transforms, orthogonal expansions, and error functions.',
    url: 'https://dlmf.nist.gov/',
    topics: ['Bessel Functions', 'Fourier Analysis', 'Orthogonality', 'Q-Function'],
  },
  {
    id: 'ext-ieee-standards',
    title: 'IEEE Standards Association — Wireless & Networking Standards',
    category: 'standards',
    source: 'Institute of Electrical and Electronics Engineers (IEEE)',
    accessLabel: 'Public Standards Portal',
    description:
      'Official portal for IEEE physical-layer and networking specifications including IEEE 802.11 (Wi-Fi OFDM/QAM) and IEEE 802.3 (Ethernet).',
    url: 'https://standards.ieee.org/',
    topics: ['IEEE 802.11', 'OFDM', 'QAM', 'Physical Layer'],
  },
  {
    id: 'ext-comsoc',
    title: 'IEEE Communications Society (ComSoc) Educational & Technical Resources',
    category: 'standards',
    source: 'IEEE Communications Society',
    accessLabel: 'Public Society & Open Tutorials Portal',
    description:
      'Professional communications engineering hub linking open-access survey tutorials, wireless communications briefs, and technology evolution primers.',
    url: 'https://www.comsoc.org/',
    topics: ['Digital Communications', 'Wireless', '5G/6G', 'Modulation'],
  },
  {
    id: 'ext-itu',
    title: 'International Telecommunication Union (ITU) — Spectrum & Radio Standards',
    category: 'standards',
    source: 'United Nations Specialized Agency (ITU)',
    accessLabel: 'Public Regulatory & Standards Portal',
    description:
      'Global radio-frequency spectrum allocation, broadcast channel bandwidth standards, and satellite/terrestrial link recommendations.',
    url: 'https://www.itu.int/en/Pages/default.aspx',
    topics: ['Bandwidth', 'RF Spectrum', 'Broadcast', 'Satellite'],
  },
  {
    id: 'ext-3gpp',
    title: '3GPP — 4G LTE & 5G NR Physical Layer Specifications',
    category: 'standards',
    source: '3rd Generation Partnership Project (3GPP)',
    accessLabel: 'Public Open Specifications',
    description:
      'Open-access cellular standards detailing OFDM numerology, Massive MIMO beamforming, QPSK/16-QAM/64-QAM/256-QAM constellations, and channel coding.',
    url: 'https://www.3gpp.org/',
    topics: ['5G NR', 'OFDM', 'Massive MIMO', 'QAM', 'Spectral Efficiency'],
  },
  {
    id: 'ext-gnuradio',
    title: 'GNU Radio — Open-Source Software-Defined Radio Framework',
    category: 'simulation-docs',
    source: 'GNU Radio Project',
    accessLabel: 'Open-Source SDR Documentation',
    description:
      'Official portal and documentation for building real-time DSP signal chains, Hilbert I/Q blocks, FM discriminators, and Costas loops in software-defined radio.',
    url: 'https://www.gnuradio.org/',
    topics: ['SDR', 'Hilbert Transform', 'I/Q', 'FM Demodulation'],
  },
  {
    id: 'ext-scipy-signal',
    title: 'SciPy Signal Processing (scipy.signal) Reference',
    category: 'simulation-docs',
    source: 'SciPy Community',
    accessLabel: 'Open-Source Documentation',
    description:
      'Comprehensive numerical documentation for Hilbert analytic signals, FIR/IIR filter design, Welch power spectral density, and linear chirp compression.',
    url: 'https://docs.scipy.org/doc/scipy/reference/signal.html',
    topics: ['Hilbert Transform', 'FIR Filters', 'PSD', 'Chirp'],
  },
  {
    id: 'ext-scipy-fft',
    title: 'SciPy Discrete Fourier Transforms (scipy.fft) Reference',
    category: 'simulation-docs',
    source: 'SciPy Community',
    accessLabel: 'Open-Source Documentation',
    description:
      'Reference documentation for real and complex Fast Fourier Transforms, frequency bin scaling, and Parseval energy normalization in numerical simulation.',
    url: 'https://docs.scipy.org/doc/scipy/reference/fft.html',
    topics: ['FFT', 'Fourier Transform', 'Parseval', 'Spectrum'],
  },
];
