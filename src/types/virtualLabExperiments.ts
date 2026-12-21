import type { VirtualParameterValue } from './virtualLab';
import type { SignalMeasurements, VirtualLabSimulationResult } from './virtualLabSimulation';
import type { VirtualComponentInstance } from './virtualLab';

/**
 * Strongly typed architecture for Guided Analog Communication Experiments.
 *
 * Strictly decoupled from React/UI rendering and from the core simulation
 * engine. Definitions are immutable data paired with pure theoretical
 * expectation calculators so student parameter edits never mutate templates.
 */

export type ExperimentCategory =
  | 'fundamentals'
  | 'amplitude-modulation'
  | 'angle-modulation'
  | 'noise-and-channels'
  | 'filtering';

export type ExperimentDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type ExperimentStatus = 'not-started' | 'in-progress' | 'completed';

export type ExperimentStepId =
  | 'intro'
  | 'equipment'
  | 'construct'
  | 'configure'
  | 'simulate'
  | 'analyze'
  | 'conclude';

export interface ExperimentStepMeta {
  id: ExperimentStepId;
  number: number;
  label: string;
  shortLabel: string;
}

export const EXPERIMENT_STEPS: readonly ExperimentStepMeta[] = [
  { id: 'intro', number: 1, label: 'Introduction', shortLabel: 'Intro' },
  { id: 'equipment', number: 2, label: 'Equipment', shortLabel: 'Equip' },
  { id: 'construct', number: 3, label: 'Circuit Construction', shortLabel: 'Build' },
  { id: 'configure', number: 4, label: 'Configuration', shortLabel: 'Config' },
  { id: 'simulate', number: 5, label: 'Simulation', shortLabel: 'Run' },
  { id: 'analyze', number: 6, label: 'Analysis', shortLabel: 'Analyze' },
  { id: 'conclude', number: 7, label: 'Questions & Conclusion', shortLabel: 'Review' },
] as const;

export interface ExperimentCategoryMeta {
  id: ExperimentCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface ExperimentTheorySection {
  heading: string;
  body: string;
  latexEquations?: string[];
}

export interface ExperimentComponentRequirement {
  /** Must match a stable `type` in `VIRTUAL_COMPONENT_DEFINITIONS`. */
  definitionType: string;
  /** Semantic role label used in instructions (e.g., "Message Source"). */
  role: string;
  /** Plain-language explanation of why this block is needed. */
  purpose: string;
  /** Minimum number of instances of this type required in the circuit. */
  minCount: number;
  /** Recommended count (defaults to minCount). */
  recommendedCount?: number;
  /** Whether the block is optional for extended exploration. */
  optional?: boolean;
}

export interface ExperimentExpectedConnection {
  id: string;
  sourceType: string;
  sourceTerminalId: string;
  targetType: string;
  targetTerminalId: string;
  /** Human-readable wiring instruction shown in Step 3. */
  instruction: string;
  /** Optional rationale explaining what signal flows along the wire. */
  signalNote?: string;
  /** Whether missing this connection blocks construction completion. */
  required: boolean;
}

export interface ExperimentRecommendedParam {
  definitionType: string;
  paramId: string;
  recommendedValue: VirtualParameterValue;
  unit?: string;
  rationale: string;
  /** Optional zero-based index if multiple instances of the same type exist. */
  instanceIndex?: number;
}

export interface ExperimentMeasurementContext {
  simulation: VirtualLabSimulationResult;
  components: readonly VirtualComponentInstance[];
  /** Lookup helper returning the first placed component matching a registry type. */
  getComponentByType: (definitionType: string, index?: number) => VirtualComponentInstance | undefined;
  /** Lookup helper returning the simulation output node for a placed component type. */
  getOutputByType: (definitionType: string, index?: number) => VirtualLabSimulationResult['nodeOutputs'][string] | undefined;
}

export type MeasurementMetricKey = keyof Pick<
  SignalMeasurements,
  | 'peakAmplitudeV'
  | 'peakToPeakV'
  | 'rmsV'
  | 'dcOffsetV'
  | 'meanPowerV2'
  | 'powerDbv'
  | 'dominantFreqHz'
  | 'occupiedBandwidthHz'
  | 'measuredSnrDb'
  | 'estimatedModulationIndex'
  | 'appliedDelayMs'
>;

export interface ExperimentMeasurementObjective {
  id: string;
  label: string;
  /** Component type whose simulation output node is inspected. */
  componentType: string;
  /** Optional zero-based instance index for repeated component types. */
  instanceIndex?: number;
  /** Measurement key or custom extractor from the real simulation result. */
  metricKey?: MeasurementMetricKey;
  /** Custom extractor for derived numerical metrics (e.g., FFT sideband peak, passband attenuation). */
  extractMeasured?: (ctx: ExperimentMeasurementContext) => number | null;
  /** Exact physical unit string (e.g., "V", "Hz", "dB", "V²", "ms", "—"). */
  unit: string;
  /** Decimal precision for display. */
  precision: number;
  /** Symbolic formula displayed alongside the ideal theoretical value. */
  theoreticalFormula: string;
  /** Computes ideal theoretical value from the student's actual placed component parameters. */
  computeTheoretical: (ctx: ExperimentMeasurementContext) => number | null;
  /** Absolute acceptable tolerance between numerical and ideal theoretical values. */
  toleranceAbs: number;
  /** Optional relative tolerance (fraction, e.g. 0.08 = 8%) combined with toleranceAbs. */
  toleranceRel?: number;
  /** Explanation of why the numerical result may differ from the ideal equation. */
  discrepancyNote: string;
}

export interface ExperimentObservationPrompt {
  id: string;
  title: string;
  expectation: string;
  modelLimitNote?: string;
}

export interface ExperimentMCQQuestion {
  id: string;
  kind: 'mcq';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  category: 'conceptual' | 'analytical';
}

export interface ExperimentNumericQuestion {
  id: string;
  kind: 'numeric';
  prompt: string;
  expectedValue: number;
  toleranceAbs: number;
  unit: string;
  hint?: string;
  explanation: string;
  category: 'conceptual' | 'analytical';
}

export type ExperimentQuestion = ExperimentMCQQuestion | ExperimentNumericQuestion;

export interface ExperimentAnalysisNote {
  factor: string;
  explanation: string;
}

export interface VirtualLabExperimentDefinition {
  /** Unique stable identifier (never rename once published). */
  id: string;
  /** Numeric lab order (1..7). */
  number: number;
  title: string;
  shortTitle: string;
  description: string;
  engineeringProblem: string;
  category: ExperimentCategory;
  difficulty: ExperimentDifficulty;
  estimatedMinutes: number;
  learningObjectives: string[];
  prerequisites?: string[];
  theorySections: ExperimentTheorySection[];
  requiredComponents: ExperimentComponentRequirement[];
  expectedConnections: ExperimentExpectedConnection[];
  recommendedParameters: ExperimentRecommendedParam[];
  constructionSteps: string[];
  procedureSteps: string[];
  expectedObservations: ExperimentObservationPrompt[];
  measurementObjectives: ExperimentMeasurementObjective[];
  analysisNotes: ExperimentAnalysisNote[];
  /** Honest note describing any engine/component limitation relevant to this lab. */
  modelLimitationBanner?: string;
  questions: ExperimentQuestion[];
  conclusionGuidance: {
    summaryPrompt: string;
    keyTakeaways: string[];
    placeholder: string;
  };
  /** Optional link label to MogedLab's pre-built interactive theory lab. */
  relatedLabNote?: string;
}

// ── Progress Tracking Types ──────────────────────────────────────────

export interface ExperimentQuestionAttempt {
  answer: number | string;
  isCorrect: boolean;
  checkedAt: number;
}

export interface ExperimentLastSimulationSummary {
  executedAt: number;
  passedObjectives: number;
  totalObjectives: number;
  sampleRateHz: number;
  sampleCount: number;
  dfHz: number;
}

export interface ExperimentProgressRecord {
  experimentId: string;
  status: ExperimentStatus;
  currentStep: ExperimentStepId;
  visitedSteps: ExperimentStepId[];
  completedProcedureIndices: number[];
  questionAttempts: Record<string, ExperimentQuestionAttempt>;
  conclusionText: string;
  lastSimulation: ExperimentLastSimulationSummary | null;
  startedAt: number | null;
  updatedAt: number;
  completedAt: number | null;
  attemptCount: number;
}

export interface ExperimentsProgressStore {
  version: 1;
  records: Record<string, ExperimentProgressRecord>;
}

// ── Validation & Comparison Result Types ─────────────────────────────

export interface ComponentRequirementCheck {
  requirement: ExperimentComponentRequirement;
  placedCount: number;
  satisfied: boolean;
  matchedComponentIds: string[];
}

export interface ConnectionRequirementCheck {
  expected: ExperimentExpectedConnection;
  satisfied: boolean;
  matchedConnectionId?: string;
}

export interface ExperimentCircuitValidation {
  componentChecks: ComponentRequirementCheck[];
  connectionChecks: ConnectionRequirementCheck[];
  missingRequiredComponents: ComponentRequirementCheck[];
  missingRequiredConnections: ConnectionRequirementCheck[];
  isCircuitComplete: boolean;
  hasUnsupportedCycles: boolean;
  completedChecklistCount: number;
  totalChecklistCount: number;
}

export interface MeasurementComparisonRow {
  objective: ExperimentMeasurementObjective;
  componentName: string | null;
  theoreticalValue: number | null;
  measuredValue: number | null;
  delta: number | null;
  percentError: number | null;
  withinTolerance: boolean | null;
  status: 'match' | 'deviation' | 'unavailable';
}
