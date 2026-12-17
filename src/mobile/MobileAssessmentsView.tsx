import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { MathFormula, MathText } from '../components/ui/MathFormula';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import type { AssessmentQuestion } from '../types/curriculum';

interface MobileAssessmentsViewProps {
  onNavigate: NavigateFn;
}

const SUPPLEMENTAL_MOBILE_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'assess-ch2-lo',
    chapterId: 'dc-ch2',
    type: 'conceptual',
    prompt:
      'In coherent demodulation of a DSB-SC signal, if the receiver local oscillator has a constant 90° phase error relative to the transmitter carrier, what happens to the recovered baseband output?',
    equationLatex: 'y(t) = A_c m(t) \\cos(\\phi_{\\text{err}})',
    options: [
      'Output doubles in amplitude',
      'Output vanishes completely (quadrature null effect)',
      'Output shifts upward in frequency',
      'Output becomes an FM signal',
    ],
    correctIndex: 1,
    explanation:
      'Because cos(90°) = 0, a 90° local oscillator phase mismatch produces complete signal cancellation.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-bessel',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt:
      'What happens to the carrier spectral line at $f_c$ in single-tone FM when the modulation index $\\beta$ reaches approximately 2.405?',
    options: [
      'Carrier amplitude reaches its maximum',
      'The carrier component disappears because $J_0(2.405) \\approx 0$',
      'Carson bandwidth drops to zero',
      'FM turns into conventional AM',
    ],
    correctIndex: 1,
    explanation:
      'At $\\beta \\approx 2.405$ (the first root of $J_0$), all signal power resides in the sidebands and the carrier line vanishes.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-awgn',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt:
      'An AWGN channel has single-sided noise power spectral density $N_0 = 2 \\times 10^{-10}$ W/Hz. How much noise power passes through an ideal receiver bandpass filter of bandwidth $B = 200$ kHz?',
    options: ['$4 \\times 10^{-5}$ W', '$2 \\times 10^{-5}$ W', '$1 \\times 10^{-4}$ W', '$4 \\times 10^{-6}$ W'],
    correctIndex: 0,
    explanation:
      'Total noise power $N = N_0 B = (2 \\times 10^{-10}\\text{ W/Hz})(2 \\times 10^5\\text{ Hz}) = 4 \\times 10^{-5}\\text{ W}$.',
    difficulty: 'foundational',
  },
];

export function MobileAssessmentsView({ onNavigate }: MobileAssessmentsViewProps) {
  const [chapterFilter, setChapterFilter] = useState('all');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const chapters = useMemo(
    () => getAllChapters().filter((c) => c.status === 'published'),
    []
  );

  const questions = useMemo(() => {
    const fromTopics = chapters.flatMap((ch) =>
      ch.topics.flatMap((t) => t.knowledgeCheck ?? [])
    );
    const combined = [...fromTopics, ...SUPPLEMENTAL_MOBILE_QUESTIONS];
    if (chapterFilter === 'all') return combined;
    return combined.filter((q) => q.chapterId === chapterFilter);
  }, [chapters, chapterFilter]);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;
  const completionPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-btn-secondary !min-h-[44px] !px-3.5 !text-[var(--ml-accent-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Chapters</span>
        </button>

        <div className="px-0.5">
          <div className="ml-kicker">Self-Evaluation</div>
          <h1 className="ml-h1 mt-0.5">
            Chapter Quizzes
          </h1>
        </div>
      </div>

      <div className="ml-feature-band rounded-2xl border p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="font-mono text-sm">
            <span className="text-[var(--ml-text-muted)]">Score: </span>
            <span className="font-bold text-[var(--ml-accent-text)] tabular-nums">
              {correctCount}/{questions.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="ml-btn-secondary !min-h-[40px] !px-3 !text-xs shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ml-border)]/80"
          role="progressbar"
          aria-label="Quiz completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completionPct}
        >
          <div
            className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
        <div className="font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
          {answeredCount} of {questions.length} answered ({completionPct}%)
        </div>
      </div>

      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="group"
        aria-label="Filter quizzes by chapter"
      >
        <button
          type="button"
          aria-pressed={chapterFilter === 'all'}
          onClick={() => setChapterFilter('all')}
          data-active={chapterFilter === 'all'}
          className="ml-chip !min-h-[42px] !px-3.5 shrink-0"
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            aria-pressed={chapterFilter === ch.id}
            onClick={() => setChapterFilter(ch.id)}
            data-active={chapterFilter === ch.id}
            className="ml-chip !min-h-[42px] !px-3.5 shrink-0"
          >
            Ch {ch.number}
          </button>
        ))}
      </div>

      <div className="space-y-3.5">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const answered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="ml-card min-w-0 rounded-2xl border p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--ml-accent-text)]">
                  Question {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                  {q.type.replace('-', ' ')} · {q.difficulty}
                </span>
              </div>
              <h2 className="ml-h3 leading-relaxed">
                <MathText text={q.prompt} />
              </h2>
              {q.equationLatex && (
                <div className="ml-plot min-w-0 rounded-xl border px-3 py-2">
                  <MathFormula latex={q.equationLatex} displayMode />
                </div>
              )}
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const optionLetter = String.fromCharCode(65 + optIdx);
                  let style =
                    'ml-panel text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-inset)]';
                  let badgeStyle =
                    'border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-muted)]';
                  if (answered) {
                    if (optIdx === q.correctIndex) {
                      style =
                        'border-emerald-600/50 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/12 dark:text-emerald-200';
                      badgeStyle =
                        'border-emerald-600/40 bg-emerald-600 text-white dark:border-emerald-400/50';
                    } else if (picked === optIdx) {
                      style =
                        'border-rose-600/50 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/12 dark:text-rose-200';
                      badgeStyle =
                        'border-rose-600/40 bg-rose-600 text-white dark:border-rose-400/50';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={picked === optIdx}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`flex min-h-[46px] w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-[15px] font-medium leading-snug transition-colors cursor-pointer ${style}`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${badgeStyle}`}
                        aria-hidden="true"
                      >
                        {optionLetter}
                      </span>
                      <span className="min-w-0 leading-snug">
                        <MathText text={opt} />
                      </span>
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-[15px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-200'
                      : 'border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <span>
                    <span className="font-semibold">
                      {isCorrect ? 'Correct: ' : 'Explanation: '}
                    </span>
                    <MathText text={q.explanation} />
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
