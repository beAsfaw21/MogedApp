import type {
  TerminalSignalDomain,
  VirtualComponentDimensions,
  VirtualComponentPosition,
  VirtualLabViewport,
  VirtualParameterValue,
} from './virtualLab';
import type { ComponentImpedanceConfig } from './virtualLabImpedance';
import type { ComponentNoiseConfig } from './virtualLabNoise';

/**
 * Strongly typed schema for saveable Virtual Lab circuit designs,
 * curated built-in analog templates, and validated JSON import/export.
 *
 * Strictly excludes transient runtime state (simulation waveforms, FFT buffers,
 * playback clock, active selection, pending wire drafts, and message logs).
 */

export const CIRCUIT_DESIGN_SCHEMA_VERSION = 1;
export const CIRCUIT_DESIGN_EXPORT_FORMAT = 'mogedlab-virtual-lab-circuit-design';
export const CIRCUIT_DESIGN_STORAGE_KEY = 'mogedlab_virtual_lab_designs_v1';
export const CIRCUIT_DESIGN_STORAGE_BACKUP_KEY = 'mogedlab_virtual_lab_designs_backup_v1';

/** Hard upper bounds for safe parsing & browser-local storage protection. */
export const MAX_DESIGN_IMPORT_BYTES = 512 * 1024; // 512 KiB
export const MAX_DESIGN_COMPONENTS = 200;
export const MAX_DESIGN_CONNECTIONS = 500;
export const MAX_DESIGN_TITLE_LENGTH = 120;
export const MAX_DESIGN_DESCRIPTION_LENGTH = 600;
export const MAX_SAVED_DESIGNS = 100;

export type CircuitDesignCategory =
  | 'general'
  | 'signal-generation'
  | 'amplitude-modulation'
  | 'angle-modulation'
  | 'filtering'
  | 'noise-and-channels'
  | 'receiver-chains';

export interface CircuitDesignCategoryMeta {
  id: CircuitDesignCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export interface CircuitDesignComponentSnapshot {
  id: string;
  definitionType: string;
  displayName: string;
  position: VirtualComponentPosition;
  dimensions: VirtualComponentDimensions;
  params: Record<string, VirtualParameterValue>;
  /** Optional physical real-resistance port/measurement impedance settings (Ω). */
  impedance?: ComponentImpedanceConfig;
  /** Optional physical noise-figure / noise-temperature settings (dB, K, Hz). */
  noise?: ComponentNoiseConfig;
}

export interface CircuitDesignConnectionSnapshot {
  id: string;
  sourceComponentId: string;
  sourceTerminalId: string;
  targetComponentId: string;
  targetTerminalId: string;
  signalDomain: TerminalSignalDomain;
  label?: string;
}

export interface CircuitDesignWorkspaceSettings {
  gridSnapEnabled: boolean;
  viewport?: VirtualLabViewport;
}

export interface CircuitDesignSnapshot {
  components: CircuitDesignComponentSnapshot[];
  connections: CircuitDesignConnectionSnapshot[];
  workspace: CircuitDesignWorkspaceSettings;
}

export interface CircuitDesignMetadata {
  id: string;
  title: string;
  description: string;
  category: CircuitDesignCategory;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
  componentCount: number;
  connectionCount: number;
  sourceTemplateId?: string;
}

export interface VirtualLabCircuitDesign {
  metadata: CircuitDesignMetadata;
  snapshot: CircuitDesignSnapshot;
}

export interface CircuitDesignExport {
  format: typeof CIRCUIT_DESIGN_EXPORT_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  design: VirtualLabCircuitDesign;
}

export type CircuitDesignValidationCode =
  | 'invalid-json'
  | 'file-too-large'
  | 'invalid-format'
  | 'unsupported-schema-version'
  | 'invalid-metadata'
  | 'invalid-snapshot'
  | 'too-many-components'
  | 'too-many-connections'
  | 'duplicate-component-id'
  | 'invalid-component-id'
  | 'unknown-component-type'
  | 'invalid-geometry'
  | 'invalid-parameter'
  | 'unknown-parameter'
  | 'invalid-impedance'
  | 'unsupported-impedance'
  | 'invalid-noise'
  | 'unsupported-noise'
  | 'duplicate-connection-id'
  | 'invalid-connection-id'
  | 'invalid-connection'
  | 'unsupported-feedback-cycle'
  | 'domain-mismatch-warning';

export interface CircuitDesignValidationIssue {
  severity: 'error' | 'warning';
  code: CircuitDesignValidationCode;
  message: string;
  targetId?: string;
}

export interface CircuitDesignValidationResult {
  valid: boolean;
  schemaVersion: number | null;
  issues: CircuitDesignValidationIssue[];
  sanitizedDesign?: VirtualLabCircuitDesign;
}

export interface CircuitDesignsStore {
  version: number;
  designs: VirtualLabCircuitDesign[];
}

export type DesignStorageErrorCode =
  | 'unavailable'
  | 'quota-exceeded'
  | 'malformed'
  | 'unsupported-version'
  | 'validation-failed'
  | 'limit-exceeded';

export interface DesignStorageResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
  warning?: string;
  errorCode?: DesignStorageErrorCode;
}

export interface CircuitTemplateDefinition {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  description: string;
  category: CircuitDesignCategory;
  learningObjective: string;
  expectedBehavior: string;
  suggestedMeasurements: string[];
  modelLimitationNote?: string;
  snapshot: CircuitDesignSnapshot;
}

export interface ActiveDesignContext {
  id: string | null;
  title: string;
  description: string;
  category: CircuitDesignCategory;
  sourceTemplateId?: string;
  savedSignature: string;
}

export type CircuitDesignSortOption = 'recent' | 'alpha';

export interface CircuitDesignFilterOptions {
  query: string;
  category: CircuitDesignCategory | 'all';
  sortBy: CircuitDesignSortOption;
}
