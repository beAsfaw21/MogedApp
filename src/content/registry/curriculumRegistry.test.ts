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

test('all published chapters 1-4 include complete topics matching topicTitles', () => {
  const published = getChaptersByStatus('published');
  assert.equal(published.length, 4);

  const seenTopicIds = new Set<string>();
  for (const ch of published) {
    const expectedCount = ch.id === 'dc-ch2' ? 5 : ch.id === 'dc-ch4' ? 3 : 4;
    assert.equal(ch.topics.length, expectedCount, `${ch.id} should have ${expectedCount} full topics`);
    assert.equal(ch.topics.length, ch.topicTitles.length, `${ch.id} topicTitles mismatch`);
    for (const topic of ch.topics) {
      assert.ok(!seenTopicIds.has(topic.id), `Duplicate topic id ${topic.id}`);
      seenTopicIds.add(topic.id);
      assert.ok(topic.equations.length >= 1, `${topic.id} missing equations`);
      assert.ok(topic.derivations.length >= 1, `${topic.id} missing derivations`);
      assert.ok(topic.workedExamples.length >= 1, `${topic.id} missing workedExamples`);
      if (
        topic.id === 'ch1-topic-2' ||
        topic.id === 'ch1-topic-3' ||
        topic.id === 'ch3-topic-2' ||
        topic.id === 'ch4-topic-1' ||
        topic.id === 'ch4-topic-4'
      ) {
        assert.equal(topic.misconceptions.length, 0, `${topic.id} misconceptions should be removed`);
        assert.equal(topic.exercises.length, 0, `${topic.id} exercises should be removed`);
        assert.equal(topic.knowledgeCheck.length, 0, `${topic.id} knowledgeCheck should be removed`);
        assert.equal(topic.summary.length, 0, `${topic.id} summary should be removed`);
        assert.equal(topic.references.length, 0, `${topic.id} references should be removed`);
      } else {
        assert.ok(topic.knowledgeCheck.length >= 1, `${topic.id} missing knowledgeCheck`);
      }
      assert.ok(topic.simulation, `${topic.id} missing simulation`);
      if (topic.id === 'ch3-topic-2') {
        assert.equal(topic.simulation.presetMode, 'bessel-carson-lab');
      } else if (topic.id === 'ch4-topic-1') {
        assert.equal(topic.simulation.presetMode, 'awgn-channel-lab');
      } else if (topic.id === 'ch4-topic-2') {
        assert.equal(topic.simulation.presetMode, 'analog-noise-fom-lab');
      } else if (topic.id === 'ch4-topic-4') {
        assert.equal(topic.simulation.presetMode, 'fm-pre-de-emphasis-lab');
      }
    }
  }
});

test('all Engineering Trade-off Lab comparisons link to valid chapters/topics and complete scenarios', async () => {
  const { getAllTradeoffs, getTradeoffsByTopicId } = await import('../tradeoffs/tradeoffRegistry');
  const { buildDefaultConditions, runSynchronizedComparison } = await import(
    '../../simulation-engine/tradeoffComparison'
  );

  const tradeoffs = getAllTradeoffs();
  assert.equal(tradeoffs.length, 12);

  // Verify Chapter 1 Part 2/3, Chapter 3 Part 2, and Chapter 4 Part 1/4 have zero linked comparison sections and zero FM/PM presets in Ch 1
  assert.equal(getTradeoffsByTopicId('ch1-topic-2').length, 0);
  assert.equal(getTradeoffsByTopicId('ch1-topic-3').length, 0);
  assert.equal(getTradeoffsByTopicId('ch3-topic-2').length, 0);
  assert.equal(getTradeoffsByTopicId('ch4-topic-1').length, 0);
  assert.equal(getTradeoffsByTopicId('ch4-topic-4').length, 0);

  const ch1 = getChapterById('dc-ch1');
  assert.ok(ch1);
  for (const t of ch1.topics) {
    assert.notEqual(t.simulation?.defaultParams.modulationScheme, 'fm');
    assert.notEqual(t.simulation?.defaultParams.modulationScheme, 'pm');
  }

  const seenIds = new Set<string>();
  const validTopicIds = new Set([
    ...getChaptersByStatus('published').flatMap((c) => c.topics.map((t) => t.id)),
    'ch3-topic-fm',
    'ch3-topic-pm',
  ]);

  for (const cmp of tradeoffs) {
    assert.ok(!seenIds.has(cmp.id), `Duplicate tradeoff id ${cmp.id}`);
    seenIds.add(cmp.id);

    const chapter = getChapterById(cmp.chapterId);
    assert.ok(chapter, `${cmp.id} invalid chapterId ${cmp.chapterId}`);
    if (cmp.id !== 'cmp-ch1-fs-vs-ft') {
      assert.ok(cmp.topicIds.length >= 1, `${cmp.id} missing topicIds`);
    }
    for (const tid of cmp.topicIds) {
      assert.ok(validTopicIds.has(tid), `${cmp.id} references unknown topic ${tid}`);
    }

    assert.ok(cmp.methods.length >= 2, `${cmp.id} needs >= 2 methods`);
    assert.ok(cmp.comparisonParameters.length >= 3, `${cmp.id} needs >= 3 comparison parameters`);
    assert.ok(cmp.decisionScenarios.length >= 1, `${cmp.id} needs >= 1 decision scenario`);
    assert.ok(cmp.references.length >= 1, `${cmp.id} needs >= 1 reference`);

    for (const scen of cmp.decisionScenarios) {
      const optIds = new Set(scen.options.map((o) => o.methodId));
      assert.ok(
        optIds.has(scen.recommendedMethodId),
        `${cmp.id}/${scen.id} recommendedMethodId missing from options`
      );
      for (const opt of scen.options) {
        assert.ok(
          Boolean(scen.optionFeedback[opt.methodId]),
          `${cmp.id}/${scen.id} missing feedback for ${opt.methodId}`
        );
      }
    }

    if (
      cmp.interactiveComparison.enabled &&
      cmp.interactiveComparison.comparisonType !== 'fourier-convergence' &&
      cmp.interactiveComparison.comparisonType !== 'analytical-only'
    ) {
      const defaults = buildDefaultConditions(cmp.interactiveComparison);
      const report = runSynchronizedComparison(cmp.methods, defaults, {
        includeSnrSweep: Boolean(cmp.interactiveComparison.showSnrSweep),
      });
      assert.ok(report.entries.length >= 2, `${cmp.id} should simulate >= 2 methods`);
      for (const entry of report.entries) {
        assert.ok(
          Number.isFinite(entry.result.measurements.outputSinadDb),
          `${cmp.id} non-finite SINAD`
        );
      }
    }
  }
});
