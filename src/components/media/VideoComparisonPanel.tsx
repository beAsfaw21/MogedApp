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
import type { VideoFrameSample, VideoTransmissionResult } from '../../types/mediaLab';

interface VideoComparisonPanelProps {
  result: VideoTransmissionResult;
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

export function VideoComparisonPanel({ result }: VideoComparisonPanelProps) {
  const palette = useChartTheme();
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);

  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recAudioRef = useRef<HTMLAudioElement | null>(null);

  const frameCount = Math.max(1, result.originalFrames.length);
  const safeFrameIdx = Math.min(frameIdx, frameCount - 1);

  const recoveredAudioUrl = useMemo(() => {
    if (!result.recoveredAudio || !result.audioSampleRateHz) return null;
    return createWavObjectUrl(result.recoveredAudio, result.audioSampleRateHz);
  }, [result.recoveredAudio, result.audioSampleRateHz]);

  const originalAudioUrl = useMemo(() => {
    if (!result.originalAudioResampled || !result.audioSampleRateHz) return null;
    return createWavObjectUrl(result.originalAudioResampled, result.audioSampleRateHz);
  }, [result.originalAudioResampled, result.audioSampleRateHz]);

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

  // Synchronized frame playback timer (+ synchronized recovered audio when available)
  useEffect(() => {
    if (!isPlaying) {
      recAudioRef.current?.pause();
      return;
    }
    const fps = Math.max(1, result.config.fps);
    const intervalMs = Math.round(1000 / fps);

    const audioEl = recAudioRef.current;
    if (audioEl && recoveredAudioUrl) {
      const targetTime = result.originalFrames[safeFrameIdx]?.timestampSec ?? 0;
      if (Math.abs(audioEl.currentTime - targetTime) > 0.35) {
        audioEl.currentTime = targetTime;
      }
      audioEl.play().catch(() => {});
    }

    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= frameCount) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, frameCount, result.config.fps, recoveredAudioUrl]);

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
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none"
      aria-label="Video transmission comparison results"
    >
      {/* Header + Unified Playback Controls */}
      <div className="flex flex-col gap-3.5 sm:gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4 sm:pb-5 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">
            <Film className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
            <span>
              Digital {m.modulation.toUpperCase()} Video Link · {m.resolutionWidth}×{m.resolutionHeight} · {m.frameCount} frames
            </span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 font-display text-lg sm:text-[28px] font-bold text-slate-900 dark:text-white">
            Synchronized Frame &amp; Quality Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-700 px-4 py-2 text-sm sm:text-[15px] font-semibold text-white hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause Playback' : 'Play Synchronized'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => Math.max(0, prev - 1));
            }}
            aria-label="Previous video frame"
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-cyan-600/50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => Math.min(frameCount - 1, prev + 1));
            }}
            aria-label="Next video frame"
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-cyan-600/50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx(0);
              if (recAudioRef.current) recAudioRef.current.currentTime = 0;
            }}
            aria-label="Reset video playback to start"
            className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-cyan-600/50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Three-Up Frame Comparison: Horizontal snap strip on < md, 3-column grid on md+ */}
      <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 pb-1 md:grid md:grid-cols-3 md:gap-5 md:pb-0 md:overflow-visible">
        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 space-y-2 sm:space-y-2.5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-cyan-800 dark:text-cyan-300 truncate">Original Frame</span>
            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
              #{(safeFrameIdx + 1).toString().padStart(2, '0')} · {(activeMetric?.timestampSec ?? 0).toFixed(2)}s
            </span>
          </div>
          <canvas
            ref={origCanvasRef}
            data-testid="video-original-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>

        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2 sm:space-y-2.5 dark:border-emerald-500/30 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">Recovered Decoded Frame</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
              PSNR {(activeMetric?.psnrDb ?? 0).toFixed(1)} dB
            </span>
          </div>
          <canvas
            ref={recCanvasRef}
            data-testid="video-recovered-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>

        <div className="shrink-0 w-[84%] sm:w-[68%] snap-start md:w-auto min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 space-y-2 sm:space-y-2.5 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">Amplified Pixel Error Map</span>
            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
              SSIM {(activeMetric?.ssim ?? 0).toFixed(3)}
            </span>
          </div>
          <canvas
            ref={diffCanvasRef}
            data-testid="video-diff-canvas"
            className="w-full rounded-lg bg-black aspect-video object-contain"
          />
        </div>
      </div>

      {/* Frame Timeline Scrubber */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-5 space-y-2 sm:space-y-2.5 dark:border-slate-800 dark:bg-[#070b16]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
          <label htmlFor="video-frame-scrubber" className="font-medium text-slate-800 dark:text-slate-200">
            Frame Scrubber ({safeFrameIdx + 1} / {frameCount})
          </label>
          <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            Lost: {activeMetric?.packetsLost ?? 0}/{activeMetric?.packetsTotal ?? 0} · Errors: {activeMetric?.bitErrors ?? 0}
          </span>
        </div>
        <input
          id="video-frame-scrubber"
          type="range"
          min={0}
          max={Math.max(0, frameCount - 1)}
          value={safeFrameIdx}
          onChange={(e) => {
            setIsPlaying(false);
            setFrameIdx(Number(e.target.value));
          }}
          className="moged-slider w-full cursor-pointer"
        />
      </div>

      {/* Quantitative Video Quality Metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Mean PSNR</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {m.meanPsnrDb.toFixed(2)} dB
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Mean SSIM</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
            {m.meanSsim.toFixed(3)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Measured BER</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            {m.measuredBer.toExponential(2)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Packet Loss</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {m.packetLossPct.toFixed(1)}%
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Total Bitrate</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {m.totalBitRateKbps.toFixed(1)} kbps
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Corrupted Frames</div>
          <div className="mt-1 sm:mt-1.5 truncate font-mono text-base sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {m.corruptedFramesCount} / {m.frameCount}
          </div>
        </div>
      </div>

      {/* Synchronized Audio Track Players (if embedded audio exists) */}
      {recoveredAudioUrl && originalAudioUrl && (
        <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 space-y-2 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="text-xs sm:text-[15px] font-semibold text-cyan-800 dark:text-cyan-300">
              Original Embedded Audio Track
            </div>
            <audio controls src={originalAudioUrl} aria-label="Original video audio track" className="w-full" />
          </div>
          <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2 dark:border-emerald-500/30 dark:bg-[#070b16]">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">Recovered Audio Stream</span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                SINAD {m.audioSinadDb !== null ? `${m.audioSinadDb.toFixed(1)} dB` : '—'}
              </span>
            </div>
            <audio
              ref={recAudioRef}
              controls
              src={recoveredAudioUrl}
              aria-label="Recovered video audio track"
              className="w-full"
            />
          </div>
        </div>
      )}

      {/* Per-Frame PSNR Chart + Engineering Analysis */}
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center justify-between text-xs sm:text-[15px]">
            <span className="font-semibold text-slate-900 dark:text-white">Per-Frame PSNR Stability (dB)</span>
            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">Min {m.minPsnrDb.toFixed(1)} dB</span>
          </div>
          <svg viewBox="0 0 600 136" className="w-full rounded-lg border border-slate-200 bg-[#f8fafd] dark:border-slate-800/80 dark:bg-[#050811]" aria-label="Per-frame PSNR plot">
            <line x1="44" y1="22" x2="586" y2="22" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="68" x2="586" y2="68" stroke={palette.gridStrong} strokeDasharray="3 3" />
            <line x1="44" y1="118" x2="586" y2="118" stroke={palette.axis} />
            <text x="8" y="26" fill={palette.tick} fontSize="11" fontFamily="monospace">50dB</text>
            <text x="8" y="72" fill={palette.tick} fontSize="11" fontFamily="monospace">30dB</text>
            <text x="8" y="121" fill={palette.tick} fontSize="11" fontFamily="monospace">10dB</text>
            {psnrSvgPath && <path d={psnrSvgPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.4" />}
          </svg>
          <ul className="hidden md:block pt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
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
            className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-cyan-800 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
          >
            <span>{mobileNotesOpen ? 'Hide Assumptions & Video Analysis' : 'Show Assumptions & Video Analysis'}</span>
            {mobileNotesOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
          </button>
        </div>

        <div className={`min-w-0 lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3.5 dark:border-slate-800 dark:bg-[#070b16] ${mobileNotesOpen ? 'block' : 'hidden md:block'}`}>
          <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-cyan-800 dark:text-cyan-300">
            <HelpCircle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>Video Transmission Analysis</span>
          </div>
          <div className="space-y-3 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800/80 dark:bg-[#0b1120]">
              <div className="font-semibold text-slate-900 dark:text-white">Why are macroblock artifacts or frame freezes visible?</div>
              <p className="mt-1.5 text-slate-600 dark:text-slate-300">
                Each frame is partitioned into 8×8 YCbCr DCT blocks and transmitted as macroblock-row packets. Lost packets trigger temporal error concealment (copying slices from the prior decoded frame), while channel bit errors corrupt quantized DCT coefficients.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800/80 dark:bg-[#0b1120]">
              <div className="font-semibold text-slate-900 dark:text-white">Why can&apos;t video frames use analog AM audio modulation directly?</div>
              <p className="mt-1.5 text-slate-600 dark:text-slate-300">
                Real-world video spans megabits per second of 2D spatial/temporal pixels. Modern networks compress pixels via 2D-DCT and transmit packetized bitstreams over digital constellations like QPSK and 16-QAM—not raw analog amplitude envelopes.
              </p>
            </div>
          </div>
          <ul className="md:hidden pt-1 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800">
            {result.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
