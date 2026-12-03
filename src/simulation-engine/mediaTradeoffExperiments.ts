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
        whatChanged: 'The channel frequency limit stepped from 1.1 kHz to 2.4 kHz and 4.8 kHz.',
        whatRemainedConstant:
          'Your audio clip, Double-Sideband Suppressed-Carrier (DSB-SC) modulation, transmit power, and noise level stayed the same.',
        whatImproved:
          'Wider bandwidth kept high voice and music tones intact, raising both frequency match and output SINAD.',
        whatDeteriorated:
          'At 1.1 kHz, sharp speech sounds and bright treble details were cut off, making the sound muffled.',
        whyItHappened:
          'Limiting channel width acts like a sharp low-pass filter that chops off frequencies above the cutoff.',
        engineerChoice:
          'Use about 2.4–3.4 kHz for clear speech calls; use 4.8 kHz or higher when natural music quality matters.',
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
        whatChanged: `Modulation switched across AM, DSB-SC, SSB-USB, and Wideband FM at ${testSnr} dB SNR.`,
        whatRemainedConstant:
          'The same audio clip, signal loss, random noise pattern, and channel SNR were used in every run.',
        whatImproved:
          'Suppressed-carrier modes (DSB-SC and SSB-USB) and Wideband FM do not waste power on an empty carrier wave.',
        whatDeteriorated:
          'Wideband FM uses much more radio bandwidth (Carson’s rule) and breaks down with noisy clicks if SNR falls below about 10 dB.',
        whyItHappened:
          'AM spends over two-thirds of its power on the carrier, whereas FM trades extra bandwidth for strong noise reduction.',
        engineerChoice:
          testSnr >= 14
            ? 'Pick Wideband FM for crisp audio when plenty of bandwidth is free; pick SSB when spectrum is tight.'
            : 'Below ~12 dB SNR, DSB-SC and SSB stay steady without sudden FM threshold breakdown.',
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
        whatChanged: 'Switched between Standard AM (μ=0.75) with a carrier and DSB-SC without a carrier.',
        whatRemainedConstant:
          'The same uploaded audio, 2W occupied bandwidth, and channel SNR.',
        whatImproved:
          'DSB-SC puts 100% of transmit power into the message sidebands, giving much cleaner output SINAD at the same total power.',
        whatDeteriorated:
          'DSB-SC cannot use a simple envelope detector; the receiver needs a phase-locked local oscillator.',
        whyItHappened:
          'Standard AM keeps sending the carrier wave Ac cos(wc t) all the time, even during silent pauses.',
        engineerChoice:
          'Use AM when you want very cheap broadcast receivers; use DSB-SC to save battery power on point-to-point transmitters.',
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
      whatChanged: 'Digital constellation size stepped from BPSK (2 points) to QPSK (4 points) and 16-QAM (16 points).',
      whatRemainedConstant:
        `The same 8-bit PCM audio stream (${runs[0].metrics['Bit Rate']}) and ${testSnr} dB noise channel.`,
      whatImproved:
        'Larger constellations pack more bits per symbol, cutting symbol bandwidth in half (QPSK) or to one-quarter (16-QAM).',
      whatDeteriorated:
        'Packing 16 points closer together at the same transmit energy causes more bit errors and sharp audio clicks when SNR is low.',
      whyItHappened:
        'Noise pushes symbols across decision lines much more easily in crowded 16-QAM than in wide-spaced BPSK.',
      engineerChoice:
        'Use BPSK or QPSK on noisy links; switch to 16-QAM only when SNR is above ~15 dB and bandwidth is limited.',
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
      whatChanged: 'Video compression quality (Q), modulation (BPSK, QPSK, 16-QAM), and packet loss rate were varied.',
      whatRemainedConstant:
        `Your uploaded video frames (${video.analysisWidth}×${video.analysisHeight}) and ${snrDb} dB channel SNR.`,
      whatImproved:
        'Higher Q reduces blocky compression when packets arrive intact, while BPSK keeps bit errors very low.',
      whatDeteriorated:
        'At moderate SNR, 16-QAM plus packet drops corrupt 2D-DCT blocks and freeze slices, lowering PSNR and SSIM scores.',
      whyItHappened:
        'Final video quality depends on both compression detail and link reliability—high bitrates fail if the channel drops bits.',
      engineerChoice:
        'Adaptive streaming lowers bitrate and steps down to QPSK or BPSK whenever wireless signal quality weakens.',
    },
  };
}
