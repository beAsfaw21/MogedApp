import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Lightbulb,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { MathFormula, MathText } from '../ui/MathFormula';
import {
  getQuizQuestionTypeLabel,
  saveQuizBestResult,
  scoreQuizAttempt,
} from '../../content/quizzes/quizRegistry';
import type { QuizBestResult, QuizModule, QuizStudyLink } from '../../types/quiz';
import { QuizVisualFigure } from './QuizVisualFigure';

interface QuizModalProps {
  quiz: QuizModule | null;
  onClose: () => void;
  onResultSaved?: (quizId: string, result: QuizBestResult) => void;
  onNavigateToStudyLink?: (link: QuizStudyLink) => void;
}

type QuizPhase = 'question' | 'summary';

function getPerformanceMeta(percentage: number) {
  if (percentage >= 90) {
    return {
      label: 'Strong Mastery',
      message: 'You demonstrated solid command of the theory, equations, and engineering intuition.',
      toneClass:
        'border-emerald-600/35 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/12 dark:text-emerald-200',
      accentClass: 'text-emerald-700 dark:text-emerald-400',
    };
  }
  if (percentage >= 70) {
    return {
      label: 'Solid Progress',
      message: 'You grasped the core concepts well. Review the highlighted items below to lock in the details.',
      toneClass:
        'border-[var(--ml-accent)]/35 bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)]',
      accentClass: 'text-[var(--ml-accent-text)]',
    };
  }
  return {
    label: 'Worth Reviewing',
    message: 'Use the explanations and section links below to revisit the underlying principles, then try again.',
    toneClass:
      'border-amber-600/35 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200',
    accentClass: 'text-amber-700 dark:text-amber-300',
  };
}

export function QuizModal({
  quiz,
  onClose,
  onResultSaved,
  onNavigateToStudyLink,
}: QuizModalProps) {
  const [phase, setPhase] = useState<QuizPhase>('question');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftSelections, setDraftSelections] = useState<Record<string, number>>({});
  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, number>>({});

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastActiveElementRef = useRef<HTMLElement | null>(null);
  const hasSavedCurrentAttemptRef = useRef(false);

  // Reset state cleanly whenever a quiz opens
  useEffect(() => {
    if (!quiz) return;
    setPhase('question');
    setCurrentIndex(0);
    setDraftSelections({});
    setSubmittedAnswers({});
    hasSavedCurrentAttemptRef.current = false;

    lastActiveElementRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = prevOverflow;
      lastActiveElementRef.current?.focus();
    };
  }, [quiz]);

  const totalQuestions = quiz?.questions.length ?? 0;
  const activeQuestion = quiz?.questions[currentIndex];
  const submittedCount = useMemo(() => {
    if (!quiz) return 0;
    return quiz.questions.filter((q) => submittedAnswers[q.id] !== undefined).length;
  }, [quiz, submittedAnswers]);

  const progressPct =
    totalQuestions > 0 ? Math.round((submittedCount / totalQuestions) * 100) : 0;

  const isCurrentSubmitted = Boolean(
    activeQuestion && submittedAnswers[activeQuestion.id] !== undefined
  );
  const selectedOption = activeQuestion
    ? isCurrentSubmitted
      ? submittedAnswers[activeQuestion.id]
      : draftSelections[activeQuestion.id]
    : undefined;
  const isCurrentCorrect = Boolean(
    activeQuestion &&
      isCurrentSubmitted &&
      submittedAnswers[activeQuestion.id] === activeQuestion.correctIndex
  );

  const summary = useMemo(() => {
    if (!quiz) return null;
    return scoreQuizAttempt(quiz.questions, submittedAnswers);
  }, [quiz, submittedAnswers]);

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (!activeQuestion || isCurrentSubmitted) return;
      setDraftSelections((prev) => ({ ...prev, [activeQuestion.id]: optIdx }));
    },
    [activeQuestion, isCurrentSubmitted]
  );

  const handleSubmitCurrent = useCallback(() => {
    if (!activeQuestion || isCurrentSubmitted) return;
    const draft = draftSelections[activeQuestion.id];
    if (draft === undefined) return;
    setSubmittedAnswers((prev) => ({ ...prev, [activeQuestion.id]: draft }));
  }, [activeQuestion, isCurrentSubmitted, draftSelections]);

  const handleFinishQuiz = useCallback(() => {
    if (!quiz) return;
    const result = scoreQuizAttempt(quiz.questions, submittedAnswers);
    if (!hasSavedCurrentAttemptRef.current) {
      hasSavedCurrentAttemptRef.current = true;
      const saved = saveQuizBestResult(quiz.id, result.score, result.total);
      onResultSaved?.(quiz.id, saved);
    }
    setPhase('summary');
  }, [quiz, submittedAnswers, onResultSaved]);

  const handleNext = useCallback(() => {
    if (!quiz) return;
    if (currentIndex < quiz.questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      handleFinishQuiz();
    }
  }, [quiz, currentIndex, handleFinishQuiz]);

  const handlePrev = useCallback(() => {
    setCurrentIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleRetry = useCallback(() => {
    setPhase('question');
    setCurrentIndex(0);
    setDraftSelections({});
    setSubmittedAnswers({});
    hasSavedCurrentAttemptRef.current = false;
  }, []);

  // Keyboard shortcuts: Escape closes, 1-4/A-D selects option, Enter submits/advances
  useEffect(() => {
    if (!quiz) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      // Simple focus trap inside dialog
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (phase !== 'question' || !activeQuestion) return;

      const key = e.key.toLowerCase();
      if (!isCurrentSubmitted) {
        const numMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3 };
        const letterMap: Record<string, number> = { a: 0, b: 1, c: 2, d: 3 };
        const mapped = numMap[key] ?? letterMap[key];
        if (mapped !== undefined && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          handleSelectOption(mapped);
          return;
        }
      }

      if (
        e.key === 'Enter' &&
        !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLAnchorElement)
      ) {
        if (!isCurrentSubmitted && draftSelections[activeQuestion.id] !== undefined) {
          e.preventDefault();
          handleSubmitCurrent();
        } else if (isCurrentSubmitted) {
          e.preventDefault();
          handleNext();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    quiz,
    phase,
    activeQuestion,
    isCurrentSubmitted,
    draftSelections,
    handleSelectOption,
    handleSubmitCurrent,
    handleNext,
    onClose,
  ]);

  if (!quiz || typeof document === 'undefined') return null;

  const contextLabel =
    quiz.contextType === 'section'
      ? 'Section Check'
      : quiz.contextType === 'experiment'
        ? 'Experiment Check'
        : 'Topic Quiz';

  const modalContent = (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center sm:p-4 lg:p-6"
      role="presentation"
    >
      {/* Backdrop */}
      <div
        className="ml-overlay-backdrop absolute inset-0 bg-[#0d1219]/60 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quiz-modal-title"
        className="ml-sheet-enter relative z-10 flex w-full max-w-2xl max-h-[92dvh] sm:max-h-[86vh] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)] shadow-2xl"
      >
        {/* Header */}
        <header className="shrink-0 border-b border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                  <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
                  {contextLabel}
                </span>
                <span className="text-[var(--ml-text-muted)]">
                  {phase === 'summary'
                    ? 'Completed'
                    : `Question ${String(currentIndex + 1).padStart(2, '0')} of ${String(totalQuestions).padStart(2, '0')}`}
                </span>
              </div>
              <h2
                id="quiz-modal-title"
                className="font-display mt-1 text-base sm:text-lg font-bold text-[var(--ml-text-primary)] leading-snug truncate"
              >
                {quiz.title}
              </h2>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close quiz"
              className="ml-btn-icon !h-9 !w-9 shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mt-3 flex items-center gap-3">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ml-border)]/75"
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={phase === 'summary' ? 100 : progressPct}
            >
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
                style={{ width: `${phase === 'summary' ? 100 : progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold text-[var(--ml-text-muted)] tabular-nums shrink-0">
              {submittedCount}/{totalQuestions} answered
            </span>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {phase === 'question' && activeQuestion && (
            <div key={activeQuestion.id} className="ml-reveal space-y-4">
              {/* Question Type & Difficulty */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[var(--ml-text-muted)]">
                <span className="rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-medium text-[var(--ml-text-secondary)]">
                  {getQuizQuestionTypeLabel(activeQuestion.type)}
                </span>
                <span className="uppercase tracking-wider">
                  {activeQuestion.difficulty}
                </span>
              </div>

              {/* Prompt */}
              <h3 className="font-display text-[17px] sm:text-[19px] font-semibold leading-snug text-[var(--ml-text-primary)]">
                <MathText text={activeQuestion.prompt} />
              </h3>

              {/* Optional Equation Block */}
              {activeQuestion.equationLatex && (
                <div className="ml-plot min-w-0 overflow-x-auto rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <MathFormula latex={activeQuestion.equationLatex} displayMode />
                </div>
              )}

              {/* Optional Waveform / Spectrum Visual */}
              {activeQuestion.visual && (
                <QuizVisualFigure visual={activeQuestion.visual} />
              )}

              {/* Answer Choices */}
              <div
                className="grid gap-2.5 sm:grid-cols-2"
                role="radiogroup"
                aria-label="Answer choices"
              >
                {activeQuestion.options.map((option, optIdx) => {
                  const letter = String.fromCharCode(65 + optIdx);
                  const isSelected = selectedOption === optIdx;
                  const isCorrectOpt = optIdx === activeQuestion.correctIndex;

                  let cardClass =
                    'ml-panel text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] hover:bg-[var(--ml-bg-surface)]';
                  let badgeClass =
                    'border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-muted)]';

                  if (isCurrentSubmitted) {
                    if (isCorrectOpt) {
                      cardClass =
                        'border-emerald-600/65 bg-emerald-50 text-emerald-950 dark:border-emerald-500/65 dark:bg-emerald-500/14 dark:text-emerald-100';
                      badgeClass =
                        'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400';
                    } else if (isSelected) {
                      cardClass =
                        'border-rose-600/65 bg-rose-50 text-rose-950 dark:border-rose-500/65 dark:bg-rose-500/14 dark:text-rose-100';
                      badgeClass =
                        'border-rose-600 bg-rose-600 text-white dark:border-rose-400';
                    } else {
                      cardClass =
                        'ml-panel opacity-65 text-[var(--ml-text-muted)]';
                    }
                  } else if (isSelected) {
                    cardClass =
                      'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)] ring-1 ring-[var(--ml-accent)]/40';
                    badgeClass =
                      'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)]';
                  }

                  return (
                    <button
                      key={`${activeQuestion.id}-opt-${optIdx}`}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={isCurrentSubmitted}
                      onClick={() => handleSelectOption(optIdx)}
                      className={`flex min-h-[52px] items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium leading-snug transition-all ${
                        isCurrentSubmitted ? 'cursor-default' : 'cursor-pointer'
                      } ${cardClass}`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${badgeClass}`}
                        aria-hidden="true"
                      >
                        {letter}
                      </span>
                      <span className="min-w-0 flex-1 break-words">
                        <MathText text={option} />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Educational Hint before submitting */}
              {!isCurrentSubmitted && (
                <p className="hidden sm:block font-mono text-[11px] text-[var(--ml-text-muted)]">
                  Tip: Press keys A–D or 1–4 to choose, then Submit Answer.
                </p>
              )}

              {/* Feedback & Explanation Panel */}
              {isCurrentSubmitted && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`ml-reveal rounded-xl border p-4 space-y-2.5 text-sm leading-relaxed ${
                    isCurrentCorrect
                      ? 'border-emerald-600/35 bg-emerald-50 text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-100'
                      : 'border-amber-600/35 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-100'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {isCurrentCorrect ? (
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <XCircle
                        className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="font-display font-bold">
                        {isCurrentCorrect
                          ? 'Correct!'
                          : `Not quite — Option ${String.fromCharCode(65 + activeQuestion.correctIndex)} is correct`}
                      </div>
                      <p>
                        <MathText text={activeQuestion.explanation} />
                      </p>
                    </div>
                  </div>

                  {activeQuestion.equationHighlightLatex && (
                    <div className="rounded-lg border border-current/15 bg-[var(--ml-bg-surface)]/80 px-3 py-2 overflow-x-auto">
                      <MathFormula latex={activeQuestion.equationHighlightLatex} displayMode />
                    </div>
                  )}

                  {activeQuestion.keyPrinciple && (
                    <div className="flex items-start gap-2 border-t border-current/15 pt-2 text-xs sm:text-[13px]">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 opacity-85" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold">Key principle: </strong>
                        <MathText text={activeQuestion.keyPrinciple} />
                      </span>
                    </div>
                  )}

                  {!isCurrentCorrect && activeQuestion.studyLink && onNavigateToStudyLink && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToStudyLink(activeQuestion.studyLink!);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 font-semibold text-xs text-[var(--ml-accent-text)] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{activeQuestion.studyLink.label}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Completion Summary Screen */}
          {phase === 'summary' && summary && (() => {
            const perf = getPerformanceMeta(summary.percentage);
            return (
              <div className="ml-reveal space-y-5">
                <div className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center gap-4 ${perf.toneClass}`}>
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-current/20 bg-[var(--ml-bg-surface)]/80 font-mono">
                    <span className={`text-xl font-bold tabular-nums leading-none ${perf.accentClass}`}>
                      {summary.percentage}%
                    </span>
                    <span className="mt-1 text-[10px] font-semibold text-[var(--ml-text-muted)] tabular-nums">
                      {summary.score}/{summary.total}
                    </span>
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5 font-display text-lg font-bold">
                      <Award className={`h-5 w-5 shrink-0 ${perf.accentClass}`} aria-hidden="true" />
                      <span>{perf.label}</span>
                    </div>
                    <p className="text-sm leading-relaxed opacity-90">
                      {perf.message}
                    </p>
                  </div>
                </div>

                {/* Review Missed Questions */}
                {summary.incorrectQuestions.length > 0 ? (
                  <div className="space-y-3">
                    <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[var(--ml-text-muted)]">
                      Items to Review ({summary.incorrectQuestions.length})
                    </h3>
                    <div className="space-y-2.5">
                      {summary.incorrectQuestions.map(({ question, selectedIndex }) => (
                        <div
                          key={question.id}
                          className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ml-text-muted)]">
                            <span>{getQuizQuestionTypeLabel(question.type)}</span>
                            <span className="text-amber-700 dark:text-amber-300 font-semibold">
                              {selectedIndex === -1
                                ? 'Unanswered'
                                : `You chose ${String.fromCharCode(65 + selectedIndex)} · Correct: ${String.fromCharCode(65 + question.correctIndex)}`}
                            </span>
                          </div>
                          <div className="font-semibold text-[var(--ml-text-primary)] leading-snug">
                            <MathText text={question.prompt} />
                          </div>
                          <p className="text-[var(--ml-text-body)] text-xs sm:text-sm leading-relaxed">
                            <MathText text={question.explanation} />
                          </p>
                          {question.studyLink && onNavigateToStudyLink && (
                            <button
                              type="button"
                              onClick={() => {
                                onNavigateToStudyLink(question.studyLink!);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{question.studyLink.label}</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="ml-panel rounded-xl border p-4 text-center space-y-1.5">
                    <CheckCircle2 className="h-7 w-7 mx-auto text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <div className="font-display font-bold text-[var(--ml-text-primary)]">
                      Perfect score — every question answered accurately!
                    </div>
                    <p className="text-sm text-[var(--ml-text-muted)]">
                      Feel free to continue exploring the lesson or return later for a quick refresher.
                    </p>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Footer */}
        <footer className="shrink-0 border-t border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/65 px-4 py-3 sm:px-6 sm:py-3.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3.5">
          {phase === 'question' && activeQuestion ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Question Jump Indicators */}
              <div
                className="flex items-center justify-center sm:justify-start gap-1.5"
                role="group"
                aria-label="Jump to question"
              >
                {quiz.questions.map((q, idx) => {
                  const answered = submittedAnswers[q.id] !== undefined;
                  const correct = answered && submittedAnswers[q.id] === q.correctIndex;
                  const active = idx === currentIndex;
                  let pillClass =
                    'border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-muted)]';
                  if (answered) {
                    pillClass = correct
                      ? 'border-emerald-600/50 bg-emerald-600 text-white dark:border-emerald-400'
                      : 'border-amber-600/50 bg-amber-600 text-white dark:border-amber-400';
                  }
                  if (active) {
                    pillClass += ' ring-2 ring-[var(--ml-accent)] ring-offset-1 ring-offset-[var(--ml-bg-surface)]';
                  }

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      aria-label={`Question ${idx + 1}${answered ? (correct ? ', correct' : ', incorrect') : ''}`}
                      aria-current={active ? 'step' : undefined}
                      className={`h-7 w-7 rounded-lg border font-mono text-xs font-bold transition-all cursor-pointer ${pillClass}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              {/* Navigation & Submit Buttons */}
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={currentIndex === 0}
                  className="ml-btn-secondary !min-h-[40px] !rounded-xl !px-3.5 !text-xs sm:!text-sm"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Prev</span>
                </button>

                {!isCurrentSubmitted ? (
                  <button
                    type="button"
                    disabled={draftSelections[activeQuestion.id] === undefined}
                    onClick={handleSubmitCurrent}
                    className="ml-btn-primary min-h-[40px] rounded-xl px-4 sm:px-5 py-2 text-xs sm:text-sm"
                  >
                    <span>Submit Answer</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="ml-btn-primary min-h-[40px] rounded-xl px-4 sm:px-5 py-2 text-xs sm:text-sm"
                  >
                    <span>
                      {currentIndex < totalQuestions - 1 ? 'Next Question' : 'View Summary'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={handleRetry}
                className="ml-btn-secondary !min-h-[42px] !rounded-xl !px-4 !text-sm"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Quiz</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="ml-btn-primary min-h-[42px] rounded-xl px-5 py-2 text-sm"
              >
                <span>Return to Learning</span>
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
