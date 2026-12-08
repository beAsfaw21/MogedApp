import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  RotateCcw,
  Sliders,
  Square,
} from 'lucide-react';
import { AnimatedMediaPipeline } from '../components/media/AnimatedMediaPipeline';
import { AudioComparisonPanel } from '../components/media/AudioComparisonPanel';
import { MediaComparisonSkeleton } from '../components/media/MediaLoadingSkeleton';
import { MediaUploadZone } from '../components/media/MediaUploadZone';
import { ProcessExplanationPanel } from '../components/media/ProcessExplanationPanel';
import { VideoComparisonPanel } from '../components/media/VideoComparisonPanel';
import {
  getAudioProcessGuides,
  getVideoProcessGuides,
} from '../content/mediaProcessGuides';
import type { NavigateFn } from '../content/resourceNavigation';
import type { SharedUploadedMediaState } from '../features/media-lab/MediaLabView';
import {
  decodeAudioFileInBrowser,
  decodeVideoFileInBrowser,
  validateMediaFileBasic,
} from '../services/media/browserMediaDecoder';
import {
  executeAudioTransmissionAsync,
  executeVideoTransmissionAsync,
} from '../services/media/mediaWorkerClient';
import {
  createDefaultAudioTransmissionConfig,
  isDigitalAudioMode,
} from '../simulation-engine/mediaAudioDsp';
import { createDefaultVideoTransmissionConfig } from '../simulation-engine/mediaVideoDsp';
import type {
  AudioProcessingMode,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  MediaKind,
  UploadedMediaMetadata,
  VideoDigitalModulation,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';

interface MobileMediaViewProps {
  sharedMedia: SharedUploadedMediaState;
  onUpdateSharedMedia: (next: SharedUploadedMediaState) => void;
  onNavigate: NavigateFn;
}

const AUDIO_MODES: Array<{ id: AudioProcessingMode; label: string; tag: string }> = [
  { id: 'am', label: 'AM', tag: 'Envelope' },
  { id: 'dsb-sc', label: 'DSB-SC', tag: 'Coherent' },
  { id: 'ssb-usb', label: 'SSB-USB', tag: 'Half BW' },
  { id: 'fm', label: 'FM', tag: 'Wideband' },
  { id: 'pm', label: 'PM', tag: 'Phase' },
  { id: 'digital-bpsk', label: 'BPSK', tag: '1 b/sym' },
  { id: 'digital-qpsk', label: 'QPSK', tag: '2 b/sym' },
  { id: 'digital-16qam', label: '16-QAM', tag: '4 b/sym' },
];

const VIDEO_MODS: Array<{ id: VideoDigitalModulation; label: string }> = [
  { id: 'bpsk', label: 'BPSK (Robust)' },
  { id: 'qpsk', label: 'QPSK (Balanced)' },
  { id: '16qam', label: '16-QAM (Dense)' },
];

export function MobileMediaView({
  sharedMedia,
  onUpdateSharedMedia,
  onNavigate,
}: MobileMediaViewProps) {
  const [maxSizeMb, setMaxSizeMb] = useState(25);
  const [isDecoding, setIsDecoding] = useState(false);
  const [decodeProgressPct, setDecodeProgressPct] = useState(0);
  const [decodeStatusText, setDecodeStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [audioConfig, setAudioConfig] = useState<AudioTransmissionConfig>(() =>
    createDefaultAudioTransmissionConfig()
  );
  const [videoConfig, setVideoConfig] = useState<VideoTransmissionConfig>(() =>
    createDefaultVideoTransmissionConfig()
  );

  const [isRunningSim, setIsRunningSim] = useState(false);
  const [simProgressPct, setSimProgressPct] = useState(0);
  const [simProgressLabel, setSimProgressLabel] = useState('');
  const [audioResult, setAudioResult] = useState<AudioTransmissionResult | null>(null);
  const [videoResult, setVideoResult] = useState<VideoTransmissionResult | null>(null);
  const [selectedStageIdx, setSelectedStageIdx] = useState(0);
  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  const [showProcessGuide, setShowProcessGuide] = useState(false);
  const [justReset, setJustReset] = useState(false);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const simAbortRef = useRef<AbortController | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      decodeAbortRef.current?.abort();
      simAbortRef.current?.abort();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const { mediaKind, file, metadata, audioAsset, videoAsset } = sharedMedia;
  const isDigitalAudio = isDigitalAudioMode(audioConfig.mode);

  const revokeOldUrl = (meta: UploadedMediaMetadata | null) => {
    if (meta?.objectUrl) URL.revokeObjectURL(meta.objectUrl);
  };

  const handleMediaKindChange = (nextKind: MediaKind) => {
    if (nextKind === mediaKind) return;
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);
    setSelectedStageIdx(0);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind: nextKind,
      file: null,
      metadata: null,
      audioAsset: null,
      videoAsset: null,
    });
  };

  const handleFileSelected = async (selectedFile: File) => {
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);

    const basic = validateMediaFileBasic(selectedFile, mediaKind, maxSizeMb);
    if (!basic.ok) {
      setErrorMessage(basic.error);
      return;
    }

    decodeAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    decodeAbortRef.current = abortCtrl;

    setIsDecoding(true);
    setDecodeProgressPct(8);
    setDecodeStatusText(
      mediaKind === 'audio' ? 'Decoding audio samples...' : 'Inspecting video clip...'
    );

    try {
      if (mediaKind === 'audio') {
        const decoded = await decodeAudioFileInBrowser(selectedFile, maxSizeMb);
        if (abortCtrl.signal.aborted) {
          URL.revokeObjectURL(decoded.metadata.objectUrl);
          return;
        }
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'audio',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: decoded.audio,
          videoAsset: null,
        });
      } else {
        const decoded = await decodeVideoFileInBrowser(
          selectedFile,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setDecodeProgressPct(pct);
            setDecodeStatusText(msg);
          },
          abortCtrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: null,
          videoAsset: decoded.video,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to decode selected file.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsDecoding(false);
      setDecodeProgressPct(0);
      setDecodeStatusText('');
    }
  };

  const handleRunAudioSimulation = async () => {
    if (!audioAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(5);
    setSimProgressLabel('Preparing audio baseband');

    try {
      const res = await executeAudioTransmissionAsync(
        audioAsset.samples,
        audioAsset.sampleRateHz,
        audioConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(pct);
            setSimProgressLabel(label);
          },
        }
      );
      setAudioResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const handleRunVideoSimulation = async () => {
    if (!videoAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(4);
    setSimProgressLabel('Preparing video frames');

    try {
      let activeVideo = videoAsset;
      const targetW =
        videoConfig.resolutionTier === 'compact'
          ? 128
          : videoConfig.resolutionTier === 'standard'
          ? 192
          : 256;
      if (
        file &&
        (Math.abs(videoAsset.fps - videoConfig.fps) > 0.75 ||
          videoAsset.analysisWidth !== targetW)
      ) {
        const reDecoded = await decodeVideoFileInBrowser(
          file,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setSimProgressPct(Math.round(pct * 0.3));
            setSimProgressLabel(msg);
          },
          ctrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file,
          metadata: reDecoded.metadata,
          audioAsset: null,
          videoAsset: reDecoded.video,
        });
        activeVideo = reDecoded.video;
      }

      const res = await executeVideoTransmissionAsync(
        activeVideo.frames,
        activeVideo.audio,
        videoConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(Math.max(10, pct));
            setSimProgressLabel(label);
          },
        }
      );
      setVideoResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const processGuides =
    mediaKind === 'audio'
      ? getAudioProcessGuides(
          audioConfig.mode,
          audioConfig.basebandSampleRateHz,
          audioConfig.bitsPerSample
        )
      : getVideoProcessGuides(
          videoConfig.modulation,
          videoConfig.fps,
          videoConfig.qualityFactor
        );

  return (
    <div className="space-y-4">
      <div className="px-0.5">
        <div className="ml-kicker">Real-Media Signal Pipeline</div>
        <h1 className="ml-h1 mt-0.5">
          Media Transmission Lab
        </h1>
      </div>

      {/* Step 1: Upload */}
      <MediaUploadZone
        mediaKind={mediaKind}
        onMediaKindChange={handleMediaKindChange}
        maxSizeMb={maxSizeMb}
        onMaxSizeMbChange={setMaxSizeMb}
        metadata={metadata}
        isDecoding={isDecoding}
        decodeProgressPct={decodeProgressPct}
        decodeStatusText={decodeStatusText}
        errorMessage={errorMessage}
        onDismissError={() => setErrorMessage(null)}
        onFileSelected={handleFileSelected}
        onCancelDecoding={() => {
          decodeAbortRef.current?.abort();
          setIsDecoding(false);
        }}
        onRemoveMedia={() => {
          simAbortRef.current?.abort();
          setAudioResult(null);
          setVideoResult(null);
          revokeOldUrl(metadata);
          onUpdateSharedMedia({
            mediaKind,
            file: null,
            metadata: null,
            audioAsset: null,
            videoAsset: null,
          });
        }}
      />

      {/* Step 2: Compact Scheme & Channel Config */}
      <section className="ml-card rounded-2xl border p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5">
          <div>
            <div className="ml-kicker !text-[10.5px]">Step 02 · Link &amp; Channel</div>
            <h2 className="ml-h2 mt-0.5">
              Transmitter &amp; Noise Config
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="sr-only" role="status" aria-live="polite">
              {justReset ? 'Media transmission settings reset to defaults.' : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                if (mediaKind === 'audio') {
                  setAudioConfig(createDefaultAudioTransmissionConfig());
                } else {
                  setVideoConfig(createDefaultVideoTransmissionConfig());
                }
                setJustReset(true);
                if (resetTimerRef.current !== null) {
                  window.clearTimeout(resetTimerRef.current);
                }
                resetTimerRef.current = window.setTimeout(() => setJustReset(false), 1100);
              }}
              className={`ml-btn-quiet !min-h-[40px] !px-2.5 !text-xs font-semibold shrink-0 ${
                justReset ? '!text-emerald-700 dark:!text-emerald-300' : ''
              }`}
            >
              {justReset ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Reset</span>
            </button>
          </div>
        </div>

        {mediaKind === 'audio' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {AUDIO_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={audioConfig.mode === m.id}
                  onClick={() =>
                    setAudioConfig((prev) => ({ ...prev, mode: m.id }))
                  }
                  data-active={audioConfig.mode === m.id}
                  className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
                >
                  {m.label} · {m.tag}
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="mobile-media-audio-snr" className="font-medium text-[var(--ml-text-body)]">
                  Channel AWGN SNR
                </label>
                <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {audioConfig.channel.awgnEnabled
                    ? `${audioConfig.channel.snrDb.toFixed(1)} dB`
                    : 'Off'}
                </span>
              </div>
              <input
                id="mobile-media-audio-snr"
                type="range"
                aria-label="Audio SNR dB"
                min={0}
                max={35}
                step={0.5}
                value={audioConfig.channel.snrDb}
                onChange={(e) =>
                  setAudioConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        ) : (
          <>
            <div className="ml-segmented !grid grid-cols-3 w-full">
              {VIDEO_MODS.map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  aria-pressed={videoConfig.modulation === vm.id}
                  onClick={() =>
                    setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))
                  }
                  data-active={videoConfig.modulation === vm.id}
                  className="ml-segmented-tab !min-h-[42px] w-full !px-2"
                >
                  {vm.label.split(' ')[0]}
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-[var(--ml-text-body)]">Channel AWGN SNR</span>
                <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {videoConfig.channel.snrDb.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                aria-label="Video SNR dB"
                min={0}
                max={26}
                step={0.5}
                value={videoConfig.channel.snrDb}
                onChange={(e) =>
                  setVideoConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        )}

        {/* Expandable Fine Parameters */}
        <button
          type="button"
          onClick={() => setShowAdvancedParams((v) => !v)}
          aria-expanded={showAdvancedParams}
          className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
        >
          <span className="inline-flex items-center gap-2">
            <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Fine Parameters &amp; Impairments</span>
          </span>
          {showAdvancedParams ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showAdvancedParams && (
          <div className="ml-reveal ml-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5 text-sm text-[var(--ml-text-secondary)]">
            {mediaKind === 'audio' ? (
              <>
                <div className="py-3">
                  <label htmlFor="mobile-media-sample-rate" className="block font-medium text-[var(--ml-text-body)]">
                    Sample Rate
                  </label>
                  <select
                    id="mobile-media-sample-rate"
                    value={audioConfig.basebandSampleRateHz}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        basebandSampleRateHz: Number(e.target.value) as 8000 | 12000 | 16000,
                      }))
                    }
                    className="ml-select mt-1.5 w-full !text-base font-medium !text-[var(--ml-accent-text)]"
                  >
                    <option value={8000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8,000 Hz</option>
                    <option value={12000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">12,000 Hz</option>
                    <option value={16000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">16,000 Hz</option>
                  </select>
                </div>

                {audioConfig.mode === 'am' && (
                  <div className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="mobile-media-am-index" className="font-medium text-[var(--ml-text-body)]">
                        AM Index (μ)
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          audioConfig.amModulationIndex > 1
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        }`}
                      >
                        {audioConfig.amModulationIndex.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="mobile-media-am-index"
                      type="range"
                      min={0.2}
                      max={1.4}
                      step={0.05}
                      value={audioConfig.amModulationIndex}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          amModulationIndex: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                )}

                {audioConfig.mode === 'fm' && (
                  <div className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="mobile-media-fm-beta" className="font-medium text-[var(--ml-text-body)]">
                        FM Index (β)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                        {audioConfig.fmBeta.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id="mobile-media-fm-beta"
                      type="range"
                      min={0.5}
                      max={5.0}
                      step={0.1}
                      value={audioConfig.fmBeta}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          fmBeta: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                )}

                {isDigitalAudio && (
                  <div className="py-3">
                    <label htmlFor="mobile-media-pcm-depth" className="block font-medium text-[var(--ml-text-body)]">
                      PCM Depth
                    </label>
                    <select
                      id="mobile-media-pcm-depth"
                      value={audioConfig.bitsPerSample}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          bitsPerSample: Number(e.target.value) as 4 | 6 | 8,
                        }))
                      }
                      className="ml-select mt-1.5 w-full !text-base font-medium !text-[var(--ml-accent-text)]"
                    >
                      <option value={4} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">4 bits/sample</option>
                      <option value={6} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">6 bits/sample</option>
                      <option value={8} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8 bits/sample</option>
                    </select>
                  </div>
                )}

                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mobile-media-phase-offset" className="font-medium text-[var(--ml-text-body)]">
                      Phase Offset
                    </label>
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                      {audioConfig.channel.phaseOffsetDeg}°
                    </span>
                  </div>
                  <input
                    id="mobile-media-phase-offset"
                    type="range"
                    min={-90}
                    max={90}
                    step={5}
                    value={audioConfig.channel.phaseOffsetDeg}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        channel: {
                          ...prev.channel,
                          phaseOffsetDeg: Number(e.target.value),
                        },
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mobile-media-dct-q" className="font-medium text-[var(--ml-text-body)]">
                      2D-DCT Quality (Q)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {videoConfig.qualityFactor}
                    </span>
                  </div>
                  <input
                    id="mobile-media-dct-q"
                    type="range"
                    min={15}
                    max={95}
                    step={5}
                    value={videoConfig.qualityFactor}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        qualityFactor: Number(e.target.value),
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
                <div className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mobile-media-pkt-drop" className="font-medium text-[var(--ml-text-body)]">
                      Packet Drop (%)
                    </label>
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                      {videoConfig.channel.packetLossPct}%
                    </span>
                  </div>
                  <input
                    id="mobile-media-pkt-drop"
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={videoConfig.channel.packetLossPct}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        channel: {
                          ...prev.channel,
                          packetLossPct: Number(e.target.value),
                        },
                      }))
                    }
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </>
            )}
          </div>
        )}

        {isRunningSim && (
          <div className="ml-reveal space-y-1.5 text-sm">
            <div className="flex justify-between font-medium text-[var(--ml-accent-text)]">
              <span>{simProgressLabel || 'Processing...'}</span>
              <span className="font-mono tabular-nums">{simProgressPct}%</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--ml-border)]"
              role="progressbar"
              aria-label={simProgressLabel || 'Simulation progress'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={simProgressPct}
            >
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-all"
                style={{ width: `${Math.min(100, Math.max(5, simProgressPct))}%` }}
              />
            </div>
          </div>
        )}

        {!(audioAsset || videoAsset) && (
          <div className="ml-callout-accent flex items-center gap-2 text-sm text-[var(--ml-text-body)]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Upload {mediaKind} above to run DSP transmission.</span>
          </div>
        )}

        {isRunningSim ? (
          <button
            type="button"
            onClick={() => simAbortRef.current?.abort()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-50 text-rose-800 dark:bg-rose-950/40 px-4 text-base font-semibold dark:text-rose-200 cursor-pointer"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            <span>Cancel Simulation</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
            onClick={
              mediaKind === 'audio'
                ? handleRunAudioSimulation
                : handleRunVideoSimulation
            }
            className="ml-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {mediaKind === 'audio'
                ? 'Transmit & Demodulate Audio'
                : 'Encode & Transmit Video'}
            </span>
          </button>
        )}
      </section>

      {/* Pipeline Visualization */}
      <AnimatedMediaPipeline
        kind={mediaKind}
        audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
        videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
        isRunning={isRunningSim}
        activeProgressPct={simProgressPct}
        activeProgressLabel={simProgressLabel}
        selectedStageIdx={selectedStageIdx}
        onSelectStageIdx={setSelectedStageIdx}
      />

      {isRunningSim && !(mediaKind === 'audio' ? audioResult : videoResult) ? (
        <MediaComparisonSkeleton kind={mediaKind} />
      ) : (
        (mediaKind === 'audio' ? audioResult : videoResult) && (
          <div aria-busy={isRunningSim} className="space-y-3">
            {isRunningSim && (
              <div
                role="status"
                aria-live="polite"
                className="ml-reveal inline-flex items-center gap-2 rounded-lg border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)] px-3 py-1.5 text-xs font-mono font-medium text-[var(--ml-accent-text)]"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Updating {mediaKind} comparison results...</span>
              </div>
            )}
            <div
              className={
                isRunningSim
                  ? 'opacity-60 pointer-events-none transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              {mediaKind === 'audio' && audioResult && (
                <AudioComparisonPanel result={audioResult} />
              )}
              {mediaKind === 'video' && videoResult && (
                <VideoComparisonPanel result={videoResult} />
              )}
            </div>
          </div>
        )
      )}

      {/* Collapsible Process Explanation & Trade-off Lab Link */}
      <div className="ml-card rounded-2xl border p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowProcessGuide((v) => !v)}
          aria-expanded={showProcessGuide}
          className="ml-btn-quiet flex !min-h-[44px] w-full justify-between !px-1 !text-[var(--ml-accent-text)] !font-semibold"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Stage-by-Stage Signal Explanation</span>
          </span>
          {showProcessGuide ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showProcessGuide && (
          <div className="ml-reveal">
            <ProcessExplanationPanel
              kind={mediaKind}
              guides={processGuides}
              selectedStageIdx={selectedStageIdx}
              onSelectStageIdx={setSelectedStageIdx}
              audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
              videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="ml-btn-secondary w-full justify-between"
        >
          <span>Compare Schemes in Trade-off Lab</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
