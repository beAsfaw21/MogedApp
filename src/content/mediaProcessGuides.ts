import type { AudioProcessingMode, VideoDigitalModulation } from '../types/mediaLab';

export interface ProcessEquationGuide {
  title: string;
  latex: string;
  variables: Array<{
    symbol: string;
    meaning: string;
    unit: string;
  }>;
  plainMeaning: string;
}

export interface MediaProcessStageGuide {
  stageIndex: number;
  shortTitle: string;
  processTitle: string;
  whatIsHappening: string;
  whyItIsNeeded: string;
  howItWorksSteps: string[];
  equations: ProcessEquationGuide[];
  visualFlow: {
    input: string;
    intermediate: string;
    output: string;
    visualCue: string;
  };
  whatToObserve: string[];
  realWorldApplication: string;
}

export function getAudioProcessGuides(
  mode: AudioProcessingMode,
  sampleRateHz: number,
  bitsPerSample: number
): MediaProcessStageGuide[] {
  const isDigital = mode.startsWith('digital-');

  const stage0: MediaProcessStageGuide = {
    stageIndex: 0,
    shortTitle: 'Input Audio & Sampling',
    processTitle: 'Audio Sampling, Mono Mixing & Baseband Conditioning',
    whatIsHappening:
      'Your continuous sound wave (air pressure vibrations captured in an audio file) is mixed to a single mono channel, normalized so its peak stays within safe bounds, and resampled to a controlled baseband processing rate.',
    whyItIsNeeded:
      'Communication transmitters operate on a known voltage range and bandwidth. Conditioning prevents loud recordings from clipping the modulator and keeps the highest audio frequency safely below half the sampling rate (the Nyquist limit) so aliasing distortion does not occur.',
    howItWorksSteps: [
      'Decode compressed MP3/WAV/M4A audio into floating-point voltage samples normalized between -1 and +1.',
      'Average stereo left and right channels into one clean baseband message signal m(t).',
      `Bandlimit and resample the clip to fs = ${sampleRateHz.toLocaleString()} samples/second (supporting audio tones up to ${Math.round(sampleRateHz / 2).toLocaleString()} Hz).`,
      'Scale peak amplitude carefully so the modulator operates cleanly inside its linear design envelope.',
    ],
    equations: [
      {
        title: 'Nyquist Sampling Theorem',
        latex: 'f_s \\ge 2 W_{\\text{max}}',
        variables: [
          { symbol: 'f_s', meaning: 'Sampling rate', unit: 'Hz (samples/s)' },
          { symbol: 'W_{\\text{max}}', meaning: 'Highest audio frequency in the signal', unit: 'Hz' },
        ],
        plainMeaning:
          'You must capture more than two samples per cycle of the highest audio tone so high notes do not fold back as false low-pitched buzz (aliasing).',
      },
      {
        title: 'Baseband Signal Average Power',
        latex: 'P_m = \\frac{1}{N} \\sum_{n=0}^{N-1} m^2[n]',
        variables: [
          { symbol: 'P_m', meaning: 'Normalized average audio power', unit: 'W (normalized)' },
          { symbol: 'N', meaning: 'Total number of audio samples', unit: 'samples' },
          { symbol: 'm[n]', meaning: 'Discrete baseband message amplitude at sample n', unit: 'V (normalized)' },
        ],
        plainMeaning:
          'Measures how strong the sound signal is on average before modulation so channel SNR (signal-to-noise ratio) can be calibrated fairly.',
      },
    ],
    visualFlow: {
      input: 'Raw uploaded audio file (stereo MP3/WAV/M4A)',
      intermediate: `Resampling low-pass filter & peak normalization (${sampleRateHz.toLocaleString()} Hz)`,
      output: 'Clean discrete baseband waveform m[n] ready for modulation',
      visualCue:
        'Look at the cyan baseband waveform and green spectrum above: human speech energy clusters below 3–4 kHz while music reaches higher.',
    },
    whatToObserve: [
      'Notice how speech clips have quiet pauses separated by bursts of energy, whereas music fills the entire timeline.',
      'Check the frequency spectrum: lowering the baseband sample rate trims bright high-frequency cymbals and crisp "s" consonants.',
    ],
    realWorldApplication:
      'Telephone voice networks (PSTN) and Bluetooth hands-free links bandlimit speech to ~3.4–8 kHz at 8–16 kHz sampling rates so clear voice fits inside compact bandwidth.',
  };

  if (isDigital) {
    const modLabel = mode === 'digital-bpsk' ? 'BPSK' : mode === 'digital-qpsk' ? 'QPSK' : '16-QAM';
    const bitsPerSym = mode === 'digital-bpsk' ? 1 : mode === 'digital-qpsk' ? 2 : 4;

    const stage1Digital: MediaProcessStageGuide = {
      stageIndex: 1,
      shortTitle: 'PCM Quantization & Packets',
      processTitle: `Pulse Code Modulation (${bitsPerSample}-bit PCM) & Packet Framing`,
      whatIsHappening:
        'Each smooth audio sample is rounded onto a fixed staircase of binary numbers (quantization), converted into 1s and 0s, and grouped into fixed-size data packets.',
      whyItIsNeeded:
        'Digital radio links cannot send infinitely smooth voltages directly through noisy air—converting audio into binary bits lets digital constellations transmit data cleanly and lets receivers detect lost packets.',
      howItWorksSteps: [
        `Divide the [-1, +1] voltage range into 2^${bitsPerSample} = ${Math.pow(2, bitsPerSample)} uniform amplitude levels.`,
        'Round each audio sample to its nearest binary integer level (creating slight quantization rounding error).',
        `Convert each integer into ${bitsPerSample} binary bits (yielding ${((sampleRateHz * bitsPerSample) / 1000).toFixed(1)} kbps raw bit rate).`,
        'Group consecutive bits into numbered packets so network packet drops affect localized bursts cleanly.',
      ],
      equations: [
        {
          title: 'PCM Quantization Signal-to-Noise Ratio (SQNR)',
          latex: '\\text{SQNR}_{\\text{dB}} \\approx 6.02\\,b + 1.76',
          variables: [
            { symbol: 'b', meaning: 'Quantization bit depth per sample', unit: 'bits/sample' },
            { symbol: '\\text{SQNR}_{\\text{dB}}', meaning: 'Signal-to-quantization-noise ratio', unit: 'dB' },
          ],
          plainMeaning:
            'Every extra bit per sample doubles the number of amplitude steps and reduces background quantization hiss by roughly 6 dB.',
        },
        {
          title: 'PCM Source Bit Rate',
          latex: 'R_b = f_s \\cdot b',
          variables: [
            { symbol: 'R_b', meaning: 'Digital bit stream rate', unit: 'bits/s (bps)' },
            { symbol: 'f_s', meaning: 'Baseband audio sample rate', unit: 'Hz' },
            { symbol: 'b', meaning: 'Bits per audio sample', unit: 'bits' },
          ],
          plainMeaning:
            'Higher sample rates and deeper bit depths produce cleaner audio, but demand more bits per second from the wireless channel.',
        },
      ],
      visualFlow: {
        input: 'Smooth normalized audio samples m[n]',
        intermediate: `${bitsPerSample}-bit uniform quantizer & packet serializer`,
        output: `Binary bit stream at ${((sampleRateHz * bitsPerSample) / 1000).toFixed(1)} kbps packed into frames`,
        visualCue:
          'Select 4 bits vs 8 bits/sample in the controls: 4-bit PCM sounds audibly grainy even before channel noise is added!',
      },
      whatToObserve: [
        'At 4 bits/sample (~26 dB SQNR), quiet passages sound gritty because only 16 voltage steps exist.',
        'Switching to 8 bits/sample (~50 dB SQNR) makes quantization grain practically inaudible to human ears.',
      ],
      realWorldApplication:
        'Digital voice codecs, CD audio (16-bit at 44.1 kHz), and VoIP calls all begin by quantizing analog waveforms into binary bit streams.',
    };

    const stage2Digital: MediaProcessStageGuide = {
      stageIndex: 2,
      shortTitle: `${modLabel} Digital Channel`,
      processTitle: `${modLabel} Symbol Mapping, AWGN Noise & Packet Erasure`,
      whatIsHappening:
        `Binary bits are mapped ${bitsPerSym} bit(s) at a time onto complex radio symbols (points on an I/Q map), corrupted by random thermal noise (AWGN) and phase offsets, and exposed to random packet erasures.`,
      whyItIsNeeded:
        'Radio antennas transmit high-frequency waves, not raw 0s and 1s. Packing more bits into each radio symbol saves spectrum, while exposing the signal to noise shows the sharp trade-off between speed and reliability.',
      howItWorksSteps: [
        `Group ${bitsPerSym} bit(s) per symbol and place them onto the ${modLabel} constellation map (I = in-phase, Q = quadrature).`,
        'Simulate radio propagation: attenuate signal strength, rotate constellation phase if carrier sync drifts, and add Gaussian noise (AWGN).',
        'Randomly drop a configured percentage of packets to mimic wireless interference or congestion.',
        'Compute exact measured Bit Error Rate (BER) by comparing transmitted bits against noisy received symbols.',
      ],
      equations: [
        {
          title: 'Symbol Rate & Spectral Bandwidth',
          latex: 'R_s = \\frac{R_b}{\\log_2(M)}',
          variables: [
            { symbol: 'R_s', meaning: 'Symbol rate (symbols transmitted per second)', unit: 'baud (sym/s)' },
            { symbol: 'R_b', meaning: 'Input bit rate', unit: 'bits/s' },
            { symbol: 'M', meaning: `Constellation size (${modLabel}: M = ${Math.pow(2, bitsPerSym)})`, unit: 'symbols' },
          ],
          plainMeaning:
            '16-QAM (M=16) carries 4 bits per symbol—cutting occupied bandwidth by 4× compared to BPSK—at the cost of symbols sitting much closer together.',
        },
        {
          title: 'Additive White Gaussian Noise (AWGN) Channel',
          latex: 'r_k = s_k e^{j\\Delta\\phi} + n_k, \\quad n_k \\sim \\mathcal{CN}(0, N_0)',
          variables: [
            { symbol: 'r_k', meaning: 'Complex received I/Q symbol', unit: 'V' },
            { symbol: 's_k', meaning: 'Transmitted constellation point', unit: 'V' },
            { symbol: '\\Delta\\phi', meaning: 'Receiver carrier phase offset', unit: 'rad' },
            { symbol: 'N_0', meaning: 'Noise power spectral density', unit: 'W/Hz' },
          ],
          plainMeaning:
            'Thermal noise pushes received dots randomly away from their grid locations; phase drift rotates the entire constellation toward neighboring symbols.',
        },
      ],
      visualFlow: {
        input: 'Packetized binary bit stream',
        intermediate: `${modLabel} I/Q constellation mapper + AWGN + phase drift`,
        output: 'Noisy received I/Q symbols and erased packet flags',
        visualCue:
          'Watch Measured BER and Packet Loss on Stage 3: when SNR drops below the constellation threshold, BER rises steeply.',
      },
      whatToObserve: [
        'BPSK survives down to very low SNR (~6–8 dB) with few bit errors, while 16-QAM suffers heavy errors below ~14 dB.',
        'Even small phase offsets (15°–25°) rapidly confuse 16-QAM and QPSK receivers because rotated dots cross decision boundaries.',
      ],
      realWorldApplication:
        'Wi-Fi (IEEE 802.11), 4G LTE, and 5G NR automatically switch down from 16-QAM/64-QAM to QPSK or BPSK when a user walks into weak signal coverage.',
    };

    const stage3Digital: MediaProcessStageGuide = {
      stageIndex: 3,
      shortTitle: 'Demapper & Audio Output',
      processTitle: 'Symbol Decision, PCM Decoding & Error Concealment',
      whatIsHappening:
        'The receiver picks the closest valid constellation symbol for each noisy I/Q point, converts recovered bits back into audio sample values, conceals erased packets, and outputs reconstructed sound.',
      whyItIsNeeded:
        'Once bits are corrupted or packets vanish over the air, the receiver must turn imperfect binary numbers back into playable continuous audio while minimizing harsh pops and clicks.',
      howItWorksSteps: [
        `Map each noisy received I/Q symbol back to the nearest ${modLabel} constellation point to recover bits.`,
        'Reassemble decoded bit words into signed PCM voltage levels.',
        'Where packets were lost, repeat or smoothly attenuate the previous packet (packet concealment) instead of playing garbage.',
        'Filter the reconstructed audio and score end-to-end quality using SINAD (Signal-to-Noise-and-Distortion) and spectral correlation.',
      ],
      equations: [
        {
          title: 'End-to-End Output SINAD',
          latex: '\\text{SINAD}_{\\text{dB}} = 10 \\log_{10}\\!\\left(\\frac{P_{\\text{signal}}}{P_{\\text{noise + distortion}}}\\right)',
          variables: [
            { symbol: '\\text{SINAD}_{\\text{dB}}', meaning: 'Signal-to-noise-and-distortion ratio', unit: 'dB' },
            { symbol: 'P_{\\text{signal}}', meaning: 'Clean original audio power', unit: 'W' },
            { symbol: 'P_{\\text{noise + distortion}}', meaning: 'Mean squared difference between input and output audio', unit: 'W' },
          ],
          plainMeaning:
            'Captures every real defect—quantization grain, bit-flip clicks, and dropped packets—in a single objective quality score.',
        },
      ],
      visualFlow: {
        input: 'Noisy I/Q symbols + packet erasure flags',
        intermediate: 'Nearest-neighbor demapper, PCM DAC reconstruction & packet smoothing',
        output: 'Playable recovered audio waveform & SINAD / correlation telemetry',
        visualCue:
          'Play Original vs Recovered audio side by side and notice the "digital cliff": clean sound above threshold, sharp clicks below it.',
      },
      whatToObserve: [
        'Listen for sudden sharp ticks when a most-significant PCM bit flips under low SNR.',
        'Notice that digital links stay nearly identical above threshold, unlike analog AM/FM where static fades in gradually.',
      ],
      realWorldApplication:
        'Digital audio broadcasting (DAB+), Bluetooth audio, and cellular voice codecs use similar demapping and packet-loss concealment to keep voices intelligible.',
    };

    return [stage0, stage1Digital, stage2Digital, stage3Digital];
  }

  // Analog Audio Modes (AM, DSB-SC, SSB-USB, FM, PM)
  const analogModGuide = (() => {
    switch (mode) {
      case 'am':
        return {
          title: 'Conventional AM Modulation (Large Carrier + Envelope)',
          what: 'Your slow audio signal m(t) rides on top of a fast cosine carrier by smoothly varying the carrier wave height (amplitude). A constant DC bias keeps the carrier wave above zero when modulation index μ ≤ 1.',
          why: 'Keeping a strong carrier wave lets ultra-cheap receivers recover the audio simply by tracing the outer wave boundary (envelope detection), with no complex carrier synchronization needed.',
          steps: [
            'Normalize the audio message m(t) relative to its peak amplitude.',
            'Scale it by the modulation index μ and add +1 so (1 + μ·m(t)) forms the positive envelope.',
            'Multiply by the high-frequency carrier cos(2π f_c t) to shift audio frequencies up to the RF carrier band.',
          ],
          eq: {
            title: 'Conventional AM Waveform',
            latex: 's(t) = A_c \\big[1 + \\mu\\, m(t)\\big] \\cos(2\\pi f_c t)',
            vars: [
              { symbol: 'A_c', meaning: 'Unmodulated carrier peak amplitude', unit: 'V' },
              { symbol: '\\mu', meaning: 'Modulation index (depth of envelope swing)', unit: 'dimensionless' },
              { symbol: 'm(t)', meaning: 'Normalized baseband audio signal', unit: 'V (normalized)' },
              { symbol: 'f_c', meaning: 'Carrier radio frequency', unit: 'Hz' },
            ],
            plain:
              'When μ ≤ 1, the outer envelope strictly follows 1 + μ·m(t); if μ > 1 (over-modulation), the envelope crosses zero and flips phase, causing audible distortion.',
          },
          observe: [
            'Push Modulation Index μ above 1.0 to see and hear envelope clipping/distortion!',
            'Notice in the metrics that Conventional AM spends at least 66.7% of its transmitter power on the carrier itself.',
          ],
          app: 'AM broadcast radio (530–1700 kHz) and VHF aviation airband voice (118–137 MHz) rely on simple envelope-detectable AM.',
        };
      case 'dsb-sc':
        return {
          title: 'DSB-SC Modulation (Suppressed Carrier)',
          what: 'Multiplies your audio signal directly by the carrier wave with NO added DC carrier component—putting 100% of transmitter power into useful sidebands.',
          why: 'Removes the power-hungry unmodulated carrier present in Conventional AM, tripling power efficiency while occupying the same RF bandwidth (2W).',
          steps: [
            'Multiply normalized baseband audio m(t) directly by carrier cos(2π f_c t).',
            'Transmit both upper (f_c + f) and lower (f_c - f) frequency sidebands without a center carrier spike.',
            'Note that the envelope crosses zero whenever m(t) changes sign, requiring coherent detection at the receiver.',
          ],
          eq: {
            title: 'DSB-SC Transmitted Signal',
            latex: 's(t) = A_c\\, m(t)\\, \\cos(2\\pi f_c t)',
            vars: [
              { symbol: 'A_c', meaning: 'Carrier scaling amplitude', unit: 'V' },
              { symbol: 'm(t)', meaning: 'Baseband audio signal', unit: 'V (normalized)' },
              { symbol: 'f_c', meaning: 'Carrier frequency', unit: 'Hz' },
            ],
            plain:
              '100% of the transmitted power carries audio information, so nothing is wasted on an unmodulated carrier tone.',
          },
          observe: [
            'Check Sideband Power telemetry: it reads 100.0% because no DC carrier is transmitted.',
            'Test Receiver Phase Offset: rotating local oscillator phase by 60° drops volume by half (cos 60° = 0.5)!',
          ],
          app: 'Stereo FM subcarriers (L−R channel at 38 kHz) and analog color television chrominance use DSB-SC modulation.',
        };
      case 'ssb-usb':
        return {
          title: 'SSB-USB Modulation (Single Sideband)',
          what: 'Uses the Hilbert transform (90° phase shift) to cancel out the lower mirror-image sideband so only the Upper Sideband (USB) is transmitted.',
          why: 'DSB-SC sends redundant twin sidebands carrying identical audio. Removing one sideband cuts radio bandwidth in half (from 2W down to W) while keeping 100% sideband power.',
          steps: [
            'Compute the Hilbert transform m̂(t) (shifting all audio frequency components by -90°).',
            'Multiply m(t) by cos(2π f_c t) and m̂(t) by sin(2π f_c t).',
            'Subtract the quadrature product to cancel the lower sideband cleanly, leaving only frequencies above f_c.',
          ],
          eq: {
            title: 'Upper Sideband (SSB-USB) Signal',
            latex: 's_{\\text{USB}}(t) = A_c \\big[m(t)\\cos(2\\pi f_c t) - \\hat{m}(t)\\sin(2\\pi f_c t)\\big]',
            vars: [
              { symbol: 'm(t)', meaning: 'Original baseband audio signal', unit: 'V' },
              { symbol: '\\hat{m}(t)', meaning: 'Hilbert transform of m(t) (90° phase shifted)', unit: 'V' },
              { symbol: 'f_c', meaning: 'Virtual carrier frequency', unit: 'Hz' },
            ],
            plain:
              'Phase cancellation eliminates half the spectrum, letting twice as many voice channels fit inside the same radio band.',
          },
          observe: [
            'Compare Occupied RF Bandwidth against AM/DSB-SC: SSB uses exactly half the radio bandwidth.',
            'Try increasing Carrier Freq Offset (Hz) in the channel—speech takes on a "Donald Duck" pitch shift because harmonics miss the true carrier.',
          ],
          app: 'Long-range maritime/aeronautical HF radio, amateur radio voice, and point-to-point microwave multiplexing use SSB for spectrum efficiency.',
        };
      case 'fm':
        return {
          title: 'Frequency Modulation (FM — Constant Envelope)',
          what: 'Keeps the radio wave height completely constant and instead speeds up or slows down how fast the carrier oscillates in proportion to your audio signal.',
          why: 'Because the message lives in frequency changes rather than amplitude height, random amplitude noise and fading hurt the audio much less—allowing wideband FM to achieve hi-fi sound.',
          steps: [
            'Integrate (accumulate) the baseband audio m(t) over time to determine instantaneous carrier phase deviation.',
            'Scale the integral by modulation index β and carrier frequency deviation Δf.',
            'Generate constant-amplitude wave A_c cos(2π f_c t + φ(t)) whose frequency tracks the audio.',
          ],
          eq: {
            title: 'FM Signal & Carson Bandwidth Rule',
            latex: 's(t) = A_c \\cos\\!\\Big(2\\pi f_c t + 2\\pi k_f \\!\\int_0^t m(\\tau)\\,d\\tau\\Big), \\quad B_T \\approx 2(\\beta + 1)W',
            vars: [
              { symbol: 'k_f', meaning: 'Frequency sensitivity constant', unit: 'Hz/V' },
              { symbol: '\\beta', meaning: 'FM modulation index (Δf / W)', unit: 'dimensionless' },
              { symbol: 'W', meaning: 'Highest audio baseband frequency', unit: 'Hz' },
              { symbol: 'B_T', meaning: 'Occupied Carson transmission bandwidth', unit: 'Hz' },
            ],
            plain:
              'Increasing β spreads energy over wider bandwidth B_T, dramatically boosting noise immunity above the FM threshold.',
          },
          observe: [
            'Increase β from 0.5 to 4.0 at moderate SNR (~15 dB): background hiss noticeably shrinks while Occupied RF BW widens.',
            'Drop SNR very low (~2–4 dB) to hear the abrupt "FM threshold effect" where capture noise spikes rapidly.',
          ],
          app: 'Commercial VHF FM radio broadcasting (88–108 MHz), analog two-way VHF police/emergency radio, and vintage satellite audio links.',
        };
      case 'pm':
      default:
        return {
          title: 'Phase Modulation (PM — Direct Phase Shifting)',
          what: 'Keeps carrier height constant like FM, but shifts the carrier wave angle directly in proportion to the instantaneous audio voltage rather than its time integral.',
          why: 'PM is mathematically the continuous-wave foundation behind digital PSK/QAM phase modulation and emphasizes sharper high-frequency audio changes.',
          steps: [
            'Scale baseband audio m(t) by the peak phase deviation Δφ (in radians).',
            'Add Δφ·m(t) directly inside the cosine carrier phase argument.',
            'Output constant-envelope wave s(t) = A_c cos(2π f_c t + Δφ·m(t)).',
          ],
          eq: {
            title: 'Phase-Modulated (PM) Signal',
            latex: 's(t) = A_c \\cos\\big(2\\pi f_c t + \\Delta\\phi\\, m(t)\\big)',
            vars: [
              { symbol: 'A_c', meaning: 'Constant carrier amplitude', unit: 'V' },
              { symbol: '\\Delta\\phi', meaning: 'Peak phase deviation sensitivity', unit: 'rad' },
              { symbol: 'm(t)', meaning: 'Normalized audio signal', unit: 'V (normalized)' },
            ],
            plain:
              'Instantaneous frequency shifts depend on how fast m(t) changes, making PM closely related to FM with pre-emphasized treble.',
          },
          observe: [
            'Observe that peak phase deviation above π radians wraps phase and introduces distortion unless unwrapped.',
            'Compare PM vs FM noise texture on speech consonants: PM reacts more strongly to sharp high-frequency changes.',
          ],
          app: 'Deep-space spacecraft telemetry residual-carrier links and digital phase-shift keying (BPSK/QPSK) descend directly from PM.',
        };
    }
  })();

  const stage1Analog: MediaProcessStageGuide = {
    stageIndex: 1,
    shortTitle: `${mode.toUpperCase()} Modulator`,
    processTitle: analogModGuide.title,
    whatIsHappening: analogModGuide.what,
    whyItIsNeeded: analogModGuide.why,
    howItWorksSteps: analogModGuide.steps,
    equations: [
      {
        title: analogModGuide.eq.title,
        latex: analogModGuide.eq.latex,
        variables: analogModGuide.eq.vars,
        plainMeaning: analogModGuide.eq.plain,
      },
    ],
    visualFlow: {
      input: 'Conditioned baseband audio m(t)',
      intermediate: `${mode.toUpperCase()} carrier modulation & complex envelope shaping`,
      output: 'Modulated RF/IF passband waveform s(t)',
      visualCue:
        'Click Stage 02 after running to inspect the modulated waveform snippet and its shifted RF spectral sidebands.',
    },
    whatToObserve: analogModGuide.observe,
    realWorldApplication: analogModGuide.app,
  };

  const stage2Analog: MediaProcessStageGuide = {
    stageIndex: 2,
    shortTitle: 'Noisy Physical Channel',
    processTitle: 'AWGN Thermal Noise, Bandwidth Limiting, Carrier Drift & Multipath',
    whatIsHappening:
      'Your modulated radio wave travels through a simulated physical link where it weakens with distance (attenuation), mixes with random thermal hiss (AWGN), gets squeezed by narrow channel filters, or bounces off buildings (multipath echo) while the receiver oscillator drifts slightly.',
    whyItIsNeeded:
      'Real radio channels are never clean wires. Testing your audio under controlled impairments lets you separate which artifacts come from noise, filter bandwidth limits, or synchronization error.',
    howItWorksSteps: [
      'Apply path loss attenuation to reduce transmitted signal strength.',
      'Pass through an optional low-pass channel filter representing limited RF passband width.',
      'Add an optional delayed multipath copy simulating reflected echoes.',
      'Inject calibrated Additive White Gaussian Noise (AWGN) matching your target Pre-Detection SNR (dB), plus local oscillator phase/frequency offsets.',
    ],
    equations: [
      {
        title: 'Linear Channel Impairment Model',
        latex: 'r(t) = \\alpha\\, s(t) + \\alpha_e\\, s(t - \\tau_d) + n(t)',
        variables: [
          { symbol: 'r(t)', meaning: 'Received noisy passband signal at antenna', unit: 'V' },
          { symbol: '\\alpha', meaning: 'Direct-path attenuation gain factor', unit: 'dimensionless' },
          { symbol: '\\alpha_e, \\tau_d', meaning: 'Multipath echo amplitude & delay', unit: 'dimensionless, s' },
          { symbol: 'n(t)', meaning: 'Gaussian thermal noise with variance N_0 B', unit: 'V' },
        ],
        plainMeaning:
          'Noise adds broadband static hiss, while delayed echoes cancel certain frequencies (comb filtering) giving sound a hollow room character.',
      },
    ],
    visualFlow: {
      input: 'Clean modulated signal s(t)',
      intermediate: 'Path loss, passband filter, echo & Box-Muller Gaussian noise n(t)',
      output: 'Noisy received antenna signal r(t)',
      visualCue:
        'Lower Channel SNR (dB) or enable Channel Passband Limit to watch high-frequency spectrum power roll off and noise floor rise.',
    },
    whatToObserve: [
      'Lowering SNR adds steady white static behind AM/DSB-SC audio, whereas FM fights noise off until threshold.',
      'Enabling the 2.8 kHz passband limit noticeably muffles treble detail on music clips.',
    ],
    realWorldApplication:
      'Cell towers, satellite dishes, and car FM radios constantly combat atmospheric noise, adjacent-channel filters, and urban multipath reflections.',
  };

  const stage3Analog: MediaProcessStageGuide = {
    stageIndex: 3,
    shortTitle: 'Demodulator & Audio Out',
    processTitle: 'Receiver Demodulation, Baseband Filtering & Quality Scoring',
    whatIsHappening:
      'The receiver strips away the high-frequency carrier to extract the original audio wave back down to speaker frequencies, filters out leftover high-frequency artifacts, and lets you listen side-by-side.',
    whyItIsNeeded:
      'Speakers and human ears can only hear baseband sound (20 Hz – 20 kHz), not radio waves. Choosing the right detector (envelope vs coherent vs FM discriminator) determines how faithfully sound survives.',
    howItWorksSteps: [
      mode === 'am'
        ? 'Rectify and smooth the complex envelope |r(t)|, then remove the constant DC carrier bias to recover m̂(t).'
        : mode === 'fm' || mode === 'pm'
          ? 'Track complex phase changes between consecutive samples to extract instantaneous frequency (FM) or phase (PM) without amplitude noise.'
          : 'Multiply noisy signal r(t) by a local oscillator shifted by your configured phase/frequency offset and low-pass filter to isolate baseband.',
      'Apply a sharp baseband reconstruction filter to suppress out-of-band noise.',
      'Score fidelity objectively using Output SINAD (dB) and Spectral Correlation against the clean original recording.',
    ],
    equations: [
      {
        title:
          mode === 'dsb-sc' || mode === 'ssb-usb'
            ? 'Coherent Demodulator Cosine Attenuation'
            : 'Output Signal-to-Noise-and-Distortion (SINAD)',
        latex:
          mode === 'dsb-sc' || mode === 'ssb-usb'
            ? 'y_{\\text{demod}}(t) = \\frac{1}{2} A_c\\, m(t)\\, \\cos(\\Delta\\phi)'
            : '\\text{SINAD}_{\\text{dB}} = 10 \\log_{10}\\!\\left(\\frac{P_{\\text{signal}}}{P_{\\text{error}}}\\right)',
        variables:
          mode === 'dsb-sc' || mode === 'ssb-usb'
            ? [
                { symbol: 'y_{\\text{demod}}(t)', meaning: 'Recovered audio amplitude', unit: 'V' },
                { symbol: '\\Delta\\phi', meaning: 'Local oscillator phase mismatch', unit: 'rad' },
                { symbol: 'm(t)', meaning: 'Original audio signal', unit: 'V' },
              ]
            : [
                { symbol: 'P_{\\text{signal}}', meaning: 'Original audio signal power', unit: 'W' },
                { symbol: 'P_{\\text{error}}', meaning: 'Noise + distortion error power', unit: 'W' },
              ],
        plainMeaning:
          mode === 'dsb-sc' || mode === 'ssb-usb'
            ? 'At Δφ = 90°, cos(90°) = 0 and the recovered audio vanishes completely (quadrature null effect)!'
            : 'Higher Output SINAD (e.g., > 25 dB) means crisp, faithful sound; low SINAD (< 10 dB) means heavy hiss or distortion.',
      },
    ],
    visualFlow: {
      input: 'Noisy passband antenna signal r(t)',
      intermediate: `${mode.toUpperCase()} detector + low-pass reconstruction filter`,
      output: 'Recovered audio waveform m̂(t) + playable WAV output',
      visualCue:
        'Inspect the Overlay Charts below: compare Amber (Recovered) against Cyan (Original) in time and Green against Cyan in frequency.',
    },
    whatToObserve: [
      'Click "Listen to Recovered Audio" and compare clarity, hiss level, and high-frequency sparkle against the clean original.',
      'Notice how Spectral Correlation drops whenever high frequencies are clipped by a narrow channel filter or buried under noise.',
    ],
    realWorldApplication:
      'Every smartphone, car radio, and software-defined radio (SDR) executes this exact down-conversion and filtering pipeline millions of times per second.',
  };

  return [stage0, stage1Analog, stage2Analog, stage3Analog];
}

export function getVideoProcessGuides(
  modulation: VideoDigitalModulation,
  fps: number,
  qualityFactor: number
): MediaProcessStageGuide[] {
  const modLabel = modulation.toUpperCase();
  const bitsPerSym = modulation === 'bpsk' ? 1 : modulation === 'qpsk' ? 2 : 4;

  return [
    {
      stageIndex: 0,
      shortTitle: 'Frame Sampling & YCbCr',
      processTitle: 'Video Frame Extraction & RGB-to-YCbCr Color Conversion',
      whatIsHappening:
        'Your uploaded video clip is sampled into discrete pictures (frames per second) and converted from camera Red-Green-Blue (RGB) pixels into Luminance (Y = brightness) and Chrominance (Cb, Cr = color tint).',
      whyItIsNeeded:
        'Uncompressed video requires enormous bandwidth. Human eyes are far sharper at seeing black-and-white brightness detail (Y) than fine color changes (Cb/Cr), so separating brightness from color unlocks massive compression.',
      howItWorksSteps: [
        `Sample video frames evenly at ${fps} frame(s)/second at the selected analysis resolution.`,
        'Convert every pixel from RGB into Y (brightness), Cb (blue-difference), and Cr (red-difference).',
        'Extract any embedded audio track simultaneously so audio and video travel through matched channel conditions.',
      ],
      equations: [
        {
          title: 'ITU-R BT.601 Luminance Conversion',
          latex: 'Y = 0.299\\,R + 0.587\\,G + 0.114\\,B',
          variables: [
            { symbol: 'Y', meaning: 'Pixel brightness (luma)', unit: '0–255 intensity' },
            { symbol: 'R, G, B', meaning: 'Red, green, blue camera channels', unit: '0–255 intensity' },
          ],
          plainMeaning:
            'Human eyes are most sensitive to green light (58.7%), moderately sensitive to red, and least sensitive to blue.',
        },
      ],
      visualFlow: {
        input: 'Raw uploaded MP4 / WebM / MOV video file',
        intermediate: `Frame sampler (${fps} fps) & RGB → YCbCr color transform`,
        output: 'Sequence of brightness (Y) and color (Cb/Cr) image planes',
        visualCue:
          'Use the Frame Timeline Scrubber below to inspect any individual sampled frame side by side.',
      },
      whatToObserve: [
        'Higher FPS captures smoother motion but increases total transmitted video bit rate.',
        'Smooth bright areas hold fewer high-frequency textures than busy edges or foliage.',
      ],
      realWorldApplication:
        'JPEG images, H.264/H.265 streaming (YouTube, Netflix), and digital television (DVB/ATSC) all begin with RGB-to-YCbCr conversion.',
    },
    {
      stageIndex: 1,
      shortTitle: '8×8 2D-DCT & Packets',
      processTitle: '8×8 Spatial Frequency Transform (2D-DCT), Quantization & Packetization',
      whatIsHappening:
        `Each video frame is sliced into 8×8 pixel blocks. A 2D Discrete Cosine Transform (DCT) sorts each block from slow smooth shades to tiny sharp edges, rounds away tiny details according to Quality Factor Q = ${qualityFactor}, and packs rows of blocks into network packets.`,
      whyItIsNeeded:
        'Transmitting every single pixel raw would choke wireless links. Concentrating visual energy into a few DCT frequency coefficients shrinks data size dramatically without ruining the picture.',
      howItWorksSteps: [
        'Split each Y, Cb, and Cr image plane into 8×8 pixel tiles.',
        'Compute the 2D-DCT of each 8×8 tile—placing average brightness in the top-left (DC) corner and sharp textures in the bottom-right.',
        `Divide DCT values by quantization step sizes controlled by Q = ${qualityFactor} and round to integers (discarding imperceptible high frequencies).`,
        'Group each horizontal row of compressed blocks into independent packets so packet loss stays localized to horizontal strips.',
      ],
      equations: [
        {
          title: 'Forward 8×8 2D Discrete Cosine Transform (DCT)',
          latex: 'F(u,v) = \\frac{1}{4} C(u) C(v) \\sum_{x=0}^{7}\\sum_{y=0}^{7} f(x,y)\\cos\\!\\left[\\frac{(2x+1)u\\pi}{16}\\right]\\cos\\!\\left[\\frac{(2y+1)v\\pi}{16}\\right]',
          variables: [
            { symbol: 'f(x,y)', meaning: 'Spatial pixel brightness at coordinate (x, y)', unit: 'intensity' },
            { symbol: 'F(u,v)', meaning: '2D spatial frequency coefficient (u, v)', unit: 'transform coeff' },
            { symbol: 'C(u), C(v)', meaning: 'Orthonormal scaling factor (1/√2 at 0, else 1)', unit: 'dimensionless' },
          ],
          plainMeaning:
            'Turns an 8×8 pixel square into 64 spatial patterns—nearly all image information packs into just the first few coefficients.',
        },
      ],
      visualFlow: {
        input: 'Raw YCbCr pixel planes',
        intermediate: `8×8 2D-DCT + quantization (Q = ${qualityFactor}) + macroblock-row packetizer`,
        output: 'Compressed binary packet stream with measured kbps bitrate',
        visualCue:
          'Lower Quality Q below 30 to spot classic "blocky" 8×8 grid artifacts in the Recovered Frame and Amplified Error Map.',
      },
      whatToObserve: [
        'Low Q factors make skies or walls break into visible 8×8 square blocks (blocking artifacts).',
        'Raising Q increases sharpness and bitrate, requiring stronger wireless links.',
      ],
      realWorldApplication:
        'Zoom video calls, MPEG/H.264 cameras, and drone FPV links rely on block DCT quantization to squeeze HD video into real-time bit budgets.',
    },
    {
      stageIndex: 2,
      shortTitle: `${modLabel} Digital Channel`,
      processTitle: `${modLabel} Carrier Modulation, AWGN Noise & Burst Packet Loss`,
      whatIsHappening:
        `Compressed video packets are converted ${bitsPerSym} bit(s) at a time into ${modLabel} radio symbols, sent through Gaussian noise (AWGN), exposed to carrier phase offset and fading, and subjected to wireless burst packet drops.`,
      whyItIsNeeded:
        'Lets you see visually how physical-layer radio compromises—choosing fast 16-QAM vs ultra-safe BPSK—turn directly into corrupted image blocks or frozen strips on screen.',
      howItWorksSteps: [
        `Map compressed packet bits onto ${modLabel} I/Q constellation points (${bitsPerSym} bit(s)/symbol).`,
        'Add Gaussian channel noise (SNR dB), carrier phase rotation, and optional multipath fading ISI penalty.',
        'Drop random burst packets according to the Channel Packet Erasure slider.',
        'Log exact Measured Bit Error Rate (BER) and lost packet fraction per frame.',
      ],
      equations: [
        {
          title: 'Spectral Efficiency vs. Bits per Symbol',
          latex: '\\eta_s = \\log_2(M)\\;\\text{bits/symbol}',
          variables: [
            { symbol: '\\eta_s', meaning: 'Modulation constellation efficiency', unit: 'bits/sym' },
            { symbol: 'M', meaning: `Constellation order (${modLabel}: M = ${Math.pow(2, bitsPerSym)})`, unit: 'states' },
          ],
          plainMeaning:
            '16-QAM sends 4 bits per symbol instead of 1 (BPSK), fitting 4× more video bitrate into the same radio spectrum—but needs much cleaner SNR.',
        },
      ],
      visualFlow: {
        input: 'Macroblock-row compressed video packets',
        intermediate: `${modLabel} modulator + AWGN + phase drift + packet drop channel`,
        output: 'Noisy received symbol stream & erased packet markers',
        visualCue:
          'Switch from Robust BPSK to 16-QAM at 10 dB SNR to watch Bit Errors jump and speckled color blocks appear!',
      },
      whatToObserve: [
        'Bit flips in compressed DCT headers or low-frequency coefficients cause sudden bright green, purple, or striped 8×8 blocks.',
        'Increasing Packet Loss (%) drops horizontal slices of frames cleanly.',
      ],
      realWorldApplication:
        'Wi-Fi streaming, satellite TV (DVB-S2), and 5G video uplinks dynamically adapt modulation between QPSK and 16/64-QAM as channel SNR shifts.',
    },
    {
      stageIndex: 3,
      shortTitle: 'IDCT Decoder & Concealment',
      processTitle: 'Inverse 2D-DCT Reconstruction, Error Concealment & PSNR/SSIM Scoring',
      whatIsHappening:
        'The receiver demaps noisy symbols back into bits, applies the Inverse 2D-DCT to rebuild 8×8 image tiles, fills in missing strips using the previous frame (temporal error concealment), and maps pixel error.',
      whyItIsNeeded:
        'When wireless packets disappear mid-stream, showing black holes looks terrible. Real decoders disguise missing packets by reusing matching areas from the previous decoded frame.',
      howItWorksSteps: [
        'Demap received symbols and de-quantize DCT coefficients back to spatial frequency amplitudes.',
        'Run Inverse 2D-DCT on every 8×8 tile and convert YCbCr pixels back to displayable RGB.',
        'For any lost packet row, copy pixels cleanly from the prior frame (temporal error concealment).',
        'Calculate per-frame PSNR (dB), SSIM (structural similarity), and build the Amplified Pixel Error Map.',
      ],
      equations: [
        {
          title: 'Peak Signal-to-Noise Ratio (PSNR)',
          latex: '\\text{PSNR}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{255^2}{\\text{MSE}}\\right)',
          variables: [
            { symbol: '\\text{PSNR}_{\\text{dB}}', meaning: 'Objective frame reconstruction quality', unit: 'dB' },
            { symbol: '\\text{MSE}', meaning: 'Mean squared RGB pixel error across the frame', unit: 'intensity²' },
          ],
          plainMeaning:
            'PSNR above 32–35 dB usually looks crisp; dropping below 22 dB indicates heavy compression blockiness or visible channel corruption.',
        },
      ],
      visualFlow: {
        input: 'Noisy symbol decisions & lost-packet flags',
        intermediate: 'Inverse 2D-DCT + YCbCr→RGB + previous-frame error concealment',
        output: 'Recovered video frames, Error Heatmap & per-frame PSNR curve',
        visualCue:
          'Compare Original Frame, Recovered Frame, and Amplified Error Map side by side; hot red spots pinpoint damaged 8×8 blocks or stale motion.',
      },
      whatToObserve: [
        'When motion happens during a lost packet strip, temporal concealment leaves a subtle "ghosting/trailing" strip highlighted in red on the Error Map.',
        'Check the Per-Frame PSNR chart to spot sudden quality dips during noisy bursts.',
      ],
      realWorldApplication:
        'Smart TVs, mobile video players, and video-conferencing apps all use inverse DCT plus error concealment to hide brief Wi-Fi dropouts.',
    },
  ];
}
