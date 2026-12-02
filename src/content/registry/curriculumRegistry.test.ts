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

test('all engineering applications include valid signal chain steps and working lab presets', async () => {
  const { engineeringApplications } = await import('../applications');
  const { createDefaultSimulationConfig, runSimulation } = await import(
    '../../simulation-engine/engine'
  );

  assert.ok(engineeringApplications.length >= 6);
  for (const app of engineeringApplications) {
    assert.ok(app.signalChainSteps && app.signalChainSteps.length === 4, `${app.id} missing 4-stage chain`);
    assert.ok(app.labPreset, `${app.id} missing labPreset`);
    const cfg = createDefaultSimulationConfig();
    cfg.source.waveform = app.labPreset.waveform;
    cfg.source.frequencyHz = app.labPreset.frequencyHz;
    if (app.labPreset.dutyCycle !== undefined) cfg.source.dutyCycle = app.labPreset.dutyCycle;
    cfg.txRx.modulation = app.labPreset.modulation;
    cfg.txRx.demodulation = app.labPreset.demodulation;
    if (app.labPreset.amModulationIndex !== undefined) {
      cfg.txRx.amModulationIndex = app.labPreset.amModulationIndex;
    }
    if (app.labPreset.fmBeta !== undefined) cfg.txRx.fmBeta = app.labPreset.fmBeta;
    if (app.labPreset.pmDeviationRad !== undefined) {
      cfg.txRx.pmDeviationRad = app.labPreset.pmDeviationRad;
    }
    if (app.labPreset.carrierFrequencyHz !== undefined) {
      cfg.txRx.carrierFrequencyHz = app.labPreset.carrierFrequencyHz;
    }
    if (app.labPreset.attenuationDb !== undefined) {
      cfg.channel.attenuationDb = app.labPreset.attenuationDb;
    }
    cfg.channel.awgnEnabled = app.labPreset.awgnEnabled;
    cfg.channel.snrDb = app.labPreset.snrDb;
    cfg.channel.multipathEnabled = Boolean(app.labPreset.multipathEnabled);

    const res = runSimulation(cfg);
    assert.ok(Number.isFinite(res.measurements.outputSinadDb), `${app.id} invalid SINAD`);
    assert.ok(res.measurements.carsonBandwidthHz > 0, `${app.id} invalid bandwidth`);
    assert.ok(res.measurements.txPowerW > 0, `${app.id} invalid txPower`);
  }
});

test('all published chapters 1-4 include 4 complete topics matching topicTitles', () => {
  const published = getChaptersByStatus('published');
  assert.equal(published.length, 4);

  const seenTopicIds = new Set<string>();
  for (const ch of published) {
    assert.equal(ch.topics.length, 4, `${ch.id} should have 4 full topics`);
    assert.equal(ch.topics.length, ch.topicTitles.length, `${ch.id} topicTitles mismatch`);
    for (const topic of ch.topics) {
      assert.ok(!seenTopicIds.has(topic.id), `Duplicate topic id ${topic.id}`);
      seenTopicIds.add(topic.id);
      assert.ok(topic.equations.length >= 1, `${topic.id} missing equations`);
      assert.ok(topic.derivations.length >= 1, `${topic.id} missing derivations`);
      assert.ok(topic.workedExamples.length >= 1, `${topic.id} missing workedExamples`);
      assert.ok(topic.knowledgeCheck.length >= 1, `${topic.id} missing knowledgeCheck`);
      assert.ok(topic.simulation, `${topic.id} missing simulation`);
    }
  }
});
