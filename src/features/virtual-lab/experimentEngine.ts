import type {
  VirtualComponentInstance,
  VirtualConnection,
} from '../../types/virtualLab';
import type {
  ComponentRequirementCheck,
  ConnectionRequirementCheck,
  ExperimentCircuitValidation,
  ExperimentMeasurementContext,
  ExperimentProgressRecord,
  ExperimentQuestion,
  ExperimentQuestionAttempt,
  ExperimentStepId,
  ExperimentsProgressStore,
  MeasurementComparisonRow,
  VirtualLabExperimentDefinition,
} from '../../types/virtualLabExperiments';
import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation';
import { analyzeCircuitGraph } from './circuitGraph';
import { evaluateComparison } from './measurementEngine';

export const EXPERIMENTS_STORAGE_KEY = 'mogedlab_virtual_lab_experiments_v1';

// ── Circuit Validation Against Experiment Spec ───────────────────────

/**
 * Validates the student's manually built workbench circuit against an
 * experiment's required components and expected connections.
 * Never modifies or auto-constructs the circuit.
 */
export function validateExperimentCircuit(
  experiment: VirtualLabExperimentDefinition,
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): ExperimentCircuitValidation {
  const analysis = analyzeCircuitGraph(components, connections);
  const compById = new Map<string, VirtualComponentInstance>(
    components.map((c) => [c.id, c])
  );

  const componentChecks: ComponentRequirementCheck[] = experiment.requiredComponents.map(
    (req) => {
      const matched = components.filter((c) => c.definitionType === req.definitionType);
      const satisfied = req.optional ? true : matched.length >= req.minCount;
      return {
        requirement: req,
        placedCount: matched.length,
        satisfied,
        matchedComponentIds: matched.map((c) => c.id),
      };
    }
  );

  const connectionChecks: ConnectionRequirementCheck[] = experiment.expectedConnections.map(
    (expected) => {
      const match = connections.find((conn) => {
        const src = compById.get(conn.sourceComponentId);
        const dst = compById.get(conn.targetComponentId);
        if (!src || !dst) return false;
        return (
          src.definitionType === expected.sourceType &&
          conn.sourceTerminalId === expected.sourceTerminalId &&
          dst.definitionType === expected.targetType &&
          conn.targetTerminalId === expected.targetTerminalId
        );
      });
      return {
        expected,
        satisfied: Boolean(match),
        matchedConnectionId: match?.id,
      };
    }
  );

  const missingRequiredComponents = componentChecks.filter(
    (c) => !c.requirement.optional && !c.satisfied
  );
  const missingRequiredConnections = connectionChecks.filter(
    (c) => c.expected.required && !c.satisfied
  );
  const hasUnsupportedCycles = analysis.cycles.some(
    (c) => c.classification === 'unsupported-feedback'
  );

  const requiredCompTotal = componentChecks.filter((c) => !c.requirement.optional).length;
  const requiredConnTotal = connectionChecks.filter((c) => c.expected.required).length;
  const completedChecklistCount =
    componentChecks.filter((c) => !c.requirement.optional && c.satisfied).length +
    connectionChecks.filter((c) => c.expected.required && c.satisfied).length;

  return {
    componentChecks,
    connectionChecks,
    missingRequiredComponents,
    missingRequiredConnections,
    isCircuitComplete:
      missingRequiredComponents.length === 0 &&
      missingRequiredConnections.length === 0 &&
      !hasUnsupportedCycles,
    hasUnsupportedCycles,
    completedChecklistCount,
    totalChecklistCount: requiredCompTotal + requiredConnTotal,
  };
}

// ── Live Numerical vs Theoretical Comparison ─────────────────────────

export function buildMeasurementContext(
  simulation: VirtualLabSimulationResult,
  components: readonly VirtualComponentInstance[]
): ExperimentMeasurementContext {
  const getComponentByType = (definitionType: string, index = 0) =>
    components.filter((c) => c.definitionType === definitionType)[index];

  const getOutputByType = (definitionType: string, index = 0) => {
    const comp = getComponentByType(definitionType, index);
    if (!comp) return undefined;
    return simulation.nodeOutputs[comp.id];
  };

  return {
    simulation,
    components,
    getComponentByType,
    getOutputByType,
  };
}

/**
 * Evaluates every measurement objective in an experiment against actual
 * simulation outputs and theoretical equations parameterized by the
 * student's current workbench settings.
 */
export function evaluateExperimentMeasurements(
  experiment: VirtualLabExperimentDefinition,
  simulation: VirtualLabSimulationResult | null,
  components: readonly VirtualComponentInstance[]
): MeasurementComparisonRow[] {
  if (!simulation || simulation.status !== 'ok') {
    return experiment.measurementObjectives.map((objective) => ({
      objective,
      componentName: null,
      theoreticalValue: null,
      measuredValue: null,
      delta: null,
      percentError: null,
      withinTolerance: null,
      status: 'unavailable',
    }));
  }

  const ctx = buildMeasurementContext(simulation, components);

  return experiment.measurementObjectives.map((objective) => {
    const comp = ctx.getComponentByType(
      objective.componentType,
      objective.instanceIndex ?? 0
    );
    const nodeOut = comp ? simulation.nodeOutputs[comp.id] : undefined;

    let measuredValue: number | null = null;
    if (objective.extractMeasured) {
      const raw = objective.extractMeasured(ctx);
      measuredValue = raw !== null && Number.isFinite(raw) ? raw : null;
    } else if (objective.metricKey && nodeOut) {
      const raw = nodeOut.measurements[objective.metricKey];
      measuredValue = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    }

    const rawTheory = objective.computeTheoretical(ctx);
    const theoreticalValue =
      rawTheory !== null && Number.isFinite(rawTheory) ? rawTheory : null;

    const compared = evaluateComparison({
      id: objective.id,
      label: objective.label,
      category: 'signal',
      unit: objective.unit,
      formula: objective.theoreticalFormula,
      theoreticalValue,
      measuredValue,
      toleranceAbs: objective.toleranceAbs,
      toleranceRel: objective.toleranceRel,
      explanation: objective.discrepancyNote,
    });

    if (compared.status === 'unavailable') {
      return {
        objective,
        componentName: comp?.displayName ?? null,
        theoreticalValue: compared.theoreticalValue,
        measuredValue: compared.measuredValue,
        delta: null,
        percentError: null,
        withinTolerance: null,
        status: 'unavailable',
      };
    }

    return {
      objective,
      componentName: comp?.displayName ?? null,
      theoreticalValue: compared.theoreticalValue,
      measuredValue: compared.measuredValue,
      delta: compared.absoluteDiff,
      percentError: compared.relativeErrorPct,
      withinTolerance: compared.status === 'match',
      status: compared.status,
    };
  });
}

// ── Question Evaluation ──────────────────────────────────────────────

export function evaluateExperimentQuestion(
  question: ExperimentQuestion,
  rawAnswer: number | string
): { validInput: boolean; isCorrect: boolean; normalizedAnswer: number | string; feedback: string } {
  if (question.kind === 'mcq') {
    const idx = typeof rawAnswer === 'number' ? rawAnswer : Number.parseInt(String(rawAnswer), 10);
    if (!Number.isInteger(idx) || idx < 0 || idx >= question.options.length) {
      return {
        validInput: false,
        isCorrect: false,
        normalizedAnswer: '',
        feedback: 'Select one of the answer choices before checking.',
      };
    }
    const isCorrect = idx === question.correctIndex;
    return {
      validInput: true,
      isCorrect,
      normalizedAnswer: idx,
      feedback: isCorrect ? `Correct. ${question.explanation}` : `Not quite. ${question.explanation}`,
    };
  }

  const parsed = typeof rawAnswer === 'number' ? rawAnswer : Number(String(rawAnswer).trim());
  if (String(rawAnswer).trim() === '' || !Number.isFinite(parsed)) {
    return {
      validInput: false,
      isCorrect: false,
      normalizedAnswer: String(rawAnswer),
      feedback: 'Enter a valid numeric value.',
    };
  }
  const isCorrect = Math.abs(parsed - question.expectedValue) <= question.toleranceAbs;
  return {
    validInput: true,
    isCorrect,
    normalizedAnswer: parsed,
    feedback: isCorrect
      ? `Correct (${question.expectedValue} ${question.unit} ± ${question.toleranceAbs}). ${question.explanation}`
      : `Expected ≈ ${question.expectedValue} ${question.unit} (±${question.toleranceAbs}). ${question.explanation}`,
  };
}

// ── Progress Persistence & Lifecycle ─────────────────────────────────

export function createEmptyProgressStore(): ExperimentsProgressStore {
  return { version: 1, records: {} };
}

export function createDefaultProgressRecord(
  experimentId: string,
  now = Date.now()
): ExperimentProgressRecord {
  return {
    experimentId,
    status: 'not-started',
    currentStep: 'intro',
    visitedSteps: ['intro'],
    completedProcedureIndices: [],
    questionAttempts: {},
    conclusionText: '',
    lastSimulation: null,
    startedAt: null,
    updatedAt: now,
    completedAt: null,
    attemptCount: 0,
  };
}

export function getExperimentProgressRecord(
  store: ExperimentsProgressStore,
  experimentId: string
): ExperimentProgressRecord {
  return store.records[experimentId] ?? createDefaultProgressRecord(experimentId);
}

export function startExperimentRecord(
  existing: ExperimentProgressRecord | undefined,
  experimentId: string,
  now = Date.now()
): ExperimentProgressRecord {
  if (!existing || existing.status === 'not-started') {
    return {
      ...createDefaultProgressRecord(experimentId, now),
      status: 'in-progress',
      startedAt: now,
      updatedAt: now,
      attemptCount: 1,
    };
  }
  return {
    ...existing,
    status: existing.status === 'completed' ? 'completed' : 'in-progress',
    updatedAt: now,
  };
}

export function visitExperimentStep(
  record: ExperimentProgressRecord,
  step: ExperimentStepId,
  now = Date.now()
): ExperimentProgressRecord {
  const visitedSteps = record.visitedSteps.includes(step)
    ? record.visitedSteps
    : [...record.visitedSteps, step];
  return {
    ...record,
    status: record.status === 'not-started' ? 'in-progress' : record.status,
    currentStep: step,
    visitedSteps,
    startedAt: record.startedAt ?? now,
    updatedAt: now,
  };
}

export function toggleProcedureStep(
  record: ExperimentProgressRecord,
  index: number,
  now = Date.now()
): ExperimentProgressRecord {
  const exists = record.completedProcedureIndices.includes(index);
  const completedProcedureIndices = exists
    ? record.completedProcedureIndices.filter((i) => i !== index)
    : [...record.completedProcedureIndices, index].sort((a, b) => a - b);
  return {
    ...record,
    status: record.status === 'not-started' ? 'in-progress' : record.status,
    completedProcedureIndices,
    startedAt: record.startedAt ?? now,
    updatedAt: now,
  };
}

export function saveQuestionAttempt(
  record: ExperimentProgressRecord,
  questionId: string,
  attempt: ExperimentQuestionAttempt,
  now = Date.now()
): ExperimentProgressRecord {
  return {
    ...record,
    status: record.status === 'not-started' ? 'in-progress' : record.status,
    questionAttempts: {
      ...record.questionAttempts,
      [questionId]: attempt,
    },
    startedAt: record.startedAt ?? now,
    updatedAt: now,
  };
}

export function updateExperimentConclusion(
  record: ExperimentProgressRecord,
  text: string,
  now = Date.now()
): ExperimentProgressRecord {
  return {
    ...record,
    status: record.status === 'not-started' ? 'in-progress' : record.status,
    conclusionText: text,
    startedAt: record.startedAt ?? now,
    updatedAt: now,
  };
}

export function completeExperimentRecord(
  record: ExperimentProgressRecord,
  now = Date.now()
): ExperimentProgressRecord {
  return {
    ...record,
    status: 'completed',
    completedAt: now,
    updatedAt: now,
    startedAt: record.startedAt ?? now,
  };
}

/**
 * Restarts an experiment cleanly while incrementing attemptCount so students
 * can repeat labs from Step 1 without losing track of repeated practice.
 */
export function restartExperimentRecord(
  record: ExperimentProgressRecord,
  now = Date.now()
): ExperimentProgressRecord {
  return {
    experimentId: record.experimentId,
    status: 'in-progress',
    currentStep: 'intro',
    visitedSteps: ['intro'],
    completedProcedureIndices: [],
    questionAttempts: {},
    conclusionText: '',
    lastSimulation: null,
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    attemptCount: record.attemptCount + 1,
  };
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function resolveDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadExperimentsProgress(
  storage: StorageLike | null = resolveDefaultStorage()
): ExperimentsProgressStore {
  if (!storage) return createEmptyProgressStore();
  try {
    const raw = storage.getItem(EXPERIMENTS_STORAGE_KEY);
    if (!raw) return createEmptyProgressStore();
    const parsed = JSON.parse(raw) as Partial<ExperimentsProgressStore>;
    if (!parsed || parsed.version !== 1 || typeof parsed.records !== 'object' || !parsed.records) {
      return createEmptyProgressStore();
    }
    return {
      version: 1,
      records: parsed.records,
    };
  } catch {
    return createEmptyProgressStore();
  }
}

export function saveExperimentsProgress(
  store: ExperimentsProgressStore,
  storage: StorageLike | null = resolveDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(EXPERIMENTS_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}
