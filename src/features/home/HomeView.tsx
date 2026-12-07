import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  FlaskConical,
  Headphones,
  Layers,
  Library,
  Scale,
  Sparkles,
} from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { HeroSignalCanvas } from '../../components/visualizations/HeroSignalCanvas';
import { MogedLabLogoMark } from '../../components/ui/MogedLabLogo';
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

const EXPERIENCE_PREVIEWS: Array<{
  route: AppRoute;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  actionLabel: string;
  icon: typeof BookOpen;
  accent: string;
}> = [
  {
    route: 'chapters',
    title: 'Structured Engineering Chapters',
    subtitle: 'Chapters 1–4 Published · 5–7 Roadmap',
    description:
      'Step-by-step continuous-wave theory with exact KaTeX derivations, worked examples, and inline interactive widgets.',
    highlights: ['Signals & Fourier Spectra', 'AM, DSB-SC & Envelope', 'Angle Modulation & AWGN'],
    actionLabel: 'Browse Chapters',
    icon: BookOpen,
    accent: 'text-cyan-700 dark:text-cyan-400',
  },
  {
    route: 'laboratory',
    title: 'Interactive Signal Laboratory',
    subtitle: '4-Stage Live DSP Workbench',
    description:
      'Adjust source harmonics, modulation depth, carrier drift, and AWGN SNR while watching live oscilloscope, FFT, and I/Q traces.',
    highlights: ['Time-Domain Probe', 'Single-Sided FFT Analyzer', 'I/Q Phasor Constellation'],
    actionLabel: 'Open Signal Lab',
    icon: FlaskConical,
    accent: 'text-sky-700 dark:text-sky-400',
  },
  {
    route: 'media-lab',
    title: 'Real-World Media Lab',
    subtitle: 'Audio & Video Link Simulation',
    description:
      'Upload real audio clips or video sequences and inspect how sampling, DCT compression, modulation, noise, and recovery affect quality.',
    highlights: ['Plain-English Stage Guides', 'Side-by-Side Wave & A/B Listen', 'Live PSNR / SNR Telemetry'],
    actionLabel: 'Open Media Lab',
    icon: Headphones,
    accent: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    route: 'tradeoffs',
    title: 'Engineering Trade-off Lab',
    subtitle: 'Side-by-Side Link Comparison',
    description:
      'Compare competing modulation and filtering choices under identical channel SNR and bandwidth budgets.',
    highlights: ['AM vs DSB-SC vs FM', 'Synchronized Sweeps', 'Efficiency vs Noise Immunity'],
    actionLabel: 'Compare Schemes',
    icon: Scale,
    accent: 'text-amber-700 dark:text-amber-400',
  },
  {
    route: 'applications',
    title: 'Real-World System Architectures',
    subtitle: '6 Hardware Case Studies',
    description:
      'Connect classroom equations directly to deep-space links, phased-array radar, optical fiber, MIMO wireless, SDR, and broadcast radio.',
    highlights: ['Deep-Space Telemetry', 'Optical & MIMO Links', '1-Click Lab Simulation'],
    actionLabel: 'Explore Systems',
    icon: Compass,
    accent: 'text-violet-700 dark:text-violet-400',
  },
  {
    route: 'resources',
    title: 'Reference Library & Equations',
    subtitle: 'Curated Textbooks & Formula Sheet',
    description:
      'Open-access communications texts paired with verified KaTeX equations, variable units, assumptions, and direct links back to lessons.',
    highlights: ['Verified OER Textbooks', 'Copyable LaTeX & Units', 'Lesson & Lab Deep Links'],
    actionLabel: 'Open Resources',
    icon: Library,
    accent: 'text-cyan-700 dark:text-cyan-300',
  },
];

const ROADMAP_MILESTONES = [
  {
    number: '01',
    title: 'Foundation & Design',
    status: 'Active',
    summary: 'Modular curriculum registry, engineering workbench design, and clean simulation boundaries.',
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
  const [showAiCapabilitiesMobile, setShowAiCapabilitiesMobile] = useState(false);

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
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/80 bg-[radial-gradient(ellipse_at_top_left,_rgba(2,132,199,0.10),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(37,99,235,0.07),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(6,182,212,0.14),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(59,130,246,0.10),_transparent_50%)] py-6 sm:py-12 xl:py-16">
        <div className="moged-container">
          <div className="grid items-center gap-6 sm:gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Brand Identity & Action Column */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-center lg:col-span-6 min-w-0"
            >
              {/* Compact Official MogedLab Brand Presentation */}
              <div className="flex items-center gap-3 sm:gap-3.5">
                <MogedLabLogoMark size="lg" />
                <div className="min-w-0">
                  <div className="font-display text-lg sm:text-[21px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                    Moged<span className="text-cyan-700 dark:text-cyan-400">Lab</span>{' '}
                    <span className="font-semibold text-cyan-700/90 dark:text-cyan-300/90">(ሞገድ)</span>
                  </div>
                  <p className="mt-0.5 text-xs sm:text-sm font-medium italic text-slate-500 dark:text-slate-400">
                    Communications Engineering Studio
                  </p>
                </div>
              </div>

              <h1 className="headline-balance mt-4 sm:mt-5 font-display text-[25px] leading-[1.15] font-bold tracking-tight text-slate-900 dark:text-white sm:text-[38px] lg:text-[42px] xl:text-[44px]">
                Understand the theory. Visualize the science. Master the wave.
              </h1>

              {/* Primary & Secondary Action Buttons */}
              <div className="mt-5 sm:mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
                  className="inline-flex min-h-[46px] sm:min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-700 text-white hover:bg-cyan-600 dark:bg-cyan-500 px-6 py-2.5 sm:py-3 text-[15px] sm:text-base font-semibold dark:text-slate-950 transition-colors dark:hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500 dark:focus-visible:outline-cyan-300 cursor-pointer"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
                <div className="grid grid-cols-3 gap-2 sm:contents">
                  <button
                    type="button"
                    onClick={() => onNavigate('laboratory')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-cyan-600/60 hover:text-cyan-800 shadow-2xs dark:shadow-none dark:border-slate-700 dark:bg-slate-900/80 px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-slate-100 transition-colors dark:hover:border-cyan-500/60 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <FlaskConical className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">Signal Lab</span>
                    <span className="hidden sm:inline">Open Laboratory</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('media-lab')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-emerald-600/60 hover:text-emerald-800 shadow-2xs dark:shadow-none dark:border-slate-700 dark:bg-slate-900/80 px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-slate-100 transition-colors dark:hover:border-emerald-500/60 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <Activity className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Media Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tradeoffs')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-amber-600/60 hover:text-amber-800 shadow-2xs dark:shadow-none dark:border-slate-700 dark:bg-slate-900/80 px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-slate-100 transition-colors dark:hover:border-amber-500/60 dark:hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    <Scale className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">Trade-offs</span>
                    <span className="hidden sm:inline">Trade-off Lab</span>
                  </button>
                </div>
              </div>

              {/* Clean typographic curriculum proof strip */}
              <div className="mt-6 sm:mt-10 grid grid-cols-3 gap-3 sm:gap-6 border-t border-slate-200 dark:border-slate-800/80 pt-4 sm:pt-6">
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {summary.publishedChapters} / {summary.totalChapters}
                  </div>
                  <div className="mt-0.5 sm:mt-1 text-xs sm:text-[15px] text-slate-600 dark:text-slate-400">Chapters</div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                    {summary.totalTopics}
                  </div>
                  <div className="mt-0.5 sm:mt-1 text-xs sm:text-[15px] text-slate-600 dark:text-slate-400">ECE Topics</div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-cyan-700 dark:text-cyan-300 tabular-nums whitespace-nowrap">
                    Real FFT
                  </div>
                  <div className="mt-0.5 sm:mt-1 truncate text-xs sm:text-[15px] text-slate-600 dark:text-slate-400" title={recentTopicTitle ?? 'Live DSP Engine'}>
                    {recentTopicTitle ? `Resume: ${recentTopicTitle}` : 'Live DSP Engine'}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Right Interactive Signal Visualization */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 min-w-0"
            >
              <HeroSignalCanvas />
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Learning Experience Previews */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#080d1a] py-10 sm:py-16">
        <div className="moged-container">
          <div className="max-w-3xl">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">Platform Workbenches</p>
              <span className="md:hidden font-mono text-[11px] text-slate-500 dark:text-slate-400">Swipe cards →</span>
            </div>
            <h2 className="mt-1.5 sm:mt-2 font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
              One Connected Learning Ecosystem
            </h2>
            <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
              Every formula in your textbook links directly to an oscilloscope, a spectrum analyzer, or a real audio and video transmission link so theory and intuition grow together.
            </p>
          </div>

          <div className="mt-5 sm:mt-8 flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:grid md:gap-6 md:grid-cols-2 xl:grid-cols-3 md:overflow-visible">
            {EXPERIENCE_PREVIEWS.map((preview) => {
              const Icon = preview.icon;
              return (
                <article
                  key={preview.route}
                  className="flex w-[82vw] max-w-[305px] shrink-0 snap-start md:w-auto md:max-w-none flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4.5 sm:p-6 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">{preview.subtitle}</p>
                        <h3 className="mt-1 font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                          {preview.title}
                        </h3>
                      </div>
                      <span className="inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#060913]">
                        <Icon className={`h-4.5 w-4.5 sm:h-5 sm:w-5 ${preview.accent}`} aria-hidden="true" />
                      </span>
                    </div>

                    <p className="mt-2.5 sm:mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                      {preview.description}
                    </p>

                    <ul className="mt-3 sm:mt-4 space-y-1.5 sm:space-y-2 border-t border-slate-200 dark:border-slate-800/80 pt-3 sm:pt-4 text-xs sm:text-[15px] text-slate-700 dark:text-slate-300">
                      {preview.highlights.map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-cyan-600 dark:bg-cyan-400 shrink-0" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 sm:mt-6 pt-1 sm:pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(preview.route)}
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-base font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                    >
                      <span>{preview.actionLabel}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Chapter Exploration (Expandable Curriculum Registry) */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 py-10 sm:py-16">
        <div className="moged-container">
          <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
                  Course Curriculum: Digital Communications
                </h2>
              </div>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
                Chapters 1–4 teach continuous-wave signal analysis, Fourier spectra, modulation, and noise; Chapters 5–7 chart the roadmap into digital constellations and modern wireless links.
              </p>
            </div>

            {/* Interactive Filter Tabs */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <div className="inline-flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1 max-w-full" role="group" aria-label="Filter chapters by status">
                {[
                  { id: 'all', label: 'All Chapters' },
                  { id: 'published', label: 'Published' },
                  { id: 'planned', label: 'Planned' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChapterFilter(tab.id as 'all' | ContentStatus)}
                    className={`min-h-[44px] sm:min-h-[38px] rounded-md px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      chapterFilter === tab.id
                        ? 'bg-white text-cyan-800 shadow-2xs dark:bg-slate-800 dark:text-cyan-300 dark:shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="md:hidden font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8 flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:grid md:gap-6 md:grid-cols-2 xl:grid-cols-3 md:overflow-visible">
            {chapters.map((chapter) => {
              const isPublished = chapter.status === 'published';
              return (
                <article
                  key={chapter.id}
                  className="flex w-[82vw] max-w-[305px] shrink-0 snap-start md:w-auto md:max-w-none flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4.5 sm:p-6 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        Chapter {chapter.number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isPublished ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-slate-500 dark:text-slate-400'}>
                        {isPublished ? 'Available' : 'Planned'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{chapter.topicTitles.length} Topics</span>
                    </div>

                    <h3 className="mt-2 sm:mt-3 font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                      {chapter.title}
                    </h3>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3 md:line-clamp-none">
                      {chapter.description}
                    </p>

                    <ul className="mt-3 sm:mt-4 space-y-1.5 sm:space-y-2 border-t border-slate-200 dark:border-slate-800/80 pt-3 sm:pt-4 text-xs sm:text-[15px] text-slate-700 dark:text-slate-300">
                      {chapter.topicTitles.slice(0, 3).map((title) => (
                        <li key={title} className="truncate">
                          • {title}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 sm:mt-6 pt-1 sm:pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                      className={`inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
                        isPublished
                          ? 'text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300'
                          : 'text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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

      {/* 4. Interactive Laboratory Introduction */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#080d1a] py-10 sm:py-16">
        <div className="moged-container">
          <div className="grid items-center gap-6 sm:gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">Interactive Simulation Workbench</p>
              <h2 className="mt-1.5 sm:mt-2 font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
                Four-Stage Signal Engineering Laboratory
              </h2>
              <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
                Configure real DSP parameters across every stage of a communication link—never pre-recorded curves. Observe how modulation depth, Carson bandwidth, local oscillator phase offsets, and AWGN noise transform time, frequency, and I/Q plots instantaneously.
              </p>
              <div className="mt-5 sm:mt-7 grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 sm:px-5 py-2.5 text-xs sm:text-base font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer whitespace-nowrap"
                >
                  <FlaskConical className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Signal Lab</span>
                  <span className="hidden sm:inline">Launch Signal Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white text-cyan-800 hover:border-cyan-600/50 hover:text-cyan-900 shadow-2xs dark:shadow-none dark:border-slate-700 dark:bg-slate-900 px-3 sm:px-5 py-2.5 text-xs sm:text-base font-medium dark:text-cyan-300 transition-colors dark:hover:border-cyan-500/50 dark:hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <span>Open Media Lab</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:gap-5 sm:grid-cols-2 sm:overflow-visible lg:col-span-7">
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
                  className="w-[78vw] max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-6"
                >
                  <h3 className="font-display text-base sm:text-[19px] font-semibold text-slate-900 dark:text-white">{panel.step}</h3>
                  <p className="mt-2 text-xs sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">{panel.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Engineering Applications */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 py-10 sm:py-16">
        <div className="moged-container">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
                Real-World Engineering Applications
              </h2>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
                Connect classroom Fourier transforms and modulation equations directly to physical aerospace, optical, radar, and wireless communication hardware.
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('applications')}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-base font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer self-start shrink-0 whitespace-nowrap"
              >
                <span>Explore All 6 Systems</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="sm:hidden font-mono text-[11px] text-slate-500 dark:text-slate-400">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8 flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:gap-6 sm:grid-cols-2 xl:grid-cols-4 sm:overflow-visible">
            {engineeringApplications.slice(0, 4).map((app) => (
              <article
                key={app.id}
                className="w-[78vw] max-w-[295px] shrink-0 snap-start sm:w-auto sm:max-w-none overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] flex flex-col"
              >
                <div className="aspect-[16/9] sm:aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                  <ResilientImage
                    src={app.imageUrl}
                    alt={app.title}
                    fallbackTitle={app.domain}
                    className="h-full w-full"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
                  <div>
                    <div className="text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-400">{app.domain}</div>
                    <h3 className="mt-1 sm:mt-1.5 font-display text-base sm:text-[19px] font-semibold text-slate-900 dark:text-white leading-snug">
                      {app.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3 sm:line-clamp-none">
                      {app.summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('applications')}
                    className="mt-4 sm:mt-5 inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-[15px] font-semibold text-slate-800 hover:text-cyan-700 dark:text-slate-200 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    <span>Inspect Architecture</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Future AI Tutor Architecture Preview */}
      <section className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/80 dark:bg-[#080d1a] py-10 sm:py-16">
        <div className="moged-container">
          <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8 lg:p-10">
            <div className="grid gap-5 sm:gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-violet-700 dark:text-violet-300">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Milestone 5 Preview · Architecture Ready</span>
                </div>
                <h2 className="mt-2 sm:mt-3 font-display text-xl sm:text-[30px] font-bold text-slate-900 dark:text-white leading-snug">
                  AI Engineering Tutor — Grounded in Exact Equations
                </h2>
                <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-300">
                  Live LLM inference is scheduled for Milestone 5. MogedLab already isolates a provider-independent <code className="text-cyan-700 dark:text-cyan-300">AITutorClient</code> boundary that packages active chapter equations and live simulation measurements without placing API keys in frontend code.
                </p>
                <div className="mt-4 sm:mt-6 flex flex-wrap gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={() => setShowAiPayload((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-800 hover:border-cyan-600/50 hover:text-cyan-800 dark:border-slate-700 dark:bg-slate-900 px-3.5 sm:px-4.5 py-2 text-xs sm:text-[15px] font-medium dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    <Cpu className="h-4 w-4 text-violet-700 dark:text-violet-400" aria-hidden="true" />
                    <span>{showAiPayload ? 'Hide Context Payload' : 'Inspect AI Context Payload'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 sm:px-4.5 py-2 text-xs sm:text-[15px] font-medium text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer"
                  >
                    <Layers className="h-4 w-4" aria-hidden="true" />
                    <span>Read Expansion &amp; AI Docs</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <button
                  type="button"
                  onClick={() => setShowAiCapabilitiesMobile((prev) => !prev)}
                  aria-expanded={showAiCapabilitiesMobile}
                  className="flex md:hidden min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 dark:border-slate-800 dark:bg-[#060913] dark:text-slate-200 cursor-pointer"
                >
                  <span>Planned AI Capabilities (4)</span>
                  {showAiCapabilitiesMobile ? (
                    <ChevronUp className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                  )}
                </button>
                <div
                  className={`${
                    showAiCapabilitiesMobile ? 'mt-3 grid' : 'hidden md:grid'
                  } grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 text-sm sm:text-[15px]`}
                >
                  {[
                    'Multi-level Concept Explanations',
                    'Step-by-Step Equation Breakdown',
                    'Live Simulation Parameter Diagnosis',
                    'Course-Grounded Practice Hints',
                  ].map((capability) => (
                    <div
                      key={capability}
                      className="rounded-xl border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#060913] p-3.5 sm:p-4 dark:text-slate-200"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {showAiPayload && (
              <div className="mt-5 sm:mt-6 border-t border-slate-200 dark:border-slate-800 pt-4 sm:pt-5">
                <div className="mb-2 text-xs sm:text-sm font-mono text-slate-600 dark:text-slate-400">
                  Sample grounded context generated by aiTutorService.buildContextPayload():
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-[#060913] p-3.5 sm:p-4 font-mono text-xs sm:text-sm dark:text-cyan-200">
                  {JSON.stringify(sampleAiPayload, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7. Learning Roadmap */}
      <section className="py-10 sm:py-16">
        <div className="moged-container">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
                Platform Development Roadmap
              </h2>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] text-slate-700 dark:text-slate-300">
                Progressive milestone delivery ensuring mathematical rigor before expanding into digital constellations, AI tutoring, and adaptive assessments.
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-base font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer self-start shrink-0 whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Reference Library &amp; Equations</span>
              </button>
              <span className="sm:hidden font-mono text-[11px] text-slate-500 dark:text-slate-400">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8 flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 no-scrollbar sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:gap-5 sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible">
            {ROADMAP_MILESTONES.map((ms) => (
              <div
                key={ms.number}
                className="w-[78vw] max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4.5 sm:p-6"
              >
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
                    Milestone {ms.number}
                  </span>
                  <span
                    className={`font-semibold ${
                      ms.status === 'Active' ? 'text-cyan-700 dark:text-cyan-400' : 'text-slate-500'
                    }`}
                  >
                    {ms.status}
                  </span>
                </div>
                <h3 className="mt-2 sm:mt-2.5 font-display text-base sm:text-[19px] font-semibold text-slate-900 dark:text-white">
                  {ms.title}
                </h3>
                <p className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{ms.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
