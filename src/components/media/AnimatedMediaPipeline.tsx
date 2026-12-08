import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, Radio } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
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
  selectedStageIdx?: number;
  onSelectStageIdx?: (idx: number) => void;
}

const DEFAULT_STAGE_LABELS = [
  '1. Input Media & Sampling',
  '2. Source Coding / Modulation',
  '3. Physical Channel',
  '4. Receiver & Output',
];

function MiniWaveformSvg({ samples }: { samples: number[] }) {
  const palette = useChartTheme();
  const path = useMemo(() => {
    if (!samples || samples.length === 0) return '';
    const w = 320;
    const h = 80;
    const mid = h / 2;
    let maxAbs = 1e-4;
    for (let i = 0; i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
    }
    return samples
      .map((v, i) => {
        const x = (i / Math.max(1, samples.length - 1)) * w;
        const y = mid - (v / maxAbs) * (h * 0.42);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [samples]);

  return (
    <svg viewBox="0 0 320 80" role="img" className="h-20 w-full rounded-xl border ml-plot" aria-label="Stage waveform snapshot">
      <line x1="0" y1="40" x2="320" y2="40" stroke={palette.axis} strokeWidth="1" />
      {path && <path d={path} fill="none" stroke={palette.tracePrimary} strokeWidth="1.8" />}
    </svg>
  );
}

function MiniSpectrumSvg({ bins }: { bins: Array<{ freqHz: number; db: number }> }) {
  const palette = useChartTheme();
  const path = useMemo(() => {
    if (!bins || bins.length === 0) return '';
    const w = 320;
    const h = 80;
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
    <div className="space-y-1.5">
      <svg viewBox="0 0 320 80" role="img" className="h-20 w-full rounded-xl border ml-plot" aria-label="Stage frequency spectrum snapshot">
        {path && <path d={path} fill="none" stroke={palette.traceMessage} strokeWidth="1.8" />}
      </svg>
      <div className="flex justify-between font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">
        <span>0 kHz</span>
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
  selectedStageIdx: controlledStageIdx,
  onSelectStageIdx,
}: AnimatedMediaPipelineProps) {
  const stages = kind === 'audio' ? audioStages : videoStages;
  const [internalIdx, setInternalIdx] = useState(0);
  const selectedIdx = controlledStageIdx ?? internalIdx;
  const setSelectedIdx = onSelectStageIdx ?? setInternalIdx;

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
      aria-busy={isRunning}
      className="rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
      aria-label="Animated end-to-end communication pipeline"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>End-to-End Signal Flow Inspector</span>
          </div>
          <h2 className="mt-1 ml-h2">
            Interactive Communication Pipeline
          </h2>
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-mono text-[var(--ml-text-muted)]" aria-live="polite">
          {isRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span className="text-[var(--ml-accent-text)] font-medium">
                Running: {activeProgressLabel || 'Processing...'} ({activeProgressPct}%)
              </span>
            </>
          ) : stages && stages.length > 0 ? (
            'Select any stage below to inspect measured waveforms & step guide'
          ) : (
            'Swipe/tap any stage for its guide, or run simulation for telemetry'
          )}
        </div>
      </div>

      {/* Horizontal Stage Flow Cards (horizontal snap scroller on < sm, grid on sm+) */}
      <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:pb-0 sm:overflow-visible">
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
              aria-current={isActiveNow ? 'step' : undefined}
              className={`relative shrink-0 w-[195px] snap-start sm:w-auto min-w-0 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                isActiveNow
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] shadow-sm ring-2 ring-[var(--ml-accent)]/40'
                  : isSelected
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 shadow-sm'
                    : 'ml-card ml-card-interactive'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-mono">
                <span className={isActiveNow || isSelected ? 'text-[var(--ml-accent-text)] font-semibold' : 'text-[var(--ml-text-muted)]'}>
                  STAGE 0{idx + 1}
                </span>
                {isActiveNow ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
                ) : isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                ) : null}
              </div>
              <div className="mt-1.5 sm:mt-2 ml-h3 leading-snug">
                {label.replace(/^\d+\.\s*/, '')}
              </div>
              {item?.metrics?.[0] && (
                <div className="mt-2 truncate font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
                  {item.metrics[0].label}: {item.metrics[0].value}
                </div>
              )}
              {idx < stageCount - 1 && (
                <ArrowRight
                  className="pointer-events-none hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ml-text-muted)] z-10"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Stage Deep Inspection Panel */}
      {selectedStage && (
        <div
          key={`${kind}-${safeSelectedIdx}`}
          className="ml-tab-panel rounded-xl border ml-panel p-4 sm:p-5 grid gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center"
        >
          <div className="min-w-0 lg:col-span-6 space-y-3">
            <div className="text-xs sm:text-sm font-mono font-semibold text-[var(--ml-accent-text)]">{selectedStage.label}</div>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">{selectedStage.summary}</p>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap pt-1">
              {selectedStage.metrics.map((m) => (
                <div
                  key={m.label}
                  className="ml-metric-tile !bg-[var(--ml-bg-surface)] !px-3 !py-2 min-w-0"
                >
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">{m.label}</span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">{m.value}</span>
                </div>
              ))}
            </div>
          </div>

          {selectedAudioStage ? (
            <div className="min-w-0 lg:col-span-6 grid gap-3 sm:gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">Stage Time-Domain Snippet</div>
                <MiniWaveformSvg samples={selectedAudioStage.waveformPreview} />
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">Stage Frequency Spectrum</div>
                <MiniSpectrumSvg bins={selectedAudioStage.spectrumPreviewDb} />
              </div>
            </div>
          ) : (
            <div className="min-w-0 lg:col-span-6 rounded-xl border ml-card p-3.5 sm:p-4 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
              Video frames flow cleanly through 8×8 YCbCr 2D-DCT quantization, macroblock packetization, digital symbol modulation, and temporal error concealment. Inspect per-frame PSNR, SSIM, and error heatmaps in the comparison panel below.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
