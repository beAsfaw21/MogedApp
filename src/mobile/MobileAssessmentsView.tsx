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
      ch.topics.flatMap((t) => t.knowledgeCheck)
    );
    const combined = [...fromTopics, ...SUPPLEMENTAL_MOBILE_QUESTIONS];
    if (chapterFilter === 'all') return combined;
    return combined.filter((q) => q.chapterId === chapterFilter);
  }, [chapters, chapterFilter]);

  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-card inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold text-[#066d78] hover:border-[#087f8c]/50 dark:text-[#47d3d5] dark:hover:border-[#35c6c8]/50 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Chapters</span>
        </button>

        <h1 className="font-display text-[25px] font-bold leading-[1.18] tracking-tight text-[#17243a] dark:text-white">
          Chapter Quizzes
        </h1>
      </div>

      <div className="ml-card flex items-center justify-between gap-2 rounded-2xl border p-4">
        <div className="font-mono text-sm">
          <span className="text-[#52647b] dark:text-slate-400">Score: </span>
          <span className="font-bold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
            {correctCount}/{questions.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAnswers({})}
          className="ml-panel inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#c2cfe0] px-3.5 text-sm font-semibold text-[#243652] hover:bg-[#e4edf8] dark:border-[#3e4856] dark:text-slate-200 dark:hover:bg-[#232b35] cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setChapterFilter('all')}
          className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            chapterFilter === 'all'
              ? 'border-[#087f8c] bg-[#087f8c] text-white dark:border-[#35c6c8] dark:bg-[#35c6c8] dark:text-[#0c1218]'
              : 'ml-card text-[#243652] dark:text-slate-300'
          }`}
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChapterFilter(ch.id)}
            className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              chapterFilter === ch.id
                ? 'border-[#087f8c] bg-[#087f8c] text-white dark:border-[#35c6c8] dark:bg-[#35c6c8] dark:text-[#0c1218]'
                : 'ml-card text-[#243652] dark:text-slate-300'
            }`}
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
              <div className="flex items-center gap-2 text-sm font-mono text-[#066d78] dark:text-[#47d3d5]">
                <span>Q{idx + 1}</span>
                <span className="text-[#52647b] dark:text-slate-500">·</span>
                <span className="capitalize text-[#52647b] dark:text-slate-400">{q.difficulty}</span>
              </div>
              <h2 className="text-[17px] font-semibold leading-relaxed text-[#17243a] dark:text-white">
                <MathText text={q.prompt} />
              </h2>
              {q.equationLatex && (
                <div className="ml-plot min-w-0 rounded-lg border px-3 py-2 dark:border-[#303945] dark:bg-[#0d1219]">
                  <MathFormula latex={q.equationLatex} displayMode />
                </div>
              )}
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  let style =
                    'ml-panel text-[#17243a] hover:bg-[#e4edf8] dark:text-slate-200 dark:hover:bg-[#232b35]';
                  if (answered) {
                    if (optIdx === q.correctIndex) {
                      style =
                        'border-emerald-600/50 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-200';
                    } else if (picked === optIdx) {
                      style =
                        'border-rose-600/50 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/10 dark:text-rose-200';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`min-h-[46px] w-full rounded-xl border px-3.5 py-2.5 text-left text-[15px] font-medium leading-snug transition-colors cursor-pointer ${style}`}
                    >
                      <MathText text={opt} />
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-[15px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/5 dark:text-emerald-200'
                      : 'border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/5 dark:text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle className="mt-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <span>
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
