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
  runDigitalAudioTransmission,
} from './mediaAudioDsp';
import {
  createDefaultVideoTransmissionConfig,
  runDigitalVideoTransmission,
} from './mediaVideoDsp';

/**
 * Executes Experiments A-D directly on the student's uploaded audio under strictly matched conditions.
 * Limits comparison snippet to at most 8 seconds for fast interactive multi-run sweeps.
 */
export function runAudioTradeoffExperiment(
  experimentId: Exclude<MediaTradeoffExperimentId, 'exp-e-video-bitrate-vs-quality'>,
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
          'Output SINAD': `${res.metrics.outputSinadDb.toFixed(1)} dB`,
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
          'Wider bandwidth preserved upper speech/music harmonics, boosting spectral correlation and output SINAD.',
        whatDeteriorated:
          'At 1.1 kHz, high-frequency consonants and musical brilliance were stripped away, sounding muffled.',
        whyItHappened:
          'Bandlimiting acts as a frequency-domain brick-wall low-pass filter on the recovered audio spectrum.',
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
          'Output SINAD': `${res.metrics.outputSinadDb.toFixed(1)} dB`,
          'Spectral Corr': `${(res.metrics.spectralCorrelation * 100).toFixed(1)}%`,
        },
      };
    });

    return {
      experimentId,
      title: `Experiment B: Noise Immunity Comparison at ${testSnr} dB SNR`,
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

  if (experimentId === 'exp-c-power-efficiency') {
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
          'Carrier Power %': `${(res.metrics.carrierPowerPct ?? 0).toFixed(1)}%`,
          'Sideband Power %': `${(res.metrics.sidebandPowerPct ?? 100).toFixed(1)}%`,
          'Output SINAD': `${res.metrics.outputSinadDb.toFixed(1)} dB`,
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
          'DSB-SC devotes 100% of RF power to information sidebands, raising output SINAD significantly at equal SNR.',
        whatDeteriorated:
          'DSB-SC loses envelope-detector simplicity and requires a phase-synchronized local oscillator at the receiver.',
        whyItHappened:
          'Conventional AM transmits Ac cos(wc t) regardless of whether the audio carries speech or silence.',
        engineerChoice:
          'Choose AM for ultra-cheap broadcast receivers; choose DSB-SC for battery/power-limited point-to-point transmitters.',
      },
    };
  }

  // Experiment D: Digital transmission reliability (BPSK vs QPSK vs 16-QAM on uploaded audio PCM)
  const testSnr = options?.snrDb ?? 9;
  const digModes: Array<{ mode: 'digital-bpsk' | 'digital-qpsk' | 'digital-16qam'; label: string }> = [
    { mode: 'digital-bpsk', label: 'PCM + BPSK (1 bit/sym)' },
    { mode: 'digital-qpsk', label: 'PCM + QPSK (2 bits/sym)' },
    { mode: 'digital-16qam', label: 'PCM + 16-QAM (4 bits/sym)' },
  ];

  const runs: MediaTradeoffRunComparison[] = digModes.map((m) => {
    const cfg = createDefaultAudioTransmissionConfig();
    cfg.mode = m.mode;
    cfg.bitsPerSample = 8;
    cfg.channel.snrDb = testSnr;
    const res = runDigitalAudioTransmission(snippet, audio.sampleRateHz, cfg);
    return {
      label: m.label,
      subtitle: `Occupied BW ${(res.metrics.effectiveBandwidthHz / 1000).toFixed(1)} kHz`,
      audioSamples: res.recoveredSamples,
      sampleRateHz: res.sampleRateHz,
      metrics: {
        'Bit Rate': `${((res.metrics.bitRateBps ?? 0) / 1000).toFixed(1)} kbps`,
        'Symbol BW': `${(res.metrics.effectiveBandwidthHz / 1000).toFixed(1)} kHz`,
        'Measured BER': (res.metrics.measuredBer ?? 0).toExponential(2),
        'Output SINAD': `${res.metrics.outputSinadDb.toFixed(1)} dB`,
      },
    };
  });

  return {
    experimentId,
    title: `Experiment D: Digital Audio Reliability at ${testSnr} dB Channel SNR`,
    runs,
    analysis: {
      whatChanged: 'Constellation order scaled from BPSK (2 pts) to QPSK (4 pts) and 16-QAM (16 pts).',
      whatRemainedConstant:
        `Identical 8-bit PCM audio payload (${(runs[0].metrics['Bit Rate'])}) and ${testSnr} dB AWGN channel.`,
      whatImproved:
        'Higher-order constellations pack more bits per symbol, cutting required RF symbol bandwidth by 2× (QPSK) and 4× (16-QAM).',
      whatDeteriorated:
        'Closer constellation spacing under equal Es=1 causes sharply higher BER and audible PCM bit-flip clicks at low SNR.',
      whyItHappened:
        '16-QAM decision boundaries lie much closer together than BPSK antipodal ±1 symbols under identical noise power.',
      engineerChoice:
        'Use BPSK/QPSK for noisy low-SNR links; step up to 16-QAM only when SNR exceeds ~15 dB and bandwidth is scarce.',
    },
  };
}

/**
 * Executes Experiment E directly on the student's uploaded video frames + optional audio track.
 */
export function runVideoTradeoffExperiment(
  video: DecodedVideoAsset,
  snrDb = 11
): MediaTradeoffExperimentReport {
  // Sample up to 12 frames evenly across the clip for responsive multi-profile comparison
  const step = Math.max(1, Math.floor(video.frames.length / 12));
  const subsetFrames = video.frames.filter((_, i) => i % step === 0).slice(0, 12);

  const profiles = [
    {
      label: 'Low Rate · High Robustness',
      subtitle: 'BPSK · Q=28 · 0% Packet Drop',
      mod: 'bpsk' as const,
      q: 28,
      loss: 0,
    },
    {
      label: 'Balanced Link',
      subtitle: 'QPSK · Q=65 · 2% Packet Drop',
      mod: 'qpsk' as const,
      q: 65,
      loss: 2,
    },
    {
      label: 'High Bitrate · Fragile',
      subtitle: '16-QAM · Q=88 · 6% Packet Drop',
      mod: '16qam' as const,
      q: 88,
      loss: 6,
    },
  ];

  const runs: MediaTradeoffRunComparison[] = profiles.map((p) => {
    const cfg = createDefaultVideoTransmissionConfig();
    cfg.modulation = p.mod;
    cfg.fps = video.fps;
    cfg.qualityFactor = p.q;
    cfg.channel.snrDb = snrDb;
    cfg.channel.packetLossPct = p.loss;

    const res = runDigitalVideoTransmission(subsetFrames, null, cfg);
    const midIdx = Math.floor(res.recoveredFrames.length / 2);
    return {
      label: p.label,
      subtitle: p.subtitle,
      videoSampleFrame: res.recoveredFrames[midIdx],
      metrics: {
        'Video Bitrate': `${res.metrics.videoBitRateKbps.toFixed(1)} kbps`,
        'Measured BER': res.metrics.measuredBer.toExponential(2),
        'Packet Loss': `${res.metrics.packetLossPct.toFixed(1)}%`,
        'Mean PSNR': `${res.metrics.meanPsnrDb.toFixed(2)} dB`,
        'Mean SSIM': res.metrics.meanSsim.toFixed(3),
      },
    };
  });

  return {
    experimentId: 'exp-e-video-bitrate-vs-quality',
    title: `Experiment E: Video Bitrate, Reliability & Quality at ${snrDb} dB SNR`,
    runs,
    analysis: {
      whatChanged: 'DCT compression quality (Q), digital modulation (BPSK/QPSK/16-QAM), and packet loss rate varied.',
      whatRemainedConstant:
        `Your uploaded video frames (${video.analysisWidth}×${video.analysisHeight}) and ${snrDb} dB AWGN channel.`,
      whatImproved:
        'Raising Q reduces DCT blockiness in error-free packets, while BPSK keeps bit errors minimal.',
      whatDeteriorated:
        'At moderate SNR, 16-QAM + packet drops inject severe DCT macroblock corruption and stale concealed slices, dropping PSNR/SSIM.',
      whyItHappened:
        'Video quality depends jointly on source compression distortion AND channel BER/packet loss—high source bitrate fails if the channel cannot carry it reliably.',
      engineerChoice:
        'Adaptive streaming (ABR) intentionally lowers bitrate and selects QPSK/BPSK when channel SNR or packet loss degrades.',
    },
  };
}
