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
      <div className="flex flex-col gap-4 sm:gap-5 border-b border-slate-200 dark:border-slate-800 pb-4 sm:pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl min-w-0">
          <h1 className="font-display text-[24px] sm:text-[38px] lg:text-[42px] leading-tight font-bold text-slate-900 dark:text-white">
            Chapter Assessments
          </h1>
          <p className="mt-2 sm:mt-2.5 text-[15px] sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
            Test conceptual understanding and numerical problem-solving with immediate feedback and step-by-step explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="rounded-lg border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] px-3.5 py-2.5 font-mono text-xs sm:text-sm">
            <span className="text-slate-500 dark:text-slate-400">Score: </span>
            <span className="font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {correctCount} / {questions.length}
            </span>
            <span className="ml-2 text-slate-500 dark:text-slate-400 tabular-nums">
              ({answeredCount} answered)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAnswers({})}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-4 sm:mt-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full rounded-lg border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1.5 sm:w-fit sm:flex-wrap">
        <button
          type="button"
          onClick={() => setChapterFilter('all')}
          className={`min-h-[44px] sm:min-h-[40px] rounded-md px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            chapterFilter === 'all'
              ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChapterFilter(ch.id)}
            className={`min-h-[44px] sm:min-h-[40px] rounded-md px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chapterFilter === ch.id
                ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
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
              className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7 min-w-0"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                <span className="font-mono text-cyan-700 dark:text-cyan-400">Question {idx + 1}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.type.replace('-', ' ')}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.difficulty}</span>
              </div>

              <h2 className="mt-2 sm:mt-2.5 text-base sm:text-xl font-medium leading-relaxed text-slate-900 dark:text-white">
                <MathText text={q.prompt} />
              </h2>

              {q.equationLatex && (
                <div className="mt-3 sm:mt-3.5 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 dark:border-transparent dark:bg-[#060913] px-3 sm:px-4 py-2.5">
                  <MathFormula latex={q.equationLatex} displayMode />
                </div>
              )}

              <div className="mt-4 sm:mt-5 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isSelected = picked === optIdx;
                  let style =
                    'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-600';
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
                      className={`min-h-[48px] rounded-lg border px-3.5 py-2.5 sm:px-4 sm:py-3 text-left text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div
                  className={`mt-4 sm:mt-5 flex items-start gap-2.5 rounded-lg border px-3.5 py-3 sm:px-4 sm:py-3.5 text-sm sm:text-[15px] leading-relaxed ${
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
