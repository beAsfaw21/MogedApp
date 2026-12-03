import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Radio } from 'lucide-react';
import type {
  AudioPipelineStageSnapshot,
  VideoPipelineStageSnapshot,
} from '../../types/mediaLab';

interface AnimatedMediaPipelineProps {
  kind: 'audio' | 'video';
  audioStages?: AudioPipelineStageSnapshot[];
  videoStages?: VideoPipelineStageSnapshot[];
  isRunning: boolean;
  activeProgressPct: number;
  activeProgressLabel: string;
}

const DEFAULT_STAGE_LABELS = [
  '1. Original Input',
  '2. Source / Sampling',
  '3. Modulator',
  '4. Channel',
  '5. Receiver Front-End',
  '6. Demodulator',
  '7. Reconstruction',
];

function MiniWaveformSvg({ samples }: { samples: number[] }) {
  const path = useMemo(() => {
    if (!samples || samples.length === 0) return '';
    const w = 280;
    const h = 68;
    const mid = h / 2;
    let maxAbs = 1e-4;
    for (let i = 0; i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
    }
    return samples
      .map((v, i) => {
        const x = (i / Math.max(1, samples.length - 1)) * w;
        const y = mid - (v / maxAbs) * (h * 0.4);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  return (
    <div className="space-y-1">
      <svg viewBox="0 0 280 68" className="h-20 w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Stage waveform snapshot">
        <line x1="0" y1="34" x2="280" y2="34" stroke="#1e293b" strokeWidth="1" />
        <text x="6" y="13" fill="#94a3b8" fontSize="11" fontFamily="monospace">+Peak</text>
        <text x="6" y="63" fill="#94a3b8" fontSize="11" fontFamily="monospace">-Peak</text>
        {path && <path d={path} fill="none" stroke="#22d3ee" strokeWidth="1.6" />}
      </svg>
      <div className="flex justify-between font-mono text-[12px] text-slate-400">
        <span>Start</span>
        <span>Time window</span>
        <span>End</span>
      </div>
    </div>
  );
}

function MiniSpectrumSvg({ bins }: { bins: Array<{ freqHz: number; db: number }> }) {
  const path = useMemo(() => {
    if (!bins || bins.length === 0) return '';
    const w = 280;
    const h = 68;
    return bins
      .map((pt, i) => {
        const x = (i / Math.max(1, bins.length - 1)) * w;
        const clampedDb = Math.max(-70, Math.min(0, pt.db));
        const y = h - ((clampedDb + 70) / 70) * (h - 10) - 5;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [bins]);

  const maxFreqKhz = bins.length > 0 ? (bins[bins.length - 1].freqHz / 1000).toFixed(1) : '0';

  return (
    <div className="space-y-1">
      <svg viewBox="0 0 280 68" className="h-20 w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Stage frequency spectrum snapshot">
        <line x1="0" y1="34" x2="280" y2="34" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
        <text x="6" y="14" fill="#94a3b8" fontSize="11" fontFamily="monospace">0 dB</text>
        <text x="6" y="63" fill="#94a3b8" fontSize="11" fontFamily="monospace">-70 dB</text>
        {path && <path d={path} fill="none" stroke="#34d399" strokeWidth="1.6" />}
      </svg>
      <div className="flex justify-between font-mono text-[12px] text-slate-400">
        <span>0 kHz</span>
        <span>Frequency</span>
        <span>{maxFreqKhz} kHz</span>
      </div>
    </div>
  );
}

export function AnimatedMediaPipeline({
  kind,
  audioStages,
  videoStages,
  isRunning,
  activeProgressPct,
  activeProgressLabel,
}: AnimatedMediaPipelineProps) {
  const stages = kind === 'audio' ? audioStages : videoStages;
  const [selectedIdx, setSelectedIdx] = useState(0);

  const stageCount = stages && stages.length > 0 ? stages.length : DEFAULT_STAGE_LABELS.length;
  const safeSelectedIdx = Math.min(selectedIdx, Math.max(0, stageCount - 1));

  // Map running percentage (0-100) to active illuminated stage index
  const runningStageIdx = Math.min(
    stageCount - 1,
    Math.floor((Math.max(0, activeProgressPct) / 100) * stageCount)
  );

  const selectedAudioStage = audioStages?.[safeSelectedIdx];
  const selectedVideoStage = videoStages?.[safeSelectedIdx];
  const selectedStage = selectedAudioStage ?? selectedVideoStage;

  return (
    <section
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-4"
      aria-label="Animated end-to-end communication pipeline"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 moged-support font-semibold text-cyan-400">
            <Radio className="h-4 w-4" aria-hidden="true" />
            <span>Step-by-Step Signal Inspector</span>
          </div>
          <h2 className="mt-1 moged-section-title text-white">
            Interactive Communication Pipeline
          </h2>
        </div>

        <div className="text-[14px] font-mono text-slate-300">
          {isRunning
            ? `Running: ${activeProgressLabel || 'Processing...'} (${activeProgressPct}%)`
            : stages && stages.length > 0
              ? 'Click any stage below to check its waveform, spectrum, and measurements'
              : 'Start a simulation above to fill in live stage measurements'}
        </div>
      </div>

      {/* Horizontal Stage Flow Cards */}
      <div
        className={`grid gap-2.5 sm:grid-cols-2 ${
          stageCount <= 4
            ? 'lg:grid-cols-4'
            : stageCount === 5
              ? 'lg:grid-cols-5'
              : stageCount === 6
                ? 'lg:grid-cols-6'
                : 'lg:grid-cols-7'
        }`}
      >
        {Array.from({ length: stageCount }).map((_, idx) => {
          const item = stages?.[idx];
          const label = item?.label ?? DEFAULT_STAGE_LABELS[idx] ?? `Stage ${idx + 1}`;
          const isSelected = safeSelectedIdx === idx;
          const isActiveNow = isRunning && idx === runningStageIdx;
          const isCompleted = !isRunning && Boolean(stages && stages.length > 0);

          return (
            <button
              key={label}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              className={`relative flex min-h-[76px] flex-col justify-between rounded-lg border p-3.5 text-left transition-all cursor-pointer ${
                isActiveNow
                  ? 'border-cyan-400 bg-cyan-500/15 shadow-sm shadow-cyan-500/10'
                  : isSelected && stages
                    ? 'border-cyan-500/70 bg-[#0f172a]'
                    : 'border-slate-800 bg-[#070b16] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[12px] font-mono">
                <span className={isActiveNow ? 'text-cyan-300 font-semibold' : 'text-slate-400'}>
                  STAGE 0{idx + 1}
                </span>
                {isCompleted && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
              </div>
              <div className="mt-1.5 text-[14px] font-semibold leading-snug text-white">
                {label.replace(/^\d+\.\s*/, '')}
              </div>
              {item?.metrics?.[0] && (
                <div className="mt-2 truncate font-mono text-[12px] text-cyan-300">
                  {item.metrics[0].value}
                </div>
              )}
              {idx < stageCount - 1 && (
                <ArrowRight
                  className="pointer-events-none hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600 z-10"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Stage Deep Inspection Panel */}
      {selectedStage && (
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5 grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-6 space-y-3">
            <div className="text-[14px] font-mono font-semibold text-cyan-400">{selectedStage.label}</div>
            <p className="moged-body text-slate-300">{selectedStage.summary}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              {selectedStage.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-md border border-slate-800 bg-[#0b1120] px-3 py-2 text-[14px]"
                >
                  <span className="text-slate-400">{m.label}: </span>
                  <span className="font-mono font-semibold text-white">{m.value}</span>
                </div>
              ))}
            </div>
          </div>

          {selectedAudioStage ? (
            <div className="min-w-0 lg:col-span-6 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="text-[13px] font-medium text-slate-300">Waveform Window (Time)</div>
                <MiniWaveformSvg samples={selectedAudioStage.waveformPreview} />
              </div>
              <div className="space-y-1.5">
                <div className="text-[13px] font-medium text-slate-300">Frequency Spectrum (dB)</div>
                <MiniSpectrumSvg bins={selectedAudioStage.spectrumPreviewDb} />
              </div>
            </div>
          ) : (
            <div className="min-w-0 lg:col-span-6 rounded-md border border-slate-800/80 bg-[#0b1120] p-4 moged-support text-slate-300">
              Video frames are split into 8×8 brightness/color blocks (YCbCr luminance and chroma), compressed with a 2D Discrete Cosine Transform (2D-DCT), packed into row packets, sent as digital symbols, and repaired if packets drop. View frame-by-frame Peak Signal-to-Noise Ratio (PSNR), Structural Similarity (SSIM), and error maps below.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
