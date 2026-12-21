import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  areSignalDomainsCompatible,
  getComponentDefinition,
  validateParameterValue,
} from '../../content/virtualLab/componentRegistry.ts';
import {
  EXPERIMENT_CATEGORIES,
  VIRTUAL_LAB_EXPERIMENTS,
  getExperimentById,
  getExperimentsByCategory,
} from '../../content/virtualLab/experiments/index.ts';
import {
  EXPERIMENTS_STORAGE_KEY,
  completeExperimentRecord,
  createEmptyProgressStore,
  evaluateExperimentMeasurements,
  evaluateExperimentQuestion,
  getExperimentProgressRecord,
  loadExperimentsProgress,
  restartExperimentRecord,
  saveExperimentsProgress,
  saveQuestionAttempt,
  startExperimentRecord,
  toggleProcedureStep,
  updateExperimentConclusion,
  validateExperimentCircuit,
  visitExperimentStep,
} from './experimentEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';
import { EXPERIMENT_STEPS, type VirtualLabExperimentDefinition } from '../../types/virtualLabExperiments.ts';

function buildRecommendedCircuit(exp: VirtualLabExperimentDefinition) {
  let state = createInitialVirtualLabState();
  const idByType = new Map<string, string>();

  // Place required components (one per required definition type)
  for (const req of exp.requiredComponents) {
    if (req.optional) continue;
    for (let i = 0; i < req.minCount; i++) {
      state = virtualLabReducer(state, {
        type: 'ADD_COMPONENT',
        definitionType: req.definitionType,
      });
      const added = state.components[state.components.length - 1];
      if (!idByType.has(req.definitionType)) {
        idByType.set(req.definitionType, added.id);
      }
    }
  }

  // Apply recommended parameter values to placed instances
  for (const rec of exp.recommendedParameters) {
    const comp = state.components.filter((c) => c.definitionType === rec.definitionType)[
      rec.instanceIndex ?? 0
    ];
    if (!comp) continue;
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: comp.id,
      paramId: rec.paramId,
      value: rec.recommendedValue,
    });
  }

  // Wire all expected connections (required + optional if both ends exist)
  for (const conn of exp.expectedConnections) {
    const srcId = idByType.get(conn.sourceType);
    const dstId = idByType.get(conn.targetType);
    if (!srcId || !dstId) continue;
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: srcId,
        sourceTerminalId: conn.sourceTerminalId,
        targetComponentId: dstId,
        targetTerminalId: conn.targetTerminalId,
      },
    });
  }

  return state;
}

describe('Guided analog experiment definitions validity', () => {
  it('defines all 7 initial analog communication experiments with unique IDs and valid categories', () => {
    assert.equal(VIRTUAL_LAB_EXPERIMENTS.length, 7);
    assert.equal(EXPERIMENT_STEPS.length, 7);

    const expectedIds = [
      'exp-01-signal-generation',
      'exp-02-conventional-am',
      'exp-03-dsb-sc',
      'exp-04-ssb',
      'exp-05-fm',
      'exp-06-noise-snr',
      'exp-07-filter-response',
    ];
    const seen = new Set<string>();
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      assert.equal(seen.has(exp.id), false, `Duplicate experiment ID: ${exp.id}`);
      seen.add(exp.id);
      assert.ok(expectedIds.includes(exp.id), `Unexpected experiment ID: ${exp.id}`);
      assert.equal(getExperimentById(exp.id)?.id, exp.id);
      assert.ok(EXPERIMENT_CATEGORIES.some((c) => c.id === exp.category));
      assert.ok(exp.estimatedMinutes > 0);
      assert.ok(exp.learningObjectives.length >= 2);
      assert.ok(exp.theorySections.length >= 1);
      assert.ok(exp.constructionSteps.length >= 2);
      assert.ok(exp.procedureSteps.length >= 3);
      assert.ok(exp.expectedObservations.length >= 1);
      assert.ok(exp.measurementObjectives.length >= 3);
      assert.ok(exp.questions.length >= 2);
      assert.ok(exp.conclusionGuidance.keyTakeaways.length >= 2);
    }

    assert.equal(getExperimentsByCategory('all').length, 7);
    assert.equal(getExperimentsByCategory('amplitude-modulation').length, 3);
  });

  it('references only valid registry components, compatible terminals, and valid parameter bounds', () => {
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      // Required components
      for (const req of exp.requiredComponents) {
        const def = getComponentDefinition(req.definitionType);
        assert.ok(def, `${exp.id}: unknown component type "${req.definitionType}"`);
      }

      // Expected connections
      for (const conn of exp.expectedConnections) {
        const srcDef = getComponentDefinition(conn.sourceType);
        const dstDef = getComponentDefinition(conn.targetType);
        assert.ok(srcDef, `${exp.id}: unknown source type "${conn.sourceType}"`);
        assert.ok(dstDef, `${exp.id}: unknown target type "${conn.targetType}"`);

        const srcTerm = srcDef.terminals.find((t) => t.id === conn.sourceTerminalId);
        const dstTerm = dstDef.terminals.find((t) => t.id === conn.targetTerminalId);
        assert.ok(srcTerm, `${exp.id}: missing source terminal ${conn.sourceType}.${conn.sourceTerminalId}`);
        assert.ok(dstTerm, `${exp.id}: missing target terminal ${conn.targetType}.${conn.targetTerminalId}`);
        assert.equal(srcTerm.direction, 'output', `${exp.id}: ${conn.id} source must be output`);
        assert.equal(dstTerm.direction, 'input', `${exp.id}: ${conn.id} target must be input`);
        assert.equal(
          areSignalDomainsCompatible(srcTerm.domain, dstTerm.domain),
          true,
          `${exp.id}: incompatible domains on ${conn.id} (${srcTerm.domain} -> ${dstTerm.domain})`
        );
      }

      // Recommended parameters
      for (const rec of exp.recommendedParameters) {
        const def = getComponentDefinition(rec.definitionType);
        assert.ok(def, `${exp.id}: unknown param component "${rec.definitionType}"`);
        const param = def.parameters.find((p) => p.id === rec.paramId);
        assert.ok(param, `${exp.id}: unknown param ${rec.definitionType}.${rec.paramId}`);
        const validation = validateParameterValue(param, rec.recommendedValue);
        assert.equal(
          validation.valid,
          true,
          `${exp.id}: invalid recommended value ${rec.definitionType}.${rec.paramId}=${rec.recommendedValue}: ${validation.message}`
        );
      }
    }
  });
});

describe('Circuit construction validation and real simulation integration', () => {
  it('flags missing components and missing wires before marking circuit complete', () => {
    const exp = getExperimentById('exp-02-conventional-am')!;
    const emptyState = createInitialVirtualLabState();
    const emptyCheck = validateExperimentCircuit(exp, emptyState.components, emptyState.connections);
    assert.equal(emptyCheck.isCircuitComplete, false);
    assert.equal(emptyCheck.missingRequiredComponents.length, 5);
    assert.equal(emptyCheck.completedChecklistCount, 0);

    // Place components without wiring
    let partial = virtualLabReducer(emptyState, { type: 'ADD_COMPONENT', definitionType: 'sine-source' });
    partial = virtualLabReducer(partial, { type: 'ADD_COMPONENT', definitionType: 'am-modulator' });
    const partialCheck = validateExperimentCircuit(exp, partial.components, partial.connections);
    assert.equal(partialCheck.isCircuitComplete, false);
    assert.equal(partialCheck.missingRequiredComponents.length, 3);
    assert.ok(partialCheck.missingRequiredConnections.length >= 1);
  });

  it('executes all 7 recommended circuits through the real numerical engine with matching theory', () => {
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      const state = buildRecommendedCircuit(exp);
      const validation = validateExperimentCircuit(exp, state.components, state.connections);
      assert.equal(
        validation.isCircuitComplete,
        true,
        `${exp.id}: recommended circuit failed completeness check (missing comps: ${validation.missingRequiredComponents.map((c) => c.requirement.definitionType).join(',')}, missing wires: ${validation.missingRequiredConnections.map((w) => w.expected.id).join(',')})`
      );

      const simResult = runCircuitSimulation(state.components, state.connections);
      assert.equal(simResult.status, 'ok', `${exp.id}: simulation failed`);

      const comparisons = evaluateExperimentMeasurements(exp, simResult, state.components);
      assert.equal(comparisons.length, exp.measurementObjectives.length);

      for (const row of comparisons) {
        assert.notEqual(
          row.status,
          'unavailable',
          `${exp.id} -> ${row.objective.id} returned unavailable measurement`
        );
        assert.equal(
          row.withinTolerance,
          true,
          `${exp.id} -> ${row.objective.id}: measured=${row.measuredValue?.toFixed(4)} vs theory=${row.theoreticalValue?.toFixed(4)} (delta=${row.delta?.toFixed(4)})`
        );
      }
    }
  });

  it('dynamically recomputes theoretical values when students modify parameters without mutating definitions', () => {
    const exp = getExperimentById('exp-03-dsb-sc')!;
    const originalRecommended = exp.recommendedParameters.find(
      (p) => p.definitionType === 'coherent-demodulator' && p.paramId === 'loPhaseDeg'
    )?.recommendedValue;

    let state = buildRecommendedCircuit(exp);
    const demod = state.components.find((c) => c.definitionType === 'coherent-demodulator')!;
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: demod.id,
      paramId: 'loPhaseDeg',
      value: 60,
    });

    const sim = runCircuitSimulation(state.components, state.connections);
    const comparisons = evaluateExperimentMeasurements(exp, sim, state.components);
    const recRow = comparisons.find((c) => c.objective.id === 'exp3-m-rec-amp')!;

    // Ac=1.5, Am=1.0, cos(60°)=0.5 => expected 0.75 V
    assert.ok(recRow.theoreticalValue !== null && Math.abs(recRow.theoreticalValue - 0.75) < 1e-4);
    assert.equal(recRow.withinTolerance, true);

    // Original experiment definition remains untouched
    assert.equal(
      exp.recommendedParameters.find(
        (p) => p.definitionType === 'coherent-demodulator' && p.paramId === 'loPhaseDeg'
      )?.recommendedValue,
      originalRecommended
    );
  });
});

describe('Question evaluation, progress persistence, and restart lifecycle', () => {
  it('evaluates MCQ and numeric questions accurately with tolerance checks', () => {
    const exp1 = getExperimentById('exp-01-signal-generation')!;
    const numericQ = exp1.questions.find((q) => q.kind === 'numeric')!;
    const mcqQ = exp1.questions.find((q) => q.kind === 'mcq')!;

    assert.equal(evaluateExperimentQuestion(numericQ, '1.414').isCorrect, true);
    assert.equal(evaluateExperimentQuestion(numericQ, '1.42').isCorrect, true);
    assert.equal(evaluateExperimentQuestion(numericQ, '2.0').isCorrect, false);
    assert.equal(evaluateExperimentQuestion(numericQ, 'abc').validInput, false);

    assert.equal(evaluateExperimentQuestion(mcqQ, 1).isCorrect, true);
    assert.equal(evaluateExperimentQuestion(mcqQ, 0).isCorrect, false);
    assert.equal(evaluateExperimentQuestion(mcqQ, 99).validInput, false);
  });

  it('persists, reloads, completes, and restarts experiment progress safely', () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    const expId = 'exp-05-fm';
    let store = createEmptyProgressStore();
    let rec = getExperimentProgressRecord(store, expId);
    assert.equal(rec.status, 'not-started');

    rec = startExperimentRecord(rec, expId, 1000);
    assert.equal(rec.status, 'in-progress');
    assert.equal(rec.attemptCount, 1);

    rec = visitExperimentStep(rec, 'analyze', 1100);
    rec = toggleProcedureStep(rec, 0, 1200);
    rec = saveQuestionAttempt(rec, 'exp5-q1', { answer: 300, isCorrect: true, checkedAt: 1300 }, 1300);
    rec = updateExperimentConclusion(rec, 'Verified constant envelope and Bessel J0/J1 lines.', 1400);
    rec = completeExperimentRecord(rec, 1500);
    assert.equal(rec.status, 'completed');

    store = { version: 1, records: { [expId]: rec } };
    assert.equal(saveExperimentsProgress(store, storage), true);

    const reloaded = loadExperimentsProgress(storage);
    const loadedRec = getExperimentProgressRecord(reloaded, expId);
    assert.equal(loadedRec.status, 'completed');
    assert.equal(loadedRec.conclusionText, 'Verified constant envelope and Bessel J0/J1 lines.');
    assert.deepEqual(loadedRec.visitedSteps, ['intro', 'analyze']);

    // Restart & repeat increments attempt count and resets answers/steps cleanly
    const restarted = restartExperimentRecord(loadedRec, 2000);
    assert.equal(restarted.status, 'in-progress');
    assert.equal(restarted.attemptCount, 2);
    assert.equal(restarted.currentStep, 'intro');
    assert.deepEqual(restarted.visitedSteps, ['intro']);
    assert.deepEqual(restarted.completedProcedureIndices, []);
    assert.equal(Object.keys(restarted.questionAttempts).length, 0);
    assert.equal(restarted.conclusionText, '');

    // Corrupt JSON recovers cleanly
    storage.setItem(EXPERIMENTS_STORAGE_KEY, '{not valid json');
    assert.deepEqual(loadExperimentsProgress(storage), createEmptyProgressStore());
  });
});
