import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAllChapters,
  getAllSubjects,
  getChapterById,
  getChaptersByStatus,
  getCurriculumSummary,
} from './curriculumRegistry';
import { aiTutorService } from '../../services/ai/aiTutorService';

test('curriculumRegistry exposes expandable subjects and chapters 1-7', () => {
  const subjects = getAllSubjects();
  assert.ok(subjects.length >= 1);

  const all = getAllChapters();
  assert.equal(all.length, 7);
  assert.deepEqual(
    all.map((c) => c.number),
    [1, 2, 3, 4, 5, 6, 7]
  );

  const published = getChaptersByStatus('published');
  const planned = getChaptersByStatus('planned');
  assert.equal(published.length, 4);
  assert.equal(planned.length, 3);

  const ch1 = getChapterById('dc-ch1');
  assert.ok(ch1 && ch1.topics.length >= 4);

  const summary = getCurriculumSummary();
  assert.equal(summary.totalChapters, 7);
});

test('aiTutorService stays non-live and builds grounded context payload without secrets', async () => {
  assert.equal(aiTutorService.isLiveEnabled, false);
  const payload = aiTutorService.buildContextPayload({
    intent: 'explain-concept',
    level: 'beginner',
    userPrompt: 'Explain Gibbs overshoot.',
    topicContext: {
      subjectId: 'digital-communications',
      chapterId: 'dc-ch1',
      chapterTitle: 'Signals and Signal Analysis',
      topicId: 'ch1-topic-2',
      topicTitle: 'Fourier Series, Harmonics & Gibbs Phenomenon',
    },
  });

  assert.equal(payload.schemaVersion, '1.0');
  assert.equal(
    (payload.curriculumGrounding as { chapterId: string }).chapterId,
    'dc-ch1'
  );

  const response = await aiTutorService.requestGuidance({
    intent: 'explain-concept',
    level: 'beginner',
    userPrompt: 'Explain Gibbs overshoot.',
    topicContext: {
      subjectId: 'digital-communications',
      chapterId: 'dc-ch1',
      chapterTitle: 'Signals and Signal Analysis',
    },
  });
  assert.equal(response.status, 'unconfigured-milestone-5');
});
