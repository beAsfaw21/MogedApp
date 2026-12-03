import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MathFormula } from '../../components/ui/MathFormula';
import { getAllChapters } from '../../content/registry/curriculumRegistry';
import type { AssessmentQuestion } from '../../types/curriculum';

const SUPPLEMENTAL_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'assess-ch2-lo',
    chapterId: 'dc-ch2',
    type: 'conceptual',
    prompt: 'During coherent detection of a Double-Sideband Suppressed-Carrier (DSB-SC) signal, what happens to the recovered message if the receiver local oscillator is 90 degrees out of phase with the transmitter carrier?',
    equationLatex: 'y(t) = A_c m(t) \\cos(\\phi_{\\text{err}})',
    options: [
      'The output becomes twice as strong',
      'The output drops to zero (quadrature null effect)',
      'The output shifts to a higher frequency',
      'The signal changes into Frequency Modulation (FM)',
    ],
    correctIndex: 1,
    explanation: 'Because cos(90°) = 0, a 90-degree phase mismatch completely cancels out the recovered message.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-bessel',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt: 'What happens to the carrier line at fc in single-tone Frequency Modulation (FM) when the modulation index β reaches about 2.405?',
    options: [
      'The carrier amplitude reaches its highest point',
      'The carrier component disappears because J0(2.405) ≈ 0',
      'Carson bandwidth drops to zero',
      'FM turns into standard Amplitude Modulation (AM)',
    ],
    correctIndex: 1,
    explanation: 'At β ≈ 2.405 (the first zero of the Bessel function J0), all signal power moves into the sidebands and the carrier spike disappears.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-awgn',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt: 'An Additive White Gaussian Noise (AWGN) channel has single-sided noise power spectral density N0 = 2 × 10⁻¹⁰ W/Hz. How much noise power passes through an ideal receiver filter of bandwidth B = 200 kHz?',
    options: ['4 × 10⁻⁵ W', '2 × 10⁻⁵ W', '1 × 10⁻⁴ W', '4 × 10⁻⁶ W'],
    correctIndex: 0,
    explanation: 'Total noise power is N = N0 · B = (2 × 10⁻¹⁰ W/Hz)(2 × 10⁵ Hz) = 4 × 10⁻⁵ W.',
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
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="moged-page-title text-white">
            Chapter Practice Quizzes
          </h1>
          <p className="mt-2 moged-lead text-slate-300">
            Check your understanding of core ideas and numerical problems with instant feedback and clear step-by-step explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-slate-800 bg-[#0b1120] px-4 py-2.5 font-mono text-[14px]">
            <span className="text-slate-400">Score: </span>
            <span className="font-bold text-cyan-300 tabular-nums">
              {correctCount} / {questions.length}
            </span>
            <span className="ml-2 text-slate-400 tabular-nums">
              ({answeredCount} answered)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAnswers({})}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 moged-control font-medium text-slate-200 hover:border-slate-600 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Quiz</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900 p-1.5 w-fit max-w-full">
        <button
          type="button"
          onClick={() => setChapterFilter('all')}
          className={`min-h-[40px] rounded-lg px-4 py-2 moged-control font-medium transition-colors cursor-pointer ${
            chapterFilter === 'all'
              ? 'bg-cyan-500 text-slate-950 font-semibold'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChapterFilter(ch.id)}
            className={`min-h-[40px] rounded-lg px-4 py-2 moged-control font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chapterFilter === ch.id
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chapter {ch.number}
          </button>
        ))}
      </div>

      {/* Question Cards */}
      <div className="mt-8 space-y-6">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const hasAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="rounded-xl border border-slate-800 bg-[#0b1120] p-6"
            >
              <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
                <span className="font-mono font-semibold text-cyan-400">Question {idx + 1}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.type.replace('-', ' ')}</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{q.difficulty}</span>
              </div>

              <h2 className="mt-2.5 moged-card-title text-white leading-relaxed">
                {q.prompt}
              </h2>

              {q.equationLatex && (
                <div className="mt-4 moged-math-box">
                  <MathFormula latex={q.equationLatex} variant="display" />
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isSelected = picked === optIdx;
                  let style =
                    'border-slate-800 bg-[#070b16] text-slate-200 hover:border-slate-600';
                  if (hasAnswered) {
                    if (optIdx === q.correctIndex) {
                      style = 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200';
                    } else if (isSelected) {
                      style = 'border-rose-500/60 bg-rose-500/10 text-rose-200';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`min-h-[46px] rounded-lg border px-4 py-3 text-left moged-control font-medium transition-colors cursor-pointer ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {hasAnswered && (
                <div
                  className={`mt-4 flex items-start gap-2.5 rounded-lg border px-4 py-3.5 moged-body ${
                    isCorrect
                      ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200'
                      : 'border-amber-500/30 bg-amber-500/5 text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-1 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  )}
                  <div>
                    <span className="font-semibold">
                      {isCorrect ? 'Correct: ' : 'Explanation: '}
                    </span>
                    {q.explanation}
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
