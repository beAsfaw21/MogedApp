export type MediaKind = 'audio' | 'video';

export type AudioProcessingMode =
  | 'am'
  | 'dsb-sc'
  | 'ssb-usb'
  | 'fm'
  | 'pm'
  | 'digital-bpsk'
  | 'digital-qpsk'
  | 'digital-16qam';

export type VideoDigitalModulation = 'bpsk' | 'qpsk' | '16qam';

export interface UploadedMediaMetadata {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  kind: MediaKind;
  durationSec: number;
  objectUrl: string;
  audioSampleRateHz?: number;
  audioChannels?: number;
  audioSampleCount?: number;
  videoWidth?: number;
  videoHeight?: number;
  hasAudioTrack?: boolean;
}

export interface DecodedAudioAsset {
  samples: Float32Array;
  sampleRateHz: number;
  channels: number;
  durationSec: number;
}

export interface VideoFrameSample {
  index: number;
  timestampSec: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export interface DecodedVideoAsset {
  frames: VideoFrameSample[];
  fps: number;
  analysisWidth: number;
  analysisHeight: number;
  originalWidth: number;
  originalHeight: number;
  durationSec: number;
  audio: DecodedAudioAsset | null;
}

export interface MediaChannelConfig {
  channelType: 'awgn' | 'bandlimited-awgn' | 'multipath-fading';
  awgnEnabled: boolean;
  snrDb: number;
  attenuationDb: number;
  bandwidthHz: number;
  bandwidthLimitEnabled: boolean;
  carrierFreqOffsetHz: number;
  phaseOffsetDeg: number;
  interferenceEnabled: boolean;
  interferenceLevelDb: number; // dBc relative to signal
  multipathEnabled: boolean;
  multipathDelayMs: number;
  multipathGain: number;
  packetLossPct: number; // Explicit channel erasure / burst packet drop % for digital chains
}

export interface AudioTransmissionConfig {
  mode: AudioProcessingMode;
  basebandSampleRateHz: 8000 | 12000 | 16000;
  carrierFrequencyHz: number; // Analog RF carrier in upsampled simulation domain
  amModulationIndex: number; // mu for AM
  fmBeta: number; // FM modulation index
  pmDeviationRad: number; // PM deviation kp * Am
  txPowerScale: number; // 0.5 to 2.0
  receiverAgcEnabled: boolean;
  bitsPerSample: 4 | 6 | 8; // Digital PCM bit depth
  channel: MediaChannelConfig;
}

export interface VideoTransmissionConfig {
  modulation: VideoDigitalModulation;
  fps: number;
  resolutionTier: 'compact' | 'standard' | 'detailed'; // 128x72, 192x112, 256x144 (multiples of 8)
  qualityFactor: number; // 15 to 95 (controls DCT quantization & bitrate)
  txPowerScale: number;
  digitalCarrierGHzLabel: number; // Display context for digital link
  audioBitsPerSample: 4 | 6 | 8;
  channel: MediaChannelConfig;
}

export interface AudioPipelineStageSnapshot {
  id: string;
  label: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  waveformPreview: number[];
  spectrumPreviewDb: Array<{ freqHz: number; db: number }>;
}

export interface AudioTransmissionMetrics {
  mode: AudioProcessingMode;
  isDigital: boolean;
  basebandSampleRateHz: number;
  rfSampleRateHz: number;
  effectiveBandwidthHz: number;
  bitRateBps: number | null;
  txPowerW: number;
  carrierPowerPct: number | null;
  sidebandPowerPct: number | null;
  preDetectionSnrDb: number;
  outputSinadDb: number;
  spectralCorrelation: number; // 0..1 Pearson correlation between original & recovered spectra
  clippingPct: number;
  bitErrors: number | null;
  totalBits: number | null;
  measuredBer: number | null;
  packetLossMeasuredPct: number | null;
  quantizationSnrDb: number | null;
  processingTimeMs: number;
}

export interface AudioTransmissionResult {
  config: AudioTransmissionConfig;
  originalResampled: Float32Array;
  recoveredSamples: Float32Array;
  sampleRateHz: number;
  originalEnvelope: Float32Array;
  recoveredEnvelope: Float32Array;
  originalSpectrum: Array<{ freqHz: number; db: number }>;
  recoveredSpectrum: Array<{ freqHz: number; db: number }>;
  stages: AudioPipelineStageSnapshot[];
  metrics: AudioTransmissionMetrics;
  assumptions: string[];
}

export interface VideoFrameMetric {
  frameIndex: number;
  timestampSec: number;
  psnrDb: number;
  ssim: number;
  packetsTotal: number;
  packetsLost: number;
  bitErrors: number;
}

export interface VideoPipelineStageSnapshot {
  id: string;
  label: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
}

export interface VideoTransmissionMetrics {
  modulation: VideoDigitalModulation;
  resolutionWidth: number;
  resolutionHeight: number;
  fps: number;
  frameCount: number;
  videoBitRateKbps: number;
  audioBitRateKbps: number;
  totalBitRateKbps: number;
  channelBandwidthHz: number;
  totalPackets: number;
  lostPackets: number;
  packetLossPct: number;
  totalBits: number;
  bitErrors: number;
  measuredBer: number;
  meanPsnrDb: number;
  minPsnrDb: number;
  meanSsim: number;
  corruptedFramesCount: number;
  audioSinadDb: number | null;
  processingTimeMs: number;
}

export interface VideoTransmissionResult {
  config: VideoTransmissionConfig;
  originalFrames: VideoFrameSample[];
  recoveredFrames: VideoFrameSample[];
  frameMetrics: VideoFrameMetric[];
  recoveredAudio: Float32Array | null;
  originalAudioResampled: Float32Array | null;
  audioSampleRateHz: number | null;
  stages: VideoPipelineStageSnapshot[];
  metrics: VideoTransmissionMetrics;
  assumptions: string[];
}

export type MediaTradeoffExperimentId =
  | 'exp-a-bw-vs-quality'
  | 'exp-b-noise-immunity'
  | 'exp-c-power-efficiency'
  | 'exp-d-digital-reliability'
  | 'exp-e-video-bitrate-vs-quality';

export interface MediaTradeoffRunComparison {
  label: string;
  subtitle: string;
  metrics: Record<string, string>;
  audioUrl?: string;
  audioSamples?: Float32Array;
  sampleRateHz?: number;
  videoSampleFrame?: VideoFrameSample;
}

export interface MediaTradeoffExperimentReport {
  experimentId: MediaTradeoffExperimentId;
  title: string;
  runs: MediaTradeoffRunComparison[];
  analysis: {
    whatChanged: string;
    whatRemainedConstant: string;
    whatImproved: string;
    whatDeteriorated: string;
    whyItHappened: string;
    engineerChoice: string;
  };
}
