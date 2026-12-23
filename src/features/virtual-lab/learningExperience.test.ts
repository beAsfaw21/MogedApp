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
import {
  RF_GLOSSARY_ENTRIES,
  filterRfGlossary,
} from '../../content/virtualLab/rfGlossary.ts';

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

  it('explains PM with kp, peak phase deviation, constant envelope, and PM vs FM distinction', () => {
    const src = makeInstance('src', 'sine-source', { frequencyHz: 50, amplitudeV: 1.0 });
    const pm = makeInstance('pm', 'pm-modulator', {
      carrierFreqHz: 1500,
      phaseSensitivityRadPerV: 1.5,
      carrierAmplitudeV: 1.0,
    });
    const conns = [makeConnection('c1', 'src', 'out', 'pm', 'message-in', 'baseband')];
    const sim = runCircuitSimulation([src, pm], conns);
    assert.equal(sim.status, 'ok');

    const exp = buildSimulationExplanation({
      activeNode: sim.nodeOutputs.pm,
      components: [src, pm],
      connections: conns,
      simulationResult: sim,
    });
    assert.ok(exp);
    assert.equal(exp.scheme, 'pm');
    assert.equal(exp.tone, 'good');
    assert.ok(exp.keyFacts.some((f) => f.label === 'Phase Sens. (kp)' && f.value.includes('rad/V')));
    assert.ok(exp.keyFacts.some((f) => f.label === 'Peak Δφ' && f.value.includes('rad')));
    assert.ok(exp.keyFacts.some((f) => f.label === 'Envelope Ripple'));
    assert.ok(exp.takeaways.some((t) => /Unlike FM/i.test(t)));
    assert.ok(exp.technicalDetails.some((d) => d.includes('s(t) = Ac·cos(2πfct + kp·m(t))')));
  });

  it('explains LPF and BPF honestly as causal biquad IIR filters (not ideal brick-wall)', () => {
    const multi = makeInstance('mt', 'multi-tone-source');
    const lpf = makeInstance('lpf', 'lowpass-filter', {
      cutoffHz: 200,
      order: 4,
      topology: 'butterworth',
    });
    const lpfConns = [makeConnection('c1', 'mt', 'out', 'lpf', 'in', 'baseband')];
    const simLpf = runCircuitSimulation([multi, lpf], lpfConns);
    assert.equal(simLpf.status, 'ok');

    const expLpf = buildSimulationExplanation({
      activeNode: simLpf.nodeOutputs.lpf,
      components: [multi, lpf],
      connections: lpfConns,
      simulationResult: simLpf,
    });
    assert.ok(expLpf);
    assert.equal(expLpf.scheme, 'lpf');
    assert.ok(expLpf.keyFacts.some((f) => f.label === 'Cutoff (−3 dB)'));
    assert.ok(expLpf.keyFacts.some((f) => f.label === 'Roll-off Slope' && f.value.includes('−80 dB/dec')));
    assert.ok(expLpf.keyFacts.some((f) => f.label === 'Output 99% BW'));
    assert.ok(expLpf.takeaways.some((t) => /causal IIR filter/i.test(t) && /NOT an ideal brick-wall/i.test(t)));

    const src = makeInstance('src', 'sine-source', { frequencyHz: 60, amplitudeV: 1.0 });
    const am = makeInstance('am', 'am-modulator', { carrierFreqHz: 1000, modulationIndex: 0.7 });
    const bpf = makeInstance('bpf', 'bandpass-filter', {
      centerFreqHz: 1000,
      bandwidthHz: 300,
      order: 4,
    });
    const bpfConns = [
      makeConnection('c1', 'src', 'out', 'am', 'message-in', 'baseband'),
      makeConnection('c2', 'am', 'rf-out', 'bpf', 'in', 'passband'),
    ];
    const simBpf = runCircuitSimulation([src, am, bpf], bpfConns);
    assert.equal(simBpf.status, 'ok');

    const expBpf = buildSimulationExplanation({
      activeNode: simBpf.nodeOutputs.bpf,
      components: [src, am, bpf],
      connections: bpfConns,
      simulationResult: simBpf,
    });
    assert.ok(expBpf);
    assert.equal(expBpf.scheme, 'bpf');
    assert.match(expBpf.badge, /Q≈3\.3/);
    assert.ok(expBpf.keyFacts.some((f) => f.label === 'Passband [fL, fH]'));
    assert.ok(expBpf.takeaways.some((t) => /causal IIR band-pass/i.test(t)));
  });

  it('explains single-stage and multi-stage AWGN with V² vs Ω and Friis NF scope distinctions', () => {
    const src = makeInstance('src', 'sine-source', { frequencyHz: 100, amplitudeV: 1.0 });
    const ch1 = makeInstance('ch1', 'awgn-channel', { snrDb: 18, noiseSeed: 11 });
    const conns1 = [makeConnection('c1', 'src', 'out', 'ch1', 'in', 'any')];
    const sim1 = runCircuitSimulation([src, ch1], conns1);
    assert.equal(sim1.status, 'ok');

    const exp1 = buildSimulationExplanation({
      activeNode: sim1.nodeOutputs.ch1,
      components: [src, ch1],
      connections: conns1,
      simulationResult: sim1,
    });
    assert.ok(exp1);
    assert.equal(exp1.scheme, 'awgn');
    assert.equal(exp1.badge, 'AWGN · NOISE');
    assert.ok(exp1.keyFacts.some((f) => f.label === 'Measured SNR' && f.value.includes('dB')));
    assert.ok(exp1.keyFacts.some((f) => f.label === 'Noise Var. (Pn)' && f.value.includes('V²')));
    assert.ok(exp1.takeaways.some((t) => /load impedance/i.test(t) && /Ω/.test(t)));
    assert.ok(exp1.technicalDetails.some((d) => /Friis cascaded noise/i.test(d)));

    const ch2 = makeInstance('ch2', 'awgn-channel', { snrDb: 10, noiseSeed: 29 });
    const conns2 = [
      makeConnection('c1', 'src', 'out', 'ch1', 'in', 'any'),
      makeConnection('c2', 'ch1', 'out', 'ch2', 'in', 'any'),
    ];
    const sim2 = runCircuitSimulation([src, ch1, ch2], conns2);
    assert.equal(sim2.status, 'ok');

    const exp2 = buildSimulationExplanation({
      activeNode: sim2.nodeOutputs.ch2,
      components: [src, ch1, ch2],
      connections: conns2,
      simulationResult: sim2,
    });
    assert.ok(exp2);
    assert.equal(exp2.scheme, 'awgn');
    assert.equal(exp2.badge, 'AWGN · 2 STAGES');
    assert.ok(exp2.takeaways.some((t) => /Multi-stage view/i.test(t)));
  });
});

describe('RF glossary completeness and search behavior', () => {
  const REQUIRED_TL_IDS = [
    'characteristic-impedance',
    'reflection-coefficient',
    'incident-reflected-waves',
    'standing-waves',
    'vswr',
    'return-loss',
    'electrical-length',
    'propagation-constant',
    'input-impedance',
  ];
  const REQUIRED_TWO_PORT_IDS = [
    's-parameters',
    's11',
    's21',
    's12',
    's22',
    'reference-impedance',
    'insertion-loss',
    'reciprocity',
    'passivity',
    'losslessness',
    'stability',
    'port-matching',
  ];

  it('contains all 21 required terms (9 transmission-line + 12 two-port) with full educational fields', () => {
    const ids = new Set(RF_GLOSSARY_ENTRIES.map((e) => e.id));
    assert.equal(RF_GLOSSARY_ENTRIES.length, 21);

    for (const id of REQUIRED_TL_IDS) {
      assert.ok(ids.has(id), `Missing transmission-line glossary entry: ${id}`);
    }
    for (const id of REQUIRED_TWO_PORT_IDS) {
      assert.ok(ids.has(id), `Missing two-port glossary entry: ${id}`);
    }

    for (const entry of RF_GLOSSARY_ENTRIES) {
      assert.ok(entry.term.trim().length > 1, `${entry.id} missing term`);
      assert.ok(entry.plainDefinition.trim().length > 10, `${entry.id} missing plainDefinition`);
      assert.ok(entry.physicalExplanation.trim().length > 10, `${entry.id} missing physicalExplanation`);
      assert.ok(entry.practicalInterpretation.trim().length > 10, `${entry.id} missing practicalInterpretation`);
      assert.ok(entry.commonMisconception.trim().length > 10, `${entry.id} missing commonMisconception`);
    }
  });

  it('filters glossary entries accurately by category, term, symbol, and tags', () => {
    assert.equal(filterRfGlossary('', 'all').length, 21);
    assert.equal(filterRfGlossary('', 'transmission-line').length, 9);
    assert.equal(filterRfGlossary('', 'two-port').length, 12);

    const vswrMatches = filterRfGlossary('VSWR', 'all');
    assert.ok(vswrMatches.some((e) => e.id === 'vswr'));

    const gammaMatches = filterRfGlossary('Γ', 'transmission-line');
    assert.ok(gammaMatches.some((e) => e.id === 'reflection-coefficient'));

    const s21Matches = filterRfGlossary('gain', 'two-port');
    assert.ok(s21Matches.some((e) => e.id === 's21' || e.id === 'insertion-loss'));

    assert.equal(filterRfGlossary('zzznomatch999', 'all').length, 0);
  });
});
