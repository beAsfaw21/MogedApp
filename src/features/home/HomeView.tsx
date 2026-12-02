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
    title: 'Foundation & Design',
    status: 'Active',
    summary: 'Modular curriculum registry, design system, interactive hero, and AI boundary architecture.',
  },
  {
    number: '02',
    title: 'Chapter 1 Signal Lab',
    status: 'Active',
    summary: 'Sine, square, triangle, pulse generators, Fourier series, Gibbs overshoot, Hilbert, and I/Q.',
  },
  {
    number: '03',
    title: 'Chapters 2–4 Systems',
    status: 'Active',
    summary: 'AM, DSB-SC, FM/PM modulation, Carson’s rule, AWGN channel impairments, and SNR metrics.',
  },
  {
    number: '04',
    title: 'Chapters 5–7 & Subjects',
    status: 'Planned',
    summary: 'PCM, ASK/FSK/PSK/QAM constellations, matched filters, BER curves, OFDM, and 5G MIMO.',
  },
  {
    number: '05',
    title: 'Context-Aware AI Tutor',
    status: 'Planned',
    summary: 'Server-proxied tutoring grounded in approved equations and live simulation parameters.',
  },
  {
    number: '06',
    title: 'Learning Intelligence',
    status: 'Planned',
    summary: 'Saved laboratory experiments, adaptive assessments, and multi-subject progress analytics.',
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
      userPrompt: 'Why does increasing AM modulation index above 1.0 distort envelope recovery?',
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
              <p className="text-sm font-medium text-cyan-400">
                MogedLab (ሞገድ) <span className="mx-2 text-slate-600" aria-hidden="true">·</span> Digital Communications &amp; Signal Engineering
              </p>

              <h1 className="headline-balance mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                Understand the theory. Visualize the science. Master the wave.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                ሞገድ means wave. Explore Fourier harmonics, Gibbs ringing, Hilbert analytic envelopes, AM/FM modulation, and AWGN noise through mathematically exact simulations built for Electrical and Computer Engineering students.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 cursor-pointer"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>Open Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <Scale className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Trade-off Lab</span>
                </button>
              </div>

              {/* Clean typographic curriculum proof strip */}
              <div className="mt-10 grid grid-cols-2 gap-5 border-t border-slate-800/80 pt-6 sm:grid-cols-3 sm:gap-6">
                <div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums whitespace-nowrap">
                    {summary.publishedChapters} / {summary.totalChapters}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">Active &amp; Planned Chapters</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums whitespace-nowrap">
                    {summary.totalTopics}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">Structured ECE Topics</div>
                </div>
                <div className="col-span-2 sm:col-span-1 min-w-0">
                  <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums whitespace-nowrap">
                    Real FFT
                  </div>
                  <div className="mt-1 truncate text-xs text-slate-400" title={recentTopicTitle ?? 'Browser DSP Engine'}>
                    {recentTopicTitle ? `Resume: ${recentTopicTitle}` : 'Browser DSP Engine'}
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
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Course Curriculum: Digital Communications
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
                Built on a modular chapter registry. Chapters 1–4 cover core continuous-wave signal analysis, modulation, and noise; Chapters 5–7 prepare the path for digital constellations and 5G networks.
              </p>
            </div>

            {/* Interactive Filter Tabs */}
            <div className="inline-flex items-center gap-1 self-start rounded-lg bg-slate-900 p-1" role="group" aria-label="Filter chapters by status">
              {[
                { id: 'all', label: 'All Chapters' },
                { id: 'published', label: 'Published' },
                { id: 'planned', label: 'Planned' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChapterFilter(tab.id as 'all' | ContentStatus)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-medium text-cyan-400">
                        Chapter {chapter.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isPublished ? 'text-emerald-400' : 'text-slate-400'}>
                        {isPublished ? 'Available' : 'Planned'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{chapter.topicTitles.length} Topics</span>
                    </div>

                    <h3 className="mt-3 font-display text-lg font-semibold text-white">
                      {chapter.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {chapter.description}
                    </p>

                    <ul className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-4 text-xs text-slate-300">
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
                      className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer ${
                        isPublished
                          ? 'text-cyan-400 hover:text-cyan-300'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>{isPublished ? 'Explore Chapter' : 'View Planned Syllabus'}</span>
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
              <p className="text-sm font-medium text-cyan-400">Interactive Simulation Workbench</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                Four-Stage Signal Engineering Laboratory
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Configure real DSP parameters across every stage of a communication link—never pre-recorded curves. Observe how modulation depth, Carson bandwidth, local oscillator phase offsets, and AWGN noise transform time, frequency, and I/Q plots instantaneously.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  <span>Launch Signal Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-cyan-300 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  <span>Real-World Media Lab</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  step: '01. Input / Source',
                  detail: 'Sine, square, triangle, and variable duty-cycle pulse generators with amplitude, frequency, phase, DC offset, and harmonic count controls.',
                },
                {
                  step: '02. Transmitter & Receiver',
                  detail: 'Baseband, Conventional AM, DSB-SC, FM, and PM modulators paired with envelope, coherent (with LO phase error), and quadrature FM detectors.',
                },
                {
                  step: '03. Channel Impairments',
                  detail: 'Calibrated Box-Muller AWGN injection by target SNR (dB), signal attenuation, multipath echo delay, and frequency-domain low-pass filtering.',
                },
                {
                  step: '04. Displays & Measurements',
                  detail: 'Multi-trace oscilloscope with crosshair probe, single-sided FFT analyzer, I/Q complex envelope diagram, and exact power/SNR telemetry.',
                },
              ].map((panel) => (
                <div
                  key={panel.step}
                  className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
                >
                  <h3 className="font-display text-base font-semibold text-white">{panel.step}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{panel.detail}</p>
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
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Real-World Engineering Applications
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
                Connect classroom Fourier transforms and modulation equations directly to physical aerospace, optical, radar, and wireless communication hardware.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('applications')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer self-start"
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
                    <div className="text-xs font-medium text-cyan-400">{app.domain}</div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-white">
                      {app.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{app.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('applications')}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-slate-200 hover:text-cyan-300 cursor-pointer"
                  >
                    <span>Inspect Architecture</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                <div className="flex items-center gap-2 text-xs font-medium text-violet-300">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Milestone 5 Preview · Architecture Ready · Live AI Deferred</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-white">
                  AI Engineering Tutor — Designed In, Not Bolted On
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Live LLM inference is intentionally scheduled for Milestone 5. Today, MogedLab already isolates a provider-independent <code className="text-cyan-300">AITutorClient</code> boundary that packages active chapter equations and real-time simulation measurements without placing API keys in frontend code.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAiPayload((prev) => !prev)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
                  >
                    <Cpu className="h-4 w-4 text-violet-400" aria-hidden="true" />
                    <span>{showAiPayload ? 'Hide Context Payload' : 'Inspect AI Context Payload'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>Read Expansion &amp; AI Docs</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  {[
                    'Multi-level Concept Explanations',
                    'Step-by-Step Equation Breakdown',
                    'Live Simulation Parameter Diagnosis',
                    'Course-Grounded Practice Hints',
                  ].map((capability) => (
                    <div
                      key={capability}
                      className="rounded-lg border border-slate-800 bg-[#060913] p-3.5 text-slate-300"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {showAiPayload && (
              <div className="mt-6 border-t border-slate-800 pt-5">
                <div className="mb-2 text-xs font-mono text-slate-400">
                  Sample grounded context generated by aiTutorService.buildContextPayload():
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#060913] p-4 font-mono text-xs text-cyan-200">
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
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Platform Development Roadmap
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">
                Progressive milestone delivery ensuring scientific accuracy before expanding into digital constellations, AI tutoring, and adaptive assessments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resources')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer self-start"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Formula Sheet &amp; Glossary</span>
            </button>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROADMAP_MILESTONES.map((ms) => (
              <div
                key={ms.number}
                className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-400">
                    Milestone {ms.number}
                  </span>
                  <span
                    className={`font-medium ${
                      ms.status === 'Active' ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  >
                    {ms.status}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-white">
                  {ms.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{ms.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
