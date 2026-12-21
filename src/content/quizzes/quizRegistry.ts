import { getChapterById } from '../registry/curriculumRegistry';
import type { ApplicationExperimentId } from '../../types/experiments';
import type {
  QuizBestResult,
  QuizModule,
  QuizProgressMap,
  QuizQuestion,
  QuizQuestionType,
  QuizSectionScope,
} from '../../types/quiz';
import { CH1_QUIZZES } from './ch1Quizzes';
import { CH2_QUIZZES } from './ch2Quizzes';
import { CH3_QUIZZES } from './ch3Quizzes';
import { CH4_QUIZZES } from './ch4Quizzes';
import { EXPERIMENT_QUIZZES } from './experimentQuizzes';

export const QUIZ_PROGRESS_STORAGE_KEY = 'mogedlab_quiz_progress_v1';

const TOPIC_QUIZ_REGISTRY: QuizModule[] = [
  ...CH1_QUIZZES,
  ...CH2_QUIZZES,
  ...CH3_QUIZZES,
  ...CH4_QUIZZES,
];

const EXPERIMENT_QUIZ_REGISTRY: QuizModule[] = [...EXPERIMENT_QUIZZES];

const SECTION_LABELS: Record<QuizSectionScope, { short: string; title: string; subtitle: string }> = {
  'section-concepts': {
    short: 'Concepts',
    title: 'Concept Check',
    subtitle: 'Reinforce the core physical intuition and engineering reasoning from this section.',
  },
  'section-equations': {
    short: 'Equations',
    title: 'Math & Equations Check',
    subtitle: 'Practice applying the key equations, derivations, and numerical relationships.',
  },
  'section-simulation': {
    short: 'Simulation',
    title: 'Simulation & Waveform Check',
    subtitle: 'Predict waveform, spectrum, and system behavior before or after experimenting.',
  },
};

export function getQuizQuestionTypeLabel(type: QuizQuestionType): string {
  switch (type) {
    case 'conceptual':
      return 'Conceptual';
    case 'numerical':
      return 'Numerical';
    case 'waveform-interpretation':
      return 'Waveform / Spectrum';
    case 'engineering-scenario':
      return 'Engineering Scenario';
    case 'simulation-prediction':
      return 'Simulation Prediction';
  }
}

function isChapterPublished(chapterId?: string): boolean {
  if (!chapterId) return false;
  const chapter = getChapterById(chapterId);
  return Boolean(chapter && chapter.status === 'published');
}

export function getAllTopicQuizzes(): QuizModule[] {
  return TOPIC_QUIZ_REGISTRY.filter((q) => isChapterPublished(q.chapterId));
}

export function getAllExperimentQuizzes(): QuizModule[] {
  return EXPERIMENT_QUIZ_REGISTRY;
}

export function getAllQuizzes(): QuizModule[] {
  return [...getAllTopicQuizzes(), ...getAllExperimentQuizzes()];
}

export function getQuizByTopicId(topicId: string): QuizModule | undefined {
  const quiz = TOPIC_QUIZ_REGISTRY.find((q) => q.topicId === topicId);
  if (!quiz || !isChapterPublished(quiz.chapterId)) return undefined;
  return quiz;
}

export function getSectionQuiz(
  topicId: string,
  sectionId: QuizSectionScope
): QuizModule | undefined {
  const topicQuiz = getQuizByTopicId(topicId);
  if (!topicQuiz) return undefined;

  const matched = topicQuiz.questions.filter((q) => q.sectionScope === sectionId);
  if (matched.length === 0) return undefined;

  const meta = SECTION_LABELS[sectionId];
  return {
    id: `quiz-${topicId}-${sectionId}`,
    contextType: 'section',
    chapterId: topicQuiz.chapterId,
    topicId: topicQuiz.topicId,
    sectionId,
    title: `${meta.title}: ${topicQuiz.title}`,
    subtitle: meta.subtitle,
    estimatedMinutes: Math.max(1, Math.round(matched.length * 1)),
    questions: matched,
  };
}

export function getQuizByExperimentId(
  experimentId: ApplicationExperimentId | string
): QuizModule | undefined {
  return EXPERIMENT_QUIZ_REGISTRY.find((q) => q.experimentId === experimentId);
}

export function scoreQuizAttempt(
  questions: QuizQuestion[],
  submittedAnswers: Record<string, number>
): {
  score: number;
  total: number;
  percentage: number;
  incorrectQuestions: Array<{ question: QuizQuestion; selectedIndex: number }>;
  unansweredCount: number;
} {
  let score = 0;
  let unansweredCount = 0;
  const incorrectQuestions: Array<{ question: QuizQuestion; selectedIndex: number }> = [];

  for (const question of questions) {
    const selected = submittedAnswers[question.id];
    if (selected === undefined) {
      unansweredCount += 1;
      incorrectQuestions.push({ question, selectedIndex: -1 });
    } else if (selected === question.correctIndex) {
      score += 1;
    } else {
      incorrectQuestions.push({ question, selectedIndex: selected });
    }
  }

  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  return {
    score,
    total,
    percentage,
    incorrectQuestions,
    unansweredCount,
  };
}

export function loadQuizProgress(): QuizProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as QuizProgressMap;
  } catch {
    return {};
  }
}

export function saveQuizBestResult(
  quizId: string,
  score: number,
  total: number
): QuizBestResult {
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
  const next: QuizBestResult = {
    score,
    total,
    percentage,
    completedAt: Date.now(),
  };

  if (typeof window === 'undefined') return next;

  try {
    const current = loadQuizProgress();
    const prev = current[quizId];
    const shouldUpdate = !prev || percentage >= prev.percentage;
    const saved = shouldUpdate ? next : prev;
    window.localStorage.setItem(
      QUIZ_PROGRESS_STORAGE_KEY,
      JSON.stringify({
        ...current,
        [quizId]: saved,
      })
    );
    return saved;
  } catch {
    return next;
  }
}

export function getQuizBestResult(quizId: string): QuizBestResult | undefined {
  return loadQuizProgress()[quizId];
}
