import type { ComponentImpedanceConfig } from './virtualLabImpedance';
import type { ComponentNoiseConfig } from './virtualLabNoise';
import type { VirtualLabSimulationResult } from './virtualLabSimulation';

/**
 * Virtual Lab workspace data model and extensible component architecture.
 *
 * Strictly decoupled from React UI rendering and from the future
 * signal-processing solver so component definitions, circuit topology,
 * and visual representations can evolve independently.
 */

export type VirtualLabCategory =
  | 'sources'
  | 'modulation'
  | 'processing'
  | 'channels'
  | 'measurement';

export type TerminalDirection = 'input' | 'output';

export type TerminalSide = 'left' | 'right' | 'top' | 'bottom';

export type TerminalSignalDomain = 'baseband' | 'passband' | 'any' | 'control';

export interface VirtualTerminalDef {
  id: string;
  name: string;
  direction: TerminalDirection;
  side: TerminalSide;
  domain: TerminalSignalDomain;
  description?: string;
  /** Whether a circuit graph flags this terminal as incomplete when unconnected. */
  required?: boolean;
  /** Maximum simultaneous connections permitted on this terminal (default: 1 for input, unlimited for output). */
  maxConnections?: number;
}

export type VirtualParameterType = 'number' | 'select' | 'boolean' | 'text';

export type VirtualParameterValue = number | string | boolean;

export interface VirtualParameterOption {
  value: string;
  label: string;
}

export interface VirtualParameterValidation {
  required?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
  pattern?: string;
  patternMessage?: string;
  customMessage?: string;
}

export interface ParameterValidationResult {
  valid: boolean;
  message?: string;
}

export interface VirtualParameterDef {
  id: string;
  label: string;
  type: VirtualParameterType;
  defaultValue: VirtualParameterValue;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  options?: VirtualParameterOption[];
  description?: string;
  placeholder?: string;
  validation?: VirtualParameterValidation;
}

export type VirtualComponentImplementationStatus = 'foundation' | 'planned';

export interface VirtualComponentMetadata {
  role: string;
  implementationStatus: VirtualComponentImplementationStatus;
  tags: string[];
  notes?: string;
}

export interface VirtualComponentDimensions {
  width: number;
  height: number;
}

export interface VirtualComponentPosition {
  x: number;
  y: number;
}

/**
 * Progressive learning complexity levels shared across Virtual Lab.
 */
export type LearningMode = 'beginner' | 'intermediate' | 'advanced';

export interface ParameterEducationMeta {
  shortExplanation: string;
  physicalMeaning: string;
  /** Justified recommended starting value shown as guidance only (never overrides defaults silently). */
  recommendedStarterValue?: string;
  /** Practical effect of raising this parameter. */
  increaseEffect: string;
  /** Practical effect of lowering this parameter. */
  decreaseEffect: string;
  /** Optional progressive-disclosure level where this parameter becomes primary (defaults to 'beginner'). */
  level?: LearningMode;
}

export interface ComponentEducationMeta {
  /** Plain-language summary of what this component does in a communication system. */
  purpose: string;
  /** What enters the block (or note if it is a source with no signal input). */
  inputExplanation: string;
  /** What leaves the block (or note if it is a measurement sink). */
  outputExplanation: string;
  /** Per-parameter contextual educational guidance keyed by parameter id. */
  parameterExplanations: Record<string, ParameterEducationMeta>;
  /** Concrete analog communications example where students encounter this block. */
  practicalExample: string;
  /** Common beginner pitfalls to avoid when wiring or configuring this block. */
  commonMistakes: string[];
  /** Optional intermediate/advanced formula or technical note shown progressively. */
  technicalNote?: string;
}

/**
 * Pure equipment definition separated from its React/SVG representation.
 */
export interface VirtualComponentDefinition {
  type: string;
  category: VirtualLabCategory;
  displayName: string;
  shortName: string;
  symbolCode: string;
  description: string;
  defaultDimensions: VirtualComponentDimensions;
  terminals: VirtualTerminalDef[];
  parameters: VirtualParameterDef[];
  metadata: VirtualComponentMetadata;
  /** Optional beginner-friendly contextual learning metadata (pure data, decoupled from solver). */
  education?: ComponentEducationMeta;
}

export interface VirtualCategoryMeta {
  id: VirtualLabCategory;
  label: string;
  shortLabel: string;
  description: string;
}

/**
 * Placed instance on the Virtual Lab workbench.
 */
export interface VirtualComponentInstance {
  id: string;
  definitionType: string;
  displayName: string;
  position: VirtualComponentPosition;
  dimensions: VirtualComponentDimensions;
  params: Record<string, VirtualParameterValue>;
  /** Optional physical real-resistance port/measurement impedance settings (Ω). */
  impedance?: ComponentImpedanceConfig;
  /** Optional physical noise-figure / noise-temperature settings for Friis analysis. */
  noise?: ComponentNoiseConfig;
  createdAt: number;
}

export interface ConnectionSignalMetadata {
  domain: TerminalSignalDomain;
  sourceDomain: TerminalSignalDomain;
  targetDomain: TerminalSignalDomain;
  createdAt: number;
}

/**
 * Strongly typed topology edge independent of SVG wire rendering.
 * Each connection identifies its source component/output terminal,
 * destination component/input terminal, and resolved signal domain.
 */
export interface VirtualConnection {
  id: string;
  sourceComponentId: string;
  sourceTerminalId: string;
  targetComponentId: string;
  targetTerminalId: string;
  signalDomain: TerminalSignalDomain;
  signalMetadata?: ConnectionSignalMetadata;
  label?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface PendingConnectionDraft {
  sourceComponentId: string;
  sourceTerminalId: string;
}

export interface VirtualLabViewport {
  panX: number;
  panY: number;
  zoom: number;
}

export type VirtualLabOutputTab =
  | 'time-domain'
  | 'frequency-domain'
  | 'measurements'
  | 'rf-analysis'
  | 'messages';

export type VirtualLabRunState = 'idle' | 'paused';

export type VirtualLabMessageSeverity = 'info' | 'warning' | 'error';

export interface VirtualLabMessage {
  id: string;
  severity: VirtualLabMessageSeverity;
  title: string;
  detail: string;
  timestamp: string;
}

export interface VirtualLabState {
  components: VirtualComponentInstance[];
  connections: VirtualConnection[];
  selectedComponentId: string | null;
  selectedConnectionId: string | null;
  pendingConnection: PendingConnectionDraft | null;
  viewport: VirtualLabViewport;
  runState: VirtualLabRunState;
  activeOutputTab: VirtualLabOutputTab;
  messages: VirtualLabMessage[];
  gridSnapEnabled: boolean;
  nextSequence: number;
  nextConnectionSequence: number;
  simulationResult: VirtualLabSimulationResult | null;
  selectedProbeNodeId: string | null;
}

export type ConnectionValidationCode =
  | 'self-connection'
  | 'missing-component'
  | 'missing-definition'
  | 'missing-terminal'
  | 'invalid-direction'
  | 'incompatible-domain'
  | 'duplicate-connection'
  | 'source-capacity-exceeded'
  | 'target-capacity-exceeded';

export interface ConnectionValidationResult {
  valid: boolean;
  code?: ConnectionValidationCode;
  reason?: string;
  resolvedDomain?: TerminalSignalDomain;
}

export type CircuitCycleClassification =
  | 'supported-feedback'
  | 'unsupported-feedback';

export interface CircuitCycleInfo {
  id: string;
  classification: CircuitCycleClassification;
  componentIds: string[];
  connectionIds: string[];
  reason: string;
}

export interface IncompleteRequiredInput {
  componentId: string;
  componentName: string;
  terminalId: string;
  terminalName: string;
  domain: TerminalSignalDomain;
}

export interface BranchingOutputInfo {
  componentId: string;
  componentName: string;
  terminalId: string;
  terminalName: string;
  connectionIds: string[];
  targetCount: number;
}

export interface CircuitValidationIssue {
  id: string;
  severity: VirtualLabMessageSeverity;
  code:
    | 'unsupported-feedback'
    | 'incomplete-required-input'
    | 'disconnected-component'
    | 'multiple-subcircuits';
  title: string;
  detail: string;
  componentIds: string[];
  connectionIds: string[];
}

export interface CircuitGraphAnalysis {
  connectedComponents: string[][];
  disconnectedComponentIds: string[];
  incompleteRequiredInputs: IncompleteRequiredInput[];
  branchingOutputs: BranchingOutputInfo[];
  executionOrder: string[];
  hasCycles: boolean;
  cycles: CircuitCycleInfo[];
  issues: CircuitValidationIssue[];
  isReadyForSimulation: boolean;
}
