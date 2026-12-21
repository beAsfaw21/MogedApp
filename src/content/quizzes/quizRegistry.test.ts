import test from 'node:test';
import assert from 'node:assert/strict';
import { getChaptersByStatus, getChapterById } from '../registry/curriculumRegistry';
import { ALL_EXPERIMENT_DEFINITIONS } from '../experiments/experimentRegistry';
import {
  getAllExperimentQuizzes,
  getAllQuizzes,
  getAllTopicQuizzes,
  getQuizByExperimentId,
  getQuizByTopicId,
  getSectionQuiz,
  scoreQuizAttempt,
} from './quizRegistry';
import type { QuizQuestionType } from '../../types/quiz';

test('every published topic has a contextual quiz and planned chapters expose none', () => {
  const published = getChaptersByStatus('published');
  const expectedTopics = published.flatMap((c) => c.topics);

  assert.equal(expectedTopics.length, 21);
  assert.equal(getAllTopicQuizzes().length, expectedTopics.length);

  for (const topic of expectedTopics) {
    const quiz = getQuizByTopicId(topic.id);
    assert.ok(quiz, `Missing quiz for published topic ${topic.id}`);
    assert.equal(quiz.chapterId, topic.chapterId);
    assert.ok(quiz.questions.length >= 3, `${topic.id} quiz should have >= 3 questions`);
  }

  const planned = getChaptersByStatus('planned');
  assert.ok(planned.length >= 3);
  for (const ch of planned) {
    assert.equal(getQuizByTopicId(ch.id), undefined);
    assert.equal(getQuizByTopicId(`${ch.id}-topic-1`), undefined);
  }
});

test('every application experiment has a contextual quiz', () => {
  assert.equal(getAllExperimentQuizzes().length, ALL_EXPERIMENT_DEFINITIONS.length);
  for (const exp of ALL_EXPERIMENT_DEFINITIONS) {
    const quiz = getQuizByExperimentId(exp.experimentId);
    assert.ok(quiz, `Missing quiz for experiment ${exp.experimentId}`);
    assert.equal(quiz.contextType, 'experiment');
    assert.ok(quiz.questions.length >= 3);
  }
});

test('all quiz questions are structurally valid, unambiguous, and cover all 5 question types', () => {
  const allQuizzes = getAllQuizzes();
  const seenQuizIds = new Set<string>();
  const seenQuestionIds = new Set<string>();
  const seenTypes = new Set<QuizQuestionType>();

  for (const quiz of allQuizzes) {
    assert.ok(!seenQuizIds.has(quiz.id), `Duplicate quiz id ${quiz.id}`);
    seenQuizIds.add(quiz.id);

    for (const q of quiz.questions) {
      assert.ok(!seenQuestionIds.has(q.id), `Duplicate question id ${q.id}`);
      seenQuestionIds.add(q.id);
      seenTypes.add(q.type);

      assert.ok(q.prompt.trim().length > 15, `Prompt too short for ${q.id}`);
      assert.equal(q.options.length, 4, `${q.id} must have 4 options`);
      assert.equal(
        new Set(q.options.map((o) => o.trim())).size,
        4,
        `${q.id} has duplicate answer choices`
      );
      assert.ok(
        q.correctIndex >= 0 && q.correctIndex <= 3,
        `${q.id} invalid correctIndex`
      );
      assert.ok(q.explanation.trim().length > 20, `${q.id} missing meaningful explanation`);

      if (q.studyLink) {
        const ch = getChapterById(q.studyLink.chapterId);
        assert.ok(ch && ch.status === 'published', `${q.id} links to non-published chapter ${q.studyLink.chapterId}`);
      }
    }
  }

  const requiredTypes: QuizQuestionType[] = [
    'conceptual',
    'numerical',
    'waveform-interpretation',
    'engineering-scenario',
    'simulation-prediction',
  ];
  for (const t of requiredTypes) {
    assert.ok(seenTypes.has(t), `Missing question type ${t}`);
  }
});

test('section quiz slicing returns only scoped questions for published topics', () => {
  const eqQuiz = getSectionQuiz('ch2-topic-1', 'section-equations');
  assert.ok(eqQuiz);
  assert.equal(eqQuiz.contextType, 'section');
  assert.ok(eqQuiz.questions.length >= 1);
  assert.ok(eqQuiz.questions.every((q) => q.sectionScope === 'section-equations'));

  const plannedSection = getSectionQuiz('ch5-topic-1', 'section-concepts');
  assert.equal(plannedSection, undefined);
});

test('scoreQuizAttempt calculates exact score, percentage, and missed items', () => {
  const quiz = getQuizByTopicId('ch2-topic-1');
  assert.ok(quiz);

  const perfectAnswers: Record<string, number> = {};
  for (const q of quiz.questions) {
    perfectAnswers[q.id] = q.correctIndex;
  }
  const perfect = scoreQuizAttempt(quiz.questions, perfectAnswers);
  assert.equal(perfect.score, quiz.questions.length);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.incorrectQuestions.length, 0);
  assert.equal(perfect.unansweredCount, 0);

  const partialAnswers: Record<string, number> = {
    [quiz.questions[0].id]: quiz.questions[0].correctIndex,
    [quiz.questions[1].id]: (quiz.questions[1].correctIndex + 1) % 4,
  };
  const partial = scoreQuizAttempt(quiz.questions, partialAnswers);
  assert.equal(partial.score, 1);
  assert.equal(partial.unansweredCount, quiz.questions.length - 2);
  assert.equal(partial.incorrectQuestions.length, quiz.questions.length - 1);
  assert.equal(
    partial.percentage,
    Math.round((1 / quiz.questions.length) * 100)
  );
});
