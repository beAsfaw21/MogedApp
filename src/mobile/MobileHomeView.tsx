import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Library,
  Scale,
} from 'lucide-react';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import { useChartTheme } from '../context/ThemeContext';
import { createDefaultSimulationConfig, runSimulation } from '../simulation-engine/engine';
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

      if (!prefersReducedMotion) {
        phaseOffsetRef.current = (phaseOffsetRef.current + dt * 40) % 256;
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

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [heroSimResult, wavePreset, palette]);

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
      <section className="rounded-2xl border border-[var(--ml-border)] bg-gradient-to-b from-white to-[#edf3fa] shadow-[var(--ml-shadow-card)] dark:border-[#303945] dark:from-[#1d242e] dark:to-[#181e27] dark:shadow-none p-3.5 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-[10.5px] min-[360px]:text-[11px] font-semibold uppercase tracking-[0.07em] min-[360px]:tracking-[0.11em] text-[var(--ml-accent-text)] dark:text-[#a59bf8] truncate">
              Communications Engineering
            </span>
            <span className="font-mono text-[11px] min-[360px]:text-xs text-[var(--ml-text-muted)] dark:text-[#8793a3] tabular-nums whitespace-nowrap shrink-0">
              {completedCount}/{totalTopics} · {progressPct}%
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--ml-border)] dark:bg-[#2a333f]">
            <div
              className="h-full rounded-full bg-[var(--ml-accent)] dark:bg-[#35c6c8]/80 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-[22px] min-[360px]:text-[24px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--ml-text-primary)] headline-balance">
            Understand the Signals. Explore the Systems.
          </h1>
          <p className="text-[13px] leading-[1.46] text-[var(--ml-text-body)]">
            Learn communication systems through interactive experiments, visual explanations, and practical engineering applications.
          </p>
        </div>

        {/* Live Signal Oscilloscope Preview */}
        <div className="rounded-xl border ml-panel p-2.5 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#dde7f4] dark:bg-[#141920] dark:border dark:border-[#303945] p-1" role="tablist" aria-label="Signal preview mode">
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
                onClick={() => setWavePreset(tab.id)}
                className={`min-h-[44px] rounded-md px-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  wavePreset === tab.id
                    ? 'ml-btn-primary shadow-2xs dark:shadow-none'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] dark:text-[#8793a3] dark:hover:text-[#f1f4f8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative h-24 w-full overflow-hidden rounded-lg border ml-plot">
            <canvas
              ref={canvasRef}
              className="block h-full w-full"
              aria-label="Live simulated waveform preview"
            />
            <div className="pointer-events-none absolute top-1.5 left-2 flex items-center gap-3 font-mono text-[11px]">
              <span className="font-semibold text-[var(--ml-accent-text)]">
                — {wavePreset === 'fourier' ? 'Partial Sum' : 's(t)'}
              </span>
              <span className={wavePreset === 'am' ? 'font-semibold text-violet-700 dark:text-[#a59bf8]' : 'font-semibold text-[var(--ml-indigo-text)] dark:text-[#a59bf8]'}>
                -- {wavePreset === 'am' ? 'Envelope' : 'm(t)'}
              </span>
            </div>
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

        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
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
            className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl ml-btn-primary px-3 py-2 text-[13.5px] min-[390px]:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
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
            className="flex min-h-[46px] w-full items-center justify-center rounded-xl border ml-card border-[var(--ml-border-strong)] px-3 py-2 text-[13.5px] min-[390px]:text-sm font-semibold text-[var(--ml-text-secondary)] hover:border-[#087f8c]/65 hover:text-[#066974] dark:border-[#303945] dark:bg-[#202833] dark:text-[#d4dce6] dark:hover:border-[#35c6c8]/55 dark:hover:text-[#f1f4f8] transition-colors whitespace-nowrap cursor-pointer"
          >
            Explore Simulations
          </button>
        </div>
      </section>

      {/* Quick Launch Shortcuts */}
      <section aria-label="Quick launch">
        <h2 className="mb-2.5 px-0.5 font-display text-[18px] font-bold leading-snug text-[var(--ml-text-primary)]">
          Quick Launch
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border ml-card hover:border-[#087f8c]/55 active:border-[#087f8c] p-3 text-left transition-colors dark:bg-[#1e2530] dark:hover:border-[#35c6c8]/50 dark:active:border-[#35c6c8] cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e3f4f6] text-[#066974] dark:bg-[#35c6c8]/12 dark:text-[#47d3d5]">
                <Library className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-[var(--ml-text-primary)] truncate">
                Reference Library
              </div>
              <div className="mt-0.5 text-xs leading-snug text-[var(--ml-text-muted)] truncate">
                Textbooks &amp; guides
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border ml-card hover:border-[#5556b8]/55 active:border-[#5556b8] p-3 text-left transition-colors dark:bg-[#1e2530] dark:hover:border-[#9185f6]/55 dark:active:border-[#9185f6] cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ececfb] text-[#4647a3] dark:bg-[#9185f6]/14 dark:text-[#a59bf8]">
                <Scale className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-[var(--ml-text-primary)] truncate">
                Trade-off Lab
              </div>
              <div className="mt-0.5 text-xs leading-snug text-[var(--ml-text-muted)] truncate">
                Compare AM &amp; FM
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border ml-card hover:border-[#087f8c]/55 active:border-[#087f8c] p-3 text-left transition-colors dark:bg-[#1e2530] dark:hover:border-[#35c6c8]/50 dark:active:border-[#35c6c8] cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e3f4f6] text-[#066974] dark:bg-[#35c6c8]/12 dark:text-[#47d3d5]">
                <Compass className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-[var(--ml-text-primary)] truncate">
                Applications
              </div>
              <div className="mt-0.5 text-xs leading-snug text-[var(--ml-text-muted)] truncate">
                Satcom, 5G &amp; radar
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assessments')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border ml-card hover:border-[#5556b8]/55 active:border-[#5556b8] p-3 text-left transition-colors dark:bg-[#1e2530] dark:hover:border-[#9185f6]/55 dark:active:border-[#9185f6] cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ececfb] text-[#4647a3] dark:bg-[#9185f6]/14 dark:text-[#a59bf8]">
                <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-[var(--ml-text-primary)] truncate">
                Chapter Quizzes
              </div>
              <div className="mt-0.5 text-xs leading-snug text-[var(--ml-text-muted)] truncate">
                Concepts &amp; math
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Direct Chapter Labs List */}
      <section aria-label="Course chapters">
        <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[18px] font-bold leading-snug text-[var(--ml-text-primary)]">
            Course Chapters
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[44px] items-center px-1 text-sm font-semibold text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#6ae0e2] cursor-pointer"
          >
            All Chapters
          </button>
        </div>

        <div className="space-y-2">
          {publishedChapters.map((ch) => {
            const doneCount = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            const allDone = ch.topics.length > 0 && doneCount === ch.topics.length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="flex min-h-[62px] w-full items-center justify-between gap-3 rounded-xl border ml-card hover:border-[#087f8c]/55 px-3.5 py-3 text-left transition-colors dark:hover:border-[#35c6c8]/45 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--ml-accent-text)]">
                    <span>Chapter {ch.number}</span>
                    <span className="text-[var(--ml-border-strong)] dark:text-[#3e4856]" aria-hidden="true">·</span>
                    <span className="text-[var(--ml-text-muted)] dark:text-[#8793a3] tabular-nums">
                      {doneCount}/{ch.topics.length} done
                    </span>
                  </div>
                  <div className="mt-0.5 text-[16px] font-semibold leading-snug text-[var(--ml-text-primary)] break-words">
                    {ch.title}
                  </div>
                </div>
                {allDone ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="h-4.5 w-4.5 shrink-0 text-[var(--ml-text-muted)]"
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
