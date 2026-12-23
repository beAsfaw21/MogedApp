import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VIRTUAL_COMPONENT_DEFINITIONS,
  buildDefaultParams,
  getComponentDefinition,
} from '../../content/virtualLab/componentRegistry.ts';
import type {
  VirtualComponentDefinition,
  VirtualComponentInstance,
  VirtualConnection,
} from '../../types/virtualLab.ts';
import {
  LEARNING_MODE_STORAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  buildSimulationExplanation,
  createDefaultOnboardingState,
  deriveOnboardingSteps,
  getSafeComponentEducation,
  isLevelVisibleInMode,
  loadLearningMode,
  loadOnboardingState,
  saveLearningMode,
  saveOnboardingState,
  type StorageLike,
} from './learningExperience.ts';
import { runCircuitSimulation } from './numericalEngine.ts';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function makeInstance(
  id: string,
  definitionType: string,
  paramOverrides: Record<string, number | string | boolean> = {}
): VirtualComponentInstance {
  const def = getComponentDefinition(definitionType);
  assert.ok(def, `Missing definition for ${definitionType}`);
  return {
    id,
    definitionType,
    displayName: def.displayName,
    position: { x: 0, y: 0 },
    dimensions: { ...def.defaultDimensions },
    params: { ...buildDefaultParams(def), ...paramOverrides },
    createdAt: 0,
  };
}

function makeConnection(
  id: string,
  sourceComponentId: string,
  sourceTerminalId: string,
  targetComponentId: string,
  targetTerminalId: string,
  signalDomain: 'baseband' | 'passband' | 'any' = 'baseband'
): VirtualConnection {
  return {
    id,
    sourceComponentId,
    sourceTerminalId,
    targetComponentId,
    targetTerminalId,
    signalDomain,
  };
}

describe('learning mode persistence and defaults', () => {
  it('defaults to beginner when storage is empty or unavailable', () => {
    assert.equal(loadLearningMode(null), 'beginner');
    assert.equal(loadLearningMode(createMemoryStorage()), 'beginner');
  });

  it('persists and restores beginner, intermediate, and advanced modes', () => {
    const storage = createMemoryStorage();
    for (const mode of ['beginner', 'intermediate', 'advanced'] as const) {
      assert.equal(saveLearningMode(mode, storage), true);
      assert.equal(loadLearningMode(storage), mode);
    }
  });

  it('falls back safely to beginner on malformed or unknown storage values', () => {
    const storage = createMemoryStorage();
    storage.store.set(LEARNING_MODE_STORAGE_KEY, '{not valid json');
    assert.equal(loadLearningMode(storage), 'beginner');

    storage.store.set(LEARNING_MODE_STORAGE_KEY, JSON.stringify({ version: 1, mode: 'expert-max' }));
    assert.equal(loadLearningMode(storage), 'beginner');

    storage.store.set(LEARNING_MODE_STORAGE_KEY, 'intermediate');
    assert.equal(loadLearningMode(storage), 'intermediate');
  });

  it('evaluates progressive visibility levels monotonically', () => {
    assert.equal(isLevelVisibleInMode('beginner', 'beginner'), true);
    assert.equal(isLevelVisibleInMode('intermediate', 'beginner'), false);
    assert.equal(isLevelVisibleInMode('advanced', 'beginner'), false);

    assert.equal(isLevelVisibleInMode('beginner', 'intermediate'), true);
    assert.equal(isLevelVisibleInMode('intermediate', 'intermediate'), true);
    assert.equal(isLevelVisibleInMode('advanced', 'intermediate'), false);

    assert.equal(isLevelVisibleInMode('beginner', 'advanced'), true);
    assert.equal(isLevelVisibleInMode('intermediate', 'advanced'), true);
    assert.equal(isLevelVisibleInMode('advanced', 'advanced'), true);
  });
});

describe('educational metadata coverage for all 17 analog components', () => {
  const REQUIRED_TYPES = [
    'sine-source',
    'multi-tone-source',
    'carrier-oscillator',
    'am-modulator',
    'dsb-sc-modulator',
    'ssb-modulator',
    'fm-modulator',
    'pm-modulator',
    'lowpass-filter',
    'bandpass-filter',
    'gain-stage',
    'envelope-detector',
    'coherent-demodulator',
    'awgn-channel',
    'attenuator-channel',
    'oscilloscope',
    'spectrum-analyzer',
  ];

  it('registers complete educational metadata for all 17 components and every parameter', () => {
    assert.equal(VIRTUAL_COMPONENT_DEFINITIONS.length, 17);
    for (const type of REQUIRED_TYPES) {
      const def = getComponentDefinition(type);
      assert.ok(def, `Component ${type} should exist in canonical registry`);
      assert.ok(def.education, `Component ${type} should have education metadata`);
      const ed = def.education;
      assert.ok(ed.purpose.trim().length > 10, `${type} purpose too short`);
      assert.ok(ed.inputExplanation.trim().length > 10, `${type} inputExplanation missing`);
      assert.ok(ed.outputExplanation.trim().length > 10, `${type} outputExplanation missing`);
      assert.ok(ed.practicalExample.trim().length > 10, `${type} practicalExample missing`);
      assert.ok(ed.commonMistakes.length >= 1, `${type} should list at least 1 common mistake`);

      for (const param of def.parameters) {
        const pEd = ed.parameterExplanations[param.id];
        assert.ok(pEd, `${type}.${param.id} missing contextual parameter explanation`);
        assert.ok(pEd.shortExplanation.trim().length > 5, `${type}.${param.id} shortExplanation empty`);
        assert.ok(pEd.physicalMeaning.trim().length > 5, `${type}.${param.id} physicalMeaning empty`);
        assert.ok(pEd.increaseEffect.trim().length > 5, `${type}.${param.id} increaseEffect empty`);
        assert.ok(pEd.decreaseEffect.trim().length > 5, `${type}.${param.id} decreaseEffect empty`);
      }
    }
  });

  it('handles missing component metadata gracefully without throwing', () => {
    const missingDefFallback = getSafeComponentEducation(null);
    assert.ok(missingDefFallback.purpose.length > 0);
    assert.deepEqual(missingDefFallback.commonMistakes, []);

    const bareDef: VirtualComponentDefinition = {
      ...VIRTUAL_COMPONENT_DEFINITIONS[0],
      education: undefined,
    };
    const bareFallback = getSafeComponentEducation(bareDef);
    assert.equal(bareFallback.purpose, bareDef.description);
    assert.ok(bareFallback.inputExplanation.length > 0);
    assert.ok(bareFallback.outputExplanation.length > 0);
  });
});

describe('onboarding checklist persistence and progress derivation', () => {
  it('persists dismissal, collapse, and progress flags safely', () => {
    const storage = createMemoryStorage();
    const initial = loadOnboardingState(storage);
    assert.equal(initial.dismissed, false);
    assert.equal(initial.collapsed, false);

    const updated = {
      ...initial,
      dismissed: true,
      configuredComponent: true,
      inspectedOutput: true,
    };
    assert.equal(saveOnboardingState(updated, storage), true);
    assert.deepEqual(loadOnboardingState(storage), updated);

    storage.store.set(ONBOARDING_STORAGE_KEY, 'corrupt');
    assert.deepEqual(loadOnboardingState(storage), createDefaultOnboardingState());
  });

  it('derives all 6 checklist steps honestly from real workspace state', () => {
    const emptySteps = deriveOnboardingSteps({
      components: [],
      connections: [],
      simulationResult: null,
      onboarding: createDefaultOnboardingState(),
    });
    assert.equal(emptySteps.length, 6);
    assert.equal(emptySteps.filter((s) => s.completed).length, 0);

    const src = makeInstance('s1', 'sine-source');
    const am = makeInstance('m1', 'am-modulator');
    const conn = makeConnection('c1', 's1', 'out', 'm1', 'message-in', 'baseband');
    const sim = runCircuitSimulation([src, am], [conn]);
    assert.equal(sim.status, 'ok');

    const fullSteps = deriveOnboardingSteps({
      components: [src, am],
      connections: [conn],
      simulationResult: sim,
      onboarding: {
        ...createDefaultOnboardingState(),
        configuredComponent: true,
        inspectedOutput: true,
      },
      selectedComponentId: 'm1',
    });
    assert.equal(fullSteps.every((s) => s.completed), true);
  });
});

describe('live simulation-derived modulation result explanations', () => {
  it('explains normal and overmodulated AM accurately from simulation output', () => {
    const src = makeInstance('src', 'sine-source', { frequencyHz: 50, amplitudeV: 1.0 });
    const amNormal = makeInstance('am', 'am-modulator', {
      carrierFreqHz: 1000,
      modulationIndex: 0.7,
      injectCarrier: true,
    });
    const conn = makeConnection('c1', 'src', 'out', 'am', 'message-in', 'baseband');
    const simNormal = runCircuitSimulation([src, amNormal], [conn]);
    assert.equal(simNormal.status, 'ok');

    const expNormal = buildSimulationExplanation({
      activeNode: simNormal.nodeOutputs.am,
      components: [src, amNormal],
      connections: [conn],
      simulationResult: simNormal,
    });
    assert.ok(expNormal);
    assert.equal(expNormal.scheme, 'am');
    assert.equal(expNormal.tone, 'good');
    assert.ok(expNormal.keyFacts.some((f) => f.label.includes('Modulation Index')));

    const amOver = makeInstance('am', 'am-modulator', {
      carrierFreqHz: 1000,
      modulationIndex: 1.3,
      injectCarrier: true,
    });
    const simOver = runCircuitSimulation([src, amOver], [conn]);
    const expOver = buildSimulationExplanation({
      activeNode: simOver.nodeOutputs.am,
      components: [src, amOver],
      connections: [conn],
      simulationResult: simOver,
    });
    assert.ok(expOver);
    assert.equal(expOver.tone, 'warning');
    assert.match(expOver.title, /Overmodulation/i);

    const amNoCarr = makeInstance('am', 'am-modulator', {
      carrierFreqHz: 1000,
      modulationIndex: 0.7,
      injectCarrier: false,
    });
    const simNoCarr = runCircuitSimulation([src, amNoCarr], [conn]);
    const expNoCarr = buildSimulationExplanation({
      activeNode: simNoCarr.nodeOutputs.am,
      components: [src, amNoCarr],
      connections: [conn],
      simulationResult: simNoCarr,
    });
    assert.ok(expNoCarr);
    assert.equal(expNoCarr.tone, 'warning');
    assert.match(expNoCarr.title, /carrier/i);
  });

  it('explains DSB-SC, SSB, and FM from live numerical simulations', () => {
    const src = makeInstance('src', 'sine-source', { frequencyHz: 50, amplitudeV: 1.0 });

    // DSB-SC + Coherent Detector
    const dsb = makeInstance('dsb', 'dsb-sc-modulator', { carrierFreqHz: 1000 });
    const coh = makeInstance('coh', 'coherent-demodulator', {
      loFreqHz: 1000,
      loPhaseDeg: 0,
      lpfCutoffHz: 250,
    });
    const dsbConns = [
      makeConnection('c1', 'src', 'out', 'dsb', 'message-in', 'baseband'),
      makeConnection('c2', 'dsb', 'rf-out', 'coh', 'rf-in', 'passband'),
    ];
    const simDsb = runCircuitSimulation([src, dsb, coh], dsbConns);
    const expDsb = buildSimulationExplanation({
      activeNode: simDsb.nodeOutputs.coh,
      components: [src, dsb, coh],
      connections: dsbConns,
      simulationResult: simDsb,
    });
    assert.ok(expDsb);
    assert.equal(expDsb.scheme, 'dsb-sc');
    assert.ok(expDsb.keyFacts.some((f) => f.label === 'Recovery Corr.' && f.value !== 'Not connected'));

    // SSB (USB)
    const ssb = makeInstance('ssb', 'ssb-modulator', {
      sideband: 'usb',
      implementation: 'filter',
      carrierFreqHz: 1200,
    });
    const ssbConns = [makeConnection('c1', 'src', 'out', 'ssb', 'message-in', 'baseband')];
    const simSsb = runCircuitSimulation([src, ssb], ssbConns);
    const expSsb = buildSimulationExplanation({
      activeNode: simSsb.nodeOutputs.ssb,
      components: [src, ssb],
      connections: ssbConns,
      simulationResult: simSsb,
    });
    assert.ok(expSsb);
    assert.equal(expSsb.scheme, 'ssb');
    assert.match(expSsb.title, /USB/);

    // FM
    const fm = makeInstance('fm', 'fm-modulator', {
      carrierFreqHz: 1500,
      freqSensitivityHzPerV: 150,
    });
    const fmConns = [makeConnection('c1', 'src', 'out', 'fm', 'message-in', 'baseband')];
    const simFm = runCircuitSimulation([src, fm], fmConns);
    const expFm = buildSimulationExplanation({
      activeNode: simFm.nodeOutputs.fm,
      components: [src, fm],
      connections: fmConns,
      simulationResult: simFm,
    });
    assert.ok(expFm);
    assert.equal(expFm.scheme, 'fm');
    assert.ok(expFm.keyFacts.some((f) => f.label === "Carson's BW"));
    assert.ok(expFm.keyFacts.some((f) => f.label === 'Mod. Index (β)'));
  });

  it('returns null for a standalone unmodulated source without fabricating modulation metrics', () => {
    const src = makeInstance('src', 'sine-source');
    const sim = runCircuitSimulation([src], []);
    const exp = buildSimulationExplanation({
      activeNode: sim.nodeOutputs.src,
      components: [src],
      connections: [],
      simulationResult: sim,
    });
    assert.equal(exp, null);
  });
});
