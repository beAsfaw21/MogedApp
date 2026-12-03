import type { ChapterModule } from '../../types/curriculum';

export const chapter2AM: ChapterModule = {
  id: 'dc-ch2',
  subjectId: 'digital-communications',
  number: 2,
  slug: 'amplitude-modulation',
  title: 'Amplitude Modulation',
  subtitle:
    'Conventional AM, over-modulation, Double-Sideband Suppressed-Carrier (DSB-SC), Single-Sideband (SSB), Vestigial Sideband (VSB), and receiver detection',
  status: 'published',
  version: '1.1.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Learn how amplitude modulation places message height onto a high-frequency carrier wave, and compare bandwidth, power efficiency, and receiver clock accuracy.',
  prerequisites: ['Chapter 1: Signals & Fourier Transforms', 'Hilbert transforms and envelopes'],
  objectives: [
    {
      id: 'ch2-obj-1',
      code: 'LO-2.1',
      statement: 'Compare Conventional AM, DSB-SC, Single-Sideband (SSB), and Vestigial Sideband (VSB) in time and frequency.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch2-obj-2',
      code: 'LO-2.2',
      statement: 'Calculate power efficiency η, modulation index μ, and distortion caused by over-modulation (μ > 1).',
      bloomLevel: 'evaluate',
    },
    {
      id: 'ch2-obj-3',
      code: 'LO-2.3',
      statement: 'Measure signal loss when the receiver Local Oscillator (LO) has a phase or frequency error.',
      bloomLevel: 'apply',
    },
  ],
  topicTitles: [
    'Conventional AM & Modulation Index',
    'DSB-SC, SSB & VSB Carrier Suppression',
    'Envelope Detection vs. Coherent Demodulation',
    'Local Oscillator Phase & Frequency Errors',
  ],
  topics: [
    {
      id: 'ch2-topic-1',
      slug: 'conventional-am-and-overmodulation',
      chapterId: 'dc-ch2',
      order: 1,
      title: 'Conventional AM & Modulation Index',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 22,
      introduction:
        'Conventional Amplitude Modulation (AM) sends a strong carrier wave along with two message sidebands. This lets inexpensive radios recover audio with a simple diode circuit, though at least two-thirds of the transmitter power is spent on the carrier itself.',
      objectives: [
        {
          id: 'ch2-t1-obj1',
          code: 'LO-2.1a',
          statement: 'Compute modulation index μ and power efficiency η = μ²/(2 + μ²) for a pure sine message.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 1 Fourier Shift Property'],
      concepts: [
        {
          id: 'ch2-c1',
          title: 'Keeping the Carrier vs. Over-Modulation',
          summary: 'Keeping |μ·m_norm(t)| ≤ 1 ensures the outer envelope never crosses zero, so a simple diode detector works cleanly.',
          whyItExists: 'Millions of low-cost AM broadcast radios need to receive signals without expensive frequency-tracking circuits.',
          howItWorks: 'Adding 1 to the normalized message keeps the envelope above zero. If μ goes above 1, the wave flips phase and creates severe distortion.',
          keyTakeaways: [
            'Top power efficiency for single-tone AM at μ = 1 is only 33.3%.',
            'Both Conventional AM and DSB-SC use bandwidth B = 2W (twice the message bandwidth W).',
            'Over-modulation (μ > 1) flips carrier phase by 180° and folds negative troughs upward.',
          ],
        },
      ],
      theoryParagraphs: [
        'In Conventional AM, a scaled message μ·m_norm(t) shifts the height of a fast carrier wave: s(t) = Ac[1 + μ·m_norm(t)]cos(2πfc t). Its spectrum has a tall carrier spike at ±fc plus upper and lower sidebands reaching from fc − W to fc + W.',
        'If μ exceeds 1 (over-modulation), 1 + μ·m_norm(t) dips below zero during negative message valleys. Because an envelope detector only sees positive magnitude |1 + μ·m_norm(t)|, negative parts flip upward and cause distortion and interference.',
      ],
      equations: [
        {
          id: 'eq-am-time',
          name: 'Conventional AM Time-Domain Signal',
          latex: 's_{\\text{AM}}(t) = A_c \\big[1 + \\mu\\, m_{\\text{norm}}(t)\\big] \\cos(2\\pi f_c t)',
          variables: [
            { symbol: 'A_c', meaning: 'Carrier wave height without message', unit: 'V' },
            { symbol: '\\mu', meaning: 'Modulation index (keep 0 < μ ≤ 1 for clean envelope)', unit: 'dimensionless' },
          ],
          assumptions: ['Message is normalized to |m_norm(t)| ≤ 1 and fc >> W'],
          physicalInterpretation: 'The outer shape matches the message when μ ≤ 1, but folds and flips if μ > 1.',
        },
        {
          id: 'eq-am-eff',
          name: 'Single-Tone AM Power Efficiency',
          latex: '\\eta = \\frac{P_{\\text{sidebands}}}{P_{\\text{total}}} = \\frac{\\mu^2}{2 + \\mu^2}',
          variables: [
            { symbol: '\\eta', meaning: 'Share of total transmitted power carrying the message' },
          ],
          assumptions: ['Pure sine wave modulating tone m_norm(t) = cos(2πfm t)'],
          physicalInterpretation: 'At μ = 1, only one-third (33.3%) of power carries audio; at μ = 0.5, only 11.1% does.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Finding Sideband Power vs. Total Power',
          explanation: 'Rewrite cos(ωmt)cos(ωct) as 0.5[cos((ωc+ωm)t) + cos((ωc-ωm)t)] and add the power of the carrier and both sidebands.',
          latex: 'P_{\\text{total}} = \\frac{A_c^2}{2} + 2\\left(\\frac{(\\mu A_c / 2)^2}{2}\\right) = \\frac{A_c^2}{2}\\left(1 + \\frac{\\mu^2}{2}\\right)',
        },
      ],
      visualExplanationNote:
        'Slide the AM Modulation Index above μ = 1.0 below. Watch the recovered wave fold upward at the bottom while signal quality (SINAD) drops sharply.',
      simulation: {
        id: 'sim-ch2-am',
        title: 'Conventional AM & Over-Modulation Lab',
        description: 'Test modulation depth μ from 0.2 to 1.6 and watch how envelope detection responds.',
        presetMode: 'am-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'am',
          demodulationScheme: 'envelope',
          modulationIndex: 0.8,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'AM Broadcast Radio & Aviation VHF Voice', role: 'Simple diode receivers stay reliable and cheap even with basic analog parts.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-1',
          title: 'AM Carrier & Sideband Power Split',
          problemStatement: 'An AM radio transmitter sends 10 kW of total power at μ = 0.8 using a sine tone. Find the carrier power and the power in each sideband.',
          given: ['Total power P_total = 10 kW', 'Modulation index μ = 0.8'],
          steps: [
            {
              label: 'Calculate carrier power Pc',
              mathLatex: 'P_c = \\frac{P_{\\text{total}}}{1 + \\mu^2 / 2} = \\frac{10\\text{ kW}}{1 + 0.32} = 7.576\\text{ kW}',
              explanation: 'More than 75% of the transmitter power goes into the unmodulated carrier.',
            },
            {
              label: 'Calculate power in each sideband (USB and LSB)',
              mathLatex: 'P_{\\text{USB}} = P_{\\text{LSB}} = \\frac{P_{\\text{total}} - P_c}{2} = 1.212\\text{ kW}',
              explanation: 'The remaining 2.424 kW splits evenly between the upper and lower sidebands.',
            },
          ],
          finalAnswer: 'Pc = 7.58 kW; P_USB = P_LSB = 1.21 kW.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-1',
          myth: 'Raising μ above 1 simply makes the AM signal louder and clearer.',
          reality: 'Above μ = 1, the envelope hits zero and flips, causing harsh distortion and extra radio interference.',
          engineeringConsequence: 'Broadcast transmitters use limiters to hold μ at or below 0.95–1.0.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-1',
          prompt: 'Find how much power is saved if an AM link at μ = 0.6 switches to DSB-SC while keeping the same sideband power.',
          hint: 'Find Pc / P_total = 1 / (1 + μ²/2).',
          solutionSummary: '84.75% of the power was spent on the carrier, so switching to DSB-SC saves 84.75%.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-1',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-1',
          type: 'numerical',
          prompt: 'What is the highest power efficiency η of Conventional AM for a sine tone without over-modulation?',
          options: ['25%', '33.3%', '50%', '66.7%'],
          correctIndex: 1,
          explanation: 'At μ = 1, η = 1² / (2 + 1²) = 1/3 ≈ 33.3%.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Conventional AM trades two-thirds or more of its power for simple receivers.',
        'Over-modulation (μ > 1) causes envelope folding distortion.',
        'Total AM bandwidth is 2W for a message of bandwidth W.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch2-topic-2',
      slug: 'dsb-sc-ssb-and-vsb',
      chapterId: 'dc-ch2',
      order: 2,
      title: 'DSB-SC, SSB & VSB Carrier Suppression',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 26,
      introduction:
        'Conventional AM wastes power on a plain carrier and sends the exact same message twice (upper and lower sidebands). Double-Sideband Suppressed-Carrier (DSB-SC) drops the carrier for 100% power efficiency, while Single-Sideband (SSB) and Vestigial Sideband (VSB) cut out redundant spectrum.',
      objectives: [
        {
          id: 'ch2-t2-obj1',
          code: 'LO-2.1b',
          statement: 'Write the Hilbert phasing equations for Upper Sideband (SSB-USB) and Lower Sideband (SSB-LSB) and compare their bandwidth to DSB-SC.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch2-t2-obj2',
          code: 'LO-2.1c',
          statement: 'Explain why Vestigial Sideband (VSB) works better than SSB when messages contain low frequencies near 0 Hz.',
          bloomLevel: 'understand',
        },
      ],
      prerequisites: ['Topic 2.1 Conventional AM', 'Chapter 1 Hilbert Transform'],
      concepts: [
        {
          id: 'ch2-c2a',
          title: 'DSB-SC vs. SSB Bandwidth & Power',
          summary: 'DSB-SC multiplies m(t) directly by cos(2πfc t) (100% power efficiency, bandwidth 2W). SSB sends only one sideband (bandwidth W).',
          whyItExists: 'Voice radios and multi-channel links must pack as many users as possible into tight frequency bands.',
          howItWorks: 'You can delete one sideband either with a very sharp filter or by canceling it out using a 90° Hilbert phase shift.',
          keyTakeaways: [
            'DSB-SC has no carrier spike at fc because the DC offset is removed.',
            'SSB-USB sits at [fc, fc + W] and SSB-LSB sits at [fc − W, fc], saving half the bandwidth.',
            'Pure SSB struggles with signals near 0 Hz because real filters cannot drop infinitely steeply right at fc.',
          ],
        },
        {
          id: 'ch2-c2b',
          title: 'Vestigial Sideband (VSB) Shaping',
          summary: 'VSB keeps one full sideband plus a small leftover sliver (vestige) of the other sideband across fc.',
          whyItExists: 'Television video and data signals contain important slow components close to 0 Hz.',
          howItWorks: 'A symmetric filter keeps H(fc + f) + H(fc − f) = 1 across the transition zone |f| ≤ fv so the receiver rebuilds the message cleanly.',
          keyTakeaways: [
            'VSB bandwidth is W + fv (only slightly wider than SSB).',
            'Balanced filter symmetry prevents low-frequency distortion.',
          ],
        },
      ],
      theoryParagraphs: [
        'In Double-Sideband Suppressed-Carrier (DSB-SC), the signal is simply s_DSB(t) = Ac·m_norm(t)·cos(2πfc t). Its spectrum holds two identical copies of the message at ±fc without any center carrier spike. All 100% of transmitter power carries message energy, though the receiver must recreate the carrier wave and the channel still takes 2W width.',
        'Because upper and lower sidebands carry the same information, sending only one loses nothing. Using the Hilbert transform m̂(t), the phasing method builds SSB cleanly: subtracting m̂_norm(t)sin(2πfc t) cancels the lower sideband (giving SSB-USB), while adding cancels the upper sideband (giving SSB-LSB). For video or broadband data near 0 Hz, Vestigial Sideband (VSB) keeps a small controlled vestige fv so that H(fc + f) + H(fc − f) = 1 across |f| ≤ fv.',
      ],
      equations: [
        {
          id: 'eq-dsb-sc',
          name: 'DSB-SC Time & Frequency Representation',
          latex: 's_{\\text{DSB-SC}}(t) = A_c m_{\\text{norm}}(t) \\cos(2\\pi f_c t) \\iff S_{\\text{DSB}}(f) = \\frac{A_c}{2}\\big[M_{\\text{norm}}(f-f_c) + M_{\\text{norm}}(f+f_c)\\big]',
          variables: [
            { symbol: 'm_{\\text{norm}}(t)', meaning: 'Normalized baseband message signal' },
            { symbol: 'f_c', meaning: 'Suppressed carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['Zero-mean message avoids creating a carrier line'],
          physicalInterpretation: '100% power efficiency; carrier phase flips 180° every time m(t) crosses zero.',
        },
        {
          id: 'eq-ssb-hilbert',
          name: 'Hilbert Phasing Equations (SSB-USB & SSB-LSB)',
          latex: 's_{\\text{SSB}}(t) = A_c\\big[m_{\\text{norm}}(t)\\cos(2\\pi f_c t) \\mp \\hat{m}_{\\text{norm}}(t)\\sin(2\\pi f_c t)\\big]',
          variables: [
            { symbol: '\\hat{m}_{\\text{norm}}(t)', meaning: 'Hilbert transform (-90° phase shift) of the message' },
          ],
          assumptions: ['Minus sign selects Upper Sideband (USB); plus sign selects Lower Sideband (LSB)'],
          physicalInterpretation: 'Quadrature cancellation removes one sideband and cuts RF bandwidth in half to W.',
        },
        {
          id: 'eq-vsb-symmetry',
          name: 'VSB Filter Odd-Symmetry Condition',
          latex: 'H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f) = 1 \\quad \\text{for } |f| \\le f_v',
          variables: [
            { symbol: 'f_v', meaning: 'Width of the vestige transition band', unit: 'Hz' },
          ],
          assumptions: ['Coherent detection followed by a baseband Low-Pass Filter (LPF) of width W'],
          physicalInterpretation: 'The small leftover sliver from the opposite sideband fills in whatever the main filter attenuated near fc.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'How the Lower Sideband Cancels for a Sine Tone',
          explanation: 'Set m_norm(t) = cos(2πfm t), so m̂_norm(t) = sin(2πfm t). Plug both into the USB equation.',
          latex: 's_{\\text{USB}}(t) = A_c[\\cos(\\omega_m t)\\cos(\\omega_c t) - \\sin(\\omega_m t)\\sin(\\omega_c t)] = A_c\\cos\\big((\\omega_c + \\omega_m)t\\big)',
        },
      ],
      visualExplanationNote:
        'Toggle between Upper Sideband (fc + fm) and Lower Sideband (fc − fm) below. Check the frequency chart to see both the carrier at 640 Hz and the unwanted sideband disappear completely.',
      simulation: {
        id: 'sim-ch2-ssb',
        title: 'SSB-USB / SSB-LSB Hilbert Sideband Lab',
        description: 'See how Hilbert phasing cancels one sideband and cuts bandwidth in half.',
        presetMode: 'ssb-usb',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 64,
          amplitude: 1.0,
          modulationScheme: 'ssb-usb',
          demodulationScheme: 'coherent',
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Long-Range High Frequency (HF) Voice Radio', role: 'Dropping the carrier and one sideband doubles communication range per watt of battery power.' },
        { system: 'Digital & Analog Television Broadcast', role: 'Vestigial Sideband keeps slow video sync signals accurate without wasting twice the bandwidth.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-2',
          title: 'Fitting More Voice Channels with SSB',
          problemStatement: 'A 360 kHz microwave band carries 4 kHz voice channels with 0.5 kHz spacing guards. How many channels fit using DSB-SC vs. SSB?',
          given: ['Total band = 360 kHz', 'Voice W = 4 kHz', 'Guard band = 0.5 kHz'],
          steps: [
            {
              label: 'Find DSB-SC channel width and count',
              mathLatex: 'B_{\\text{ch,DSB}} = 2W + 0.5\\text{ kHz} = 8.5\\text{ kHz} \\implies \\lfloor 360 / 8.5 \\rfloor = 42\\text{ channels}',
              explanation: 'Each DSB-SC channel needs 8 kHz plus the 0.5 kHz guard.',
            },
            {
              label: 'Find SSB channel width and count',
              mathLatex: 'B_{\\text{ch,SSB}} = W + 0.5\\text{ kHz} = 4.5\\text{ kHz} \\implies \\lfloor 360 / 4.5 \\rfloor = 80\\text{ channels}',
              explanation: 'SSB almost doubles the number of voice users in the exact same band.',
            },
          ],
          finalAnswer: 'DSB-SC: 42 channels; SSB: 80 channels.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-2',
          myth: 'Removing the carrier in DSB-SC or SSB throws away part of the message.',
          reality: 'The plain carrier carries zero message information; 100% of the message lives in either sideband.',
          engineeringConsequence: 'Suppressed-carrier systems simply move complexity from high-power transmitters to phase-tracking receivers.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-2',
          prompt: 'Verify s_LSB(t) when m(t) = cos(2πfm t) using s_LSB(t) = Ac[m(t)cos(ωct) + m̂(t)sin(ωct)].',
          hint: 'Use m̂(t) = sin(2πfm t) and cos(A − B) = cos A cos B + sin A sin B.',
          solutionSummary: 's_LSB(t) = Ac cos(2π(fc - fm)t), leaving only the lower sideband.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-2',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-2',
          type: 'conceptual',
          prompt: 'Which modulation method keeps one full sideband plus a small shaped sliver of the other sideband to protect signals near 0 Hz?',
          options: ['Conventional AM', 'DSB-SC', 'SSB-USB', 'VSB (Vestigial Sideband)'],
          correctIndex: 3,
          explanation: 'VSB uses symmetric filter roll-off around fc so low-frequency signals survive without needing impossible brick-wall filters.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'DSB-SC removes the carrier for 100% power efficiency while taking 2W bandwidth.',
        'SSB cuts bandwidth in half to W using Hilbert phasing or sharp filtering.',
        'VSB keeps low-frequency and DC signals intact for television and broadband links.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-3',
      slug: 'envelope-vs-coherent-demodulation',
      chapterId: 'dc-ch2',
      order: 3,
      title: 'Envelope Detection vs. Coherent Demodulation',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'How a receiver recovers m(t) controls both hardware cost and which modulation methods work. Simple envelope detectors trace wave peaks with a diode and Resistor-Capacitor (RC) circuit, while coherent detectors multiply by a matching receiver clock to unlock DSB-SC, SSB, and VSB.',
      objectives: [
        {
          id: 'ch2-t3-obj1',
          code: 'LO-2.2a',
          statement: 'Choose the Resistor-Capacitor (RC) time constant 1/fc << RC << 1/W for clean AM envelope detection.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch2-t3-obj2',
          code: 'LO-2.2b',
          statement: 'Derive synchronous mixing and Low-Pass Filtering (LPF) for coherent detection.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 2.1 Conventional AM', 'Topic 2.2 DSB-SC & SSB'],
      concepts: [
        {
          id: 'ch2-c3a',
          title: 'How a Diode Envelope Detector Works',
          summary: 'A diode charges capacitor C up to each carrier peak, while resistor R slowly drains C between peaks.',
          whyItExists: 'It needs no oscillator or battery-hungry tracking loop, making pocket AM radios inexpensive.',
          howItWorks: 'If RC is too small, carrier ripples leak through. If RC is too large, voltage cannot drop fast enough when the message falls quickly (diagonal clipping).',
          keyTakeaways: [
            'Pick RC inside 1/fc << RC << 1/W (and RC ≤ √(1 − μ²)/(2π μ fm) for sine tones).',
            'Envelope detectors measure magnitude |s(t)|, so they distort DSB-SC and SSB signals.',
          ],
        },
        {
          id: 'ch2-c3b',
          title: 'Coherent Detection & Carrier Recovery',
          summary: 'Multiplying the received wave by cos(2πfc t) shifts the message back to 0 Hz and puts an extra copy at 2fc, which a low-pass filter removes.',
          whyItExists: 'Needed for DSB-SC, SSB, VSB, and digital I/Q signals where message polarity swings negative.',
          howItWorks: 'The receiver recreates the carrier clock using a squaring loop, Costas loop, or small pilot tone.',
          keyTakeaways: [
            'Coherent detection keeps both positive and negative parts of m(t) intact.',
            'A Costas loop locks onto DSB-SC carriers automatically without a separate pilot.',
          ],
        },
      ],
      theoryParagraphs: [
        'In a classic envelope detector, a diode passes current at each positive carrier peak to charge capacitor C up to Ac[1 + μ·m_norm(t)]. Between peaks, C drains slowly through resistor R. For clean tracking, RC must be much longer than one carrier cycle (RC >> 1/fc) so ripples stay small, yet fast enough to follow the steepest downward slope of the message.',
        'When the carrier is suppressed (DSB-SC or SSB), the signal swings negative whenever m(t) changes sign. A diode envelope detector flips those negative parts upward and outputs |m(t)| instead of m(t). Coherent detection fixes this by multiplying the input by a matching local sine wave 2 cos(2πfc t) and filtering out the 2fc high-frequency copy.',
      ],
      equations: [
        {
          id: 'eq-rc-bounds',
          name: 'Envelope Detector RC Time-Constant Criterion',
          latex: '\\frac{1}{f_c} \\ll RC \\le \\frac{\\sqrt{1 - \\mu^2}}{2\\pi \\mu f_m}',
          variables: [
            { symbol: 'RC', meaning: 'Resistor-Capacitor discharge time constant', unit: 's' },
            { symbol: 'f_m', meaning: 'Highest message tone frequency', unit: 'Hz' },
          ],
          assumptions: ['Sine-wave AM with μ < 1'],
          physicalInterpretation: 'Keeps carrier ripple small (left side) without losing track of falling slopes (right side).',
        },
        {
          id: 'eq-coherent-demod',
          name: 'Coherent Mixer & Low-Pass Filter Identity',
          latex: 'v(t) = \\big[A_c m(t)\\cos(2\\pi f_c t)\\big]\\cdot 2\\cos(2\\pi f_c t) = A_c m(t) + A_c m(t)\\cos(4\\pi f_c t)',
          variables: [
            { symbol: 'v(t)', meaning: 'Mixer output before baseband low-pass filter', unit: 'V' },
          ],
          assumptions: ['Zero local oscillator phase or frequency error'],
          physicalInterpretation: 'A low-pass filter removes the 2fc wave and leaves clean Ac·m(t).',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Why Envelope Detection Distorts DSB-SC',
          explanation: 'Write DSB-SC in envelope form and take its magnitude |z(t)|.',
          latex: '|z_{\\text{DSB}}(t)| = \\big|A_c m_{\\text{norm}}(t) e^{j 2\\pi f_c t}\\big| = A_c |m_{\\text{norm}}(t)| \\neq A_c m_{\\text{norm}}(t)',
        },
      ],
      visualExplanationNote:
        'Switch the Receiver Detector menu below between Coherent LO and Envelope Detector on DSB-SC. Notice how the Envelope Detector flips negative halves upward into a double-frequency wave.',
      simulation: {
        id: 'sim-ch2-demod',
        title: 'Envelope vs. Coherent Demodulation Tester',
        description: 'Compare clean coherent recovery against envelope distortion on DSB-SC.',
        presetMode: 'dsb-sc',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'dsb-sc',
          demodulationScheme: 'envelope',
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Costas Loop Synchronous Receivers', role: 'Uses twin I and Q mixers to lock onto suppressed-carrier signals automatically.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-3',
          title: 'Choosing RC for an AM Envelope Detector',
          problemStatement: 'Pick a safe RC time constant for an AM station at fc = 1 MHz carrying audio up to fm = 5 kHz with μ = 0.8.',
          given: ['fc = 1 MHz', 'fm = 5 kHz', 'μ = 0.8'],
          steps: [
            {
              label: 'Find the minimum RC bound (1/fc)',
              mathLatex: 'T_c = \\frac{1}{10^6} = 1\\,\\mu\\text{s} \\implies RC \\gg 1\\,\\mu\\text{s}',
              explanation: 'Choose RC at least 10× the carrier period (≥ 10 μs).',
            },
            {
              label: 'Find the maximum RC bound to avoid diagonal clipping',
              mathLatex: 'RC \\le \\frac{\\sqrt{1 - 0.8^2}}{2\\pi(0.8)(5000)} = \\frac{0.6}{25133} = 23.9\\,\\mu\\text{s}',
              explanation: 'Picking RC = 15 μs sits comfortably inside 1 μs << RC ≤ 23.9 μs.',
            },
          ],
          finalAnswer: 'Use RC ≈ 15 μs (for example, R = 15 kΩ and C = 1 nF).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-3',
          myth: 'Coherent detectors only work for DSB-SC and SSB, not Conventional AM.',
          reality: 'A coherent detector recovers Conventional AM cleanly too—even when μ > 1—and handles heavy noise better.',
          engineeringConsequence: 'High-end shortwave radios include a "Synchronous AM" mode to avoid fading distortion.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-3',
          prompt: 'What appears at the output of a coherent DSB-SC receiver if the low-pass filter mistakenly lets frequencies above 2fc pass through?',
          hint: 'Check both terms of 2 cos²(ωc t) = 1 + cos(2ωc t).',
          solutionSummary: 'High-frequency ripple centered at 2fc leaks into the output alongside the audio.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-3',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-3',
          type: 'conceptual',
          prompt: 'If an envelope detector’s RC time constant is much larger than 1/(2π μ fm), what problem occurs?',
          options: [
            'The carrier frequency shifts higher',
            'Diagonal clipping: C drains too slowly to follow steep downward message drops',
            'Extra 2fc harmonics appear',
            'The signal cancels out completely',
          ],
          correctIndex: 1,
          explanation: 'When RC is too large, capacitor voltage drops slower than the message envelope, clipping the downward slope.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Envelope detection is cheap and simple, but only works for Conventional AM with μ ≤ 1.',
        'Coherent detection mixes with a synchronized carrier and removes 2fc terms with a low-pass filter.',
        'Sizing RC properly prevents both carrier ripple and diagonal clipping.',
      ],
      references: [
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
    {
      id: 'ch2-topic-4',
      slug: 'lo-phase-and-frequency-errors',
      chapterId: 'dc-ch2',
      order: 4,
      title: 'Local Oscillator Phase & Frequency Errors',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'Coherent receivers need a Local Oscillator (LO) whose frequency and phase match the transmitter carrier. When the transmitter and receiver have different phase angles or slightly different frequencies, the recovered signal becomes weaker or fades in and out.',
      objectives: [
        {
          id: 'ch2-t4-obj1',
          code: 'LO-2.3a',
          statement: 'Compute amplitude scaling cos(Δφ) and power loss 20 log10|cos(Δφ)| for a phase error Δφ.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch2-t4-obj2',
          code: 'LO-2.3b',
          statement: 'Compare how LO phase error affects DSB-SC (amplitude loss) versus SSB (waveform shape shift).',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 2.3 Coherent Demodulation', 'Chapter 1 Hilbert Transform'],
      concepts: [
        {
          id: 'ch2-c4a',
          title: 'Signal Loss & Quadrature Null in DSB-SC',
          summary: 'A fixed phase offset Δφ shrinks DSB-SC output by cos(Δφ). At Δφ = 90°, the recovered signal drops to zero.',
          whyItExists: 'Cosine and sine waves at the same frequency are orthogonal (90° apart) and cancel when multiplied and averaged.',
          howItWorks: 'A small frequency mismatch Δf makes Δφ(t) = 2πΔf·t drift continuously, causing the signal to fade up and down.',
          keyTakeaways: [
            'DSB-SC output shrinks by cos(Δφ) and vanishes completely at Δφ = ±90°.',
            'Frequency error Δf causes slow fading beats in DSB-SC and pitch shifts in SSB.',
            'SSB phase offset mixes m(t)cos(Δφ) with m̂(t)sin(Δφ), changing wave shape without hurting speech intelligibility.',
          ],
        },
      ],
      theoryParagraphs: [
        'Suppose a coherent receiver multiplies s_DSB(t) = Ac·m(t)·cos(2πfc t) by a slightly mismatched oscillator 2 cos(2π(fc + Δf)t + Δφ). After removing the high 2fc term with a low-pass filter, the output becomes y(t) = Ac·m(t)·cos(2πΔf·t + Δφ).',
        'If frequency matches (Δf = 0) and phase is off by Δφ, the output shrinks by cos(Δφ)—dropping all the way to zero at 90° (called the quadrature null effect). In SSB, a constant phase error shifts harmonic phases instead of zeroing out the wave, while a frequency error Δf shifts every voice frequency up or down by Δf Hz.',
      ],
      equations: [
        {
          id: 'eq-dsb-lo-err',
          name: 'Coherent DSB-SC Output with Frequency & Phase Offset',
          latex: 'y_{\\text{DSB}}(t) = A_c m(t)\\cos(2\\pi \\Delta f\\, t + \\Delta\\phi)',
          variables: [
            { symbol: '\\Delta f', meaning: 'Local oscillator frequency mismatch', unit: 'Hz' },
            { symbol: '\\Delta\\phi', meaning: 'Local oscillator phase difference', unit: 'rad' },
          ],
          assumptions: ['Low-pass filter removes 2fc terms cleanly'],
          physicalInterpretation: 'A fixed phase error Δφ shrinks the signal by cos(Δφ); frequency error Δf makes it pulse up and down.',
        },
        {
          id: 'eq-ssb-lo-err',
          name: 'Coherent SSB Output with Phase Offset',
          latex: 'y_{\\text{SSB}}(t) = A_c\\big[m(t)\\cos(\\Delta\\phi) \\mp \\hat{m}(t)\\sin(\\Delta\\phi)\\big]',
          variables: [
            { symbol: '\\hat{m}(t)', meaning: 'Hilbert transform of the message', unit: 'V' },
          ],
          assumptions: ['Δf = 0; minus for USB, plus for LSB'],
          physicalInterpretation: 'Total audio power stays unchanged in SSB under phase error Δφ, though the waveform shape shifts.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Proving DSB-SC Phase Error Attenuation',
          explanation: 'Use 2 cos(A)cos(B) = cos(A − B) + cos(A + B) and let the low-pass filter drop the 2ωc term.',
          latex: '2\\cos(\\omega_c t)\\cos(\\omega_c t + \\Delta\\phi) = \\cos(\\Delta\\phi) + \\cos(2\\omega_c t + \\Delta\\phi) \\xrightarrow{\\text{LPF}} \\cos(\\Delta\\phi)',
        },
      ],
      visualExplanationNote:
        'Slide the LO Phase Sync Error control from 0° toward 90° below. Watch the amber recovered trace shrink by cos(Δφ) until it becomes a flat zero line at 90°.',
      simulation: {
        id: 'sim-ch2-lo-error',
        title: 'Local Oscillator Phase Error & Quadrature Null Lab',
        description: 'Sweep Δφ from 0° to 90° on a DSB-SC link and see cos(Δφ) signal weakening.',
        presetMode: 'lo-phase-error',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'dsb-sc',
          demodulationScheme: 'coherent',
          localOscPhaseErrorDeg: 60,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Phase-Locked Loops (PLL) & I/Q Equalizers', role: 'Measure leftover quadrature error continuously to keep Δφ near 0° despite temperature drift.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch2-4',
          title: 'Loss from 60° Phase Error & Crystal Drift',
          problemStatement: 'A 100 MHz DSB-SC receiver has a steady 60° phase error. Find the output voltage scaling and power loss in dB. Also find the beat rate if the clock drifts by 2 ppm.',
          given: ['Δφ = 60°', 'fc = 100 MHz', 'Clock drift = 2 ppm'],
          steps: [
            {
              label: 'Compute phase-error weakening',
              mathLatex: '\\cos(60^\\circ) = 0.5 \\implies \\text{Loss} = 20\\log_{10}(0.5) = -6.02\\text{ dB}',
              explanation: 'Voltage drops to half and signal power drops by 75% (6.02 dB).',
            },
            {
              label: 'Compute frequency offset Δf from 2 ppm drift',
              mathLatex: '\\Delta f = (2 \\times 10^{-6})(10^8\\text{ Hz}) = 200\\text{ Hz}',
              explanation: 'The recovered signal fades up and down at 200 Hz.',
            },
          ],
          finalAnswer: 'Voltage scale = 0.5 (-6.02 dB); beat rate = 200 Hz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch2-4',
          myth: 'A 90° LO phase error only delays the signal slightly in time without hurting volume.',
          reality: 'In DSB-SC, Δφ = 90° multiplies the output by cos(90°) = 0, wiping out the entire message.',
          engineeringConsequence: 'Coherent receivers need accurate Phase-Locked Loops to keep phase error very small.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch2-4',
          prompt: 'How small must LO phase error |Δφ| stay to keep DSB-SC output power loss at or below 0.5 dB?',
          hint: 'Solve 20 log10(cos(Δφ)) ≥ -0.5 dB.',
          solutionSummary: 'cos(Δφ) ≥ 0.9441, so |Δφ| must stay at or below 19.25°.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch2-4',
          chapterId: 'dc-ch2',
          topicId: 'ch2-topic-4',
          type: 'numerical',
          prompt: 'If a coherent DSB-SC receiver has a 60° phase error (with Δf = 0), how much does the recovered baseband power drop?',
          options: ['1/2 (-3 dB)', '1/4 (-6 dB)', '1/8 (-9 dB)', 'Complete zero (0)'],
          correctIndex: 1,
          explanation: 'Voltage scales by cos(60°) = 0.5, so power scales by (0.5)² = 1/4 (-6.02 dB).',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Coherent DSB-SC output shrinks by cos(Δφ) and disappears at 90°.',
        'Frequency drift Δf creates fading beats in DSB-SC and pitch shifts in SSB.',
        'Phase-Locked Loops keep Δφ near zero in real radios.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
  ],
};

export const chapter3Angle: ChapterModule = {
  id: 'dc-ch3',
  subjectId: 'digital-communications',
  number: 3,
  slug: 'angle-modulation',
  title: 'Angle Modulation',
  subtitle:
    'Frequency Modulation (FM), Phase Modulation (PM), Bessel sidebands, Carson’s rule, Phase-Locked Loops (PLL), and noise threshold',
  status: 'published',
  version: '1.1.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Explore constant-height frequency and phase modulation, learn how Carson’s rule predicts FM bandwidth, and see how FM trades spectrum for strong noise resistance.',
  prerequisites: ['Chapter 1: Analytic Signal & Phase', 'Chapter 2: Amplitude Modulation'],
  objectives: [
    {
      id: 'ch3-obj-1',
      code: 'LO-3.1',
      statement: 'Connect instantaneous phase θ(t) and instantaneous frequency fi(t) for FM and PM waves.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch3-obj-2',
      code: 'LO-3.2',
      statement: 'Compare Narrowband and Wideband FM spectra using Bessel weights Jn(β) and Carson’s bandwidth rule.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch3-obj-3',
      code: 'LO-3.3',
      statement: 'Explain frequency discriminators, Phase-Locked Loops (PLL), and why FM breaks down below the ~10 dB noise threshold.',
      bloomLevel: 'analyze',
    },
  ],
  topicTitles: [
    'Frequency & Phase Modulation Principles',
    'Bessel Sidebands & Carson’s Rule',
    'Narrowband vs. Wideband FM',
    'FM Discriminators, PLL & Threshold Effect',
  ],
  topics: [
    {
      id: 'ch3-topic-1',
      slug: 'fm-and-pm-principles',
      chapterId: 'dc-ch3',
      order: 1,
      title: 'Frequency & Phase Modulation Principles',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 20,
      introduction:
        'Instead of changing the carrier height like AM, Angle Modulation keeps carrier height steady at Ac and hides the message inside the carrier angle θi(t). Phase Modulation (PM) changes angle directly with m(t), while Frequency Modulation (FM) changes instantaneous frequency with m(t).',
      objectives: [
        {
          id: 'ch3-t1-obj1',
          code: 'LO-3.1a',
          statement: 'Compute instantaneous phase θi(t) and instantaneous frequency fi(t) for FM and PM.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch3-t1-obj2',
          code: 'LO-3.1b',
          statement: 'Show how PM frequency swing Δf = kp Am fm grows with message frequency fm.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Chapter 1 Analytic Signal & Phase'],
      concepts: [
        {
          id: 'ch3-c1a',
          title: 'Constant Height & Nonlinear Behavior',
          summary: 'Both FM and PM follow s(t) = Ac cos(θi(t)), keeping average transmitted power constant at Ac²/2 at all times.',
          whyItExists: 'Power-saving radio and satellite amplifiers work best when the wave height never changes.',
          howItWorks: 'Because cos(ωct + φ(t)) is nonlinear, adding two messages together creates extra combination sidebands instead of a simple sum.',
          keyTakeaways: [
            'Instantaneous frequency equals the time derivative of total phase divided by 2π: fi(t) = (1/2π) dθi/dt.',
            'In PM, peak phase swing Δθ = kp Am stays fixed, while frequency swing Δf grows with fm.',
            'In FM, peak frequency swing Δf = kf Am stays fixed, while index β = Δf / fm shrinks as fm rises.',
          ],
        },
      ],
      theoryParagraphs: [
        'For an angle-modulated carrier s(t) = Ac cos(2πfc t + φ(t)), instantaneous frequency is fi(t) = fc + (1/2π) dφ/dt. In Phase Modulation (PM), phase tracks the message directly: φ(t) = kp m(t). In Frequency Modulation (FM), instantaneous frequency tracks m(t): fi(t) = fc + kf m(t), which means phase equals the time integral of m(t).',
        'Because integration and differentiation link FM and PM, sending the derivative of m(t) into an FM modulator gives PM. Notice a key difference for sine tones m(t) = Am cos(2πfm t): FM keeps peak frequency swing Δf = kf Am fixed at all audio pitches, while PM peak frequency swing Δf = kp Am fm doubles whenever audio pitch fm doubles.',
      ],
      equations: [
        {
          id: 'eq-inst-freq',
          name: 'Instantaneous Phase & Frequency Relationship',
          latex: '\\theta_i(t) = 2\\pi f_c t + \\phi(t), \\qquad f_i(t) = \\frac{1}{2\\pi}\\frac{d\\theta_i(t)}{dt} = f_c + \\frac{1}{2\\pi}\\frac{d\\phi(t)}{dt}',
          variables: [
            { symbol: '\\phi(t)', meaning: 'Instantaneous phase shift away from carrier', unit: 'rad' },
            { symbol: 'f_i(t)', meaning: 'Instantaneous carrier frequency', unit: 'Hz' },
          ],
          assumptions: ['Carrier frequency fc is much larger than peak frequency swing Δf'],
          physicalInterpretation: 'Frequency is simply how fast the carrier phase angle turns per second.',
        },
        {
          id: 'eq-pm-fm-forms',
          name: 'PM vs. FM Waveforms',
          latex: 's_{\\text{PM}}(t) = A_c \\cos\\big(2\\pi f_c t + k_p m(t)\\big), \\quad s_{\\text{FM}}(t) = A_c \\cos\\!\\left(2\\pi f_c t + 2\\pi k_f \\int_{-\\infty}^t m(\\tau)\\,d\\tau\\right)',
          variables: [
            { symbol: 'k_p', meaning: 'Phase sensitivity', unit: 'rad/V' },
            { symbol: 'k_f', meaning: 'Frequency sensitivity', unit: 'Hz/V' },
          ],
          assumptions: ['Zero initial phase offset'],
          physicalInterpretation: 'Taking the derivative before FM gives PM; integrating before PM gives FM.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Finding Peak Frequency Swing in Sinusoidal PM',
          explanation: 'Set φ(t) = kp Am sin(2πfm t) and take the time derivative divided by 2π.',
          latex: 'f_i(t) = f_c + \\frac{1}{2\\pi}\\frac{d}{dt}[k_p A_m \\sin(2\\pi f_m t)] = f_c + (k_p A_m f_m)\\cos(2\\pi f_m t) \\implies \\Delta f_{\\text{PM}} = k_p A_m f_m',
        },
      ],
      visualExplanationNote:
        'Change Phase Deviation (kp·Am) below on a Sine or Square wave. Notice on the I/Q circle that the signal always stays on the fixed outer ring even as the angle swings back and forth.',
      simulation: {
        id: 'sim-ch3-pm',
        title: 'Phase Modulation & Instantaneous Angle Lab',
        description: 'Inspect constant-height PM signals and unwrapped phase recovery.',
        presetMode: 'pm-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'pm',
          demodulationScheme: 'phase-pm',
          modulationIndex: 1.8,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Deep-Space Phase Links & Pre-emphasized FM', role: 'Phase modulation forms the basis of digital Phase Shift Keying (PSK) and indirect FM radio transmitters.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-1a',
          title: 'FM vs. PM Frequency Swing When Pitch Doubles',
          problemStatement: 'A 2 V sine wave modulates a carrier. At fm = 1 kHz, both FM (kf = 5 kHz/V) and PM (kp = 5 rad/V) have Δf = 10 kHz. What happens to Δf if fm doubles to 2 kHz?',
          given: ['Am = 2 V', 'kf = 5 kHz/V', 'kp = 5 rad/V', 'fm increases from 1 kHz to 2 kHz'],
          steps: [
            {
              label: 'Check FM peak frequency swing',
              mathLatex: '\\Delta f_{\\text{FM}} = k_f A_m = (5\\text{ kHz/V})(2\\text{ V}) = 10\\text{ kHz}',
              explanation: 'FM swing depends only on voltage height, so Δf stays at 10 kHz (while β drops from 10 to 5).',
            },
            {
              label: 'Check PM peak frequency swing',
              mathLatex: '\\Delta f_{\\text{PM}} = k_p A_m f_m = (5)(2)(2\\text{ kHz}) = 20\\text{ kHz}',
              explanation: 'PM frequency swing doubles to 20 kHz while Δθ = kp Am stays at 10 rad.',
            },
          ],
          finalAnswer: 'FM: Δf stays 10 kHz; PM: Δf doubles to 20 kHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-1a',
          myth: 'Doubling the tone frequency fm leaves peak frequency swing unchanged in PM just like FM.',
          reality: 'In PM, Δf = kp Am fm doubles whenever fm doubles because frequency is the derivative of phase.',
          engineeringConsequence: 'High-speed digital phase switches must be smoothed so they do not splash into neighboring channels.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-1a',
          prompt: 'Find the instantaneous frequency fi(t) of s(t) = 5 cos(2π × 10⁶ t + 3 sin(2π × 10³ t)).',
          hint: 'Differentiate the inside angle and divide by 2π.',
          solutionSummary: 'fi(t) = 1 MHz + 3 kHz cos(2π × 10³ t), giving Δf = 3 kHz and β = 3.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-1a',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-1',
          type: 'conceptual',
          prompt: 'For a constant-height angle wave s(t) = Ac cos(2πfc t + φ(t)), how does average transmitted power change with modulation index?',
          options: [
            'Power grows as β²',
            'Power drops when the carrier hits a null',
            'Average power always stays fixed at Ac²/2 regardless of β or Δθ',
            'Power becomes zero when φ(t) = π/2',
          ],
          correctIndex: 2,
          explanation: 'Because the wave height never changes from Ac, average transmitted power is always Ac²/2.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Angle modulation hides the message inside carrier phase (PM) or frequency (FM).',
        'Fixed height Ac lets radio power amplifiers run at peak efficiency.',
        'FM and PM connect directly through integration and differentiation.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch3-topic-2',
      slug: 'fm-bessel-and-carsons-rule',
      chapterId: 'dc-ch3',
      order: 2,
      title: 'Bessel Sidebands & Carson’s Rule',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 24,
      introduction:
        'A pure sine tone in FM creates many sideband pairs whose heights follow Bessel functions Jn(β). Even though those sidebands stretch forever in theory, almost all signal energy fits cleanly inside Carson’s bandwidth rule.',
      objectives: [
        {
          id: 'ch3-t2-obj1',
          code: 'LO-3.2a',
          statement: 'Use Carson’s rule BT = 2(β + 1)fm and read Bessel sideband amplitudes Jn(β).',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Topic 3.1 Angle Modulation Principles'],
      concepts: [
        {
          id: 'ch3-c2',
          title: 'Bessel Sidebands & Carrier Zeros',
          summary: 'Increasing modulation index β = Δf / fm spreads fixed power Ac²/2 out across sidebands at fc ± n·fm.',
          whyItExists: 'Government regulators need reliable bandwidth formulas so radio stations do not collide.',
          howItWorks: 'As β grows, the center carrier term J0(β) shrinks and even hits zero at β ≈ 2.405 as power moves into outer sidebands.',
          keyTakeaways: [
            'Single-tone FM puts frequency spikes at fc ± n·fm for integers n.',
            'Carson’s rule BT = 2(β + 1)fm = 2(Δf + fm) holds about 98% of total FM power.',
            'Total power always stays conserved: J0²(β) + 2∑Jn²(β) = 1.',
          ],
        },
      ],
      theoryParagraphs: [
        'When a pure tone m(t) = Am cos(2πfm t) modulates FM, the signal becomes Ac cos(2πfc t + β sin(2πfm t)), where modulation index β = Δf / fm. Expanding this gives spectral lines at fc ± n·fm with heights Ac·Jn(β).',
        'At β ≈ 2.405, J0(2.405) equals zero, meaning the center carrier line completely disappears and 100% of the power sits in the sidebands. Because |Jn(β)| drops sharply once |n| exceeds β + 1, Carson’s rule BT = 2(β + 1)fm gives a practical estimate of channel width.',
      ],
      equations: [
        {
          id: 'eq-fm-bessel',
          name: 'Single-Tone FM Bessel Expansion',
          latex: 's_{\\text{FM}}(t) = A_c \\sum_{n=-\\infty}^{\\infty} J_n(\\beta) \\cos\\big(2\\pi (f_c + n f_m) t\\big)',
          variables: [
            { symbol: '\\beta', meaning: 'FM modulation index (Δf / fm)' },
            { symbol: 'J_n(\\beta)', meaning: 'Bessel function of the first kind, order n' },
          ],
          assumptions: ['Single sine-tone message m(t) = Am cos(2πfm t)'],
          physicalInterpretation: 'Predicts every sideband height and where the center carrier hits zero (such as β ≈ 2.405).',
        },
        {
          id: 'eq-carson',
          name: 'Carson’s Bandwidth Rule',
          latex: 'B_T = 2(\\beta + 1) f_m = 2(\\Delta f + f_m)',
          variables: [
            { symbol: 'B_T', meaning: '98%-power transmission bandwidth', unit: 'Hz' },
            { symbol: '\\Delta f', meaning: 'Peak frequency swing away from fc', unit: 'Hz' },
          ],
          assumptions: ['Works smoothly for both narrowband (β << 1) and wideband (β >> 1) FM'],
          physicalInterpretation: 'Measures how much extra bandwidth FM uses in exchange for better noise resistance.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Conservation of Total FM Power',
          explanation: 'Add up all sideband powers using the Bessel sum rule J0²(β) + 2∑Jn²(β) = 1.',
          latex: 'P_{\\text{FM}} = \\frac{A_c^2}{2} \\sum_{n=-\\infty}^{\\infty} J_n^2(\\beta) = \\frac{A_c^2}{2}',
        },
      ],
      visualExplanationNote:
        'At the starting β = 2.40 below, look at the center line at 640 Hz—it almost vanishes (first Bessel null) while sideband pairs at 640 ± 40n Hz fill the shaded Carson band.',
      simulation: {
        id: 'sim-ch3-fm',
        title: 'FM Bessel Spectrum & Carson Bandwidth Explorer',
        description: 'Sweep β from 0.4 to 5.0 to watch carrier nulls and sidebands appear.',
        presetMode: 'fm-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 2.4,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'FM Radio Broadcast & Two-Way VHF', role: '88–108 MHz FM stations use Δf = 75 kHz and fm = 15 kHz (β = 5, BT = 180 kHz inside 200 kHz slots).' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-1',
          title: 'Broadcast FM Carson Bandwidth',
          problemStatement: 'An FM broadcast station uses peak swing Δf = 75 kHz for audio up to fm = 15 kHz. Find β and Carson bandwidth.',
          given: ['Δf = 75 kHz', 'fm = 15 kHz'],
          steps: [
            {
              label: 'Find modulation index β',
              mathLatex: '\\beta = \\frac{\\Delta f}{f_m} = \\frac{75\\text{ kHz}}{15\\text{ kHz}} = 5.0',
              explanation: 'β = 5 puts the broadcast firmly in Wideband FM (WBFM).',
            },
            {
              label: 'Apply Carson’s rule',
              mathLatex: 'B_T = 2(\\beta + 1) f_m = 2(6)(15\\text{ kHz}) = 180\\text{ kHz}',
              explanation: '180 kHz fits neatly inside the standard 200 kHz radio station spacing.',
            },
          ],
          finalAnswer: 'β = 5.0, Carson Bandwidth BT = 180 kHz.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-1',
          myth: 'FM bandwidth is always just 2·Δf.',
          reality: 'Even when Δf is tiny, sidebands still reach out by at least ±fm; Carson’s rule includes both: 2(Δf + fm).',
          engineeringConsequence: 'Leaving out +2fm underestimates channel width and causes neighbor-channel interference.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-1',
          prompt: 'If message height Am doubles while tone frequency fm stays fixed, how do β and Carson bandwidth change in FM vs. PM?',
          hint: 'In FM, Δf ∝ Am; in PM, Δθ ∝ Am and Δf = kp Am fm.',
          solutionSummary: 'Both FM and PM double β (or Δθ) when Am doubles, making BT wider.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-1',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-2',
          type: 'numerical',
          prompt: 'An FM wave has Δf = 40 kHz and modulating tone fm = 10 kHz. What is its Carson bandwidth BT?',
          options: ['50 kHz', '80 kHz', '100 kHz', '120 kHz'],
          correctIndex: 2,
          explanation: 'BT = 2(Δf + fm) = 2(40 + 10) = 100 kHz.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'Bessel functions Jn(β) set the strength of every FM sideband.',
        'At β ≈ 2.405, the center carrier spike vanishes (J0 = 0).',
        'Carson’s rule gives channel width BT = 2(β + 1)fm.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch3-topic-3',
      slug: 'narrowband-vs-wideband-fm',
      chapterId: 'dc-ch3',
      order: 3,
      title: 'Narrowband vs. Wideband FM',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'Depending on modulation index β, FM operates in two main ways. Narrowband FM (NBFM, β << 1) uses the same narrow 2W width as AM for two-way voice radios, while Wideband FM (WBFM, β > 1) spreads across a wider band to greatly improve signal quality when noise is present.',
      objectives: [
        {
          id: 'ch3-t3-obj1',
          code: 'LO-3.2b',
          statement: 'Simplify Narrowband FM when β << 1 and compare its phasor arrow against Conventional AM.',
          bloomLevel: 'analyze',
        },
        {
          id: 'ch3-t3-obj2',
          code: 'LO-3.2c',
          statement: 'Design an Armstrong indirect WBFM transmitter using frequency multipliers and mixers.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Topic 3.2 Bessel Sidebands & Carson’s Rule'],
      concepts: [
        {
          id: 'ch3-c3a',
          title: 'Narrowband FM (NBFM) vs. AM Phasors',
          summary: 'When |φ(t)| << 1 rad, cos(φ) ≈ 1 and sin(φ) ≈ φ, giving s_NBFM(t) ≈ Ac[cos(ωct) − φ(t)sin(ωct)].',
          whyItExists: 'Police, fire, and aviation radios need FM’s noise-clipping resistance inside tight 12.5–25 kHz slots.',
          howItWorks: 'AM adds sidebands in line with the carrier (changing wave height), whereas NBFM adds sidebands at 90° (tilting carrier angle).',
          keyTakeaways: [
            'NBFM uses BT ≈ 2W (only the carrier and first sideband pair are significant).',
            'NBFM flips the sign of one sideband compared to AM.',
            'Armstrong indirect FM starts with a steady crystal NBFM oscillator and scales Δf up with multipliers.',
          ],
        },
      ],
      theoryParagraphs: [
        'Expanding Ac cos(2πfc t + φ(t)) gives Ac cos(ωct)cos(φ) − Ac sin(ωct)sin(φ). When phase swing stays small (|φ(t)| << 1 rad, or β ≤ 0.3), cos(φ) ≈ 1 and sin(φ) ≈ φ(t). This simplifies Narrowband FM to Ac cos(ωct) − Ac φ(t)sin(ωct), which takes about 2W bandwidth—just like AM.',
        'Building Wideband FM (β = 5+) directly with a Voltage-Controlled Oscillator (VCO) can drift with temperature. Instead, Armstrong’s indirect method starts with a rock-steady crystal NBFM stage (β1 ≈ 0.2), feeds it through frequency multipliers (×n, multiplying both fc and Δf/β by n), and uses a frequency mixer to shift fc to the target band without changing Δf.',
      ],
      equations: [
        {
          id: 'eq-nbfm-approx',
          name: 'Narrowband FM Small-Angle Approximation',
          latex: 's_{\\text{NBFM}}(t) \\approx A_c \\cos(2\\pi f_c t) - A_c \\phi(t)\\sin(2\\pi f_c t), \\qquad |\\phi(t)| \\ll 1\\text{ rad}',
          variables: [
            { symbol: '\\phi(t)', meaning: 'Phase integral 2π kf ∫ m(τ) dτ', unit: 'rad' },
          ],
          assumptions: ['Small modulation index β ≲ 0.3'],
          physicalInterpretation: 'Sidebands sit at 90° to the carrier, wobbling angle while keeping height nearly flat.',
        },
        {
          id: 'eq-armstrong-mult',
          name: 'Frequency Multiplier & Mixer Scaling',
          latex: 'f_{c,\\text{out}} = n f_{c,\\text{in}} \\pm f_{\\text{LO}}, \\qquad \\Delta f_{\\text{out}} = n \\Delta f_{\\text{in}}, \\qquad \\beta_{\\text{out}} = n \\beta_{\\text{in}}',
          variables: [
            { symbol: 'n', meaning: 'Whole-number frequency multiplier factor' },
            { symbol: 'f_{\\text{LO}}', meaning: 'Local mixer oscillator frequency', unit: 'Hz' },
          ],
          assumptions: ['Filter selects the target harmonic or sum/difference output'],
          physicalInterpretation: 'Multipliers scale both fc and β; mixers shift only fc and leave Δf untouched.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Tracking Deviation in a Two-Stage Armstrong Chain',
          explanation: 'Pass NBFM through a ×N1 multiplier, shift with a mixer f_LO, and pass through a ×N2 multiplier.',
          latex: '\\beta_{\\text{final}} = (N_1 N_2) \\beta_{\\text{NBFM}}, \\qquad f_{c,\\text{final}} = N_2 |N_1 f_{c0} \\pm f_{\\text{LO}}|',
        },
      ],
      visualExplanationNote:
        'Start in Narrowband FM (β = 0.40) below—only one sideband pair (±40 Hz) stands next to the carrier. Drag β up to 4.5 to watch the spectrum spread into Wideband FM.',
      simulation: {
        id: 'sim-ch3-nbfm-wbfm',
        title: 'Narrowband vs. Wideband FM Transition Lab',
        description: 'Move β from NBFM (0.4) to WBFM (4.5) and watch bandwidth expand.',
        presetMode: 'fm-modulation',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          modulationIndex: 0.4,
          carrierFreqHz: 640,
          awgnEnabled: false,
        },
      },
      practicalApplications: [
        { system: 'Armstrong Indirect FM Broadcast Transmitters', role: 'Creates crystal-stable 88–108 MHz wideband FM stations from low-drift NBFM stages.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-3',
          title: 'Designing an Armstrong WBFM Transmitter',
          problemStatement: 'A crystal NBFM stage runs at fc0 = 200 kHz with Δf0 = 25 Hz. We need fc = 91.2 MHz and Δf = 75 kHz using multipliers and one down-mixer.',
          given: ['fc0 = 200 kHz', 'Δf0 = 25 Hz', 'Target fc = 91.2 MHz', 'Target Δf = 75 kHz'],
          steps: [
            {
              label: 'Find total multiplication n = Δf / Δf0',
              mathLatex: 'n = \\frac{75\\text{ kHz}}{25\\text{ Hz}} = 3000 = 60 \\times 50',
              explanation: 'Split into N1 = 60 before the mixer and N2 = 50 after the mixer.',
            },
            {
              label: 'Find the mixer oscillator frequency f_LO',
              mathLatex: 'f_2 = \\frac{91.2\\text{ MHz}}{50} = 1.824\\text{ MHz}, \\quad f_1 = 60(200\\text{ kHz}) = 12\\text{ MHz} \\implies f_{\\text{LO}} = 12 - 1.824 = 10.176\\text{ MHz}',
              explanation: 'Mixing 12 MHz with 10.176 MHz gives 1.824 MHz (deviation 1.5 kHz); the final ×50 yields 91.2 MHz at Δf = 75 kHz.',
            },
          ],
          finalAnswer: 'Use ×60 → difference mixer (f_LO = 10.176 MHz) → ×50.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-3',
          myth: 'Frequency mixers multiply FM index β the same way frequency multipliers do.',
          reality: 'Mixers shift every frequency by the same amount ±f_LO, leaving spacing Δf and β unchanged.',
          engineeringConsequence: 'Only harmonic frequency multipliers increase FM deviation.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-3',
          prompt: 'Compare Carson bandwidth for NBFM (β = 0.2, fm = 3 kHz) vs. WBFM (β = 5, fm = 3 kHz).',
          hint: 'Use BT = 2(β + 1)fm.',
          solutionSummary: 'NBFM: 2(1.2)(3) = 7.2 kHz (about 2fm = 6 kHz); WBFM: 2(6)(3) = 36 kHz.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-3',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-3',
          type: 'numerical',
          prompt: 'An NBFM wave at fc = 150 kHz with Δf = 50 Hz passes through a ×12 multiplier and then a mixer subtracting 1.0 MHz. What are the final fc and Δf?',
          options: [
            'fc = 800 kHz, Δf = 50 Hz',
            'fc = 800 kHz, Δf = 600 Hz',
            'fc = 1.8 MHz, Δf = 600 Hz',
            'fc = 800 kHz, Δf = 1.2 kHz',
          ],
          correctIndex: 1,
          explanation: 'The ×12 stage scales fc to 1.8 MHz and Δf to 600 Hz; subtracting 1.0 MHz moves fc to 800 kHz while Δf stays 600 Hz.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'NBFM (β << 1) uses roughly 2W bandwidth with 90° sidebands.',
        'Armstrong transmitters boost Δf with multipliers and shift fc with mixers.',
        'WBFM uses more bandwidth, but it greatly improves signal quality when noise is present.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch3-topic-4',
      slug: 'fm-discriminators-pll-threshold',
      chapterId: 'dc-ch3',
      order: 4,
      title: 'FM Discriminators, PLL & Threshold Effect',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 24,
      introduction:
        'To recover an FM message, the receiver converts changing frequency back into changing voltage. Receivers use a hard amplitude limiter paired with a frequency discriminator or a Phase-Locked Loop (PLL), though both break down sharply when Signal-to-Noise Ratio (SNR) drops below ~10–12 dB.',
      objectives: [
        {
          id: 'ch3-t4-obj1',
          code: 'LO-3.3a',
          statement: 'Explain how a hard limiter, time differentiator, and envelope detector recover an FM signal.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch3-t4-obj2',
          code: 'LO-3.3b',
          statement: 'Describe Phase-Locked Loop (PLL) tracking and explain what causes FM threshold click spikes at low SNR.',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 3.2 Carson’s Rule', 'Topic 2.3 Envelope Detection'],
      concepts: [
        {
          id: 'ch3-c4a',
          title: 'Limiter-Discriminator & Quadrature DSP Detection',
          summary: 'A hard limiter shaves off amplitude noise spikes; differentiating FM turns frequency swings into an AM envelope proportional to fc + kf m(t).',
          whyItExists: 'Car ignitions, power lines, and fading add amplitude noise that must be erased before measuring frequency.',
          howItWorks: 'Digital receivers compute angle differences directly from I/Q samples: arg(z[n]·z*[n−1]), avoiding tuned analog coils.',
          keyTakeaways: [
            'Hard limiters hold signal height flat without changing zero-crossing timing.',
            'Taking the time derivative of s_FM(t) converts frequency into height.',
            'Below ~10–12 dB pre-detection SNR, noise wraps the I/Q vector around zero and causes loud 2π click spikes.',
          ],
        },
        {
          id: 'ch3-c4b',
          title: 'Phase-Locked Loop (PLL) Demodulation',
          summary: 'A feedback loop tunes an internal Voltage-Controlled Oscillator (VCO) to match incoming phase; its tuning voltage equals m(t).',
          whyItExists: 'PLLs follow narrow signals smoothly and lower the FM threshold by 3–5 dB compared to basic discriminators.',
          howItWorks: 'A phase detector and loop filter steer the VCO to match fi(t) = fc + kf m(t), so the steering voltage reproduces m(t).',
          keyTakeaways: [
            'A PLL acts like a self-tuning narrow tracking filter.',
            'Needs no bulky analog coils, making it easy to build on a silicon chip.',
          ],
        },
      ],
      theoryParagraphs: [
        'Differentiating s_FM(t) = Ac cos(2πfc t + 2π kf ∫ m(τ)dτ) produces ds/dt = −2πAc[fc + kf m(t)]sin(θi(t)). As long as fc > kf|m(t)|, the envelope of this differentiated wave equals 2πAc[fc + kf m(t)]. An envelope detector and DC blocker then recover m(t), after a hard limiter strips away amplitude noise first.',
        'Digital Software-Defined Radios (SDRs) simply measure the angle change between consecutive complex I/Q samples: Δθ[n] = arg(z[n]·z*[n−1]). Alternatively, a Phase-Locked Loop locks an internal VCO onto the wave. However, if noise grows strong enough (below ~10–12 dB pre-detection SNR) to swing the signal vector around the origin, phase jumps suddenly by ±2π and creates loud click spikes—known as the FM threshold effect.',
      ],
      equations: [
        {
          id: 'eq-fm-diff',
          name: 'Differentiator FM-to-AM Conversion',
          latex: '\\frac{d s_{\\text{FM}}(t)}{dt} = -2\\pi A_c \\big[f_c + k_f m(t)\\big]\\sin\\big(2\\pi f_c t + \\phi(t)\\big)',
          variables: [
            { symbol: 'k_f', meaning: 'Transmitter frequency sensitivity', unit: 'Hz/V' },
          ],
          assumptions: ['Hard limiter keeps Ac steady and fc + kf m(t) > 0'],
          physicalInterpretation: 'Turns frequency swings into wave height changes that an envelope detector can read.',
        },
        {
          id: 'eq-quad-fm-dsp',
          name: 'Discrete Quadrature FM Discriminator',
          latex: '\\hat{m}[n] \\propto \\arg\\!\\big(z[n]\\, z^*[n-1]\\big) = \\text{atan2}\\!\\big(\\text{Im}\\{z[n]z^*[n-1]\\},\\, \\text{Re}\\{z[n]z^*[n-1]\\}\\big)',
          variables: [
            { symbol: 'z[n]', meaning: 'Complex I/Q sample at step n' },
          ],
          assumptions: ['Phase change between adjacent samples stays within (−π, +π)'],
          physicalInterpretation: 'Measures step-to-step phase speed directly in digital hardware.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'PLL Control Voltage Equilibrium',
          explanation: 'When locked, the VCO frequency matches incoming frequency shift kf m(t). Dividing by VCO gain kv gives the control voltage.',
          latex: 'k_v v_{\\text{ctrl}}(t) = 2\\pi k_f m(t) \\implies v_{\\text{ctrl}}(t) = \\frac{2\\pi k_f}{k_v} m(t)',
        },
      ],
      visualExplanationNote:
        'Drop the Channel SNR slider below from 18 dB down toward 5 dB. Watch sharp spikes appear on the amber recovered trace when noise forces phase jumps across the FM threshold.',
      simulation: {
        id: 'sim-ch3-threshold',
        title: 'FM Quadrature Discriminator & Threshold Effect Lab',
        description: 'Move Channel SNR across the ~10 dB FM threshold and watch Output SINAD drop.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
      practicalApplications: [
        { system: 'Satellite FM Feedback (FMFB) & PLL Receivers', role: 'Shrink tracking loop noise bandwidth to push the FM threshold down from ~12 dB to ~7 dB for weak space links.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch3-4',
          title: 'PLL Control Voltage Output',
          problemStatement: 'An FM wave has peak swing Δf = 30 kHz. A locked PLL uses a VCO with gain kv / (2π) = 10 kHz/V. Find the peak output voltage.',
          given: ['Δf = 30 kHz', 'kv / (2π) = 10 kHz/V'],
          steps: [
            {
              label: 'Divide Δf by VCO sensitivity',
              mathLatex: 'V_{\\text{peak}} = \\frac{\\Delta f}{k_v / (2\\pi)} = \\frac{30\\text{ kHz}}{10\\text{ kHz/V}} = 3.0\\text{ V}',
              explanation: 'PLL output voltage depends only on VCO linearity, not incoming signal strength.',
            },
          ],
          finalAnswer: 'Peak recovered output voltage = 3.0 V.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch3-4',
          myth: 'Hard limiters ruin FM waves because flattening the peaks creates distortion.',
          reality: 'Flattening peaks only creates high harmonics at 3fc and 5fc (which the bandpass filter removes) while keeping the zero-crossings intact where FM information lives.',
          engineeringConsequence: 'FM receivers purposely use hard limiters to wipe out amplitude noise before demodulation.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch3-4',
          prompt: 'Why does making β too huge eventually hurt weak-signal FM reception?',
          hint: 'Remember input noise power N = N0 BT grows wider as Carson bandwidth BT = 2(β + 1)fm grows.',
          solutionSummary: 'A wider RF filter lets in more noise before the detector, pushing pre-detection SNR below the ~10 dB threshold.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch3-4',
          chapterId: 'dc-ch3',
          topicId: 'ch3-topic-4',
          type: 'conceptual',
          prompt: 'What causes loud click spikes (the FM Threshold Effect) when input SNR falls below ~10 dB?',
          options: [
            'The transmitter antenna stops oscillating',
            'Noise vectors overpower the carrier and loop around zero, causing sudden ±2π phase jumps',
            'Bessel function J0 equals zero',
            'The baseband low-pass filter fails',
          ],
          correctIndex: 1,
          explanation: 'When noise briefly wraps the signal vector around the origin, phase jumps by ±2π and turns into a sharp spike after differentiation.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Hard limiters erase AM noise; discriminators or PLLs turn frequency back into voltage.',
        'Digital quadrature discriminators measure arg(z[n] z*[n-1]).',
        'Below ~10–12 dB pre-detection SNR, 2π phase clicks trigger rapid FM threshold collapse.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
  ],
};

export const chapter4Noise: ChapterModule = {
  id: 'dc-ch4',
  subjectId: 'digital-communications',
  number: 4,
  slug: 'noise-and-performance',
  title: 'Noise and Performance',
  subtitle:
    'Additive White Gaussian Noise (AWGN), noise power, Pre-Detection vs. Post-Detection SNR, Figure of Merit, and modulation comparisons',
  status: 'published',
  version: '1.1.0',
  milestone: 'Milestone 1–3 Core',
  difficulty: 'intermediate',
  description:
    'Measure thermal noise in receivers, track Signal-to-Noise Ratio (SNR) before and after detection, and compare AM, DSB-SC, SSB, and FM noise resistance.',
  prerequisites: ['Chapters 1–3', 'Basic probability and variance'],
  objectives: [
    {
      id: 'ch4-obj-1',
      code: 'LO-4.1',
      statement: 'Compute noise power N = N0 B inside a filter of width B for white noise with density N0/2.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch4-obj-2',
      code: 'LO-4.2',
      statement: 'Compare pre-detection SNR, post-detection SNR, and Figure of Merit (FoM) across DSB-SC, SSB, AM, and WBFM.',
      bloomLevel: 'evaluate',
    },
  ],
  topicTitles: [
    'AWGN & Noise Power Spectral Density',
    'Pre-Detection vs. Post-Detection SNR',
    'Figure of Merit Across Modulation Schemes',
    'Noise Performance Trade-Offs & FM Threshold',
  ],
  topics: [
    {
      id: 'ch4-topic-1',
      slug: 'awgn-and-noise-psd',
      chapterId: 'dc-ch4',
      order: 1,
      title: 'AWGN & Noise Power Spectral Density',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 20,
      introduction:
        'Any electronics warmer than absolute zero adds random thermal motion of electrons to weak radio signals. Engineers model this background hiss as Additive White Gaussian Noise (AWGN), which spreads evenly across all frequencies until limited by a receiver filter.',
      objectives: [
        {
          id: 'ch4-t1-obj1',
          code: 'LO-4.1a',
          statement: 'Compute total noise power N = N0 B from receiver noise temperature Te and filter bandwidth B.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t1-obj2',
          code: 'LO-4.1b',
          statement: 'Split bandpass noise into cosine and sine parts: n(t) = nI(t)cos(ωct) − nQ(t)sin(ωct).',
          bloomLevel: 'understand',
        },
      ],
      prerequisites: ['Chapters 1–3', 'Gaussian variance basics'],
      concepts: [
        {
          id: 'ch4-c1a',
          title: 'Flat Noise Floor & Bandpass Noise Split',
          summary: 'White noise has an even two-sided density N0/2 W/Hz. Filtering it to width B leaves finite noise power N = N0 B.',
          whyItExists: 'Wider filters let in more thermal hiss; keeping receiver filters tight cuts down noise before detection.',
          howItWorks: 'After a bandpass filter centered at fc of width B, noise splits into independent in-phase nI(t) and quadrature nQ(t) waves, each having power N0 B.',
          keyTakeaways: [
            'One-sided thermal noise density is N0 = kB Te, where Boltzmann’s constant kB = 1.38 × 10⁻²³ J/K.',
            'Noise power grows linearly with filter width B.',
            'nI(t) and nQ(t) are independent Gaussian waves with identical average power N0 B.',
          ],
        },
      ],
      theoryParagraphs: [
        'Thermal noise voltage in a receiver follows a zero-mean Gaussian bell curve at every instant, with flat two-sided Power Spectral Density (PSD) Sn(f) = N0/2 (Watts per Hertz), where N0 = kB Te. Because this noise adds directly to the signal, is spread evenly like white light across frequencies, and follows Gaussian statistics, it is named Additive White Gaussian Noise (AWGN).',
        'Passing AWGN through a bandpass filter of width B cuts total noise power down to N = N0 B. This narrowband noise can always be written as n(t) = nI(t)cos(2πfc t) − nQ(t)sin(2πfc t), where both nI(t) and nQ(t) are independent slow noise waves with the same power N0 B.',
      ],
      equations: [
        {
          id: 'eq-awgn-power',
          name: 'Filtered AWGN Noise Power',
          latex: 'S_n(f) = \\frac{N_0}{2} = \\frac{k_B T_e}{2}, \\qquad N = \\int_{-\\infty}^{\\infty} |H(f)|^2 S_n(f)\\,df = N_0 B',
          variables: [
            { symbol: 'N_0', meaning: 'Single-sided noise power density', unit: 'W/Hz' },
            { symbol: 'B', meaning: 'Positive receiver filter bandwidth', unit: 'Hz' },
            { symbol: 'T_e', meaning: 'Effective receiver noise temperature', unit: 'K' },
          ],
          assumptions: ['Flat white noise spectrum across passband B'],
          physicalInterpretation: 'Doubling filter width B doubles the thermal noise power (+3 dB).',
        },
        {
          id: 'eq-narrowband-noise',
          name: 'Quadrature Bandpass Noise Decomposition',
          latex: 'n(t) = n_I(t)\\cos(2\\pi f_c t) - n_Q(t)\\sin(2\\pi f_c t), \\qquad \\overline{n_I^2} = \\overline{n_Q^2} = \\overline{n^2} = N_0 B',
          variables: [
            { symbol: 'n_I(t), n_Q(t)', meaning: 'Uncorrelated slow Gaussian noise components', unit: 'V' },
          ],
          assumptions: ['Filter is symmetric around carrier fc'],
          physicalInterpretation: 'Lets coherent receivers throw away the orthogonal nQ(t) half of the noise.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Integrating Two-Sided Noise Density Over Passbands',
          explanation: 'A real bandpass filter of width B covers [+fc − B/2, +fc + B/2] and [−fc − B/2, −fc + B/2], giving a total width of 2B.',
          latex: 'N = 2 \\cdot B \\cdot \\left(\\frac{N_0}{2}\\right) = N_0 B',
        },
      ],
      visualExplanationNote:
        'Change Channel SNR below and look at the flat blue Rx noise floor across the frequency graph—lowering SNR lifts that noise floor evenly across all frequencies.',
      simulation: {
        id: 'sim-ch4-awgn-psd',
        title: 'AWGN Noise Floor & Spectral Density Analyzer',
        description: 'View a flat white Gaussian noise floor below modulated signal peaks.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 2.5,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 16,
        },
      },
      practicalApplications: [
        { system: 'Cooled Satellite Ground Station Amplifiers', role: 'Chilling front-end amplifiers to 20 K cuts noise density N0 = kB Te more than 10× compared to room temperature (290 K).' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-1a',
          title: 'Room-Temperature Noise Floor in dBm',
          problemStatement: 'Find the thermal noise power at room temperature T = 290 K inside a 10 MHz wireless band (kB = 1.38 × 10⁻²³ J/K) in Watts and dBm.',
          given: ['T = 290 K', 'B = 10⁷ Hz', 'kB = 1.38 × 10⁻²³ J/K'],
          steps: [
            {
              label: 'Compute N0 = kB T',
              mathLatex: 'N_0 = (1.38 \\times 10^{-23})(290) = 4.002 \\times 10^{-21}\\text{ W/Hz} \\;(-174\\text{ dBm/Hz})',
              explanation: '−174 dBm/Hz is the classic room-temperature thermal noise floor.',
            },
            {
              label: 'Multiply by 10 MHz bandwidth',
              mathLatex: 'N = N_0 B = 4.002 \\times 10^{-14}\\text{ W} = -104\\text{ dBm}',
              explanation: 'Adding 10 log10(10⁷) = +70 dB to −174 dBm/Hz gives −104 dBm.',
            },
          ],
          finalAnswer: 'N = 4.0 × 10⁻¹⁴ W (−104 dBm).',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-1a',
          myth: 'White Gaussian noise grows larger when you transmit a stronger signal.',
          reality: 'Thermal noise stays constant regardless of transmit power; sending a stronger signal raises Signal-to-Noise Ratio (SNR) by boosting the numerator.',
          engineeringConsequence: 'To improve SNR, engineers boost received signal power, narrow the receiver filter, or cool/quiet the front-end amplifier.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-1a',
          prompt: 'By how many decibels does receiver noise power grow when filter width increases from 25 kHz to 200 kHz?',
          hint: 'Calculate 10 log10(B2 / B1).',
          solutionSummary: '8× wider bandwidth adds 10 log10(8) = +9.03 dB of noise power.',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-1a',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-1',
          type: 'numerical',
          prompt: 'At room temperature (N0 = −174 dBm/Hz), what is the thermal noise power in an ideal 1 MHz receiver channel?',
          options: ['−174 dBm', '−114 dBm', '−104 dBm', '−84 dBm'],
          correctIndex: 1,
          explanation: '−174 dBm/Hz + 10 log10(10⁶ Hz) = −174 + 60 = −114 dBm.',
          difficulty: 'foundational',
        },
      ],
      summary: [
        'AWGN has flat spectral density N0/2 and Gaussian amplitude spread.',
        'Filtered noise power equals N = N0 B.',
        'Narrowband noise splits cleanly into orthogonal cosine and sine components nI and nQ.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch4-topic-2',
      slug: 'pre-vs-post-detection-snr',
      chapterId: 'dc-ch4',
      order: 2,
      title: 'Pre-Detection vs. Post-Detection SNR',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Engineers track two different Signal-to-Noise Ratios: Pre-Detection SNR right before the detector (measured across RF bandwidth BT) and Post-Detection SNR at the final output (measured across message width W). How the detector handles noise can shrink, keep, or boost final output clarity.',
      objectives: [
        {
          id: 'ch4-t2-obj1',
          code: 'LO-4.2b',
          statement: 'Compute Pre-Detection SNR (SR / (N0 BT)), baseband reference SNR γ = SR / (N0 W), and Post-Detection SNR.',
          bloomLevel: 'apply',
        },
        {
          id: 'ch4-t2-obj2',
          code: 'LO-4.2c',
          statement: 'Explain why coherent detection throws away the orthogonal sine noise component nQ(t).',
          bloomLevel: 'analyze',
        },
      ],
      prerequisites: ['Topic 4.1 AWGN & Noise PSD', 'Chapter 2 Coherent Detection'],
      concepts: [
        {
          id: 'ch4-c2a',
          title: 'Two Different SNR Measurements',
          summary: 'Pre-Detection SNR shows radio channel clarity inside BT; Post-Detection SNR shows final audio or data clarity inside W.',
          whyItExists: 'Because AM, SSB, and WBFM use different RF widths BT, looking only at Pre-Detection SNR gives an unfair comparison.',
          howItWorks: 'Coherent detection multiplies r(t) by cos(ωct), rejecting nQ(t) completely and cutting effective noise width from 2W down to W.',
          keyTakeaways: [
            'Pre-detection SNR = SR / (N0 BT).',
            'Baseband benchmark γ = SR / (N0 W) compares every method fairly at equal received power.',
            'In DSB-SC, pre-detection SNR is γ/2 (due to 2W width), yet coherent mixing restores post-detection SNR to γ.',
          ],
        },
      ],
      theoryParagraphs: [
        'Right before the demodulator, a bandpass filter of width BT lets in noise power N_pre = N0 BT, giving Pre-Detection SNR_i = SR / (N0 BT). Since Wideband FM needs a wide BT = 2(β + 1)fm, its Pre-Detection SNR looks lower than SSB at the exact same received signal power SR.',
        'What listeners actually hear, however, is Post-Detection SNR_o after the detector and baseband low-pass filter (width W). In coherent DSB-SC, multiplying r(t) by cos(ωct) cancels nQ(t) completely. Even though Pre-Detection SNR was half the baseband reference (γ/2), throwing away nQ cuts output noise power in half and brings Post-Detection SNR back up to γ.',
      ],
      equations: [
        {
          id: 'eq-pre-post-snr',
          name: 'Pre-Detection vs. Benchmark Baseband SNR',
          latex: '\\text{SNR}_{\\text{pre}} = \\frac{S_R}{N_0 B_T}, \\qquad \\gamma = \\text{SNR}_C = \\frac{S_R}{N_0 W} = \\frac{B_T}{W}\\,\\text{SNR}_{\\text{pre}}',
          variables: [
            { symbol: 'S_R', meaning: 'Average received radio signal power', unit: 'W' },
            { symbol: 'B_T', meaning: 'RF channel filter bandwidth', unit: 'Hz' },
            { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
          ],
          assumptions: ['Flat white noise across BT'],
          physicalInterpretation: 'Connects RF input SNR before the detector to ideal baseband benchmark SNR γ.',
        },
        {
          id: 'eq-coherent-noise-rej',
          name: 'Coherent DSB-SC Quadrature Noise Cancellation',
          latex: 'r(t)\\cdot 2\\cos(2\\pi f_c t) \\xrightarrow{\\text{LPF}(W)} A_c m(t) + n_I(t) \\implies \\text{SNR}_{O,\\text{DSB-SC}} = \\gamma',
          variables: [
            { symbol: 'n_I(t)', meaning: 'In-phase noise part (orthogonal nQ(t) is rejected)', unit: 'V' },
          ],
          assumptions: ['Zero local oscillator phase error (Δφ = 0)'],
          physicalInterpretation: 'Throwing away sine noise nQ(t) gives a +3 dB jump from pre-detection γ/2 to post-detection γ.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Proving Post-Detection SNR = γ for DSB-SC',
          explanation: 'Signal output power is (1/2) SR, while output noise power from 0.5 nI(t) is (1/4)(2 N0 W) = (1/2) N0 W.',
          latex: '\\text{SNR}_{O,\\text{DSB-SC}} = \\frac{S_R / 2}{N_0 W / 2} = \\frac{S_R}{N_0 W} = \\gamma',
        },
      ],
      visualExplanationNote:
        'Adjust Channel SNR below and compare Pre-Detection SNR against Output SINAD. Notice how FM processing produces much cleaner recovered waves than the raw noisy channel signal.',
      simulation: {
        id: 'sim-ch4-pre-post',
        title: 'Pre-Detection vs. Post-Detection SNR Lab',
        description: 'Compare Pre-Detection SNR, Post-Detection SNR, and Output SINAD under AWGN.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
      practicalApplications: [
        { system: 'Radio Link Budget Planning', role: 'Designers keep Pre-Detection SNR safely above detector threshold (~12 dB) so Post-Detection SNR meets audio quality targets.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-2',
          title: 'Pre-Detection vs. Post-Detection SNR in DSB-SC',
          problemStatement: 'A DSB-SC receiver gets SR = 10 μW across W = 5 kHz audio in AWGN with N0 = 10⁻¹⁰ W/Hz. Find Pre-Detection SNR and Post-Detection SNR.',
          given: ['SR = 10⁻⁵ W', 'W = 5000 Hz', 'BT = 2W = 10000 Hz', 'N0 = 10⁻¹⁰ W/Hz'],
          steps: [
            {
              label: 'Compute Pre-Detection SNR inside BT = 10 kHz',
              mathLatex: '\\text{SNR}_{\\text{pre}} = \\frac{10^{-5}}{10^{-10} \\times 10^4} = 10 \\;(10.0\\text{ dB})',
              explanation: 'The 2W bandpass filter admits N0(2W) of thermal noise.',
            },
            {
              label: 'Compute Post-Detection SNR after coherent mixing',
              mathLatex: '\\text{SNR}_O = \\gamma = \\frac{10^{-5}}{10^{-10} \\times 5000} = 20 \\;(13.0\\text{ dB})',
              explanation: 'Coherent detection drops nQ(t), gaining +3 dB over Pre-Detection SNR.',
            },
          ],
          finalAnswer: 'Pre-Detection SNR = 10 dB; Post-Detection SNR = 13.0 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-2',
          myth: 'Pre-Detection SNR and Post-Detection SNR are always the same number.',
          reality: 'Pre-detection SNR depends on RF filter width BT, while post-detection SNR reflects how the detector filters and shapes noise inside baseband width W.',
          engineeringConsequence: 'Wideband FM often has Pre-Detection SNR = 14 dB yet produces Post-Detection SNR above 30 dB.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-2',
          prompt: 'If a simple envelope detector is used when Pre-Detection SNR is very low (< 3 dB), what happens to the recovered audio?',
          hint: 'In |s(t) + n(t)|, the stronger noise vector dominates the envelope.',
          solutionSummary: 'Noise suppresses the weak message far faster than in linear coherent detection.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-2',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-2',
          type: 'numerical',
          prompt: 'A coherent DSB-SC receiver measures Pre-Detection SNR = 10 dB in bandwidth BT = 2W. With zero phase error, what is its Post-Detection SNR?',
          options: ['7 dB', '10 dB', '13 dB', '20 dB'],
          correctIndex: 2,
          explanation: 'Coherent mixing drops the orthogonal sine noise nQ(t), adding +3 dB: 10 + 3 = 13 dB.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Pre-detection SNR measures channel clarity inside RF bandwidth BT.',
        'Post-detection SNR measures final recovered clarity inside baseband width W.',
        'Coherent detection gains +3 dB in DSB-SC by canceling quadrature noise.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch4-topic-3',
      slug: 'figure-of-merit-comparison',
      chapterId: 'dc-ch4',
      order: 3,
      title: 'Figure of Merit Across Modulation Schemes',
      status: 'published',
      version: '1.1.0',
      estimatedMinutes: 24,
      introduction:
        'Noise sets the limit on wireless range and audio clarity. By dividing Post-Detection SNR by the baseband reference SNR γ = SR / (N0 W), the Figure of Merit (FoM) gives an apples-to-apples score showing how well each modulation handles noise.',
      objectives: [
        {
          id: 'ch4-t3-obj1',
          code: 'LO-4.2a',
          statement: 'Compute Figure of Merit FoM = SNR_O / γ for AM, DSB-SC, SSB, PM, and FM.',
          bloomLevel: 'apply',
        },
      ],
      prerequisites: ['Chapter 2 AM Efficiency', 'Chapter 3 FM Carson Bandwidth', 'Topic 4.2 Pre/Post SNR'],
      concepts: [
        {
          id: 'ch4-c1',
          title: 'Comparing Figure of Merit Across Methods',
          summary: 'DSB-SC and SSB score FoM = 1. Conventional AM drops to FoM = μ²/(2 + μ²) ≤ 1/3, while Wideband FM climbs to FoM = (3/2)β² above threshold.',
          whyItExists: 'System designers must pick the best modulation for their power limit and channel width.',
          howItWorks: 'Differentiating FM pushes output noise up into high frequencies (∝ f²). The audio low-pass filter cuts away most noise below W, creating huge SNR gain.',
          keyTakeaways: [
            'SSB and DSB-SC deliver the exact same ideal Figure of Merit (1.0).',
            'Conventional AM spends power on the carrier, capping single-tone FoM at 1/3 (−4.77 dB).',
            'Wideband FM uses more bandwidth, but it can greatly improve signal quality when noise is present (FoM ∝ β² above ~10 dB).',
          ],
        },
      ],
      theoryParagraphs: [
        'To compare schemes fairly at equal received power SR and noise density N0/2, engineers compute Figure of Merit: FoM = SNR_O / γ, where γ = SR / (N0 W). Direct baseband, DSB-SC, and SSB all achieve FoM = 1 because 100% of their power carries message energy.',
        'Conventional AM scores lower (FoM = μ²/(2 + μ²) ≤ 1/3) because power sits idle in the carrier. Meanwhile, FM differentiation makes output noise rise quadratically with frequency (f²), leaving lower audio frequencies much quieter and yielding FoM_FM = (3/2)β² for a sine tone.',
      ],
      equations: [
        {
          id: 'eq-fom-table',
          name: 'Modulation Figure of Merit Comparison (Single Tone)',
          latex: '\\text{FoM}_{\\text{DSB/SSB}} = 1, \\quad \\text{FoM}_{\\text{AM}} = \\frac{\\mu^2}{2 + \\mu^2} \\le \\frac{1}{3}, \\quad \\text{FoM}_{\\text{PM}} = \\frac{(\\Delta\\theta)^2}{2}, \\quad \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
          variables: [
            { symbol: '\\mu', meaning: 'AM modulation index (≤ 1)' },
            { symbol: '\\Delta\\theta', meaning: 'PM peak phase swing', unit: 'rad' },
            { symbol: '\\beta', meaning: 'FM modulation index' },
          ],
          assumptions: ['Pre-detection SNR is above threshold; pure sine-tone message'],
          physicalInterpretation: 'Shows whether a scheme wastes power (AM < 1), matches baseband (DSB/SSB = 1), or trades spectrum for SNR gain (FM/PM > 1).',
        },
        {
          id: 'eq-fom-fm',
          name: 'Wideband FM Post-Detection SNR (Above Threshold)',
          latex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2} \\beta^2 \\gamma',
          variables: [
            { symbol: '\\gamma', meaning: 'Baseband benchmark SNR SR/(N0 W)' },
          ],
          assumptions: ['Pre-detection SNR safely above threshold (~10–12 dB)'],
          physicalInterpretation: 'Output SNR grows rapidly as β² when you allocate wider FM bandwidth.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'Finding Parabolic FM Output Noise Power',
          explanation: 'Differentiation multiplies flat phase noise (N0 / Ac²) by f²; integrating from −W to +W gives W³/3 scaling.',
          latex: 'N_{O,\\text{FM}} = \\frac{N_0}{A_c^2 k_f^2} \\int_{-W}^{W} f^2\\, df = \\frac{2 N_0 W^3}{3 A_c^2 k_f^2} \\implies \\text{FoM}_{\\text{FM}} = \\frac{3}{2}\\beta^2',
        },
      ],
      visualExplanationNote:
        'Switch the Modulation Scheme selector below between Conventional AM, DSB-SC, SSB-USB, Wideband FM, and PM at the same Channel SNR to compare Output SINAD and bandwidth side by side.',
      simulation: {
        id: 'sim-ch4-scheme-compare',
        title: 'Multi-Scheme Noise Performance Bench',
        description: 'Compare AM, DSB-SC, SSB, FM, and PM under the exact same AWGN noise channel.',
        presetMode: 'scheme-snr-compare',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.0,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 14,
        },
      },
      practicalApplications: [
        { system: 'Deep-Space & Satellite Links', role: 'Trade wide radio channels for higher link clarity when transmitter power is tightly limited.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-1',
          title: 'Comparing AM, DSB-SC, and WBFM Output SNR',
          problemStatement: 'A link has baseband benchmark γ = 20 dB (100 linear). Compare output SNR for Conventional AM (μ = 0.8), DSB-SC, and FM with β = 4.',
          given: ['γ = 100 (20 dB)', 'μ = 0.8', 'β = 4'],
          steps: [
            {
              label: 'Conventional AM (μ = 0.8)',
              mathLatex: '\\text{SNR}_{O,\\text{AM}} = \\frac{0.64}{2.64}(100) = 24.24 \\; (13.8\\text{ dB})',
              explanation: 'AM loses 6.2 dB because most of its power sits in the carrier.',
            },
            {
              label: 'DSB-SC / SSB (FoM = 1)',
              mathLatex: '\\text{SNR}_{O,\\text{DSB-SC}} = 1 \\times 100 = 20.0\\text{ dB}',
              explanation: 'DSB-SC and SSB match the baseband benchmark directly.',
            },
            {
              label: 'WBFM with β = 4',
              mathLatex: '\\text{SNR}_{O,\\text{FM}} = \\frac{3}{2}(4)^2 (100) = 2400 \\; (33.8\\text{ dB})',
              explanation: 'WBFM gives +13.8 dB better clarity than DSB-SC and +20 dB over AM.',
            },
          ],
          finalAnswer: 'AM: 13.8 dB; DSB-SC/SSB: 20.0 dB; WBFM (β=4): 33.8 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-1',
          myth: 'SSB gets twice as good an output SNR as DSB-SC because its bandwidth is half as wide.',
          reality: 'At the same received power SR, SSB and DSB-SC achieve the exact same output SNR (FoM = 1) because coherent DSB-SC rejects quadrature noise.',
          engineeringConsequence: 'Choose SSB over DSB-SC to save 50% radio spectrum, not to boost SNR.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-1',
          prompt: 'Compute the Figure of Merit for Conventional AM at μ = 0.5 and find its dB penalty relative to SSB.',
          hint: 'Use FoM = μ² / (2 + μ²) and 10 log10(FoM).',
          solutionSummary: 'FoM = 0.25 / 2.25 = 1/9 ≈ 0.111 (−9.54 dB penalty).',
          difficulty: 'foundational',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-1',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-3',
          type: 'conceptual',
          prompt: 'At equal received power SR and noise density N0/2, how do coherent DSB-SC and SSB compare in output SNR?',
          options: [
            'SSB is 3 dB better',
            'DSB-SC is 3 dB better',
            'They achieve the exact same output SNR (FoM = 1)',
            'Neither works in AWGN',
          ],
          correctIndex: 2,
          explanation: 'Both DSB-SC and SSB reach Figure of Merit = 1.0 at equal received power SR.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Figure of Merit scales output SNR against baseband benchmark γ.',
        'AM suffers at least a 4.77 dB power loss; DSB-SC and SSB score FoM = 1.',
        'WBFM trades extra bandwidth (β) for strong SNR gain above threshold.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
      ],
    },
    {
      id: 'ch4-topic-4',
      slug: 'pre-emphasis-threshold-and-tradeoffs',
      chapterId: 'dc-ch4',
      order: 4,
      title: 'Noise Performance Trade-Offs & FM Threshold',
      status: 'published',
      version: '1.0.0',
      estimatedMinutes: 22,
      introduction:
        'Wideband FM gives crisp audio, yet two limits guide real designs: FM noise grows steeper at high audio tones (∝ f²), and stretching Carson bandwidth too wide drops Pre-Detection SNR below the ~10 dB threshold.',
      objectives: [
        {
          id: 'ch4-t4-obj1',
          code: 'LO-4.2d',
          statement: 'Explain how Pre-Emphasis and De-Emphasis filters cut high-frequency FM hiss without changing music tone.',
          bloomLevel: 'understand',
        },
        {
          id: 'ch4-t4-obj2',
          code: 'LO-4.2e',
          statement: 'Balance Carson bandwidth expansion against the FM noise threshold.',
          bloomLevel: 'evaluate',
        },
      ],
      prerequisites: ['Topic 4.3 Figure of Merit', 'Topic 3.4 FM Threshold Effect'],
      concepts: [
        {
          id: 'ch4-c4a',
          title: 'Pre-Emphasis & De-Emphasis Filtering',
          summary: 'Boosting treble before transmitting (Pre-Emphasis) and cutting it back down equally at the receiver (De-Emphasis) leaves music unchanged while cutting f² high-frequency hiss.',
          whyItExists: 'Music and speech naturally have less energy above 2 kHz, whereas FM demodulator noise climbs sharply as f².',
          howItWorks: 'North American FM radio uses a 75 μs RC curve (corner at f1 ≈ 2.12 kHz) to gain about 10–13 dB of extra clarity.',
          keyTakeaways: [
            'H_pe(f) × H_de(f) = 1 leaves the desired audio flat.',
            'De-emphasis runs after the detector, so only channel noise gets reduced.',
            'Raising β increases SNR until Pre-Detection SNR dips below ~10–12 dB and triggers threshold collapse.',
          ],
        },
      ],
      theoryParagraphs: [
        'Because FM output noise climbs quadratically as f² across [0, W], treble audio frequencies suffer most of the hiss—right where voice and music have weak energy. Engineers fix this with Pre-Emphasis and De-Emphasis: a high-boost filter H_pe(f) raises treble at the transmitter, and a matching low-pass filter H_de(f) at the receiver restores natural audio while cutting down high-frequency hiss.',
        'In the same way, designers cannot push β toward infinity forever. Since Pre-Detection SNR = SR / (N0 · 2(β + 1)fm), widening the channel too far admits more noise before the detector until SNR_pre falls below ~10 dB. At that threshold, 2π phase clicks take over and output quality collapses rapidly.',
      ],
      equations: [
        {
          id: 'eq-pre-de-emphasis',
          name: 'Pre-Emphasis & De-Emphasis Transfer Functions',
          latex: 'H_{\\text{pe}}(f) = 1 + j\\frac{f}{f_1}, \\qquad H_{\\text{de}}(f) = \\frac{1}{1 + j(f/f_1)}, \\qquad f_1 = \\frac{1}{2\\pi \\tau}',
          variables: [
            { symbol: '\\tau', meaning: 'Filter time constant (75 μs North America, 50 μs Europe)', unit: 's' },
            { symbol: 'f_1', meaning: 'Corner frequency (~2.12 kHz for 75 μs)', unit: 'Hz' },
          ],
          assumptions: ['Message energy drops off well above f1'],
          physicalInterpretation: 'The signal passes unchanged (H_pe · H_de = 1), while high-frequency f² noise is attenuated by |H_de(f)|².',
        },
        {
          id: 'eq-fm-thresh-bound',
          name: 'Maximum Useful β Before FM Threshold',
          latex: '\\text{SNR}_{\\text{pre}} = \\frac{\\gamma}{2(\\beta + 1)} \\ge \\text{SNR}_{\\text{th}} \\;(\\approx 10\\text{–}12\\text{ dB})',
          variables: [
            { symbol: '\\text{SNR}_{\\text{th}}', meaning: 'Minimum safe pre-detection SNR before click noise' },
          ],
          assumptions: ['Standard limiter-discriminator receiver'],
          physicalInterpretation: 'Limits how wide β can expand for a fixed received signal power.',
        },
      ],
      derivations: [
        {
          stepNumber: 1,
          title: 'De-Emphasis Noise Reduction Ratio',
          explanation: 'Compare unemphasized f² noise power against noise power filtered by |H_de(f)|² = 1/(1 + (f/f1)²) from 0 to W.',
          latex: 'D_{\\text{de}} = \\frac{\\int_0^W f^2\\,df}{\\int_0^W \\frac{f^2}{1 + (f/f_1)^2}\\,df} = \\frac{(W/f_1)^3}{3\\big[(W/f_1) - \\arctan(W/f_1)\\big]}',
        },
      ],
      visualExplanationNote:
        'Starting near the FM threshold (Channel SNR = 9 dB) below, step SNR down to 3 dB and watch Output SINAD drop sharply compared to moving up to 15 dB.',
      simulation: {
        id: 'sim-ch4-tradeoffs',
        title: 'FM Threshold Collapse & Link Budget Lab',
        description: 'Explore sudden FM threshold drop-off vs. clean above-threshold gain.',
        presetMode: 'awgn-snr',
        defaultParams: {
          waveform: 'sine',
          frequencyHz: 40,
          amplitude: 1.0,
          modulationScheme: 'fm',
          demodulationScheme: 'quadrature-fm',
          modulationIndex: 3.5,
          carrierFreqHz: 640,
          awgnEnabled: true,
          snrDb: 9,
        },
      },
      practicalApplications: [
        { system: '75 μs / 50 μs Commercial FM Broadcast & Vinyl Records', role: 'Boosts treble before noisy transmission/recording and restores natural balance on playback.' },
      ],
      workedExamples: [
        {
          id: 'ex-ch4-4',
          title: 'Broadcast FM De-Emphasis Noise Improvement',
          problemStatement: 'For North American FM radio (τ = 75 μs → f1 = 2.12 kHz) and W = 15 kHz audio, compute the noise reduction gain D_de.',
          given: ['f1 = 2.12 kHz', 'W = 15 kHz', 'W / f1 ≈ 7.08'],
          steps: [
            {
              label: 'Find W / f1 and arctan(W/f1)',
              mathLatex: '\\frac{W}{f_1} = 7.08, \\qquad \\arctan(7.08) = 1.430\\text{ rad}',
              explanation: 'Plug into the integral ratio.',
            },
            {
              label: 'Compute D_de in linear and dB units',
              mathLatex: 'D_{\\text{de}} = \\frac{(7.08)^3}{3(7.08 - 1.430)} = \\frac{354.9}{16.95} \\approx 20.9 \\; (+13.2\\text{ dB})',
              explanation: 'De-emphasis adds over +13 dB of extra clarity on top of standard WBFM gain.',
            },
          ],
          finalAnswer: 'De-emphasis boosts output SNR by +13.2 dB.',
        },
      ],
      misconceptions: [
        {
          id: 'misc-ch4-4',
          myth: 'Pre-emphasis and de-emphasis make music sound muffled or overly bright.',
          reality: 'Because H_pe(f) × H_de(f) = 1 across the audio band, the music keeps its exact original tone while only channel hiss gets turned down.',
          engineeringConsequence: 'Using mismatched settings (like a 75 μs transmitter with a 50 μs receiver) leaves treble slightly unbalanced.',
        },
      ],
      exercises: [
        {
          id: 'exe-ch4-4',
          prompt: 'A satellite link has baseband benchmark γ = 24 dB (251 linear) and must keep Pre-Detection SNR ≥ 11 dB (12.6 linear). What is the largest FM index β before hitting threshold?',
          hint: 'Solve γ / (2(β + 1)) ≥ 12.6.',
          solutionSummary: '2(β + 1) ≤ 251 / 12.6 = 19.9 → β_max ≈ 8.96.',
          difficulty: 'intermediate',
        },
      ],
      knowledgeCheck: [
        {
          id: 'kc-ch4-4',
          chapterId: 'dc-ch4',
          topicId: 'ch4-topic-4',
          type: 'conceptual',
          prompt: 'Why do commercial FM radio stations boost high audio tones at the transmitter and cut them back at the receiver?',
          options: [
            'To turn FM signals into Conventional AM',
            'To reduce FM’s parabolic f² high-frequency hiss without changing the original music tone',
            'To shrink Carson bandwidth below 2 fm',
            'To remove the carrier oscillator at the transmitter',
          ],
          correctIndex: 1,
          explanation: 'Pre-emphasis and de-emphasis cancel out across the music path while cutting high-frequency demodulator hiss by ~13 dB.',
          difficulty: 'intermediate',
        },
      ],
      summary: [
        'Pre-emphasis and de-emphasis cut high-frequency f² noise by ~13 dB.',
        'Making β too large lowers pre-detection SNR below the ~10 dB threshold.',
        'Chapters 1–4 build the core skills needed for digital modulation in Chapters 5–7.',
      ],
      references: [
        { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
        { title: 'Modern Digital and Analog Communication Systems', authorOrSource: 'B. P. Lathi & Zhi Ding' },
      ],
    },
  ],
};
