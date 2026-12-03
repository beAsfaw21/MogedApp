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
          <div className="flex items-center gap-2 moged-support font-semibold text-cyan-400">
            <Film className="h-4 w-4" aria-hidden="true" />
            <span>
              Digital {m.modulation.toUpperCase()} Video Link ({m.resolutionWidth}×{m.resolutionHeight} · {m.frameCount} frames)
            </span>
          </div>
          <h2 className="mt-1 moged-section-title text-white">
            Side-by-Side Video Frame &amp; Quality Check
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause Video' : 'Play Synchronized'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setFrameIdx((prev) => Math.max(0, prev - 1));
            }}
            aria-label="Previous video frame"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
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
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:border-cyan-500/50 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Three-Up Frame Comparison: Original vs Recovered vs Error Map */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[14px]">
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

        <div className="rounded-lg border border-emerald-500/30 bg-[#070b16] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold text-emerald-300">Recovered Frame</span>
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

        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold text-amber-300">Pixel Error Heatmap</span>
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
      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
          <label htmlFor="video-frame-scrubber" className="font-medium text-slate-200">
            Jump to Frame (Frame {safeFrameIdx + 1} of {frameCount})
          </label>
          <span className="font-mono text-slate-300">
            Lost Packets: {activeMetric?.packetsLost ?? 0}/{activeMetric?.packetsTotal ?? 0} · Frame Bit Errors: {activeMetric?.bitErrors ?? 0}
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
          className="moged-slider w-full"
        />
      </div>

      {/* Quantitative Video Quality Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Average PSNR</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-300 tabular-nums">
            {m.meanPsnrDb.toFixed(2)} dB
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Average SSIM</div>
          <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {m.meanSsim.toFixed(3)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Measured BER</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
            {m.measuredBer.toExponential(2)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Packet Loss</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.packetLossPct.toFixed(1)}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Total Bitrate</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.totalBitRateKbps.toFixed(1)} kbps
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Damaged Frames</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.corruptedFramesCount} / {m.frameCount}
          </div>
        </div>
      </div>

      {/* Synchronized Audio Track Players (if embedded audio exists) */}
      {recoveredAudioUrl && originalAudioUrl && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2">
            <div className="text-[14px] font-semibold text-cyan-300">
              Original Video Sound Track
            </div>
            <audio controls src={originalAudioUrl} aria-label="Original video audio track" className="w-full" />
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-[#070b16] p-4 space-y-2">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-semibold text-emerald-300">Recovered Sound Track</span>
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
        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="font-semibold text-white">Frame-by-Frame PSNR Quality (dB)</span>
            <span className="font-mono text-slate-300">Lowest: {m.minPsnrDb.toFixed(1)} dB</span>
          </div>
          <svg viewBox="0 0 600 132" className="w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Per-frame PSNR plot">
            <line x1="56" y1="14" x2="588" y2="14" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="56" y1="57" x2="588" y2="57" stroke="#1e293b" strokeDasharray="3 3" />
            <line x1="56" y1="100" x2="588" y2="100" stroke="#334155" />
            <line x1="56" y1="10" x2="56" y2="100" stroke="#334155" />
            <text x="50" y="18" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">50 dB</text>
            <text x="50" y="61" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">30 dB</text>
            <text x="50" y="102" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">10 dB</text>
            <g transform="translate(56,0) scale(0.885,0.92)">
              {psnrSvgPath && <path d={psnrSvgPath} fill="none" stroke="#22d3ee" strokeWidth="2.1" />}
            </g>
            <text x="56" y="122" fill="#94a3b8" fontSize="12" fontFamily="monospace">Frame 1</text>
            <text x="322" y="122" textAnchor="middle" fill="#cbd5e1" fontSize="12">Video Timeline</text>
            <text x="588" y="122" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">Frame {frameCount}</text>
          </svg>
          <p className="moged-support text-slate-400">
            <strong className="text-slate-200">What to look for:</strong> Higher Peak Signal-to-Noise Ratio (PSNR) means a sharper image. Sudden downward dips mark frames hit by lost packets or bit errors.
          </p>
          <ul className="pt-1 space-y-1.5 text-[13px] leading-relaxed text-slate-400">
            {result.assumptions.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-3">
          <div className="flex items-center gap-2 moged-control font-semibold text-cyan-300">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Understanding Your Video Results</span>
          </div>
          <div className="space-y-3 moged-support text-slate-300">
            <div className="rounded-md border border-slate-800/80 bg-[#0b1120] p-3.5">
              <div className="text-[15px] font-semibold text-white">Why do blocky glitches or frozen slices appear?</div>
              <p className="mt-1.5">
                Each video frame is split into 8×8 pixel blocks using YCbCr brightness/color separation and a 2D Discrete Cosine Transform (2D-DCT), then grouped into row packets. If a packet drops, the decoder copies that missing slice from the previous frame; if bits flip, blocky patterns appear.
              </p>
            </div>
            <div className="rounded-md border border-slate-800/80 bg-[#0b1120] p-3.5">
              <div className="text-[15px] font-semibold text-white">Why do video clips use digital modulation instead of analog AM?</div>
              <p className="mt-1.5">
                Video carries far more data than audio every second. Compressing frames with 2D-DCT and sending packetized bits using Quadrature Phase Shift Keying (QPSK) or 16-QAM fits much more picture detail into a limited wireless channel.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
