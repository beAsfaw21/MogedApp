import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../simulation-engine/engine';
import {
  getMobileSimulationGuide,
  type MobileSimulationParamsState,
} from './mobileSimulationGuides';

describe('mobileSimulationGuides', () => {
  it('provides valid beginner presets and dynamic observations for every published topic', () => {
    const publishedChapters = getAllChapters().filter((c) => c.status === 'published');
    assert.ok(publishedChapters.length >= 4);

    for (const ch of publishedChapters) {
      for (const topic of ch.topics) {
        const guideKey = topic.simulation?.presetMode
          ? topic.simulation.presetMode
          : topic.id === 'ch4-topic-2'
            ? 'pre-post-snr-explorer'
            : topic.id === 'ch4-topic-4'
              ? 'fm-threshold-tradeoff'
              : 'waveform-explorer';

        const guide = getMobileSimulationGuide(guideKey);
        assert.ok(guide.exploreSummary.length > 10, `Missing exploreSummary for ${topic.id}`);

        const baseState: MobileSimulationParamsState = {
          waveform: topic.simulation?.defaultParams.waveform ?? 'sine',
          frequencyHz: topic.simulation?.defaultParams.frequencyHz ?? 40,
          carrierFreqHz: topic.simulation?.defaultParams.carrierFreqHz ?? 640,
          harmonicsCount: topic.simulation?.defaultParams.harmonicsCount ?? 7,
          modIndex: topic.simulation?.defaultParams.modulationIndex ?? 0.85,
          loPhaseErrorEnabled: false,
          loPhaseErrorDeg: topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0,
          loFreqErrorEnabled: false,
          loFreqErrorHz: 0,
          attenuationDb: 0,
          awgnEnabled: topic.simulation?.defaultParams.awgnEnabled ?? true,
          snrDb: topic.simulation?.defaultParams.snrDb ?? 18,
          demodOverride:
            topic.simulation?.defaultParams.demodulationScheme === 'envelope'
              ? 'envelope'
              : 'coherent',
          schemeOverride:
            topic.simulation?.defaultParams.modulationScheme &&
            topic.simulation.defaultParams.modulationScheme !== 'baseband'
              ? topic.simulation.defaultParams.modulationScheme
              : 'fm',
        };

        for (const tier of ['basic', 'intermediate', 'custom'] as const) {
          const preset = guide.presets[tier];
          assert.ok(preset.label.length > 0);
          assert.ok(preset.summary.length > 0);
          const merged = { ...baseState, ...preset.apply(baseState) };

          const cfg = createDefaultSimulationConfig();
          cfg.source.waveform = merged.waveform;
          cfg.source.frequencyHz = merged.frequencyHz;
          cfg.source.harmonicsCount = merged.harmonicsCount;
          cfg.txRx.carrierFrequencyHz = merged.carrierFreqHz;
          const res = runSimulation(ensureAdequateSampling(cfg));
          const obs = guide.observe(merged, res.measurements);
          assert.ok(obs.statusLabel.length > 0);
          assert.ok(obs.headline.length > 0);
          assert.ok(obs.explanation.length > 0);
        }
      }
    }
  });
});
