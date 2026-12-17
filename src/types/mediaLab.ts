export type MediaKind = 'audio' | 'video';

export type AudioLabMode = 'modulation' | 'dsp';

export type AudioProcessingMode =
  | 'am'
  | 'dsb-sc'
  | 'ssb-usb'
  | 'ssb-lsb'
  | 'vsb-am'
  | 'fm'
  | 'pm';

export type AudioDspOperation =
  | 'gain'
  | 'lowpass'
  | 'highpass'
  | 'bandpass'
  | 'bandstop'
  | 'awgn'
  | 'distortion';

export type AudioSpectrumView = 'one-sided' | 'two-sided';
export type AudioWindowType = 'hann' | 'rectangular';
export type AmDetectorType = 'envelope' | 'coherent';

export type VideoLabMode = 'analog-rf' | 'frame-dsp';

export type VideoAnalogModulation = 'vsb-am' | 'am' | 'fm';

export type VideoFrameOperation =
  | 'brightness'
  | 'contrast'
  | 'grayscale'
  | 'blur'
  | 'sharpen'
  | 'noise-denoise'
  | 'temporal';

export interface UploadedMediaMetadata {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  kind: MediaKind;
  durationSec: number;
  objectUrl: string;
  isSynthesized?: boolean;
  encodingLabel?: string;
  audioSampleRateHz?: number;
  audioChannels?: number;
  audioSampleCount?: number;
  audioPeakAmplitude?: number;
  audioRmsAmplitude?: number;
  audioBitDepth?: number;
  videoWidth?: number;
  videoHeight?: number;
  videoAspectRatioLabel?: string;
  videoExtractedFps?: number;
  videoExtractedFrames?: number;
  videoIsFrameCapped?: boolean;
  hasAudioTrack?: boolean;
}

export interface DecodedAudioAsset {
  samples: Float32Array;
  sampleRateHz: number;
  channels: number;
  durationSec: number;
  peakAmplitude?: number;
  rmsAmplitude?: number;
  encodingLabel?: string;
  bitDepth?: number;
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
}

export interface AudioTransmissionConfig {
  mode: AudioProcessingMode;
  basebandSampleRateHz: 8000 | 12000 | 16000;
  preserveNativeRate?: boolean;
  carrierFrequencyHz: number; // Analog RF carrier in upsampled simulation domain
  amModulationIndex: number; // mu for AM
  amDetectorType?: AmDetectorType; // Envelope or Coherent detector for AM
  fmBeta: number; // FM modulation index
  fmDeviationHz?: number; // Explicit frequency deviation deltaF (Hz) when configured
  pmDeviationRad: number; // PM deviation kp * Am
  txPowerScale: number; // Ac carrier amplitude (0.5 to 2.0)
  receiverAgcEnabled: boolean;
  spectrumView?: AudioSpectrumView;
  windowType?: AudioWindowType;
  channel: MediaChannelConfig;
}

export interface AudioDspConfig {
  operation: AudioDspOperation;
  gainFactor: number; // y[n] = G * x[n]
  cutoffHz: number; // LPF / HPF -3 dB cutoff
  lowCutoffHz: number; // BPF / BSF low -3 dB cutoff
  highCutoffHz: number; // BPF / BSF high -3 dB cutoff
  targetSnrDb: number; // AWGN target SNR
  distortionType: 'hard-clip' | 'soft-tanh';
  distortionDrive: number; // Pre-drive gain
  distortionThreshold: number; // Clip/saturation threshold
  spectrumView: AudioSpectrumView;
  windowType: AudioWindowType;
}

export interface AudioSignalStats {
  sampleCount: number;
  sampleRateHz: number;
  durationSec: number;
  peakAmplitude: number;
  rmsAmplitude: number;
  rmsPower: number;
  dcOffset: number;
  clippingPct: number;
  clippedSampleCount: number;
  dominantFreqHz: number;
  thdPct: number | null;
}

export interface ScientificInterpretation {
  theory: string;
  expectedResult: string;
  actualResult: string;
  explanation: string;
  agreesWithTheory: boolean;
}

export interface AudioDspResult {
  config: AudioDspConfig;
  originalSamples: Float32Array;
  processedSamples: Float32Array;
  sampleRateHz: number;
  originalEnvelope: Float32Array;
  processedEnvelope: Float32Array;
  originalSpectrum: Array<{ freqHz: number; db: number }>;
  processedSpectrum: Array<{ freqHz: number; db: number }>;
  filterResponseDb?: Array<{ freqHz: number; db: number }>;
  spectrumView: AudioSpectrumView;
  windowType: AudioWindowType;
  fftSize: number;
  frequencyResolutionHz: number;
  originalStats: AudioSignalStats;
  processedStats: AudioSignalStats;
  targetSnrDb?: number;
  measuredSnrDb?: number;
  reconstructionRmse: number;
  processingTimeMs: number;
  warnings: string[];
  interpretation: ScientificInterpretation;
}

export interface AudioPipelineStageSnapshot {
  id: string;
  label: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  waveformPreview: number[];
  spectrumPreviewDb: Array<{ freqHz: number; db: number }>;
}

export interface BesselSidebandComponent {
  order: number;
  freqHz: number;
  theoreticalRelAmp: number;
  measuredRelAmp: number;
}

export interface AudioTransmissionMetrics {
  mode: AudioProcessingMode;
  basebandSampleRateHz: number;
  rfSampleRateHz: number;
  carrierFrequencyHz: number;
  effectiveBandwidthHz: number;
  txPowerW: number;
  carrierPowerPct: number;
  sidebandPowerPct: number;
  preDetectionSnrDb: number;
  outputSnrDb: number;
  reconstructionRmse: number;
  relativeErrorPct: number;
  spectralCorrelation: number; // 0..1 Pearson correlation between original & recovered spectra
  clippingPct: number;
  originalPeakAmplitude: number;
  originalRmsAmplitude: number;
  recoveredPeakAmplitude: number;
  recoveredRmsAmplitude: number;
  dominantFreqOriginalHz: number;
  dominantFreqRecoveredHz: number;
  frequencyResolutionHz: number;
  fftSize: number;
  thdRecoveredPct: number | null;
  measuredAmModIndex?: number;
  unwantedSidebandSuppressionDb?: number;
  fmBetaActual?: number;
  fmDeviationHzActual?: number;
  filterDelaySamples: number;
  processingTimeMs: number;
}

export interface AudioTransmissionResult {
  config: AudioTransmissionConfig;
  originalResampled: Float32Array;
  recoveredSamples: Float32Array;
  sampleRateHz: number;
  originalEnvelope: Float32Array;
  recoveredEnvelope: Float32Array;
  txAmEnvelopePreview?: number[];
  originalSpectrum: Array<{ freqHz: number; db: number }>;
  recoveredSpectrum: Array<{ freqHz: number; db: number }>;
  rfSpectrum?: Array<{ freqHz: number; db: number }>;
  besselSidebands?: BesselSidebandComponent[];
  spectrumView: AudioSpectrumView;
  windowType: AudioWindowType;
  stages: AudioPipelineStageSnapshot[];
  metrics: AudioTransmissionMetrics;
  warnings: string[];
  assumptions: string[];
  interpretation: ScientificInterpretation;
}

export interface VideoFrameDspConfig {
  operation: VideoFrameOperation;
  fps: number;
  resolutionTier: 'compact' | 'standard' | 'detailed';
  brightnessOffset: number; // -80 to +80
  contrastFactor: number; // 0.3 to 2.2 around Y0=128
  blurSigma: number; // 0.6 to 2.4
  sharpenAmount: number; // 0.2 to 2.0
  noiseStdDev: number; // 0 to 40 luminance units
  denoiseEnabled: boolean;
  temporalAlpha: number; // 0.15 to 0.85 temporal smoothing persistence
}

export interface VideoTransmissionConfig {
  modulation: VideoAnalogModulation;
  fps: number;
  resolutionTier: 'compact' | 'standard' | 'detailed'; // 128x72, 192x112, 256x144
  videoBandwidthMhz: number; // 1.5 to 6.0 MHz continuous luminance scanline bandwidth
  fmDeviationMhz: number; // Peak frequency deviation for analog FM video (1.5 to 6.0 MHz)
  preEmphasisEnabled: boolean; // Analog high-frequency pre-emphasis / de-emphasis
  syncLockStrength: number; // 0.3 to 1.0 horizontal sync pulse lock robustness
  audioModulation: 'am' | 'fm'; // Analog sound subcarrier mode
  txPowerScale: number;
  rfCarrierMhzLabel: number; // Analog TV channel carrier context (e.g. 67.25 MHz VHF)
  channel: MediaChannelConfig;
}

export interface VideoFrameMetric {
  frameIndex: number;
  timestampSec: number;
  mse: number;
  psnrDb: number;
  ssim: number;
  origMeanBrightness: number;
  procMeanBrightness: number;
  origContrastStd: number;
  procContrastStd: number;
  scanLinesTotal: number;
  syncJitterLines: number;
  ghostingErrorRms: number;
}

export interface VideoPipelineStageSnapshot {
  id: string;
  label: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
}

export interface VideoLuminanceHistogram {
  binEdges: number[];
  originalCounts: number[];
  processedCounts: number[];
}

export interface VideoTransmissionMetrics {
  modulation: VideoAnalogModulation | VideoFrameOperation;
  labMode: VideoLabMode;
  resolutionWidth: number;
  resolutionHeight: number;
  fps: number;
  frameCount: number;
  videoBandwidthMhz: number;
  occupiedRfBandwidthMhz: number;
  chromaSubcarrierMhz: number;
  carrierPowerPct: number;
  syncJitterPct: number;
  meanMse: number;
  meanPsnrDb: number;
  minPsnrDb: number;
  meanSsim: number;
  origMeanBrightness: number;
  procMeanBrightness: number;
  origMeanContrastStd: number;
  procMeanContrastStd: number;
  noisyFramesCount: number;
  audioOutputSnrDb: number | null;
  processingTimeMs: number;
}

export interface VideoTransmissionResult {
  config: VideoTransmissionConfig;
  frameDspConfig?: VideoFrameDspConfig;
  originalFrames: VideoFrameSample[];
  recoveredFrames: VideoFrameSample[];
  frameMetrics: VideoFrameMetric[];
  histogram: VideoLuminanceHistogram;
  recoveredAudio: Float32Array | null;
  originalAudioResampled: Float32Array | null;
  audioSampleRateHz: number | null;
  stages: VideoPipelineStageSnapshot[];
  metrics: VideoTransmissionMetrics;
  warnings: string[];
  assumptions: string[];
  interpretation: ScientificInterpretation;
}

export type MediaTradeoffExperimentId =
  | 'exp-a-bw-vs-quality'
  | 'exp-b-noise-immunity'
  | 'exp-c-power-efficiency'
  | 'exp-d-analog-video-tradeoff';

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

export type MediaPipelineStageStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'stale'
  | 'error';

export type MediaStageIndex = 0 | 1 | 2 | 3;

export interface AudioStageArtifact {
  stageIndex: MediaStageIndex;
  id: string;
  shortTitle: string;
  label: string;
  summary: string;
  isPlayableAudio: boolean;
  audioNote: string;
  sampleRateHz: number;
  audioSamples?: Float32Array;
  waveformPreview: number[];
  envelope: Float32Array;
  spectrumDb: Array<{ freqHz: number; db: number }>;
  metrics: Array<{ label: string; value: string }>;
  durationMs: number;
}

export interface AudioStageExecutionContext {
  configSnapshot: AudioTransmissionConfig;
  fsBase: number;
  fsRf: number;
  safeFc: number;
  ac: number;
  messagePeak: number;
  baseCutoff: number;
  fmPeakFreqDevHz: number;
  originalResampled: Float32Array;
  sourceMessage?: Float32Array;
  txRf?: Float32Array;
  txNoiseFree?: Float32Array;
  txEnvelope?: Float32Array;
  rxRf?: Float32Array;
  rxCleanFiltered?: Float32Array;
  rxNoiseFiltered?: Float32Array;
  rxSignalPowerW?: number;
  txPowerW?: number;
  preDetectionSnrDb?: number;
  recoveredSamples?: Float32Array;
  result?: AudioTransmissionResult;
}

export interface AudioStageExecutionOutput {
  stageIndex: MediaStageIndex;
  artifact: AudioStageArtifact;
  context: AudioStageExecutionContext;
  finalResult?: AudioTransmissionResult;
}

export interface VideoStageArtifact {
  stageIndex: MediaStageIndex;
  id: string;
  shortTitle: string;
  label: string;
  summary: string;
  frames: VideoFrameSample[];
  frameMetrics: VideoFrameMetric[];
  audioSamples: Float32Array | null;
  audioSampleRateHz: number | null;
  audioNote: string;
  metrics: Array<{ label: string; value: string }>;
  durationMs: number;
}

export interface VideoStageExecutionContext {
  configSnapshot: VideoTransmissionConfig;
  width: number;
  height: number;
  effSnrDb: number;
  occupiedRfBandwidthMhz: number;
  carrierPowerPct: number;
  sourceFrames: VideoFrameSample[];
  scannedFrames?: VideoFrameSample[];
  scannedFrameMetrics?: VideoFrameMetric[];
  channelFrames?: VideoFrameSample[];
  channelFrameMetrics?: VideoFrameMetric[];
  syncJitterLinesTotal?: number;
  totalScanLines?: number;
  audioResampled?: Float32Array | null;
  audioSampleRateHz?: number | null;
  audioRecovered?: Float32Array | null;
  audioOutputSnrDb?: number | null;
  result?: VideoTransmissionResult;
}

export interface VideoStageExecutionOutput {
  stageIndex: MediaStageIndex;
  artifact: VideoStageArtifact;
  context: VideoStageExecutionContext;
  finalResult?: VideoTransmissionResult;
}
