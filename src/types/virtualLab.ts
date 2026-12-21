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
  createdAt: number;
}

/**
 * Prepared topology model for the future connection engine.
 * Each connection identifies its source component/output terminal
 * and destination component/input terminal.
 */
export interface VirtualConnection {
  id: string;
  sourceComponentId: string;
  sourceTerminalId: string;
  targetComponentId: string;
  targetTerminalId: string;
  label?: string;
  metadata?: Record<string, string | number | boolean>;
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
  viewport: VirtualLabViewport;
  runState: VirtualLabRunState;
  activeOutputTab: VirtualLabOutputTab;
  messages: VirtualLabMessage[];
  gridSnapEnabled: boolean;
  nextSequence: number;
}

export interface ConnectionValidationResult {
  valid: boolean;
  reason?: string;
}
