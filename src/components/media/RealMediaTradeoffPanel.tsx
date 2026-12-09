import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical, Loader2, PlayCircle, Scale } from 'lucide-react';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import {
  runAudioTradeoffExperiment,
  runVideoTradeoffExperiment,
} from '../../simulation-engine/mediaTradeoffExperiments';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type {
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaTradeoffExperimentId,
  MediaTradeoffExperimentReport,
  VideoFrameSample,
} from '../../types/mediaLab';

interface RealMediaTradeoffPanelProps {
  audioAsset: DecodedAudioAsset | null;
  videoAsset: DecodedVideoAsset | null;
  activeMediaKind: 'audio' | 'video';
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

const AUDIO_EXPERIMENTS: Array<{
  id: Exclude<MediaTradeoffExperimentId, 'exp-e-video-bitrate-vs-quality'>;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'exp-a-bw-vs-quality',
    shortLabel: 'Exp A · Bandwidth vs Quality',
    description: 'Compares 1.1 kHz, 2.4 kHz, and 4.8 kHz passband limits on your uploaded audio.',
  },
  {
    id: 'exp-b-noise-immunity',
    shortLabel: 'Exp B · Noise Immunity',
    description: 'Compares AM, DSB-SC, SSB-USB, and Wideband FM at matched channel SNR.',
  },
  {
    id: 'exp-c-power-efficiency',
    shortLabel: 'Exp C · Power Efficiency',
    description: 'Quantifies carrier waste in Conventional AM vs. 100% sideband power in DSB-SC.',
  },
  {
    id: 'exp-d-digital-reliability',
    shortLabel: 'Exp D · BPSK vs QPSK vs 16-QAM',
    description: 'Measures real BER and PCM bit-flip distortion across digital constellations.',
  },
];

function SampleFrameCanvas({ frame, label }: { frame: VideoFrameSample; label?: string }) {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasEl) return;
    canvasEl.width = frame.width;
    canvasEl.height = frame.height;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(frame.width, frame.height);
    img.data.set(frame.rgba);
    ctx.putImageData(img, 0, 0);
  }, [canvasEl, frame]);

  return (
    <canvas
      ref={setCanvasEl}
      role="img"
      aria-label={label ? `Sample video frame for ${label}` : 'Sample video frame preview'}
      className="w-full rounded-xl border border-[var(--ml-border)] bg-black aspect-video object-contain"
    />
  );
}

export function RealMediaTradeoffPanel({
  audioAsset,
  videoAsset,
  activeMediaKind,
  playbackSpeed,
  onPlaybackSpeedChange,
}: RealMediaTradeoffPanelProps) {
  const [selectedAudioExp, setSelectedAudioExp] = useState<
    Exclude<MediaTradeoffExperimentId, 'exp-e-video-bitrate-vs-quality'>
  >('exp-a-bw-vs-quality');
  const [experimentSnrDb, setExperimentSnrDb] = useState<number>(11);
  const [report, setReport] = useState<MediaTradeoffExperimentReport | null>(null);
  const [isRunningExp, setIsRunningExp] = useState<boolean>(false);
  const [mobileAnalysisOpen, setMobileAnalysisOpen] = useState(false);
  const [internalSpeed, setInternalSpeed] = useState<PlaybackSpeed>(1);
  const activeSpeed = playbackSpeed ?? internalSpeed;
  const handleSpeedChange = onPlaybackSpeedChange ?? setInternalSpeed;
  const audioElsRef = useRef<Array<HTMLAudioElement | null>>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const canRunAudio = Boolean(audioAsset);
  const canRunVideo = Boolean(videoAsset);
  const showingVideoExp = activeMediaKind === 'video' ? canRunVideo : !canRunAudio && canRunVideo;

  // Build WAV URLs cleanly for audio comparison runs and revoke when report changes
  const runAudioUrls = useMemo(() => {
    if (!report) return [];
    return report.runs.map((r) =>
      r.audioSamples && r.sampleRateHz ? createWavObjectUrl(r.audioSamples, r.sampleRateHz) : null
    );
  }, [report]);

  useEffect(() => {
    audioElsRef.current.forEach((el) => {
      if (el) el.playbackRate = activeSpeed;
    });
  }, [activeSpeed, runAudioUrls]);

  useEffect(() => {
    return () => {
      runAudioUrls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [runAudioUrls]);

  // Reset report when underlying uploaded asset changes
  useEffect(() => {
    setReport(null);
  }, [audioAsset, videoAsset, showingVideoExp]);

  const handleRunExperiment = async () => {
    if (isRunningExp) return;
    setIsRunningExp(true);
    // Yield a single animation frame so the spinner/skeleton renders before synchronous batch DSP
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
    if (!mountedRef.current) return;
    try {
      if (showingVideoExp && videoAsset) {
        setReport(runVideoTradeoffExperiment(videoAsset, experimentSnrDb));
      } else if (audioAsset) {
        setReport(
          runAudioTradeoffExperiment(selectedAudioExp, audioAsset, {
            snrDb: experimentSnrDb,
          })
        );
      }
    } finally {
      if (mountedRef.current) {
        setIsRunningExp(false);
      }
    }
  };

  if (!audioAsset && !videoAsset) {
    return (
      <div className="ml-card rounded-2xl border p-5 sm:p-8 text-center space-y-2.5 sm:space-y-3">
        <Scale className="mx-auto h-7 w-7 sm:h-8 sm:w-8 text-[var(--ml-accent-text)]" aria-hidden="true" />
        <h3 className="ml-h3">
          Upload Real Audio or Video to Run Experiments A–E
        </h3>
        <p className="mx-auto max-w-2xl ml-body-sm">
          Real-media trade-off experiments process your uploaded clip under matched channel conditions so you can hear and see bandwidth limits, carrier power waste, FM noise immunity, digital constellation BER, and video PSNR/SSIM trade-offs directly.
        </p>
      </div>
    );
  }

  return (
    <section
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
      aria-label="Real-media engineering trade-off experiments"
    >
      <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Controlled Experiments on Your Uploaded Media</span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            {showingVideoExp
              ? 'Experiment E: Video Bitrate, Reliability & Quality Trade-off'
              : 'Experiments A–D: Real-Audio Engineering Trade-off Lab'}
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <label className="ml-panel flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 w-full sm:w-auto min-h-[44px] rounded-xl border px-3.5 sm:px-4 py-2 text-sm sm:text-[15px] text-[var(--ml-text-secondary)]">
            <span>Test Channel SNR:</span>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={2}
                max={26}
                step={1}
                value={experimentSnrDb}
                onChange={(e) => setExperimentSnrDb(Number(e.target.value))}
                aria-label="Experiment channel SNR in dB"
                className="moged-slider w-24 sm:w-28"
              />
              <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                {experimentSnrDb} dB
              </span>
            </div>
          </label>

          <button
            type="button"
            disabled={isRunningExp}
            onClick={handleRunExperiment}
            className="ml-btn-primary min-h-[44px] rounded-xl px-5 py-2.5 text-sm sm:text-[15px] whitespace-nowrap shrink-0"
          >
            {isRunningExp ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isRunningExp
                ? 'Running Experiment...'
                : showingVideoExp
                  ? 'Run Experiment E'
                  : 'Run Selected Experiment'}
            </span>
          </button>
        </div>
      </div>

      {/* Audio Experiment Selector */}
      {!showingVideoExp && (
        <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0">
          {AUDIO_EXPERIMENTS.map((exp) => {
            const active = selectedAudioExp === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedAudioExp(exp.id)}
                className={`shrink-0 w-[225px] snap-start sm:w-auto min-w-0 rounded-xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)] ring-1 ring-[var(--ml-accent)]/30 shadow-sm'
                    : 'ml-panel ml-card-interactive text-[var(--ml-text-secondary)]'
                }`}
              >
                <div className="text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">{exp.shortLabel}</div>
                <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm leading-relaxed text-[var(--ml-text-body)]">{exp.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Results Comparison Cards + Structured Engineering Decision Matrix */}
      {isRunningExp && !report && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Running trade-off experiment"
          className="ml-reveal space-y-4 border-t border-[var(--ml-border)] pt-4 sm:pt-6"
        >
          <div className="ml-skeleton h-5 w-64 rounded-md" />
          <div className="grid gap-3.5 sm:gap-4 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="ml-panel rounded-xl border p-4 sm:p-5 space-y-3">
                <div className="ml-skeleton h-5 w-36 rounded-md" />
                <div className="ml-skeleton h-3.5 w-48 rounded-md" />
                <div className="space-y-2 border-t border-[var(--ml-border)] pt-3">
                  <div className="ml-skeleton h-4 w-full rounded" />
                  <div className="ml-skeleton h-4 w-5/6 rounded" />
                  <div className="ml-skeleton h-4 w-4/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {report && (
        <div
          aria-busy={isRunningExp}
          className={`ml-reveal space-y-4 sm:space-y-6 border-t border-[var(--ml-border)] pt-4 sm:pt-6 transition-opacity duration-150 ${
            isRunningExp ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h3 className="ml-h3">{report.title}</h3>
            {runAudioUrls.some(Boolean) && (
              <PlaybackSpeedSelector
                compact
                speed={activeSpeed}
                onSpeedChange={handleSpeedChange}
              />
            )}
          </div>

          <div className={`grid gap-3.5 sm:gap-4 ${report.runs.length === 2 ? 'md:grid-cols-2' : report.runs.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'}`}>
            {report.runs.map((run, idx) => {
              const audioUrl = runAudioUrls[idx];
              return (
                <div
                  key={run.label}
                  className="ml-panel min-w-0 flex flex-col justify-between rounded-xl border p-4 sm:p-5 space-y-3"
                >
                  <div className="space-y-2.5 sm:space-y-3">
                    <div>
                      <div className="text-base font-semibold text-[var(--ml-text-primary)]">{run.label}</div>
                      <div className="mt-0.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">{run.subtitle}</div>
                    </div>

                    {run.videoSampleFrame && <SampleFrameCanvas frame={run.videoSampleFrame} label={run.label} />}

                    <dl className="divide-y divide-[var(--ml-border-subtle)] border-t border-[var(--ml-border)] pt-2 text-xs sm:text-sm">
                      {Object.entries(run.metrics).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-2 py-1.5 last:pb-0">
                          <dt className="text-[var(--ml-text-muted)] truncate">{k}</dt>
                          <dd className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums shrink-0">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {audioUrl && (
                    <div className="min-w-0 pt-2">
                      <audio
                        ref={(el) => {
                          audioElsRef.current[idx] = el;
                        }}
                        controls
                        src={audioUrl}
                        onLoadedMetadata={(e) => {
                          e.currentTarget.playbackRate = activeSpeed;
                        }}
                        aria-label={`${run.label} recovered audio`}
                        className="w-full max-w-full min-w-0"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileAnalysisOpen((o) => !o)}
              aria-expanded={mobileAnalysisOpen}
              className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
            >
              <span>{mobileAnalysisOpen ? 'Hide Engineering Decision Breakdown' : 'Show Engineering Decision Breakdown'}</span>
              {mobileAnalysisOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          </div>

          <div className={`ml-panel gap-4 rounded-xl border p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-3 text-sm sm:text-[15px] ${mobileAnalysisOpen ? 'grid ml-reveal' : 'hidden md:grid'}`}>
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ml-accent-text)]">What Changed</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.whatChanged}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ml-text-primary)]">Controlled Constants</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.whatRemainedConstant}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">What Improved</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.whatImproved}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-amber-800 dark:text-amber-300">What Deteriorated</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.whatDeteriorated}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ml-text-primary)]">Underlying Physics &amp; DSP</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.whyItHappened}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[var(--ml-accent-text)]">When an Engineer Chooses Each</div>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{report.analysis.engineerChoice}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
