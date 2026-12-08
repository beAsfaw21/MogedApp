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
import { HorizontalCarousel } from '../../components/ui/HorizontalCarousel';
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
    accent: 'text-[#066d78] dark:text-[#47d3d5]',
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
    accent: 'text-sky-700 dark:text-[#6fa8ff]',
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
    accent: 'text-emerald-700 dark:text-[#3dd6a3]',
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
    accent: 'text-amber-700 dark:text-[#f5b041]',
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
    accent: 'text-violet-700 dark:text-[#a59bf8]',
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
    accent: 'text-[#066d78] dark:text-[#47d3d5]',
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
      <section className="relative overflow-hidden border-b border-[var(--ml-border)] ml-desktop-grid-bg bg-[radial-gradient(ellipse_at_top_left,_rgba(8,127,140,0.08),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(85,86,184,0.07),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(53,198,200,0.08),_transparent_52%),radial-gradient(ellipse_at_bottom_right,_rgba(145,133,246,0.07),_transparent_50%)] py-8 sm:py-12 xl:py-16">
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
                  <div className="font-display text-lg sm:text-[21px] font-bold tracking-tight text-[var(--ml-text-primary)] leading-tight">
                    Moged<span className="text-[var(--ml-accent-text)]">Lab</span>{' '}
                    <span className="font-semibold text-[var(--ml-accent-text)] opacity-90">(ሞገድ)</span>
                  </div>
                  <p className="mt-0.5 text-xs sm:text-sm font-medium italic text-[var(--ml-text-muted)]">
                    Communications Engineering Studio
                  </p>
                </div>
              </div>

              <h1 className="headline-balance mt-4 sm:mt-5 font-display text-[25px] leading-[1.15] font-bold tracking-tight text-[var(--ml-text-primary)] sm:text-[38px] lg:text-[42px] xl:text-[44px]">
                Understand the theory. Visualize the science. Master the wave.
              </h1>

              {/* Primary & Secondary Action Buttons */}
              <div className="mt-5 sm:mt-7 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
                  className="inline-flex min-h-[46px] sm:min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg ml-btn-primary px-6 py-2.5 sm:py-3 text-[15px] sm:text-base font-semibold shadow-sm dark:shadow-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] cursor-pointer"
                >
                  <span>Start Learning</span>
                  <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
                <div className="grid grid-cols-3 gap-2 sm:contents">
                  <button
                    type="button"
                    onClick={() => onNavigate('laboratory')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border ml-card border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] hover:border-[#087f8c]/65 hover:text-[#066974] dark:border-[#303945] dark:bg-[#202833] px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-[#d4dce6] transition-colors dark:hover:border-[#35c6c8]/55 dark:hover:text-[#f1f4f8] cursor-pointer whitespace-nowrap"
                  >
                    <FlaskConical className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">Signal Lab</span>
                    <span className="hidden sm:inline">Open Laboratory</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('media-lab')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border ml-card border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] hover:border-emerald-600/60 hover:text-emerald-800 dark:border-[#303945] dark:bg-[#202833] px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-[#d4dce6] transition-colors dark:hover:border-[#3dd6a3]/55 dark:hover:text-[#f1f4f8] cursor-pointer whitespace-nowrap"
                  >
                    <Activity className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-emerald-700 dark:text-[#3dd6a3] shrink-0" aria-hidden="true" />
                    <span>Media Lab</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tradeoffs')}
                    className="inline-flex min-h-[44px] sm:min-h-[48px] items-center justify-center gap-1.5 sm:gap-2 rounded-lg border ml-card border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] hover:border-[#5556b8]/65 hover:text-[#4647a3] dark:border-[#303945] dark:bg-[#202833] px-2 sm:px-5 py-2 sm:py-3 text-xs sm:text-base font-medium dark:text-[#d4dce6] transition-colors dark:hover:border-[#9185f6]/55 dark:hover:text-[#f1f4f8] cursor-pointer whitespace-nowrap"
                  >
                    <Scale className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-[var(--ml-indigo-text)] dark:text-[#a59bf8] shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">Trade-offs</span>
                    <span className="hidden sm:inline">Trade-off Lab</span>
                  </button>
                </div>
              </div>

              {/* Clean typographic curriculum proof strip */}
              <div className="mt-6 sm:mt-10 grid grid-cols-3 gap-3 sm:gap-6 border-t border-[var(--ml-border)] pt-4 sm:pt-6">
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-[var(--ml-text-primary)] tabular-nums whitespace-nowrap">
                    {summary.publishedChapters} / {summary.totalChapters}
                  </div>
                  <div className="mt-0.5 sm:mt-1 text-xs sm:text-[15px] text-[var(--ml-text-muted)]">Chapters</div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-[var(--ml-text-primary)] tabular-nums whitespace-nowrap">
                    {summary.totalTopics}
                  </div>
                  <div className="mt-0.5 sm:mt-1 text-xs sm:text-[15px] text-[var(--ml-text-muted)]">ECE Topics</div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-lg sm:text-3xl font-bold text-[var(--ml-accent-text)] tabular-nums whitespace-nowrap">
                    Real FFT
                  </div>
                  <div className="mt-0.5 sm:mt-1 truncate text-xs sm:text-[15px] text-[var(--ml-text-muted)]" title={recentTopicTitle ?? 'Live DSP Engine'}>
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
      <section className="border-b border-[var(--ml-border)] ml-section-alt py-10 sm:py-16">
        <div className="moged-container">
          <div className="max-w-3xl">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs sm:text-[15px] font-medium text-[var(--ml-accent-text)]">Platform Workbenches</p>
              <span className="md:hidden font-mono text-[11px] text-[var(--ml-text-muted)]">Swipe cards →</span>
            </div>
            <h2 className="mt-1.5 sm:mt-2 font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-[var(--ml-text-primary)]">
              One Connected Learning Ecosystem
            </h2>
            <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-[var(--ml-text-body)]">
              Every formula in your textbook links directly to an oscilloscope, a spectrum analyzer, or a real audio and video transmission link so theory and intuition grow together.
            </p>
          </div>

          <div className="mt-5 sm:mt-8">
            <HorizontalCarousel
              ariaLabel="Platform workbenches"
              mobileLayout="horizontal-strip"
              hintLabel={`${EXPERIENCE_PREVIEWS.length} workbenches`}
            >
              {EXPERIENCE_PREVIEWS.map((preview) => {
                const Icon = preview.icon;
                return (
                  <article
                    key={preview.route}
                    className="flex w-[82vw] max-w-[305px] shrink-0 snap-start md:w-[335px] lg:w-[355px] xl:w-[370px] md:max-w-none flex-col justify-between rounded-2xl border ml-card p-4.5 sm:p-6 transition-[border-color,transform,box-shadow] duration-200 hover:border-[#087f8c]/55 md:hover:-translate-y-0.5 dark:hover:translate-y-0 dark:hover:border-[var(--ml-border-strong)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3 sm:gap-4">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-[var(--ml-text-muted)]">{preview.subtitle}</p>
                          <h3 className="mt-1 font-display text-lg sm:text-xl font-semibold text-[var(--ml-text-primary)] leading-snug">
                            {preview.title}
                          </h3>
                        </div>
                        <span className="inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border ml-panel">
                          <Icon className={`h-4.5 w-4.5 sm:h-5 sm:w-5 ${preview.accent}`} aria-hidden="true" />
                        </span>
                      </div>

                      <p className="mt-2.5 sm:mt-3 text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">
                        {preview.description}
                      </p>

                      <ul className="mt-3 sm:mt-4 space-y-1.5 sm:space-y-2 border-t border-[var(--ml-border)] pt-3 sm:pt-4 text-xs sm:text-[15px] text-[var(--ml-text-body)]">
                        {preview.highlights.map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ml-accent)] shrink-0" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 sm:mt-6 pt-1 sm:pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate(preview.route)}
                        className="inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#5fe0e2] transition-colors cursor-pointer"
                      >
                        <span>{preview.actionLabel}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </HorizontalCarousel>
          </div>
        </div>
      </section>

      {/* 3. Chapter Exploration (Expandable Curriculum Registry) */}
      <section className="border-b border-[var(--ml-border)] py-10 sm:py-16">
        <div className="moged-container">
          <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-[var(--ml-text-primary)]">
                  Course Curriculum: Digital Communications
                </h2>
              </div>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-[var(--ml-text-body)]">
                Chapters 1–4 teach continuous-wave signal analysis, Fourier spectra, modulation, and noise; Chapters 5–7 chart the roadmap into digital constellations and modern wireless links.
              </p>
            </div>

            {/* Interactive Filter Tabs */}
            <div className="flex items-center justify-between gap-3 shrink-0">
              <div className="inline-flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border ml-panel p-1 max-w-full dark:border-[#303945] dark:bg-[#1c222b]" role="group" aria-label="Filter chapters by status">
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
                        ? 'bg-white text-[var(--ml-accent-text)] shadow-2xs ring-1 ring-[var(--ml-border)] dark:bg-[#2a3340] dark:text-[#47d3d5] dark:ring-[#3e4856] dark:shadow-none'
                        : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] dark:text-[#8793a3] dark:hover:text-[#f1f4f8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="md:hidden font-mono text-[11px] text-[var(--ml-text-muted)] shrink-0">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8">
            <HorizontalCarousel
              ariaLabel="Course curriculum chapters"
              mobileLayout="horizontal-strip"
              recalcKey={`${chapterFilter}-${chapters.length}`}
              hintLabel={`${chapters.length} chapters`}
            >
              {chapters.map((chapter) => {
                const isPublished = chapter.status === 'published';
                return (
                  <article
                    key={chapter.id}
                    className="flex w-[82vw] max-w-[305px] shrink-0 snap-start md:w-[335px] lg:w-[355px] xl:w-[370px] md:max-w-none flex-col justify-between rounded-2xl border ml-card p-4.5 sm:p-6 transition-[border-color,transform] duration-200 hover:border-[#087f8c]/55 md:hover:-translate-y-0.5 dark:hover:translate-y-0 dark:hover:border-[var(--ml-border-strong)]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">
                          Chapter {chapter.number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={isPublished ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-[var(--ml-text-muted)]'}>
                          {isPublished ? 'Available' : 'Planned'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{chapter.topicTitles.length} Topics</span>
                      </div>

                      <h3 className="mt-2 sm:mt-3 font-display text-lg sm:text-xl font-semibold text-[var(--ml-text-primary)] leading-snug">
                        {chapter.title}
                      </h3>
                      <p className="mt-2 text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)] line-clamp-3 md:line-clamp-none">
                        {chapter.description}
                      </p>

                      <ul className="mt-3 sm:mt-4 space-y-1.5 sm:space-y-2 border-t border-[var(--ml-border)] pt-3 sm:pt-4 text-xs sm:text-[15px] text-[var(--ml-text-body)]">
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
                            ? 'text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#5fe0e2]'
                            : 'text-[var(--ml-text-secondary)] hover:text-[var(--ml-text-primary)]'
                        }`}
                      >
                        <span>{isPublished ? 'Explore Chapter' : 'View Planned Syllabus'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </HorizontalCarousel>
          </div>
        </div>
      </section>

      {/* 4. Interactive Laboratory Introduction */}
      <section className="border-b border-[var(--ml-border)] ml-section-alt py-10 sm:py-16">
        <div className="moged-container">
          <div className="grid items-center gap-6 sm:gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs sm:text-[15px] font-medium text-[var(--ml-indigo-text)] dark:text-[#a59bf8]">Interactive Simulation Workbench</p>
              <h2 className="mt-1.5 sm:mt-2 font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-[var(--ml-text-primary)]">
                Four-Stage Signal Engineering Laboratory
              </h2>
              <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-[var(--ml-text-body)]">
                Configure real DSP parameters across every stage of a communication link—never pre-recorded curves. Observe how modulation depth, Carson bandwidth, local oscillator phase offsets, and AWGN noise transform time, frequency, and I/Q plots instantaneously.
              </p>
              <div className="mt-5 sm:mt-7 grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg ml-btn-indigo px-3 sm:px-5 py-2.5 text-xs sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FlaskConical className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Signal Lab</span>
                  <span className="hidden sm:inline">Launch Signal Laboratory</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border ml-card border-[var(--ml-border-strong)] text-[var(--ml-accent-text)] hover:border-[#087f8c]/60 dark:border-[#303945] dark:bg-[#202833] px-3 sm:px-5 py-2.5 text-xs sm:text-base font-medium dark:text-[#d4dce6] transition-colors dark:hover:border-[#35c6c8]/50 dark:hover:text-[#f1f4f8] cursor-pointer whitespace-nowrap"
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
                  className="w-[78vw] max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none rounded-2xl border ml-card p-4 sm:p-6"
                >
                  <h3 className="font-display text-base sm:text-[19px] font-semibold text-[var(--ml-text-primary)]">{panel.step}</h3>
                  <p className="mt-2 text-xs sm:text-base leading-relaxed text-[var(--ml-text-body)]">{panel.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Engineering Applications */}
      <section className="border-b border-[var(--ml-border)] py-10 sm:py-16">
        <div className="moged-container">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-[var(--ml-text-primary)]">
                Real-World Engineering Applications
              </h2>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-[var(--ml-text-body)]">
                Connect classroom Fourier transforms and modulation equations directly to physical aerospace, optical, radar, and wireless communication hardware.
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('applications')}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#5fe0e2] cursor-pointer self-start shrink-0 whitespace-nowrap"
              >
                <span>Explore All 6 Systems</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="sm:hidden font-mono text-[11px] text-[var(--ml-text-muted)]">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8">
            <HorizontalCarousel
              ariaLabel="Real-world engineering applications"
              mobileLayout="horizontal-strip"
              hintLabel={`${engineeringApplications.length} engineering systems`}
            >
              {engineeringApplications.map((app) => (
                <article
                  key={app.id}
                  className="w-[78vw] max-w-[295px] shrink-0 snap-start md:w-[330px] lg:w-[348px] xl:w-[360px] md:max-w-none overflow-hidden rounded-2xl border ml-card flex flex-col"
                >
                  <div className="aspect-[16/9] sm:aspect-[4/3] w-full overflow-hidden ml-panel">
                    <ResilientImage
                      src={app.imageUrl}
                      alt={app.title}
                      fallbackTitle={app.domain}
                      className="h-full w-full"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-6">
                    <div>
                      <div className="text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">{app.domain}</div>
                      <h3 className="mt-1 sm:mt-1.5 font-display text-base sm:text-[19px] font-semibold text-[var(--ml-text-primary)] leading-snug">
                        {app.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-[15px] leading-relaxed text-[var(--ml-text-body)] line-clamp-3 sm:line-clamp-none">
                        {app.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('applications')}
                      className="mt-4 sm:mt-5 inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-[15px] font-semibold text-[var(--ml-text-secondary)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                    >
                      <span>Inspect Architecture</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </HorizontalCarousel>
          </div>
        </div>
      </section>

      {/* 6. Future AI Tutor Architecture Preview */}
      <section className="border-b border-[var(--ml-border)] ml-section-alt py-10 sm:py-16">
        <div className="moged-container">
          <div className="rounded-2xl border ml-card p-4 sm:p-8 lg:p-10">
            <div className="grid gap-5 sm:gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-indigo-text)] dark:text-violet-300">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Milestone 5 Preview · Architecture Ready</span>
                </div>
                <h2 className="mt-2 sm:mt-3 font-display text-xl sm:text-[30px] font-bold text-[var(--ml-text-primary)] leading-snug">
                  AI Engineering Tutor — Grounded in Exact Equations
                </h2>
                <p className="mt-2 sm:mt-3 text-sm sm:text-[17px] leading-relaxed text-[var(--ml-text-body)]">
                  Live LLM inference is scheduled for Milestone 5. MogedLab already isolates a provider-independent <code className="text-[var(--ml-accent-text)]">AITutorClient</code> boundary that packages active chapter equations and live simulation measurements without placing API keys in frontend code.
                </p>
                <div className="mt-4 sm:mt-6 flex flex-wrap gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={() => setShowAiPayload((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border ml-panel border-[var(--ml-border-strong)] text-[var(--ml-text-secondary)] hover:border-[#087f8c]/55 hover:text-[var(--ml-accent-text)] dark:border-[#303945] dark:bg-[#202833] px-3.5 sm:px-4.5 py-2 text-xs sm:text-[15px] font-medium dark:text-[#d4dce6] dark:hover:border-[#9185f6]/55 dark:hover:text-[#f1f4f8] cursor-pointer"
                  >
                    <Cpu className="h-4 w-4 text-[var(--ml-indigo-text)] dark:text-[#a59bf8]" aria-hidden="true" />
                    <span>{showAiPayload ? 'Hide Context Payload' : 'Inspect AI Context Payload'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 sm:px-4.5 py-2 text-xs sm:text-[15px] font-medium text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#5fe0e2] cursor-pointer"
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
                  className="flex md:hidden min-h-[44px] w-full items-center justify-between rounded-xl border ml-panel px-4 py-2.5 text-sm font-medium text-[var(--ml-text-secondary)] cursor-pointer"
                >
                  <span>Planned AI Capabilities (4)</span>
                  {showAiCapabilitiesMobile ? (
                    <ChevronUp className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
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
                      className="rounded-xl border ml-panel text-[var(--ml-text-secondary)] p-3.5 sm:p-4"
                    >
                      {capability}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {showAiPayload && (
              <div className="mt-5 sm:mt-6 border-t border-[var(--ml-border)] pt-4 sm:pt-5">
                <div className="mb-2 text-xs sm:text-sm font-mono text-[var(--ml-text-muted)]">
                  Sample grounded context generated by aiTutorService.buildContextPayload():
                </div>
                <pre className="max-h-72 overflow-auto rounded-lg border ml-plot text-[var(--ml-text-secondary)] p-3.5 sm:p-4 font-mono text-xs sm:text-sm dark:text-[#b5bfcc]">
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
              <h2 className="font-display text-[22px] sm:text-[32px] font-bold tracking-tight text-[var(--ml-text-primary)]">
                Platform Development Roadmap
              </h2>
              <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] text-[var(--ml-text-body)]">
                Progressive milestone delivery ensuring mathematical rigor before expanding into digital constellations, AI tutoring, and adaptive assessments.
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)] hover:text-[#055861] dark:hover:text-[#5fe0e2] cursor-pointer self-start shrink-0 whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Reference Library &amp; Equations</span>
              </button>
              <span className="sm:hidden font-mono text-[11px] text-[var(--ml-text-muted)]">Swipe →</span>
            </div>
          </div>

          <div className="mt-5 sm:mt-8">
            <HorizontalCarousel
              ariaLabel="Platform development roadmap"
              mobileLayout="horizontal-strip"
              hintLabel={`${ROADMAP_MILESTONES.length} milestones`}
            >
              {ROADMAP_MILESTONES.map((ms) => (
                <div
                  key={ms.number}
                  className="w-[78vw] max-w-[290px] shrink-0 snap-start md:w-[330px] lg:w-[350px] xl:w-[365px] md:max-w-none rounded-2xl border ml-card p-4.5 sm:p-6"
                >
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-mono font-semibold text-[var(--ml-text-muted)]">
                      Milestone {ms.number}
                    </span>
                    <span
                      className={`font-semibold ${
                        ms.status === 'Active' ? 'text-[var(--ml-accent-text)]' : 'text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {ms.status}
                    </span>
                  </div>
                  <h3 className="mt-2 sm:mt-2.5 font-display text-base sm:text-[19px] font-semibold text-[var(--ml-text-primary)]">
                    {ms.title}
                  </h3>
                  <p className="mt-1.5 sm:mt-2 text-xs sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">{ms.summary}</p>
                </div>
              ))}
            </HorizontalCarousel>
          </div>
        </div>
      </section>
    </div>
  );
}
