import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Film,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Volume2,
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

type VideoViewMode = 'three-up' | 'split' | 'original' | 'processed';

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
    out[i] = amp;
    out[i + 1] = amp < 120 ? amp : Math.max(0, 255 - amp);
    out[i + 2] = Math.max(15, 160 - amp);
    out[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function formatVideoModeHeader(result: VideoTransmissionResult): string {
  const m = result.metrics;
  if (m.labMode === 'frame-dsp') {
    const opNames: Record<string, string> = {
      brightness: 'Brightness Y + b',
      contrast: 'Contrast Expansion',
      grayscale: 'BT.601 Grayscale',
      blur: '2D Gaussian Blur',
      sharpen: 'Unsharp Mask Sharpen',
      'noise-denoise': 'Spatial Noise + Denoise',
      temporal: 'Temporal IIR Filter',
    };
    return `Frame DSP (${opNames[String(m.modulation)] ?? String(m.modulation)})`;
  }
  return `Analog ${String(m.modulation).toUpperCase()} Video Link`;
}

export function VideoComparisonPanel({
  result,
  playbackSpeed,
  onPlaybackSpeedChange,
}: VideoComparisonPanelProps) {
  const palette = useChartTheme();
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewMode, setViewMode] = useState<VideoViewMode>('three-up');
  const [splitPct, setSplitPct] = useState(50);
  const [activeAudioMonitor, setActiveAudioMonitor] = useState<'recovered' | 'original'>('recovered');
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

  const syncAudioToFrame = (idx: number) => {
    const targetSec = result.originalFrames[idx]?.timestampSec ?? 0;
    if (origAudioRef.current && Number.isFinite(origAudioRef.current.duration)) {
      origAudioRef.current.currentTime = Math.min(targetSec, Math.max(0, origAudioRef.current.duration - 0.01));
    }
    if (recAudioRef.current && Number.isFinite(recAudioRef.current.duration)) {
      recAudioRef.current.currentTime = Math.min(targetSec, Math.max(0, recAudioRef.current.duration - 0.01));
    }
  };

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

  useEffect(() => {
    setFrameIdx(0);
    frameFloatRef.current = 0;
    setIsPlaying(false);
  }, [result]);

  useEffect(() => {
    const orig = result.originalFrames[safeFrameIdx];
    const rec = result.recoveredFrames[safeFrameIdx];
    drawFrameToCanvas(origCanvasRef.current, orig);
    drawFrameToCanvas(recCanvasRef.current, rec);
    drawErrorHeatmapToCanvas(diffCanvasRef.current, orig, rec);
  }, [result, safeFrameIdx, viewMode]);

  useEffect(() => {
    if (!isPlaying) {
      origAudioRef.current?.pause();
      recAudioRef.current?.pause();
      return;
    }
    const fps = Math.max(1, result.metrics.fps || result.config.fps);
    frameFloatRef.current = safeFrameIdxRef.current;

    const chosenAudio =
      activeAudioMonitor === 'original' ? origAudioRef.current : recAudioRef.current;
    const otherAudio =
      activeAudioMonitor === 'original' ? recAudioRef.current : origAudioRef.current;

    otherAudio?.pause();
    const hasChosenUrl =
      activeAudioMonitor === 'original' ? Boolean(originalAudioUrl) : Boolean(recoveredAudioUrl);

    if (chosenAudio && hasChosenUrl) {
      chosenAudio.playbackRate = speedRef.current;
      const targetTime = result.originalFrames[safeFrameIdxRef.current]?.timestampSec ?? 0;
      if (Math.abs(chosenAudio.currentTime - targetTime) > 0.25) {
        chosenAudio.currentTime = targetTime;
      }
      chosenAudio.play().catch(() => {});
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

      if (chosenAudio && hasChosenUrl && Math.abs(chosenAudio.playbackRate - speedRef.current) > 0.01) {
        chosenAudio.playbackRate = speedRef.current;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    frameCount,
    result.metrics.fps,
    result.config.fps,
    result.originalFrames,
    recoveredAudioUrl,
    originalAudioUrl,
    activeAudioMonitor,
  ]);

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
        const clamped = Math.max(10, Math.min(55, fm.psnrDb));
        const y = h - 18 - ((clamped - 10) / 45) * (h - 32);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [result.frameMetrics]);

  // 32-bin BT.601 Luminance Histogram SVG paths
  const histogramPaths = useMemo(() => {
    const { originalCounts, processedCounts } = result.histogram;
    if (!originalCounts.length) return { orig: '', proc: '', maxPct: 10 };
    let maxPct = 5;
    for (let i = 0; i < originalCounts.length; i++) {
      if (originalCounts[i] > maxPct) maxPct = originalCounts[i];
      if ((processedCounts[i] ?? 0) > maxPct) maxPct = processedCounts[i];
    }
    const w = 600;
    const h = 136;
    const toPath = (arr: number[]) =>
      arr
        .map((pct, i) => {
          const x = 36 + (i / Math.max(1, arr.length - 1)) * (w - 50);
          const y = h - 18 - (pct / maxPct) * (h - 30);
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
    return {
      orig: toPath(originalCounts),
      proc: toPath(processedCounts),
      maxPct,
    };
  }, [result.histogram]);

  const handleStepFrame = (delta: number) => {
    setIsPlaying(false);
    setFrameIdx((prev) => {
      const next = Math.max(0, Math.min(frameCount - 1, prev + delta));
      frameFloatRef.current = next;
      syncAudioToFrame(next);
      return next;
    });
  };

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
      aria-label="Video processing and comparison results"
    >
      {/* Header + View Mode & Unified Playback Controls */}
      <div className="flex flex-col gap-3.5 sm:gap-4 xl:flex-row xl:items-center xl:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {formatVideoModeHeader(result)} · {m.resolutionWidth}×{m.resolutionHeight} · {m.frameCount} frames ({m.fps.toFixed(1)} fps) · {Math.round(m.processingTimeMs)} ms
            </span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            Synchronized Frame, Histogram &amp; Fidelity Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="ml-segmented" role="group" aria-label="Video comparison view mode">
            {([
              ['three-up', '3-Up + Error'],
              ['split', 'Split Wipe'],
              ['original', 'Original'],
              ['processed', 'Processed'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={viewMode === id}
                data-active={viewMode === id}
                onClick={() => setViewMode(id)}
                className="ml-segmented-tab !min-h-[38px] !px-2.5 text-xs sm:text-sm whitespace-nowrap"
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-pressed={isPlaying}
            className="ml-btn-primary min-h-[42px] rounded-xl px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleStepFrame(-1)}
            aria-label="Previous video frame"
            className="ml-btn-icon !h-10 !w-10 !rounded-xl"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleStepFrame(1)}
            aria-label="Next video frame"
            className="ml-btn-icon !h-10 !w-10 !rounded-xl"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              frameFloatRef.current = 0;
              setFrameIdx(0);
              syncAudioToFrame(0);
            }}
            aria-label="Reset video playback to start"
            className="ml-btn-icon !h-10 !w-10 !rounded-xl"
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

      {/* Scientific Warnings */}
      {result.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/45 bg-amber-50 p-3.5 sm:p-4 text-xs sm:text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Video Processing Notes &amp; Saturation Warnings</span>
          </div>
          <ul className="space-y-1 pl-6 list-disc">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Frame Display Area */}
      {viewMode === 'split' ? (
        <div className="rounded-xl border ml-panel p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              Interactive Split-Screen Wipe · Left: Original · Right: Processed
            </span>
            <span className="font-mono text-[var(--ml-accent-text)] tabular-nums">
              Frame #{(safeFrameIdx + 1).toString().padStart(2, '0')} · {(activeMetric?.timestampSec ?? 0).toFixed(2)}s · PSNR {(activeMetric?.psnrDb ?? 0).toFixed(1)} dB
            </span>
          </div>

          <div className="relative mx-auto max-w-3xl overflow-hidden rounded-lg bg-black aspect-video select-none">
            <canvas
              ref={origCanvasRef}
              role="img"
              aria-label={`Original frame ${safeFrameIdx + 1}`}
              className="absolute inset-0 h-full w-full object-contain"
            />
            <canvas
              ref={recCanvasRef}
              role="img"
              aria-label={`Processed frame ${safeFrameIdx + 1}`}
              style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
              className="absolute inset-0 h-full w-full object-contain"
            />
            <div
              style={{ left: `${splitPct}%` }}
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow"
            />
            <div className="pointer-events-none absolute left-2.5 top-2.5 rounded bg-black/70 px-2 py-0.5 font-mono text-[11px] text-white">
              Original
            </div>
            <div className="pointer-events-none absolute right-2.5 top-2.5 rounded bg-emerald-600/85 px-2 py-0.5 font-mono text-[11px] text-white">
              Processed
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="video-split-wipe" className="text-xs font-mono text-[var(--ml-text-muted)] shrink-0">
              Wipe Position ({splitPct}%)
            </label>
            <input
              id="video-split-wipe"
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="moged-slider w-full cursor-pointer"
            />
          </div>
        </div>
      ) : viewMode === 'three-up' ? (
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
              <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">
                {m.labMode === 'frame-dsp' ? 'Processed Frame' : 'Recovered Analog Frame'}
              </span>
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
              <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">Amplified Pixel Error |Δ|×4</span>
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
      ) : (
        <div className="mx-auto max-w-3xl rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-accent-text)]">
              {viewMode === 'original' ? 'Original Frame Only' : 'Processed Frame Only'}
            </span>
            <span className="font-mono text-[var(--ml-text-body)] tabular-nums">
              #{(safeFrameIdx + 1).toString().padStart(2, '0')} · {(activeMetric?.timestampSec ?? 0).toFixed(2)}s · MSE {(activeMetric?.mse ?? 0).toFixed(1)} · PSNR {(activeMetric?.psnrDb ?? 0).toFixed(1)} dB
            </span>
          </div>
          {viewMode === 'original' ? (
            <canvas
              ref={origCanvasRef}
              role="img"
              aria-label={`Original video frame ${safeFrameIdx + 1}`}
              className="w-full rounded-lg bg-black aspect-video object-contain"
            />
          ) : (
            <canvas
              ref={recCanvasRef}
              role="img"
              aria-label={`Processed video frame ${safeFrameIdx + 1}`}
              className="w-full rounded-lg bg-black aspect-video object-contain"
            />
          )}
        </div>
      )}

      {/* Frame Timeline Scrubber */}
      <div className="rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2 sm:space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
          <label htmlFor="video-frame-scrubber" className="font-medium text-[var(--ml-text-secondary)]">
            Frame Scrubber ({safeFrameIdx + 1} / {frameCount}) · {(activeMetric?.timestampSec ?? 0).toFixed(2)} s
          </label>
          <span className="font-mono text-[var(--ml-text-body)] tabular-nums">
            Frame MSE {(activeMetric?.mse ?? 0).toFixed(1)} · Luma {(activeMetric?.origMeanBrightness ?? 0).toFixed(0)}→{(activeMetric?.procMeanBrightness ?? 0).toFixed(0)}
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
            syncAudioToFrame(next);
          }}
          className="moged-slider w-full cursor-pointer"
        />
      </div>

      {/* Quantitative Video Quality Metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-4 xl:grid-cols-8">
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Mean PSNR</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {m.meanPsnrDb.toFixed(2)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Mean SSIM</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-accent-text)] tabular-nums">
            {m.meanSsim.toFixed(3)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Mean MSE</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.meanMse.toFixed(1)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Brightness (Y)</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-accent-text)] tabular-nums">
            {m.origMeanBrightness.toFixed(0)} → {m.procMeanBrightness.toFixed(0)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Contrast Std</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.origMeanContrastStd.toFixed(1)} → {m.procMeanContrastStd.toFixed(1)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {m.labMode === 'frame-dsp' ? 'Frame Rate' : 'Occupied RF BW'}
          </div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.labMode === 'frame-dsp'
              ? `${m.fps.toFixed(1)} fps`
              : `${m.occupiedRfBandwidthMhz.toFixed(1)} MHz`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {m.labMode === 'frame-dsp' ? 'Proc Time' : 'Sync Jitter'}
          </div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.labMode === 'frame-dsp'
              ? `${Math.round(m.processingTimeMs)} ms`
              : `${m.syncJitterPct.toFixed(1)}%`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Min PSNR</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            {m.minPsnrDb.toFixed(1)} dB
          </div>
        </div>
      </div>

      {/* Synchronized Audio Track Players with A/B Selector */}
      {recoveredAudioUrl && originalAudioUrl && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
              <Volume2 className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Synchronized Audio Monitor During Video Play:</span>
            </span>
            <div className="ml-segmented">
              <button
                type="button"
                aria-pressed={activeAudioMonitor === 'original'}
                data-active={activeAudioMonitor === 'original'}
                onClick={() => {
                  recAudioRef.current?.pause();
                  setActiveAudioMonitor('original');
                }}
                className="ml-segmented-tab !min-h-[34px] !px-3 text-xs"
              >
                A: Original Track
              </button>
              <button
                type="button"
                aria-pressed={activeAudioMonitor === 'recovered'}
                data-active={activeAudioMonitor === 'recovered'}
                onClick={() => {
                  origAudioRef.current?.pause();
                  setActiveAudioMonitor('recovered');
                }}
                className="ml-segmented-tab !min-h-[34px] !px-3 text-xs"
              >
                B: {m.labMode === 'frame-dsp' ? 'Passthrough Audio' : 'Recovered Audio'}
              </button>
            </div>
          </div>

          <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
            <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2">
              <div className="text-xs sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
                Original Embedded Audio Track
              </div>
              <audio
                ref={origAudioRef}
                controls
                src={originalAudioUrl}
                onPlay={() => {
                  recAudioRef.current?.pause();
                  setActiveAudioMonitor('original');
                }}
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = activeSpeed;
                }}
                aria-label="Original video audio track"
                className="w-full max-w-full min-w-0"
              />
            </div>
            <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2 dark:border-emerald-500/30 dark:bg-[#141920]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  {m.labMode === 'frame-dsp' ? 'Synchronized Video Audio' : 'Recovered Audio Stream'}
                </span>
                {m.audioOutputSnrDb !== null && (
                  <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Output SNR {m.audioOutputSnrDb.toFixed(1)} dB
                  </span>
                )}
              </div>
              <audio
                ref={recAudioRef}
                controls
                src={recoveredAudioUrl}
                onPlay={() => {
                  origAudioRef.current?.pause();
                  setActiveAudioMonitor('recovered');
                }}
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = activeSpeed;
                }}
                aria-label="Recovered video audio track"
                className="w-full max-w-full min-w-0"
              />
            </div>
          </div>
        </div>
      )}

      {/* Luminance Histogram + Per-Frame PSNR Chart */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">BT.601 Luminance Histogram (0–255)</span>
            <span className="text-xs text-[var(--ml-text-body)]">
              <span className="font-medium text-[var(--ml-accent-text)]">Original (Dashed)</span> ·{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-400">Processed (Solid)</span>
            </span>
          </div>
          <svg viewBox="0 0 600 136" role="img" className="w-full rounded-xl border ml-plot" aria-label="BT.601 luminance histogram comparison">
            <line x1="36" y1="22" x2="586" y2="22" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="36" y1="118" x2="586" y2="118" stroke={palette.axis} />
            <text x="6" y="25" fill={palette.tick} fontSize="10" fontFamily="monospace">{histogramPaths.maxPct.toFixed(0)}%</text>
            <text x="6" y="121" fill={palette.tick} fontSize="10" fontFamily="monospace">0%</text>
            {histogramPaths.orig && <path d={histogramPaths.orig} fill="none" stroke={palette.tracePrimary} strokeDasharray="5 3" strokeWidth="1.9" />}
            {histogramPaths.proc && <path d={histogramPaths.proc} fill="none" stroke={palette.traceMessage} strokeWidth="2.1" />}
          </svg>
          <div className="flex justify-between font-mono text-xs text-[var(--ml-text-muted)]">
            <span>0 (Black)</span>
            <span>128 (Mid-Gray)</span>
            <span>255 (White)</span>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">Per-Frame Pixel Fidelity PSNR (dB)</span>
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
              Mean {m.meanPsnrDb.toFixed(2)} dB
            </span>
          </div>
          <svg viewBox="0 0 600 136" role="img" className="w-full rounded-xl border ml-plot" aria-label="Per-frame PSNR plot">
            <line x1="44" y1="22" x2="586" y2="22" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="68" x2="586" y2="68" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="118" x2="586" y2="118" stroke={palette.axis} />
            <text x="8" y="26" fill={palette.tick} fontSize="11" fontFamily="monospace">55dB</text>
            <text x="8" y="72" fill={palette.tick} fontSize="11" fontFamily="monospace">32dB</text>
            <text x="8" y="121" fill={palette.tick} fontSize="11" fontFamily="monospace">10dB</text>
            {psnrSvgPath && <path d={psnrSvgPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.4" />}
          </svg>
          <p className="text-xs leading-relaxed text-[var(--ml-text-muted)]">
            Note: MSE, PSNR, and SSIM quantify mathematical pixel/structural fidelity relative to the input frames—intentional enhancements (brightness, contrast, sharpening) can lower pixel PSNR while improving visual clarity.
          </p>
        </div>
      </div>

      {/* Theory -> Expected -> Actual -> Explanation */}
      <div className="rounded-xl border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5">
          <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)]">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Scientific Interpretation: Theory → Expected → Actual → Explanation</span>
          </div>
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
              result.interpretation.agreesWithTheory
                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {result.interpretation.agreesWithTheory ? 'Consistent with Model' : 'Threshold / Impairment Active'}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs sm:text-sm leading-relaxed">
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">1. Theory</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.theory}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">2. Expected Result</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.expectedResult}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">3. Actual Measured</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.actualResult}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-primary)]">4. Explanation</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.explanation}</p>
          </div>
        </div>
      </div>

      {/* Assumptions & Notes */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileNotesOpen((o) => !o)}
          aria-expanded={mobileNotesOpen}
          className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
        >
          <span>{mobileNotesOpen ? 'Hide Assumptions & Video Notes' : 'Show Assumptions & Video Notes'}</span>
          {mobileNotesOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>

      <div className={`${mobileNotesOpen ? 'block ml-reveal' : 'hidden md:block'} ml-callout-indigo space-y-2.5`}>
        <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-[var(--ml-indigo-text)]">
          <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Explicit Video Simulation Assumptions</span>
        </div>
        <ul className="space-y-1.5 ml-body-sm">
          {result.assumptions.map((a) => (
            <li key={a}>• {a}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
