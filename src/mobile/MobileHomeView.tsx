import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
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
      <section className="rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-[#eef4fb] shadow-2xs dark:border-slate-800 dark:from-[#0d162c] dark:to-[#0a1020] dark:shadow-none p-3.5 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-cyan-700 dark:text-cyan-400">
              Communication Systems Lab
            </span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              {completedCount}/{totalTopics} · {progressPct}%
            </span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-600 dark:bg-cyan-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <h1 className="font-display text-[23px] min-[360px]:text-[25px] font-bold leading-[1.16] tracking-tight text-slate-900 dark:text-white headline-balance">
          Explore Live Signals &amp; Modulation
        </h1>

        {/* Live Signal Oscilloscope Preview */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800/90 dark:bg-[#060913] p-2.5 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/80 dark:bg-[#0b1120] p-1" role="tablist" aria-label="Signal preview mode">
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
                    ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative h-28 w-full overflow-hidden rounded-lg border border-slate-200 bg-[#f8fafd] dark:border-slate-800/70 dark:bg-[#050811]">
            <canvas
              ref={canvasRef}
              className="block h-full w-full"
              aria-label="Live simulated waveform preview"
            />
            <div className="pointer-events-none absolute top-1.5 left-2 flex items-center gap-3 font-mono text-[11px]">
              <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                — {wavePreset === 'fourier' ? 'Partial Sum' : 's(t)'}
              </span>
              <span className={wavePreset === 'am' ? 'font-semibold text-violet-700 dark:text-violet-300' : 'font-semibold text-blue-700 dark:text-sky-300'}>
                -- {wavePreset === 'am' ? 'Envelope' : 'm(t)'}
              </span>
            </div>
          </div>

          {/* Signal Flow & Mini Spectrum Readout */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="text-slate-800 dark:text-slate-200">m(t)</span>
              <span aria-hidden="true" className="text-cyan-700 dark:text-cyan-400">→</span>
              <span className="font-semibold text-cyan-700 dark:text-cyan-300 truncate">
                {wavePreset === 'am'
                  ? 'AM Envelope'
                  : wavePreset === 'fm'
                  ? 'FM VCO'
                  : 'Harmonic Sum'}
              </span>
              <span aria-hidden="true" className="text-cyan-700 dark:text-cyan-400">→</span>
              <span className="text-slate-800 dark:text-slate-200 tabular-nums">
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
                    className="flex-1 rounded-t-[1px] bg-cyan-600/80 dark:bg-cyan-400/75"
                  />
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate('chapter-detail', {
              chapterId: resumeChapterId,
              topicId: resumeTopicId,
            })
          }
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-500 px-4 py-2.5 text-base font-semibold dark:text-slate-950 transition-colors dark:hover:bg-cyan-400 cursor-pointer"
        >
          <BookOpen className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <span>
            {completedCount > 0
              ? `Continue Learning · Ch ${resumeChapterNumber}`
              : `Start Learning · Ch ${resumeChapterNumber}`}
          </span>
          <ArrowRight className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Quick Launch Shortcuts */}
      <section aria-label="Quick launch">
        <h2 className="mb-2.5 px-0.5 font-display text-[18px] font-bold leading-snug text-slate-900 dark:text-white">
          Quick Launch
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-cyan-600/50 active:border-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-3 text-left transition-colors dark:hover:border-cyan-500/50 dark:active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <Library className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white truncate">
                Reference Library
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400 truncate">
                Textbooks &amp; guides
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-cyan-600/50 active:border-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-3 text-left transition-colors dark:hover:border-cyan-500/50 dark:active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <Scale className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white truncate">
                Trade-off Lab
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400 truncate">
                Compare AM &amp; FM
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-cyan-600/50 active:border-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-3 text-left transition-colors dark:hover:border-cyan-500/50 dark:active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <Compass className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white truncate">
                Applications
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400 truncate">
                Satcom, 5G &amp; radar
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assessments')}
            className="flex min-h-[84px] flex-col justify-between rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-cyan-600/50 active:border-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-3 text-left transition-colors dark:hover:border-cyan-500/50 dark:active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[15px] font-semibold leading-snug text-slate-900 dark:text-white truncate">
                Chapter Quizzes
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400 truncate">
                Concepts &amp; math
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Direct Chapter Labs List */}
      <section aria-label="Course chapters">
        <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[18px] font-bold leading-snug text-slate-900 dark:text-white">
            Course Chapters
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[44px] items-center px-1 text-sm font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-300 dark:hover:text-cyan-200 cursor-pointer"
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
                className="flex min-h-[62px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none px-3.5 py-3 text-left transition-colors dark:hover:border-cyan-500/50 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-700 dark:text-cyan-400">
                    <span>Chapter {ch.number}</span>
                    <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                      {doneCount}/{ch.topics.length} done
                    </span>
                  </div>
                  <div className="mt-0.5 text-[16px] font-semibold leading-snug text-slate-900 dark:text-white break-words">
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
                    className="h-4.5 w-4.5 shrink-0 text-slate-400"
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
