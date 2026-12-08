import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MathFormula, MathText } from '../../components/ui/MathFormula';
import { getAllChapters } from '../../content/registry/curriculumRegistry';
import type { AssessmentQuestion } from '../../types/curriculum';

const SUPPLEMENTAL_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'assess-ch2-lo',
    chapterId: 'dc-ch2',
    type: 'conceptual',
    prompt: 'In coherent demodulation of a DSB-SC signal, if the receiver local oscillator has a constant 90° phase error relative to the transmitter carrier, what happens to the recovered baseband output?',
    equationLatex: 'y(t) = A_c m(t) \\cos(\\phi_{\\text{err}})',
    options: [
      'Output doubles in amplitude',
      'Output vanishes completely (quadrature null effect)',
      'Output shifts upward in frequency',
      'Output becomes an FM signal',
    ],
    correctIndex: 1,
    explanation: 'Because cos(90°) = 0, a 90° local oscillator phase mismatch produces complete signal cancellation.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-bessel',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt: 'What happens to the carrier spectral line at fc in single-tone FM when the modulation index β reaches approximately 2.405?',
    options: [
      'Carrier amplitude reaches its maximum',
      'The carrier component disappears because J0(2.405) ≈ 0',
      'Carson bandwidth drops to zero',
      'FM turns into conventional AM',
    ],
    correctIndex: 1,
    explanation: 'At β ≈ 2.405 (the first root of J0), all signal power resides in the sidebands and the carrier line vanishes.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-awgn',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt: 'An AWGN channel has single-sided noise power spectral density N0 = 2 × 10⁻¹⁰ W/Hz. How much noise power passes through an ideal receiver bandpass filter of bandwidth B = 200 kHz?',
    options: ['4 × 10⁻⁵ W', '2 × 10⁻⁵ W', '1 × 10⁻⁴ W', '4 × 10⁻⁶ W'],
    correctIndex: 0,
    explanation: 'Total noise power N = N0 · B = (2 × 10⁻¹⁰ W/Hz)(2 × 10⁵ Hz) = 4 × 10⁻⁵ W.',
    difficulty: 'foundational',
  },
];

export function AssessmentsView() {
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const chapters = useMemo(
    () => getAllChapters().filter((c) => c.status === 'published'),
    []
  );

  const questions = useMemo(() => {
    const fromTopics = chapters.flatMap((ch) =>
      ch.topics.flatMap((t) => t.knowledgeCheck)
    );
    const combined = [...fromTopics, ...SUPPLEMENTAL_QUESTIONS];
    if (chapterFilter === 'all') return combined;
    return combined.filter((q) => q.chapterId === chapterFilter);
  }, [chapters, chapterFilter]);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="moged-container py-5 sm:py-10">
      <div className="ml-feature-band rounded-2xl border p-4 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl min-w-0">
          <h1 className="ml-h1">
            Chapter Assessments
          </h1>
          <p className="ml-body mt-2 sm:mt-2.5">
            Test conceptual understanding and numerical problem-solving with immediate feedback and step-by-step explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="rounded-xl border ml-card px-3.5 py-2.5 font-mono text-xs sm:text-sm">
            <span className="text-[var(--ml-text-muted)]">Score: </span>
            <span className="font-bold text-[var(--ml-accent-text)] tabular-nums">
              {correctCount} / {questions.length}
            </span>
            <span className="ml-2 text-[var(--ml-text-muted)] tabular-nums">
              ({answeredCount} answered)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAnswers({})}
            className="ml-btn-secondary whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="ml-segmented mt-4 sm:mt-6 overflow-x-auto no-scrollbar max-w-full sm:w-fit sm:flex-wrap">
        <button
          type="button"
          data-active={chapterFilter === 'all'}
          onClick={() => setChapterFilter('all')}
          className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            data-active={chapterFilter === ch.id}
            onClick={() => setChapterFilter(ch.id)}
            className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
          >
            Chapter {ch.number}
          </button>
        ))}
      </div>

      {/* Question Cards */}
      <div className="mt-5 sm:mt-8 grid gap-4 sm:gap-6 xl:grid-cols-2">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const hasAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="rounded-2xl border ml-card p-4 sm:p-6 min-w-0"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                <span className="font-mono text-[var(--ml-accent-text)]">Question {idx + 1}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.type.replace('-', ' ')}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.difficulty}</span>
              </div>

              <h2 className="ml-h3 mt-2 sm:mt-2.5 leading-relaxed">
                <MathText text={q.prompt} />
              </h2>

              {q.equationLatex && (
                <div className="mt-3 sm:mt-3.5 overflow-x-auto rounded-xl border ml-plot px-3 sm:px-4 py-2.5">
                  <MathFormula latex={q.equationLatex} displayMode />
                </div>
              )}

              <div className="mt-4 sm:mt-5 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isSelected = picked === optIdx;
                  let style =
                    'ml-panel text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)]';
                  if (hasAnswered) {
                    if (optIdx === q.correctIndex) {
                      style = 'border-emerald-600/60 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-200';
                    } else if (isSelected) {
                      style = 'border-rose-600/60 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/10 dark:text-rose-200';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`min-h-[48px] rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 text-left text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div
                  className={`mt-4 sm:mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5 text-sm sm:text-[15px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-600/30 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/5 dark:text-emerald-200'
                      : 'border-amber-600/30 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/5 dark:text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <div>
                    <span className="font-semibold">
                      {isCorrect ? 'Correct: ' : 'Explanation: '}
                    </span>
                    <MathText text={q.explanation} />
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
