import type {
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaTradeoffExperimentId,
  MediaTradeoffExperimentReport,
  MediaTradeoffRunComparison,
} from '../types/mediaLab';
import {
  createDefaultAudioTransmissionConfig,
  runAnalogAudioTransmission,
} from './mediaAudioDsp';
import {
  createDefaultVideoTransmissionConfig,
  runAnalogVideoTransmission,
} from './mediaVideoDsp';

/**
 * Executes Analog Audio Experiments A-C directly on the student's uploaded audio under strictly matched conditions.
 * Limits comparison snippet to at most 8 seconds for fast interactive multi-run sweeps.
 */
export function runAudioTradeoffExperiment(
  experimentId: Exclude<MediaTradeoffExperimentId, 'exp-d-analog-video-tradeoff'>,
  audio: DecodedAudioAsset,
  options?: { snrDb?: number }
): MediaTradeoffExperimentReport {
  const maxSamples = Math.min(audio.samples.length, Math.floor(8.0 * audio.sampleRateHz));
  const snippet = audio.samples.subarray(0, maxSamples);

  if (experimentId === 'exp-a-bw-vs-quality') {
    const bandwidths = [1100, 2400, 4800];
    const runs: MediaTradeoffRunComparison[] = bandwidths.map((bw) => {
      const cfg = createDefaultAudioTransmissionConfig();
      cfg.mode = 'dsb-sc';
      cfg.basebandSampleRateHz = 12000;
      cfg.channel.bandwidthLimitEnabled = true;
      cfg.channel.bandwidthHz = bw;
      cfg.channel.snrDb = options?.snrDb ?? 22;
      const res = runAnalogAudioTransmission(snippet, audio.sampleRateHz, cfg);
      return {
        label: `BW = ${bw} Hz`,
        subtitle: `DSB-SC · Occupied RF BW ${(bw * 2)} Hz`,
        audioSamples: res.recoveredSamples,
        sampleRateHz: res.sampleRateHz,
        metrics: {
          'Baseband Cutoff': `${bw} Hz`,
          'Occupied RF BW': `${(bw * 2)} Hz`,
          'Output SNR': `${res.metrics.outputSnrDb.toFixed(1)} dB`,
          'Spectral Corr': `${(res.metrics.spectralCorrelation * 100).toFixed(1)}%`,
        },
      };
    });

    return {
      experimentId,
      title: 'Experiment A: Channel Bandwidth vs. Recovered Audio Quality',
      runs,
      analysis: {
        whatChanged: 'Channel passband cutoff stepped from 1.1 kHz to 2.4 kHz and 4.8 kHz.',
        whatRemainedConstant:
          'Your exact uploaded audio, DSB-SC modulation, transmitter power, and channel SNR remained identical.',
        whatImproved:
          'Wider bandwidth preserved upper speech/music harmonics, boosting spectral correlation and output SNR.',
        whatDeteriorated:
          'At 1.1 kHz, high-frequency consonants and musical brilliance were stripped away, sounding muffled.',
        whyItHappened:
          'Bandlimiting acts as a frequency-domain low-pass filter on the recovered audio spectrum.',
        engineerChoice:
          'Use ~2.4–3.4 kHz for intelligible voice dispatch; allocate >= 4.8 kHz when preserving musical timbre.',
      },
    };
  }

  if (experimentId === 'exp-b-noise-immunity') {
    const testSnr = options?.snrDb ?? 10;
    const schemes: Array<{ mode: 'am' | 'dsb-sc' | 'ssb-usb' | 'fm'; label: string }> = [
      { mode: 'am', label: 'Conventional AM (μ=0.8)' },
      { mode: 'dsb-sc', label: 'DSB-SC (Coherent)' },
      { mode: 'ssb-usb', label: 'SSB-USB (Coherent)' },
      { mode: 'fm', label: 'Wideband FM (β=3.0)' },
    ];

    const runs: MediaTradeoffRunComparison[] = schemes.map((s) => {
      const cfg = createDefaultAudioTransmissionConfig();
      cfg.mode = s.mode;
      cfg.fmBeta = 3.0;
      cfg.channel.snrDb = testSnr;
      cfg.channel.bandwidthLimitEnabled = false;
      const res = runAnalogAudioTransmission(snippet, audio.sampleRateHz, cfg);
      return {
        label: s.label,
        subtitle: `Channel SNR = ${testSnr} dB`,
        audioSamples: res.recoveredSamples,
        sampleRateHz: res.sampleRateHz,
        metrics: {
          'Channel SNR': `${testSnr} dB`,
          'Occupied BW': `${Math.round(res.metrics.effectiveBandwidthHz)} Hz`,
          'Output SNR': `${res.metrics.outputSnrDb.toFixed(1)} dB`,
          'Spectral Corr': `${(res.metrics.spectralCorrelation * 100).toFixed(1)}%`,
        },
      };
    });

    return {
      experimentId,
      title: `Experiment B: Analog Noise Immunity Comparison at ${testSnr} dB SNR`,
      runs,
      analysis: {
        whatChanged: `Modulation architecture varied across AM, DSB-SC, SSB-USB, and FM at ${testSnr} dB SNR.`,
        whatRemainedConstant:
          'Identical uploaded audio recording, channel attenuation, AWGN seed, and total RF SNR.',
        whatImproved:
          'Suppressed-carrier (DSB-SC/SSB) and Wideband FM avoid wasting transmitter power in an unmodulated carrier.',
        whatDeteriorated:
          'Wideband FM expands occupied RF bandwidth sharply via Carson’s rule and suffers click noise if pushed below ~10 dB threshold.',
        whyItHappened:
          'AM allocates >66% of transmitted power to the carrier; FM trades wide RF bandwidth for frequency-domain noise suppression above threshold.',
        engineerChoice:
          testSnr >= 14
            ? 'Choose Wideband FM for maximum audio fidelity when spectrum is plentiful; choose SSB when spectrum is tight.'
            : 'Below ~12 dB SNR, DSB-SC/SSB stay linear without FM threshold collapse.',
      },
    };
  }

  // Experiment C: Power Efficiency (AM vs DSB-SC)
  const schemes: Array<{ mode: 'am' | 'dsb-sc'; label: string }> = [
    { mode: 'am', label: 'Conventional AM (μ=0.75)' },
    { mode: 'dsb-sc', label: 'DSB-SC (Carrier Suppressed)' },
  ];

  const runs: MediaTradeoffRunComparison[] = schemes.map((s) => {
    const cfg = createDefaultAudioTransmissionConfig();
    cfg.mode = s.mode;
    cfg.amModulationIndex = 0.75;
    cfg.channel.snrDb = options?.snrDb ?? 16;
    const res = runAnalogAudioTransmission(snippet, audio.sampleRateHz, cfg);
    return {
      label: s.label,
      subtitle: `Total Tx Power ${res.metrics.txPowerW.toFixed(3)} W`,
      audioSamples: res.recoveredSamples,
      sampleRateHz: res.sampleRateHz,
      metrics: {
        'Carrier Power %': `${res.metrics.carrierPowerPct.toFixed(1)}%`,
        'Sideband Power %': `${res.metrics.sidebandPowerPct.toFixed(1)}%`,
        'Output SNR': `${res.metrics.outputSnrDb.toFixed(1)} dB`,
        'Receiver Type': s.mode === 'am' ? 'Envelope Detector' : 'Coherent LO',
      },
    };
  });

  return {
    experimentId,
    title: 'Experiment C: Transmitter Power Efficiency (AM vs. DSB-SC)',
    runs,
    analysis: {
      whatChanged: 'Carrier presence switched between Conventional AM (μ=0.75) and DSB-SC.',
      whatRemainedConstant:
        'Uploaded audio waveform, 2W occupied bandwidth, and channel SNR.',
      whatImproved:
        'DSB-SC devotes 100% of RF power to information sidebands, raising output SNR significantly at equal SNR.',
      whatDeteriorated:
        'DSB-SC loses envelope-detector simplicity and requires a phase-synchronized local oscillator at the receiver.',
      whyItHappened:
        'Conventional AM transmits Ac cos(wc t) regardless of whether the audio carries speech or silence.',
      engineerChoice:
        'Choose AM for ultra-cheap broadcast receivers; choose DSB-SC for battery/power-limited point-to-point transmitters.',
    },
  };
}

/**
 * Executes Experiment D directly on the student's uploaded video frames using analog raster scanning
 * and comparing narrowband AM, broadcast VSB-AM, and wideband FM with pre-emphasis.
 */
export function runVideoTradeoffExperiment(
  video: DecodedVideoAsset,
  snrDb = 13
): MediaTradeoffExperimentReport {
  const step = Math.max(1, Math.floor(video.frames.length / 12));
  const subsetFrames = video.frames.filter((_, i) => i % step === 0).slice(0, 12);

  const profiles = [
    {
      label: 'Narrowband AM (1.8 MHz)',
      subtitle: 'DSB AM · Flat Response · 3.6 MHz RF',
      mod: 'am' as const,
      bwMhz: 1.8,
      preEmp: false,
      fmDev: 2.0,
    },
    {
      label: 'Broadcast VSB-AM (4.2 MHz)',
      subtitle: 'Vestigial Sideband · ~5.8 MHz RF',
      mod: 'vsb-am' as const,
      bwMhz: 4.2,
      preEmp: false,
      fmDev: 2.0,
    },
    {
      label: 'Wideband FM + Pre-Emphasis',
      subtitle: 'FM Video (5.0 MHz) · De-emphasis LPF',
      mod: 'fm' as const,
      bwMhz: 5.0,
      preEmp: true,
      fmDev: 4.5,
    },
  ];

  const runs: MediaTradeoffRunComparison[] = profiles.map((p) => {
    const cfg = createDefaultVideoTransmissionConfig();
    cfg.modulation = p.mod;
    cfg.fps = video.fps;
    cfg.videoBandwidthMhz = p.bwMhz;
    cfg.preEmphasisEnabled = p.preEmp;
    cfg.fmDeviationMhz = p.fmDev;
    cfg.channel.snrDb = snrDb;

    const res = runAnalogVideoTransmission(subsetFrames, null, cfg);
    const midIdx = Math.floor(res.recoveredFrames.length / 2);
    return {
      label: p.label,
      subtitle: p.subtitle,
      videoSampleFrame: res.recoveredFrames[midIdx],
      metrics: {
        'Video BW': `${res.metrics.videoBandwidthMhz.toFixed(1)} MHz`,
        'Occupied RF BW': `${res.metrics.occupiedRfBandwidthMhz.toFixed(1)} MHz`,
        'Sync Jitter': `${res.metrics.syncJitterPct.toFixed(1)}%`,
        'Mean PSNR': `${res.metrics.meanPsnrDb.toFixed(2)} dB`,
        'Mean SSIM': res.metrics.meanSsim.toFixed(3),
      },
    };
  });

  return {
    experimentId: 'exp-d-analog-video-tradeoff',
    title: `Experiment D: Analog Video Bandwidth, Modulation & Snow Trade-off at ${snrDb} dB SNR`,
    runs,
    analysis: {
      whatChanged: 'Video luminance bandwidth (1.8–5.0 MHz), carrier modulation (AM, VSB-AM, FM), and pre-emphasis varied.',
      whatRemainedConstant:
        `Your uploaded video frames (${video.analysisWidth}×${video.analysisHeight}) and ${snrDb} dB AWGN channel.`,
      whatImproved:
        'Wider luminance bandwidth preserves sharp horizontal scanline edges, while FM + pre-emphasis suppresses thermal snow above threshold.',
      whatDeteriorated:
        'Narrow 1.8 MHz AM blurs fine horizontal textures and wastes 68% of RF power in the carrier; Wideband FM demands ~19 MHz of spectrum.',
      whyItHappened:
        'Analog broadcast TV uses VSB-AM to fit 4.2 MHz luminance inside 6 MHz channels, whereas satellite/microwave video uses wideband FM for snow immunity.',
      engineerChoice:
        'Pick VSB-AM for terrestrial spectrum efficiency; choose Wideband FM + pre-emphasis when link margin is tight and RF spectrum is wide.',
    },
  };
}
