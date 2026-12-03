import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, Cpu, FlaskConical, Layers, Scale, Sparkles } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { HeroSignalCanvas } from '../../components/visualizations/HeroSignalCanvas';
import { ResilientImage } from '../../components/ui/ResilientImage';
import {
  getAllChapters,
  getCurriculumSummary,
} from '../../content/registry/curriculumRegistry';
import { engineeringApplications } from '../../content/applications';
import { aiTutorService } from '../../services/ai/aiTutorService';
import { createDefaultSimulationConfig, runSimulation } from '../../simulation-engine/engine';
import type { ContentStatus } from '../../types/curriculum';

interface HomeViewProps {
  onNavigate: (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; tradeoffId?: string }
  ) => void;
  recentTopicTitle?: string;
}

const ROADMAP_MILESTONES = [
  {
    number: '01',
    title: 'Core Platform & Design',
    status: 'Active',
    summary: 'Organized course chapters, clean visual theme, interactive signal preview, and AI tutor structure.',
  },
  {
    number: '02',
    title: 'Chapter 1: Signal Basics',
    status: 'Active',
    summary: 'Sine, square, triangle, and pulse waves, Fourier harmonics, Gibbs ringing, Hilbert transform, and I/Q signals.',
  },
  {
    number: '03',
    title: 'Chapters 2–4: Radio & Noise',
    status: 'Active',
    summary: 'AM, DSB-SC, FM, and PM modulation, Carson bandwidth, Additive White Gaussian Noise (AWGN), and Signal-to-Noise Ratio (SNR).',
  },
  {
    number: '04',
    title: 'Chapters 5–7: Digital & 5G',
    status: 'Planned',
    summary: 'Digital sampling (PCM), QPSK and QAM constellations, Bit Error Rate (BER) curves, OFDM, and 5G multi-antenna systems.',
  },
  {
    number: '05',
    title: 'Guided AI Study Tutor',
    status: 'Planned',
    summary: 'Step-by-step study help connected directly to course equations and live simulation settings.',
  },
  {
    number: '06',
    title: 'Progress & Saved Labs',
    status: 'Planned',
    summary: 'Save your laboratory experiments, track quiz progress, and practice with adaptive questions.',
  },
];

export function HomeView({ onNavigate, recentTopicTitle }: HomeViewProps) {
  const [chapterFilter, setChapterFilter] = useState<'all' | ContentStatus>('all');
  const [showAiPayload, setShowAiPayload] = useState(false);

  const summary = useMemo(() => getCurriculumSummary(), []);
  const chapters = useMemo(() => {
    const all = getAllChapters();
    if (chapterFilter === 'all') return all;
    return all.filter((ch) => ch.status === chapterFilter);
  }, [chapterFilter]);

  const sampleAiPayload = useMemo(() => {
    const cfg = createDefaultSimulationConfig();
    const res = runSimulation(cfg);
    return aiTutorService.buildContextPayload({
      intent: 'interpret-simulation',
      level: 'intermediate',
      userPrompt: 'Why does raising the AM modulation index above 1.0 distort envelope recovery?',
      topicContext: {
        subjectId: 'digital-communications',
        chapterId: 'dc-ch2',
        chapterTitle: 'Amplitude Modulation',
        topicId: 'ch2-topic-1',
        topicTitle: 'Conventional AM, Modulation Index & Over-Modulation',
        equationIds: ['eq-am-time', 'eq-am-eff'],
      },
      simulationContext: {
        config: cfg,
        measurements: res.measurements,
      },
    });
  }, []);

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80 bg-[radial-gradient(ellipse_at_top_left,_rgba(6,182,212,0.12),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(59,130,246,0.09),_transparent_50%)] py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <p className="moged-control font-medium text-cyan-400">
                MogedLab (ሞገድ) <span className="mx-2 text-slate-600" aria-hidden="true">·</span> Communications &amp; Signal Engineering
              </p>

              <h1 className="headline-balance mt-4 font-display text-[34px] font-bold leading-[1.14] tracking-tight text-white sm:text-[42px] lg:text-[48px]">
                Understand the theory. See the signals. Master the wave.
              </h1>

              <p className="mt-5 max-w-xl moged-lead text-slate-300">
                ሞገድ means &ldquo;wave.&rdquo; Learn Fourier series, AM and FM radio modulation, and channel noise step by step. Every equation connects directly to live math simulations built for Electrical and Computer Engineering students.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 moged-control font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 moged-control font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>Open Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 moged-control font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <Scale className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Compare Methods</span>
                </button>
              </div>

              {/* Clean typographic curriculum proof strip */}
              <div className="mt-10 grid grid-cols-2 gap-5 border-t border-slate-800/80 pt-6 sm:grid-cols-3 sm:gap-6">
                <div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums whitespace-nowrap">
                    {summary.publishedChapters} / {summary.totalChapters}
                  </div>
                  <div className="mt-1 moged-support text-slate-400">Active &amp; Planned Chapters</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums whitespace-nowrap">
                    {summary.totalTopics}
                  </div>
                  <div className="mt-1 moged-support text-slate-400">Guided Study Topics</div>
                </div>
                <div className="col-span-2 sm:col-span-1 min-w-0">
                  <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                    Live FFT
                  </div>
                  <div className="mt-1 truncate moged-support text-slate-400" title={recentTopicTitle ?? 'Browser Signal Engine'}>
                    {recentTopicTitle ? `Resume: ${recentTopicTitle}` : 'Real-Time Signal Engine'}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right Interactive Signal Visualization */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <HeroSignalCanvas />
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Chapter Exploration (Expandable Curriculum Registry) */}
      <section className="border-b border-slate-800/80 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="moged-section-title text-white">
                Course Chapters: Communications Engineering
              </h2>
              <p className="mt-2 max-w-2xl moged-body text-slate-400">
                Chapters 1 to 4 teach signal analysis, radio modulation, and noise. Chapters 5 to 7 outline upcoming lessons on digital modulation, bit errors, and 5G networks.
              </p>
            </div>

            {/* Interactive Filter Tabs */}
            <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-900 p-1" role="group" aria-label="Filter chapters by status">
              {[
                { id: 'all', label: 'All Chapters' },
                { id: 'published', label: 'Available Now' },
                { id: 'planned', label: 'Coming Soon' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChapterFilter(tab.id as 'all' | ContentStatus)}
                  className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chapterFilter === tab.id
                      ? 'bg-slate-800 text-cyan-300 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {chapters.map((chapter) => {
              const isPublished = chapter.status === 'published';
              return (
                <article
                  key={chapter.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-6 transition-colors hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-center gap-2 moged-support text-slate-400">
                      <span className="font-mono font-medium text-cyan-400">
                        Chapter {chapter.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isPublished ? 'text-emerald-400' : 'text-amber-300'}>
                        {isPublished ? 'Available' : 'Planned'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{chapter.topicTitles.length} Topics</span>
                    </div>

                    <h3 className="mt-3 moged-card-title text-white">
                      {chapter.title}
                    </h3>
                    <p className="mt-2 moged-support text-slate-400">
                      {chapter.description}
                    </p>

                    <ul className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-4 moged-support text-slate-300">
                      {chapter.topicTitles.slice(0, 3).map((title) => (
                        <li key={title} className="truncate">
                          • {title}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 moged-control font-medium transition-colors cursor-pointer ${
                        isPublished
                          ? 'text-cyan-400 hover:text-cyan-300'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>{isPublished ? 'Open Chapter' : 'View Planned Outline'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Interactive Laboratory Introduction */}
      <section className="border-b border-slate-800/80 bg-[#080d1a] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="moged-control font-medium text-cyan-400">Interactive Simulation Workbench</p>
              <h2 className="mt-2 moged-section-title text-white">
                Four-Stage Signal Engineering Laboratory
              </h2>
              <p className="mt-3 moged-body text-slate-300">
                Change signal settings at every step of a communication link—nothing is pre-recorded. Watch right away how modulation strength, frequency bandwidth, receiver phase mismatch, and channel noise change your waveforms and spectra.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 moged-control font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  <span>Open Signal Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 moged-control font-medium text-cyan-300 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <span>Audio &amp; Video Lab</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  step: '01. Signal Source',
                  detail: 'Create sine, square, triangle, or pulse waves. Adjust amplitude, frequency, phase, DC offset, and number of harmonics.',
                },
                {
                  step: '02. Modulation & Receiver',
                  detail: 'Test Baseband, AM, DSB-SC, SSB, FM, and PM modulation paired with envelope, coherent, or frequency detectors.',
                },
                {
                  step: '03. Channel Noise & Echoes',
                  detail: 'Add Additive White Gaussian Noise (AWGN) at a chosen Signal-to-Noise Ratio (SNR), path loss, echo delay, and low-pass filtering.',
                },
                {
                  step: '04. Graphs & Measurements',
                  detail: 'Inspect live time-domain waves, Fast Fourier Transform (FFT) frequency peaks, I/Q phasor plots, and exact power or SNR readouts.',
                },
              ].map((panel) => (
                <div
                  key={panel.step}
                  className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
                >
                  <h3 className="moged-card-title text-white">{panel.step}</h3>
                  <p className="mt-2 moged-support text-slate-400">{panel.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Engineering Applications */}
      <section className="border-b border-slate-800/80 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="moged-section-title text-white">
                Real-World Engineering Systems
              </h2>
              <p className="mt-2 max-w-2xl moged-body text-slate-400">
                See how classroom equations power real satellite links, radar sensors, fiber-optic cables, and 5G wireless towers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="inline-flex min-h-[40px] items-center gap-1.5 moged-control font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer self-start"
            >
              <span>Explore All 6 Systems</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {engineeringApplications.slice(0, 4).map((app) => (
              <article
                key={app.id}
                className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1120] flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-900">
                  <ResilientImage
                    src={app.imageUrl}
                    alt={app.title}
                    fallbackTitle={app.domain}
                    className="h-full w-full"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="moged-support font-medium text-cyan-400">{app.domain}</div>
                    <h3 className="mt-1.5 moged-card-title text-white">
                      {app.title}
                    </h3>
                    <p className="mt-2 moged-support text-slate-400">{app.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('applications')}
                    className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 moged-control font-medium text-slate-200 hover:text-cyan-300 cursor-pointer"
                  >
                    <span>Explore System</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Future AI Tutor Architecture Preview (Milestone 5) */}
      <section className="border-b border-slate-800/80 bg-[#080d1a] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="flex items-center gap-2 moged-support font-medium text-violet-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Future Milestone · Study Tutor Architecture</span>
                </div>
                <h2 className="mt-3 moged-section-title text-white">
                  Course-Grounded Study Assistant (Planned)
                </h2>
                <p className="mt-3 moged-body text-slate-300">
                  Live AI tutoring is planned for a later stage. The platform already keeps a clean <code className="text-cyan-300">AITutorClient</code> connection point ready so a future tutor can read the exact equation and simulation values you are studying.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAiPayload((prev) => !prev)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 moged-control font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
                  >
                    <Cpu className="h-4 w-4 text-violet-400" aria-hidden="true" />
                    <span>{showAiPayload ? 'Hide Sample Context' : 'Preview Tutor Context'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 moged-control font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>Read Platform Guide</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="grid grid-cols-2 gap-3 moged-support">
                  {[
                    'Plain-Language Explanations',
                    'Step-by-Step Equation Help',
                    'Live Simulation Feedback',
                    'Course-Matched Practice Hints',
                  ].map((capability) => (
                    <div
                      key={capability}
                      className="rounded-lg border border-slate-800 bg-[#060913] p-4 text-slate-300"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {showAiPayload && (
              <div className="mt-6 border-t border-slate-800 pt-5">
                <div className="mb-2 moged-support font-mono text-slate-400">
                  Example study context built from the active simulation:
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#060913] p-4 font-mono text-[13px] text-cyan-200">
                  {JSON.stringify(sampleAiPayload, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Learning Roadmap */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="moged-section-title text-white">
                Platform Learning Roadmap
              </h2>
              <p className="mt-2 max-w-2xl moged-body text-slate-400">
                Each stage builds carefully from accurate continuous-wave physics toward digital modulation, error analysis, and adaptive practice.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="inline-flex min-h-[40px] items-center gap-1.5 moged-control font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer self-start"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Formulas &amp; Glossary</span>
            </button>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROADMAP_MILESTONES.map((ms) => (
              <div
                key={ms.number}
                className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
              >
                <div className="flex items-center justify-between moged-support">
                  <span className="font-mono font-semibold text-slate-400">
                    Stage {ms.number}
                  </span>
                  <span
                    className={`font-medium ${
                      ms.status === 'Active' ? 'text-cyan-400' : 'text-slate-400'
                    }`}
                  >
                    {ms.status}
                  </span>
                </div>
                <h3 className="mt-2 moged-card-title text-white">
                  {ms.title}
                </h3>
                <p className="mt-2 moged-support text-slate-400">{ms.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
