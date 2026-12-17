import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Library,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import { useChartTheme } from '../context/ThemeContext';
import { createDefaultSimulationConfig, runSimulation } from '../simulation-engine/engine';
import {
  advanceSimulationCursor,
  type PlaybackSpeed,
} from '../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../components/lab/PlaybackSpeedSelector';
import { handleRovingTabKeyDown } from '../utils/a11y';
import { prefersReducedMotion } from '../utils/motion';
import type { SimulationConfig } from '../types/simulation';

interface MobileHomeViewProps {
  onNavigate: NavigateFn;
  recentTopicTitle?: string;
  completedTopicIds: string[];
}

type HomeWavePreset = 'am' | 'fm' | 'fourier';

export function MobileHomeView({
  onNavigate,
  completedTopicIds,
}: MobileHomeViewProps) {
  const chapters = useMemo(() => getAllChapters(), []);
  const publishedChapters = useMemo(
    () => chapters.filter((c) => c.status === 'published'),
    [chapters]
  );

  const [wavePreset, setWavePreset] = useState<HomeWavePreset>('am');
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const speedRef = useRef<PlaybackSpeed>(1);
  speedRef.current = speed;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseOffsetRef = useRef<number>(0);
  const palette = useChartTheme();

  const heroSimConfig: SimulationConfig = useMemo(() => {
    const cfg = createDefaultSimulationConfig();
    cfg.channel.awgnEnabled = false;
    cfg.source.frequencyHz = 32;
    cfg.txRx.carrierFrequencyHz = 460;

    if (wavePreset === 'am') {
      cfg.source.waveform = 'sine';
      cfg.txRx.modulation = 'am';
      cfg.txRx.amModulationIndex = 0.8;
      cfg.txRx.demodulation = 'envelope';
    } else if (wavePreset === 'fm') {
      cfg.source.waveform = 'sine';
      cfg.txRx.modulation = 'fm';
      cfg.txRx.fmBeta = 2.4;
      cfg.txRx.demodulation = 'quadrature-fm';
    } else {
      cfg.source.waveform = 'square';
      cfg.source.harmonicsCount = 7;
      cfg.txRx.modulation = 'baseband';
      cfg.txRx.demodulation = 'none';
    }
    return cfg;
  }, [wavePreset]);

  const heroSimResult = useMemo(() => runSimulation(heroSimConfig), [heroSimConfig]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      if (isPlaying && !prefersReducedMotion) {
        phaseOffsetRef.current = advanceSimulationCursor({
          cursorFloat: phaseOffsetRef.current,
          dtSec: dt,
          stepsPerSecond: 40,
          speed: speedRef.current,
          totalSteps: 256,
          wrap: true,
        }).nextCursorFloat;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        const w = rect.width;
        const h = rect.height;

        ctx.clearRect(0, 0, w, h);

        // Clean oscilloscope grid
        ctx.strokeStyle = palette.grid;
        ctx.lineWidth = 1;
        for (let c = 1; c < 8; c++) {
          const x = (w / 8) * c;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let r = 1; r < 4; r++) {
          const y = (h / 4) * r;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Center axis
        ctx.strokeStyle = palette.axis;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const windowLen = 240;
        const samples = heroSimResult.samples;
        const sampleLen = Math.max(1, samples.length - 1);
        const startIdx = Math.max(0, Math.floor(phaseOffsetRef.current));
        const maxY = wavePreset === 'am' ? 1.95 : 1.65;
        const yScale = (h * 0.4) / maxY;

        // Primary modulated/synthesized wave
        ctx.strokeStyle = palette.tracePrimary;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < windowLen; i++) {
          const idx = ((startIdx + i) % sampleLen + sampleLen) % sampleLen;
          const s = samples[idx];
          const x = (i / (windowLen - 1)) * w;
          const val = wavePreset === 'fourier' ? s.fourierApprox : s.transmitted;
          const y = h / 2 - val * yScale;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Dashed envelope or baseband message overlay
        ctx.strokeStyle = wavePreset === 'am' ? palette.traceEnvelope : palette.traceSecondary;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i < windowLen; i++) {
          const idx = ((startIdx + i) % sampleLen + sampleLen) % sampleLen;
          const s = samples[idx];
          const x = (i / (windowLen - 1)) * w;
          const val = wavePreset === 'am' ? s.envelope : s.message;
          const y = h / 2 - val * yScale;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      }

      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [heroSimResult, wavePreset, palette, isPlaying]);

  const {
    totalTopics,
    completedCount,
    resumeChapterId,
    resumeChapterNumber,
    resumeTopicId,
  } = useMemo(() => {
    const allTopics = publishedChapters.flatMap((c) => c.topics);
    const completed = allTopics.filter((t) => completedTopicIds.includes(t.id)).length;
    const nextIncomplete =
      allTopics.find((t) => !completedTopicIds.includes(t.id)) ?? allTopics[0];
    const targetChapter = publishedChapters.find(
      (c) => c.id === nextIncomplete?.chapterId
    );
    return {
      totalTopics: allTopics.length,
      completedCount: completed,
      resumeChapterId: nextIncomplete?.chapterId ?? 'dc-ch1',
      resumeChapterNumber: targetChapter?.number ?? 1,
      resumeTopicId: nextIncomplete?.id,
    };
  }, [publishedChapters, completedTopicIds]);

  const progressPct =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  const spectrumBars = useMemo(
    () => heroSimResult.spectrum.slice(0, 112).filter((_, i) => i % 4 === 0).slice(0, 26),
    [heroSimResult.spectrum]
  );

  return (
    <div className="space-y-4">
      {/* Interactive Signal Engineering Hero */}
      <section className="ml-feature-band rounded-2xl border p-4 space-y-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="ml-kicker !text-[10.5px] min-[360px]:!text-[11px] truncate">
              Communications Engineering
            </span>
            <span className="font-mono text-[11px] min-[360px]:text-xs text-[var(--ml-text-muted)] tabular-nums whitespace-nowrap shrink-0">
              {completedCount}/{totalTopics} · {progressPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Course completion progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            className="h-1 w-full overflow-hidden rounded-full bg-[var(--ml-border)]"
          >
            <div
              className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="ml-h1 !text-[27px] min-[390px]:!text-[28px]">
            Understand the Signals. Explore the Systems.
          </h1>
          <p className="ml-body-sm">
            Learn communication systems through interactive experiments, visual explanations, and practical engineering applications.
          </p>
        </div>

        {/* Live Signal Oscilloscope Preview */}
        <div className="rounded-xl border ml-panel p-2.5 space-y-2.5">
          <div className="ml-segmented !grid grid-cols-3 w-full !p-1" role="tablist" aria-label="Signal preview mode">
            {(
              [
                { id: 'am', label: 'AM Wave' },
                { id: 'fm', label: 'FM Carrier' },
                { id: 'fourier', label: 'Fourier' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={wavePreset === tab.id}
                tabIndex={wavePreset === tab.id ? 0 : -1}
                data-active={wavePreset === tab.id}
                onClick={() => setWavePreset(tab.id)}
                onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
                className="ml-segmented-tab !min-h-[42px] !px-1.5 !text-xs w-full"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative h-24 w-full overflow-hidden rounded-lg border ml-plot">
            <canvas
              ref={canvasRef}
              role="img"
              className="block h-full w-full"
              aria-label="Live simulated waveform preview"
            />
            <div className="pointer-events-none absolute top-1.5 left-2 flex items-center gap-3 font-mono text-[11px]">
              <span className="font-semibold text-[var(--ml-accent-text)]">
                — {wavePreset === 'fourier' ? 'Partial Sum' : 's(t)'}
              </span>
              <span className="font-semibold text-[var(--ml-indigo-text)]">
                -- {wavePreset === 'am' ? 'Envelope' : 'm(t)'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              aria-pressed={!isPlaying}
              className="ml-btn-secondary !min-h-[38px] !rounded-lg !px-2.5 !text-xs whitespace-nowrap"
            >
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <PlaybackSpeedSelector
              compact
              speed={speed}
              onSpeedChange={setSpeed}
            />
          </div>

          {/* Signal Flow & Mini Spectrum Readout */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--ml-text-muted)]">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="text-[var(--ml-text-secondary)]">m(t)</span>
              <span aria-hidden="true" className="text-[var(--ml-text-muted)]">→</span>
              <span className="font-semibold text-[var(--ml-accent-text)] truncate">
                {wavePreset === 'am'
                  ? 'AM Envelope'
                  : wavePreset === 'fm'
                  ? 'FM VCO'
                  : 'Harmonic Sum'}
              </span>
              <span aria-hidden="true" className="text-[var(--ml-text-muted)]">→</span>
              <span className="text-[var(--ml-text-secondary)] tabular-nums">
                {heroSimResult.measurements.carsonBandwidthHz.toFixed(0)} Hz
              </span>
            </div>

            <div className="flex h-4 w-16 shrink-0 items-end gap-[1px]" aria-hidden="true">
              {spectrumBars.map((bin, idx) => {
                const norm = Math.max(0.12, Math.min(1, (bin.txMagDb + 70) / 72));
                return (
                  <div
                    key={idx}
                    style={{ height: `${Math.round(norm * 100)}%` }}
                    className="flex-1 rounded-t-[1px] bg-[#087f8c]/85 dark:bg-gradient-to-t dark:from-[#9185f6]/75 dark:to-[#35c6c8]/85"
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() =>
              completedCount > 0
                ? onNavigate('chapter-detail', {
                    chapterId: resumeChapterId,
                    topicId: resumeTopicId,
                  })
                : onNavigate('chapters')
            }
            className="ml-btn-primary min-h-[46px] w-full rounded-xl px-3.5 py-2 text-sm whitespace-nowrap"
          >
            <span>
              {completedCount > 0
                ? `Continue · Ch ${resumeChapterNumber}`
                : 'Explore Learning'}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('laboratory')}
            className="ml-btn-secondary !min-h-[46px] w-full !px-3.5 !py-2 !text-sm whitespace-nowrap"
          >
            Explore Simulations
          </button>
        </div>
      </section>

      {/* Quick Launch Shortcuts */}
      <section aria-label="Quick launch">
        <div className="mb-2.5 px-0.5">
          <div className="ml-kicker !text-[10.5px]">Workspace Tools</div>
          <h2 className="ml-h2 mt-0.5">
            Quick Launch
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="ml-card ml-card-interactive flex min-h-[88px] flex-col justify-between rounded-2xl border p-3.5 text-left cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]">
                <Library className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="ml-h3 !text-[16px] truncate">
                Reference Library
              </div>
              <div className="ml-label mt-0.5 truncate">
                Textbooks &amp; guides
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="ml-card ml-card-interactive flex min-h-[88px] flex-col justify-between rounded-2xl border p-3.5 text-left cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ml-indigo-soft)] text-[var(--ml-indigo-text)]">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="ml-h3 !text-[16px] truncate">
                Trade-off Lab
              </div>
              <div className="ml-label mt-0.5 truncate">
                Compare AM &amp; FM
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="ml-card ml-card-interactive flex min-h-[88px] flex-col justify-between rounded-2xl border p-3.5 text-left cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]">
                <Compass className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="ml-h3 !text-[16px] truncate">
                Applications
              </div>
              <div className="ml-label mt-0.5 truncate">
                Satcom, MIMO &amp; radar
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('laboratory')}
            className="ml-card ml-card-interactive flex min-h-[88px] flex-col justify-between rounded-2xl border p-3.5 text-left cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--ml-indigo-soft)] text-[var(--ml-indigo-text)]">
                <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="ml-h3 !text-[16px] truncate">
                Signal Lab
              </div>
              <div className="ml-label mt-0.5 truncate">
                Live DSP workbench
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Direct Chapter Labs List */}
      <section aria-label="Course chapters">
        <div className="mb-2.5 flex items-end justify-between gap-2 px-0.5">
          <div>
            <div className="ml-kicker !text-[10.5px]">Curriculum</div>
            <h2 className="ml-h2 mt-0.5">
              Course Chapters
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="ml-btn-quiet !min-h-[44px] !px-2 !text-[var(--ml-accent-text)] !font-semibold"
          >
            All Chapters
          </button>
        </div>

        <div className="space-y-2.5">
          {publishedChapters.map((ch) => {
            const doneCount = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            const chPct =
              ch.topics.length > 0 ? Math.round((doneCount / ch.topics.length) * 100) : 0;
            const allDone = ch.topics.length > 0 && doneCount === ch.topics.length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="ml-card ml-card-interactive group flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-semibold text-[var(--ml-accent-text)]">
                      Chapter {String(ch.number).padStart(2, '0')}
                    </span>
                    <span className="text-[var(--ml-text-muted)] tabular-nums">
                      {doneCount}/{ch.topics.length} done
                    </span>
                  </div>
                  <div className="ml-h3 !text-[16px] break-words">
                    {ch.title}
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--ml-border)]/70" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
                      style={{ width: `${chPct}%` }}
                    />
                  </div>
                </div>
                {allDone ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--ml-accent-text)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
