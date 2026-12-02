import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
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
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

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
    const h = 110;
    const pts = result.frameMetrics;
    if (pts.length === 0) return '';
    return pts
      .map((fm, i) => {
        const x = (i / Math.max(1, pts.length - 1)) * w;
        const clamped = Math.max(10, Math.min(50, fm.psnrDb));
        const y = h - 10 - ((clamped - 10) / 40) * (h - 20);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [result.frameMetrics]);

  return (
    <section
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-6"
      aria-label="Video transmission comparison results"
    >
      {/* Header + Unified Playback Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Film className="h-4 w-4" aria-hidden="true" />
            <span>
              Digital {m.modulation.toUpperCase()} Video Link ({m.resolutionWidth}×{m.resolutionHeight} · {m.frameCount} frames)
            </span>
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-white">
            Synchronized Frame &amp; Quality Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause Playback' : 'Play Synchronized'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => Math.max(0, prev - 1));
            }}
            aria-label="Previous video frame"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => Math.min(frameCount - 1, prev + 1));
            }}
            aria-label="Next video frame"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx(0);
              if (recAudioRef.current) recAudioRef.current.currentTime = 0;
            }}
            aria-label="Reset video playback to start"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Three-Up Frame Comparison: Original vs Recovered vs Error Map */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-cyan-300">Original Frame</span>
            <span className="font-mono text-slate-400">
              #{(safeFrameIdx + 1).toString().padStart(2, '0')} · {(activeMetric?.timestampSec ?? 0).toFixed(2)}s
            </span>
          </div>
          <canvas
            ref={origCanvasRef}
            data-testid="video-original-canvas"
            className="w-full rounded bg-black aspect-video object-contain"
          />
        </div>

        <div className="rounded-lg border border-emerald-500/30 bg-[#070b16] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-300">Recovered Decoded Frame</span>
            <span className="font-mono text-emerald-400">
              PSNR {(activeMetric?.psnrDb ?? 0).toFixed(1)} dB
            </span>
          </div>
          <canvas
            ref={recCanvasRef}
            data-testid="video-recovered-canvas"
            className="w-full rounded bg-black aspect-video object-contain"
          />
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-amber-300">Amplified Pixel Error Map</span>
            <span className="font-mono text-slate-400">
              SSIM {(activeMetric?.ssim ?? 0).toFixed(3)}
            </span>
          </div>
          <canvas
            ref={diffCanvasRef}
            data-testid="video-diff-canvas"
            className="w-full rounded bg-black aspect-video object-contain"
          />
        </div>
      </div>

      {/* Frame Timeline Scrubber */}
      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label htmlFor="video-frame-scrubber" className="font-medium text-slate-300">
            Frame Timeline Scrubber (Frame {safeFrameIdx + 1} of {frameCount})
          </label>
          <span className="font-mono text-slate-400">
            Packets Lost: {activeMetric?.packetsLost ?? 0}/{activeMetric?.packetsTotal ?? 0} · Frame Bit Errors: {activeMetric?.bitErrors ?? 0}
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
          className="w-full accent-cyan-400 cursor-pointer"
        />
      </div>

      {/* Quantitative Video Quality Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Mean PSNR</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-300 tabular-nums">
            {m.meanPsnrDb.toFixed(2)} dB
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Mean SSIM</div>
          <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {m.meanSsim.toFixed(3)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Measured BER</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
            {m.measuredBer.toExponential(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Packet Loss</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.packetLossPct.toFixed(1)}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Total Bitrate</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.totalBitRateKbps.toFixed(1)} kbps
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
          <div className="text-[11px] text-slate-400">Corrupted Frames</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.corruptedFramesCount} / {m.frameCount}
          </div>
        </div>
      </div>

      {/* Synchronized Audio Track Players (if embedded audio exists) */}
      {recoveredAudioUrl && originalAudioUrl && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5 space-y-2">
            <div className="text-xs font-semibold text-cyan-300">
              Original Embedded Audio Track
            </div>
            <audio controls src={originalAudioUrl} aria-label="Original video audio track" className="w-full" />
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-[#070b16] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-300">Recovered Audio Stream</span>
              <span className="font-mono text-emerald-400">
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
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">Per-Frame PSNR Stability (dB)</span>
            <span className="font-mono text-slate-400">Min {m.minPsnrDb.toFixed(1)} dB</span>
          </div>
          <svg viewBox="0 0 600 110" className="w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Per-frame PSNR plot">
            <line x1="0" y1="35" x2="600" y2="35" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="0" y1="75" x2="600" y2="75" stroke="#1e293b" strokeDasharray="3 3" />
            {psnrSvgPath && <path d={psnrSvgPath} fill="none" stroke="#22d3ee" strokeWidth="2" />}
          </svg>
          <ul className="pt-2 space-y-1 text-[11px] text-slate-400">
            {result.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Video Transmission Analysis</span>
          </div>
          <div className="space-y-2 text-xs leading-relaxed text-slate-300">
            <div className="rounded-md border border-slate-800/80 bg-[#0b1120] p-3">
              <div className="font-semibold text-white">Why are macroblock artifacts or frame freezes visible?</div>
              <p className="mt-1">
                Each frame is partitioned into 8×8 YCbCr DCT blocks and transmitted as macroblock-row packets. Lost packets trigger temporal error concealment (copying slices from the prior decoded frame), while channel bit errors corrupt quantized DCT coefficients.
              </p>
            </div>
            <div className="rounded-md border border-slate-800/80 bg-[#0b1120] p-3">
              <div className="font-semibold text-white">Why can&apos;t video frames use analog AM audio modulation directly?</div>
              <p className="mt-1">
                Real-world video spans megabits per second of 2D spatial/temporal pixels. Modern networks compress pixels via 2D-DCT and transmit packetized bitstreams over digital constellations like QPSK and 16-QAM—not raw analog amplitude envelopes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
