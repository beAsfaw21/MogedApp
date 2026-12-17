import type { AudioProcessingMode, VideoAnalogModulation } from '../types/mediaLab';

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
  sampleRateHz: number
): MediaProcessStageGuide[] {
  const stage0: MediaProcessStageGuide = {
    stageIndex: 0,
    shortTitle: 'Baseband Message m(t)',
    processTitle: 'Audio Conditioning, Mono Mixing & Baseband Filtering',
    whatIsHappening:
      'Your sound wave is mixed into a single baseband audio signal m(t) at its true physical amplitude and bandlimited with a zero-phase low-pass filter when channel bandwidth limiting is enabled.',
    whyItIsNeeded:
      'Preserving original voltage scaling lets you measure exact gain, RMS, and peak amplitude without silent distortion, while the RF modulator scales internally by M_peak so AM μ and FM β stay calibrated.',
    howItWorksSteps: [
      'Mix left and right audio channels into a clean mono waveform m(t) at physical voltage scale.',
      'Measure true Peak Amplitude M_peak and RMS level for calibration inside the modulator.',
      `Condition the audio signal at fs = ${sampleRateHz.toLocaleString()} Hz (or native rate) and apply a zero-phase 4th-order Butterworth baseband filter up to ${Math.round(sampleRateHz * 0.44).toLocaleString()} Hz.`,
    ],
    equations: [
      {
        title: 'Baseband Signal Average Power',
        latex: 'P_m = \\lim_{T \\to \\infty} \\frac{1}{2T} \\int_{-T}^{T} m^2(t)\\,dt',
        variables: [
          { symbol: 'P_m', meaning: 'Average audio power at physical scale', unit: 'W (normalized 1 Ω)' },
          { symbol: 'm(t)', meaning: 'Continuous baseband audio voltage', unit: 'V' },
        ],
        plainMeaning:
          'Measures the true RMS power of the sound wave before modulation so channel SNR (signal-to-noise ratio) is calibrated accurately.',
      },
      {
        title: 'Message Bandwidth Conditioning',
        latex: 'M(f) = 0 \\quad \\text{for } |f| > W',
        variables: [
          { symbol: 'M(f)', meaning: 'Fourier transform of baseband audio', unit: 'V·s' },
          { symbol: 'W', meaning: 'Baseband audio cutoff bandwidth', unit: 'Hz' },
        ],
        plainMeaning:
          'Confining m(t) to bandwidth W prevents upper-band interference and determines the required RF passband width.',
      },
    ],
    visualFlow: {
      input: 'Raw uploaded or synthesized audio waveform',
      intermediate: `Mono sum, raw amplitude preservation & zero-phase LPF (${sampleRateHz.toLocaleString()} Hz)`,
      output: 'Conditioned baseband message m(t) ready for carrier modulation',
      visualCue:
        'Look at the cyan baseband waveform and green spectrum above: human speech energy clusters below 3–4 kHz while music reaches higher.',
    },
    whatToObserve: [
      'Notice how speech clips have quiet pauses separated by bursts of energy, whereas music fills the entire timeline.',
      'Check the frequency spectrum: lowering the baseband bandwidth trims bright high-frequency cymbals and crisp "s" consonants.',
    ],
    realWorldApplication:
      'AM/FM broadcast studios and analog voice transceivers condition audio through limiters and pre-filters before feeding the RF modulator.',
  };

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
      case 'ssb-lsb': {
        const isUsb = mode === 'ssb-usb';
        return {
          title: `${isUsb ? 'SSB-USB' : 'SSB-LSB'} Modulation (Single Sideband)`,
          what: `Uses the Hilbert transform (90° phase shift) to cancel out the ${isUsb ? 'lower' : 'upper'} mirror-image sideband so only the ${isUsb ? 'Upper Sideband (USB, f > f_c)' : 'Lower Sideband (LSB, f < f_c)'} is transmitted.`,
          why: 'DSB-SC sends redundant twin sidebands carrying identical audio. Removing one sideband cuts radio bandwidth in half (from 2W down to W) while keeping 100% sideband power.',
          steps: [
            'Compute the zero-padded Hilbert transform m̂(t) (shifting all audio frequency components by −90°).',
            'Multiply m(t) by cos(2π f_c t) and m̂(t) by sin(2π f_c t).',
            `${isUsb ? 'Subtract' : 'Add'} the quadrature product to cancel the ${isUsb ? 'lower' : 'upper'} sideband by >40 dB, leaving only ${isUsb ? 'f_c + f' : 'f_c − f'}.`,
          ],
          eq: {
            title: `${isUsb ? 'Upper' : 'Lower'} Sideband (${isUsb ? 'SSB-USB' : 'SSB-LSB'}) Signal`,
            latex: isUsb
              ? 's_{\\text{USB}}(t) = A_c \\big[m(t)\\cos(2\\pi f_c t) - \\hat{m}(t)\\sin(2\\pi f_c t)\\big]'
              : 's_{\\text{LSB}}(t) = A_c \\big[m(t)\\cos(2\\pi f_c t) + \\hat{m}(t)\\sin(2\\pi f_c t)\\big]',
            vars: [
              { symbol: 'm(t)', meaning: 'Original baseband audio signal', unit: 'V' },
              { symbol: '\\hat{m}(t)', meaning: 'Hilbert transform of m(t) (90° phase shifted)', unit: 'V' },
              { symbol: 'f_c', meaning: 'Virtual carrier frequency', unit: 'Hz' },
            ],
            plain:
              'Phase cancellation eliminates half the spectrum, letting twice as many voice channels fit inside the same radio band.',
          },
          observe: [
            'Inspect Unwanted Sideband Suppression (dB) and the RF spectrum: only one sideband appears next to f_c.',
            'Try increasing Carrier Freq Offset (Hz) in the channel—speech shifts in pitch because harmonics miss the true carrier.',
          ],
          app: 'Long-range maritime/aeronautical HF radio, amateur radio voice (USB above 10 MHz, LSB below 10 MHz), and analog carrier telephony.',
        };
      }
      case 'vsb-am':
        return {
          title: 'VSB-AM Modulation (Vestigial Sideband)',
          what: 'Transmits the full upper sideband plus a small shaped vestige of the lower sideband around f_c using an odd-symmetric filter H(f_c+f) + H(f_c−f) = 1.',
          why: 'Real audio and television signals contain low-frequency energy near DC where sharp SSB filters cannot cut instantaneously. VSB saves substantial bandwidth over DSB-SC without Hilbert zero-frequency distortion.',
          steps: [
            'Generate a DSB-SC modulated passband waveform A_c m(t) cos(2π f_c t).',
            'Shape the spectrum around ±f_c with a raised-cosine vestigial roll-off across ±f_v.',
            'Ensure odd symmetry around f_c so coherent 2cos(2π f_c t) detection sums the vestige flatly to unity.',
          ],
          eq: {
            title: 'VSB Complementary Symmetry Condition',
            latex: 'H_{\\text{VSB}}(f_c + f) + H_{\\text{VSB}}(f_c - f) = 1 \\quad \\text{for } |f| \\le W',
            vars: [
              { symbol: 'H_{\\text{VSB}}', meaning: 'Vestigial bandpass shaping filter', unit: 'dim' },
              { symbol: 'f_v', meaning: 'Vestigial transition width (~0.25 W)', unit: 'Hz' },
              { symbol: 'W', meaning: 'Baseband message bandwidth', unit: 'Hz' },
            ],
            plain:
              'Complementary symmetry guarantees distortion-free coherent baseband recovery across DC and low-frequency tones.',
          },
          observe: [
            'Compare Occupied RF BW (~1.25 W) against DSB-SC (2 W) and SSB (W).',
            'Note zero DC droop on square or triangle test waveforms compared to steep SSB brick-wall cuts.',
          ],
          app: 'Analog NTSC/PAL broadcast television video carriers and high-rate data carriers with strong low-frequency content.',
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
            'Drop SNR very low (~2–4 dB) to hear the abrupt "FM threshold effect" where noise spikes rapidly.',
          ],
          app: 'Commercial VHF FM radio broadcasting (88–108 MHz), analog two-way VHF police/emergency radio, and analog satellite audio links.',
        };
      case 'pm':
      default:
        return {
          title: 'Phase Modulation (PM — Direct Phase Shifting)',
          what: 'Keeps carrier height constant like FM, but shifts the carrier wave angle directly in proportion to the instantaneous audio voltage rather than its time integral.',
          why: 'PM behaves like FM with natural treble pre-emphasis and serves as the continuous-wave link between angle modulation theory and coherent carrier systems.',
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
            'Observe that peak phase deviation above π radians wraps phase and introduces distortion unless unwrapped cleanly.',
            'Compare PM vs FM noise texture on speech consonants: PM reacts more strongly to sharp high-frequency transitions.',
          ],
          app: 'Analog telemetry residual-carrier links, VHF mobile radio, and frequency synthesis architectures use PM directly.',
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
      intermediate: `${mode.toUpperCase()} carrier modulation & passband shaping`,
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
          'Noise adds broadband static hiss, while delayed echoes cancel certain frequencies (comb filtering) giving sound a hollow character.',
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
      'Broadcast towers, analog satellite receivers, and car FM radios constantly combat atmospheric noise, adjacent-channel filters, and urban multipath reflections.',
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
      'Score fidelity objectively using Output SNR (dB) and Spectral Correlation against the clean original recording.',
    ],
    equations: [
      {
        title:
          mode === 'dsb-sc' || mode === 'ssb-usb' || mode === 'ssb-lsb' || mode === 'vsb-am'
            ? 'Coherent Demodulator Cosine Attenuation'
            : 'Demodulated Output SNR',
        latex:
          mode === 'dsb-sc' || mode === 'ssb-usb' || mode === 'ssb-lsb' || mode === 'vsb-am'
            ? 'y_{\\text{demod}}(t) = \\frac{1}{2} A_c\\, m(t)\\, \\cos(\\Delta\\phi)'
            : '\\text{SNR}_{\\text{out,dB}} = 10 \\log_{10}\\!\\left(\\frac{P_{\\text{signal}}}{P_{\\text{error}}}\\right)',
        variables:
          mode === 'dsb-sc' || mode === 'ssb-usb' || mode === 'ssb-lsb' || mode === 'vsb-am'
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
          mode === 'dsb-sc' || mode === 'ssb-usb' || mode === 'ssb-lsb' || mode === 'vsb-am'
            ? 'At Δφ = 90°, cos(90°) = 0 and the recovered audio vanishes completely (quadrature null effect)!'
            : 'Higher Output SNR (e.g., > 25 dB) means crisp, faithful sound; low Output SNR (< 10 dB) means heavy hiss or distortion.',
      },
    ],
    visualFlow: {
      input: 'Noisy passband antenna signal r(t)',
      intermediate: `${mode.toUpperCase()} detector + low-pass reconstruction filter`,
      output: 'Recovered audio waveform m̂(t) + playable audio output',
      visualCue:
        'Inspect the Overlay Charts below: compare Amber (Recovered) against Cyan (Original) in time and Green against Cyan in frequency.',
    },
    whatToObserve: [
      'Click "Listen to Recovered Audio" and compare clarity, hiss level, and high-frequency sparkle against the clean original.',
      'Notice how Spectral Correlation drops whenever high frequencies are clipped by a narrow channel filter or buried under noise.',
    ],
    realWorldApplication:
      'Every superheterodyne radio, amateur HF transceiver, and analog receiver executes this exact down-conversion and filtering pipeline.',
  };

  return [stage0, stage1Analog, stage2Analog, stage3Analog];
}

export function getVideoProcessGuides(
  modulation: VideoAnalogModulation,
  fps: number,
  videoBandwidthMhz: number
): MediaProcessStageGuide[] {
  const modLabel = modulation.toUpperCase();

  return [
    {
      stageIndex: 0,
      shortTitle: 'Source Frames & YUV',
      processTitle: 'Raster Video Representation & YUV Luminance/Chrominance Separation',
      whatIsHappening:
        'Each video frame is treated as a sequence of horizontal scanlines f(x,y) converted into continuous Luminance Y (brightness) and Chrominance U/V (color tint) voltages, alongside any synchronized analog audio track.',
      whyItIsNeeded:
        'Analog broadcast television (NTSC/PAL/SECAM) separates fine brightness detail (Y) from narrower color subcarriers (U/V) so backward-compatible black-and-white receivers read Y cleanly while color sets decode chroma.',
      howItWorksSteps: [
        `Inspect frames at ${fps} frame(s)/second at the chosen raster scan resolution.`,
        'Transform RGB intensities into ITU-R BT.601 Luminance Y(x,y) and Chrominance U(x,y), V(x,y).',
        'Condition any accompanying audio track for parallel FM or AM sound-subcarrier transmission.',
      ],
      equations: [
        {
          title: 'ITU-R BT.601 Luminance Scanline Signal',
          latex: 'Y(x) = 0.299\\,R(x) + 0.587\\,G(x) + 0.114\\,B(x)',
          variables: [
            { symbol: 'Y(x)', meaning: 'Continuous brightness along scanline x', unit: '0–255 intensity' },
            { symbol: 'R, G, B', meaning: 'Red, green, blue camera intensity signals', unit: '0–255 intensity' },
          ],
          plainMeaning:
            'Human vision resolves fine sharp edges mostly through luminance Y, allowing color difference U/V signals to occupy narrower bandwidth.',
        },
      ],
      visualFlow: {
        input: 'Uploaded video clip sequence',
        intermediate: `Frame capture (${fps} fps) & RGB → YUV luminance/chroma projection`,
        output: 'Raster scanline brightness Y(x) and color difference U(x), V(x) waveforms',
        visualCue:
          'Use the Frame Scrubber below to step through each raster frame side by side.',
      },
      whatToObserve: [
        'Sharp vertical edges contain the highest horizontal spatial frequencies along each scanline.',
        'Color subcarriers carry far less spatial bandwidth than black-and-white brightness detail.',
      ],
      realWorldApplication:
        'Classic analog broadcast television (NTSC 4.2 MHz, PAL 5.0 MHz) and composite analog video cameras rely on YUV scanline separation.',
    },
    {
      stageIndex: 1,
      shortTitle: 'Raster Scan & LPF',
      processTitle: 'Horizontal Raster Scanning, Bandwidth Limiting & Pre-Emphasis',
      whatIsHappening:
        `Each frame is swept left-to-right line by line into a continuous 1D analog video waveform bandlimited to ${videoBandwidthMhz.toFixed(1)} MHz luminance bandwidth, optionally boosted at high frequencies with analog pre-emphasis.`,
      whyItIsNeeded:
        'Broadcast channels have strict RF width limits. Horizontal bandwidth limiting keeps the video spectrum inside its VHF/UHF channel allocation while smoothing horizontal edges above the cutoff.',
      howItWorksSteps: [
        `Sweep every horizontal scanline sequentially from top to bottom and pass Y(x) through a ${videoBandwidthMhz.toFixed(1)} MHz analog low-pass filter.`,
        'Pass U(x) and V(x) through a narrower chrominance filter centered around the color subcarrier.',
        'Optionally boost sharp high-frequency horizontal transitions (pre-emphasis) before noisy transmission.',
      ],
      equations: [
        {
          title: 'Raster Scanline Bandwidth & Carson / VSB Rule',
          latex:
            modulation === 'vsb-am'
              ? 'B_{\\text{VSB}} \\approx 1.25\\, f_v + 0.5\\;\\text{MHz}'
              : modulation === 'am'
                ? 'B_{\\text{AM}} = 2\\, f_v'
                : 'B_{\\text{FM}} \\approx 2(\\Delta f + f_v)',
          variables: [
            { symbol: 'f_v', meaning: `Video baseband luminance bandwidth (${videoBandwidthMhz.toFixed(1)} MHz)`, unit: 'MHz' },
            { symbol: 'B_{\\text{RF}}', meaning: 'Occupied RF channel bandwidth', unit: 'MHz' },
          ],
          plainMeaning:
            'VSB-AM trims half of one sideband to fit wideband television cleanly into 6 MHz channels, whereas FM expands bandwidth for strong noise suppression.',
        },
      ],
      visualFlow: {
        input: 'Raw YUV raster frames',
        intermediate: `Horizontal scanline LPF (${videoBandwidthMhz.toFixed(1)} MHz) + optional pre-emphasis`,
        output: 'Bandlimited continuous video waveform ready for RF modulation',
        visualCue:
          'Lower Video Baseband BW below 2.5 MHz to watch crisp horizontal edges blur smoothly along every scanline!',
      },
      whatToObserve: [
        'Narrowing video bandwidth blurs horizontal edges while vertical edges stay comparatively sharp (anisotropic horizontal scanline filtering).',
        'Enabling Pre-Emphasis sharpens edge transitions prior to channel noise injection.',
      ],
      realWorldApplication:
        'Analog television transmitters (NTSC/PAL) and analog composite baseband video links enforce strict 4.2–5.5 MHz luminance filters.',
    },
    {
      stageIndex: 2,
      shortTitle: `${modLabel} RF Channel`,
      processTitle: `${modLabel} Analog RF Modulation, Snow Noise, Ghosting & Sync Jitter`,
      whatIsHappening:
        `The raster-scanned video waveform modulates a VHF/UHF carrier using ${modLabel}, then encounters additive RF thermal noise ("snow"), multipath scanline reflections ("ghosting"), chroma phase drift, and horizontal blanking sync jitter when SNR drops.`,
      whyItIsNeeded:
        'Lets you observe classic analog RF impairments directly on real video: snow speckle, multipath echo ghosts trailing to the right of bright objects, color hue drift, and horizontal line tearing under weak sync lock.',
      howItWorksSteps: [
        `Modulate luminance + chroma + sync pulses onto the ${modLabel} RF carrier.`,
        'Add calibrated AWGN thermal noise ("analog TV snow") and FM threshold sparklies at low SNR.',
        'Inject delayed horizontal multipath echoes (multipath ghosting) and chroma subcarrier hue twist from phase offset.',
        'Trigger horizontal scanline shift jitter when effective SNR falls relative to Receiver Sync Lock Strength.',
      ],
      equations: [
        {
          title: 'Multipath Ghosting & Sync Jitter Model',
          latex: 'y_{\\text{rx}}(x) = y(x - \\Delta x_{\\text{sync}}) + \\alpha_g\\, y(x - \\tau_g) + n(x)',
          variables: [
            { symbol: '\\Delta x_{\\text{sync}}', meaning: 'Horizontal line offset from noisy sync pulse detection', unit: 'scanline displacement' },
            { symbol: '\\alpha_g, \\tau_g', meaning: 'Multipath ghost reflection gain and horizontal delay', unit: 'dim, pixels' },
            { symbol: 'n(x)', meaning: 'Thermal channel snow noise', unit: 'intensity' },
          ],
          plainMeaning:
            'Delayed RF reflections from buildings arrive microseconds late, drawing a faint displaced "ghost" image shifted to the right of edges.',
        },
      ],
      visualFlow: {
        input: 'Bandlimited analog scanline video signal',
        intermediate: `${modLabel} modulator + AWGN snow + multipath ghosting + sync jitter`,
        output: 'Noisy RF-impaired video frames before receiver de-emphasis',
        visualCue:
          'Turn on Multipath Ghosting or drop Channel SNR below 10 dB to watch TV snow, ghost echoes, and tearing scanlines appear!',
      },
      whatToObserve: [
        'Conventional AM wastes power on its carrier and shows heavier snow than VSB-AM or FM at equal power.',
        'FM suppresses snow cleanly above ~9 dB SNR but exhibits bright/dark horizontal "sparklies" below threshold.',
      ],
      realWorldApplication:
        'Over-the-air VHF/UHF TV antennas, analog FPV drone video transmitters (5.8 GHz FM), and analog satellite video links display these exact phenomena.',
    },
    {
      stageIndex: 3,
      shortTitle: 'Demodulator & De-emphasis',
      processTitle: 'Analog Video Demodulation, De-Emphasis Snow Filter & PSNR/SSIM Scoring',
      whatIsHappening:
        'The receiver detects the baseband scanline signal, passes it through a complementary de-emphasis / reconstruction low-pass filter to calm high-frequency snow noise, and measures per-frame PSNR and SSIM against the clean original frames.',
      whyItIsNeeded:
        'High-frequency thermal snow ruins picture clarity. Complementary de-emphasis attenuates upper-band snow without sacrificing overall scene brightness.',
      howItWorksSteps: [
        `Demodulate the ${modLabel} video waveform and recover luminance Y and chrominance U/V scanlines.`,
        'Apply horizontal de-emphasis / baseband video reconstruction LPF to suppress fine snow.',
        'Convert recovered YUV scanlines back to RGB frames alongside the demodulated analog sound track.',
        'Measure frame-by-frame PSNR (dB), SSIM, sync jitter %, and amplified pixel error.',
      ],
      equations: [
        {
          title: 'Peak Signal-to-Noise Ratio (PSNR)',
          latex: '\\text{PSNR}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{255^2}{\\text{MSE}}\\right)',
          variables: [
            { symbol: '\\text{PSNR}_{\\text{dB}}', meaning: 'Objective frame reconstruction fidelity', unit: 'dB' },
            { symbol: '\\text{MSE}', meaning: 'Mean squared RGB error across the frame', unit: 'intensity²' },
          ],
          plainMeaning:
            'Quantifies combined blurring from limited video bandwidth, snow noise, multipath ghosting, and horizontal sync jitter.',
        },
      ],
      visualFlow: {
        input: 'Noisy demodulated raster scanlines',
        intermediate: 'De-emphasis reconstruction LPF + YUV→RGB + sound subcarrier recovery',
        output: 'Recovered video frames, Error Heatmap & per-frame PSNR stability curve',
        visualCue:
          'Compare Original Frame, Recovered Frame, and Amplified Error Map side by side; glowing edge halos reveal bandwidth blur or ghosting.',
      },
      whatToObserve: [
        'Toggle Pre-Emphasis / De-Emphasis on vs off to see how edge sharpness trades against snow smoothness.',
        'Inspect the Per-Frame PSNR plot to see steady analog degradation vs sudden sync-loss dips.',
      ],
      realWorldApplication:
        'Analog TV receivers, analog CCTV baseband links, and FPV analog ground stations use de-emphasis filters to produce watchable pictures under noisy RF conditions.',
    },
  ];
}
