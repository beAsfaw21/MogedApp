import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Film,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import {
  advanceSimulationCursor,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type { VideoFrameSample, VideoTransmissionResult } from '../../types/mediaLab';

interface VideoComparisonPanelProps {
  result: VideoTransmissionResult;
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

function drawFrameToCanvas(canvas: HTMLCanvasElement | null, frame: VideoFrameSample | undefined) {
  if (!canvas || !frame) return;
  if (canvas.width !== frame.width) canvas.width = frame.width;
  if (canvas.height !== frame.height) canvas.height = frame.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(frame.width, frame.height);
  img.data.set(frame.rgba);
  ctx.putImageData(img, 0, 0);
}

function drawErrorHeatmapToCanvas(
  canvas: HTMLCanvasElement | null,
  orig: VideoFrameSample | undefined,
  rec: VideoFrameSample | undefined
) {
  if (!canvas || !orig || !rec) return;
  const w = orig.width;
  const h = orig.height;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(w, h);
  const out = img.data;
  const len = w * h * 4;
  for (let i = 0; i < len; i += 4) {
    const dR = Math.abs(orig.rgba[i] - rec.rgba[i]);
    const dG = Math.abs(orig.rgba[i + 1] - rec.rgba[i + 1]);
    const dB = Math.abs(orig.rgba[i + 2] - rec.rgba[i + 2]);
    const meanErr = (dR + dG + dB) / 3;
    const amp = Math.min(255, Math.round(meanErr * 4.2));
    // Deep blue -> cyan -> hot red/amber error map
    out[i] = amp;
    out[i + 1] = amp < 120 ? amp : Math.max(0, 255 - amp);
    out[i + 2] = Math.max(15, 160 - amp);
    out[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

export function VideoComparisonPanel({
  result,
  playbackSpeed,
  onPlaybackSpeedChange,
}: VideoComparisonPanelProps) {
  const palette = useChartTheme();
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);
  const [internalSpeed, setInternalSpeed] = useState<PlaybackSpeed>(1);
  const activeSpeed = playbackSpeed ?? internalSpeed;
  const handleSpeedChange = onPlaybackSpeedChange ?? setInternalSpeed;
  const speedRef = useRef<PlaybackSpeed>(activeSpeed);
  speedRef.current = activeSpeed;

  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origAudioRef = useRef<HTMLAudioElement | null>(null);
  const recAudioRef = useRef<HTMLAudioElement | null>(null);
  const frameFloatRef = useRef<number>(0);

  const frameCount = Math.max(1, result.originalFrames.length);
  const safeFrameIdx = Math.min(frameIdx, frameCount - 1);
  const safeFrameIdxRef = useRef<number>(safeFrameIdx);
  safeFrameIdxRef.current = safeFrameIdx;

  const recoveredAudioUrl = useMemo(() => {
    if (!result.recoveredAudio || !result.audioSampleRateHz) return null;
    return createWavObjectUrl(result.recoveredAudio, result.audioSampleRateHz);
  }, [result.recoveredAudio, result.audioSampleRateHz]);

  const originalAudioUrl = useMemo(() => {
    if (!result.originalAudioResampled || !result.audioSampleRateHz) return null;
    return createWavObjectUrl(result.originalAudioResampled, result.audioSampleRateHz);
  }, [result.originalAudioResampled, result.audioSampleRateHz]);

  useEffect(() => {
    if (origAudioRef.current) origAudioRef.current.playbackRate = activeSpeed;
    if (recAudioRef.current) recAudioRef.current.playbackRate = activeSpeed;
  }, [activeSpeed, originalAudioUrl, recoveredAudioUrl]);

  useEffect(() => {
    return () => {
      if (recoveredAudioUrl) URL.revokeObjectURL(recoveredAudioUrl);
    };
  }, [recoveredAudioUrl]);

  useEffect(() => {
    return () => {
      if (originalAudioUrl) URL.revokeObjectURL(originalAudioUrl);
    };
  }, [originalAudioUrl]);

  // Reset to frame 0 when a fresh simulation result arrives
  useEffect(() => {
    setFrameIdx(0);
    frameFloatRef.current = 0;
    setIsPlaying(false);
  }, [result]);

  // Render active frame pair + amplified pixel difference heatmap
  useEffect(() => {
    const orig = result.originalFrames[safeFrameIdx];
    const rec = result.recoveredFrames[safeFrameIdx];
    drawFrameToCanvas(origCanvasRef.current, orig);
    drawFrameToCanvas(recCanvasRef.current, rec);
    drawErrorHeatmapToCanvas(diffCanvasRef.current, orig, rec);
  }, [result, safeFrameIdx]);

  // Drift-free requestAnimationFrame frame playback (+ synchronized recovered audio when available)
  useEffect(() => {
    if (!isPlaying) {
      recAudioRef.current?.pause();
      return;
    }
    const fps = Math.max(1, result.config.fps);
    frameFloatRef.current = safeFrameIdxRef.current;

    const audioEl = recAudioRef.current;
    if (audioEl && recoveredAudioUrl) {
      audioEl.playbackRate = speedRef.current;
      const targetTime = result.originalFrames[safeFrameIdxRef.current]?.timestampSec ?? 0;
      if (Math.abs(audioEl.currentTime - targetTime) > 0.35) {
        audioEl.currentTime = targetTime;
      }
      audioEl.play().catch(() => {});
    }

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.max(0, Math.min(0.1, (now - lastNow) / 1000));
      lastNow = now;

      const rawNextFloat = frameFloatRef.current + dtSec * fps * speedRef.current;
      if (rawNextFloat >= frameCount) {
        frameFloatRef.current = 0;
        setFrameIdx(0);
        setIsPlaying(false);
        return;
      }

      const step = advanceSimulationCursor({
        cursorFloat: frameFloatRef.current,
        dtSec,
        stepsPerSecond: fps,
        speed: speedRef.current,
        totalSteps: frameCount,
        wrap: false,
      });
      frameFloatRef.current = step.nextCursorFloat;
      setFrameIdx((prev) => (prev === step.cursorIndex ? prev : step.cursorIndex));

      if (audioEl && recoveredAudioUrl) {
        if (Math.abs(audioEl.playbackRate - speedRef.current) > 0.01) {
          audioEl.playbackRate = speedRef.current;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, frameCount, result.config.fps, result.originalFrames, recoveredAudioUrl]);

  const activeMetric = result.frameMetrics[safeFrameIdx];
  const m = result.metrics;

  // Per-frame PSNR curve SVG
  const psnrSvgPath = useMemo(() => {
    const w = 600;
    const h = 136;
    const pts = result.frameMetrics;
    if (pts.length === 0) return '';
    return pts
      .map((fm, i) => {
        const x = 44 + (i / Math.max(1, pts.length - 1)) * (w - 58);
        const clamped = Math.max(10, Math.min(50, fm.psnrDb));
        const y = h - 18 - ((clamped - 10) / 40) * (h - 32);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [result.frameMetrics]);

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
      aria-label="Video transmission comparison results"
    >
      {/* Header + Unified Playback Controls */}
      <div className="flex flex-col gap-3.5 sm:gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Analog {m.modulation.toUpperCase()} Video Link · {m.resolutionWidth}×{m.resolutionHeight} · {m.frameCount} frames
            </span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            Synchronized Frame &amp; Quality Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-pressed={isPlaying}
            className="ml-btn-primary min-h-[44px] rounded-xl px-4 py-2 text-sm sm:text-[15px] whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause Playback' : 'Play Synchronized'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => {
                const next = Math.max(0, prev - 1);
                frameFloatRef.current = next;
                return next;
              });
            }}
            aria-label="Previous video frame"
            className="ml-btn-icon !h-11 !w-11 !rounded-xl"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => {
                const next = Math.min(frameCount - 1, prev + 1);
                frameFloatRef.current = next;
                return next;
              });
            }}
            aria-label="Next video frame"
            className="ml-btn-icon !h-11 !w-11 !rounded-xl"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              frameFloatRef.current = 0;
              setFrameIdx(0);
              if (recAudioRef.current) recAudioRef.current.currentTime = 0;
            }}
            aria-label="Reset video playback to start"
            className="ml-btn-icon !h-11 !w-11 !rounded-xl"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
          <PlaybackSpeedSelector
            compact
            speed={activeSpeed}
            onSpeedChange={handleSpeedChange}
          />
        </div>
      </div>

      {/* Three-Up Frame Comparison: Horizontal snap strip on < md, 3-column grid on md+ */}
      <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 pb-1 md:grid md:grid-cols-3 md:gap-5 md:pb-0 md:overflow-visible">
        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2 sm:space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-accent-text)] truncate">Original Frame</span>
            <span className="font-mono text-[var(--ml-text-body)] tabular-nums shrink-0">
              #{(safeFrameIdx + 1).toString().padStart(2, '0')} · {(activeMetric?.timestampSec ?? 0).toFixed(2)}s
            </span>
          </div>
          <canvas
            ref={origCanvasRef}
            role="img"
            aria-label={`Original video frame ${safeFrameIdx + 1}`}
            data-testid="video-original-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>

        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2 sm:space-y-2.5 dark:border-emerald-500/30 dark:bg-[#141920]">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">Recovered Analog Frame</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
              PSNR {(activeMetric?.psnrDb ?? 0).toFixed(1)} dB
            </span>
          </div>
          <canvas
            ref={recCanvasRef}
            role="img"
            aria-label={`Recovered video frame ${safeFrameIdx + 1}, PSNR ${(activeMetric?.psnrDb ?? 0).toFixed(1)} dB`}
            data-testid="video-recovered-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>

        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2 sm:space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">Amplified Pixel Error Map</span>
            <span className="font-mono text-[var(--ml-text-body)] tabular-nums shrink-0">
              SSIM {(activeMetric?.ssim ?? 0).toFixed(3)}
            </span>
          </div>
          <canvas
            ref={diffCanvasRef}
            role="img"
            aria-label={`Amplified pixel error heatmap for frame ${safeFrameIdx + 1}, SSIM ${(activeMetric?.ssim ?? 0).toFixed(3)}`}
            data-testid="video-diff-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>
      </div>

      {/* Frame Timeline Scrubber */}
      <div className="rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2 sm:space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
          <label htmlFor="video-frame-scrubber" className="font-medium text-[var(--ml-text-secondary)]">
            Frame Scrubber ({safeFrameIdx + 1} / {frameCount})
          </label>
          <span className="font-mono text-[var(--ml-text-body)] tabular-nums">
            Scanlines: {activeMetric?.scanLinesTotal ?? m.resolutionHeight} · Sync Jitter: {activeMetric?.syncJitterLines ?? 0} lines
          </span>
        </div>
        <input
          id="video-frame-scrubber"
          type="range"
          min={0}
          max={Math.max(0, frameCount - 1)}
          value={safeFrameIdx}
          onChange={(e) => {
            const next = Number(e.target.value);
            setIsPlaying(false);
            frameFloatRef.current = next;
            setFrameIdx(next);
          }}
          className="moged-slider w-full cursor-pointer"
        />
      </div>

      {/* Quantitative Video Quality Metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Mean PSNR</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {m.meanPsnrDb.toFixed(2)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Mean SSIM</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-accent-text)] tabular-nums">
            {m.meanSsim.toFixed(3)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Video Baseband</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            {m.videoBandwidthMhz.toFixed(1)} MHz
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Occupied RF BW</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.occupiedRfBandwidthMhz.toFixed(1)} MHz
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Sync Jitter</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.syncJitterPct.toFixed(1)}%
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Noisy Frames</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.noisyFramesCount} / {m.frameCount}
          </div>
        </div>
      </div>

      {/* Synchronized Audio Track Players (if embedded audio exists) */}
      {recoveredAudioUrl && originalAudioUrl && (
        <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2">
            <div className="text-xs sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
              Original Embedded Audio Track
            </div>
            <audio
              ref={origAudioRef}
              controls
              src={originalAudioUrl}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Original video audio track"
              className="w-full max-w-full min-w-0"
            />
          </div>
          <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2 dark:border-emerald-500/30 dark:bg-[#141920]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">Recovered Audio Stream</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                Output SNR {m.audioOutputSnrDb !== null ? `${m.audioOutputSnrDb.toFixed(1)} dB` : '—'}
              </span>
            </div>
            <audio
              ref={recAudioRef}
              controls
              src={recoveredAudioUrl}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Recovered video audio track"
              className="w-full max-w-full min-w-0"
            />
          </div>
        </div>
      )}

      {/* Per-Frame PSNR Chart + Engineering Analysis */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">Per-Frame PSNR Stability (dB)</span>
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
              Min {m.minPsnrDb.toFixed(1)} dB
            </span>
          </div>
          <svg viewBox="0 0 600 136" role="img" className="w-full rounded-xl border ml-plot" aria-label="Per-frame PSNR plot">
            <line x1="44" y1="22" x2="586" y2="22" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="68" x2="586" y2="68" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="118" x2="586" y2="118" stroke={palette.axis} />
            <text x="8" y="26" fill={palette.tick} fontSize="11" fontFamily="monospace">50dB</text>
            <text x="8" y="72" fill={palette.tick} fontSize="11" fontFamily="monospace">30dB</text>
            <text x="8" y="121" fill={palette.tick} fontSize="11" fontFamily="monospace">10dB</text>
            {psnrSvgPath && <path d={psnrSvgPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.4" />}
          </svg>
          <ul className="hidden md:block pt-2 space-y-1.5 text-sm text-[var(--ml-text-body)]">
            {result.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>

        <div className="md:hidden">
          <button
            type="button"
            onClick={() => setMobileNotesOpen((o) => !o)}
            aria-expanded={mobileNotesOpen}
            className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
          >
            <span>{mobileNotesOpen ? 'Hide Assumptions & Video Analysis' : 'Show Assumptions & Video Analysis'}</span>
            {mobileNotesOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
          </button>
        </div>

        <div className={`min-w-0 lg:col-span-6 rounded-xl border ml-panel p-4 sm:p-5 space-y-3 ${mobileNotesOpen ? 'block ml-reveal' : 'hidden md:block'}`}>
          <div className="flex items-center gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)]">
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Video Transmission Analysis</span>
          </div>
          <div className="divide-y divide-[var(--ml-border-subtle)] text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">
            <div className="py-3 first:pt-0">
              <div className="font-semibold text-[var(--ml-text-primary)]">Why are horizontal snow, ghosting, or line-sync shifts visible?</div>
              <p className="mt-1 ml-body-sm">
                Each frame is scanned line-by-line into continuous YUV luminance and chrominance waveforms. RF thermal noise produces speckled snow, delayed multipath reflections create right-shifted scanline ghosts, and weak SNR relative to sync lock displaces horizontal blanking lines.
              </p>
            </div>
            <div className="py-3 last:pb-0">
              <div className="font-semibold text-[var(--ml-text-primary)]">How does analog video modulation trade RF bandwidth against snow immunity?</div>
              <p className="mt-1 ml-body-sm">
                Vestigial Sideband AM (VSB-AM) trims redundant sideband spectrum so a 4.2 MHz raster signal fits inside a 6 MHz broadcast channel, whereas analog FM expands bandwidth via Carson&apos;s rule to suppress snow above the FM threshold—with complementary pre-emphasis/de-emphasis calming high-frequency hiss.
              </p>
            </div>
          </div>
          <ul className="md:hidden pt-2 space-y-1.5 text-xs text-[var(--ml-text-body)] border-t border-[var(--ml-border-subtle)]">
            {result.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
